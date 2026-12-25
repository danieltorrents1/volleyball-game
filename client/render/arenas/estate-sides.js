// The four sides of the yard: the cage, and what stands behind it. Each side is one group that is lifted away
// when the camera steps behind it. Drawn in its own frame: x along the fence, +z into the court.
import { YARD } from './estate-light.js';
import { TONE, dish, hatchback, knifeBin, lampPost, mattress, moped, trolley, wheelieBin } from './estate-props.js';
import { tree } from './trees.js';

const HALF_PI = Math.PI / 2;
const TOP = YARD.fence;
const KICK = 1.12; // height of the bars that take the kicks

// ------------------------------------------------------------------------------------------------
// The cage

/** `boards` = [[from, to, picture], ...]: bays closed with painted boards instead of bars. */
function cage(f, half, { boards = [], goal = false } = {}) {
  const g = f.glass;
  const bays = Math.round(half / 1.1);
  const step = (half * 2) / bays;
  g.group([-half, KICK, -0.09], null, () => g.tiled('link', half * 2, TOP - KICK, { cell: 0.44 }));
  const shut = [...boards, ...(goal ? [[-1.6, 1.6]] : [])];
  const spans = [];
  let at = -half;
  for (const [a, b] of [...shut].sort((p, q) => p[0] - q[0])) {
    if (a > at) spans.push([at, a]);
    at = b;
  }
  if (at < half) spans.push([at, half]);
  for (const [a, b] of spans) g.group([a, 0.1, -0.09], null, () => g.tiled('bars', b - a, KICK - 0.12, { cell: 3 }));
  for (let i = 0; i <= bays; i++) {
    const x = -half + i * step;
    if (goal && Math.abs(x) < 1.6) f.box(0.07, TOP - 2.3, 0.07, TONE.cage, { p: [x, 2.3 + (TOP - 2.3) / 2, -0.13], bevel: 0 });
    else f.box(0.085, TOP + 0.06, 0.085, TONE.cage, { p: [x, TOP / 2, -0.13], bevel: 0 });
  }
  for (const y of [KICK, 2.7, TOP]) {
    if (goal && y < 2) {
      for (const s of [-1, 1]) f.box(half - 1.6, 0.07, 0.07, TONE.cageLight, { p: [s * (half + 1.6) / 2, y, -0.09], bevel: 0 });
    } else f.box(half * 2, 0.06, 0.06, TONE.cageLight, { p: [0, y, -0.09], bevel: 0 });
  }
  f.box(half * 2, 0.06, 0.06, TONE.cage, { p: [0, 0.11, -0.09], bevel: 0 });
  for (const [a, b, art, w, h, tint = '#4c5456'] of boards) {
    f.box(b - a - 0.06, KICK - 0.08, 0.05, tint, { p: [(a + b) / 2, KICK / 2 + 0.05, -0.07], bevel: 0.01 });
    if (art) f.decal(art, { p: [(a + b) / 2, KICK / 2 + 0.05, -0.04], w, h });
  }
}

/** A steel five-a-side goal let into the cage, with a basketball hoop over it. */
function goal(f) {
  const [w, h] = [1.55, 2.15];
  for (const s of [-1, 1]) f.box(0.11, h, 0.11, TONE.white, { p: [s * w, h / 2, -0.06], bevel: 0.02 });
  f.box(w * 2 + 0.11, 0.11, 0.11, TONE.white, { p: [0, h, -0.06], bevel: 0.02 });
  for (let i = 1; i < 14; i++) f.box(0.035, h - 0.1, 0.035, '#a9adae', { p: [-w + (i * w * 2) / 14, h / 2, -0.09], bevel: 0 });
  for (const y of [0.55, 1.1, 1.65]) f.box(w * 2, 0.035, 0.03, '#8f9496', { p: [0, y, -0.11], bevel: 0 });
  f.box(1.24, 0.9, 0.05, TONE.white, { p: [0, 3.72, 0.3], bevel: 0.015 });
  f.picture('hoop', { p: [0, 3.72, 0.33] });
  f.box(0.1, 0.1, 0.4, TONE.steelDark, { p: [0, 3.6, 0.1], bevel: 0 });
  f.torus(0.23, 0.022, '#c4541f', { p: [0, 3.44, 0.6], r: [HALF_PI, 0, 0], seg: 16, tseg: 6 });
  f.box(0.1, 0.04, 0.12, '#c4541f', { p: [0, 3.44, 0.36], bevel: 0 });
  // What is left of the net.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    if (i > 6) continue;
    f.group([Math.cos(a) * 0.2, 3.27, 0.6 + Math.sin(a) * 0.2], [0, -a, 0.2], () => f.box(0.012, 0.32, 0.012, '#e9e6dc', { r: [i % 2 ? 0.3 : -0.3, 0, 0], bevel: 0 }));
  }
}

// ------------------------------------------------------------------------------------------------
// North: Nowhere House, three floors of front doors

const HOMES = [
  ['home', 'dark', 'a', 'telly', 'dark', 'b', 'home', 'dark', 'c', 'cat', 'dark'],
  ['dark', 'home', 'c', 'dark', 'fairy', 'a', 'dark', 'nan', 'b', 'dark', 'home'],
  ['telly', 'dark', 'b', 'cat', 'dark', 'c', 'home', 'dark', 'a', 'dark', 'telly'],
];
const PANELS = ['#5f6f70', '#6f7a72', '#77736d'];

function block(f, room) {
  const [x0, x1, wall, edge] = [-20, -1, -8.5, -7.25];
  const w = x1 - x0;
  const mid = (x0 + x1) / 2;
  const floorH = 2.8;
  f.group([x0, 0, wall], null, () => f.tiled('stock', w, 9.1, { cell: 1.2 }));
  HOMES.forEach((homes, j) => {
    const y = j * floorH;
    homes.forEach((h, i) => {
      const x = x0 + 0.95 + i * 1.68;
      if (h.length === 1) {
        f.picture(`door-${h}`, { p: [x, y + 1, wall + 0.03] });
        if (i % 2) {
          f.box(0.24, 0.13, 0.1, '#ffd79a', { p: [x + 0.72, y + 2.2, wall + 0.05], glow: 1.4, bevel: 0.02 });
          room.halo(f, [x + 0.72, y + 2.2, wall + 0.2], 0.75, 'door');
        }
        return;
      }
      f.picture(`win-${h}`, { p: [x, y + 1.6, wall + 0.03], glow: h === 'dark' ? 0.3 : 0.92 });
      f.box(1.5, 0.08, 0.12, TONE.concrete, { p: [x, y + 1, wall + 0.05], bevel: 0 });
      if (h === 'telly') room.halo(f, [x, y + 1.6, wall + 0.1], 1.1, 'telly');
    });
    if (!j) return;
    f.box(w + 0.1, 0.24, 1.35, TONE.concrete, { p: [mid, y - 0.12, (wall + edge) / 2], bevel: 0.02 });
    const n = 12;
    for (let i = 0; i < n; i++) {
      f.box(w / n - 0.08, 0.84, 0.08, PANELS[(i * 2 + j) % 3], { mat: 'paint', p: [x0 + ((i + 0.5) * w) / n, y + 0.44, edge], bevel: 0.015, ink: i % 3 === 0 });
    }
    f.box(w, 0.07, 0.12, TONE.steel, { p: [mid, y + 0.92, edge], bevel: 0 });
    for (let i = 0; i <= 6; i++) f.box(0.22, floorH, 0.26, TONE.concrete, { p: [x0 + (i * w) / 6, y - floorH / 2, edge + 0.02], bevel: 0.02 });
  });
  f.box(w + 0.6, 0.5, 1.9, TONE.concrete, { p: [mid, 8.75, wall + 0.6], bevel: 0.03 });
  f.box(w + 0.2, 0.3, 0.12, '#5a5a5c', { p: [mid, 9.15, wall + 1.5], bevel: 0.02 });
  // Everybody has a dish, and one person has washing that will never dry.
  [[-17.4, 2], [-15.2, 1], [-9.6, 2], [-6, 1], [-2.2, 1]].forEach(([x, j], i) => f.group([x, j * floorH + 0.5, edge + 0.06], null, () => dish(f, 0.45 - (i % 3) * 0.1)));
  f.decal('banner', { p: [-4.6, 2 * floorH + 0.38, edge + 0.06] });
  for (const x of [-13.4, -5]) {
    f.cyl(0.05, 0.05, 8.6, '#4c4f53', { p: [x + 0.5, 4.3, wall + 0.08], seg: 6 });
  }
  // The stairs, lit all night in a colour nobody chose.
  f.group([0.65, 0, wall + 0.2], null, () => {
    f.box(3.2, 11.6, 3, '#6f4034', { p: [0, 5.8, -1.2], bevel: 0.03, mat: 'brick' });
    f.group([-1.6, 0, 0.305], null, () => f.tiled('red', 3.2, 11.5, { holes: [[1, 2.2, 2.7, 10.6], [0.9, 2.3, 0, 2.1]], cell: 1.2 }));
    f.box(1.2, 7.9, 0.1, '#ffe2b0', { p: [0, 6.65, 0.26], glow: 0.95, bevel: 0, to: '#e8b36a' });
    for (let i = 0; i < 9; i++) f.box(1.24, 0.07, 0.14, '#33302e', { p: [0, 2.75 + i * 0.98, 0.29], bevel: 0 });
    f.box(0.07, 7.9, 0.14, '#33302e', { p: [0, 6.65, 0.29], bevel: 0 });
    f.box(1.4, 2.1, 0.1, '#26323f', { p: [0, 1.05, 0.26], bevel: 0.01 });
    f.box(0.5, 0.9, 0.04, '#ffd77a', { p: [-0.3, 1.45, 0.32], bevel: 0, glow: 0.9 });
    f.box(2.1, 0.14, 1, TONE.concrete, { p: [0, 2.3, 0.7], bevel: 0.02 });
    f.picture('house', { p: [0, 2.62, 0.36], w: 1.9, h: 0.6 });
    room.halo(f, [0, 6.6, 0.4], 3.2, 'door');
  });
}

function north(f, room) {
  f.picture('ball-games', { p: [3.4, 1.98, -0.02] });
  block(f, room);
  for (const x of [-5.6, 5.6]) f.group([x, 0, -1.4], null, () => lampPost(f, room, 5.4, 0.5));
  // Telephone and other wires, none of them put up by the council.
  for (const [a, b, sag] of [[[-5.6, 5.4, -1.4], [-6.5, 8.4, -7.2], 0.7], [[-5.6, 5.4, -1.4], [5.6, 5.4, -1.4], 0.55], [[5.6, 5.4, -1.4], [-0.9, 9.4, -7.4], 0.9], [[-5.6, 5.3, -1.4], [5.6, 5.3, -1.4], 0.8]]) {
    const at = (u) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u - (k === 1 ? sag * 4 * u * (1 - u) : 0));
    f.pipe([0, 0.25, 0.5, 0.75, 1].map(at), 0.012, TONE.rubber, { seg: 12, sides: 3 });
  }
  f.group([-5.2, 0, -1.9], [0, -0.12, 0], () => hatchback(f));
  f.group([-0.6, 0, -2.6], null, () => {
    for (const s of [-1, 1]) f.box(0.1, 2.5, 0.1, '#45494e', { p: [s * 1.35, 1.25, -0.05], bevel: 0 });
    f.box(3.24, 0.9, 0.08, '#141416', { p: [0, 2.05, 0], bevel: 0.02 });
    f.picture('estate-sign', { p: [0, 2.05, 0.045], glow: 0.35 });
  });
  f.group([7.6, 0, -2.2], [0, -0.3, 0], () => trolley(f));
  // Over the road: a low wall, two trees and the next tower.
  f.box(12, 0.9, 0.3, '#6f4034', { mat: 'brick', p: [8.6, 0.45, -8], bevel: 0.02 });
  f.box(12.1, 0.1, 0.42, TONE.concrete, { p: [8.6, 0.93, -8], bevel: 0.02 });
  f.group([5.2, 0, -9.2], null, () => tree(f, room.leaves, 5.2, 0));
  f.group([12.6, 0, -9.6], null, () => tree(f, room.leaves, 6.2, 1));
  cage(f, YARD.x, { boards: [[-9, -6.75, 'tag-allow', 1.4, 0.46], [-2.25, 2.25, 'norf', 2.3, 0.83], [6.75, 9, 'tag-gassed', 1.4, 0.46]] });
}

// ------------------------------------------------------------------------------------------------
// South: the garages, a mattress, and another block behind

function south(f, room) {
  const doors = ['a', 'c', 'b', 'a', 'b', 'c', 'a'];
  const w = 2.75;
  const x0 = -(doors.length * w) / 2;
  const z = -4.3;
  f.box(doors.length * w + 0.3, 2.9, 3, '#6f4034', { mat: 'brick', p: [0, 1.45, z - 1.55], bevel: 0.02 });
  f.group([x0, 0, z], null, () => f.tiled('red', doors.length * w, 2.75, { cell: 1.2, holes: doors.map((_, i) => [i * w + 0.18, i * w + 2.57, 0, 2.1]) }));
  doors.forEach((d, i) => f.picture(`garage-${d}`, { p: [x0 + (i + 0.5) * w, 1.05, z - 0.02] }));
  f.box(doors.length * w + 0.6, 0.22, 3.5, '#4c4c4e', { p: [0, 2.95, z - 1.4], bevel: 0.03 });
  f.decal('peak', { p: [x0 + 2.5 * w, 1.2, z + 0.02], w: 2.7, h: 1.25 });
  f.decal('norf-big', { p: [x0 + 5 * w, 1.3, z + 0.02], w: 4.2, h: 1.75 });
  f.decal('boss', { p: [x0 + 3.5 * w, 1.12, z + 0.02], w: 1.6, h: 1.87 });
  f.decal('tag-gassed', { p: [x0 + 0.5 * w, 1.3, z + 0.02], w: 1.7, h: 0.56 });
  for (const x of [-1.8, 6.6]) {
    f.box(0.34, 0.16, 0.14, '#ffd79a', { p: [x, 2.6, z + 0.08], glow: 1.4, bevel: 0.02 });
    room.halo(f, [x, 2.6, z + 0.2], 1, 'door');
  }
  f.group([x0 + 1.5 * w, 0, z + 0.05], null, () => mattress(f));
  f.group([-9.2, 0, z + 0.7], null, () => {
    wheelieBin(f, '#5a4334');
    f.group([-0.8, 0, 0.1], [0, 0.2, 0], () => wheelieBin(f, '#33455c'));
  });
  for (const x of [-5.6, 5.6]) f.group([x, 0, -1.4], null, () => lampPost(f, room, 5.4, 0.5));
  f.group([-13.2, 0, -3], null, () => tree(f, room.leaves, 5.6, 1));
  cage(f, YARD.x, { boards: [[-4.5, -2.25, 'tag-bare', 1.4, 0.46], [2.25, 4.5, null]] });
}

// ------------------------------------------------------------------------------------------------
// West: the parade of shops

function west(f, room) {
  goal(f);
  const z = -6;
  // From left to right as you look at them.
  [['shop-saris', -9.6], ['shop-sweets', -4.8], ['shop-doner', 0], ['shop-cafe', 4.8], ['shop-wash', 9.6]].forEach(([k, x]) => {
    f.picture(k, { p: [x, 1.6, z + 0.03], w: 4.4, h: 3.1, glow: 0.85, tint: '#d2c6b4' });
    for (const s of [-1, 1]) f.box(0.36, 3.3, 0.3, '#6f4034', { p: [x + s * 2.4, 1.65, z + 0.06], bevel: 0.02, mat: 'brick' });
  });
  // Fairy lights from shop to shop, left up all year.
  for (let i = 0; i < 48; i++) {
    const u = (i / 47) * 5;
    f.box(0.05, 0.07, 0.05, ['#ffd58a', '#ff8a5a', '#ffe9c0', '#7fd0b8'][i % 4], { p: [-12 + u * 4.8, 3.95 - 0.55 * Math.sin((u % 1) * Math.PI), z + 0.62], glow: 1.6, bevel: 0 });
  }
  room.halo(f, [0, 2.6, z + 0.5], 3, 'neon');
  room.halo(f, [-4.8, 2.4, z + 0.5], 2.2, 'door');
  room.halo(f, [4.8, 2.4, z + 0.5], 2.2, 'door');
  f.box(24.4, 0.25, 0.7, TONE.concrete, { p: [0, 3.4, z + 0.2], bevel: 0.02 });
  f.group([-12, 3.4, z], null, () => f.tiled('red', 24, 5.4, { cell: 1.2 }));
  ['home', 'dark', 'fairy', 'telly', 'dark', 'home', 'dark', 'cat', 'dark', 'home', 'cat', 'nan', 'dark', 'dark', 'fairy', 'telly', 'dark', 'home', 'pink', 'dark'].forEach((k, i) => {
    const [x, y] = [-10.8 + (i % 10) * 2.4, 4.9 + Math.floor(i / 10) * 2.4];
    f.picture(`win-${k}`, { p: [x, y, z + 0.03], glow: k === 'dark' ? 0.3 : 0.92 });
    f.box(1.55, 0.08, 0.14, TONE.concrete, { p: [x, y - 0.6, z + 0.05], bevel: 0 });
  });
  f.box(24.2, 0.4, 0.8, TONE.concrete, { p: [0, 8.95, z], bevel: 0.03 });
  for (const x of [-9, -4, 1.6, 8]) f.box(1, 1.1, 0.8, '#6a3c30', { mat: 'brick', p: [x, 9.6, z - 0.4], bevel: 0.02 });
  f.box(24, 0.14, 1.8, '#77757a', { mat: 'concrete', wet: 0.5, p: [0, 0.02, z + 0.9], bevel: 0.02 });
  f.group([2.6, 0.02, z + 2.6], [0, 0.3, 0], () => moped(f));
  cage(f, YARD.z, { goal: true, boards: [[-6.5, -4.33, null], [4.33, 6.5, 'tag-allow', 1.4, 0.46]] });
}

// ------------------------------------------------------------------------------------------------
// East: the gable wall with the big piece on it

function east(f, room) {
  goal(f);
  const z = -4.8;
  f.group([-3.4, 0, z], null, () => f.tiled('stock', 10.4, 7.4, { cell: 1.2 }));
  f.box(10.7, 0.3, 0.5, TONE.concrete, { p: [1.8, 7.5, z - 0.1], bevel: 0.02 });
  f.box(10.5, 7.4, 0.5, '#75593c', { mat: 'brick', p: [1.8, 3.7, z - 0.27], bevel: 0 });
  f.decal('ends', { mat: 'brick', p: [2.2, 2.5, z + 0.02], w: 7.6, h: 3.2 });
  ['home', 'dark', 'telly'].forEach((k, i) => f.picture(`win-${k}`, { p: [-1 + i * 2.9, 5.7, z + 0.03], glow: k === 'dark' ? 0.3 : 0.92 }));
  f.box(0.34, 0.16, 0.14, '#ffd79a', { p: [-3, 3.4, z + 0.12], glow: 1.4, bevel: 0.02 });
  room.halo(f, [-3, 3.4, z + 0.3], 1.1, 'tired');
  f.group([-2.7, 0, -1.1], null, () => knifeBin(f));
  for (const [x, color] of [[3.2, '#38523f'], [3.95, '#5a4334'], [4.75, '#33455c']]) f.group([x, 0, z + 0.8], [0, x * 0.3 - 1.2, 0], () => wheelieBin(f, color));
  f.group([-6.2, 0, -5.2], null, () => tree(f, room.leaves, 6.4, 0));
  f.group([-9, 0, -8], null, () => tree(f, room.leaves, 5.4, 2));
  cage(f, YARD.z, { goal: true, boards: [[-6.5, -4.33, 'tag-gassed', 1.4, 0.46], [4.33, 6.5, null]] });
}

/** p and yaw: where the side stands. n, d: lifted away once the camera is further than d along n. */
export const SIDES = {
  north: { p: [0, 0, -YARD.z], yaw: 0, n: [0, 0, -1], d: YARD.z + 0.02, draw: north },
  south: { p: [0, 0, YARD.z], yaw: Math.PI, n: [0, 0, 1], d: YARD.z + 0.02, draw: south },
  west: { p: [-YARD.x, 0, 0], yaw: HALF_PI, n: [-1, 0, 0], d: YARD.x + 0.02, draw: west },
  east: { p: [YARD.x, 0, 0], yaw: -HALF_PI, n: [1, 0, 0], d: YARD.x + 0.02, draw: east },
};
