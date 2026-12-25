// Hands: chunky, five fingers with three joints each, built round the finger bones of the skeleton, so that every fist and
// every grip of shared/figure.js fits. The thickness of the fingers is the one figure.js reckons with, a little more.
import { SKELETON } from '../../../shared/skeleton.js';
import { HANG } from './shape.mjs';

const AT = new Map(SKELETON.map((b, i) => [b.name, i]));
const turn = (q, v) => {
  const [x, y, z, w] = q;
  const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]];
};
/** Half the thickness at knuckle, middle joint, last joint and tip. */
const THICK = { Index: [0.0128, 0.0118, 0.0108, 0.0092], Middle: [0.0132, 0.012, 0.0108, 0.0092], Ring: [0.0126, 0.0114, 0.0102, 0.0088], Pinky: [0.0114, 0.0102, 0.0092, 0.008], Thumb: [0.0165, 0.0148, 0.0132, 0.0108] };

/** Rings of a finger round its bones: [bone, share of the bone's length, thickness, weight of the joint before]. */
function finger(c, name) {
  const side = 'Right';
  const T = THICK[name];
  const bones = [1, 2, 3].map((k) => { const i = AT.get(`${side}${name}${k}`); return { i, name: `${side}${name}${k}`, p: HANG[i].p, q: HANG[i].q, long: SKELETON[i].long }; });
  const thumb = name === 'Thumb';
  const rings = [
    [0, thumb ? -0.25 : -0.55, T[0] * 0.96, 0], [0, 0.12, T[0], 0],
    [0, 0.86, (T[0] + T[1]) / 2, 0], [1, 0.12, T[1], 0],
    [1, 0.88, (T[1] + T[2]) / 2, 0], [2, 0.12, T[2], 0],
    [2, 0.72, (T[2] + T[3]) / 2, 0], [2, 1.0, T[3] * 0.78, 0],
  ];
  const n = Math.max(5, c.sides(6));
  const rows = [];
  const owners = [];
  for (const [k, t, r] of rings) {
    const b = bones[k];
    const row = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      // Rather square: fingers of a carved figure.
      const s = Math.sin(a);
      const q = Math.cos(a);
      const m = (Math.abs(s) ** 2.8 + Math.abs(q) ** 2.8) ** (-1 / 2.8) * r;
      const d = turn(b.q, [s * m, -b.long * t, q * m]);
      row.push(b.p[0] + d[0], b.p[1] + d[1], b.p[2] + d[2]);
    }
    rows.push(row);
    owners.push(k);
  }
  // Which bone a point belongs to: the ring it was made for. Rings stand close on both sides of a joint, so a bent finger keeps its corners.
  const place = new Map();
  rows.forEach((row, r) => { for (let i = 0; i < n; i++) place.set(row.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 1e5)).join(), owners[r]); });
  const last = bones[2].name;
  const follow = (left) => (x, y, z) => {
    const k = place.get([left ? -x : x, y, z].map((v) => Math.round(v * 1e5)).join());
    const bone = k === undefined ? last : bones[k].name;
    return [[left ? bone.replace('Right', 'Left') : bone, 1]];
  };
  // The nail lies on the back of the last joint: the bone's -x looks away from the palm, -y to the tip.
  const { p, q: [x, y, z, w], long } = bones[2];
  const back = (px, py, pz) => {
    const [a, b, d] = turn([-x, -y, -z, w], [-Math.abs(px) - p[0], py - p[1], pz - p[2]]);
    return b < -0.45 * long && b > -0.98 * long && a < -T[3] * 0.45 && Math.abs(d) < T[3] * 0.8;
  };
  return { rows, follow, back };
}

const clear = (v) => Math.max(0, Math.min(1, v));

/** Both hands. skin: their colour, palm and nails: painted on. With gloves on, give the colour of the glove and leave the others null. */
export function hands(c, { skin = 'skin', palm = 'palm', nails = 'nail', ...o } = {}) {
  c.both((side) => {
    c.on(`hand${side > 0 ? 'R' : 'L'}`, () => {
      // From the wrist to the knuckles. The palm looks to the body (+x on the right), the back is rounder than the inside.
      const keys = [[0.945, 0.03, 0.036, 0], [0.905, 0.029, 0.036, 0], [0.88, 0.031, 0.044, 0.001], [0.85, 0.032, 0.052, 0], [0.815, 0.031, 0.054, -0.004], [0.79, 0.026, 0.051, -0.006], [0.778, 0.017, 0.045, -0.006]];
      const n = c.sides(10);
      const rows = keys.map(([y, t, w, z], r) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const [s, q] = [Math.sin(a), Math.cos(a)];
        const m = (Math.abs(s) ** 2.7 + Math.abs(q) ** 2.7) ** (-1 / 2.7);
        const inside = r < 2 ? t : 0.0165;
        // The little finger's side sits higher than the first.
        const lift = r > 3 ? Math.max(0, -q * m) * 0.016 : 0;
        return [-0.235 + (s > 0 ? inside : t) * m * s, y + lift, z + w * m * q];
      }).flat());
      c.grid([...rows].reverse(), skin, { closed: true, base: 'round', top: null, care: 12, name: 'hand', paint: palm ? ({ x }) => { const k = clear((0.236 - Math.abs(x)) / 0.012); return k > 0 ? [palm, k] : null; } : undefined, ...o });
    });
    for (const name of Object.keys(THICK)) {
      const { rows, follow, back } = finger(c, name);
      c.on(follow(side < 0), () => c.grid(rows, skin, { closed: true, base: null, top: 'round', flip: true, name: 'finger', care: 26, paint: nails ? ({ x, y, z }) => (back(x, y, z) ? nails : null) : undefined, ...o }));
    }
  });
}
