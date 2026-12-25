// The fight itself: who hits whom, what a guard or armour stops, what comes off, bullets, thrown weapons,
// explosions, weapon pads, hazards and fog. Runs at 60 steps a second on whichever device hosts.
// There is no randomness in here: the same inputs always give the same fight.
import { DT, HAND, PART, PARTS, PART_COUNT, SUBSTEPS, clamp, wrapAngle } from './constants.js';
import { WEAPONS, WEAPON_LIST, lever } from './weapons.js';
import { FOG, Ground, HOME, MAPS, PADS, clearZone, fogDepth, hazardVelocity, inHazard, padDelivery } from './maps.js';
import { Body, Joint, World, segments } from './physics.js';
import { BUTT, COUNTER, Fighter, GUARD, KICK, SHAVE, STOOP } from './fighter.js';
import { insideAt } from './anatomy.js';
import { BLEED, BOTTLE, FATAL, FORCE, REGION, REGION_OF, SHOCK, madeOf } from './injury.js';
import { GEAR, SLOTS, WINDED, coveredBy, letsThrough } from './gear.js';
import { LIFE, isAccident } from './life.js';
import { sweepOf, thrustOf } from './pose.js';
import {
  add, cross, dist, dot, len, mad, mix, norm, qConj, qMix, qMul, qRot, qRotInv, qZY, scale, set, sub,
} from './math3.js';

/** A blow does its listed damage at the usual speed of its weapon, less when slow, a little more when fast. */
const BLOW = { slow: 0.3, best: 1.15 };
const SWING = 2.04; // the end of a weapon is this much faster at its best than on average
const LOW = (1 << PART.THIGH_R) | (1 << PART.SHIN_R) | (1 << PART.THIGH_L) | (1 << PART.SHIN_L);
const ARMS = (1 << PART.ARM_R) | (1 << PART.FORE_R) | (1 << PART.ARM_L) | (1 << PART.FORE_L);
const NECK_AND_HEAD = 1 | (1 << PART_COUNT);
const CLASH = 0.06; // blows due to land within this many seconds of each other meet in the middle
const CREDIT = 8; // seconds during which a fall or bleeding out still counts for the last attacker
const REACH = 1.35; // how far Grab reaches
const MAX_ITEMS = 16;
const PINS = [[0, 0, 0], [0, 0.12, 0], [0, 0, 0.12]]; // where a weapon is fastened to a fist that has been cut off
const WIND = 18; // crushing points in chest or belly that knock the wind out of somebody

export class Sim {
  /**
   * mercy: seconds a beaten fighter lies there until whoever beat them decides, 0 = beaten is dead (One Life, see life.js).
   * ease: share of its weight that armour costs.
   */
  constructor({ map = HOME, arms = 'all', fogStart = Infinity, friendly = false, mercy = 0, ease = 1 } = {}) {
    this.map = MAPS[map];
    this.arms = arms;
    this.fogStart = fogStart;
    this.mercy = mercy;
    this.ease = ease;
    this.friendly = friendly;
    this.ground = new Ground(this.map);
    this.world = new World(this.ground);
    this.world.beforeSubstep = (h) => {
      for (const f of this.fighters) f.drive(h);
    };
    this.world.afterSubstep = (h, i) => this.#blades(h, (i + 1) / SUBSTEPS);
    this.t = 0; // round clock
    this.time = 0; // never goes back
    this.slow = 1;
    this.held = false; // true while the countdown holds the clock
    this.fighters = [];
    this.items = [];
    this.shots = [];
    this.events = [];
    this.nextId = 1;
    this.nextItem = 1;
    this.nextShot = 1;
    this.pads = this.map.pads.map(() => ({ n: -1, w: -1 }));
    this.tea = this.map.tea.map(() => ({ n: -1, on: false }));
    this.hazardHits = new Map();
    this.fogged = false;
  }

  emit(e) {
    this.events.push(e);
  }

  byId(id) {
    if (id < 0) return null;
    for (const f of this.fighters) if (f.id === id) return f;
    return null;
  }

  spawn(o) {
    const f = new Fighter(this, { id: this.nextId++, ...o });
    this.fighters.push(f);
    this.emit({ k: 'spawn', p: [...o.p], f: f.id });
    return f;
  }

  drop(f) {
    f.remove();
    this.fighters = this.fighters.filter((o) => o !== f);
    for (const it of this.items) {
      if (it.host?.f === f) this.#unhost(it);
      if (it.fist?.f === f) this.unclutch(it);
    }
  }

  /** One step of simulated time. Slow motion simply takes smaller steps. */
  step(dt = DT) {
    const h = dt * this.slow;
    const t0 = this.t;
    if (!this.held) this.t += h;
    this.time += h;
    this.ground.at(this.t, this.held ? 0 : h);
    for (const f of this.fighters) f.tick(h);
    this.#keepApart(h);
    this.#walls(h);
    this.#supplies();
    this.#carry();
    this.world.step(h);
    this.#items(h);
    this.#bullets(h);
    this.#hazards();
    this.#drain(h);
    if (this.mercy > 0) this.#verdicts(h);
    for (const f of this.fighters) f.settle();
    if (!this.held) for (const c of this.map.cues(t0, this.t)) this.emit({ ...c, k: 'cue' });
    if (!this.fogged && this.t > this.fogStart) {
      this.fogged = true;
      this.emit({ k: 'fog' });
    }
  }

  enemies(a, b) {
    return a !== b && (this.friendly || a.team < 0 || a.team !== b.team);
  }

  // ---------------------------------------------------------------- bodies against bodies and walls

  // Living fighters cannot stand inside each other.
  #keepApart(h) {
    const all = this.fighters;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (!a.controlled || !b.controlled) continue;
        const dx = b.pelvis.x - a.pelvis.x;
        const dz = b.pelvis.z - a.pelvis.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6 || Math.abs(b.pelvis.y - a.pelvis.y) > 1.1) continue;
        const nx = d > 1e-3 ? dx / d : 1;
        const nz = d > 1e-3 ? dz / d : 0;
        const closing = Math.max(0, (a.vel[0] - b.vel[0]) * nx + (a.vel[2] - b.vel[2]) * nz);
        const k = closing * 0.5 + (0.6 - d) * 60 * h;
        a.shunt(-nx * k, 0, -nz * k);
        b.shunt(nx * k, 0, nz * k);
      }
    }
  }

  // A living body meets scenery as one upright capsule from the knees to the shoulders.
  #walls(h) {
    for (const f of this.fighters) {
      if (!f.controlled) continue;
      const { x, y, z } = f.pelvis;
      const lo = f.legs ? y - 0.13 : y + 0.1;
      const hi = y + 0.55;
      for (const box of this.ground.boxes) {
        const hit = pushOut(box, x, lo, hi, z, 0.27);
        if (!hit) continue;
        const { nx, ny, nz, pen } = hit;
        if (ny > 0.75) continue; // standing on it: the legs deal with that
        const l = Math.hypot(nx, nz) || 1;
        f.shift((nx / l) * pen, 0, (nz / l) * pen);
        const v = this.ground.velocity(box, [x, y, z], V1);
        const into = ((f.vel[0] - v[0]) * nx + (f.vel[2] - v[2]) * nz) / l;
        if (into < 0) f.shunt((-into * nx) / l, 0, (-into * nz) / l);
        // Thrown hard into a wall.
        if (into < -7.5 && f.shove > 0) {
          this.wound(f, { part: PART.CHEST, dmg: (-into - 6) * 3, p: [x - nx * 0.2, y + 0.3, z - nz * 0.2], d: [-nx, 0, -nz], by: f.foe?.f ?? -1, w: 0, kind: 'fall' });
          f.stagger(0.35);
        }
      }
    }
  }

  // ---------------------------------------------------------------- blades, fists and boots

  #blades(h, k) {
    for (const f of this.fighters) {
      const { act } = f;
      if (!f.controlled) {
        f.live = false;
        continue;
      }
      if (f.kicking) this.#dropkick(f);
      const striking = act && act.phase === 'strike' && !act.done && (act.kind === 'slash' || act.kind === 'stab' || act.kind === 'saw');
      if (act && act.kind === 'boot' && act.phase === 'strike') this.#boot(f, act);
      if (!striking || !f.hand) {
        f.live = false;
        continue;
      }
      if (f.live) {
        set(f.grip0, f.grip1[0], f.grip1[1], f.grip1[2]);
        set(f.tip0, f.tip1[0], f.tip1[1], f.tip1[2]);
        f.edge(k, f.grip1, f.tip1);
      } else {
        f.edge(k, f.grip1, f.tip1);
        set(f.grip0, f.grip1[0], f.grip1[1], f.grip1[2]);
        set(f.tip0, f.tip1[0], f.tip1[1], f.tip1[2]);
        f.live = true;
      }
    }
    // Blades that meet stop each other before either gets through.
    this.#clashes();
    for (const f of this.fighters) {
      if (!f.live) continue;
      const { act } = f;
      if (!act || act.done || act.phase !== 'strike') f.live = false;
      else if (act.kind === 'saw') this.#saw(f, act, h);
      else {
        if (act.kind === 'stab') act.peak = Math.max(act.peak, f.weapon ? this.#thrust(f) / h : dist(f.tip0, f.tip1) / h);
        this.#sweep(f, act, h);
      }
    }
  }

  // How far a weapon has been pushed along itself in this substep. That is what drives a point in; swinging it aside does not.
  #thrust(f) {
    norm(sub(f.tip1, f.grip1, V1), V1, f.fr.f);
    return dot(sub(f.grip1, f.grip0, V2), V1);
  }

  // Follows the edge between two substeps and hits whatever it passes through.
  #sweep(f, act, h) {
    const { w } = f;
    const half = f.weapon ? w.w : 0.07;
    const steps = Math.min(4, Math.max(1, Math.ceil(dist(f.tip0, f.tip1) / 0.07)));
    for (const foe of this.fighters) {
      if (foe === f || act.done) continue;
      if (foe.alive && !this.enemies(f, foe)) continue;
      const reach = lever(w) + 2;
      const m = foe.pelvis;
      if ((m.x - f.pelvis.x) ** 2 + (m.z - f.pelvis.z) ** 2 > reach * reach && !foe.off && foe.alive) continue;
      let mask = act.seen.get(foe.id) || this.#ignores(act, foe);
      let close = 9;
      for (let s = 1; s <= steps && !act.done; s++) {
        mix(f.grip0, f.grip1, s / steps, E0);
        mix(f.tip0, f.tip1, s / steps, E1);
        let n = 0;
        for (let i = PART_COUNT; i >= 0; i--) {
          const bit = 1 << i;
          if (mask & bit || (i === PART_COUNT && foe.off & 1)) continue;
          const r = foe.capsule(i, C0, C1);
          segments(E0, E1, C0, C1, HIT);
          const gap = HIT.d - r - half;
          if (gap < close) close = gap;
          if (gap < 0) {
            const c = CONTACTS[n++];
            c.i = i;
            c.s = HIT.s;
            c.gap = gap - (i === act.aimed && act.aimedAt === foe.id ? 1 : 0);
            set(c.p, HIT.x, HIT.y, HIT.z);
          }
        }
        if (!n) continue;
        // What the player aimed at counts first, then whatever the edge is deepest into.
        for (let a = 1; a < n; a++) for (let b = a; b > 0 && CONTACTS[b].gap < CONTACTS[b - 1].gap; b--) [CONTACTS[b], CONTACTS[b - 1]] = [CONTACTS[b - 1], CONTACTS[b]];
        for (let a = 0; a < n && !act.done; a++) {
          const c = CONTACTS[a];
          if (mask & (1 << c.i)) continue;
          mask |= 1 << c.i;
          if (c.i === PART_COUNT || c.i === 0) mask |= NECK_AND_HEAD; // one blow lands on one or the other
          act.seen.set(foe.id, mask);
          this.#blow(f, act, foe, c, h, half);
          mask = act.seen.get(foe.id);
        }
      }
      if (foe.id !== act.aimedAt || act.hit || act.done) continue;
      if (close < act.near) act.near = close;
      else if (act.kind === 'slash' && close > act.near + 0.15) this.passed(f, act);
    }
  }

  // What a blow goes past, as bits of the parts. A thrust passes arms that are only in the way, and the head of somebody
  // bent double whose back it is meant for; a punch lands on what it was meant for or on nothing, so that a head that has
  // moved in time has got away.
  #ignores(act, foe) {
    if (act.aimedAt !== foe.id || act.aimed < 0) return 0;
    if (act.punch) return act.aimed === 0 || act.aimed === PART_COUNT ? ~NECK_AND_HEAD : act.aimed <= PART.PELVIS ? ~((1 << PART.CHEST) | (1 << PART.PELVIS)) : 0;
    if (act.kind !== 'stab' || ARMS & (1 << act.aimed)) return 0;
    return foe.bent && (act.aimed === PART.CHEST || act.aimed === PART.PELVIS) ? ARMS | NECK_AND_HEAD : ARMS;
  }

  /** A blow has gone by. Somebody who dodged it by a whisker has the attacker where they want them. */
  passed(f, act) {
    const foe = this.byId(act.aimedAt);
    if (act.shaved || !foe || !foe.controlled || act.near > SHAVE.gap || this.time - foe.dodged > SHAVE.fresh) return;
    act.shaved = true;
    foe.riposte = Math.max(foe.riposte, SHAVE.lasts);
    foe.earn(BOTTLE.shave);
    this.emit({ k: 'shave', p: [foe.chest.x, foe.chest.y, foe.chest.z], f: foe.id, by: f.id });
  }

  // One part met by one blade.
  #blow(f, act, foe, c, h, half) {
    const { w } = f;
    const { m } = act;
    const neck = c.i === PART_COUNT;
    const part = neck ? 0 : c.i;
    const body = foe.parts[part];
    // Speed of this point of the blade against the body it meets.
    for (let i = 0; i < 3; i++) V1[i] = (f.grip1[i] - f.grip0[i] + (f.tip1[i] - f.tip0[i] - f.grip1[i] + f.grip0[i]) * c.s) / h;
    body.velocityAt(c.p, V2);
    sub(V1, V2, V3);
    const speed = len(V3);
    const d = norm(V3, [0, 0, 0], f.fr.f);
    const stab = act.kind === 'stab';
    // The far end of a blade moves fastest: the usual speed is that of a point 70% of the way along it.
    // Biting into one part slows the swing down, but it still carries the force it began with.
    const usual = m.speed || (stab ? thrustOf(w).way / m.strike : ((SWING * (sweepOf(w)[1] - sweepOf(w)[0])) / m.strike) * (f.weapon ? 0.39 + lever(w) * 0.7 : 0.35));
    act.force = Math.max(act.force, (stab ? act.peak : speed) / usual);
    // Whoever is already past the point of a blade only gets its side.
    const power = clamp(act.force, BLOW.slow, BLOW.best) * (stab && f.weapon ? 0.4 + 0.6 * c.s : 1);
    const p = [c.p[0] - d[0] * half * 0.5, c.p[1] - d[1] * half * 0.5, c.p[2] - d[2] * half * 0.5];

    if (foe.controlled && !act.verdict.has(foe.id) && this.#countered(f, act, foe, p, d)) return;
    if (foe.controlled && !act.verdict.has(foe.id) && this.#meets(f, foe)) {
      this.#clash(f, foe, [(f.wp[0] + foe.wp[0]) / 2, (f.wp[1] + foe.wp[1]) / 2, (f.wp[2] + foe.wp[2]) / 2]);
      if (f.act !== act) return;
    }
    if (foe.controlled && !act.verdict.has(foe.id)) {
      act.verdict.set(foe.id, 1);
      act.judged = true;
      const verdict = this.#defend(f, foe, { p, d, stab, heavy: act.heavy, low: !neck && !!(LOW & (1 << part)), dmg: (stab ? m.stab : m.dmg) * (1 + act.charge * (m.heavy - 1)), w, act });
      if (verdict === 'stop') {
        act.done = true;
        return;
      }
      if (verdict === 'half') act.verdict.set(foe.id, 0.35);
      if (verdict === 'arms') {
        // Bare arms in the way of steel.
        act.verdict.set(foe.id, 0.5);
        const arm = !foe.isOff(PART.FORE_R) && dot(d, foe.fr.r) < 0 ? PART.FORE_R : PART.FORE_L;
        this.wound(foe, { part: arm, dmg: m.dmg * 0.8, p, d, by: f.id, w: w.id, kind: stab ? 'stab' : 'cut' });
      }
    }

    const kind = !f.weapon ? 'punch' : stab ? (w.sharp ? 'stab' : 'blunt') : w.sharp && !w.swat ? 'cut' : 'blunt';
    const sharp = kind === 'cut' || kind === 'stab';
    const soak = !sharp ? 0.15 : neck ? 0.35 : PARTS[part].soak;
    const share = clamp(act.energy / soak, 0, 1);
    act.energy -= soak;
    const aimed = !foe.alive || foe.id !== act.aimedAt || (act.marks & (1 << c.i)) !== 0;
    let dmg = (stab ? m.stab : m.dmg) * power * (0.35 + 0.65 * share) * (1 + act.charge * (m.heavy - 1));
    // What was aimed at takes the full blow, once. Whatever else it passes through gets off more lightly.
    if (!aimed && act.aimed >= 0) dmg *= part >= 3 && part <= 6 ? 0.42 : 0.6;
    else if (act.landed === foe.id) dmg *= 0.5;
    else act.landed = foe.id;
    dmg *= act.verdict.get(foe.id) ?? 1;
    if (act.weak) dmg *= act.weak; // it has already beaten another blade aside
    if (act.tired) dmg *= 0.6;
    dmg *= f.cond.force; // a broken arm hits less hard
    act.hit = true;
    act.drag = Math.max(act.drag, act.heavy ? 0.05 : 0.028); // the blade bites for a moment
    // The way the point takes through the body: from the hand to where it was sent, even if the blade is still swinging in.
    const thrust = stab ? { from: [...act.a], along: norm(sub(act.a, f.grip1), [0, 0, 0], d) } : null;
    this.wound(foe, { part, neck, dmg, p, d, thrust, by: f.id, w: w.id, kind, heavy: act.heavy, knock: m.knock * (act.heavy ? 1.5 : 1) * power });
    if (act.energy <= 0) act.done = true;
    // Blunt things stop at the first solid thump; only blades carry on through.
    else if (!sharp && act.landed === foe.id) act.seen.set(foe.id, ~0);
  }

  // The expert's parry: a quick cut swung at the side a blow comes from, just before it lands, beats it aside and
  // carries on. Swung the wrong way or at the wrong moment it is only a cut that comes too late.
  #countered(f, act, foe, p, d) {
    const answer = foe.act;
    if (!answer || answer.kind !== 'slash' || answer.charge > 0 || answer.phase === 'recover' || answer.aimedAt !== f.id) return false;
    if (answer.born <= act.born || this.time - answer.born > COUNTER.window || (f.weapon && !foe.weapon)) return false;
    if (act.kind === 'slash') {
      const { r } = foe.fr;
      const side = Math.atan2(-d[1], -(d[0] * r[0] + d[2] * r[2]));
      const x = (answer.b[0] - answer.a[0]) * r[0] + (answer.b[2] - answer.a[2]) * r[2];
      if (Math.abs(wrapAngle(Math.atan2(answer.b[1] - answer.a[1], x) - side)) > COUNTER.angle) return false;
    }
    act.done = true;
    f.recoil(0.5);
    if (f.cond.slack && f.weapon) this.#knockAway(f, p, foe);
    answer.sure = true; // nothing stops it now
    if (answer.phase === 'windup') answer.t = Math.max(answer.t, answer.T.windup - 0.04);
    foe.spend(COUNTER.puff);
    foe.earn(BOTTLE.counter);
    this.emit({ k: 'counter', p, d, f: foe.id, by: f.id });
    return true;
  }

  /**
   * What the defender's guard makes of a blow. Returns 'stop' (blocked or parried), 'half' (guard broken,
   * reduced damage), 'arms' (bare hands against steel) or 'hit'.
   */
  #defend(f, foe, blow) {
    if (!foe.guard || !foe.faces(f.middle())) return 'hit';
    const { p, d, heavy, w } = blow;
    if (foe.guard === 2) {
      this.#parry(f, foe, blow);
      return 'stop';
    }
    // Which side of the defender is it coming from? 0 = their right, PI/2 = above.
    let side;
    let centre = false;
    if (blow.stab) {
      const c = foe.chest;
      const right = (p[0] - c.x) * foe.fr.r[0] + (p[2] - c.z) * foe.fr.r[2];
      const up = p[1] - c.y;
      side = Math.atan2(up, right);
      centre = Math.hypot(up, right) < 0.17; // straight at the chest: no side to speak of
    } else side = Math.atan2(-d[1], -(d[0] * foe.fr.r[0] + d[2] * foe.fr.r[2]));
    const angle = foe.guardAngle;
    const bare = foe.w.kind === 'fists';
    let quality;
    // Fists beside the face keep out what comes from the front and the sides. An uppercut goes up between them, and
    // whoever moves the head as well has to have moved it far enough.
    if (bare) quality = angle !== null || blow.low || blow.act.punch === 'uppercut' ? 'open' : 'plain';
    else if (blow.low) quality = angle !== null && Math.abs(wrapAngle(angle + Math.PI / 2)) < 1 ? 'strong' : 'open';
    else if (angle === null || centre) quality = 'plain';
    else {
      const off = Math.abs(wrapAngle(angle - side));
      quality = off < GUARD.side ? 'strong' : off > GUARD.wrong ? 'open' : 'plain';
    }
    if (quality === 'open') return 'hit';
    if (bare && w.sharp) return 'arms';
    if (quality === 'plain' && heavy && !bare) return this.#breakGuard(f, foe, p);
    const cost = blow.dmg * foe.w.guard * (quality === 'strong' ? 0.28 : 0.62) * (heavy && bare ? 1.6 : 1) * (f.weapon ? 1 : 0.5) * foe.cond.guard;
    foe.spend(cost);
    if (foe.puff <= 0) return this.#breakGuard(f, foe, p);
    if (heavy && foe.cond.slack && foe.weapon) this.#knockAway(foe, p, f); // stopped, but what a grip
    this.emit({ k: 'block', p, d, f: foe.id, by: f.id, w: w.id, h: heavy ? 1 : 0, s: quality === 'strong' ? 1 : 0 });
    foe.shunt(d[0] * 1.2, 0, d[2] * 1.2);
    foe.shove = Math.max(foe.shove, 0.1);
    f.recoil(quality === 'strong' ? 0.6 : 0.4);
    return 'stop';
  }

  #breakGuard(f, foe, p) {
    this.emit({ k: 'guard', p, f: foe.id, by: f.id });
    foe.spend(20);
    foe.stagger(0.75);
    return 'half';
  }

  // What a parry is worth to whoever made it. Returns whether it was spot on: pressed at the very last moment.
  #reward(foe) {
    const spotOn = this.time - foe.pressed <= GUARD.spotOn;
    foe.puff = Math.min(100, foe.puff + (spotOn ? 26 : 15));
    foe.riposte = 0.9;
    foe.earn(spotOn ? BOTTLE.spotOn : BOTTLE.parry);
    return spotOn;
  }

  #parry(f, foe, { p, d, heavy }) {
    const spotOn = this.#reward(foe);
    this.emit({ k: 'parry', p, d, f: foe.id, by: f.id, s: spotOn ? 1 : 0 });
    foe.guard = 1;
    f.spend(spotOn ? 18 : 10);
    if (f.weapon && (heavy || !foe.weapon || f.cond.slack)) {
      const { w, ammo, fuel } = f.weapon;
      if (!foe.weapon) {
        this.emit({ k: 'disarm', p, f: f.id, w: w.id });
        foe.arm(w.key, ammo, fuel); // caught it
        f.arm('fists');
      } else this.#knockAway(f, p, foe);
    }
    f.stagger((heavy ? 0.75 : 0.55) + (spotOn ? 0.2 : 0), true);
    f.shunt(foe.fr.f[0] * 2.4, 0, foe.fr.f[2] * 2.4);
    f.shove = 0.2;
  }

  // Out of f's hand it goes, to the side of whoever did that.
  #knockAway(f, p, by) {
    this.emit({ k: 'disarm', p, f: f.id, w: f.w.id });
    this.#letGo(f, [by.fr.r[0] * 3.2, 4.4, by.fr.r[2] * 3.2], 14);
  }

  // Two blades meeting in mid-air: the heavier blow wins, equals bounce.
  #clashes() {
    const all = this.fighters;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (!a.live || !b.live || !a.weapon || !b.weapon || !this.enemies(a, b)) continue;
        if (a.act.kind === 'saw' || b.act.kind === 'saw' || a.act.judged || b.act.judged || a.act.done || b.act.done) continue;
        if (a.act.kind === 'stab' && b.act.kind === 'stab') continue;
        let near = 9;
        for (let k = 1; k <= 6 && near > 0.17; k++) {
          mix(a.grip0, a.grip1, k / 6, E0);
          mix(a.tip0, a.tip1, k / 6, E1);
          mix(b.grip0, b.grip1, k / 6, C0);
          mix(b.tip0, b.tip1, k / 6, C1);
          near = segments(E0, E1, C0, C1, HIT).d;
        }
        if (near <= 0.17) this.#clash(a, b, [HIT.x, HIT.y, HIT.z]);
      }
    }
  }

  #clash(a, b, p) {
    this.emit({ k: 'clash', p, f: a.id, by: b.id });
    const ha = a.act.heavy ? 1 : 0;
    const hb = b.act.heavy ? 1 : 0;
    if (ha >= hb) b.recoil(ha > hb ? 0.5 : 0.32);
    if (hb >= ha) a.recoil(hb > ha ? 0.5 : 0.32);
    if (ha > hb) a.act.weak = 0.7;
    if (hb > ha) b.act.weak = 0.7;
  }

  // Would foe's own blow have landed on f within a moment of f's? Then the two weapons meet instead.
  #meets(f, foe) {
    const { act } = foe;
    if (!f.weapon || !foe.weapon || !act || act.phase !== 'strike' || act.hit || act.done || act.aimedAt !== f.id) return false;
    if (act.kind !== 'slash' && act.kind !== 'stab') return false;
    const left = act.T.strike * 0.5 - act.t;
    return left > -0.04 && left < CLASH;
  }

  // Both boots in the chest. Beats a guard; a parry or a blade in the way beats it.
  #dropkick(f) {
    if (f.kickHit || f.air < KICK.reach) return;
    for (const foe of this.fighters) {
      if (!foe.alive || !this.enemies(f, foe)) continue;
      for (const shin of [PART.SHIN_R, PART.SHIN_L]) {
        if (f.isOff(shin)) continue;
        f.capsule(shin, P, V2); // the whole shin: up close the boots are through before the leg is straight
        for (const i of [1, 2, 0]) {
          const r = foe.capsule(i, C0, C1);
          segments(P, V2, C0, C1, HIT);
          if (HIT.d > r + 0.15) continue;
          f.kickHit = true;
          f.kicking = false;
          const d = norm([f.vel[0], 0, f.vel[2]], [0, 0, 0], f.fr.f);
          const p = [HIT.x, HIT.y, HIT.z];
          if (foe.controlled && foe.guard === 2 && foe.faces(f.middle())) {
            this.emit({ k: 'parry', p, d, f: foe.id, by: f.id, s: this.#reward(foe) ? 1 : 0 });
            f.knockDown(0.7);
            f.shunt(-d[0] * 6, 1, -d[2] * 6);
            return;
          }
          const guarded = foe.controlled && foe.guard && foe.faces(f.middle());
          if (guarded) this.#breakGuard(f, foe, p);
          this.wound(foe, { part: i, dmg: guarded ? 6 : 13, p, d, by: f.id, w: 0, kind: 'kick', heavy: true, knock: guarded ? 5 : 7.5 });
          if (foe.alive && !guarded) foe.knockDown(0.55);
          // The kicker bounces back onto their feet.
          f.shunt(-d[0] * 5 - f.vel[0] * 0.4, 1.5, -d[2] * 5 - f.vel[2] * 0.4);
          return;
        }
      }
    }
  }

  /** A headbutt at the moment it lands: through a guard and a parry, but not at somebody who has ducked or stepped away. */
  butt(f, act) {
    const foe = f.target;
    if (!foe || !foe.alive || !this.enemies(f, foe)) return;
    const m = foe.middle(V1);
    if (Math.hypot(m[0] - f.pelvis.x, m[2] - f.pelvis.z) > BUTT.reach || Math.abs(m[1] - f.pelvis.y) > 0.5 || foe.low || !f.faces(m)) return;
    act.hit = true;
    const a = f.parts[0];
    const b = foe.parts[0];
    const p = [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2];
    const d = [...f.fr.f];
    const back = foe.act;
    if (back && back.kind === 'butt' && (back.phase === 'strike' || back.t > back.T.windup - 0.16)) {
      this.emit({ k: 'butt', p, d, f: foe.id, by: f.id, s: 2 }); // two thick skulls
      f.stagger(0.4, true);
      foe.stagger(0.4, true);
      return;
    }
    const guarded = foe.controlled && foe.guard > 0 && foe.faces(f.middle());
    this.emit({ k: 'butt', p, d, f: foe.id, by: f.id, s: guarded ? 1 : 0 });
    this.wound(foe, { part: 0, dmg: 6, p, d, by: f.id, w: 0, kind: 'butt', knock: 2.4 });
    if (!foe.controlled) return;
    if (guarded) {
      foe.spend(25);
      f.earn(BOTTLE.butt);
    }
    foe.stagger(guarded ? 0.55 : 0.25);
  }

  #boot(f, act) {
    const shin = act.leg > 0 ? PART.SHIN_R : PART.SHIN_L;
    if (f.isOff(shin)) return;
    f.parts[shin].point([0, -0.22, 0.05], P);
    for (const foe of this.fighters) {
      if (!foe.alive || !this.enemies(f, foe) || act.seen.has(foe.id)) continue;
      for (let i = 0; i < PART_COUNT; i++) {
        const r = foe.capsule(i, C0, C1);
        segments(P, P, C0, C1, HIT);
        if (HIT.d > r + 0.13) continue;
        act.seen.set(foe.id, 1);
        const blow = { p: [HIT.x, HIT.y, HIT.z], d: [...f.fr.f], stab: true, heavy: false, low: !!(LOW & (1 << i)), dmg: 16, w: WEAPONS.fists, act };
        if (foe.controlled && this.#defend(f, foe, blow) === 'stop') return;
        this.wound(foe, { part: i, dmg: 16, p: blow.p, d: blow.d, by: f.id, w: 0, kind: 'kick', knock: 5 });
        return;
      }
    }
  }

  // The trimmer chews through whatever it touches.
  #saw(f, act, h) {
    act.bite ||= new Map();
    for (const foe of this.fighters) {
      if (foe === f || (foe.alive && !this.enemies(f, foe))) continue;
      const wait = act.bite.get(foe.id) || 0;
      if (wait > this.time) continue;
      let i = -1;
      let gap = 0;
      const p = [0, 0, 0];
      for (let k = PART_COUNT; k >= 0; k--) {
        if (k === PART_COUNT && foe.off & 1) continue;
        const r = foe.capsule(k, C0, C1);
        segments(f.grip1, f.tip1, C0, C1, HIT);
        const g = (HIT.d - r - f.w.w) / r;
        if (g >= gap) continue;
        gap = g;
        i = k;
        set(p, HIT.x, HIT.y, HIT.z);
      }
      if (i >= 0) {
        const d = [...f.fr.f];
        act.bite.set(foe.id, this.time + 0.1);
        if (foe.controlled && foe.guard && foe.weapon && foe.faces(f.middle())) {
          if (foe.guard === 2) this.#parry(f, foe, { p, d, heavy: true });
          else {
            foe.spend(7 * foe.w.guard);
            this.emit({ k: 'block', p, d, f: foe.id, by: f.id, w: f.w.id, h: 0, s: 0 });
            if (foe.puff <= 0) this.#breakGuard(f, foe, p);
          }
          continue;
        }
        const neck = i === PART_COUNT;
        this.wound(foe, { part: neck ? 0 : i, neck, dmg: f.w.dmg * 0.1, p, d, by: f.id, w: f.w.id, kind: 'saw', knock: 0.5 });
      }
    }
  }

  // ---------------------------------------------------------------- wounds

  /**
   * Hurts somebody. o = {part, neck, dmg, p, d, by, w, kind, heavy, knock, thrust: {from, along}, the line of the blade in
   * a stab}. Armour takes its share first; what is left cuts, goes deep and crushes (see injury.js), and every part
   * remembers what has been done to it.
   */
  wound(v, o) {
    const { part, neck = false, p, d, by, w, kind, heavy = false, knock = 0 } = o;
    if (v.protect > 0 || (v.controlled && v.frozen)) return;
    if (v.floor > 0) {
      if (by === v.mercy && v.floor < this.mercy - LIFE.grace) this.#end(v, o); // that was the answer
      return;
    }
    const def = PARTS[part];
    const place = neck ? PART_COUNT : part;
    const region = REGION_OF[place];
    const from = this.byId(by);
    if (v.alive && from && from !== v) v.foe = { f: by, w, t: this.time };

    // Bent over a weapon on the ground, with the back up and open: that is what they were waiting for.
    let { dmg } = o;
    if (v.bent && from && from !== v && this.#onBack(v, part, p)) {
      dmg *= STOOP.back;
      this.emit({ k: 'back', p, f: v.id, by });
    }
    const force = madeOf(kind).map((k) => k * dmg);
    force[FORCE.CRUSH] *= region === REGION.HEAD ? v.perks.skull : v.perks.bones;
    const felt = dmg * this.#armoured(v, place, force, from, o);
    const [cut, deep, crush] = force;

    const there = !v.isOff(part);
    if (def.hp) v.hurt[part] += (cut * WEAPON_LIST[w].hew * (neck ? 1.1 : part === 0 ? 0.7 : 1)) / def.hp;
    let off = def.hp > 0 && v.hurt[part] >= 1 && (v.off & (1 << part)) === 0;
    let lost = 0;
    let news = [];
    let end = '';
    if (v.alive) {
      lost = (cut * SHOCK[FORCE.CUT] + deep * SHOCK[FORCE.DEEP] + crush * SHOCK[FORCE.CRUSH]) * def.shock;
      v.blood -= lost;
      v.bleed += (cut * BLEED.cut + deep * BLEED.deep) * (neck ? 1.5 : 1);
      v.struck = place;
      news = v.inj.add(region, neck, cut, deep, crush, there);
      if (region === REGION.HEAD) {
        // Hit for six.
        if (heavy && kind === 'blunt' && crush >= FATAL.cold) off = true;
        else if (v.inj.harm[FORCE.DEEP][region] >= FATAL.brain) end = 'brain';
        else if (v.inj.harm[FORCE.CRUSH][region] >= FATAL.cold) end = 'cold';
      } else if (region === REGION.CHEST && deep >= FATAL.heart.blow && this.#heart(v, o.thrust || { from: p, along: d })) end = 'heart';
    }
    this.emit({ k: 'hit', p, d, f: v.id, part, by, w, kind, dmg: Math.round(lost || felt), h: heavy ? 1 : 0, neck: neck ? 1 : 0 });
    if (news.length) {
      v.refresh();
      if (!off && !end) for (const n of news) this.emit({ k: 'injury', p, f: v.id, by, j: n.bit, r: n.region, s: n.again ? 1 : 0, o: this.#ruined(v, part, n, p) });
    }

    v.jolt(part, [d[0], d[1] + 0.15, d[2]], Math.min(felt, 45) * (part < 3 ? 0.5 : 0.22), p);
    // Where mercy is allowed, a beaten head stays on until somebody means it.
    if (off && !(part === 0 && v.alive && this.#merciful(v, by))) this.sever(v, part, p, d, by, w);
    if (!v.alive) {
      for (const o2 of v.parts) o2.wake();
      return;
    }
    if (part === 0 && off) {
      this.kill(v, kind, by, w, true);
      this.#fling(v, d, knock * 0.6);
      return;
    }
    if (end !== '' || v.blood <= 0) {
      this.kill(v, end || kind, by, w, false);
      this.#fling(v, d, knock);
      return;
    }
    if (!v.controlled) return;
    // Reactions of the living.
    if (knock) {
      v.shunt(d[0] * knock * 0.62, Math.min(knock * 0.12, 1), d[2] * knock * 0.62);
      v.shove = Math.max(v.shove, 0.12 + knock * 0.025);
    }
    if (felt >= 3) {
      v.aid = 0; // so much for that bandage
      v.job = null;
    }
    if (region === REGION.CHEST || region === REGION.BELLY) {
      if (crush >= WIND) {
        v.spend(Math.min(30, crush * 0.8));
        v.puffWait = 1;
        this.emit({ k: 'winded', p, f: v.id, by });
      } else if (kind === 'punch') v.spend(crush * 0.8); // body work: it does not look like much, but it takes the legs away
    }
    const { act } = v;
    if (felt >= 7 && !act?.sure) {
      v.flinch = Math.max(v.flinch, 0.14 + Math.min(felt, 40) * 0.004);
      if (act && (act.kind === 'cock' || act.phase === 'windup')) {
        v.act = null;
        v.charge = 0;
      }
      if (v.kicking) v.kicking = false;
    }
    // Whoever lands first wins the exchange, but nothing light stops a heavy blow once it is on its way.
    if (felt >= 12 && act && act.phase === 'strike' && !act.hit && !act.sure && (heavy || !act.heavy)) v.act = null;
    if (kind === 'blunt' && heavy) {
      if (part === 0) v.stagger(0.55);
      else v.knockDown(0.45);
    } else if (part === 0 && (kind === 'blunt' || kind === 'punch') && felt > 11) v.stagger(0.28);
    // Cut in the leg while running or leaping.
    if (off && LOW & (1 << part)) v.knockDown(0.5);
  }

  // What armour makes of a blow: it takes its share of each force and wears out doing so, and stopping a blow costs
  // puff. Changes `force` and returns the share of the whole that gets through.
  #armoured(v, place, force, from, { p, d, by }) {
    if (!v.alive || v.load <= 0) return 1;
    const slot = coveredBy(v.kit, place, from ? v.faces(from.middle()) : d[0] * v.fr.f[0] + d[2] * v.fr.f[2] < 0);
    if (slot < 0) return 1;
    const lets = letsThrough(GEAR[SLOTS[slot]][v.kit[slot]]);
    let before = 0;
    let after = 0;
    for (let i = 0; i < 3; i++) {
      before += force[i];
      force[i] *= lets[i];
      after += force[i];
    }
    if (before <= 0) return 1;
    v.spend((before - after) * WINDED);
    v.life[slot] -= before - after;
    this.emit({ k: 'armour', p, d, f: v.id, by, r: slot, w: v.kit[slot] });
    if (v.life[slot] <= 0) {
      this.emit({ k: 'gear', p, d, f: v.id, by, r: slot, w: v.kit[slot] });
      v.undress(slot);
    }
    return after / before;
  }

  // Does this line pass through the heart?
  #heart(v, { from, along: d }) {
    const { r, x, y } = FATAL.heart;
    v.chest.point([x, y, 0], V1);
    const to = sub(V1, from, V2);
    const k = dot(to, d);
    return Math.hypot(to[0] - d[0] * k, to[1] - d[1] * k, to[2] - d[2] * k) <= r;
  }

  // Did it land on their back, not on the chest or the belly?
  #onBack(v, part, p) {
    if (part !== PART.CHEST && part !== PART.PELVIS) return false;
    const b = v.parts[part];
    return qRotInv([b.qx, b.qy, b.qz, b.qw], [p[0] - b.x, p[1] - b.y, p[2] - b.z], V1)[2] < 0;
  }

  /** Which bone, tendon, organ or artery that injury was: an index into INSIDES, for the news and the pictures. */
  #ruined(v, part, { bit, region }, p) {
    const b = v.parts[part];
    qRotInv([b.qx, b.qy, b.qz, b.qw], [p[0] - b.x, p[1] - b.y, p[2] - b.z], V1);
    return insideAt(bit, region, part, V1[0], V1[1], V1[2]);
  }

  #fling(v, d, knock) {
    const k = Math.min(9, knock + 1.5);
    for (const b of v.parts) {
      const lift = b.part < 7 ? 1.25 : 0.5;
      b.vx += d[0] * k * lift;
      b.vy += (d[1] * k * 0.4 + 1.2) * lift;
      b.vz += d[2] * k * lift;
    }
  }

  sever(v, part, p, d, by, w) {
    const had = v.hand;
    if (!v.sever(part)) return;
    this.emit({ k: 'sever', p, d, f: v.id, part, by, w });
    const b = v.parts[part];
    b.vx += d[0] * 3 + v.vel[0] * 0.3;
    b.vy += 3.2 + d[1];
    b.vz += d[2] * 3 + v.vel[2] * 0.3;
    b.wx += d[2] * 9;
    b.wz -= d[0] * 9;
    if (!v.alive) return;
    v.blood -= part === 0 ? 100 : 6;
    if (v.weapon && v.hand !== had) this.#clutch(v, had > 0 ? PART.FORE_R : PART.FORE_L);
  }

  // The fist stays closed: the weapon falls with the arm that held it, and both lie where they land.
  #clutch(v, part) {
    const { w, ammo, fuel } = v.weapon;
    const arm = v.parts[part];
    const grip = arm.point(HAND);
    const it = this.#item(w, grip, qMul([arm.qx, arm.qy, arm.qz, arm.qw], v.rel), ammo, fuel);
    const { body } = it;
    arm.velocityAt(grip, V1);
    body.vx = V1[0];
    body.vy = V1[1];
    body.vz = V1[2];
    body.wx = arm.wx;
    body.wy = arm.wy;
    body.wz = arm.wz;
    // Three pins make one thing of two.
    for (const at of PINS) this.world.join(new Joint(arm, body, add(HAND, qRot(v.rel, at), [0, 0, 0]), at));
    it.fist = { f: v, part };
    v.arm('fists');
    v.empty = this.time;
  }

  /** An arm is back on. If its fist never let go of the weapon, that comes with it. */
  returned(f) {
    for (const it of [...this.items]) {
      if (it.fist?.f !== f || f.isOff(it.fist.part)) continue;
      this.unclutch(it);
      if (!f.weapon) this.pickUp(f, { item: it });
    }
  }

  /** The fingers let go of it at last. */
  unclutch(it) {
    if (!it.fist) return;
    it.fist = null;
    this.world.joints = this.world.joints.filter((j) => j.b !== it.body);
    it.body.wake();
  }

  /** meant: the last blow at somebody who is already beaten. In One Life that is the only one that kills. */
  kill(v, how, by, w, head = false, meant = false) {
    if (!v.alive) return;
    // A fall or the fog belongs to whoever hurt them last, if that was not long ago; a wound to whoever made it.
    if (by < 0 || by === v.id) {
      const c = v.foe;
      by = c && (how === 'bled' || this.time - c.t < CREDIT) && c.f !== v.id ? c.f : -1;
      if (by >= 0) w = c.w;
    }
    if (v.weapon) this.#letGo(v, [v.vel[0] * 0.5, 2, v.vel[2] * 0.5], 5);
    if (this.mercy > 0 && !meant && !isAccident(how)) {
      if (!this.#merciful(v, by)) return this.spare(null, v);
      v.yield(by, this.mercy);
      this.emit({ k: 'beat', p: v.middle(), f: v.id, by, w, how, s: this.mercy });
      return;
    }
    const open = v.inj.next(v.bleed); // for the coroner
    v.floor = 0;
    v.die();
    this.emit({ k: 'die', p: v.middle(), f: v.id, by, w, how, head: head ? 1 : 0, part: v.struck, r: open && v.inj.gush !== 0 ? open.region : -1 });
  }

  // ---------------------------------------------------------------- One Life: finished or spared

  /** Is it up to somebody whether v lives? Only if they are still on their feet themselves. */
  #merciful(v, by) {
    if (this.mercy <= 0 || v.floor > 0 || by < 0 || by === v.id) return false;
    const judge = this.byId(by);
    return judge !== null && judge.alive && judge.floor <= 0;
  }

  /** Whoever lies beaten within reach of f and waits for their word, or null. */
  beatenBy(f) {
    if (this.mercy <= 0) return null;
    let best = null;
    let near = LIFE.reach;
    for (const v of this.fighters) {
      if (v.floor <= 0 || v.mercy !== f.id) continue;
      const m = v.middle(V1);
      const d = Math.hypot(m[0] - f.pelvis.x, m[2] - f.pelvis.z);
      if (d < near && Math.abs(m[1] - f.pelvis.y) < 1.6) {
        near = d;
        best = v;
      }
    }
    return best;
  }

  /** v may go. by: whoever says so, or null if nobody has made up their mind. */
  spare(by, v) {
    if (!v.alive) return;
    v.floor = 0;
    v.spared = true;
    v.die();
    this.emit({ k: 'spare', p: v.middle(), f: v.id, by: by ? by.id : -1, n: v.begs });
  }

  // The last blow. It takes off what it hits if it has an edge, and nothing stops it.
  #end(v, { part, neck = false, dmg, p, d, by, w, kind, heavy = false, knock = 0 }) {
    v.floor = 0;
    this.emit({ k: 'hit', p, d, f: v.id, part, by, w, kind, dmg: Math.round(dmg), h: 1, neck: neck ? 1 : 0 });
    const edge = kind === 'cut' || kind === 'saw' || kind === 'blast' || (part === 0 && heavy && kind === 'blunt');
    if (edge && PARTS[part].hp > 0 && !v.isOff(part)) this.sever(v, part, p, d, by, w);
    const point = kind === 'stab' || kind === 'shot';
    const how = part === 0 && point ? 'brain' : part === PART.CHEST && point ? 'heart' : part === 0 && !edge ? 'cold' : kind;
    v.struck = neck ? PART_COUNT : part;
    this.kill(v, how, by, w, part === 0 && edge, true);
    this.#fling(v, d, knock);
  }

  // Time runs out, and mercy too: if nobody can decide any more, they get away with it.
  #verdicts(h) {
    for (const v of this.fighters) {
      if (v.floor <= 0) continue;
      v.floor = Math.max(1e-6, v.floor - h);
      const judge = this.byId(v.mercy);
      if (v.floor <= 1e-6 || !judge || !judge.alive || judge.floor > 0) this.spare(null, v);
    }
  }

  // Bleeding, fog, falling out of the arena, and corpses that have settled.
  #drain(h) {
    const zone = clearZone(this.map, this.t, this.fogStart);
    for (const f of this.fighters) {
      const b = f.pelvis;
      if (!f.alive) {
        this.#settle(f);
        if (b.y < this.map.killY - 25) for (const o of f.parts) o.asleep = true;
        continue;
      }
      if (b.y < this.map.killY) {
        this.emit({ k: 'splash', p: [b.x, this.map.killY, b.z], kind: this.map.killKind });
        this.kill(f, this.map.killKind, -1, 0);
        continue;
      }
      if (this.held || f.floor > 0) continue;
      if (f.nerve <= 0) f.blood -= f.inj.flow(f.bleed) * f.perks.bleed * h;
      f.bleed *= Math.exp(-BLEED.clot * h);
      if (f.bleed < 0.05) f.bleed = 0;
      if (f.blood <= 0) {
        this.kill(f, 'bled', -1, 0);
        continue;
      }
      if (zone.on) {
        const depth = fogDepth(zone, b.x, b.z);
        f.fog = depth > 0;
        if (depth > 0) {
          f.blood -= FOG.dps * (1 + Math.min(depth, 5) * 0.2) * h;
          if (f.blood <= 0) this.kill(f, 'fog', -1, 0);
        }
      } else f.fog = false;
    }
  }

  // Corpses and loose limbs stop costing anything once they lie still.
  #settle(f) {
    if (f.parts[0].asleep && f.pelvis.asleep) return;
    // Caught in a train or under a bridge: what cannot stretch any further comes off.
    for (let i = 0; i < PART_COUNT; i++) {
      if (!PARTS[i].hp || f.off & (1 << i)) continue;
      f.parts[PARTS[i].parent].point(PARTS[i].fromParent, V1);
      f.parts[i].point(PARTS[i].toJoint, V2);
      if (dist(V1, V2) > 0.28) this.sever(f, i, [...V1], [0, 1, 0], -1, 0);
    }
    for (const b of f.parts) if (b.still < 0.4) return;
    for (const b of f.parts) b.asleep = true;
  }

  // ---------------------------------------------------------------- things lying about

  #letGo(f, v, spin) {
    const { w, ammo, fuel } = f.weapon;
    const it = this.#item(w, f.wp, f.wq, ammo, fuel);
    it.body.vx = f.vel[0] + v[0];
    it.body.vy = Math.max(0, f.vel[1]) + v[1];
    it.body.vz = f.vel[2] + v[2];
    const axis = f.fr.r;
    it.body.wx = axis[0] * spin;
    it.body.wy = spin * 0.3;
    it.body.wz = axis[2] * spin;
    it.owner = f.id;
    it.shy = this.time + 0.7;
    f.arm('fists');
    f.empty = this.time;
    return it;
  }

  #item(w, p, q, ammo = w.ammo || 0, fuel = w.fuel || 0) {
    if (this.items.length >= MAX_ITEMS) this.discard(this.items.find((i) => !i.flying && !i.fuse) || this.items[0]);
    const L = w.tip - w.butt;
    const mass = Math.max(0.5, w.mass);
    const r = w.r || 0.045;
    const body = new Body({ mass, inertia: mass * Math.max(0.012, (L * L) / 14), r, axis: [0, 0, 1], ends: [w.butt + r, w.tip - r] });
    body.setPose(p, q);
    body.friction = 0.55;
    body.bounce = 0.25;
    body.spinDrag = 2.2;
    body.drag = 0.1;
    this.world.add(body);
    const it = { id: this.nextItem++, w, body, ammo, fuel, flying: false, owner: -1, fuse: 0, host: null, fist: null, shy: 0, born: this.time, seen: null, prev: [...p] };
    this.items.push(it);
    return it;
  }

  /** Takes a loose weapon out of the world. */
  discard(it) {
    if (!it) return;
    this.world.remove(it.body);
    this.items = this.items.filter((o) => o !== it);
  }

  /** Is this weapon still lying about, where a hand could find it? */
  lies(it) {
    return this.items.includes(it) && !it.flying && !it.fuse;
  }

  /** The weapon in `best` (see `reachable`) goes into the hand, and the old one onto the floor. */
  pickUp(f, best) {
    const old = f.weapon;
    if (old) {
      const it = this.#letGo(f, [f.fr.r[0] * 1.5, 1, f.fr.r[2] * 1.5], 3);
      it.shy = this.time + 0.4;
    }
    let w;
    if (best.pad) {
      w = WEAPON_LIST[best.pad.w];
      best.pad.w = -1;
      f.arm(w.key);
    } else {
      w = best.item.w;
      f.arm(w.key, best.item.ammo, best.item.fuel);
      this.discard(best.item);
    }
    this.emit({ k: 'grab', p: [...f.wp], f: f.id, w: w.id });
  }

  /** What Grab would take right now: {item} or {pad}, or null. auto: only what a pad holds out to bare hands that walk over it. */
  reachable(f, auto = false) {
    let best = null;
    let near = auto ? 0.8 : REACH;
    const { x, y, z } = f.pelvis;
    const try_ = (px, py, pz, got) => {
      const d = Math.hypot(px - x, pz - z);
      if (d < near && Math.abs(py + 0.6 - y) < 1.3) {
        near = d;
        best = got;
      }
    };
    if (!auto) {
      for (const it of this.items) {
        if (it.flying || it.fuse || (it.owner === f.id && it.shy > this.time) || (it.host?.f && it.host.f.alive)) continue;
        try_(it.body.x, it.body.y, it.body.z, { item: it });
      }
    }
    this.pads.forEach((pad, i) => {
      if (pad.w < 0) return;
      const p = this.ground.place(this.map.pads[i], V1);
      try_(p[0], p[1], p[2], { pad });
    });
    return best;
  }

  /** The end of a throw: the weapon leaves the hand. */
  launch(f, act) {
    if (!f.weapon) return;
    const { w, ammo, fuel } = f.weapon;
    const bomb = w.kind === 'bomb';
    const t = w.throw || { dmg: 8, speed: 13, spin: 9, stick: false };
    const speed = (bomb ? w.speed : t.speed) * (1 + act.charge * 0.35);
    const from = [...f.wp];
    const goal = [...act.a];
    if (f.target && act.aimed >= 0) mad(goal, f.target.vel, dist(from, goal) / speed, goal);
    const dir = aimThrow(from, goal, speed, bomb ? 1 : 0.5);
    let it;
    if (bomb) {
      it = this.#item(w, from, f.wq, 1);
      it.fuse = w.fuse;
      it.body.bounce = 0.4;
      it.body.gravity = 1;
      f.weapon.ammo--;
      if (f.weapon.ammo <= 0) {
        f.arm('fists');
        f.empty = this.time;
      }
    } else {
      it = this.#item(w, from, qZY(dir, [0, 1, 0]), ammo, fuel);
      it.flying = true;
      it.body.gravity = 0.5;
      it.body.solid = false;
      it.body.spinDrag = 0;
      it.body.drag = 0;
      f.arm('fists');
      f.empty = this.time;
    }
    it.owner = f.id;
    it.team = f.team;
    it.shy = this.time + 0.4;
    it.dmg = t.dmg * (1 + act.charge * 0.5);
    it.seen = new Set([f.id]);
    set(it.prev, from[0], from[1], from[2]);
    const b = it.body;
    b.vx = dir[0] * speed;
    b.vy = dir[1] * speed;
    b.vz = dir[2] * speed;
    const spin = cross([0, 1, 0], dir);
    b.wx = spin[0] * (t.spin || 6);
    b.wy = 0;
    b.wz = spin[2] * (t.spin || 6);
    this.emit({ k: 'throw', p: from, d: dir, f: f.id, w: w.id });
  }

  // Weapons stuck in people or in moving scenery go where those go.
  #carry() {
    for (const it of this.items) {
      const { host, body } = it;
      if (!host) continue;
      if (host.f) {
        const b = host.f.parts[host.part];
        const q = [b.qx, b.qy, b.qz, b.qw];
        body.setPose(b.point(host.p, V1), qMul(q, host.q));
      } else {
        body.setPose(add(qRot(host.m.q, host.p), host.m.p), qMul(host.m.q, host.q));
      }
    }
  }

  #unhost(it) {
    it.host = null;
    it.body.solid = true;
    it.body.asleep = false;
    it.body.gravity = 1;
    it.body.vx = it.body.vy = it.body.vz = 0;
  }

  #stick(it, p, n, box) {
    const b = it.body;
    const dir = norm([b.vx, b.vy, b.vz], [0, 0, 0], [0, -1, 0]);
    const into = norm(mix(dir, scale(n, -1), 0.55), [0, 0, 0], scale(n, -1));
    const q = qZY(into, [0, 1, 0]);
    const at = mad(p, into, 0.07 - it.w.tip);
    b.setPose(at, q);
    b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
    b.gravity = 0;
    b.solid = false;
    b.asleep = true;
    it.flying = false;
    it.stuck = true;
    it.host = null;
    if (box?.m) {
      const inv = qConj(box.m.q);
      it.host = { m: box.m, p: qRot(inv, sub(at, box.m.p)), q: qMul(inv, q) };
    }
    this.emit({ k: 'stick', p, w: it.w.id });
  }

  #items(h) {
    for (const it of [...this.items]) {
      const b = it.body;
      if (it.fuse > 0) {
        it.fuse -= h;
        if (it.fuse <= 0) {
          this.boom([b.x, b.y + 0.05, b.z], it.w, it.owner);
          this.discard(it);
          continue;
        }
      }
      if (it.flying) this.#flight(it, h);
      else if (it.fist) b.asleep = it.fist.f.parts[it.fist.part].asleep;
      else if (!it.host && !b.asleep && b.still > 0.4) b.asleep = true;
      else if (b.asleep && !it.host && !it.stuck && this.#undermined(b)) b.wake();
      if (b.y < this.map.killY - 3) this.discard(it);
      else set(it.prev, b.x, b.y, b.z);
    }
    // Bare hands take what a pad holds out as they walk past. For what lies on the ground they have to bend down.
    for (const f of this.fighters) {
      if (!f.controlled || f.weapon || f.act || f.busy || !f.hand || this.held || this.time - f.empty < 0.9) continue;
      const got = this.reachable(f, true);
      if (got) this.pickUp(f, got);
    }
  }

  // Did the floor a sleeping thing lies on move away?
  #undermined(b) {
    const hit = this.ground.ray([b.x, b.y + 0.2, b.z], [0, -1, 0], 1);
    return !hit || (hit.b.m && (Math.abs(hit.b.m.v[0]) + Math.abs(hit.b.m.v[1]) + Math.abs(hit.b.m.v[2]) + Math.abs(hit.b.m.w[2]) > 1e-3)) || hit.t > 0.4;
  }

  #flight(it, h) {
    const b = it.body;
    const { w } = it;
    if (w.throw?.spin === 0) {
      // Flies point first.
      const q = qZY(norm([b.vx, b.vy, b.vz], V1, [0, 0, 1]), [0, 1, 0]);
      b.setPose([b.x, b.y, b.z], qMix([b.qx, b.qy, b.qz, b.qw], q, 0.5));
      b.wx = b.wy = b.wz = 0;
    }
    const p1 = [b.x, b.y, b.z];
    const path = sub(p1, it.prev);
    const l = len(path);
    if (l < 1e-6) return;
    const dir = scale(path, 1 / l);
    const wall = this.ground.ray(it.prev, dir, l + Math.min(w.tip, 0.5));
    // People first, if they are nearer than the wall.
    b.point([0, 0, w.butt * 0.5], E0);
    b.point([0, 0, w.tip], E1);
    for (const foe of this.fighters) {
      if (it.seen.has(foe.id) || (foe.alive && !this.friendly && it.team >= 0 && foe.team === it.team)) continue;
      let got = -1;
      let gap = 0;
      for (let i = PART_COUNT; i >= 0; i--) {
        if (i === PART_COUNT && foe.off & 1) continue;
        const r = foe.capsule(i, C0, C1);
        // The line its middle has travelled counts first, then whatever the spinning ends touch.
        segments(E0, E1, C0, C1, HIT);
        let d = HIT.d < r + 0.05 ? -0.001 : 1;
        segments(it.prev, p1, C0, C1, HIT);
        d = Math.min(d, HIT.d - r - 0.1);
        if (d < gap) {
          gap = d;
          got = i;
          set(P, HIT.x, HIT.y, HIT.z);
        }
      }
      if (got < 0) continue;
      it.seen.add(foe.id);
      const part = got === PART_COUNT ? 0 : got;
      const p = [...P];
      if (foe.controlled && foe.guard && foe.faces(it.prev)) {
        if (foe.guard === 2) {
          this.emit({ k: 'parry', p, d: dir, f: foe.id, by: it.owner, s: this.#reward(foe) ? 1 : 0 });
          if (!foe.weapon) {
            foe.arm(w.key, it.ammo, it.fuel); // plucked out of the air
            this.emit({ k: 'grab', p, f: foe.id, w: w.id });
            this.discard(it);
            return;
          }
        } else {
          foe.spend(it.dmg * foe.w.guard * 0.6);
          this.emit({ k: 'block', p, d: dir, f: foe.id, by: it.owner, w: w.id, h: 0, s: 0 });
          if (foe.puff <= 0) this.#breakGuard({ id: it.owner }, foe, p);
        }
        this.#tumble(it, dir);
        return;
      }
      const alive = foe.alive;
      this.wound(foe, { part, neck: got === PART_COUNT, dmg: it.dmg, p, d: dir, by: it.owner, w: w.id, kind: w.throw?.stick ? 'stab' : 'blunt', heavy: false, knock: 3 });
      if (w.throw?.stick && !foe.isOff(part)) {
        const o = foe.parts[part];
        const q = qZY(dir, [0, 1, 0]);
        const inv = qConj([o.qx, o.qy, o.qz, o.qw]);
        const at = mad(p, dir, 0.1 - w.tip);
        it.flying = false;
        it.host = { f: foe, part, p: qRot(inv, sub(at, [o.x, o.y, o.z])), q: qMul(inv, q) };
        b.solid = false;
        b.gravity = 0;
        b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
        if (alive) it.shy = this.time + 0.5;
        return;
      }
      this.#tumble(it, dir);
      return;
    }
    if (wall && wall.t <= l + 0.05) {
      const p = mad(it.prev, dir, wall.t);
      if (w.throw?.stick && wall.b.tag !== 'train') this.#stick(it, p, wall.n, wall.b);
      else {
        this.emit({ k: 'spark', p, n: wall.n, w: w.id, kind: 'thrown' });
        b.setPose(mad(p, wall.n, 0.1), [b.qx, b.qy, b.qz, b.qw]);
        const into = b.vx * wall.n[0] + b.vy * wall.n[1] + b.vz * wall.n[2];
        b.vx = (b.vx - wall.n[0] * into * 1.4) * 0.5;
        b.vy = (b.vy - wall.n[1] * into * 1.4) * 0.5;
        b.vz = (b.vz - wall.n[2] * into * 1.4) * 0.5;
        this.#land(it);
      }
    }
  }

  // A thrown weapon that did not stick drops to the floor.
  #tumble(it, dir) {
    const b = it.body;
    b.vx = -dir[0] * 2.5;
    b.vy = 3;
    b.vz = -dir[2] * 2.5;
    this.#land(it);
  }

  #land(it) {
    it.flying = false;
    it.body.solid = true;
    it.body.gravity = 1;
    it.body.spinDrag = 2.2;
    it.body.drag = 0.1;
  }

  // Pads and tea run on a timetable everybody can learn.
  #supplies() {
    if (this.held) return;
    this.map.pads.forEach((spot, i) => {
      const d = padDelivery(spot, this.t, this.arms);
      const pad = this.pads[i];
      if (!d || d.n === pad.n) return;
      pad.n = d.n;
      pad.w = WEAPONS[d.key].id;
      this.emit({ k: 'pad', p: this.ground.place(spot), w: pad.w, set: spot.set });
    });
    if (this.t < PADS.tea.first) return;
    this.map.tea.forEach((spot, i) => {
      const n = Math.floor((this.t - PADS.tea.first) / PADS.tea.period);
      const cup = this.tea[i];
      if (n !== cup.n) {
        cup.n = n;
        cup.on = true;
        this.emit({ k: 'pad', p: this.ground.place(spot), w: -1, set: 'tea' });
      }
      if (!cup.on) return;
      const p = this.ground.place(spot, V1);
      for (const f of this.fighters) {
        if (!f.controlled || (f.blood > 96 && !f.lost.length && f.inj.wounds === 0)) continue;
        if (Math.hypot(f.pelvis.x - p[0], f.pelvis.z - p[2]) > 0.75 || Math.abs(f.pelvis.y - 0.9 - p[1]) > 0.8) continue;
        cup.on = false;
        f.blood = Math.min(100, f.blood + 35);
        f.bleed = 0;
        f.inj.heal();
        f.regrow();
        f.hurt.forEach((v, k) => {
          if (!(f.off & (1 << k))) f.hurt[k] = Math.max(0, v - 0.5);
        });
        f.refresh();
        this.emit({ k: 'tea', p: [...p], f: f.id });
        break;
      }
    });
  }

  // ---------------------------------------------------------------- bullets and bangs

  /** Fires the gun in f's hand at act.a. The pattern of pellets and the climb of a burst never change. */
  shoot(f, act) {
    const { w } = f;
    qRot(f.wq, [0, 0, 1], V1);
    qRot(f.wq, [0, 1, 0], V2);
    const muzzle = add(mad(f.wp, V1, w.muzzle[0]), scale(V2, w.muzzle[1]));
    const goal = [...act.a];
    // Bullets take time to arrive: aim where a moving target will be if it keeps going.
    if (f.target && act.aimed >= 0) {
      const t = Math.min(0.4, dist(muzzle, goal) / (w.speed + (w.accel || 0) * 0.2));
      goal[0] += f.target.vel[0] * t;
      goal[2] += f.target.vel[2] * t;
      if (!f.target.grounded) goal[1] += f.target.vel[1] * t - 9 * t * t;
    }
    const dir = norm(sub(goal, muzzle), [0, 0, 0], V1);
    // Point blank, the line from muzzle to target can point sideways: trust the barrel instead.
    if (dot(dir, V1) < 0.6) set(dir, V1[0], V1[1], V1[2]);
    const right = norm(cross(dir, [0, 1, 0]), [0, 0, 0], [1, 0, 0]);
    const up = cross(right, dir);
    const [cx, cy] = w.climb[Math.min(f.burst, w.climb.length - 1)];
    const start = mad(f.wp, dir, 0.05);
    for (const [ax, ay] of w.fan) {
      const d = norm(add(dir, add(scale(right, Math.tan(ax + cx)), scale(up, Math.tan(ay + cy)))));
      this.shots.push({ id: this.nextShot++, w, owner: f.id, team: f.team, p: [...start], d, v: w.speed, life: w.life, age: 0, muzzle, seen: null });
    }
    this.emit({ k: 'shot', p: muzzle, d: dir, f: f.id, w: w.id });
    const air = f.grounded ? 1 : 1.5;
    f.shunt(-dir[0] * w.recoil * air, Math.max(0, -dir[1]) * w.recoil * air, -dir[2] * w.recoil * air);
    if (w.recoil > 2) f.shove = Math.max(f.shove, 0.14);
  }

  #bullets(h) {
    for (const s of this.shots) {
      s.age += h;
      s.life -= h;
      if (s.w.accel) s.v = Math.min(45, s.v + s.w.accel * h);
      const l = s.v * h;
      const wall = this.ground.ray(s.p, s.d, l);
      const far = wall ? wall.t : l;
      mad(s.p, s.d, far, V4);
      let best = null;
      let bestT = 2;
      let bestI = -1;
      const r2 = s.w.key === 'rocket' ? 0.09 : 0.025;
      for (const foe of this.fighters) {
        if (foe.id === s.owner || (foe.alive && !this.friendly && s.team >= 0 && foe.team === s.team)) continue;
        for (let i = PART_COUNT; i >= 0; i--) {
          if (i === PART_COUNT && foe.off & 1) continue;
          const r = foe.capsule(i, C0, C1);
          segments(s.p, V4, C0, C1, HIT);
          if (HIT.d > r + r2) continue;
          // Entry point rather than the nearest point, so that the front part wins.
          const t = HIT.s - Math.sqrt(Math.max(0, (r + r2) ** 2 - HIT.d ** 2)) / Math.max(l, 1e-6);
          if (t < bestT) {
            bestT = t;
            best = foe;
            bestI = i;
          }
        }
      }
      if (best) {
        const p = mad(s.p, s.d, Math.max(0, bestT) * far);
        this.#struck(s, best, bestI, p);
        continue;
      } else if (wall) {
        s.life = 0;
        if (s.w.blast) this.boom(mad(V4, wall.n, 0.1), s.w, s.owner);
        else this.emit({ k: 'spark', p: [...V4], n: wall.n, w: s.w.id, kind: 'shot' });
        continue;
      }
      set(s.p, V4[0], V4[1], V4[2]);
      if (s.life <= 0 && s.w.blast) this.boom([...s.p], s.w, s.owner);
    }
    if (this.shots.some((s) => s.life <= 0)) this.shots = this.shots.filter((s) => s.life > 0);
  }

  // A bullet reaches somebody: it stops there, or flies on in a new direction.
  #struck(s, foe, i, p) {
    const neck = i === PART_COUNT;
    const part = neck ? 0 : i;
    const back = scale(s.d, -1);
    if (foe.controlled && foe.guard && foe.weapon && foe.faces(mad(p, back, 1))) {
      if (foe.guard === 2) {
        // Straight back where it came from.
        const shooter = this.byId(s.owner);
        const to = shooter && shooter.alive ? sub(shooter.chest.point([0, 0.05, 0]), p) : back;
        // A handful of pellets is still only one parry.
        const more = foe.pellets !== undefined && this.time - foe.pellets < 0.2;
        this.emit({ k: 'parry', p, d: [...s.d], f: foe.id, by: s.owner, s: !more && this.#reward(foe) ? 1 : 0 });
        foe.pellets = this.time;
        norm(to, s.d, back);
        set(s.p, p[0] + s.d[0] * 0.3, p[1], p[2] + s.d[2] * 0.3);
        s.owner = foe.id;
        s.team = foe.team;
        s.life = Math.max(s.life, 0.4);
        return;
      }
      const shield = foe.w.key === 'umbrella';
      const angle = foe.guardAngle;
      const covers = shield || (!(LOW & (1 << part)) && (angle === null || Math.abs(wrapAngle(angle + Math.PI / 2)) > 0.8));
      if (covers && !s.w.blast) {
        foe.spend(s.w.dmg * foe.w.guard * 0.62 * foe.cond.guard);
        s.life = 0;
        if (foe.puff <= 0) this.#breakGuard({ id: s.owner }, foe, p);
        else this.emit({ k: 'block', p, d: [...s.d], f: foe.id, by: s.owner, w: s.w.id, h: 0, s: 0 });
        return;
      }
    }
    s.life = 0;
    if (s.w.blast) {
      this.boom(p, s.w, s.owner);
      return;
    }
    this.wound(foe, { part, neck, dmg: s.w.dmg, p, d: [...s.d], by: s.owner, w: s.w.id, kind: 'shot', knock: s.w.knock, heavy: s.w.dmg > 40 });
  }

  /** An explosion of weapon w at p. */
  boom(p, w, owner) {
    this.emit({ k: 'boom', p: [...p], r: w.blast, w: w.id });
    for (const f of this.fighters) {
      let near = w.blast;
      let hit = -1;
      for (let i = 0; i < PART_COUNT; i++) {
        const b = f.parts[i];
        const d = Math.hypot(b.x - p[0], b.y - p[1], b.z - p[2]) - PARTS[i].r;
        if (d < near) {
          near = Math.max(0, d);
          hit = i;
        }
      }
      if (hit < 0) continue;
      const c = [f.chest.x, f.chest.y, f.chest.z];
      if (!this.ground.clear(add(p, [0, 0.12, 0]), c) && !this.ground.clear(add(p, [0, 0.12, 0]), [f.parts[0].x, f.parts[0].y, f.parts[0].z])) continue;
      const k = 1 - near / w.blast;
      const away = norm(sub(c, p), [0, 0, 0], [0, 1, 0]);
      const mine = f.id === owner ? 0.6 : 1;
      const guarded = f.controlled && f.guard && f.w.key === 'umbrella' && f.faces(p);
      const dmg = w.dmg * (0.25 + 0.75 * k) * mine * (guarded ? 0.3 : 1);
      if (guarded) f.spend(35);
      // The nearest limbs take the worst of it.
      const order = PARTS.map((_, i) => i).filter((i) => !f.isOff(i)).sort((a, b) => dist2(f.parts[a], p) - dist2(f.parts[b], p));
      if (f.protect <= 0) {
        for (const i of order.slice(0, 4)) {
          if (i === 0 && k < 0.8) continue;
          if (PARTS[i].hp) f.hurt[i] += (dmg * 0.75) / PARTS[i].hp;
          if (PARTS[i].hp && f.hurt[i] >= 1) this.sever(f, i, [f.parts[i].x, f.parts[i].y, f.parts[i].z], away, owner, w.id);
        }
      }
      const headGone = f.alive && f.off & 1;
      if (f.alive) {
        this.wound(f, { part: PART.CHEST, dmg, p: [...c], d: away, by: owner, w: w.id, kind: 'blast', heavy: true });
        if (headGone && f.alive) this.kill(f, 'blast', owner, w.id, true);
      }
      const v = w.knock * (0.35 + 0.65 * k) * (guarded ? 0.5 : 1);
      if (f.controlled && f.protect <= 0) f.knockDown(0.5 + k * 0.4);
      for (const b of f.parts) {
        const o = norm([b.x - p[0], b.y - p[1] + 0.25, b.z - p[2]], V1, [0, 1, 0]);
        b.vx += o[0] * v;
        b.vy += o[1] * v * 0.7 + 1.5 * k;
        b.vz += o[2] * v;
        b.wake();
      }
    }
    for (const it of this.items) {
      const b = it.body;
      const d = Math.hypot(b.x - p[0], b.y - p[1], b.z - p[2]);
      if (it.host || it.flying || d > w.blast) continue;
      const k = (1 - d / w.blast) * 6;
      b.vx += ((b.x - p[0]) / (d + 0.1)) * k;
      b.vy += 2 + k * 0.5;
      b.vz += ((b.z - p[2]) / (d + 0.1)) * k;
      b.wake();
    }
  }

  // ---------------------------------------------------------------- the arena fights back

  #hazards() {
    if (this.held) return;
    const list = this.map.hazards(this.t);
    list.forEach((z, n) => {
      for (const f of this.fighters) {
        if (f.protect > 0) continue;
        const key = `${n}:${f.id}`;
        if ((this.hazardHits.get(key) || -9) > this.time - 2.6) continue; // it goes over whoever it has already hit
        let part = -1;
        for (let i = 0; i < PART_COUNT && part < 0; i++) {
          if (!f.isOff(i) && touches(z, f.parts[i])) part = i;
        }
        if (part < 0) continue;
        this.hazardHits.set(key, this.time);
        const b = f.parts[part];
        const p = [b.x, b.y, b.z];
        const v = hazardVelocity(z, p);
        const speed = len(v);
        const d = norm(v, [0, 0, 0], [0, 1, 0]);
        const wasAlive = f.alive;
        if (z.deadly && f.alive) {
          // Whatever is inside comes off, in order.
          for (let i = 3; i < PART_COUNT; i++) {
            const o = f.parts[i];
            if (PARTS[i].hp && !f.isOff(i) && inHazard(z, [o.x, o.y, o.z], 0)) this.sever(f, i, [o.x, o.y, o.z], d, -1, 0);
          }
          this.emit({ k: 'hit', p, d, f: f.id, part, by: -1, w: 0, kind: z.kind, dmg: z.dmg, h: 1, neck: 0 });
          this.kill(f, z.kind, -1, 0);
        } else if (f.alive) {
          this.wound(f, { part, dmg: z.dmg, p, d, by: f.foe && this.time - f.foe.t < 3 ? f.foe.f : -1, w: 0, kind: z.kind });
          if (f.alive) f.knockDown(0.5);
          else if (wasAlive) f.foe = f.foe || null;
        }
        const k = Math.min(speed * 0.75, 15);
        for (const o of f.parts) {
          if (f.isOff(o.part)) continue;
          o.vx = d[0] * k + o.vx * 0.2;
          o.vy = z.up;
          o.vz = d[2] * k + o.vz * 0.2;
          o.wake();
        }
      }
    });
  }
}

/** Is either end of this part of a body inside a hazard? */
function touches(z, b) {
  const { hl, r } = PARTS[b.part];
  const p = [b.x, b.y, b.z];
  if (!hl) return inHazard(z, p, r);
  const a = qRot([b.qx, b.qy, b.qz, b.qw], [0, hl, 0]);
  return inHazard(z, add(p, a), r) || inHazard(z, sub(p, a), r);
}

const dist2 = (b, p) => (b.x - p[0]) ** 2 + (b.y - p[1]) ** 2 + (b.z - p[2]) ** 2;

/** Direction to throw at `speed` so that gravity (times g) brings the weapon down on the goal. */
function aimThrow(from, goal, speed, g) {
  const d = sub(goal, from);
  const flat = Math.hypot(d[0], d[2]) || 1e-3;
  const G = 18 * g;
  const s2 = speed * speed;
  const root = s2 * s2 - G * (G * flat * flat + 2 * d[1] * s2);
  const tan = root > 0 ? (s2 - Math.sqrt(root)) / (G * flat) : 1;
  return norm([d[0] / flat, tan, d[2] / flat]);
}

/** How an upright capsule at (x, z) from height lo to hi must move to leave a box: {nx, ny, nz, pen} or null. */
function pushOut(box, x, lo, hi, z, r) {
  const { c, h, ax, ay, az } = box;
  const dx = x - c[0];
  const dz = z - c[2];
  const far = box.r + 1 + r;
  if (dx * dx + dz * dz > far * far) return null;
  const local = (y, out) => {
    const dy = y - c[1];
    out[0] = dx * ax[0] + dy * ax[1] + dz * ax[2];
    out[1] = dx * ay[0] + dy * ay[1] + dz * ay[2];
    out[2] = dx * az[0] + dy * az[1] + dz * az[2];
    return out;
  };
  const gap = (y) => {
    local(y, V5);
    const gx = Math.max(0, Math.abs(V5[0]) - h[0]);
    const gy = Math.max(0, Math.abs(V5[1]) - h[1]);
    const gz = Math.max(0, Math.abs(V5[2]) - h[2]);
    return gx * gx + gy * gy + gz * gz;
  };
  let a = lo;
  let b = hi;
  for (let i = 0; i < 10; i++) {
    const m1 = a + (b - a) / 3;
    const m2 = b - (b - a) / 3;
    if (gap(m1) <= gap(m2)) b = m2;
    else a = m1;
  }
  const y = (a + b) / 2;
  const d2 = gap(y);
  if (d2 >= r * r) return null;
  local(y, V5);
  let n;
  let pen;
  if (d2 > 1e-9) {
    const q = [0, 1, 2].map((i) => V5[i] - clamp(V5[i], -h[i], h[i]));
    const l = Math.sqrt(d2);
    n = q.map((v) => v / l);
    pen = r - l;
  } else {
    const px = h[0] - Math.abs(V5[0]);
    const pz = h[2] - Math.abs(V5[2]);
    n = px < pz ? [Math.sign(V5[0]) || 1, 0, 0] : [0, 0, Math.sign(V5[2]) || 1];
    pen = Math.min(px, pz) + r;
  }
  return {
    nx: n[0] * ax[0] + n[1] * ay[0] + n[2] * az[0],
    ny: n[0] * ax[1] + n[1] * ay[1] + n[2] * az[1],
    nz: n[0] * ax[2] + n[1] * ay[2] + n[2] * az[2],
    pen,
  };
}

const V1 = [0, 0, 0];
const V2 = [0, 0, 0];
const V3 = [0, 0, 0];
const V4 = [0, 0, 0];
const V5 = [0, 0, 0];
const E0 = [0, 0, 0];
const E1 = [0, 0, 0];
const C0 = [0, 0, 0];
const C1 = [0, 0, 0];
const P = [0, 0, 0];
const HIT = { d: 0, s: 0, t: 0, x: 0, y: 0, z: 0 };
const CONTACTS = Array.from({ length: PART_COUNT + 1 }, () => ({ i: 0, s: 0, gap: 0, p: [0, 0, 0] }));
