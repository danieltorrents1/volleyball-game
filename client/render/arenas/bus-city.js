// The West End going past: six lengths of street that take turns to come round again. Each is one mesh, so the whole
// city costs a couple of dozen draw calls and moving it costs six additions.
import { Batch, INK, THREE, blend, seeded, shade } from '../kit.js';
import { Halos, face } from './tube-tools.js';

export const ROAD = -4.2; // height of the tarmac: the buses' roofs are at 0
export const SPEED = 17; // of the low bridge in maps.js, which is bolted to this street
// Length of one block: exactly 8 of them go by between two low bridges, so that a bridge always finds itself in the
// gap between two blocks and never in the middle of somebody's sitting room.
const LONG = (SPEED * 10.5) / 8;
const FIRST = 248; // metres from the middle of the arena to the first bridge at t = 0
const NUDGE = 1.6; // m/s
const KERB = 8.2;
const FRONT = 11; // where the buildings begin, either side of the middle

const AMBER = '#ffb45a';
const BULB = '#ffd98c';
const LIT = ['#ffc15c', '#ffe3a0'];

// Building colours after dark: [foot, top, trimmings].
const TONES = {
  stone: ['#77719c', '#4b4774', '#a9a3cb'],
  brick: ['#84465c', '#4f2d4c', '#c0a3b8'],
  stucco: ['#8f87b0', '#5f5988', '#c3bcd9'],
  ink: ['#4c477a', '#343060', '#827bb0'],
  teal: ['#3f6485', '#2b416a', '#8fb0c9'],
};

/**
 * One side of one block. Everything is given as seen from the street: x runs left to right from 0 to LONG, y up from
 * the road, z out from the fronts of the buildings towards the traffic.
 */
class Side {
  constructor(b, halos, paint, south) {
    this.b = b;
    this.halos = halos;
    this.paint = paint;
    this.k = south ? -1 : 1;
  }

  /** From street terms to the block's own axes. */
  at(x, y, z) {
    return [this.k * (x - LONG / 2), ROAD + y, this.k * (z - FRONT)];
  }

  build(fn) {
    this.b.group(this.at(0, 0, 0), [0, this.k < 0 ? Math.PI : 0, 0], () => fn(this, this.b));
  }

  /** A picture: `turn` 0 faces the street, 1 faces along it to the right, -1 to the left. */
  picture(name, x, y, z, { turn = 0, scale = 1, glow = 1 } = {}) {
    this.paint(name, { p: this.at(x, y, z), r: [0, (this.k < 0 ? Math.PI : 0) + (turn * Math.PI) / 2, 0], glow }, scale);
  }

  lamp(x, y, z, r, color, power, o) {
    this.halos.lamp(this.at(x, y, z), r, color, power, o);
  }

  /** A smear of colour in the wet, reaching out from the kerb. */
  wet(x, wide, color, power = 0.5) {
    this.halos.pool(this.at(x, 0.03, 4.6), [wide, 0, 0], [0, 0, 3.4], color, power);
    this.halos.pool(this.at(x + 0.3, 0.03, 5.4), [wide * 0.4, 0, 0], [0, 0, 4.2], color, power * 0.8);
  }
}

const pane = (b, x0, y0, x1, y1, z, color, o) => face(b, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color, o);

/** A sash window, cut from paper: ink, frame, glass, bars. */
function sash(b, x, y, w, h, z, lit, trim) {
  pane(b, x - w / 2 - 0.14, y - 0.14, x + w / 2 + 0.14, y + h + 0.16, z + 0.02, INK);
  pane(b, x - w / 2 - 0.09, y - 0.09, x + w / 2 + 0.09, y + h + 0.11, z + 0.04, trim);
  if (lit) pane(b, x - w / 2, y, x + w / 2, y + h, z + 0.06, LIT[0], { to: LIT[1], glow: 0.92 });
  else pane(b, x - w / 2, y, x + w / 2, y + h, z + 0.06, '#232650', { to: '#3d4682' });
  pane(b, x - w / 2, y + h * 0.5 - 0.035, x + w / 2, y + h * 0.5 + 0.035, z + 0.08, trim);
  pane(b, x - 0.03, y, x + 0.03, y + h, z + 0.08, trim);
}

/** A row of windows across [x0, x1]. `lit` says which ones have someone up. */
function windows(b, x0, x1, n, y, w, h, z, lit, trim) {
  for (let i = 0; i < n; i++) sash(b, x0 + ((i + 0.5) * (x1 - x0)) / n, y, w, h, z, lit(i), trim);
}

function shop(s, b, x, w, sign, light) {
  pane(b, x + 0.2, 0.5, x + w - 0.2, 2.72, 0.05, light, { to: '#fff0c4', glow: 0.85 });
  for (const k of [0.33, 0.66]) b.box(0.12, 2.3, 0.1, INK, { p: [x + w * k, 1.6, 0.06], bevel: 0, ink: false });
  b.box(w - 0.1, 0.5, 0.16, '#2d2a4c', { p: [x + w / 2, 0.25, 0.06], bevel: 0, ink: false });
  b.box(w, 0.74, 0.3, '#2d2a4c', { p: [x + w / 2, 3.08, 0.14] });
  s.picture(sign, x + w / 2, 3.08, 0.31, { scale: Math.min(1, (w - 0.3) / 5), glow: 0.8 });
  s.lamp(x + w / 2, 1.6, 0.4, 2.6, light, 0.28);
  s.wet(x + w / 2, w * 0.42, light, 0.32);
}

/** A terrace house: shop below, three rows of sashes, a cornice, a mansard and too many chimneys. */
function house(s, b, x, w, tone, { sign, light = '#ffd07a', high = 12.4, lit = [], look = null, roof = true }) {
  const [foot, top, trim] = TONES[tone];
  const mid = x + w / 2;
  b.box(w - 0.04, high, 4, foot, { p: [mid, high / 2, -2], bevel: 0, to: top });
  shop(s, b, x + 0.15, w - 0.3, sign, light);
  const n = Math.max(2, Math.round(w / 2.3));
  // First floor: tall, mostly dark. This is what the fighters stand in front of.
  windows(b, x + 0.3, x + w - 0.3, n, 4.35, 1.02, 2, 0, (i) => lit.includes(i), trim);
  windows(b, x + 0.3, x + w - 0.3, n, 7.4, 0.98, 1.6, 0, (i) => lit.includes(i + 10), trim);
  windows(b, x + 0.3, x + w - 0.3, n, 10.05, 0.9, 1.15, 0, (i) => lit.includes(i + 20), trim);
  if (look) s.picture(look[0], x + 0.3 + ((look[1] + 0.5) * (w - 0.6)) / n, 5.35, 0.1, { scale: 1.02, glow: 0.95 });
  b.box(w, 0.2, 0.26, trim, { p: [mid, 3.82, 0.1], bevel: 0.04 });
  b.box(w - 0.02, 0.14, 0.16, trim, { p: [mid, 6.92, 0.06], bevel: 0.03, ink: false });
  b.box(w + 0.06, 0.34, 0.6, trim, { p: [mid, high - 0.1, 0.16], bevel: 0.08 });
  if (!roof) return;
  const slate = '#3a3766';
  b.slab([[-w / 2, 0], [w / 2, 0], [w / 2 - 0.5, 1.9], [-w / 2 + 0.5, 1.9]], 3, slate, { p: [mid, high, -1.7], to: '#2c2a52' });
  for (let i = 0; i < n - 1; i++) {
    const at = x + ((i + 1) * w) / n;
    b.box(1, 1.3, 0.8, trim, { p: [at, high + 0.75, -0.2], bevel: 0.05 });
    pane(b, at - 0.33, high + 0.35, at + 0.33, high + 1.2, 0.22, lit.includes(i + 30) ? LIT[0] : '#232650', { to: lit.includes(i + 30) ? LIT[1] : '#3d4682', glow: lit.includes(i + 30) ? 0.9 : 0 });
  }
  b.box(1.5, 1.7, 0.7, TONES.brick[0], { p: [x + w - 1, high + 2.3, -2], bevel: 0.03 });
  for (const dx of [-0.45, 0, 0.45]) b.cyl(0.13, 0.17, 0.5, '#c2705a', { p: [x + w - 1 + dx, high + 3.4, -2], seg: 6, ink: false });
}

/** A theatre: canopy with chasing bulbs, columns, the name of the show in lights and two masks on top. */
function theatre(s, b, x, w, show) {
  const [foot, top, trim] = TONES.stucco;
  const mid = x + w / 2;
  const high = 11.6;
  b.box(w - 0.04, high, 4, foot, { p: [mid, high / 2, -2], bevel: 0, to: top });
  pane(b, x + 0.6, 0.2, x + w - 0.6, 3.1, 0.06, '#ff9d5a', { to: '#ffe9b0', glow: 0.9 });
  for (let i = 1; i < 6; i++) b.box(0.14, 3, 0.12, '#5b2f3f', { p: [x + 0.6 + (i * (w - 1.2)) / 6, 1.6, 0.08], bevel: 0, ink: false });
  b.box(w - 0.4, 0.62, 2.5, '#5a2236', { p: [mid, 3.62, 1.15], bevel: 0.08 });
  pane(b, x + 0.3, 3.4, x + w - 0.3, 3.84, 2.43, '#ffcf6a', { glow: 0.9 });
  for (let i = 0; i < 17; i++) s.lamp(x + 0.5 + (i * (w - 1)) / 16, 3.62, 2.5, 0.34, BULB, 1, { beat: ((i % 3) + 0.5) / 3 });
  const n = 4;
  for (let i = 0; i <= n; i++) b.cyl(0.25, 0.3, 3.2, trim, { p: [x + 0.9 + (i * (w - 1.8)) / n, 5.75, 0.26], seg: 8, to: shade(trim, 0.8) });
  for (let i = 0; i < n; i++) {
    const at = x + 0.9 + ((i + 0.5) * (w - 1.8)) / n;
    pane(b, at - 0.62, 4.5, at + 0.62, 6.9, 0.03, INK);
    pane(b, at - 0.52, 4.6, at + 0.52, 6.8, 0.05, '#c4566e', { to: '#7a3560', glow: 0.35 });
    pane(b, at - 0.03, 4.6, at + 0.03, 6.8, 0.07, INK);
  }
  b.box(w, 0.4, 0.8, trim, { p: [mid, 7.45, 0.3], bevel: 0.08 });
  b.box(5.9, 1.95, 0.34, '#2a1a34', { p: [mid, 8.85, 0.42], bevel: 0.08 });
  s.picture(show, mid, 8.85, 0.61, { scale: 1.04, glow: 1 });
  s.lamp(mid - 1.6, 8.85, 0.9, 2.6, '#ffc46a', 0.3);
  s.lamp(mid + 1.6, 8.85, 0.9, 2.6, '#ffc46a', 0.3);
  b.box(w + 0.1, 0.36, 0.7, trim, { p: [mid, high - 0.1, 0.2], bevel: 0.08 });
  b.slab([[-w * 0.36, 0], [w * 0.36, 0], [0, 2]], 0.7, trim, { p: [mid, high + 0.06, -0.1], to: shade(trim, 0.86) });
  for (const dx of [-0.42, 0.42]) {
    b.ball(0.42, dx < 0 ? '#ffcf5a' : '#9fd4ff', { p: [mid + dx, high + 0.72, 0.28], s: [0.9, 1.15, 0.4], seg: 10, glow: 0.5 });
    for (const e of [-0.13, 0.13]) b.ball(0.07, INK, { p: [mid + dx + e, high + 0.84, 0.44], seg: 6, ink: false });
    b.torus(0.17, 0.035, INK, { p: [mid + dx, high + 0.62 - (dx < 0 ? 0 : 0.16), 0.42], arc: Math.PI, r: [0, 0, dx < 0 ? Math.PI : 0], seg: 8, tseg: 4, ink: false });
  }
  s.wet(mid, w * 0.45, '#ffb45a', 0.5);
}

/** A corner that has sold every inch of itself. */
function screens(s, b) {
  const [foot, top, trim] = TONES.ink;
  const w = LONG - 0.6;
  b.box(w, 12.6, 4, foot, { p: [LONG / 2, 6.3, -2], bevel: 0, to: top });
  b.box(w + 0.2, 0.4, 0.8, trim, { p: [LONG / 2, 12.5, 0.2], bevel: 0.08 });
  b.box(w, 0.5, 0.7, trim, { p: [LONG / 2, 5.55, 0.2], bevel: 0.08 });
  shop(s, b, 0.6, 6.6, 'sweets', '#ff8cc0');
  shop(s, b, 7.6, 6.6, 'tat', '#ffd07a');
  shop(s, b, 14.6, 6.6, 'chips', '#8fd0ff');
  windows(b, 0.8, w - 0.2, 9, 3.95, 0.9, 1.25, 0, (i) => i % 4 === 1, trim);
  const board = (name, x, y, scale, wide, tall, color) => {
    b.box(wide + 0.3, tall + 0.3, 0.3, '#1b1830', { p: [x, y, 0.2], bevel: 0.05 });
    s.picture(name, x, y, 0.37, { scale });
    s.lamp(x, y, 0.8, wide * 0.72, color, 0.34, { wide: 1.2 });
    s.wet(x, wide * 0.45, color, 0.62);
  };
  board('cuppa', 4.1, 8.4, 1.45, 6.1, 3.8, '#ff5fa2');
  board('oi', 10.8, 8.4, 1.5, 5.4, 3.3, '#ffcf33');
  board('radio', 17.4, 8.4, 1.42, 6, 3.55, '#7a7cff');
}

/** A garden square: railings, trees and somebody else's houses a long way back. */
function garden(s, b) {
  pane(b, 0, 0, LONG, 11, -9, '#39366a', { to: '#2f2c5c' });
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < 3; k++) {
      const lit = (i * 5 + k * 3) % 7 < 2;
      pane(b, 1 + i * 2.35, 2.6 + k * 2.8, 2 + i * 2.35, 4.4 + k * 2.8, -8.95, lit ? '#d99a5a' : '#2a2856', { glow: lit ? 0.7 : 0 });
    }
  }
  face(b, [[0, 0.16, 0], [LONG, 0.16, 0], [LONG, 0.16, -9], [0, 0.16, -9]], '#2c4a56', { to: '#27355a' });
  b.box(LONG, 0.5, 0.3, TONES.stone[2], { p: [LONG / 2, 0.25, -0.1], bevel: 0.04 });
  b.box(LONG, 0.07, 0.07, INK, { p: [LONG / 2, 1.75, -0.1], bevel: 0, ink: false });
  for (let i = 0; i < 44; i++) b.box(0.05, 1.5, 0.05, INK, { p: [0.25 + i * 0.5, 1.2, -0.1], bevel: 0, ink: false });
  for (const [x, z, r] of [[3.4, -2.4, 1.5], [8.6, -3.8, 1.8], [18.2, -2.6, 1.6]]) tree(s, b, x, z, r);
  // A great man on a great plinth, being used as he was meant to be.
  b.box(1.9, 3.4, 1.9, TONES.stone[2], { p: [13.4, 1.9, -2.8], bevel: 0.1, to: TONES.stone[0] });
  b.box(2.3, 0.3, 2.3, TONES.stone[2], { p: [13.4, 3.6, -2.8], bevel: 0.06 });
  b.cyl(0.35, 0.5, 1.7, '#4f8a80', { p: [13.4, 4.6, -2.8], seg: 8, to: '#6fb0a0' });
  b.ball(0.3, '#6fb0a0', { p: [13.4, 5.75, -2.8], seg: 8 });
  b.cyl(0.24, 0.24, 0.42, '#4f8a80', { p: [13.4, 6.12, -2.8], seg: 8 });
  b.cyl(0.42, 0.42, 0.06, '#4f8a80', { p: [13.4, 5.94, -2.8], seg: 10 });
  b.capsule(0.09, 0.8, '#6fb0a0', { p: [13.85, 5.6, -2.5], r: [0.5, 0, -0.9], seg: 6 });
  b.ball(0.16, '#b9c0d4', { p: [13.4, 6.46, -2.8], s: [0.8, 0.9, 1.3], seg: 8 });
  b.ball(0.09, '#8f99b5', { p: [13.4, 6.62, -2.62], seg: 6 });
}

/** A London plane, strung with fairy lights by the council and never taken down. */
function tree(s, b, x, z, r) {
  b.cyl(0.13, 0.24, 3.4, '#4d4470', { p: [x, 1.7, z], seg: 7, to: '#5f5480' });
  const leaf = '#2f5566';
  for (const [dx, dy, dz, k] of [[0, 1.2, 0, 1], [-0.75, 0.5, 0.2, 0.72], [0.8, 0.55, -0.15, 0.76]]) {
    b.ball(r * k, blend(leaf, '#4b8a7e', 0.2 * k), { p: [x + dx * r * 0.8, 3.2 + dy * r * 0.8, z + dz * r], s: [1, 0.86, 1], seg: 8, flat: true, to: '#4f8a86' });
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const h = 2.6 + (i / 11) * r * 1.6;
    s.lamp(x + Math.cos(a) * r * 1.05, h, z + Math.sin(a) * r * 1.05, 0.2, i % 2 ? '#ffd98c' : '#ff9ec4', 0.95);
  }
}

function lampPost(s, b, x) {
  const z = FRONT - KERB - 0.35;
  const iron = '#25304a';
  b.cyl(0.055, 0.1, 6.9, iron, { p: [x, 3.45, z], seg: 6, to: '#3b4a6e' });
  b.cyl(0.13, 0.19, 0.9, iron, { p: [x, 0.45, z], seg: 6 });
  b.pipe([[x, 6.7, z], [x, 7.35, z + 0.12], [x, 7.6, z + 0.5], [x, 7.42, z + 0.86]], 0.05, iron, { seg: 9, sides: 5 });
  b.cyl(0.1, 0.27, 0.26, iron, { p: [x, 7.3, z + 0.9], seg: 8 });
  b.ball(0.19, '#fff0c4', { p: [x, 7.13, z + 0.9], seg: 8, glow: 1.4, ink: false });
  s.lamp(x, 7.1, z + 0.9, 1.7, AMBER, 0.75);
  s.halos.pool(s.at(x, 0.03, z + 2.2), [1.6, 0, 0], [0, 0, 3.6], AMBER, 0.5);
}

/** Something the size of a wardrobe, painted red, that smells. */
function phoneBox(s, b, x) {
  const z = FRONT - KERB - 1.2;
  b.box(0.95, 2.35, 0.95, '#c92f33', { p: [x, 1.3, z], bevel: 0.05 });
  b.dome(0.5, '#c92f33', { p: [x, 2.44, z], s: [0.96, 0.32, 0.96], seg: 10 });
  for (const [dx, dz, turn] of [[0, 0.49, 0], [0.49, 0, 1], [-0.49, 0, -1]]) {
    b.group([x + dx, 0, z + dz], [0, (turn * Math.PI) / 2, 0], () => {
      pane(b, -0.32, 0.5, 0.32, 2.05, 0, '#ffd98c', { to: '#fff4d0', glow: 0.95 });
      for (const k of [0.88, 1.27, 1.66]) pane(b, -0.32, k - 0.025, 0.32, k + 0.025, 0.02, '#a82428');
      for (const k of [-0.11, 0.11]) pane(b, k - 0.02, 0.5, k + 0.02, 2.05, 0.02, '#a82428');
    });
  }
  s.lamp(x, 1.4, z + 0.4, 1.3, '#ffd98c', 0.35);
}

/** A sign that sticks out over the pavement, so it can be read from along the street. */
function hanging(s, b, name, x, y, wide, tall, scale, color) {
  const z = 0.35 + wide / 2;
  b.box(0.24, tall + 0.24, wide + 0.24, '#1b1830', { p: [x, y, z], bevel: 0.05 });
  for (const k of [1, -1]) s.picture(name, x + k * 0.135, y, z, { turn: k, scale });
  for (const dy of [tall * 0.36, -tall * 0.36]) b.box(0.08, 0.08, 0.5, INK, { p: [x, y + dy, 0.2], bevel: 0, ink: false });
  s.lamp(x, y, z, Math.max(wide, tall) * 0.78, color, 0.42);
  s.wet(x, wide * 0.5, color, 0.6);
}

// ------------------------------------------------------------------------------------------------
// The road

/** Tarmac, kerbs, pavements and paint for one block. */
function roadway(b) {
  const strips = [
    [-FRONT, -KERB, 0.15, '#565180', '#69639a'],
    [-KERB, -5.8, 0, '#3a386a', '#302f59'],
    [-5.8, 0, 0, '#302f59', '#272748'],
    [0, 5.8, 0, '#272748', '#302f59'],
    [5.8, KERB, 0, '#302f59', '#3a386a'],
    [KERB, FRONT, 0.15, '#69639a', '#565180'],
  ];
  const h = LONG / 2;
  for (const [z0, z1, y, from, to] of strips) face(b, [[h, ROAD + y, z0], [-h, ROAD + y, z0], [-h, ROAD + y, z1], [h, ROAD + y, z1]], from, { to });
  const paint = (x, z, l, w, color) => face(b, [[x - l / 2, ROAD + 0.02, z + w / 2], [x + l / 2, ROAD + 0.02, z + w / 2], [x + l / 2, ROAD + 0.02, z - w / 2], [x - l / 2, ROAD + 0.02, z - w / 2]], color);
  for (const s of [1, -1]) {
    b.box(LONG, 0.17, 0.26, '#a29cc4', { p: [0, ROAD + 0.08, s * KERB], bevel: 0, ink: false });
    for (let i = 0; i < 4; i++) {
      paint(-h + 1.6 + i * 5.5, s * 1.65, 3.1, 0.13, '#e6e8fa');
      paint(-h + 4.3 + i * 5.5, s * 4.98, 3.1, 0.13, '#c3c6e6');
    }
    for (const z of [7.72, 7.94]) paint(0, s * z, LONG, 0.09, '#e0a93c');
  }
  return paint;
}

/** A zebra crossing with its two winking beacons. Nobody is going to stop. */
function zebra(b, sides, paint) {
  for (let i = 0; i < 11; i++) paint(0, -7.3 + i * 1.46, 3, 0.74, '#e6e8fa');
  for (const s of sides) {
    s.build(() => {
      const z = FRONT - KERB - 0.4;
      for (let i = 0; i < 6; i++) b.cyl(0.055, 0.055, 0.4, i % 2 ? '#1b1830' : '#f4f2ff', { p: [LONG / 2 + 2.1, 0.35 + i * 0.4, z], seg: 6 });
      b.ball(0.24, '#ffa032', { p: [LONG / 2 + 2.1, 2.75, z], seg: 10, glow: 1.2 });
      s.lamp(LONG / 2 + 2.1, 2.75, z, 1.5, '#ff9a2e', 1, { beat: s.k > 0 ? 0.25 : 0.75 });
    });
  }
}

// ------------------------------------------------------------------------------------------------
// Lights across the street

const MOTIFS = {
  crown: [[[-1, 0], [1, 0]], [[-1, 0], [-1.15, 1.15], [-0.55, 0.55], [0, 1.35], [0.55, 0.55], [1.15, 1.15], [1, 0]]],
  teapot: [[[-0.8, 0], [0.8, 0], [1.05, 0.5], [0.8, 1], [-0.8, 1], [-1.05, 0.5], [-0.8, 0]], [[1, 0.35], [1.35, 0.5], [1.7, 1.05]], [[-0.95, 0.85], [-1.5, 0.9], [-1.5, 0.3], [-0.95, 0.25]], [[-0.35, 1.02], [0, 1.25], [0.35, 1.02]]],
  umbrella: [[[-1.3, 0.55], [-0.9, 1.1], [0, 1.4], [0.9, 1.1], [1.3, 0.55]], [[-1.3, 0.55], [-0.87, 0.75], [-0.43, 0.55], [0, 0.75], [0.43, 0.55], [0.87, 0.75], [1.3, 0.55]], [[0, 0.75], [0, -0.2], [0.18, -0.4], [0.38, -0.2]]],
  bowler: [[[-1.35, 0.25], [-1.1, 0], [1.1, 0], [1.35, 0.25]], [[-0.85, 0.05], [-0.85, 0.7], [-0.45, 1.15], [0.45, 1.15], [0.85, 0.7], [0.85, 0.05]]],
};

/** Christmas lights that nobody has the heart to take down, strung across the street at block position x. */
function festoon(b, halos, x, motif, color) {
  const y = ROAD + 10.4;
  const sag = (z) => y - 1.1 * (1 - (z / FRONT) ** 2);
  const wire = [];
  for (let i = 0; i <= 8; i++) wire.push([x, sag(-FRONT + (i * FRONT) / 4), -FRONT + (i * FRONT) / 4]);
  b.pipe(wire, 0.02, '#4a4674', { seg: 12, sides: 4, ink: false });
  for (let i = 1; i < 18; i++) {
    const z = -FRONT + (i * FRONT) / 9;
    if (Math.abs(z) < 2) continue;
    halos.lamp([x, sag(z) - 0.12, z], 0.3, i % 3 ? BULB : color, 1.1);
  }
  b.group([x, sag(0) - 1.5, 0], [0, Math.PI / 2, 0], () => {
    for (const line of MOTIFS[motif]) b.pipe(line.map(([u, v]) => [u, v, 0]), 0.045, color, { seg: line.length * 3, sides: 5, tension: 0.2, glow: 1.5, ink: false });
  });
  halos.lamp([x, sag(0) - 0.9, 0], 2.1, color, 0.42);
}

// ------------------------------------------------------------------------------------------------

/** What stands along each block: north side, south side, and what hangs between them. */
const BLOCKS = [
  {
    north: (s, b) => {
      theatre(s, b, 0.3, 11.2, 'mizzle');
      house(s, b, 11.7, 10, 'brick', { sign: 'tat', lit: [1, 12, 20, 31], look: ['catInWindow', 3] });
      phoneBox(s, b, 13.2);
    },
    south: (s, b) => {
      house(s, b, 0.2, 7.4, 'stucco', { sign: 'kebabylon', light: '#ffa95a', lit: [0, 11], look: ['danceInWindow', 2] });
      house(s, b, 7.7, 7.2, 'ink', { sign: 'pies', light: '#d79cff', high: 13.4, lit: [12, 21] });
      house(s, b, 15, 6.8, 'brick', { sign: 'bap', lit: [1, 10, 30] });
      hanging(s, b, 'nowt', 7.6, 7.7, 2.4, 3.6, 1, '#35d5dc');
    },
    over: ['crown', '#ffd24a'],
  },
  {
    north: (s, b) => screens(s, b),
    south: (s, b) => {
      house(s, b, 0.2, 10.4, 'teal', { sign: 'chips', light: '#8fd0ff', lit: [2, 13, 20], look: ['lampInWindow', 0] });
      house(s, b, 10.8, 11, 'stone', { sign: 'sweets', light: '#ff9ccc', high: 11.6, lit: [1, 14, 22, 32] });
      hanging(s, b, 'oi', 10.7, 7.6, 2.5, 1.55, 0.7, '#ffcf33');
      phoneBox(s, b, 3.2);
    },
    over: ['teapot', '#ff8fc4'],
  },
  {
    north: (s, b) => garden(s, b),
    south: (s, b) => {
      house(s, b, 0.2, 10, 'brick', { sign: 'pies', light: '#d79cff', lit: [0, 12, 21], look: ['kingInWindow', 2] });
      theatre(s, b, 10.5, 11.2, 'hamlet');
    },
    over: ['umbrella', '#7fe3ff'],
  },
  {
    north: (s, b) => {
      house(s, b, 0.2, 7.2, 'ink', { sign: 'bap', lit: [1, 11], high: 13 });
      house(s, b, 7.6, 7, 'stucco', { sign: 'sweets', light: '#ff9ccc', lit: [10, 21], look: ['danceInWindow', 1] });
      house(s, b, 14.8, 7, 'teal', { sign: 'kebabylon', light: '#ffa95a', lit: [2, 12, 30] });
      hanging(s, b, 'radio', 7.4, 7.9, 2.4, 1.45, 0.57, '#ff9d3c');
      hanging(s, b, 'cuppa', 14.7, 7.4, 2.4, 1.5, 0.57, '#ff5fa2');
    },
    south: (s, b) => {
      house(s, b, 0.2, 10.6, 'stone', { sign: 'tat', lit: [3, 11, 22], look: ['catInWindow', 1] });
      house(s, b, 11, 10.8, 'ink', { sign: 'chips', light: '#8fd0ff', lit: [0, 13, 20, 31], high: 13.2 });
      hanging(s, b, 'nowt', 10.9, 7.7, 2.4, 3.6, 1, '#35d5dc');
    },
    over: ['bowler', '#ffd24a'],
    zebra: true,
  },
  {
    north: (s, b) => {
      house(s, b, 0.2, 10.2, 'stone', { sign: 'chips', light: '#8fd0ff', lit: [1, 13, 21], look: ['lampInWindow', 2] });
      house(s, b, 10.7, 11, 'brick', { sign: 'kebabylon', light: '#ffa95a', lit: [0, 12, 23, 32], high: 13 });
      hanging(s, b, 'nowt', 10.5, 7.7, 2.4, 3.6, 1, '#35d5dc');
      phoneBox(s, b, 18.8);
    },
    south: (s, b) => {
      theatre(s, b, 0.3, 11.2, 'mouseflap');
      house(s, b, 11.8, 10, 'teal', { sign: 'bap', lit: [2, 11, 20], look: ['catInWindow', 0] });
    },
    over: ['crown', '#ff8fc4'],
  },
  {
    north: (s, b) => {
      house(s, b, 0.2, 6.8, 'teal', { sign: 'pies', light: '#d79cff', lit: [0, 12] });
      house(s, b, 7.1, 7.6, 'stone', { sign: 'bap', high: 13.2, lit: [11, 20], look: ['kingInWindow', 0] });
      house(s, b, 14.8, 7, 'brick', { sign: 'chips', light: '#8fd0ff', lit: [1, 10, 31] });
      hanging(s, b, 'oi', 7, 7.6, 2.5, 1.55, 0.7, '#ffcf33');
    },
    south: (s, b) => {
      house(s, b, 0.2, 7, 'ink', { sign: 'sweets', light: '#ff9ccc', lit: [1, 12] });
      house(s, b, 7.4, 7.2, 'stucco', { sign: 'tat', lit: [0, 11, 22], high: 11.4, look: ['danceInWindow', 2] });
      house(s, b, 14.8, 7, 'teal', { sign: 'pies', light: '#d79cff', lit: [2, 10] });
      hanging(s, b, 'cuppa', 7.3, 7.4, 2.4, 1.5, 0.57, '#ff5fa2');
      hanging(s, b, 'radio', 14.7, 8, 2.4, 1.45, 0.57, '#ff9d3c');
    },
    over: ['teapot', '#7fe3ff'],
  },
];

export class City {
  /** `paint(name, place, scale)` puts a picture on the sheet; `cut()` turns those placed so far into a mesh. */
  constructor(kit, paint, cut, glow) {
    this.group = new THREE.Group();
    const rnd = seeded(5);
    this.blocks = BLOCKS.map((plan, i) => {
      const b = new Batch();
      const halos = new Halos();
      const sides = [new Side(b, halos, paint, false), new Side(b, halos, paint, true)];
      const stripe = roadway(b);
      sides[0].build(plan.north);
      sides[1].build(plan.south);
      for (const s of sides) {
        s.build(() => {
          for (const x of [2.4, 13.4]) lampPost(s, b, x + rnd() * 0.6);
          if (!(plan.north.length && i === 2 && s.k > 0)) tree(s, b, 8 + rnd() * 1.4, FRONT - KERB - 1.4, 0.95);
        });
      }
      if (plan.zebra) zebra(b, sides, stripe);
      festoon(b, halos, 5.5, ...plan.over);
      const block = new THREE.Group();
      const mesh = kit.mesh(b, { ink: 0.03, cast: false, receive: false });
      block.add(mesh, cut(), halos.mesh(glow));
      this.group.add(block);
      return block;
    });
    this.long = LONG * BLOCKS.length;
    this.way = 0;
    this.place();
  }

  /** Puts every block where it belongs after `way` metres. A block that comes round again has changed sides. */
  place() {
    this.blocks.forEach((block, i) => {
      const along = i * LONG - this.way;
      const laps = Math.floor((along + this.long / 2) / this.long);
      block.position.x = along - laps * this.long;
      block.rotation.y = laps % 2 ? Math.PI : 0;
    });
  }

  /** The round clock jumps about between rounds: the street catches up with it too gently for anyone to notice. */
  drive(t, dt) {
    let off = SPEED * t + LONG / 2 - FIRST - this.way;
    off -= Math.round(off / LONG) * LONG;
    const most = NUDGE * dt;
    this.way = (this.way + SPEED * dt + Math.min(most, Math.max(-most, off))) % (this.long * 2);
    this.place();
  }
}
