// What stands about between the houses: the Cage with its steps and lights, lock-ups, planters, benches, bins, a skip.
// Everything exactly as large as its box in shared/town.js.
import { CAGE } from '../../../shared/town.js';
import { seeded, shade } from '../kit.js';
import { gnome } from './town-homes-row.js';
import { BRICK, FLAT_UP, HALF_PI, MADE_OF, TONE, bin, block, bud, bush, footDark, lump, planter, strut, through } from './town-homes-tools.js';
import { leafMesh, tree } from './trees.js';

const COLD = [0.84, 0.93, 1];
const { x0, x1, z0, z1, high, gap, steps, corners } = CAGE;
const MASTS = [[x0 - 0.5, z0 - 0.5], [x1 + 0.5, z0 - 0.5], [x0 - 0.5, z1 + 0.5], [x1 + 0.5, z1 + 0.5]];
const MIDDLE = [(x0 + x1) / 2, (z0 + z1) / 2];

export const yardLamps = () => [
  ...MASTS.map(([x, z]) => ({ p: [x + (MIDDLE[0] - x) * 0.3, 6.2, z + (MIDDLE[1] - z) * 0.3], c: COLD, k: 7, reach: 3.3 })),
  { p: [-20, 2.9, 24.2], c: [1, 0.74, 0.44], k: 1.4, reach: 2 }, { p: [-23.8, 2.9, 28], c: [1, 0.74, 0.44], k: 1.2, reach: 2 },
];

/** One side of the cage: from a to b on the ground, which end has a gate, and a goal in the middle if there is one. */
function fence(f, a, b, gate, goal) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const [s, e] = gate === 'end' ? [0, L - gap] : gate === 'start' ? [gap, L] : [0, L];
  f.group([a[0], 0, a[1]], [0, yaw, 0], () => {
    through(f, (g) => {
      g.group([s, 0.06, 0.012], null, () => g.tiled('link', e - s, high - 0.1, { cell: 1.2 }));
      g.group([e, 0.06, -0.012], [0, Math.PI, 0], () => g.tiled('link', e - s, high - 0.1, { cell: 1.2 }));
    });
    const n = Math.round((e - s) / 2);
    for (let i = 0; i <= n; i++) f.box(0.08, high + 0.05, 0.08, '#1f4a44', { mat: 'paint', p: [s + ((e - s) * i) / n, high / 2, 0], bevel: 0 });
    for (const y of [0.06, 1.12, high]) f.box(L - (y < 2 ? L - (e - s) : 0), 0.06, 0.07, '#2f6a60', { mat: 'paint', p: [y < 2 ? (s + e) / 2 : L / 2, y, 0], bevel: 0 });
    if (gate) {
      const x = gate === 'end' ? L : 0;
      f.box(0.1, high + 0.05, 0.1, '#f0b32c', { mat: 'paint', p: [x, high / 2, 0], bevel: 0 });
      f.box(0.1, high + 0.05, 0.1, '#f0b32c', { mat: 'paint', p: [gate === 'end' ? e : s, high / 2, 0], bevel: 0 });
      f.box(gap, 0.42, 0.06, '#f0b32c', { mat: 'paint', p: [gate === 'end' ? L - gap / 2 : gap / 2, high - 0.24, 0], bevel: 0 });
      for (const t of [0, Math.PI]) f.picture('cage-sign', { p: [gate === 'end' ? L - gap / 2 : gap / 2, high + 0.42, t ? -0.04 : 0.04], r: [0, t, 0], w: 1.9, h: 0.84, glow: 0.4 });
    }
    if (!goal) return;
    // A steel goal let into the fence: white, dented, without a net since the summer.
    const m = L / 2;
    for (const d of [-1.5, 1.5]) f.box(0.11, 2.05, 0.13, TONE.white, { p: [m + d, 1.02, 0], bevel: 0 });
    f.box(3.11, 0.11, 0.13, TONE.white, { p: [m, 2.02, 0], bevel: 0 });
    for (let i = 1; i < 10; i++) f.box(0.03, 1.96, 0.04, '#9da3a4', { p: [m - 1.5 + i * 0.3, 1, 0], bevel: 0 });
  });
}

function cage(f, town) {
  // The pitch: rolled on years ago, blue, with the middle in the colour of rust. Lines and corners on top of it.
  f.group([x0, 0.014, z1], FLAT_UP, () => f.tiled('court', x1 - x0, z1 - z0, { tint: '#4b6f86', wet: 0.7, cell: 1 }));
  const y = 0.022;
  const stroke = (x, z, l, along) => f.decal('line', { p: [x, y, z], r: along ? [-HALF_PI, 0, 0] : [-HALF_PI, 0, HALF_PI], w: l, h: 0.09, nx: Math.round(l / 2) });
  const [mx, mz] = MIDDLE;
  stroke(mx, z0 + 0.4, x1 - x0 - 0.8, true);
  stroke(mx, z1 - 0.4, x1 - x0 - 0.8, true);
  for (const x of [x0 + 0.4, x1 - 0.4, mx]) stroke(x, mz, z1 - z0 - 0.8, false);
  f.decal('circle', { p: [mx, y + 0.002, mz], r: FLAT_UP, w: 4.4, h: 4.4 });
  for (const [i, [x, , z]] of corners.entries()) {
    f.disc(1.1, i ? '#a8382c' : '#c8942c', { mat: 'asphalt', p: [x, 0.02, z], seg: 20, wet: 0.7 });
    for (const s of [-1, 1]) stroke(x + (i ? 0.9 : -0.9) * 0.9, z + s * 2.2, 2.4, true);
    stroke(x + (i ? -0.4 : 0.4), z, 4.4, false);
  }
  fence(f, [x0, z0], [x1, z0], 'end', false);
  fence(f, [x1, z1], [x0, z1], 'end', false);
  fence(f, [x0, z1], [x0, z0], null, true);
  fence(f, [x1, z0], [x1, z1], null, true);
  for (const [x, z] of MASTS) mast(f, town, x, z);
  // The ball. It has been over the fence more often than most people.
  f.ball(0.14, '#e8762c', { p: [x0 + 1.1, 0.155, z0 + 1.2], seg: 9 });
  for (const s of [0, HALF_PI]) f.torus(0.1405, 0.006, INKY, { p: [x0 + 1.1, 0.155, z0 + 1.2], r: [0, s, 0.4], seg: 12, tseg: 3 });
  // Three steps to watch from: planks on concrete, the edges painted so that nobody falls off.
  for (let i = 0; i < 3; i++) {
    const [a, h] = [steps.x0 + i, 0.4 * (i + 1)];
    block(f, a, steps.x1, i * 0.4, h, steps.z0, steps.z1, TONE.stone);
    for (const d of [0.52, 0.8]) block(f, a + d - 0.11, a + d + 0.11, h, h + 0.03, steps.z0 + 0.1, steps.z1 - 0.1, i % 2 ? '#8a6844' : '#7a5a3a', { mat: 'wood' });
    f.group([a - 0.006, h - 0.07, (steps.z0 + steps.z1) / 2], [0, -HALF_PI, 0], () => f.card(steps.z1 - steps.z0, 0.13, '#e8b02c', { mat: 'paint', nx: 4 }));
  }
  f.group([steps.x1 + 0.012, 0, steps.z1], [0, HALF_PI, 0], () => {
    f.decal('tag-allow', { p: [3, 0.6, 0], w: 2.6, h: 0.94 });
    f.decal('tag-peng', { p: [6.4, 0.6, 0], w: 2.4, h: 0.9 });
  });
  footDark(f, steps.x0, steps.x1, steps.z0, steps.z1, 0.4);
}
const INKY = '#2a1c14';

/** A floodlight on its mast: two lamps that look at the middle of the pitch. */
function mast(f, town, x, z) {
  f.box(0.2, 6.6, 0.2, '#4a5258', { mat: 'paint', p: [x, 3.3, z], bevel: 0 });
  f.box(0.24, 1, 0.24, '#e8b02c', { mat: 'paint', p: [x, 0.5, z], bevel: 0 });
  const yaw = Math.atan2(MIDDLE[0] - x, MIDDLE[1] - z);
  f.group([x, 6.7, z], [0, yaw, 0], () => {
    f.box(1.5, 0.1, 0.1, TONE.dark, { bevel: 0 });
    for (const s of [-1, 1]) f.group([s * 0.5, 0.05, 0.1], [0.55, 0, 0], () => {
      f.box(0.62, 0.42, 0.2, TONE.dark, { bevel: 0 });
      f.picture('white', { p: [0, 0, 0.102], w: 0.54, h: 0.34, tint: '#f2f6ff', glow: 1.9 });
    });
  });
  town.halo([x + Math.sin(yaw) * 0.35, 6.7, z + Math.cos(yaw) * 0.35], 1.9, 'flood');
}

function lockups(f, town) {
  const [a, b, c, d, h] = [-23, -17, 25, 31, 2.6];
  const PAINT = ['#c8443a', '#2f6fa8', '#e0a02c', '#3f8a6a'];
  // Two doors to the north, two to the west; the other walls belong to whoever has a can.
  f.group([b, 0, c], [0, Math.PI, 0], () => face(0));
  f.group([a, 0, c], [0, -HALF_PI, 0], () => face(2));
  function face(i) {
    f.tiled('red', 6, h, { cell: 1.5, cutY: [0.5], holes: [[0.3, 2.8, 0, 2.15], [3.2, 5.7, 0, 2.15]] });
    for (const k of [0, 1]) {
      f.picture('garage-door', { p: [1.55 + k * 2.9, 1.075, -0.06], tint: PAINT[i + k], glow: 0.05, nx: 2, ny: 2 });
      f.box(2.62, 0.16, 0.05, TONE.stone, { p: [1.55 + k * 2.9, 2.23, 0.02], bevel: 0 });
    }
    f.box(0.3, 0.14, 0.12, '#ffd79a', { p: [3, 2.4, 0.06], glow: 1.5, bevel: 0 });
  }
  f.decal('tag-safe', { p: [-21.45, 1.15, c + 0.055 - 0.06], r: [0, Math.PI, 0], w: 0.01, h: 0.01 });
  f.group([b, 0, d], [0, HALF_PI, 0], () => {
    f.tiled('red', 6, h, { cell: 1.5, cutY: [0.5] });
    f.decal('tag-peng', { p: [2.7, 1.2, 0.02], w: 4, h: 1.5 });
  });
  f.group([a, 0, d], null, () => {
    f.tiled('red', 6, h, { cell: 1.5, cutY: [0.5] });
    f.decal('tag-safe', { p: [3, 1.2, 0.02], w: 3.6, h: 1.36 });
  });
  f.group([-18.45, 1.1, c - 0.02 + 0.075], [0, Math.PI, 0], () => f.decal('tag-allow', { w: 2.2, h: 0.86 }));
  f.box(6.3, 0.2, 6.3, '#4c4c4e', { mat: 'asphalt', p: [-20, h + 0.08, 28], bevel: 0 });
  // The roof terrace: a deckchair, a parasol, and a gnome on guard.
  f.group([-21.4, h + 0.18, 26.6], [0, 2.6, 0], () => {
    for (const s of [-0.3, 0.3]) {
      strut(f, [s, 0, -0.35], [s, 0.95, 0.35], 0.02, TONE.plank, { seg: 4 });
      strut(f, [s, 0, 0.45], [s, 0.75, -0.3], 0.02, TONE.plank, { seg: 4 });
    }
    for (let i = 0; i < 4; i++) f.box(0.14, 0.02, 0.95, i % 2 ? '#f0ece0' : '#d8433a', { mat: 'cloth', p: [-0.21 + i * 0.14, 0.42, 0.02], r: [-0.85, 0, 0], bevel: 0 });
  });
  f.group([-20.2, h + 0.18, 26.2], null, () => {
    strut(f, [0, 0, 0], [0.1, 2.1, 0], 0.025, TONE.white, { seg: 5 });
    for (let i = 0; i < 8; i++) f.group([0.1, 2.05, 0], [0, (i * Math.PI) / 4, 0.06], () => {
      f.slab([[0, 0.34], [-0.53, -0.02], [0.53, -0.02]], 0.015, i % 2 ? '#f0ece0' : '#2f8a86', { mat: 'cloth', p: [0, -0.02, 0.6], r: [-1.05, 0, 0] });
    });
  });
  f.group([-22.6, h + 0.18, 25.3], [0, 2.8, 0], () => gnome(f, 1.6));
  for (const p of [[-20, 2.4, c - 0.2], [-23.2, 2.4, 28]]) town.halo(p, 1, 'door');
  footDark(f, a, b, c, d, 0.45);
}

const bench = (f, a, b, c, d) => {
  for (const x of [a + 0.25, b - 0.25]) block(f, x - 0.12, x + 0.12, 0, 0.38, c + 0.04, d - 0.04, TONE.stone);
  for (let i = 0; i < 3; i++) block(f, a, b, 0.38, 0.45, c + 0.015 + i * 0.165, c + 0.155 + i * 0.165, i % 2 ? '#8a6844' : '#7c5a3a', { mat: 'wood' });
  footDark(f, a, b, c, d, 0.25);
};

/** Big bins on wheels, one lid open for good. Its frame: along x, front to +z. */
function bigBin(f, w, d, color, open) {
  f.box(w - 0.08, 0.86, d - 0.08, color, { mat: 'plastic', p: [0, 0.6, 0], bevel: 0 });
  f.box(w, 0.08, d, shade(color, 1.15), { mat: 'plastic', p: [0, 1.02, 0], bevel: 0 });
  if (open) {
    f.box(w, 0.05, d, shade(color, 0.8), { mat: 'plastic', p: [0, 1.4, -d / 2 + 0.04], r: [1.25, 0, 0], bevel: 0 });
    for (let i = 0; i < 5; i++) lump(f, 0.24, ['#26262a', '#1c1c20', '#e8e2d2', '#26262a', '#3a5a86'][i], [-w * 0.32 + i * w * 0.16, 1.08 + 0.04 * (i % 2), 0.05 * (i % 3) - 0.05], { mat: 'plastic' });
  } else f.box(w, 0.09, d, shade(color, 0.8), { mat: 'plastic', p: [0, 1.105, 0], bevel: 0 });
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 2 + 0.13, d / 2 - 0.13]) f.cyl(0.085, 0.085, 0.06, TONE.rubber, { p: [x, 0.085, z], r: [0, 0, HALF_PI], seg: 6 });
}
function binRow(f, a, b, c, d, colors, yaw) {
  const n = colors.length;
  colors.forEach((color, i) => f.group([(a + b) / 2, 0, c + ((i + 0.5) * (d - c)) / n], [0, yaw, 0], () => bigBin(f, (d - c) / n - 0.06, b - a, color, i === 1)));
  footDark(f, a, b, c, d, 0.35);
}

/** A yellow skip full of somebody's kitchen. */
function skip(f) {
  const [a, b, c, d] = [13.6, 15.4, 22.4, 26];
  const Y = '#e8b428';
  block(f, a, b, 0.06, 0.2, c + 0.35, d - 0.35, shade(Y, 0.6), { mat: 'paint' });
  for (const [x, w] of [[a + 0.05, 0.1], [b - 0.05, 0.1]]) f.box(w, 1.12, d - c, Y, { mat: 'paint', p: [x, 0.69, (c + d) / 2], bevel: 0 });
  for (const s of [-1, 1]) f.box(b - a - 0.1, 1.12, 0.1, shade(Y, 0.9), { mat: 'paint', p: [(a + b) / 2, 0.69, (c + d) / 2 + s * ((d - c) / 2 - 0.05)], bevel: 0 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.box(0.05, 1.05, 0.09, shade(Y, 0.8), { mat: 'paint', p: [(a + b) / 2 + s * ((b - a) / 2 - 0.0), 0.68, c + 0.5 + i * 0.87], bevel: 0 });
  block(f, a + 0.1, b - 0.1, 0.8, 0.96, c + 0.1, d - 0.1, '#5a4a3a', { mat: 'plaster' });
  f.box(0.62, 0.62, 1.15, '#ece8dc', { mat: 'paint', p: [14.1, 1.2, 23.2], r: [0.15, 0.3, 0.3], bevel: 0.03 }); // a fridge
  f.box(1.5, 0.2, 0.62, '#8a4a3a', { mat: 'cloth', p: [14.6, 1.16, 24.6], r: [0.1, 0.5, 0.12], bevel: 0.06 });
  f.box(1.4, 0.62, 0.18, '#7a3f32', { mat: 'cloth', p: [14.7, 1.44, 24.95], r: [-0.2, 0.5, 0.12], bevel: 0.06 });
  f.cyl(0.2, 0.15, 0.34, '#f0ece0', { p: [14.2, 1.14, 25.5], r: [0.4, 0, 0.5], seg: 9 }); // and the smallest room
  f.box(0.42, 0.34, 0.16, '#f0ece0', { p: [14.15, 1.3, 25.72], r: [0.2, 0.2, 0.4], bevel: 0.02 });
  for (let i = 0; i < 5; i++) f.box(0.12, 0.04, 1.7, i % 2 ? '#8a6844' : '#a8845c', { mat: 'wood', p: [14.95 - i * 0.16, 1.1 + i * 0.05, 23.5 + i * 0.1], r: [0.12 + i * 0.04, 0.2 * i - 0.3, 0], bevel: 0 });
  footDark(f, a, b, c, d, 0.4);
}

const shrubs = (colors, flowers, seed) => (f, w, d) => {
  const rnd = seeded(seed);
  for (let i = 0; i < 11; i++) {
    const [x, z, r] = [(rnd() - 0.5) * w * 0.86, (rnd() - 0.5) * d * 0.86, 0.2 + 0.16 * rnd()];
    lump(f, r, colors[i % colors.length], [x, r * 0.75, z], { s: [1, 0.85, 1] });
    if (i % 2) for (let k = 0; k < 3; k++) bud(f, 0.055, flowers[(i + k) % flowers.length], [x + Math.cos(k * 2.1) * r * 0.8, r * (1.1 + 0.25 * (k % 2)), z + Math.sin(k * 2.1) * r * 0.8]);
  }
  for (let i = 0; i < 3; i++) f.group([(rnd() - 0.5) * w * 0.7, 0, (rnd() - 0.5) * d * 0.7], null, () => bush(f, 'buddleia', 0.9, 0.9, { turn: i }));
};

export function buildYard(town, atlas) {
  const f = town.flat(atlas, MADE_OF);
  cage(f, town);
  town.piece(f);

  const g = town.flat(atlas, MADE_OF);
  const leaves = [];
  lockups(g, town);
  planter(g, -41, -38.4, 26.4, 29, 0.55, BRICK.red, shrubs(['#4a7038', '#3a5a2e', '#5f8a44'], ['#f0ece0', '#e8c22e'], 3));
  planter(g, -32, -29.4, 29.6, 32.2, 0.55, BRICK.red, shrubs(['#5f8a44', '#3a5a2e'], ['#e0567a', '#f0ece0'], 7));
  g.group([-39.7, 0.5, 27.7], null, () => tree(g, leaves, 6.2, 2));
  g.group([-30.7, 0.5, 30.9], null, () => tree(g, leaves, 5.4, 5));
  bench(g, -36.6, -34.4, 26.6, 27.1);
  bench(g, -36.6, -34.4, 31.4, 31.9);
  binRow(g, -13, -12.1, 26, 30, ['#2f5a44', '#2f5a44', '#2f4f86'], -HALF_PI);
  binRow(g, -43.8, -43, 14, 17, ['#3f4a52', '#7a4a2c'], HALF_PI);
  for (const [x0, x1, z0, z1] of [[-41, -38.4, 26.4, 29], [-32, -29.4, 29.6, 32.2]]) footDark(g, x0, x1, z0, z1, 0.35);
  town.piece(g);

  const h = town.flat(atlas, MADE_OF);
  skip(h);
  planter(h, 13, 15, 8, 10, 0.55, BRICK.stock, shrubs(['#4a7038', '#5f8a44'], ['#ff8a5a', '#f0ece0'], 11));
  h.group([14, 0.5, 9], null, () => tree(h, leaves, 5.8, 3));
  footDark(h, 13, 15, 8, 10, 0.35);
  binRow(h, 12.2, 13.2, 29.5, 32.5, ['#3f4a52', '#2f5a44'], HALF_PI);
  h.group([12.5, 0, 28.9], [0, 1.2, 0], () => bin(h, '#7a4a2c'));
  town.piece(h);

  const crowns = leafMesh(town.kit, leaves, town.lamps.at);
  crowns.castShadow = false;
  town.add(crowns);
}
