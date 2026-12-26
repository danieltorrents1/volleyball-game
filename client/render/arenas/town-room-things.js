// What stands in a room under Boarded Row, level by level: see "The bando" in docs/STREETS.md. Everything is drawn round the middle of the
// floor. Only the walls are solid, so all of it stands along them: door north, shelves west, bench and weights south, bed in the
// south-east corner, sofa east, telly in the north-west.
import { ROOM } from '../../../shared/town.js';
import { shade } from '../kit.js';
import { FLAT_UP, HALF_PI, TAU, TONE, block, bush, lump, pot, strut, wall } from './town-homes-tools.js';
import { cat } from './town-water-boats.js';

const [X, Z] = ROOM.half;
const UP = ROOM.high;
/** Frames of the four walls: x along it, z into the room. */
const north = (f, fn) => f.group([0, 0, -Z], null, fn);
const south = (f, fn) => f.group([0, 0, Z], [0, Math.PI, 0], fn);
export const west = (f, fn) => f.group([-X, 0, 0], [0, HALF_PI, 0], fn);
const east = (f, fn) => f.group([X, 0, 0], [0, -HALF_PI, 0], fn);

/** Fairy lights from a to b on the wall: a wire in shallow bows, and small warm bulbs. */
function fairy(f, a, b, y, bows) {
  const at = (u) => [a + (b - a) * u, y - 0.09 * Math.abs(Math.sin(u * bows * Math.PI)), 0.045];
  const n = Math.round((b - a) * 6);
  for (let i = 0; i < n; i++) {
    strut(f, at(i / n), at((i + 1) / n), 0.006, '#1c2a24', { seg: 3 });
    const [x, h, z] = at((i + 0.5) / n);
    f.box(0.036, 0.055, 0.036, ['#ffc45a', '#ff7a4a', '#ffd98a', '#5ad8b0', '#ff6a9a'][i % 5], { p: [x, h - 0.035, z], bevel: 0, glow: 1.15 });
  }
}

const TEAL = '#2f6a66';
const MUSTARD = '#d89a2c';

/** Walls, floor, ceiling. finish: 0 bare brick, 1 whitewashed, 2 painted, with skirting. */
export function shell(f, finish) {
  f.group([-X, 0, Z], FLAT_UP, () => f.tiled('boards', X * 2, Z * 2, { tint: ['#8a7c6c', '#b09a80', '#d8b48c'][finish], cell: 0.85, mat: 'wood', wet: finish > 1 ? 0.35 : 0 }));
  f.group([-X, UP, -Z], [HALF_PI, 0, 0], () => f.tiled('concrete', X * 2, Z * 2, { tint: ['#6e6860', '#a8a294', '#c8c0ac'][finish], cell: 1.1 }));
  const paint = [['#7a5a44', '#7a5a44'], ['#c8beaa', '#c8beaa'], [TEAL, '#8a5a44']][finish];
  const sides = [[north, X, 0], [south, X, 0], [west, Z, 1], [east, Z, 0]];
  for (const [side, half, k] of sides) side(f, () => {
    // The wall with the shelves keeps its brick: it is what everybody looks at.
    const brick = finish < 2 || k;
    f.group([-half, 0, 0], null, () => wall(f, half * 2, UP, paint[k], { mat: brick ? 'brick' : 'plaster', cell: 0.8, cutY: [0.35, 0.9] }));
    if (finish === 2) f.box(half * 2, 0.13, 0.025, '#e8e0cc', { mat: 'paint', p: [0, 0.065, 0.013], bevel: 0 });
    if (finish === 1) f.box(half * 2, 0.05, 0.02, '#8a8474', { mat: 'paint', p: [0, 0.025, 0.01], bevel: 0 });
    f.group([0, 0, 0.05], null, () => f.decal('foot', { p: [0, 0.018, 0.16], r: [-HALF_PI, 0, Math.PI], w: half * 2, h: 0.42 }));
  });
  for (const x of [-2.2, 0, 2.2]) block(f, x - 0.07, x + 0.07, UP - 0.13, UP, -Z, Z, finish > 1 ? '#6a4a32' : '#4a3a2c', { mat: 'wood' });
  strut(f, [-X, UP - 0.24, -Z + 0.09], [X, UP - 0.24, -Z + 0.09], 0.045, finish ? '#b8763c' : '#6a4a34', { mat: finish ? 'metal' : 'rust', seg: 6 });
  strut(f, [X - 0.09, 0, -Z + 0.09], [X - 0.09, UP - 0.2, -Z + 0.09], 0.045, finish ? '#b8763c' : '#6a4a34', { mat: finish ? 'metal' : 'rust', seg: 6 });
  if (finish === 0) {
    north(f, () => f.decal('damp', { p: [1.9, 0.8, 0.012] }).decal('damp', { p: [-2.3, 0.7, 0.012], w: 1.7, h: 1.3 }));
    south(f, () => f.decal('damp', { p: [1.1, 0.85, 0.012], w: 2.6, h: 1.9 }));
    east(f, () => f.decal('damp', { p: [0.6, 0.75, 0.012] }));
    west(f, () => f.decal('damp', { p: [1.6, 0.7, 0.012], w: 1.6, h: 1.2 }));
    south(f, () => f.decal('welcome', { p: [-1.75, 1.72, 0.014], w: 1.7, h: 0.57, glow: 0.1 }));
    for (const [x, z, r, s] of [[0.5, 1.4, 0.4, 1], [-0.7, -0.6, 2, 0.7], [1.6, -1.2, 1.1, 0.8]]) f.group([x, 0.006, z], [-HALF_PI, 0, r], () => f.picture('poster-sofa', { w: 0.42 * s, h: 0.6 * s }));
    f.box(0.5, 0.4, 0.42, '#a8845a', { p: [-2.9, 0.2, -2.3], r: [0, 0.4, 0], bevel: 0 });
  }
}

/** Hanging in the middle: a bulb, and one day a shade over it. */
export function bulb(f, finish) {
  strut(f, [0, UP, 0.15], [0, finish ? 2.26 : 2.12, 0.15], 0.008, TONE.rubber, { seg: 3 });
  if (finish) {
    f.cyl(0.13, 0.3, 0.2, finish > 1 ? '#e8b04a' : '#c84a3a', { mat: 'cloth', p: [0, 2.2, 0.15], seg: 10, open: true, glow: 0.75 });
    f.cyl(0.29, 0.12, 0.19, '#ffe6b8', { p: [0, 2.2, 0.15], r: [Math.PI, 0, 0], seg: 10, open: true, glow: 1.1 });
    f.disc(0.1, '#fff2d0', { p: [0, 2.13, 0.15], r: [HALF_PI, 0, 0], seg: 8, glow: 1.7 });
  } else {
    f.box(0.05, 0.08, 0.05, TONE.dark, { p: [0, 2.1, 0.15], bevel: 0 });
    f.ball(0.05, '#ffe8b0', { p: [0, 2.03, 0.15], seg: 7, glow: 1.8 });
  }
}

// ------------------------------------------------------------------------------------------------

export function door(f, level) {
  north(f, () => {
    const [w, h] = [0.98, 2.08];
    for (const s of [-1, 1]) block(f, s * (w / 2 + 0.06) - 0.06, s * (w / 2 + 0.06) + 0.06, 0, h + 0.12, 0, 0.07, level > 1 ? '#4a5056' : '#6e4d33', { mat: level > 1 ? 'metal' : 'wood' });
    block(f, -w / 2 - 0.12, w / 2 + 0.12, h, h + 0.12, 0, 0.071, level > 1 ? '#4a5056' : '#6e4d33', { mat: level > 1 ? 'metal' : 'wood' });
    if (level === 0) {
      // Four boards and the street between them.
      f.card(w, h, '#e8a04a', { p: [0, h / 2, 0.006], glow: 0.55 });
      for (let i = 0; i < 4; i++) f.box(0.225, h - 0.05 * (i % 3), 0.03, ['#8a6844', '#7a5a3a', '#94724c', '#80603e'][i], { mat: 'wood', p: [-w / 2 + 0.125 + i * 0.243, h / 2, 0.026], r: [0, 0, 0.008 * (i % 2 ? 1 : -1)], bevel: 0 });
      for (const y of [0.4, 1.6]) f.box(w, 0.13, 0.03, '#6e4d33', { mat: 'wood', p: [0, y, 0.055], bevel: 0 });
      strut(f, [-0.4, 0.45, 0.056], [0.4, 1.55, 0.056], 0.05, '#6e4d33', { mat: 'wood', seg: 4 });
    } else if (level === 1) {
      f.picture('front-door', { p: [0, h / 2, 0.03], w, h, tint: '#b8582c', glow: 0.12 });
      f.box(0.2, 0.05, 0.05, TONE.steel, { mat: 'metal', p: [0.34, 1.5, 0.055], bevel: 0 });
    } else {
      f.picture('steel-door', { p: [0, h / 2, 0.03], w, h, tint: level > 2 ? '#8a9aa8' : '#c8c8c8', glow: 0.12 });
      for (const y of [0.4, 1.1, 1.8]) {
        f.cyl(0.03, 0.03, 0.3, '#c8ccd0', { mat: 'metal', p: [0.42, y, 0.06], r: [0, 0, HALF_PI], seg: 6 });
        f.box(0.09, 0.12, 0.05, '#3a4046', { mat: 'metal', p: [0.32, y, 0.05], bevel: 0 });
      }
      if (level > 2) {
        // Who is out there? A camera, its picture, and a lamp that says shut.
        f.box(0.5, 0.42, 0.05, '#1c1f24', { mat: 'plastic', p: [0.98, 1.62, 0.03], bevel: 0.01 });
        f.picture('monitor', { p: [0.98, 1.64, 0.058], w: 0.43, h: 0.32, glow: 1 });
        f.box(0.16, 0.24, 0.04, '#2a2e34', { mat: 'plastic', p: [0.76, 1.18, 0.02], bevel: 0 });
        for (let i = 0; i < 9; i++) f.box(0.03, 0.03, 0.012, '#d8d4c8', { p: [0.72 + (i % 3) * 0.04, 1.24 - Math.floor(i / 3) * 0.045, 0.043], bevel: 0, glow: 0.4 });
        f.box(0.07, 0.03, 0.03, '#5aff8a', { p: [0, h + 0.17, 0.02], bevel: 0, glow: 1.8 });
        for (const y of [0.75, 1.46]) f.box(w + 0.16, 0.07, 0.05, '#5a6068', { mat: 'metal', p: [0, y, 0.075], bevel: 0 });
      }
    }
    // The mat, and hooks for whoever comes to stay.
    if (level) {
      f.box(0.86, 0.016, 0.5, '#5a4632', { mat: 'cloth', p: [0, 0.008, 0.42], bevel: 0 });
      f.box(0.6, 0.05, 0.03, '#6e4d33', { mat: 'wood', p: [-1.12, 1.72, 0.015], bevel: 0 });
      for (let i = 0; i < 3; i++) f.box(0.02, 0.03, 0.09, TONE.brass, { mat: 'metal', p: [-1.32 + i * 0.2, 1.7, 0.06], bevel: 0 });
      f.box(0.34, 0.72, 0.13, '#2f5f9a', { mat: 'nylon', p: [-1.3, 1.34, 0.1], bevel: 0.03 });
      if (level > 1) f.box(0.32, 0.62, 0.12, '#e0762c', { mat: 'nylon', p: [-0.94, 1.38, 0.1], bevel: 0.03 });
    }
  });
}

export function bed(f, level) {
  f.group([2.36, 0, 2.02], null, () => {
    if (level === 0) {
      f.box(1.86, 0.16, 0.86, '#c8c0a8', { mat: 'cloth', p: [0, 0.08, 0.16], r: [0, 0.05, 0], bevel: 0.05 });
      for (let i = 0; i < 5; i++) f.box(0.05, 0.012, 0.84, '#7a8aa0', { mat: 'cloth', p: [-0.72 + i * 0.36, 0.158, 0.16], r: [0, 0.05, 0], bevel: 0 });
      f.box(1.2, 0.09, 0.66, '#3f5a44', { mat: 'nylon', p: [-0.2, 0.2, 0.18], r: [0, 0.16, 0], bevel: 0.04 });
      f.box(0.36, 0.1, 0.4, '#a89a84', { mat: 'cloth', p: [0.66, 0.2, 0.14], r: [0, 0.3, 0.05], bevel: 0.05 });
      return;
    }
    const w = [0, 0.95, 1.12, 1.4][level];
    const top = [0, 0.28, 0.42, 0.46][level];
    const mid = 0.66 - w / 2;
    if (level === 1) for (const x of [-0.55, 0.45]) f.box(0.9, 0.14, w, '#a8845a', { mat: 'wood', p: [x, 0.08, mid], bevel: 0 });
    else {
      const wood = level > 2 ? '#5a3a26' : '#a8784a';
      f.box(2, 0.2, w, wood, { mat: 'wood', p: [0, 0.26, mid], bevel: 0 });
      for (const s of [-1, 1]) for (const t of [-1, 1]) f.box(0.07, 0.2, 0.07, wood, { mat: 'wood', p: [s * 0.94, 0.1, mid + t * (w / 2 - 0.05)], bevel: 0 });
      if (level > 2) {
        f.box(0.09, 0.95, w + 0.08, '#8a2f3a', { mat: 'cloth', p: [0.98, 0.62, mid], bevel: 0.03 });
        for (let i = 0; i < 6; i++) f.box(0.02, 0.02, 0.02, '#e8b04a', { p: [0.93, 0.78 + 0.16 * (i % 2), mid - w / 2 + 0.2 + i * (w - 0.4) / 5], bevel: 0 });
      } else f.box(0.05, 0.55, w, wood, { mat: 'wood', p: [0.98, 0.55, mid], bevel: 0 });
    }
    f.box(1.92, 0.16, w - 0.04, '#e8e2d4', { mat: 'cloth', p: [0, top, mid], bevel: 0.05 });
    f.box(1.3, 0.12, w + 0.05, ['', '#5a7a9a', '#c8543a', '#26506a'][level], { mat: 'cloth', p: [-0.32, top + 0.07, mid], bevel: 0.05 });
    f.box(0.24, 0.13, w + 0.055, '#f0e8d8', { mat: 'cloth', p: [0.3, top + 0.075, mid], bevel: 0.05 });
    if (level > 2) f.group([-0.62, top + 0.137, mid], [-HALF_PI, 0, HALF_PI], () => f.picture('blanket', { w: w + 0.03, h: 0.62, glow: 0.08 }));
    for (const t of level > 1 ? [-1, 1] : [0]) f.box(0.36, 0.14, level > 1 ? w * 0.42 : 0.6, level > 2 && t > 0 ? MUSTARD : '#f4efe2', { mat: 'cloth', p: [0.72, top + 0.14, mid + t * w * 0.23], r: [0, 0, 0.22], bevel: 0.05 });
    if (level > 1) {
      // Something to put the lamp on.
      f.box(0.36, 0.44, 0.34, level > 2 ? '#5a3a26' : '#8a6844', { mat: 'wood', p: [-1.2, 0.22, 0.45], bevel: 0 });
      f.cyl(0.05, 0.07, 0.16, '#3f8a86', { p: [-1.2, 0.52, 0.45], seg: 7 });
      f.cyl(0.07, 0.13, 0.16, '#ffd79a', { p: [-1.2, 0.68, 0.45], seg: 8, open: true, glow: 1.2 });
      f.box(0.12, 0.03, 0.16, '#d8322c', { p: [-1.1, 0.455, 0.34], r: [0, 0.4, 0], bevel: 0 });
    }
    if (level > 2) cat3(f, [-0.75, top + 0.15, mid - 0.2]);
  });
  if (level > 2) south(f, () => fairy(f, -3.25, -1.32, 1.98, 1));
}
/** Asleep, a loaf with ears. */
function cat3(f, p) {
  f.group(p, [0, 0.8, 0], () => {
    lump(f, 0.14, '#c4742c', [0, 0.05, 0], { mat: 'cloth', s: [1.35, 0.7, 1] });
    lump(f, 0.075, '#d08038', [0.16, 0.08, 0.06], { mat: 'cloth' });
    for (const s of [-1, 1]) f.cyl(0.002, 0.026, 0.05, '#c4742c', { p: [0.17, 0.145, 0.06 + s * 0.035], seg: 4 });
  });
}

export function bench(f, level) {
  f.group([-1.3, 0, Z], [0, Math.PI, 0], () => {
    if (level === 0) {
      f.box(1.1, 0.12, 0.7, '#a8845a', { mat: 'wood', p: [0, 0.06, 0.4], r: [0, 0.08, 0], bevel: 0 });
      f.cyl(0.13, 0.12, 0.26, '#8a9298', { mat: 'metal', p: [0.6, 0.13, 0.3], seg: 8 });
      strut(f, [0.2, 0.14, 0.4], [-0.15, 0.14, 0.5], 0.018, '#8a6844', { mat: 'wood' });
      f.box(0.06, 0.05, 0.14, TONE.steel, { mat: 'metal', p: [0.2, 0.15, 0.4], r: [0, 0.3, 0], bevel: 0 });
      return;
    }
    const [w, d, h] = [[0, 0, 0], [1.4, 0.5, 0.84], [1.7, 0.6, 0.88], [2, 0.66, 0.9]][level];
    const wood = ['', '#a8845a', '#94683e', '#7a4f2e'][level];
    f.box(w, level > 1 ? 0.09 : 0.045, d, wood, { mat: 'wood', p: [0, h - 0.045, d / 2 + 0.02], bevel: level > 1 ? 0.01 : 0 });
    if (level === 1) for (const s of [-1, 1]) for (const t of [-1, 1]) strut(f, [s * 0.5, h - 0.06, d / 2], [s * 0.5 + t * 0.12, 0, d / 2 + t * 0.22], 0.025, '#8a6844', { mat: 'wood', seg: 4 });
    else {
      for (const s of [-1, 1]) f.box(0.12, h - 0.08, d - 0.06, wood, { mat: 'wood', p: [s * (w / 2 - 0.1), h / 2 - 0.04, d / 2 + 0.02], bevel: 0 });
      f.box(w - 0.3, 0.04, d - 0.1, shade(wood, 0.8), { mat: 'wood', p: [0, 0.22, d / 2 + 0.02], bevel: 0 });
      for (const [x, c] of [[-0.45, '#c8322c'], [0.1, '#2f5f7a'], [0.5, '#e0a02c']]) f.box(0.34, 0.2, 0.3, c, { mat: 'paint', p: [x, 0.35, 0.3], bevel: 0.01 });
      // The vice, always open, always wanting something.
      f.group([w / 2 - 0.3, h, d - 0.1], null, () => {
        f.box(0.18, 0.1, 0.2, '#2f5f86', { mat: 'paint', p: [0, 0.05, 0], bevel: 0.01 });
        for (const z of [0.03, 0.15]) f.box(0.2, 0.14, 0.05, '#2f5f86', { mat: 'paint', p: [0, 0.13, z], bevel: 0.01 });
        strut(f, [0, 0.1, 0.1], [0, 0.1, 0.3], 0.018, '#c8ccd0', { mat: 'metal' });
        strut(f, [-0.1, 0.1, 0.29], [0.1, 0.1, 0.29], 0.012, '#c8ccd0', { mat: 'metal', seg: 4 });
      });
    }
    // Tools: on the wall in rows, each in its place, or what passes for it.
    const n = [0, 4, 8, 14][level];
    const [bw, by] = [w - 0.1, 1.5];
    if (level > 1) block(f, -bw / 2, bw / 2, by - 0.36, by + 0.36 + (level > 2 ? 0.16 : 0), 0, 0.025, level > 2 ? '#d8b070' : '#8a6844', { mat: 'wood' });
    for (let i = 0; i < n; i++) {
      const row = level > 2 ? Math.floor(i / 7) : level > 1 ? Math.floor(i / 5) : 0;
      const per = level > 2 ? 7 : level > 1 ? 5 : 4;
      const [x, y] = [-bw / 2 + 0.16 + ((i % per) * (bw - 0.32)) / (per - 1), by + 0.24 + (level > 2 ? 0.1 : 0) - row * 0.38];
      tool(f, i, x, y);
    }
    f.cyl(0.05, 0.05, 0.12, '#a8c8c8', { mat: 'glass', p: [-w / 2 + 0.2, h + 0.06, 0.16], seg: 7 });
    for (let i = 0; i < 3; i++) strut(f, [-w / 2 + 0.2, h + 0.02, 0.16], [-w / 2 + 0.17 + i * 0.03, h + 0.24, 0.15], 0.008, ['#d8322c', '#e8b02c', '#2f5f9a'][i], { seg: 3 });
    if (level > 2) {
      // A grinding wheel, a lamp on an arm, and the radio that only gets one station.
      f.box(0.2, 0.12, 0.16, '#3a4046', { mat: 'metal', p: [-0.35, h + 0.06, 0.3], bevel: 0.01 });
      for (const s of [-1, 1]) f.cyl(0.1, 0.1, 0.04, '#a8a49a', { mat: 'concrete', p: [-0.35 + s * 0.15, h + 0.15, 0.3], r: [0, 0, HALF_PI], seg: 10 });
      f.box(0.32, 0.2, 0.1, '#c8543a', { mat: 'plastic', p: [0.18, h + 0.1, 0.12], bevel: 0.015 });
      f.disc(0.065, '#26262c', { p: [0.11, h + 0.1, 0.172], seg: 9 });
      f.box(0.1, 0.03, 0.01, '#ffd79a', { p: [0.26, h + 0.14, 0.172], bevel: 0, glow: 1 });
      strut(f, [-0.8, h, 0.12], [-0.72, h + 0.34, 0.16], 0.012, TONE.dark, { mat: 'metal', seg: 4 });
      strut(f, [-0.72, h + 0.34, 0.16], [-0.5, h + 0.46, 0.34], 0.012, TONE.dark, { mat: 'metal', seg: 4 });
      f.cyl(0.03, 0.09, 0.1, '#3f8a6a', { mat: 'paint', p: [-0.47, h + 0.43, 0.36], seg: 8 });
      f.disc(0.075, '#fff0c8', { p: [-0.47, h + 0.378, 0.36], r: [HALF_PI, 0, 0], seg: 8, glow: 1.7 });
    }
  });
}
/** Hammer, saw, spanner, screwdriver, pliers: flat against the wall, hung by the handle. */
function tool(f, i, x, y) {
  const z = 0.045;
  const kind = i % 5;
  if (kind === 0) {
    f.box(0.03, 0.26, 0.03, '#c8965a', { mat: 'wood', p: [x, y - 0.12, z], bevel: 0 });
    f.box(0.13, 0.045, 0.04, '#6a7078', { mat: 'metal', p: [x, y + 0.02, z], bevel: 0 });
  } else if (kind === 1) {
    f.box(0.02, 0.24, 0.02, '#b8bcc2', { mat: 'metal', p: [x, y - 0.1, z], bevel: 0 });
    f.box(0.055, 0.04, 0.022, '#b8bcc2', { mat: 'metal', p: [x, y + 0.03, z], bevel: 0 }).box(0.05, 0.04, 0.022, '#b8bcc2', { mat: 'metal', p: [x, y - 0.23, z], bevel: 0 });
  } else if (kind === 2) {
    f.slab([[-0.05, 0.05], [-0.05, -0.02], [-0.02, -0.28], [0.03, -0.28], [0.05, 0.05]].reverse(), 0.008, '#c8ccd0', { mat: 'metal', p: [x, y, z] });
    f.box(0.11, 0.09, 0.03, '#d8322c', { mat: 'wood', p: [x, y + 0.05, z], bevel: 0 });
  } else if (kind === 3) {
    f.box(0.035, 0.1, 0.035, ['#e8b02c', '#2f8a6a'][i % 2], { mat: 'plastic', p: [x, y, z], bevel: 0 });
    f.box(0.012, 0.16, 0.012, '#c8ccd0', { mat: 'metal', p: [x, y - 0.13, z], bevel: 0 });
  } else for (const s of [-1, 1]) f.box(0.02, 0.2, 0.02, '#2f5f9a', { mat: 'plastic', p: [x + s * 0.022, y - 0.08, z], r: [0, 0, s * 0.16], bevel: 0 });
}

const plate = (f, r, x, y, z, color) => f.cyl(r, r, 0.035, color, { mat: 'rubber', p: [x, y, z], r: [0, 0, HALF_PI], seg: 12 });
function dumbbell(f, x, y, z, r, color) {
  f.cyl(0.016, 0.016, 0.26, TONE.steel, { mat: 'metal', p: [x, y, z], r: [0, 0, HALF_PI], seg: 5 });
  for (const s of [-1, 1]) f.cyl(r, r, 0.08, color, { mat: 'rubber', p: [x + s * 0.1, y, z], r: [0, 0, HALF_PI], seg: 6 });
}
export function weights(f, level) {
  f.group([0.74, 0, Z], [0, Math.PI, 0], () => {
    if (level === 0) {
      // Two paint tins on a broom handle.
      strut(f, [-0.45, 0.13, 0.35], [0.45, 0.13, 0.4], 0.016, '#a8784a', { mat: 'wood' });
      for (const s of [-1, 1]) f.cyl(0.1, 0.1, 0.2, s > 0 ? '#c8ccd0' : '#8a9298', { mat: 'metal', p: [s * 0.36, 0.1, 0.36 + s * 0.02], r: [0, s, 0], seg: 9 });
      return;
    }
    f.box(1.16, 0.02, 0.92, ['', '#26282e', '#26282e', '#1c3a42'][level], { mat: 'rubber', p: [0, 0.01, 0.5], bevel: 0 });
    dumbbell(f, -0.3, 0.07, 0.72, 0.065, '#c8322c');
    dumbbell(f, 0.05, 0.07, 0.78, 0.065, '#c8322c');
    if (level === 1) {
      f.cyl(0.09, 0.11, 0.2, '#26262c', { mat: 'metal', p: [0.38, 0.12, 0.34], seg: 8 });
      f.torus(0.07, 0.016, '#26262c', { mat: 'metal', p: [0.38, 0.27, 0.34], seg: 8, tseg: 4 });
      return;
    }
    // Uprights and a bar with more on it every month.
    for (const s of [-1, 1]) {
      f.box(0.06, 1.5, 0.06, level > 2 ? '#c8322c' : '#3a4046', { mat: 'metal', p: [s * 0.42, 0.75, 0.14], bevel: 0 });
      f.box(0.06, 0.06, 0.5, level > 2 ? '#c8322c' : '#3a4046', { mat: 'metal', p: [s * 0.42, 0.04, 0.3], bevel: 0 });
      f.box(0.05, 0.05, 0.12, TONE.steel, { mat: 'metal', p: [s * 0.42, 1.16, 0.22], bevel: 0 });
    }
    f.cyl(0.016, 0.016, 1.32, '#d8dce0', { mat: 'metal', p: [0, 1.21, 0.24], r: [0, 0, HALF_PI], seg: 6 });
    for (const s of [-1, 1]) {
      plate(f, 0.21, s * 0.52, 1.21, 0.24, '#26262c');
      plate(f, 0.16, s * 0.565, 1.21, 0.24, level > 2 ? '#d8322c' : '#3a3f4a');
      if (level > 2) plate(f, 0.12, s * 0.605, 1.21, 0.24, '#e8b02c');
    }
    if (level > 2) {
      // A mirror to believe in it, a rack of iron, a bag of ropes, and Big Kev on the wall.
      f.box(1.06, 1.3, 0.02, '#8a5a34', { mat: 'wood', p: [0, 1.35, 0.012], bevel: 0 });
      f.box(0.98, 1.22, 0.012, '#5f8f8c', { mat: 'glass', p: [0, 1.35, 0.022], bevel: 0, glow: 0.3 });
      for (const [x, w] of [[-0.12, 0.1], [0.06, 0.035]]) f.slab([[x - w, 0.75], [x + w, 0.75], [x + w + 0.3, 1.95], [x - w + 0.3, 1.95]], 0.002, '#a8ccc8', { p: [0, 0, 0.03], glow: 0.3 });
      f.box(0.8, 0.05, 0.22, '#3a4046', { mat: 'metal', p: [0, 0.36, 0.2], bevel: 0 });
      for (let i = 0; i < 3; i++) dumbbell(f, -0.24 + i * 0.24, 0.44, 0.2, 0.05, ['#2f5f9a', '#3f8a6a', '#e0a02c'][i]);
      for (const [x, r] of [[0.3, 0.085], [0.46, 0.07]]) {
        lump(f, r, '#26262c', [x, r, 0.86], { mat: 'metal' });
        f.torus(r * 0.75, 0.014, '#26262c', { mat: 'metal', p: [x, r * 2.1, 0.86], seg: 8, tseg: 4 });
      }
    }
  });
}

/** Sofa, and all that gathers round one: rug, lamp, telly, a table with glasses on it. */
export function sofa(f, level) {
  f.group([X, 0, -0.45], [0, -HALF_PI, 0], () => {
    if (level === 0) {
      f.box(0.48, 0.34, 0.4, '#3f7a4a', { mat: 'plastic', p: [0.1, 0.17, 0.45], r: [0, 0.2, 0], bevel: 0 });
      f.box(0.44, 0.06, 0.36, '#8a5a6a', { mat: 'cloth', p: [0.1, 0.37, 0.45], r: [0, 0.2, 0], bevel: 0.02 });
      return;
    }
    const w = [0, 1.5, 1.9, 2.2][level];
    const c = ['', '#7a5a40', '#2f7a78', MUSTARD][level];
    f.box(w, 0.26, 0.82, c, { mat: 'cloth', p: [0, 0.24, 0.47], bevel: 0.04 });
    f.box(w, 0.5, 0.24, c, { mat: 'cloth', p: [0, 0.56, 0.16], r: [-0.1, 0, 0], bevel: 0.06 });
    for (const s of [-1, 1]) f.box(0.2, 0.4, 0.84, shade(c, 0.9), { mat: 'cloth', p: [s * (w / 2 - 0.02), 0.4, 0.46], bevel: 0.06 });
    const seats = level > 1 ? 3 : 2;
    for (let i = 0; i < seats; i++) f.box((w - 0.24) / seats - 0.02, 0.15, 0.62, shade(c, 1.1), { mat: 'cloth', p: [-(w - 0.24) / 2 + ((i + 0.5) * (w - 0.24)) / seats, 0.42 - (level === 1 ? 0.03 * i : 0), 0.52], bevel: 0.05 });
    for (const s of [-1, 1]) for (const z of [0.12, 0.8]) f.box(0.05, 0.12, 0.05, '#3a2618', { mat: 'wood', p: [s * (w / 2 - 0.12), 0.06, z], bevel: 0 });
    if (level === 1) f.box(0.5, 0.03, 0.5, '#c8c0a8', { mat: 'cloth', p: [0.3, 0.83, 0.16], r: [0.5, 0, 0.1], bevel: 0 });
    if (level > 1) for (const [x, k, r] of [[-w / 2 + 0.32, '#e8dcc0', 0.3], [w / 2 - 0.34, '#c8443a', -0.3], ...(level > 2 ? [[0.12, '#2f6a66', 0.15]] : [])]) f.box(0.36, 0.36, 0.13, k, { mat: 'cloth', p: [x, 0.66, 0.36], r: [-0.3, 0, r], bevel: 0.05 });
  });
  if (level) f.group([0.55, 0.012, -0.45], [-HALF_PI, 0, HALF_PI], () => {
    if (level > 1) f.picture('carpet', { w: level > 2 ? 2.9 : 2.2, h: level > 2 ? 2 : 1.5, glow: 0.06, nx: 3, ny: 2 });
    else f.picture('rug-1', { w: 1.7, h: 1.08, glow: 0.05, nx: 2, ny: 2 });
  });
  if (level > 1) {
    // The lamp beside it.
    f.cyl(0.15, 0.17, 0.03, '#3a2618', { p: [3.12, 0.02, 0.95], seg: 9 });
    strut(f, [3.12, 0, 0.95], [3.12, 1.5, 0.95], 0.014, TONE.brass, { mat: 'metal' });
    f.cyl(0.13, 0.24, 0.28, '#ffcf8a', { p: [3.12, 1.6, 0.95], seg: 10, open: true, glow: 1.15 });
  }
  if (level) telly(f, level);
  shoes(f, [1, 3, 4, 5][level]);
  if (level > 2) {
    // A low table: tea for whoever comes.
    f.group([1.35, 0, -0.45], null, () => {
      f.cyl(0.42, 0.42, 0.045, '#8a5a34', { mat: 'wood', p: [0, 0.38, 0], seg: 14, s: [0.8, 1, 1.2] });
      for (let i = 0; i < 3; i++) strut(f, [0.2 * Math.cos(i * 2.1), 0.36, 0.26 * Math.sin(i * 2.1)], [0.3 * Math.cos(i * 2.1), 0, 0.4 * Math.sin(i * 2.1)], 0.02, '#5a3a22', { mat: 'wood', seg: 5 });
      lump(f, 0.09, '#c84a3a', [0, 0.48, 0.05], { mat: 'paint', s: [1.1, 0.9, 1] });
      strut(f, [0.08, 0.47, 0.05], [0.18, 0.54, 0.05], 0.016, '#c84a3a', { mat: 'paint', seg: 5 });
      for (const [x, z] of [[-0.2, -0.2], [0.15, -0.25], [-0.18, 0.28]]) f.cyl(0.032, 0.026, 0.09, '#c8743a', { p: [x, 0.445, z], seg: 6, glow: 0.35 });
    });
  }
}

/** On the north wall beside the coats, turned a little towards the sofa. */
function telly(f, level) {
  const [w, h] = [[0, 0], [0.5, 0.36], [0.86, 0.5], [1.32, 0.76]][level];
  const [x, y] = [[0, 0], [-2.6, 0.72], [-2.5, 0.84], [-2.42, 1.42]][level];
  north(f, () => {
    f.box([0, 0.8, 1.3, 1.62][level], 0.44, 0.38, ['', '#8a6844', '#6e4d33', '#3a2618'][level], { mat: 'wood', p: [x, 0.22, 0.2], bevel: 0.01 });
    if (level > 1) for (let i = 0; i < 14 + level * 4; i++) f.box(0.018, 0.24, 0.24, ['#c8443a', '#e0a02c', '#2f6a86', '#e8dcc0', '#3f7a5a', '#7a4a86'][(i * 5) % 6], { p: [x - (level > 2 ? 0.7 : 0.5) + i * 0.023, 0.16, 0.285], bevel: 0 });
    f.group([x, y, level > 2 ? 0.34 : 0.22], [0, 0.42, 0], () => {
      if (level === 1) f.box(w + 0.1, h + 0.1, 0.36, '#3a3a40', { mat: 'plastic', p: [0, 0, 0], bevel: 0.03 });
      else f.box(w + 0.05, h + 0.05, 0.05, '#101216', { mat: 'plastic', bevel: 0.01 });
      f.picture('telly', { p: [0, 0, level === 1 ? 0.185 : 0.03], w, h, glow: 0.95 });
      if (level === 1) for (const s of [-1, 1]) strut(f, [0, 0.22, 0], [s * 0.2, 0.5, -0.05], 0.007, TONE.steel, { mat: 'metal', seg: 3 });
      if (level === 2) f.box(0.3, 0.16, 0.1, '#101216', { p: [0, -0.32, 0], bevel: 0 });
    });
    if (level > 2) {
      f.box(0.1, 0.1, 0.34, '#2a2e34', { mat: 'metal', p: [x, y, 0.16], bevel: 0 });
      // A record player, and boxes that make the neighbours move out.
      f.box(0.4, 0.07, 0.32, '#8a5a34', { mat: 'wood', p: [x + 0.1, 0.475, 0.2], bevel: 0 });
      f.disc(0.135, '#16161a', { p: [x + 0.07, 0.515, 0.2], r: [-HALF_PI, 0, 0], seg: 14 }).disc(0.045, '#d8322c', { p: [x + 0.07, 0.518, 0.2], r: [-HALF_PI, 0, 0], seg: 8 });
      for (const s of [-0.62, 0.66]) {
        f.box(0.26, 0.44, 0.26, '#26221f', { mat: 'wood', p: [x + s, 0.66, 0.2], bevel: 0.01 });
        f.disc(0.085, '#c8a24a', { p: [x + s, 0.6, 0.332], seg: 10 }).disc(0.045, '#c8a24a', { p: [x + s, 0.78, 0.332], seg: 8 });
      }
    }
  });
}

/** Shoes stay at the door: a pair for each of the crew. */
function shoes(f, pairs) {
  for (let i = 0; i < pairs; i++) {
    const [c, sole] = [['#f4f1e8', '#d8322c'], ['#2f5f9a', '#f4f1e8'], ['#26262c', '#e0a02c'], ['#c84a86', '#f4f1e8'], ['#3f8a6a', '#e8dcc0']][i];
    for (const s of [-1, 1]) f.group([0.86 + i * 0.3 + s * 0.055, 0, -Z + 0.22], [0, i === 1 && s > 0 ? 0.5 : 0.06 * s, 0], () => {
      f.box(0.085, 0.03, 0.26, sole, { mat: 'rubber', p: [0, 0.015, 0], bevel: 0 });
      f.box(0.08, 0.05, 0.24, c, { mat: 'cloth', p: [0, 0.055, 0], bevel: 0.015 });
      f.box(0.08, 0.06, 0.12, c, { mat: 'cloth', p: [0, 0.1, -0.055], bevel: 0.015 });
    });
  }
}

/** What makes a room somebody's: it comes by itself, the more there is. comfort: all levels together, 0 to 19. only: nothing but what is new at this one. */
export function odds(f, comfort, shelves, only = -1) {
  // The biscuit tin in its corner. Everybody knows what is in it. Nobody says so.
  if (only < 1) f.group([2.98, 0, -2.28], [0, -0.5, 0], () => {
    f.box(0.46, 0.4, 0.36, '#8a6844', { mat: 'wood', p: [0, 0.2, 0], bevel: 0 });
    f.cyl(0.14, 0.14, 0.13, '#a8322a', { mat: 'metal', p: [0, 0.465, 0], seg: 12 });
    f.cyl(0.147, 0.147, 0.03, '#e8c060', { mat: 'metal', p: [0, 0.54, 0], seg: 12 });
    f.box(0.12, 0.03, 0.005, '#f4ead2', { p: [0, 0.465, 0.141], bevel: 0 });
  });
  const pictures = [
    [2, () => east(f, () => f.picture('pic-family', { p: [0.34, 1.52, 0.02], r: [0, 0, 0.03], glow: 0.12 }))],
    [4, () => south(f, () => f.picture('pic-boxing', { p: [0.06, 1.75, 0.015], r: [0, 0, -0.02], glow: 0.12 }))],
    [6, () => f.group([-1.5, 0, -2.46], null, () => pot(f, 0.17, { clay: '#c4602c', k: 1.25 }))],
    [7, () => east(f, () => f.picture('pic-canal', { p: [-0.5, 1.6, 0.02], w: 0.93, h: 0.63, glow: 0.12 }))],
    [9, () => east(f, () => f.picture('pic-fox', { p: [1.86, 1.72, 0.015], w: 0.52, h: 0.74, glow: 0.12 }))],
    [11, () => f.group([3.1, 0, -1.76], null, () => pot(f, 0.15, { clay: '#3f6a86', k: 1.3, turn: 1 }))],
    [12, () => east(f, () => f.picture('pic-cat', { p: [-1.32, 1.62, 0.02], w: 0.36, h: 0.46, glow: 0.12 }))],
    [13, () => {
      for (const x of [-1.6, 0.95]) {
        for (let k = 0; k < 3; k++) strut(f, [x, UP - 0.02, -2.25], [x + 0.15 * Math.cos((k * TAU) / 3), 2.18, -2.25 + 0.15 * Math.sin((k * TAU) / 3)], 0.006, '#d8cba0', { seg: 3 });
        f.group([x, 2.08, -2.25], null, () => pot(f, 0.15, { clay: '#d8cbb0', h: 0.13, k: 0.95, turn: x }));
      }
    }],
    [15, () => f.group([1.45, 0.4, -0.2], null, () => { f.cyl(0.045, 0.035, 0.14, '#3f8ac8', { mat: 'glass', p: [0, 0.07, 0], seg: 7 }); f.group([0, 0.1, 0], null, () => bush(f, 'blooms-red', 0.34, 0.24)); })],
    [16, () => { for (const [side, half] of [[north, X], [east, Z], ...(shelves < 2 ? [[west, Z]] : [])]) side(f, () => fairy(f, -half + 0.05, half - 0.05, 2.5, half > 3 ? 5 : 4)); }],
    [18, () => f.group([-3.05, 0.44, -2.42], [0, 0.5, 0], () => cat(f, '#26242a'))],
  ];
  for (const [from, draw] of pictures) if (only < 0 ? comfort >= from : from === only) draw();
}
