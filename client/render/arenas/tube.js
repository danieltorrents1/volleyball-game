// Mind the Gap: Charging Cross station, N1. Two platforms under one tiled vault, a pit between them, and a train
// that does not stop.
import { Batch, INK, THREE, blend, shade } from '../kit.js';
import { smooth } from '../../../shared/constants.js';
import { nextTrain } from '../../../shared/maps.js';
import { Boards } from './tube-board.js';
import { PICTURES } from './tube-posters.js';
import { BAY, Cladding, GROUND, WALL, cut, groundTiles, wallTiles } from './tube-tiles.js';
import { Halos, Paint, face, haloMaterial, vanish } from './tube-tools.js';
import { MOUTH, Train } from './tube-train.js';

const VOID = '#17111c'; // what lies beyond the walls: London clay, unlit
const GREEN = '#1f5a4c';
const IRON = '#23504a';
const OXBLOOD = '#7d1f2a';
const CREAM = '#f1e2bf';
const GOLD = '#d9ab4c';
const WOOD = '#8a5a33';

// The section of the station. The vault springs from the walls at SPRING and climbs RISE more to its crown.
const SIDE = 7.2;
const END = 13;
const SPRING = 2.9;
const RISE = 3.5;
const PIT = -1.1;
const RIBS = [-12.6, -8.4, -4.2, 0, 4.2, 8.4, 12.6];
const LAMPS = [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5].flatMap((x) => [[x, 3.5, -4.5], [x, 3.5, 4.5]]);

/** Point of the vault at angle a: 0 is the foot of the south side, half a turn the foot of the north. */
const vault = (a) => [SPRING + Math.sin(a) * RISE, Math.cos(a) * SIDE];
const vaultTop = (z) => SPRING + RISE * Math.sqrt(Math.max(0, 1 - (z / SIDE) ** 2));

/** Lamplight at a point of a surface facing n, baked into the tiles: warm near the lamps, dim in the corners. */
function lamplight(x, y, z, n) {
  let k = 0;
  for (const l of LAMPS) {
    const dx = l[0] - x;
    const dy = l[1] - y;
    const dz = l[2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const facing = (dx * n[0] + dy * n[1] + dz * n[2]) / Math.sqrt(d2);
    k += Math.max(0, 0.3 + 0.7 * facing) / (1 + d2 / 4.5);
  }
  let dim = 1;
  if (n[1] > 0.5) dim = y < -0.5 ? 0.95 : 1 - 0.22 * smooth((Math.abs(z) - 6.2) / 1);
  else if (y < 0) dim = 0.8;
  else if (y < 0.5) dim = 0.82 + 0.36 * y;
  return [(0.6 + 0.62 * k) * dim, (0.58 + 0.57 * k) * dim, (0.64 + 0.42 * k) * dim];
}

// ------------------------------------------------------------------------------------------------
// Tiles

/** Platforms and pit. The words along the edges face the people standing behind them. */
function ground() {
  const c = new Cladding(lamplight);
  const up = [0, 1, 0];
  for (const s of [1, -1]) {
    c.run([0, s * 2.85], [0, s * 1.7], up, up, GROUND.edge, { way: s, shift: 0.5 });
    for (let i = 0; i < 4; i++) {
      const z = 2.85 + i * GROUND.paving.metres;
      c.run([0, s * z], [0, s * (z + GROUND.paving.metres)], up, up, GROUND.paving, { shift: (i % 2) / 6 });
    }
    c.run([PIT - 0.05, s * 1.7], [0, s * 1.7], [0, 0, -s], [0, 0, -s], GROUND.brick, { way: -s });
  }
  // The stones lie a hand lower than people stand, so that feet, sleepers and pick-ups all meet at PIT.
  for (let i = 0; i < 4; i++) c.run([PIT - 0.05, 1.7 - i * 0.85], [PIT - 0.05, 0.85 - i * 0.85], up, up, GROUND.ballast, { shift: i * 0.37 });
  return c;
}

/** Back wall and its half of the vault, for the north side (z = -7.2). The south side is the same, turned round. */
function wall() {
  const c = new Cladding(lamplight);
  const out = [0, 0, 1];
  const course = (y0, y1, band) => c.run([y0, -SIDE], [y1, -SIDE], out, out, band);
  course(0, 0.9, WALL.oxblood);
  course(0.9, 1.24, WALL.border);
  course(1.24, 2.44, WALL.cream);
  course(2.44, 2.7, { v0: WALL.cream.v0, v1: WALL.cream.v0 + (WALL.cream.v1 - WALL.cream.v0) * 0.25 });
  course(2.7, SPRING, WALL.cornice);
  const steps = 8;
  const inward = (a) => {
    const n = [-Math.sin(a) / RISE, -Math.cos(a) / SIDE];
    const l = Math.hypot(...n);
    return [0, n[0] / l, n[1] / l];
  };
  // Equal lengths of arc, near enough, so that the courses of tiles stay the same height all the way up.
  const angles = Array.from({ length: steps + 1 }, (_, i) => Math.PI - (Math.PI / 2) * (i / steps) ** 0.86);
  for (let i = 0; i < steps; i++) c.run(vault(angles[i]), vault(angles[i + 1]), inward(angles[i]), inward(angles[i + 1]), WALL.cream, { shift: i * 0.21 });
  for (const x of RIBS) rib(c, x, angles, inward);
  return c;
}

/** One rib: a pilaster up the wall that carries on over the vault to the crown. */
function rib(c, x, angles, inward) {
  const w = WALL.rib.metres / 2;
  const deep = 0.1;
  const line = [[0, -SIDE, [0, 0, 1]], [1.2, -SIDE, [0, 0, 1]], [SPRING, -SIDE, [0, 0, 1]]];
  for (const a of angles.slice(1)) line.push([...vault(a), inward(a)]);
  let u = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [p, q] = [line[i], line[i + 1]];
    const v = u + Math.hypot(q[0] - p[0], q[1] - p[1]) / BAY;
    const lift = (o) => [o[0] + o[2][1] * deep, o[1] + o[2][2] * deep];
    const [pl, ql] = [lift(p), lift(q)];
    c.poly([[x - w, ...pl], [x + w, ...pl], [x + w, ...ql], [x - w, ...ql]], p[2], [[u, WALL.rib.v0], [u, WALL.rib.v1], [v, WALL.rib.v1], [v, WALL.rib.v0]]);
    for (const s of [1, -1]) {
      const rim = WALL.rib.v0 + 0.004;
      c.poly([[x + s * w, ...p.slice(0, 2)], [x + s * w, ...pl], [x + s * w, ...ql], [x + s * w, ...q.slice(0, 2)]], [s, 0, 0], [[u, rim], [u, rim], [v, rim], [v, rim]]);
    }
    u = v;
  }
}

/** The end wall at x = 13, cut round the vault above and the tunnel mouth in the middle. */
function endWall() {
  const c = new Cladding(lamplight);
  const courses = [[0, 0.9, WALL.oxblood], [0.9, 1.24, WALL.border], [1.24, 2.44, WALL.cream], [2.44, 3.64, WALL.cream], [3.64, 4.84, WALL.cream], [4.84, 6.04, WALL.cream], [6.04, 7.24, WALL.cream]];
  const n = 24;
  const hole = MOUTH.r + 0.2;
  for (let i = 0; i < n; i++) {
    const z0 = -SIDE + (i * 2 * SIDE) / n;
    const z1 = z0 + (2 * SIDE) / n;
    const lines = [slope(z0, vaultTop(z0), z1, vaultTop(z1), 1)];
    const mouth = (z) => MOUTH.y + Math.sqrt(Math.max(0, hole * hole - z * z));
    if (Math.min(Math.abs(z0), Math.abs(z1)) < hole - 0.05) lines.push(slope(z0, mouth(z0), z1, mouth(z1), -1));
    for (const [y0, y1, band] of courses) {
      let poly = [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
      for (const l of lines) poly = cut(poly, l);
      const uv = poly.map(([z, y]) => [z / BAY, band.v0 + ((band.v1 - band.v0) * (y - y0)) / (y1 - y0)]);
      c.poly(poly.map(([z, y]) => [END, y, z]), [-1, 0, 0], uv);
    }
  }
  return c;
}
/** The line through two points as [a, b, c] for `cut`: side 1 keeps what is below it, -1 what is above. */
const slope = (z0, y0, z1, y1, side) => {
  const k = (y1 - y0) / (z1 - z0);
  return [-k * side, side, (y0 - k * z0) * side];
};

/** Everything outside the walls, seen only when one of them is open: flat darkness with the station's outline cut out. */
function clay() {
  const b = new Batch();
  const quad = (...p) => face(b, p, VOID);
  for (const s of [1, -1]) quad([-30, -0.02, s > 0 ? 24 : -SIDE], [30, -0.02, s > 0 ? 24 : -SIDE], [30, -0.02, s > 0 ? SIDE : -24], [-30, -0.02, s > 0 ? SIDE : -24]);
  return b;
}
function clayBehindEnd() {
  const b = new Batch();
  const x = END + 0.02;
  const quad = (z0, a0, b0, z1, a1, b1) => face(b, [[x, a0, z0], [x, a1, z1], [x, b1, z1], [x, b0, z0]].reverse(), VOID);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const z0 = -SIDE + (i * 2 * SIDE) / n;
    const z1 = z0 + (2 * SIDE) / n;
    quad(z0, vaultTop(z0), 14, z1, vaultTop(z1), 14);
  }
  quad(-26, -4, 14, -SIDE, -4, 14);
  quad(SIDE, -4, 14, 26, -4, 14);
  quad(-SIDE, -4, 0, -1.7, -4, 0);
  quad(1.7, -4, 0, SIDE, -4, 0);
  return b;
}

// ------------------------------------------------------------------------------------------------
// Fittings

/** A picture frame flat on a wall that faces +z at z = 0. The picture itself sits 5 cm out. */
function frame(b, x, y, w, h, color) {
  b.box(w + 0.2, h + 0.2, 0.05, color, { p: [x, y, 0.025], bevel: 0.02 });
  b.box(w + 0.06, h + 0.06, 0.02, shade(color, 0.55), { p: [x, y, 0.04], bevel: 0, ink: false });
}

/** The station's nameplate: a bowler hat, because somebody else already has the circle. */
function hat(b, x, y) {
  const half = [[1.0, 0.13], [0.99, 0.5], [0.9, 0.78], [0.7, 0.97], [0.4, 1.07], [0, 1.1]];
  const crown = [...half, ...half.slice(0, -1).reverse().map(([a, c]) => [-a, c])];
  const brim = [[-0.95, 0], [0.95, 0], [1.2, 0.05], [1.36, 0.2], [1.3, 0.25], [1.12, 0.17], [0.9, 0.14], [-0.9, 0.14], [-1.12, 0.17], [-1.3, 0.25], [-1.36, 0.2], [-1.2, 0.05]];
  b.slab(crown, 0.07, '#1d4f45', { p: [x, y, 0.04], bevel: 0.018, to: '#2c7463' });
  b.slab(brim, 0.11, '#163f38', { p: [x, y, 0.06], bevel: 0.02 });
  b.slab([[-0.76, 0.62], [-0.6, 0.86], [-0.34, 0.97], [-0.4, 0.88], [-0.56, 0.78], [-0.66, 0.6]], 0.01, '#58a08b', { p: [x, y, 0.082], ink: false });
}

function bench(b, x) {
  const top = 0.48;
  for (let i = 0; i < 4; i++) b.box(2.38, 0.05, 0.128, i % 2 ? WOOD : shade(WOOD, 0.92), { p: [x, top - 0.025, 0.17 + i * 0.148], bevel: 0.012 });
  for (const [y, z] of [[0.74, 0.1], [0.92, 0.07]]) b.box(2.38, 0.13, 0.035, WOOD, { p: [x, y, z], r: [-0.12, 0, 0], bevel: 0.01 });
  // Cast iron ends with a flourish nobody has ever noticed.
  for (const dx of [-1.02, 0, 1.02]) {
    b.box(0.06, 0.07, 0.56, IRON, { p: [x + dx, top - 0.085, 0.4] });
    b.box(0.06, top - 0.1, 0.07, IRON, { p: [x + dx, (top - 0.1) / 2, 0.6], to: shade(IRON, 1.12) });
    b.box(0.06, 0.95, 0.06, IRON, { p: [x + dx, 0.5, 0.09], r: [-0.06, 0, 0] });
    b.torus(0.13, 0.022, IRON, { p: [x + dx, 0.24, 0.42], r: [0, Math.PI / 2, 0], seg: 14, tseg: 5 });
    b.box(0.09, 0.04, 0.16, IRON, { p: [x + dx, 0.02, 0.6] });
  }
}

/** The chocolate machine: 1.1 wide, 1.95 tall, 0.75 deep, and you can stand on it. */
function machine(b) {
  b.box(1.1, 0.14, 0.75, '#17322d', { p: [0, 0.07, 0.375], bevel: 0.02 });
  b.box(1.04, 1.72, 0.68, '#1d4f45', { p: [0, 0.96, 0.35], bevel: 0.04, to: '#2b6e60' });
  b.box(1.1, 0.13, 0.75, GOLD, { p: [0, 1.885, 0.375], bevel: 0.03 });
  b.box(1.08, 0.05, 0.73, OXBLOOD, { p: [0, 1.79, 0.37], bevel: 0.015 });
  for (const s of [1, -1]) {
    b.cyl(0.045, 0.045, 1.6, GOLD, { p: [s * 0.5, 0.96, 0.69], seg: 8 });
    b.ball(0.065, GOLD, { p: [s * 0.5, 0.18, 0.69], seg: 8 });
    // Vents, and a wire that should not be there.
    for (let i = 0; i < 4; i++) b.box(0.012, 0.04, 0.4, '#143a33', { p: [s * 0.523, 0.5 + i * 0.1, 0.34], bevel: 0, ink: false });
  }
  for (let i = 0; i < 4; i++) b.cyl(0.035, 0.035, 0.06, GOLD, { p: [-0.33 + i * 0.22, 0.655, 0.72], r: [Math.PI / 2, 0, 0], seg: 8 });
}

/** The locked archway to the lifts. */
function gateway(b, x) {
  const arch = (w, spring) => {
    const pts = [[-w, 0], [-w, spring]];
    for (let i = 1; i < 10; i++) pts.push([-Math.cos((i / 10) * Math.PI) * w, spring + Math.sin((i / 10) * Math.PI) * w]);
    return [...pts, [w, spring], [w, 0]];
  };
  b.slab(arch(1.08, 1.3), 0.1, OXBLOOD, { p: [x, 0, 0.05], holes: [arch(0.78, 1.3).reverse()], bevel: 0.02, to: '#9a3540' });
  b.box(0.26, 0.34, 0.16, CREAM, { p: [x, 2.22, 0.09], bevel: 0.03 });
  b.box(1.66, 0.46, 0.16, '#141d2c', { p: [x, 2.66, 0.1], bevel: 0.03 });
  for (const s of [1, -1]) b.box(0.3, 0.1, 0.14, shade(OXBLOOD, 0.8), { p: [x + s * 0.93, 0.05, 0.08] });
}

function buckets(b, x) {
  b.box(1.0, 0.09, 0.05, WOOD, { p: [x, 2.1, 0.03] });
  for (let i = 0; i < 3; i++) {
    const at = x - 0.33 + i * 0.33;
    b.torus(0.1, 0.012, '#8f8a80', { p: [at, 1.99, 0.13], r: [0.35, 0, 0], seg: 12, tseg: 4, arc: Math.PI, ink: false });
    b.cyl(0.125, 0.09, 0.24, '#cf2f31', { p: [at, 1.86, 0.13], seg: 12, to: '#e2514c' });
    b.cyl(0.108, 0.108, 0.012, '#5b2328', { p: [at, 1.982, 0.13], seg: 12, ink: false });
    b.box(0.13, 0.07, 0.01, CREAM, { p: [at, 1.86, 0.248], bevel: 0, ink: false });
  }
}

/** Everything fixed to one back wall, which faces +z at z = 0. */
function wallFittings() {
  const b = new Batch();
  b.box(26, 0.14, 0.05, '#1a2f2b', { p: [0, 0.07, 0.025], bevel: 0.015 });
  b.box(26, 0.07, 0.09, shade(GREEN, 1.08), { p: [0, 1.24, 0.045], bevel: 0.03 });
  b.box(26, 0.12, 0.16, OXBLOOD, { p: [0, SPRING, 0.08], bevel: 0.04, to: '#a23a45' });
  // Cables: strung on brackets, sagging where they are bored.
  [[3.06, '#2f2b35', 0.04], [3.16, '#8c2f35', 0.03], [3.25, '#47666a', 0.035]].forEach(([y, color, r], i) => {
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push([-13 + (k * 26) / 24, y - (k % 2 ? 0.045 + 0.02 * ((k * 7 + i) % 3) : 0), 0.13 + (y - SPRING) * 0.16]);
    b.pipe(pts, r, color, { seg: 48, sides: 5 });
  });
  for (let k = 0; k <= 12; k++) b.box(0.05, 0.34, 0.1, '#4a4550', { p: [-13 + (k * 26) / 12, 3.13, 0.11], r: [0.16, 0, 0], ink: false });
  for (const [x, y, w, h, color] of FRAMES) frame(b, x, y, w, h, color);
  hat(b, -6.2, 1.5);
  bench(b, -6.2);
  bench(b, 6.2);
  b.group([0, 0, 0], null, () => machine(b));
  gateway(b, -10.5);
  buckets(b, 11.35);
  return b;
}
const FRAMES = [
  [-2.35, 1.99, 2.5, 1.34, '#2a5a4e'],
  [1.4, 1.99, 0.9, 1.35, '#8a5a33'],
  [2.85, 1.99, 0.9, 1.35, '#8a5a33'],
  [6.3, 1.99, 2.5, 1.34, '#2a5a4e'],
  [9.6, 1.99, 0.9, 1.35, '#8a5a33'],
];

/** Tunnel portal, clock and frames of the end wall at x = 13, which faces -x. */
function endFittings() {
  const b = new Batch();
  const { y, r } = MOUTH;
  const n = 13;
  const sector = (a0, a1, r0, r1) => {
    const pts = [];
    for (let i = 0; i <= 3; i++) pts.push([Math.cos(a0 + ((a1 - a0) * i) / 3) * r1, Math.sin(a0 + ((a1 - a0) * i) / 3) * r1]);
    for (let i = 3; i >= 0; i--) pts.push([Math.cos(a0 + ((a1 - a0) * i) / 3) * r0, Math.sin(a0 + ((a1 - a0) * i) / 3) * r0]);
    return pts;
  };
  b.group([END, y, 0], [0, -Math.PI / 2, 0], () => {
    for (let i = 0; i < n; i++) {
      const key = i === (n - 1) / 2;
      const a0 = (i / n) * Math.PI + 0.012;
      const a1 = ((i + 1) / n) * Math.PI - 0.012;
      b.slab(sector(a0, a1, r - 0.02, r + (key ? 0.72 : 0.55)), key ? 0.42 : 0.3, i % 2 ? CREAM : '#8a2832', { bevel: 0.03, p: [0, 0, 0.02] });
    }
    for (const s of [1, -1]) {
      for (const k of [0, 1]) b.box(0.55, 0.46, 0.3, k ? CREAM : '#8a2832', { p: [s * (r + 0.255), -y + 0.23 + k * 0.475, 0.02], bevel: 0.03 });
    }
    b.ball(0.13, GOLD, { p: [0, r + 0.36, 0.22], s: [1, 1, 0.4], seg: 10 });
  });
  b.group([END, 0, 0], [0, -Math.PI / 2, 0], () => {
    for (const s of [1, -1]) {
      b.box(SIDE - r - 0.55, 0.14, 0.05, '#1a2f2b', { p: [s * (SIDE + r + 0.55) / 2, 0.07, 0.025], bevel: 0.015 });
      b.box(SIDE - r - 0.55, 0.07, 0.09, shade(GREEN, 1.08), { p: [s * (SIDE + r + 0.55) / 2, 1.24, 0.045], bevel: 0.03 });
      frame(b, s * 4.75, 2.02, 2.5, 1.34, '#2a5a4e');
    }
    // The big indicator hangs over the mouth in a case of its own, with the clock on top.
    b.box(3.76, 0.94, 0.26, '#22242e', { p: [0, 3.78, 0.15], bevel: 0.06 });
    b.box(3.96, 0.09, 0.32, GOLD, { p: [0, 4.27, 0.17], bevel: 0.03 });
    b.cyl(0.62, 0.62, 0.2, '#1d4f45', { p: [0, 4.98, 0.12], r: [Math.PI / 2, 0, 0], seg: 28 });
    b.torus(0.57, 0.05, GOLD, { p: [0, 4.98, 0.22], seg: 28, tseg: 6 });
    for (const s of [1, -1]) b.slab([[0, 0], [0.62, 0], [0.5, 0.12], [0.2, 0.22], [0.1, 0.5], [0, 0.6]], 0.1, '#1d4f45', { p: [s * 0.55, 4.3, 0.12], s: [s, 1, 1], bevel: 0.015 });
  });
  return b;
}

/** Lamps and boards that hang from the vault: free-standing, so they stay when a wall is opened. */
function hangings(b) {
  for (const [x, y, z] of LAMPS) {
    const top = vaultTop(z);
    b.cyl(0.02, 0.02, top - y - 0.2, INK, { p: [x, (top + y + 0.2) / 2, z], seg: 5, ink: false });
    b.cyl(0.1, 0.44, 0.24, '#1d4f45', { p: [x, y + 0.2, z], seg: 16, to: '#2f7565' });
    b.cyl(0.4, 0.4, 0.02, '#fff0c0', { p: [x, y + 0.085, z], seg: 16, glow: 1.1, ink: false });
    b.ball(0.17, '#fff4cf', { p: [x, y + 0.02, z], seg: 12, glow: 1.35 });
  }
  for (const s of [1, -1]) {
    b.box(0.2, 0.62, 2.62, '#22242e', { p: [s * HANG[0], HANG[1], s * HANG[2]], bevel: 0.05 });
    for (const dz of [-0.9, 0.9]) {
      const z = s * HANG[2] + dz;
      b.cyl(0.025, 0.025, vaultTop(z) - HANG[1], INK, { p: [s * HANG[0], (vaultTop(z) + HANG[1]) / 2, z], seg: 5, ink: false });
    }
  }
}
const HANG = [0, 3.1, 4.35]; // the double-sided board over each platform

const COLUMN = [4.2, 4.5]; // either side of the middle, along and across
const ELBOW = 1.35; // metres: a column this near the camera would be all anybody saw

/** Four of them, apart, so that the one the camera is leaning on can step out of the way. */
function columns(kit) {
  const b = new Batch();
  column(b, 0, COLUMN[1]);
  const first = kit.mesh(b, { ink: 0.018 });
  const group = new THREE.Group();
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const x = sx * COLUMN[0];
      const z = sz * COLUMN[1];
      const m = first.clone();
      m.position.x = x;
      m.rotation.y = sz > 0 ? 0 : Math.PI;
      vanish(m, (cx, cy, cz) => Math.hypot(cx - x, cz - z) < ELBOW);
      group.add(m);
    }
  }
  return group;
}
function column(b, x, z) {
  const dark = shade(IRON, 0.75);
  b.box(0.5, 0.16, 0.5, dark, { p: [x, 0.08, z], bevel: 0.02 });
  b.cyl(0.2, 0.24, 0.14, IRON, { p: [x, 0.23, z], seg: 12 });
  b.cyl(0.165, 0.18, 0.9, IRON, { p: [x, 0.75, z], seg: 10, flat: true, to: shade(IRON, 1.1) });
  b.cyl(0.21, 0.21, 0.07, GOLD, { p: [x, 1.22, z], seg: 12 });
  b.cyl(0.14, 0.16, 2.1, IRON, { p: [x, 2.3, z], seg: 10, flat: true, to: shade(IRON, 1.14) });
  b.cyl(0.18, 0.18, 0.06, GOLD, { p: [x, 3.36, z], seg: 12 });
  b.cyl(0.25, 0.15, 0.26, IRON, { p: [x, 3.52, z], seg: 10, flat: true });
  b.box(0.5, 0.1, 0.5, dark, { p: [x, 3.7, z], bevel: 0.02 });
  b.box(0.26, vaultTop(z) - 3.7, 0.26, IRON, { p: [x, (vaultTop(z) + 3.7) / 2, z] });
  // Fretted brackets reach out along the platform, one bay's worth of showing off.
  const fret = [[0.1, 0], [0.24, 0], [0.34, 0.5], [0.62, 0.86], [1.15, 1.08], [1.15, 1.22], [0.1, 1.22]];
  const hole = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => [cx + Math.cos(-(i / 10) * 6.283) * r, cy + Math.sin(-(i / 10) * 6.283) * r]);
  for (const s of [1, -1]) {
    b.slab(fret, 0.07, IRON, { p: [x, 3.85, z], s: [s, 1, 1], holes: [hole(0.36, 0.9, 0.17), hole(0.72, 1.07, 0.075)] });
  }
}

function track() {
  const b = new Batch();
  for (let i = 0; i < 38; i++) {
    const x = -13 + 0.35 + i * 0.7;
    // Nobody lays sleepers straight in the dark.
    b.box(0.26, 0.1, 2.36, i % 3 ? '#6b5244' : '#75604f', { p: [x, PIT - 0.045, 0.02 * ((i * 5) % 3) - 0.02], r: [0, 0.02 * (((i * 7) % 5) - 2), 0], bevel: 0.02 });
  }
  for (const s of [1, -1]) {
    b.box(26.4, 0.09, 0.075, '#59535c', { p: [0, PIT + 0.055, s * 0.72], bevel: 0 });
    b.box(26.4, 0.012, 0.055, '#dfe4ec', { p: [0, PIT + 0.104, s * 0.72], bevel: 0, ink: false });
    b.box(26.2, 0.1, 0.1, '#eadfc8', { p: [0, -0.045, s * 1.69], bevel: 0.03 });
  }
  // The live rail, on china pots, with a stripe for the hard of thinking.
  b.box(26.4, 0.1, 0.09, '#8f949e', { p: [0, PIT + 0.17, 1.3], bevel: 0.015 });
  for (let i = 0; i < 13; i++) b.cyl(0.05, 0.075, 0.14, '#f4eee0', { p: [-12.3 + i * 2.05, PIT + 0.06, 1.3], seg: 8 });
  for (let i = 0; i < 26; i++) b.box(0.3, 0.012, 0.1, '#ffc928', { p: [-12.5 + i, PIT + 0.226, 1.3], bevel: 0, ink: false });
  // The mouse's front door.
  b.slab([[-0.14, 0], [-0.14, 0.16], [-0.1, 0.25], [0, 0.29], [0.1, 0.25], [0.14, 0.16], [0.14, 0]], 0.03, '#d9ab4c', { p: [HOLE, PIT, 1.69], ink: false });
  b.slab([[-0.1, 0], [-0.1, 0.15], [-0.06, 0.21], [0, 0.23], [0.06, 0.21], [0.1, 0.15], [0.1, 0]], 0.04, '#120d14', { p: [HOLE, PIT, 1.685], ink: false });
  return b;
}
const HOLE = 3.1;

function halos() {
  const h = new Halos();
  for (const p of LAMPS) h.lamp(p, 1.25, '#ffcf87', 0.68);
  return h;
}

// ------------------------------------------------------------------------------------------------
// The mouse

const HURRY = 1.8; // seconds before the train at which even a mouse has seen enough

function mouse(kit) {
  const b = new Batch();
  b.ball(0.07, '#8f8691', { s: [0.8, 0.8, 1.35], seg: 10 });
  b.ball(0.045, '#a39aa5', { p: [0, 0.02, 0.1], s: [0.9, 0.9, 1.2], seg: 8 });
  b.ball(0.012, '#ff8fa0', { p: [0, 0.02, 0.158], seg: 6, ink: false });
  for (const s of [1, -1]) {
    b.ball(0.034, '#e7a3ac', { p: [s * 0.038, 0.062, 0.075], s: [1, 1, 0.4], seg: 8 });
    b.ball(0.009, INK, { p: [s * 0.03, 0.035, 0.135], seg: 6, ink: false });
  }
  b.pipe([[0, 0, -0.08], [0.02, 0.02, -0.15], [-0.02, 0.05, -0.21], [0.01, 0.09, -0.26]], 0.009, '#e7a3ac', { seg: 8, sides: 5, ink: false });
  const mesh = kit.mesh(b, { ink: 0.008, cast: false });
  mesh.scale.setScalar(1.5);
  return mesh;
}

// Its rounds, as [second, x]: dashes with long thoughts in between. It ends where it began, at its door.
const ROUNDS = [[0, HOLE], [1.2, HOLE - 2], [3, HOLE - 2], [3.8, HOLE - 3.6], [6, HOLE - 3.6], [7.4, HOLE + 1.2], [9.4, HOLE + 1.2], [10.2, HOLE + 3], [12.5, HOLE + 3], [14, HOLE], [16, HOLE]];

function scurry(mesh, time, until) {
  if (until < HURRY) {
    mesh.visible = false;
    return;
  }
  const s = time % 16;
  let i = 0;
  while (ROUNDS[i + 1][0] <= s) i++;
  const [t0, x0] = ROUNDS[i];
  const [t1, x1] = ROUNDS[i + 1];
  const run = x1 !== x0;
  mesh.visible = true;
  mesh.position.set(x0 + ((x1 - x0) * (s - t0)) / (t1 - t0), PIT + 0.08 + (run ? Math.abs(Math.sin(s * 26)) * 0.03 : 0), 1.02);
  mesh.rotation.set(run ? 0 : -0.35 * Math.max(0, Math.sin(s * 3)), run ? Math.sign(x1 - x0) * (Math.PI / 2) : 2.4 + Math.sin(s * 1.7) * 0.6, 0);
}

// ------------------------------------------------------------------------------------------------

/** Puts the hands of both clocks at the time the train is due, more or less. */
function hands() {
  const b = new Batch();
  for (const s of [1, -1]) {
    b.group([s * (END - 0.245), 4.98, 0], [0, (-s * Math.PI) / 2, 0], () => {
      b.box(0.05, 0.42, 0.012, INK, { p: [Math.sin(0.35) * -0.17, Math.cos(0.35) * 0.17, 0], r: [0, 0, 0.35], bevel: 0, ink: false });
      b.box(0.065, 0.3, 0.012, INK, { p: [Math.sin(1.25) * 0.11, Math.cos(1.25) * 0.11, 0], r: [0, 0, -1.25], bevel: 0, ink: false });
      b.cyl(0.04, 0.04, 0.03, '#c22f31', { r: [Math.PI / 2, 0, 0], seg: 10, ink: false });
    });
  }
  return b;
}

export function build(kit) {
  const group = new THREE.Group();
  const paint = new Paint(1024, 150);
  for (const [name, [w, h, draw, density]] of Object.entries(PICTURES)) paint.add(w, h, draw, { name, density });
  paint.geometry(); // painted, but not hung anywhere yet
  const picture = (name, o, scale = 1) => paint.add(PICTURES[name][0] * scale, PICTURES[name][1] * scale, null, { name, ...o });
  const flat = (b, o) => {
    const m = kit.mesh(b, { fixed: true, cast: false, ...o });
    return m;
  };

  group.add(ground().mesh(kit, groundTiles()));
  const still = track();
  hangings(still);
  group.add(flat(still));
  group.add(columns(kit));
  group.add(new THREE.Mesh(kit.geometry(clay()), new THREE.MeshBasicMaterial({ color: VOID })));

  const tiles = wallTiles();
  const wallMesh = wall().mesh(kit, tiles);
  const fittings = kit.mesh(wallFittings(), { fixed: true });
  fittings.position.z = -SIDE;
  fittings.updateMatrix();
  const hang = [
    [['glue', -2.35, 1.99], ['tea', 1.4, 1.99], ['lost', 2.85, 1.99], ['seaside', 6.3, 1.99], ['lawyers', 9.6, 1.99]],
    [['seaside', -2.35, 1.99], ['cereal', 1.4, 1.99], ['musical', 2.85, 1.99], ['glue', 6.3, 1.99], ['gravy', 9.6, 1.99]],
  ];
  const sides = [-1, 1].map((s, i) => {
    const g = new THREE.Group();
    g.rotation.y = s < 0 ? 0 : Math.PI;
    for (const [name, x, y] of hang[i]) picture(name, { p: [x, y, -SIDE + 0.056] }, 0.9);
    picture('name', { p: [-6.2, 1.82, -SIDE + 0.09] }, 0.93);
    picture('machine', { p: [0, 0.95, -SIDE + 0.695] }, 0.96);
    picture('gate', { p: [-10.5, 1.06, -SIDE + 0.03] }, 0.92);
    picture('wayOut', { p: [-10.5, 2.66, -SIDE + 0.185], glow: 0.9 });
    picture('duel', { p: [11.35, 1.55, -SIDE + 0.03] }, 0.9);
    g.add(new THREE.Mesh(wallMesh.geometry, wallMesh.material), new THREE.Mesh(fittings.geometry, fittings.material), paint.mesh(kit));
    g.children[1].position.z = -SIDE;
    g.children[1].add(new THREE.Mesh(fittings.children[0].geometry, fittings.children[0].material));
    g.children[0].receiveShadow = g.children[1].receiveShadow = true;
    group.add(g);
    return { group: g, n: [0, 0, s], d: SIDE };
  });

  const endMesh = endWall().mesh(kit, tiles);
  const endBits = flat(endFittings());
  const behind = kit.geometry(clayBehindEnd());
  const train = new Train(kit, paint, picture);
  const ends = train.ends.map(({ side, bore, spill }) => {
    const g = new THREE.Group();
    const turned = new THREE.Group();
    turned.rotation.y = side > 0 ? 0 : Math.PI;
    const facing = [0, -Math.PI / 2, 0];
    picture(side > 0 ? 'glue' : 'seaside', { p: [END - 0.056, 2.02, -4.75], r: facing }, 0.9);
    picture(side > 0 ? 'seaside' : 'glue', { p: [END - 0.056, 2.02, 4.75], r: facing }, 0.9);
    picture('clock', { p: [END - 0.235, 4.98, 0], r: facing, glow: 0.6 }, 1.1);
    picture('stop', { p: [END - 0.03, 1.75, 2.85], r: facing }, 0.85);
    picture('live', { p: [END - 0.03, 1.75, -2.85], r: facing }, 0.85);
    turned.add(new THREE.Mesh(endMesh.geometry, endMesh.material), new THREE.Mesh(endBits.geometry, endBits.material), new THREE.Mesh(endBits.children[0].geometry, endBits.children[0].material));
    turned.add(paint.mesh(kit), new THREE.Mesh(behind, new THREE.MeshBasicMaterial({ color: VOID })));
    g.add(turned, bore, spill);
    group.add(g);
    return { group: g, n: [side, 0, 0], d: END };
  });
  group.add(train.group, train.lamps);

  const boards = new Boards(kit, [
    [[END - 0.285, 3.78, 0], [0, 0, 1], 0.7],
    [[-END + 0.285, 3.78, 0], [0, 0, -1], 0.7],
    ...[1, -1].flatMap((s) => [1, -1].map((k) => [[s * HANG[0] + k * 0.105, HANG[1], s * HANG[2]], [0, 0, -k], 0.48])),
  ]);
  group.add(boards.mesh, flat(hands()));
  const glow = halos().mesh(haloMaterial());
  group.add(glow);
  const pest = mouse(kit);
  group.add(pest);

  return {
    group,
    light: {
      sun: { color: '#fff1d6', power: 1.75, from: [2.6, 9, 3.6] },
      sky: { top: '#fff0dc', ground: '#b9a4a8', power: 2.1 },
      fog: { color: '#6d5a58', near: 9, far: 46 },
      background: VOID,
    },
    sides: [...sides, ...ends],
    update(t, dt, view) {
      const time = view ? view.time : t;
      train.update(t, time);
      boards.update(t, time);
      scurry(pest, time, nextTrain(t).in);
    },
  };
}
