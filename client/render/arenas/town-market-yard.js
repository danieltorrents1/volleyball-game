// The yard of the Old Stables round the stalls: the gate with its horses, the plinth where everybody meets, the wall at the end,
// and the lamps on strings above it all.
import { shade } from '../kit.js';
import { HALF_PI, TONE, block, facets, lampString, lump, strut, wall } from './town-homes-tools.js';

export const BULBS = ['#ffe2a4', '#ff8a6a', '#ffe2a4', '#8fe0c0', '#ffd24a'];

/** The head of a horse in gilded iron, looking along +z, its neck growing out of the origin. */
function horse(f) {
  const GILT = '#c8963c';
  const o = { mat: 'metal', glow: 0.1 };
  f.group([0, 0, 0], null, () => {
    f.cyl(0.13, 0.25, 0.62, GILT, { p: [0, 0.3, 0.02], r: [0.3, 0, 0], seg: 8, ...o });
    f.cyl(0.125, 0.17, 0.34, GILT, { p: [0, 0.62, 0.2], r: [0.95, 0, 0], seg: 8, ...o });
    f.cyl(0.085, 0.125, 0.36, GILT, { p: [0, 0.5, 0.45], r: [2.05, 0, 0], seg: 8, ...o }); // the long face, down to the nose
    lump(f, 0.1, shade(GILT, 0.9), [0, 0.42, 0.6], { ...o, s: [0.95, 0.85, 1] });
    for (const s of [-1, 1]) {
      f.cyl(0.004, 0.045, 0.17, GILT, { p: [s * 0.075, 0.84, 0.13], r: [-0.15, 0, -s * 0.15], seg: 5, ...o });
      f.box(0.03, 0.04, 0.05, '#2a1c0c', { p: [s * 0.118, 0.6, 0.33], bevel: 0 });
      f.box(0.012, 0.03, 0.46, '#5a2a1c', { p: [s * 0.13, 0.52, 0.36], r: [0.55, 0, 0], bevel: 0 });
    }
    for (let i = 0; i < 6; i++) f.box(0.05, 0.17, 0.11, '#8a5f22', { p: [0, 0.82 - i * 0.12, 0.06 - i * 0.045 - 0.12 * (i > 0 ? 1 : 0.2)], r: [0.35 + i * 0.06, 0, 0], bevel: 0, ...o });
  });
}

/** Seen by whoever comes from the High Street: two posts, an arch of iron, and the name in the middle. */
export function gate(f, town) {
  const x = -12.1;
  for (const [z, s] of [[-20.7, 1], [-15.3, -1]]) {
    block(f, -12.4, -11.8, 0, 4.2, z - 0.3, z + 0.3, '#7c4a38', { mat: 'brick' });
    block(f, -12.42, -11.78, 0, 0.42, z - 0.32, z + 0.32, TONE.stone);
    for (const y of [1.5, 2.7]) block(f, -12.415, -11.785, y, y + 0.14, z - 0.315, z + 0.315, '#a39e92', { mat: 'concrete' });
    block(f, -12.48, -11.72, 4.2, 4.36, z - 0.38, z + 0.38, TONE.stone);
    f.group([x, 4.36, z], [0, HALF_PI, 0], () => horse(f));
    // The camera that makes the market a safe place, and says so.
    if (s < 0) f.group([-11.78, 0, z], [0, HALF_PI, 0], () => {
      f.picture('camera', { p: [0, 2.2, 0.03], glow: 0.35 });
      watcher(f, [0, 3.05, 0.02]);
    });
    if (s > 0) f.group([-11.78, 0, z], [0, HALF_PI, 0], () => f.picture('notice', { p: [0, 1.95, 0.03], glow: 0.2 }));
  }
  const [a, b] = [-20.35, -15.65];
  for (const [y, h] of [[4.32, 0.05], [5.02, 0.05]]) block(f, x - 0.04, x + 0.04, y, y + h, a, b, TONE.iron, { mat: 'metal' });
  for (const t of [-1, 1]) f.picture('arch', { p: [x + t * 0.035, 4.7, -18], r: [0, t * HALF_PI, 0], w: 4.55, h: 0.64, nx: 3, glow: 0.42 });
  // The arc above, with spokes to the sign.
  const n = 10;
  const at = (i) => [x, 5.05 + Math.sin((i / n) * Math.PI) * 0.62, a + ((b - a) * i) / n];
  for (let i = 0; i < n; i++) {
    strut(f, at(i), at(i + 1), 0.035, TONE.iron, { mat: 'metal', seg: 5 });
    if (i) strut(f, [x, 5.05, at(i)[2]], at(i), 0.02, TONE.iron, { mat: 'metal', seg: 4 });
  }
  for (const t of [-1, 1]) f.box(0.14, 0.08, 2.6, TONE.iron, { p: [x + t * 0.32, 5.2, -18], bevel: 0 });
  // A lantern in the middle.
  strut(f, [x, 4.32, -18], [x, 4.05, -18], 0.012, TONE.iron, { seg: 3 });
  f.cyl(0.19, 0.08, 0.1, TONE.iron, { p: [x, 4.02, -18], seg: 6 });
  f.cyl(0.13, 0.1, 0.26, '#ffd79a', { p: [x, 3.84, -18], seg: 6, glow: 1.5 });
  f.cyl(0.11, 0.05, 0.06, TONE.iron, { p: [x, 3.68, -18], seg: 6 });
  town.halo([x, 3.84, -18], 2.2, 'door');
}
export const GATE_LAMPS = [{ p: [-12.1, 3.8, -18], c: [1, 0.74, 0.44], k: 2.6, reach: 2.6 }, { p: [-11.2, 5.1, -18], c: [1, 0.8, 0.5], k: 1.6, reach: 1.6 }];

/** A camera on its arm, looking along +z and down. */
export function watcher(f, p) {
  f.group(p, null, () => {
    strut(f, [0, 0, 0], [0, 0.12, 0.22], 0.02, TONE.steel, { mat: 'metal', seg: 4 });
    f.group([0, 0.16, 0.26], [0.35, 0, 0], () => {
      f.box(0.13, 0.13, 0.32, '#e4e0d2', { mat: 'paint', p: [0, 0, 0.05], bevel: 0 });
      f.box(0.15, 0.02, 0.38, '#e4e0d2', { mat: 'paint', p: [0, 0.085, 0.08], bevel: 0 });
      f.cyl(0.045, 0.045, 0.03, '#101014', { p: [0, 0, 0.225], r: [HALF_PI, 0, 0], seg: 7 });
      f.box(0.02, 0.02, 0.01, '#ff3a2c', { p: [0.045, 0.045, 0.216], glow: 1.8, bevel: 0 });
    });
  });
}

/**
 * The plinth, as high and as wide as its box: in front a trough where horses drank when there were horses, behind it the block of
 * stone on which somebody sits (town-statue.js).
 */
export function plinth(f) {
  const [x0, x1, z0, z1, top] = [-33.1, -30.9, -15.4, -13.2, 1.1];
  const back = z0 + 0.52;
  const stone = '#97928a';
  block(f, x0, x1, 0, 0.16, z0, z1, shade(stone, 0.85), { mat: 'concrete' });
  // Trough: three thick sides and the water.
  block(f, x0 + 0.04, x1 - 0.04, 0.16, 0.56, z0 + 0.02, z0 + 0.13, stone, { mat: 'concrete' });
  for (const [a, b] of [[x0 + 0.04, x0 + 0.16], [x1 - 0.16, x1 - 0.04]]) block(f, a, b, 0.16, 0.56, z0 + 0.13, back, stone, { mat: 'concrete' });
  block(f, x0 + 0.16, x1 - 0.16, 0.4, 0.45, z0 + 0.13, back, '#2f4a4a', { mat: 'water', wet: 1 });
  f.group([-32, 0.72, back - 0.004], [0, Math.PI, 0], () => {
    f.cyl(0.035, 0.05, 0.14, '#c8963c', { mat: 'metal', p: [0, 0, 0.07], r: [HALF_PI, 0, 0], seg: 7 });
    f.box(0.012, 0.24, 0.012, '#c8dce0', { p: [0, -0.15, 0.14], bevel: 0, glow: 0.3 });
  });
  block(f, x0 + 0.02, x1 - 0.02, 0.16, top - 0.14, back, z1 - 0.02, stone, { mat: 'concrete' });
  block(f, x0, x1, top - 0.14, top, back - 0.05, z1, shade(stone, 1.1), { mat: 'concrete' });
}

const FACES = { chai: 1 };
/** Lamps on wires from stall to stall; between them everybody looks better than they are. */
export function strings(f, town, list) {
  list.forEach(([a, b, sag], k) => lampString(f, a, b, sag, 8, { colors: BULBS.map((_, i) => BULBS[(i + k) % BULBS.length]), size: 0.085, bulb: (p) => town.halo(p, 0.55, 'door') }));
}
export { FACES };

/** The brick wall where the yard ends, 3.2 m high, from z = -29 to the water: posters of three winters, ivy, a sign from when this was a stable. */
export function endWall(f, town) {
  const L = 21.7;
  f.group([-52, 0, -7.3], [0, HALF_PI, 0], () => {
    wall(f, L, 3.2, '#7a5a42', { cell: 2.2 });
    for (let i = 0; i < 9; i++) f.box(L / 9 - 0.02, 0.12, 0.3, i % 2 ? '#8a877e' : '#94918a', { mat: 'concrete', p: [((i + 0.5) * L) / 9, 3.26, 0.05], bevel: 0 });
    f.decal('ghost', { p: [10.4, 1.86, 0.012], w: 4.7, h: 2.6, nx: 3, ny: 2 });
    for (const [x, k] of [[0.9, 1.2], [15.6, 1.35], [20.9, 1.1]]) f.decal('ivy', { p: [x, 1.1 * k, 0.03], w: 1.9 * k, h: 2.2 * k, ny: 2 }).decal('ivy', { p: [x + 0.5, 0.9 * k, 0.05], w: 1.6 * k, h: 1.8 * k, tint: '#c8d8b0' });
    [['poster-choir', 5.2, 1.5, 0.03], ['poster-cat', 5.75, 1.42, -0.04], ['poster-sofa', 6.3, 1.52, 0.02], ['poster-choir', 13.9, 1.44, -0.03], ['poster-cat', 17.6, 1.5, 0.05], ['poster-sofa', 3.2, 1.4, -0.02]].forEach(([n, x, y, r], i) => f.picture(n, { p: [x, y, 0.014 + 0.002 * (i % 2)], r: [0, 0, r], w: 0.5, h: 0.72, glow: 0.12 }));
    f.decal('tag-peng', { p: [18.8, 1.1, 0.02], w: 2, h: 0.74 });
    for (const x of [4.6, 11, 17.2]) {
      f.box(0.1, 0.16, 0.06, TONE.iron, { p: [x, 2.78, 0.03], bevel: 0 });
      f.cyl(0.05, 0.16, 0.12, '#2f6a60', { mat: 'paint', p: [x, 2.72, 0.2], seg: 8 });
      f.box(0.09, 0.06, 0.09, '#ffd79a', { p: [x, 2.64, 0.2], glow: 1.6, bevel: 0 });
      town.halo([-51.75, 2.62, -7.3 - x], 1.2, 'door');
    }
    for (let i = 0; i < 9; i++) f.decal('weeds', { p: [1.4 + i * 2.35, 0.2, 0.06], w: 1.7, h: 0.42 + 0.1 * (i % 3) });
  });
}
export const END_LAMPS = [4.6, 11, 17.2].map((x) => ({ p: [-51.6, 2.5, -7.3 - x], c: [1, 0.74, 0.44], k: 1.8, reach: 1.8 }));
export { facets };
