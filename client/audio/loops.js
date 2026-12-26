// Everything that sounds for a while instead of once: engines, whistles, trains, sirens, the arena itself.
// Called every frame. Nothing is remembered but a few timers: a loop sounds for as long as it is asked for,
// so it can never be left running by a missed event.
//
// `s` are the Ears: `s.hold(key, id, p, gain, rate, reach)` keeps a loop going at a place, `s.holdFlat(key,
// gain, rate)` one that is all around you. Goes to Roblox as it is, like reactions.js.
import { WEAPONS } from '../../shared/weapons.js';
import { worldOf } from '../../shared/wounds.js';
import { District } from './district.js';
import { MAPS, bridgeAngle, clearZone, pastTape, handAngles, nextTrain, signAt, trainAt } from '../../shared/maps.js';

const TRIMMER = WEAPONS.trimmer.id;
const TRAIN_HALF = MAPS.tube.boxes.find((b) => b.tag === 'train').h[0];
const RUMBLE_FROM = 3.6; // seconds before a train arrives that the rails start to talk
const LANE = [-3.3, 0, 3.3]; // z of the three buses
const HANDS = { minute: [8.2, 1], hour: [5.4, 0.8] }; // length and pitch
const FEDS_FROM = 5; // metres from the cordon at which its sirens begin to swell
const FAINT = 25; // blood under which you hear your own heart

/** Odd noises off stage, per arena: [sound, shortest and longest gap in seconds, level]. */
const FAR = {
  estate: [['far.dog', 11, 30, 1], ['far.moped', 20, 46, 1], ['far.siren', 26, 60, 1], ['far.ball', 9, 24, 1], ['far.shout', 17, 42, 1]],
  shop: [['far.bell', 8, 22, 1], ['far.knife', 7, 18, 1], ['far.moped', 25, 60, 0.7]],
  bridge: [['far.siren', 18, 40, 1], ['far.gull', 9, 24, 1]],
  tube: [['far.drip', 1.5, 6, 1]],
  ben: [['far.tick', 2, 2, 1]],
  bus: [['far.car', 3, 8, 1], ['far.toot', 12, 30, 1]],
  town: [['far.siren', 50, 140, 0.8], ['far.dog', 30, 90, 0.7], ['far.moped', 35, 100, 0.8], ['far.car', 14, 40, 0.5]],
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const between = (s, a, b) => a + s.luck() * (b - a);
/** Pitch of something that passes: `ahead` metres still to come, negative once it is past. */
const doppler = (ahead, amount) => 1 + amount * clamp(ahead / 9, -1, 1);

const P = [0, 0, 0];
const at = (x, y, z) => {
  P[0] = x;
  P[1] = y;
  P[2] = z;
  return P;
};

const HAZARDS = {
  bridge(s, view) {
    if (Math.abs(bridgeAngle(view.t + 0.1) - bridgeAngle(view.t)) < 0.001) return;
    s.hold('loop.machine', 0, at(-9, -1, 0), 0.8, 1, 3);
    s.hold('loop.machine', 1, at(9, -1, 0), 0.8, 0.94, 3);
  },
  tube(s, view) {
    const x = s.ear[0];
    const next = nextTrain(view.t);
    const train = trainAt(view.t);
    // The rumble comes out of the tunnel first, and from the side to keep an eye on.
    const near = clamp(1 - next.in / RUMBLE_FROM, 0, 1);
    if (near > 0) s.hold('loop.rumble', 0, at(-15 * next.dir, 0, 0), 0.25 + near, 0.85 + 0.25 * near, 5);
    if (!train) return;
    const nearest = clamp(x, train.x - TRAIN_HALF, train.x + TRAIN_HALF);
    s.hold('loop.train', 0, at(nearest, 0.8, 0), 1, doppler((x - train.x) * train.dir, 0.07), 1.2);
    s.hold('loop.rumble', 0, at(nearest, 0, 0), 1, 1.1, 5);
  },
  ben(s, view) {
    const hands = handAngles(view.t);
    if (hands.speed < 0.02) return;
    const me = s.fighter(view, view.me);
    const x = me ? me.pos[0] : s.ear[0];
    const z = me ? me.pos[2] : s.ear[2];
    for (const key in HANDS) {
      const [length, pitch] = HANDS[key];
      const c = Math.cos(hands[key]);
      const d = -Math.sin(hands[key]);
      const r = clamp(x * c + z * d, 0.6, length);
      const gap = Math.hypot(x - r * c, z - r * d);
      // Swells sharply when it is about to reach your shins: the sound to jump to.
      const gain = (0.25 + 0.5 * hands.speed) / (0.6 + (gap / 1.6) ** 2);
      s.hold('loop.sweep', key, at(r * c, 0.3, r * d), Math.min(1.3, gain), pitch * (0.75 + 0.3 * hands.speed), 3);
    }
  },
  bus(s, view) {
    const sign = signAt(view.t);
    if (!sign) return;
    for (const lane of sign.lanes) s.hold('loop.sign', lane, at(sign.x, 1.2, LANE[lane]), 1.1, doppler(sign.x - s.ear[0], 0.09), 0.9);
  },
};

export class Loops {
  constructor() {
    this.map = '';
    this.waits = []; // seconds until each noise off stage
    this.beat = 0; // seconds until the next heartbeat
    this.faint = 0; // 0 = well, 1 = about to drop
    this.birds = new Map(); // pid -> seconds until the next flap or coo
    this.pulled = -1; // when one was last heard coming out
    this.stuck = new Map(); // blades that are still in somebody: who and which wound -> how deep
    this.district = new District(); // what Camlock sounds like
  }

  frame(s, view, dt) {
    this.#air(s, view, dt);
    for (const f of view.fighters) this.#blades(s, f, view);
    HAZARDS[view.map]?.(s, view);
    if (view.map === 'town') this.district.frame(s, view, dt);
    for (const f of view.fighters) if (f.alive) this.#fighter(s, f, view);
    this.#heart(s, view, dt);
    this.#pigeons(s, view, dt);
  }

  #air(s, view, dt) {
    const far = FAR[view.map] || [];
    if (view.map !== this.map) {
      this.map = view.map;
      this.waits = far.map(([, a, b]) => between(s, a, b) / 2);
    }
    const below = view.map === 'town' && s.ear[1] < -5; // home, in a bando: all of that is outside
    s.holdFlat(`air.${view.map}`, below ? 0.35 : 1);
    far.forEach(([key, a, b, gain], i) => {
      this.waits[i] -= dt;
      if (this.waits[i] > 0) return;
      this.waits[i] = between(s, a, b);
      s.flat(key, below ? gain * 0.4 : gain, 1, a === b ? 0 : between(s, -0.7, 0.7));
    });
    if (view.t > view.fedsStart) this.#feds(s, view);
  }

  /** Sirens that come closer as the cordon does. Outside it there is a police car on top of you. */
  #feds(s, view) {
    const zone = clearZone(MAPS[view.map], view.t, view.fedsStart);
    const me = s.fighter(view, view.me);
    const depth = me?.alive ? pastTape(zone, me.pos[0], me.pos[2]) : -FEDS_FROM;
    const near = clamp(1 + depth / FEDS_FROM, 0, 1);
    s.holdFlat('loop.feds', 0.5 + 0.7 * near, 1 + 0.03 * near);
    if (depth > 0) s.holdFlat('loop.nicked', clamp(0.75 + depth * 0.25, 0, 1.1));
  }

  #fighter(s, f, view) {
    const p = s.body(view, f.id);
    if (f.w === TRIMMER && (f.fuel ?? 1) > 0) {
      const tired = f.fuel < 0.12 ? 0.86 : 1; // the last drops: time to look for something else
      if (f.running) s.hold('loop.rev', f.id, p, 1, tired * (1 + 0.03 * Math.sin(view.time * 9)), 1.2);
      else s.hold('loop.idle', f.id, p, 0.9, tired, 1);
    }
    if (f.charge > 0.04) s.hold('loop.wind', f.id, p, 0.25 + 0.75 * f.charge, 0.8 + 0.6 * f.charge, 1);
  }

  /** A blade that leaves somebody is heard as well: shared/wounds.js knows until when it was in. */
  #blades(s, f, view) {
    const marks = f.feel?.marks;
    if (!marks) return;
    if (this.stuck.size > 60) this.stuck.clear();
    for (const m of marks.list) {
      const key = f.id * 100000 + m.no;
      if (m.held && m.deep > 0.02) this.stuck.set(key, m.deep);
      else if (this.stuck.has(key)) {
        const deep = this.stuck.get(key);
        this.stuck.delete(key);
        // What went through three parts comes out of them in one go.
        if (view.time - this.pulled < 0.12 && view.time >= this.pulled) continue;
        this.pulled = view.time;
        s.play('flesh.out', worldOf(f, m, 0, [0, 0, 0]), clamp(0.5 + deep * 4, 0.6, 1.1), between(s, 0.93, 1.07), 0.8);
      }
    }
  }

  #heart(s, view, dt) {
    const me = s.fighter(view, view.me);
    if (!me?.alive || me.blood >= FAINT) {
      this.beat = 0;
      this.faint = 0;
      return;
    }
    const k = me.blood / FAINT;
    this.faint = 1 - k;
    this.beat -= dt;
    if (this.beat > 0) return;
    this.beat = 0.62 + 0.4 * k;
    s.flat('heart', 1.15 - 0.4 * k, 1.1 - 0.1 * k);
  }

  #pigeons(s, view, dt) {
    if (!view.birds.length) {
      if (this.birds.size) this.birds.clear();
      return;
    }
    for (const b of view.birds) {
      const wait = (this.birds.get(b.pid) ?? 0.2) - dt;
      if (wait > 0) this.birds.set(b.pid, wait);
      else if (b.air) {
        s.play('flap', b.p, 1, between(s, 0.93, 1.07), 0.8);
        this.birds.set(b.pid, (b.vel?.[1] || 0) > 0.3 ? 0.14 : 0.24);
      } else {
        s.play('coo', b.p, 1, between(s, 0.95, 1.06), 1);
        this.birds.set(b.pid, between(s, 3, 8));
      }
    }
  }
}
