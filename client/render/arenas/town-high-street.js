// Camlock High Street, what stands about in it: the 24 that goes nowhere, cars that have not moved for years, lamps, kiosks,
// roadworks at both ends, wires with other people's shoes on them. Everything solid fills its box of shared/town.js.
import { CARS, LAMPS } from '../../../shared/town.js';
import { shade } from '../kit.js';
import { bead, strut } from './town-high-shapes.js';

const HALF_PI = Math.PI / 2;
const KERB = 0.12;
const IRON = '#1d2422';
const STEEL = '#b9bfc6';
const RUBBER = '#1a1a1c';
const GLASS = '#10151c';

// ------------------------------------------------------------------------------------------------
// Lamps

/** An old street lamp, painted green so often that its ornaments have gone round. Its lantern is where town.js puts the light. */
export function lamp(f, x, z, detail) {
  // The one under the railway bridge had to have its head taken off, like some lorries.
  const top = Math.abs(x) < 6 && z < -29 && z > -36 ? 4.3 : 5;
  const o = { open: true, mat: 'paint' };
  f.group([x, 0, z], null, () => {
    f.cyl(0.1, 0.13, 0.4, IRON, { p: [0, 0.2, 0], seg: 6, ...o });
    f.cyl(0.05, 0.08, top - 0.9, '#2c3a35', { p: [0, 0.4 + (top - 0.9) / 2, 0], seg: 6, ...o });
    if (detail) for (const [y, r] of [[0.42, 0.115], [top - 0.92, 0.075]]) f.cyl(r, r, 0.06, '#d9b25a', { p: [0, y, 0], seg: 6, mat: 'metal' });
    if (detail > 1) f.box(0.62, 0.04, 0.04, IRON, { p: [0, top - 0.84, 0], bevel: 0, mat: 'paint' }); // for the ladder
    // The lantern: four panes that lean outwards, a hat, a knob.
    f.group([0, top, 0], [0, Math.PI / 4, 0], () => {
      f.cyl(0.21, 0.12, 0.44, '#ffc46a', { p: [0, -0.24, 0], seg: 4, open: true, glow: 1.5 });
      f.cyl(0.14, 0.09, 0.08, IRON, { p: [0, -0.5, 0], seg: 4, ...o });
      f.cyl(0.04, 0.27, 0.16, IRON, { p: [0, 0.06, 0], seg: 4, ...o });
      if (detail) for (const [i, k] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) strut(f, [i * 0.12, -0.46, k * 0.12], [i * 0.215, -0.02, k * 0.215], 0.013, IRON, { seg: 3 });
      if (detail) bead(f, 0.055, '#d9b25a', { p: [0, 0.17, 0] });
    });
  });
}

/** Two baskets of flowers on a lamp, out of reach of everybody who would like them for free. */
export function baskets(f, x, z, tones, detail) {
  if (!detail) return;
  f.group([x, 3.42, z], null, () => {
    f.box(0.05, 0.05, 1.3, IRON, { p: [0, 0.34, 0], bevel: 0 });
    for (const s of [-1, 1]) {
      f.cyl(0.3, 0.12, 0.24, '#4a3626', { p: [0, -0.1, s * 0.6], seg: 7, open: true, mat: 'wood' });
      bead(f, 0.33, '#46683a', { p: [0, 0.02, s * 0.6], s: [1, 0.66, 1], fine: detail > 1 ? 1 : 0, mat: 'foliage', glow: 0.1 });
      for (let k = 0; k < (detail > 1 ? 16 : 8); k++) {
        const a = k * 2.4;
        const r = 0.1 + 0.24 * ((k * 0.37) % 1);
        const low = k % 4 === 3;
        bead(f, 0.07 + 0.02 * (k % 2), k % 5 === 4 ? '#5f8a44' : tones[k % tones.length], { p: [Math.cos(a) * (low ? 0.31 : r), low ? -0.16 : 0.24 - r * 0.6, s * 0.6 + Math.sin(a) * (low ? 0.31 : r)], glow: 0.26 });
      }
      strut(f, [0, 0.32, s * 0.6], [0, 0.1, s * 0.6], 0.012, IRON, { seg: 3 });
    }
  });
}

export function lamps(f, within, detail) {
  for (const [x, z] of LAMPS) if (within(x, z)) lamp(f, x, z, detail);
}

// ------------------------------------------------------------------------------------------------
// Number 24

export function bus(f, detail) {
  const red = '#c22a2c';
  const [w, l, h] = [2.5, 10.5, 4.3];
  f.group([2.1, 0, 27.75], null, () => { // its nose points south, +z
    // Body with round shoulders, drawn as one long profile. Its bevel goes round the outside, so the outline starts out smaller.
    const b = detail ? 0.05 : 0;
    const [a, r, t] = [w / 2 - 0.01 - b, 0.24, h - 0.02 - b];
    f.slab([[-a, 0.34 + b], [a, 0.34 + b], [a, t - r], [a - 0.07, t - 0.07], [a - r, t], [-a + r, t], [-a + 0.07, t - 0.07], [-a, t - r]], l - 0.04, red, { bevel: b, wet: 0.6 });
    f.box(w - 0.2, 0.3, l - 0.5, '#17181a', { p: [0, 0.32, 0], bevel: 0 });
    f.box(w + 0.015, 0.14, l + 0.01, '#e9dcc0', { p: [0, 2.24, 0], bevel: 0 }); // the cream band between the decks
    f.box(w + 0.01, 0.16, l + 0.005, shade(red, 0.62), { p: [0, 0.42, 0], bevel: 0 });
    const pane = (x, y, z, pw, ph, yaw, tone = GLASS) => f.card(pw, ph, tone, { p: [x, y, z], r: [0, yaw, 0], mat: 'glass', to: '#3a4c60', glow: 0.1, wet: 0.9 });
    const X = w / 2 + 0.012;
    for (const s of [-1, 1]) {
      const yaw = (s * Math.PI) / 2;
      // Upstairs one long row, downstairs with a gap for the doors on the side of the pavement.
      for (let i = 0; i < 7; i++) pane(s * X, 2.98, -4.42 + i * 1.42, 1.32, 0.86, yaw);
      for (let i = 0; i < 6; i++) if (!(s > 0 && (i === 5 || i === 2))) pane(s * X, 1.52, -3.7 + i * 1.42, 1.32, 0.94, yaw);
      f.picture('busad', { p: [s * (X + 0.004), 2.24, 0.4], r: [0, yaw, 0], w: 3.1, h: 0.52, glow: 0.14 });
    }
    // Doors: glass from top to bottom, folded shut.
    for (const z of [3.42, -0.86]) for (const k of [-0.31, 0.31]) { pane(X + 0.002, 1.24, z + k, 0.56, 1.62, HALF_PI); f.box(0.02, 1.74, 0.05, '#17181a', { p: [X, 1.24, z + k - 0.3], bevel: 0 }); }
    // The front: two great panes, the blind, lamps that are off, a grin.
    const Z = l / 2 + 0.006;
    pane(0, 1.5, Z, 2.18, 1.14, 0);
    pane(0, 3.16, Z, 2.18, 0.86, 0);
    f.box(2.26, 0.5, 0.05, '#0d0d10', { p: [0, 2.45, Z - 0.012], bevel: 0.01 });
    f.picture('blind', { p: [0, 2.45, Z + 0.02], w: 1.86, h: 0.44, glow: 0.92 });
    for (const s of [-1, 1]) {
      f.cyl(0.13, 0.13, 0.05, '#cfd6dc', { p: [s * 0.9, 0.74, Z], r: [HALF_PI, 0, 0], seg: 12, mat: 'glass', wet: 0.8 });
      f.cyl(0.075, 0.075, 0.06, '#e98a2c', { p: [s * 0.62, 0.74, Z], r: [HALF_PI, 0, 0], seg: 8 });
      f.box(0.05, 0.04, 0.3, RUBBER, { p: [s * 1.2, 2.66, l / 2 - 0.02], bevel: 0 });
      f.box(0.2, 0.36, 0.08, RUBBER, { p: [s * 1.13, 2.86 - 0.36, l / 2 + 0.05], bevel: 0.02 });
      strut(f, [s * 0.3, 0.98, Z + 0.015], [s * 0.8, 1.7, Z + 0.015], 0.012, '#0b0b0d', { seg: 3 });
    }
    f.box(1.1, 0.07, 0.03, '#17181a', { p: [0, 0.62, Z], bevel: 0 });
    // The back: engine lid, number, the lamps one sees when one has just missed it.
    f.group([0, 0, -l / 2 - 0.006], [0, Math.PI, 0], () => {
      f.card(1.9, 0.9, '#a82426', { p: [0, 1.0, 0] });
      for (let i = 0; i < 6; i++) f.box(1.5, 0.05, 0.02, '#6a1416', { p: [0, 0.72 + i * 0.11, 0.006], bevel: 0 });
      f.picture('number', { p: [-0.72, 1.84, 0.006], w: 0.5, h: 0.32, glow: 0.8 });
      f.card(1.9, 0.82, GLASS, { p: [0, 3.02, 0], mat: 'glass', to: '#2c3a4a', wet: 0.9 });
      for (const s of [-1, 1]) for (const [y, t] of [[1.26, '#d8232a'], [1.02, '#e98a2c'], [0.8, '#d8232a']]) f.cyl(0.075, 0.075, 0.04, t, { p: [s * 1.07, y, 0], r: [HALF_PI, 0, 0], seg: 8, glow: 0.3 });
      f.picture('p-room', { p: [0.66, 1.86, 0.008], r: [0, 0, 0.06], w: 0.34, h: 0.42, glow: 0.12 });
    });
    for (const z of [1.94, -3.2]) for (const s of [-1, 1]) {
      f.box(0.03, 0.62, 1.26, '#0e0e10', { p: [s * (w / 2 - 0.004), 0.62, z], bevel: 0 });
      f.cyl(0.5, 0.5, 0.3, RUBBER, { p: [s * (w / 2 - 0.13), 0.5, z], r: [0, 0, HALF_PI], seg: detail ? 16 : 10, mat: 'rubber' });
      f.cyl(0.27, 0.27, 0.32, '#8f959c', { p: [s * (w / 2 - 0.13), 0.5, z], r: [0, 0, HALF_PI], seg: detail ? 10 : 6, mat: 'metal' });
    }
    // Nobody has come to fetch it, and somebody has moved in upstairs.
    f.box(1.2, 0.05, 1.9, '#3a5a8a', { p: [0.1, h + 0.0, -1.4], r: [0, 0.12, 0], bevel: 0, mat: 'cloth' });
    f.box(0.6, 0.4, 0.5, '#a87a45', { p: [0.2, h + 0.18, 0.4], r: [0, 0.5, 0], bevel: 0, mat: 'plaster' });
  });
}

// ------------------------------------------------------------------------------------------------
// Cars. `x`: 0 = as it was left, 1 = a window behind a bin bag, 2 = lives under a cover, 3 = a taxi's younger brother

const PAINTS = ['#3f7f8f', '#c9a227', '#7f8d9c', '#b0402f', '#4f6a4a', '#d9d4c6', '#6a4a7a'];
/** i: number of a car of the map, or { x, z, along, tone, bare }: bare = somebody has had its wheels off. */
export function car(f, i, detail) {
  const { x, z, along, tone = PAINTS[i % PAINTS.length], bare = false } = typeof i === 'object' ? i : CARS[i];
  // Built with its nose towards +x, then turned into its parking space.
  const turned = i % 2 ? Math.PI : 0;
  f.group([x, 0, z], [0, along ? turned : turned - HALF_PI, 0], () => {
    const van = i === 3 || i === 5;
    const wheels = [[-1.26, 0.32], [1.28, 0.32]];
    const b = detail ? 0.05 : 0; // the bevel goes round the outside
    const arch = (c) => [[c + 0.42, 0.3 + b], [c + 0.36, 0.52 + b], [c + 0.17, 0.66 + b], [c - 0.17, 0.66 + b], [c - 0.36, 0.52 + b], [c - 0.42, 0.3 + b]];
    const X = 2.03 - b;
    f.slab([[-X, 0.5], [-X, 0.72], [-X + 0.12, 0.86 - b], [-1.3, 0.92 - b], [1.05, 0.91 - b], [1.66, 0.82 - b], [X - 0.06, 0.7 - b], [X, 0.5], [X - 0.04, 0.3 + b], ...arch(wheels[1][0]), ...arch(wheels[0][0]), [-X + 0.04, 0.3 + b]], 1.7, tone, { bevel: b, wet: 0.7 });
    if (!bare) for (const [c] of wheels) f.box(0.8, 0.5, 1.5, '#0d0d0f', { p: [c, 0.42, 0], bevel: 0 });
    // The cabin, all of glass, with its roof and its pillars.
    const [back, front] = van ? [-1.22, 0.95] : [-1.3, 1.02];
    const roof = van ? [[-1.12, 1.4], [0.5, 1.4]] : [[-0.82, 1.4], [0.24, 1.4]];
    f.slab([[back, 0.9], [front, 0.88], [roof[1][0], 1.36], [roof[0][0], 1.36]], 1.4, GLASS, { mat: 'glass', wet: 0.9, to: '#33445a', glow: 0.06 });
    f.box(roof[1][0] - roof[0][0] + 0.06, 0.05, 1.42, tone, { p: [(roof[0][0] + roof[1][0]) / 2, 1.385, 0], bevel: detail ? 0.02 : 0, wet: 0.7 });
    for (const s of [-1, 1]) {
      const q = s * 0.715;
      strut(f, [front, 0.9, q], [roof[1][0], 1.38, q * 0.98], 0.032, tone, { seg: 4 });
      strut(f, [back, 0.9, q], [roof[0][0], 1.38, q * 0.98], 0.045, tone, { seg: 4 });
      strut(f, [-0.16, 0.9, q], [-0.16, 1.38, q * 0.98], 0.035, tone, { seg: 4 });
      if (detail) {
        for (const d of [-0.84, -0.16, 0.8]) f.box(0.012, 0.46, 0.006, shade(tone, 0.5), { p: [d, 0.62, s * 0.852], bevel: 0 });
        for (const d of [-0.32, 0.64]) f.box(0.14, 0.03, 0.03, shade(tone, 0.66), { p: [d, 0.76, s * 0.86], bevel: 0 });
        f.box(1.72, 0.05, 0.02, shade(tone, 0.6), { p: [0.0, 0.44, s * 0.852], bevel: 0 });
      }
      f.box(0.12, 0.1, 0.12, shade(tone, 0.8), { p: [0.72, 0.98, s * 0.8], bevel: 0 });
      if (!bare) for (const [cx, r] of wheels) {
        f.cyl(r, r, 0.2, RUBBER, { p: [cx, r, s * 0.735], r: [HALF_PI, 0, 0], seg: detail > 1 ? 14 : 9, mat: 'rubber' });
        f.cyl(r * 0.6, r * 0.6, 0.21, i === 1 ? '#17181a' : '#a5abb2', { p: [cx, r, s * 0.737], r: [HALF_PI, 0, 0], seg: detail ? 7 : 5, mat: 'metal' });
      }
      f.box(0.05, 0.15, 0.34, '#f1f5f7', { p: [2.012, 0.62, s * 0.6], bevel: 0, wet: 0.8, glow: 0.3 });
      f.box(0.05, 0.07, 0.34, '#e98a2c', { p: [2.012, 0.5, s * 0.6], bevel: 0, glow: 0.2 });
      f.box(0.05, 0.2, 0.26, '#c01c22', { p: [-2.012, 0.66, s * 0.62], bevel: 0, glow: 0.3 });
    }
    f.box(0.04, 0.13, 0.8, '#121316', { p: [2.012, 0.62, 0], bevel: 0 }); // grille
    f.box(0.1, 0.15, 1.66, '#1a1b1e', { p: [2.0, 0.38, 0], bevel: 0 });
    f.box(0.1, 0.15, 1.66, '#1a1b1e', { p: [-2.0, 0.38, 0], bevel: 0 });
    f.box(0.02, 0.11, 0.52, '#f4f1e8', { p: [2.056, 0.4, 0], bevel: 0, glow: 0.24 });
    f.box(0.02, 0.11, 0.52, '#f0c23a', { p: [-2.056, 0.4, 0], bevel: 0, glow: 0.24 });
    if (detail > 1) for (const z of [-0.36, 0.3]) f.box(0.012, 0.012, 0.6, '#0b0b0d', { p: [front - 0.12, 0.97, z], r: [0, 0.16, 0], bevel: 0 });
    LIFE[i]?.(f, tone, detail);
  });
}
/** What makes each of them somebody's. */
const LIFE = [
  // A ticket for every week it has stood here.
  (f) => { for (let k = 0; k < 6; k++) f.box(0.13, 0.008, 0.18, k % 2 ? '#f0c23a' : '#f4f1e8', { p: [0.8 - (k % 3) * 0.055, 1.0 + (k % 3) * 0.045, -0.44 + k * 0.16], r: [0.1 * (k % 2), k * 0.5, -0.74], bevel: 0, glow: 0.25 }); },
  // Three stripes too many and a wing that makes it no faster.
  (f) => { for (const s of [-1, 1]) f.box(0.05, 0.16, 0.04, '#17181a', { p: [-1.86, 0.98, s * 0.5], bevel: 0 }); f.box(0.26, 0.03, 1.5, '#17181a', { p: [-1.88, 1.07, 0], r: [0, 0, 0.12], bevel: 0 }); for (const z of [-0.17, 0.17]) { f.box(1.0, 0.006, 0.2, '#17181a', { p: [1.4, 0.905, z], r: [0, 0, -0.12], bevel: 0 }); f.box(1.1, 0.006, 0.2, '#17181a', { p: [-0.3, 1.414, z], bevel: 0 }); } },
  // Window: a bin bag. Door: from another car.
  (f) => { f.box(0.66, 0.4, 0.02, '#17181c', { p: [0.34, 1.12, 0.722], r: [-0.05, 0, 0], bevel: 0, mat: 'nylon', wet: 0.6 }); for (const [x, r] of [[0.06, 0.4], [0.62, -0.3]]) f.box(0.05, 0.2, 0.006, '#d9c79a', { p: [x, 1.2, 0.736], r: [0, 0, r], bevel: 0 }); f.box(0.96, 0.44, 0.012, '#d9d4c6', { p: [0.36, 0.7, 0.838], bevel: 0, mat: 'paint' }); },
  // Everything he owns, on the roof. He is only waiting for the bus to move.
  (f, tone, detail) => { f.box(1.3, 0.22, 1.1, '#cfc6b4', { p: [-0.3, 1.53, 0], r: [0, 0.06, 0], bevel: 0.05, mat: 'cloth' }); f.box(0.5, 0.36, 0.7, '#8a5a34', { p: [-0.6, 1.82, 0.1], r: [0, 0.3, 0], bevel: 0, mat: 'wood' }); if (detail) { f.cyl(0.16, 0.1, 0.24, '#e9b13f', { p: [0.14, 1.76, -0.2], seg: 8, glow: 0.1 }); for (const x of [-0.7, 0.1]) f.box(0.05, 0.3, 1.16, '#c3472f', { p: [x, 1.55, 0], bevel: 0 }); } },
  (f) => { for (let k = 0; k < 4; k++) f.box(0.13, 0.008, 0.18, '#f0c23a', { p: [0.78, 1.02 + (k % 2) * 0.05, -0.3 + k * 0.2], r: [0, k * 0.4, -0.74], bevel: 0, glow: 0.25 }); },
  // On bricks, for a rest.
  (f) => { f.box(0.5, 0.28, 0.02, '#17181c', { p: [-0.5, 1.12, 0.722], bevel: 0, mat: 'nylon', wet: 0.6 }); },
  (f) => { f.box(1.8, 0.012, 0.1, '#f4f1e8', { p: [0, 0.7, 0.85], r: [HALF_PI, 0, 0], bevel: 0 }); },
];

// ------------------------------------------------------------------------------------------------
// Small things with a box of their own

export function shelter(f, detail) {
  const [x, z0, z1] = [5.55, 25.5, 29.5];
  const mid = (z0 + z1) / 2;
  for (const z of [z0 + 0.05, mid, z1 - 0.05]) f.box(0.09, 2.36, 0.09, '#2a2c33', { p: [x, KERB + 1.18, z], bevel: 0, mat: 'paint' });
  for (const z of [(z0 + mid) / 2, (z1 + mid) / 2]) {
    f.glass.box(0.02, 1.7, 1.88, '#9fc4d0', { p: [x, 1.42, z], bevel: 0, mat: 'glass', glow: 0.12 });
    f.box(0.04, 0.06, 1.9, '#2a2c33', { p: [x, 0.55, z], bevel: 0 });
    f.box(0.04, 0.06, 1.9, '#2a2c33', { p: [x, 2.29, z], bevel: 0 });
  }
  f.box(0.12, 0.06, 3.6, '#d8452c', { p: [x - 0.09, 0.86, mid], bevel: 0.02, mat: 'plastic' }); // to lean on: sitting is what they do not want
  f.box(1.5, 0.09, 4.3, '#2a2c33', { p: [x - 0.6, 2.62, mid], r: [0, 0, 0.03], bevel: 0.02, mat: 'paint' });
  f.box(0.05, 0.2, 4.3, '#c22a2c', { p: [x - 1.34, 2.62, mid], bevel: 0 });
  f.box(0.9, 0.02, 3.4, '#fff0d0', { p: [x - 0.6, 2.555, mid], r: [0, 0, 0.03], bevel: 0, glow: 1.3 });
  for (const s of [0, 1]) f.picture('boxing', { p: [x - 0.6, 2.86, s ? z1 + 0.16 : z0 - 0.16], r: [0, s ? 0 : Math.PI, 0], w: 1.2, h: 0.28, glow: 0.6 });
  for (const s of [0, 1]) f.box(1.24, 0.32, 0.04, '#15131d', { p: [x - 0.6, 2.86, s ? z1 + 0.13 : z0 - 0.13], bevel: 0 });
  // The stop's own flag, over the kerb.
  f.box(0.05, 0.05, 1.0, '#2a2c33', { p: [x - 1.3, 3.36, z1 + 0.3], bevel: 0 });
  f.box(0.05, 0.8, 0.05, '#2a2c33', { p: [x - 1.3, 3.0, z1 - 0.1], bevel: 0 });
  f.group([x - 1.3, 3.0, z1 + 0.44], [0, 0, 0], () => { f.box(0.5, 0.66, 0.03, '#2a2c33', { bevel: 0 }); for (const s of [0, 1]) f.picture('stop', { p: [0, 0, s ? 0.018 : -0.018], r: [0, s ? 0 : Math.PI, 0], glow: 0.42 }); });
  if (detail) f.picture('p-cat', { p: [x - 0.018, 1.5, 28.9], r: [0, -HALF_PI, 0.05], glow: 0.2 });
}

export function kiosk(f, x, z, n) {
  f.box(0.34, 2.3, 1.0, '#1b2028', { p: [x, KERB + 1.15, z], bevel: 0.02, mat: 'paint', wet: 0.5 });
  f.box(0.35, 0.08, 1.0, '#8ff0d0', { p: [x, 2.46, z], bevel: 0, glow: 0.8 });
  for (const s of [-1, 1]) f.picture(s * n > 0 ? 'kiosk' : 'kiosk2', { p: [x + s * 0.176, KERB + 1.18, z], r: [0, (s * Math.PI) / 2, 0], h: 2.16, glow: 0.72 });
}

/** The road is up, as every year. The digger has been waiting for its driver since the clocks went back. */
export function works(f, s, detail) {
  const z = s < 0 ? -40.25 : 41.75;
  const face = -s; // where the street is
  f.group([0, 0, z], [0, face > 0 ? 0 : Math.PI, 0], () => {
    const boards = 8;
    const w = 12 / boards;
    for (let i = 0; i < boards; i++) {
      const x = -6 + (i + 0.5) * w;
      f.box(w - 0.02, 1.98, 0.08, i % 2 ? '#2f6a9a' : '#2a6090', { p: [x, 1.18, 0.18], bevel: 0, mat: 'wood', wet: 0.4 });
      if (detail) f.box(0.08, 2.05, 0.1, '#1f4a70', { p: [x - w / 2, 1.15, 0.12], bevel: 0 });
    }
    f.box(12, 0.14, 0.14, '#f4f1e8', { p: [0, 2.13, 0.17], bevel: 0, mat: 'wood' });
    f.box(12, 0.16, 0.42, '#6a665e', { p: [0, 0.08, 0], bevel: 0, mat: 'concrete' });
    // Red and white planks in front, and lamps that somebody has to blink.
    for (const [x, l] of [[-2.2, 2.7], [1.9, 2.7]]) {
      for (const y of [0.98, 0.62]) for (let k = 0; k < 6; k++) f.box(l / 6, 0.2, 0.025, k % 2 ? '#f4f1e8' : '#d8232a', { p: [x + (k - 2.5) * (l / 6), y, 0.238], bevel: 0, mat: 'paint', glow: 0.12 });
      for (const k of [-1, 1]) { f.box(0.16, 0.2, 0.08, '#e9a12c', { p: [x + k * l * 0.4, 1.3, 0.21], bevel: 0.02 }); f.cyl(0.07, 0.07, 0.05, '#ffb43a', { p: [x + k * l * 0.4, 1.31, 0.25], r: [HALF_PI, 0, 0], seg: 9, glow: 1.4 }); }
    }
    f.picture('works', { p: [-2.2, 1.72, 0.232], w: 1.9, h: 0.7, glow: 0.34 });
    f.picture('sorry', { p: [2.0, 1.66, 0.232], w: 1.2, h: 0.8, glow: 0.34 });
    f.decal('art-wet', { p: [4.5, 1.2, 0.23], w: 2.6, h: 1.1, glow: 0.1 });
    f.decal('tag-peak', { p: [-4.9, 1.3, 0.23], glow: 0.1 });
    for (const x of [-0.6, 0.0, 4.1]) cone(f, x, 0.3, 0);
    // The digger behind it, arm up: nobody gets past, and one sees it from the bridge.
    f.group([-0.6, 0, -3.4], [0, 0.5, 0], () => {
      const y = '#eeb02c';
      f.box(1.9, 0.6, 2.6, '#26272a', { p: [0, 0.4, 0], bevel: 0, mat: 'rubber' });
      f.box(1.8, 1.1, 2.2, y, { p: [0, 1.35, -0.2], bevel: detail ? 0.06 : 0, mat: 'paint', wet: 0.5 });
      f.box(1.0, 1.5, 1.2, '#1c232c', { p: [-0.35, 2.5, 0.2], bevel: 0, mat: 'glass', wet: 0.8 });
      f.box(1.14, 0.12, 1.36, y, { p: [-0.35, 3.3, 0.2], bevel: 0, mat: 'paint' });
      const beam = (a, b, t) => strut(f, a, b, t, y, { seg: 4, mat: 'paint', open: false });
      beam([0.6, 1.9, 0.8], [0.7, 4.9, 2.0], 0.24);
      beam([0.7, 4.8, 1.9], [0.7, 4.0, 4.0], 0.18);
      strut(f, [0.6, 2.4, 1.2], [0.7, 4.3, 2.3], 0.06, STEEL, { mat: 'metal' });
      f.slab([[-0.4, 0.3], [0.45, 0.35], [0.5, -0.2], [0.2, -0.55], [-0.25, -0.45]], 0.9, '#4a4c50', { p: [0.7, 3.6, 4.1], r: [0, HALF_PI, 0], mat: 'metal' });
      for (let k = 0; k < 4; k++) f.cyl(0.0, 0.07, 0.26, '#8f959c', { p: [0.4 + k * 0.2, 3.12, 3.72], r: [Math.PI - 0.3, 0, 0], seg: 4 });
      f.box(0.2, 0.12, 0.2, '#ffb43a', { p: [-0.35, 3.42, 0.2], bevel: 0, glow: 1.4 });
    });
    f.cyl(0.0, 2.1, 1.7, '#6a5a48', { p: [3.4, 0.85, -3], seg: 9, mat: 'asphalt' }); // what they have dug out so far
  });
}
function cone(f, x, z, y) {
  f.group([x, y, z - 0.09], null, () => {
    f.box(0.3, 0.04, 0.24, '#e2521c', { p: [0, 0.18, 0], bevel: 0 });
    f.cyl(0.02, 0.11, 0.5, '#f0641c', { p: [0, 0.44, 0], seg: 8, glow: 0.12 });
    f.cyl(0.058, 0.082, 0.13, '#f4f1e8', { p: [0, 0.45, 0], seg: 8, open: true, glow: 0.2 });
  });
}

// ------------------------------------------------------------------------------------------------
// Above everybody's heads

/** A wire with bulbs from a to b, hanging `sag` low. Returns where its bulbs are. */
export function string(f, a, b, sag, n, detail) {
  const at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  const legs = detail ? 8 : 5;
  for (let i = 0; i < legs; i++) strut(f, at(i / legs), at((i + 1) / legs), 0.014, '#17181a', { seg: 3 });
  const bulbs = [];
  for (let i = 1; i < n; i++) {
    const p = at(i / n);
    bead(f, 0.085, ['#ffd48a', '#ffe2ac', '#ffc668'][i % 3], { p: [p[0], p[1] - 0.13, p[2]], fine: detail > 1 ? 1 : 0, glow: 1.5, s: [1, 1.3, 1] });
    bulbs.push([p[0], p[1] - 0.12, p[2]]);
  }
  return bulbs;
}

/** Shoes that somebody was thrown out of, tied together, over a wire at p. */
export function shoes(f, p, tone, sole = '#f4f1e8') {
  f.group(p, [0, 0.4, 0], () => {
    for (const s of [-1, 1]) {
      strut(f, [0, 0, 0], [s * 0.05, -0.42 - s * 0.06, s * 0.04], 0.008, '#e9e2d2', { seg: 3 });
      f.group([s * 0.09, -0.52 - s * 0.06, s * 0.05], [s * 0.4, s * 0.7, -1.1], () => {
        f.box(0.3, 0.05, 0.11, sole, { p: [0.02, -0.06, 0], bevel: 0.015, glow: 0.12 });
        f.box(0.18, 0.09, 0.1, tone, { p: [0.05, 0, 0], bevel: 0.03, glow: 0.1 });
        f.box(0.13, 0.15, 0.1, tone, { p: [-0.07, 0.03, 0], bevel: 0.03, glow: 0.1 });
      });
    }
  });
}

/** A kite that got as far as this. */
export function kite(f, p) {
  f.group(p, [0.3, 0.5, 0.5], () => {
    f.slab([[0, 0.55], [0.38, 0.1], [0, -0.65], [-0.38, 0.1]], 0.015, '#f0c23a', { mat: 'cloth', glow: 0.2 });
    f.slab([[0, 0.55], [0.38, 0.1], [0, 0.1]], 0.02, '#d8452c', { mat: 'cloth', glow: 0.2 });
    f.slab([[0, 0.1], [0, -0.65], [-0.38, 0.1]], 0.02, '#2f86a6', { mat: 'cloth', glow: 0.2 });
    f.pipe([[0, -0.65, 0], [0.12, -0.95, 0.1], [-0.1, -1.25, 0.05], [0.08, -1.6, 0.12]], 0.012, '#e9e2d2', { seg: 8, sides: 3 });
    [[0.1, -0.95], [-0.08, -1.24], [0.06, -1.54]].forEach(([x, y], i) => f.box(0.2, 0.07, 0.02, ['#d8452c', '#f0c23a', '#2f86a6'][i], { p: [x, y, 0.08], r: [0, 0, 0.5 - i * 0.6], bevel: 0, glow: 0.2 }));
  });
}

/** Somebody's bicycle, locked where nobody would steal it. They took the wheels. */
export function bicycle(f, p, yaw) {
  f.group(p, [0, yaw, 0.12], () => {
    const t = '#3fae90';
    const bar = (a, b, r = 0.022, c = t) => strut(f, a, b, r, c, { mat: 'paint', glow: 0.1 });
    bar([-0.12, 0, 0], [-0.26, 0.55, 0]); bar([-0.12, 0, 0], [0.42, 0.5, 0]); bar([-0.24, 0.48, 0], [0.4, 0.56, 0]);
    bar([-0.12, 0, 0], [-0.62, 0.04, 0]); bar([-0.24, 0.48, 0], [-0.62, 0.04, 0]); bar([0.4, 0.66, 0], [0.56, 0.04, 0]);
    bar([0.4, 0.66, -0.24], [0.4, 0.66, 0.24], 0.018, '#17181a');
    f.box(0.24, 0.05, 0.12, '#17181a', { p: [-0.29, 0.6, 0], bevel: 0.02 });
    f.torus(0.14, 0.02, '#e9b13f', { p: [0.02, 0.24, 0.05], r: [0, HALF_PI, 0], seg: 10, tseg: 4 });
  });
}

/** A camera on a wall that turns its head to everybody. at: a group whose +z points out of the wall. */
export function camera(f, turn = 0.4) {
  f.box(0.14, 0.2, 0.05, '#d9d6cc', { p: [0, 0, 0.02], bevel: 0 });
  f.box(0.05, 0.05, 0.34, '#d9d6cc', { p: [0, 0, 0.2], bevel: 0 });
  f.group([0, -0.05, 0.36], [0.34, turn, 0], () => {
    f.box(0.16, 0.14, 0.44, '#e9e6dc', { p: [0, -0.06, 0.08], bevel: 0.02, mat: 'plastic', glow: 0.1 });
    f.box(0.19, 0.03, 0.5, '#d9d6cc', { p: [0, 0.03, 0.12], bevel: 0 });
    f.cyl(0.055, 0.055, 0.03, '#10131a', { p: [0, -0.06, 0.31], r: [HALF_PI, 0, 0], seg: 9 });
    bead(f, 0.018, '#ff3a30', { p: [0.05, -0.02, 0.305], glow: 1.6 });
  });
}
