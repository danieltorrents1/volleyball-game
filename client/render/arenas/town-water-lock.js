// The canal of Camlock without its water: brick banks with rings and weed, the lock, the road bridge as the boats see it, the two
// tunnels where the world ends, and the iron footbridge. Everything solid is as large as its box in shared/town.js.
import { CANAL } from '../../../shared/town.js';
import { shade } from '../kit.js';
import { BRICK, FLAT_UP, HALF_PI, TONE, block, bush, facets, strut, through, wall } from './town-homes-tools.js';

const { z0: Z0, z1: Z1, bed: BED, water: WATER } = CANAL;
const TEAL = '#2f8088';
const BLACK = '#1b1d20';
const GATES = [-30, -18];

/** Draws into the frame of a bank: x from west to east (north bank) or from east to west (south bank), z out over the water. */
const bank = (f, south, x, fn) => f.group([x, 0, south ? Z1 : Z0], [0, south ? Math.PI : 0, 0], fn);

export function banks(f, x0, x1) {
  f.group([x0, BED, Z1], FLAT_UP, () => f.card(x1 - x0, Z1 - Z0, '#222b20', { mat: 'asphalt', p: [(x1 - x0) / 2, (Z1 - Z0) / 2, 0], nx: 6 }));
  const L = x1 - x0;
  for (const south of [false, true]) {
    bank(f, south, south ? x1 : x0, () => {
      f.group([0, BED, 0], null, () => wall(f, L, -0.13 - BED, south ? '#6f5442' : '#6a5a44', { cell: 2.6, cutY: [0.8] }));
      const n = Math.round(L / 2);
      for (let i = 0; i < n; i++) {
        const w = L / n;
        f.card(w - 0.02, 0.13, ['#8a877e', '#7d7a72', '#94918a'][(i * 5) % 3], { mat: 'concrete', p: [(i + 0.5) * w, -0.063, 0.012] });
        f.decal('slime', { p: [(i + 0.5) * w, WATER + 0.17, 0.02], w, h: 0.62 });
        if (i % 4 === 1) f.torus(0.085, 0.016, '#5a3a28', { mat: 'rust', p: [(i + 0.5) * w, -0.2, 0.05], r: [0.2, 0, 0], seg: 8, tseg: 3 });
        if ((i * 7) % 5 === 1) f.decal('fern', { p: [(i + 0.2) * w, -0.1, 0.05 + 0.02 * (i % 2)], w: 0.8, h: 0.66, glow: 0.1 });
      }
    });
  }
}

export function ladder(f, x, south) {
  bank(f, south, x, () => {
    for (const s of [-0.2, 0.2]) f.box(0.05, 1.18, 0.05, '#7a4a2c', { mat: 'rust', p: [s, -0.62, 0.055], bevel: 0 });
    for (let i = 0; i < 4; i++) f.box(0.36, 0.035, 0.035, '#8a5a34', { mat: 'rust', p: [0, -0.1 - i * 0.28, 0.055], bevel: 0 });
    f.card(0.62, 0.1, '#e8b02c', { mat: 'paint', p: [0, -0.06, 0.02] });
  });
}

/** A pair of gates with the plank on top. What leans on it: a rail, the rack that lifts the paddles, and the beam one sits on. */
export function gate(f, x, sign) {
  const [a, b] = [x - 0.4, x + 0.4];
  block(f, a + 0.09, b - 0.09, BED, -0.02, Z0, Z1, BLACK, { mat: 'wood' });
  for (const s of [-1, 1]) {
    const at = x + s * 0.355;
    // Timbers, the white ends of the leaves, and the crack in the middle that has never quite shut.
    for (const y of [-0.98, -0.6, -0.22]) block(f, at - 0.045, at + 0.045, y - 0.09, y + 0.09, Z0, Z1, '#24272b', { mat: 'wood' });
    for (const z of [Z0 + 0.15, -4.9, -3.12, -2.88, -1.1, Z1 - 0.15]) block(f, at - 0.045, at + 0.046, BED, 0, z - 0.1, z + 0.1, z > -3.2 && z < -2.8 ? '#d9d6cc' : BLACK, { mat: 'wood' });
    f.group([x + s * 0.41, -0.3, -2.7], [0, s * HALF_PI, 0], () => f.decal('leak', { w: 0.9, h: 0.62, glow: 0.2 }));
    f.group([x + s * 0.41, -0.24, -5.6], [0, s * HALF_PI, 0], () => f.decal('leak', { w: 0.6, h: 0.5, glow: 0.2 }));
  }
  // The plank: boards across, both edges painted white so that one sees them in the dark.
  const n = f.least > 0.1 ? 4 : 16;
  for (let i = 0; i < n; i++) block(f, a, b, 0, 0.055, Z0 + (i * 8) / n + 0.01, Z0 + ((i + 1) * 8) / n - 0.01, ['#7a6a52', '#6a5a46', '#84735a'][(i * 5) % 3], { mat: 'wood', wet: 0.4 });
  for (const s of [-1, 1]) block(f, x + s * 0.4 - 0.03 * (s + 1), x + s * 0.4 + 0.03 * (1 - s), 0.05, 0.06, Z0, Z1, '#e4e0d2', { mat: 'paint' });
  // The rail stands outside the plank, over the water.
  const r = b + 0.05;
  for (const z of [Z0 + 0.5, -4.2, -1.8, Z1 - 0.5]) block(f, r - 0.02, r + 0.02, -0.25, 0.98, z - 0.02, z + 0.02, TONE.white);
  for (const y of [0.54, 0.98]) strut(f, [r, y, Z0 + 0.45], [r, y, Z1 - 0.45], 0.024, TONE.white, { seg: 4 });
  for (const [z, s] of [[-5.3, 1], [-0.7, -1]]) {
    // Rack and pinion: a toothed bar and the square end that wants a key.
    block(f, r - 0.03, r + 0.09, -0.3, 1.12, z - 0.05, z + 0.05, '#2f3438', { mat: 'metal' });
    f.cyl(0.13, 0.13, 0.1, '#3c4146', { mat: 'metal', p: [r + 0.05, 0.72, z + s * 0.12], r: [0, 0, HALF_PI], seg: 8 });
    block(f, r - 0.02, r + 0.08, 1.12, 1.16, z - 0.07, z + 0.07, '#d8322c');
  }
  if (sign) for (const t of [-1, 1]) f.picture('lock-sign', { p: [r + t * 0.032, 0.68, -3.02], r: [0, t * HALF_PI, 0], glow: 0.12 });
  for (const [c, d, s] of [[Z0 - 3.6, Z0 + 0.4, -1], [Z1 - 0.4, Z1 + 3.6, 1]]) {
    const [p, q] = [x + 0.5, x + 0.84];
    const land = s < 0 ? c : d;
    block(f, p, q, 0.62, 0.96, Math.min(land - s * 0.9, s < 0 ? d : c), Math.max(land - s * 0.9, s < 0 ? d : c), BLACK, { mat: 'wood' });
    block(f, p, q, 0.62, 0.96, Math.min(land, land - s * 0.9), Math.max(land, land - s * 0.9), '#e4e0d2', { mat: 'wood' });
    const edge = s < 0 ? Z0 : Z1;
    for (const k of [0.5, 2]) block(f, p - 0.008, q + 0.008, 0.6, 0.968, edge + s * k - 0.05, edge + s * k + 0.05, '#4a4f55', { mat: 'metal' });
    // The post it turns on, and a bollard underneath where nobody walks.
    block(f, b - 0.06, q, BED, 0.62, edge - s * 0.36 - 0.13, edge - s * 0.36 + 0.13, BLACK, { mat: 'wood' });
    f.cyl(0.11, 0.14, 0.44, BLACK, { mat: 'metal', p: [(p + q) / 2, 0.22, edge + s * 1.7], seg: 7 });
    f.cyl(0.13, 0.13, 0.07, '#e4e0d2', { mat: 'paint', p: [(p + q) / 2, 0.44, edge + s * 1.7], seg: 7 });
  }
}
export { GATES };

/** A flat arch facing +z, its springing at the origin: black within a ring of stones. w wide, h high. */
function arch(f, w, h, n, ring, stone, dark = '#07090a') {
  const at = (i, k) => {
    const a = Math.PI - (i / n) * Math.PI;
    return [Math.cos(a) * (w / 2 + k), Math.sin(a) * (h + k)];
  };
  const inner = Array.from({ length: n + 1 }, (_, i) => at(i, 0));
  f.slab([...inner].reverse(), 0.004, dark, { p: [0, 0, 0.006], bevel: 0 });
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i, 0), at(i + 1, 0), at(i + 1, ring), at(i, ring)];
    const key = i === (n >> 1);
    const out = key ? 0.05 : 0.02;
    facets(f, [[a[0], a[1], out], [b[0], b[1], out], [c[0], c[1] + (key ? 0.08 : 0), out], [d[0], d[1] + (key ? 0.08 : 0), out]], [[0, 1, 2, 3]], shade(stone, [1, 0.88, 1.08][i % 3]), { mat: 'concrete' });
  }
}

/** The road bridge from below: a parapet with an arch so low that it has a sense of humour. s: which side, -1 west, 1 east. */
export function bridge(f, s) {
  const [a, b] = s < 0 ? [-6.3, -6] : [6, 6.3];
  f.group([s * 6.3, WATER - 0.25, s < 0 ? Z0 : Z1], [0, s * HALF_PI, 0], () => {
    wall(f, Z1 - Z0, 0.95 - (WATER - 0.25), '#6a4a3a', { cell: 2, cutY: [0.5] });
    f.group([4, 0.25, 0.01], null, () => arch(f, 5.2, 0.62, 11, 0.2, '#8d877a'));
    f.picture('no-swim', { p: [1.05, 0.92, 0.02], w: 0.9, h: 0.4, glow: 0.12 });
    f.decal('fern', { p: [6.9, 0.7, 0.06], glow: 0.1 });
    f.decal('leak', { p: [3.1, 0.6, 0.05], w: 0.3, h: 0.7, glow: 0.1 });
  });
  // The side one sees from the pavement.
  f.group([s * 6, 0, s < 0 ? Z1 : Z0], [0, -s * HALF_PI, 0], () => {
    wall(f, Z1 - Z0, 0.95, '#7a5644', { cell: 1.6, cutY: [0.5] });
    f.decal('tag-safe', { p: [2.2, 0.55, 0.012], w: 1.5, h: 0.56 });
  });
  block(f, a - 0.05, b + 0.05, 0.95, 1.05, Z0, Z1, TONE.stone);
  for (const z of [Z0 + 0.25, Z1 - 0.25]) {
    block(f, a - 0.02, b + 0.02, -0.4, 1.05, z - 0.25, z + 0.25, '#7a5644', { mat: 'brick' });
    block(f, a - 0.07, b + 0.07, 1.05, 1.15, z - 0.3, z + 0.3, TONE.stone);
  }
}

/** Where the canal goes into the hill. s: which end of the world. */
export function tunnel(f, s) {
  f.group([s * 52, WATER - 0.25, s < 0 ? Z1 : Z0], [0, -s * HALF_PI, 0], () => {
    wall(f, 8, 4.05, '#6a4a3a', { cell: 2, cutY: [0.7] });
    f.group([4, 0.6, 0.012], null, () => {
      arch(f, 5.6, 1.9, 12, 0.34, '#8d877a');
      f.card(5.6, 0.62, '#07090a', { p: [0, -0.3, 0.008] });
      for (const t of [-1, 1]) f.box(0.36, 0.9, 0.08, '#8d877a', { mat: 'concrete', p: [t * 2.98, -0.3, 0.03], bevel: 0 });
    });
    block(f, -0.1, 8.1, 4.05, 4.22, -0.1, 0.16, TONE.stone);
    f.picture('tunnel-sign', { p: [4, 3.62, 0.03], w: 1.5, h: 0.67, glow: 0.25 });
    for (const [x, y, k] of [[0.6, 3.2, 1], [7.2, 3.4, 1.15]]) f.decal('ivy', { p: [x, y - 0.4, 0.05], w: 1.9 * k, h: 2.3 * k, glow: 0.1 });
    f.decal('fern', { p: [6.2, 1.5, 0.05], glow: 0.1 });
    // One lamp, for whoever comes out.
    f.box(0.3, 0.1, 0.26, TONE.iron, { p: [4, 3.2, 0.16], bevel: 0 });
    f.box(0.18, 0.1, 0.16, '#ffd79a', { p: [4, 3.1, 0.18], glow: 1.5, bevel: 0 });
  });
}

const [FX0, FX1, FZ0, FZ1, DECK] = [48.6, 51.4, Z0 - 0.6, Z1 + 0.6, 1.5];
/** The footbridge: green iron with brass rivets, steps with a groove for bicycles. Beside the steps there is only a low plate: the map has no rail there. */
export function footbridge(f) {
  for (let i = 0; i < 9; i++) block(f, FX0, FX1, DECK - 0.07, DECK, FZ0 + i * (FZ1 - FZ0) / 9 + 0.012, FZ0 + (i + 1) * (FZ1 - FZ0) / 9 - 0.012, i % 2 ? '#6c7074' : '#60646a', { mat: 'metal', wet: 0.5 });
  block(f, FX0 + 0.1, FX1 - 0.1, DECK - 0.24, DECK - 0.07, FZ0, FZ1, '#1c3f44', { mat: 'paint' });
  for (const [x, s] of [[48.55, -1], [51.45, 1]]) {
    const L = FZ1 - FZ0;
    block(f, x - 0.05, x + 0.05, DECK - 0.27, DECK - 0.1, FZ0, FZ1, TEAL, { mat: 'paint' });
    block(f, x - 0.05, x + 0.05, DECK + 0.72, DECK + 0.8, FZ0, FZ1, TEAL, { mat: 'paint' });
    strut(f, [x, DECK + 0.97, FZ0], [x, DECK + 0.97, FZ1], 0.035, '#c8a24a', { mat: 'metal', seg: 5 });
    for (let i = 0; i <= 5; i++) {
      const z = FZ0 + 0.06 + (i * (L - 0.12)) / 5;
      block(f, x - 0.05, x + 0.05, DECK - 0.2, DECK + 1, z - 0.05, z + 0.05, shade(TEAL, 0.8), { mat: 'paint' });
      f.box(0.13, 0.05, 0.13, '#e0b24e', { mat: 'metal', p: [x, DECK + 1.02, z], bevel: 0 });
    }
    through(f, (g) => {
      for (const t of [-1, 1]) g.group([x + t * 0.03, DECK - 0.1, t > 0 ? FZ1 : FZ0], [0, t * HALF_PI, 0], () => g.tiled('lattice', L, 0.82, { cell: 3 }));
    });
    // The girder's belly, as seen from a boat.
    const belly = Array.from({ length: 9 }, (_, i) => [FZ0 + 0.4 + ((L - 0.8) * i) / 8, DECK - 0.26 - 0.42 * (1 - Math.sin((i / 8) * Math.PI))]);
    for (let i = 0; i < 8; i++) strut(f, [x, belly[i][1], belly[i][0]], [x, belly[i + 1][1], belly[i + 1][0]], 0.045, shade(TEAL, 0.75), { mat: 'paint', seg: 4 });
    if (s < 0) for (const t of [-1, 1]) f.picture('no-swim', { p: [x + t * 0.062, DECK + 0.44, -3], r: [0, t * HALF_PI, 0], w: 1.1, h: 0.49, glow: 0.14 });
  }
  const N = 12;
  for (const [low, high] of [[Z0 - 6, FZ0], [Z1 + 6, FZ1]]) {
    const s = Math.sign(high - low);
    const d = (high - low) / N;
    for (let i = 0; i < N; i++) {
      const [a, b] = [low + i * d, low + (i + 1) * d];
      const y = ((i + 0.5) / N) * DECK;
      block(f, FX0, FX1, Math.max(0, y - 0.13), y, Math.min(a, b), Math.max(a, b), i % 2 ? '#7c7a74' : '#8a8882', { mat: 'concrete', wet: 0.5 });
      block(f, FX0 + 0.02, FX1 - 0.02, y - 0.005, y + 0.004, Math.min(a, a + s * 0.07), Math.max(a, a + s * 0.07), '#e8b02c', { mat: 'paint' });
    }
    // Brick under it, and iron at the edge: as high as a shoe.
    for (const [x, t] of [[FX0, -1], [FX1, 1]]) {
      const corners = [[x, 0, low], [x, 0, high], [x, DECK - 0.1, high]];
      facets(f, corners, [t * s > 0 ? [0, 2, 1] : [0, 1, 2]], '#6a4a3a', { mat: 'brick' });
      const plate = [[x + t * 0.012, 0.02, low], [x + t * 0.012, DECK - 0.17, high], [x + t * 0.012, DECK + 0.09, high], [x + t * 0.012, 0.28, low]];
      facets(f, plate, [t * s > 0 ? [0, 3, 2, 1] : [0, 1, 2, 3], t * s > 0 ? [1, 2, 3, 0] : [3, 2, 1, 0]], TEAL, { mat: 'paint' });
    }
    // The groove: a steel channel up the side of the steps.
    const g0 = [FX0 + 0.3, 0.075, low + s * 0.1];
    const g1 = [FX0 + 0.3, DECK + 0.02, high];
    for (const dx of [0, 0.13]) strut(f, [g0[0] + dx, g0[1], g0[2]], [g1[0] + dx, g1[1], g1[2]], 0.018, TONE.steel, { seg: 4 });
    const flat = [[g0[0], g0[1] - 0.008, g0[2]], [g0[0] + 0.13, g0[1] - 0.008, g0[2]], [g1[0] + 0.13, g1[1] - 0.008, g1[2]], [g1[0], g1[1] - 0.008, g1[2]]];
    facets(f, flat, [s > 0 ? [0, 3, 2, 1] : [0, 1, 2, 3]], '#5a5e64', { mat: 'metal', wet: 0.6 });
  }
}

/** Reeds, in the corners where no boat goes. */
export function reeds(f, list) {
  for (const [x, z, k, turn] of list) f.group([x, WATER - 0.14, z], null, () => bush(f, 'reeds', 1.5 * k, 1.5 * k, { turn }));
}
export { BRICK };
