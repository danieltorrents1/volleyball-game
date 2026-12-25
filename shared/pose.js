// Where the hands and the weapon belong at every moment of every move. Pure functions with no state:
// the simulation turns their answers into muscle targets, so what you see is always what hits.
//
// A `frame` is the fighter's facing: {f, r, u} = forward, right and up unit vectors.
// A `hold` is {h, z, y}: hand position relative to the shoulder, weapon direction (grip to tip) and
// weapon top (the back of a blade; its cutting edge is -y). `side` is 1 for the right arm, -1 for the left.
import { clamp, lerp, smooth } from './constants.js';
import { cross, dot, len, mad, mix, norm, qMix, qRot, qZY, scale, set, sub, yawDir, yawRight } from './math3.js';

export const makeHold = () => ({ h: [0, 0, 0], z: [0, 1, 0], y: [0, 0, -1] });

export function makeFrame(yaw, out = { f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0] }) {
  yawDir(yaw, out.f);
  yawRight(yaw, out.r);
  return out;
}

/** a*f + b*r + c*u, with b towards the weapon side. */
function local(fr, side, a, b, c, out) {
  const { f, r, u } = fr;
  b *= side;
  return set(out, f[0] * a + r[0] * b + u[0] * c, f[1] * a + r[1] * b + u[1] * c, f[2] * a + r[2] * b + u[2] * c);
}

function orient(hold, z, y) {
  norm(z, hold.z, [0, 1, 0]);
  mad(y, hold.z, -dot(y, hold.z), hold.y);
  if (len(hold.y) < 1e-4) cross(hold.z, Math.abs(hold.z[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], hold.y);
  norm(hold.y, hold.y);
  return hold;
}

const T = [0, 0, 0];
const T2 = [0, 0, 0];

/**
 * How every weapon is carried while nothing happens, after the people who teach it (docs/HOLDS.md has the sources):
 *   h, z, y   the main hand seen from its shoulder, where the weapon points and where its top looks
 *   free      the other hand, seen from its own shoulder, when it is not on the weapon
 *   lead      how far the foot of the free hand stands in front (m); minus = the foot of the weapon's side is in front
 *   turn      how far the weapon's shoulder is turned back (radians); minus = it is in front
 * Directions are [forwards, towards the weapon's side, up].
 */
const carry = (h, z, y, lead, turn, free = [0.25, -0.15, -0.1]) => ({ h, z, y, lead, turn, free });
export const CARRY = {
  // The left in front to find the distance, the right by the chin.
  fists: carry([0.24, -0.12, 0.08], [0.45, -0.15, 0.9], [-0.9, 0, 0.45], 0.2, 0.3, [0.36, -0.08, 0.09]),
  // The blade in front and the free hand behind it, up before chest and neck.
  knife: carry([0.3, -0.05, -0.24], [0.9, -0.2, 0.25], [-0.25, 0, 0.95], -0.11, -0.1, [0.16, -0.14, -0.02]),
  // Longer and heavier than that: lower, and the point further up.
  machete: carry([0.29, -0.09, -0.22], [0.85, 0.02, 0.35], [-0.35, 0, 0.92], -0.11, -0.1, [0.17, -0.13, -0.02]),
  // The left fist a hand's breadth in front of the navel, the point at the height of the other one's throat, the right foot in front.
  sword: carry([0.36, -0.2, -0.27], [0.9, 0, 0.42], [-0.42, 0, 0.9], -0.14, -0.08),
  // The head beside our own, the left hand at the foot of the haft.
  axe: carry([0.28, -0.08, -0.1], [0.2, 0.35, 0.9], [-0.9, 0, 0.3], 0.2, 0.4),
  // The rear hand at the hip.
  pike: carry([0.04, -0.04, -0.4], [1, -0.1, 0.12], [0, 0, 1], 0.24, 0.5),
  // Over the back shoulder, both hands before it, side on.
  bat: carry([0.16, -0.12, -0.06], [-0.35, 0.3, 0.85], [-0.8, -0.2, -0.3], 0.21, 0.5),
  // A walking stick against ruffians: right hand high, left arm out in front like a shield.
  umbrella: carry([0.12, 0.14, 0.14], [0.75, -0.3, 0.55], [-0.5, 0, 0.8], 0.19, 0.42, [0.38, -0.04, -0.04]),
  trimmer: carry([0.2, -0.1, -0.34], [1, -0.12, 0.14], [0, 0, 1], 0.12, 0.3),
  // Down and ready, both hands on it, square to whoever is in front.
  pistol: carry([0.33, -0.18, -0.24], [0.9, -0.04, -0.3], [0.3, 0, 0.9], 0.04, 0.05),
  shotgun: carry([0.2, -0.1, -0.26], [0.9, -0.28, 0.12], [0, 0, 1], 0.2, 0.45),
  smg: carry([0.2, -0.1, -0.26], [0.9, -0.28, 0.12], [0, 0, 1], 0.2, 0.45),
  musket: carry([0.2, -0.1, -0.26], [0.9, -0.28, 0.12], [0, 0, 1], 0.2, 0.45),
};

/** Is the second hand behind the main one, as on a sword, a bat or an axe? Then the hands work side by side, before the middle of the body. */
export const twoHanded = (w) => w.grip2 !== null && w.grip2 < (w.grip || 0);

/**
 * The point that a swing turns round, seen from the shoulder: the shoulder itself for one hand, a place between the shoulders
 * for two, the hip for a spear, whose rear hand hardly moves while the front one sweeps the shaft across.
 */
export function pivotOf(w, fr, side, out) {
  if (w.feed) return local(fr, side, 0.1, -0.06, -0.3, out);
  return local(fr, side, 0, twoHanded(w) ? (w.slide ? -0.09 : -0.13) : 0, 0, out);
}

/** Relaxed but ready. `aim` is the direction to the target. */
export function readyHold(w, fr, aim, side, out) {
  const c = CARRY[w.key];
  local(fr, side, c.h[0], c.h[1], c.h[2], out.h);
  // The other fist of a boxer is a little further out.
  if (w.kind === 'fists' && side < 0) local(fr, side, c.free[0], c.free[1], c.free[2], out.h);
  if (w.key === 'pike') return orient(out, mad(aim, fr.u, 0.1, T), fr.u);
  return orient(out, local(fr, side, c.z[0], c.z[1], c.z[2], T), local(fr, side, c.y[0], c.y[1], c.y[2], T2));
}

/**
 * Guard. `g` is null for the plain guard, or the angle on the screen plane that the guard faces:
 * 0 = the defender's right, PI/2 = overhead, PI = their left, -PI/2 = low.
 */
export function guardHold(w, fr, aim, g, side, out) {
  if (w.kind === 'fists') {
    // Both beside the face. Whoever moves the head as well (g) takes them along.
    local(fr, side, 0.25, -0.13, 0.15, out.h);
    return orient(out, local(fr, side, 0.25, -0.12, 1, T), local(fr, side, -1, 0, 0.2, T2));
  }
  if (w.key === 'umbrella') {
    // Opened like a shield towards the attacker.
    const lift = g === null ? 0.05 : Math.sin(g) * 0.3;
    const across = g === null ? -0.12 : Math.cos(g) * 0.2 * side;
    local(fr, side, 0.36, across - 0.06, -0.16 + lift * 0.6, out.h);
    return orient(out, local(fr, side, 1, across * 0.6, 0.12 + lift, T), fr.u);
  }
  if (w.kind === 'gun') {
    // A gun has its handle square to the barrel, so it cannot be held out like a blade: it goes slantwise across the body,
    // muzzle past the other shoulder, and moves a little towards the side that is threatened.
    const over = g === null ? 0 : Math.sin(g);
    const out2 = g === null ? 0 : Math.cos(g) * side;
    if (w.grip2 === null) {
      local(fr, side, 0.36, -0.06 + out2 * 0.1, -0.06 + over * 0.14, out.h);
      return orient(out, local(fr, side, 0.5, -0.5, 0.7, T), local(fr, side, -0.75, -0.1, 0.55, T2));
    }
    local(fr, side, 0.27, 0.02 + out2 * 0.1, -0.33 + over * 0.17, out.h);
    return orient(out, local(fr, side, 0.3, -0.72, 0.62 - over * 0.35, T), local(fr, side, -0.55, 0.25, 0.7, T2));
  }
  const long = clamp((w.tip - w.butt) / 1.1, 0.5, 1.2);
  const two = twoHanded(w);
  if (g === null) {
    // Across the body, tip up: to the far side in one hand, to the near side in two, so that the arms do not cross.
    if (two) {
      local(fr, side, 0.34, w.slide ? -0.03 : -0.15, w.slide ? 0 : -0.16, out.h);
      return orient(out, local(fr, side, 0.2, 0.4, 0.9, T), local(fr, side, -1, 0, 0, T2));
    }
    local(fr, side, 0.36, 0.02, -0.24, out.h);
    return orient(out, local(fr, side, 0.22, -0.62, 0.85, T), local(fr, side, -1, 0, 0, T2));
  }
  // The weapon stands square to the threatened direction, between it and the body.
  const cx = Math.cos(g) * side;
  const sy = Math.sin(g);
  // Two ways to hold a bar square to a direction: pick the one with the tip up. Level, it points away from the hand's
  // side, or towards it when the second hand holds the end.
  let tx = -sy;
  let ty = cx;
  if (ty < -0.05 || (Math.abs(ty) <= 0.05 && (two ? tx < 0 : tx > 0))) {
    tx = -tx;
    ty = -ty;
  }
  if (two) {
    // Both hands stay before the body; it is the weapon that goes to the side.
    local(fr, side, 0.36, cx * 0.2 - 0.22 - tx * 0.12, sy * 0.3 - 0.12 - ty * 0.1, out.h);
    return orient(out, local(fr, side, 0.2, tx + cx * 0.12, ty, T), local(fr, side, -1, 0, 0, T2));
  }
  const mx = cx * 0.3 - 0.2 - tx * 0.42 * long;
  const my = sy * 0.34 - 0.1 - ty * 0.42 * long;
  local(fr, side, 0.4, clamp(mx, -0.5, 0.32), clamp(my, -0.45, 0.42), out.h);
  return orient(out, local(fr, side, 0.2, tx, ty, T), local(fr, side, -1, 0, 0, T2));
}

const DA = [0, 0, 0];
const DB = [0, 0, 0];
const MID = [0, 0, 0];
const NRM = [0, 0, 0];
const TAN = [0, 0, 0];
const W = [0, 0, 0];

/** Angles (radians) that a slash turns through, measured from the middle of the line. A long shaft cannot go round behind us. */
const SWEEP = [-2.15, 1.35];
const SHAFT = [-1.25, 0.95];
export const sweepOf = (w) => (w.feed ? SHAFT : SWEEP);

/**
 * A slash along the line a -> b (points relative to the shoulder), at progress u: 0 = fully drawn back,
 * 1 = followed through. The weapon passes the middle of the line at about u = 0.6.
 */
export function slashHold(w, a, b, u, side, out) {
  norm(a, DA, [0, 0, 1]);
  norm(b, DB, [0, 0, 1]);
  add2(DA, DB, MID);
  norm(MID, MID, DA);
  sub(b, a, TAN);
  mad(TAN, MID, -dot(TAN, MID), TAN);
  norm(TAN, TAN, [0, -1, 0]);
  cross(MID, TAN, NRM); // turning about NRM moves MID towards TAN
  const [from, to] = sweepOf(w);
  const th = lerp(from, to, u);
  const fist = w.kind === 'fists';
  const arm = th * (fist ? 0.62 : th < 0 ? 0.52 : 0.72);
  const bent = (0.3 + 0.24 * Math.exp(-((th + 0.05) ** 2) / 1.1)) * (w.feed ? 0.35 : 1);
  const c = Math.cos(arm) * bent;
  const s = Math.sin(arm) * bent;
  set(out.h, MID[0] * c + TAN[0] * s, MID[1] * c + TAN[1] * s, MID[2] * c + TAN[2] * s);
  const c2 = Math.cos(th);
  const s2 = Math.sin(th);
  set(W, MID[0] * c2 + TAN[0] * s2, MID[1] * c2 + TAN[1] * s2, MID[2] * c2 + TAN[2] * s2);
  // Direction of travel: the cutting edge leads, so the top of the blade trails.
  set(T, MID[0] * s2 - TAN[0] * c2, MID[1] * s2 - TAN[1] * c2, MID[2] * s2 - TAN[2] * c2);
  return orient(out, W, T);
}

function add2(a, b, out) {
  return set(out, a[0] + b[0], a[1] + b[1], a[2] + b[2]);
}

/** How far through its sweep a slash is at time k (0..1) of the strike: slow start, fast middle, soft end. */
export const slashEase = (k) => {
  const x = clamp(k, 0, 1);
  return x < 0.5 ? 2.2 * x * x + 0.1 * x : 1 - (1 - x) * (1 - x) * 1.6;
};

/**
 * Stabs. `from`: where the hand is drawn back to, seen from the shoulder: beside the ribs, or before the belly if the other hand is
 * behind it on the haft. `high`: the same for plunging it down into somebody who is bent double or on the ground. `to`: how far away
 * it ends; with the other hand in front of it the arm cannot straighten. `way`: how fast the point is at its best, times the
 * seconds the strike takes (measured): the longer the way, the more speed it gathers.
 */
const STABS = {
  one: { from: [-0.05, 0.1, -0.3], high: [0.08, 0.08, 0.16], to: 0.56, way: 2.75 },
  two: { from: [0.17, -0.12, -0.26], high: [0.2, -0.12, 0.14], to: 0.56, way: 1.36 },
  axe: { from: [0.26, -0.06, -0.26], high: [0.24, -0.06, 0.12], to: 0.56, way: 1.14 },
  pike: { from: [-0.2, 0.08, -0.26], high: [-0.1, 0.1, 0.18], to: 0.47, way: 3.5 },
  fists: { from: [0.06, 0.05, -0.26], high: [0.1, 0.05, 0.1], to: 0.56, way: 1.85 },
};
export const thrustOf = (w) => STABS[w.feed ? 'pike' : w.kind === 'fists' ? 'fists' : !twoHanded(w) ? 'one' : w.slide ? 'axe' : 'two'];
/** How far from the shoulder a stab hurts most: the point has come two thirds of its way. */
export const stabReach = (w) => lerp(thrustOf(w).from[0], thrustOf(w).to, 0.66) + w.tip - (w.grip || 0) + 0.1;

/** A stab at point `a` (relative to the shoulder). u: 0 = drawn back, 1 = arm at full stretch. `over`: from above. */
export function stabHold(w, fr, a, u, side, over, out) {
  norm(a, MID, fr.f);
  const { high, to } = thrustOf(w);
  const from = over ? high : thrustOf(w).from;
  local(fr, side, from[0], from[1], from[2], out.h);
  scale(out.h, 1 - u, out.h);
  mad(out.h, MID, to * u, out.h);
  if (!over) mad(out.h, fr.u, -0.5 * u * (1 - u) * (1 + Math.max(0, MID[1])), out.h);
  // Point from the hand to the target, not from the shoulder, so the tip lands on the spot.
  sub(a, out.h, T);
  return orient(out, T, fr.u);
}

/**
 * Turns a weapon of length l in the hand, away from a point `goal` (relative to the shoulder) and towards the unit vector `dir`, until
 * none of it is nearer to that point than `room`.
 */
export function turnAside(hold, l, goal, room, dir) {
  sub(goal, hold.h, T);
  const d = len(T);
  if (room < 0.005 || d >= l + room || d < 1e-3) return hold;
  // Either the side of the blade is what comes too near, or only its point.
  const angle = d * d - room * room < l * l ? Math.asin(Math.min(1, room / d)) : Math.acos(clamp((l * l + d * d - room * room) / (2 * l * d), -1, 1));
  scale(T, 1 / d, T);
  mad(dir, T, -dot(dir, T), T2);
  norm(T2, T2, hold.y);
  mad(scale(T, Math.cos(angle), T), T2, Math.sin(angle), T);
  return orient(hold, T, set(W, hold.y[0], hold.y[1], hold.y[2]));
}

/** Lifts the point of a weapon of length l until it reaches no further than `room` metres ahead, over the ground. */
export function pointUp(hold, l, room, k) {
  const { z } = hold;
  const flat = Math.hypot(z[0], z[2]);
  if (flat * l <= room || flat < 1e-3) return hold;
  const c = lerp(flat, Math.max(0.05, room / l), k) / flat;
  const x = z[0] * c;
  const v = z[2] * c;
  set(T, x, Math.sqrt(Math.max(0, 1 - x * x - v * v)), v);
  return orient(hold, T, set(W, hold.y[0], hold.y[1], hold.y[2]));
}

/**
 * A straight punch or an uppercut at the point `goal` (relative to the shoulder), at progress u: 0 = drawn back,
 * 1 = landed. Straights go from the chin to the goal by the shortest way. An uppercut drops to the ribs, comes forward
 * underneath whatever guard there is, and then goes up. Hooks and overhands are swings: see slashHold.
 */
export function punchHold(punch, fr, goal, u, side, out) {
  norm(goal, MID, fr.f);
  const far = Math.min(len(goal) - 0.06, 0.57);
  if (punch !== 'uppercut') {
    if (punch === 'jab') local(fr, side, 0.24, -0.07, 0.06, out.h);
    else local(fr, side, 0.1, -0.02, 0.04, out.h);
    mix(out.h, scale(MID, far, T), u, out.h);
    return orient(out, MID, local(fr, side, -0.3, 0, 1, T2));
  }
  const ahead = Math.max(0.2, dot(goal, fr.f) - 0.04);
  const across = dot(goal, fr.r) * side;
  const up = dot(goal, fr.u);
  const k = clamp(u / 0.5, 0, 1);
  const r = clamp((u - 0.35) / 0.65, 0, 1);
  local(fr, side, lerp(0.06, Math.min(ahead, 0.46), k), lerp(0.02, across, k), lerp(-0.36, up - 0.02, r * r), out.h);
  return orient(out, local(fr, side, 0.35, 0, 1, T), local(fr, side, 1, 0, -0.35, T2));
}

/** Gun raised and pointing along unit direction `aim`. `kick` 0..1 is recoil. */
export function gunHold(w, fr, aim, kick, side, out) {
  if (w.grip2 === null) {
    local(fr, side, 0, -0.09, 0.05 + kick * 0.09, out.h);
    mad(out.h, aim, 0.5 - kick * 0.1, out.h);
  } else {
    local(fr, side, 0, -0.07, 0.03 + kick * 0.03, out.h);
    mad(out.h, aim, 0.24 - kick * 0.07, out.h);
  }
  return orient(out, mad(aim, fr.u, kick * (w.grip2 === null ? 0.5 : 0.16), T), fr.u);
}

/** Overarm throw at unit direction `aim`. u: 0 = wound up behind the head, 1 = released. */
export function throwHold(w, fr, aim, u, side, out) {
  const th = lerp(-2.1, 0.35, u);
  local(fr, side, 0, 0.12 * (1 - u), 0, out.h);
  cross(aim, fr.u, T);
  norm(T, T, fr.r);
  cross(T, aim, T2); // square to the aim, upwards
  const c = Math.cos(th);
  const s = -Math.sin(th);
  const e = 0.4 + 0.12 * u;
  mad(out.h, aim, c * e, out.h);
  mad(out.h, T2, s * e, out.h);
  const flat = w.throw && w.throw.spin === 0;
  const th2 = flat ? 0 : th * 0.75 - 0.4 * (1 - u);
  set(W, aim[0] * Math.cos(th2) - T2[0] * Math.sin(th2), aim[1] * Math.cos(th2) - T2[1] * Math.sin(th2), aim[2] * Math.cos(th2) - T2[2] * Math.sin(th2));
  // Its top turns with it, or it would flip over in the hand as it comes past upright.
  mad(scale(T2, Math.cos(th2), T2), aim, Math.sin(th2), T2);
  return orient(out, W, flat ? fr.u : T2);
}

/** Longer than this from end to end, and a weapon is carried on the back. */
const LONG = 0.95;
export const onBack = (w) => w.tip - w.butt > LONG;

/**
 * Where a weapon comes out of the coat and goes back into it: a short one at the far hip, its point down along the leg; a long one behind the shoulder,
 * hanging down the back; a pike standing upright there. `over`: a long one half way over the shoulder, its point up.
 */
export function coatHold(w, fr, side, over, out) {
  if (over) {
    local(fr, side, 0.1, 0.05, 0.22, out.h);
    return orient(out, local(fr, side, -0.6, 0.16, 0.8, T), local(fr, side, -0.8, 0, -0.6, T2));
  }
  if (w.feed) {
    local(fr, side, -0.02, 0.16, -0.1, out.h);
    return orient(out, local(fr, side, -0.12, 0.05, 1, T), local(fr, side, -1, 0, -0.1, T2));
  }
  if (onBack(w)) {
    local(fr, side, -0.08, -0.02, 0.2, out.h);
    return orient(out, local(fr, side, -0.35, -0.2, -0.9, T), local(fr, side, -0.93, 0, 0.35, T2));
  }
  local(fr, side, 0.18, -0.27, -0.4, out.h);
  return orient(out, local(fr, side, -0.42, -0.3, -0.85, T), local(fr, side, 0.85, 0.1, -0.5, T2));
}

/** From hand position a to b (relative to the shoulder), swinging round the shoulder as an arm does. */
export function blendHand(a, b, t, out) {
  const la = len(a);
  const lb = len(b);
  if (la < 0.05 || lb < 0.05) return mix(a, b, t, out);
  let c = dot(a, b) / (la * lb);
  if (c > 0.97) return mix(a, b, t, out);
  scale(a, 1 / la, DA);
  scale(b, 1 / lb, DB);
  if (c < -0.94) {
    // Almost opposite: any way round would do, so pick one and stick to it.
    set(DB, DB[0] - DA[2] * 0.4, DB[1] + 0.1, DB[2] + DA[0] * 0.4);
    norm(DB, DB);
    c = clamp(dot(DA, DB), -0.999, 1);
  }
  const angle = Math.acos(c);
  const s = Math.sin(angle);
  const l = la + (lb - la) * t;
  const ka = (Math.sin((1 - t) * angle) / s) * l;
  const kb = (Math.sin(t * angle) / s) * l;
  return set(out, DA[0] * ka + DB[0] * kb, DA[1] * ka + DB[1] * kb, DA[2] * ka + DB[2] * kb);
}

/** Blends two holds: the hand swings round the shoulder, the weapon turns the shortest way. */
export function blendHold(a, b, t, out) {
  qZY(a.z, a.y, QA);
  qZY(b.z, b.y, QB);
  qMix(QA, QB, t, QA);
  blendHand(a.h, b.h, t, out.h);
  qRot(QA, [0, 0, 1], out.z);
  qRot(QA, [0, 1, 0], out.y);
  return out;
}
const QA = [0, 0, 0, 1];
const QB = [0, 0, 0, 1];

/**
 * Keeps a hand (relative to its shoulder) where the arm can go: not too far, and not through the
 * shoulder itself, which it goes round by way of the front of the ribs.
 */
export function limitHand(h, fr, reach = 0.575) {
  const l = len(h);
  if (l > reach) return scale(h, reach / l, h);
  const near = 0.27;
  if (l < near) {
    mad(h, fr.f, (near - l) * 0.55, h);
    mad(h, fr.u, (l - near) * 0.85, h);
  }
  return h;
}

export function limitHold(hold, reach = 0.575) {
  const l = len(hold.h);
  if (l > reach) scale(hold.h, reach / l, hold.h);
  return hold;
}

/** Where the free hand goes when it has nothing to hold: where the weapon wants it, or out to the side during a big swing. */
export function freeHand(w, fr, side, fling, out) {
  const [f, r, u] = CARRY[w.key].free;
  return local(fr, side, lerp(f, 0.09, fling), lerp(r, 0.21, fling), lerp(u, -0.26, fling), out);
}

// Which way an elbow points. An arm must never swing through its own elbow direction, or the elbow
// would flip over, so every kind of move has one that it cannot meet.

/** At rest: down, back and a little outwards. */
export const elbowPole = (fr, side, out) => local(fr, side, -0.45, 0.4, -0.8, out);
/** Stabbing: close along the ribs, straight back. */
export const stabPole = (fr, side, out) => local(fr, side, -0.85, 0.26, -0.4, out);
/** Throwing overarm: outwards. */
export const throwPole = (fr, side, out) => local(fr, side, 0.1, 0.9, -0.3, out);
/**
 * Slashing along a -> b (relative to the shoulder), at progress u. The edge leads, and a wrist only turns so far: so the
 * elbow has to hang when the blow comes from the arm's own side (palm up), and has to be up and out when it comes from
 * the other one (palm down). Overhead it starts in front of the face; from below it starts behind the ribs.
 */
export function slashPole(fr, a, b, u, side, out) {
  sub(b, a, TAN);
  const across = dot(TAN, fr.r) * side; // towards the arm's own side: a backhand
  const up = dot(TAN, fr.u);
  const l = Math.abs(across) + Math.abs(up);
  if (l < 1e-4) return elbowPole(fr, side, out);
  const s = across / l;
  const v = up / l;
  const from = s > 0 ? BACKHAND : FOREHAND;
  const other = v > 0 ? UPWARDS : DOWNWARDS;
  const ks = Math.abs(s);
  const kv = Math.abs(v);
  for (let i = 0; i < 3; i++) W[i] = lerp(from[i], from[i + 3], u) * ks + lerp(other[i], other[i + 3], u) * kv;
  return norm(local(fr, side, W[0], W[1], W[2], out), out);
}
/** Forwards, outwards, up: when the blow begins, and when it has gone through. */
const FOREHAND = [-0.35, 0.55, -0.75, 0.25, 0.3, -0.9];
const BACKHAND = [0.7, 0.6, 0.25, -0.45, 0.4, 0.8];
const DOWNWARDS = [0.55, 0.75, 0.25, -0.35, 0.6, -0.7];
const UPWARDS = [-0.8, 0.55, -0.15, -0.1, 0.55, -0.8];

/**
 * How the trunk moves with an attack along a -> b at progress u. Returns {twist, bend, tilt}:
 * chest turn to the left, forward bend and sideways lean, in radians.
 */
export function trunk(w, fr, a, b, u, out) {
  sub(b, a, T);
  const l = len(T) || 1;
  const right = dot(T, fr.r) / l;
  const up = T[1] / l;
  const k = 1 - 2 * smooth(u);
  out.twist = right * (twoHanded(w) ? 0.74 : 0.62) * k; // with both hands on it the whole back swings along
  out.bend = up < 0 ? up * 0.32 * k + 0.1 : up * 0.34 * k + 0.06;
  out.tilt = right * 0.1 * k;
  return out;
}
