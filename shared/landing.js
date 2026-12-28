// What has just landed on whom. Takes the events of a frame and works out where the weapon meets the body that is drawn, how long both stand
// still and what gives way; and keeps what has to be remembered about everybody from one picture to the next. contact.js draws with it.
import { ANKLE, HAND, PART, PART_COUNT, clamp, smooth } from './constants.js';
import { WOUND } from './injury.js';
import { mad, mix, norm, qConj, qMix, qMul, qRot, qRotInv, set, setQ, sub } from './math3.js';
import { fk, onPart, partQ } from './rig.js';
import {
  A, about, B, airTo, apart, between, C, entryOf, far1, FRONT, HALF, LEGS, LIMBS, LONG, N, NEAR, nearest, newPlace, onPlace, P0, P1, place, POS, Q, R, S0, S1,
  seenBy, standAs, X, Z,
} from './touch.js';
import { WEAPON_LIST } from './weapons.js';

const DEG = Math.PI / 180;
const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;

/** Half as thick as each weapon is where it lands. An edge has no thickness. */
const THICK = { fists: 0.042, bat: 0.034, umbrella: 0.02, pike: 0.016 };
export const thickOf = (w) => THICK[w.key] ?? (w.kind === 'gun' ? 0.03 : 0.004);

/** The furthest that a part is drawn from where it can be hit, in metres. */
export const FAR = 0.12;

// How a weapon and a body meet.
export const STOP = 1; // stands at the surface and springs back: wood, fists, boots, and heavy steel that finds a bone
export const STAB = 2; // goes in along its own line, stands, is held, comes out along the same line
export const CUT = 3; // goes through more slowly than through air
export const SAW = 4; // stays where it bites
export const BUTT = 5; // a head goes on until it meets the other one
export const KICK = 6; // both soles stand where they meet the other one

/** Metres that a point goes in, by weapon: belly, chest, neck and limbs, head. A bone or the end of the arm stops it, not flesh. */
const DEEP = { knife: [0.115, 0.095, 0.07, 0.025], sword: [0.14, 0.11, 0.08, 0.03], machete: [0.12, 0.09, 0.06, 0.025], umbrella: [0.05, 0.03, 0.03, 0.01], pike: [0.075, 0.04, 0.05, 0.015] };
/** Metres that an edge goes in: trunk, limbs and neck, head. */
const EDGE = { knife: [0.025, 0.02, 0.012], sword: [0.055, 0.04, 0.025], machete: [0.045, 0.035, 0.025], axe: [0.065, 0.05, 0.05], trimmer: [0.03, 0.03, 0.02] };

// ---------------------------------------------------------------- what is remembered

const newPose = () => ({ t: 0, rot: new Float64Array(PART_COUNT * 4), root: [0, 0, 0], wp: [0, 0, 0], wq: [0, 0, 0, 1], slide: 0 });
const PAST = 5; // poses that are remembered, at least MEMORY apart
const MEMORY = 0.012;
const BLOWS = 4;
const SLITS = 4;

/** What figure.js and the face want to know. The same object for as long as somebody is there. */
const newFeel = () => ({
  pain: 0, // 0 to 1. It fades with the wound, not with time: nobody with a broken arm smiles
  shut: 0, // eyes shut
  dazed: 0, // eyes that find nothing
  shrug: 0, // shoulders pulled up
  /** Eight bones that can be broken, right arm, left arm, right leg, left leg, upper half of the limb first: how far bent (radians), and to which side of the world the break sticks out. */
  bend: new Float64Array(8), side: new Float64Array(24),
  loose: new Float64Array(8), // and how freely what is below the break hangs from it: 0 = both ends still are on their joints, 1 = the lower one goes where it falls
  torn: [0, 0], // right and left hand: how far the ring and the little finger have let go because the tendon is cut
  /** Right and left hand: how much of it lies on a wound, and which way the palm looks then. */
  press: [0, 0], palm: [[0, 0, 0], [0, 0, 0]],
  marks: null, // what blows have left on them, see wounds.js
});

const newBlow = () => ({ t: 99, part: 0, by: -1, kind: '', force: 0, load: 1, d: [0, 0, 0], p: [0, 0, 0], neck: 0 });

export const newPerson = (id) => ({
  id, seen: -1, time: 0, full: 0,
  now: newPose(), past: Array.from({ length: PAST }, newPose), base: newPose(),
  // Whoever strikes and whoever is struck stand still for a moment, then make up the way.
  held: newPose(), since: 99, stand: 0, rise: 0.1, first: -1,
  lag: [0, 0, 0], drift: [0, 0, 0], soles: [[0, 0, 0], [0, 0, 0]], delay: 0,
  blows: Array.from({ length: BLOWS }, newBlow), next: 0,
  ouch: 0, gave: 0, // how far the weapon in their hands is beaten back
  way: [0, 0, 0], beaten: 99, snaps: false, // and whether it goes to meet what comes
  // Their own last blow.
  mode: 0, t: 0, foe: -1, part: 0, dmg: 0, ago: 0, steel: false, arm: 0, lo: 0, hi: 0, thick: 0, deep: 0, back: 1, freed: false,
  n: [0, 0, 0], touch: newPlace(), spring: newPlace(), rel: newPlace(), at: newPlace(), home: 0, last: 0, wound: 0,
  /** What a cut has gone through: which parts, how deep, and out to which side. */
  slits: Array.from({ length: SLITS }, () => ({ part: -1, thin: false, deep: 0, n: [0, 0, 0] })),
  lunge: 0, backed: 0, room: 0, turned: [0, 0, 0], wrist: [0, 0, 0], twist: [0, 0, 0], // how far the head goes on to where it meets the other one, and how far a weapon is turned aside, how far the wrist has come with that and how quick it is
  // The place that a free hand goes to.
  sore: { part: -1, p: [0, 0, 0], worst: 0, t: 0, lasts: 0, bit: 0, k: 0, arm: -1, off: [0, 0, 0], was: [0, 0, 0] },
  busy: false, bones: 0, gone: true, driven: new Float64Array(24), stoop: [0, 0, 0, 0], struck: { part: -1, d: [0, 0, 0], heavy: 0 }, crack: new Float64Array(8), rest: new Float64Array(8),
  // How much of them stands (0 lying, 1 on their feet), how far each elbow has gone down and out, and whether it has been put up in this picture.
  tall: 1, dt: 0, fold: [0, 0], folded: [0, 0], armed: [false, false], touched: [false, false],
  hung: [0, 0], // how far each arm hangs because its forearm is broken
  past1: 0, // on which side of its owner's head the weapon goes past it: 1 before the face, -1 behind, 0 it is nowhere near
  // What was drawn a picture ago, and how far weapon and hips really went since: see `steady` in contact.js.
  drawn: newPose(), reach: [[0, 0, 0], [0, 0, 0]], holds: -1, pace: 0, spin: 0, stride: 0,
  // How far the weapon was shown from where the rules had it, and how it was turned against that.
  gap: { p: [0, 0, 0], q: [0, 0, 0, 1] },
  feel: newFeel(),
  marks: null, // the same as feel.marks: wounds.js makes it
});

export function personOf(state, id) {
  for (const p of state.people) if (p.id === id) return p;
  return null;
}
export const fighterOf = (fighters, id) => {
  for (const f of fighters) if (f.id === id) return f;
  return null;
};

function blend(a, b, k, out) {
  for (let i = 0; i < PART_COUNT; i++) between(a.rot, b.rot, i, k, out.rot);
  mix(a.root, b.root, k, out.root);
  mix(a.wp, b.wp, k, out.wp);
  qMix(a.wq, b.wq, k, out.wq);
  out.slide = a.slide + (b.slide - a.slide) * k;
}

export function copy(a, out) {
  out.t = a.t;
  for (let i = 0; i < PART_COUNT * 4; i++) out.rot[i] = a.rot[i];
  set(out.root, a.root[0], a.root[1], a.root[2]);
  set(out.wp, a.wp[0], a.wp[1], a.wp[2]);
  setQ(out.wq, a.wq[0], a.wq[1], a.wq[2], a.wq[3]);
  out.slide = a.slide;
}

// ---------------------------------------------------------------- the truth, frame by frame

export function remember(p, f, dt, fresh) {
  if (fresh) p.full = 0;
  else if (p.full === 0 || p.now.t - p.past[0].t >= MEMORY) {
    const last = p.past[PAST - 1];
    for (let i = PAST - 1; i > 0; i--) p.past[i] = p.past[i - 1];
    p.past[0] = last;
    copy(p.now, last);
    p.full = Math.min(PAST, p.full + 1);
  }
  const { now, armed } = p;
  p.time += dt;
  p.dt = dt;
  for (let k = 0; k < 2; k++) {
    p.touched[k] = armed[k];
    armed[k] = false;
  }
  p.pace = far1(now.wp, f.wp);
  p.spin = apart(now.wq, f.wq);
  p.stride = Math.hypot(f.pos[PELVIS * 3] - now.root[0], f.pos[PELVIS * 3 + 1] - now.root[1], f.pos[PELVIS * 3 + 2] - now.root[2]);
  if (fresh) p.holds = -1;
  const upright = f.alive && !f.down ? 1 : 0;
  p.tall = fresh ? upright : clamp(upright, p.tall - dt / 0.12, p.tall + dt / 0.12);
  now.t = p.time;
  for (let i = 0; i < PART_COUNT * 4; i++) now.rot[i] = f.rot[i];
  set(now.root, f.pos[PELVIS * 3], f.pos[PELVIS * 3 + 1], f.pos[PELVIS * 3 + 2]);
  set(now.wp, f.wp[0], f.wp[1], f.wp[2]);
  setQ(now.wq, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  now.slide = f.slide;
  if (fresh) copy(now, p.base);
}

/** Where they were `ago` seconds ago. */
export function earlier(p, ago, out) {
  const t = p.time - ago;
  let a = p.now;
  for (let i = 0; i < p.full; i++) {
    const b = p.past[i];
    if (b.t <= t) return blend(b, a, clamp((t - b.t) / Math.max(a.t - b.t, 1e-4), 0, 1), out);
    a = b;
  }
  copy(a, out);
}

// ---------------------------------------------------------------- the events

const HELD = newPose();

/** Everybody stops: held is where they stand, first the part that gives way at once. */
function hold(p, pose, stand, first, rise) {
  copy(pose, p.held);
  standAs(pose);
  for (let k = 0; k < 2; k++) onPart(POS, pose.rot, LEGS[k][1], ANKLE, p.soles[k]);
  p.since = 0;
  p.stand = stand;
  p.first = first;
  p.rise = rise;
}

const BONY = (1 << HEAD) | (1 << FORE_R) | (1 << FORE_L) | (1 << SHIN_R) | (1 << SHIN_L);

/** How long both stand still: longer for what is heavier and for what finds a bone (seconds). Never more than 0.09, or a fight would seem to stutter. */
function standOf(kind, w, part, heavy) {
  if (kind === 'stab') return w.key === 'pike' || w.key === 'sword' ? 0.09 : 0.085;
  if (kind === 'cut') return w.key === 'axe' ? 0.083 : w.key === 'knife' ? 0.03 : part <= PELVIS ? 0.05 : 0.036;
  if (kind === 'blunt') return (BONY & (1 << part) ? 0.058 : 0.045) + (heavy ? 0.01 : 0);
  if (kind === 'punch') return 0.036;
  return kind === 'kick' ? 0.05 : kind === 'butt' ? 0.045 : 0;
}

/** A weapon meets a body: finds where it only just touches, and what becomes of the rest of its way. */
function land(p, f, foe, v, e) {
  const w = WEAPON_LIST[e.w];
  const { kind, part } = e;
  if (kind === 'saw') {
    if (p.mode !== SAW) for (const s of p.slits) s.part = -1;
    p.mode = SAW;
    p.arm = -1;
    p.t = 0;
    p.foe = v.id;
    p.part = part;
    p.home = 0;
    slit(p, w, e);
    return;
  }
  if (p.mode !== 0 && p.mode !== SAW && p.t < 0.14 && p.foe === v.id) {
    // The same blow goes on into the next part. A point that has only gone past an arm is still on its way, and an axe stands in what it has hit hardest.
    if (p.mode === CUT && kind === 'cut') slit(p, w, e);
    const harder = p.mode === STOP && p.steel && kind === 'cut' && p.t === 0 && e.dmg > p.dmg * 1.5;
    if (!harder && (p.mode !== CUT || kind !== 'stab')) return;
  }
  const steel = p.steel = kind === 'cut' && (w.key === 'axe' || (w.key === 'machete' && (BONY & (1 << part)) !== 0));
  const sharp = kind === 'cut' && !steel;
  p.mode = kind === 'stab' ? STAB : sharp ? CUT : STOP;
  p.t = 0;
  p.foe = v.id;
  p.part = part;
  p.dmg = e.dmg;
  p.home = 0;
  p.freed = false;
  p.wound = 0;
  p.stand = standOf(kind, w, part, e.h);
  p.thick = kind === 'punch' ? THICK.fists : kind === 'kick' ? 0.05 : kind === 'cut' || kind === 'stab' ? 0 : thickOf(w);
  p.arm = -1;
  const { held } = v; // the other one stands already
  standAs(held);
  if (kind === 'butt') {
    // The other one feels it before the foreheads meet, so the head goes on.
    p.mode = BUTT;
    return;
  }
  if (kind === 'punch' || kind === 'kick') {
    p.arm = kind === 'punch' ? nearest4(p, f, e.p, 0) : nearest4(p, f, e.p, 2);
    p.lo = p.hi = 0;
  } else {
    p.lo = kind === 'stab' ? w.edge[0] : Math.max(0, w.edge[0]);
    p.hi = w.tip;
    if (kind === 'blunt' && w.kind === 'gun') p.lo = w.butt;
  }
  const limbs = part >= ARM_R || e.neck;
  if (p.mode === STAB) {
    const d = DEEP[w.key] ?? DEEP.knife;
    p.deep = (part === HEAD && !e.neck ? d[3] : limbs ? d[2] : part === CHEST ? d[1] : d[0]) * (e.h ? 1.5 : 1);
    if (thrust(p, held, part)) return hold(p, p.now, p.stand, -1, 0.16);
    // Its point is far past that arm already: it only slides along it.
    p.mode = CUT;
    p.delay = 0;
    p.backed = 0;
    for (const s of p.slits) s.part = -1;
    return;
  }
  const d = EDGE[w.key] ?? EDGE.knife;
  p.deep = kind === 'cut' ? (part === HEAD && !e.neck ? d[2] : limbs ? d[1] : d[0]) * (e.h ? 1.25 : 1) : kind === 'punch' ? 0.012 : 0.008;
  if (kind === 'punch' && part === HEAD && !e.neck) {
    // A face lies deeper than the hood round it.
    partQ(held.rot, HEAD, R);
    qRotInv(R, set(C, e.p[0] - POS[HEAD * 3], e.p[1] - POS[HEAD * 3 + 1], e.p[2] - POS[HEAD * 3 + 2]), X);
    p.deep += 0.032 * smooth((X[2] / Math.max(0.05, Math.sqrt(X[0] * X[0] + X[1] * X[1] + X[2] * X[2])) - 0.45) / 0.3);
  }
  // Back along the way it has come, until it only just touches.
  const want = p.mode === CUT ? 0 : -p.deep;
  let a = p.now;
  let ago = 0;
  const most = kind === 'kick' ? PAST : 3; // they come flying: the way back is long
  for (let i = 0; i < p.full && i < most; i++) {
    const b = p.past[i];
    if (airOf(p, b, held, part) > want) {
      let lo = 0;
      let hi = 1;
      for (let n = 0; n < 6; n++) {
        const m = (lo + hi) / 2;
        blend(b, a, m, HELD);
        if (airOf(p, HELD, held, part) > want) lo = m;
        else hi = m;
      }
      blend(b, a, lo, HELD);
      ago = p.time - (b.t + (a.t - b.t) * lo);
      a = b;
      break;
    }
    a = b;
    if (i === p.full - 1 || i === most - 1) copy(a, HELD);
  }
  if (p.full === 0) copy(p.now, HELD);
  p.ago = ago;
  if (p.mode === CUT) {
    p.delay = ago;
    p.backed = 0;
    for (const s of p.slits) s.part = -1;
    slit(p, w, e);
    return;
  }
  if (kind === 'kick') {
    // Both boots where the blow lands, side by side: the legs shoot out and push off from there.
    p.mode = KICK;
    partQ(HELD.rot, PELVIS, Q);
    const trunk = part <= PELVIS ? part : PELVIS;
    for (let k = 0; k < 2; k++) {
      const { p: to } = k ? p.spring : p.touch;
      qRot(Q, set(C, k ? 0.085 : -0.085, 0, 0), to);
      for (let m = 0; m < 3; m++) to[m] += e.p[m];
      // On the cloth on their side.
      sub(p.now.root, to, X);
      X[1] = 0;
      norm(X, X, FRONT);
      for (let n = 0; n < 3; n++) mad(to, X, Math.max(-0.2, -airTo(to, ONE, 0, 0, 0.03, POS, held.rot, trunk)), to);
    }
    return hold(p, HELD, p.stand, -1, 0.12);
  }
  // What is missing to the surface, or too much of it.
  const rest = airOf(p, HELD, held, part) - want;
  set(p.n, N[0], N[1], N[2]);
  tipOf(p, HELD, p.touch);
  mad(p.touch.p, N, -clamp(rest, -0.1, 0.1), p.touch.p);
  const at = p.lo + (p.hi - p.lo) * NEAR.s;
  // A limb in front of the body: only so much of the weapon gets there that the rest is not in the body behind.
  let back = 0;
  if (part >= ARM_R) for (let i = HEAD; i <= PELVIS; i++) {
    if (foe.off & (1 << i) || airTo(p.touch.p, p.touch.q, p.lo, p.hi, p.thick, POS, held.rot, i) > -0.01) continue;
    back = Math.max(back, p.hi - entryOf(p.touch, held.rot, i, p.thick));
  }
  back = Math.min(back, Math.max(0, p.hi - at - 0.03), 0.32);
  // And not in what is beside it.
  for (let i = 0; i < PART_COUNT; i++) {
    if (i === part || foe.off & (1 << i) || (back > 0 && i <= PELVIS)) continue;
    const air = airTo(p.touch.p, p.touch.q, p.lo, p.hi, p.thick, POS, held.rot, i);
    if (air < -0.012) mad(p.touch.p, N, Math.min(-air - 0.008, 0.06), p.touch.p);
  }
  // But touching what it hits comes first.
  const off = airTo(p.touch.p, p.touch.q, p.lo, p.hi, p.thick, POS, held.rot, part);
  if (off > 0.01) mad(p.touch.p, N, 0.004 - off, p.touch.p);
  // And where it springs back to: a hand's breadth or two, the way it came.
  const far = kind === 'punch' ? 0.12 : steel ? 0.14 : 0.2;
  let gone = 0;
  tipOf(p, HELD, p.spring);
  onPlace(p.spring, at, P0);
  for (let i = 0; i < p.full; i++) {
    const b = p.past[i];
    if (b.t > p.time - ago) continue;
    tipOf(p, b, PLACE);
    const step = far1(onPlace(PLACE, at, P1), P0);
    if (step < 1e-4) continue;
    const k = clamp((far - gone) / step, 0, 1);
    place(p.spring, PLACE, k, p.spring);
    set(P0, P1[0], P1[1], P1[2]);
    gone += step;
    if (gone >= far) break;
  }
  mad(p.spring.p, p.n, 0.03, p.spring.p);
  if (kind === 'blunt') {
    // Wood jumps up as well as back, unless it came from above anyway: what it has done can be seen at once.
    qRot(p.spring.q, LONG, Z);
    set(X, -Z[2], 0, Z[0]); // Z x up
    if (Math.abs(p.spring.p[1] + Z[1] * at - p.touch.p[1] - Z[1] * at) < 0.12 && Math.abs(Z[1]) < 0.8) {
      norm(X, X);
      mad(p.spring.p, Z, f.slide, P0);
      about(X, 0.4, Q);
      sub(p.spring.p, P0, C);
      qRot(Q, C, C);
      set(p.spring.p, P0[0] + C[0], P0[1] + C[1], P0[2] + C[2]);
      qMul(Q, p.spring.q, p.spring.q);
    }
  }
  if (back > 0) for (const o of [p.touch, p.spring]) mad(o.p, qRot(o.q, LONG, Z), -back, o.p);
  hold(p, HELD, p.stand, -1, steel ? 0.2 : 0.16);
}

/** A limb has come off: what has gone through it is not stopped by it, it goes on into what is behind. */
function through(p, v, e) {
  if (p.mode !== STOP || !p.steel || p.foe !== v.id || p.part !== e.part || p.t > 0.05) return;
  p.mode = CUT;
  p.stand = 0.034;
  p.since = 99; // they do not stand still either
  p.delay = p.ago;
  p.backed = 0;
  for (const s of p.slits) s.part = -1;
  slit(p, WEAPON_LIST[e.w], e);
}

/** An edge has come to part e.part: it goes in from where it is, and no deeper than an edge goes. */
function slit(p, w, e) {
  const { part } = e;
  const d = EDGE[w.key] ?? EDGE.knife;
  let s = p.slits[0];
  for (const o of p.slits) if (o.part === part) return;
  for (const o of p.slits) if (o.part < 0) s = o;
  s.part = part;
  s.thin = part >= ARM_R || !!e.neck;
  s.deep = (s.thin ? d[1] : part === HEAD ? d[2] : d[0]) * (e.h ? 1.25 : 1);
  set(s.n, 0, 0, 0);
}
const PLACE = newPlace();
/** Where the weapon, or the fist, is in this pose. */
export function tipOf(p, pose, out) {
  if (p.arm < 0) {
    set(out.p, pose.wp[0], pose.wp[1], pose.wp[2]);
    setQ(out.q, pose.wq[0], pose.wq[1], pose.wq[2], pose.wq[3]);
    return out;
  }
  for (let k = 0; k < 3; k++) ALONE[PELVIS * 3 + k] = pose.root[k];
  fk(ALONE, pose.rot, 0);
  onPart(ALONE, pose.rot, LIMBS[p.arm][1], p.arm < 2 ? KNUCKLES : SOLE, out.p);
  setQ(out.q, 0, 0, 0, 1);
  return out;
}
const FRONTAL = [HEAD, CHEST, PELVIS, THIGH_R, THIGH_L]; // what a pair of boots can meet
const ALONE = new Float64Array(PART_COUNT * 3);
const KNUCKLES = [0, HAND[1] - 0.05, 0];
export const SOLE = [0, ANKLE[1] - 0.04, 0.03];
/** The air between their weapon in `pose` and part i of somebody who stands in POS like `other`. */
function airOf(p, pose, other, i) {
  if (p.arm >= 2) {
    // Two feet, wherever on the body they arrive.
    let least = 9;
    for (let k = 2; k < 4; k++) {
      p.arm = k;
      tipOf(p, pose, PLACE);
      for (const n of FRONTAL) least = Math.min(least, airTo(PLACE.p, PLACE.q, 0, 0, p.thick, POS, other.rot, n));
    }
    return least;
  }
  tipOf(p, pose, PLACE);
  return airTo(PLACE.p, PLACE.q, p.lo, p.hi, p.thick, POS, other.rot, i);
}

const WAS = new Float64Array(PART_COUNT * 3);
/**
 * Which of the two fists (0) or boots (2) has struck: the nearer one. Of a jab and the cross behind it both are out there, and then it is the one
 * that has just come the way to it, not the one that is on its way back.
 */
function nearest4(q, f, p, from) {
  const { pos } = f;
  const then = q.full > 1 ? q.past[1] : q.full > 0 ? q.past[0] : q.now;
  set(A, then.root[0], then.root[1], then.root[2]);
  for (let k = 0; k < 3; k++) WAS[PELVIS * 3 + k] = A[k];
  fk(WAS, then.rot, f.off);
  let best = from;
  let least = 1e9;
  for (let k = from; k < from + 2; k++) {
    if (f.off & (1 << LIMBS[k][1])) continue;
    const tool = from ? SOLE : KNUCKLES;
    onPart(pos, f.rot, LIMBS[k][1], tool, A);
    onPart(WAS, then.rot, LIMBS[k][1], tool, B);
    const now = far1(A, p);
    const d = now - 1.5 * clamp(far1(B, p) - now, 0, 0.3);
    if (d < least) {
      least = d;
      best = k;
    }
  }
  return best;
}

/** A point goes in: finds where its line meets the skin and binds the weapon to that part. */
function thrust(p, held, part) {
  tipOf(p, p.now, PLACE);
  const entry = entryOf(PLACE, held.rot, part, 0);
  if (p.hi - entry - p.deep > 0.28) return false;
  p.deep = Math.min(p.deep, HALF.way * 1.7);
  set(p.n, N[0], N[1], N[2]);
  // Put the point on the skin, and remember it as the part sees it.
  mad(PLACE.p, Z, entry - p.hi, PLACE.p);
  bind(PLACE, held.rot, part, p.rel);
  return true;
}
function bind(at, rot, part, rel) {
  partQ(rot, part, R);
  set(C, at.p[0] - POS[part * 3], at.p[1] - POS[part * 3 + 1], at.p[2] - POS[part * 3 + 2]);
  qRotInv(R, C, rel.p);
  qMul(qConj(R, R), at.q, rel.q);
}

/** Somebody is hit: they stand, and the wave begins. */
function struck(p, f, e, w) {
  const { kind, part } = e;
  const stand = standOf(kind, w, part, e.h);
  if (stand > 0 && p.since > 0.12) hold(p, p.base, stand, part, 0.1);
  else if (p.since > 0.12) hold(p, p.base, 0, part, 0.09);
  let b = p.blows[p.next];
  for (const o of p.blows) if (o.t < (kind === 'saw' ? 0.5 : 0.03) && o.by === e.by && o.kind === kind) b = o; // shot out of one barrel, the teeth of one saw
  const old = b.t < 0.5 && b.by === e.by && b.kind === kind;
  const force = clamp(0.2 + e.dmg / 11, 0.3, 1.25) * (e.h ? 1.15 : 1);
  if (old) {
    b.force = Math.min(1.3, b.force + (kind === 'saw' ? 0 : force * 0.35));
    if (kind === 'shot') b.load++;
  }
  else {
    p.next = (p.next + 1) % BLOWS;
    b.t = 0;
    b.force = force;
    b.part = part;
    b.by = e.by;
    b.kind = kind;
    b.load = 1;
    b.neck = e.neck;
    set(b.d, e.d[0], e.d[1], e.d[2]);
    norm(b.d, b.d, FRONT);
    seenBy(f, part, e.p, b.p);
  }
  p.ouch = Math.max(p.ouch, clamp(0.35 + e.dmg / 14, 0.45, 1));
  p.struck.part = part;
  p.struck.heavy = e.h;
  partQ(f.rot, part, R);
  qRotInv(R, b.d, p.struck.d);
  const { sore } = p;
  const worst = e.dmg + (e.h ? 6 : 0);
  if (e.dmg >= 2 && (worst >= sore.worst * (1 - sore.t / 3) || sore.part < 0) && (sore.bit === 0 || worst > 12)) {
    sore.part = part;
    seenBy(f, part, e.p, sore.p);
    sore.worst = worst;
    sore.t = 0;
    sore.lasts = 1.2 + worst * 0.12;
    sore.bit = 0;
  }
  // Drawn where they are drawn, not where they already are.
  partQ(p.base.rot, part, R);
}

export const BONES = WOUND.BONE_ARM_R | WOUND.BONE_ARM_L | WOUND.BONE_LEG_R | WOUND.BONE_LEG_L;
/** The wound that a hand has to look after: the worse it is, the higher. */
const TENDED = [[WOUND.THROAT, 30], [WOUND.GUT, 28], [WOUND.BONE_ARM_R, 20], [WOUND.BONE_ARM_L, 20], [WOUND.LUNG, 16], [WOUND.RIBS, 15], [WOUND.TENDON_ARM_R, 14], [WOUND.TENDON_ARM_L, 14], [WOUND.BONE_LEG_R, 9], [WOUND.BONE_LEG_L, 9]];

/** A bone goes: it bends where it was hit, away from what hit it. */
export function broken(p, limb4) {
  const { struck: s } = p;
  const two = LIMBS[limb4];
  const lower = s.part === two[0] ? 0 : 1;
  const i = limb4 * 2 + lower;
  const leg = limb4 >= 2;
  p.crack[i] = 0;
  // More than in life: limbs are short and sleeves wide, and it has to be seen from the other side of the street.
  p.rest[i] = (leg ? 22 : (lower ? 68 : 44) + (s.heavy ? 6 : 0)) * DEG;
  const { driven } = p;
  // The side that it was driven to, square to the bone, in the part's space.
  let x = s.d[0];
  let z = s.d[2];
  const l = Math.hypot(x, z);
  if (s.part < 0 || l < 0.2) {
    x = 0;
    z = -1;
  } else {
    x /= l;
    z /= l;
  }
  driven[i * 3] = x;
  driven[i * 3 + 1] = 0;
  driven[i * 3 + 2] = z;
}

function injured(p, f, e) {
  if (e.j === 0) return;
  for (let k = 0; k < 4; k++) if (e.j === WOUND.BONE_ARM_R << k && !e.s) broken(p, k);
  for (const [bit, worst] of TENDED) {
    if (bit !== e.j || p.struck.part < 0) continue;
    const { sore } = p;
    if (sore.bit !== 0 && worst < sore.worst) continue;
    sore.part = p.struck.part;
    seenBy(f, sore.part, e.p, sore.p);
    sore.worst = worst;
    sore.bit = bit;
    sore.lasts = 9999;
  }
}

/** Weapon on weapon: both stand, then the one that was in the way gives. */
function parried(p, f, v, g, e, clash) {
  const stand = clash ? 0.04 : e.h ? 0.058 : 0.042;
  hold(v, v.base, stand, -1, 0.1);
  v.beaten = 0;
  v.snaps = e.k === 'parry';
  // Beaten back towards whoever holds it; who parries beats back.
  v.gave = e.k === 'guard' ? 0.17 : e.k === 'parry' ? -0.07 : e.h ? 0.15 : e.s ? 0.09 : 0.12;
  if (clash) return hold(p, p.base, stand, -1, 0.1);
  set(v.way, e.d ? e.d[0] : -Math.sin(g.yaw), e.d ? Math.min(0, e.d[1]) : 0, e.d ? e.d[2] : -Math.cos(g.yaw));
  if (e.k !== 'parry') {
    // Arms, shoulders and knees take what the weapon does not: see `wave` in contact.js.
    const b = v.blows[v.next];
    v.next = (v.next + 1) % BLOWS;
    b.t = 0;
    b.force = e.k === 'guard' ? 1.25 : e.h ? 1.1 : e.s ? 0.6 : 0.85;
    b.part = -1;
    b.by = e.by;
    b.kind = 'guard';
    b.load = 1;
    b.neck = 0;
    set(b.d, v.way[0], v.way[1], v.way[2]);
    set(b.p, 0, 0, 0);
  }
  const w = WEAPON_LIST[f.w];
  const o = WEAPON_LIST[g.w];
  p.mode = STOP;
  p.t = 0;
  p.foe = v.id;
  p.part = -1;
  p.home = 0;
  p.freed = false;
  p.stand = stand;
  p.arm = f.w === 0 ? nearest4(p, f, e.p, 0) : -1;
  p.lo = f.w === 0 ? 0 : Math.max(0, w.edge[0]);
  p.hi = f.w === 0 ? 0 : w.tip;
  p.thick = thickOf(w);
  p.deep = 0;
  // Back until the two only just touch.
  const air = (pose) => {
    tipOf(p, pose, PLACE);
    onPlace(PLACE, p.lo, S0);
    onPlace(PLACE, p.hi, S1);
    if (g.w === 0) {
      set(P0, e.p[0], e.p[1], e.p[2]);
      set(P1, e.p[0], e.p[1] + 0.01, e.p[2]);
    } else {
      qRot(v.base.wq, LONG, Z);
      mad(v.base.wp, Z, 0, P0);
      mad(v.base.wp, Z, o.tip, P1);
    }
    return nearest(S0, S1, P0, P1).d - p.thick - (g.w === 0 ? 0.05 : thickOf(o)) - 0.012;
  };
  copy(p.now, HELD);
  let a = p.now;
  for (let i = 0; i < p.full && i < 3; i++) {
    const b = p.past[i];
    if (air(b) > 0) {
      let lo = 0;
      let hi = 1;
      if (air(a) > 0) lo = 1; // it never gets there: it stands as near as it comes
      else for (let n = 0; n < 6; n++) {
        const m = (lo + hi) / 2;
        blend(b, a, m, HELD);
        if (air(HELD) > 0) lo = m;
        else hi = m;
      }
      blend(b, a, lo, HELD);
      break;
    }
    a = b;
    copy(a, HELD);
  }
  const gap = g.w > 0 ? air(HELD) : 9;
  if (gap < 0.45) {
    // It flashes where the two are drawn, not where the rules had them; and who parries goes to meet the blade.
    const meets = e.k === 'parry' && gap > 0.04;
    if (meets) {
      sub(A, B, v.way);
      norm(v.way, v.way, FRONT);
      v.gave = Math.min(0.3, gap);
    }
    for (let k = 0; k < 3; k++) e.p[k] = meets ? A[k] : (A[k] + B[k]) / 2;
  }
  tipOf(p, HELD, p.touch);
  tipOf(p, p.past[Math.min(1, Math.max(0, p.full - 1))], p.spring);
  place(p.touch, p.spring, p.full ? 0.35 : 0, p.spring);
  hold(p, HELD, stand, -1, 0.16);
}
export const ONE = [0, 0, 0, 1];

export function told(state, fighters, news) {
  for (const e of news) {
    const { k } = e;
    if (k === 'hit') {
      const v = personOf(state, e.f);
      const g = fighterOf(fighters, e.f);
      if (!v || !g) continue;
      const w = WEAPON_LIST[e.w];
      struck(v, g, e, w);
      const p = e.by >= 0 ? personOf(state, e.by) : null;
      const f = p ? fighterOf(fighters, e.by) : null;
      const near = e.kind === 'cut' || e.kind === 'stab' || e.kind === 'blunt' || e.kind === 'punch' || e.kind === 'kick' || e.kind === 'butt' || e.kind === 'saw';
      if (f && near && (e.kind === 'punch' || e.kind === 'kick' || e.kind === 'butt' || e.w === f.w) && far1(f.wp, e.p) < 3) land(p, f, g, v, e);
    } else if (k === 'sever') {
      const v = personOf(state, e.f);
      const p = e.by >= 0 ? personOf(state, e.by) : null;
      if (v && p) through(p, v, e);
    } else if (k === 'injury') {
      const v = personOf(state, e.f);
      const g = fighterOf(fighters, e.f);
      if (v && g) injured(v, g, e);
    } else if (k === 'block' || k === 'parry' || k === 'guard' || k === 'clash') {
      const v = personOf(state, e.f);
      const p = personOf(state, e.by);
      const g = fighterOf(fighters, e.f);
      const f = fighterOf(fighters, e.by);
      if (v && p && f && g && far1(f.wp, e.p) < 3) parried(p, f, v, g, e, k === 'clash');
    }
  }
}
