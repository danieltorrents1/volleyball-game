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

/** Relaxed but ready: weapon up in front. `aim` is the direction to the target. */
export function readyHold(w, fr, aim, side, out) {
  if (w.kind === 'fists') {
    // The left in front to find the distance, the right by the chin.
    if (side > 0) local(fr, side, 0.24, -0.12, 0.08, out.h);
    else local(fr, side, 0.36, -0.08, 0.09, out.h);
    return orient(out, local(fr, side, 0.45, -0.15, 0.9, T), local(fr, side, -0.9, 0, 0.45, T2));
  }
  if (w.kind === 'gun') {
    if (w.grip2 === null) {
      local(fr, side, 0.33, -0.1, -0.24, out.h);
      return orient(out, local(fr, side, 1, -0.05, -0.1, T), fr.u);
    }
    local(fr, side, 0.2, -0.1, -0.26, out.h);
    return orient(out, local(fr, side, 0.9, -0.28, 0.12, T), fr.u);
  }
  if (w.kind === 'saw') {
    local(fr, side, 0.2, -0.1, -0.34, out.h);
    return orient(out, local(fr, side, 1, -0.12, 0.14, T), fr.u);
  }
  if (w.kind === 'bomb') {
    local(fr, side, 0.3, 0.02, -0.16, out.h);
    return orient(out, fr.f, fr.u);
  }
  if (w.key === 'pike') {
    local(fr, side, 0.12, -0.04, -0.36, out.h);
    return orient(out, mad(aim, fr.u, 0.1, T), fr.u);
  }
  if (w.grip2 !== null) {
    local(fr, side, 0.28, -0.13, -0.2, out.h);
    return orient(out, local(fr, side, 0.3, 0.22, 0.9, T), local(fr, side, -0.9, 0, 0.3, T2));
  }
  const reach = clamp(w.tip, 0.3, 1);
  local(fr, side, 0.34, -0.07, -0.2, out.h);
  return orient(out, local(fr, side, 0.75, -0.16, 0.35 + 0.35 * reach, T), local(fr, side, -0.4, 0, 0.8, T2));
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
  const long = clamp((w.tip - w.butt) / 1.1, 0.5, 1.2);
  if (g === null) {
    // Across the body, tip up and to the far side.
    local(fr, side, 0.36, 0.02, -0.24, out.h);
    return orient(out, local(fr, side, 0.22, -0.62, 0.85, T), local(fr, side, -1, 0, 0, T2));
  }
  // The weapon stands square to the threatened direction, between it and the body.
  const cx = Math.cos(g) * side;
  const sy = Math.sin(g);
  // Two ways to hold a bar square to a direction: pick the one with the tip up, or away from the hand's side.
  let tx = -sy;
  let ty = cx;
  if (ty < -0.05 || (Math.abs(ty) <= 0.05 && tx > 0)) {
    tx = -tx;
    ty = -ty;
  }
  const mx = cx * 0.3 - 0.2 - tx * 0.42 * long;
  const my = sy * 0.34 - 0.1 - ty * 0.42 * long;
  local(fr, side, 0.4, clamp(mx, -0.5, 0.32), clamp(my, -0.45, 0.42), out.h);
  return orient(out, local(fr, side, 0.2, tx, ty, T), local(fr, side, -1, 0, 0, T2));
}

/** Hanging from an open umbrella. */
export function glideHold(fr, side, out) {
  local(fr, side, 0.16, -0.12, 0.5, out.h);
  return orient(out, local(fr, side, 0.05, 0, 1, T), local(fr, side, -1, 0, 0, T2));
}

const DA = [0, 0, 0];
const DB = [0, 0, 0];
const MID = [0, 0, 0];
const NRM = [0, 0, 0];
const TAN = [0, 0, 0];
const W = [0, 0, 0];

/** Angles (radians) that a slash turns through, measured from the middle of the line. */
export const SWEEP = { from: -2.15, to: 1.35 };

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
  const th = lerp(SWEEP.from, SWEEP.to, u);
  const fist = w.kind === 'fists';
  const arm = th * (fist ? 0.62 : th < 0 ? 0.52 : 0.72);
  const bent = 0.3 + 0.24 * Math.exp(-((th + 0.05) ** 2) / 1.1);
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

/** A stab at point `a` (relative to the shoulder). u: 0 = drawn back, 1 = arm at full stretch. */
export function stabHold(w, fr, a, u, side, out) {
  norm(a, MID, fr.f);
  // From beside the ribs, never through the shoulder itself.
  if (w.key === 'pike') local(fr, side, -0.2, 0.08, -0.26, out.h);
  else if (w.kind === 'fists') local(fr, side, 0.06, 0.05, -0.26, out.h);
  else local(fr, side, -0.05, 0.1, -0.3, out.h);
  scale(out.h, 1 - u, out.h);
  mad(out.h, MID, (w.key === 'pike' ? 0.52 : 0.56) * u, out.h);
  mad(out.h, fr.u, -0.5 * u * (1 - u) * (1 + Math.max(0, MID[1])), out.h);
  // Point from the hand to the target, not from the shoulder, so the tip lands on the spot.
  sub(a, out.h, T);
  return orient(out, T, fr.u);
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
  return orient(out, W, flat ? fr.u : T2);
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

/** Where the free hand goes when it has nothing to hold: up in front, or flung out during a big swing. */
export function freeHand(fr, side, fling, out) {
  return local(fr, side, 0.3 - 0.36 * fling, -0.1 + 0.4 * fling, -0.08 - 0.12 * fling, out);
}

// Which way an elbow points. An arm must never swing through its own elbow direction, or the elbow
// would flip over, so every kind of move has one that it cannot meet.

/** At rest: down, back and a little outwards. */
export const elbowPole = (fr, side, out) => local(fr, side, -0.45, 0.4, -0.8, out);
/** Stabbing: back and outwards. */
export const stabPole = (fr, side, out) => local(fr, side, -0.7, 0.5, -0.1, out);
/** Throwing overarm: outwards. */
export const throwPole = (fr, side, out) => local(fr, side, 0.1, 0.9, -0.3, out);
/** Slashing along a -> b (relative to the shoulder): square to the plane of the swing. */
export function slashPole(fr, a, b, side, out) {
  cross(a, b, NRM);
  if (len(NRM) < 1e-4) return elbowPole(fr, side, out);
  norm(NRM, NRM);
  return scale(NRM, dot(NRM, elbowPole(fr, side, T)) < 0 ? -1 : 1, out);
}

/**
 * How the trunk moves with an attack along a -> b at progress u. Returns {twist, bend, tilt}:
 * chest turn to the left, forward bend and sideways lean, in radians.
 */
export function trunk(fr, a, b, u, out) {
  sub(b, a, T);
  const l = len(T) || 1;
  const right = dot(T, fr.r) / l;
  const up = T[1] / l;
  const k = 1 - 2 * smooth(u);
  out.twist = right * 0.62 * k;
  out.bend = up < 0 ? up * 0.32 * k + 0.1 : up * 0.34 * k + 0.06;
  out.tilt = right * 0.1 * k;
  return out;
}
