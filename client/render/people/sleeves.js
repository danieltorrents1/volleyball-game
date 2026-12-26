// An arm that turns about itself wrings the sleeve at the shoulder, and a mesh that only follows weights collapses there.
// Cloth and skin share the turn out over the length of the arm, so this does: a part of it begins at the collarbone, the
// upper arm keeps back as much, and the elbow gets the rest. Hands, forearms and weapons stay where they are.
import { PART } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';

const SHARE = 1 / 3; // of the turn, for each of the two
const MOST = 2; // radians: further round it gives way again, or it would jump where one way round becomes the other

/** The bones of both sides as places in the table, and the upper arm's own axes as the collarbone sees them at rest: along the arm, to its front. */
const ARMS = [['Right', PART.ARM_R], ['Left', PART.ARM_L]].map(([side, part]) => {
  const [arm, collar] = ['UpperArm', 'Clavicle'].map((name) => SKELETON.findIndex((b) => b.name === `${side}${name}`));
  const [ax, ay, az, aw] = SKELETON[collar].q;
  const [bx, by, bz, bw] = SKELETON[arm].q;
  const [x, y, z, w] = [aw * bx - ax * bw - ay * bz + az * by, aw * by - ay * bw - az * bx + ax * bz, aw * bz - az * bw - ax * by + ay * bx, aw * bw + ax * bx + ay * by + az * bz];
  return { part, arm: arm * 12, collar: collar * 12, along: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], front: [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)] };
});

/** out: the bones as `figure` leaves them, twelve numbers each: three rows of a rotation, then the place. off: what has been cut off. */
export function ease(out, off) {
  for (let k = 0; k < 2; k++) {
    const { part, arm, collar, along, front } = ARMS[k];
    if (off & (1 << part)) continue;
    // Along the arm (a) and to its front (f), if it hung from the collarbone as at rest; and as they are now (b, g).
    const ax = out[collar] * along[0] + out[collar + 1] * along[1] + out[collar + 2] * along[2];
    const ay = out[collar + 3] * along[0] + out[collar + 4] * along[1] + out[collar + 5] * along[2];
    const az = out[collar + 6] * along[0] + out[collar + 7] * along[1] + out[collar + 8] * along[2];
    let fx = out[collar] * front[0] + out[collar + 1] * front[1] + out[collar + 2] * front[2];
    let fy = out[collar + 3] * front[0] + out[collar + 4] * front[1] + out[collar + 5] * front[2];
    let fz = out[collar + 6] * front[0] + out[collar + 7] * front[1] + out[collar + 8] * front[2];
    const bx = out[arm + 1];
    const by = out[arm + 4];
    const bz = out[arm + 7];
    const gx = out[arm + 2];
    const gy = out[arm + 5];
    const gz = out[arm + 8];
    // Swing the arm the short way to where it points now: what is left is its turn. The more it points the opposite way, the less that says.
    const near = 1 + ax * bx + ay * by + az * bz;
    if (near < 0.02) continue;
    const s = (bx * fx + by * fy + bz * fz) / near;
    fx -= s * (ax + bx);
    fy -= s * (ay + by);
    fz -= s * (az + bz);
    const turn = Math.atan2((fy * gz - fz * gy) * bx + (fz * gx - fx * gz) * by + (fx * gy - fy * gx) * bz, fx * gx + fy * gy + fz * gz);
    const much = Math.abs(turn);
    const give = Math.sign(turn) * SHARE * (much < MOST ? much : (MOST * (Math.PI - much)) / (Math.PI - MOST)) * Math.min(1, near);
    const c = Math.cos(give);
    const d = Math.sin(give);
    for (let r = 0; r < 9; r += 3) {
      const x = out[arm + r];
      const z = out[arm + r + 2];
      out[arm + r] = x * c + z * d;
      out[arm + r + 2] = z * c - x * d;
    }
    // The collarbone turns about the arm, not about itself: what lies round the shoulder goes with it, the neck hardly does.
    const e = 1 - c;
    const m0 = c + bx * bx * e;
    const m1 = bx * by * e - bz * d;
    const m2 = bx * bz * e + by * d;
    const m3 = bx * by * e + bz * d;
    const m4 = c + by * by * e;
    const m5 = by * bz * e - bx * d;
    const m6 = bx * bz * e - by * d;
    const m7 = by * bz * e + bx * d;
    const m8 = c + bz * bz * e;
    // Its three axes, then its place, seen from the shoulder.
    for (let i = 0; i < 4; i++) {
      const at = i < 3 ? collar + i : collar + 9;
      const step = i < 3 ? 3 : 1;
      const from = i < 3 ? 0 : 1;
      const sx = out[arm + 9] * from;
      const sy = out[arm + 10] * from;
      const sz = out[arm + 11] * from;
      const x = out[at] - sx;
      const y = out[at + step] - sy;
      const z = out[at + step * 2] - sz;
      out[at] = m0 * x + m1 * y + m2 * z + sx;
      out[at + step] = m3 * x + m4 * y + m5 * z + sy;
      out[at + step * 2] = m6 * x + m7 * y + m8 * z + sz;
    }
  }
}
