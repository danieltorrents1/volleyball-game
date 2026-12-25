// Camlock High Street, what lies in the shop windows, in front of the painted room behind them; and the trolleys of Basko.
// Every painter gets a window w metres wide: x along it, y = 0 on its board, z = 0 at the pane, the painted room at z = -0.6 (WINDOW).
import { shade } from '../kit.js';
import { KERB, STALL } from './town-high-house.js';
import { bead, strut } from './town-high-shapes.js';

const HALF_PI = Math.PI / 2;
const STEEL = '#b9bfc6';
const LIT = { bevel: 0, glow: 0.3 };

/** n things in a row between two walls. */
const row = (w, n, draw) => { for (let i = 0; i < n; i++) draw((w * (i + 0.5)) / n, i); };
/** A small board that stands or hangs somewhere. */
const note = (f, name, p, o = {}) => f.picture(name, { p, glow: 0.5, ...o });

const GOODS = {
  // Sleeves in racks: the good ones face the street.
  vinyl(f, w) {
    const tones = ['#e2538a', '#f0c25a', '#2f86a6', '#d8452c', '#38a08a', '#7a4fb0', '#f4f1e8', '#e98a3a'];
    f.box(w - 0.2, 0.05, 0.42, '#6a4a30', { p: [w / 2, 0.03, -0.3], bevel: 0, mat: 'wood', glow: 0.1 });
    row(w - 0.3, Math.round(w / 0.42), (x, i) => {
      f.box(0.34, 0.34, 0.02, tones[(i * 3) % 8], { p: [x + 0.15, 0.25, -0.24], r: [-0.22, 0, 0], ...LIT });
      f.cyl(0.1, 0.1, 0.026, tones[(i * 5 + 2) % 8], { p: [x + 0.15, 0.25, -0.236], r: [HALF_PI - 0.22, 0, 0], seg: 8, glow: 0.3 });
      if (i % 2) f.box(0.32, 0.32, 0.02, tones[(i * 5 + 1) % 8], { p: [x + 0.17, 0.27, -0.3], r: [-0.22, 0, 0.04], ...LIT });
    });
  },
  chicken(f, w) {
    row(w, 3, (x, i) => {
      if (i === 1) { // the helmet of the founder
        f.cyl(0.05, 0.12, 0.24, '#3a3c42', { p: [x, 0.12, -0.3], seg: 8 });
        f.dome(0.21, '#d8232a', { p: [x, 0.25, -0.3], seg: 10, glow: 0.3 });
        f.box(0.42, 0.03, 0.44, '#f4f1e8', { p: [x, 0.25, -0.28], ...LIT });
        return;
      }
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; f.card(0.137, 0.36, k % 2 ? '#d8232a' : '#fff6e4', { p: [x + Math.sin(a) * 0.165, 0.18, -0.3 + Math.cos(a) * 0.165], r: [0, a, 0], glow: 0.34 }); }
      for (let k = 0; k < 7; k++) bead(f, 0.085, k % 2 ? '#c9812c' : '#b06a22', { p: [x + Math.cos(k * 2.4) * 0.04 * Math.sqrt(k * 2), 0.38 + (k < 3 ? 0.08 : 0), -0.3 + Math.sin(k * 2.4) * 0.04 * Math.sqrt(k * 2)], fine: 1, s: [1, 0.8, 1.2], glow: 0.3 });
    });
    note(f, 'open', [w - 0.42, 1.3, -0.03], { glow: 1.1 });
  },
  // On ice, looking surprised.
  chippy(f, w) {
    f.box(w - 0.3, 0.1, 0.44, '#cfe6ee', { p: [w / 2, 0.05, -0.31], ...LIT });
    row(w - 0.4, 5, (x, i) => {
      const t = ['#8fa3ae', '#e98a5a', '#8fa3ae', '#c9b45a', '#e98a5a'][i];
      const turn = i % 2 ? 1 : -1;
      bead(f, 1, t, { p: [x + 0.2, 0.17, -0.3], s: [0.24, 0.08, 0.07], fine: 1, r: [0, turn * 0.3, 0], glow: 0.26 });
      f.slab([[0, 0], [0.13, 0.1], [0.1, 0], [0.13, -0.1]], 0.02, shade(t, 0.8), { p: [x + 0.2 + turn * 0.21, 0.17, -0.36], r: [0, turn > 0 ? 0 : Math.PI, 0], glow: 0.26 });
      bead(f, 0.024, '#fdfaf2', { p: [x + 0.2 - turn * 0.17, 0.2, -0.245], glow: 0.4 });
    });
    for (const x of [0.3, w - 0.3]) bead(f, 0.07, '#f0d23a', { p: [x, 0.14, -0.2], s: [1.3, 1, 1], fine: 1, glow: 0.3 });
    note(f, 'hygiene', [0.3, 1.3, -0.03]);
  },
  hair(f, w) {
    const heads = [['#7a4a30', '#17131a'], ['#a5714f', '#e2538a'], ['#5a3626', '#c9812c'], ['#d9a888', '#3f5f9a'], ['#7a4a30', '#8a2a5a']];
    row(w, 5, (x, i) => {
      const [skin, hair] = heads[i];
      f.cyl(0.05, 0.1, 0.16, '#f4f1e8', { p: [x, 0.08, -0.3], seg: 7, glow: 0.2 });
      bead(f, 0.12, skin, { p: [x, 0.28, -0.29], fine: 2, s: [0.9, 1.15, 0.95], glow: 0.2 });
      if (i % 2) { // braids
        bead(f, 0.14, hair, { p: [x, 0.33, -0.32], fine: 2, s: [1, 0.95, 0.95], mat: 'cloth', glow: 0.24 });
        for (const s of [-1, 0, 1]) f.capsule(0.03, 0.3, hair, { p: [x + s * 0.11, 0.16, -0.24 - Math.abs(s) * 0.02], r: [0, 0, s * 0.12], seg: 4, mat: 'cloth', glow: 0.24 });
      } else bead(f, i === 0 ? 0.25 : 0.2, hair, { p: [x, 0.42, -0.34], fine: 2, mat: 'cloth', glow: 0.24 });
    });
    note(f, 'open', [w - 0.42, 1.34, -0.03], { glow: 1.1 });
  },
  parcels(f, w) {
    let x = 0.26;
    [[0.42, 0.3, 0], [0.34, 0.44, 0.2], [0.5, 0.24, -0.1], [0.36, 0.34, 0.1]].forEach(([a, b, turn], i) => {
      f.box(a, b, 0.32, ['#c0904f', '#b07f42', '#c99a5a', '#b8894a'][i], { p: [x, b / 2, -0.32], r: [0, turn, 0], ...LIT, mat: 'plaster' });
      f.box(a + 0.004, 0.05, 0.325, '#e6d29c', { p: [x, b * 0.6, -0.32], r: [0, turn, 0], ...LIT });
      if (i !== 1) f.box(a * 0.7, 0.2, 0.24, '#d0a466', { p: [x + 0.02, b + 0.1, -0.34], r: [0, turn + 0.4, 0], ...LIT, mat: 'plaster' });
      x += a + 0.06;
    });
    note(f, 'label', [w - 0.44, 0.3, -0.1], { w: 0.5, h: 0.4 });
    note(f, 'open', [w - 0.4, 1.32, -0.03], { glow: 1.1 });
  },
  phones(f, w) {
    const tones = ['#58c0d8', '#e2538a', '#8ff0d0', '#f0c25a', '#7a8fe0'];
    for (const [y, z] of [[0, -0.16], [0.22, -0.36]]) {
      f.box(w - 0.2, 0.2 + y, 0.18, '#2a2c33', { p: [w / 2, (0.2 + y) / 2, z], bevel: 0, mat: 'plastic', glow: 0.12 });
      row(w - 0.3, 9, (x, i) => {
        f.box(0.12, 0.23, 0.02, '#101116', { p: [x + 0.15, 0.32 + y, z], r: [-0.3, 0, 0], bevel: 0 });
        f.card(0.1, 0.2, tones[(i * 3 + (y ? 2 : 0)) % 5], { p: [x + 0.15, 0.325 + y, z + 0.013], r: [-0.3, 0, 0], glow: 1 });
      });
    }
    note(f, 'open', [0.36, 1.36, -0.03], { glow: 1.1 });
  },
  // Three who have been to more weddings than anybody.
  saris(f, w) {
    row(w, 4, (x, i) => {
      const [silk, gold, blouse] = [['#c22a72', '#f0c25a', '#5a1a4a'], ['#2f7a5a', '#f0c25a', '#c9762c'], ['#24508c', '#e9e2d2', '#7a1f4a'], ['#e2762c', '#f2d472', '#8a1f3a']][i];
      f.cyl(0.13, 0.27, 0.92, silk, { p: [x, 0.46, -0.32], seg: 9, mat: 'cloth', glow: 0.26 });
      f.cyl(0.274, 0.28, 0.09, gold, { p: [x, 0.05, -0.32], seg: 9, open: true, glow: 0.4 });
      f.cyl(0.15, 0.13, 0.34, blouse, { p: [x, 1.08, -0.32], seg: 8, mat: 'cloth', glow: 0.24 });
      f.cyl(0.05, 0.06, 0.12, '#d9c8b0', { p: [x, 1.3, -0.32], seg: 6, glow: 0.2 });
      bead(f, 0.09, '#d9c8b0', { p: [x, 1.43, -0.32], fine: 1, s: [0.9, 1.2, 0.95], glow: 0.2 });
      // the end of the cloth, over the shoulder and down again
      f.box(0.13, 0.62, 0.02, silk, { p: [x - 0.02, 1.0, -0.17], r: [-0.12, 0, 0.5], bevel: 0, mat: 'cloth', glow: 0.32 });
      f.box(0.03, 0.62, 0.024, gold, { p: [x + 0.05, 1.03, -0.165], r: [-0.12, 0, 0.5], bevel: 0, glow: 0.42 });
      f.box(0.15, 0.5, 0.05, silk, { p: [x - 0.17, 1.08, -0.36], r: [0, 0, -0.1], bevel: 0, mat: 'cloth', glow: 0.26 });
    });
  },
  mithai(f, w) {
    row(w, 4, (x, i) => {
      f.box(0.62, 0.03, 0.42, '#d9b25a', { p: [x, 0.12, -0.3], bevel: 0, mat: 'metal', glow: 0.3 });
      f.cyl(0.05, 0.14, 0.11, '#d9b25a', { p: [x, 0.055, -0.3], seg: 7, mat: 'metal', glow: 0.2 });
      if (i % 2) for (let k = 0; k < 9; k++) f.box(0.13, 0.08, 0.13, ['#8fbf5a', '#f3a3b8', '#fff4e0'][(k + i) % 3], { p: [x - 0.17 + (k % 3) * 0.17, 0.18 + (k > 5 ? 0.085 : 0), -0.4 + (Math.floor(k / 3) % 2) * 0.18 + (k > 5 ? 0.09 : 0)], ...LIT });
      else {
        const pile = [[4, 0], [3, 1], [2, 2], [1, 3]];
        for (const [n, j] of pile) for (let k = 0; k < n; k++) bead(f, 0.085, j % 2 ? '#f4a63a' : '#f0922a', { p: [x + (k - (n - 1) / 2) * 0.15, 0.21 + j * 0.125, -0.28 - (k % 2) * 0.04], fine: 1, glow: 0.34 });
      }
    });
    note(f, 'open', [w - 0.4, 1.3, -0.03], { glow: 1.1 });
  },
  basko(f, w) {
    const fruit = ['#d8332a', '#f0922a', '#8fbf3a', '#f0cf3c', '#7a3f8a'];
    row(w, Math.round(w / 0.5), (x, i) => {
      f.box(0.44, 0.16, 0.36, '#a87a45', { p: [x, 0.1, -0.3], r: [0.2, 0, 0], ...LIT, mat: 'wood' });
      for (let k = 0; k < 9; k += f.least > 0.08 ? 2 : 1) bead(f, f.least > 0.08 ? 0.086 : 0.07, fruit[i % 5], { p: [x - 0.14 + (k % 3) * 0.14, 0.21 - (Math.floor(k / 3) - 1) * 0.024, -0.42 + Math.floor(k / 3) * 0.13], fine: 0, glow: 0.3 });
    });
    note(f, 'open', [w - 0.32, 1.36, -0.03], { glow: 1.1 });
  },
};

export function windowGoods(f, { x, w, name }) {
  f.group([x, KERB + STALL + 0.012, 0], null, () => GOODS[name]?.(f, w));
}

/** Two rows of trolleys pushed into each other, in the bay beside the door of Basko. One of them has a wheel that works. */
export function trolleys(f, { x, w }, detail) {
  const wire = '#c3c8ce';
  const n = detail > 1 ? 5 : 3;
  for (const s of [0, 1]) {
    for (let i = 0; i < n; i++) {
      f.group([x + w * (s ? 0.72 : 0.28), KERB, -0.28 - i * 0.22], [0, 0, 0], () => {
        const o = { mat: 'metal', glow: 0.14, seg: 4 };
        for (const k of [-1, 1]) {
          strut(f, [k * 0.27, 0.98, 0.1], [k * 0.23, 0.14, 0], 0.018, wire, o);
          strut(f, [k * 0.27, 0.95, 0.06], [k * 0.23, 0.82, -0.62], 0.016, wire, o);
          if (i === n - 1 || !detail) continue;
          strut(f, [k * 0.25, 0.46, 0.04], [k * 0.21, 0.5, -0.5], 0.014, wire, o);
        }
        f.box(0.62, 0.06, 0.06, '#e2621c', { p: [0, 1.0, 0.12], bevel: 0, glow: 0.24 });
        for (let k = 0; k < (i ? 2 : 5); k++) f.box(0.5, 0.014, 0.014, wire, { p: [0, 0.48 + k * (i ? 0.38 : 0.1), 0.05], bevel: 0, mat: 'metal', glow: 0.14 });
        if (!i) for (let k = 0; k < 7; k++) f.box(0.014, 0.44, 0.014, wire, { p: [-0.21 + k * 0.07, 0.68, 0.05], bevel: 0, mat: 'metal', glow: 0.14 });
        for (const k of [-1, 1]) f.cyl(0.06, 0.06, 0.04, '#17181a', { p: [k * 0.22, 0.07, 0.0], r: [0, 0, HALF_PI], seg: 7, mat: 'rubber' });
      });
    }
  }
  // Rails that keep them apart, and what it says on the wall behind.
  for (const k of [0.04, 0.5, 0.96]) f.box(0.05, 0.05, 1.3, STEEL, { p: [x + w * k, KERB + 0.5, -0.9], bevel: 0, mat: 'metal' });
  f.picture('trolleys', { p: [x + w / 2, KERB + 1.75, -1.68], glow: 0.55 });
}
