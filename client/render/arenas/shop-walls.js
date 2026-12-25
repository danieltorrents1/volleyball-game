// The four walls of the kebab shop, each drawn on its own Flat so that it can be lifted away when the camera
// is behind it. Every wall is described face on: x runs to the right, y up, z out into the room, and the
// wall itself is z = 0. Fighters walk right up to that plane, so anything deep is sunk into the wall.
import { seeded } from '../kit.js';
import { CANS, STEEL, TONE, framed, taped } from './shop-props.js';
import { SPITS } from './shop-light.js';
import { SCREEN } from './shop-live.js';

const TILED = 2.56; // top of the tiles
const BAND = 1.28; // middle of the proud stripe
const TOP = 3.6;
const HALF_PI = Math.PI / 2;
const NIGHT = ['#141c3c', '#2b3a6e'];

/** Where each wall stands, and the outward normal the camera test needs. */
export const WALLS = {
  north: { p: [0, 0, -6], yaw: 0, n: [0, 0, -1], d: 5.75, draw: north },
  south: { p: [0, 0, 6], yaw: Math.PI, n: [0, 0, 1], d: 5.75, draw: south },
  west: { p: [-8, 0, 0], yaw: HALF_PI, n: [-1, 0, 0], d: 7.75, draw: west },
  east: { p: [8, 0, 0], yaw: -HALF_PI, n: [1, 0, 0], d: 7.75, draw: east },
};

// ------------------------------------------------------------------------------------------------
// What every wall shares

/** A long strip from x0 to x1, in enough pieces for baked light to vary along it. */
function rail(f, x0, x1, y, h, depth, tone, light, o = {}) {
  f.panel(x1 - x0, h, depth, tone, { p: [(x0 + x1) / 2, y, depth / 2], to: light, bevel: 0.012, n: Math.max(1, Math.round((x1 - x0) / 0.8)), ...o });
}

/** What is left of the length from -half to half once the holes that cross height y are cut out. */
function spans(half, holes, y) {
  let x = -half;
  const out = [];
  for (const [a, b] of holes.filter((q) => q[2] < y && q[3] > y).sort((p, q) => p[0] - q[0])) {
    if (a > x) out.push([x, a]);
    x = Math.max(x, b);
  }
  if (x < half) out.push([x, half]);
  return out;
}

/** Tiles, stripe, skirting and the painted wall above them, round the holes [x0, x1, y0, y1]. */
function dress(f, half, holes, cracks = []) {
  const shift = (y) => holes.map(([a, b, c, d]) => [a + half, b + half, c - y, d - y]);
  f.group([-half, 0, 0], null, () => f.tiled('tiles', half * 2, TILED, { holes: shift(0), cell: 0.42 }));
  f.group([-half, TILED, 0], null, () => f.tiled('steel', half * 2, TOP - TILED, { holes: shift(TILED), cell: 0.62, tint: '#3c5a94' }));
  for (const [h, tone] of [[0.07, '#b8323a'], [0.025, '#c8d2dc']]) f.group([-half, TILED + (h > 0.05 ? 0.3 : 0.4), 0.006], null, () => { for (const [a, b] of spans(half, holes, TILED + 0.35)) f.card(b - a, h, tone, { p: [half + (a + b) / 2, 0, 0], nx: Math.ceil((b - a) / 0.8) }); });
  for (const [a, b] of spans(half, holes, BAND)) f.group([a, BAND - 0.12, 0.008], null, () => f.tiled('band', b - a, 0.24, { cell: 0.42 }));
  for (const [a, b] of spans(half, holes, 0.08)) rail(f, a, b, 0.08, 0.16, 0.035, '#2b303c', '#4a5466');
  for (const [a, b] of spans(half, holes, TILED)) rail(f, a, b, TILED, 0.05, 0.035, TONE.steel, TONE.steelLight);
  rail(f, -half, half, TOP - 0.03, 0.06, 0.05, TONE.steelDark, TONE.steel, { ink: false });
  for (const [x, y] of cracks) f.picture('crack', { p: [x, y, 0.004] });
  // The cut end of the wall, seen when its neighbour has been lifted away.
  for (const s of [-1, 1]) f.card(0.34, TOP, TONE.ink, { p: [s * (half + 0.005), TOP / 2, -0.17], r: [0, s * HALF_PI, 0] });
}

/** The inside of a recess: back, sides, lid and floor, darker towards the back. */
function recess(f, x0, x1, y0, y1, depth, tone, dark, glow = 0) {
  const w = x1 - x0;
  const h = y1 - y0;
  const x = (x0 + x1) / 2;
  const y = (y0 + y1) / 2;
  const n = Math.max(1, Math.round(w / 0.5));
  f.card(w, h, dark, { p: [x, y, -depth], to: tone, nx: n, ny: 2, glow });
  for (const s of [-1, 1]) f.card(depth, h, dark, { p: [x + (s * w) / 2, y, -depth / 2], r: [0, -s * HALF_PI, 0], to: tone, ny: 2, glow });
  f.card(w, depth, dark, { p: [x, y1, -depth / 2], r: [HALF_PI, 0, 0], nx: n, glow });
  f.card(w, depth, tone, { p: [x, y0, -depth / 2], r: [-HALF_PI, 0, 0], nx: n, glow });
}

/** Four strips of metal round an opening. */
function surround(f, x0, x1, y0, y1, rim, depth, tone = TONE.steel, light = TONE.steelLight) {
  const y = (y0 + y1) / 2;
  for (const x of [x0 - rim / 2, x1 + rim / 2]) f.panel(rim, y1 - y0 + rim * 2, depth, tone, { p: [x, y, 0], to: light });
  for (const v of [y0 - rim / 2, y1 + rim / 2]) f.panel(x1 - x0, rim, depth, tone, { p: [(x0 + x1) / 2, v, 0], to: light, n: Math.max(1, Math.round(x1 - x0)) });
}

// ------------------------------------------------------------------------------------------------
// North: the grills, the menu, the drinks

function north(f, room) {
  dress(f, 8, [[-3.5, 3.5, 0, 2.42], [-7.5, -6.4, 0, 2.15], [5.35, 7.45, 0.12, 2.12]], [[-5.7, 0.62], [4.1, 1.82], [7.72, 0.8]]);
  kitchen(f, room);
  menu(f, room);
  stripDoor(f, -6.95);
  framed(f, 'hygiene', -4.75, 1.86, { tilt: -0.03, glow: 0.3 });
  f.picture('staff', { p: [-5.85, 1.72, 0.012], glow: 0.25 });
  fridge(f, room, 5.4, 7.4);
  screens(f);
}

function kitchen(f, room) {
  const { props } = room;
  const deep = 0.72;
  const y = 0.95; // the back counter
  recess(f, -3.5, 3.5, y, 2.42, deep, '#8a97a6', '#4d5868');
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.4;
    f.panel(1.39, 0.88, 0.05, TONE.steelDark, { p: [x, 0.46, -0.02], to: TONE.steel });
    for (const s of [-1, 1]) {
      f.panel(0.6, 0.66, 0.025, TONE.steel, { p: [x + s * 0.33, 0.48, 0.012], ...STEEL, bevel: 0.012 });
      f.panel(0.03, 0.2, 0.03, TONE.ink, { p: [x + s * 0.1, 0.62, 0.035], ink: false });
    }
  }
  f.panel(7.04, 0.06, 0.06, TONE.steel, { p: [0, y - 0.02, 0], to: '#ffffff', n: 7 });
  surround(f, -3.5, 3.5, 0.98, 2.42, 0.07, 0.08);
  for (const x of SPITS) grill(f, room, x, y, deep);
  fryer(f, props, -2.7, y);
  prep(f, props, 2.42, y, deep);
}

/** Glowing bars behind each spit, between two wings of steel. The doner itself turns by itself in shop-live.js. */
function grill(f, room, x, y, deep) {
  f.panel(1.16, 1.36, 0.08, '#3a2028', { p: [x, y + 0.7, 0.05 - deep], to: '#5a2c2a' });
  for (let i = 0; i < 5; i++) {
    const bx = x + (i - 2) * 0.2;
    f.panel(0.14, 1.12, 0.03, '#ff5a1c', { p: [bx, y + 0.72, 0.1 - deep], to: '#ff8a2c', glow: 1, ink: false });
    f.panel(0.05, 1.04, 0.012, '#ffd878', { p: [bx, y + 0.72, 0.122 - deep], to: '#ffe9a8', glow: 1, ink: false, bevel: 0 });
    for (let k = 0; k < 4; k++) f.card(0.15, 0.014, '#7a2c1c', { p: [bx, y + 0.3 + k * 0.28, 0.131 - deep], glow: 0.7 });
  }
  for (const s of [-1, 1]) f.box(0.03, 1.36, 0.5, TONE.steel, { p: [x + s * 0.6, y + 0.7, 0.28 - deep], r: [0, s * 0.32, 0], ...STEEL });
  f.box(1.02, 0.07, 0.6, TONE.steel, { p: [x, y + 0.035, -0.34], ...STEEL });
  f.cyl(0.3, 0.3, 0.012, '#6b3a22', { p: [x, y + 0.074, -0.3], seg: 16, ink: false, to: '#8d5430' });
  room.halo(f, [x, y + 0.7, -0.4], 1.25, 'grill');
}

function fryer(f, props, x, y) {
  f.box(1.24, 0.36, 0.6, TONE.steel, { p: [x, y + 0.18, -0.34], ...STEEL });
  for (const s of [-1, 1]) {
    f.card(0.46, 0.42, '#c98a1c', { p: [x + s * 0.3, y + 0.363, -0.36], r: [-HALF_PI, 0, 0], to: '#f2bd3a' });
    f.box(0.4, 0.14, 0.34, '#5b6574', { p: [x + s * 0.3, y + 0.4, -0.38], to: '#a7b2be' });
    for (let i = 0; i < 2; i++) f.stamp(props.chips, { p: [x + s * 0.3 + (i - 0.5) * 0.17, y + 0.38, -0.38], s: [0.95, 1.2, 1.7] });
    f.pipe([[x + s * 0.3, y + 0.44, -0.2], [x + s * 0.3, y + 0.5, -0.06], [x + s * 0.3, y + 0.5, 0.02]], 0.016, TONE.ink, { sides: 5, seg: 6 });
    f.cyl(0.035, 0.035, 0.03, TONE.red, { p: [x + s * 0.3, y + 0.17, -0.03], r: [HALF_PI, 0, 0], seg: 9 });
  }
  // The extractor, which has extracted all it is going to.
  f.slab([[-0.62, 0], [0.62, 0], [0.4, 0.26], [-0.4, 0.26]], 0.5, TONE.steel, { p: [x, 2.14, -0.4], ...STEEL, bevel: 0.01 });
  f.panel(1.24, 0.05, 0.03, '#fff1c4', { p: [x, 2.12, -0.15], glow: 1, ink: false, bevel: 0 });
}

/** Knives on their magnet, pitta, sauce and half an onion. */
function prep(f, props, x, y, deep) {
  const back = 0.01 - deep;
  f.panel(1.7, 0.06, 0.03, TONE.ink, { p: [x, 2.12, back + 0.02] });
  [[0.34, 0.075], [0.44, 0.05], [0.28, 0.12], [0.5, 0.045], [0.22, 0.04], [0.38, 0.06]].forEach(([l, w], i) => {
    const kx = x - 0.72 + i * 0.28;
    f.slab([[-w / 2, 0], [w / 2, 0], [w / 2, -l * 0.8], [-w / 2, -l]], 0.012, '#b9c6d2', { p: [kx, 2.14, back + 0.045], to: '#f4faff' });
    f.box(0.038, 0.14, 0.03, i % 2 ? TONE.ink : TONE.red, { p: [kx, 2.2, back + 0.045] });
  });
  f.box(0.7, 0.03, 0.42, '#3f9a5a', { p: [x - 0.45, y + 0.02, -0.3], to: '#6fd08a' });
  f.ball(0.07, '#b85a9a', { p: [x - 0.6, y + 0.07, -0.28], s: [1, 0.7, 1], seg: 9, to: '#f0b8dc' });
  f.ball(0.075, '#c3262c', { p: [x - 0.36, y + 0.09, -0.34], seg: 9, to: '#ff6a50' });
  f.stamp(props.pitta, { p: [x + 0.12, y + 0.01, -0.34], s: 1.15 });
  f.stamp(props.pitta, { p: [x + 0.45, y + 0.01, -0.4], r: [0, 1, 0], s: 1.15 });
  for (let i = 0; i < 3; i++) f.stamp(props[['chilli', 'garlic', 'purple'][i]], { p: [x + 0.68 + i * 0.12, y + 0.01, -0.24], s: 1.1 });
}

/** Five lit boards, leaning forward a little so that the hungry can read them. */
function menu(f, room) {
  f.panel(7.16, 0.94, 0.1, TONE.ink, { p: [0, 3.0, 0.05], to: '#3a3f50', n: 9 });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.41;
    f.picture(`menu${i}`, { p: [x, 3.0, 0.13], r: [0.06, 0, 0], glow: 0.96, nx: 2 });
    room.halo(f, [x, 3.0, 0.1], 1, 'menu');
  }
  for (let i = 0; i <= 5; i++) f.panel(0.06, 0.92, 0.08, TONE.steel, { p: [(i - 2.5) * 1.41, 3.0, 0.13], ...STEEL });
}

/** The way to the back, behind a curtain of plastic strips. */
function stripDoor(f, x) {
  recess(f, x - 0.55, x + 0.55, 0, 2.15, 0.5, '#3a3f50', '#171923');
  surround(f, x - 0.55, x + 0.55, -0.1, 2.15, 0.09, 0.1);
  const hues = ['#c3262c', '#f4f1e8', '#1f4fa3', '#f4f1e8'];
  for (let i = 0; i < 11; i++) {
    const bend = i === 6 || i === 7 ? 0.1 : 0.02 * Math.sin(i * 2.2);
    f.panel(0.092, 2.02, 0.014, hues[i % 4], { p: [x - 0.5 + i * 0.1, 1.1, -0.06], bevel: 0, n: 1, r: [bend * 0.3, 0.12 * Math.sin(i * 1.7), bend * 0.16], to: i % 2 ? '#ffffff' : hues[i % 4] });
  }
  f.panel(1.1, 0.07, 0.05, TONE.steelDark, { p: [x, 2.1, -0.03], ...STEEL });
}

/** Four shelves of drinks nobody has heard of. */
function fridge(f, room, x0, x1) {
  const w = x1 - x0;
  const x = (x0 + x1) / 2;
  recess(f, x0, x1, 0.18, 1.98, 0.42, '#dff4ff', '#6fa6c8', 0.7);
  surround(f, x0, x1, 0.18, 1.98, 0.06, 0.1, TONE.ink, '#454a60');
  f.panel(w + 0.12, 0.34, 0.14, TONE.ink, { p: [x, 2.2, 0.03], to: '#454a60' });
  f.picture('cold', { p: [x, 2.2, 0.103], glow: 0.95 });
  for (let row = 0; row < 4; row++) {
    const y = 0.2 + row * 0.44;
    f.panel(w, 0.022, 0.36, '#b9c9d6', { p: [x, y, -0.22], ink: false, bevel: 0, to: '#ffffff', glow: 0.5 });
    for (let i = 0; i < 13; i++) {
      if ((i * 7 + row * 5) % 17 === 3) continue; // sold
      const kind = (Math.floor(i / 3) + row) % CANS.length;
      f.stamp(room.props.cans[kind], { p: [x0 + 0.13 + i * 0.153, y + 0.012, -0.14], s: 1.75, r: [0, 0.2 * Math.sin(i * 3 + row), 0] });
    }
  }
  f.panel(0.06, 1.8, 0.06, TONE.ink, { p: [x, 1.08, 0], to: '#454a60' });
  for (const s of [-1, 1]) {
    f.panel(0.03, 0.5, 0.05, TONE.steel, { p: [x + s * 0.09, 1.1, 0.045], ...STEEL });
    f.glass.picture('glare', { p: [x + s * w * 0.25, 1.08, -0.02], w: w / 2 - 0.05, h: 1.78, glow: 1 });
  }
  room.halo(f, [x, 1.1, 0.1], 1.5, 'fridge');
}

/** The boxes round the television and the ticket counter: their pictures live in shop-live.js. */
function screens(f) {
  const [x, y, z] = SCREEN.tv;
  f.panel(1.02, 0.62, 0.09, TONE.ink, { p: [x, y - 0.006, z - 0.05], r: [0.12, 0, 0], to: '#454a60' });
  f.pipe([[x, y, 0], [x, y + 0.02, z * 0.5], [x, y, z - 0.08]], 0.035, TONE.steelDark, { sides: 6, seg: 5 });
  const [tx, ty, tz] = SCREEN.ticket;
  f.panel(0.72, 0.52, 0.07, TONE.ink, { p: [tx, ty, tz - 0.04], to: '#3a3f50' });
  f.picture('serving', { p: [tx, ty + 0.16, tz], glow: 0.9 });
}

// ------------------------------------------------------------------------------------------------
// South: the shop window and the wet street

const PANES = [[-7.05, -1.4], [1.4, 7.05]];

function south(f, room) {
  dress(f, 8, [[-1.02, 1.02, 0, 2.5], ...PANES.map(([a, b]) => [a, b, 0.5, 2.5])]);
  for (const [a, b] of PANES) shopWindow(f, a, b);
  // World x is the other way round here: the wall is seen from the north.
  sign(f, room, 'neon', -4.35, 2.06, 'pink');
  sign(f, room, 'open', 2.25, 2.1, 'mint');
  street(f, room);
  moped(f, -2.65, -0.95);
  entrance(f);
  for (const s of [-1, 1]) benchBack(f, s * 5.6);
  grabber(f, room, 7.6);
  bin(f, -7.55);
  f.picture('manners', { p: [3.2, 3.0, 0.012], r: [0, 0, 0.015], glow: 0.25, w: 0.96, h: 0.4 });
}

function shopWindow(f, a, b) {
  const w = b - a;
  const x = (a + b) / 2;
  for (const [ex, s] of [[a, 1], [b, -1]]) f.card(0.3, 2, TONE.steelDark, { p: [ex, 1.5, -0.15], r: [0, s * HALF_PI, 0], to: TONE.steel });
  f.card(w, 0.3, TONE.steelDark, { p: [x, 2.5, -0.15], r: [HALF_PI, 0, 0], nx: 5 });
  surround(f, a, b, 0.5, 2.5, 0.09, 0.12);
  f.box(w + 0.16, 0.05, 0.3, TONE.steel, { p: [x, 0.5, -0.08], to: '#ffffff' });
  for (const k of [1, 2]) f.panel(0.06, 2, 0.1, TONE.steel, { p: [a + (w * k) / 3, 1.5, -0.05], ...STEEL });
  for (let i = 0; i < 3; i++) f.glass.picture('glare', { p: [a + (w * (i + 0.5)) / 3, 1.5, -0.09], w: w / 3 - 0.08, h: 1.96, glow: 1 });
}

/** Neon on a black board, hung in the window by two wires. */
function sign(f, room, name, x, y, kind) {
  const { w, h } = f.atlas.pictures.get(name);
  f.panel(w + 0.06, h + 0.04, 0.02, '#1b1426', { p: [x, y, -0.07], to: '#2a1c38', bevel: 0.008 });
  f.glass.picture(name, { p: [x, y, -0.04], glow: 1 });
  for (const s of [-1, 1]) f.box(0.012, 2.5 - y - h * 0.42, 0.012, TONE.ink, { p: [x + s * w * 0.36, (2.5 + y + h * 0.42) / 2, -0.04], bevel: 0, ink: false });
  for (const k of w > 2 ? [-0.8, 0, 0.8] : [0]) room.halo(f, [x + k, y, 0], 0.85, kind);
}

function entrance(f) {
  for (const s of [-1, 1]) f.panel(0.1, 2.5, 0.14, TONE.steel, { p: [s * 0.97, 1.25, 0], ...STEEL });
  f.panel(2.04, 0.12, 0.14, TONE.steel, { p: [0, 2.46, 0], ...STEEL });
  for (const s of [-1, 1]) {
    const x = s * 0.46;
    for (const k of [-1, 1]) f.panel(0.08, 2.38, 0.06, TONE.red, { p: [x + k * 0.41, 1.2, -0.03], to: TONE.redLight });
    for (const [y, h] of [[0.12, 0.24], [2.33, 0.12]]) f.panel(0.76, h, 0.05, TONE.red, { p: [x, y, -0.03], to: TONE.redLight });
    f.panel(0.76, 0.05, 0.05, TONE.red, { p: [x, 1.0, -0.03], to: TONE.redLight });
    f.glass.picture('glare', { p: [x, 1.25, -0.04], w: 0.76, h: 2, glow: 1 });
    f.pipe([[s * 0.14, 0.85, 0], [s * 0.14, 0.88, 0.08], [s * 0.14, 1.35, 0.08], [s * 0.14, 1.38, 0]], 0.02, TONE.steel, { sides: 6, seg: 9, ...STEEL });
  }
  f.picture('push', { p: [0.46, 1.52, -0.02], glow: 0.4 });
}

/** The back of a booth, in the same moulded plastic as its seat. */
function benchBack(f, x) {
  for (let i = 0; i < 4; i++) {
    const at = x + (i - 1.5) * 0.8;
    f.panel(0.786, 0.5, 0.07, TONE.blue, { p: [at, 0.74, 0.035], to: TONE.blueLight, bevel: 0.05 });
    f.panel(0.34, 0.07, 0.012, TONE.ink, { p: [at, 0.84, 0.072], bevel: 0, ink: false });
  }
  f.panel(3.24, 0.05, 0.1, TONE.steel, { p: [x, 1.0, 0.05], ...STEEL, n: 4 });
}

/** The wet street: a toy theatre behind the toy theatre. Everything out there shines by itself. */
function street(f, room) {
  const lit = (w, h, color, x, y, z, to) => f.card(w, h, color, { p: [x, y, z], to, glow: 1 });
  const ground = (w, d, color, x, z, y = 0, to = color) => f.card(w, d, color, { p: [x, y, z], r: [-HALF_PI, 0, 0], to, glow: 1 });
  lit(26, 6, '#5a4a8c', 0, 3, -6.2, '#141c44');
  ground(20, 1.4, '#3f4560', 0, -0.95, -0.02, '#343a54');
  ground(22, 2.9, '#1c2138', 0, -3.05, -0.06, '#262c48');
  lit(20, 0.08, '#5a6284', 0, -0.03, -1.62);
  ground(24, 1.2, '#343a54', 0, -5, 0);
  const rnd = seeded(17);
  const hues = ['#5e3a3e', '#6d5548', '#4a3d58'];
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 2.6;
    const shut = i % 3 === 1;
    lit(2.56, 4.2, hues[i % 3], x, 2.1, -5.6, '#2b2744');
    lit(2.3, 1.75, shut ? '#6b7488' : '#ffb84a', x, 0.95, -5.58, shut ? '#4c5468' : '#ffe39c');
    if (shut) for (let k = 0; k < 7; k++) lit(2.3, 0.03, '#3a4156', x, 0.3 + k * 0.24, -5.57);
    else for (const dx of [-0.7, 0.1, 0.75]) lit(0.3, 0.5 + 0.5 * rnd(), '#a8622a', x + dx, 0.45, -5.57);
    if (!shut) f.picture(`front${i % 3 + (i % 6 === 0 ? 1 : 0)}`, { p: [x, 2.08, -5.56], w: 2.5, h: 0.4, glow: 1, tint: '#a9a4b8' });
    for (const dx of [-0.65, 0.65]) {
      const on = rnd() > 0.45;
      lit(0.62, 0.8, on ? '#ffc85c' : '#2c3354', x + dx, 3.1, -5.57, on ? '#ffe6a6' : '#3c4670');
      lit(0.04, 0.8, '#2b2744', x + dx, 3.1, -5.56);
    }
    if (!shut) ground(1.7, 2.1, '#5c4630', x, -3.4, -0.05, '#8a6232'); // the shop's light lying on the road
  }
  for (const x of [-6.2, 0.45, 6.2]) {
    lit(0.09, 3.4, '#10142a', x, 1.7, -4.6);
    lit(0.5, 0.14, '#ffc25a', x, 3.36, -4.55, '#ffe6b0');
    ground(0.36, 2.4, '#8a5426', x, -3.2, -0.045, '#e0923a');
    room.halo(f, [x, 3.3, -4.5], 1.3, 'street');
  }
  // The neon, upside down in the puddles.
  ground(2.3, 0.5, '#7a3468', -4.3, -1.1, -0.01, '#b8488a');
  ground(0.9, 0.4, '#2f6f70', 2.3, -1.1, -0.01, '#3aa890');
}

/** The delivery moped, parked where it always is: across the door of the shop next door. Nose to the right. */
function moped(f, x, z) {
  const o = { glow: 0.35 };
  f.group([x, 0, z], [0, 0.22, 0], () => {
    for (const wx of [-0.55, 0.6]) {
      f.torus(0.2, 0.065, '#15131d', { p: [wx, 0.26, 0], seg: 16, tseg: 6, ...o });
      f.cyl(0.1, 0.1, 0.05, '#aab4c0', { p: [wx, 0.26, 0], r: [HALF_PI, 0, 0], seg: 10, ...o });
    }
    f.slab([[-0.75, 0.42], [-0.68, 0.7], [-0.1, 0.72], [0.02, 0.36], [0.36, 0.34], [0.42, 0.24], [-0.3, 0.24], [-0.42, 0.42]], 0.24, '#b3232c', { to: '#ff5a50', bevel: 0.03, ...o });
    f.slab([[0.3, 0.3], [0.42, 0.3], [0.52, 0.95], [0.4, 0.98]], 0.34, '#b3232c', { to: '#ff5a50', bevel: 0.03, ...o });
    f.box(0.62, 0.1, 0.24, '#23212e', { p: [-0.36, 0.78, 0], to: '#4a4c60', bevel: 0.035, ...o });
    f.pipe([[0.46, 0.95, 0], [0.42, 1.06, 0.1], [0.38, 1.06, 0.28]], 0.02, '#23212e', { sides: 5, seg: 7, ...o });
    f.pipe([[0.46, 0.95, 0], [0.42, 1.06, -0.1], [0.38, 1.06, -0.28]], 0.02, '#23212e', { sides: 5, seg: 7, ...o });
    f.ball(0.085, '#ffe9a8', { p: [0.55, 0.93, 0], seg: 9, glow: 1 });
    for (const s of [-1, 1]) f.box(0.02, 0.1, 0.13, '#aab4c0', { p: [0.42, 1.2, s * 0.24], ...o });
    f.box(0.46, 0.44, 0.44, '#1c9f78', { p: [-0.62, 1.06, 0], to: '#48e4b4', ...o });
    f.box(0.2, 0.09, 0.012, TONE.cream, { p: [-0.62, 1.08, 0.226], ink: false, bevel: 0, ...o });
    f.box(0.03, 0.09, 0.02, '#e2433f', { p: [-0.86, 0.72, 0], glow: 1, ink: false });
  });
}

/** A machine full of arms and legs with a claw that has never once closed. */
function grabber(f, room, x) {
  f.group([x, 0, 0.3], null, () => {
    f.panel(0.76, 0.76, 0.58, '#a3246c', { p: [0, 0.38, 0], to: '#e84a9a' });
    f.panel(0.3, 0.26, 0.02, TONE.ink, { p: [-0.16, 0.34, 0.295], to: '#3a3f50' });
    f.box(0.8, 0.1, 0.2, '#ffc83a', { p: [0, 0.8, 0.24], to: '#ffe39a' });
    f.cyl(0.012, 0.012, 0.1, TONE.ink, { p: [-0.18, 0.89, 0.27], seg: 5 });
    f.ball(0.035, TONE.red, { p: [-0.18, 0.95, 0.27], seg: 8, glow: 0.4 });
    f.cyl(0.04, 0.045, 0.03, '#38e0b0', { p: [0.16, 0.86, 0.27], seg: 10, glow: 0.8 });
    f.card(0.7, 0.82, '#5a2a8a', { p: [0, 1.24, -0.24], to: '#c86ae0', glow: 0.75 });
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) f.box(0.05, 0.86, 0.05, '#e84a9a', { p: [sx * 0.355, 1.25, sz * 0.24], to: '#ff8ac4' });
    const rnd = seeded(6);
    const sleeves = ['#1f4fa3', '#d8232a', '#2f8f5a', '#ffc83a', '#7a3f9a', '#f4f1e8'];
    const skins = ['#f2c7a0', '#8a5637', '#d99a6c', '#5e3826'];
    for (let i = 0; i < 15; i++) {
      const lie = [(rnd() - 0.5) * 2.4, rnd() * 3, (rnd() - 0.5) * 2.4];
      f.group([(rnd() - 0.5) * 0.46, 0.88 + rnd() * 0.24, (rnd() - 0.5) * 0.28], lie, () => {
        f.cyl(0.04, 0.05, 0.17, sleeves[i % 6], { seg: 7, glow: 0.35 });
        if (i % 3) f.ball(0.045, skins[i % 4], { p: [0, 0.11, 0], seg: 7, glow: 0.35 });
        else f.box(0.075, 0.06, 0.14, TONE.cream, { p: [0, 0.1, 0.03], glow: 0.35 });
      });
    }
    f.cyl(0.01, 0.01, 0.2, '#dfe6ee', { p: [0.08, 1.56, 0], seg: 5 });
    f.cyl(0.05, 0.035, 0.06, '#dfe6ee', { p: [0.08, 1.45, 0], seg: 8 });
    for (let i = 0; i < 3; i++) f.group([0.08, 1.42, 0], [0, i * 2.1, 0], () => f.pipe([[0.02, 0, 0], [0.09, -0.04, 0], [0.07, -0.13, 0]], 0.011, '#dfe6ee', { sides: 5, seg: 6 }));
    f.box(0.84, 0.44, 0.56, '#a3246c', { p: [0, 1.88, -0.02], to: '#e84a9a' });
    f.picture('grab', { p: [0, 1.88, 0.264], glow: 1 });
    f.glass.picture('glare', { p: [0, 1.25, 0.27], w: 0.68, h: 0.8, glow: 1 });
  });
  room.halo(f, [x, 1.88, 0.62], 1.05, 'bulb');
}

/** The bin, as full as it always is. */
function bin(f, x) {
  f.box(0.56, 0.92, 0.5, '#2b303c', { p: [x, 0.46, 0.28], to: '#566074' });
  f.box(0.6, 0.2, 0.54, TONE.red, { p: [x, 1.0, 0.28], to: TONE.redLight });
  f.panel(0.4, 0.1, 0.012, TONE.ink, { p: [x, 0.99, 0.555], ink: false, bevel: 0 });
  f.box(0.3, 0.06, 0.24, TONE.cream, { p: [x - 0.05, 1.13, 0.28], r: [0, 0.4, 0.06] });
  f.cyl(0.05, 0.04, 0.14, '#1c9fd0', { p: [x + 0.17, 1.17, 0.2], seg: 8, to: '#6fd0f0' });
}

// ------------------------------------------------------------------------------------------------
// West: Donny

function west(f, room) {
  dress(f, 6, [], [[-1.7, 0.7], [4.9, 1.9], [1.9, 2.2]]);
  f.panel(2.42, 2.07, 0.04, TONE.ink, { p: [0, 1.88, 0.02], bevel: 0.01 });
  f.picture('mural', { p: [0, 1.88, 0.044], glow: 0.3, nx: 6, ny: 5 });
  framed(f, 'challenge', 3.35, 1.98, { tilt: 0.02 });
  taped(f, 'lost', 4.4, 1.9, -0.06);
  zapper(f, room, 2.7);
  taped(f, 'loyalty', -2.6, 1.95, 0.03);
  heater(f, -4.55);
  extinguisher(f, -3.65);
}

/** Blue light, small crackle. */
function zapper(f, room, x) {
  const y = 2.84;
  f.panel(0.86, 0.36, 0.14, TONE.steelDark, { p: [x, y, 0.07], ...STEEL });
  f.card(0.74, 0.25, '#2a1c7c', { p: [x, y, 0.143], glow: 1 });
  for (const s of [-1, 1]) f.panel(0.7, 0.05, 0.02, '#b9a8ff', { p: [x, y + s * 0.06, 0.15], glow: 1, ink: false, bevel: 0 });
  for (let i = 0; i < 10; i++) f.box(0.012, 0.25, 0.012, TONE.ink, { p: [x + (i - 4.5) * 0.075, y, 0.17], bevel: 0, ink: false });
  room.halo(f, [x, y, 0.2], 0.85, 'zapper');
}

/** A radiator with a tracksuit top drying on it. */
function heater(f, x) {
  for (let i = 0; i < 10; i++) f.panel(0.1, 0.6, 0.09, '#c8ced4', { p: [x + (i - 4.5) * 0.112, 0.56, 0.06], to: '#f4f8fa', bevel: 0.025 });
  f.panel(0.7, 0.36, 0.05, '#1f8a62', { p: [x + 0.08, 0.72, 0.13], to: '#48d8a4', bevel: 0.02 });
  for (const s of [0, 1]) f.panel(0.7, 0.022, 0.006, TONE.cream, { p: [x + 0.08, 0.62 + s * 0.05, 0.158], bevel: 0, ink: false });
}

function extinguisher(f, x) {
  f.lathe([[0.07, 0], [0.085, 0.03], [0.085, 0.4], [0.05, 0.48], [0.025, 0.5]], TONE.red, { p: [x, 0.5, 0.1], seg: 12, to: TONE.redLight });
  f.box(0.05, 0.06, 0.05, TONE.ink, { p: [x, 1.02, 0.1] });
  f.pipe([[x, 1.03, 0.11], [x + 0.13, 1.0, 0.13], [x + 0.12, 0.72, 0.13]], 0.016, TONE.ink, { sides: 5, seg: 8 });
  f.panel(0.1, 0.12, 0.01, TONE.cream, { p: [x, 0.74, 0.186], bevel: 0, ink: false });
}

// ------------------------------------------------------------------------------------------------
// East: cash and glory

function east(f, room) {
  dress(f, 6, [[-0.45, 0.75, 0.55, 1.98]], [[-3.7, 0.7], [3.9, 0.66], [1.35, 2.1]]);
  cashMachine(f, room, 0.15);
  framed(f, 'fame', -2.35, 1.95, { rim: 0.06, tone: '#5a3a28', light: '#a8784c' });
  framed(f, 'loyalty', 2.45, 1.95, { tilt: -0.02 });
  taped(f, 'challenge', -4.7, 1.95, 0.03);
  taped(f, 'lost', 3.5, 1.86, 0.07);
  heater(f, 4.7);
}

/** It charges for looking. */
function cashMachine(f, room, x) {
  recess(f, x - 0.6, x + 0.6, 0.55, 1.98, 0.3, '#2a62b8', '#16356e');
  surround(f, x - 0.6, x + 0.6, 0.55, 1.98, 0.07, 0.09, TONE.blue, TONE.blueLight);
  f.panel(1.18, 0.6, 0.1, TONE.steelDark, { p: [x, 1.62, -0.24], ...STEEL });
  f.picture('cash', { p: [x - 0.12, 1.62, -0.185], glow: 1 });
  f.box(0.13, 0.07, 0.03, '#38e0b0', { p: [x + 0.42, 1.74, -0.18], glow: 0.8 });
  f.box(0.15, 0.03, 0.03, TONE.ink, { p: [x + 0.42, 1.6, -0.18], ink: false });
  f.box(1.18, 0.08, 0.34, TONE.steel, { p: [x, 1.13, -0.13], r: [0.4, 0, 0], ...STEEL });
  for (let i = 0; i < 12; i++) f.box(0.07, 0.025, 0.04, i === 11 ? '#38e0b0' : TONE.cream, { p: [x - 0.16 + (i % 3) * 0.1, 1.205 - Math.floor(i / 3) * 0.024, -0.2 + Math.floor(i / 3) * 0.056], r: [0.4, 0, 0], ink: false, bevel: 0.006 });
  f.panel(0.6, 0.1, 0.04, TONE.ink, { p: [x, 0.8, -0.27] });
  f.slab([[-0.1, 0], [0.1, 0], [0.09, 0.12], [-0.09, 0.12]], 0.01, '#9fc98a', { p: [x + 0.06, 0.8, -0.24], r: [-0.9, 0, 0], to: '#d4efc0' });
  room.halo(f, [x, 1.6, 0], 0.9, 'cash');
}
