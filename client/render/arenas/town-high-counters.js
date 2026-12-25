// Camlock High Street, the six shops that are open to the street: a lit room 1.95 m deep behind a counter one metre high,
// full of what is sold there. Whoever keeps the shop stands behind the counter and is drawn by somebody else, so the middle
// of the room stays free. Frame as in town-high-house.js: x along the front, z out towards the street.
import { shade } from '../kit.js';
import { KERB, recess } from './town-high-house.js';
import { bead, lampshade } from './town-high-shapes.js';

const HALF_PI = Math.PI / 2;
const TOP = KERB + 1; // of the counter
export const DEEP = 1.95;
const LIT = { bevel: 0, glow: 0.2 };
const STEEL = '#b9bfc6';

/** A row of n things along the counter: draw(x, i). */
const row = (from, to, n, draw) => { for (let i = 0; i < n; i++) draw(from + ((to - from) * (i + 0.5)) / n, i); };

/** The counter itself: a front, a top that hangs over a little, a foot in the dark. */
function counter(f, w, front, top, { mat = 'wood', topMat = 'wood', panels = 0, line = null } = {}) {
  f.box(w, 0.9, 0.36, front, { p: [w / 2, KERB + 0.5, -0.24], bevel: 0, mat, glow: 0.05, to: shade(front, 1.08) });
  f.box(w, 0.1, 0.3, '#17181a', { p: [w / 2, KERB + 0.05, -0.27], bevel: 0 });
  f.box(w, 0.06, 0.46, top, { p: [w / 2, TOP - 0.03, -0.23], bevel: 0.012, mat: topMat, glow: 0.12 });
  for (let i = 0; i < panels; i++) f.box(w / panels - 0.16, 0.56, 0.03, shade(front, 1.16), { p: [((i + 0.5) * w) / panels, KERB + 0.52, -0.055], bevel: 0.01, mat });
  if (line) f.box(w, 0.05, 0.02, line, { p: [w / 2, KERB + 0.86, -0.05], bevel: 0, glow: 0.5 });
}

function bottle(f, x, z, h, color, cap = '#f4f1e8') {
  f.cyl(0.028, 0.034, h, color, { p: [x, TOP + h / 2, z], seg: 7, mat: 'plastic', glow: 0.15 });
  f.cyl(0.008, 0.02, 0.05, cap, { p: [x, TOP + h + 0.025, z], seg: 6, glow: 0.15 });
}

/** Lamps in their shades, hanging over a counter. */
function shades(f, xs, color, y = 2.2, z = -0.5) {
  for (const x of xs) {
    lampshade(f, 0.05, 0.17, 0.16, color, { p: [x, y, z], mat: 'paint', glow: 0.2 });
    f.cyl(0.006, 0.006, 2.56 - y, '#1a1a1a', { p: [x, (y + 2.56) / 2, z], seg: 3 });
    bead(f, 0.07, '#fff0c4', { p: [x, y - 0.06, z], glow: 1.6 });
  }
}

/** Meat on a spit in front of its fire: the small one, for eating. */
function spit(f, x, z) {
  f.box(0.5, 1.0, 0.12, '#3a3c40', { p: [x, TOP + 0.52, z - 0.26], bevel: 0, mat: 'metal' });
  for (let i = 0; i < 4; i++) f.box(0.36, 0.13, 0.02, i % 2 ? '#ff8a34' : '#ff6a20', { p: [x, TOP + 0.2 + i * 0.21, z - 0.19], bevel: 0, glow: 1.3 });
  f.lathe([[0.03, 0.08], [0.09, 0.1], [0.12, 0.3], [0.16, 0.55], [0.19, 0.78], [0.17, 0.86], [0.03, 0.88]], '#a05a2c', { p: [x, TOP, z], seg: 9, mat: 'leather', glow: 0.22, to: '#8a4524' });
  f.cyl(0.012, 0.012, 1.1, STEEL, { p: [x, TOP + 0.55, z], seg: 5, mat: 'metal' });
  f.cyl(0.22, 0.24, 0.05, STEEL, { p: [x, TOP + 0.03, z], seg: 10, mat: 'metal' });
}

const SHOPS = {
  doner(f, w, more, base) {
    counter(base, w, '#8a2025', STEEL, { mat: 'paint', topMat: 'metal', panels: 4, line: '#f6cf73' });
    spit(f, 0.55, -1.05);
    spit(f, 1.2, -1.15);
    // Salad, under the only clean thing in the shop, the glass.
    const greens = ['#5f8a34', '#c23a2c', '#e8e0c8', '#8a4a7a', '#d9a43a', '#6f9a3c'];
    f.box(1.9, 0.12, 0.34, '#8f969f', { p: [w - 1.25, TOP + 0.06, -0.24], bevel: 0, mat: 'metal' });
    row(w - 2.18, w - 0.32, 6, (x, i) => { f.box(0.25, 0.05, 0.26, greens[i], { p: [x, TOP + 0.13, -0.24], ...LIT, mat: 'foliage' }); if (more) bead(f, 0.11, shade(greens[i], 1.12), { p: [x, TOP + 0.13, -0.24], fine: 1, s: [1.1, 0.7, 1.1], mat: 'foliage', glow: 0.2 }); });
    f.box(1.9, 0.03, 0.3, '#ffe9b8', { p: [w - 1.25, TOP + 0.52, -0.24], bevel: 0, glow: 0.7 });
    for (const x of [w - 2.18, w - 0.32]) f.box(0.02, 0.42, 0.3, STEEL, { p: [x, TOP + 0.3, -0.24], bevel: 0, mat: 'metal' });
    row(0.18, 0.72, 4, (x, i) => bottle(f, x, -0.2, 0.2, i % 2 ? '#c3272c' : '#efe9da', i % 2 ? '#7a1218' : '#b9b4a6'));
    for (let i = 0; i < 5; i++) f.box(0.24, 0.05, 0.22, i % 2 ? '#f4f1e8' : '#e9e2d2', { p: [1.02, TOP + 0.03 + i * 0.052, -0.24], r: [0, i * 0.07, 0], ...LIT });
    shades(f, [0.9, w / 2, w - 0.9], '#a3262b', 2.24);
  },
  cafe(f, w, more, base) {
    counter(base, w, '#256f96', '#8a5a34', { mat: 'wood', panels: 5, line: '#f0c25a' });
    // Sambuus, piled up while they are hot.
    f.cyl(0.24, 0.2, 0.03, '#f4f1e8', { p: [0.55, TOP + 0.015, -0.24], seg: 12, glow: 0.2 });
    for (let k = 0; k < 9; k++) { const r = k < 5 ? 0.13 : k < 8 ? 0.07 : 0; const a = k * 1.26; f.cyl(0.012, 0.08, 0.12, k % 2 ? '#c98a3c' : '#b87830', { p: [0.55 + Math.cos(a) * r, TOP + 0.08 + (k < 5 ? 0 : k < 8 ? 0.08 : 0.16), -0.24 + Math.sin(a) * r], r: [0.3 * Math.sin(a), 0, -0.3 * Math.cos(a)], seg: 3, glow: 0.22 }); }
    // Shaah in glasses, lined up for people who only came in to say hello.
    f.box(0.72, 0.02, 0.3, '#c9ccd2', { p: [1.3, TOP + 0.012, -0.22], bevel: 0, mat: 'metal' });
    for (let k = 0; k < 8; k++) f.cyl(0.036, 0.028, 0.1, '#c98a50', { p: [1.03 + (k % 4) * 0.18, TOP + 0.07, -0.29 + (k >> 2) * 0.14], seg: 7, glow: 0.35, to: '#e9c89a' });
    // The pots everything comes from.
    const pot = (x, z, r, h, color) => { f.cyl(r, r * 0.94, h, color, { p: [x, TOP + h / 2, z], seg: 12, mat: 'metal', glow: 0.1 }); f.cyl(r * 0.2, r * 1.04, 0.05, color, { p: [x, TOP + h + 0.025, z], seg: 12, mat: 'metal', glow: 0.1 }); bead(f, 0.03, '#2a2c33', { p: [x, TOP + h + 0.07, z] }); };
    pot(w - 1.7, -0.24, 0.2, 0.26, '#c9ccd2');
    pot(w - 1.2, -0.26, 0.17, 0.2, '#b8563a');
    f.lathe([[0.02, 0], [0.12, 0.01], [0.15, 0.1], [0.12, 0.2], [0.06, 0.24], [0.02, 0.28]], '#d9b25a', { p: [w - 0.72, TOP, -0.24], seg: 10, mat: 'metal', glow: 0.15 });
    f.pipe([[w - 0.6, TOP + 0.07, -0.24], [w - 0.5, TOP + 0.12, -0.24], [w - 0.46, TOP + 0.22, -0.24]], 0.02, '#d9b25a', { seg: 4, sides: 5, mat: 'metal' });
    for (let i = 0; i < 6; i++) f.cyl(0.13, 0.09, 0.02, i % 3 ? '#f4f1e8' : '#6fb2cf', { p: [2.02, TOP + 0.012 + i * 0.022, -0.26], seg: 10, glow: 0.2 });
    if (more) for (const [x, z, t] of [[0.42, -1.45, '#c3472f'], [w - 0.42, -1.45, '#2f7a5a']]) { f.cyl(0.17, 0.17, 0.72, '#7a5634', { p: [x, KERB + 0.36, z], seg: 10, mat: 'wood', glow: 0.12 }); f.box(0.36, 0.5, 0.26, t, { p: [x, KERB + 0.97, z], ...LIT, mat: 'cloth' }); } // sacks of rice
    shades(f, [0.8, w / 2, w - 0.8], '#e9b13f', 2.18);
  },
  tools(f, w, more, base) {
    counter(base, w, '#4a6a4f', '#9a6c3a', { mat: 'wood', panels: 4 });
    // The till she trusts, because it cannot talk.
    f.box(0.42, 0.24, 0.32, '#7a3a2c', { p: [w - 0.75, TOP + 0.12, -0.24], bevel: 0.02, mat: 'metal', glow: 0.12 });
    f.box(0.36, 0.2, 0.05, '#d9b25a', { p: [w - 0.75, TOP + 0.33, -0.32], bevel: 0.01, mat: 'metal', glow: 0.2 });
    for (let i = 0; i < 8; i++) f.cyl(0.016, 0.016, 0.03, i % 3 ? '#f4f1e8' : '#d8232a', { p: [w - 0.89 + (i % 4) * 0.09, TOP + 0.26 - (i >> 2) * 0.05, -0.11 + (i >> 2) * 0.03], r: [0.6, 0, 0], seg: 5, glow: 0.3 });
    // A vice, tins, jars of screws that fit nothing.
    f.box(0.14, 0.12, 0.24, '#2f5d8a', { p: [0.42, TOP + 0.06, -0.24], bevel: 0.01, mat: 'metal' });
    f.box(0.2, 0.1, 0.07, '#2f5d8a', { p: [0.42, TOP + 0.17, -0.2], bevel: 0.01, mat: 'metal' });
    f.box(0.2, 0.1, 0.07, '#2f5d8a', { p: [0.42, TOP + 0.17, -0.32], bevel: 0.01, mat: 'metal' });
    f.cyl(0.012, 0.012, 0.3, STEEL, { p: [0.42, TOP + 0.1, -0.06], r: [0, 0, HALF_PI], seg: 5, mat: 'metal' });
    row(0.78, 1.5, 4, (x, i) => { f.cyl(0.08, 0.08, 0.18, ['#c3272c', '#24508c', '#f0c25a', '#e8dcc4'][i], { p: [x, TOP + 0.09, -0.28], seg: 9, mat: 'paint', glow: 0.18 }); f.cyl(0.085, 0.085, 0.02, STEEL, { p: [x, TOP + 0.19, -0.28], seg: 9, mat: 'metal' }); });
    // From the ceiling: everything that does not fit on the wall.
    const hang = (x, z, l, draw) => { f.cyl(0.005, 0.005, l, '#2a2018', { p: [x, 2.54 - l / 2, z], seg: 3 }); f.group([x, 2.54 - l, z], null, draw); };
    const bucket = (t) => () => { f.cyl(0.14, 0.1, 0.24, t, { p: [0, -0.24, 0], seg: 9, mat: 'metal', glow: 0.14 }); f.torus(0.13, 0.008, STEEL, { p: [0, -0.12, 0], seg: 8, tseg: 3, arc: Math.PI }); };
    row(0.5, w - 0.5, 5, (x, i) => { if (i !== 2) hang(x, -0.62 - (i % 2) * 0.3, 0.14, bucket(['#8f969f', '#c3472f', '#000000', '#e0b03f', '#4a7a8a'][i])); });
    // Handles in a tub at both sides: spades, brooms, a railing with a point.
    for (const s of [0, 1]) {
      const x = s ? w - 0.34 : 0.34;
      f.cyl(0.2, 0.17, 0.5, '#5a4a3a', { p: [x, KERB + 0.25, -1.1], seg: 9, mat: 'wood' });
      if (more) for (let i = 0; i < 5; i++) f.cyl(0.018, 0.018, 1.5, i % 2 ? '#b07a44' : '#8a5a34', { p: [x + (i - 2) * 0.055, KERB + 1.05, -1.1 + ((i * 3) % 4) * 0.05], r: [0.05 * (i - 2), 0, -0.07 * (i - 2)], seg: 5, mat: 'wood', glow: 0.14 });
    }
    shades(f, [w * 0.28, w * 0.72], '#2f5d46', 2.2, -0.36);
  },
  norf(f, w, more, base) {
    counter(base, w, '#2a2f38', '#d9e4e6', { mat: 'concrete', topMat: 'plastic', line: '#8fe0c8' });
    // Three dummies that never feel the cold.
    const dummy = (x, z, color, k = 1) => f.group([x, KERB, z], null, () => {
      f.cyl(0.05, 0.05, 0.9, '#3a3e46', { p: [0, 0.45, 0], seg: 6 });
      f.cyl(0.2, 0.22, 0.04, '#3a3e46', { p: [0, 0.02, 0], seg: 10 });
      for (let i = 0; i < 5; i++) f.torus(0.15, 0.085, i % 2 ? shade(color, 0.86) : color, { p: [0, 0.92 + i * 0.125, 0], r: [HALF_PI, 0, 0], seg: 8, tseg: 5, s: [1.18, 0.86, 1], mat: 'nylon', glow: 0.1 });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bead(f, 0.1, i % 2 ? shade(color, 0.86) : color, { p: [s * (0.27 + i * 0.02), 1.38 - i * 0.125, 0], fine: 1, mat: 'nylon', glow: 0.1 });
      bead(f, 0.14, '#cfd6da', { p: [0, 1.66, 0], fine: 2, s: [0.9, 1.1, 0.95], glow: 0.12 });
    }, k);
    dummy(0.46, -0.98, '#d8232a');
    dummy(w - 0.46, -0.98, '#3f9a80');
    row(0.35, 1.5, 3, (x, i) => { for (let k = 0; k < 3; k++) f.box(0.3, 0.07, 0.28, ['#e98a2c', '#2f86a6', '#2c2f38', '#58ab93', '#e8dcc4', '#8a2a4c'][(i * 2 + k) % 6], { p: [x, TOP + 0.036 + k * 0.072, -0.24], bevel: 0, mat: 'nylon', glow: 0.16 }); });
    f.box(0.3, 0.2, 0.02, '#101216', { p: [w - 0.8, TOP + 0.16, -0.24], r: [-0.3, 0, 0], bevel: 0 });
    f.box(0.27, 0.17, 0.004, '#8fe0c8', { p: [w - 0.8, TOP + 0.163, -0.228], r: [-0.3, 0, 0], bevel: 0, glow: 0.9 });
    f.box(w - 0.5, 0.03, 0.05, '#e4f6ff', { p: [w / 2, 2.52, -0.5], bevel: 0, glow: 1.6 });
    f.box(w - 0.5, 0.03, 0.05, '#e4f6ff', { p: [w / 2, 2.52, -1.3], bevel: 0, glow: 1.6 });
  },
  barber(f, w, more, base) {
    counter(base, w, '#f1ecdf', '#6a4a2c', { mat: 'paint', panels: 3, line: '#c3272c' });
    // The chair: chrome, red leather, older than everybody who has sat in it.
    f.group([0.62, KERB, -1.2], [0, 0.5, 0], () => {
      f.cyl(0.24, 0.28, 0.06, STEEL, { p: [0, 0.03, 0], seg: 12, mat: 'metal' });
      f.cyl(0.05, 0.05, 0.4, STEEL, { p: [0, 0.25, 0], seg: 7, mat: 'metal' });
      f.box(0.5, 0.14, 0.5, '#a3262b', { p: [0, 0.52, 0], bevel: 0.04, mat: 'leather', glow: 0.1 });
      f.box(0.46, 0.6, 0.12, '#a3262b', { p: [0, 0.88, -0.22], r: [-0.16, 0, 0], bevel: 0.04, mat: 'leather', glow: 0.1 });
      f.box(0.26, 0.16, 0.1, '#a3262b', { p: [0, 1.28, -0.29], r: [-0.16, 0, 0], bevel: 0.03, mat: 'leather', glow: 0.1 });
      for (const s of [-1, 1]) f.box(0.07, 0.06, 0.42, STEEL, { p: [s * 0.29, 0.74, 0], bevel: 0, mat: 'metal' });
    });
    row(0.24, 1.36, 7, (x, i) => bottle(f, x, -0.27 + (i % 2) * 0.08, 0.14 + (i % 3) * 0.05, ['#2f7a5a', '#d8232a', '#f0c25a', '#24508c', '#e8dcc4', '#d6447f', '#4a8aa0'][i], '#2a2c33'));
    // Combs in the blue water that every barber has.
    f.cyl(0.055, 0.055, 0.22, '#58b0d8', { p: [w - 0.4, TOP + 0.11, -0.26], seg: 9, glow: 0.45 });
    for (let i = 0; i < 3; i++) f.box(0.02, 0.16, 0.006, INKY, { p: [w - 0.42 + i * 0.022, TOP + 0.26, -0.26], r: [0, 0, 0.12 * (i - 1)], bevel: 0 });
    for (let i = 0; i < 2; i++) f.box(0.05, 0.05, 0.17, '#2a2c33', { p: [w - 0.72 + i * 0.12, TOP + 0.03, -0.24], r: [0, 0.4, 0], bevel: 0.012 });
    if (more) for (let i = 0; i < 4; i++) f.cyl(0.05, 0.05, 0.2, i % 2 ? '#f4f1e8' : '#d9e4ea', { p: [w - 1.1 - (i % 2) * 0.1, TOP + 0.05 + (i >> 1) * 0.09, -0.24], r: [HALF_PI, 0, 0], seg: 7, mat: 'cloth', glow: 0.2 }); // towels
    shades(f, [w * 0.3, w * 0.7], '#24508c', 2.22);
  },
  quid(f, w, more, base) {
    counter(base, w, '#2a2140', '#6a4a7a', { mat: 'wood', panels: 0, line: '#f2c64d' });
    // The case at the front: gold on red cloth.
    f.box(w - 0.5, 0.3, 0.02, '#7a1f2c', { p: [w / 2, KERB + 0.62, -0.05], bevel: 0, mat: 'cloth', glow: 0.4 });
    row(0.4, w - 0.4, 11, (x, i) => { if (i % 3) f.torus(0.045 + (i % 2) * 0.02, 0.011, i % 4 ? '#f0c04a' : '#d5d9de', { p: [x, KERB + 0.62, -0.025], seg: 9, tseg: 4, glow: 0.7 }); else f.cyl(0.05, 0.05, 0.02, '#f0c04a', { p: [x, KERB + 0.62, -0.03], r: [HALF_PI, 0, 0], seg: 9, glow: 0.7 }); });
    // Somebody's telly, somebody's trophy, somebody's leg.
    f.box(0.6, 0.44, 0.34, '#4a3524', { p: [0.55, TOP + 0.22, -0.26], bevel: 0.03, mat: 'wood', glow: 0.1 });
    f.box(0.4, 0.32, 0.02, '#8fc4e8', { p: [0.48, TOP + 0.23, -0.085], bevel: 0.01, glow: 1 });
    f.cyl(0.03, 0.03, 0.02, '#d9b25a', { p: [0.76, TOP + 0.32, -0.085], r: [HALF_PI, 0, 0], seg: 6 });
    f.lathe([[0.07, 0], [0.07, 0.04], [0.02, 0.07], [0.02, 0.16], [0.09, 0.24], [0.1, 0.36], [0.085, 0.36], [0.01, 0.2]], '#e9b13f', { p: [1.12, TOP, -0.24], seg: 10, mat: 'metal', glow: 0.35 });
    f.group([1.44, TOP, -0.24], [0, 0.3, 0], () => { f.cyl(0.06, 0.05, 0.36, '#d9b08c', { p: [0, 0.26, 0], seg: 8, glow: 0.12 }); f.cyl(0.075, 0.066, 0.08, '#8a5a34', { p: [0, 0.46, 0], seg: 8, mat: 'leather' }); f.box(0.09, 0.08, 0.22, '#24508c', { p: [0, 0.05, 0.05], bevel: 0.02 }); });
    // A gramophone that only knows one song.
    f.box(0.34, 0.14, 0.32, '#6a3a24', { p: [w - 0.62, TOP + 0.07, -0.25], bevel: 0.015, mat: 'wood', glow: 0.1 });
    f.cyl(0.14, 0.14, 0.012, '#121116', { p: [w - 0.62, TOP + 0.15, -0.25], seg: 12, glow: 0.05 });
    const horn = [[0.012, 0], [0.03, 0.16], [0.07, 0.28], [0.19, 0.38]];
    for (const [points, tone] of [[horn, '#e9b13f'], [horn.slice(1).reverse(), '#8a5f22']]) f.lathe(points, tone, { p: [w - 0.72, TOP + 0.18, -0.34], r: [0.5, 0, 0.35], seg: 10, mat: 'metal', glow: 0.3 }); // from outside and from inside
    if (more) for (const [x, t] of [[w - 1.15, '#c3472f'], [w - 1.45, '#2f7a5a']]) { f.box(0.22, 0.3, 0.2, t, { p: [x, TOP + 0.15, -0.26], bevel: 0.02, glow: 0.14 }); f.cyl(0.07, 0.07, 0.02, '#fbf6e6', { p: [x, TOP + 0.19, -0.155], r: [HALF_PI, 0, 0], seg: 9, glow: 0.5 }); } // clocks
    shades(f, [w * 0.25, w * 0.5, w * 0.75], '#14264a', 2.24);
  },
};
const INKY = '#17171c';

const WALLS = {
  doner: ['#e9e2d2', '#8a857a', '#f4eee0', 'tile'], cafe: ['#5aa3c4', '#a8794a', '#e8dcc4', 'plaster'], tools: ['#a8824f', '#6a4a30', '#8a6a44', 'wood'],
  norf: ['#39424c', '#5a5f66', '#2a2f38', 'concrete'], barber: ['#47687a', '#e2dccb', '#d9e0e2', 'plaster'], quid: ['#5a4a6a', '#5a3a2c', '#3a2f4c', 'plaster'],
};

/**
 * An open shop, w metres wide; the origin is the left end of the opening. `base` gets the room with its counter, `f` what is
 * in it, which nobody can make out from the other end of the street.
 */
export function openShop(base, f, key, w, top, detail) {
  const [side, floor, ceiling, mat] = WALLS[key];
  recess(base, w, KERB, top, DEEP, { side, floor, top: ceiling, mat, nx: detail > 1 ? 3 : 2, light: 0.16 });
  const h = top - KERB;
  base.picture(`back-${key}`, { p: [w / 2, KERB + h / 2, -DEEP + 0.004], w, h, nx: 4, ny: 2, glow: 0.5 });
  SHOPS[key](f, w, detail > 0, base);
}
