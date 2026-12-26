// Where the homes of Camlock end: the old wall along the east side of the town, behind Boarded Row, with trees of somebody else's
// garden looking over it, the piece that closes the west side between the Flats and the tunnel, and the ends of two alleys in the south.
// Nobody may ever bump into a wall that cannot be seen: wherever the town stops, something stands there.
import { shade } from '../kit.js';
import { HALF_PI, TONE, wall } from './town-homes-tools.js';
import { tree } from './trees.js';

const HIGH = 3.2;
const BRICK = '#7d5846';
const EAST = 52;
const SOUTH = 42;
const FROM = 1.3; // the tunnel's own wall ends here
const LAMPS = [19.4, 24.6]; // to the left and right of the mural, along z

/** The two alleys that lead nowhere, beside the station and between the two blocks of flats: from x on so and so wide. */
const ALLEYS = { station: { x: 15, w: 3, high: 4.6 }, flats: { x: -44, w: 4, high: HIGH } };

export const endLamps = () => [
  ...[...LAMPS, 36.5, 9].map((z) => [EAST - 0.4, 2.7, z]), ...Object.values(ALLEYS).map((a) => [a.x + a.w / 2, 2.7, SOUTH - 0.4]),
].map((p) => ({ p, c: [1, 0.74, 0.44], k: 1.7, reach: 1.9 }));

/** A length of the wall, facing +z, with its lower left corner at the origin. */
function length(f, L, color, { piers = [], ivy = [], posters = [], high = HIGH } = {}) {
  wall(f, L, high, color, { cell: 2.6 });
  const n = Math.max(2, Math.round(L / 2.6));
  for (let i = 0; i < n; i++) f.box(L / n - 0.02, 0.12, 0.34, i % 2 ? '#8a877e' : '#94918a', { mat: 'concrete', p: [((i + 0.5) * L) / n, high + 0.06, 0.03], bevel: 0 });
  for (const x of piers) {
    f.box(0.5, high, 0.07, shade(color, 0.92), { mat: 'brick', p: [x, high / 2, 0.035], bevel: 0 });
    f.box(0.6, 0.16, 0.42, '#94918a', { mat: 'concrete', p: [x, high + 0.2, 0.03], bevel: 0 });
  }
  for (const [x, k] of ivy) f.decal('ivy', { p: [x, 1.45 * k, 0.09], w: 2.1 * k, h: 2.9 * k, ny: 2 }).decal('ivy', { p: [x + 0.9, 1.05 * k, 0.11], w: 1.7 * k, h: 2.1 * k, tint: '#c8d0b0', ny: 2 });
  for (const [name, x, y, turn] of posters) f.decal(name, { p: [x, y, 0.015], r: [0, 0, turn], w: 0.5, h: 0.72 });
  for (let x = 1.2; x < L; x += 2.6) f.decal('weeds', { p: [x, 0.2, 0.1], w: 1.8, h: 0.4 + 0.12 * ((x * 7) % 1) });
}

/** x: along the wall; halo: the same place in the town. */
const lamp = (f, town, x, halo) => {
  f.box(0.1, 0.16, 0.06, TONE.iron, { p: [x, 2.98, 0.03], bevel: 0 });
  f.box(0.05, 0.05, 0.42, TONE.iron, { p: [x, 3, 0.24], bevel: 0 });
  f.cyl(0.05, 0.17, 0.13, '#2f6a60', { mat: 'paint', p: [x, 2.93, 0.42], seg: 8 });
  f.box(0.1, 0.05, 0.1, '#ffd79a', { p: [x, 2.85, 0.42], glow: 1.6, bevel: 0 });
  town.halo(halo, 1.3, 'door');
};

/** The northern half goes with the northern terrace, the southern with the other one: they are always seen together. */
export function eastEnd(f, town, leaves, south) {
  const [a, b] = south ? [22, SOUTH] : [FROM, 22];
  f.group([EAST, 0, a], [0, -HALF_PI, 0], () => {
    length(f, b - a, BRICK, south
      ? { piers: [5.2, 10.4, 15.6], ivy: [[7.4, 1.06], [17.4, 1]], posters: [['poster-cat', 3.5, 1.5, 0.03], ['poster-choir', 4.1, 1.43, -0.04]] }
      : { piers: [5.2, 10.4, 15.6], ivy: [[7.6, 1.08], [12.6, 0.9]], posters: [['poster-sofa', 17, 1.46, 0.03], ['poster-cat', 14.8, 1.5, -0.03]] });
    f.decal(south ? 'tag-allow' : 'tag-safe', { p: [south ? 12.9 : 14.2, 0.95, 0.02], w: 1.9, h: 0.72 });
    for (const z of [...LAMPS, 36.5, 9]) if (z > a && z < b) lamp(f, town, z - a, [EAST - 0.44, 2.82, z]);
  });
  if (south) {
    f.group([48, 0, SOUTH], [0, Math.PI, 0], () => f.group([-4, 0, 0], null, () => length(f, 4, BRICK, { ivy: [[0.4, 0.8]] })));
    alleyEnd(f, town, 'station', { ivy: [[2.5, 1.1]], posters: [['poster-sofa', 0.75, 1.5, 0.04], ['poster-cat', 1.35, 1.44, -0.03]] });
  }
  for (const [z, h, seed] of south ? [[27.6, 7.4, 4], [36.4, 6.6, 8]] : [[14.6, 7, 6]]) f.group([EAST + 2.6, 0, z], [0, seed, 0], () => tree(f, leaves, h, seed));
}

/** What an alley ends at: the same old wall from side to side, and a lamp over it, so that one sees from afar that there is no way through. */
export function alleyEnd(f, town, key, o) {
  const { x, w, high } = ALLEYS[key];
  f.group([x + w, 0, SOUTH], [0, Math.PI, 0], () => {
    length(f, w, BRICK, { ...o, high });
    lamp(f, town, w / 2, [x + w / 2, 2.82, SOUTH - 0.44]);
  });
}

/** Between the tunnel and the first block of flats. */
export function westEnd(f) {
  f.group([-EAST, 0, 8], [0, HALF_PI, 0], () => {
    length(f, 8 - FROM, BRICK, { ivy: [[3.4, 1.05]], posters: [['poster-choir', 1.4, 1.5, 0.04], ['poster-sofa', 2, 1.44, -0.02]] });
    f.decal('tag-peng', { p: [5.2, 1.2, 0.02], w: 1.7, h: 0.64 });
  });
}
