// The parts of the kebab shop that are always there: the floor, the counter and the furniture people climb
// on. All of it is built round the boxes in shared/maps.js, so that what you see is what you can stand on.
// The ceiling and its strip lights are on Flats of their own, because high cameras lift them off.
import { seeded } from '../kit.js';
import { STEEL, TONE, oilDrum, table } from './shop-props.js';
import { ROOM, TUBE, TUBES } from './shop-light.js';

const HALF_PI = Math.PI / 2;
const FLAT_UP = [-HALF_PI, 0, 0];

const boxesOf = (map, tag) => map.boxes.filter((b) => b.tag === tag);
const furniture = (map) => map.boxes.filter((b) => b.tag !== 'floor' && !b.tag.startsWith('wall'));

/** Everything in the middle of the room. */
export function furnish(f, map, props) {
  floor(f, map);
  counter(f, boxesOf(map, 'bar')[0], props);
  for (const b of boxesOf(map, 'booth')) bench(f, b);
  boxesOf(map, 'table').forEach((b, i) => laidTable(f, b, props, i));
  boxesOf(map, 'barrel').forEach((b, i) => drumTable(f, b, props, i));
}

// ------------------------------------------------------------------------------------------------
// Floor

function floor(f, map) {
  // Extra cuts beside the furniture give the baked shadows at its feet a place to fall.
  const near = furniture(map);
  const edges = (axis) => near.flatMap((b) => [-1, 1].flatMap((s) => [0, 0.22].map((k) => b.c[axis] + s * (b.h[axis] + k))));
  f.group([-ROOM.x, 0, ROOM.z], FLAT_UP, () => {
    f.tiled('floor', ROOM.x * 2, ROOM.z * 2, { cell: 0.42, cutX: edges(0).map((v) => v + ROOM.x), cutY: edges(2).map((v) => ROOM.z - v) });
  });
  // A drain nobody looks into, and the mat by the door.
  f.box(0.5, 0.006, 0.5, TONE.steelDark, { p: [-4.6, 0.003, -5.1], bevel: 0 });
  for (let i = 0; i < 5; i++) f.plane(0.4, 0.035, TONE.ink, { p: [-4.6, 0.008, -5.1 + (i - 2) * 0.09] });
  f.box(1.7, 0.012, 0.8, '#333439', { p: [0, 0.006, 5.5], bevel: 0.004, to: '#44474d' });
  for (let i = 0; i < 9; i++) f.plane(0.05, 0.66, '#595b62', { p: [(i - 4) * 0.18, 0.014, 5.5] });
  // The strip the walls stand on, seen when one of them has been lifted away.
  for (const s of [-1, 1]) {
    f.box(17.2, 0.3, 0.6, TONE.ink, { p: [0, -0.152, s * 6.3], bevel: 0 });
    f.box(0.6, 0.3, 12, TONE.ink, { p: [s * 8.3, -0.152, 0], bevel: 0 });
  }
}

/** Darkening of the floor close to furniture. */
export function footShadow(map) {
  const near = furniture(map);
  return (x, z) => {
    let k = 1;
    for (const b of near) {
      const dx = Math.max(0, Math.abs(x - b.c[0]) - b.h[0]);
      const dz = Math.max(0, Math.abs(z - b.c[2]) - b.h[2]);
      const d2 = dx * dx + dz * dz;
      if (d2 < 0.4) k = Math.min(k, 1 - 0.5 / (1 + d2 / 0.02));
    }
    return k;
  };
}

// ------------------------------------------------------------------------------------------------
// The counter: 6.8 m of steel and salad, and the best place in the shop for a scrap

const BAYS = 5;

function counter(f, b, props) {
  const [hx, hy, hz] = b.h;
  const top = hy * 2;
  const l = (hx * 2) / BAYS;
  const bays = Array.from({ length: BAYS }, (_, i) => (i - (BAYS - 1) / 2) * l);
  f.group([b.c[0], 0, b.c[2]], null, () => {
    for (const x of bays) {
      f.box(l + 0.002, 0.07, hz * 2 + 0.05, TONE.steel, { p: [x, top - 0.035, 0], to: '#ced1d4', bevel: 0.018 });
      f.picture('steel', { p: [x, top + 0.0015, 0], r: FLAT_UP, w: l - 0.04, h: hz * 2 - 0.06, nx: 3, tint: '#bcc0c3' });
    }
    for (const s of [-1, 1]) {
      // A red line along both edges tells a fighter on top where the counter ends.
      f.panel(hx * 2 + 0.02, 0.04, 0.02, TONE.red, { p: [0, top - 0.036, s * (hz + 0.028)], r: [0, s < 0 ? Math.PI : 0, 0], n: 9, to: TONE.redLight });
      f.group([s * (hx - 0.03), 0, 0], [0, s * HALF_PI, 0], () => {
        f.panel(hz * 2 - 0.06, top - 0.07, 0.05, TONE.steelDark, { p: [0, (top - 0.07) / 2, 0], ...STEEL });
        f.panel(hz * 2 - 0.2, 0.2, 0.012, TONE.blue, { p: [0, 0.46, 0.03], to: TONE.blueLight });
        f.panel(hz * 2 - 0.2, 0.09, 0.012, TONE.red, { p: [0, 0.62, 0.03], to: TONE.redLight });
      });
    }
    f.group([0, 0, hz], null, () => bays.forEach((x, i) => (i % 2 ? sign(f, x, l, i) : salad(f, x, l, i))));
    f.panel(hx * 2 - 0.05, 0.1, 0.03, TONE.ink, { p: [0, 0.05, hz - 0.02], n: 9 });
    for (let i = 0; i <= BAYS; i++) f.panel(0.075, top - 0.07, 0.05, TONE.steel, { p: [(i - BAYS / 2) * l * 0.99, (top - 0.07) / 2, hz - 0.012], ...STEEL });
    f.group([0, 0, -hz], [0, Math.PI, 0], () => staffSide(f, bays, l));
    clutter(f, props, top, hz);
  });
}

/** Closed bays carry the house's two mottos on red and blue. z = 0 is the front of the box. */
function sign(f, x, l, i) {
  f.panel(l, 0.94, 0.04, i > 2 ? TONE.blue : TONE.red, { p: [x, 0.56, -0.03], to: i > 2 ? '#466598' : '#b7474a', n: 2 });
  f.picture(i > 2 ? 'halve' : 'both', { p: [x, 0.64, -0.006], glow: 0.35, nx: 2 });
}

const TRAYS = [
  ['#4c8c48', '#86be6c'], ['#ab3e42', '#e57c6a'], ['#56606e', '#a5afbd'], ['#e3dfcd', '#e8e8e8'],
  ['#c58647', '#e7bb78'], ['#5b905b', '#b7da9a'],
];

/** Open bays are the chilled display: heaped trays behind glass, under a lamp that makes lettuce look alive. */
function salad(f, x, l, i) {
  const w = l - 0.06;
  f.panel(w, 0.42, 0.05, TONE.steelDark, { p: [x, 0.29, -0.03], ...STEEL, n: 2 });
  f.panel(w, 0.05, 0.015, TONE.red, { p: [x, 0.4, 0], to: TONE.redLight });
  f.panel(w, 0.05, 0.015, TONE.blue, { p: [x, 0.33, 0], to: TONE.blueLight });
  f.card(w, 0.56, '#707a7f', { p: [x, 0.78, -0.56], to: '#cce7ec', glow: 0.75 });
  f.card(w, 0.58, '#afc2ca', { p: [x, 0.5, -0.29], r: [-HALF_PI, 0, 0], glow: 0.4 });
  f.panel(w, 0.03, 0.06, '#d4f1f7', { p: [x, 1.0, -0.12], bevel: 0, glow: 1 });
  const rnd = seeded(40 + i);
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 3; k++) {
      const [hue, light] = TRAYS[(k + row * 3 + i) % 6];
      const px = x + (k - 1) * (w / 3);
      const [y, z] = row ? [0.7, -0.42] : [0.58, -0.16];
      f.group([px, y, z], [0.3, 0, 0], () => {
        f.panel(w / 3 - 0.03, 0.09, 0.24, TONE.steel, { p: [0, -0.03, 0], ...STEEL, bevel: 0.008 });
        for (let j = 0; j < 6; j++) {
          const at = { p: [((j % 3) - 1) * 0.105 + (rnd() - 0.5) * 0.03, 0.035 + rnd() * 0.02, (j > 2 ? 0.055 : -0.055)], r: [0, rnd() * 3, 0], to: light, glow: 0.35 };
          if ((k + i) % 2) f.cyl(0.062, 0.062, 0.03, hue, { ...at, r: [0.5 * rnd(), rnd(), 0.5 * rnd()], seg: 8 });
          else f.ball(0.072, hue, { ...at, s: [1, 0.62, 1], seg: 6 });
        }
      });
    }
  }
  // The glass itself is two streaks and a steel lip.
  for (const [dx, wide] of [[-0.42, 0.1], [-0.3, 0.03]]) {
    f.slab([[-wide, -0.25], [0, -0.25], [0.16, 0.25], [0.16 - wide, 0.25]], 0.004, '#d1f7f7', { p: [x + dx, 0.77, -0.006], glow: 0.8 });
  }
  f.panel(w, 0.03, 0.03, TONE.steel, { p: [x, 0.515, 0], ...STEEL });
}

/** The side only the staff see: boxes, tubs and somebody's packed lunch. */
function staffSide(f, bays, l) {
  bays.forEach((x, i) => {
    f.card(l, 0.98, '#313236', { p: [x, 0.52, -0.06], to: '#606368' });
    for (const y of [0.06, 0.54]) f.panel(l, 0.04, 0.06, TONE.steel, { p: [x, y, -0.03], ...STEEL, bevel: 0.006 });
    for (let k = 0; k < 3; k++) {
      f.panel(0.36, 0.32, 0.05, ['#a9885e', '#e3e0d7', '#5982b2'][(i + k) % 3], { p: [x + (k - 1) * 0.42, 0.25, -0.03], to: ['#ccad82', '#e8e8e8', '#89b0d6'][(i + k) % 3] });
      f.panel(0.3, 0.26, 0.05, ['#bd3e43', '#a9885e', '#e1bb58'][(i + k) % 3], { p: [x + (k - 1) * 0.42, 0.7, -0.03], to: ['#d76a65', '#ccad82', '#edd89c'][(i + k) % 3] });
    }
  });
}

/** What stands along the staff edge, hung on it so that the top stays clear to fight on, and a few flat things. */
function clutter(f, props, top, hz) {
  const rear = -hz - 0.09;
  for (const s of [-1, 1]) {
    f.box(0.86, 0.05, 0.14, TONE.steel, { p: [s * 1.36, top - 0.03, rear], ...STEEL });
    ['chilli', 'garlic', 'purple', 'chilli', 'garlic'].forEach((k, i) => f.stamp(props[k], { p: [s * 1.36 + (i - 2) * 0.16, top - 0.01, rear], r: [0, (i - 2) * 0.1, 0], s: 1.2 }));
  }
  till(f, 2.75, top, rear - 0.1);
  f.stamp(props.chips, { p: [-2.95, top, hz - 0.2], r: [0, 0.4, 0], s: 1.1 });
  // A tray of samosas under the lamp, and glasses of chai for whoever has been waiting longest.
  f.box(0.52, 0.018, 0.34, TONE.steel, { p: [-0.3, top + 0.012, hz - 0.22], ...STEEL, bevel: 0.006 });
  for (let i = 0; i < 14; i++) {
    const [k, up] = i < 10 ? [i, 0] : [i - 10 + 0.5, 1];
    f.cyl(0.004, 0.056, 0.062, i % 3 ? '#b8782f' : '#a5662a', { p: [-0.5 + (k % 5) * 0.1, top + 0.05 + up * 0.048, hz - 0.29 + (up ? 0.07 : Math.floor(k / 5) * 0.13)], r: [0.2, i * 2.1, 0.12], seg: 3, to: '#d9a050', mat: 'plaster', flat: true });
  }
  for (const [x, z] of [[0.48, 0.16], [0.6, 0.23], [0.5, 0.31]]) {
    f.cyl(0.03, 0.025, 0.085, '#a8693a', { p: [x, top + 0.045, hz - z], seg: 9, mat: 'glass' });
    f.cyl(0.031, 0.031, 0.012, '#d9b98f', { p: [x, top + 0.092, hz - z], seg: 9, mat: 'glass' });
  }
  for (const [x, z, a] of [[0.9, 0.16, 0.2], [2.05, 0.2, -0.4], [-1.9, 0.22, 0.6]]) f.box(0.17, 0.008, 0.13, TONE.cream, { p: [x, top + 0.004, hz - z], r: [0, a, 0], bevel: 0 });
}

function till(f, x, top, z) {
  f.group([x, top - 0.02, z], null, () => {
    f.box(0.42, 0.1, 0.3, TONE.ink, { p: [0, 0, 0], to: '#525258' });
    f.box(0.34, 0.24, 0.04, TONE.ink, { p: [0, 0.2, 0], r: [0.3, 0, 0], to: '#525258' });
    f.card(0.3, 0.2, '#4b88af', { p: [0, 0.2, -0.024], r: [-0.3, Math.PI, 0], to: '#addbf1', glow: 0.9 });
    f.box(0.2, 0.09, 0.03, TONE.ink, { p: [0, 0.38, -0.03], to: '#525258' });
    f.card(0.16, 0.05, '#51c7a5', { p: [0, 0.38, -0.012], glow: 1 });
  });
}

// ------------------------------------------------------------------------------------------------
// Seats and tables

/** The seat of a booth, in moulded plastic: its back belongs to the wall behind it. */
function bench(f, b) {
  const [hx, hy, hz] = b.h;
  const n = 4;
  const l = (hx * 2) / n;
  f.group([b.c[0], 0, b.c[2]], [0, Math.PI, 0], () => {
    f.panel(hx * 2 - 0.1, 0.4, hz * 2 - 0.2, '#313236', { p: [0, 0.2, -0.1], to: '#54575c', n: 4 });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * l;
      f.box(l - 0.014, 0.12, hz * 2, TONE.blue, { p: [x, hy * 2 - 0.06, 0], to: TONE.blueLight, bevel: 0.045 });
      f.plane(l - 0.2, hz * 1.3, '#6a93c1', { p: [x, hy * 2 + 0.001, -0.02] });
      f.box(0.06, 0.38, 0.06, TONE.steel, { p: [x, 0.19, hz - 0.1], ...STEEL });
    }
  });
}

function laidTable(f, b, props, i) {
  const s = i ? 1 : -1;
  f.group([b.c[0], 0, b.c[2]], null, () => {
    table(f, b.h[0] * 2, b.h[1] * 2, b.h[2] * 2);
    const y = b.h[1] * 2;
    f.box(0.42, 0.018, 0.3, '#3d815c', { p: [s * -0.1, y + 0.009, 0.1], r: [0, 0.2 * s, 0], to: '#60af7f', bevel: 0.006 });
    f.stamp(props.chips, { p: [s * -0.2, y + 0.018, 0.1], r: [0, 0.6, 0] });
    f.stamp(props.wrap, { p: [s * 0.02, y + 0.018, 0.12], r: [0, 0.5, 0], s: 0.95 });
    f.stamp(props.cans[i ? 1 : 2], { p: [s * 0.3, y, 0.2], s: 1.1 });
    f.stamp(props.cans[i ? 0 : 3], { p: [s * -0.34, y + 0.042, -0.24], r: [HALF_PI, 0, 0.7], s: 1.1 });
    f.stamp(props.chilli, { p: [s * 0.1, y, -0.34] });
    f.stamp(props.garlic, { p: [s * 0.22, y, -0.34], r: [0, 0.4, 0] });
  });
}

function drumTable(f, b, props, i) {
  const h = b.h[1] * 2;
  const r = b.h[0];
  f.group([b.c[0], 0, b.c[2]], [0, i ? -0.9 : 0.9, 0], () => oilDrum(f, r - 0.02, h - 0.045));
  // A square-ish board on top, because the box that fighters stand on is square.
  const k = r + 0.015;
  const q = 0.13;
  f.slab([[-k + q, -k], [k - q, -k], [k, -k + q], [k, k - q], [k - q, k], [-k + q, k], [-k, k - q], [-k, -k + q]], 0.05, TONE.steel, { p: [b.c[0], h - 0.025, b.c[2]], r: FLAT_UP, bevel: 0.012 });
  f.plane(r * 1.5, r * 1.5, '#bcc0c3', { p: [b.c[0], h + 0.001, b.c[2]] });
  f.stamp(props.cans[i * 2], { p: [b.c[0] - 0.2, h, b.c[2] + 0.12], s: 1.1 });
  f.stamp(i ? props.chips : props.wrap, { p: [b.c[0] + 0.12, h, b.c[2] - 0.05], r: [0, 1 + i, 0], s: 1.1 });
}

// ------------------------------------------------------------------------------------------------
// Overhead

/** A grid of tired tiles: two stained, one missing, with its cable having a look at the room. */
export function ceiling(f) {
  const at = [-ROOM.x, ROOM.top, -ROOM.z];
  const [gx, gz] = [ROOM.x - 2.4, ROOM.z - 1.2];
  f.group(at, [HALF_PI, 0, 0], () => f.tiled('ceiling', ROOM.x * 2, ROOM.z * 2, { cell: 0.9, holes: [[ROOM.x + gx - 0.58, ROOM.x + gx - 0.02, ROOM.z + gz - 0.58, ROOM.z + gz - 0.02]] }));
  for (const [x, z, s] of [[-3.3, 3.9, 1], [3.9, 0.3, 1], [-6.3, -3.3, 0.8]]) f.picture('stain', { p: [x, ROOM.top - 0.004, z], r: [HALF_PI, 0, s], w: 0.56 * s, h: 0.56 * s });
  f.card(0.56, 0.56, '#212225', { p: [gx - 0.3, ROOM.top + 0.1, gz - 0.3], r: [HALF_PI, 0, 0] });
  f.pipe([[gx - 0.4, 3.72, gz - 0.3], [gx - 0.36, 3.36, gz - 0.26], [gx - 0.26, 3.2, gz - 0.3], [gx - 0.18, 3.4, gz - 0.36], [gx - 0.2, 3.72, gz - 0.36]], 0.014, '#ca5a57', { sides: 5, seg: 14 });
}

/** The strip lights, all well above 2.6 m. The last tube is a mesh of its own, because it flickers. */
export function stripLights(f, room) {
  TUBES.forEach(([x, z], i) => {
    const y = TUBE.y;
    f.box(TUBE.length + 0.14, 0.07, 0.2, '#b2b5b8', { p: [x, ROOM.top - 0.036, z], to: '#dadcde', bevel: 0.012 });
    for (const s of [-1, 1]) f.box(0.05, 0.1, 0.1, '#94979b', { p: [x + s * (TUBE.length / 2 + 0.03), y, z], bevel: 0.01 });
    const last = i === TUBES.length - 1;
    f.cyl(0.03, 0.03, TUBE.length, last ? '#96999d' : '#d5eef8', { p: [x, y, z], r: [0, 0, HALF_PI], seg: 8, glow: last ? 0.6 : 1 });
    for (const s of [-0.5, 0, 0.5]) room.halo(f, [x + s, y - 0.03, z], 0.5, last ? 'dying' : 'tube');
  });
}
