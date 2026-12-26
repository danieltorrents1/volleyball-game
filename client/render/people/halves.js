// Broken bones have to bend where there is no joint. The skeleton has one bone from joint to joint, so the lower half of the eight long
// ones gets a bone of its own here: whatever hangs on such a bone below its middle is hung on its half when a mesh is loaded.
// shared/figure.js says where the halves are (`halves` of its state); until something breaks they lie exactly on their bone.
// tools/roblox/pack.mjs gives the models for Roblox the same eight bones: they are read through load.js, which calls this.
import { SKELETON } from '../../../shared/skeleton.js';

const N = SKELETON.length;
const SOFT = 0.02; // metres over which skin and cloth go round the break

/** Which bone each half belongs to, in the order of shared/figure.js. */
export const HALVES = ['RightUpperArm', 'RightLowerArm', 'LeftUpperArm', 'LeftLowerArm', 'RightUpperLeg', 'RightLowerLeg', 'LeftUpperLeg', 'LeftLowerLeg'].map((name) => SKELETON.findIndex((b) => b.name === name));

/** position: metres = value * scale. joints, weights: four of each per corner, changed in place. */
export function halve(position, scale, joints, weights) {
  const lines = HALVES.map((b) => {
    const { q: [x, y, z, w], rest, long } = SKELETON[b];
    return { rest, long, down: [-2 * (x * y - z * w), -(1 - 2 * (x * x + z * z)), -2 * (y * z + x * w)] };
  });
  for (let v = 0; v < joints.length / 4; v++) {
    for (let i = v * 4; i < v * 4 + 4; i++) {
      const h = weights[i] ? HALVES.indexOf(joints[i]) : -1;
      if (h < 0) continue;
      const { rest, long, down } = lines[h];
      let along = 0;
      for (let k = 0; k < 3; k++) along += (position[v * 4 + k] * scale - rest[k]) * down[k];
      const u = Math.min(1, Math.max(0, (along - long / 2 + SOFT) / (2 * SOFT)));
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
