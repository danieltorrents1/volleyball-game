// Being in a room: says hello, keeps the line alive, sends what the player does and passes on what the host says.
import { PROTOCOL } from '../../shared/constants.js';
import { newer, nextNumber, packInput, readSnapshot } from '../../shared/protocol.js';
import { Timeline } from './timeline.js';

const TRY_FOR = 22000; // ms to keep trying after the line has dropped: a little longer than the host keeps our place
const TRY_EVERY = 1200;
const FORGET = 450; // ms after which a gesture the host has not confirmed is no longer worth sending
const EVERY = 15.5; // ms between two input packets

export class Session {
  /**
   * open(handlers) opens a line to the room: { send(text or bytes), close() }; handlers are up(), data(text or bytes)
   * and down(). life(): what we own in One Life, asked for on every new line. hooks: welcome(id), room(room, newRound), join(join), state('ok' | 'retrying' | 'lost'), refused(why).
   */
  constructor({ open, look, life = () => undefined, token, hooks, clock = () => performance.now() }) {
    Object.assign(this, { open, look, life, token, hooks, clock });
    this.timeline = new Timeline();
    this.id = -1;
    this.room = null;
    this.line = null;
    this.over = false;
    this.lostAt = 0;
    this.pending = []; // gestures the host has not confirmed
    this.count = 0;
    this.sentAt = 0;
    this.last = '';
    this.ping = 0;
    this.#dial();
  }

  #dial() {
    let mine = true; // false once a newer line has taken over
    const drop = () => {
      if (!mine || this.over) return;
      mine = false;
      this.line = null;
      this.#lost();
    };
    this.line = this.open({
      up: () => mine && this.say('hello', { protocol: PROTOCOL, token: this.token, look: this.look, life: this.life() }),
      data: (data) => mine && !this.over && this.#hear(data),
      down: drop,
    });
  }

  #lost() {
    const now = this.clock();
    if (!this.lostAt) this.lostAt = now;
    if (now - this.lostAt > TRY_FOR) return this.#end('lost');
    this.hooks.state('retrying');
    this.timer = setTimeout(() => this.#dial(), TRY_EVERY);
  }

  #end(state) {
    this.close();
    this.hooks.state(state);
  }

  /** Hangs up. */
  close() {
    this.over = true;
    clearTimeout(this.timer);
    this.line?.close();
    this.line = null;
  }

  leave() {
    this.say('bye');
    this.close();
  }

  say(m, more) {
    this.line?.send(JSON.stringify({ m, ...more }));
  }

  #hear(data) {
    const now = this.clock();
    if (typeof data !== 'string') return this.#watch(readSnapshot(data), now);
    const msg = JSON.parse(data);
    if (msg.m === 'ev') this.timeline.tell(msg.n, msg.e);
    else if (msg.m === 'room') {
      this.room = msg;
      this.hooks.room(msg, this.timeline.setRoom(msg, this.id));
    } else if (msg.m === 'welcome') {
      this.id = msg.id;
      this.lostAt = 0;
      this.pending.length = 0;
      this.count = 0;
      this.timeline.reset();
      this.hooks.state('ok');
      this.hooks.welcome(msg.id);
    } else if (msg.m === 'join') this.hooks.join(msg.join);
    else if (msg.m === 'no') {
      this.close();
      this.hooks.refused(msg.why);
    } else this.hooks.other?.(msg);
  }

  #watch(s, now) {
    this.timeline.add(s, now);
    this.pending = this.pending.filter((g) => newer(g.n, s.gesture));
    if (s.time) {
      const ping = ((Math.round(now) - s.time) & 0xffff) - s.held;
      if (ping >= 0 && ping < 5000) this.ping += (ping - this.ping) * 0.1;
    }
  }

  /**
   * Tells the host what the player is doing. i = { mx, mz, buttons, target, yaw, ax, ay, guard, gestures: new ones }.
   * To be called every frame; sends at most 60 packets a second, but news at once.
   */
  steer(i) {
    const now = this.clock();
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
    this.line?.send(packInput({ ...i, time: Math.round(now) & 0xffff, seen: this.timeline.newest, gestures: this.pending }));
  }
}
