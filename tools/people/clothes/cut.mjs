// The basic cuts: trunk, sleeve, trouser leg, collar, laid round the measures of a body. Every garment is made from these and gets its character
// from what is pushed out, hung and painted afterwards.
import { Sheet, clamp, drape, mix, step } from './cloth.mjs';
import { TURN } from './fit.mjs';

const memo = new WeakMap();
/** Height of the shoulder at `x` metres from the middle: level at first, then rounding down into the arm. */
const line = (x) => { const d = Math.max(0, x - 0.16); return 1.45 - 0.3 * d - 0.85 * d * d; };
/** Radius of the arm brought down to the line of the shoulder: a sleeve head follows it instead of standing up as a ball. */
function sloped(arm, t, w, r) {
  if (t > 0.6) return r;
  const over = (q) => { const p = arm.point(t, w, q), o = p[1] - line(p[0]); return (o > 0.015 ? o : o < -0.015 ? 0 : (o + 0.015) ** 2 / 0.06) * step(0.52, 0.2, p[0]); };
  const up = (arm.point(t, w, r)[1] - arm.point(t, w, 0)[1]) / r; return Math.max(0.03, r - over(r) * Math.max(0, up));
}
/** Round and round smoothed tubes, made once per body: cloth does not show muscles. */
export function smooth(m) {
  if (!memo.has(m)) { for (const k of ['torso', 'skirt', 'arm', 'leg', 'neck']) m[k].soften(k === 'arm' ? 1 : 2, 3); m.arm.adjust((r, t, w) => sloped(m.arm, t, w, r)); memo.set(m, true); }
  return m;
}

/** Shoulders slope: the slices are flat on top, but cloth runs down from the neck to where the sleeve is set in. */
const slope = (x) => 0.36 * step(0.085, 0.215, Math.abs(x));

/**
 * Trunk from `top` down to `hem` (heights). `ease(y, w)`: metres off the skin. `gap(y)`: half the opening in front in radians (0 = closed tube with its seam at the back).
 * The sheet knows `yOf(v)`, `wOf(u, y)`.
 */
export function trunk(m, { top = 1.5, hem = 0.92, ease = () => 0.01, gap = null, nu = 160, nv = 200, tube = hem < 0.82 ? m.skirt : m.torso }) {
  const ys = [0], N = 200, y = (k) => top + (hem - top) * k / N;
  for (let k = 1; k <= N; k++) { // rows sit evenly along the cloth, not along the height: the shoulders are nearly flat
    let d = 0; for (const w of [0, 0.8, 1.5]) d += Math.hypot(y(k) - y(k - 1), tube.radius(y(k), w) - tube.radius(y(k - 1), w)) / 3; ys.push(ys[k - 1] + d);
  }
  const yOf = (v) => { const L = clamp(v) * ys[N]; let k = 1; while (k < N && ys[k] < L) k++; return y(k - 1 + clamp((L - ys[k - 1]) / (ys[k] - ys[k - 1] || 1))); };
  const wOf = (u, h) => (gap ? gap(h) + (TURN - 2 * gap(h)) * u : (u - 0.5) * TURN);
  const s = new Sheet(nu, nv, !gap, (u, v) => { const h = yOf(v), w = wOf(u, h); const p = tube.point(h, w, tube.radius(h, w)); p[1] -= slope(p[0]) * Math.max(0, p[1] - 1.36); return p; });
  Object.assign(s, { yOf, wOf, tube }).push((u, v) => { const h = yOf(v); return ease(h, wOf(u, h)); });
  return s;
}

/** Left sleeve, from inside the shoulder to `end` metres before the wrist. The top closes to a dome, which the armhole swallows. */
export function sleeve(m, { ease = () => 0.01, end = 0, start = -0.1, nu = 96, nv = 200 }) {
  const { arm } = m, last = arm.joints[2] - end, tOf = (v) => mix(start, last, v);
  const s = new Sheet(nu, nv, true, (u, v) => {
    let e; const t = tOf(v), w = (u - 0.5) * TURN, r = Math.max(arm.radius(clamp(t, 0.045, arm.joints[2] - 0.035), w), t < 0.09 ? 0.05 : 0) + (e = ease(t, w) * mix(0.55, 1, step(-0.02, 0.08, t)) * mix(1, 0.55, step(last - 0.1, last, t))), c = clamp((-0.045 - t) / (-0.045 - start));
    const p = arm.point(t, w, r * Math.sqrt(Math.max(0.0001, 1 - c * c * 0.98))), over = p[1] - line(p[0]) - 0.6 * e;
    if (over > -0.015) p[1] -= (over > 0.015 ? over : (over + 0.015) ** 2 / 0.06) * step(0.52, 0.2, p[0]);
    return p;
  });
  return Object.assign(s, { tOf, tube: arm, wOf: (u) => (u - 0.5) * TURN });
}

/** Left trouser leg from the waist to `hem`; above the crotch it is one half of the hips and ends in the middle of the body, where the other half begins. */
export function leg(m, { waist = 1.06, hem = 0.075, crotch = 0.8, ease = () => 0.012, nu = 112, nv = 220 }) {
  const tube = m.leg, yOf = (v) => mix(waist, hem, v);
  const s = new Sheet(nu, nv, true, (u, v) => {
    const h = yOf(v), w = (u - 0.5) * TURN + Math.PI / 2, r = tube.radius(h, w) + ease(h, w), p = tube.point(h, w, r); // the seam runs up the inside
    const mid = step(crotch - 0.03, crotch + 0.02, h) ? 0 : 0.004; if (p[0] < mid || (h > crotch && Math.sin(w) * r < -0.088)) p[0] = mid;
    return p;
  });
  return Object.assign(s, { yOf, tube, crotch, wOf: (u) => (u - 0.5) * TURN + Math.PI / 2 });
}

/** A stand-up collar round the neck, from `low` to `high`, leaning out by `lean`. `gap`: half the opening in front in radians. */
export function collar(m, { low = 1.465, high = 1.545, ease = 0.014, lean = 0.012, foot = 0.004, gap = 0, drop = 0.018, nu = 96, nv = 40 }) {
  const wOf = (u) => (gap ? gap + (TURN - 2 * gap) * u : (u - 0.5) * TURN), yOf = (v) => mix(high, low, v);
  const s = new Sheet(nu, nv, !gap, (u, v) => {
    const w = wOf(u), f = (Math.cos(w) + 1) / 2, h = yOf(v) - drop * f * f, r = Math.max(0.058, Math.min(0.076, m.neck.radius(1.52, w))) + ease + lean * (1 - v) + foot * step(0.5, 1, v);
    return m.neck.point(h, w, r);
  });
  return Object.assign(s, { wOf, yOf });
}

/** What hangs below the hips belongs to both legs a little, so that it spans in a lunge and no leg comes through. */
export function skirtWeights(positions, from = 0.96) {
  return (v) => {
    const x = positions[v * 3], y = positions[v * 3 + 1], legs = step(from + 0.03, from - 0.17, y) * 0.96, knee = step(0.58, 0.42, y) * 0.85, left = step(-0.11, 0.11, x);
    if (legs <= 0) return null;
    const out = [['LowerTorso', 1 - legs]];
    for (const [side, w] of [['Left', left], ['Right', 1 - left]]) out.push([`${side}UpperLeg`, legs * w * (1 - knee)], [`${side}LowerLeg`, legs * w * knee]);
    return out.filter((q) => q[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4);
  };
}

/** Lets a sleeve hang between shoulder and cuff: surplus length gathers above the cuff, folds form in the bend of the elbow. */
export function hangSleeve(s, { wide = 1.08, long = 1.06, min = 0.004, max = 0.04, cuff = 0.05, seed = 2 } = {}) {
  const end = s.tOf(1);
  return Object.assign(drape(s, { wide: () => wide, long: (u, v) => 1 + (long - 1) * step(0.25, 0.6, v), pinned: (u, v) => s.tOf(v) < 0.12 || s.tOf(v) > end - cuff, collide: (p, k, u, v) => s.tube.collide(p, min, max, s.tOf(v)), gravity: 0.0001, seed, stir: 0.003, bend: 0.3 }).refine(), {});
}

/** The hem of a leg goes with the shin, not with the foot. */
export function shinWeights(positions, side) {
  return (v) => { const y = positions[v * 3 + 1]; if (y > 0.3) return null; return [[`${side}LowerLeg`, 1]]; };
}

/** Skin of the trunk that a garment covers for certain: down to `hem`, up to the collar bones, and the tops of the shoulders. */
export const trunkHides = (body, hem) => (v) => { const P = body.positions, y = P[v * 3 + 1], x = Math.abs(P[v * 3]); return /Torso/.test(body.region[v]) && y > hem + 0.05 && (y < 1.4 || x > 0.09); };

/**
 * Leaves out what the clothes on top always cover: `covered(x, y, z)`. A triangle goes when all three corners are covered. Saves triangles, and what is not
 * there cannot come through in a deep lunge.
 */
export function trim(piece, covered) {
  const { positions: P, normals: N, uvs: U, faces: F } = piece, gone = (v) => covered(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), to = new Map(), out = { ...piece, positions: [], normals: [], uvs: [], faces: [] }, from = [];
  for (let i = 0; i < F.length; i += 3) {
    if (gone(F[i]) && gone(F[i + 1]) && gone(F[i + 2])) continue;
    for (let k = 0; k < 3; k++) { const v = F[i + k]; if (!to.has(v)) { to.set(v, from.length); from.push(v); for (let c = 0; c < 3; c++) { out.positions.push(P[v * 3 + c]); out.normals.push(N[v * 3 + c]); } out.uvs.push(U[v * 2], U[v * 2 + 1]); } out.faces.push(to.get(v)); }
  }
  if (piece.weights) out.weights = (v) => piece.weights(from[v]);
  return out;
}
/** Under a jacket: only the front between the two edges and what hangs out below stays. `half`: how far from the middle the opening shows cloth. */
export const underJacket = (hem, half) => (x, y, z) => y > hem + 0.07 && y < 1.4 && (Math.abs(x) > half || z < 0);
