// The four walls of the pub, each drawn on its own Flat so that it can be lifted away when the camera is
// behind it. Every wall is described face on: x runs to the right, y up, z out into the room, and the
// wall itself is z = 0. Fighters walk right up to that plane, so anything deep is sunk into the wall.
import { seeded } from '../kit.js';
import { TONE, buttoned, framed } from './pub-props.js';
import { bell, candle, cashRegister, cat, clockHands, cup, eggs, globe, hooks, longcase, lostProperty, mantel, radiator, tankard, toby } from './pub-clutter.js';
import { SCONCES, SCONCE_Y } from './pub-light.js';

const BRASS = { to: TONE.brassLight };
const DADO = 1.08; // top of the panelling
const PICTURE_RAIL = 2.98;
const TOP = 3.6;
const HALF_PI = Math.PI / 2;

/** Where each wall stands, and the outward normal the camera test needs. */
export const WALLS = {
  north: { p: [0, 0, -6], yaw: 0, n: [0, 0, -1], d: 5.75, draw: north },
  south: { p: [0, 0, 6], yaw: Math.PI, n: [0, 0, 1], d: 5.75, draw: south },
  west: { p: [-8, 0, 0], yaw: HALF_PI, n: [-1, 0, 0], d: 7.75, draw: west },
  east: { p: [8, 0, 0], yaw: -HALF_PI, n: [1, 0, 0], d: 7.75, draw: east },
};

// ------------------------------------------------------------------------------------------------
// Joinery every wall shares

/** A long moulding from x0 to x1, in enough pieces for baked light to vary along it. */
function rail(f, x0, x1, y, h, depth, tone, light, o = {}) {
  f.panel(x1 - x0, h, depth, tone, { p: [(x0 + x1) / 2, y, depth / 2], to: light, bevel: 0.012, n: Math.max(1, Math.round((x1 - x0) / 0.8)), ...o });
}

/** Skirting, green panels and dado rail between x0 and x1. */
function panelling(f, x0, x1) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.76));
  const l = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + l * (i + 0.5);
    f.card(l, DADO, TONE.greenDark, { p: [x, DADO / 2, 0.008], to: TONE.green, nx: 2, ny: 2 });
    f.panel(l - 0.18, 0.66, 0.045, TONE.green, { p: [x, 0.57, 0.022], to: TONE.greenLight, bevel: 0.03 });
    f.panel(l - 0.36, 0.48, 0.02, TONE.greenLight, { p: [x, 0.57, 0.052], to: '#3d8468', bevel: 0.014, ink: false });
  }
  rail(f, x0, x1, 0.09, 0.18, 0.045, TONE.woodBlack, TONE.woodDark);
  rail(f, x0, x1, 1.035, 0.09, 0.075, TONE.wood, TONE.woodLight);
  rail(f, x0, x1, 0.965, 0.035, 0.045, TONE.woodDark, TONE.wood, { ink: false });
}

/** Wallpaper, frieze and rails across the whole wall, with panelling wherever `dado` leaves room for it. */
function dress(f, half, dado, holes) {
  for (const [a, b] of dado) panelling(f, a, b);
  const shift = holes.map(([a, b, c, d]) => [a + half, b + half, c - DADO, d - DADO]);
  f.group([-half, DADO, 0], null, () => f.tiled('wallpaper', half * 2, PICTURE_RAIL - DADO, { holes: shift, cell: 0.38 }));
  f.group([-half, PICTURE_RAIL, 0], null, () => f.tiled('plaster', half * 2, TOP - PICTURE_RAIL, { cell: 0.62 }));
  rail(f, -half, half, PICTURE_RAIL, 0.075, 0.06, TONE.wood, TONE.woodLight);
  rail(f, -half, half, TOP - 0.05, 0.1, 0.09, TONE.woodDark, TONE.wood);
  // The cut end of the wall, seen when its neighbour has been lifted away.
  for (const s of [-1, 1]) f.card(0.34, TOP, TONE.woodBlack, { p: [s * (half + 0.005), TOP / 2, -0.17], r: [0, s * HALF_PI, 0] });
}

/** An arched mahogany surround, open at the foot. w and h are the clear opening, `spring` where the curve starts. */
function arch(f, x, w, h, spring, { rim = 0.12, depth = 0.1, tone = TONE.wood, light = TONE.woodLight, carved = true } = {}) {
  const a = w / 2;
  const curve = (r, i, n) => [(a + r) * Math.cos((i / n) * Math.PI), spring + (h + r - spring) * Math.sin((i / n) * Math.PI)];
  const points = [[-a - rim, 0], [-a - rim, h + rim], [a + rim, h + rim], [a + rim, 0], [a, 0]];
  for (let i = 0; i <= 10; i++) points.push(curve(0, i, 10));
  points.push([-a, 0]);
  f.slab(points, depth, tone, { p: [x, 0, depth / 2], to: light, bevel: 0.012 });
  if (!carved) return;
  // A lighter bead round the opening, a keystone, and a rosette in each corner.
  const bead = [[a + 0.045, 0.02, 0], ...Array.from({ length: 11 }, (_, i) => [...curve(0.045, i, 10), 0]), [-a - 0.045, 0.02, 0]];
  f.pipe(bead, 0.018, TONE.woodLight, { p: [x, 0, depth], sides: 5, seg: 22, ink: false, to: '#c98350' });
  f.slab([[-0.07, -0.03], [0.07, -0.03], [0.1, rim + 0.05], [-0.1, rim + 0.05]], depth + 0.06, TONE.woodLight, { p: [x, h, (depth + 0.06) / 2], to: '#c07a48', bevel: 0.012 });
  for (const s of [-1, 1]) {
    f.cyl(0.05, 0.065, 0.03, TONE.woodLight, { p: [x + s * (a - 0.02), h + 0.01, depth + 0.01], r: [HALF_PI, 0, 0], seg: 10, to: '#c98350' });
    f.ball(0.022, TONE.brass, { p: [x + s * (a - 0.02), h + 0.01, depth + 0.03], seg: 6, ink: false, ...BRASS });
  }
}

/** The inside of a recess: back, sides, lid and floor, darker towards the back. */
function recess(f, x0, x1, y0, y1, depth, tone, dark) {
  const w = x1 - x0;
  const h = y1 - y0;
  const x = (x0 + x1) / 2;
  const y = (y0 + y1) / 2;
  const n = Math.max(1, Math.round(w / 0.5));
  f.card(w, h, dark, { p: [x, y, -depth], to: tone, nx: n, ny: 2 });
  for (const s of [-1, 1]) f.card(depth, h, dark, { p: [x + (s * w) / 2, y, -depth / 2], r: [0, -s * HALF_PI, 0], to: tone, ny: 2 });
  f.card(w, depth, dark, { p: [x, y1, -depth / 2], r: [HALF_PI, 0, 0], nx: n });
  f.card(w, depth, tone, { p: [x, y0, -depth / 2], r: [-HALF_PI, 0, 0], nx: n });
}

/** Wall lamps whose position in the room lies on this wall. */
function lamps(f, room, xs) {
  for (const x of xs) {
    f.stamp(room.props.sconce, { p: [x, SCONCE_Y, 0] });
    room.halo(f, [x, SCONCE_Y + 0.11, 0.26], 0.62, 'lamp');
  }
}

const sconcesAlong = (test, along) => SCONCES.filter(test).map(along);

/** A row of glasses or bottles from x0 to x1 on a shelf at height y. */
function shelfRow(f, props, x0, x1, y, z, seed, step = 0.15) {
  const rnd = seeded(seed);
  for (let x = x0 + step / 2; x < x1; x += step * (0.92 + rnd() * 0.16)) {
    const kind = Math.floor(rnd() * props.bottles.length);
    f.stamp(props.bottles[kind], { p: [x, y, z + (rnd() - 0.5) * 0.04], r: [0, (rnd() - 0.5) * 0.7, 0], s: 0.92 + rnd() * 0.16, tint: props.glass(Math.floor(rnd() * 8)) });
  }
}

/** A window opening with a mahogany frame, one light for every picture, and coloured glass along the top. */
function sash(f, room, x, y0, y1, pictures) {
  const n = pictures.length;
  const lw = 0.92;
  const w = n * lw;
  const mid = (y0 + y1) / 2;
  const transom = y1 - 0.36;
  for (const s of [-1, 1]) {
    f.panel(0.12, y1 - y0 + 0.02, 0.12, TONE.wood, { p: [x + s * (w / 2 + 0.05), mid, 0.02], to: TONE.woodLight });
    f.card(0.4, y1 - y0, TONE.woodDark, { p: [x + (s * w) / 2, mid, -0.2], r: [0, -s * HALF_PI, 0], to: TONE.wood });
  }
  f.panel(w + 0.4, 0.14, 0.18, TONE.wood, { p: [x, y1 + 0.06, 0.05], to: TONE.woodLight, n });
  f.box(w + 0.44, 0.07, 0.34, TONE.woodLight, { p: [x, y0 - 0.035, 0], to: '#c07a48' });
  f.panel(w, 0.06, 0.08, TONE.wood, { p: [x, transom, -0.05], to: TONE.woodLight });
  pictures.forEach((name, i) => {
    const at = x + (i - (n - 1) / 2) * lw;
    if (i) f.panel(0.075, y1 - y0, 0.1, TONE.wood, { p: [at - lw / 2, mid, -0.04], to: TONE.woodLight });
    f.picture('leaded', { p: [at, transom + 0.19, -0.07], h: 0.33, w: lw - 0.05, glow: 0.92, tint: '#dfeaf4' });
    f.glass.picture(name, { p: [at, (y0 + transom) / 2, -0.07], w: lw - 0.05, h: transom - y0, glow: 0.9 });
  });
  room.halo(f, [x, mid, 0.1], 0.5 + w * 0.42, 'window');
}

// ------------------------------------------------------------------------------------------------
// North: the back bar, the cellar door, the casks

function north(f, room) {
  dress(f, 8, [[-8, -7.55], [-6.45, -3.55], [3.55, 5.15], [7.65, 8]], [[-3.55, 3.55, 1, 2.98], [-7.55, -6.45, 1, 2.2], [5.15, 7.65, 1, 1.72]]);
  backBar(f, room);
  cellarDoor(f, -7);
  hooks(f, -5.05);
  framed(f, 'pike', -5.1, 2.5, { rim: 0.06, tone: TONE.woodDark, light: TONE.woodLight, thick: 0.12, glow: 0.3 });
  casks(f, 6.4);
  framed(f, 'specials', 6.05, 2.42, { rim: 0.06, tone: TONE.wood, light: TONE.woodLight, tilt: 0.02 });
  f.picture('lost', { p: [7.15, 2.35, 0.012], r: [0, 0, -0.05], glow: 0.15 });
  bell(f, 3.86);
  signBracket(f, 4.72);
  lamps(f, room, sconcesAlong(([, z]) => z === -6, ([x]) => x));
}

function backBar(f, room) {
  const { props } = room;
  const back = -0.44;
  recess(f, -3.45, 3.45, 0.94, 2.42, 0.47, TONE.wood, TONE.woodDark);
  // Below the counter: two humming fridges and a run of cupboards.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.38;
    f.panel(1.37, 0.88, 0.05, TONE.woodDark, { p: [x, 0.46, 0], to: TONE.wood });
    if (i % 2) {
      f.panel(1.14, 0.78, 0.05, '#8e9bab', { p: [x, 0.47, 0.035], to: '#dfe8f2' });
      f.picture('fridge', { p: [x, 0.47, 0.063], w: 1.02, h: 0.68, glow: 0.95 });
      room.halo(f, [x, 0.5, 0.2], 0.9, 'fridge');
      continue;
    }
    for (const s of [-1, 1]) {
      f.panel(0.54, 0.62, 0.03, TONE.wood, { p: [x + s * 0.31, 0.46, 0.04], to: TONE.woodLight, bevel: 0.015 });
      f.ball(0.024, TONE.brass, { p: [x + s * 0.09, 0.5, 0.07], seg: 6, ink: false, ...BRASS });
    }
  }
  rail(f, -3.55, 3.55, 0.04, 0.08, 0.05, TONE.woodBlack, TONE.woodDark);
  f.panel(7.1, 0.07, 0.6, TONE.woodLight, { p: [0, 0.945, -0.15], to: '#bd7546', n: 7 });
  f.picture('mirror', { p: [0, 1.7, back], glow: 0.62, nx: 4, ny: 3 });
  for (const s of [-1, 1]) bottleBay(f, props, s, back);
  cashRegister(f, 0.74, 0.98, back + 0.3);
  eggs(f, -0.72, 0.98, back + 0.28);
  for (let i = 0; i < 4; i++) f.stamp(props.empty, { p: [-0.45 + (i % 2) * 0.12, 0.98 + (i > 1 ? 0.14 : 0), back + 0.3], s: 0.9 });
  // Turned columns between the bays, then the canopy with its strip lights.
  for (const x of [-3.45, -1.17, 1.17, 3.45]) {
    f.panel(0.2, 0.12, 0.2, TONE.wood, { p: [x, 1.03, 0], to: TONE.woodLight });
    f.lathe([[0.075, 0], [0.085, 0.04], [0.06, 0.09], [0.075, 0.5], [0.06, 1.02], [0.085, 1.07], [0.07, 1.11]], TONE.wood, { p: [x, 1.09, 0], seg: 10, to: TONE.woodLight });
    for (const y of [1.18, 2.12]) f.cyl(0.085, 0.085, 0.04, TONE.brass, { p: [x, y, 0], seg: 10, ink: false, open: true, ...BRASS });
    f.panel(0.22, 0.13, 0.22, TONE.wood, { p: [x, 2.27, 0], to: TONE.woodLight });
  }
  f.panel(7.24, 0.12, 0.3, TONE.wood, { p: [0, 2.4, 0.02], to: TONE.woodLight, n: 9 });
  for (let i = 0; i < 40; i++) f.panel(0.08, 0.06, 0.05, TONE.woodLight, { p: [(i - 19.5) * 0.18, 2.31, 0.15], bevel: 0, ink: false });
  for (const [x, w] of [[-2.3, 1.95], [0, 2], [2.3, 1.95]]) f.panel(w, 0.025, 0.05, '#ffe7a8', { p: [x, 2.335, -0.12], bevel: 0, ink: false, glow: 1 });
  nameBoard(f, room);
}

/** Bottles on the shelf, bottles upside down in their optics, bottles on the counter. */
function bottleBay(f, props, s, back) {
  const x = s * 2.3;
  const x0 = x - 1;
  f.picture('sidemirror', { p: [x, 1.7, back], w: 2.06, glow: 0.5, nx: 4, ny: 3 });
  f.panel(2.06, 0.045, 0.24, TONE.woodLight, { p: [x, 2.02, back + 0.13], to: '#c98350' });
  f.panel(2.06, 0.022, 0.02, TONE.brass, { p: [x, 2.055, back + 0.25], bevel: 0, ink: false, ...BRASS });
  shelfRow(f, props, x0 + 0.04, x0 + 1.98, 2.045, back + 0.13, 5 + s, 0.155);
  for (let i = 0; i < 6; i++) f.stamp(props.optics[i % 2], { p: [x0 + 0.17 + i * 0.332, 1.56, back + 0.17], tint: props.glass(i * 3 + s + 1) });
  f.panel(2, 0.03, 0.03, TONE.brass, { p: [x, 1.62, back + 0.05], ink: false, ...BRASS });
  shelfRow(f, props, x0 + 0.02, x0 + 1.5 - s * 0.1, 0.98, back + 0.2, 11 + s, 0.17);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) f.stamp(props.empty, { p: [x0 + 1.6 + i * 0.12, 0.98 + j * 0.15, back + 0.24], r: [j ? Math.PI : 0, 0, 0], s: 0.86 });
}

/** The name of the house in gold on bottle green, under four little brass lamps. */
function nameBoard(f, room) {
  f.panel(5.3, 0.56, 0.1, TONE.woodDark, { p: [0, 2.74, 0.08], to: TONE.wood });
  f.picture('fascia', { p: [0, 2.74, 0.135], w: 5.1, h: 0.45, nx: 10, glow: 0.72 });
  for (const s of [-1, 1]) {
    f.panel(0.9, 0.5, 0.08, TONE.woodDark, { p: [s * 3.1, 2.72, 0.05], to: TONE.wood });
    f.panel(0.66, 0.28, 0.04, TONE.green, { p: [s * 3.1, 2.73, 0.09], to: TONE.greenLight });
    // A curled gable over the sign, with a gilded pint for a finial.
    f.slab([[s * 1.25, 0], [s * 0.2, 0], [s * 0.2, 0.2], [s * 0.34, 0.3], [s * 0.5, 0.26], [s * 0.72, 0.15], [s * 1.02, 0.08], [s * 1.25, 0.07]], 0.1, TONE.wood, { p: [0, 3.09, 0.1], to: TONE.woodLight, bevel: 0.012 });
    f.ball(0.055, TONE.brass, { p: [s * 0.32, 3.38, 0.12], seg: 8, ...BRASS });
  }
  f.panel(7.3, 0.09, 0.34, TONE.wood, { p: [0, 3.05, 0.04], to: TONE.woodLight, n: 9 });
  f.cyl(0.11, 0.08, 0.27, '#d28a26', { p: [0, 3.26, 0.12], seg: 10, to: '#ffd06a' });
  f.cyl(0.115, 0.12, 0.07, '#fff6e2', { p: [0, 3.43, 0.12], seg: 10 });
  for (const x of [-2, -0.7, 0.7, 2]) {
    f.pipe([[x, 3.1, 0.1], [x, 3.24, 0.22], [x, 3.2, 0.38], [x, 3.1, 0.42]], 0.013, TONE.brass, { sides: 5, seg: 9, ...BRASS });
    f.lathe([[0.1, 0], [0.085, 0.05], [0.03, 0.1], [0, 0.11]], TONE.brass, { p: [x, 3.02, 0.43], seg: 10, r: [0.5, 0, 0], ...BRASS });
    f.disc(0.088, '#fff1bd', { p: [x, 3.024, 0.428], r: [Math.PI + 0.5, 0, 0], seg: 10, glow: 1 });
    room.halo(f, [x, 2.98, 0.46], 0.5, 'lamp');
  }
}

/** Wrought iron for the hanging sign, which swings by itself in pub-live.js. */
function signBracket(f, x) {
  f.cyl(0.018, 0.018, 1.1, TONE.iron, { p: [x, 3.2, 0.14], r: [0, 0, HALF_PI], seg: 6 });
  for (const s of [-1, 1]) {
    f.cyl(0.016, 0.016, 0.14, TONE.iron, { p: [x + s * 0.42, 3.2, 0.07], r: [HALF_PI, 0, 0], seg: 5, ink: false });
    f.ball(0.034, TONE.iron, { p: [x + s * 0.56, 3.2, 0.14], seg: 7 });
    f.torus(0.06, 0.012, TONE.iron, { p: [x + s * 0.2, 3.275, 0.14], seg: 9, tseg: 4, arc: 4.6, r: [0, 0, s > 0 ? 0 : -1.4] });
  }
}

function cellarDoor(f, x) {
  f.panel(1, 2.14, 0.05, TONE.woodDark, { p: [x, 1.07, -0.03], to: TONE.wood });
  for (const [y, h] of [[0.52, 0.66], [1.5, 0.86]]) {
    for (const s of [-1, 1]) f.panel(0.34, h, 0.04, TONE.wood, { p: [x + s * 0.22, y, 0.005], to: TONE.woodLight });
  }
  for (const s of [-1, 1]) f.panel(0.13, 2.2, 0.1, TONE.wood, { p: [x + s * 0.53, 1.1, 0.03], to: TONE.woodLight });
  f.panel(1.24, 0.15, 0.13, TONE.wood, { p: [x, 2.23, 0.03], to: TONE.woodLight });
  f.ball(0.04, TONE.brass, { p: [x + 0.4, 1.02, 0.06], seg: 8, ...BRASS });
  f.picture('cellar', { p: [x, 1.98, 0.03], w: 0.44, h: 0.16, glow: 0.2 });
}

/** Five casks of stout stacked in an arch. */
function casks(f, x) {
  recess(f, x - 1.25, x + 1.25, 0, 1.72, 0.5, '#5a3b30', '#2a1916');
  arch(f, x, 2.5, 1.66, 1.02, { rim: 0.1, carved: false });
  f.panel(2.4, 0.13, 0.3, TONE.woodDark, { p: [x, 0.1, -0.2], to: TONE.wood });
  for (const [dx, y] of [[-0.76, 0.47], [0, 0.47], [0.76, 0.47], [-0.38, 1.12], [0.38, 1.12]]) {
    f.lathe([[0.36, 0], [0.352, 0.2], [0.325, 0.42]], '#7b4722', { p: [x + dx, y, -0.46], r: [HALF_PI, 0, 0], seg: 16, ink: false });
    f.cyl(0.335, 0.335, 0.05, '#4b4a55', { p: [x + dx, y, -0.05], r: [HALF_PI, 0, 0], seg: 16, to: '#7a7986' });
    f.round('barrelhead', 0.3, { p: [x + dx, y, -0.022], r: [0, 0, (dx + y) * 0.12], seg: 16 });
    f.cyl(0.022, 0.022, 0.12, TONE.brass, { p: [x + dx, y - 0.22, 0.02], r: [HALF_PI, 0, 0], seg: 6, ...BRASS });
    f.panel(0.02, 0.07, 0.02, TONE.brass, { p: [x + dx, y - 0.18, 0.05], ink: false, ...BRASS });
  }
}

// ------------------------------------------------------------------------------------------------
// South: the street side

function south(f, room) {
  const windows = [-5.6, 5.6];
  dress(f, 8, [[-8, -1.05], [1.05, 8]], [[-1.05, 1.05, 1, 2.75], ...windows.map((x) => [x - 1.38, x + 1.38, 1.44, 2.94])]);
  for (const x of windows) sash(f, room, x, 1.44, 2.94, ['etched-bar', 'etched-crest', 'etched-bar']);
  street(f, room);
  entrance(f, room);
  for (const x of windows) boothBack(f, x);
  framed(f, 'darts', 2.75, 2.3, { tone: TONE.woodDark, light: TONE.woodLight, tilt: -0.03 });
  framed(f, 'pigeon', -2.35, 2.2, { tilt: 0.03, rim: 0.07 });
  framed(f, 'river', -3.3, 2.32, { tone: TONE.woodDark, light: TONE.woodLight, tilt: -0.02 });
  f.picture('leave', { p: [2.2, 1.55, 0.012], r: [0, 0, 0.02], glow: 0.2 });
  radiator(f, -2.7);
  lostProperty(f, 2.9);
  bandit(f, room, 7.6);
  longcase(f, -7.6);
  lamps(f, room, sconcesAlong(([, z]) => z === 6, ([x]) => -x));
}

function entrance(f, room) {
  for (const s of [-1, 1]) {
    const x = s * 0.44;
    for (const k of [-1, 1]) f.panel(0.13, 2.1, 0.06, TONE.wood, { p: [x + k * 0.365, 1.05, -0.03], to: TONE.woodLight });
    f.panel(0.62, 0.86, 0.05, TONE.woodDark, { p: [x, 0.43, -0.04], to: TONE.wood });
    f.panel(0.5, 0.5, 0.03, TONE.wood, { p: [x, 0.54, 0], to: TONE.woodLight });
    for (const y of [0.92, 2.03]) f.panel(0.62, 0.13, 0.05, TONE.wood, { p: [x, y, -0.035], to: TONE.woodLight });
    f.glass.picture('etched-door', { p: [x, 1.48, -0.05], w: 0.62, h: 1, glow: 0.9 });
    f.panel(0.09, 0.4, 0.02, TONE.brass, { p: [s * 0.08, 1.12, 0.01], ink: false, ...BRASS });
    f.pipe([[s * 0.08, 0.95, 0.01], [s * 0.08, 1, 0.08], [s * 0.08, 1.24, 0.08], [s * 0.08, 1.29, 0.01]], 0.016, TONE.brass, { sides: 6, seg: 9, ...BRASS });
    f.panel(0.78, 0.18, 0.02, TONE.brass, { p: [x, 0.12, 0.01], ink: false, ...BRASS });
    f.panel(0.16, 2.75, 0.14, TONE.wood, { p: [s * 0.97, 1.375, 0.02], to: TONE.woodLight });
    f.picture('leaded', { p: [s * 0.45, 2.42, -0.03], w: 0.86, h: 0.34, glow: 0.92, tint: '#dfeaf4' });
  }
  f.panel(2.1, 0.1, 0.12, TONE.wood, { p: [0, 2.17, 0], to: TONE.woodLight });
  f.panel(2.3, 0.14, 0.2, TONE.wood, { p: [0, 2.72, 0.04], to: TONE.woodLight });
  f.lathe([[0.31, 0], [0.33, 0.03], [0.29, 0.07], [0.26, 0.07]], TONE.wood, { p: [0, 3.14, 0], r: [HALF_PI, 0, 0], seg: 20, to: TONE.woodLight });
  f.round('clock', 0.27, { p: [0, 3.14, 0.055], glow: 0.55 });
  clockHands(f, 0, 3.14, 0.06, 1, -0.75, -0.95);
  room.halo(f, [0, 1.5, 0.1], 1, 'window');
}

/** Buttoned leather, brass rail and all: the part of a booth that belongs to the wall. */
function boothBack(f, x) {
  const w = 3.2;
  f.group([x, 0.88, 0.07], null, () => buttoned(f, w - 0.1, 0.72, { cols: 12, rows: 3, depth: 0.075 }));
  for (let i = 0; i < 4; i++) {
    f.capsule(0.062, w / 4 - 0.1, TONE.leather, { p: [x + (i - 1.5) * (w / 4), 1.22, 0.1], r: [0, 0, HALF_PI], seg: 8, to: TONE.leatherLight });
  }
  for (const s of [-1, 1]) f.panel(0.1, 0.86, 0.2, TONE.wood, { p: [x + s * (w / 2 - 0.03), 0.9, 0.1], to: TONE.woodLight });
  f.panel(w + 0.1, 0.06, 0.18, TONE.wood, { p: [x, 1.33, 0.09], to: TONE.woodLight, n: 4 });
}

/** The one-armed bandit. Its lever is, of course, an arm. */
function bandit(f, room, x) {
  f.group([x, 0, 0.3], null, () => {
    f.panel(0.76, 0.86, 0.58, '#7a1f3a', { p: [0, 0.43, 0], to: '#b8324e' });
    f.panel(0.76, 0.72, 0.5, '#7a1f3a', { p: [0, 1.2, -0.04], to: '#c43a54' });
    f.box(0.84, 0.44, 0.52, '#8f1f3f', { p: [0, 1.76, -0.02], to: '#d8445c' });
    f.picture('bandit-top', { p: [0, 1.76, 0.246], w: 0.74, h: 0.36, glow: 1 });
    f.picture('bandit-glass', { p: [0, 0.48, 0.296], w: 0.6, h: 0.62, glow: 0.85 });
    f.panel(0.66, 0.36, 0.05, TONE.brass, { p: [0, 1.3, 0.21], ...BRASS });
    f.box(0.68, 0.09, 0.2, '#e8b24a', { p: [0, 0.94, 0.27], to: '#ffe39a' });
    for (const [i, hue] of ['#ff5a4a', '#ffd23e', '#4fd07a'].entries()) f.cyl(0.036, 0.04, 0.03, hue, { p: [(i - 1) * 0.17, 0.995, 0.29], seg: 9, glow: 0.8 });
    f.cyl(0.05, 0.05, 0.08, TONE.brass, { p: [-0.41, 1.1, 0], r: [0, 0, HALF_PI], seg: 9, ...BRASS });
    f.group([-0.46, 1.08, 0], [0.15, 0, 0.12], () => {
      f.cyl(0.05, 0.06, 0.3, '#2f5fa8', { p: [0, 0.15, 0], seg: 9, to: '#4a7fc8' });
      f.cyl(0.062, 0.062, 0.05, TONE.cream, { p: [0, 0.32, 0], seg: 9 });
      f.ball(0.07, '#f0bd92', { p: [0, 0.4, 0], s: [0.9, 1, 1], seg: 9 });
      for (let i = 0; i < 4; i++) f.ball(0.026, '#f0bd92', { p: [0.02, 0.44 - i * 0.032, 0.055], seg: 6 });
    });
  });
  room.halo(f, [x, 1.72, 0.66], 1.1, 'bandit');
  room.halo(f, [x, 0.6, 0.66], 0.9, 'bandit');
}

/** A wet street seen through the glass: a toy theatre behind the toy theatre. Everything shines by itself. */
function street(f, room) {
  const lit = (w, h, color, x, y, z, to) => f.card(w, h, color, { p: [x, y, z], to, glow: 1 });
  lit(19, 3.4, '#4f8fd0', 0, 2.6, -3.4, '#142c58');
  const rnd = seeded(17);
  for (let i = 0; i < 11; i++) {
    const x = -8.6 + i * 1.72;
    const h = 1.3 + 0.55 * rnd();
    lit(1.66, h, i % 2 ? '#1c3560' : '#243f6e', x, 1.1 + h / 2, -2.7, '#152647');
    lit(0.26, 0.3, '#152647', x + 0.5, 1.2 + h, -2.69);
    for (const [dx, dy] of [[-0.4, 0.55], [0.35, 0.55], [-0.4, 1.1], [0.35, 1.1]]) {
      const on = rnd() > 0.42;
      lit(0.34, 0.38, on ? '#ffc85c' : '#31568a', x + dx, 1.1 + dy, -2.66, on ? '#ffe6a6' : '#28497a');
      lit(0.035, 0.38, '#1c3560', x + dx, 1.1 + dy, -2.65);
    }
  }
  lit(19, 0.34, '#33558a', 0, 1.13, -2.1, '#1c3560');
  for (const x of [-6.9, -4.75, 0.1, 4.75, 6.9]) lit(0.3, 0.06, '#ffdf96', x, 1.18, -2.08);
  for (const x of [-6.05, 5.15]) {
    lit(0.07, 1.5, '#0e1a30', x, 1.75, -1.7);
    lit(0.26, 0.3, '#fff0bf', x, 2.6, -1.68, '#ffd98a');
    lit(0.34, 0.07, '#0e1a30', x, 2.78, -1.66);
    room.halo(f, [x, 2.6, -1.4], 0.9, 'street');
  }
}

// ------------------------------------------------------------------------------------------------
// West: the fire, the founder, the dartboard

function west(f, room) {
  dress(f, 6, [[-6, -1.3], [1.3, 2.05], [3.75, 6]], [[-1.3, 1.3, 1, 1.4], [2.05, 3.75, 1, 2.62], [3.89, 4.85, 1.44, 2.94]]);
  fireplace(f, room);
  framed(f, 'founder', 0, 2.22, { rim: 0.1, thick: 0.08, glow: 0.35 });
  f.picture('founder-plate', { p: [0, 1.52, 0.09], glow: 0.35 });
  bookcase(f, 2.9);
  sash(f, room, 4.37, 1.44, 2.94, ['etched-crest']);
  nightGlass(f, 4.37);
  dartsCorner(f, room, -3.05);
  framed(f, 'boxing', -4.75, 2.1, { rim: 0.045, tone: TONE.woodDark, light: TONE.woodLight, tilt: 0.03 });
  lamps(f, room, sconcesAlong(([x]) => x === -8, ([, z]) => -z));
}

/** Behind a side window there is only a wet blue blur, and one neighbour who is still up. */
function nightGlass(f, x) {
  f.card(1.6, 1.9, '#4f8fd0', { p: [x, 2.2, -0.5], to: '#1a3769', glow: 1 });
  f.card(1.6, 0.8, '#1c3560', { p: [x, 1.6, -0.48], to: '#243f6e', glow: 1 });
  f.card(0.24, 0.3, '#ffc85c', { p: [x + 0.22, 1.74, -0.46], to: '#ffe6a6', glow: 1 });
}

function fireplace(f, room) {
  recess(f, -0.62, 0.62, 0, 0.98, 0.52, '#4a2a24', '#ff8a35');
  f.card(1.22, 0.5, '#ff7a2a', { p: [0, 0.012, -0.26], r: [-HALF_PI, 0, 0], glow: 0.8 });
  for (const s of [-1, 1]) {
    f.panel(0.3, 1.24, 0.15, TONE.wood, { p: [s * 1.12, 0.62, 0.075], to: TONE.woodLight });
    f.panel(0.16, 0.8, 0.03, TONE.woodLight, { p: [s * 1.12, 0.68, 0.16], to: '#bd7546' });
    f.panel(0.34, 0.16, 0.19, TONE.wood, { p: [s * 1.12, 0.08, 0.09], to: TONE.woodLight });
    for (let i = 0; i < 6; i++) f.panel(0.31, 0.158, 0.03, i % 2 ? '#2a6a5a' : '#e4d2a4', { p: [s * 0.8, 0.08 + i * 0.163, 0.01], bevel: 0.012, to: i % 2 ? '#3f8f78' : '#f6eac8' });
  }
  arch(f, 0, 1.14, 0.9, 0.55, { rim: 0.09, depth: 0.05, tone: TONE.iron, light: '#4b4a58', carved: false });
  f.panel(2.6, 0.28, 0.17, TONE.wood, { p: [0, 1.2, 0.085], to: TONE.woodLight, n: 3 });
  f.panel(0.9, 0.15, 0.03, TONE.woodLight, { p: [0, 1.2, 0.18], to: '#bd7546' });
  f.panel(2.9, 0.08, 0.32, TONE.woodLight, { p: [0, 1.4, 0.15], to: '#c98350', n: 3 });
  // Basket, logs and embers.
  for (let i = 0; i < 6; i++) f.cyl(0.013, 0.013, 0.26, TONE.iron, { p: [-0.35 + i * 0.14, 0.17, -0.06], seg: 5 });
  for (const y of [0.08, 0.28]) f.panel(0.84, 0.025, 0.025, TONE.iron, { p: [0, y, -0.06] });
  for (const [x, y, z, a] of [[-0.16, 0.16, -0.2, 0.22], [0.16, 0.17, -0.16, -0.25], [0, 0.27, -0.2, 0.08]]) {
    const lie = { p: [x, y, z], r: [0, a, HALF_PI + a * 0.5], seg: 7 };
    f.cyl(0.07, 0.07, 0.62, '#4a2a1e', { ...lie, to: '#7a4a30' });
    f.cyl(0.055, 0.055, 0.63, '#ffb052', { ...lie, ink: false, glow: 0.9 });
  }
  const rnd = seeded(2);
  for (let i = 0; i < 12; i++) f.ball(0.045, i % 3 ? '#ff6a1f' : '#ffc24a', { p: [(rnd() - 0.5) * 0.7, 0.07 + rnd() * 0.07, -0.24 + rnd() * 0.14], seg: 5, ink: false, glow: 1 });
  // Hearth and fender lie flat enough to step over.
  f.box(2.5, 0.025, 0.55, '#5d5560', { p: [0, 0.012, 0.28], to: '#7d7482', bevel: 0.008 });
  f.pipe([[-1.12, 0.06, 0.1], [-1.1, 0.07, 0.5], [0, 0.07, 0.52], [1.1, 0.07, 0.5], [1.12, 0.06, 0.1]], 0.02, TONE.brass, { sides: 6, seg: 24, tension: 0.1, ...BRASS });
  mantel(f, 1.44);
  room.halo(f, [0, 0.42, 0.1], 1.9, 'fire');
}

/** Bookcase sunk into the wall: ledgers, tankards and things won in bets. */
function bookcase(f, x) {
  recess(f, x - 0.8, x + 0.8, 0.02, 2.56, 0.34, '#5a382d', '#2e1b18');
  arch(f, x, 1.6, 2.5, 2.02);
  const rnd = seeded(23);
  const spines = ['#8c2b30', '#2c5a4a', '#24598a', '#b07a2c', '#5c3a6e', '#7a4a2a', '#c9b68c'];
  for (const [i, y] of [0.45, 0.93, 1.41, 1.86].entries()) {
    f.panel(1.6, 0.045, 0.3, TONE.wood, { p: [x, y, -0.16], to: TONE.woodLight });
    if (i === 1) {
      cup(f, x + 0.5, y + 0.02, -0.14, 1.25);
      globe(f, x - 0.5, y + 0.02, -0.15);
    }
    if (i === 2) for (const dx of [0.28, 0.48, 0.66]) tankard(f, x + dx, y + 0.02, -0.12);
    if (i === 3) toby(f, x - 0.52, y + 0.022, -0.12);
    const [a, b] = [[-0.76, 0.74], [-0.24, 0.28], [-0.76, 0.12], [-0.34, 0.5]][i];
    for (let u = a; u < b;) {
      const w = 0.06 + rnd() * 0.055;
      const h = 0.22 + rnd() * 0.13;
      f.panel(w - 0.006, h, 0.17, spines[Math.floor(rnd() * spines.length)], { p: [x + u + w / 2, y + 0.022 + h / 2, -0.13], r: [0, 0, rnd() > 0.88 ? -0.12 : 0], bevel: 0.01 });
      f.card(w - 0.02, 0.02, '#e8c46a', { p: [x + u + w / 2, y + 0.022 + h * 0.78, -0.043] });
      u += w;
    }
  }
}

function dartsCorner(f, room, x) {
  const y = 1.78;
  f.cyl(0.42, 0.42, 0.05, '#2b2029', { p: [x, y, 0.02], r: [HALF_PI, 0, 0], seg: 24, to: '#453341' });
  f.round('dartboard', 0.34, { p: [x, y, 0.05], glow: 0.25 });
  f.torus(0.34, 0.016, TONE.iron, { p: [x, y, 0.05], seg: 24, tseg: 4, ink: false });
  for (const [dx, dy, hue] of [[0.02, 0.1, '#e0303c'], [0.06, 0.03, '#3b7fc4'], [-0.19, -0.13, '#ffd23e']]) {
    f.cyl(0.008, 0.012, 0.1, '#d9dde4', { p: [x + dx, y + dy, 0.11], r: [HALF_PI, 0, 0], seg: 5, ink: false });
    f.box(0.055, 0.004, 0.06, hue, { p: [x + dx, y + dy, 0.18], bevel: 0 });
    f.box(0.004, 0.055, 0.06, hue, { p: [x + dx, y + dy, 0.18], bevel: 0 });
  }
  framed(f, 'scores', x + 0.82, y, { rim: 0.045, tone: TONE.wood, light: TONE.woodLight });
  // A little strip light, because nobody trusts a dart in the dark.
  f.pipe([[x, 2.4, 0], [x, 2.5, 0.12], [x, 2.44, 0.26]], 0.012, TONE.brass, { sides: 5, seg: 8, ...BRASS });
  f.cyl(0.05, 0.05, 0.5, TONE.green, { p: [x, 2.42, 0.28], r: [0, 0, HALF_PI], seg: 9, to: TONE.greenLight });
  f.card(0.46, 0.05, '#fff1bd', { p: [x, 2.369, 0.28], r: [HALF_PI, 0, 0], glow: 1 });
  room.halo(f, [x, 2.36, 0.3], 0.6, 'lamp');
}

// ------------------------------------------------------------------------------------------------
// East: the piano, the cat, the quiz

function east(f, room) {
  dress(f, 6, [[-6, -0.95], [1.35, 6]], [[-0.95, 1.35, 1, 2.4], [-5.13, -4.17, 1.44, 2.94]]);
  piano(f, room, 0.2);
  sash(f, room, -4.65, 1.44, 2.94, ['etched-crest']);
  nightGlass(f, -4.65);
  framed(f, 'quiz', 3.15, 2.08, { rim: 0.07, tone: TONE.wood, light: TONE.woodLight, tilt: -0.015 });
  framed(f, 'river', -2.35, 2.38, { tilt: -0.02 });
  framed(f, 'pigeon', -3.25, 2.1, { rim: 0.06, tilt: 0.03 });
  framed(f, 'darts', 4.75, 2.25, { tone: TONE.woodDark, light: TONE.woodLight, tilt: 0.03 });
  lamps(f, room, sconcesAlong(([x]) => x === 8, ([, z]) => z));
}

/** An upright piano in its own arch, with a pint, a tune and a cat on it. */
function piano(f, room, x) {
  recess(f, x - 1.05, x + 1.05, 0, 2.34, 0.62, '#8a5a3f', '#4a2c22');
  arch(f, x, 2.1, 2.28, 1.72, { rim: 0.13 });
  f.group([x, 0, -0.3], null, () => {
    f.panel(1.76, 1.3, 0.36, '#4a2018', { p: [0, 0.66, -0.04], to: '#9a4c2e' });
    f.panel(1.86, 0.065, 0.48, TONE.woodLight, { p: [0, 1.34, 0], to: '#c98350' });
    f.panel(1.78, 0.14, 0.36, '#5a281c', { p: [0, 0.74, 0.26], to: '#96502f' });
    f.picture('keys', { p: [0, 0.816, 0.345], r: [-HALF_PI, 0, 0], w: 1.54, h: 0.19, glow: 0.35 });
    f.card(1.56, 0.1, '#a32b35', { p: [0, 0.86, 0.226], r: [-0.2, 0, 0] });
    for (const s of [-1, 1]) {
      f.panel(0.1, 0.22, 0.4, '#5a281c', { p: [s * 0.84, 0.8, 0.27], to: '#96502f' });
      f.lathe([[0.05, 0], [0.035, 0.08], [0.055, 0.3], [0.035, 0.52], [0.05, 0.6]], '#5a281c', { p: [s * 0.78, 0.06, 0.36], seg: 8, to: '#96502f' });
      f.panel(0.5, 0.34, 0.03, '#6a3020', { p: [s * 0.52, 1.11, 0.15], to: '#b0603a' });
      f.pipe([[s * 0.7, 1.06, 0.16], [s * 0.72, 1.04, 0.27], [s * 0.72, 1.1, 0.31]], 0.011, TONE.brass, { sides: 5, seg: 7, ...BRASS });
      candle(f, s * 0.72, 1.1, 0.31);
      room.halo(f, [s * 0.72, 1.26, 0.33], 0.42, 'candle');
      f.box(0.06, 0.02, 0.1, TONE.brass, { p: [s * 0.08, 0.08, 0.18], ink: false, ...BRASS });
    }
    f.panel(0.56, 0.03, 0.05, TONE.wood, { p: [0, 0.97, 0.18] });
    f.picture('music', { p: [0, 1.14, 0.19], r: [-0.1, 0, 0], w: 0.5, h: 0.33, glow: 0.25 });
    f.stamp(room.props.pint, { p: [0.68, 1.372, 0.06], r: [0, 0.6, 0], s: 1.15 });
    f.stamp(room.props.empty, { p: [0.5, 1.372, -0.02], s: 1.1 });
    cat(f, -0.42, 1.37, 0.08);
  });
}
