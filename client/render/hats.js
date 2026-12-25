// The headgear of the twelve looks. Each is recognisable from its outline alone and sits on the brow of every skull.
// What is pulled over the head or grows out of it moves with the head; the rest has a bone of its own, so that it can
// lean, bounce and settle. Built in the bind pose at natural size, then blown up with the head.
import { HATS as LOOKS } from '../../shared/constants.js';
import { BONE, bigHead } from './doll.js';
import { mane, skull } from './faces.js';
import { letters } from './outfits.js';
import { Form } from './tailor.js';

const TAU = Math.PI * 2;

/** Looks that only the realistic figures have: until those are here, somebody dressed much the same stands in. */
const STAND_IN = { turban: 'beanie', kurta: 'beanie', thobe: 'bucket', hijab: 'hood', auntie: 'nan', adeer: 'gaffer' };
export const lookOf = (number) => {
  const { key } = LOOKS[number % LOOKS.length];
  return STAND_IN[key] || key;
};

/** Headgear that fits tightly: it does not hop when its owner is hit on the head. */
export const SNUG = new Set(['bally', 'hood', 'parka', 'trim', 'hoops', 'helmet', 'pigeon', 'nan']);

/** A closed roll of cloth along the edge of a hole. edge(t) = [angle, height] on the Form. */
function rim(c, F, edge, r, color, { n = 22, lift = 0, seg = 6, thick = r, ...o } = {}) {
  const m = c.sides(n);
  const points = Array.from({ length: m + 1 }, (_, i) => {
    const [a, y] = edge(((i % m) + 0.5) / m);
    return [...F.point(a, y, lift), r, thick];
  });
  c.sweep(points, color, { seg, base: null, top: null, ink: 0.007, ...o });
}

/** Two cords with knotted ends that hang from a hood. */
function cords(c, z, color, y = 1.52) {
  for (const s of [-1, 1]) {
    c.sweep([[s * 0.05, y, z, 0.007], [s * 0.056, y - 0.05, z + 0.012, 0.007], [s * 0.052, y - 0.105, z + 0.012, 0.007], [s * 0.052, y - 0.125, z + 0.012, 0.0105], [s * 0.052, y - 0.14, z + 0.012, 0.006]], color, { seg: 5, ink: 0.006 });
  }
}

const DOME = [[1.772, 0.168, 0.176, 0.178, 2.1], [1.81, 0.173, 0.18, 0.183, 2.1], [1.86, 0.166, 0.172, 0.176, 2.1], [1.905, 0.142, 0.147, 0.152, 2.1], [1.938, 0.098, 0.102, 0.106, 2], [1.952, 0.045]];

const HATS = {
  /** A balaclava with one hole, wide enough for eyes and brows. */
  bally(c) {
    const S = skull('square');
    const F = new Form(S.rings.map(([y, w, f, b, n, z, x]) => [y, w + 0.012, f + 0.011, b + 0.013, n, z, x]));
    F.rings.push([1.892, 0.012, 0.012, 0.012, 2, 0.01, 0]);
    c.on(BONE.HEAD, () => {
      const edge = c.cowl(F, 1.5535, 1.892, { y: 1.737, h: 0.079, w: 0.88, n: 2.7 }, 'knit', { to: 'knitHi', ink: 0.014, seg: 20 });
      rim(c, F, edge, 0.0105, 'knitLo', { lift: -0.001, n: 24 });
      // Under the chin it runs down into the collar.
      c.loft([[1.47, 0.083, 0.083, 0.088], [1.52, 0.084, 0.088, 0.09], [1.565, 0.1, 0.11, 0.085, 2.1, 0.012]], 'knitLo', { to: 'knit', seg: 13, base: null, top: null });
      // The nose pushes the wool out.
      c.orb([0, 1.664, 0.158], [0.028, 0.018, 0.022], 'knit', { to: 'knitHi', seg: 9, ink: false });
      // A seam from the crown to the nape.
      c.sweep([[0, 1.888, 0.03, 0.001], [0, 1.892, 0.004, 0.005, 0.004], ...[1.88, 1.855, 1.8, 1.73, 1.65].map((y) => [...F.point(Math.PI, y, 0.0005), 0.005, 0.004])], 'knitLo', { seg: 4, ink: false, face: [0, 1, 0.01] });
    });
  },

  /** Hood up, cords out, snood over the chin. */
  hood(c) {
    const F = new Form([[1.47, 0.112, 0.1, 0.118, 2.1, -0.004], [1.52, 0.13, 0.112, 0.136, 2.1, -0.002], [1.58, 0.158, 0.136, 0.166, 2.2, 0], [1.65, 0.178, 0.156, 0.192, 2.2, 0.0], [1.73, 0.187, 0.172, 0.206, 2.2, 0.002], [1.81, 0.182, 0.176, 0.21, 2.2, 0.004], [1.87, 0.156, 0.158, 0.2, 2.1, 0.002], [1.915, 0.11, 0.118, 0.172, 2, -0.008], [1.94, 0.062, 0.066, 0.125, 2, -0.034], [1.948, 0.022, 0.024, 0.05, 2, -0.08]], { steps: 1 });
    c.on(BONE.HEAD, () => {
      const edge = c.cowl(F, 1.47, 1.948, { y: 1.7, h: 0.147, w: 0.78, n: 2.3 }, 'mainMid', { to: 'main', seg: 18 });
      rim(c, F, edge, 0.0135, 'mainLo', { to: 'mainMid', lift: 0.002, n: 24 });
      // The seam that joins its two halves, and the drape at the back.
      c.sweep([[0, 1.944, -0.02], [0, 1.95, -0.07], [0, 1.925, -0.15], [0, 1.85, -0.205], [0, 1.73, -0.209], [0, 1.6, -0.178]].map((p) => [...p, 0.0065, 0.005]), 'mainLo', { seg: 4, ink: false, face: [0, 1, 0.01] });
      for (const s of [-1, 1]) c.sweep([[...F.point(s * 1.75, 1.6, 0), 0.004], [...F.point(s * 2.2, 1.565, 0.003), 0.012, 0.008], [...F.point(s * 2.8, 1.555, 0), 0.004]], 'mainMid', { seg: 5, ink: false });
      snood(c);
      cords(c, 0.118, 'cream', 1.525);
    });
  },

  /** A cap with a curved peak, in the wearer's own colour. */
  cap(c) {
    const F = new Form(DOME, { steps: 2 });
    c.loft(F, 'ownMid', { to: 'own', seg: 18 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + TAU / 12;
      c.grid([1.79, 1.83, 1.87, 1.91, 1.94].map((y) => [...F.point(a - 0.022, y, 0.002), ...F.point(a + 0.022, y, 0.002)]), 'ownLo', { ink: false });
    }
    c.orb([0, 1.956, 0], [0.018, 0.01, 0.018], 'ownLo', { seg: 7, ink: 0.007 });
    c.patch(F, [[-0.046, 1.808, 0.046, 1.808], [-0.05, 1.84, 0.05, 1.84], [-0.036, 1.873, 0.036, 1.873]], 'white', { lift: 0.007, thick: 0.01, across: 3 });
    letters(c, F, 'E21', { y: 1.84, size: 0.036, width: 0.0095, gap: 0.24, color: 'ink', back: false, bone: BONE.HAT, lift: 0.009 });
    peak(c, { y: 1.792, reach: 0.13, bend: 0.055, drop: 0.24, wide: 1.02, color: 'ownLo', to: 'ownMid' });
  },

  /** Ribbed wool pulled down over the ears, its edge turned up. */
  beanie(c) {
    const F = new Form([[1.76, 0.17, 0.174, 0.182, 2.1], [1.81, 0.175, 0.179, 0.188, 2.1], [1.87, 0.17, 0.172, 0.185, 2.1, -0.002], [1.925, 0.148, 0.148, 0.166, 2.1, -0.008], [1.965, 0.108, 0.106, 0.128, 2, -0.02], [1.985, 0.06, 0.056, 0.075, 2, -0.035], [1.99, 0.03, 0.028, 0.03, 2, -0.042]], { steps: 1 });
    // Its ribs are part of the shape.
    const n = c.sides(15) * 2;
    c.grid(F.rings.map((r) => Array.from({ length: n }, (_, i) => F.point((i / n) * TAU - Math.PI, r[0], i % 2 ? 0.0035 : -0.0035)).flat()), 'knit', { to: 'knitHi', closed: true, top: 'round', bright: Array.from({ length: n }, (_, i) => (i % 2 ? 1.12 : 0.74)) });
    c.band(F, 1.756, 1.822, 0.019, 'knit', { to: 'knitHi', seg: 22, mids: 1, edge: 0.01, ink: 0.013, sink: 0, dip: (a) => 0.018 * (1 - Math.cos(a)) * -0.5 });
    c.patch(F, [[-0.036, 1.779, 0.036, 1.779], [-0.036, 1.808, 0.036, 1.808]], 'own', { lift: 0.027, thick: 0.01, across: 2, ink: 0.006 });
    c.stroke(F, [[-0.022, 1.794], [0.022, 1.794]], 0.008, 'white', { lift: 0.0285 });
  },

  /** A soft hat with a sloping brim, in the zigzags of the shell suit. */
  bucket(c) {
    const F = new Form([[1.775, 0.172, 0.178, 0.18, 2.1], [1.82, 0.168, 0.173, 0.175, 2.1], [1.87, 0.158, 0.163, 0.165, 2.15], [1.91, 0.149, 0.153, 0.155, 2.2], [1.921, 0.134, 0.138, 0.14, 2.2]], { steps: 1 });
    c.loft(F, 'ownMid', { to: 'own', seg: 18 });
    const n = c.sides(20);
    const zig = (y, w, color) => {
      const m = 20;
      const row = (d) => Array.from({ length: m + 1 }, (_, i) => F.point((i / m) * TAU, y + d + (i % 2 ? 0.012 : -0.012), 0.004)).flat();
      c.grid([row(-w), row(w)], color, { ink: false });
    };
    zig(1.846, 0.011, 'print');
    zig(1.818, 0.007, 'navyLo');
    const ring = (r, y) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU - Math.PI;
      const wave = 0.007 * Math.sin(a * 3 + 0.6);
      return [Math.sin(a) * r, y + wave * ((r - 0.16) / 0.07), Math.cos(a) * r * 1.03];
    }).flat();
    c.grid([ring(0.16, 1.782), ring(0.205, 1.762), ring(0.25, 1.735), ring(0.256, 1.742), ring(0.25, 1.75), ring(0.205, 1.776), ring(0.166, 1.8)], 'ownLo', { to: 'own', closed: true });
    for (const [r, y] of [[0.19, 1.7845], [0.222, 1.7675]]) c.grid([ring(r + 0.005, y - 0.0025), ring(r, y + 0.0018)], 'ownLo', { closed: true, ink: false });
  },

  /** The hood of a parka: deep, with a thick ring of fur round the face. */
  parka(c) {
    const F = new Form([[1.465, 0.12, 0.11, 0.13, 2.1, -0.006], [1.52, 0.146, 0.122, 0.155, 2.1, -0.006], [1.59, 0.178, 0.142, 0.19, 2.2, -0.004], [1.67, 0.197, 0.16, 0.215, 2.2, 0], [1.76, 0.203, 0.172, 0.226, 2.2, 0], [1.84, 0.19, 0.17, 0.222, 2.2, 0], [1.9, 0.152, 0.142, 0.194, 2.1, -0.004], [1.94, 0.098, 0.094, 0.14, 2, -0.016], [1.955, 0.04, 0.04, 0.06, 2, -0.03]], { steps: 1 });
    c.on(BONE.HEAD, () => {
      const edge = c.cowl(F, 1.465, 1.955, { y: 1.708, h: 0.158, w: 0.86, n: 2.3 }, 'mainMid', { to: 'main', seg: 18 });
      c.sweep([[0, 1.95, -0.01], [0, 1.952, -0.06], [0, 1.915, -0.175], [0, 1.82, -0.226], [0, 1.7, -0.221], [0, 1.59, -0.196]].map((p) => [...p, 0.0065, 0.005]), 'mainLo', { seg: 4, ink: false, face: [0, 1, 0.01] });
      furRing(c, F, edge);
    });
  },

  /** No hat: short hair with a straight front, faded at the sides, with two lines shaved in. */
  trim(c) {
    const S = skull('square');
    c.on(BONE.HEAD, () => {
      // The fade: from skin at the ears to hair at the top.
      for (const [y0, y1, lift, low, color] of [[1.66, 1.745, 0.0025, 'skin', 'shaved'], [1.74, 1.815, 0.004, 'shaved', 'hair']]) {
        c.band(S, y0, y1, lift, low, { to: color, arc: [1.0, TAU - 1.0], seg: 18, mids: 2, edge: 0.002, ink: false });
      }
      const T = new Form([[1.8, 0.151, 0.141, 0.16, 2.4, 0.01], [1.83, 0.151, 0.145, 0.16, 2.6, 0.01], [1.87, 0.145, 0.142, 0.154, 2.8, 0.01], [1.9, 0.13, 0.128, 0.138, 2.7, 0.01], [1.916, 0.1, 0.098, 0.106, 2.4, 0.01], [1.922, 0.05, 0.05, 0.05, 2, 0.01]]);
      c.loft(T, 'hairLo', { to: 'hair', seg: 20, ink: 0.012, dip: (a, y) => (y < 1.81 ? 0.016 * Math.max(0, Math.cos(a)) ** 0.5 : 0) });
      // Short tufts all over the top.
      const n = 17;
      for (let i = 0; i < n; i++) {
        const r = 0.024 + 0.108 * Math.sqrt((i + 0.3) / n);
        const a = i * 2.4;
        const p = [Math.sin(a) * r, 1.914 - (r / 0.132) ** 3 * 0.024, 0.01 + Math.cos(a) * r];
        c.orb(p, [0.027, 0.019, 0.027], 'hairLo', { to: 'hair', seg: 6, ink: 0.007 });
      }
      for (const s of [-1, 1]) for (const y of [1.756, 1.78]) c.grid([-1, 1].map((k) => [1.12, 1.5, 1.9, 2.3].map((a, i) => S.point(s * a, y + i * 0.007 + k * 0.0042, 0.0095)).flat()), 'skin', { ink: false, flip: s < 0 });
    });
  },

  /** Hair slicked back into a high bun, and big gold hoops. */
  hoops(c) {
    const S = skull('narrow');
    c.on(BONE.HEAD, () => {
      const T = new Form(S.rings.filter((r) => r[0] > 1.6).map(([y, w, f, b, n, z]) => [y, w + 0.013, f + 0.012, b + 0.015, n, z]));
      T.rings.push([1.896, 0.014, 0.014, 0.014, 2, 0.01, 0]);
      const g = (y) => (y > 1.862 ? 0 : 1.42 * Math.max(0, 1 - ((y - 1.62) / 0.242) ** 3) ** 0.42);
      const n = c.sides(20);
      const rows = [1.61, 1.65, 1.7, 1.75, 1.79, 1.82, 1.845, 1.862, 1.88, 1.896].map((y) => Array.from({ length: n + 1 }, (_, i) => {
        const a = g(y) + (i / n) * (TAU - 2 * g(y));
        return T.point(a, y, 0);
      }).flat());
      c.grid(rows, 'hairLo', { to: 'hair', ink: 0.012 });
      // Strands pulled towards the bun.
      for (const a of [-2.6, -2.0, -1.45, -0.75, 0.75, 1.45, 2.0, 2.6]) c.sweep([[...T.point(a, Math.abs(a) < 1 ? 1.836 : 1.7, 0), 0.003], [...T.point(a, Math.abs(a) < 1 ? 1.86 : 1.8, 0.001), 0.005, 0.004], [...T.point(a, 1.885, 0.002), 0.005, 0.004]], 'hairHi', { seg: 4, ink: false });
      for (const s of [-1, 1]) {
        const m = 14;
        c.sweep(Array.from({ length: m + 1 }, (_, i) => [s * (0.181 + 0.012 * Math.sin((i / m) * TAU) ** 2), 1.606 + Math.cos((i / m) * TAU) * 0.054, 0.004 + Math.sin((i / m) * TAU) * 0.05, 0.0085]), 'brass', { to: 'brassHi', seg: 5, ink: 0.008, face: [1, 0, 0] });
      }
    });
    c.loft([[1.878, 0.036], [1.888, 0.046], [1.902, 0.046], [1.91, 0.036]], 'ownLo', { to: 'own', seg: 10, z: -0.052, ink: 0.008 });
    c.orb([0, 1.966, -0.06], [0.082, 0.072, 0.08], 'hairLo', { to: 'hair', seg: 13 });
    for (const [a, r] of [[0.5, 0.05], [2.5, 0.055], [4.5, 0.05]]) c.sweep([[Math.sin(a) * 0.079, 1.94, -0.06 + Math.cos(a) * 0.077, 0.004], [Math.sin(a + 0.7) * 0.068, 1.985, -0.06 + Math.cos(a + 0.7) * 0.066, 0.009, 0.006], [Math.sin(a + 1.5) * r * 0.5, 2.034, -0.06 + Math.cos(a + 1.5) * r * 0.5, 0.004]], 'hairHi', { seg: 5, ink: false });
  },

  /** An open helmet with the visor pushed up. */
  helmet(c) {
    const F = new Form([[1.585, 0.176, 0.12, 0.17, 2.2], [1.63, 0.194, 0.15, 0.196, 2.2], [1.7, 0.207, 0.18, 0.214, 2.2], [1.78, 0.211, 0.206, 0.22, 2.2], [1.85, 0.203, 0.206, 0.212, 2.15], [1.91, 0.177, 0.181, 0.186, 2.1], [1.955, 0.134, 0.138, 0.142, 2.1], [1.98, 0.082, 0.085, 0.088, 2], [1.987, 0.036]], { steps: 1 });
    const edge = c.cowl(F, 1.585, 1.987, { y: 1.655, h: 0.155, w: 1.02, n: 2.8 }, 'helmetLo', { to: 'helmet', seg: 20 });
    // Rubber along the edge: only the part above the lower rim.
    const m = c.sides(20);
    const lip = [];
    for (let i = 0; i <= m; i++) {
      const [a, y] = edge(-0.31 + (i / m) * 0.62);
      if (y > 1.588) lip.push([...F.point(a, y, 0.0), 0.011]);
    }
    c.sweep(lip, 'ink', { seg: 6, ink: 0.006 });
    c.band(F, 1.584, 1.606, 0.006, 'ink', { arc: [1.05, TAU - 1.05], seg: 16, ink: 0.006 });
    // A broad stripe over the top in the wearer's colour, with a thin one on each side.
    const over = (x, w, color) => {
      const pts = [];
      for (const y of [1.83, 1.88, 1.93, 1.965, 1.981]) pts.push(F.point(F.angle(x, y), y, 0.0035));
      for (const y of [1.965, 1.93, 1.87, 1.79, 1.7, 1.62]) pts.push(F.point(F.angle(x, y, true), y, 0.0035));
      c.grid(pts.map(([, y, z]) => [x - w, x + w].map((v) => [v, y - (Math.abs(v) / 0.2) ** 2 * 0.003, z]).flat()), color, { ink: false, flip: true, up: [0, 1, 0] });
    };
    over(0, 0.034, 'own');
    for (const s of [-1, 1]) over(s * 0.05, 0.006, 'ink');
    // The visor, up, on two round hinges.
    c.group([0, 1.765, 0], [-0.62, 0, 0], () => {
      const V = new Form([[-0.07, 0.226, 0.245, 0.22, 2.1], [0, 0.23, 0.255, 0.223, 2.1], [0.05, 0.228, 0.252, 0.22, 2.1], [0.09, 0.222, 0.242, 0.21, 2.1]]);
      c.band(V, -0.06, 0.082, 0.003, 'visor', { to: 'visorHi', arc: [-1.42, 1.42], seg: 14, mids: 2, sink: 0.004, ink: 0.012, glow: 0.12 });
      for (const [x, w] of [[-0.09, 0.016], [-0.052, 0.007]]) c.stroke(V, [[x - 0.012, -0.03], [x + 0.016, 0.058]], w, 'white', { lift: 0.006, glow: 0.5 });
    });
    for (const s of [-1, 1]) c.stud(F.point(s * 1.5, 1.762, 0.012), [s, 0, 0.05], 0.026, 'silverLo', { seg: 9, h: 0.014, ink: 0.008 });
    c.on(BONE.HEAD, () => c.sweep([[-0.17, 1.62, 0.03, 0.012, 0.005], [-0.12, 1.566, 0.09, 0.012, 0.005], [-0.05, 1.538, 0.13, 0.013, 0.005], [0.05, 1.538, 0.13, 0.013, 0.005], [0.12, 1.566, 0.09, 0.012, 0.005], [0.17, 1.62, 0.03, 0.012, 0.005]], 'ink', { seg: 5, ink: false }));
  },

  /** A rubber pigeon, pulled over the whole head. The eyes are set in by faces.js. */
  pigeon(c) {
    const F = new Form([[1.475, 0.14, 0.13, 0.144, 2.1], [1.5, 0.137, 0.126, 0.14, 2.1], [1.55, 0.138, 0.134, 0.142, 2.1, 0.004], [1.61, 0.158, 0.156, 0.158, 2.1, 0.008], [1.68, 0.172, 0.16, 0.178, 2.1, 0.01], [1.75, 0.174, 0.152, 0.184, 2.1, 0.01], [1.82, 0.162, 0.149, 0.174, 2.1, 0.01], [1.875, 0.126, 0.121, 0.138, 2, 0.008], [1.908, 0.076, 0.073, 0.084, 2, 0.006], [1.918, 0.03, 0.03, 0.03, 2, 0.006]], { steps: 1 });
    c.on(BONE.HEAD, () => {
      c.loft(F, 'birdLo', { to: 'birdHi', seg: 20 });
      // The sheen of the neck: scallops of green and plum.
      const m = c.sides(16);
      for (const [y, h, l, color] of [[1.484, 0.052, 0.012, 'plum'], [1.525, 0.05, 0.01, 'gleam'], [1.566, 0.044, 0.006, 'plum']]) {
        const row = (v, q, jag) => Array.from({ length: m * 2 }, (_, i) => F.point((i / (m * 2)) * TAU, v + (i % 2 ? jag : 0), q)).flat();
        c.grid([row(y, l, -0.018), row(y + h, 0.0015, 0)], color, { closed: true, ink: 0.006 });
      }
      // Beak, and the two white bumps over it.
      c.sweep([[0, 1.668, 0.15, 0.05, 0.036], [0, 1.662, 0.2, 0.042, 0.032], [0, 1.648, 0.246, 0.03, 0.025], [0, 1.624, 0.284, 0.014, 0.014], [0, 1.608, 0.292, 0.004]], 'beak', { to: 'beakHi', seg: 9, face: [0, 1, 0], steps: 2, ink: 0.011 });
      for (const s of [-1, 1]) {
        c.orb([0.021 * s, 1.691, 0.19], [0.026, 0.021, 0.03], 'cream', { to: 'white', seg: 9, ink: 0.008 });
        c.sweep([[s * 0.0465, 1.655, 0.17, 0.003], [s * 0.037, 1.646, 0.21, 0.004], [s * 0.022, 1.632, 0.254, 0.003]], 'ink', { seg: 4, ink: false });
      }
      // Rubber folds at the nape.
      for (const y of [1.6, 1.632]) c.sweep([[...F.point(2.2, y, -0.002), 0.003], [...F.point(Math.PI, y - 0.008, 0.001), 0.009, 0.006], [...F.point(-2.2, y, -0.002), 0.003]], 'birdLo', { seg: 5, steps: 3, ink: false });
    });
  },

  /** Hair in pink rollers under a net. */
  nan(c) {
    const S = skull('round');
    const H = new Form([[1.79, 0.166, 0.152, 0.175, 2.2, 0.008], [1.83, 0.163, 0.152, 0.172, 2.2, 0.008], [1.872, 0.13, 0.122, 0.138, 2.1, 0.008], [1.9, 0.07, 0.066, 0.075, 2, 0.008], [1.905, 0.03, 0.03, 0.03, 2, 0.008]]);
    c.on(BONE.HEAD, () => {
      mane(c, S, { y0: 1.6, y1: 1.84, from: 1.25, lift: 0.02, jag: 0.012, locks: 9 });
      c.loft(H, 'hairLo', { to: 'hair', seg: 14, dip: (a, y) => (y < 1.8 ? 0.022 * Math.max(0, Math.cos(a)) : 0) });
    });
    const roller = (y, z, r, half, tilt = 0) => {
      for (const s of half > 0.08 ? [-1, 1] : [0]) {
        const L = s ? half * 0.48 : half;
        const x = s * half * 0.52;
        const at = (u) => [x + u * L, y - Math.abs(s ? (x + u * L) / half : u) ** 2 * tilt, z];
        c.sweep([[...at(-1), r * 0.8], [...at(-0.94), r], [...at(0.94), r], [...at(1), r * 0.8]], 'rollerLo', { to: 'roller', seg: 9, ink: 0.01, base: 'flat', top: 'flat', face: [0, 0, 1] });
        // Its ridges, and dark ends.
        for (const u of [-0.5, 0, 0.5]) c.sweep([[...at(u - 0.05), r * 1.06], [...at(u + 0.05), r * 1.06]], 'rollerLo', { seg: 9, ink: false, face: [0, 0, 1], base: null, top: null });
        for (const e of [-1, 1]) c.stud(at(e * 1.0), [e, 0, 0], r * 0.42, 'rollerLo', { h: 0.002, seg: 6, rim: false });
      }
    };
    roller(1.868, 0.134, 0.043, 0.13, 0.03);
    roller(1.938, 0.066, 0.046, 0.12, 0.03);
    roller(1.95, -0.03, 0.046, 0.118, 0.03);
    roller(1.893, -0.12, 0.046, 0.12, 0.03);
    roller(1.8, -0.172, 0.043, 0.112, 0.02);
    for (const s of [-1, 1]) for (const [z, y] of [[-0.03, 1.79]]) c.sweep([[s * 0.194, y - 0.066, z, 0.032], [s * 0.195, y - 0.06, z, 0.04], [s * 0.186, y + 0.05, z, 0.04], [s * 0.182, y + 0.056, z, 0.032]], 'rollerLo', { to: 'roller', seg: 8, ink: 0.01, base: 'flat', top: 'flat' });
    // The net shows as a soft edge round the brow and a few wide meshes.
    const N = new Form([[1.775, 0.176, 0.178, 0.216, 2.2], [1.84, 0.196, 0.184, 0.214, 2.2]]);
    c.sweep(Array.from({ length: 19 }, (_, i) => [...N.point((i / 18) * TAU, 1.795 - 0.055 * (0.5 - 0.5 * Math.cos((i / 18) * TAU)), 0), 0.0085]), 'net', { seg: 5, ink: 0.007, base: null, top: null });
  },

  gaffer(c) {
    c.group([0, 1.79, 0], [0.045, 0, 0.06], () => {
      const F = new Form([[-0.03, 0.162, 0.168, 0.176, 2.2], [-0.002, 0.174, 0.182, 0.184, 2.3, 0.002], [0.026, 0.188, 0.2, 0.188, 2.4, 0.01], [0.05, 0.186, 0.202, 0.182, 2.4, 0.014], [0.072, 0.16, 0.176, 0.154, 2.3, 0.014], [0.087, 0.104, 0.118, 0.1, 2.2, 0.014], [0.091, 0.04]]);
      c.loft(F, 'tweedLo', { to: 'tweed', seg: 18 });
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + TAU / 16;
        const row = (y, w) => [...F.point(a - w, y, 0.003), ...F.point(a + w, y, 0.003)];
        c.grid([row(0.026, 0.018), row(0.05, 0.018), row(0.072, 0.022), row(0.087, 0.034)], 'tweedLine', { ink: false });
      }
      c.orb([0, 0.094, 0.014], [0.019, 0.011, 0.019], 'tweed', { seg: 7, ink: 0.008 });
      const peak = (r, y) => {
        const row = [];
        for (let i = 0; i <= 9; i++) {
          const a = -1.08 + (i / 9) * 2.16;
          row.push(Math.sin(a) * (0.17 + r * 0.42), y - 0.02 * Math.cos(a) - r * 0.2, 0.012 + Math.cos(a) * (0.172 + r));
        }
        return row;
      };
      c.grid([peak(-0.03, -0.012), peak(0.06, -0.014), peak(0.09, -0.012), peak(0.095, -0.003), peak(0.086, 0.007), peak(0.045, 0.014), peak(-0.02, 0.022)], 'tweedLo', { to: 'tweed', ink: 0.013 });
    });
  },
};

/** A curved peak at the front of a cap. */
function peak(c, { y, reach, bend, drop, wide, color, to }) {
  const row = (r, h) => {
    const out = [];
    for (let i = 0; i <= 10; i++) {
      const a = -wide + (i / 10) * 2 * wide;
      const k = 0.25 + 0.75 * Math.max(0, Math.cos(a * 0.92)) ** 0.6;
      const x = Math.sin(a) * (0.17 + r * 0.3);
      out.push(x, y + h - r * k * drop - bend * (x / 0.17) ** 2 * (0.35 + r * 3), Math.cos(a) * 0.174 + r * k);
    }
    return out;
  };
  c.grid([row(-0.02, -0.006), row(reach * 0.6, -0.007), row(reach * 0.96, -0.005), row(reach, 0), row(reach * 0.95, 0.007), row(reach * 0.55, 0.01), row(-0.02, 0.012)], color, { to, ink: 0.013 });
  c.grid([row(reach * 0.78, 0.0105), row(reach * 0.72, 0.011)], 'ownLo', { ink: false, up: [0, 1, 0] });
}

/** A tube of black wool pulled up over the chin. */
export function snood(c, { y1 = 1.588, color = 'knit', to = 'knitHi' } = {}) {
  const F = new Form([[1.475, 0.094, 0.096, 0.098, 2.1], [1.515, 0.1, 0.108, 0.1, 2.1, 0.002], [1.545, 0.108, 0.132, 0.1, 2.2, 0.008], [y1 - 0.012, 0.128, 0.148, 0.112, 2.3, 0.01], [y1, 0.136, 0.148, 0.115, 2.4, 0.01], [y1 + 0.003, 0.126, 0.138, 0.105, 2.4, 0.01]]);
  c.loft(F, color, { to, seg: 16, base: null, top: null, ink: 0.011 });
  for (const [y, w] of [[1.512, 0.1], [1.54, 0.11]]) c.sweep([[...F.point(-1.1, y + 0.006, -0.002), 0.003], [...F.point(0, y - 0.004, 0.001), 0.007, 0.005], [...F.point(1.1, y + 0.006, -0.002), 0.003]].map((p) => [p[0] * (w / w), ...p.slice(1)]), 'knitLo', { seg: 4, steps: 3, ink: false });
}

/**
 * Grey fur round the edge of a hood: locks that start inside the hole, lie over a roll and point outwards.
 * The long ones make the outline, the short ones on top of them hide where they begin.
 */
function furRing(c, F, edge) {
  const mid = [0, 1.708];
  rim(c, F, edge, 0.036, 'peltLo', { to: 'pelt', lift: 0.014, n: 18, seg: 6, ink: 0.012 });
  for (const [reach, high, count, first] of [[0.072, 0, 21, 0], [0.046, 0.013, 18, 0.5]]) {
    const n = c.sides(count);
    for (let i = 0; i < n; i++) {
      const [a, y] = edge((i + first) / n);
      const p = F.point(a, y, 0.014);
      const d = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
      const dx = (p[0] - mid[0]) / d;
      const dy = (p[1] - mid[1]) / d;
      const k = 0.72 + 0.5 * Math.abs(Math.sin(i * 7.3 + first * 4));
      const lean = 0.4 * Math.sin(i * 2.7 + first * 5) + 0.25;
      // out: metres from the edge, away from the face; front: metres towards the viewer
      const at = (out, front, side) => [p[0] + dx * out + dy * side, p[1] + dy * out - dx * side, p[2] + front];
      c.sweep([
        [...at(-0.034, 0.012 + high, 0), 0.016, 0.01], [...at(-0.008, 0.036 + high, 0.002), 0.026, 0.012], [...at(reach * k * 0.42, 0.031 + high, reach * lean * 0.18), 0.027, 0.012],
        ...(first ? [] : [[...at(reach * k * 0.8, 0.014, reach * lean * 0.5), 0.017, 0.009]]), [...at(reach * k * 1.12, 0.0, reach * lean), 0.003],
      ], (i + first * 2) % 3 ? 'pelt' : 'peltLo', { to: (i * 5 + first * 2) % 4 ? 'peltHi' : 'cream', seg: 5, face: [0, 0, 1], ink: first ? 0.0055 : 0.01 });
    }
  }
}

/** Builds hat `key` on a Cloth. */
export function hat(c, key) {
  // Set back a little, so that the brows show from the front and from above.
  bigHead(c, () => c.on(BONE.HAT, () => {
    if (SNUG.has(key)) HATS[key](c);
    else c.group([0, 1.81, 0], [-0.055, 0, 0], () => c.group([0, -1.79, 0], null, () => HATS[key](c)));
  }));
}
