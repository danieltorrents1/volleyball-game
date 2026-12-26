// The stalls of the Old Stables: a table under a striped roof, and on it whatever STALLS in shared/town.js says. Each is drawn in
// a frame of its own: +z to the customers, the table 2.7 m long and 0.92 m high round the origin.
import { seeded, shade } from '../kit.js';
import { HALF_PI, TAU, TONE, awning, block, bothSides, bud, lightbulb, lump, pot, strut, valance } from './town-homes-tools.js';

const [W, D, H] = [1.35, 0.4, 0.92]; // half the table's width and depth, and its height
const [EAVES, RIDGE] = [2.68, 3.14];
export const STALL_TOP = RIDGE;

/** Stripes of the roof, and the cloth in front of the table. */
const CLOTH = {
  chai: ['#c8442c', '#f4ead2', '#7a2a1e'], phones: ['#2f5f9a', '#f0ece0', '#1f3a66'], rugs: ['#8a2f5a', '#f0b96a', '#5a1f3a'], fruit: ['#3f8a4a', '#f4f0e2', '#2a5a34'], caps: ['#2a2a34', '#e8b02c', '#1c1c24'],
  vinyl: ['#e0762c', '#2a2440', '#2a2440'], trainers: ['#2f8a86', '#f4f0e2', '#1c5450'], jackets: ['#e0567a', '#f6e6ea', '#8a2f4a'], plants: ['#5a7a3a', '#e8e0b8', '#3a4f28'],
};

/** Table, posts, roof and sign: what one sees of a stall from the far end of the yard. */
export function stall(f, what) {
  const [a, b, skirt] = CLOTH[what];
  block(f, -W, W, H - 0.05, H, -D, D, TONE.plank, { mat: 'wood' });
  block(f, -W + 0.015, W - 0.015, 0, H - 0.05, -D + 0.015, D - 0.02, skirt, { mat: 'cloth' });
  for (let i = 0; i < 6; i++) f.card(0.2, H - 0.07, shade(skirt, i % 2 ? 1.22 : 0.86), { mat: 'cloth', p: [-W + 0.22 + i * 0.45, H / 2 - 0.03, D - 0.012] });
  for (const s of [-1, 1]) {
    block(f, s * 1.3 - 0.04, s * 1.3 + 0.04, 0, EAVES, -1.34, -1.26, '#5a4632', { mat: 'wood' });
    block(f, s * 1.3 - 0.022, s * 1.3 + 0.022, H, EAVES, D - 0.07, D - 0.025, '#5a4632', { mat: 'wood' });
    strut(f, [s * 1.3, EAVES, -1.5], [s * 1.3, RIDGE - 0.03, -0.25], 0.02, '#5a4632', { mat: 'wood', seg: 4 });
    strut(f, [s * 1.3, RIDGE - 0.03, -0.25], [s * 1.3, EAVES, 0.92], 0.02, '#5a4632', { mat: 'wood', seg: 4 });
  }
  const o = { glow: 0.1 };
  awning(f, 3.04, [-1.52, RIDGE, -0.25], [-1.52, EAVES, 0.98], 8, [a, b], o);
  awning(f, 3.04, [-1.52, RIDGE, -0.25], [-1.52, EAVES, -1.58], 8, [a, b], o);
  valance(f, 3.04, [-1.52, EAVES, 0.985], 0.2, 8, [b, a], o);
  valance(f, 3.04, [-1.52, EAVES, -1.585], 0.2, 8, [b, a], o);
  f.group([0, 3.02, 0.9], [-0.1, 0, 0], () => {
    f.box(2.2, 0.58, 0.04, TONE.dark, { bevel: 0 });
    f.picture(`sign-${what}`, { p: [0, 0, 0.026], nx: 2, glow: 0.42 });
    for (const s of [-1, 1]) f.picture('white', { p: [s * 0.6, 0.36, 0.1], w: 0.16, h: 0.07, tint: '#ffd79a', glow: 1.6 });
  });
  for (const s of [-1, 1]) {
    strut(f, [s * 0.66, 2.86, 0.1], [s * 0.66, 2.44, 0.1], 0.006, TONE.rubber, { seg: 3 });
    lightbulb(f, 0.07, '#ffe2a4', [s * 0.66, 2.38, 0.1]);
  }
}
export const stallLamp = [0, 2.1, 0.4];

/** What lies, stands and hangs on it: close by one wants to count it, from thirty metres nobody misses it. */
export function goods(f, what) {
  f.group([0, H, 0], null, () => GOODS[what](f));
}

const crate = (f, x, z, w, d, h, turn = 0) => f.box(w, h, d, '#9a7a52', { mat: 'wood', p: [x, h / 2, z], r: [0, turn, 0], bevel: 0 });

const SHOE = [['#f4f1e8', '#ff6a2c'], ['#3a6ab0', '#f4f1e8'], ['#e4f222', '#26262c'], ['#26262c', '#e0567a'], ['#f4f1e8', '#3fa08a'], ['#d8322c', '#f4f1e8'], ['#c8a0d8', '#5a3a7a'], ['#e8b02c', '#26262c']];
/** One trainer: thick sole, tongue, a flash of colour. Toe to +x. i: which of the pairs on the stall, or its own two colours. */
export function shoe(f, i, p, r = null) {
  const [a, b] = Array.isArray(i) ? i : SHOE[i % SHOE.length];
  f.group(p, r, () => {
    f.box(0.29, 0.035, 0.1, '#f4f1e8', { p: [0, 0.018, 0], bevel: 0, glow: 0.1 });
    f.box(0.13, 0.1, 0.085, a, { p: [-0.07, 0.085, 0], bevel: 0, glow: 0.1 });
    f.box(0.17, 0.06, 0.085, a, { p: [0.05, 0.06, 0], r: [0, 0, -0.16], bevel: 0, glow: 0.1 });
    f.box(0.12, 0.03, 0.09, b, { p: [-0.02, 0.07, 0], r: [0, 0, 0.5], bevel: 0, glow: 0.1 });
    f.box(0.05, 0.08, 0.06, b, { p: [-0.02, 0.13, 0], r: [0, 0, 0.35], bevel: 0, glow: 0.1 });
  });
}

/** A top on a hanger, seen from the front. */
function top(f, color, p, r, zip) {
  f.group(p, r, () => {
    f.slab([[-0.09, 0], [0.09, 0], [0.25, -0.06], [0.36, -0.5], [0.27, -0.54], [0.2, -0.24], [0.2, -0.62], [-0.2, -0.62], [-0.2, -0.24], [-0.27, -0.54], [-0.36, -0.5], [-0.25, -0.06]].reverse(), 0.06, color, { mat: 'cloth', glow: 0.1 });
    if (zip) f.box(0.02, 0.6, 0.068, zip, { p: [0, -0.31, 0], bevel: 0 });
    f.box(0.28, 0.05, 0.068, shade(color, 0.7), { p: [0, -0.595, 0], bevel: 0 });
  });
}

const HEAD = '#c9c2b4';
/** A head of wire with something on it. kind: bally, beanie, cap, bucket. */
export function hatStand(f, kind, color, x, z, y = 0.17) {
  f.group([x, 0, z], null, () => {
    f.cyl(0.03, 0.07, y, TONE.dark, { p: [0, y / 2, 0], seg: 6 });
    f.group([0, y + 0.1, 0], null, () => {
      const cloth = { mat: 'cloth', glow: 0.08 };
      if (kind === 'bally') {
        f.ball(0.125, color, { s: [0.94, 1.12, 1], seg: 8, ...cloth });
        f.box(0.16, 0.05, 0.03, HEAD, { p: [0, 0.02, 0.112], bevel: 0 });
        for (const s of [-1, 1]) f.box(0.022, 0.022, 0.034, '#26262c', { p: [s * 0.04, 0.02, 0.112], bevel: 0 });
      } else {
        f.ball(0.115, HEAD, { s: [0.92, 1.1, 1], seg: 7 });
        if (kind === 'beanie') {
          f.dome(0.13, color, { p: [0, 0.02, 0], seg: 8, ...cloth });
          f.cyl(0.133, 0.133, 0.05, shade(color, 1.25), { p: [0, 0.04, 0], seg: 8, ...cloth });
          lump(f, 0.045, shade(color, 1.4), [0, 0.16, 0], cloth);
        } else if (kind === 'cap') {
          f.dome(0.13, color, { p: [0, 0.02, 0], s: [1, 0.9, 1], seg: 8, ...cloth });
          f.box(0.17, 0.015, 0.13, shade(color, 0.8), { p: [0, 0.045, 0.16], r: [0.12, 0, 0], bevel: 0, ...cloth });
        } else {
          f.cyl(0.11, 0.125, 0.1, color, { p: [0, 0.09, 0], seg: 8, ...cloth });
          f.cyl(0.13, 0.2, 0.06, shade(color, 0.85), { p: [0, 0.035, 0], seg: 9, ...cloth });
        }
      }
    });
  });
}

const FRUIT = ['orange', 'apple', 'lemon', 'plum', 'tomato'];
const GOODS = {
  chai(f) {
    // The urn, as old as the yard, polished every morning.
    f.cyl(0.19, 0.17, 0.46, '#d0a04a', { mat: 'metal', p: [0.72, 0.31, -0.06], seg: 10 });
    f.cyl(0.21, 0.21, 0.04, '#e8bc62', { mat: 'metal', p: [0.72, 0.1, -0.06], seg: 10 });
    f.dome(0.19, '#e8bc62', { mat: 'metal', p: [0.72, 0.54, -0.06], s: [1, 0.5, 1], seg: 10 });
    bud(f, 0.035, '#5a3a22', [0.72, 0.67, -0.06]);
    strut(f, [0.72, 0.2, 0.1], [0.72, 0.16, 0.24], 0.02, '#e8bc62', { mat: 'metal' });
    for (const [x, c] of [[0.3, '#2f6f86'], [0.06, '#a8322c']]) {
      lump(f, 0.11, c, [x, 0.1, -0.12], { mat: 'paint', s: [1.1, 0.95, 1] });
      strut(f, [x + 0.09, 0.09, -0.08], [x + 0.2, 0.18, -0.02], 0.02, c, { mat: 'paint', seg: 5 });
      bud(f, 0.028, '#f0c85a', [x, 0.22, -0.12]);
    }
    for (let i = 0; i < 10; i++) f.cyl(0.034, 0.026, 0.09, '#c8743a', { p: [-0.02 + (i % 5) * 0.1, 0.045, 0.12 + 0.1 * Math.floor(i / 5)], seg: 6, glow: 0.3 });
    f.box(0.62, 0.025, 0.42, '#b8bcc0', { mat: 'metal', p: [-0.55, 0.013, 0.08], bevel: 0 });
    for (let i = 0; i < 14; i++) f.cyl(0.004, 0.062, 0.07, i % 3 ? '#c88a3a' : '#b0742c', { p: [-0.78 + (i % 5) * 0.115, 0.055 + 0.055 * Math.floor(i / 10), -0.03 + 0.12 * (Math.floor(i / 5) % 2) + 0.05 * Math.floor(i / 10)], r: [0, i * 1.3, 0], seg: 3 });
    for (let i = 0; i < 3; i++) f.cyl(0.04, 0.032, 0.34, '#f4f1e8', { p: [-1.18 + (i % 2) * 0.1, 0.17, -0.2 + i * 0.09], seg: 7 });
    f.cyl(0.08, 0.08, 0.2, '#e8d8a8', { mat: 'glass', p: [-0.98, 0.1, -0.24], seg: 8 });
    f.cyl(0.084, 0.084, 0.03, '#c8322c', { p: [-0.98, 0.215, -0.24], seg: 8 });
    f.picture('slate-chai', { p: [-0.92, -0.45, D + 0.012], glow: 0.16 });
  },
  phones(f) {
    f.group([0, 0.32, -0.2], [-0.42, 0, 0], () => {
      f.box(2.36, 0.78, 0.03, '#1c1f28', { p: [0, 0, -0.02], bevel: 0 });
      f.picture('cases', { nx: 2, glow: 0.3 });
    });
    const LIGHT = ['#8fd0ff', '#ffb0d0', '#b8ffb0', '#ffe08a', '#d0b8ff', '#ff9a8a'];
    for (let i = 0; i < 16; i++) f.group([-1.12 + (i % 8) * 0.32, 0.012, 0.15 + 0.17 * Math.floor(i / 8)], [0, (i % 3 - 1) * 0.12, 0], () => {
      f.box(0.085, 0.014, 0.15, '#16161a', { bevel: 0 });
      f.box(0.072, 0.004, 0.132, LIGHT[(i * 5) % 6], { p: [0, 0.009, 0], bevel: 0, glow: 1.1 });
    });
    for (let i = 0; i < 9; i++) strut(f, [-1 + i * 0.25, 1.75, 0.3], [-1 + i * 0.25 + 0.03 * (i % 2), 1.36 - 0.1 * (i % 3), 0.3], 0.011, ['#f4f1e8', '#e0567a', '#3fb0a4', '#f0b32c'][i % 4], { seg: 3 });
  },
  rugs(f) {
    f.group([-0.52, -0.45, D + 0.02], null, () => f.picture('rug-0', { w: 1.5, h: 0.92, glow: 0.1 }));
    f.group([0.82, -0.45, D + 0.02], null, () => f.picture('rug-1', { w: 0.92, h: 0.92, glow: 0.1 }));
    f.group([-0.52, 0.012, 0.02], [-HALF_PI, 0, 0], () => f.picture('rug-0', { w: 1.5, h: 0.76, glow: 0.1 }));
    ['#a8322c', '#2f5f8a', '#c8902c', '#5a2a5a', '#2f7a5a'].forEach((c, i) => f.box(0.72, 0.065, 0.56, c, { mat: 'cloth', p: [0.78 + 0.02 * (i % 2), 0.035 + i * 0.066, -0.05], r: [0, 0.05 * (i % 3 - 1), 0], bevel: 0.015 }));
    for (const [x, y, z, c] of [[-0.75, 0.1, -0.24, '#8a2f3a'], [-0.7, 0.1, -0.05, '#2f5f7a'], [-0.72, 0.26, -0.15, '#c8782c']]) {
      f.cyl(0.095, 0.095, 1.05, c, { mat: 'cloth', p: [x, y, z], r: [0, 0, HALF_PI], seg: 8 });
      f.disc(0.06, shade(c, 1.5), { p: [x + 0.53, y, z], r: [0, HALF_PI, 0], seg: 8 });
    }
    for (const [t, z] of [[0, -1.32], [Math.PI, -1.34]]) for (const s of [-1, 1]) f.picture(s > 0 ? 'rug-2' : 'rug-1', { p: [s * 0.62, 1.26, z], r: [0, t, 0], w: 1.16, h: 0.78, glow: 0.1 });
  },
  fruit(f) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) f.group([-1.06 + i * 0.53, 0.1 + j * 0.2, 0.18 - j * 0.36], [0.34, 0, 0], () => {
      f.box(0.5, 0.14, 0.38, '#a8845a', { mat: 'wood', bevel: 0 });
      f.picture(`fruit-${FRUIT[(i * 2 + j) % 5]}`, { p: [0, 0.075, 0], r: [-HALF_PI, 0, 0], w: 0.45, h: 0.33, glow: 0.14 });
    });
    for (let i = 0; i < 3; i++) {
      lump(f, 0.15, i % 2 ? '#3a6a34' : '#4a7f3e', [-1.1 + i * 0.16, 0.48 + 0.06 * (i % 2), -0.24], { mat: 'plain', s: [1.15, 1, 1] });
      lump(f, 0.09, '#d8963a', [0.95 + i * 0.13 - 0.1, 0.5, -0.26], { mat: 'plain', s: [0.9, 1.4, 0.9] });
      f.cyl(0.01, 0.07, 0.2, '#4a7f3e', { p: [0.95 + i * 0.13 - 0.1, 0.68, -0.26], seg: 5 });
    }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) strut(f, [-0.9 + i * 0.45, 1.6, 0.2], [-0.9 + i * 0.45 + 0.05 * (k - 1), 1.36, 0.23 + 0.04 * (k % 2)], 0.02, k % 2 ? '#e8c82c' : '#f0d84a', { mat: 'plain', seg: 4, glow: 0.1 });
    for (const x of [-0.27, 0.78]) bothSides(f, 'slate-fruit', { p: [x, 0.62, -0.3], r: [-0.14, 0, 0], glow: 0.16 });
  },
  caps(f) {
    f.box(2.5, 0.12, 0.26, '#3a3a46', { mat: 'cloth', p: [0, 0.06, -0.22], bevel: 0 });
    f.group([0, 0.12, 0], null, () => [['bally', '#1c1c22'], ['beanie', '#e0762c'], ['bally', '#e0567a'], ['cap', '#f4f1e8'], ['bally', '#3f7a4a'], ['bucket', '#5a6ab0']].forEach(([k, c], i) => hatStand(f, k, c, -1.05 + i * 0.42, -0.2)));
    [['cap', '#d8322c'], ['bucket', '#c8a878'], ['bally', '#2f5f9a'], ['beanie', '#2f8a6a'], ['cap', '#26262c']].forEach(([k, c], i) => hatStand(f, k, c, -0.86 + i * 0.44, 0.17, 0.06));
    for (let i = 0; i < 6; i++) f.box(0.17, 0.2, 0.05, ['#26262c', '#e0567a', '#f0b32c', '#26262c', '#3fa08a', '#d8322c'][i], { mat: 'cloth', p: [-1 + i * 0.4, 1.58, 0.3], bevel: 0.02 }); // a row on a string
    strut(f, [-1.3, 1.7, 0.3], [1.3, 1.7, 0.3], 0.008, TONE.rubber, { seg: 3 });
  },
  vinyl(f) {
    const SLEEVE = { w: 0.31, h: 0.31, glow: 0.12 };
    for (let i = 0; i < 4; i++) f.group([-0.98 + i * 0.44, 0, 0.12], null, () => {
      crate(f, 0, 0, 0.4, 0.44, 0.2);
      for (let k = 0; k < 4; k++) f.group([0.01 * (k % 2), 0.21, 0.14 - k * 0.1], [-0.34, 0, 0], () => (k < 3 ? f.picture(`sleeve-${(i * 4 + k) % 6}`, SLEEVE) : bothSides(f, `sleeve-${(i * 4 + k) % 6}`, SLEEVE)));
    });
    f.group([0.86, 0, 0.06], null, () => {
      f.box(0.52, 0.1, 0.42, '#5a3a24', { mat: 'wood', p: [0, 0.05, 0], bevel: 0.01 });
      f.cyl(0.17, 0.17, 0.02, '#101014', { p: [-0.06, 0.115, 0], seg: 14 });
      f.cyl(0.055, 0.055, 0.004, '#f0b32c', { p: [-0.06, 0.128, 0], seg: 8 });
      strut(f, [0.18, 0.14, -0.14], [0.05, 0.14, 0.06], 0.008, '#d8dce0', { mat: 'metal', seg: 4 });
    });
    for (const x of [-0.8, 0.5]) f.group([x, 0, -0.26], null, () => {
      f.box(0.34, 0.5, 0.24, '#26221f', { mat: 'wood', p: [0, 0.25, 0], bevel: 0 });
      for (const [y, r] of [[0.17, 0.12], [0.38, 0.06]]) f.disc(r, '#8a8c92', { p: [0, y, 0.124], seg: 10 }).disc(r * 0.45, '#26262c', { p: [0, y, 0.128], seg: 8 });
    });
    for (let i = 0; i < 6; i++) bothSides(f, `sleeve-${(i * 5 + 1) % 6}`, { p: [-1.02 + i * 0.41, 1.52, 0.32], r: [0, 0, 0.04 * ((i % 3) - 1)], glow: 0.16 });
    strut(f, [-1.3, 1.7, 0.315], [1.3, 1.7, 0.315], 0.008, TONE.rubber, { seg: 3 });
  },
  trainers(f) {
    for (const [x, w] of [[-0.66, 1.3], [0.68, 1.3]]) f.group([x, 0.28, -0.24], null, () => {
      f.box(w, 0.56, 0.28, '#26262e', { p: [0, 0, -0.005], bevel: 0 });
      f.picture('shoeboxes', { p: [0, 0, 0.14], glow: 0.14 });
    });
    for (let i = 0; i < 6; i++) shoe(f, i, [-1.08 + i * 0.43, 0.005, 0.17 + 0.05 * (i % 2)], [0, 0.35 - 0.2 * (i % 3), 0]);
    for (let i = 0; i < 3; i++) shoe(f, i + 5, [-0.9 + i * 0.85, 0.57, -0.24], [0, 0.4 - 0.3 * i, 0]);
    // Pairs hung up by their laces, as over every wire of this town.
    for (let i = 0; i < 5; i++) {
      const x = -1 + i * 0.5;
      for (const s of [-1, 1]) {
        strut(f, [x, 1.72, 0.3], [x + s * 0.05, 1.5, 0.3 + s * 0.03], 0.005, '#f4f1e8', { seg: 3 });
        shoe(f, i + 2, [x + s * 0.06, 1.36, 0.3 + s * 0.05], [0, 0, 1.2]);
      }
    }
  },
  jackets(f) {
    // Half a rail of things one had forgotten one ever wanted.
    strut(f, [-1.28, 1.12, -0.1], [-0.12, 1.12, -0.1], 0.018, TONE.steel, { mat: 'metal' });
    for (const x of [-1.28, -0.12]) strut(f, [x, 0, -0.1], [x, 1.12, -0.1], 0.018, TONE.steel, { mat: 'metal' });
    ['#e0567a', '#f4f1e8', '#7a5cc8', '#c8a878', '#26262c', '#5ac0d8', '#f0b32c', '#d8322c', '#f6c0d0', '#3a6ab0', '#f4f1e8'].forEach((c, i) => {
      f.box(0.07, 0.78, 0.46, c, { mat: 'cloth', p: [-1.2 + i * 0.1, 0.69, -0.1], r: [0, 0.2 + 0.1 * (i % 3), 0.02 * (i % 2)], bevel: 0, glow: 0.08 });
    });
    top(f, '#f06a9a', [0.42, 0.86, 0.05], [0, -0.15, 0], '#ffe6ee');
    f.box(0.36, 0.16, 0.05, '#ffd24a', { p: [0.42, 0.52, 0.09], r: [0, -0.15, 0.05], bevel: 0, glow: 0.2 });
    top(f, '#f4f1e8', [1.02, 0.86, 0], [0, 0.12, 0], '#3a6ab0');
    for (const s of [-1, 1]) strut(f, [1.02 + s * 0.33, 0.44, 0.02], [1.02 + s * 0.24, 0.8, 0.02], 0.014, '#3a6ab0', { seg: 3 });
    for (let i = 0; i < 4; i++) f.box(0.36, 0.05, 0.28, ['#f4f1e8', '#f06a9a', '#b8b8c0', '#7a5cc8'][i], { mat: 'cloth', p: [0.72, 0.03 + i * 0.052, 0.2], bevel: 0.01 });
    // Gold hoops on a card, large enough for a parrot.
    f.box(0.3, 0.34, 0.012, '#26262c', { p: [0.14, 0.18, 0.26], r: [-0.2, 0.2, 0], bevel: 0 });
    for (const [x, y] of [[0.07, 0.25], [0.2, 0.25], [0.07, 0.1], [0.2, 0.1]]) f.torus(0.05, 0.009, '#ffd24a', { mat: 'metal', p: [x, y, 0.275], r: [-0.2, 0.2, 0], seg: 9, tseg: 3, glow: 0.4 });
    for (let i = 0; i < 5; i++) top(f, ['#f4f1e8', '#5ac0d8', '#26262c', '#d8322c', '#c8a878'][i], [-1.05 + i * 0.52, 2.08, 0.55], [0, 0, 0.03 * ((i % 3) - 1)], null);
  },
  plants(f) {
    for (const [y, z] of [[0.14, -0.08], [0.3, -0.26]]) block(f, -1.28, 1.28, 0, y, z - 0.1, z + 0.09, '#6e5238', { mat: 'wood' });
    const rnd = seeded(6);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      const grows = ['leafy', 'blooms-red', 'leafy', 'blooms-gold', 'leafy'][(i * 3 + j) % 5];
      f.group([-1.08 + i * 0.43 + 0.04 * (j % 2), [0, 0.14, 0.3][j], [0.2, -0.06, -0.26][j]], null, () => pot(f, 0.09 + 0.02 * rnd(), { grows, clay: ['#b8602c', '#3f6a86', '#d8cbb0', '#8a3a34'][(i + j) % 4], turn: i + j, k: 0.85 + 0.35 * rnd() }));
    }
    for (const x of [-0.95, 0, 0.95]) {
      for (let k = 0; k < 3; k++) strut(f, [x, 1.86, 0.62], [x + 0.17 * Math.cos((k * TAU) / 3), 1.6, 0.62 + 0.17 * Math.sin((k * TAU) / 3)], 0.006, TONE.rubber, { seg: 3 });
      f.group([x, 1.52, 0.62], null, () => pot(f, 0.17, { clay: '#6e4d33', grows: x ? 'blooms-red' : 'blooms-gold', h: 0.14, k: 0.9 }));
    }
    // A cactus that has seen things.
    f.cyl(0.07, 0.08, 0.42, '#4a7f4e', { p: [1.2, 0.5, -0.24], seg: 7 });
    for (const s of [-1, 1]) strut(f, [1.2, 0.48, -0.24], [1.2 + s * 0.14, 0.62, -0.24], 0.035, '#4a7f4e', { seg: 5 });
    bud(f, 0.05, '#ff6aa0', [1.2, 0.74, -0.24], { glow: 0.4 });
  },
};
