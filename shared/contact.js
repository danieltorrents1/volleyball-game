// What a blow looks like. The simulation says who is hit, where, how hard, and where everybody is a moment later. It is quick:
// from one picture to the next a bat goes half a metre, through whatever it meets. This file shows what happens in between:
//
//   the stand    the weapon stops where it touches (or as deep as it goes) and both people stand for two to five pictures
//   the wave     the part that is hit gives way first, then its neighbours, then the whole person
//   the answer   the head whips round, the belly folds, knees give, a broken bone bends, a free hand goes to the wound
//
// It only changes the picture: nobody is hit, slowed or moved by it. Whatever can be aimed at stays within FAR and BEND of where it
// can be hit; only an arm that has just struck, and a hand on a wound while nobody attacks, go further, and are back in time.
//
// Pure arithmetic on what a snapshot tells (the fighters of the view) and on the events of this frame: the same input gives the
// same picture, on the page and on Roblox. What has to be remembered is in the state of newContact(). No garbage once it runs.
//
// Order of work in a frame, all of it in `contact` at the end: remember the truth, take in the events, put the bodies up (body), then the
// weapons with the arms behind them (strike), then the hands that have nothing to do (nurse).
import { ANKLE, HAND, PART, PARTS, PART_COUNT, clamp, smooth } from './constants.js';
import { WOUND } from './injury.js';
import { cross, dot, len, mad, mix, norm, qBasis, qConj, qMix, qMul, qRot, qRotInv, set, setQ, sub } from './math3.js';
import { FOREARM, SHIN, THIGH, UPPER_ARM, fk, onPart, partQ } from './rig.js';
import { WEAPON_LIST } from './weapons.js';

const DEG = Math.PI / 180;
/** The furthest that a part is drawn from where it can be hit, in metres, and how far a trunk or a limb is turned. */
export const FAR = 0.12;
export const BEND = 25 * DEG;

const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, ARM_L, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;
const LIMBS = [[ARM_R, FORE_R], [ARM_L, FORE_L], [THIGH_R, SHIN_R], [THIGH_L, SHIN_L]];
const ARMS = [LIMBS[0], LIMBS[1]];
const LEGS = [LIMBS[2], LIMBS[3]];

/** What is drawn of each part, clothes included (and the hand with the forearm), along its own y axis: from, to, half its width, half its depth (measured on the meshes). */
export const SKIN = [
  [-0.02, 0.06, 0.18, 0.195], [-0.17, 0.07, 0.205, 0.165], [-0.06, 0.06, 0.192, 0.158],
  [-0.12, 0.12, 0.08, 0.08], [-0.2, 0.11, 0.056, 0.056], [-0.12, 0.12, 0.08, 0.08], [-0.2, 0.11, 0.056, 0.056],
  [-0.19, 0.17, 0.092, 0.092], [-0.18, 0.18, 0.062, 0.062], [-0.19, 0.17, 0.092, 0.092], [-0.18, 0.18, 0.062, 0.062],
];
/** Half as thick as each weapon is where it lands. An edge has no thickness. */
const THICK = { fists: 0.042, bat: 0.034, umbrella: 0.02, pike: 0.016 };
const thickOf = (w) => THICK[w.key] ?? (w.kind === 'gun' ? 0.03 : 0.004);

// How a weapon and a body meet.
const STOP = 1; // stands at the surface and springs back: wood, fists, boots, and heavy steel that finds a bone
const STAB = 2; // goes in along its own line, stands, is held, comes out along the same line
const CUT = 3; // goes through more slowly than through air
const SAW = 4; // stays where it bites
const BUTT = 5; // a head goes on until it meets the other one
const KICK = 6; // both soles stand where they meet the other one

/** Metres that a point goes in, by weapon: belly, chest, neck and limbs, head. A bone or the end of the arm stops it, not flesh. */
const DEEP = { knife: [0.115, 0.095, 0.07, 0.025], sword: [0.14, 0.11, 0.08, 0.03], machete: [0.12, 0.09, 0.06, 0.025], umbrella: [0.05, 0.03, 0.03, 0.01], pike: [0.075, 0.04, 0.05, 0.015] };
/** Metres that an edge goes in: trunk, limbs and neck, head. */
const EDGE = { knife: [0.025, 0.02, 0.012], sword: [0.055, 0.04, 0.025], machete: [0.045, 0.035, 0.025], axe: [0.065, 0.05, 0.05], trimmer: [0.03, 0.03, 0.02] };

// ---------------------------------------------------------------- what is remembered

const newPose = () => ({ t: 0, rot: new Float64Array(PART_COUNT * 4), root: [0, 0, 0], wp: [0, 0, 0], wq: [0, 0, 0, 1], slide: 0 });
const newPlace = () => ({ p: [0, 0, 0], q: [0, 0, 0, 1] });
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
  /** Right and left hand: how much of it lies on a wound, and which way the palm looks then. */
  press: [0, 0], palm: [[0, 0, 0], [0, 0, 0]],
});

const newBlow = () => ({ t: 99, part: 0, by: -1, kind: '', force: 0, d: [0, 0, 0], p: [0, 0, 0], neck: 0 });

const newPerson = (id) => ({
  id, seen: -1, time: 0, full: 0,
  now: newPose(), past: Array.from({ length: PAST }, newPose), base: newPose(),
  // Whoever strikes and whoever is struck stand still for a moment, then make up the way.
  held: newPose(), since: 99, stand: 0, rise: 0.1, first: -1,
  lag: [0, 0, 0], drift: [0, 0, 0], soles: [[0, 0, 0], [0, 0, 0]], delay: 0,
  blows: Array.from({ length: BLOWS }, newBlow), next: 0,
  ouch: 0, gave: 0, // how far the weapon in their hands is beaten back
  way: [0, 0, 0], beaten: 99,
  // Their own last blow.
  mode: 0, t: 0, foe: -1, part: 0, steel: false, arm: 0, lo: 0, hi: 0, thick: 0, deep: 0, back: 1, freed: false,
  n: [0, 0, 0], touch: newPlace(), spring: newPlace(), rel: newPlace(), at: newPlace(), home: 0, last: 0, wound: 0,
  /** What a cut has gone through: which parts, how deep, and out to which side. */
  slits: Array.from({ length: SLITS }, () => ({ part: -1, thin: false, deep: 0, n: [0, 0, 0] })),
  lunge: 0, backed: 0, turned: [0, 0, 0], // how far the head goes on to where it meets the other one, and how far a weapon is turned aside
  // The place that a free hand goes to.
  sore: { part: -1, p: [0, 0, 0], worst: 0, t: 0, lasts: 0, bit: 0, k: 0, arm: -1, off: [0, 0, 0], was: [0, 0, 0] },
  busy: false, bones: 0, gone: true, driven: new Float64Array(24), stoop: [0, 0], struck: { part: -1, d: [0, 0, 0], heavy: 0 }, crack: new Float64Array(8), rest: new Float64Array(8),
  feel: newFeel(),
});

export const newContact = () => ({ frame: 0, people: [] });

function personOf(state, id) {
  for (const p of state.people) if (p.id === id) return p;
  return null;
}
const fighterOf = (fighters, id) => {
  for (const f of fighters) if (f.id === id) return f;
  return null;
};

// ---------------------------------------------------------------- sums without garbage

const A = [0, 0, 0];
const B = [0, 0, 0];
const C = [0, 0, 0];
const D = [0, 0, 0];
const E = [0, 0, 0];
const N = [0, 0, 0];
const X = [0, 0, 0];
const Y = [0, 0, 0];
const Z = [0, 0, 0];
const Q = [0, 0, 0, 1];
const R = [0, 0, 0, 1];
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const FRONT = [0, 0, 1];
const LONG = [0, 0, 1];

const putQ = (rot, i, q) => {
  const o = i * 4;
  rot[o] = q[0];
  rot[o + 1] = q[1];
  rot[o + 2] = q[2];
  rot[o + 3] = q[3];
};
/** Part i of rot = k of the way from part i of a to part i of b. */
function between(a, b, i, k, rot) {
  const o = i * 4;
  const s = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0 ? -k : k;
  const j = 1 - k;
  const x = a[o] * j + b[o] * s;
  const y = a[o + 1] * j + b[o + 1] * s;
  const z = a[o + 2] * j + b[o + 2] * s;
  const w = a[o + 3] * j + b[o + 3] * s;
  const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
  rot[o] = x * l;
  rot[o + 1] = y * l;
  rot[o + 2] = z * l;
  rot[o + 3] = w * l;
}
/** Turns part i by rotation q of the world. */
function turnPart(rot, i, q) {
  partQ(rot, i, R);
  putQ(rot, i, qMul(q, R, R));
}
/** The rotation about `axis` (length 1) by `angle`. */
const about = (axis, angle, out) => {
  const s = Math.sin(angle / 2);
  return setQ(out, axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2));
};
/** There in `rise` seconds, stays for `stay`, gone in `fall`. */
const swell = (t, rise, stay, fall) => (t <= 0 ? 0 : t < rise ? smooth(t / rise) : 1 - smooth((t - rise - stay) / fall));

function blend(a, b, k, out) {
  for (let i = 0; i < PART_COUNT; i++) between(a.rot, b.rot, i, k, out.rot);
  mix(a.root, b.root, k, out.root);
  mix(a.wp, b.wp, k, out.wp);
  qMix(a.wq, b.wq, k, out.wq);
  out.slide = a.slide + (b.slide - a.slide) * k;
}
function copy(a, out) {
  out.t = a.t;
  for (let i = 0; i < PART_COUNT * 4; i++) out.rot[i] = a.rot[i];
  set(out.root, a.root[0], a.root[1], a.root[2]);
  set(out.wp, a.wp[0], a.wp[1], a.wp[2]);
  setQ(out.wq, a.wq[0], a.wq[1], a.wq[2], a.wq[3]);
  out.slide = a.slide;
}

const NEAR = { s: 0, t: 0, d: 0 };
/** The two nearest points of two lines from a0 to a1 and from b0 to b1: NEAR.s and NEAR.t say how far along, A and B where. */
function nearest(a0, a1, b0, b1) {
  const ux = a1[0] - a0[0];
  const uy = a1[1] - a0[1];
  const uz = a1[2] - a0[2];
  const vx = b1[0] - b0[0];
  const vy = b1[1] - b0[1];
  const vz = b1[2] - b0[2];
  const wx = a0[0] - b0[0];
  const wy = a0[1] - b0[1];
  const wz = a0[2] - b0[2];
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const det = a * c - b * b;
  let s = a > 1e-9 && det > 1e-9 ? clamp((b * e - c * d) / det, 0, 1) : 0;
  const t = c > 1e-9 ? clamp((b * s + e) / c, 0, 1) : 0;
  if (a > 1e-9) s = clamp((b * t - d) / a, 0, 1);
  set(A, a0[0] + ux * s, a0[1] + uy * s, a0[2] + uz * s);
  set(B, b0[0] + vx * t, b0[1] + vy * t, b0[2] + vz * t);
  NEAR.s = s;
  NEAR.t = t;
  NEAR.d = Math.sqrt((A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2);
  return NEAR;
}

const S0 = [0, 0, 0];
const S1 = [0, 0, 0];
const P0 = [0, 0, 0];
const P1 = [0, 0, 0];
/** How much air there is between a weapon at place (p, q), from lo to hi along it, and what is drawn of part i. N: the way out of that part. */
function airTo(p, q, lo, hi, thick, pos, rot, i) {
  qRot(q, LONG, Z);
  mad(p, Z, lo, S0);
  mad(p, Z, hi, S1);
  const skin = SKIN[i];
  onPart(pos, rot, i, set(C, 0, skin[0], 0), P0);
  onPart(pos, rot, i, set(C, 0, skin[1], 0), P1);
  nearest(S0, S1, P0, P1);
  sub(A, B, N);
  norm(N, N, UP);
  return NEAR.d - wide(rot, i, N) - thick;
}
/** Half as wide as part i is drawn towards n. */
function wide(rot, i, n) {
  const skin = SKIN[i];
  if (skin[2] === skin[3]) return skin[2];
  partQ(rot, i, R);
  qRotInv(R, n, C);
  const x = C[0] / skin[2];
  const z = C[2] / skin[3];
  const flat = Math.sqrt(x * x + z * z);
  return flat > 0.2 ? Math.sqrt(C[0] * C[0] + C[2] * C[2]) / flat : skin[3];
}

/** Two bones from `from` to `to`, the middle joint towards `pole`, written into parts a and b. front: 1 for legs, -1 for arms. */
function limb(rot, a, b, from, to, l1, l2, pole, front) {
  sub(to, from, X);
  const far = len(X);
  const d = clamp(far, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.002);
  norm(X, X, DOWN);
  mad(pole, X, -dot(pole, X), Y);
  norm(Y, Y, Math.abs(X[1]) > 0.9 ? FRONT : UP);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const s = Math.sqrt(1 - c * c);
  set(D, X[0] * c + Y[0] * s, X[1] * c + Y[1] * s, X[2] * c + Y[2] * s); // along the upper bone
  set(E, X[0] * d - D[0] * l1, X[1] * d - D[1] * l1, X[2] * d - D[2] * l1); // along the lower one
  set(Z, Y[0] * front, Y[1] * front, Y[2] * front);
  putQ(rot, a, frame(D, Z, Q));
  norm(E, E, DOWN);
  putQ(rot, b, frame(E, Z, Q));
}
const FX = [0, 0, 0];
const FY = [0, 0, 0];
const FZ = [0, 0, 0];
/** The rotation of a part that runs down along `down` and looks towards z. */
function frame(down, z, out) {
  set(FY, -down[0], -down[1], -down[2]);
  cross(FY, z, FX);
  if (len(FX) < 1e-5) cross(FY, Math.abs(FY[2]) < 0.9 ? FRONT : UP, FX);
  norm(FX, FX);
  cross(FX, FY, FZ);
  return qBasis(FX, FY, FZ, out);
}

// ---------------------------------------------------------------- the truth, frame by frame

function remember(p, f, dt, fresh) {
  if (fresh) p.full = 0;
  else if (p.full === 0 || p.now.t - p.past[0].t >= MEMORY) {
    const last = p.past[PAST - 1];
    for (let i = PAST - 1; i > 0; i--) p.past[i] = p.past[i - 1];
    p.past[0] = last;
    copy(p.now, last);
    p.full = Math.min(PAST, p.full + 1);
  }
  const { now } = p;
  p.time += dt;
  now.t = p.time;
  for (let i = 0; i < PART_COUNT * 4; i++) now.rot[i] = f.rot[i];
  set(now.root, f.pos[PELVIS * 3], f.pos[PELVIS * 3 + 1], f.pos[PELVIS * 3 + 2]);
  set(now.wp, f.wp[0], f.wp[1], f.wp[2]);
  setQ(now.wq, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  now.slide = f.slide;
  if (fresh) copy(now, p.base);
}

/** Where they were `ago` seconds ago. */
function earlier(p, ago, out) {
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
const POS = new Float64Array(PART_COUNT * 3);
/** Puts the pose into POS, to be measured. */
function standAs(pose) {
  for (let k = 0; k < 3; k++) POS[PELVIS * 3 + k] = pose.root[k];
  fk(POS, pose.rot, 0);
}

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
    p.t = 0;
    p.foe = v.id;
    p.part = part;
    p.home = 0;
    slit(p, w, e);
    return;
  }
  if (p.mode !== 0 && p.mode !== SAW && p.t < 0.14 && p.foe === v.id) {
    // The same blow goes on into the next part. A point that has only gone past an arm is still on its way.
    if (p.mode === CUT && kind === 'cut') slit(p, w, e);
    if (p.mode !== CUT || kind !== 'stab') return;
  }
  const steel = p.steel = kind === 'cut' && (w.key === 'axe' || (w.key === 'machete' && (BONY & (1 << part)) !== 0));
  const sharp = kind === 'cut' && !steel;
  p.mode = kind === 'stab' ? STAB : sharp ? CUT : STOP;
  p.t = 0;
  p.foe = v.id;
  p.part = part;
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
    p.arm = kind === 'punch' ? nearest4(f, e.p, 0) : nearest4(f, e.p, 2);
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
    if (v.off & (1 << i) || airTo(p.touch.p, p.touch.q, p.lo, p.hi, p.thick, POS, held.rot, i) > -0.01) continue;
    back = Math.max(back, p.hi - entryOf(p.touch, held.rot, i, p.thick));
  }
  back = Math.min(back, Math.max(0, p.hi - at - 0.03), 0.32);
  // And not in what is beside it.
  for (let i = 0; i < PART_COUNT; i++) {
    if (i === part || v.off & (1 << i) || (back > 0 && i <= PELVIS)) continue;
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
  if (back > 0) for (const o of [p.touch, p.spring]) mad(o.p, qRot(o.q, LONG, Z), -back, o.p);
  hold(p, HELD, p.stand, -1, steel ? 0.2 : 0.16);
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
const far1 = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
const PLACE = newPlace();

const place = (a, b, k, out) => {
  mix(a.p, b.p, k, out.p);
  qMix(a.q, b.q, k, out.q);
  return out;
};
const onPlace = (at, z, out) => {
  qRot(at.q, LONG, out);
  return mad(at.p, out, z, out);
};
/** Where the weapon, or the fist, is in this pose. */
function tipOf(p, pose, out) {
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
const SOLE = [0, ANKLE[1] - 0.04, 0.03];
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
/** Which hand (from = 0) or foot (2) was it? The nearer one. */
function nearest4(f, p, from) {
  const { pos } = f;
  let best = from;
  let least = 1e9;
  for (let k = from; k < from + 2; k++) {
    if (f.off & (1 << LIMBS[k][1])) continue;
    onPart(pos, f.rot, LIMBS[k][1], from ? SOLE : KNUCKLES, A);
    const d = far1(A, p);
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
const HALF = { way: 0, by: 0 };
/** How far along a weapon its line comes into part i of somebody who stands in POS. N: back out along it, Z: along it, HALF.way: from there to the middle, HALF.by: how far it goes past it. */
function entryOf(at, rot, i, thick) {
  // The line goes on for ever: where is it nearest to the middle of that part?
  onPlace(at, -1, S0);
  onPlace(at, 3, S1);
  onPart(POS, rot, i, set(C, 0, SKIN[i][0], 0), P0);
  onPart(POS, rot, i, set(C, 0, SKIN[i][1], 0), P1);
  nearest(S0, S1, P0, P1);
  const mid = -1 + 4 * NEAR.s;
  qRot(at.q, LONG, Z);
  set(N, -Z[0], -Z[1], -Z[2]);
  const r = wide(rot, i, N) + thick;
  const miss = Math.min(NEAR.d, r * 0.9);
  HALF.way = Math.sqrt(r * r - miss * miss);
  HALF.by = NEAR.d - r;
  return mid - HALF.way;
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
  if (old) b.force = Math.min(1.3, b.force + (kind === 'saw' ? 0 : force * 0.35));
  else {
    p.next = (p.next + 1) % BLOWS;
    b.t = 0;
    b.force = force;
    b.part = part;
    b.by = e.by;
    b.kind = kind;
    b.neck = e.neck;
    set(b.d, e.d[0], e.d[1], e.d[2]);
    norm(b.d, b.d, FRONT);
    local(f, part, e.p, b.p);
  }
  p.ouch = Math.max(p.ouch, clamp(e.dmg / 11, 0.25, 1));
  p.struck.part = part;
  p.struck.heavy = e.h;
  partQ(f.rot, part, R);
  qRotInv(R, b.d, p.struck.d);
  const { sore } = p;
  const worst = e.dmg + (e.h ? 6 : 0);
  if (e.dmg >= 2 && (worst >= sore.worst * (1 - sore.t / 3) || sore.part < 0) && (sore.bit === 0 || worst > 12)) {
    sore.part = part;
    local(f, part, e.p, sore.p);
    sore.worst = worst;
    sore.t = 0;
    sore.lasts = 1.2 + worst * 0.12;
    sore.bit = 0;
  }
  // Drawn where they are drawn, not where they already are.
  partQ(p.base.rot, part, R);
}
/** World to part. */
function local(f, i, p, out) {
  partQ(f.rot, i, R);
  set(C, p[0] - f.pos[i * 3], p[1] - f.pos[i * 3 + 1], p[2] - f.pos[i * 3 + 2]);
  return qRotInv(R, C, out);
}

const BONES = WOUND.BONE_ARM_R | WOUND.BONE_ARM_L | WOUND.BONE_LEG_R | WOUND.BONE_LEG_L;
/** The wound that a hand has to look after: the worse it is, the higher. */
const TENDED = [[WOUND.THROAT, 30], [WOUND.GUT, 28], [WOUND.BONE_ARM_R, 20], [WOUND.BONE_ARM_L, 20], [WOUND.LUNG, 16], [WOUND.RIBS, 15], [WOUND.TENDON_ARM_R, 14], [WOUND.TENDON_ARM_L, 14], [WOUND.BONE_LEG_R, 9], [WOUND.BONE_LEG_L, 9]];

/** A bone goes: it bends where it was hit, away from what hit it. */
function broken(p, limb4) {
  const { struck: s } = p;
  const two = LIMBS[limb4];
  const lower = s.part === two[0] ? 0 : 1;
  const i = limb4 * 2 + lower;
  const leg = limb4 >= 2;
  p.crack[i] = 0;
  p.rest[i] = (leg ? 14 : s.heavy ? 36 : 30) * DEG;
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
    local(f, sore.part, e.p, sore.p);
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
  v.gave = e.k === 'guard' ? 0.14 : e.k === 'parry' ? 0.03 : e.h ? 0.12 : e.s ? 0.07 : 0.09;
  if (clash) return hold(p, p.base, stand, -1, 0.1);
  set(v.way, e.d ? e.d[0] : -Math.sin(g.yaw), e.d ? Math.min(0, e.d[1]) : 0, e.d ? e.d[2] : -Math.cos(g.yaw));
  const w = WEAPON_LIST[f.w];
  const o = WEAPON_LIST[g.w];
  p.mode = STOP;
  p.t = 0;
  p.foe = v.id;
  p.part = -1;
  p.home = 0;
  p.freed = false;
  p.stand = stand;
  p.arm = f.w === 0 ? nearest4(f, e.p, 0) : -1;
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
  tipOf(p, HELD, p.touch);
  tipOf(p, p.past[Math.min(1, Math.max(0, p.full - 1))], p.spring);
  place(p.touch, p.spring, p.full ? 0.35 : 0, p.spring);
  hold(p, HELD, stand, -1, 0.16);
}

// ---------------------------------------------------------------- the body

const LEAN = [0, 0, 0];
const FOLD = [0, 0, 0]; // turns are added up as vectors: the axis, as long as the angle
const TIP = [0, 0, 0];
const TILT = [0, 0, 0];
const WHIP = [0, 0, 0]; // the head on its neck, in its own space: nod, turn, tilt
const DENT = [[0, 0, 0], [0, 0, 0]]; // how far each hand is driven off
const KNEE = [[0, 0, 0], [0, 0, 0]]; // and where each knee gives way to
const GOAL = [0, 0, 0];

/** Adds the turn that tips something upright towards v. */
const tip = (sum, v, angle) => set(sum, sum[0] + v[2] * angle, sum[1], sum[2] - v[0] * angle);

/** What all that has hit them lately does to their trunk. */
function wave(p, f) {
  set(LEAN, 0, 0, 0);
  set(FOLD, 0, 0, 0);
  set(TIP, 0, 0, 0);
  set(TILT, 0, 0, 0);
  set(WHIP, 0, 0, 0);
  for (let k = 0; k < 2; k++) {
    set(DENT[k], 0, 0, 0);
    set(KNEE[k], 0, 0, 0);
  }
  const { feel } = p;
  feel.dazed = 0;
  feel.shut = 0;
  feel.shrug = 0;
  let drop = 0;
  for (const b of p.blows) {
    if (b.t > 1.6) continue;
    const { t, d, force, part, kind } = b;
    const flat = Math.hypot(d[0], d[2]) || 1;
    set(A, d[0] / flat, 0, d[2] / flat);
    set(B, -A[0], 0, -A[2]); // where it came from
    const sharp = kind === 'cut' || kind === 'saw';
    // Everybody: eyes shut, head down, shoulders up.
    feel.shut = Math.max(feel.shut, swell(t - 0.015, 0.03, 0.14, 0.2) * (0.6 + force * 0.4));
    feel.shrug = Math.max(feel.shrug, swell(t - 0.05, 0.06, 0.12, 0.4) * Math.min(1, 0.35 + force * 0.6));
    if (part === HEAD && (!b.neck || kind === 'punch' || kind === 'blunt' || kind === 'kick')) {
      partQ(p.base.rot, HEAD, R);
      qRotInv(R, d, C);
      const hard = force * (kind === 'blunt' ? 1.3 : sharp ? 0.45 : kind === 'stab' ? 0.4 : kind === 'shot' ? 0.6 : kind === 'butt' ? 0.8 : 1);
      const e = swell(t, 0.1, 0.05 + hard * 0.08, 0.42 + hard * 0.12);
      const chin = b.p[2] < -0.07 ? -0.5 : 1; // hit behind the ear it turns the other way
      WHIP[0] += clamp(C[2] * 30 - Math.max(0, C[1]) * 34 - Math.min(0, C[1]) * 20, -38, 34) * DEG * hard * e;
      WHIP[1] += clamp(C[0] * 66 * hard, -76, 76) * chin * DEG * e;
      WHIP[2] += clamp(-C[0] * 17 * hard, -24, 24) * DEG * e;
      // The far shoulder follows, then the knees know about it.
      const later = swell(t - 0.055, 0.1, 0.08, 0.4);
      if (hard > 0.7) feel.dazed = Math.max(feel.dazed, swell(t - 0.05, 0.1, 0.3 + 0.3 * hard, 0.6)); // it takes a while to find the other one again
      FOLD[1] += clamp(C[0] * 17 * hard, -22, 22) * DEG * later;
      tip(FOLD, A, 7 * DEG * hard * later);
      drop += Math.min(0.1, 0.075 * hard) * swell(t - 0.06, 0.12, 0.14, 0.45);
      mad(LEAN, A, 0.02 * hard * later, LEAN);
      continue;
    }
    if (part === CHEST || part === PELVIS || b.neck) {
      const belly = part === PELVIS;
      partQ(p.base.rot, CHEST, R);
      qRotInv(R, d, C);
      const front = -C[2]; // 1 = straight from the front
      const slow = kind === 'stab' || kind === 'shot';
      const e = slow ? 0.45 * swell(t - 0.02, 0.07, 0.1, 0.3) + 0.55 * swell(t - 0.08, 0.16, belly ? 0.35 : 0.12, 0.55) : swell(t - 0.01, 0.075, 0.06, 0.4);
      const much = belly ? (slow ? 21 : sharp ? 11 : 17) : b.neck ? 6 : slow ? (kind === 'shot' ? 10 : 7) : sharp ? 8 : kind === 'punch' ? 10 : 14;
      tip(FOLD, B, much * DEG * Math.min(1.15, 0.45 + force * 0.6) * e);
      mad(LEAN, A, (belly ? 0.1 : kind === 'blunt' || kind === 'kick' ? 0.045 : 0.03) * Math.min(1.1, 0.4 + force * 0.65) * e, LEAN);
      // The head stays behind and looks at it.
      const late = swell(t, 0.05, 0.03, 0.13);
      tip(TILT, B, 11 * DEG * force * late);
      if (front > -0.3) WHIP[0] += (belly ? 15 : 9) * DEG * Math.min(1, 0.4 + force * 0.6) * swell(t - 0.09, 0.14, 0.25, 0.5);
      else WHIP[0] -= 16 * DEG * swell(t - 0.02, 0.08, 0.1, 0.4);
      // Hit beside the middle, the trunk turns with it.
      FOLD[1] += clamp((b.p[2] * C[0] - b.p[0] * C[2]) * 90, -11, 11) * DEG * force * swell(t - 0.01, 0.07, 0.06, 0.35);
      if (belly) drop += 0.035 * e;
      else drop += 0.02 * force * e;
      continue;
    }
    if (part >= THIGH_R) {
      const right = part === THIGH_R || part === SHIN_R ? 1 : -1;
      const e = swell(t - 0.035, 0.1, 0.2, 0.5) * Math.min(1.2, 0.35 + force * 0.8);
      drop += (kind === 'blunt' ? 0.1 : 0.075) * e;
      // The hip on that side sinks, the shoulders stay over the good leg.
      partQ(p.base.rot, PELVIS, R);
      qRot(R, FRONT, C);
      tip(FOLD, C, 9 * DEG * e);
      mad(TIP, C, right * 8 * DEG * e, TIP);
      mad(FOLD, C, -right * 5 * DEG * e, FOLD);
      WHIP[0] += 12 * DEG * swell(t - 0.09, 0.14, 0.25, 0.5);
      mad(LEAN, A, 0.025 * e, LEAN);
      const leg = right > 0 ? 0 : 1;
      mad(KNEE[leg], A, (kind === 'stab' || kind === 'shot' ? 0.5 : 1.3) * Math.min(1.2, force) * swell(t, 0.06, 0.08, 0.45), KNEE[leg]);
      continue;
    }
    // An arm: the shoulder is pulled along, then snatched away.
    const right = part === ARM_R || part === FORE_R ? 1 : -1;
    partQ(p.base.rot, CHEST, R);
    qRotInv(R, d, C);
    const e = swell(t - 0.02, 0.06, 0.03, 0.22) * Math.min(1.2, 0.4 + force * 0.6);
    const upper = part === ARM_R || part === ARM_L;
    const arm = right > 0 ? 0 : 1;
    // It goes with what hits it, a blade as well, and comes back when that has gone.
    const gives = (upper ? 0.045 : kind === 'blunt' ? 0.11 : kind === 'cut' ? 0.095 : 0.06) * Math.min(1, 0.45 + force * 0.6);
    mad(DENT[arm], d, gives * swell(t - 0.008, 0.05, kind === 'cut' ? 0.07 : 0.04, 0.3), DENT[arm]);
    FOLD[1] += clamp(right * C[2] * 9 + C[0] * 3, -9, 9) * DEG * e * (upper ? 1 : 0.6);
    // Down on that side: into the blow if it comes from above.
    qRot(R, FRONT, D);
    const from = swell(t - 0.015, 0.06, 0.09, 0.4) * force;
    mad(FOLD, D, right * (upper ? 9 : 4.5) * DEG * from * (kind === 'cut' && d[1] < -0.2 ? 1.6 : 1), FOLD);
    drop += (upper ? 0.045 : 0.02) * from * (d[1] < -0.2 ? 1.6 : 1);
    WHIP[0] += 10 * DEG * swell(t - 0.09, 0.12, 0.25, 0.5) * Math.min(1, force);
    WHIP[1] += -right * 16 * DEG * swell(t - 0.22, 0.16, 0.3, 0.4) * Math.min(1, force); // looks at it
  }
  LEAN[1] -= Math.min(drop, 0.105);
}

/** How somebody carries himself who is hurt, as long as nobody makes them forget it. */
function carriage(p, f, dt, busy) {
  const bad = f.wounds & ~f.mended;
  const calm = f.alive && !f.down && !f.stun && !busy;
  const to0 = calm ? (bad & WOUND.GUT ? 11 : bad & (WOUND.RIBS | WOUND.LUNG) ? 6 : f.blood < 30 ? 5 : 0) * DEG : 0;
  const lame = f.gush & 96 || bad & (WOUND.BONE_LEG_R | WOUND.BONE_LEG_L);
  const to1 = calm && lame ? 0.03 : 0;
  const k = 1 - Math.exp(-(busy ? 9 : 4) * dt);
  p.stoop[0] += (to0 - p.stoop[0]) * k;
  p.stoop[1] += (to1 - p.stoop[1]) * k;
  if (p.stoop[0] > 0.002) {
    set(A, Math.sin(f.yaw), 0, Math.cos(f.yaw));
    tip(FOLD, A, p.stoop[0]);
    mad(LEAN, A, -p.stoop[0] * 0.3, LEAN);
  }
  LEAN[1] -= p.stoop[1];
}

const vectorQ = (v, k, out) => {
  const a = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) * k;
  if (a < 1e-6) return setQ(out, 0, 0, 0, 1);
  const s = (Math.sin(a / 2) / a) * k;
  return setQ(out, v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2));
};
const QP = [0, 0, 0, 1];
const QC = [0, 0, 0, 1];
const QH = [0, 0, 0, 1];
const QW = [0, 0, 0, 1];
const OLD = [0, 0, 0];

/** How far part i is from the one that was hit: that much later it starts. */
const BEHIND = PARTS.map((_, i) => PARTS.map((__, j) => {
  const up = (k) => {
    const list = [];
    for (let n = k; n >= 0; n = PARTS[n].parent) list.push(n);
    return list;
  };
  const a = up(i);
  const b = up(j);
  const meet = a.findIndex((n) => b.includes(n));
  // What hangs on the struck part goes with it at once.
  return a.includes(j) ? 0 : meet + b.indexOf(a[meet]);
}));

/** Puts them up as they are to be seen: held, then after the truth part by part, bent by the wave. */
function body(p, f, dt, busy) {
  const { base, now, held } = p;
  const standing = f.alive && !f.down;
  p.since += dt;
  const { since, stand, rise } = p;
  const still = since < stand + rise + 0.09;
  // The rest pose of it: what the simulation says, only later.
  if (p.mode === CUT && p.delay > 0) {
    earlier(p, p.delay, base);
  } else if (still) {
    for (let i = 0; i < PART_COUNT; i++) {
      const wait = p.first < 0 ? stand : BEHIND[i][p.first] === 0 ? 0 : stand * 0.7 + BEHIND[i][p.first] * 0.022;
      between(held.rot, now.rot, i, smooth((since - wait) / rise), base.rot);
    }
    const arm = f.hand < 0 ? FORE_L : FORE_R;
    const wait = p.first < 0 ? stand : BEHIND[arm][p.first] === 0 ? 0 : stand * 0.7 + BEHIND[arm][p.first] * 0.022;
    qMix(held.wq, now.wq, smooth((since - wait) / rise), base.wq);
    base.slide = held.slide + (now.slide - held.slide) * smooth((since - wait) / rise);
    set(base.root, now.root[0], now.root[1], now.root[2]);
  } else copy(now, base);
  // The weapon stands, the weight behind it goes on: a trunk is never turned further than BEND from the truth.
  for (let i = CHEST; i <= PELVIS; i++) {
    const o = i * 4;
    const c = Math.abs(base.rot[o] * now.rot[o] + base.rot[o + 1] * now.rot[o + 1] + base.rot[o + 2] * now.rot[o + 2] + base.rot[o + 3] * now.rot[o + 3]);
    const angle = c < 1 ? 2 * Math.acos(c) : 0;
    if (angle > BEND) between(now.rot, base.rot, i, BEND / angle, base.rot);
  }
  // The whole person makes up the way like a weight on a spring: no jerk where the stand ends.
  const { lag, drift } = p;
  if (since < stand) {
    set(OLD, lag[0], lag[1], lag[2]);
    sub(held.root, now.root, lag);
    const l = len(lag);
    if (l > FAR) mad(NIL, lag, FAR / l, lag);
    if (dt > 1e-4) for (let k = 0; k < 3; k++) drift[k] = (lag[k] - OLD[k]) / dt;
    if (len(drift) > 6) mad(NIL, drift, 6 / len(drift), drift);
  } else if (lag[0] !== 0 || lag[1] !== 0 || lag[2] !== 0 || drift[0] !== 0) {
    const w = 26;
    const e = Math.exp(-w * dt);
    let left = 0;
    for (let k = 0; k < 3; k++) {
      const c = drift[k] + w * lag[k];
      lag[k] = (lag[k] + c * dt) * e;
      drift[k] = (drift[k] - c * w * dt) * e;
      left += Math.abs(lag[k]) + Math.abs(drift[k]) * 0.05;
    }
    if (left < 0.0005) {
      set(lag, 0, 0, 0);
      set(drift, 0, 0, 0);
    }
  }
  if (p.mode === CUT && p.delay > 0) set(lag, 0, 0, 0);
  else if (still || lag[0] !== 0 || lag[2] !== 0) mad(base.root, lag, 1, base.root);

  wave(p, f);
  carriage(p, f, dt, busy);
  if (!standing) mad(NIL, LEAN, 0, LEAN);
  const quiet = !still && p.delay <= 0 && len(LEAN) < 0.0005 && len(FOLD) < 0.0005 && len(TIP) < 0.0005 && len(TILT) < 0.0005 && len(WHIP) < 0.0005 && len(lag) < 0.0005;
  if (quiet) return; // most of the time nobody has just been hit
  // Never too far from where they can be hit.
  let k = 1;
  for (let n = 0; n < 4; n++) {
    show(p, f, k, standing);
    let far = 0;
    for (let i = 0; i <= PELVIS; i++) {
      onPart(TRUE, now.rot, i, NIL, A);
      set(B, f.pos[i * 3], f.pos[i * 3 + 1], f.pos[i * 3 + 2]);
      if (!(f.off & (1 << i))) far = Math.max(far, far1(A, B) / FAR);
    }
    if (far <= 1.02) break;
    k *= 0.97 / far;
  }
}
const NIL = [0, 0, 0];
const TRUE = new Float64Array(PART_COUNT * 3);

function show(p, f, k, standing) {
  const { base, now } = p;
  const { rot, pos } = f;
  if (k === 1) for (let i = 0; i < PART_COUNT; i++) if (f.off & (1 << i)) for (let n = 0; n < 3; n++) TRUE[i * 3 + n] = pos[i * 3 + n];
  for (let n = 0; n < 3; n++) TRUE[PELVIS * 3 + n] = now.root[n];
  fk(TRUE, now.rot, f.off);
  for (let i = 0; i < PART_COUNT; i++) if (!(f.off & (1 << i))) for (let n = 0; n < 4; n++) rot[i * 4 + n] = base.rot[i * 4 + n];
  for (let n = 0; n < 3; n++) pos[PELVIS * 3 + n] = now.root[n] + (base.root[n] - now.root[n] + LEAN[n]) * k;
  setQ(f.wq, base.wq[0], base.wq[1], base.wq[2], base.wq[3]);
  f.slide = base.slide;
  const most = (v, angle) => {
    const l = len(v);
    return l * k > angle ? angle / l : k;
  };
  vectorQ(TIP, most(TIP, BEND * 0.6), QP);
  vectorQ(FOLD, most(FOLD, BEND), QC);
  qMul(QP, QC, QC);
  turnPart(rot, PELVIS, QP);
  turnPart(rot, CHEST, QC);
  for (let i = ARM_R; i <= FORE_L; i++) if (!(f.off & (1 << i))) turnPart(rot, i, QC);
  qMul(QC, f.wq, f.wq);
  if (!(f.off & 1)) {
    vectorQ(TILT, k, QH);
    turnPart(rot, HEAD, qMul(QH, QC, QH));
    partQ(rot, HEAD, R);
    qMul(R, about(UP, WHIP[1], Q), R);
    qMul(R, about(XX, WHIP[0] * Math.min(1, k * 1.2), Q), R);
    putQ(rot, HEAD, qMul(R, about(FRONT, WHIP[2] * k, Q), R));
  }
  fk(pos, rot, f.off);
  // The feet stay where they stand while the hips move over them.
  if (standing) for (let n = 0; n < 2; n++) {
    const [thigh, shin] = LEGS[n];
    if (f.off & ((1 << thigh) | (1 << shin))) continue;
    onPart(TRUE, now.rot, shin, ANKLE, GOAL);
    const late = smooth((p.since - p.stand - 0.02) / 0.09);
    if (late < 1 && p.delay <= 0 && p.since < 1) {
      // A foot that is late takes its step in the air.
      const way = far1(p.soles[n], GOAL);
      const left = Math.min(1 - late, 0.35 / Math.max(way, 0.01));
      mix(GOAL, p.soles[n], left, GOAL);
      GOAL[1] += Math.min(0.07, way * 0.5) * Math.sin(Math.PI * late);
    }
    onPart(pos, rot, PELVIS, PARTS[thigh].fromParent, S0);
    // The knee points where it pointed.
    onPart(TRUE, now.rot, shin, PARTS[shin].toJoint, S1);
    onPart(TRUE, now.rot, thigh, PARTS[thigh].toJoint, P0);
    onPart(TRUE, now.rot, shin, ANKLE, P1);
    partQ(now.rot, thigh, R);
    qRot(R, FRONT, C);
    for (let m = 0; m < 3; m++) C[m] = (S1[m] - (P0[m] + P1[m]) / 2) * 6 + C[m] * 0.2 + KNEE[n][m] * k;
    limb(rot, thigh, shin, S0, GOAL, THIGH, SHIN, C, 1);
  }
  fk(pos, rot, f.off);
  grip(f);
  if (standing) driven(p, f, k);
}
/** Arms that were hit. If both hands are on a weapon, all of it goes along. */
function driven(p, f, k) {
  const main = f.hand < 0 ? 1 : 0;
  for (let n = 0; n < 2; n++) {
    const v = DENT[n];
    if (Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) < 0.002) continue;
    const [upper, fore] = ARMS[n];
    if (f.off & ((1 << upper) | (1 << fore))) continue;
    if (f.w > 0 && f.hand !== 0 && (n === main || held2(p, f))) {
      mad(f.wp, v, n === main ? k : k * 0.7, AT.p);
      setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
      carry(p, f, AT);
      continue;
    }
    onPart(f.pos, f.rot, fore, HAND, GOAL);
    mad(GOAL, v, k, GOAL);
    // Not into their own body.
    for (let i = CHEST; i <= PELVIS; i++) {
      const air = airTo(GOAL, ONE, 0, 0, 0.055, f.pos, f.rot, i);
      if (air < 0) mad(GOAL, N, -air, GOAL);
    }
    armTo(f, n, GOAL);
    fk(f.pos, f.rot, f.off);
  }
}
const ONE = [0, 0, 0, 1];
const XX = [1, 0, 0];

/** The weapon is where the main hand is. */
function grip(f) {
  const fore = f.hand < 0 ? FORE_L : FORE_R;
  onPart(f.pos, f.rot, fore, HAND, A);
  qRot(f.wq, LONG, Z);
  mad(A, Z, -f.slide, f.wp);
}

// ---------------------------------------------------------------- the weapon that has met something

const AT = newPlace();
const REAL = newPlace();
const SEE = newPlace();
const SHOULDER = [0, 0, 0];
const HANDS = [[0, 0, 0], [0, 0, 0]];

/** Would the weapon be inside somebody there? */
function clear(p, foe, at, most) {
  for (let i = 0; i < PART_COUNT; i++) {
    if (foe.off & (1 << i)) continue;
    if (airTo(at.p, at.q, p.lo, p.hi, p.thick, foe.pos, foe.rot, i) < -most) return false;
  }
  return true;
}

/** Puts arm k's hand onto point `to`. The elbow stays on the side where it is. */
function armTo(f, k, to) {
  const [upper, fore] = ARMS[k];
  if (f.off & ((1 << upper) | (1 << fore))) return;
  onPart(f.pos, f.rot, CHEST, PARTS[upper].fromParent, SHOULDER);
  onPart(f.pos, f.rot, fore, PARTS[fore].toJoint, S1);
  onPart(f.pos, f.rot, fore, HAND, P1);
  partQ(f.rot, upper, R);
  qRot(R, FRONT, C);
  for (let m = 0; m < 3; m++) C[m] = (S1[m] - (SHOULDER[m] + P1[m]) / 2) * 6 - C[m] * 0.2;
  // An arm that has to fold, or that is somewhere else altogether, has its elbow down and out.
  const fold = Math.max(smooth((far1(SHOULDER, P1) - far1(SHOULDER, to) - 0.05) / 0.15), smooth((far1(P1, to) - 0.16) / 0.25));
  if (fold > 0) {
    partQ(f.rot, CHEST, R);
    qRot(R, XX, D);
    for (let m = 0; m < 3; m++) C[m] = C[m] * (1 - fold * 0.8) + D[m] * (k ? 0.6 : -0.6) * fold;
    C[1] -= 0.9 * fold;
  }
  limb(f.rot, upper, fore, SHOULDER, to, UPPER_ARM, FOREARM, C, -1);
}

/** Is the other hand on the weapon as well, as things really are? HANDS[1]: where, as the weapon sees it. */
function held2(p, f) {
  const w = WEAPON_LIST[f.w];
  const other = ARMS[f.hand < 0 ? 0 : 1];
  if (w.grip2 === null || f.hand === 0 || f.off & ((1 << other[0]) | (1 << other[1]))) return false;
  for (let n = 0; n < 3; n++) TRUE[PELVIS * 3 + n] = p.now.root[n];
  fk(TRUE, p.now.rot, 0);
  onPart(TRUE, p.now.rot, other[1], HAND, A);
  sub(A, p.now.wp, A);
  qRotInv(p.now.wq, A, HANDS[1]);
  return Math.abs(HANDS[1][0]) + Math.abs(HANDS[1][1]) < 0.16 && HANDS[1][2] > w.butt - 0.1 && HANDS[1][2] < w.tip;
}
/** Puts leg n's sole as far as k to point `to`. */
function legTo(f, n, to, k) {
  const [thigh, shin] = LEGS[n];
  if (f.off & ((1 << thigh) | (1 << shin))) return;
  onPart(f.pos, f.rot, shin, SOLE, A);
  onPart(f.pos, f.rot, shin, ANKLE, GOAL);
  for (let m = 0; m < 3; m++) GOAL[m] += (to[m] - A[m]) * k;
  onPart(f.pos, f.rot, PELVIS, PARTS[thigh].fromParent, S0);
  onPart(f.pos, f.rot, shin, PARTS[shin].toJoint, S1);
  partQ(f.rot, thigh, R);
  qRot(R, FRONT, C);
  for (let m = 0; m < 3; m++) C[m] = (S1[m] - (S0[m] + GOAL[m]) / 2) * 6 + C[m] * 0.3;
  limb(f.rot, thigh, shin, S0, GOAL, THIGH, SHIN, C, 1);
}

const KICKED = [HEAD, CHEST, PELVIS, THIGH_R, SHIN_R, THIGH_L, SHIN_L];
const KNEES = [0, 0, 0];
const BOOT = [0, 0, 0];
/** Boots that come flying stay in front of whoever they fly at: the blow only counts once they are well inside. */
function boots(f, fighters) {
  for (const g of fighters) {
    if (g === f) continue;
    const x = f.pos[PELVIS * 3] - g.pos[PELVIS * 3];
    const z = f.pos[PELVIS * 3 + 2] - g.pos[PELVIS * 3 + 2];
    const l = Math.hypot(x, z);
    if (l > 1.8 || l < 0.05) continue;
    for (let n = 0; n < 2; n++) {
      const shin = LEGS[n][1];
      if (f.off & (1 << shin)) continue;
      onPart(f.pos, f.rot, shin, PARTS[shin].toJoint, KNEES);
      onPart(f.pos, f.rot, shin, SOLE, BOOT);
      let met = false;
      for (const i of KICKED) {
        if (g.off & (1 << i)) continue;
        const skin = SKIN[i];
        onPart(g.pos, g.rot, i, set(C, 0, skin[0], 0), P0);
        onPart(g.pos, g.rot, i, set(C, 0, skin[1], 0), P1);
        nearest(KNEES, BOOT, P0, P1);
        const r = (skin[2] + skin[3]) / 2 + 0.045;
        if (NEAR.d >= r) continue;
        // To their side of it, as far to the left or right as it was.
        set(X, x / l, 0, z / l);
        sub(A, B, D);
        mad(D, X, -dot(D, X), D);
        mad(B, D, 1, BOOT);
        mad(BOOT, X, Math.sqrt(Math.max(0, r * r - dot(D, D))), BOOT);
        met = true;
      }
      if (met) legTo(f, n, BOOT, 1);
    }
    fk(f.pos, f.rot, f.off);
  }
}

/** Weapon at `at`: both arms that hold it go there, as far as they reach. */
function carry(p, f, at) {
  const main = f.hand < 0 ? 1 : 0;
  const both = held2(p, f);
  // Out of reach it comes nearer.
  qRot(at.q, LONG, Z);
  mad(at.p, Z, f.slide, GOAL);
  onPart(f.pos, f.rot, CHEST, PARTS[ARMS[main][0]].fromParent, SHOULDER);
  let d = far1(GOAL, SHOULDER);
  const most = UPPER_ARM + FOREARM - 0.004;
  if (d > most) for (let k = 0; k < 3; k++) {
    const by = ((SHOULDER[k] - GOAL[k]) * (d - most)) / d;
    at.p[k] += by;
    GOAL[k] += by;
  }
  armTo(f, main, GOAL);
  if (both) {
    qRot(at.q, HANDS[1], HANDS[0]);
    mad(at.p, HANDS[0], 1, HANDS[0]);
    onPart(f.pos, f.rot, CHEST, PARTS[ARMS[1 - main][0]].fromParent, SHOULDER);
    d = far1(HANDS[0], SHOULDER);
    if (d > most) for (let k = 0; k < 3; k++) HANDS[0][k] += ((SHOULDER[k] - HANDS[0][k]) * (d - most)) / d;
    armTo(f, 1 - main, HANDS[0]);
  }
  fk(f.pos, f.rot, f.off);
  setQ(f.wq, at.q[0], at.q[1], at.q[2], at.q[3]);
  set(f.wp, at.p[0], at.p[1], at.p[2]);
}

function strike(p, f, fighters, dt) {
  if (p.mode === 0) return;
  p.t += dt;
  const { t, mode } = p;
  const foe = fighterOf(fighters, p.foe);
  if (!foe || !f.alive || (f.down && mode !== KICK) || (p.arm < 0 && f.w === 0 && mode !== STOP && mode !== BUTT) || (f.w > 0 && (p.arm === 0 || p.arm === 1))) {
    p.mode = 0;
    p.delay = 0;
    return;
  }
  if (mode === BUTT) {
    lunge(p, f, foe, dt);
    return;
  }
  if (mode === KICK) {
    const k = smooth(t / 0.012) * (1 - smooth((t - p.stand) / 0.12));
    if (t > p.stand + 0.12) p.mode = 0;
    else for (let n = 0; n < 2; n++) legTo(f, n, n ? p.spring.p : p.touch.p, k);
    fk(f.pos, f.rot, f.off);
    return;
  }
  // A new blow of theirs has to be seen at once.
  const anew = f.windup && t > 0.1 ? 1 : 0;
  tipOf(p, p.now, REAL);
  if (mode === CUT) {
    // Through flesh at a third of the pace, then it makes up for it.
    if (t < p.stand) p.delay += dt * 0.67;
    else p.delay = Math.max(0, p.delay - dt * (0.5 + 0.5 * smooth((t - p.stand) / 0.05)));
    shallow(p, f, foe, dt);
    if (p.delay <= 0 && t > p.stand + 0.12 && (p.wound <= 0 || t > 0.6)) p.mode = 0;
    return;
  }
  if (mode === SAW) {
    shallow(p, f, foe, dt);
    // The whole of it shudders.
    AT.p[0] = f.wp[0] + Math.sin(p.time * 210) * 0.0025;
    AT.p[1] = f.wp[1] + Math.cos(p.time * 187) * 0.003;
    AT.p[2] = f.wp[2];
    setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
    if (t < 0.12) carry(p, f, AT);
    if (t > 0.3) p.mode = 0;
    return;
  }
  const { stand } = p;
  if (mode === STAB && !p.freed) {
    // In as far as it goes, held, and out along its own line: slowly at first.
    const u = clamp((t - stand) / 0.1, 0, 1);
    const deep = t < stand ? p.deep * smooth(t / 0.036) : p.deep - (p.deep + 0.05) * u * u * (1.6 - 0.6 * u);
    p.wound = deep;
    partQ(foe.rot, p.part, Q);
    qRot(Q, p.rel.p, AT.p);
    for (let k = 0; k < 3; k++) AT.p[k] += foe.pos[p.part * 3 + k];
    qMul(Q, p.rel.q, AT.q);
    qRot(AT.q, LONG, Z);
    mad(AT.p, Z, deep, AT.p);
    set(p.spring.p, AT.p[0], AT.p[1], AT.p[2]);
    setQ(p.spring.q, AT.q[0], AT.q[1], AT.q[2], AT.q[3]);
    carry(p, f, AT);
    if (u >= 1) {
      p.freed = true;
      p.home = 0;
      p.last = t;
    }
    return;
  }
  // Back a little way, then home without going through anybody.
  const begin = mode === STAB ? p.last : stand + 0.05;
  if (mode === STAB) place(p.spring, p.spring, 0, AT);
  else {
    const out = smooth((t - stand) / 0.075);
    place(p.touch, p.spring, out, AT);
    if (p.arm < 0) shock(p, t);
  }
  if (p.home <= 0) place(AT, AT, 0, p.at);
  const want = Math.max(smooth((t - begin) / (mode === STAB ? 0.17 : 0.3)), anew);
  let k = want;
  if (t < 0.36 && !anew) {
    for (let n = 0; n < 5; n++) {
      k = p.home + (want - p.home) * (1 - n / 4);
      if (clear(p, foe, place(p.at, REAL, part1(p.home, k), SEE), p.deep + 0.006)) break;
    }
  }
  // Never faster than an arm: held up behind somebody it does not jump when the way is free.
  k = clamp(Math.min(k, p.home + dt / (p.arm < 0 ? 0.16 : 0.2)), 0, 1);
  place(p.at, REAL, part1(p.home, k), SEE);
  place(SEE, SEE, 0, p.at);
  p.home = k;
  if (p.arm < 0) carry(p, f, SEE);
  else {
    // From the knuckles back to the palm.
    partQ(f.rot, ARMS[p.arm][1], R);
    qRot(R, set(C, 0, 0.05, 0), C);
    armTo(f, p.arm, mad(SEE.p, C, 1, GOAL));
    fk(f.pos, f.rot, f.off);
    if (f.w > 0) grip(f);
  }
  if (p.home >= 0.999) p.mode = 0;
}

/** Forehead to face. What is missing is made up by the neck and the back. */
function lunge(p, f, foe, dt) {
  const { t } = p;
  let want = 0;
  if (t < 0.075 && !(foe.off & 1)) {
    onPart(f.pos, f.rot, HEAD, set(C, 0, 0.03, 0.02), S0);
    onPart(foe.pos, foe.rot, HEAD, set(C, 0, 0.02, 0), S1);
    sub(S1, S0, p.way);
    want = clamp(len(p.way) - 0.385, 0, FAR);
    norm(p.way, p.way, FRONT);
  }
  p.lunge += (want - p.lunge) * (1 - Math.exp(-dt / (want > p.lunge ? 0.008 : 0.06)));
  if (t > 0.4) {
    p.mode = 0;
    p.lunge = 0;
  }
  if (p.lunge < 0.002 || f.off & 1) return;
  const { way } = p;
  for (let k = 0; k < 3; k++) f.pos[PELVIS * 3 + k] += way[k] * p.lunge * 0.3;
  set(X, way[2] * p.lunge * 0.75, 0, -way[0] * p.lunge * 0.75);
  vectorQ(X, 1, QC);
  turnPart(f.rot, CHEST, QC);
  vectorQ(X, 2.2, QH);
  turnPart(f.rot, HEAD, QH);
  fk(f.pos, f.rot, f.off);
  if (f.w > 0) grip(f);
}

/** Held weapons do not hang through people: what would be in somebody is turned aside about the hand that holds it. */
function aside(p, f, fighters, dt) {
  const { turned } = p;
  let deepest = 0;
  set(TIP, 0, 0, 0);
  const passes = p.mode === CUT || (p.mode === STAB && !p.freed) || (p.mode === 0 && f.strike);
  if (f.w > 0 && f.hand !== 0 && f.alive && !f.down && !passes) {
    const w = WEAPON_LIST[f.w];
    const thick = thickOf(w);
    qRot(f.wq, LONG, Z);
    mad(f.wp, Z, f.slide, SHOULDER); // the hand
    set(SEE.p, f.wp[0], f.wp[1], f.wp[2]);
    setQ(SEE.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
    for (const g of fighters) {
      if (g === f) continue;
      const x = g.pos[PELVIS * 3] - SHOULDER[0];
      const z = g.pos[PELVIS * 3 + 2] - SHOULDER[2];
      if (x * x + z * z > (w.tip + 0.5) * (w.tip + 0.5)) continue;
      for (let n = 0; n < 3; n++) {
        let worst = -0.004;
        let at = 0;
        for (let i = 0; i < PART_COUNT; i++) {
          if (g.off & (1 << i)) continue;
          const own = g.id !== p.foe ? 0 : p.mode === SAW ? 0.05 : i === p.part && p.mode === STOP ? p.deep : 0;
          let air = airTo(SEE.p, SEE.q, 0.03, w.tip, thick + (i === HEAD ? 0.035 : 0.012), g.pos, g.rot, i) + own;
          if (air >= 0) continue;
          // Once turned to one side it stays there.
          qRot(SEE.q, LONG, Z);
          cross(Z, N, X);
          if (dot(X, turned) < 0 && len(turned) > 0.03) {
            air -= 2 * NEAR.d;
            set(X, -X[0], -X[1], -X[2]);
          }
          if (air >= worst) continue;
          worst = air;
          at = 0.03 + (w.tip - 0.03) * NEAR.s - f.slide;
          set(Y, X[0], X[1], X[2]);
        }
        if (at === 0 || len(Y) < 0.05) break;
        norm(Y, Y);
        about(Y, Math.min(0.5, -worst / Math.max(at, 0.12)), Q);
        qMul(Q, SEE.q, SEE.q);
        qRot(SEE.q, LONG, Z);
        mad(SHOULDER, Z, -f.slide, SEE.p);
        deepest = 1;
      }
    }
    if (deepest) {
      // The whole turn as one vector.
      qMul(SEE.q, qConj(f.wq, R), Q);
      const s = Q[3] < 0 ? -2 : 2;
      set(TIP, Q[0] * s, Q[1] * s, Q[2] * s);
      const l = len(TIP);
      if (l > 0.75) mad(NIL, TIP, 0.75 / l, TIP);
    }
  }
  if (!deepest && turned[0] === 0 && turned[1] === 0 && turned[2] === 0) return;
  const k = 1 - Math.exp(-dt / (len(TIP) > len(turned) ? (p.mode === SAW ? 0.008 : 0.018) : passes ? 0.02 : 0.09));
  mix(turned, TIP, k, turned);
  if (len(turned) < 0.002) {
    set(turned, 0, 0, 0);
    if (!deepest) return;
  }
  if (f.w === 0 || f.hand === 0 || !f.alive || f.down) return;
  qRot(f.wq, LONG, Z);
  mad(f.wp, Z, f.slide, SHOULDER);
  vectorQ(turned, 1, Q);
  qMul(Q, f.wq, AT.q);
  qRot(AT.q, LONG, Z);
  mad(SHOULDER, Z, -f.slide, AT.p);
  carry(p, f, AT);
}

/** Somebody has gone `from` of a way: which part of the rest brings them to `to`? */
const part1 = (from, to) => (from >= 1 ? 1 : clamp((to - from) / (1 - from), 0, 1));

/** The hands go on a little when the weapon stands: it turns about the place where it touches, and springs. */
function shock(p, t) {
  let swing = t < p.stand ? 0.085 * smooth(t / 0.03) : 0.085 * Math.exp(-(t - p.stand) * 26) * Math.cos((t - p.stand) * 75);
  if (p.steel) swing -= 0.2 * swell(t - 0.035, 0.045, 0.01, 0.06); // rocked, to get it out of the bone
  if (Math.abs(swing) < 0.001) return;
  qRot(AT.q, LONG, Z);
  cross(Z, p.n, X);
  if (len(X) < 0.2) return;
  norm(X, X);
  onPlace(AT, p.hi * 0.8, P0);
  about(X, swing, Q);
  sub(AT.p, P0, C);
  add3(P0, qRot(Q, C, C), AT.p);
  qMul(Q, AT.q, AT.q);
}
const add3 = (a, b, out) => set(out, a[0] + b[0], a[1] + b[1], a[2] + b[2]);

/** An edge goes no deeper than an edge goes: the rest of the way it is held back. */
function shallow(p, f, foe, dt) {
  const w = WEAPON_LIST[f.w];
  const saw = p.mode === SAW;
  const lets = smooth((p.t - (saw ? 0.15 : p.stand + 0.03)) / (saw ? 0.15 : 0.09)); // not all of it at once at the end
  const reach = w.tip - w.edge[0];
  set(AT.p, f.wp[0], f.wp[1], f.wp[2]);
  setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  p.wound = 0;
  let moved = false;
  // Across a body: only the end of the blade is drawn through it. A saw is held against a limb, not run through the body behind it.
  copy3(foe.pos, POS);
  let back = 0;
  for (let i = HEAD; i <= PELVIS; i++) {
    if (foe.off & (1 << i)) continue;
    let deep = saw ? 0.02 : -1;
    for (const s of p.slits) if (s.part === i && !s.thin) deep = s.deep;
    if (deep < 0 || airTo(AT.p, AT.q, w.edge[0], w.tip, 0, foe.pos, foe.rot, i) > -deep) continue;
    const entry = entryOf(AT, foe.rot, i, -deep);
    if (HALF.by < 0) back = Math.max(back, w.tip - entry);
    p.wound = deep;
  }
  // Past the body it comes out again as fast as arms can stretch.
  back = p.backed = Math.max(Math.min(back, reach, 0.36), p.backed - 3.5 * dt);
  if (back > 0) {
    moved = true;
    mad(AT.p, qRot(AT.q, LONG, Z), -back * (saw ? 1 - lets : 1), AT.p);
  }
  // Into a limb, and after the stand on through it.
  for (const s of p.slits) {
    if (s.part < 0 || !s.thin || foe.off & (1 << s.part)) continue;
    const air = airTo(AT.p, AT.q, w.edge[0], w.tip, 0, foe.pos, foe.rot, s.part);
    // Which way out: the side it came in on, and never through to the other one.
    if (Math.abs(s.n[0]) + Math.abs(s.n[1]) + Math.abs(s.n[2]) < 0.5) set(s.n, N[0], N[1], N[2]);
    const over = dot(N, s.n) >= 0 ? -air - s.deep : 2 * NEAR.d - air - s.deep;
    if (lets < 1) p.wound = Math.max(p.wound, Math.min(-air, s.deep));
    if (over <= 0 || lets >= 1) continue;
    mad(AT.p, s.n, Math.min(over, 0.16) * (1 - lets) * (1 - smooth((over - 0.2) / 0.25)), AT.p);
    moved = true;
  }
  if (moved) carry(p, f, AT);
}
const copy3 = (a, out) => {
  for (let i = 0; i < PART_COUNT * 3; i++) out[i] = a[i];
};

/** What was held in the way is beaten back, and comes again. */
function giveWay(p, f, dt) {
  if (p.beaten > 1) return;
  p.beaten += dt;
  if (f.w === 0 || p.mode !== 0) return;
  const k = p.gave * swell(p.beaten - 0.03, 0.07, 0.03, 0.18);
  if (k < 0.001) return;
  mad(f.wp, p.way, k, AT.p);
  setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  carry(p, f, AT);
}

// ---------------------------------------------------------------- hands that go to the wound

/** Is anybody about to strike them? Then the hands are needed. */
function threatened(f, fighters) {
  for (const g of fighters) {
    if (g === f || !g.alive || g.down || !(g.windup || g.strike || g.kick || g.running)) continue;
    const x = g.pos[PELVIS * 3] - f.pos[PELVIS * 3];
    const z = g.pos[PELVIS * 3 + 2] - f.pos[PELVIS * 3 + 2];
    if (x * x + z * z < 16) return true;
  }
  return false;
}

/** Everything that hurts, as one number: the worst of it. */
function painOf(f, ouch) {
  const { wounds, mended } = f;
  let most = f.gush ? 0.85 : 0;
  const feel = (bit, k) => {
    if (wounds & bit) most = Math.max(most, mended & bit ? k * 0.4 : k);
  };
  feel(BONES, 0.9);
  feel(WOUND.GUT | WOUND.THROAT, 1);
  feel(WOUND.LUNG, 0.8);
  feel(WOUND.RIBS, 0.7);
  feel(15, 0.65); // the four tendons
  if (f.hurt) for (let i = 0; i < PART_COUNT; i++) if (f.hurt[i] > 0.12) most = Math.max(most, 0.22 + 0.5 * Math.min(1, f.hurt[i]));
  if (f.off) most = Math.max(most, 0.95);
  if (f.blood < 35) most = Math.max(most, 0.45);
  return Math.max(most, ouch);
}

const SORE = [0, 0, 0];
const OUTWARD = [0, 0, 0];
function nurse(p, f, fighters, dt, busy) {
  const { sore, feel } = p;
  sore.t += dt;
  // Bandaged or healed it needs no hand any more. News of a wound comes a frame or two before the snapshot that has it.
  if (sore.part >= 0 && (sore.t > sore.lasts || (sore.bit !== 0 && sore.t > 0.2 && (f.mended & sore.bit || !(f.wounds & sore.bit))))) {
    sore.worst = 0;
    sore.bit = 0;
    sore.lasts = 0;
  }
  const { part } = sore;
  const calm = f.alive && !f.down && !busy && sore.lasts > 0 && !f.aiding && !f.stoop;
  const { off } = sore;
  // Which hand is free? The one without a weapon; and never the hand of the arm that hurts.
  if (sore.k <= 0 && off[0] === 0 && off[1] === 0) {
    sore.arm = -1;
    if (part >= 0 && f.hand !== 0) {
      const spare = f.w > 0 ? (f.hand < 0 ? 0 : 1) : part === ARM_R || part === FORE_R ? 1 : part === ARM_L || part === FORE_L ? 0 : sore.p[0] > 0 ? 1 : 0;
      const [upper, fore] = ARMS[spare];
      const own = part === upper || part === fore;
      const useless = f.wounds & ~f.mended & (spare === 0 ? WOUND.BONE_ARM_R : WOUND.BONE_ARM_L);
      if (!own && !useless) sore.arm = spare;
    }
  }
  feel.press[0] = 0;
  feel.press[1] = 0;
  if (sore.arm < 0) {
    sore.k = 0;
    return;
  }
  const [upper, fore] = ARMS[sore.arm];
  const skin = SKIN[Math.max(part, 0)];
  // From the middle of the part out through the wound to the cloth. Nobody reaches their own back.
  const l = Math.hypot(sore.p[0], sore.p[2]);
  const nx = l > 0.02 ? sore.p[0] / l : 0;
  const nz = l > 0.02 ? sore.p[2] / l : 1;
  const there = part >= 0 && part !== upper && part !== fore && !(f.off & (1 << part)) && !(part <= PELVIS && nz < -0.35);
  sore.k = clamp(sore.k + (calm && there && sore.t > 0.28 ? dt / 0.26 : -dt / 0.13), 0, 1);
  if (f.off & ((1 << upper) | (1 << fore)) || !f.alive) {
    set(off, 0, 0, 0);
    return;
  }
  onPart(f.pos, f.rot, fore, HAND, GOAL);
  const k = smooth(sore.k);
  set(B, 0, 0, 0);
  if (k > 0 && there) {
    partQ(f.rot, part, R);
    qRot(R, set(C, nx, 0, nz), OUTWARD);
    const r = wide(f.rot, part, OUTWARD) + 0.02;
    onPart(f.pos, f.rot, part, set(C, nx * r, clamp(sore.p[1], skin[0] - 0.03, skin[1] + 0.05), nz * r), SORE);
    onPart(f.pos, f.rot, CHEST, PARTS[upper].fromParent, SHOULDER);
    const d = far1(SORE, SHOULDER);
    const most = UPPER_ARM + FOREARM - 0.03;
    if (d > most) mix(SHOULDER, SORE, most / d, SORE); // as far towards it as the arm is long
    // On the way it goes round the body, not through it.
    for (let m = 0; m < 3; m++) B[m] = (SORE[m] - GOAL[m]) * k + OUTWARD[m] * 0.1 * Math.sin(Math.PI * k);
    set(feel.palm[sore.arm], -OUTWARD[0], -OUTWARD[1], -OUTWARD[2]);
    feel.press[sore.arm] = k;
  }
  // Wherever it is sent, it only moves as fast as a hand.
  const way = far1(B, off);
  mix(off, B, Math.min(1, (5 * dt + far1(GOAL, sore.was)) / Math.max(way, 1e-6)), off);
  set(sore.was, GOAL[0], GOAL[1], GOAL[2]);
  if (Math.abs(off[0]) + Math.abs(off[1]) + Math.abs(off[2]) < 0.002) {
    if (k === 0) set(off, 0, 0, 0);
    return;
  }
  armTo(f, sore.arm, mad(GOAL, off, 1, GOAL));
  fk(f.pos, f.rot, f.off);
}

/** Broken bones: how far each is bent at this moment. */
function bones(p, f, dt) {
  const { feel, crack, rest } = p;
  const have = f.wounds & BONES;
  if (have !== p.bones) {
    for (let k = 0; k < 4; k++) {
      const bit = WOUND.BONE_ARM_R << k;
      if (have & bit && !(p.bones & bit) && rest[k * 2] === 0 && rest[k * 2 + 1] === 0) {
        // It was broken before we came.
        p.struck.part = -1;
        broken(p, k);
        crack[k * 2 + 1] = 9;
      }
      if (!(have & bit)) rest[k * 2] = rest[k * 2 + 1] = 0;
    }
    p.bones = have;
  }
  if (have === 0 && p.gone) return;
  p.gone = have === 0;
  for (let i = 0; i < 8; i++) {
    if (rest[i] === 0) {
      feel.bend[i] = 0;
      continue;
    }
    crack[i] += dt;
    const c = crack[i];
    const bound = f.mended & (WOUND.BONE_ARM_R << (i >> 1)) ? 0.25 : 1;
    // Round what hits it, back, and it swings out.
    const over = i < 4 ? 19 * DEG : 12 * DEG;
    const at = smooth(c / 0.032) * (rest[i] + over * Math.exp(-Math.max(0, c - 0.05) * 13) * Math.cos(Math.max(0, c - 0.05) * 27));
    feel.bend[i] += (at * bound - feel.bend[i]) * (c < 0.5 ? 1 : 1 - Math.exp(-5 * dt));
    // First it goes the way it was struck. Then what is below the break hangs from it: the break is its highest place. A leg that is stood on stays as it is.
    const part = LIMBS[i >> 1][i & 1];
    partQ(f.rot, part, R);
    qRot(R, set(C, p.driven[i * 3], 0, p.driven[i * 3 + 2]), D);
    const sag = i < 4 ? smooth((c - 0.06) / 0.16) * 1.6 : 0;
    qRot(R, UP, C);
    mad(D, UP, sag, D);
    mad(D, C, -dot(D, C), D);
    norm(D, D, FRONT);
    feel.side[i * 3] = D[0];
    feel.side[i * 3 + 1] = D[1];
    feel.side[i * 3 + 2] = D[2];
  }
}

function told(state, fighters, news) {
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

/**
 * Turns fighters as they are into fighters as they are to be seen: pos, rot, wp, wq and slide are written over, and each gets `feel`.
 * state: from newContact(), fighters: those of the view, news: what happens in this frame, dt: seconds of the fight since the last one.
 */
export function contact(state, fighters, news, dt) {
  state.frame++;
  for (const f of fighters) {
    let p = personOf(state, f.id);
    if (!p) state.people.push((p = newPerson(f.id)));
    const fresh = p.seen !== state.frame - 1;
    if (fresh && p.seen >= 0) {
      const again = newPerson(f.id);
      state.people[state.people.indexOf(p)] = again;
      p = again;
    }
    p.seen = state.frame;
    remember(p, f, dt, fresh);
    for (const b of p.blows) b.t += dt;
    p.ouch *= Math.exp(-0.9 * dt);
  }
  if (state.people.length > fighters.length + 6) state.people = state.people.filter((p) => p.seen === state.frame);
  told(state, fighters, news);
  for (const f of fighters) {
    const p = personOf(state, f.id);
    const busy = f.strike || f.windup || f.guard !== 0 || f.kick || f.duck || threatened(f, fighters);
    p.busy = busy;
    body(p, f, dt, busy);
    bones(p, f, dt);
  }
  for (const f of fighters) {
    const p = personOf(state, f.id);
    if (p.mode !== 0) strike(p, f, fighters, dt);
    else if (f.kick) boots(f, fighters);
    giveWay(p, f, dt);
    aside(p, f, fighters, dt);
    nurse(p, f, fighters, dt, p.busy || p.mode !== 0);
    const { feel } = p;
    feel.pain = f.alive ? painOf(f, p.ouch) : 0;
    if (f.stun) feel.dazed = 1;
    f.feel = feel;
  }
}
