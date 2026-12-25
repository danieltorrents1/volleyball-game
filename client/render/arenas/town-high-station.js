// Camlock Station: ox blood tiles outside, cream ones inside, warm light, flowers. Everybody arrives here, so it has to feel
// safe. Built in a frame of its own: x runs along the front from north to south, y up, z out of the door into the street.
import { Batch, THREE, shade } from '../kit.js';
import { lay } from './town-high-ground.js';
import { recess, sash } from './town-high-house.js';
import { free, toStreet } from './town-high-levels.js';
import { bead, plate } from './town-high-shapes.js';
import { hangBack } from './town-high-walls.js';

const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;
const OX = '#8c2723';
const CREAM = '#efe3c4';
const GREEN = '#2f6a55';
const STEEL = '#b9bfc6';
export const AT = [6, 0, 33];
const [W, H, OPEN, IN, BACK, CEIL] = [9, 7.7, 2.95, -0.6, -8, 4.5]; // width, height, top of the way in, its piers stand back, back wall, ceiling
const KERB = 0.12;

export const place = (f, draw) => f.group(AT, [0, -HALF_PI, 0], draw);
const world = (x, y, z) => [AT[0] - z, y, AT[2] + x];

const GLOBES = [[2.4, -2.2], [6.5, -2.2], [2.4, -4.8], [6.5, -4.8], [4.5, -7.1]];
const WARM = [1, 0.8, 0.52];

export const lamps = () => [
  ...GLOBES.map(([x, z]) => ({ p: world(x, 3.5, z), c: WARM, k: 2.3, reach: 2.4 })),
  { p: world(2.2, 2.6, 0.9), c: WARM, k: 1.4, reach: 2 }, { p: world(6.8, 2.6, 0.9), c: WARM, k: 1.4, reach: 2 },
  { p: world(4.5, 5.2, 2.4), c: [1, 0.76, 0.5], k: 1.5, reach: 2.6 },
];

export function halos(town) {
  for (const [x, z] of GLOBES) town.halo(world(x, 3.62, z), 0.85, 'door');
  town.halo(world(4.5, 4.98, 1.15), 0.9, 'door');
}

/** An upright arch: its outline from the left foot over the top to the right foot. */
const arch = (x, w, y0, y1, n = 10) => {
  const r = w / 2;
  const pts = [[x - r, y0], [x - r, y1]];
  for (let i = 1; i < n; i++) { const a = Math.PI - (i / n) * Math.PI; pts.push([x + Math.cos(a) * r, y1 + Math.sin(a) * r]); }
  pts.push([x + r, y1], [x + r, y0]);
  return pts;
};

/** `f` gets the house, `inside` all that one can only make out from near by. */
export function station(f, inside, detail) {
  place(f, () => {
    front(f, detail);
    clocks(f, detail);
    toStreet(f, () => hall(f, detail));
  });
  place(inside, () => {
    furnish(inside, detail);
    flowers(inside, 0.5, detail);
    free(inside, () => gates(inside, detail)); // whoever stands behind them looks at their backs
  });
  // The step down from the pavement is where the hall begins: a brass strip that thirty thousand shoes polish every day.
  const [x0, z0] = [6, 33.5];
  const tile = 7.9 / (detail > 1 ? 12 : 8);
  toStreet(f, () => {
    lay(f, 'white', x0, x0 + 8, z0, z0 + 7.9, -0.004, { tint: '#6a5f55', mat: 'tile', cell: 3, wet: 0.3 });
    for (let i = 0; i < Math.round(8 / tile); i++) for (let j = 0; j < Math.round(7.9 / tile); j++) if ((i + j) % 2) lay(f, 'white', x0 + i * tile, Math.min(x0 + 8, x0 + (i + 1) * tile), z0 + j * tile, z0 + (j + 1) * tile, 0.004, { tint: '#d9ccb0', mat: 'plain', wet: 0.35, cell: 3 });
    f.box(0.1, 0.012, 7.9, '#d9b25a', { p: [6.05, KERB, 37.45], bevel: 0, mat: 'metal' });
  });
}

const BRICK = { tint: '#86694a', cell: 3 };
/** Its back, for the yards behind it: see `behind` in town-high-house.js. */
export function rear(f) {
  place(f, () => f.group([W, 0, -9], [0, Math.PI, 0], () => {
    f.tiled('stock', W, H + 0.74, { ...BRICK, holes: f.least > 0.15 ? [] : [[1, 2, 4.8, 6.3], [4, 5, 4.8, 6.3], [7, 8, 4.8, 6.3]] });
    [['w-lamp', 1.5], ['w-dark', 4.5], ['w-plant', 7.5]].forEach(([n, x]) => sash(f, n, x, 4.8, '#8f8a80'));
    f.picture('door-c', { p: [2.4, 1.05, 0.02], tint: '#3f5a4a' });
    hangBack(f, 'station', W, H);
  }));
}

function front(f, detail) {
  const glaze = { mat: 'tile', wet: 0.35 };
  const wall = (x0, x1, y0, y1, z, tone, o = {}) => f.group([x0, y0, z], null, () => f.card(x1 - x0, y1 - y0, tone, { p: [(x1 - x0) / 2, (y1 - y0) / 2, 0], nx: Math.ceil((x1 - x0) / 1.5), ny: Math.ceil((y1 - y0) / 1.5), ...glaze, ...o }));
  // Two piers stand back a little, the front above them comes forward to where its neighbours are.
  for (const s of [0, 1]) {
    const [a, b] = s ? [W - 0.6, W] : [0, 0.5];
    wall(a, b, 0, OPEN, IN, OX);
    f.box(b - a + 0.04, 0.4, 0.07, shade(OX, 0.7), { p: [(a + b) / 2, KERB + 0.2, IN + 0.02], bevel: 0, mat: 'tile' });
  }
  // The walls of the neighbours, tiled as far as one can see them.
  f.group([0, 0, IN], [0, HALF_PI, 0], () => f.card(0.6, OPEN, OX, { p: [-0.3, OPEN / 2, 0.012], ...glaze }));
  f.group([W, 0, IN], [0, -HALF_PI, 0], () => f.card(0.6, OPEN, OX, { p: [0.3, OPEN / 2, 0.012], ...glaze }));
  // Post, let into the wall. Collected when somebody is passing.
  f.group([W - 0.3, 0, IN], null, () => {
    f.box(0.42, 0.92, 0.07, '#d8232a', { p: [0, 1.32, 0.03], bevel: 0.02, mat: 'paint', glow: 0.1 });
    f.box(0.3, 0.045, 0.02, '#120c0c', { p: [0, 1.62, 0.066], bevel: 0 });
    f.box(0.26, 0.2, 0.015, '#f4f1e8', { p: [0, 1.38, 0.068], bevel: 0, glow: 0.12 });
    for (let i = 0; i < 4; i++) f.box(0.2 - (i % 2) * 0.05, 0.016, 0.004, '#4a4642', { p: [0, 1.44 - i * 0.038, 0.077], bevel: 0 });
  });
  f.card(W, 0.6, shade(CREAM, 0.72), { p: [W / 2, OPEN, -0.3], r: [HALF_PI, 0, 0], nx: 4, mat: 'plaster' });
  for (const x of [1.4, 3.5, 5.5, 7.6]) f.cyl(0.13, 0.13, 0.03, '#fff0c8', { p: [x, OPEN - 0.012, -0.28], seg: 10, glow: 1.5 });

  wall(0, W, OPEN, 4.3, 0, OX);
  // The name, on a band of cream tiles with a green edge.
  f.box(6.5, 0.94, 0.1, CREAM, { p: [W / 2, 3.62, 0.04], bevel: 0, mat: 'tile', glow: 0.16 });
  f.picture('st-name', { p: [W / 2, 3.62, 0.105], w: 6.1, h: 0.7, glow: 0.62 });
  for (const y of [3.12, 4.12]) f.box(6.6, 0.07, 0.14, GREEN, { p: [W / 2, y, 0.05], bevel: 0, mat: 'tile', wet: 0.4 });
  for (const s of [-1, 1]) { f.box(0.07, 0.98, 0.14, GREEN, { p: [W / 2 + s * 3.27, 3.62, 0.05], bevel: 0, mat: 'tile' }); f.cyl(0.3, 0.3, 0.08, GREEN, { p: [W / 2 + s * 3.86, 3.62, 0.03], r: [HALF_PI, 0, 0], seg: detail ? 18 : 10, mat: 'tile' }); f.cyl(0.2, 0.2, 0.09, '#e9b13f', { p: [W / 2 + s * 3.86, 3.62, 0.04], r: [HALF_PI, 0, 0], seg: detail ? 16 : 8, mat: 'tile', glow: 0.1 }); }
  f.box(W + 0.1, 0.16, 0.36, shade(OX, 1.12), { p: [W / 2, 4.36, 0.14], bevel: detail ? 0.03 : 0, mat: 'tile', wet: 0.35 });

  // Upstairs: three great round windows, with a light on for whoever comes home late.
  const mids = [1.7, 4.5, 7.3];
  const [y0, y1, w] = [4.9, 5.85, 2.05];
  {
    const shape = new THREE.Shape([[0, 4.44], [W, 4.44], [W, H], [0, H]].map((q) => new THREE.Vector2(...q)));
    for (const x of mids) shape.holes.push(new THREE.Path(arch(x, w, y0, y1, detail ? 12 : 7).map((q) => new THREE.Vector2(...q))));
    f.add(new THREE.ShapeGeometry(shape), OX, { ...glaze });
  }
  for (const x of mids) {
    plate(f, arch(x, w + 0.7, y0 - 0.2, y1, detail ? 12 : 7), 0.02, '#ffc070', // wider than its hole: from the pavement one looks in at a slant
      { p: [0, 0, -0.18], glow: 0.72, to: '#d9803a' });
    // the lamps of the ticket office, a plant, somebody who cannot find his glasses
    f.box(w, 0.42, 0.02, '#7a4a2c', { p: [x, y0 + 0.21, -0.155], bevel: 0, glow: 0.4 });
    const bar = { bevel: 0, mat: 'paint' };
    for (const k of [-0.34, 0.34]) f.box(0.07, y1 - y0 + 0.92 * w * 0.47, 0.06, CREAM, { p: [x + k, (y0 + y1 + 0.92 * w * 0.47) / 2, -0.13], ...bar });
    f.box(w, 0.08, 0.07, CREAM, { p: [x, y1, -0.13], ...bar });
    const ring = arch(x, w + 0.3, y1, y1, detail ? 12 : 7);
    const inner = arch(x, w, y1, y1, detail ? 12 : 7).reverse();
    plate(f, [...ring.slice(1, -1), ...inner.slice(1, -1)], 0.12, shade(OX, 1.2), { p: [0, 0, 0.03], mat: 'tile', wet: 0.35 });
    f.box(0.3, 0.42, 0.18, CREAM, { p: [x, y1 + w / 2 + 0.12, 0.06], bevel: 0.02, mat: 'plaster' });
    f.box(w + 0.3, 0.12, 0.24, CREAM, { p: [x, y0 - 0.06, 0.04], bevel: 0, mat: 'plaster' });
  }
  for (const x of [0.32, 3.1, 5.9, W - 0.32]) f.box(0.34, H - 4.5, 0.12, shade(OX, 1.1), { p: [x, (H + 4.44) / 2, 0.05], bevel: 0, mat: 'tile', wet: 0.35 });
  f.box(W + 0.2, 0.2, 0.44, CREAM, { p: [W / 2, H + 0.04, 0.12], bevel: detail ? 0.04 : 0, mat: 'plaster' });
  if (detail) for (let i = 0; i < 18; i++) f.box(0.18, 0.16, 0.2, CREAM, { p: [0.28 + i * 0.496, H - 0.14, 0.1], bevel: 0, mat: 'plaster' });
  f.box(W, 0.62, 0.3, OX, { p: [W / 2, H + 0.42, -0.12], bevel: 0, ...glaze });
  f.box(W + 0.1, 0.1, 0.42, '#8f8a80', { p: [W / 2, H + 0.78, -0.12], bevel: 0, mat: 'concrete' });
  f.box(3, 0.5, 0.3, OX, { p: [W / 2, H + 1.06, -0.12], bevel: 0, ...glaze });
  f.box(3.2, 0.1, 0.42, '#8f8a80', { p: [W / 2, H + 1.36, -0.12], bevel: 0, mat: 'concrete' });
  // Its other sides are nobody's business, so they are brick. For the fourth see `rear`.
  f.group([W, 0, 0], [0, HALF_PI, 0], () => { f.tiled('stock', 9, H + 0.74, BRICK); });
  f.group([0, 0, -6], [0, -HALF_PI, 0], () => f.group([-3, 0, 0], null, () => f.tiled('stock', 3, H + 0.74, BRICK)));
  f.group([0, 7.4, 0], [0, -HALF_PI, 0], () => f.group([-6, 0, 0], null, () => f.tiled('stock', 6, H + 0.74 - 7.4, BRICK)));
  f.card(W, 9, '#3a3a3e', { p: [W / 2, H + 0.3, -4.5], r: [-HALF_PI, 0, 0], mat: 'asphalt', wet: 0.8 });
  // A lantern of glass over the hall.
  f.box(3.4, 0.7, 4.4, '#e9c27a', { p: [W / 2, H + 0.6, -4.4], bevel: 0, glow: 0.62 });
  f.box(3.7, 0.12, 4.7, '#4a4c50', { p: [W / 2, H + 1, -4.4], bevel: 0 });
}

function hall(f, detail) {
  const [x0, x1] = [0.5, W - 0.6];
  const cell = detail > 1 ? 1.1 : 2;
  const deep = IN - BACK;
  // A wall from inside: ox blood up to the hip, a green line, cream above, brown where shoulders have leant for a hundred years.
  const side = (p, yaw, w, holes = []) => f.group(p, [0, yaw, 0], () => {
    const tiles = (a, b, tone, o = {}) => strips(f, w, a, b, holes, cell, tone, { mat: 'tile', wet: 0.3, ...o });
    tiles(0, 1.2, OX);
    tiles(1.2, 1.36, GREEN, { glow: 0.06 });
    tiles(1.36, CEIL, CREAM, { glow: 0.05 });
    if (detail) { f.box(w, 0.08, 0.05, shade(OX, 0.7), { p: [w / 2, 0.04, 0.02], bevel: 0, mat: 'tile' }); f.box(w, 0.1, 0.07, CREAM, { p: [w / 2, CEIL - 0.24, 0.03], bevel: 0, mat: 'plaster' }); }
  });
  side([x0, 0, IN], HALF_PI, deep, [[1.9, 1.9 + HATCH[0], HATCH[1], HATCH[2]]]);
  side([x1, 0, BACK], -HALF_PI, deep);
  side([x0, 0, BACK], 0, x1 - x0, [[2.65, 5.25, 0, 2.6]]);
  // The way down to the trains, or up. Nobody is sure any more.
  f.group([x0 + 2.65, 0, BACK], null, () => {
    recess(f, 2.6, 0, 2.6, 0.5, { side: CREAM, floor: '#5a5048', top: CREAM, mat: 'tile', nx: 1, light: 0.2 });
    f.picture('stairs', { p: [1.3, 1.3, -0.5], w: 2.6, h: 2.6, glow: 0.72, nx: 2 });
    for (const [x, y, w, h] of [[-0.06, 1.3, 0.14, 2.74], [2.66, 1.3, 0.14, 2.74], [1.3, 2.67, 2.86, 0.14]]) f.box(w, h, 0.09, GREEN, { p: [x, y, 0.03], bevel: 0, mat: 'tile', wet: 0.4 });
  });
  // The hatch with the flowers, see `flowers`.
  f.group([x0, 0, IN - 1.9], [0, HALF_PI, 0], () => {
    const [w, y0, y1] = HATCH;
    recess(f, w, y0, y1, 0.9, { side: '#dfe8d4', floor: '#6a4a30', top: '#f4f1e8', nx: 1, light: 0.4 });
    f.card(w, y1 - y0, '#5f8a6a', { p: [w / 2, (y0 + y1) / 2, -0.9], glow: 0.36, nx: 2, to: '#a8c89a' });
  });
  // Above the way out, seen by everybody who has just arrived.
  f.group([x1, 0, IN], [0, Math.PI, 0], () => {
    f.card(x1 - x0, CEIL - OPEN, CREAM, { p: [(x1 - x0) / 2, (CEIL + OPEN) / 2, 0], nx: 4, mat: 'tile', wet: 0.3 });
    f.picture('st-warm', { p: [(x1 - x0) / 2 - 1.5, 3.74, 0.03], w: 3, h: 0.58, glow: 0.7 });
    f.picture('way', { p: [(x1 - x0) / 2 + 2.3, 3.7, 0.03], w: 1.7, h: 0.38, glow: 0.8 });
  });
  f.card(x1 - x0, deep, shade(CREAM, 0.94), { p: [(x0 + x1) / 2, CEIL, (IN + BACK) / 2], r: [HALF_PI, 0, 0], nx: 6, ny: 6, mat: 'plaster', glow: 0.06 });
  free(f, () => { for (const z of [-2.4, -4.2, -6]) f.box(x1 - x0, 0.22, 0.24, shade(CREAM, 0.9), { p: [(x0 + x1) / 2, CEIL - 0.11, z], bevel: 0, mat: 'plaster' }); });
}

function furnish(f, detail) {
  const [x0, x1] = [0.5, W - 0.6];
  for (const [x, z] of GLOBES) {
    f.cyl(0.012, 0.012, 0.7, '#5a4a34', { p: [x, CEIL - 0.35, z], seg: 4 });
    f.cyl(0.06, 0.12, 0.09, '#d9b25a', { p: [x, 3.8, z], seg: 8, mat: 'metal' });
    bead(f, 0.2, '#fff0cc', { p: [x, 3.62, z], fine: detail ? 2 : 1, glow: 1.25 });
  }
  const back = (name, x, y, o = {}) => f.picture(name, { p: [x, y, BACK + 0.03], glow: 0.55, ...o });
  f.box(1.94, 0.68, 0.07, '#2a2c33', { p: [6.75, 3.24, BACK + 0.03], bevel: 0.02 });
  f.picture('st-trains', { p: [6.75, 3.24, BACK + 0.072], glow: 1 });
  back('p-taps', 1.35, 1.95); back('p-pigeon', 2.3, 1.95); back('st-arms', 7.5, 2.02);
  for (const [x, w, h, y] of [[1.35, 0.6, 0.85, 1.95], [2.3, 0.6, 0.85, 1.95], [7.5, 0.75, 1.05, 2.02]]) f.box(w + 0.1, h + 0.1, 0.05, '#4a3a2c', { p: [x, y, BACK + 0.002], bevel: 0, mat: 'wood' });
  // South wall: tickets, and the map one stands in front of until the train has gone.
  f.group([x1, 0, BACK], [0, -HALF_PI, 0], () => {
    for (const x of [3.35, 4.3]) {
      f.box(0.86, 1.6, 0.07, '#3a4650', { p: [x, 1.32, 0.03], bevel: 0.02 });
      f.picture('st-tix', { p: [x, 1.32, 0.07], glow: 0.5 });
    }
    f.box(2.06, 1.36, 0.06, '#4a3a2c', { p: [6.1, 1.95, 0.02], bevel: 0, mat: 'wood' });
    f.picture('st-map', { p: [6.1, 1.95, 0.055], glow: 0.4 });
    f.picture('st-gate', { p: [3.82, 2.5, 0.03], w: 0.9, h: 0.5, glow: 0.45 });
  });
}

/** A strip of wall w wide from height a to b, with openings [x0, x1, y0, y1] left out. */
function strips(f, w, a, b, holes, cell, tone, o) {
  const cut = holes.filter((q) => q[2] < b && q[3] > a);
  const xs = [0, ...cut.flatMap((q) => [q[0], q[1]]), w];
  const part = (x, y, dx, dy) => dx > 0.01 && dy > 0.01 && f.card(dx, dy, tone, { p: [x + dx / 2, y + dy / 2, 0], nx: Math.max(1, Math.round(dx / cell)), ny: Math.max(1, Math.round(dy / cell)), ...o });
  for (let i = 0; i + 1 < xs.length; i++) {
    const hole = i % 2 ? cut[(i - 1) / 2] : null;
    if (!hole) part(xs[i], a, xs[i + 1] - xs[i], b - a);
    else { part(xs[i], a, xs[i + 1] - xs[i], hole[2] - a); part(xs[i], hole[3], xs[i + 1] - xs[i], b - hole[3]); }
  }
}

/** Width, foot and top of the hatch. */
const HATCH = [2.3, 0.86, 2.42];
/** A hatch in the wall with flowers for those who are late. It is the first and the last thing people see here. */
function flowers(f, x0, detail) {
  f.group([x0, 0, IN - 1.9], [0, HALF_PI, 0], () => {
    const [w, y0, y1] = HATCH;
    f.box(w + 0.16, 0.07, 0.1, '#8a5a34', { p: [w / 2, y0 - 0.02, 0.03], bevel: 0, mat: 'wood' });
    f.picture('flowers', { p: [w / 2, y1 + 0.2, 0.03], glow: 0.66 });
    f.box(w - 0.3, 0.03, 0.06, '#fff4d6', { p: [w / 2, y1 - 0.04, -0.3], bevel: 0, glow: 1.5 });
    const tones = ['#ff5f7a', '#ffd24a', '#f4f1e8', '#b86ae0', '#ff8a3c', '#ff9ac4', '#e2324a', '#f7e08a'];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 5; i++) {
        const [x, y, z] = [0.26 + i * 0.445, y0 + row * 0.32, -0.26 - row * 0.4];
        const tone = tones[(i * 3 + row * 5) % 8];
        f.cyl(0.13, 0.1, 0.3, ['#8f969f', '#4a7a8a', '#8f969f', '#c9b48a', '#8f969f'][(i + row) % 5], { p: [x, y + 0.15, z], seg: 7, mat: 'metal', glow: 0.15 });
        bead(f, 0.2, '#4f7a3c', { p: [x, y + 0.36, z], s: [1, 0.8, 0.9], fine: 1, mat: 'foliage', glow: 0.2 });
        for (let k = 0; k < (detail ? 11 : 3); k++) { const a = k * 2.4 + i; const r = 0.03 + 0.056 * Math.sqrt(k); bead(f, (detail ? 0.056 : 0.088) + 0.014 * (k % 2), k % 3 ? tone : shade(tone, 1.25), { p: [x + Math.cos(a) * r, y + 0.55 - r * 0.5, z + Math.sin(a) * r * 0.8], glow: 0.44 }); }
      }
    }
  });
}

/** One row right across. They are always shut, and everybody still gets in. */
function gates(f, detail) {
  const [x0, x1, z] = [1.6, 7.4, -5.75];
  const n = 7;
  const w = 0.24;
  const step = (x1 - x0 - w) / (n - 1);
  for (let i = 0; i < n; i++) {
    const x = x0 + w / 2 + i * step;
    f.box(w, 1.0, 0.3, STEEL, { p: [x, 0.5, z], bevel: 0.02, mat: 'metal' });
    f.box(w - 0.02, 0.1, 0.28, '#2a2c33', { p: [x, 1.05, z], bevel: 0 });
    for (const s of [-1, 1]) {
      f.cyl(0.07, 0.07, 0.02, '#f0c23a', { p: [x, 1.06, z + s * 0.135], r: [HALF_PI, 0, 0], seg: 8, open: false, glow: 0.8 });
      f.box(0.13, 0.13, 0.01, '#14161a', { p: [x, 0.82, z + s * 0.152], bevel: 0 });
      // an arrow for those who may, a bar for those who may not
      if ((i + (s > 0 ? 1 : 0)) % 3) f.slab([[-0.04, -0.03], [0.04, -0.03], [0, 0.045]], 0.012, '#3fe08a', { p: [x, 0.82, z + s * 0.158], glow: 1.4 });
      else f.box(0.09, 0.024, 0.012, '#ff4a3a', { p: [x, 0.82, z + s * 0.158], bevel: 0, glow: 1.4 });
    }
    if (i < n - 1) for (const s of [0, 1]) f.box((step - w) / 2 - 0.02, 0.62, 0.045, '#d8452c', { p: [x + w / 2 + (step - w) * (s ? 0.75 : 0.25), 0.66, z], bevel: 0, mat: 'plastic', glow: 0.1 });
  }
}

/** The faces: two over the street, one over the stairs, and what holds them. The hands are in `hands`. */
const FACES = [[4.5, 4.98, 1.15, HALF_PI], [4.5, 4.98, 1.15, -HALF_PI], [4.5, 3.55, BACK + 0.06, 0]];
const R = 0.46;
function clocks(f, detail) {
  const seg = detail ? 20 : 12;
  const [x, y, z] = FACES[0];
  f.group([x, y, z], [0, HALF_PI, 0], () => {
    f.cyl(R + 0.07, R + 0.07, 0.24, '#23352f', { r: [HALF_PI, 0, 0], seg, mat: 'paint' });
    for (const s of [-1, 1]) f.torus(R + 0.03, 0.045, '#d9b25a', { p: [0, 0, s * 0.12], seg, tseg: 4, mat: 'metal' });
  });
  f.box(0.1, 0.12, 1.2, '#23352f', { p: [x, y + 0.56, 0.56], bevel: 0 });
  f.box(0.08, 0.5, 0.08, '#23352f', { p: [x, y + 0.6, z], bevel: 0 });
  f.pipe([[x, y - 0.4, 0.02], [x, y - 0.1, 0.4], [x, y + 0.46, 0.7]], 0.03, '#d9b25a', { seg: 8, sides: 5, mat: 'metal' });
  f.group([FACES[2][0], FACES[2][1], BACK], null, () => { f.cyl(R + 0.07, R + 0.07, 0.08, '#23352f', { p: [0, 0, 0.03], r: [HALF_PI, 0, 0], seg }); f.torus(R + 0.02, 0.04, '#d9b25a', { p: [0, 0, 0.06], seg, tseg: 4, mat: 'metal' }); });
  const g = new THREE.CircleGeometry(R, seg);
  FACES.forEach(([a, b, c, yaw], i) => f.group([a, b, c], [0, yaw, 0], () => f.paint('clock', g, { p: [0, 0, i < 2 ? 0.125 : 0.02], glow: 0.72 })));
}

/** The hands of all three clocks in one mesh. show(seconds) puts them right; dusk falls at twenty to six here, every day. */
export function hands(town) {
  // One hand, a metre long: broad at its foot, with a point.
  const b = new Batch();
  b.add(new THREE.ShapeGeometry(new THREE.Shape([[-0.03, -0.18], [0.03, -0.18], [0.022, 0.86], [0, 1], [-0.022, 0.86]].map((q) => new THREE.Vector2(...q)))), '#17151c', { glow: 0.3 });
  const mesh = town.kit.instances(b, FACES.length * 2, { cast: false, receive: false });
  mesh.name = 'clock';
  const [M, Q, E, P, S] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Vector3(), new THREE.Vector3()];
  let last = -1;
  return {
    mesh,
    show(t) {
      const now = Math.floor(t); // it ticks
      if (now === last) return;
      last = now;
      const minutes = 17 * 60 + 40 + now / 60;
      FACES.forEach(([x, y, z, yaw], i) => {
        const turn = yaw - HALF_PI; // the station's own turn
        for (const long of [0, 1]) {
          const a = long ? (minutes / 60) * TAU : (minutes / 720) * TAU;
          E.set(0, turn, -a);
          const out = (i < 2 ? 0.125 : 0.02) + 0.014 + long * 0.012;
          const w = world(x, y, z);
          P.set(w[0] + Math.sin(turn) * out, w[1], w[2] + Math.cos(turn) * out);
          mesh.setMatrixAt(i * 2 + long, M.compose(P, Q.setFromEuler(E), S.set(long ? 0.75 : 1, long ? 0.38 : 0.25, 1)));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
