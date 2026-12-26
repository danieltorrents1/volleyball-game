// The Flats: two slab blocks called Lockside, with walkways that hang over the yard, front doors in all colours, and what
// people keep outside them. A block is drawn in the frame of its front: x along it, y up, +z out over the yard.
import { seeded, shade } from '../kit.js';
import { onWall } from './town-high-levels.js';
import { alleyEnd } from './town-homes-ends.js';
import { both } from './town-homes-far.js';
import { number } from './town-homes-windows.js';
import { BRICK, HALF_PI, TONE, afar, block, dish, facets, footDark, setBack, strut, through, wall } from './town-homes-tools.js';

const GROUND = 3.2;
const STOREY = 2.9;
const DECK = 1.35; // how far the walkways stick out: nobody can walk into them, they begin above three metres
const WARM = [1, 0.74, 0.44];
const DOORS = ['#2f6fa8', '#c83a34', '#2f8a5a', '#e0a02c', '#7a4a9a', '#d8d4c8', '#1f5a66', '#e0762c', '#a82a5a', '#3a3f4a', '#6aa84a'];

/** Where doors and windows are, from the left end of a front, and what its panels are painted with. */
const BLOCKS = [
  {
    key: 'blockA', origin: [-44, 0, 42], turn: HALF_PI, length: 34, floors: 7, stairs: [15, 19], panels: ['#2f8088', '#2f8088', '#e3ddcc'], brick: '#8a6a4e', first: 1,
    doors: [1, 6, 11, 20, 25, 30], small: [2.3, 7.3, 12.3, 21.3, 26.3, 31.3], big: [3.95, 8.95, 13.9, 22.95, 27.95, 32.9], seed: 4,
  },
  {
    key: 'blockB', origin: [-12, 0, 35], turn: Math.PI, length: 28, floors: 5, stairs: [11.6, 16.4], panels: ['#e0983a', '#e3ddcc', '#e0983a'], brick: '#96543f', first: 43,
    doors: [1, 6.4, 17.4, 22], small: [2.3, 7.7, 18.7, 23.3], big: [4.1, 9.5, 20.35, 25.4], seed: 9, wall: [11.6, 16.4],
  },
];
const floorAt = (j) => (j ? GROUND + (j - 1) * STOREY : 0);
const place = (b, [x, y, z]) => (b.turn === Math.PI ? [b.origin[0] - x, y, b.origin[2] - z] : [b.origin[0] + z, y, b.origin[2] - x]);

/** Tubes under the walkways: every one lights the doors of its floor. */
const tubes = (b) => {
  const list = [];
  for (let j = 0; j < b.floors - 1; j++) for (const x of b.doors.filter((_, i) => (i + j) % 2 === 0)) list.push([x + 0.65, floorAt(j + 1) - 0.27, 0.7]);
  return list;
};

export const flatLamps = () => BLOCKS.flatMap((b) => [
  ...tubes(b).map((p) => ({ p: place(b, [p[0], p[1] - 0.2, 0.9]), c: WARM, k: 1.1, reach: 1.7 })),
  ...Array.from({ length: Math.ceil(b.floors / 2) }, (_, i) => ({ p: place(b, [(b.stairs[0] + b.stairs[1]) / 2, 4.4 + i * 5, 1.4]), c: WARM, k: 0.8, reach: 2 })),
]);

const BIG = ['home', 'dark', 'telly', 'dark', 'nan', 'cat', 'dark', 'fairy', 'pink', 'home', 'dark', 'kitchen'];

function front(f, b, town) {
  const rnd = seeded(b.seed);
  const top = floorAt(b.floors);
  const [s0, s1] = b.stairs;
  const panes = [];
  for (let j = 0; j < b.floors; j++) {
    const y = floorAt(j);
    for (const x of b.doors) panes.push([x - 0.45, x + 0.45, y, y + 2.1]);
    for (const x of b.small) panes.push([x - 0.42, x + 0.42, y + 1, y + 2.1]);
    for (const x of b.big) panes.push([x - 0.75, x + 0.75, y + 1, y + 2.1]);
  }
  wall(f, b.length, top, b.brick, { holes: [[s0, s1, 0, top]], panes });
  for (let j = 0; j < b.floors; j++) {
    const y = floorAt(j);
    b.doors.forEach((x, i) => {
      f.picture('flat-door', { p: [x, y + 1.07, setBack(f, 0.09)], tint: DOORS[Math.floor(rnd() * DOORS.length)], glow: 0.12 });
      if (!afar(f)) f.box(1.02, 0.03, 0.4, '#5a4a3a', { mat: 'cloth', p: [x, y + 0.02, 0.24 - (j ? 0 : 0.2)], bevel: 0, s: j ? 1 : [1, 1, 0.2] });
      if (j < 2) number(f, b.first + j * b.doors.length + i, 0.13, { p: [x - 0.62, y + 1.62, 0.012], glow: 0.2 });
    });
    for (const x of b.small) {
      const lit = rnd() < 0.42;
      f.picture(lit ? 'slim-home' : 'slim-dark', { p: [x, y + 1.55, setBack(f, 0.07)], w: 0.84, h: 1.1, glow: lit ? 0.62 : 0.2 });
    }
    for (const x of b.big) {
      const kind = BIG[Math.floor(rnd() * BIG.length)];
      f.picture(`flat-${kind}`, { p: [x, y + 1.55, setBack(f, 0.07)], h: 1.1, glow: kind === 'dark' ? 0.2 : 0.66 });
      if (j < 3) f.box(1.62, 0.07, 0.12, TONE.stone, { p: [x, y + 0.965, 0], bevel: 0 });
      if (kind === 'telly' && j < 4) town.halo(place(b, [x, y + 1.5, 0.12]), 1.1, 'telly');
    }
    if (!j) continue;
    walkway(f, b, j, y, rnd);
  }
  // Roof: a slab that sticks out, a parapet, the box of the lift that does not work.
  f.box(b.length + 0.5, 0.42, 9.4, TONE.stone, { p: [b.length / 2, top + 0.2, -2.6], bevel: 0 });
  block(f, 0, b.length, top + 0.41, top + 0.95, -0.4, -0.2, '#6d6a66');
  stairs(f, b, top, town);
}

function walkway(f, b, j, y, rnd) {
  const L = b.length;
  f.box(L + 0.04, 0.24, DECK + 0.06, TONE.stone, { p: [L / 2, y - 0.12, DECK / 2], bevel: 0 });
  const [s0, s1] = b.stairs;
  const spans = [[0, s0], [s1, L]];
  for (const s of [-1, 1]) f.card(DECK, 0.9, TONE.stone, { p: [s < 0 ? 0 : L, y + 0.45, DECK / 2], r: [0, s * HALF_PI, 0] }); // closed at the end
  for (const [a, e] of spans) {
    const n = Math.round((e - a) / 2.4);
    const w = (e - a) / n;
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * w;
      const bare = (i * 3 + j * 5) % 7 === 0;
      if (bare) through(f, (g) => {
        g.group([x - w / 2 + 0.06, y + 0.02, DECK - 0.03], null, () => g.tiled('bars', w - 0.12, 0.9, { cell: 3 }));
      });
      else f.card(w - 0.1, 0.86, b.panels[(i + j) % b.panels.length], { mat: 'paint', p: [x, y + 0.45, DECK] });
      what(f, b, x, y, j, rnd, w);
    }
    f.box(e - a, 0.06, 0.12, TONE.white, { p: [(a + e) / 2, y + 0.92, DECK - 0.03], bevel: 0 });
    if (j === 1) for (let i = 0; i <= n; i += 2) block(f, Math.min(L - 0.24, Math.max(0, a + i * w - 0.12)), Math.min(L, Math.max(0.24, a + i * w + 0.12)), y - 0.24, floorAt(b.floors), DECK - 0.18, DECK + 0.06, TONE.stone);
  }
}

const COTTON = ['#d8322c', '#f0ece0', '#2f5f9a', '#f0b32c', '#e0567a', '#3fa08a', '#26262c', '#e8d8c0'];
/** Something people keep outside: washing over the rail, a dish, pots, a bicycle, fairy lights. */
function what(f, b, x, y, j, rnd, w) {
  const dice = rnd();
  const rail = y + 0.95;
  if (dice < 0.2) {
    for (let i = 0; i < 3; i++) f.box(0.44, 0.5 + 0.35 * rnd(), 0.03, COTTON[Math.floor(rnd() * COTTON.length)], { mat: 'cloth', p: [x - 0.62 + i * 0.6, rail - 0.26, DECK + 0.03], r: [0, 0, (rnd() - 0.5) * 0.06], bevel: 0, glow: 0.12 });
  } else if (dice < 0.4) f.group([x + 0.3, y + 0.62, DECK + 0.02], null, () => dish(f, 0.5 - rnd()));
  else if (dice < 0.58) {
    f.box(1.5, 0.18, 0.2, '#6e4d33', { p: [x, rail + 0.02, DECK + 0.02], bevel: 0 });
    f.decal(rnd() < 0.5 ? 'blooms-red' : 'blooms-gold', { p: [x, rail + 0.3, DECK + 0.1], w: 1.7, h: 0.6 });
  } else if (dice < 0.66 && j < 5) {
    for (let i = 0; i < 9; i++) f.box(0.06, 0.08, 0.06, ['#ffe2a4', '#ff8a5a', '#8fe0c0', '#ff9ac0'][i % 4], { p: [x - w / 2 + 0.2 + (i * (w - 0.4)) / 8, rail - 0.1 - 0.16 * Math.sin((i / 8) * Math.PI), DECK + 0.04], glow: 1.6, bevel: 0 });
  }
}

/** The stairs: brick, and glass that is lit all night in a colour nobody chose. Where a wall is kept free for a mural there is no door. */
function stairs(f, b, top, town) {
  const [a, e] = b.stairs;
  const [x, w] = [(a + e) / 2, e - a];
  const from = b.wall ? 3.9 : 3.3;
  const high = top + 2.6;
  const [g0, g1] = [w / 2 - 0.95, w / 2 + 0.95];
  f.group([a, 0, 0], null, () => {
    wall(f, w, high, shade(b.brick, 0.86), { holes: [[g0, g1, from, high - 1.4], ...(b.wall ? [] : [[g0, g1, 0, 2.3]])] });
    for (const s of [0, 1]) f.box(0.5, high - top, 5, shade(b.brick, 0.82), { mat: 'brick', p: [s ? w - 0.25 : 0.25, (top + high) / 2, -2.5], bevel: 0 });
    f.box(w + 0.3, 0.3, 5.4, TONE.stone, { p: [w / 2, high + 0.1, -2.4], bevel: 0 });
    f.box(1.9, high - 1.4 - from, 0.06, '#e8a85c', { p: [w / 2, (from + high - 1.4) / 2, -0.12], glow: 0.72, bevel: 0, to: '#c8843a' });
    const n = Math.round((high - 1.4 - from) / 0.97);
    for (let i = 0; i <= n; i++) f.box(1.94, 0.07, 0.12, TONE.dark, { p: [w / 2, from + (i * (high - 1.4 - from)) / n, -0.05], bevel: 0 });
    // The flights behind the glass, and somebody on the way down.
    for (let i = 0; from + i * STOREY < high - 3; i++) facets(f, [[g0, from + 0.2 + i * STOREY, -0.075], [g1, from + 1.5 + i * STOREY, -0.075], [g1, from + 1.72 + i * STOREY, -0.075], [g0, from + 0.42 + i * STOREY, -0.075]], [[0, 1, 2, 3]], '#7a4a26', { glow: 0.35 });
    f.box(0.07, high - 1.4 - from, 0.1, TONE.dark, { p: [w / 2, (from + high - 1.4) / 2, -0.05], bevel: 0 });
    if (b.wall) return;
    f.box(1.9, 2.3, 0.06, '#26323f', { p: [w / 2, 1.15, -0.14], bevel: 0 });
    for (const s of [-1, 1]) f.box(0.72, 1.5, 0.03, '#e8a85c', { p: [w / 2 + s * 0.44, 1.35, -0.1], bevel: 0, glow: 0.7 });
    f.box(0.24, 0.42, 0.04, TONE.steel, { p: [w / 2 + 1.35, 1.45, 0.02], bevel: 0 });
    f.box(3, 0.16, 1.1, TONE.stone, { p: [w / 2, 2.68, 0.5], bevel: 0 });
    f.picture('lockside', { p: [w / 2, 3.62, DECK + 0.1], w: 3.7, h: 0.82, glow: 0.4 });
  });
  town.halo(place(b, [x, from + 4, 0.5]), 3.4, 'door');
}

/** yard: draws what stands between the two blocks. On `low` all of it is one piece, because where one of them is near the others are as well. */
export function buildFlats(town, atlas, yard) {
  if (town.quality !== 'low') both(town, atlas, 'yard', yard);
  if (town.quality === 'low') both(town, atlas, 'flats', (f, to, leaves) => { BLOCKS.forEach((b) => flats(f, b, to)); yard(onWall(f, false), to, leaves); }, { wall: true });
  else for (const b of BLOCKS) both(town, atlas, b.key, (f, to) => flats(f, b, to), { wall: true });
}

function flats(f, b, town) {
  f.group(b.origin, [0, b.turn, 0], () => {
    front(f, b, town);
    for (const p of tubes(b)) f.box(0.7, 0.07, 0.14, '#ffdca4', { p, glow: 1.5, bevel: 0 });
  });
  const top = floorAt(b.floors);
  if (b.key === 'blockA') {
    // The end that looks over the lock: a heron as high as three floors.
    f.group([-44, 0, 8], [0, Math.PI, 0], () => {
      wall(f, 8, top, b.brick);
      f.decal('heron', { p: [4, 8.5, 0.03], w: 6.5, h: 10.4, nx: 2, ny: 4, glow: 0.12 });
      f.box(0.12, top, 0.12, TONE.iron, { p: [7.6, top / 2, 0.06], bevel: 0 });
    });
    block(f, -48.5, -45.5, top + 0.4, top + 2.3, 11, 14, '#7a7772'); // the tank
    aerials(f, [[-47, top + 0.4, 20], [-46.5, top + 0.4, 34]]);
    f.decal('no-games', { p: [-43.98, 1.85, 27.1], r: [0, HALF_PI, 0] });
    alleyEnd(f, town, 'flats', { ivy: [[0.7, 0.95]], posters: [['poster-choir', 3.1, 1.5, 0.04]] });
    footDark(f, -52, -44, 8, 42, 0.5, 0.016, 'ne');
  } else {
    for (const [x, turn] of [[-40, -HALF_PI], [-12, HALF_PI]]) f.group([x, 0, turn < 0 ? 35 : 42], [0, turn, 0], () => wall(f, 7, top, shade(b.brick, 0.9)));
    aerials(f, [[-18, top + 0.4, 37], [-33, top + 0.4, 38]]);
    footDark(f, -40, -12, 35, 42, 0.5, 0.016, 'nw');
  }
}

function aerials(f, list) {
  for (const [x, y, z] of list) {
    strut(f, [x, y, z], [x, y + 2.6, z], 0.03, TONE.steel, { seg: 4 });
    for (let i = 0; i < 3; i++) strut(f, [x - 0.5, y + 1.6 + i * 0.4, z], [x + 0.5, y + 1.6 + i * 0.4, z], 0.014, TONE.steel, { seg: 3 });
  }
}
