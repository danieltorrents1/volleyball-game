// Boarded Row: two brick terraces of six, face to face. Four of the houses are lived in; the other eight are bandos and go
// from boards to bunting in five stages. A house is drawn in its own frame: x from 0 to 5 along the street, y up, and +z out into
// the street, with z = 0 where its box in shared/town.js ends. Its real front stands 60 cm further back, behind a low wall.
import { BANDOS, HOUSES } from '../../../shared/town.js';
import { blend, shade } from '../kit.js';
import { eastEnd } from './town-homes-ends.js';
import { both, drawn, either, flatFor, onFilm } from './town-homes-far.js';
import { number } from './town-homes-windows.js';
import { BRICK, HALF_PI, Slots, TONE, bin, block, bush, dish, facets, lump, pot, setBack, strut, wall, withLamps } from './town-homes-tools.js';

const W = 5;
const BACK = -0.6; // the front wall
const KERB = 0.12;
const FLOOR = 0.42; // two steps up
const EAVES = 6.05;
const WARM = [1, 0.72, 0.4];

/** What makes one house different from the next: paint for the day it is done up, its door, and what is on its boards. */
const LOOKS = {
  1: { paint: '#d86a4a', door: '#1f3f58', boards: ['window', 'pigeon', 'plain'] },
  3: { paint: '#5f9ac0', door: '#e8c22e', boards: ['stripes', 'plain', 'eyes'] },
  4: { paint: '#e0b040', door: '#8a2a4a', boards: ['pigeon', 'window', 'stripes'] },
  6: { paint: '#7fbf9e', door: '#d8433a', boards: ['eyes', 'stripes', 'window'] },
  7: { paint: '#e29ab0', door: '#2a5a4a', boards: ['plain', 'eyes', 'pigeon'] },
  9: { paint: '#8a78bc', door: '#f0b32c', boards: ['window', 'stripes', 'pigeon'] },
  10: { paint: '#4f9c94', door: '#e0567a', boards: ['stripes', 'pigeon', 'plain'] },
  12: { paint: '#ecd48a', door: '#2f6fa8', boards: ['pigeon', 'plain', 'window'] },
  2: { door: '#2f7a5a', bay: 'nan', up: ['cat', 'dark'], paint: null, trim: '#e8dfc6', plants: 2 },
  5: { door: '#a82a34', bay: 'home', up: ['books', 'cat'], paint: null, trim: '#e8dfc6', plants: 3, gnome: true },
  8: { door: '#2f5f9a', bay: 'plants', up: ['fairy', 'home'], paint: null, trim: '#e8dfc6', plants: 4 },
  11: { door: '#e07a2c', bay: 'telly', up: ['cat', 'plants'], paint: null, trim: '#e8dfc6', plants: 2 },
};

const flip = (m, x) => (m ? W - x : x);
const glowOf = (scene) => (scene.startsWith('board') ? 0 : scene.endsWith('dark') ? 0.25 : 0.7);

/** A window in the front wall with its sill and the stone over it. scene: 'sash-..' or 'board-..'; at: the middle of its lower edge. */
function window(f, scene, x, y, z, w, h, trim) {
  f.picture(scene, { p: [x, y + h / 2, z - 0.05], w, h, glow: glowOf(scene) });
  f.box(w + 0.24, 0.1, 0.2, trim, { mat: 'concrete', p: [x, y - 0.05, z + 0.02], bevel: 0 });
  f.box(w + 0.3, 0.2, 0.08, trim, { mat: 'concrete', p: [x, y + h + 0.1, z + 0.02], bevel: 0 });
  for (const s of [-1, 1]) f.box(0.012, h, 0.05, shade(trim, 0.4), { p: [x + s * (w / 2 + 0.004), y + h / 2, z - 0.026], bevel: 0 });
}

/** The bay: three windows on a brick foot, under a little roof of lead. */
function bay(f, m, scenes, trim, brick, mat) {
  const x = flip(m, 3.4);
  const [wide, front, z0, z1] = [1.12, 0.62, BACK, -0.2];
  const [y0, y1, y2] = [KERB, 0.98, 2.52];
  const side = Math.hypot(wide - front, z1 - z0);
  const turn = Math.atan2(wide - front, z1 - z0); // of the slanting sides, from the street
  const ring = (a, b, d, color, o) => {
    const e = d;
    f.slab([[-wide - e, 0], [wide + e, 0], [wide + e, 0.001], [front + e * 0.7, z1 - z0 + e], [-front - e * 0.7, z1 - z0 + e], [-wide - e, 0.001]], b - a, color, { ...o, p: [x, (a + b) / 2, z0], r: [HALF_PI, 0, 0], s: [1, 1, 1] });
  };
  ring(y0, y1 - 0.1, 0, brick, { mat });
  ring(y1 - 0.1, y1, 0.05, trim, { mat: 'concrete' });
  ring(y2, y2 + 0.24, 0.02, trim, { mat: 'concrete' });
  ring(y2 + 0.24, y2 + 0.31, 0.1, trim, { mat: 'concrete' });
  // Its roof leans back against the house.
  const [ry, top] = [y2 + 0.31, y2 + 0.66];
  const corner = [[x - wide - 0.1, ry, z0], [x - front - 0.07, ry, z1 + 0.1], [x + front + 0.07, ry, z1 + 0.1], [x + wide + 0.1, ry, z0], [x + wide * 0.62, top, z0], [x - wide * 0.62, top, z0]];
  facets(f, corner, [[0, 1, 5], [1, 2, 4, 5], [2, 3, 4]], TONE.lead, { mat: 'metal' });
  const [mid, wing] = scenes;
  const h = y2 - y1;
  f.picture(mid, { p: [x, y1 + h / 2, z1], w: front * 2 - 0.12, h, glow: glowOf(mid) });
  for (const s of [-1, 1]) {
    f.group([x + s * (wide + front) / 2, y1 + h / 2, (z0 + z1) / 2], [0, s * (HALF_PI - turn), 0], () => f.picture(wing, { w: side - 0.1, h, glow: glowOf(wing) }));
    f.box(0.13, h, 0.13, trim, { mat: 'concrete', p: [x + s * front, y1 + h / 2, z1 - 0.045], bevel: 0 });
    f.box(0.1, h, 0.1, trim, { mat: 'concrete', p: [x + s * (wide - 0.03), y1 + h / 2, z0 + 0.04], bevel: 0 });
  }
}

/** Two steps, the door in its stone frame, the light over it. */
function doorway(f, m, trim, { door = null, steel = false, lamp = false }) {
  const x = flip(m, 1.3);
  const [w, h] = [0.95, 2.1];
  f.box(1.5, 0.15, 0.6, TONE.stone, { p: [x, KERB + 0.075, -0.3], bevel: 0 });
  f.box(1.3, 0.15, 0.3, TONE.stone, { p: [x, KERB + 0.225, -0.45], bevel: 0 });
  if (steel) f.picture('steel-door', { p: [x, FLOOR + h / 2, BACK - 0.05], w, h });
  else f.picture('front-door', { p: [x, FLOOR + h / 2, BACK - 0.08], w, h, tint: door, glow: 0.06 });
  if (lamp || (door && !steel)) f.picture('fanlight', { p: [x, FLOOR + h + 0.21, BACK - 0.08], w, h: 0.4, glow: lamp ? 0.95 : 0.35, tint: lamp ? '#ffffff' : '#8a8a90' });
  else f.box(w, 0.4, 0.03, '#a87d4c', { mat: 'wood', p: [x, FLOOR + h + 0.21, BACK - 0.06], bevel: 0 });
  for (const s of [-1, 1]) {
    f.box(0.17, h + 0.44, 0.16, trim, { mat: 'concrete', p: [x + s * (w / 2 + 0.085), FLOOR + (h + 0.44) / 2, BACK + 0.02], bevel: 0 });
    f.box(0.012, h + 0.4, 0.08, shade(trim, 0.45), { p: [x + s * w / 2, FLOOR + (h + 0.4) / 2, BACK - 0.04], bevel: 0 });
  }
  f.box(w + 0.5, 0.2, 0.26, trim, { mat: 'concrete', p: [x, FLOOR + h + 0.53, BACK + 0.06], bevel: 0 });
}

/** The wall of the front with holes for its windows, in brick or painted. */
function frontWall(f, m, brick, paint, holes) {
  f.group([0, 0, BACK], null, () => wall(f, W, EAVES, paint || brick, { mat: paint ? 'plaster' : 'brick', holes, cell: 1.7, cutY: [0.7] }));
}

const holesOf = (m) => {
  const [d, b] = [flip(m, 1.3), flip(m, 3.4)];
  return [[d - 0.475, d + 0.475, FLOOR, FLOOR + 2.5], [d - 0.5, d + 0.5, 3.75, 5.2], [b - 0.5, b + 0.5, 3.75, 5.2]];
};

/** The low wall to the pavement, open in front of the door. */
function gardenWall(f, m, color, mat, cope) {
  const d = flip(m, 1.3);
  const spans = [[0.02, d - 0.62], [d + 0.62, W - 0.02]];
  for (const [a, b] of spans) {
    if (b - a < 0.15) continue;
    block(f, a, b, 0, 0.56, -0.13, 0, color, { mat });
    f.box(b - a + 0.04, 0.07, 0.19, cope, { mat: 'concrete', p: [(a + b) / 2, 0.595, -0.065], bevel: 0 });
  }
  for (const x of [d - 0.62, d + 0.62]) f.box(0.22, 0.86, 0.2, color, { mat, p: [x, 0.43, -0.09], bevel: 0 });
  for (const x of [d - 0.62, d + 0.62]) f.box(0.28, 0.07, 0.24, cope, { mat: 'concrete', p: [x, 0.895, -0.09], bevel: 0 });
}

/** A lantern beside the door and its glow on the wall. */
function lantern(f, x, y) {
  f.box(0.05, 0.05, 0.2, TONE.iron, { p: [x, y + 0.2, BACK + 0.1], bevel: 0 });
  f.cyl(0.05, 0.09, 0.22, '#ffdf9e', { p: [x, y, BACK + 0.17], seg: 6, glow: 1.6 });
  f.cyl(0.02, 0.12, 0.09, TONE.iron, { p: [x, y + 0.15, BACK + 0.17], seg: 6 });
  f.decal('glow', { p: [x, y, BACK + 0.03], w: 2.1, h: 2.1, glow: 1 });
}

/** A box of flowers under a window. */
function flowers(f, x, y, w, color) {
  f.box(w, 0.2, 0.2, '#e8dfc6', { p: [x, y - 0.02, BACK + 0.2], bevel: 0 });
  f.decal(color, { p: [x, y + 0.27, BACK + 0.24], w: w + 0.24, h: 0.5 }).decal(color, { p: [x + 0.05, y + 0.2, BACK + 0.31], w: w + 0.1, h: 0.4 });
}

/** A bando's front in one of its five stages, see docs/STREETS.md. */
function bando(f, h, stage) {
  const { m, n, brick } = h;
  const look = LOOKS[n];
  const done = stage >= 4;
  const trim = done ? '#f0eadb' : stage >= 2 ? '#c4bba6' : '#8f887a';
  const [d, b] = [flip(m, 1.3), flip(m, 3.4)];
  frontWall(f, m, stage ? brick : shade(brick, 0.86), done ? look.paint : null, holesOf(m));
  const [first, second, third] = look.boards;
  const freed = stage >= 2;
  bay(f, m, freed ? [stage >= 3 ? 'sash-cat' : 'sash-home', stage >= 4 ? 'slim-plants' : 'slim-home'] : [`board-${first}`, 'board-plain'], trim, done ? look.paint : brick, done ? 'plaster' : 'brick');
  window(f, stage >= 3 ? (done ? 'sash-fairy' : 'sash-books') : stage >= 1 ? 'sash-bulb' : `board-${second}`, d, 3.75, BACK, 1, 1.45, trim);
  window(f, stage >= 3 ? (done ? 'sash-plants' : 'sash-home') : `board-${third}`, b, 3.75, BACK, 1, 1.45, trim);
  doorway(f, m, trim, { steel: stage < 2, door: look.door, lamp: stage >= 3 });
  gardenWall(f, m, done ? '#f0eadb' : brick, done ? 'plaster' : 'brick', done ? look.door : TONE.stone);

  const out = m ? -1 : 1; // which way the bay lies from the door
  if (stage < 2) {
    // Nobody has been here for years, or somebody would like you to think so.
    for (const [x, w] of [[(d + 0.62 * out + (m ? 0.02 : W - 0.02)) / 2, 2.6], [m ? W - 0.4 : 0.4, 0.75]]) f.decal('weeds', { p: [x, KERB + 0.25, BACK + 0.2], w, h: stage ? 0.4 : 0.62 });
    f.decal('buddleia', { p: [flip(m, 4.5), EAVES + 0.42, 0.02], w: 1.15, h: 1.15 });
    f.picture('notice', { p: [d - out * 0.86, 1.75, BACK + 0.012], w: 0.42, h: 0.56 });
  }
  if (!stage) {
    // The mattress that came with the house.
    f.group([b + out * 0.12, 0.86, -0.07], [-0.12, 0.03, 0.05 * out], () => {
      f.box(1.7, 1.02, 0.14, '#b3ac9c', { mat: 'cloth', bevel: 0.05 });
      for (let i = -2; i <= 2; i++) f.box(0.07, 0.96, 0.146, '#74808e', { p: [i * 0.32, 0, 0], bevel: 0 });
      f.decal('damp', { p: [0.2, -0.1, 0.078], w: 1.2, h: 0.8 });
    });
    f.box(1.5, 0.09, 0.12, TONE.iron, { p: [flip(m, 4.1), EAVES - 0.34, 0.02 - 0.1], r: [0, 0, 0.32 * out], bevel: 0 }); // the gutter, on its way down
  }
  if (stage >= 2) f.group([m ? W - 0.38 : 0.38, KERB, -0.34], null, () => bin(f, stage >= 4 ? '#2f6a4c' : '#454b52'));
  if (stage >= 3) {
    lantern(f, d - out * 0.82, 2.28);
    number(f, n, 0.24, { p: [d + out * 0.74, 2.2, BACK + 0.03] });
  } else if (freed) number(f, n, 0.15, { p: [d, 1.98, BACK - 0.06] });
  if (done) {
    flowers(f, d, 3.66, 1.15, 'blooms-red');
    flowers(f, b, 3.66, 1.15, 'blooms-gold');
    f.group([0, 0, 0.03], null, () => {
      for (const s of [0, 1]) f.decal('bunting', { p: [W / 4 + s * (W / 2), 3.27 - 0.03 * s, 0], r: [0, 0, s ? 0.05 : -0.05], w: W / 2, h: 0.36, glow: 0.25 });
    });
    // A bench under the bay window, and pots wherever one fits.
    f.box(1.2, 0.05, 0.3, TONE.plank, { p: [b, 0.94, -0.03], bevel: 0.01 });
    for (const [x, r, grows] of [[d + out * 0.86, 0.15, 'blooms-gold'], [m ? W - 0.98 : 0.98, 0.11, 'leafy']]) f.group([x, KERB, -0.34], null, () => pot(f, r, { clay: '#c4602c', grows, turn: n }));
    f.group([d + out * 0.62, 2.62, -0.1], null, () => {
      strut(f, [0, 0.35, BACK + 0.12], [0, 0.35, 0.02], 0.014, TONE.iron, { seg: 4 });
      strut(f, [0, 0.35, 0], [0, 0.06, 0], 0.008, TONE.iron, { seg: 3 });
      f.cyl(0.17, 0.08, 0.14, '#6e4d33', { p: [0, 0, 0], seg: 6, open: true });
      f.group([0, -0.06, 0], null, () => bush(f, 'blooms-red', 0.62, 0.36, { turn: n }));
    });
  }
}

/** Light that comes out of a bando, by stage. Local coordinates of its front, turned into the world by the caller. */
const lampsOf = (h, stage) => {
  const [d, b] = [flip(h.m, 1.3), flip(h.m, 3.4)];
  const list = [];
  if (stage >= 1) list.push([[d, 4.4, 0.5], 0.7, 1.3]);
  if (stage >= 2) list.push([[b, 1.8, 0.7], 0.9, 1.5]);
  if (stage >= 3) list.push([[d, 2.4, 0.5], 1.5, 1.9], [[b, 4.4, 0.5], 0.7, 1.3]);
  return list.map(([p, k, reach]) => ({ p: h.toWorld(p), c: WARM, k, reach }));
};

/** One of the four houses where people live in peace. */
function home(f, h) {
  const { m, n, brick } = h;
  const look = LOOKS[n];
  const [d, b] = [flip(m, 1.3), flip(m, 3.4)];
  const out = m ? -1 : 1;
  frontWall(f, m, blend(brick, '#a8845c', 0.35), look.paint, holesOf(m));
  bay(f, m, [`sash-${look.bay}`, look.bay === 'plants' ? 'slim-plants' : 'slim-home'], look.trim, brick, 'brick');
  window(f, `sash-${look.up[0]}`, d, 3.75, BACK, 1, 1.45, look.trim);
  window(f, `sash-${look.up[1]}`, b, 3.75, BACK, 1, 1.45, look.trim);
  doorway(f, m, look.trim, { door: look.door, lamp: true });
  gardenWall(f, m, brick, 'brick', TONE.stone);
  lantern(f, d - out * 0.82, 2.28);
  number(f, n, 0.24, { p: [d + out * 0.74, 2.2, BACK + 0.03] });
  if (n !== 11) flowers(f, d, 3.66, 1.15, n === 8 ? 'blooms-gold' : 'blooms-red');
  if (n === 8 || n === 2) flowers(f, b, 3.66, 1.15, 'blooms-gold');
  for (let i = 0; i < look.plants; i++) f.group([[d + out * 0.86, m ? W - 0.98 : 0.98, b - 0.8, b + 0.9][i], KERB, -0.32], null, () => pot(f, [0.14, 0.11, 0.1, 0.12][i], { clay: ['#c4602c', '#3f6a72', '#cfc4ae', '#8a4a30'][i], grows: ['blooms-red', 'leafy', 'blooms-gold', 'leafy'][i], turn: i + n }));
  f.group([m ? W - 0.38 : 0.38, KERB, -0.34], null, () => bin(f, '#454b52'));
  if (look.gnome) f.group([d + out * 0.62, 0.93, -0.09], [0, 0.3, 0], () => gnome(f, 1));
  // The hedge that somebody cuts with nail scissors.
  if (n === 2 || n === 11) f.box(2.1, 0.34, 0.2, '#3f5f34', { mat: 'foliage', p: [b, 0.78, -0.09], bevel: 0.06 });
  if (n === 8) f.decal('bunting', { p: [W / 2, 3.24, 0.03], w: 3.4, h: 0.34, glow: 0.25 });
}

/** Keeps watch. About 30 cm tall. */
export function gnome(f, k = 1) {
  f.group([0, 0, 0], null, () => {
    f.cyl(0.05, 0.075, 0.13, '#2f5f9a', { p: [0, 0.065, 0], seg: 7, open: true });
    f.ball(0.048, '#e0b090', { p: [0, 0.165, 0.008], seg: 6 });
    f.cyl(0.005, 0.055, 0.14, '#d8302c', { p: [0, 0.255, 0], seg: 7, open: true });
    lump(f, 0.046, '#f0ece0', [0, 0.13, 0.026], { mat: 'plain', s: [0.9, 1.1, 0.7] });
  }, k);
}

// ------------------------------------------------------------------------------------------------
// What the six houses of a side share: roof, chimneys, end walls, backs

function terrace(f, houses, brick, depth, ridge) {
  const L = houses.length * W;
  const top = EAVES + 2.9;
  // Slates, in rows wide enough to be seen: front slope, back slope.
  const slope = (z0, y0, z1, y1, n) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      const p = (u) => [z0 + (z1 - z0) * u, y0 + (y1 - y0) * u];
      const [[za, ya], [zb, yb]] = [p(a), p(b)];
      const lift = 0.035;
      const face = z1 < z0 ? [[0, ya + lift, za], [L, ya + lift, za], [L, yb, zb], [0, yb, zb]] : [[L, ya + lift, za], [0, ya + lift, za], [0, yb, zb], [L, yb, zb]];
      facets(f, face, [[0, 1, 2, 3]], i % 2 ? '#4b4e5e' : '#454858', { mat: 'tile', wet: 0.5 });
      if (i) facets(f, [[face[0][0], ya, za], [face[1][0], ya, za], face[1], face[0]], [[0, 1, 2, 3]], '#32343e', { mat: 'tile' }); // the lower edge of the slates
    }
  };
  slope(BACK + 0.32, EAVES + 0.02, -ridge, top, 5);
  slope(-depth + 0.02, EAVES + 0.02, -ridge, top, 2);
  block(f, 0, L, top - 0.05, top + 0.07, -ridge - 0.1, -ridge + 0.1, '#7a4436', { mat: 'brick' });
  // Eaves: a board, a gutter, and shadow under them.
  block(f, 0, L, EAVES - 0.22, EAVES, BACK, BACK + 0.2, TONE.stone);
  block(f, 0, L, EAVES - 0.1, EAVES + 0.06, BACK + 0.2, BACK + 0.34, TONE.iron);
  for (let i = 0; i <= houses.length; i++) {
    const x = Math.min(L - 0.12, Math.max(0.12, i * W));
    // The wall between two houses goes on through the roof, and carries the chimneys.
    f.slab([[-BACK - 0.36, EAVES - 0.1], [ridge, top + 0.34], [depth - 0.05, EAVES - 0.1]].map(([z, y]) => [z, y]).reverse(), 0.24, brick, { mat: 'brick', p: [x, 0.16, 0], r: [0, HALF_PI, 0] });
    if (i === houses.length) continue;
    f.group([x + (i ? 0 : 0.25), top + 0.1, -ridge + 1.1], null, () => {
      f.box(0.62, 2.3, 1.5, brick, { mat: 'brick', p: [0, -0.3, 0], bevel: 0 });
      f.box(0.76, 0.12, 1.64, TONE.stone, { p: [0, 0.86, 0], bevel: 0 });
      for (let k = 0; k < 4; k++) f.cyl(0.095, 0.12, 0.42 + 0.1 * (k % 2), k === 2 ? '#8f8a80' : '#a8563a', { p: [0, 1.1, -0.54 + k * 0.36], seg: 7, open: true });
    });
    if (i % 2) f.box(0.09, EAVES - KERB, 0.09, TONE.iron, { p: [x, (EAVES + KERB) / 2, BACK + 0.09], bevel: 0 }); // a downpipe
    if (i === 1 || i === 4) aerial(f, x, top + 1.1, -ridge + 0.7);
  }
}

function aerial(f, x, y, z) {
  strut(f, [x, y - 0.4, z], [x, y + 1.5, z], 0.022, TONE.steel, { seg: 4 });
  strut(f, [x - 0.5, y + 1.4, z], [x + 0.7, y + 1.4, z], 0.014, TONE.steel, { seg: 3 });
  for (let i = 0; i < 7; i++) strut(f, [x - 0.45 + i * 0.18, y + 1.4, z - 0.26 + i * 0.02], [x - 0.45 + i * 0.18, y + 1.4, z + 0.26 - i * 0.02], 0.008, TONE.steel, { seg: 3 });
}

/**
 * The end of the terrace, seen from the side, from its front wall to the rear one and up to the slates, which stick out a little.
 * ridge: metres from the street. first: the street is where x = 0. Its own frame looks out along +z.
 */
function gable(f, depth, ridge, brick, first) {
  const at = (z) => (first ? z : depth - z);
  f.group([first ? -BACK : 0, 0, 0], null, () => wall(f, depth + BACK, EAVES, brick, { cell: 1.9 }));
  facets(f, [[at(0.24), EAVES, 0], [at(depth), EAVES, 0], [at(ridge), EAVES + 3.2, 0]], [first ? [0, 1, 2] : [1, 0, 2]], brick, { mat: 'brick' });
}

/** Backs of the north side, where the canal goes by: kitchens, pipes, and what the neighbours have put up. Its frame looks out along +z. */
function backs(f, houses, brick) {
  const L = houses.length * W;
  const list = [...houses].reverse();
  const holes = [];
  list.forEach((h, i) => holes.push([i * W + 0.6, i * W + 1.6, 3.8, 5.1], [i * W + 3.3, i * W + 4.1, 3.9, 4.9], [i * W + 2.9, i * W + 4.4, 1.25, 2.45], [i * W + 0.7, i * W + 1.6, 0.1, 2.2]));
  wall(f, L, EAVES, brick, { panes: holes, cell: 2 });
  const pane = (name, x, y, w, h, lit) => {
    f.picture(name, { p: [x, y + h / 2, setBack(f, 0.06)], w, h, glow: lit ? 0.9 : 0.25 });
    f.box(w + 0.2, 0.09, 0.16, TONE.stone, { p: [x, y - 0.045, 0.02], bevel: 0 });
    f.box(w + 0.2, 0.18, 0.05, TONE.stone, { p: [x, y + h + 0.09, 0.02], bevel: 0 });
  };
  list.forEach((h, i) => {
    const x = i * W;
    const lived = !!LOOKS[h.n].bay;
    if (lived) {
      pane('sash-home', x + 1.1, 3.8, 1, 1.3, true);
      pane('flat-kitchen', x + 3.65, 1.25, 1.5, 1.2, true);
      pane('slim-home', x + 3.7, 3.9, 0.8, 1, true);
      f.picture('flat-door', { p: [x + 1.15, 1.15, -0.05], w: 0.9, h: 2.1, tint: LOOKS[h.n].door });
      f.group([x + 2.4, 3.4, 0.02], null, () => dish(f, 0.4));
    } else {
      pane(i % 3 ? 'board-plain' : 'sash-dark', x + 1.1, 3.8, 1, 1.3, false);
      pane(i % 2 ? 'board-stripes' : 'board-plain', x + 3.7, 3.9, 0.8, 1, false);
      pane(i % 2 ? 'board-eyes' : 'board-window', x + 3.65, 1.25, 1.5, 1.2, false);
      f.picture('steel-door', { p: [x + 1.15, 1.15, -0.05], w: 0.9, h: 2.1 });
    }
    f.box(0.11, EAVES - 0.1, 0.11, TONE.iron, { p: [x + 2.35, EAVES / 2, 0.06], bevel: 0 });
    f.box(1.0, 0.09, 0.09, TONE.iron, { p: [x + 2.85, 3.62, 0.055], r: [0, 0, 0.12], bevel: 0 });
  });
  f.decal('ivy', { p: [4.7, 1.9, 0.03], w: 3.2, h: 3.8 }).decal('ivy', { p: [21.6, 1.5, 0.035], w: 2.4, h: 3 });
  f.decal('tag-allow', { p: [12.1, 1.4, 0.015], w: 1.5, h: 0.6 }).decal('tag-safe', { p: [27.2, 0.75, 0.015], w: 1.6, h: 0.66 });
  for (const x of [7.5, 17.6]) f.decal('weeds', { p: [x, 0.22, 0.05], w: 2.6, h: 0.44 });
}

// ------------------------------------------------------------------------------------------------

/** The twelve houses with their frames: m = door on the right, and how a point in front of one becomes a point of the town. */
function rows() {
  const all = HOUSES.filter((h) => h.n);
  return [0, 1].map((side) => {
    const list = all.filter((h) => (h.face !== 0) === !!side).sort((a, b) => (side ? b.x0 - a.x0 : a.x0 - b.x0));
    const z = side ? list[0].z0 : list[0].z1;
    const x0 = side ? list[0].x1 : list[0].x0;
    const brick = side ? BRICK.red : BRICK.stock;
    return {
      side, z, brick, depth: list[0].z1 - list[0].z0, origin: [x0, 0, z], turn: side ? Math.PI : 0,
      houses: list.map((h, i) => ({
        n: h.n, at: i, m: !!side, brick, lived: h.key === 'home',
        toWorld: ([x, y, w]) => (side ? [x0 - i * W - x, y, z - w] : [x0 + i * W + x, y, z + w]),
      })),
    };
  });
}

export const rowLamps = () => rows().flatMap((r) => r.houses.filter((h) => h.lived).flatMap((h) => lampsOf(h, 3)));

/** The fronts that change with their owners, each by itself in all five stages: `front-3-2` is the house of BANDOS[3] in stage 2. For Roblox, see town.js. */
export function rowFronts(town, atlas) {
  const out = [];
  for (const r of rows()) {
    for (const h of r.houses) {
      if (h.lived) continue;
      for (let stage = 0; stage < 5; stage++) {
        const f = flatFor(town, atlas, true, true);
        f.group(r.origin, [0, r.turn, 0], () => f.group([h.at * W, 0, 0], null, () => bando(f, h, stage)));
        const mine = lampsOf(h, stage);
        out.push({ name: `front-${BANDOS.findIndex((b) => b.n === h.n)}-${stage}`, f, light: mine.length ? withLamps(town.lamps.at, mine) : town.lamps.at, fill: 0.12 });
      }
    }
  }
  return out;
}

/** lane(f, leaves) draws what stands behind the shops on the way here. */
export function buildRow(town, atlas, lane) {
  const stages = new Map(BANDOS.map((b, i) => [b.n, i]));
  const now = BANDOS.map(() => 0);
  const sides = rows();
  const side = (r, f, to, leaves) => {
    const ridge = r.side ? 5.4 : 5.5;
    f.group(r.origin, [0, r.turn, 0], () => {
      terrace(f, r.houses, r.brick, r.depth, ridge);
      for (const h of r.houses) if (h.lived) f.group([h.at * W, 0, 0], null, () => home(f, h));
      block(f, 0.01, W * 6 - 0.01, 0.005, KERB, BACK, -0.005, TONE.stone); // the ground of the front gardens
      for (const x of [0.065, W * 6 - 0.065]) { // and the wall that ends them, as high as the one to the pavement
        f.box(0.13, 0.56, -BACK - 0.13, r.brick, { mat: 'brick', p: [x, 0.28, (BACK - 0.13) / 2], bevel: 0 });
        f.box(0.19, 0.07, -BACK - 0.1, TONE.stone, { mat: 'concrete', p: [x, 0.595, (BACK - 0.1) / 2], bevel: 0 });
      }
    });
    // The ends: one looks at the yard and the High Street, the other at the end of the world.
    const [zN, zS] = r.side ? [r.z, r.z + r.depth] : [r.z - r.depth, r.z];
    f.group([18, 0, zN], [0, -HALF_PI, 0], () => {
      gable(f, r.depth, ridge, r.brick, !!r.side);
      if (r.side) {
        f.decal('tag-safe', { p: [3.6, 1.5, 0.02], w: 2.8, h: 1.06 }).decal('ivy', { p: [9.4, 2.4, 0.03], w: 3.6, h: 4.8 }).decal('weeds', { p: [3.4, 0.24, 0.05], w: 3, h: 0.48 });
        f.decal('tag-peng', { p: [6.9, 1.3, 0.015], w: 2, h: 0.74 });
      } else f.decal('ghost', { p: [5.6, 4.35, 0.02], w: 6, h: 3.35 }).decal('weeds', { p: [2, 0.24, 0.05], w: 3, h: 0.48 }).decal('poster-choir', { p: [8.9, 1.6, 0.02], w: 0.5, h: 0.72 }).decal('poster-sofa', { p: [9.5, 1.55, 0.02], w: 0.5, h: 0.72 });
    });
    f.group([48, 0, zS], [0, HALF_PI, 0], () => {
      gable(f, r.depth, ridge, r.brick, !r.side);
      f.decal('ivy', { p: [r.side ? 11 : 3, 1.8, 0.03], w: 2.8, h: 3.6 });
    });
    if (!r.side) f.group([48, 0, zN], [0, Math.PI, 0], () => backs(f, r.houses, shade(r.brick, 0.94)));
    // The name of the street, at the corner where one comes in.
    f.group(r.origin, [0, r.turn, 0], () => f.picture('street', { p: [r.side ? W * 6 - 0.75 : 0.75, 2.72, BACK + 0.2 + 0.0], w: 1.15, h: 0.26 }));
    eastEnd(f, to, leaves, !!r.side);
    if (r.side) lane(f, leaves);
  };
  const low = town.quality === 'low';
  if (!low) for (const r of sides) both(town, atlas, `row ${r.side ? 'south' : 'north'}`, (f, to, leaves) => side(r, f, to, leaves), { wall: true });

  // The fronts that change with their owners: all eight in one mesh, and once more for afar. On `low` the rest of the houses is in it as well.
  const empty = sides.flatMap((r) => r.houses.filter((h) => !h.lived).map((h) => ({ r, h })));
  const fronts = [true, false].map((near) => new Slots(town, { name: `${low ? 'row' : 'fronts'}${near ? '' : ' far'}`, film: near && ((list) => onFilm(town, atlas, 'fronts', list)) }));
  const draw = ({ r, h }, k) => {
    const stage = now[stages.get(h.n)];
    const mine = lampsOf(h, stage);
    fronts.forEach((slots, i) => {
      const g = flatFor(town, atlas, !i, true);
      g.group(r.origin, [0, r.turn, 0], () => g.group([h.at * W, 0, 0], null, () => bando(g, h, stage)));
      slots.set(k, g, mine.length ? withLamps(town.lamps.at, mine) : town.lamps.at);
    });
  };
  if (!town.apart) empty.forEach(draw);
  if (low) fronts.forEach((slots, i) => slots.set(empty.length, drawn(town, atlas, !i, (f, to, leaves) => sides.forEach((r) => side(r, f, to, leaves)), true)));
  either(town, ...fronts.map((slots) => slots.join()));
  return {
    /** houses: eight numbers 0 to 4, in the order of BANDOS. Only those that have changed are drawn anew. */
    tell(houses) {
      let changed = false;
      empty.forEach((e, k) => {
        const i = stages.get(e.h.n);
        const stage = Math.max(0, Math.min(4, houses[i] | 0));
        if (now[i] === stage) return;
        now[i] = stage;
        draw(e, k);
        changed = true;
      });
      if (changed) fronts.forEach((slots) => slots.join());
    },
  };
}
