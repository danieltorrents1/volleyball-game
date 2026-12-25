// Fingers are clumsy, so a stroke that nearly touches the neck or a limb is taken to mean it. This decides which part of
// the enemy a cut or a stab is meant for. The fight uses it to guide the blade, and the player's screen uses the very same
// rule to light up the part under the finger, so that what is lit is what will be aimed at.
import { PART, PART_COUNT, clamp } from './constants.js';

/** Head, chest, pelvis and neck: what stands behind a cut through the trunk. */
const TRUNK = 7 | (1 << PART_COUNT);
const NEAR_CUT = 0.16; // metres between a cut and the middle of a part at which it still means that part
const NEAR_STAB = 0.2; // the same for a stab and the surface of a part
const ARMS_IN_THE_WAY = 0.03; // arms that happen to be in front of the chest are not what is meant

/** What `meant` fills in. part: 0..10, 11 = the neck, -1 = nothing; marks: bits of the parts that take the full force. */
export const newIntent = () => ({ part: -1, marks: 0, nudge: [0, 0, 0], at: [0, 0, 0] });

/**
 * kind: 'slash' from a to b, or a stab at a; yaw: which way the player looks; capsule(i, p, q): writes the ends of part i
 * into p and q and returns its radius; gone(i): is it no longer there? For a cut, `nudge` is what has to be added to a and b;
 * for a stab, `at` is the point to go for.
 */
export function meant(kind, a, b, yaw, capsule, gone, out) {
  out.part = -1;
  out.marks = 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return kind === 'slash' ? cut(a, b, c, s, capsule, gone, out) : stab(a, c, s, capsule, gone, out);
}

function cut(a, b, c, s, capsule, gone, out) {
  let ux = b[0] - a[0];
  let uy = b[1] - a[1];
  let uz = b[2] - a[2];
  const l = Math.sqrt(ux * ux + uy * uy + uz * uz);
  if (l < 1e-6) return out;
  ux /= l;
  uy /= l;
  uz /= l;
  let best = NEAR_CUT;
  for (let i = 0; i <= PART_COUNT; i++) {
    if (gone(i === PART_COUNT ? PART.HEAD : i)) continue;
    const r = capsule(i, P, Q);
    const cx = (P[0] + Q[0]) / 2 - a[0];
    const cy = (P[1] + Q[1]) / 2 - a[1];
    const cz = (P[2] + Q[2]) / 2 - a[2];
    const along = cx * ux + cy * uy + cz * uz;
    if (along < -0.15 || along > l + 0.15) continue;
    // How far the line passes from its middle, as seen by the player.
    const side = (cx - ux * along) * -c + (cz - uz * along) * s;
    const up = cy - uy * along;
    const d = Math.hypot(side, up) * (i === PART_COUNT ? 0.8 : 1);
    if (d < r + 0.02 && (TRUNK & (1 << i)) !== 0) out.marks |= 1 << i;
    // The middle of the line is what the player means.
    const score = d + Math.abs(along - l / 2) * 0.12;
    if (score < best) {
      best = score;
      out.part = i;
      out.nudge[0] = -c * side;
      out.nudge[1] = up;
      out.nudge[2] = s * side;
    }
  }
  if (out.part < 0) return out;
  if ((TRUNK & (1 << out.part)) === 0) out.marks = 0;
  out.marks |= 1 << out.part;
  // Head and trunk are big enough to be cut where the player drew the line.
  if (out.part <= PART.PELVIS) for (let k = 0; k < 3; k++) out.nudge[k] *= 0.5;
  return out;
}

function stab(a, c, s, capsule, gone, out) {
  let best = NEAR_STAB;
  for (let i = 0; i <= PART_COUNT; i++) {
    if (gone(i === PART_COUNT ? PART.HEAD : i)) continue;
    const r = capsule(i, P, Q);
    // The nearest point of the part's axis, as seen by the player.
    const x0 = -c * (P[0] - a[0]) + s * (P[2] - a[2]);
    const y0 = P[1] - a[1];
    const ex = -c * (Q[0] - a[0]) + s * (Q[2] - a[2]) - x0;
    const ey = Q[1] - a[1] - y0;
    const t = clamp(-(x0 * ex + y0 * ey) / (ex * ex + ey * ey + 1e-9), 0, 1);
    const x = x0 + ex * t;
    const y = y0 + ey * t;
    const d = Math.hypot(x, y) - r * 0.8 + (i >= PART.ARM_R && i <= PART.FORE_L ? ARMS_IN_THE_WAY : 0);
    if (d >= best) continue;
    best = d;
    out.part = i;
    for (let k = 0; k < 3; k++) out.at[k] = P[k] + (Q[k] - P[k]) * t;
    // A point on the chest or the belly stays where it was put: hearts are not in the middle.
    if (d < 0 && (i === PART.CHEST || i === PART.PELVIS)) {
      out.at[0] += c * x;
      out.at[1] -= y;
      out.at[2] -= s * x;
    }
  }
  if (out.part >= 0) out.marks = (TRUNK & (1 << out.part)) !== 0 ? TRUNK : 1 << out.part;
  return out;
}

const P = [0, 0, 0];
const Q = [0, 0, 0];
