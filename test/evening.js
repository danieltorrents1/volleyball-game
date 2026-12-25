// For the tests of the streets: a town, and people in it who know only what a page knows (what is in the post for them, and where
// their body is) and do only what a page can do (press buttons, ask for things). What somebody is up to is a generator that yields
// once a step, so that several of them can be busy at the same time:
//   const town = new Evening({ crowd: 0 });
//   const a = town.join(1);
//   town.play([a.run()]);
import assert from 'node:assert/strict';
import { BTN, DT } from '../shared/constants.js';
import { Streets } from '../shared/streets.js';
import { HAULS, JOG } from '../shared/jobs.js';
import { DOORS, PLACES, SUNK } from '../shared/town.js';
import { THINGS, gain } from '../shared/life.js';
import { PAIRS, STALLS, asks, forget, gives, listed, newMarket, newStreet, trade, whyNotTrade } from '../shared/trade.js';
import { canWalk, metresBetween, onward, setOff } from '../shared/wander.js';
import { catchUp, newTalk } from '../shared/word.js';

const OUT = [0, 0];
/** Blows one after the other, so that no place is hit twice in a row: neck from both sides, chest, from above. */
const BLOWS = [
  { kind: 'slash', ax: 0.5, ay: 0.55, bx: -0.5, by: 0.55 }, { kind: 'tap', ax: 0.08, ay: 0.35 }, { kind: 'slash', ax: -0.5, ay: 0.55, bx: 0.5, by: 0.55 },
  { kind: 'slash', ax: 0, ay: 0.95, bx: 0, by: 0 },
];
/** Two places on the road with nothing round them for five metres: on the towpath, south and north of the water. */
export const OPEN = [[-24, 0.02, 2.6], [-24, 0.02, -8.6]];

export const thing = (key) => THINGS.find((t) => t.key === key).id;

/** A save of somebody who has been about for a while: nobody's newcomer any more, and somebody it is worth beating. things: keys, the first weapon is the one in use. */
export function known(cash = 100, ...things) {
  const save = newStreet();
  Object.assign(save, { cash, age: 60, fair: 9 });
  for (const key of things) {
    const t = THINGS[thing(key)];
    gain(save.life, t.id);
    if (t.slot >= 0) save.life.kit[t.slot] = t.n;
  }
  const first = things.map((key) => THINGS[thing(key)]).find((t) => t.slot < 0);
  if (first) save.life.weapon = first.n;
  return save;
}

/** Everything in the streets as it has to be, whatever has just happened: every Ps comes from somewhere, and every body is somewhere. */
export function sound({ streets }) {
  const sum = (o) => Object.values(o).reduce((n, v) => n + v, 0);
  const ps = streets.seats.reduce((n, s) => n + s.save.cash + s.save.tin, 0);
  assert.equal(ps, sum(streets.books.made) - sum(streets.books.used), 'Ps out of nowhere, or gone');
  for (const s of streets.seats) assert.ok(s.save.cash >= 0 && s.save.tin >= 0 && Number.isInteger(s.save.cash) && Number.isInteger(s.save.tin), 'half a Ps, or less than none');
  for (const f of streets.sim.fighters) assert.ok([f.pelvis.x, f.pelvis.y, f.pelvis.z, f.blood, f.yaw].every(Number.isFinite), 'a body that is nowhere');
}

export class Evening {
  /** options: as for Streets. */
  constructor(options = {}) {
    this.streets = new Streets(options);
    this.locals = new Map();
  }

  join(id, { save = null, name = `P${id}`, face = 1000 + id, hat = 1, at = null } = {}) {
    const seat = this.streets.join({ id, save, face, who: { name, color: id % 10, hat, skin: 0 }, at });
    const local = new Local(this.streets, seat);
    this.locals.set(id, local);
    return local;
  }

  leave(id) {
    this.streets.leave(id);
    this.locals.delete(id);
  }

  /**
   * Lets time pass until everybody has done what they are up to (doings: generators). every: called after each step. Returns the seconds it took. If somebody is
   * still at it after `secs` that is a mistake: whatever they would have looked at then has never been looked at.
   */
  play(doings, secs = 180, every = null) {
    const running = [...doings];
    let steps = 0;
    for (const most = Math.round(secs / DT); ; steps++) {
      let busy = 0;
      running.forEach((d, i) => {
        if (d === null) return;
        if (d.next().done) running[i] = null;
        else busy++;
      });
      if (busy === 0 && doings.length > 0) break;
      if (steps >= most) {
        if (busy > 0) throw new Error(`${busy} of ${doings.length} not done in ${secs} s`);
        break;
      }
      this.streets.step();
      this.post();
      if (every !== null) every();
    }
    return steps * DT;
  }

  /** Nothing in particular happens for so many seconds. */
  pass(secs, every = null) {
    this.play([], secs, every);
  }

  /** Hands out what is in the post. Everything goes through JSON, as it does between a page and its room. */
  post() {
    for (const { to, msg } of this.streets.post.splice(0)) {
      const text = JSON.stringify(msg);
      for (const l of this.locals.values()) if (to < 0 || l.id === to) l.reads(JSON.parse(text), text.length);
    }
  }
}

export class Local {
  constructor(streets, seat) {
    this.streets = streets;
    this.seat = seat;
    this.id = seat.id;
    this.mine = null;
    this.town = newTalk();
    this.knows = new Set(); // the fields of the town they have been told about
    this.heard = []; // every word they have been told: [{ k, ... }]
    this.lines = []; // and what others have said: [{ id, line }]
    this.bytes = { mine: 0, town: 0, tell: 0, talk: 0, count: 0 };
    this.longest = 0; // letters in the longest message
  }

  get body() {
    return this.seat.body;
  }

  get save() {
    return this.mine.save;
  }

  reads(msg, bytes = 0) {
    this.bytes[msg.m] += bytes;
    this.longest = Math.max(this.longest, bytes);
    this.bytes.count++;
    if (msg.m === 'mine') this.mine = msg;
    else if (msg.m === 'tell') this.heard.push(msg);
    else if (msg.m === 'talk') this.lines.push(msg);
    else if (msg.m === 'town') {
      catchUp(this.town, msg);
      for (const k of msg.has) this.knows.add(k);
    }
  }

  /** The last word they were told, or with a key the last one of that kind. */
  last(k = null) {
    return (k === null ? this.heard.at(-1) : this.heard.findLast((o) => o.k === k)) ?? { k: '' };
  }

  ask(a, more = {}) {
    this.streets.ask(this.id, { m: 'do', a, ...more });
  }

  stop() {
    Object.assign(this.seat.input, { mx: 0, mz: 0, buttons: 0, target: -1, guard: null });
  }

  *wait(secs) {
    this.stop();
    for (let i = Math.round(secs / DT); i > 0; i--) yield;
  }

  /** Asks for something and waits for the answer. */
  *wants(a, more = {}) {
    this.ask(a, more);
    yield;
    yield;
  }

  /** Walks to a place on foot. Returns whether they have got there in time. */
  *walk(x, z, { pace = 1, secs = 90, near = 0.5 } = {}) {
    const clear = (nx, nz, thin = false) => canWalk(this.streets.sim.ground, this.body.pelvis, this.body.ground.y, nx, nz, thin);
    let way = null;
    for (let t = 0; t < secs; t += DT) {
      const p = this.body.pelvis;
      if (Math.hypot(p.x - x, p.z - z) < near) break;
      if (way === null || way.lost) way = setOff(p.x, p.z, [x, z], clear);
      if (onward(way, p.x, p.z, DT, OUT, [], clear)) break;
      Object.assign(this.seat.input, { mx: OUT[0] * pace, mz: OUT[1] * pace, yaw: Math.atan2(OUT[0], OUT[1]), buttons: 0, target: -1 });
      yield;
    }
    this.stop();
    yield;
    return Math.hypot(this.body.pelvis.x - x, this.body.pelvis.z - z) < near + 0.3;
  }

  /** Walks to a key of PLACES. */
  *go(key, options) {
    const { p } = PLACES.find((o) => o.key === key);
    return yield* this.walk(p[0], p[2], options);
  }

  *goHome(options) {
    yield* this.go(`bando${this.mine.home}`, options);
    yield* this.wants('use');
    return this.mine.at !== '';
  }

  /** One doner, from the shop to the door. Returns the Ps it brought. */
  *run() {
    const before = this.save.cash;
    yield* this.go('doner');
    yield* this.wants('job', { key: 'doner' });
    if (this.mine.job === null) return 0;
    const { p } = DOORS[this.mine.job.n];
    yield* this.walk(p[0], p[2]);
    yield* this.wants('use');
    return this.save.cash - before;
  }

  /** Straight there, whatever is in the way. */
  *wade(x, z, secs = 8) {
    for (let t = 0; t < secs; t += DT) {
      const { pelvis } = this.body;
      const d = Math.hypot(x - pelvis.x, z - pelvis.z);
      if (d < 0.8) break;
      Object.assign(this.seat.input, { mx: (x - pelvis.x) / d, mz: (z - pelvis.z) / d, yaw: Math.atan2(x - pelvis.x, z - pelvis.z), buttons: 0, target: -1 });
      yield;
    }
    this.stop();
  }

  /** Trolley number k, from the canal to the rack. */
  *haul(k) {
    const before = this.save.cash;
    const [x, z] = HAULS[k].bank;
    yield* this.walk(x, z);
    yield* this.wade(SUNK[k][0], SUNK[k][1]);
    yield* this.wait(0.5);
    yield* this.wants('use');
    if (this.mine.job === null) return 0;
    yield* this.go('rack');
    yield* this.wants('use');
    return this.save.cash - before;
  }

  /** Presses X until the weapon is out, or until time is up. */
  *draws(secs = 2) {
    for (let t = 0; t < secs && this.body.away; t += DT) {
      this.seat.input.buttons = Math.floor(t * 10) % 2 === 0 ? BTN.DRAW : 0;
      yield;
    }
    this.stop();
  }

  /** Presses X until it is back in the coat. */
  *tucks(secs = 4) {
    for (let t = 0; t < secs && !this.body.away; t += DT) {
      this.seat.input.buttons = Math.floor(t * 10) % 2 === 0 ? BTN.DRAW : 0;
      yield;
    }
    this.stop();
  }

  /** Turns to somebody and keeps looking at them. */
  *faces(other, secs) {
    for (let t = 0; t < secs; t += DT) {
      const [v, f] = [other.body.pelvis, this.body.pelvis];
      Object.assign(this.seat.input, { yaw: Math.atan2(v.x - f.x, v.z - f.z), target: other.body.id });
      yield;
    }
  }

  /** Draws, walks up to somebody and strikes until one of them is down, or until time is up. Returns whether it is the other one. */
  *fight(other, { secs = 60, every = 0.75 } = {}) {
    const { input } = this.seat;
    let next = 0;
    let n = 0;
    for (let t = 0; t < secs; t += DT) {
      const f = this.body;
      const v = other.body;
      if (!v.alive || v.floor > 0 || !f.alive || f.floor > 0) break;
      const dx = v.pelvis.x - f.pelvis.x;
      const dz = v.pelvis.z - f.pelvis.z;
      const d = Math.hypot(dx, dz);
      const near = d < 1.3;
      Object.assign(input, { mx: near ? 0 : dx / d, mz: near ? 0 : dz / d, yaw: Math.atan2(dx, dz), target: v.id, buttons: 0, ax: 0, ay: 0.4 });
      if (f.away) input.buttons = Math.floor(t * 10) % 2 === 0 ? BTN.DRAW : 0;
      else if (near && t > next) {
        next = t + every;
        input.gestures.push({ ...BLOWS[n++ % BLOWS.length], yaw: input.yaw });
      }
      yield;
    }
    this.stop();
    return other.body.floor > 0 || !other.body.alive;
  }

  /** Stands over somebody who is down and lets them go, or finishes them. */
  *judges(other, mercy) {
    const { input } = this.seat;
    for (let t = 0; t < 8 && other.body.floor > 0; t += DT) {
      const v = other.body;
      const dx = v.pelvis.x - this.body.pelvis.x;
      const dz = v.pelvis.z - this.body.pelvis.z;
      const d = Math.hypot(dx, dz);
      Object.assign(input, { mx: d < 0.9 ? 0 : dx / d, mz: d < 0.9 ? 0 : dz / d, yaw: Math.atan2(dx, dz), target: v.id, ax: 0, ay: -0.6, buttons: 0 });
      if (d < 1.4 && t > 1) {
        if (mercy) input.buttons = Math.floor(t * 8) % 2 === 0 ? BTN.GRAB : 0;
        else if (Math.floor(t * 60) % 45 === 0) input.gestures.push({ kind: 'slash', ax: 0.1, ay: 0.9, bx: -0.1, by: -0.1, yaw: input.yaw });
      }
      yield;
    }
    this.stop();
  }
}

// ------------------------------------------------------------------------------------------------
// Trainers, in sums: what somebody makes who carries them from one stall to the other

const stall = (i) => PLACES.find((p) => p.key === STALLS[i].key).p;
/** From one stall to the other on foot, and how long that takes with a word at the counter. */
export const METRES = metresBetween(stall(0)[0], stall(0)[2], stall(1)[0], stall(1)[2]);
export const WISE = (METRES * 1.05) / JOG + 1.5;

/** So many traders for two hours, who know both timetables and look at the prices. Returns the Ps each of them makes in a minute. */
export function wise(traders, secs = 7200) {
  const market = newMarket();
  const all = Array.from({ length: traders }, (_, i) => ({ save: newStreet(), at: i % 2, busy: i * 3 }));
  for (const o of all) o.save.cash = 1000;
  // What a pair brings over there by the time one has walked there.
  const later = (i, t) => listed(i, t) + market[i].push * 0.6 - PAIRS.margin - PAIRS.step;
  for (let t = 0; t < secs; t += 0.25) {
    forget(market, 0.25);
    for (const o of all) {
      if (o.busy > t) continue;
      const { save, at } = o;
      const there = 1 - at;
      const sells = save.pairs > 0 && gives(market, at, t) >= Math.min(later(there, t + WISE) - 1, save.paid / save.pairs + 8);
      if (sells) trade(save, market, at, -1, t);
      else if (whyNotTrade(save, market, at, 1, t) === '' && later(there, t + WISE) - save.pairs * PAIRS.step > asks(market, at, t) + 1) trade(save, market, at, 1, t);
      else if (save.pairs > 0 || later(at, t + WISE * 2) > listed(there, t + WISE) + market[there].push * 0.6 + 2) {
        o.at = there;
        o.busy = t + WISE;
        continue;
      } else {
        o.busy = t + 1;
        continue;
      }
      o.busy = t + 0.4;
    }
  }
  return all.map((o) => Math.round(((o.save.cash + o.save.pairs * (PAIRS.base - 4) - 1000) / secs) * 60));
}

/** The same for somebody who buys four pairs, walks over, sells them, buys four there, and never looks at a price. */
export function wander(secs = 7200) {
  const market = newMarket();
  const save = newStreet();
  save.cash = 1e4;
  let at = 0;
  let last = 0;
  for (let t = 0; t < secs; t += WISE + 3) {
    forget(market, t - last);
    last = t;
    while (save.pairs > 0) trade(save, market, at, -1, t);
    while (whyNotTrade(save, market, at, 1, t) === '') trade(save, market, at, 1, t);
    at = 1 - at;
  }
  return Math.round(((save.cash + save.pairs * (PAIRS.base - 4) - 1e4) / secs) * 60);
}
