// The line between this page and the room in it. On Roblox the room is on a server somewhere: what we do needs half of the
// delay to get there, what we see needs the other half to get back, no two packets take equally long, and now and then one is
// lost. Here all of that is nought, unless one wants to feel how a fight is over there: `?line=80` in the address delays by
// 80 ms, there and back together, `?line=80,30,2` also holds up every packet by up to 30 ms and loses 2% of the snapshots.
//
// It has a clock of its own, which only runs while somebody plays: with the menu open everything stands still, whatever is
// under way included. And the same packets always have the same luck, so that one can look at a hitch twice.
import { DT } from '../../shared/constants.js';

const STEP = DT * 1000;

/**
 * What the options offer. ms: there and back together, jitter: by how much a packet may come late on top of that, loss: how
 * many of a hundred snapshots get lost, rate: how many of them are sent in a second.
 */
export const LINES = {
  off: { ms: 0, jitter: 0, loss: 0, rate: 60 },
  near: { ms: 60, jitter: 10, loss: 0.5, rate: 30 },
  far: { ms: 150, jitter: 30, loss: 2, rate: 30 },
};

/** What stands in the address: 'far', '80', '80,30,2', or with a rate of 30 '80,30,2,30'. Null if that makes no sense. */
export function readLine(text) {
  if (Object.hasOwn(LINES, text ?? '')) return LINES[text];
  const [ms, jitter = 0, loss = 0, rate = 60] = String(text ?? '').split(',').map((v) => (v.trim() === '' ? NaN : Number(v)));
  const fine = [ms, jitter, loss, rate].every((v) => v >= 0) && ms <= 2000 && jitter <= 2000 && loss < 100 && rate >= 1;
  return fine ? { ms, jitter, loss, rate } : null;
}

/** A number from 0 up to 1 for each whole number n: any, but always the same. */
function luck(n) {
  let h = Math.imul(n + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

/** One direction: packets under way, the next to arrive in front. */
class Way {
  constructor(first, arrive) {
    this.arrive = arrive;
    this.n = first; // of the next packet, for its luck
    this.list = [];
    this.last = 0; // when the newest of those arrives that keep their order
  }

  /** Sends one off at the time `at`. sure: it has to arrive, and one after the other. The rest may get lost, or overtake each other. */
  put(data, at, { ms, jitter, loss }, sure) {
    const [here, late] = [luck(this.n++), luck(this.n++)];
    if (!sure && here * 100 < loss) return;
    let due = at + ms / 2 + late * jitter;
    if (sure) this.last = due = Math.max(due, this.last);
    let i = this.list.length;
    while (i > 0 && this.list[i - 1].due > due) i--;
    this.list.splice(i, 0, { due, data });
  }

  bring(until) {
    while (this.list.length && this.list[0].due <= until) {
      const { due, data } = this.list.shift();
      this.arrive(data, due);
    }
  }
}

export class Line {
  /**
   * room: the Room at the other end. hear(data, at): gets what it says, and at what time of this line that came in.
   * start: what time it is, in ms. From then on time only goes by in play().
   */
  constructor(room, hear, how = LINES.off, start = performance.now()) {
    this.room = room;
    this.how = how; // may be changed at any time
    this.now = start;
    this.beat = start; // when the room takes its next step
    this.shots = 0; // snapshots the room has made
    this.begun = false;
    this.up = new Way(0, (data) => room.receive(this.client, data));
    this.down = new Way(0x100000, hear);
    room.clock = () => this.beat; // it has no other time than this one
    this.client = room.connect({
      send: (data) => (this.begun ? this.#sendDown(data) : hear(data, start)),
      buffered: () => 0,
      rtt: () => 0,
      close: () => {},
    });
  }

  /** To the room. Whatever is said before anybody plays (hello, and how the fight is to be) is heard at once. */
  send(data) {
    if (this.begun) this.up.put(data, this.now, this.how, true);
    else this.room.receive(this.client, data);
  }

  #sendDown(data) {
    const news = typeof data === 'string'; // what has happened, and who is here; the rest are snapshots
    if (!news) {
      // With a rate of 30 only every other step of the room is worth one.
      const share = Math.min(this.how.rate * DT, 1);
      const n = this.shots++;
      if (Math.floor((n + 1) * share) === Math.floor(n * share)) return;
    }
    this.down.put(data, this.beat, this.how, news);
  }

  /** Once a frame: so many ms go by, at both ends, and whatever is due in them arrives. */
  play(ms) {
    this.begun = true;
    this.now += ms;
    // The room keeps its own time, as a server does, however often this page draws.
    for (; this.beat <= this.now; this.beat += STEP) {
      this.up.bring(this.beat);
      this.room.tick(this.beat);
    }
    this.down.bring(this.now);
  }
}
