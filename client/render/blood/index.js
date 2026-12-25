// Everything that comes out of a fighter: drops and strings thrown along the blade, a jet from an open artery that beats
// with the heart and gets weaker, drips, stains, pools, footprints, smears, blood on the blade. How it looks is in
// drops.js (in the air) and marks.js (on things); this file decides what happens when.
//
//   level   'real'  all of it
//           'mild'  a few dark drops and small stains: no jets, no pools, no flesh
//           'off'   none: threads of cloth and dust show the same hits just as clearly
import { PARTS, PART_COUNT } from '../../../shared/constants.js';
import { INJURIES, REGION_COUNT } from '../../../shared/injury.js';
import { onPart, turn } from '../../../shared/rig.js';
import { qRotInv } from '../../../shared/math3.js';
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { LOOK, PLAYER, SOOT, WHITE } from '../fx/looks.js';
import { solid } from '../fx/solids.js';
import { Drops } from './drops.js';
import { Marks } from './marks.js';

/** What the page's setting calls them, now and before. */
const LEVELS = { real: 'real', red: 'real', mild: 'mild', confetti: 'mild', off: 'off' };
const ROOM = { ultra: [900, 420, 1.15], high: [760, 360, 1], medium: [480, 260, 0.75], low: [230, 130, 0.45] }; // drops, marks, how many of each handful

/** How freely each kind of blow draws blood. */
const FLOW = { cut: 1, stab: 0.75, saw: 0.35, shot: 0.8, blast: 1, blunt: 0.22, punch: 0.12, kick: 0.12, butt: 0.14, train: 1.3, hand: 0.2, sign: 0.3, fall: 0.15 };
const OPENS = { cut: 1, stab: 1, saw: 1, shot: 1, blast: 1, train: 1 };

/** Which way it pours out of what is left of the body when part i is gone, in the axes of the parent part. */
const OUT = PARTS.map((p, i) => {
  const side = Math.sign(p.pos[0]);
  if (i === 0) return [0.12, 1, 0.1];
  if (i === 3 || i === 5) return [side * 0.9, 0.3, 0.3];
  if (i === 7 || i === 9) return [side * 0.45, -0.75, 0.5];
  return [0, -0.94, 0.34];
});
const UP = [0, 1, 0];
/** Pieces per second at the height of a beat, and how fast they leave: neck, upper arm and thigh have the big arteries. */
const POWER = [130, 0, 0, 110, 90, 110, 90, 120, 90, 120, 90];
const SPEED = [4.2, 0, 0, 2.9, 2.4, 2.9, 2.4, 2.8, 2.2, 2.8, 2.2];
const POUR = 6; // seconds until only drips are left

/** Where a wound that bleeds until it is tied off sits, by REGION: [part, point on it, way out], in the axes of that part. */
const HOLES = [
  [1, [0.05, 0.24, 0.1], [0.25, 0.55, 0.85]],
  [1, [0, 0.02, 0.17], [0, 0.3, 1]],
  [2, [0, 0.03, 0.16], [0, 0.35, 1]],
  [3, [-0.03, -0.02, 0.06], [-0.5, 0.35, 0.8]],
  [5, [0.03, -0.02, 0.06], [0.5, 0.35, 0.8]],
  [7, [-0.02, 0, 0.09], [-0.3, 0.35, 0.9]],
  [9, [0.02, 0, 0.09], [0.3, 0.35, 0.9]],
];

const FIBRE = solid({ life: [0.5, 1.1], size: [0.0018, 0.0018, 0.015], vary: 0.6, fall: 3, drag: 4.5, sway: 1, spin: 10, bounce: 0 });

const DROPS = ['dropA', 'dropB', 'dropC', 'dropD'];
const TAILS = ['tailC', 'tailA', 'tailB'];
const TAU = Math.PI * 2;
const P = [0, 0, 0];
const D = [0, 0, 0];
const E = [0, 0, 0];
const S = [0, 0, 0];
const N = [0, 0, 0];
/** Used again for every piece: nothing is allocated while it bleeds. */
const O = { life: 2.5, mate: -1, floor: -1e6, kind: 0, mark: 1, age: 0 };

export class Blood {
  constructor({ stage, scene, quality, level, box }) {
    const [drops, marks, many] = ROOM[quality] || ROOM.high;
    this.stage = stage;
    this.box = box;
    this.many = many;
    this.level = level;
    this.marks = new Marks({ scene, max: marks });
    this.drops = new Drops({ scene, max: drops, rnd: box.rnd, onLand: (p, v, r, hit) => this.#land(p, v, r, hit) });
    this.drops.onFly = (...a) => this.#strikes(...a);
    /** Set by whoever draws the people: fighter id -> their Paint, or nothing. */
    this.coat = null;
    this.bodies = new Map(); // fighter id -> what it has lost, when, and what is bleeding
    this.pools = []; // the places where a lot has landed: they grow together instead of piling up
    this.recent = new Float32Array(24 * 3).fill(1e6);
    this.at = 0;
    this.view = null;
    this.sky = [0.1, 0.1, 0.12];
    this.foot = 0;
    this.blow = [0, 0, 1];
  }

  get level() {
    return this.is;
  }

  set level(v) {
    this.is = LEVELS[v] || 'real';
  }

  /** The stage calls it `mode`. */
  set mode(v) {
    this.level = v;
  }

  reset() {
    this.drops.clear();
    this.marks.clear();
    this.bodies.clear();
    this.pools.length = 0;
    this.recent.fill(1e6);
  }

  // Events ----------------------------------------------------------------------------------------

  event(e, view) {
    this.view = view;
    if (e.k === 'hit') this.#hit(e, this.#who(e.f));
    else if (e.k === 'sever') this.#sever(e, this.#who(e.f));
    else if (e.k === 'injury') this.#burst(e);
    else if (e.k === 'step') this.#step(e);
  }

  #who(id) {
    for (const f of this.view.fighters) if (f.id === id) return f;
    return null;
  }

  #hit(e, f) {
    const { p, d, kind } = e;
    const a = Math.min(1.6, (e.dmg / 34) * (FLOW[kind] ?? 0.4));
    if (a < 0.04) return;
    this.blow = d;
    this.box.under(p);
    const open = OPENS[kind];
    this.#cloth(p, d, a, f);
    this.#wound(e, f, a);
    if (this.is === 'off') return;
    // Mostly along the blow and a little upwards; out of the skin, never into it.
    D[0] = d[0];
    D[1] = d[1] * 0.7 + 0.22 + (e.neck ? 0.4 : 0);
    D[2] = d[2];
    if (this.is === 'mild') {
      this.#scatter(p, D, 3 + a * 6, 0.5, 1, 3, 0.0022);
      return;
    }
    if (!open) {
      this.#scatter(p, D, 3 + a * 26, 0.6, 1, 3.6, 0.0022);
      if (e.part === 0) this.#string(p, D, 0.5, 2.6, 6, 0.0018);
      return;
    }
    if (kind === 'stab') {
      // It comes back out the way the blade went in.
      D[0] = -d[0] * 0.8;
      D[1] = 0.35;
      D[2] = -d[2] * 0.8;
      this.#scatter(p, D, 8 + a * 22, 0.55, 0.6, 3, 0.0026);
      for (let i = this.#count(1 + a * 2); i > 0; i--) this.#string(p, D, 0.3, 2.2, 9, 0.0024);
    } else if (kind === 'shot') {
      this.#scatter(p, D, 14 + a * 26, 0.3, 3, 9, 0.002);
      this.#mist(p, D, 5, 4, 0.09);
      D[0] = -d[0];
      D[1] = 0.3;
      D[2] = -d[2];
      this.#scatter(p, D, 5 + a * 6, 0.6, 1, 3.5, 0.0016);
    } else {
      const strings = kind === 'saw' ? 1 : 2 + a * 4;
      for (let i = this.#count(strings); i > 0; i--) this.#string(p, D, 0.45, 3.2 + a * 1.6, 11, 0.0028);
      this.#scatter(p, D, 14 + a * 40, 0.5, 1, 4.4 + a * 1.8, 0.003);
      if (a > 0.25) this.#mist(p, D, 2 + a * 3, 2.6, 0.08);
      this.#blade(e, a);
    }
    if (a > 0.7) this.#behind(p, d, a);
  }

  /** Part e.part has just come off. What pours afterwards is done in `update`, which follows the body. */
  #sever(e, f) {
    const { p, d } = e;
    this.box.under(p);
    if (f) {
      const b = this.#body(f);
      b.age[e.part] = 0;
    }
    this.#cloth(p, d, 1.6, f);
    const paint = this.coat?.(e.f);
    if (paint && f && this.is === 'real') paint.sever(e.part, PARTS[e.part].toJoint, this.#down(f, e.part));
    if (this.is === 'off') {
      this.box.spray(LOOK.dust, 4, p, UP, 0.8, 0.5, 1.6, 1.1, [WHITE]);
      return;
    }
    D[0] = d[0];
    D[1] = d[1] * 0.6 + 0.35 + (e.part ? 0 : 0.4);
    D[2] = d[2];
    if (this.is === 'mild') {
      this.#scatter(p, D, 14, 0.6, 1, 3.6, 0.0026);
      return;
    }
    for (let i = this.#count(9); i > 0; i--) this.#string(p, D, 0.5, 4.6, 14, 0.0034);
    this.#scatter(p, D, 80, 0.55, 1, 6, 0.0036);
    this.#mist(p, D, 7, 3, 0.11);
    this.#behind(p, d, 1.4);
    this.#blade(e, 1.4);
  }

  /** An organ or an artery opened: one burst out of the wound. Tendons and bones do not bleed more than the cut itself. */
  #burst(e) {
    if (this.is !== 'real' || !gushes(e.j)) return;
    this.box.under(e.p);
    D[0] = -this.blow[0] * 0.8;
    D[1] = 0.55;
    D[2] = -this.blow[2] * 0.8;
    for (let i = this.#count(3); i > 0; i--) this.#string(e.p, D, 0.16, 3.4, 13, 0.003);
    this.#scatter(e.p, D, 14, 0.35, 1, 3.4, 0.003);
  }

  // Handfuls --------------------------------------------------------------------------------------

  #count(n) {
    return Math.max(1, Math.round(n * this.many));
  }

  #set(floor) {
    O.life = 2.5;
    O.mate = -1;
    O.floor = floor;
    O.kind = 0;
    O.mark = 1;
    O.age = 0;
    return O;
  }

  /** n single drops round direction d. Most are small; the bigger ones are rare and slower. */
  #scatter(p, d, n, spread, slow, fast, size) {
    const { box, drops } = this;
    const o = this.#set(box.floor.y);
    for (let i = this.#count(n); i > 0; i--) {
      const c = box.cone(d, spread);
      const big = box.rnd();
      const r = size * (0.32 + 0.9 * big * big);
      const v = slow + (fast - slow) * box.rnd() * (1.15 - 0.45 * big);
      // Small ones only leave a mark now and then: a patch of fine spray stands for them.
      o.mark = big > 0.45 || box.rnd() < 0.25 ? 1 : 0;
      o.life = 1.2 + box.rnd() * 1.6;
      drops.add(p[0], p[1], p[2], c[0] * v, c[1] * v, c[2] * v, r, o);
    }
  }

  /** One string: pieces that leave one after the other in the same direction, the first ones fastest, and so tear apart in the air. */
  #string(p, d, spread, speed, n, r) {
    const { box, drops } = this;
    const c = box.cone(d, spread);
    const x = c[0];
    const y = c[1];
    const z = c[2];
    const v = speed * box.range(0.6, 1.2);
    const slack = box.range(0.25, 0.6);
    const bend = box.range(-0.5, 0.5);
    const o = this.#set(box.floor.y);
    const count = Math.max(4, Math.round(n * box.range(0.6, 1.2)));
    let mate = -1;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const s = v * (1 - slack * t);
      o.mate = mate;
      o.mark = i % 2;
      const k = (t - 0.5) * bend;
      mate = drops.add(p[0], p[1], p[2], x * s - z * k, y * s, z * s + x * k, r * (0.55 + 0.75 * Math.sin(Math.PI * (0.15 + 0.85 * t))) * box.range(0.8, 1.15), o);
    }
  }

  #mist(p, d, n, speed, size) {
    const { box, drops } = this;
    const o = this.#set(-1e6);
    o.kind = 1;
    o.mark = 0;
    for (let i = this.#count(n); i > 0; i--) {
      const c = box.cone(d, 0.5);
      const v = speed * box.range(0.4, 1.3);
      o.life = box.range(0.18, 0.4);
      drops.add(p[0], p[1], p[2], c[0] * v, c[1] * v, c[2] * v, size * box.range(0.6, 1.3), o);
    }
  }

  /** Threads out of whatever they were wearing: this is what a hit looks like when there is no blood to see. */
  #cloth(p, d, a, f) {
    const { box } = this;
    const own = PLAYER[(f?.color ?? 0) % PLAYER.length];
    THREADS[0] = own;
    D[0] = d[0] * 0.8;
    D[1] = 0.35;
    D[2] = d[2] * 0.8;
    box.scatter(box.chips, FIBRE, (this.is === 'off' ? 10 : 4) * (0.5 + a), p, D, 0.7, 0.8, 3.2, this.is === 'off' ? 1.8 : 1, THREADS);
    if (this.is === 'off') box.spray(LOOK.dust, 1 + a * 2, p, D, 0.5, 0.5, 1.6, 0.55 + a * 0.3, [WHITE]);
  }

  /** Fine spray on the wall behind, if there is one close enough. The bigger drops find their own way there. */
  #behind(p, d, a) {
    const l = Math.hypot(d[0], d[2]);
    const { box } = this;
    if (l < 0.3 || !box.ground) return;
    D[0] = d[0] / l;
    D[1] = 0;
    D[2] = d[2] / l;
    const hit = box.ground.ray(p, D, 2.6);
    if (!hit || Math.abs(hit.n[1]) > 0.4) {
      // Nothing there: it comes down on the ground further on.
      const far = box.range(0.7, 1.3);
      S[0] = p[0] + D[0] * far;
      S[1] = p[1];
      S[2] = p[2] + D[2] * far;
      const floor = box.ground.floor(S[0], S[2], S[1]);
      if (floor && floor.y > p[1] - 2.2) this.marks.wait(this.marks.add('sprayB', S[0], floor.y, S[2], floor.n, D, 0.5 + a * 0.35, 0, undefined, floor.b, 0.9), 0.3);
      return;
    }
    E[0] = 0;
    E[1] = 1;
    E[2] = 0;
    const x = p[0] + D[0] * hit.t;
    const z = p[2] + D[2] * hit.t;
    const late = hit.t / 6;
    this.marks.wait(this.marks.add(a > 1 ? 'sprayA' : 'sprayB', x, p[1] + 0.08, z, hit.n, E, 0.4 + a * 0.3 + hit.t * 0.15, 0, undefined, hit.b, 0.95), late);
    if (a < 1) return;
    E[1] = -1;
    this.marks.wait(this.marks.add(box.rnd() < 0.5 ? 'runA' : 'runB', x, p[1] - 0.12, z, hit.n, E, box.range(0.35, 0.55), 5, undefined, hit.b), late + 0.1);
  }

  // Where it lands --------------------------------------------------------------------------------

  /** A drop of radius r has come down at p with speed v on `hit` {n, b}. The angle decides the shape of the mark. */
  #land(p, v, r, hit) {
    const { box, marks } = this;
    const n = hit.n;
    const up = n[1] > 0.7;
    if (up && this.#feed(p, r, hit)) return;
    const speed = Math.hypot(v[0], v[1], v[2]) || 1;
    const into = Math.abs(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / speed; // 1 = straight down on it
    // A drop spreads to several times its own width.
    const wide = r * 2 * (3.2 + Math.min(3, speed * 0.4)) * box.range(0.85, 1.2);
    if (into > 0.72) {
      const a = box.rnd() * TAU;
      E[0] = Math.cos(a);
      E[1] = up ? 0 : Math.sin(a);
      E[2] = Math.sin(a);
      marks.add(DROPS[(box.rnd() * 4) | 0], p[0], p[1], p[2], n, E, wide / 0.54, 0.06, undefined, hit.b, 1, 0.5);
    } else {
      const pic = into > 0.5 ? TAILS[0] : into > 0.32 ? TAILS[1] : TAILS[2];
      marks.add(pic, p[0], p[1], p[2], n, v, wide * 6.4 * (1.25 - into * 0.5), 0.05, undefined, hit.b, 1, 0.5);
    }
    // On a wall the fat ones run.
    if (!up && r > 0.0026 && box.rnd() < 0.35) {
      E[0] = 0;
      E[1] = -1;
      E[2] = 0;
      marks.add('runB', p[0], p[1] - 0.05, p[2], n, E, box.range(0.14, 0.3), 4, undefined, hit.b, 1, 0.1);
    }
  }

  /** Many drops in one place become a pool that spreads. Returns true when the drop has gone into one. */
  #feed(p, r, hit) {
    if (this.is !== 'real') return false;
    const m = hit.b?.m || null;
    for (const o of this.pools) {
      if (o.m !== m || Math.abs(o.y - p[1]) > 0.05) continue;
      const d = Math.hypot(o.x - p[0], o.z - p[2]);
      if (d > o.size * 0.33 + 0.03) continue;
      o.more += r * r * 420;
      return d < o.size * 0.3;
    }
    let near = 0;
    const l = this.recent;
    for (let i = 0; i < l.length; i += 3) if (Math.abs(l[i] - p[0]) + Math.abs(l[i + 2] - p[2]) < 0.17 && Math.abs(l[i + 1] - p[1]) < 0.05) near++;
    l[this.at] = p[0];
    l[this.at + 1] = p[1];
    l[this.at + 2] = p[2];
    this.at = (this.at + 3) % l.length;
    if (near < 7) return false;
    this.pool(p, hit, 0.16, 1.2);
    return true;
  }

  /** A pool of `size` metres at p, taking `time` seconds to spread. */
  pool(p, hit, size, time, most = 0.8) {
    const { box, marks } = this;
    const a = box.rnd() * TAU;
    E[0] = Math.cos(a);
    E[1] = 0;
    E[2] = Math.sin(a);
    const mark = marks.add(box.rnd() < 0.5 ? 'poolA' : 'poolB', p[0], hit.y ?? p[1], p[2], hit.n, E, size, time, undefined, hit.b, 1, 0.12);
    if (this.pools.length > 11) this.pools.shift();
    const o = { x: p[0], y: hit.y ?? p[1], z: p[2], m: hit.b?.m || null, size, more: 0, mark, serial: marks.next, wait: 0, most };
    this.pools.push(o);
    return o;
  }

  /** Lets the pools take in what has dripped into them, a few times a second. */
  #spread(dt) {
    const { marks, pools } = this;
    for (let i = pools.length - 1; i >= 0; i--) {
      const o = pools[i];
      if (marks.next - o.serial >= marks.max) {
        pools.splice(i, 1); // painted over
        continue;
      }
      o.wait -= dt;
      if (!o.more || o.wait > 0 || o.size >= o.most) continue;
      o.wait = 0.4;
      o.size = Math.min(o.most, Math.sqrt(o.size * o.size + Math.min(0.03, o.more)));
      o.more = 0;
      marks.grow(o.mark, o.size, 1.6);
    }
  }

  /** A drop in the air at x, y, z: has it struck somebody? They take the stain and the drop is gone. */
  #strikes(x, y, z, vx, vy, vz, r) {
    if (!this.coat) return false;
    for (const f of this.view.fighters) {
      const { pos } = f;
      if (Math.abs(pos[3] - x) > 0.7 || Math.abs(pos[5] - z) > 0.7) continue;
      for (let i = 0; i < PART_COUNT; i++) {
        const k = i * 3;
        const reach = PARTS[i].r + PARTS[i].hl * 0.6;
        const dx = x - pos[k];
        const dy = y - pos[k + 1];
        const dz = z - pos[k + 2];
        if (f.off & (1 << i) || dx * dx + dy * dy + dz * dz > reach * reach || dx * vx + dy * vy + dz * vz > 0) continue;
        const paint = this.coat(f.id);
        if (!paint) return false;
        S[0] = vx;
        S[1] = vy;
        S[2] = vz;
        E[0] = dx;
        E[1] = dy;
        E[2] = dz;
        this.#local(f, i, E);
        this.#local(f, i, S);
        paint.splash(i, E, S, r * 4);
        return true;
      }
    }
    return false;
  }

  #local(f, i, v) {
    const k = i * 4;
    Q[0] = f.rot[k];
    Q[1] = f.rot[k + 1];
    Q[2] = f.rot[k + 2];
    Q[3] = f.rot[k + 3];
    return qRotInv(Q, v, v);
  }

  /** Which way is down, in the axes of part i. */
  #down(f, i) {
    N[0] = 0;
    N[1] = -1;
    N[2] = 0;
    return this.#local(f, i, N);
  }

  /** The hole that a blow leaves in cloth and skin, handed on to whoever draws the person. */
  #wound(e, f, a) {
    const paint = f && this.coat?.(f.id);
    if (!paint || this.is === 'off') return;
    const k = e.part * 3;
    E[0] = e.p[0] - f.pos[k];
    E[1] = e.p[1] - f.pos[k + 1];
    E[2] = e.p[2] - f.pos[k + 2];
    S[0] = e.d[0];
    S[1] = e.d[1];
    S[2] = e.d[2];
    paint.wound(e.part, this.#local(f, e.part, E), this.#local(f, e.part, S), this.#down(f, e.part), e.kind, this.is === 'mild' ? a * 0.4 : a);
  }

  // On blades and feet ----------------------------------------------------------------------------

  /** The blade that did it keeps a film on both of its flats, which moves with it, and drips for a while. */
  #blade(e, a) {
    const f = this.#who(e.by);
    const w = WEAPON_LIST[f?.w];
    if (!w?.edge || w.kind === 'gun' || w.kind === 'fists') return;
    const b = this.#body(f);
    b.drips = Math.max(b.drips, 1.2 + a * 1.6);
    if (b.film === f.w) return;
    b.film = f.w;
    b.hold.p = f.wp;
    b.hold.q = f.wq;
    const flat = FLATS[w.key];
    if (!flat) return;
    const [pic, x, y, z, size, lean] = flat;
    for (let s = -1; s <= 1; s += 2) {
      // Worked out in the world, because that is what `add` takes; it turns them back by itself.
      P[0] = x * s;
      P[1] = y;
      P[2] = z;
      this.#held(f, P, true);
      S[0] = s;
      S[1] = 0;
      S[2] = 0;
      this.#held(f, S, false);
      E[0] = 0;
      E[1] = lean;
      E[2] = 1;
      this.#held(f, E, false);
      this.marks.add(pic, P[0], P[1], P[2], S, E, size, 0, undefined, null, 0.96, 1, b.hold);
    }
  }

  #held(f, v, place) {
    turn(f.wq, 0, v, v);
    if (!place) return;
    v[0] += f.wp[0];
    v[1] += f.wp[1];
    v[2] += f.wp[2];
  }

  /** Whoever walks through a pool carries it on for a few steps. */
  #step(e) {
    const f = this.#who(e.f);
    if (!f || this.is !== 'real') return;
    const b = this.#body(f);
    // The foot that stands lower is the one that has just come down.
    const side = f.pos[8 * 3 + 1] < f.pos[10 * 3 + 1] ? 8 : 10;
    if (f.off & (1 << side)) return;
    onPart(f.pos, f.rot, side, SOLE, P);
    for (const o of this.pools) if (Math.hypot(o.x - P[0], o.z - P[2]) < o.size * 0.36 + 0.08 && Math.abs(o.y - P[1]) < 0.3) b.feet = 7;
    if (!b.feet) return;
    const hit = this.box.ground?.floor(P[0], P[2], P[1] + 0.3);
    if (!hit || P[1] - hit.y > 0.3) return;
    D[0] = Math.sin(f.yaw);
    D[1] = 0;
    D[2] = Math.cos(f.yaw);
    this.marks.add('print', P[0] + D[0] * 0.06, hit.y, P[2] + D[2] * 0.06, hit.n, D, 0.29, 0, undefined, hit.b, (0.9 * b.feet) / 7);
    b.feet--;
  }

  // What goes on by itself ------------------------------------------------------------------------

  #body(f) {
    let b = this.bodies.get(f.id);
    if (!b) {
      // Anything already missing when we first see it was lost long ago.
      b = {
        off: f.off, age: new Float32Array(PART_COUNT).fill(99), carry: new Float32Array(PART_COUNT * 2), mate: new Int32Array(PART_COUNT * 2).fill(-1),
        rest: new Float32Array(PART_COUNT), at: new Float32Array(PART_COUNT * 3), drag: new Float32Array(PART_COUNT * 3), pooled: 0,
        drip: 0, beat: 0, seen: 0, feet: 0, film: 0, drips: 0, hold: { p: f.wp, q: f.wq },
      };
      b.drag.set(f.pos);
      this.bodies.set(f.id, b);
    }
    return b;
  }

  /** `pixel` is the width of a pixel one metre from the camera. */
  update(view, eye, pixel) {
    this.view = view;
    const { dt } = view;
    if (this.is !== 'off') {
      for (const f of view.fighters) {
        const b = this.#body(f);
        b.seen = view.time;
        const fresh = f.off & ~b.off;
        b.off = f.off;
        b.hold.p = f.wp;
        b.hold.q = f.wq;
        if (b.film && b.film !== f.w) b.film = 0;
        for (let i = 0; i < PART_COUNT; i++) {
          const bit = 1 << i;
          if (fresh & bit && b.age[i] > POUR) b.age[i] = 0;
          if (!(f.off & bit)) {
            b.age[i] = 99;
            if (i !== 2) b.pooled &= ~bit;
            continue;
          }
          if (this.is === 'real') {
            if (b.age[i] < POUR) this.#pour(f, b, i, b.age[i], dt);
            this.#still(f, b, i, dt);
          }
          b.age[i] += dt;
        }
        if (f.alive && !f.down) b.pooled &= ~LYING;
        if (this.is === 'real' && (!f.alive || (f.down && f.gush))) this.#still(f, b, 2, dt);
        if (f.alive) {
          this.#drip(f, b, dt);
          if (f.gush && this.is === 'real' && !(f.nerve > 0)) this.#beat(f, b, dt);
        }
        if (b.drips > 0) this.#blades(f, b, dt);
      }
      if (this.bodies.size > view.fighters.length) for (const [id, b] of this.bodies) if (b.seen !== view.time) this.bodies.delete(id);
      this.#spread(dt);
    }
    this.#light();
    this.marks.update(dt, this.sky);
    this.drops.update(dt, view.ground, eye, pixel);
  }

  /** The scene's light, for the drops, and what a wet surface mirrors. */
  #light() {
    const { sun, hemi, flashLight } = this.stage;
    const u = this.drops.uniforms;
    const k = 1 / Math.PI;
    this.sky[0] = hemi.color.r * hemi.intensity * k;
    this.sky[1] = hemi.color.g * hemi.intensity * k;
    this.sky[2] = hemi.color.b * hemi.intensity * k;
    if (!this.drops.alive) return;
    u.sky.value.setRGB(this.sky[0], this.sky[1], this.sky[2]);
    u.ground.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * k);
    u.sun.value.copy(sun.color).multiplyScalar(sun.intensity * k);
    u.toSun.value.copy(sun.position).sub(sun.target.position).normalize();
    u.lampAt.value.copy(flashLight.position);
    u.lamp.value.set(flashLight.color.r, flashLight.color.g, flashLight.color.b, flashLight.intensity * k);
  }

  /** One frame of a cut pouring, from both sides of it, in time with a racing heart. */
  #pour(f, b, i, age, dt) {
    const beat = Math.max(0, Math.sin(age * TAU * 1.7 + 0.9));
    const pulse = Math.min(1, beat * 1.5); // up at once, down slowly
    // What comes first in a beat is slow and gets overtaken: it falls in drops, and the stream starts behind it.
    if (pulse < 0.85) b.mate[i] = b.mate[PART_COUNT] = -1;
    const fade = (1 - age / POUR) ** 1.3;
    onPart(f.pos, f.rot, PARTS[i].parent, PARTS[i].fromParent, P);
    turn(f.rot, PARTS[i].parent, OUT[i], D);
    // It wanders a little, as anybody does who has just lost an arm.
    const w = Math.sin(age * 5.3 + i) * 0.09;
    D[0] += w;
    D[2] += Math.cos(age * 4.1 + i) * 0.09;
    this.#jet(f, b, i, P, D, POWER[i] * (0.12 + 0.88 * pulse) * (0.25 + 0.75 * fade), SPEED[i] * (0.12 + 0.88 * pulse) * (0.35 + 0.65 * fade), 0.0056, dt);
    if (i === 0) {
      // The other carotid.
      P[0] += 0.03;
      D[0] = D[0] * 0.6 - 0.16;
      this.#jet(f, b, PART_COUNT, P, D, 70 * pulse * fade, SPEED[0] * 0.8 * pulse * fade, 0.0042, dt);
    }
    // The piece that came off only runs empty.
    if (i === 0 || age > 2.2) return;
    onPart(f.pos, f.rot, i, PARTS[i].toJoint, P);
    turn(f.rot, i, UP, D);
    this.#jet(f, b, i + PART_COUNT, P, D, 40 * (1 - age / 2.2), 0.7 * (1 - age / 2.2), 0.003, dt);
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
      const slot = cut >= 0 ? cut : part;
      if (cut >= 0) {
        if (b.age[cut] < POUR * 0.8) continue;
        onPart(f.pos, f.rot, PARTS[cut].parent, PARTS[cut].fromParent, P);
        turn(f.rot, PARTS[cut].parent, OUT[cut], D);
      } else {
        onPart(f.pos, f.rot, part, at, P);
        turn(f.rot, part, out, D);
      }
      this.#jet(f, b, slot, P, D, push * 56 + 2, 0.25 + 1.7 * push, 0.0026, dt);
    }
  }

  /**
   * A stream out of p along d: `rate` pieces a second that hang together as long as they are close. `slot` tells one
   * stream of a fighter from the other.
   */
  #jet(f, b, slot, p, d, rate, speed, r, dt) {
    const { box, drops } = this;
    b.carry[slot] += rate * this.many * dt;
    let n = Math.floor(b.carry[slot]);
    b.carry[slot] -= n;
    if (!n) {
      if (rate < 20) b.mate[slot] = -1;
      return;
    }
    box.under(p, 0.1);
    const o = this.#set(box.floor.y);
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    const pieces = rate * this.many;
    for (; n > 0; n--) {
      o.age = Math.min(dt, (b.carry[slot] + n - 1) / pieces);
      // The stream sways as a whole: pieces that wander off by themselves would make it a zigzag.
      const t = this.view.time - o.age;
      const v = speed * (1 + 0.04 * Math.sin(t * 19 + slot));
      const x = (d[0] / l + 0.06 * Math.sin(t * 9 + slot * 2)) * v + f.vel[0] * 0.6;
      const y = (d[1] / l + 0.05 * Math.sin(t * 13 + slot)) * v;
      const z = (d[2] / l + 0.06 * Math.cos(t * 11 + slot * 3)) * v + f.vel[2] * 0.6;
      o.mate = b.mate[slot];
      o.mark = box.rnd() < 0.5 ? 1 : 0;
      // Whoever bleeds has moved on since.
      b.mate[slot] = drops.add(p[0] - f.vel[0] * o.age, p[1], p[2] - f.vel[2] * o.age, x, y, z, r * (0.92 + 0.12 * Math.sin(t * 47 + slot)), o);
      if (box.rnd() > 0.35) continue;
      // Little ones that leave the stream on the way.
      const s = speed * 0.07;
      o.mate = -1;
      drops.add(p[0], p[1], p[2], x + box.range(-s, s), y + box.range(-s, s), z + box.range(-s, s), r * box.range(0.3, 0.7), o);
    }
  }

  /** A pool spreads under a body or a lost limb once it lies still; one that is dragged along leaves a smear. */
  #still(f, b, i, dt) {
    const k = i * 3;
    const { box } = this;
    const move = Math.abs(f.pos[k] - b.at[k]) + Math.abs(f.pos[k + 1] - b.at[k + 1]) + Math.abs(f.pos[k + 2] - b.at[k + 2]);
    b.at[k] = f.pos[k];
    b.at[k + 1] = f.pos[k + 1];
    b.at[k + 2] = f.pos[k + 2];
    const dx = f.pos[k] - b.drag[k];
    const dz = f.pos[k + 2] - b.drag[k + 2];
    const far = Math.hypot(dx, dz);
    if (far > (i === 2 ? 0.24 : 0.15)) {
      b.drag[k] = f.pos[k];
      b.drag[k + 2] = f.pos[k + 2];
      if (far < 0.6 && b.age[i] < 20) {
        P[0] = f.pos[k] - dx * 0.5;
        P[1] = f.pos[k + 1];
        P[2] = f.pos[k + 2] - dz * 0.5;
        const hit = box.ground?.floor(P[0], P[2], P[1] + 0.05);
        if (hit && P[1] - hit.y < PARTS[i].r * 1.5) {
          E[0] = dx;
          E[1] = 0;
          E[2] = dz;
          this.marks.add(box.rnd() < 0.5 ? 'smearA' : 'smearB', P[0], hit.y, P[2], hit.n, E, i === 2 ? 0.42 : 0.24, 0, undefined, hit.b, i === 2 ? 0.8 : 0.7);
        }
      }
    }
    if (b.pooled & (1 << i)) return;
    b.rest[i] = move < 0.9 * dt + 0.0005 ? b.rest[i] + dt : 0;
    if (b.rest[i] < 0.3) return;
    b.rest[i] = 0;
    // Under the wound: the middle of a body, or the open end of a limb.
    if (i === 2) {
      P[0] = (f.pos[3] + f.pos[6]) / 2;
      P[1] = (f.pos[4] + f.pos[7]) / 2;
      P[2] = (f.pos[5] + f.pos[8]) / 2;
    } else {
      onPart(f.pos, f.rot, i, PARTS[i].toJoint, P);
      if (P[1] < f.pos[k + 1]) P[1] = f.pos[k + 1];
    }
    const hit = box.ground?.floor(P[0], P[2], P[1] + 0.05);
    if (!hit || P[1] - hit.y > 0.45) return;
    b.pooled |= 1 << i;
    if (i === 2) this.pool(P, hit, box.range(1.15, 1.35), 26, 1.5);
    else this.pool(P, hit, i ? 0.42 : 0.5, 12, 0.6);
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
    let need = Math.max(worst > 0.4 ? worst : 0, f.blood < 45 ? 1 - f.blood / 60 : 0);
    // An arm that is gone goes on dripping.
    for (let i = 3; i < PART_COUNT; i++) {
      if (f.off & (1 << i) && !(f.off & (1 << PARTS[i].parent)) && b.age[i] > POUR * 0.5 && b.age[i] < 40) {
        need = 1.2;
        part = -i;
      }
    }
    if (!need || f.protect) return;
    b.drip += dt * need * (this.is === 'mild' ? 1.5 : 4.5);
    if (b.drip < 1) return;
    b.drip = this.box.rnd() * 0.5;
    const { box } = this;
    if (part < 0) onPart(f.pos, f.rot, PARTS[-part].parent, PARTS[-part].fromParent, P);
    else {
      const r = PARTS[part].r * 0.8;
      P[0] = f.pos[part * 3] + box.range(-r, r);
      P[1] = f.pos[part * 3 + 1] - PARTS[part].hl;
      P[2] = f.pos[part * 3 + 2] + box.range(-r, r);
    }
    this.#fall(P, f.vel, 0.0034);
  }

  /** Drops from the end of a blade that has just been used. */
  #blades(f, b, dt) {
    const w = WEAPON_LIST[f.w];
    b.drips -= dt;
    if (!w?.edge || !b.film || this.box.rnd() > dt * 9 * Math.min(1, b.drips)) return;
    P[0] = 0;
    P[1] = 0;
    P[2] = w.edge[1] - this.box.rnd() * 0.1;
    this.#held(f, P, true);
    this.#fall(P, f.vel, 0.0026);
  }

  #fall(p, vel, r) {
    this.box.under(p, 0.05);
    this.drops.add(p[0], p[1], p[2], vel[0] * 0.5, -0.1, vel[2] * 0.5, r * this.box.range(0.7, 1.15), this.#set(this.box.floor.y));
  }
}

/** Tendons and bones do not bleed more than the cut itself; organs, throats and arteries (which have no entry) do. */
const DULL = new Set(['tendon', 'bone', 'ribs']);
const gushes = (bit) => !DULL.has(INJURIES.find((o) => o.bit === bit)?.key);

const LYING = 1 << 2; // the pelvis stands for the whole body
const Q = [0, 0, 0, 1];
const SOLE = [0, -0.25, 0.05];
const THREADS = [WHITE, SOOT];
/** Where the film sits on the flat of each blade: picture, half the thickness, y, z, length, slope. Round and toothed ones have none. */
const FLATS = {
  knife: ['film', 0.0092, 0, 0.19, 0.25, 0.03], machete: ['film', 0.0076, -0.012, 0.33, 0.4, 0],
  sword: ['film', 0.0086, 0.012, 0.76, 0.34, 0.07], axe: ['sprayA', 0.017, -0.12, 0.74, 0.17, 0],
};
