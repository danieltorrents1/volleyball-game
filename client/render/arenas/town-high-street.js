// Camlock High Street, what stands about in it: lamps, kiosks, roadworks at both ends, wires with other people's shoes on them.
// What has wheels is in town-high-motors.js. Everything solid fills its box of shared/town.js.
import { LAMPS, zoneAt } from '../../../shared/town.js';
import { tired } from './town-high-levels.js';
import { bead, strut } from './town-high-shapes.js';

const HALF_PI = Math.PI / 2;
const KERB = 0.12;
const IRON = '#1d2422';
const STEEL = '#b9bfc6';

// ------------------------------------------------------------------------------------------------
// Lamps. They tell where one is: on the safe streets every one burns, there are flowers on them and cameras; out on the road
// some are tired, some have been put out with a brick, and nobody comes to mend them.

const TIRED = { 0: 'dim', 1: 'dead', 2: 'tired', 3: 'dim', 13: 'dim', 14: 'dead', 15: 'tired', 16: 'dim', 17: 'tired', 21: 'dim', 22: 'tired', 23: 'dim', 24: 'dead', 25: 'dim', 26: 'dead' };
/** 'bright', 'dim', 'tired' (it flickers) or 'dead'; i: its number in LAMPS. */
export const lampState = (i) => (zoneAt(LAMPS[i][0], 0, LAMPS[i][1]) === 'road' ? TIRED[i] || 'dim' : 'bright');
/** What each gives: how strong its light is, its halo [kind, size], how much its pool on the ground is worth. */
export const SHINES = {
  bright: { k: 8, halo: ['lamp', 1.6], pool: '#ffffff' }, dim: { k: 4.4, halo: ['lamp', 1], pool: '#8a8a8a' }, tired: { k: 4.2, halo: ['tired', 1.3], pool: '#b0b0b0' }, dead: null,
};
/** Those with a camera, and which way it looks. */
const WATCHED = { 4: -2.4, 5: 0.5, 8: 2.6, 10: 0.6, 11: -0.5, 12: 0.4, 18: 1.2, 19: -0.4, 20: 2.2 };
const FLOWERS = [['#ff5f7a', '#f4f1e8'], ['#ffd24a', '#ff8a3c'], ['#b86ae0', '#ff9ac4']];

/** An old street lamp, painted green so often that its ornaments have gone round. Its lantern is where town.js puts the light. */
export function lamp(f, x, z, detail, state = 'bright') {
  // The one under the railway bridge had to have its head taken off, like some lorries.
  const top = Math.abs(x) < 6 && z < -29 && z > -36 ? 4.3 : 5;
  const o = { open: true, mat: 'paint' };
  const [tone, glow] = { bright: ['#ffc46a', 1.5], dim: ['#c8803a', 0.95], tired: ['#5a4630', 0.1] }[state] || [];
  f.group([x, 0, z], null, () => {
    f.cyl(0.1, 0.13, 0.4, IRON, { p: [0, 0.2, 0], seg: 6, ...o });
    f.cyl(0.05, 0.08, top - 0.9, '#2c3a35', { p: [0, 0.4 + (top - 0.9) / 2, 0], seg: 6, ...o });
    if (detail) for (const [y, r] of [[0.42, 0.115], [top - 0.92, 0.075]]) f.cyl(r, r, 0.06, state === 'bright' ? '#d9b25a' : '#4a4030', { p: [0, y, 0], seg: 6, mat: 'metal' });
    if (detail > 1) f.box(0.62, 0.04, 0.04, IRON, { p: [0, top - 0.84, 0], bevel: 0, mat: 'paint' }); // for the ladder
    // The lantern: four panes that lean outwards, a hat, a knob. Without its glass it is a cage with a crooked hat.
    f.group([0, top, 0], [0, Math.PI / 4, tone ? 0 : 0.09], () => {
      if (tone) f.cyl(0.21, 0.12, 0.44, tone, { p: [0, -0.24, 0], seg: 4, open: true, glow });
      if (state === 'tired') tired(f, (lit) => lit.cyl(0.214, 0.124, 0.44, '#ffb45a', { p: [0, -0.24, 0], seg: 4, open: true, glow: 1.2 }));
      f.cyl(0.14, 0.09, 0.08, IRON, { p: [0, -0.5, 0], seg: 4, ...o });
      f.cyl(0.04, 0.27, 0.16, IRON, { p: [0, 0.06, 0], seg: 4, ...o });
      if (detail || !tone) for (const [i, k] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) strut(f, [i * 0.12, -0.46, k * 0.12], [i * 0.215, -0.02, k * 0.215], tone ? 0.013 : 0.02, IRON, { seg: 3 });
      if (detail) bead(f, 0.055, state === 'bright' ? '#d9b25a' : IRON, { p: [0, 0.17, 0] });
    });
  });
}

/** Two baskets of flowers on a lamp, out of reach of everybody who would like them for free. */
function baskets(f, x, z, tones, detail) {
  const full = detail > 0;
  f.group([x, 3.42, z], null, () => {
    if (full) f.box(0.05, 0.05, 1.3, IRON, { p: [0, 0.34, 0], bevel: 0 });
    for (const s of [-1, 1]) {
      if (full) f.cyl(0.3, 0.03, 0.24, '#4a3626', { p: [0, -0.1, s * 0.6], seg: 7, open: true, mat: 'wood' });
      bead(f, full ? 0.33 : 0.36, '#46683a', { p: [0, full ? 0.02 : -0.03, s * 0.6], s: [1, full ? 0.66 : 0.76, 1], fine: 1, mat: 'foliage', glow: 0.1 });
      const n = detail > 1 ? 16 : full ? 8 : 3;
      for (let k = 0; k < n; k++) {
        const a = k * 2.4;
        const r = 0.1 + 0.24 * ((k * 0.37) % 1);
        const low = k % 4 === 3;
        bead(f, full ? 0.07 + 0.02 * (k % 2) : 0.13, k % 5 === 4 ? '#5f8a44' : tones[k % tones.length], { p: [Math.cos(a) * (low ? 0.31 : r), low ? -0.16 : 0.24 - r * 0.6, s * 0.6 + Math.sin(a) * (low ? 0.31 : r)], glow: 0.26 });
      }
      if (full) strut(f, [0, 0.32, s * 0.6], [0, 0.1, s * 0.6], 0.012, IRON, { seg: 3 });
    }
  });
}

/** Watching from an arm on a post, over a small yellow sign that says so. */
function watch(f, x, z, turn, detail) {
  f.group([x, 0, z], [0, turn, 0], () => {
    f.box(0.05, 0.05, 0.62, '#d9d6cc', { p: [0, 3.98, 0.3], bevel: 0 });
    f.group([0, 3.9, 0.6], [0.36, 0, 0], () => {
      f.box(0.17, 0.15, 0.46, '#ece9df', { p: [0, 0, 0.06], bevel: 0, mat: 'plastic', glow: 0.16 });
      if (detail) { f.box(0.21, 0.03, 0.54, '#d9d6cc', { p: [0, 0.09, 0.1], bevel: 0 }); f.card(0.13, 0.11, '#10131a', { p: [0, 0, 0.292], mat: 'glass' }); }
      bead(f, 0.022, '#ff3a30', { p: [0.05, 0.04, 0.295], glow: 1.6 });
    });
  });
  if (x === -3.95 && z === 3.2) return; // there is a big one here
  f.group([x, 2.78, z], [0, Math.abs(x) < 7 ? 0 : HALF_PI, 0], () => {
    f.box(0.66, 0.42, 0.024, '#3a3a3c', { bevel: 0 });
    for (const s of [0, 1]) f.picture('cctv', { p: [0, 0, s ? 0.015 : -0.015], r: [0, s ? 0 : Math.PI, 0], w: 0.64, h: 0.4, glow: 0.42 });
  });
}

/** All lamps `within` a part of the town, with what hangs on them. */
export function lamps(f, within, detail) {
  LAMPS.forEach(([x, z], i) => {
    if (!within(x, z)) return;
    const state = lampState(i);
    lamp(f, x, z, detail, state);
    if (WATCHED[i] !== undefined) watch(f, x, z, WATCHED[i], detail);
    if (state === 'bright' && Math.abs(x) < 7) baskets(f, x, z, FLOWERS[i % 3], detail);
  });
}

/** One side for whoever comes in, the other for whoever leaves: hung over a way, seen along `yaw`. */
export function border(f, p, yaw, detail) {
  f.group(p, [0, yaw, 0], () => {
    f.box(0.9, 0.56, 0.03, '#2a2c33', { bevel: 0 });
    f.picture('no-cctv', { p: [0, 0, 0.018], glow: 0.4 });
    f.picture('cctv', { p: [0, 0, -0.018], r: [0, Math.PI, 0], glow: 0.4 });
    if (detail) for (const y of [-0.16, 0.16]) f.box(0.16, 0.04, 0.16, '#8f969f', { p: [0, y, 0], bevel: 0 });
  });
}

/** An agent's board on a pole, out of the wall of a shop that nobody has wanted for years. yaw: which way the wall looks. */
export function toLet(f, p, yaw) {
  f.group(p, [0, yaw, 0], () => {
    f.box(0.06, 0.06, 0.86, '#d9d4c4', { p: [0, 0.34, 0.42], r: [-0.5, 0, 0], bevel: 0, mat: 'wood' });
    f.group([0, 0.62, 0.62], [0, 0, 0.05], () => {
      f.box(0.03, 0.66, 0.86, '#c9c4b4', { bevel: 0 });
      for (const s of [-1, 1]) f.picture('tolet', { p: [s * 0.02, 0, 0], r: [0, (s * Math.PI) / 2, 0], glow: 0.3 });
    });
  });
}

/** What the parish has to say to itself: cork, paper and a lamp, on the end of the bridge's wall, where nobody can walk into it. */
export function board(f, detail) {
  f.group([-6.1, 0, 0.08], [0, HALF_PI, 0], () => {
    for (const x of [-0.86, 0.86]) f.box(0.09, 1.5, 0.09, '#3a2a1c', { p: [x, 1.74, -0.03], bevel: 0, mat: 'wood' });
    f.box(1.84, 1.12, 0.07, '#4a3422', { p: [0, 1.78, 0], bevel: 0, mat: 'wood' });
    f.picture('cork', { p: [0, 1.78, 0.04], glow: 0.36 });
    f.box(2.06, 0.05, 0.42, '#2f6653', { p: [0, 2.5, 0.06], r: [0.2, 0, 0], bevel: 0, mat: 'paint' });
    f.box(1.2, 0.04, 0.07, '#fff0cc', { p: [0, 2.4, 0.14], bevel: 0, glow: 1.5 });
    if (detail) f.box(1.84, 0.05, 0.1, '#5a4028', { p: [0, 1.22, 0.02], bevel: 0, mat: 'wood' });
  });
}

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
  f.box(0.34, 2.3, 1.0, '#1b2028', { p: [x, KERB + 1.15, z], bevel: 0, mat: 'paint', wet: 0.5 });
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
      const plank = (w, h, tone, o) => (f.least > 0.08 ? f.card(w, h, tone, o) : f.box(w, h, 0.025, tone, o));
      for (const y of [0.98, 0.62]) for (let k = 0; k < 6; k++) plank(l / 6, 0.2, k % 2 ? '#f4f1e8' : '#d8232a', { p: [x + (k - 2.5) * (l / 6), y, 0.238], bevel: 0, mat: 'paint', glow: 0.12 });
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

/** A wire with bulbs from a to b, hanging `sag` low. live: one in how many still burns. Returns where those are. */
export function string(f, a, b, sag, n, detail, live = 1) {
  const at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  const legs = detail ? 8 : 5;
  for (let i = 0; i < legs; i++) strut(f, at(i / legs), at((i + 1) / legs), 0.014, '#17181a', { seg: 3 });
  const bulbs = [];
  for (let i = 1; i < n; i++) {
    const p = at(i / n);
    const on = i % live === 0;
    bead(f, 0.066, on ? ['#ffd48a', '#ffe2ac', '#ffc668'][i % 3] : '#3a3630', { p: [p[0], p[1] - 0.13, p[2]], fine: detail ? 1 : 0, glow: on ? 1.5 : 0, s: [1, 1.3, 1] });
    if (on) bulbs.push([p[0], p[1] - 0.12, p[2]]);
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
