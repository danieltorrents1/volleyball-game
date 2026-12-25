// Everything that comes out of a fighter. 'red' = blood, 'confetti' = paper in the victim's colour, 'off' = dust and stars.
import { PARTS, PART_COUNT } from '../../../shared/constants.js';
import { REGION_COUNT } from '../../../shared/injury.js';
import { onPart, turn } from '../../../shared/rig.js';
import { BLOOD, CHIP, DARK_BLOOD, DROP, LOOK, PAPER, PLAYER, WHITE } from './looks.js';

const POUR = 4; // seconds that a cut pours for
const TAU = Math.PI * 2;

/** How freely each kind of blow draws blood. */
const FLOW = { cut: 1, stab: 0.85, saw: 0.3, shot: 0.7, blast: 1, blunt: 0.3, punch: 0.12, kick: 0.16, butt: 0.12, train: 1.3, hand: 0.25, sign: 0.35, fall: 0.25 };

/** Which way it pours out of what is left of the body when part i is gone, in the axes of the parent part. */
const OUT = PARTS.map((p, i) => {
  const side = Math.sign(p.pos[0]);
  if (i === 0) return [0, 1, 0.12];
  if (i === 3 || i === 5) return [side * 0.9, 0.42, 0.15];
  if (i === 7 || i === 9) return [side * 0.45, -0.75, 0.5];
  return [0, -0.94, 0.34];
});
const TOP = [0, 1, 0];
/** Drops per second at the height of a beat. */
const POWER = [92, 0, 0, 58, 42, 58, 42, 66, 44, 66, 44];

/**
 * Where a wound that bleeds until it is tied off sits, by REGION: [part, point on it, way out], in the axes of that
 * part. For an arm or a leg the stump takes over if the limb is gone.
 */
const HOLES = [
  [1, [0.05, 0.24, 0.1], [0.25, 0.55, 0.85]],
  [1, [0, 0.02, 0.17], [0, 0.3, 1]],
  [2, [0, 0.03, 0.16], [0, 0.35, 1]],
  [3, [-0.03, -0.02, 0.06], [-0.5, 0.35, 0.8]],
  [5, [0.03, -0.02, 0.06], [0.5, 0.35, 0.8]],
  [7, [-0.02, 0, 0.09], [-0.3, 0.35, 0.9]],
  [9, [0.02, 0, 0.09], [0.3, 0.35, 0.9]],
];
const FRESH = 2.5; // seconds during which a new stump pours by itself

const P = [0, 0, 0];
const D = [0, 0, 0];

export class Gore {
  constructor(box, mode) {
    this.box = box;
    this.mode = mode;
    this.bodies = new Map(); // fighter id -> what it has lost and when
    this.carry = 0;
    box.onLand = (...a) => this.#land(...a);
  }

  reset() {
    this.bodies.clear();
  }

  #colors(f) {
    const own = PLAYER[(f?.color ?? 0) % PLAYER.length];
    return [own, own, PAPER];
  }

  /** A blow of `dmg` at p along d. */
  wound(p, d, dmg, kind, f, neck) {
    const { box } = this;
    const a = Math.min(1.7, (dmg / 34) * (FLOW[kind] ?? 0.6));
    if (a < 0.05) return;
    box.under(p);
    // Thrown along the blow, but always a little upwards so that it can be seen.
    D[0] = d[0];
    D[1] = d[1] * 0.6 + 0.34 + (neck ? 0.5 : 0);
    D[2] = d[2];
    if (this.mode === 'off') {
      box.spray(LOOK.dust, 1 + a * 2, p, D, 0.7, 0.8, 2.2, 0.7, [WHITE]);
      if (a > 0.4) box.spray(LOOK.star, a * 2, p, D, 0.8, 2, 4, 0.9);
      return;
    }
    if (this.mode === 'confetti') {
      box.scatter(box.chips, CHIP.paper, 4 + a * 15, p, D, 0.75, 2.5, 7.5, 1, this.#colors(f));
      return;
    }
    if (FLOW[kind] > 0.5 && a > 0.2) box.sprites.add(LOOK.splash, p[0], p[1], p[2], D[0] * 0.8, D[1] * 0.8, D[2] * 0.8, 0.5 + a * 0.55, BLOOD.screen).aim(D[0], D[1], D[2]);
    this.#jets(p, D, 1.4 + a * 3.4, 3 + a * 2, 1.9 + a * 1.9, 0.75 + a * 0.36, neck ? 0.35 : 0.42);
    box.scatter(box.drops, DROP.fleck, 2 + a * 5, p, D, 0.9, 1.5, 5.5, 1, [BLOOD, DARK_BLOOD]);
    if (a > 0.55) this.#wall(p, d, a);
  }

  /** An organ or an artery opened: one squirt out of the wound at p. */
  squirt(p, d, f) {
    if (this.mode === 'off') return;
    const { box } = this;
    box.under(p);
    // Back towards whoever did it, where it can be seen.
    D[0] = -d[0] * 0.8;
    D[1] = 0.6;
    D[2] = -d[2] * 0.8;
    if (this.mode === 'confetti') box.scatter(box.chips, CHIP.paper, 8, p, D, 0.35, 2.5, 5.5, 0.9, this.#colors(f));
    else this.#jets(p, D, 2.6, 6, 3.4, 0.95, 0.14);
  }

  /** Strings of drops: each jet is one direction, its first drops small and fast, its last ones fat and slow. */
  #jets(p, d, n, per, speed, size, spread) {
    const { box } = this;
    const drops = Math.max(2, Math.round(per));
    for (let j = box.count(n); j > 0; j--) {
      const c = box.cone(d, spread);
      const x = c[0];
      const y = c[1];
      const z = c[2];
      const v = speed * box.range(0.7, 1.25);
      const color = box.rnd() < 0.72 ? BLOOD : DARK_BLOOD;
      for (let i = 0; i < drops; i++) {
        const t = i / (drops - 1);
        const s = v * (0.6 + 0.7 * t);
        box.drops.add(DROP.blood, p[0], p[1], p[2], x * s, y * s, z * s, size * (1.35 - 0.85 * t), color.light, box.floor.y, box.floor.index);
      }
    }
  }

  /** Throws a few splats on the wall behind, if there is one close enough. */
  #wall(p, d, a) {
    const { box } = this;
    const l = Math.hypot(d[0], d[2]);
    if (l < 0.3) return;
    D[0] = d[0] / l;
    D[1] = 0;
    D[2] = d[2] / l;
    const hit = box.ground?.ray(p, D, 2.4);
    if (!hit || Math.abs(hit.n[1]) > 0.4) return;
    const across = [-hit.n[2], 0, hit.n[0]];
    for (let i = box.count(1 + a * 2); i > 0; i--) {
      const s = i > 1 ? box.range(-0.5, 0.5) : 0;
      const u = i > 1 ? box.range(-0.3, 0.5) : 0.1;
      const x = p[0] + D[0] * hit.t + across[0] * s;
      const y = Math.max(0.2, p[1] + u);
      const z = p[2] + D[2] * hit.t + across[2] * s;
      const slot = box.stains.add(box.rnd() < 0.5 ? 'splatA' : 'splatC', x, y, z, hit.n, across, box.range(0.16, 0.24) * (1 + a * 0.6), 0.12, BLOOD.light, hit.b);
      box.stains.wait(slot, hit.t / 7);
      if (box.rnd() < 0.7) box.stains.wait(box.stains.add('skidA', x, y - 0.12, z, hit.n, [0, -1, 0], box.range(0.22, 0.4), 2.2, BLOOD.light, hit.b), hit.t / 7 + 0.15);
    }
  }

  /** Part `part` has just come off fighter f. The pouring itself is done in `update`, which follows the body. */
  sever(p, d, f, part) {
    const { box } = this;
    const head = part === 0;
    if (f) this.#body(f).age[part] = 0;
    box.under(p);
    D[0] = d[0] * 0.8;
    D[1] = 0.75 + (head ? 0.7 : 0);
    D[2] = d[2] * 0.8;
    if (this.mode === 'off') {
      box.spray(LOOK.dust, 5, p, D, 0.9, 1, 3, 1, [WHITE]);
      box.spray(LOOK.star, head ? 9 : 6, p, D, 0.9, 2.5, 5.5, 1.2);
    } else if (this.mode === 'confetti') {
      box.scatter(box.chips, CHIP.paper, head ? 46 : 30, p, D, 0.8, 3, 9.5, 1.15, this.#colors(f));
    } else {
      box.sprites.add(LOOK.splash, p[0], p[1], p[2], 0, 0, 0, head ? 1.5 : 1.25, BLOOD.screen).aim(d[0], d[1] + 0.45, d[2]);
      this.#jets(p, D, head ? 8 : 6, 5, 4.2, 1.25, 0.55);
      box.scatter(box.drops, DROP.fleck, 12, p, D, 1, 2, 6.5, 1.2, [BLOOD, DARK_BLOOD]);
      this.#wall(p, d, 1.5);
    }
  }

  #body(f) {
    let b = this.bodies.get(f.id);
    if (!b) {
      // Anything already missing when we first see it was lost long ago.
      b = { off: f.off, age: new Float32Array(PART_COUNT).fill(99), rest: new Float32Array(PART_COUNT), at: new Float32Array(PART_COUNT * 3), pooled: 0, drip: 0, beat: 0, seen: 0 };
      this.bodies.set(f.id, b);
    }
    return b;
  }

  update(view) {
    const dt = view.dt;
    for (const f of view.fighters) {
      const b = this.#body(f);
      b.seen = view.time;
      const fresh = f.off & ~b.off;
      b.off = f.off;
      for (let i = 0; i < PART_COUNT; i++) {
        const bit = 1 << i;
        if (fresh & bit && b.age[i] > POUR) b.age[i] = 0;
        if (!(f.off & bit)) {
          b.age[i] = 99;
          b.pooled &= ~bit;
          continue;
        }
        if (b.age[i] < POUR) this.#pour(f, i, b.age[i], dt);
        b.age[i] += dt;
        if (this.mode === 'red') this.#pool(f, b, i, dt);
      }
      if (this.mode === 'red' && !f.alive) this.#pool(f, b, 2, dt);
      if (f.alive && this.mode !== 'off') {
        this.#drip(f, b, dt);
        if (f.gush && !(f.nerve > 0)) this.#beat(f, b, dt);
      }
    }
    if (this.bodies.size > view.fighters.length) for (const [id, b] of this.bodies) if (b.seen !== view.time) this.bodies.delete(id);
  }

  /** One frame of a cut pouring, from both sides of it, in time with a racing heart. */
  #pour(f, i, age, dt) {
    const beat = Math.max(0, Math.sin(age * TAU * 1.9 + 0.7));
    const pulse = 0.16 + 0.84 * beat * beat;
    const fade = (1 - age / POUR) ** 1.4;
    onPart(f.pos, f.rot, PARTS[i].parent, PARTS[i].fromParent, P);
    turn(f.rot, PARTS[i].parent, OUT[i], D);
    this.#gush(f, P, D, POWER[i] * fade * pulse * dt, (i ? 2.4 : 4.4) * (0.3 + 0.7 * pulse * fade), i ? 1 : 1.15);
    const rest = 1 - age / (POUR * 0.6);
    if (rest <= 0) return;
    onPart(f.pos, f.rot, i, PARTS[i].toJoint, P);
    turn(f.rot, i, TOP, D);
    this.#gush(f, P, D, POWER[i] * 0.45 * rest * pulse * dt, 1.9 * (0.35 + 0.65 * pulse * rest), 0.85);
  }

  /** Everything on a fighter that has to be tied off, spurting with every beat of a heart that has less and less to pump. */
  #beat(f, b, dt) {
    b.beat = (b.beat + dt * (1.25 + 1.15 * (1 - f.blood / 100))) % 1;
    const push = b.beat < 0.34 ? Math.sin((b.beat / 0.34) * Math.PI) : 0;
    for (let r = 0; r < REGION_COUNT; r++) {
      if (!(f.gush & (1 << r))) continue;
      const [part, at, out] = HOLES[r];
      // The highest cut that this limb has: the whole of it, or only its lower half.
      const cut = r < 3 ? -1 : f.off & (1 << part) ? part : f.off & (1 << (part + 1)) ? part + 1 : -1;
      if (cut >= 0) {
        if (b.age[cut] < FRESH) continue;
        onPart(f.pos, f.rot, PARTS[cut].parent, PARTS[cut].fromParent, P);
        turn(f.rot, PARTS[cut].parent, OUT[cut], D);
      } else {
        onPart(f.pos, f.rot, part, at, P);
        turn(f.rot, part, out, D);
      }
      this.#gush(f, P, D, (push * 62 + 2) * dt, 0.5 + 2.3 * push, 0.9);
    }
  }

  #gush(f, p, d, amount, speed, size) {
    const { box } = this;
    let n = Math.floor(amount * box.many + box.rnd());
    if (!n) return;
    if (this.mode === 'off') {
      if (box.rnd() < 0.12) box.sprites.add(LOOK.dust, p[0], p[1], p[2], d[0], d[1], d[2], 0.5, WHITE.screen);
      return;
    }
    box.under(p, 0.1);
    const paper = this.mode === 'confetti';
    if (paper) n = Math.ceil(n * 0.4);
    const colors = paper ? this.#colors(f) : null;
    for (; n > 0; n--) {
      const c = box.cone(d, 0.17);
      const v = speed * box.range(0.75, 1.2);
      if (paper) box.chips.add(CHIP.paper, p[0], p[1], p[2], c[0] * v * 1.9, c[1] * v * 1.9 + 0.6, c[2] * v * 1.9, 0.9, colors[Math.floor(box.rnd() * 3)].light, box.floor.y, box.floor.index);
      else box.drops.add(DROP.blood, p[0], p[1], p[2], c[0] * v, c[1] * v + 0.4, c[2] * v, size * box.range(0.7, 1.25), (box.rnd() < 0.75 ? BLOOD : DARK_BLOOD).light, box.floor.y, box.floor.index);
    }
  }

  /** A puddle spreads under a body or a lost limb once it has come to rest. */
  #pool(f, b, i, dt) {
    if (b.pooled & (1 << i)) return;
    const { box } = this;
    const k = i * 3;
    const d = Math.abs(f.pos[k] - b.at[k]) + Math.abs(f.pos[k + 1] - b.at[k + 1]) + Math.abs(f.pos[k + 2] - b.at[k + 2]);
    b.at[k] = f.pos[k];
    b.at[k + 1] = f.pos[k + 1];
    b.at[k + 2] = f.pos[k + 2];
    b.rest[i] = d < 0.9 * dt + 0.0005 ? b.rest[i] + dt : 0;
    if (b.rest[i] < 0.35) return;
    b.rest[i] = 0;
    // The middle of a body, or the open end of a limb.
    if (i === 2) {
      P[0] = (f.pos[3] + f.pos[6]) / 2;
      P[1] = (f.pos[4] + f.pos[7]) / 2;
      P[2] = (f.pos[5] + f.pos[8]) / 2;
    } else onPart(f.pos, f.rot, i, PARTS[i].toJoint, P);
    const hit = box.under(P, 0.05);
    if (!hit || P[1] - hit.y > 0.45) return;
    b.pooled |= 1 << i;
    box.mark('puddle', P, i === 2 ? box.range(1.05, 1.25) : i ? 0.34 : 0.42, i === 2 ? 9 : 5, BLOOD);
  }

  /** Someone who is badly hurt leaves a trail. */
  #drip(f, b, dt) {
    let worst = 0;
    let part = 1;
    for (let i = 0; i < PART_COUNT; i++) {
      if (f.hurt[i] > worst && !(f.off & (1 << i))) {
        worst = f.hurt[i];
        part = i;
      }
    }
    const need = Math.max(worst > 0.5 ? worst : 0, f.blood < 45 ? 1 - f.blood / 60 : 0);
    if (!need || f.protect) return;
    b.drip += dt * need * 5;
    if (b.drip < 1) return;
    b.drip = this.box.rnd() * 0.5;
    const { box } = this;
    const r = PARTS[part].r * 0.9;
    P[0] = f.pos[part * 3] + box.range(-r, r);
    P[1] = f.pos[part * 3 + 1] - r * 0.6;
    P[2] = f.pos[part * 3 + 2] + box.range(-r, r);
    box.under(P);
    const paper = this.mode === 'confetti';
    const colors = this.#colors(f);
    if (paper) box.chips.add(CHIP.paper, P[0], P[1], P[2], 0, 0, 0, 0.8, colors[Math.floor(box.rnd() * 3)].light, box.floor.y, box.floor.index);
    else box.drops.add(DROP.blood, P[0], P[1], P[2], f.vel[0] * 0.5, 0, f.vel[2] * 0.5, 0.7, BLOOD.light, box.floor.y, box.floor.index);
  }

  /** Something has come down: leave a mark, or make the mark that is already there bigger. */
  #land(x, y, z, vx, vy, vz, size, hit, r, g, b) {
    const { box } = this;
    const { stains } = box;
    const color = [r, g, b];
    if (this.mode === 'confetti') {
      if (box.rnd() > 0.45) return;
      const a = box.rnd() * TAU;
      stains.add(box.rnd() < 0.5 ? 'papersA' : 'papersB', x, y, z, hit.n, [Math.cos(a), 0, Math.sin(a)], box.range(0.26, 0.42), 0.05, color, hit.b);
      return;
    }
    if (size < 0.03 && box.rnd() < 0.5) return;
    const wide = Math.min(0.42, size * 4.6 * box.range(0.8, 1.3));
    if (stains.feed('splatA', x, y, z, wide, 0.62, hit.b) || stains.feed('splatB', x, y, z, wide, 0.62, hit.b)) return;
    const v = Math.hypot(vx, vz);
    if (v > 2.4 && v > -vy * 0.8 && wide > 0.12) {
      stains.add(box.rnd() < 0.5 ? 'skidA' : 'skidB', x + (vx / v) * wide * 0.4, y, z + (vz / v) * wide * 0.4, hit.n, [vx / v, 0, vz / v], wide * 1.7, 0.1, color, hit.b);
      return;
    }
    const a = box.rnd() * TAU;
    const pic = wide < 0.14 ? (box.rnd() < 0.5 ? 'spotsA' : 'spotsB') : ['splatA', 'splatB', 'splatC'][Math.floor(box.rnd() * 3) % 3];
    stains.add(pic, x, y, z, hit.n, [Math.cos(a), 0, Math.sin(a)], pic.startsWith('spots') ? wide * 1.5 : wide, 0.14, color, hit.b);
  }
}
