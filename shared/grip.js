// How a hand closes round a thing: where every weapon wants to be held, and how far each finger joint bends until it
// touches. Plain arithmetic in the hand's own space, the same for both hands.
//
// Hand space: the origin is the wrist, `y` points from the knuckles back to the wrist, `z` to the thumb and `p` out of
// the palm. An angle of 0 means a straight finger, a right angle one that points out of the palm.
import { clamp } from './constants.js';

const DEG = Math.PI / 180;

/**
 * One place to hold a weapon, in weapon axes (+z = tip, +y = top; see weapons.js). For the main hand z is counted from
 * where the simulation has it, because it may slide; for the other one from the weapon's origin.
 *   at      middle of the hand on the handle       r      half its thickness
 *   a       runs along the handle to the thumb     b      from the knuckles back to the wrist, square to a
 *   lean    how far the handle may lie across the palm, [from, to] in radians
 *   turn    0 = the hand stays where edge or trigger want it, 1 = it turns freely on a round handle
 *   pull    where the trigger is, or null
 *   slide   how far this hand may slide [towards the butt, towards the tip] when the arm cannot reach
 * Written for the right hand: for the left, x changes its sign.
 */
const slot = (at, r, a, b, lean, turn, pull = null, slide = null) => ({ at, r, a, b, lean, turn, pull, slide });

/** A fist round a handle that runs along the weapon, its knuckles in line with the cutting edge. */
const haft = (z, r, turn = 0.25, y = 0) => slot([0, y, z], r, [0, 0, 1], [0, 1, 0], [-10 * DEG, 56 * DEG], turn);
/** The same for the other hand on a long one. */
const second = (z, r, slide) => slot([0, 0, z], r, [0, 0, 1], [0, 1, 0], [-30 * DEG, 56 * DEG], 0.9, null, slide);
/** A grip that hangs down and slants back by `slant` degrees. */
const pistol = (y, z, r, slant, pull = null) => {
  const c = Math.cos(slant * DEG);
  const s = Math.sin(slant * DEG);
  return slot([0, y, z], r, [0, c, s], [0, s, -c], [0, 14 * DEG], 0, pull);
};
/** A fore-end that lies in the palm from below, elbow down. */
const cradle = (y, z, r) => slot([0, y, z], r, [0, 0, 1], [-0.94, -0.34, 0], [8 * DEG, 46 * DEG], 0.5);

/** [main hand, other hand] by weapon key. Measured on the models. */
export const GRIPS = {
  fists: [null, null],
  knife: [haft(-0.042, 0.018), null],
  sword: [haft(0, 0.0195), second(-0.127, 0.0195, [0.025, 0.02])],
  axe: [haft(0, 0.023, 0.6), second(-0.3, 0.023, [0.05, 0.5])],
  pike: [haft(0, 0.026, 0.8), second(0.42, 0.026, [0.46, 0.25])],
  bat: [haft(0, 0.025, 0.8), second(-0.213, 0.025, [0.03, 0.01])],
  umbrella: [haft(0, 0.0165, 0.4), null],
  trimmer: [haft(-0.01, 0.0185, 0.3), slot([0, 0, 0.14], 0.0125, [1, 0, 0], [0, 0.5, -0.866], [0, 30 * DEG], 0.6)],
  pistol: [pistol(-0.052, -0.016, 0.024, 16, [0, -0.02, 0.06]), slot([0, -0.062, -0.014], 0.036, [0, 0.96, 0.28], [0, 0.28, -0.96], [0, 14 * DEG], 0)],
  shotgun: [{ ...pistol(-0.012, -0.075, 0.029, 46, [0, -0.03, 0.02]), lean: [-6 * DEG, 44 * DEG] }, cradle(-0.004, 0.25, 0.034)],
  smg: [pistol(-0.052, -0.005, 0.025, 4, [0, -0.02, 0.064]), pistol(-0.062, 0.24, 0.0175, 0)],
  musket: [pistol(-0.054, -0.014, 0.024, 14, [0, -0.042, 0.066]), cradle(0, 0.36, 0.023)],
  rocket: [pistol(-0.056, -0.008, 0.023, 8, [0, -0.02, 0.06]), pistol(-0.056, 0.22, 0.0215, 0)],
  kettle: [haft(0, 0.021, 0.8, 0.002), null],
};

/** Furthest each finger joint bends: knuckle, middle, last; and the same for a fist with nothing in it. */
const MOST = [95 * DEG, 112 * DEG, 72 * DEG];
export const FIST = [78 * DEG, 100 * DEG, 58 * DEG];
/** A hand that has nothing to do, from index to little finger: the outer ones curl a little more. */
export const EASY = [[14, 24, 12], [20, 30, 15], [26, 34, 17], [32, 38, 19]].map((f) => f.map((v) => v * DEG));

/**
 * Bends one finger round a round bar. The finger's knuckle is at (0, ky), its bones have the lengths l0 to l2 and the
 * half thicknesses t0 to t2; the bar's middle is at (cp, cy) and it is r thick. Each bone lies against the bar as a
 * tangent. If the bar lies across the finger (`lean` as in thumb), it is thicker for a bone that crosses it. Writes three
 * angles, each relative to the bone before, to `out` from `o` on.
 */
export function wrap(finger, cp, cy, r, lean, out, o) {
  let p = finger.p;
  let y = finger.y;
  let was = 0;
  for (let i = 0; i < 3; i++) {
    const dp = cp - p;
    const dy = y - cy;
    const d = Math.sqrt(dp * dp + dy * dy);
    const to = Math.atan2(dp, dy);
    let touch = r + finger.t[i];
    let along = was;
    for (let n = 0; n < 4; n++) {
      const across = Math.sin(along) * lean;
      touch = (r + finger.t[i]) * Math.sqrt(1 + across * across);
      along = to - (d > touch ? Math.asin(touch / d) : Math.PI / 2);
    }
    let bend = along - was;
    if (bend < -Math.PI) bend += Math.PI * 2;
    bend = clamp(bend, i ? 0 : -0.35, i === 2 ? Math.min(MOST[2], out[o + 1] * 0.9) : MOST[i]);
    out[o + i] = bend;
    was += bend;
    p += Math.sin(was) * finger.l[i];
    y -= Math.cos(was) * finger.l[i];
  }
}

/**
 * The thumb goes the other way round the bar and comes to lie on the fingers. Writes the places of its middle joint, its
 * last joint and its tip, (p, y, z) each, to `out`. `lean` is how far y falls per metre of z along the bar.
 */
export function thumb(t, cp, cy, cz, lean, r, over, out) {
  // Knuckle of the thumb: beside the bar, on the side of the wrist.
  const z1 = clamp(t.z + 0.026, cz + 0.012, cz + 0.05);
  const c1 = cy - (z1 - cz) * lean;
  let a = 0.62; // angle round the bar: 0 = towards the wrist, a right angle = out of the palm
  let ring = r + 0.011;
  aim(t, cp + Math.sin(a) * ring, c1 + Math.cos(a) * ring, z1, t.l[0], out, 0, t.p, t.y, t.z);
  // From there it walks round the bar, a chord at a time.
  let dp = out[0] - cp;
  let dy = out[1] - c1;
  a = Math.atan2(dp, dy);
  for (let i = 1; i < 3; i++) {
    const far = Math.sqrt(dp * dp + dy * dy);
    ring = r + (i === 2 ? over : over * 0.45) + 0.009;
    const l = t.l[i] * 0.97;
    a += Math.acos(clamp((far * far + ring * ring - l * l) / (2 * far * ring), -0.2, 1));
    const z = z1 - i * 0.007;
    const c = cy - (z - cz) * lean;
    const o = i * 3;
    aim(t, cp + Math.sin(a) * ring, c + Math.cos(a) * ring, z, t.l[i], out, o, out[o - 3], out[o - 2], out[o - 1]);
    dp = out[o] - cp;
    dy = out[o + 1] - c;
  }
}

/** The point at distance l from (p, y, z) on the way to (tp, ty, tz). */
function aim(t, tp, ty, tz, l, out, o, p, y, z) {
  const dp = tp - p;
  const dy = ty - y;
  const dz = tz - z;
  const k = l / (Math.sqrt(dp * dp + dy * dy + dz * dz) || 1);
  out[o] = p + dp * k;
  out[o + 1] = y + dy * k;
  out[o + 2] = z + dz * k;
}
