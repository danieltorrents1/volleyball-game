// One-off curiosities on the walls and shelves of the pub. Each draws itself into a Flat at a given spot;
// the wall behind them is z = 0 and they face +z.
import { TONE } from './pub-props.js';

const BRASS = { to: TONE.brassLight };
const HALF_PI = Math.PI / 2;
const SKIN = '#f0bd92';
const NIGHT = '#21141a';

export function cashRegister(f, x, y, z) {
  f.group([x, y, z], null, () => {
    f.panel(0.46, 0.14, 0.3, TONE.brass, { p: [0, 0.07, 0], ...BRASS });
    f.panel(0.42, 0.2, 0.05, TONE.brass, { p: [0, 0.2, 0.07], r: [-0.7, 0, 0], ...BRASS });
    f.picture('till', { p: [0, 0.219, 0.09], r: [-0.7, 0, 0], w: 0.36, h: 0.17, glow: 0.25 });
    f.panel(0.42, 0.22, 0.14, TONE.brass, { p: [0, 0.27, -0.07], ...BRASS });
    f.card(0.3, 0.09, '#26332e', { p: [0, 0.33, 0.004] });
    f.card(0.18, 0.045, '#ffd867', { p: [0, 0.33, 0.006], glow: 1 });
    f.ball(0.03, TONE.woodDark, { p: [0.27, 0.16, 0.05], seg: 7 });
  });
}

/** Pickled eggs. No pub is complete without a jar that nobody has ever opened. */
export function eggs(f, x, y, z) {
  f.cyl(0.1, 0.1, 0.26, '#9fc0a4', { p: [x, y + 0.13, z], seg: 10, to: '#d9ecd2' });
  for (let i = 0; i < 7; i++) f.ball(0.036, '#fff4d8', { p: [x + 0.055 * Math.sin(i * 2.2), y + 0.05 + i * 0.026, z + 0.078], s: [1, 1.25, 0.6], seg: 6, ink: false });
  f.cyl(0.085, 0.085, 0.045, '#b8323c', { p: [x, y + 0.285, z], seg: 10 });
}

export function bell(f, x) {
  f.pipe([[x, 1.62, 0], [x, 1.68, 0.12], [x, 1.62, 0.18]], 0.012, TONE.brass, { sides: 5, seg: 8, ...BRASS });
  f.lathe([[0.1, 0], [0.085, 0.03], [0.055, 0.1], [0.03, 0.14], [0, 0.15]], TONE.brass, { p: [x, 1.46, 0.18], seg: 12, ...BRASS });
  f.ball(0.022, TONE.iron, { p: [x, 1.45, 0.18], seg: 6 });
  f.picture('orders', { p: [x, 1.3, 0.014], glow: 0.3 });
}

/** Coats, a cap and a brolly. One of the coats has had an accident. */
export function hooks(f, x) {
  f.panel(2.1, 0.12, 0.04, TONE.wood, { p: [x, 1.86, 0.02], to: TONE.woodLight, n: 2 });
  for (let i = 0; i < 5; i++) {
    const at = x - 0.84 + i * 0.42;
    f.pipe([[at, 1.88, 0.03], [at, 1.82, 0.12], [at, 1.88, 0.14]], 0.012, TONE.brass, { sides: 4, seg: 5, ...BRASS });
  }
  coat(f, x - 0.84, '#4e5a78', '#7684ac', 2);
  coat(f, x, '#7a6440', '#b0925c', 1);
  f.cyl(0.13, 0.15, 0.07, '#5c6650', { p: [x + 0.42, 1.9, 0.12], r: [0.5, 0, 0.1], seg: 10, to: '#8a9777' });
  f.box(0.2, 0.02, 0.1, '#5c6650', { p: [x + 0.42, 1.86, 0.2], r: [0.5, 0, 0.1] });
  brolly(f, [x + 0.84, 1.3, 0.11], [Math.PI, 0, 0.06], '#2a2a3a', '#4a4b66');
}

function coat(f, x, tone, light, sleeves) {
  f.group([x, 1.82, 0.09], null, () => {
    f.slab([[-0.15, 0], [-0.21, -0.12], [-0.24, -0.86], [0.24, -0.86], [0.21, -0.12], [0.15, 0], [0.05, 0.03], [-0.05, 0.03]], 0.12, tone, { to: light, bevel: 0.02 });
    f.slab([[-0.07, 0.02], [0, -0.2], [0.07, 0.02]], 0.02, TONE.leather, { p: [0, 0, 0.065], ink: false });
    for (let i = 0; i < 3; i++) f.ball(0.016, TONE.brassLight, { p: [0.03, -0.3 - i * 0.16, 0.065], seg: 5, ink: false });
    f.capsule(0.055, 0.5, tone, { p: [-0.23, -0.4, 0.02], r: [0, 0, -0.1], seg: 8, to: light });
    if (sleeves > 1) f.capsule(0.055, 0.5, tone, { p: [0.23, -0.4, 0.02], r: [0, 0, 0.1], seg: 8, to: light });
    else {
      // A short sleeve, neatly pinned.
      f.capsule(0.055, 0.12, tone, { p: [0.2, -0.17, 0.02], r: [0, 0, 0.2], seg: 8, to: light });
      f.box(0.05, 0.02, 0.02, '#e8edf4', { p: [0.22, -0.26, 0.075], ink: false });
    }
  });
}

/** A rolled umbrella; its point is at the origin's foot, its crook at the top. */
function brolly(f, p, r, tone, light) {
  f.group(p, r, () => {
    f.cyl(0.05, 0.014, 0.58, tone, { p: [0, 0, 0], seg: 8, to: light });
    f.cyl(0.013, 0.013, 0.16, TONE.woodLight, { p: [0, 0.36, 0], seg: 5 });
    f.torus(0.045, 0.014, TONE.woodLight, { p: [0.045, 0.44, 0], arc: Math.PI, seg: 7, tseg: 5 });
  });
}

/** A crate of things that customers have left behind. */
export function lostProperty(f, x) {
  f.panel(0.74, 0.42, 0.4, '#8f6335', { p: [x, 0.21, 0.24], to: '#c08a4c' });
  f.picture('property', { p: [x, 0.22, 0.446], w: 0.6, h: 0.24, glow: 0.12 });
  limb(f, [x - 0.2, 0.42, 0.24], [0.1, 0, 0.35], '#2f5fa8');
  limb(f, [x + 0.05, 0.4, 0.2], [-0.05, 0.6, -0.12], '#b3262e');
  brolly(f, [x + 0.28, 0.56, 0.26], [0.1, 0, -0.42], '#2c5a4a', '#4a9179');
}

/** An arm that somebody forgot, sleeve and all, waving out of the box. */
function limb(f, p, r, sleeve) {
  f.group(p, r, () => {
    f.cyl(0.055, 0.07, 0.3, sleeve, { p: [0, 0.1, 0], seg: 9 });
    f.cyl(0.066, 0.066, 0.06, TONE.cream, { p: [0, 0.27, 0], seg: 9 });
    f.ball(0.066, SKIN, { p: [0, 0.35, 0], s: [0.9, 1, 0.6], seg: 8 });
    for (let i = 0; i < 4; i++) f.capsule(0.017, 0.05, SKIN, { p: [-0.04 + i * 0.027, 0.43 - Math.abs(i - 1.5) * 0.008, 0], r: [0, 0, 0.16 - i * 0.1], seg: 5 });
    f.capsule(0.018, 0.04, SKIN, { p: [0.075, 0.36, 0], r: [0, 0, -0.8], seg: 5 });
  });
}

export function radiator(f, x) {
  for (let i = 0; i < 9; i++) f.capsule(0.052, 0.56, '#cdbb95', { p: [x + (i - 4) * 0.115, 0.46, 0.13], seg: 7, to: '#f6ebcd' });
  for (const y of [0.24, 0.68]) f.cyl(0.03, 0.03, 1.06, '#cdbb95', { p: [x, y, 0.13], r: [0, 0, HALF_PI], seg: 6, ink: false });
  f.cyl(0.04, 0.04, 0.05, TONE.brass, { p: [x + 0.58, 0.24, 0.13], r: [0, 0, HALF_PI], seg: 8, ...BRASS });
}

/** A longcase clock keeping yesterday's time. */
export function longcase(f, x) {
  f.group([x, 0, 0.2], null, () => {
    f.panel(0.52, 0.42, 0.36, TONE.woodDark, { p: [0, 0.21, 0], to: TONE.wood });
    f.panel(0.4, 1.12, 0.28, TONE.wood, { p: [0, 0.96, 0], to: TONE.woodLight });
    f.card(0.25, 0.76, '#2a1a1c', { p: [0, 0.98, 0.142] });
    f.card(0.014, 0.44, TONE.brassLight, { p: [0.012, 1.06, 0.146], r: [0, 0, -0.03] });
    f.cyl(0.075, 0.075, 0.02, TONE.brass, { p: [0.02, 0.8, 0.15], r: [HALF_PI, 0, 0], seg: 12, ink: false, ...BRASS });
    f.panel(0.54, 0.5, 0.34, TONE.woodDark, { p: [0, 1.74, 0], to: TONE.wood });
    f.round('clock', 0.18, { p: [0, 1.74, 0.174], glow: 0.35, seg: 20 });
    clockHands(f, 0, 1.74, 0.18, 0.7, 0.6, -2.1);
    f.slab([[-0.3, 0], [0.3, 0], [0.24, 0.09], [0.1, 0.13], [0, 0.22], [-0.1, 0.13], [-0.24, 0.09]], 0.3, TONE.wood, { p: [0, 1.98, 0], to: TONE.woodLight, bevel: 0.012 });
  });
}

/** Hour and minute hands at angles a and b (clockwise from twelve) on a dial half a metre wide times `k`. */
export function clockHands(f, x, y, z, k, a, b) {
  for (const [turn, l, w] of [[a, 0.12, 0.022], [b, 0.18, 0.015]]) {
    f.card(w * k, l * k, NIGHT, { p: [x + Math.sin(turn) * l * k * 0.4, y + Math.cos(turn) * l * k * 0.4, z], r: [0, 0, -turn] });
  }
}

/** Darts cups, candlesticks, a jug, and a clock that has stopped at opening time. */
export function mantel(f, y) {
  for (const s of [-1, 1]) {
    f.lathe([[0.055, 0], [0.05, 0.02], [0.016, 0.05], [0.024, 0.1], [0.014, 0.15], [0.034, 0.17], [0.03, 0.19]], TONE.brass, { p: [s * 1.24, y, 0.16], seg: 8, ...BRASS });
    candle(f, s * 1.24, y + 0.19, 0.16);
  }
  cup(f, -0.92, y, 0.17, 1);
  cup(f, -0.7, y, 0.15, 0.72);
  f.panel(0.2, 0.17, 0.13, '#2c5a4a', { p: [0.92, y + 0.085, 0.16], to: '#4a9179' });
  f.cyl(0.06, 0.06, 0.02, TONE.cream, { p: [0.92, y + 0.1, 0.225], r: [HALF_PI, 0, 0], seg: 12, ink: false });
  clockHands(f, 0.92, y + 0.1, 0.237, 0.26, 1.8, 0);
  toby(f, 0.68, y, 0.16);
}

export function candle(f, x, y, z) {
  f.cyl(0.018, 0.02, 0.13, '#fbf0d6', { p: [x, y + 0.06, z], seg: 6 });
  f.ball(0.02, '#ffd35a', { p: [x, y + 0.155, z], s: [1, 1.9, 1], seg: 6, ink: false, glow: 1 });
}

export function cup(f, x, y, z, s) {
  f.group([x, y, z], null, () => {
    f.panel(0.13, 0.05, 0.1, TONE.woodBlack, { p: [0, 0.025, 0] });
    f.lathe([[0.03, 0], [0.014, 0.04], [0.06, 0.09], [0.075, 0.19], [0.082, 0.2]], TONE.brass, { p: [0, 0.05, 0], seg: 9, ...BRASS });
    for (const k of [-1, 1]) f.torus(0.036, 0.01, TONE.brass, { p: [k * 0.085, 0.19, 0], seg: 7, tseg: 4, ...BRASS });
  }, s);
}

/** A toby jug: the only head in the building that has never come off. */
export function toby(f, x, y, z) {
  f.lathe([[0.055, 0], [0.075, 0.05], [0.07, 0.12], [0.05, 0.15]], SKIN, { p: [x, y, z], seg: 9 });
  f.cyl(0.055, 0.075, 0.035, '#2b2a38', { p: [x, y + 0.16, z], seg: 9 });
  f.cyl(0.035, 0.05, 0.05, '#2b2a38', { p: [x, y + 0.195, z], seg: 8 });
  f.ball(0.016, '#e0705a', { p: [x, y + 0.09, z + 0.074], seg: 5, ink: false });
  for (const s of [-1, 1]) f.ball(0.009, NIGHT, { p: [x + s * 0.028, y + 0.115, z + 0.066], seg: 5, ink: false });
  f.card(0.06, 0.012, '#8a4f20', { p: [x, y + 0.068, z + 0.077] });
}

export function globe(f, x, y, z) {
  f.cyl(0.05, 0.07, 0.03, TONE.woodDark, { p: [x, y + 0.015, z], seg: 8 });
  f.cyl(0.012, 0.012, 0.08, TONE.brass, { p: [x, y + 0.06, z], seg: 5 });
  f.ball(0.115, '#3b7fa4', { p: [x, y + 0.2, z], seg: 11 });
  for (const [a, b, r] of [[0.2, 0.3, 0.05], [-0.5, -0.1, 0.055], [0.7, -0.35, 0.035]]) f.ball(r, '#d9c27a', { p: [x + 0.085 * Math.sin(a), y + 0.2 + 0.09 * b, z + 0.082 * Math.cos(a)], s: [1, 1.1, 0.5], seg: 6, ink: false });
}

export function tankard(f, x, y, z) {
  f.cyl(0.05, 0.062, 0.15, '#7d8894', { p: [x, y + 0.075, z], seg: 9, to: '#dbe3ec' });
  f.torus(0.04, 0.011, '#9aa5b1', { p: [x + 0.068, y + 0.08, z], seg: 7, tseg: 4 });
}

/** The pub cat, asleep where the warm lamp is. Its tail is alive and lives in pub-live.js. */
export function cat(f, x, y, z) {
  const fur = { to: '#f6a848' };
  f.group([x, y, z], [0, 0.25, 0], () => {
    f.ball(0.16, '#d97a24', { p: [0, 0.095, 0], s: [1.5, 0.72, 0.8], seg: 12, ...fur });
    f.ball(0.095, '#d97a24', { p: [-0.21, 0.12, 0.07], s: [1.08, 0.92, 1], seg: 10, ...fur });
    for (const s of [-1, 1]) {
      f.cyl(0.002, 0.036, 0.07, '#d97a24', { p: [-0.215 + s * 0.055, 0.205, 0.06], r: [-0.1, 0, -s * 0.2], seg: 4, ...fur });
      f.box(0.036, 0.007, 0.006, NIGHT, { p: [-0.212 + s * 0.04, 0.13, 0.163], r: [0, s * 0.35, s * 0.15], bevel: 0, ink: false });
    }
    f.ball(0.036, '#fff2dc', { p: [-0.212, 0.095, 0.15], s: [1.3, 0.8, 0.7], seg: 7, ink: false });
    f.ball(0.011, '#d8586a', { p: [-0.212, 0.112, 0.178], seg: 5, ink: false });
    for (const u of [-0.06, 0.04, 0.13]) f.torus(0.118, 0.012, '#a9561a', { p: [u, 0.095, 0], r: [0, HALF_PI, 0], s: [1.05, 0.97, 1], arc: Math.PI, seg: 9, tseg: 4, ink: false });
    f.capsule(0.03, 0.1, '#fff2dc', { p: [-0.1, 0.03, 0.14], r: [0, 0, HALF_PI], seg: 6 });
  });
}
