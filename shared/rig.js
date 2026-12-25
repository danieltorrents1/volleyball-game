// Posing the skeleton: forward and inverse kinematics on plain arrays, shared by the simulation
// (to work out where limbs should go) and by the client (to rebuild a body from its rotations).
import { ANKLE, HAND, PARTS, PART_COUNT, clamp } from './constants.js';
import { cross, dot, len, mad, norm, qRot, qYZ, set, sub } from './math3.js';

/** Parents always come before their children. */
export const ORDER = [2, 1, 0, 3, 4, 5, 6, 7, 8, 9, 10];
/** Bitmask of a part and everything that hangs off it. */
export const BRANCH = PARTS.map((_, i) => {
  let mask = 0;
  for (let j = 0; j < PART_COUNT; j++) for (let k = j; k >= 0; k = PARTS[k].parent) if (k === i) mask |= 1 << j;
  return mask;
});

export const UPPER_ARM = 0.29;
export const FOREARM = PARTS[4].toJoint[1] - HAND[1];
export const THIGH = 0.43;
export const SHIN = PARTS[8].toJoint[1] - ANKLE[1];

/**
 * Fills `pos` (11 x 3 numbers) from `rot` (11 x 4 numbers), working outwards from every part whose
 * position is already known: the pelvis, and any part whose bit is set in `off` (severed parts).
 */
export function fk(pos, rot, off = 0) {
  for (const i of ORDER) {
    const p = PARTS[i];
    if (p.parent < 0 || off & (1 << i)) continue;
    const j = p.parent;
    offset(rot, j, p.fromParent, A);
    offset(rot, i, p.toJoint, B);
    pos[i * 3] = pos[j * 3] + A[0] - B[0];
    pos[i * 3 + 1] = pos[j * 3 + 1] + A[1] - B[1];
    pos[i * 3 + 2] = pos[j * 3 + 2] + A[2] - B[2];
  }
  return pos;
}
const A = [0, 0, 0];
const B = [0, 0, 0];

function offset(rot, i, v, out) {
  const x = rot[i * 4];
  const y = rot[i * 4 + 1];
  const z = rot[i * 4 + 2];
  const w = rot[i * 4 + 3];
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  out[0] = v[0] + w * tx + y * tz - z * ty;
  out[1] = v[1] + w * ty + z * tx - x * tz;
  out[2] = v[2] + w * tz + x * ty - y * tx;
  return out;
}

/** World position of local point v on part i of a pose. */
export function onPart(pos, rot, i, v, out = [0, 0, 0]) {
  offset(rot, i, v, out);
  out[0] += pos[i * 3];
  out[1] += pos[i * 3 + 1];
  out[2] += pos[i * 3 + 2];
  return out;
}

/** The rotation of part i of a pose as a [x, y, z, w] array. */
export function partQ(rot, i, out = [0, 0, 0, 1]) {
  out[0] = rot[i * 4];
  out[1] = rot[i * 4 + 1];
  out[2] = rot[i * 4 + 2];
  out[3] = rot[i * 4 + 3];
  return out;
}

const D = [0, 0, 0];
const P = [0, 0, 0];
const U = [0, 0, 0];
const L = [0, 0, 0];
const Z = [0, 0, 0];
const J = [0, 0, 0];

/**
 * Two-bone inverse kinematics. Bends a limb of lengths l1 and l2 from `root` so that its end reaches
 * `target`, with the middle joint pushed towards `pole`. Limb parts run down their own -y axis.
 * `front` is +1 for legs (knees point along local +z) and -1 for arms (elbows point along local -z).
 * Writes the rotations into qa (upper) and qb (lower) and returns the middle joint's position.
 */
export function limb(root, target, l1, l2, pole, front, qa, qb, joint = J) {
  sub(target, root, D);
  const reach = len(D);
  const d = clamp(reach, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.002);
  if (reach < 1e-6) set(D, 0, -1, 0);
  else set(D, D[0] / reach, D[1] / reach, D[2] / reach);
  // The part of the pole that is square to the limb.
  mad(pole, D, -dot(pole, D), P);
  if (len(P) < 1e-5) {
    cross(D, Math.abs(D[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], P);
  }
  norm(P, P);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const s = Math.sqrt(1 - c * c);
  set(U, D[0] * c + P[0] * s, D[1] * c + P[1] * s, D[2] * c + P[2] * s);
  set(joint, root[0] + U[0] * l1, root[1] + U[1] * l1, root[2] + U[2] * l1);
  set(L, root[0] + D[0] * d - joint[0], root[1] + D[1] * d - joint[1], root[2] + D[2] * d - joint[2]);
  norm(L, L);
  set(Z, P[0] * front, P[1] * front, P[2] * front);
  qYZ(set(D, -U[0], -U[1], -U[2]), Z, qa);
  qYZ(set(D, -L[0], -L[1], -L[2]), Z, qb);
  return joint;
}

/** Rotates vector v by part i's rotation (no translation). */
export const turn = (rot, i, v, out = [0, 0, 0]) => offset(rot, i, v, out);
export { qRot };
