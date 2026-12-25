// Camlock, the sides of the houses on the High Street: what has been painted, bolted on and grown there since somebody last
// looked. Every wall is 6 m long; u runs from its corner at the street (0) to the yard (6), so that a thing stays where one
// sees it from the road. Up to 2.5 m nothing sticks out more than 8 cm: one can walk along here.
import { HOUSES, zoneAt } from '../../../shared/town.js';
import { tired } from './town-high-levels.js';
import { bead, strut } from './town-high-shapes.js';

const DEEP = 6;
/** [what, u, height of its middle, ...]. Walls that carry a big picture have no window. */
const WALLS = {
  // the four one sees from the bridge
  'cafe north': [['mural', 3.05, 5.7, 'wall-welcome', 0.34], ['swan', 1.7, 8.75], ['swan', 4.4, 8.75], ['pipe', 5.72], ['hands', 1.2, 1.5]],
  'doner north': [['mural', 3.05, 5.1, 'wall-organs', 0.24], ['swan', 1.7, 7.86], ['swan', 4.4, 7.86], ['pipe', 5.72], ['posters', 4.2, 1.4], ['name', 0.85, 2.36]],
  'chicken south': [['mural', 3.1, 5.2, 'wall-pigeon', 0.2], ['swan', 3.1, 7.95], ['pipe', 5.72], ['posters', 2.2, 1.35], ['tag', 4.6, 1.2, 'tag-bare']],
  'parcels south': [['mural', 3.05, 3.5, 'wall-umbrella', 0.18], ['swan', 1.6, 6.36, 'dead'], ['swan', 4.5, 6.36], ['pipe', 5.72]],
  // the ways to the Old Stables, the Cage, Boarded Row and the Wharf
  'vinyl south': [['sign', 1.95, 3, 'arrow-market'], ['posters', 4.3, 1.4], ['light', 0.45, 2.95], ['cable', 0.6, 5.6, 3.75], ['pipe', 5.7]],
  'chicken north': [['duct', 3.2], ['air', 1.5, 3.4], ['ivy', 4.7, 2.5], ['tag', 2.6, 1.2, 'tag-peak'], ['pipe', 0.2], ['name', 0.95, 2.8]],
  'phones south': [['sign', 1.95, 3, 'arrow-cage'], ['posters', 4.2, 1.4], ['air', 4.3, 3.5], ['cable', 0.4, 5.8, 4.05], ['pipe', 5.7], ['alarm', 0.7, 4.7], ['name', 0.85, 3.74]],
  'tools north': [['ivy', 1.9, 2.5], ['duct', 4.1], ['tag', 5, 1.3, 'tag-allow'], ['pipe', 0.2], ['name', 1, 3.2]],
  'saris south': [['sign', 1.95, 3, 'arrow-row'], ['light', 0.45, 2.95], ['tag', 4.4, 1.35, 'tag-bare'], ['air', 3.9, 3.4], ['cable', 0.4, 5.8, 4.05], ['pipe', 5.7]],
  'quid north': [['piece', 2.9, 1.35, 'art-mind', 3.4, 1.3], ['ivy', 5, 3], ['alarm', 1, 4.6], ['pipe', 0.2], ['name', 1, 3.2], ['light', 5.4, 2.95, 'dead'], ['duct', 2]],
  'hair south': [['sign', 1.95, 3, 'arrow-wharf'], ['posters', 4.3, 1.4], ['light', 0.45, 2.95, 'tired'], ['pipe', 5.7]],
  'parcels north': [['ivy', 4.4, 2.4], ['air', 1.7, 3.3], ['tag', 1.9, 1.3, 'tag-allow'], ['pipe', 0.3], ['duct', 3]],
};
/** The backs, seen from the yards behind: the same, but u runs from 0 to 1 over the whole width, from left to right. Doors are at 0.3. */
const BACKS = {
  vinyl: [['posters', 0.52, 1.4], ['ivy', 0.86, 2.5], ['air', 0.1, 2.95]], chicken: [['duct', 0.87], ['tag', 0.55, 1.3, 'tag-peak'], ['alarm', 0.08, 3.3]],
  cafe: [['duct', 0.87], ['tag', 0.52, 1.2, 'tag-allow']], phones: [['posters', 0.68, 1.4, 2.4], ['air', 0.86, 2.95]], tools: [['ivy', 0.86, 2.6], ['light', 0.3, 2.62]],
  norf: [['air', 0.86, 2.95], ['tag', 0.8, 1.3, 'tag-bare'], ['alarm', 0.08, 3.3]], barber: [['posters', 0.76, 1.4, 1.9], ['light', 0.3, 2.62]], basko: [['piece', 0.62, 1.4, 'art-mind', 3.4, 1.3], ['air', 0.88, 3]],
  chippy: [['duct', 0.87], ['posters', 0.55, 1.4, 2.4], ['light', 0.3, 2.62, 'tired']], hair: [['ivy', 0.82, 2.4], ['air', 0.52, 2.95]], parcels: [['tag', 0.76, 1.3, 'tag-bare']],
  doner: [['duct', 0.87], ['tag', 0.55, 1.2, 'tag-peak'], ['light', 0.3, 2.62, 'dead']], saris: [['air', 0.86, 2.95], ['posters', 0.68, 1.4, 2.4]], quid: [['alarm', 0.08, 3.3], ['ivy', 0.86, 2.4], ['light', 0.3, 2.62, 'tired']],
  mithai: [['duct', 0.87], ['tag', 0.56, 1.2, 'tag-allow']], empty: [['ivy', 0.78, 2.9]],
  station: [['piece', 0.53, 1.4, 'art-bob', 3.3, 1.26], ['ivy', 0.83, 2.7], ['air', 0.08, 2.95], ['pipe', 0.35]],
};
/** Draws on the back of the house `key`, W wide and H high, in a frame with its lower left corner at the origin. */
export function hangBack(f, key, W, H) {
  for (const [what, u, y, a, b, c] of BACKS[key] || []) KINDS[what](f, u * W, y, { a, b, c, H, detail: 1, at: (v) => v * W });
}

const nameOf = (h, south) => `${h.key} ${south ? 'south' : 'north'}`;
export const hasMural = (h, south) => (WALLS[nameOf(h, south)] || []).some(([what]) => what === 'mural');

/** Draws on one wall, in a frame with its lower left corner at the origin, facing +z. H: how high the wall is. */
export function hang(f, h, south, H, detail) {
  const right = h.face > 0 === south; // is the street at the right-hand end of it?
  const at = (u) => (right ? DEEP - u : u);
  for (const [what, u, y, a, b, c] of WALLS[nameOf(h, south)] || []) KINDS[what](f, at(u), y, { a, b, c, H, detail, at });
}

const IRON = '#2b2c30';
const KINDS = {
  mural: (f, x, y, { a, b }) => f.decal(a, { p: [x, y, 0.02], glow: b, nx: 3, ny: 4 }),
  sign: (f, x, y, { a }) => f.decal(a, { p: [x, y, 0.02], glow: 0.3, nx: 2 }),
  posters: (f, x, y, { a }) => f.decal('posters', { p: [x, y, 0.018], glow: 0.14, nx: 2, w: a }),
  name: (f, x, y) => f.box(1.34, 0.31, 0.03, '#17181a', { p: [x, y, 0.015], bevel: 0 }).picture('street', { p: [x, y, 0.034], glow: 0.26 }),
  hands: (f, x, y) => f.decal('hands', { p: [x, y, 0.018], glow: 0.2 }),
  tag: (f, x, y, { a }) => f.decal(a, { p: [x, y, 0.016], w: 1.5, h: 0.5, glow: 0.12 }),
  piece: (f, x, y, { a, b, c }) => f.decal(a, { p: [x, y, 0.018], w: b, h: c, glow: 0.14, nx: 2 }),
  // Two layers, the upper one a little askew and smaller: together they look as deep as a hand.
  ivy: (f, x, y) => {
    f.decal('ivy', { p: [x, y, 0.024], w: 2.9, h: y * 2, glow: 0.03, tint: '#a9ab94', nx: 2, ny: 4 });
    f.decal('ivy', { p: [x + 0.2, y * 0.74, 0.07], r: [0, 0, 0.09], w: 2, h: y * 1.44, glow: 0.05, tint: '#c2c2a8', nx: 2, ny: 3 });
  },
  pipe: (f, x, y, { H }) => {
    f.cyl(0.042, 0.042, H - 0.5, '#1f2022', { p: [x, (H - 0.5) / 2, 0.036], seg: 5, open: true, mat: 'paint' });
    f.box(0.24, 0.24, 0.2, '#1f2022', { p: [x, H - 0.5, 0.1], bevel: 0, mat: 'paint' });
  },
  /** What a kitchen breathes out through. */
  duct: (f, x, y, { H, detail }) => {
    const [y0, y1] = [2.7, H + 0.7];
    f.box(0.46, y1 - y0, 0.4, '#8d949a', { p: [x, (y0 + y1) / 2, 0.22], bevel: 0, mat: 'metal', wet: 0.5 });
    f.box(0.62, 0.5, 0.3, '#7a8187', { p: [x, y0 + 0.24, 0.16], bevel: 0, mat: 'metal' });
    f.cyl(0.1, 0.36, 0.26, '#7a8187', { p: [x, y1 + 0.2, 0.22], seg: 6, mat: 'metal' });
    if (detail) for (let q = y0 + 1.5; q < y1; q += 1.5) f.box(0.52, 0.06, 0.46, '#6c7278', { p: [x, q, 0.22], bevel: 0, mat: 'metal' });
    if (detail > 1) f.box(0.07, y1 - y0 - 0.7, 0.012, '#5c4030', { p: [x + 0.12, (y0 + y1) / 2 + 0.2, 0.423], bevel: 0 }); // rust
  },
  air: (f, x, y, { detail }) => {
    f.box(0.92, 0.64, 0.34, '#cfcbbd', { p: [x, y, 0.22], bevel: 0, mat: 'plastic', wet: 0.4 });
    f.cyl(0.25, 0.25, 0.02, '#24262a', { p: [x - 0.14, y, 0.395], r: [Math.PI / 2, 0, 0], seg: 10 });
    if (!detail) return;
    f.cyl(0.07, 0.07, 0.03, '#8b8878', { p: [x - 0.14, y, 0.41], r: [Math.PI / 2, 0, 0], seg: 6 });
    for (const s of [-1, 1]) f.box(0.05, 0.05, 0.42, IRON, { p: [x + s * 0.34, y - 0.35, 0.21], bevel: 0 });
    strut(f, [x + 0.3, y - 0.3, 0.05], [x + 0.36, 0.6, 0.04], 0.025, '#d9d4c4', { seg: 4 });
  },
  alarm: (f, x, y) => {
    f.box(0.36, 0.32, 0.12, '#e8c23a', { p: [x, y, 0.06], bevel: 0, mat: 'plastic', glow: 0.14 });
    bead(f, 0.05, '#4aa0ff', { p: [x, y + 0.19, 0.07], glow: 1.4 });
  },
  /** y: where it ends, a: how high it runs. */
  cable: (f, x, y, { a, at }) => strut(f, [x, a, 0.03], [at(y), a - 0.14, 0.03], 0.014, '#17181a', { seg: 3 }),
  /** A lamp in a cage at head height, over the way in. a: 'dead', 'tired' or nothing. */
  light: (f, x, y, { a, detail }) => {
    f.box(0.3, 0.17, 0.1, IRON, { p: [x, y, 0.05], bevel: 0, mat: 'metal' });
    f.box(0.24, 0.12, 0.08, a ? '#4a463c' : '#ffdca0', { p: [x, y, 0.13], bevel: 0, glow: a ? 0 : 1.5 });
    if (a === 'tired') tired(f, (lit) => lit.box(0.246, 0.126, 0.086, '#ffdca0', { p: [x, y, 0.131], bevel: 0, glow: 1.5 }));
    if (detail) for (const s of [-1, 0, 1]) f.box(0.014, 0.15, 0.1, IRON, { p: [x + s * 0.085, y, 0.135], bevel: 0 });
  },
  /** A lamp on a bent neck over a painting. */
  swan: (f, x, y, { a, detail }) => {
    strut(f, [x, y, 0], [x, y + 0.2, 0.46], 0.022, IRON, { seg: detail ? 5 : 3 });
    strut(f, [x, y + 0.2, 0.46], [x, y + 0.06, 0.66], 0.022, IRON, { seg: detail ? 5 : 3 });
    f.cyl(0.06, 0.2, 0.17, '#2f6653', { p: [x, y - 0.03, 0.7], r: [0.3, 0, 0], seg: detail ? 8 : 6, open: true, mat: 'paint' });
    f.cyl(0.18, 0.18, 0.015, a === 'dead' ? '#4a463c' : '#fff0cc', { p: [x, y - 0.1, 0.7], r: [0.3 + Math.PI, 0, 0], seg: 6, glow: a === 'dead' ? 0 : 1.5 });
  },
};

/** The lamps over back doors. */
const doors = () => HOUSES.flatMap((h) => (BACKS[h.key] || []).filter(([what, , , a]) => what === 'light' && a !== 'dead').map(([, u, y, a]) => {
  const west = h.face > 0;
  return { p: [west ? h.x0 - 0.2 : h.x1 + 0.2, y, west ? h.z0 + u * (h.z1 - h.z0) : h.z1 - u * (h.z1 - h.z0)], out: west ? -1 : 1, state: a };
}));
/** What shines on the sides, in the world: s says to which side the wall looks. */
const shining = () => HOUSES.flatMap((h) => [true, false].flatMap((south) => (WALLS[nameOf(h, south)] || [])
  .filter(([what, , , a]) => (what === 'light' || what === 'swan') && a !== 'dead')
  .map(([what, u, y, a]) => {
    const x = h.face > 0 ? h.x1 - u : h.x0 + u;
    const s = south ? 1 : -1;
    const z = south ? h.z1 : h.z0;
    return { x, y, z, s, state: a, swan: what === 'swan', safe: zoneAt(x, 0, z + s) === 'safe' };
  })));

/** Their light, for the list of lamps that town.js bakes into everything. */
export const lamps = () => [...doors().map(({ p: [x, y, z], out, state }) => ({ p: [x + out * 0.5, y - 0.3, z], c: [1, 0.78, 0.5], k: state ? 0.8 : 1.6, reach: 1.9 })), ...shining().map(({ x, y, z, s, swan, safe, state }) => (swan
  ? { p: [x, y - 1.3, z + s * 1.5], c: [1, 0.88, 0.68], k: safe ? 2.5 : 1.5, reach: 2.6 }
  : { p: [x, y - 0.3, z + s * 0.7], c: [1, 0.78, 0.5], k: state === 'tired' ? 0.8 : 1.7, reach: 1.9 }))];

/** And the glow in the damp air round them. */
export function halos(town) {
  for (const { p, state } of doors()) town.halo(p, 0.55, state === 'tired' ? 'tired' : 'door');
  for (const { x, y, z, s, swan, state } of shining()) town.halo([x, swan ? y - 0.12 : y, z + s * (swan ? 0.72 : 0.2)], swan ? 0.6 : 0.55, state === 'tired' ? 'tired' : 'door');
}
