// The Wharf of Camlock: containers, the crane, the boot sale. What the parts are: town.js.
import { both } from './town-homes-far.js';
import { homesAtlas } from './town-homes-paint.js';
import { HALF_PI, TONE, bin, block, bush, wall } from './town-homes-tools.js';
import { CRANE_LAMPS, VAN_LAMPS, blanket, container, crane, crate, nets, rope, van } from './town-wharf-things.js';

const TAGS = ['container', 'van', 'crate', 'crane'];
export const draws = (box) => TAGS.includes(box.tag);

const SODIUM = [1, 0.62, 0.24];
export const lamps = () => [
  ...CRANE_LAMPS, ...VAN_LAMPS,
  { p: [51.2, 3, -21.5], c: SODIUM, k: 2.6, reach: 2.2 }, { p: [30, 3.4, -24.4], c: [1, 0.74, 0.44], k: 1.8, reach: 2 }, { p: [44, 3.1, -15.3], c: [1, 0.74, 0.44], k: 1.5, reach: 1.8 },
];

export function build(town) {
  const atlas = homesAtlas(town);
  both(town, atlas, 'wharf', (f, to) => {
    yard(f, to);
    if (town.quality === 'low') sale(f, to);
  });
  if (town.quality !== 'low') both(town, atlas, 'boot sale', sale);
  return {};
}

function yard(f, town) {
  container(f, [27, 33, -27.6, -25.2], 0, '#c4542c', 'ship-problem', 1);
  container(f, [26.4, 32.4, -27.5, -25.1], 2.6, '#2f6f8a', 'ship-leaves', -1);
  container(f, [36, 38.4, -28, -22], 0, '#3f7a4a', 'ship-heavy', -1);
  container(f, [41, 47, -18.4, -16], 0, '#d0a02c', 'ship-tuesday', 1);
  container(f, [14.5, 16.9, -27.5, -21.5], 0, '#8a3a5a', 'ship-leaves', -1);
  container(f, [14.6, 17, -27.9, -21.9], 2.6, '#c8c4b4', 'ship-heavy', -1);
  // Lamps on the containers, one of them tired.
  for (const [x, y, z] of [[30, 3.05, -25.02], [44, 2.75, -15.9]]) {
    f.box(0.3, 0.1, 0.16, TONE.iron, { p: [x, y, z], bevel: 0 });
    f.box(0.22, 0.05, 0.12, '#ffd79a', { p: [x, y - 0.07, z + 0.01], glow: 1.6, bevel: 0 });
  }
  town.halo([30, 2.95, -24.85], 1.6, 'door');
  town.halo([44, 2.65, -15.75], 1.4, 'tired');
  nets(f, 42.6, -16, 2.2);
  crane(f, town);
  endWall(f, town);
}

function sale(g, town) {
  van(g, town);
  blanket(g);
  crate(g, [31.5, 32.7, -15.8, -14.6], 0.9, () => rope(g));
  crate(g, [32.9, 34.1, -15.4, -14.2], 0.9, () => g.group([0.1, 0, 0.1], [0, 0.4, 0], () => {
    g.box(0.5, 0.4, 0.42, '#a8845a', { p: [0, 0.2, 0], bevel: 0 });
    for (const t of [0, Math.PI]) g.picture('card', { p: [0, 0.2, t ? -0.212 : 0.212], r: [0, t, 0] });
  }));
  crate(g, [36.4, 37.6, -13.6, -12.4], 0.9, () => rope(g, 0.3));
}

/** Where the Wharf ends: old brick, and in front of it the hoarding of flats that nobody will build. */
function endWall(f, town) {
  const L = 21.7;
  f.group([52, 0, -29], [0, -HALF_PI, 0], () => {
    wall(f, L, 3.4, '#6a4a3c', { cell: 2.3 });
    for (let i = 0; i < 9; i++) f.box(L / 9 - 0.02, 0.12, 0.3, i % 2 ? '#7f7c74' : '#8a877e', { mat: 'concrete', p: [((i + 0.5) * L) / 9, 3.46, 0.05], bevel: 0 });
    for (let i = 0; i < 5; i++) {
      const x = 4.4 + i * 2.5;
      if (i % 2 === 0) f.picture('hoarding', { p: [x, 1.24, 0.05], h: 2.1, glow: 0.14 });
      else f.box(2.42, 2.1, 0.04, i === 1 ? '#2f6a72' : '#5a6a72', { mat: 'wood', p: [x, 1.24, 0.03], bevel: 0 });
      block(f, x - 1.27, x - 1.2, 0.1, 2.36, 0.02, 0.07, '#4a3a2a', { mat: 'wood' });
    }
    f.decal('tag-safe', { p: [6.9, 1.2, 0.058], w: 2.1, h: 0.78 }).decal('tag-allow', { p: [11.9, 1.3, 0.058], w: 2, h: 0.74 });
    for (const [n, x, r] of [['poster-sofa', 17.4, 0.03], ['poster-cat', 18, -0.05], ['poster-choir', 18.7, 0.02]]) f.picture(n, { p: [x, 1.5, 0.016], r: [0, 0, r], w: 0.5, h: 0.72, glow: 0.1 });
    for (const [x, k] of [[1.4, 1.3], [20.6, 1.4]]) f.decal('ivy', { p: [x, 1.1 * k, 0.03], w: 1.9 * k, h: 2.2 * k, ny: 2 });
    for (const x of [2.6, 16.2, 19.8]) f.group([x, 3.5, 0.02], null, () => bush(f, 'buddleia', 1.1, 1.1, { turn: x }));
    for (let i = 0; i < 9; i++) f.decal('weeds', { p: [1.3 + i * 2.35, 0.2, 0.08], w: 1.7, h: 0.42 + 0.1 * (i % 3) });
    f.box(0.12, 0.16, 0.3, TONE.iron, { p: [7.5, 3.1, 0.15], bevel: 0 });
    f.box(0.3, 0.06, 0.2, '#ffb060', { p: [7.5, 3, 0.36], glow: 1.6, bevel: 0 });
  });
  town.halo([51.6, 2.95, -21.5], 1.9, 'tired');
}
export { bin };
