// What the announcer finds worth a remark: rare, dry, and never twice in a row. It only picks the words; when they are
// spoken is up to the Sound.
const AGAIN = 24; // seconds before the same sort of thing is remarked on again
const QUIET = 9; // seconds between any two remarks
const RUN = 8; // seconds within which another perfect parry belongs to the same run
const EARSHOT = 11; // metres from the camera

const LINES = {
  run: ['Immaculate.', 'Read like a menu.', 'Textbook. Do it again.', 'Somebody has been practising.'],
  counter: ['Beg your pardon.', 'After you. No, after me.', 'Right back at you.', 'Return to sender.'],
  clonk: ['Great minds.', 'Two heads. No better.', 'Coconuts, anyone?'],
  heart: ['Straight to the heart.', 'Heartfelt.', 'That one was personal.'],
  cold: ['Out cold.', 'Lights out.', 'Night night.', 'Call me at tea time.'],
  six: ['That is six!', 'Over the boundary!', 'Out of the ground!'],
};

export class Commentary {
  constructor() {
    this.said = {}; // how often each sort of remark has been made
    this.reset();
  }

  reset() {
    this.last = -1e9;
    this.when = {}; // sort of remark -> when it was last made
    this.runs = new Map(); // fighter -> [time of the last perfect parry, how many in a row]
  }

  /** What to say about an event at `now`, or ''. */
  pick(e, now, away) {
    const topic = this.#topic(e, now);
    if (!topic || away > EARSHOT || now - this.last < QUIET || now - (this.when[topic] ?? -1e9) < AGAIN) return '';
    this.last = now;
    this.when[topic] = now;
    const lines = LINES[topic];
    const n = this.said[topic] ?? 0;
    this.said[topic] = n + 1;
    return lines[n % lines.length];
  }

  #topic(e, now) {
    if (e.k === 'parry') return this.#run(e, now) ? 'run' : '';
    if (e.k === 'counter') return 'counter';
    if (e.k === 'butt') return e.s === 2 ? 'clonk' : '';
    if (e.k !== 'die') return '';
    if (e.how === 'heart' || e.how === 'cold') return e.how;
    return e.head && e.how === 'blunt' ? 'six' : '';
  }

  /** Counts perfect parries. Anything less ends the run. */
  #run(e, now) {
    if (!e.s) {
      this.runs.delete(e.f);
      return false;
    }
    const was = this.runs.get(e.f);
    const n = was && now - was[0] < RUN ? was[1] + 1 : 1;
    this.runs.set(e.f, [now, n]);
    return n >= 2;
  }
}
