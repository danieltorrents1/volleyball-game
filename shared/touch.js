// Where a weapon and a body touch: sums about sticks, skins and limbs of two bones, for landing.js and contact.js.
//
// The short names in capitals are workbenches, so that nothing has to be thrown away: whoever calls something from here must expect them to be
// written over. What a function leaves in them on purpose is said above it.
import { PART, PART_COUNT, clamp, smooth } from './constants.js';
import { cross, dot, len, mad, mix, norm, qBasis, qMix, qMul, qRot, qRotInv, set, setQ, sub } from './math3.js';
import { fk, onPart, partQ } from './rig.js';

const { PELVIS, ARM_R, FORE_R, ARM_L, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;

export const LIMBS = [[ARM_R, FORE_R], [ARM_L, FORE_L], [THIGH_R, SHIN_R], [THIGH_L, SHIN_L]];
export const ARMS = [LIMBS[0], LIMBS[1]];
export const LEGS = [LIMBS[2], LIMBS[3]];

/** What is drawn of each part, clothes included (and the hand with the forearm), along its own y axis: from, to, half its width, half its depth (measured on the meshes). */
export const SKIN = [
  [-0.02, 0.06, 0.18, 0.195], [-0.17, 0.07, 0.205, 0.165], [-0.06, 0.06, 0.192, 0.158],
  [-0.12, 0.12, 0.08, 0.08], [-0.2, 0.11, 0.056, 0.056], [-0.12, 0.12, 0.08, 0.08], [-0.2, 0.11, 0.056, 0.056],
  [-0.19, 0.17, 0.092, 0.092], [-0.18, 0.18, 0.062, 0.062], [-0.19, 0.17, 0.092, 0.092], [-0.18, 0.18, 0.062, 0.062],
];

// ---------------------------------------------------------------- sums without garbage

export const newPlace = () => ({ p: [0, 0, 0], q: [0, 0, 0, 1] });

export const A = [0, 0, 0];
export const B = [0, 0, 0];
export const C = [0, 0, 0];
export const D = [0, 0, 0];
const E = [0, 0, 0];
export const N = [0, 0, 0];
export const X = [0, 0, 0];
export const Y = [0, 0, 0];
export const Z = [0, 0, 0];
export const Q = [0, 0, 0, 1];
export const R = [0, 0, 0, 1];
export const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
export const FRONT = [0, 0, 1];
export const LONG = [0, 0, 1];

export const putQ = (rot, i, q) => {
  const o = i * 4;
  rot[o] = q[0];
  rot[o + 1] = q[1];
  rot[o + 2] = q[2];
  rot[o + 3] = q[3];
};

/** Part i of rot = k of the way from part i of a to part i of b. */
export function between(a, b, i, k, rot) {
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
export function turnPart(rot, i, q) {
  partQ(rot, i, R);
  putQ(rot, i, qMul(q, R, R));
}
/** The rotation about `axis` (length 1) by `angle`. */
export const about = (axis, angle, out) => {
  const s = Math.sin(angle / 2);
  return setQ(out, axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2));
};
/** There in `rise` seconds, stays for `stay`, gone in `fall`. */
export const swell = (t, rise, stay, fall) => (t <= 0 ? 0 : t < rise ? smooth(t / rise) : 1 - smooth((t - rise - stay) / fall));

export const NEAR = { s: 0, t: 0, d: 0 };
/** The two nearest points of two lines from a0 to a1 and from b0 to b1: NEAR.s and NEAR.t say how far along, A and B where. */
export function nearest(a0, a1, b0, b1) {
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

export const S0 = [0, 0, 0];
export const S1 = [0, 0, 0];
export const P0 = [0, 0, 0];
export const P1 = [0, 0, 0];
/** How much air there is between a weapon at place (p, q), from lo to hi along it, and what is drawn of part i. N: the way out of that part. */
export function airTo(p, q, lo, hi, thick, pos, rot, i) {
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
export function wide(rot, i, n) {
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
export function limb(rot, a, b, from, to, l1, l2, pole, front) {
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
export const POS = new Float64Array(PART_COUNT * 3);
/** Puts the pose into POS, to be measured. */
export function standAs(pose) {
  for (let k = 0; k < 3; k++) POS[PELVIS * 3 + k] = pose.root[k];
  fk(POS, pose.rot, 0);
}
export const far1 = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

export const place = (a, b, k, out) => {
  mix(a.p, b.p, k, out.p);
  qMix(a.q, b.q, k, out.q);
  return out;
};
export const onPlace = (at, z, out) => {
  qRot(at.q, LONG, out);
  return mad(at.p, out, z, out);
};
export const HALF = { way: 0, by: 0 };
/** How far along a weapon its line comes into part i of somebody who stands in POS. N: back out along it, Z: along it, HALF.way: from there to the middle, HALF.by: how far it goes past it. */
export function entryOf(at, rot, i, thick) {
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
/** World to part. */
export function seenBy(f, i, p, out) {
  partQ(f.rot, i, R);
  set(C, p[0] - f.pos[i * 3], p[1] - f.pos[i * 3 + 1], p[2] - f.pos[i * 3 + 2]);
  return qRotInv(R, C, out);
}

/** Radians between two directions in space. */
export function apart(a, b) {
  const c = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return c < 1 ? 2 * Math.acos(c) : 0;
}
