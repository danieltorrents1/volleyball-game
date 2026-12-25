// What lies beyond the estate: towers with their lights on, cranes that never leave, clouds with the last light
// under them, and a moon. Flat shapes in their own colours, one mesh and no ink.
import { Batch, seeded } from '../kit.js';

const TAU = Math.PI * 2;
const LAYERS = [
  // distance, how many, lowest, highest, colour at the foot, colour at the top
  [118, 58, 9, 26, '#7d5673', '#5d4a78'],
  [92, 46, 7, 21, '#5a4468', '#40396a'],
  [66, 34, 5, 13, '#3c335a', '#2a2a55'],
];
const LIT = ['#ffcf70', '#ffb347', '#ffe2a0', '#9ccfff'];

export function skyline(kit, halo) {
  const b = new Batch();
  const rnd = seeded(2121);
  const flat = { glow: 1, ink: false, bevel: 0 };
  const facing = (a, r, y, fn) => b.group([Math.sin(a) * r, y, Math.cos(a) * r], [0, a + Math.PI, 0], fn);
  LAYERS.forEach(([r, n, low, high, foot, top], layer) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd() * 0.7) / n) * TAU;
      const w = 5 + rnd() * 7;
      const h = low + (high - low) * rnd() ** 1.7;
      facing(a, r, 0, () => {
        b.box(w, h, 1, foot, { p: [0, h / 2, 0], to: top, ...flat });
        if (rnd() < 0.4) b.box(w * 0.35, 1.6, 1, top, { p: [w * 0.15, h + 0.8, 0], ...flat });
        const s = layer === 2 ? 0.55 : 0.8;
        for (let k = 0; k < (layer ? 9 : 5); k++) {
          const [x, y] = [Math.round((rnd() - 0.5) * (w / 1.6 - 1)) * 1.6, 1.5 + Math.floor(rnd() * ((h - 2) / 1.9)) * 1.9];
          if (y < h - 1) b.box(s, s * 1.1, 0.1, LIT[Math.floor(rnd() * 4)], { p: [x, y, 0.56], ...flat });
        }
      });
    }
  });
  // A few towers of the estate's own family stand nearer.
  for (const [a, r, w, h] of [[2.3, 58, 9, 28], [3.0, 74, 7, 19], [0.62, 52, 9, 27], [-1.25, 60, 9, 31], [-1.95, 56, 8, 22], [1.2, 60, 9, 25]]) {
    facing(a, r, 0, () => {
      b.box(w, h, 2, '#2f2c55', { p: [0, h / 2, 0], to: '#34356a', ...flat });
      b.box(w * 0.4, 1.8, 2, '#2a2a55', { p: [0, h + 0.9, 0], ...flat });
      for (let y = 2; y < h - 1; y += 2.1) {
        for (let x = -w / 2 + 1.1; x < w / 2 - 0.5; x += 1.5) if (rnd() < 0.36) b.box(0.8, 0.95, 0.1, LIT[Math.floor(rnd() * 4)], { p: [x, y, 1.02], ...flat });
      }
    });
  }
  for (const [a, r, h, turn] of [[3.32, 74, 30, 1], [2.95, 86, 36, -1], [0.2, 80, 33, 1], [-1.6, 78, 34, -1]]) {
    facing(a, r, 0, () => {
      const c = '#33305a';
      b.box(0.7, h, 0.7, c, { p: [0, h / 2, 0], ...flat });
      b.box(17, 0.6, 0.6, c, { p: [turn * 5, h, 0], ...flat });
      b.box(0.4, 4, 0.4, c, { p: [0, h + 2, 0], ...flat });
      b.box(11.4, 0.16, 0.2, c, { p: [turn * 5.4, h + 2, 0], r: [0, 0, turn * -0.36], ...flat });
      b.box(2.4, 1.7, 1, c, { p: [turn * -3, h - 0.8, 0], ...flat });
    });
    const k = r - 1;
    halo.push({ p: [Math.sin(a) * k, h + 4, Math.cos(a) * k], size: 1.7, kind: 'crane' });
    const tip = a - (turn * 13) / r;
    halo.push({ p: [Math.sin(tip) * k, h + 0.4, Math.cos(tip) * k], size: 1.2, kind: 'crane' });
  }
  // Clouds: rows of flat puffs, lit from below by the city.
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + rnd() * 0.3;
    const y = 34 + rnd() * 30;
    const s = 0.7 + rnd() * 0.9;
    facing(a, 132, y, () => {
      for (const [color, dy] of [['#a4607c', -1.1], ['#4a4180', 0]]) {
        for (let k = 0; k < 5; k++) {
          const R = [5, 7.5, 9, 6.6, 4.4][k] * s;
          b.cyl(R, R, 0.1, color, { p: [(k - 2) * 8 * s, dy * s, dy ? 0 : 0.4], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.34], seg: 14, ...flat });
        }
      }
    });
  }
  facing(2.8, 136, 58, () => {
    b.cyl(5, 5, 0.1, '#fff0c8', { r: [Math.PI / 2, 0, 0], seg: 24, ...flat });
    for (const [x, y, r] of [[-1.6, 1.2, 1.1], [1.5, -1.4, 0.8], [1.2, 2, 0.6]]) b.cyl(r, r, 0.1, '#ecd9ac', { p: [x, y, 0.2], r: [Math.PI / 2, 0, 0], seg: 12, ...flat });
  });
  for (let i = 0; i < 40; i++) {
    const a = rnd() * TAU;
    facing(a, 140, 50 + rnd() * 70, () => b.box(0.5, 0.5, 0.1, '#cfd6ff', { r: [0, 0, Math.PI / 4], ...flat }));
  }
  const mesh = kit.mesh(b, { ink: 0, cast: false, receive: false, fixed: true });
  mesh.material = mesh.material.clone();
  mesh.material.fog = false;
  mesh.material.onBeforeCompile = kit.toon().onBeforeCompile;
  mesh.material.customProgramCacheKey = () => 'estate-far';
  return mesh;
}
