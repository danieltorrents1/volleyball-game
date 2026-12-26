// Being in a room: says hello, sends what the player does and passes on what the room says. The room is in this very page,
// but nothing goes round the packets and the line between the two: on Roblox it is a server, and this is how it will be.
import { PROTOCOL } from '../../shared/constants.js';
import { newer, nextNumber, packInput, readSnapshot } from '../../shared/protocol.js';
import { Line } from './line.js';
import { Timeline } from './timeline.js';

const FORGET = 450; // ms after which a gesture the room has not confirmed is no longer worth sending
const EVERY = 15.5; // ms between two input packets

export class Session {
  /**
   * room: a Room, as in shared/room.js. look: name, colour, armour and so on. life: what we own in One Life, street: and in the
   * streets, or null. how: what the line is like, see line.js. hooks: room(news, newRound) whenever the room has news of itself, other(msg) for whatever
   * else it says.
   */
  constructor({ room, look, life, street = null, how, hooks }) {
    this.hooks = hooks;
    this.timeline = new Timeline();
    this.id = -1;
    this.room = null; // the latest news of the room
    this.over = false;
    this.pending = []; // gestures the room has not confirmed
    this.count = 0;
    this.sentAt = -Infinity;
    this.last = '';
    this.line = new Line(room, (data, at) => this.#hear(data, at), how);
    this.say('hello', { protocol: PROTOCOL, look, life, street });
  }

  /** Our time in ms. It only runs while somebody plays. */
  get now() { return this.line.now; }

  /** Once a frame, before the picture: so many ms go by. */
  play(ms) {
    if (!this.over) this.line.play(ms);
  }

  leave() {
    this.over = true;
  }

  say(m, more) {
    this.line.send(JSON.stringify({ m, ...more }));
  }

  #hear(data, at) {
    if (this.over) return;
    if (typeof data !== 'string') return this.#watch(readSnapshot(data), at);
    const msg = JSON.parse(data);
    if (msg.m === 'ev') this.timeline.tell(msg.n, msg.e);
    else if (msg.m === 'room') {
      this.room = msg;
      this.hooks.room(msg, this.timeline.setRoom(msg, this.id));
    } else if (msg.m === 'welcome') this.id = msg.id;
    else this.hooks.other?.(msg);
  }

  #watch(s, at) {
    this.timeline.add(s, at);
    this.pending = this.pending.filter((g) => newer(g.n, s.gesture));
  }

  /**
   * Tells the room what the player is doing. i = { mx, mz, buttons, target, yaw, ax, ay, guard, gestures: new ones }.
   * To be called every frame; sends at most 60 packets a second, but news at once.
   */
  steer(i) {
    const { now } = this;
    for (const g of i.gestures) {
      this.count = nextNumber(this.count);
      this.pending.push({ ...g, n: this.count, born: now });
    }
    const state = `${i.buttons}/${i.gestures.length}`;
    const news = i.gestures.length > 0 || state !== this.last;
    if (!news && now - this.sentAt < EVERY) return;
    this.sentAt = now;
    this.last = `${i.buttons}/0`;
    this.pending = this.pending.filter((g) => now - g.born < FORGET);
    this.line.send(packInput({ ...i, time: Math.round(now) & 0xffff, seen: this.timeline.newest, gestures: this.pending }));
  }
}
