// Hats that sit on a head. All skulls are alike above the brows, so every hat fits everybody.
import { Form } from './cloth.mjs';
import { natural, rnd, step } from './face.mjs';
import { grooves } from './hair.mjs';
import { relight } from './light.mjs';

const TAU = Math.PI * 2;
const round = (p) => Math.atan2(p[0], p[2]);
/** Set back a little, so that the brows show from the front and from above. */
const seat = (c, fn, tilt = -0.055) => c.group([0, 1.81, 0], [tilt, 0, 0], () => c.group([0, -1.79, 0], null, fn));
/** 0 on a seam, 1 half way to the next one, for n seams round a hat. */
const seamed = (a, n, first = 0.5) => Math.abs((((a / TAU) * n + first + 10) % 1) - 0.5) * 2;

/** A curved peak at the front of a cap. */
function peak(c, { y, reach, bend, drop, wide, color, to, n = 8, ...o }) {
  const row = (r, h) => Array.from({ length: n + 1 }, (_, i) => {
    const a = -wide + (i / n) * 2 * wide;
    const k = 0.25 + 0.75 * Math.max(0, Math.cos(a * 0.92)) ** 0.6;
    const x = Math.sin(a) * (0.17 + r * 0.3);
    return [x, y + h - r * k * drop - bend * (x / 0.17) ** 2 * (0.35 + r * 3), Math.cos(a) * 0.174 + r * k];
  }).flat();
  const from = c.pos.length / 3;
  c.grid([row(-0.02, -0.007), row(reach * 0.6, -0.008), row(reach * 0.97, -0.005), row(reach, 0.0005), row(reach * 0.96, 0.006), row(reach * 0.5, 0.01), row(-0.02, 0.012)], color, { to, name: 'peak', care: 2, fine: 0.9, bare: true, paint: (p) => (p.ny > 0.3 ? ['ownLo', 0.5 * step(0.0035, 0.0015, Math.abs(p.v - reach * 1.42))] : ['ownLo', 0.6]), ...o });
  relight(c, from, n + 1);
}

const E21 = [[[-0.036, 0.018], [-0.036, -0.018]], [[-0.014, 0.018], [-0.036, 0.018]], [[-0.017, 0.001], [-0.036, 0.001]], [[-0.014, -0.018], [-0.036, -0.018]], [[-0.007, 0.011], [-0.002, 0.018], [0.008, 0.017], [0.011, 0.009], [0.004, -0.003], [-0.007, -0.018]], [[-0.007, -0.018], [0.013, -0.018]], [[0.021, 0.011], [0.029, 0.019], [0.029, -0.019]]];

/** A cap with a curved peak, in the wearer's own colour, with a badge that only E21 knows. */
const DOME = new Form([[1.772, 0.168, 0.176, 0.178, 2.1], [1.81, 0.173, 0.18, 0.183, 2.1], [1.848, 0.17, 0.177, 0.18, 2.1], [1.882, 0.156, 0.162, 0.166, 2.1], [1.912, 0.13, 0.135, 0.14, 2.1], [1.936, 0.094, 0.098, 0.102, 2], [1.951, 0.05]]);
export function cap(c) {
  seat(c, () => {
    const seam = (p) => step(0.13, 0.03, seamed(round(natural(p)), 6, 0)) * step(1.945, 1.93, natural(p)[1]);
    c.loft(DOME, 'ownMid', { to: 'own', seg: 18, name: 'cap', care: 1.6, base: null, fold: (p) => -0.004 * seam(p), paint: (p) => ['ownLo', 0.45 * step(0.6, 1, seam(p))] });
    c.orb([0, 1.956, 0], [0.018, 0.01, 0.018], 'ownMid', { seg: 7, name: 'button', until: 1, fine: 0.4 });
    c.patch(DOME, [[-0.045, 1.808, 0.045, 1.808], [-0.051, 1.84, 0.051, 1.84], [-0.038, 1.872, 0.038, 1.872]], 'white', { lift: 0.007, thick: 0.01, across: 3, name: 'badge', fine: 3, even: true, until: 1 });
    for (const line of E21) c.stroke(DOME, line.map(([x, y]) => [x * 1.02, 1.84 + y]), 0.0098, 'ink', { lift: 0.0105 });
    peak(c, { y: 1.792, reach: 0.13, bend: 0.055, drop: 0.24, wide: 1.02, color: 'ownMid', to: 'own' });
  });
}

/** Ribbed wool pulled down over the ears, its edge turned up. */
const WOOL = new Form([[1.76, 0.17, 0.174, 0.182, 2.1], [1.81, 0.175, 0.179, 0.188, 2.1], [1.862, 0.172, 0.174, 0.186, 2.1, -0.002], [1.9, 0.161, 0.162, 0.177, 2.1, -0.005], [1.935, 0.14, 0.139, 0.158, 2.1, -0.011], [1.965, 0.106, 0.104, 0.126, 2, -0.02], [1.984, 0.064, 0.06, 0.08, 2, -0.033], [1.991, 0.026, 0.024, 0.03, 2, -0.042]]);
export function beanie(c) {
  seat(c, () => {
    const rib = (n, h) => (p) => h * Math.abs(Math.cos(round(natural(p)) * n * 0.5));
    c.loft({ rings: WOOL.rings.filter((r) => r[0] > 1.8) }, 'knit', { to: 'knitHi', seg: 18, base: null, name: 'beanie', fold: rib(30, 0.0045), care: 1.4 });
    c.band(WOOL, 1.753, 1.824, 0.0185, 'knit', { to: 'knitHi', seg: 18, mids: 1, edge: 0.011, sink: 0, name: 'turn-up', fold: rib(30, 0.005), care: 1.4 });
    c.patch(WOOL, [[-0.036, 1.776, 0.036, 1.776], [-0.036, 1.805, 0.036, 1.805]], 'own', { lift: 0.0265, thick: 0.01, across: 2, name: 'label', fine: 2.4, even: true, until: 1 });
    c.stroke(WOOL, [[-0.022, 1.7905], [0.022, 1.7905]], 0.008, 'white', { lift: 0.0285 });
  });
}

/** A soft hat with a sloping brim, in the zigzags of the shell suit. */
const CROWN = new Form([[1.775, 0.172, 0.178, 0.18, 2.1], [1.82, 0.169, 0.174, 0.176, 2.1], [1.87, 0.16, 0.165, 0.167, 2.15], [1.906, 0.15, 0.154, 0.156, 2.2], [1.921, 0.138, 0.142, 0.144, 2.2], [1.927, 0.09, 0.093, 0.094, 2.1]]);
export function bucket(c) {
  seat(c, () => {
    const zig = (q, y, w) => step(w + 0.0025, w - 0.0015, Math.abs(q[1] - y - 0.024 * (seamed(round(q), 10) - 0.5)));
    c.loft(CROWN, 'ownMid', { to: 'own', seg: 20, base: null, name: 'bucket', fine: 1.5, care: 1.4, paint: (p) => { const q = natural(p); return zig(q, 1.862, 0.0095) > 0.5 ? 'print' : ['navyLo', zig(q, 1.836, 0.006)]; } });
    const n = 20;
    const ring = (r, y) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU - Math.PI;
      return [Math.sin(a) * r, y + 0.007 * Math.sin(a * 3 + 0.6) * ((r - 0.16) / 0.07), Math.cos(a) * r * 1.03];
    }).flat();
    const from = c.pos.length / 3;
    c.grid([ring(0.16, 1.782), ring(0.25, 1.735), ring(0.2565, 1.7425), ring(0.249, 1.7505), ring(0.205, 1.776), ring(0.166, 1.8)], 'ownMid', { to: 'own', closed: true, name: 'brim', care: 1.6, bare: true, fold: (p) => 0.0011 * Math.cos(p.v * 420), paint: (p) => (p.ny < -0.2 ? ['ownLo', 0.8] : null) });
    relight(c, from, n + 1, { closed: true });
  });
}

/** A flat cap of tweed, pulled to one side. */
export function flatcap(c) {
  c.group([0, 1.81, 0], [-0.055, 0, 0], () => c.group([0, 0, 0], [0.045, 0, 0.06], () => {
    const F = new Form([[-0.03, 0.162, 0.168, 0.176, 2.2], [-0.002, 0.174, 0.182, 0.184, 2.3, 0.002], [0.026, 0.189, 0.201, 0.189, 2.4, 0.01], [0.042, 0.19, 0.205, 0.187, 2.4, 0.012], [0.058, 0.182, 0.198, 0.177, 2.4, 0.014], [0.074, 0.156, 0.172, 0.15, 2.3, 0.014], [0.087, 0.108, 0.122, 0.104, 2.2, 0.014], [0.092, 0.04, 0.04, 0.04, 2, 0.014]]);
    const weave = (p) => {
      const line = step(0.12, 0.04, seamed(Math.atan2(p.x, p.z - 0.016), 8));
      const v = 0.32 * rnd(Math.round(p.u * 130), Math.round(p.v * 130)) + 0.3 * step(0.4, 1, Math.sin(p.u * 260 + 1.6 * Math.abs(((p.v * 34) % 1) - 0.5)));
      return line > 0.5 ? ['tweedLine', 0.75] : ['tweedLo', v];
    };
    c.loft(F, 'tweedLo', { to: 'tweed', seg: 18, base: null, name: 'cap', care: 1.5, fine: 1.2, paint: weave });
    c.orb([0, 0.094, 0.014], [0.018, 0.01, 0.018], 'tweed', { seg: 7, name: 'button', until: 1, fine: 0.4 });
    const n = 8;
    const row = (r, y) => Array.from({ length: n + 1 }, (_, i) => { const a = -1.08 + (i / n) * 2.16; return [Math.sin(a) * (0.17 + r * 0.42), y - 0.02 * Math.cos(a) - r * 0.2, 0.012 + Math.cos(a) * (0.172 + r)]; }).flat();
    const from = c.pos.length / 3;
    c.grid([row(-0.03, -0.012), row(0.088, -0.012), row(0.096, -0.003), row(0.087, 0.0075), row(0.04, 0.0155), row(-0.02, 0.022)], 'tweedLo', { to: 'tweed', name: 'peak', care: 2, fine: 1.1, paint: weave });
    relight(c, from, n + 1);
  }));
}

/** Tied cloth: neat layers that rise from the ears to the middle of the forehead, one over the other, over a dark base that shows below them. */
const TURBAN = new Form([[1.63, 0.148, 0.14, 0.166, 2.1, 0], [1.71, 0.168, 0.166, 0.186, 2.1, 0], [1.79, 0.183, 0.183, 0.199, 2.1, 0], [1.865, 0.191, 0.192, 0.205, 2.1, -0.002], [1.93, 0.182, 0.182, 0.197, 2.1, -0.004], [1.98, 0.148, 0.147, 0.164, 2.05, -0.008], [2.012, 0.094, 0.092, 0.104, 2, -0.012], [2.026, 0.034, 0.034, 0.04, 2, -0.014]], { steps: 3 });
export function turban(c) {
  const holy = { holy: true };
  const n = 18;
  const L = 5;
  const angles = Array.from({ length: n }, (_, i) => (i / n) * TAU - Math.PI);
  // Where layer j begins at angle a: highest in front, lowest at the nape; further up they lie flatter.
  const line = (j, a) => {
    const t = j / L;
    const apex = a - 0.05 * Math.cos(j * Math.PI);
    return 1.829 + 0.146 * t ** 0.92 - (0.172 * (1 - t) + 0.05 * t) * Math.abs(Math.sin(apex / 2)) ** 1.08;
  };
  const row = (j, k, lift) => angles.flatMap((a) => TURBAN.point(a, line(j, a) + (line(j + 1, a) - line(j, a)) * k, lift));
  const rows = [row(0, 0, -0.014)];
  const hard = [];
  // Each layer swells over the one below it and slips under the next.
  for (let j = 0; j < L; j++) { rows.push(row(j, 0.03, 0.0032), row(j, 0.36, 0.007), row(j, 1, 0.0005)); hard.push(rows.length - 1); }
  rows.push(row(L - 1, 1.0, 0.004), ...[[2.006, 0.003]].map(([y, l]) => angles.flatMap((a) => TURBAN.point(a, y, l))));
  // Fine pleats run along the layers.
  const fold = (p) => { const [x, y, z] = natural(p); const a = Math.atan2(x, z); return 0.0013 * Math.sin((y + 0.13 * Math.abs(Math.sin(a / 2))) * 560); };
  c.grid(rows, 'mainMid', { to: 'main', closed: true, top: 'round', hard, name: 'turban', care: 1.3, fold, ...holy });
  const B = new Form([[1.79, 0.163, 0.158, 0.17, 2.2, 0.008], [1.85, 0.16, 0.157, 0.168, 2.2, 0.008]]);
  c.band(B, 1.797, 1.848, 0.006, 'knit', { arc: [-0.62, 0.62], seg: 8, name: 'base', fine: 0.6, ...holy });
}

/** A round cap that is worn for prayer and after it: white, with rows of small holes. */
export function kufi(c) {
  const F = new Form([[1.802, 0.163, 0.163, 0.172, 2.15, 0.006], [1.85, 0.163, 0.163, 0.171, 2.15, 0.006], [1.884, 0.158, 0.158, 0.165, 2.1, 0.006], [1.907, 0.143, 0.143, 0.15, 2.05, 0.006], [1.924, 0.112, 0.112, 0.117, 2, 0.006], [1.933, 0.06, 0.06, 0.063, 2, 0.006]]);
  const holes = (p) => {
    const [x, y, z] = natural(p);
    if (y < 1.823 || y > 1.905) return 0;
    const v = (y - 1.823) / 0.0165;
    const r = Math.floor(v);
    const u = (Math.atan2(x, z) / TAU) * 54 + (r % 2) * 0.5;
    return step(0.36, 0.2, Math.hypot(u - Math.round(u), (v - r - 0.5) * 0.9));
  };
  const line = (p) => { const y = natural(p)[1]; return Math.max(step(0.0028, 0.0012, Math.abs(y - 1.8205)), step(0.0028, 0.0012, Math.abs(y - 1.906))); };
  c.group([0, 1.81, 0], [-0.05, 0, 0], () => c.group([0, -1.804, 0], null, () => c.loft(F, '#e9e2d2', { to: '#fbf7ee', seg: 20, base: null, name: 'kufi', holy: true, care: 1.6, fine: 1.7, fold: (p) => -0.0022 * holes(p) - 0.0014 * line(p), paint: (p) => ['#a99c86', Math.max(0.72 * holes(p), 0.45 * line(p))] })));
}

/** A taller embroidered cap from Somalia: diamonds in brown, green and orange between striped rims. */
export function koofiyad(c) {
  const F = new Form([[1.803, 0.162, 0.162, 0.171, 2.15, 0.006], [1.86, 0.164, 0.164, 0.172, 2.15, 0.006], [1.917, 0.161, 0.161, 0.168, 2.15, 0.006], [1.932, 0.151, 0.151, 0.157, 2.1, 0.006], [1.938, 0.1, 0.1, 0.104, 2, 0.006], [1.94, 0.03, 0.03, 0.03, 2, 0.006]]);
  const paint = (p) => {
    const [x, y, z] = natural(p);
    if (y > 1.93) return ['#c9b68c', 0.5 * step(0.35, 0.15, seamed(Math.atan2(x, z), 12))];
    const v = (y - 1.808) / 0.112;
    if (v < 0.17 || v > 0.85) { const t = (v < 0.17 ? v / 0.17 : (v - 0.85) / 0.17) * 3; return t < 1 ? '#6b3f22' : t < 2 ? '#e8d9b4' : '#c4622a'; }
    const u = (Math.atan2(x, z) / TAU) * 16;
    const i = Math.round(u);
    const d = Math.abs(u - i) * 2 + Math.abs(v - 0.51) / 0.34;
    if (d < 0.28) return '#f0e4c4';
    if (d < 0.62) return i % 2 ? '#2f7a55' : '#c4622a';
    if (d < 0.86) return '#6b3f22';
    return null;
  };
  c.group([0, 1.81, 0], [-0.05, 0, 0], () => c.group([0, -1.804, 0], null, () => c.loft(F, '#efe3c6', { to: '#f8f0dc', seg: 20, base: null, name: 'koofiyad', holy: true, care: 1.6, fine: 1.8, hard: [2], paint, fold: grooves(150, 0.0006) })));
}
