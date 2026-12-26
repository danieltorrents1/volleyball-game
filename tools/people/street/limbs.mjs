// Sleeves and trousers: one skin each, from the shoulder to the cuff and from the waist to the ankle, that bends where the
// body bends. Drawn for the right side; `c.both` mirrors them.
import { Form, ROLL, curve } from './cloth.mjs';

const PI = Math.PI;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- arms

const WRIST = 0.9;
const BEND = 1.335; // here the sleeve leaves the arm and turns in to the neck
const TURN = 0.075; // radius of that turn
const OVER = 1.42; // radians it turns by
/** Thickness of a loose sleeve by height: half width, to the front, to the back. */
export const SLEEVE = new Form([[0.9, 0.054], [0.96, 0.058], [1.04, 0.063, 0.065], [1.1, 0.063, 0.065, 0.067], [1.15, 0.061, 0.062, 0.068], [1.22, 0.064, 0.066], [1.31, 0.068, 0.071], [1.4, 0.071, 0.075, 0.077], [1.47, 0.069, 0.078, 0.08], [1.52, 0.062, 0.07, 0.072]]);

/** A ring of the sleeve at `s` metres above the wrist: centre, lean, and its points at angle a (0 = front, -PI/2 = outside). */
function ring(form, s, lift = 0) {
  const y = WRIST + s;
  const over = Math.max(0, y - BEND);
  const phi = Math.min(OVER, over / TURN);
  const rest = Math.max(0, over - OVER * TURN);
  const cx = -0.235 + TURN * (1 - Math.cos(phi)) + rest * Math.sin(phi);
  const cy = Math.min(y, BEND) + TURN * Math.sin(phi) + rest * Math.cos(phi);
  const [, w, f, b, n] = form.at(y);
  return (a) => {
    const sn = Math.sin(a);
    const cs = Math.cos(a);
    const d = (cs > 0 ? f : b) + lift;
    const r = (Math.abs(sn / (w + lift)) ** n + Math.abs(cs / d) ** n) ** (-1 / n);
    return [cx + Math.cos(phi) * r * sn, cy - Math.sin(phi) * r * sn, r * cs];
  };
}

/** Point on the sleeve at height y (measured along the arm), angle a, `lift` off it. */
export const onSleeve = (form, y, a, lift = 0) => ring(form, y - WRIST, lift)(a);

/**
 * A sleeve from height y0 to y1 (measured along the arm, so 1.5 is well inside the shoulder).
 *   seams   heights (along the arm) of the seams of a quilted sleeve, puff = [lift at a seam, between two]
 *   tuck    how much narrower it is at the lower end, where a cuff goes over it: otherwise it comes through between the corners of the cuff
 *   fold    height field of the folds, see `fold` in bake.mjs
 */
export function sleeve(c, color, { form = SLEEVE, y0 = 0.915, tuck = 0, y1 = 1.5, seams = null, puff = [0, 0.02], seg = 12, rows = [0.955, 1.02, 1.075, 1.11, 1.14, 1.17, 1.2, 1.26, 1.32, 1.365, 1.405, 1.445], ...o } = {}) {
  const n = Math.round(c.sides(seg) / 2) * 2;
  const angles = Array.from({ length: n }, (_, i) => PI / 2 + ((i + 0.5) / n) * PI * 2); // the seam of the picture runs down the inside
  const list = [];
  const hard = [];
  const add = (y, lift) => list.push(angles.flatMap((a) => ring(form, y - WRIST, lift)(a)));
  if (seams) {
    seams.forEach((y, i) => {
      if (i) hard.push(list.length);
      add(y, puff[0]);
      if (i === seams.length - 1) return;
      for (const [t, k] of ROLL) add(y + (seams[i + 1] - y) * t, puff[0] + (puff[1] - puff[0]) * k);
    });
    hard.pop();
  } else [y0, ...rows.filter((y) => y > y0 + 0.01 && y < y1 - 0.01), y1].forEach((y, i) => add(y, i ? 0 : -tuck));
  c.grid(list, color, { closed: true, base: 'round', top: 'round', hard, gathers: !!seams, ...o });
}

/** A band round the sleeve: cuff, stripe, armband. */
export function armBand(c, y0, y1, lift, color, { form = SLEEVE, seg = 12, sink = 0.006, edge = 0.004, ...o } = {}) {
  const n = c.sides(seg);
  const angles = Array.from({ length: n }, (_, i) => PI / 2 + ((i + 0.5) / n) * PI * 2);
  const rows = [[y0, -sink], [y0 + edge, lift], [y1 - edge, lift], [y1, -sink]].map(([y, l]) => angles.flatMap((a) => onSleeve(form, y, a, l)));
  c.grid(rows, color, { closed: true, ...o });
}

/** A line painted down the sleeve at angle a, from y0 to y1. */
export function armLine(c, a, width, y0, y1, color, { form = SLEEVE, lift = 0.012, ...o } = {}) {
  const n = 16;
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / n;
    const r = form.at(y)[1] || 0.06;
    return [-1, 1].flatMap((s) => onSleeve(form, y, a + (s * width) / 2 / r, lift));
  });
  c.grid(rows, color, { flat: true, up: [-1, 0, 0], ...o });
}

// ---------------------------------------------------------------- legs

const CROTCH = 0.842;
const G = 0.8; // radians from the front of the leg to where both halves meet
/** Loose joggers, a leg from the ankle up: height, half width, front, back, squareness, forwards. */
export const JOGGERS = new Form([[0.215, 0.058, 0.06, 0.062], [0.232, 0.074, 0.076, 0.079], [0.265, 0.082, 0.082, 0.089], [0.33, 0.078, 0.077, 0.089], [0.4, 0.074, 0.073, 0.085], [0.46, 0.071, 0.075, 0.077], [0.5, 0.07, 0.078, 0.073], [0.54, 0.073, 0.081, 0.075], [0.62, 0.078, 0.087, 0.081, 2, 0, 0.003], [0.72, 0.084, 0.095, 0.094, 2.1, 0, 0.009], [0.8, 0.087, 0.1, 0.102, 2.2, 0, 0.013]]);
export const LEGGINGS = new Form([[0.092, 0.05, 0.053, 0.055], [0.15, 0.053, 0.056, 0.06], [0.28, 0.063, 0.061, 0.074], [0.37, 0.067, 0.064, 0.079], [0.45, 0.064, 0.068, 0.07], [0.5, 0.063, 0.071, 0.066], [0.54, 0.066, 0.074, 0.069], [0.62, 0.074, 0.082, 0.077, 2, 0, 0.003], [0.72, 0.081, 0.092, 0.09, 2.1, 0, 0.009], [0.8, 0.086, 0.098, 0.1, 2.2, 0, 0.013]]);
/** Straight trousers that fall on to the shoe. */
export const STRAIGHT = new Form([[0.07, 0.082, 0.092, 0.084], [0.11, 0.079, 0.084, 0.083], [0.2, 0.076, 0.077, 0.084], [0.33, 0.076, 0.075, 0.085], [0.42, 0.074, 0.074, 0.081], [0.46, 0.072, 0.077, 0.076], [0.5, 0.072, 0.08, 0.074], [0.54, 0.074, 0.082, 0.076], [0.62, 0.079, 0.088, 0.082, 2, 0, 0.003], [0.72, 0.085, 0.096, 0.095, 2.1, 0, 0.009], [0.8, 0.088, 0.101, 0.103, 2.2, 0, 0.013]]);
/** The hips over them. */
export const HIPS = new Form([[CROTCH, 0.176, 0.11, 0.122, 2.5], [0.9, 0.177, 0.124, 0.136, 2.5], [0.945, 0.166, 0.117, 0.127, 2.5], [0.985, 0.145, 0.099, 0.107, 2.5], [1.03, 0.126, 0.083, 0.09, 2.4]]);

/**
 * Trousers: two halves that meet in the middle, each a leg that opens into half a pair of hips.
 *   leg   Form of the leg about its own middle (x = 0)      top   how high they go
 *   under the height where a coat or a gown over them ends: then there are no hips, and inside it the legs are thinner
 */
export function trousers(c, color, { leg = JOGGERS, hips = HIPS, top = 1.03, seg = 13, under = null, ...o } = {}) {
  if (under !== null) {
    // Thinner where nobody sees it, and thinnest at the hip, so that a raised knee does not push it out at the back.
    const thin = (y) => 1 - 0.24 * smooth(under + 0.02, under + 0.13, y) - 0.26 * smooth(0.74, 0.9, y);
    const rings = [...leg.rings, [0.9, ...leg.rings.at(-1).slice(1)]];
    const n = Math.max(8, c.sides(seg) - 2);
    c.grid(rings.map(([y, w, f, b, q, z, x]) => Array.from({ length: n }, (_, i) => {
      const a = Math.PI / 2 + (i / n) * PI * 2; // the seam of the picture runs down the inside
      const [s, d] = [Math.sin(a), Math.cos(a) > 0 ? f : b];
      const r = (Math.abs(s / w) ** q + Math.abs(Math.cos(a) / d) ** q) ** (-1 / q) * thin(y);
      return [Math.min(-0.0015, -0.1 + x + r * s), y, z * thin(y) + r * Math.cos(a)];
    }).flat()), color, { closed: true, base: 'round', ...o });
    return;
  }
  // Columns: from the middle of the front over the outside to the middle of the back, then along the inside of the leg.
  const m = Math.max(3, Math.round(c.sides(seg) * 0.24));
  const n = c.sides(seg) - m;
  const angles = [...Array.from({ length: n }, (_, i) => -PI - G + (i / n) * (PI + 2 * G)), ...Array.from({ length: m }, (_, i) => G + (i / m) * (PI - 2 * G))];
  const legRow = ([y, w, f, b, q, z, x]) => angles.map((a) => {
    const s = Math.sin(a);
    const d = Math.cos(a) > 0 ? f : b;
    const r = (Math.abs(s / w) ** q + Math.abs(Math.cos(a) / d) ** q) ** (-1 / q);
    return [Math.min(-0.0015, -0.1 + x + r * s), y, z + r * Math.cos(a)];
  });
  const hipRow = (y) => angles.map((a, i) => {
    if (i <= n && i > 0) {
      const t = -PI + (i / n) * PI;
      const p = hips.point(t, y);
      return i === n ? [0, y, p[2]] : p;
    }
    const [f, b] = [hips.point(0, y)[2], hips.point(PI, y)[2]];
    const t = i === 0 ? 1 : (i - n) / m;
    return [0, y, f + (b - f) * t];
  });
  const rows = leg.rings.map(legRow);
  const low = hipRow(CROTCH);
  // The inside of the thighs meets a little below the front.
  const fork = low.map(([x, y, z], i) => (i > n || i === 0 || i === n ? [0, y - 0.004, z * (i > n ? 0.96 : 1)] : [x, y, z]));
  const last = rows[rows.length - 1];
  rows.push(last.map((p, i) => p.map((v, k) => v + (fork[i][k] - v) * 0.62)));
  rows[rows.length - 1].forEach((p, i) => { if (i > n) p[0] = Math.min(-0.0015, p[0]); });
  const open = rows.length;
  rows.push(fork);
  const heights = hips.rings.map((r) => r[0]).filter((y) => y > CROTCH + 0.01 && y < top - 0.02);
  for (const y of [...heights, top]) rows.push(hipRow(y));
  c.grid(rows.map((r) => r.flat()), color, { closed: true, base: 'round', skip: (r, k) => r >= open && k >= n, middle: true, ...o });
}

/** A line painted down the outside of a leg at angle a (-PI/2 = outside). */
export function legLine(c, a, width, y0, y1, color, { leg = JOGGERS, hips = HIPS, lift = 0.012, ...o } = {}) {
  const n = 18;
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / n;
    const t = smooth(0.78, 0.86, y);
    return [-1, 1].flatMap((s) => {
      const p = leg.point(a + (s * width) / 2 / 0.08, y, lift);
      const q = hips.point(-PI / 2 + ((a + PI / 2) * 0.55) + (s * width) / 2 / 0.16, Math.max(CROTCH, y), lift);
      return [p[0] - 0.1, y, p[2]].map((v, k) => v + ((k === 1 ? y : q[k]) - v) * t);
    });
  });
  c.grid(rows, color, { flat: true, up: [-1, 0, 0], ...o });
}

/** A band round a leg: cuffs, stripes. */
export function legBand(c, y0, y1, lift, color, { leg = JOGGERS, seg = 12, ...o } = {}) {
  const f = new Form([[0, 1]]);
  f.rings = leg.rings.map(([y, w, a, b, n, z, x]) => [y, w, a, b, n, z, x - 0.1]);
  c.band(f, y0, y1, lift, color, { seg, ...o });
}

/** Folds for `fold`: waves that gather round a height, given as [height, strength, waves round, slant]. */
export const folds = (...list) => ({ x, y, z, u }) => {
  let h = 0;
  for (const [at, k, waves, slant = 0, reach = 0.045] of list) {
    const d = (y - at) / reach;
    if (d < -1.6 || d > 1.6) continue;
    const a = u * waves * 12 + slant * (y - at) * 60;
    h += k * Math.exp(-d * d * 1.6) * (Math.sin(a) + 0.5 * Math.sin(a * 2.3 + d * 2.4 + 1.3)) * 0.6;
  }
  return h;
};

export { curve, smooth };
