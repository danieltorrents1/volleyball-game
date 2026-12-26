// Broken bones have to bend where there is no joint. The skeleton has one bone from joint to joint, so the lower half of the eight long
// ones gets a bone of its own here: whatever hangs on such a bone below the place where it breaks is hung on its half when a mesh is loaded.
// shared/figure.js says where the halves are (`halves` of its state); until something breaks they lie exactly on their bone.
// tools/roblox/pack.mjs gives the models for Roblox the same eight bones: they are read through load.js, which calls this.
import { BREAKS } from '../../../shared/figure.js';
import { SKELETON } from '../../../shared/skeleton.js';

const N = SKELETON.length;
const SOFT = 0.015; // metres to each side over which skin and cloth go round the break

/** Which bone each half belongs to, in the order of shared/figure.js. */
export const HALVES = ['RightUpperArm', 'RightLowerArm', 'LeftUpperArm', 'LeftLowerArm', 'RightUpperLeg', 'RightLowerLeg', 'LeftUpperLeg', 'LeftLowerLeg'].map((name) => SKELETON.findIndex((b) => b.name === name));

/** Of each of them: its upper joint, how long it is and which way it goes, all at rest. */
const LINES = HALVES.map((b) => {
  const { q: [x, y, z, w], rest, long } = SKELETON[b];
  return { rest, long, down: [-2 * (x * y - z * w), -(1 - 2 * (x * x + z * z)), -2 * (y * z + x * w)] };
});
/** How many metres vertex v lies below the place where half h begins. */
function below(position, scale, v, h) {
  const { rest, long, down } = LINES[h];
  let along = -long * BREAKS[h];
  for (let k = 0; k < 3; k++) along += (position[v * 4 + k] * scale - rest[k]) * down[k];
  return along;
}

/**
 * Between two joints a sleeve has no corners at all, and where there are none nothing can bend: this cuts the triangles of a long bone
 * three times round the place where it breaks. all: the lists of a mesh { position, normal, uv, joints, weights } with room behind the
 * `used` vertices that there are, corners: a list of triangles of which those from `start` on hang on bone HALVES[h]. Returns how many
 * vertices are used now.
 */
export function ring(all, scale, corners, start, h, used) {
  const room = all.position.length / 4;
  for (const at of [-SOFT, 0, SOFT]) {
    const made = new Map();
    /** The vertex where the edge from a to b goes through. */
    const between = (a, b, da, db) => {
      const key = a < b ? a * 65536 + b : b * 65536 + a;
      if (!made.has(key)) {
        blend(all, a, b, da / (da - db), used);
        made.set(key, used++);
      }
      return made.get(key);
    };
    const end = corners.length;
    for (let i = start; i < end && used + 2 <= room; i += 3) {
      const d = [0, 1, 2].map((k) => below(all.position, scale, corners[i + k], h) - at);
      const over = d.filter((x) => x > 0).length;
      if (over === 0 || over === 3) continue;
      // The one that is alone on its side.
      const k = d.findIndex((x) => x > 0 === (over === 1));
      const [a, b, c] = [0, 1, 2].map((n) => corners[i + ((k + n) % 3)]);
      const [da, db, dc] = [0, 1, 2].map((n) => d[(k + n) % 3]);
      if (Math.abs(da) < 0.0015 || Math.min(Math.abs(db), Math.abs(dc)) < 1e-6) continue; // a corner lies there already
      const p = between(a, b, da, db);
      const q = between(a, c, da, dc);
      corners[i] = a;
      corners[i + 1] = p;
      corners[i + 2] = q;
      corners.push(p, b, c, p, c, q);
    }
  }
  return used;
}
/** Writes vertex `to`: as much of b as t says, the rest of a. */
function blend({ position, normal, uv, joints, weights }, a, b, t, to) {
  for (const [list, wide] of [[position, 4], [normal, 4], [uv, 2]]) for (let k = 0; k < wide; k++) list[to * wide + k] = Math.round(list[a * wide + k] * (1 - t) + list[b * wide + k] * t);
  const sum = new Map();
  for (const [v, k] of [[a, 1 - t], [b, t]]) for (let i = v * 4; i < v * 4 + 4; i++) if (weights[i]) sum.set(joints[i], (sum.get(joints[i]) || 0) + weights[i] * k);
  const most = [...sum].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4);
  const whole = most.reduce((s, x) => s + x[1], 0);
  let left = 255;
  for (let i = 3; i >= 0; i--) {
    const w = i < most.length ? (i ? Math.round((most[i][1] / whole) * 255) : left) : 0;
    joints[to * 4 + i] = i < most.length ? most[i][0] : 0;
    weights[to * 4 + i] = w;
    left -= w;
  }
}

/** position: metres = value * scale. joints, weights: four of each per corner, changed in place. */
export function halve(position, scale, joints, weights) {
  for (let v = 0; v < joints.length / 4; v++) {
    for (let i = v * 4; i < v * 4 + 4; i++) {
      const h = weights[i] ? HALVES.indexOf(joints[i]) : -1;
      if (h < 0) continue;
      const u = Math.min(1, Math.max(0, (below(position, scale, v, h) + SOFT) / (2 * SOFT)));
      const low = Math.round(weights[i] * u * u * (3 - 2 * u));
      if (low === 0) continue;
      if (low === weights[i]) {
        joints[i] = N + h;
        continue;
      }
      let free = -1;
      for (let k = v * 4; k < v * 4 + 4; k++) if (weights[k] === 0) free = k;
      if (free < 0) {
        if (low > weights[i] / 2) joints[i] = N + h;
        continue;
      }
      joints[free] = N + h;
      weights[free] = low;
      weights[i] -= low;
      if (free > i) break; // the new one is done already
    }
  }
}
