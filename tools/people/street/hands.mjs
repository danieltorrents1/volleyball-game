// Hands: chunky, five fingers with three joints each, built round the finger bones of the skeleton, so that every fist and
// every grip of shared/figure.js fits.
import { SKELETON } from '../../../shared/skeleton.js';
import { HANG } from './shape.mjs';

const AT = new Map(SKELETON.map((b, i) => [b.name, i]));
const turn = (q, v) => {
  const [x, y, z, w] = q;
  const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]];
};
/**
 * Half the thickness at knuckle, middle joint, last joint and tip. `grip` is the side that lies on the handle: what shared/figure.js
 * reckons with, so that a finger touches and does not sink in. `back` is the other side, where a chunky hand has all its chunk.
 */
const THICK = {
  Index: { grip: [0.0104, 0.0098, 0.0084, 0.0074], back: [0.0186, 0.0168, 0.0148, 0.011], wide: [0.0148, 0.0142, 0.0132, 0.0112] },
  Middle: { grip: [0.0108, 0.0098, 0.0084, 0.0074], back: [0.0194, 0.0172, 0.015, 0.011], wide: [0.0142, 0.0138, 0.013, 0.011] },
  Ring: { grip: [0.01, 0.009, 0.0078, 0.007], back: [0.0186, 0.0164, 0.0144, 0.0106], wide: [0.013, 0.0128, 0.0122, 0.0104] },
  Pinky: { grip: [0.0088, 0.0078, 0.0068, 0.0062], back: [0.0172, 0.0148, 0.013, 0.0098], wide: [0.0122, 0.0118, 0.011, 0.0094] },
  Thumb: { grip: [0.0135, 0.0112, 0.0098, 0.0088], back: [0.019, 0.0182, 0.0164, 0.0122], wide: [0.0185, 0.0168, 0.0156, 0.0126] },
};

/** Rings of a finger round its bones: [bone, share of the bone's length, how far on the way through THICK, size, share of the bone before]. */
function finger(c, name) {
  const T = THICK[name];
  const bones = [1, 2, 3].map((k) => { const i = AT.get(`Right${name}${k}`); return { name: `Right${name}${k}`, p: HANG[i].p, q: HANG[i].q, long: SKELETON[i].long }; });
  const thumb = name === 'Thumb';
  // The root stays with the hand and the knuckle goes halfway: a fist gets round knuckles and nothing pokes out of its back.
  const rings = [
    [0, thumb ? -0.3 : -0.5, 0, 0.9, 1], [0, 0, 0, 1.04, 0.5], [0, 0.42, 0.4, 1, 0],
    [0, 0.86, 0.85, 1, 0], [1, 0.12, 1.1, 1, 0],
    [1, 0.88, 1.85, 1, 0], [2, 0.12, 2.1, 1, 0],
    [2, 0.7, 2.6, 1, 0], [2, 1.0, 3, 0.74, 0],
  ];
  const at = (list, t) => { const i = Math.min(2, Math.floor(t)); return list[i] + (list[i + 1] - list[i]) * (t - i); };
  const n = Math.max(5, c.sides(6));
  const rows = rings.map(([k, t, along, size]) => {
    const b = bones[k];
    return Array.from({ length: n }, (_, i) => {
      // Rather square, flat on the back and on the grip: fingers of a carved figure.
      const a = (i / n) * Math.PI * 2;
      const [s, q] = [Math.sin(a), Math.cos(a)];
      const m = (Math.abs(s) ** 2.8 + Math.abs(q) ** 2.8) ** (-1 / 2.8) * size;
      const d = turn(b.q, [s * m * at(s > 0 ? T.grip : T.back, along), -b.long * t, q * m * at(T.wide, along)]);
      return b.p.map((v, j) => v + d[j]);
    }).flat();
  });
  // Which bone a point belongs to: the ring it was made for. Rings stand close on both sides of a joint, so a bent finger keeps its corners.
  const key = (p) => p.map((v) => Math.round(v * 1e5)).join();
  const place = new Map();
  rows.forEach((row, r) => { for (let i = 0; i < n; i++) place.set(key(row.slice(i * 3, i * 3 + 3)), r); });
  const follow = (left) => {
    const own = (bone) => (left ? bone.replace('Right', 'Left') : bone);
    return (x, y, z) => {
      const [k, , , , before] = rings[place.get(key([left ? -x : x, y, z])) ?? rings.length - 1];
      return before ? [[own('RightHand'), before], [own(bones[0].name), 1 - before]].filter((w) => w[1]) : [[own(bones[k].name), 1]];
    };
  };
  // A place on the finger: which joint, how far along it, and how far to its back (the bone's -x) and its side.
  const where = (px, py, pz) => {
    let best = null;
    bones.forEach((b, k) => {
      const [x, y, z, w] = b.q;
      const [a, l, d] = turn([-x, -y, -z, w], [-Math.abs(px) - b.p[0], py - b.p[1], pz - b.p[2]]);
      if (!best || -l > -0.02 * b.long) best = { k, t: -l / b.long, back: -a, side: Math.abs(d) };
    });
    return best;
  };
  const nail = ({ x, y, z }) => { const w = where(x, y, z); return w.k === 2 && w.t > 0.45 && w.t < 0.97 && w.back > T.back[3] * 0.4 && w.side < T.wide[3] * 0.78; };
  return { rows, follow, nail };
}

const clear = (v) => Math.max(0, Math.min(1, v));

/** Here a hand and a bare arm meet: both have the same corners there in every size, see `hold` in cloth.mjs. Inside a sleeve nobody sees it. */
const WRIST = 0.93;
const ROUND = [0.0295, 0.0365, 0]; // half as thick, half as wide, how far forward
const circle = (c, point) => Array.from({ length: c.sides(10) }, (_, i, n = c.sides(10)) => { const a = (i / n) * Math.PI * 2; return point(Math.sin(a), Math.cos(a)); }).flat();

/** The bare arm between the hand and a short sleeve that ends at height `top`, for the right side. */
export function forearm(c, top) {
  const keys = [[WRIST, ROUND[0], ROUND[1], ROUND[1], 2.7], [0.972, 0.037, 0.0425, 0.0425, 2.4], [1.05, 0.0465, 0.048, 0.048, 2.2], [1.11, 0.0475, 0.0475, 0.0485, 2.2], [1.14, 0.0465, 0.0465, 0.05, 2.2], [top, 0.05, 0.05, 0.05, 2.2]];
  c.grid(keys.map(([y, t, f, b, k]) => circle(c, (s, q) => { const m = (Math.abs(s) ** k + Math.abs(q) ** k) ** (-1 / k); return [-0.235 + t * m * s, y, (q > 0 ? f : b) * m * q]; })), 'skin', { closed: true, name: 'arm', care: 2, hold: WRIST });
}

/** Both hands. skin: their colour, palm and nails: painted on. With gloves on, give the colour of the glove and leave the others null. */
export function hands(c, { skin = 'skin', palm = 'palm', nails = 'nail', ...o } = {}) {
  c.both((side) => {
    c.on(`hand${side > 0 ? 'R' : 'L'}`, () => {
      // From the wrist to the knuckles. The palm looks to the body (+x on the right), the back is rounder than the inside.
      const keys = [[WRIST, ...ROUND], [0.905, 0.029, 0.037, 0], [0.88, 0.031, 0.045, 0.001], [0.85, 0.032, 0.053, 0], [0.818, 0.029, 0.056, -0.004], [0.796, 0.022, 0.053, -0.006], [0.785, 0.013, 0.046, -0.006]];
      const rows = keys.map(([y, t, w, z], r) => circle(c, (s, q) => {
        const m = (Math.abs(s) ** 2.7 + Math.abs(q) ** 2.7) ** (-1 / 2.7);
        const inside = r < 2 ? t : 0.0165;
        // The little finger's side sits higher than the first.
        const lift = r > 3 ? Math.max(0, -q * m) * 0.016 : 0;
        return [-0.235 + (s > 0 ? inside : t) * m * s, y + lift, z + w * m * q];
      }));
      c.grid([...rows].reverse(), skin, { closed: true, base: 'round', top: null, care: 12, hold: WRIST, name: 'hand', paint: palm ? ({ x }) => { const k = clear((0.236 - Math.abs(x)) / 0.012); return k > 0 ? [palm, k] : null; } : undefined, ...o });
    });
    for (const name of Object.keys(THICK)) {
      const { rows, follow, nail } = finger(c, name);
      c.on(follow(side < 0), () => c.grid(rows, skin, { closed: true, base: null, top: 'round', flip: true, name: 'finger', care: 26, paint: nails ? (p) => (nail(p) ? nails : null) : undefined, ...o }));
    }
  });
}

/** A coin on each of these fingers, both hands, face outwards. */
export function rings(c, names, color, to) {
  for (const s of [-1, 1]) for (const name of names) {
    const { p, q } = HANG[AT.get(`Right${name}1`)];
    const { long } = SKELETON[AT.get(`Right${name}1`)];
    const T = THICK[name];
    const at = (x, along) => { const d = turn(q, [x, -long * along, 0]); return [-s * (p[0] + d[0]), p[1] + d[1], p[2] + d[2]]; };
    const n = turn(q, [-1, 0, 0]);
    const out = [-s * n[0], n[1], n[2]];
    c.on(`${s < 0 ? 'Right' : 'Left'}${name}1`, () => {
      c.stud(at(-T.back[0] * 0.98, 0.52), out, 0.0148, color, { to, seg: 8, h: 0.005, rim: false, gloss: 0.95, metal: true, name: 'coin', until: 1, stiff: true, fine: 1.6, care: 12, paint: (v) => (v.v > 0.008 && v.v < 0.0105 ? ['mainLo', 0.8] : null) });
    });
  }
}
