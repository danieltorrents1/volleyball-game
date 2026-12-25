// Camlock High Street, the giants: what each shop sells, far too large, on its first floor. That is what the street is known
// for. Frame as in town-high-house.js: x along the front, y up, z out over the pavement; everything hangs above 2.5 m.
// `south` is +1 or -1: the way along x from which most people come, so that is where the good side looks.
import { THREE, shade } from '../kit.js';
import { aim, bead, plate, strut } from './town-high-shapes.js';

const HALF_PI = Math.PI / 2;
const IRON = '#26272a';
const STEEL = '#b9bfc6';
/** An iron arm out of the wall, with its brace. */
function bracket(f, x, y, out) {
  f.box(0.08, 0.08, out, IRON, { p: [x, y, out / 2], bevel: 0, mat: 'paint' });
  strut(f, [x, y - out * 0.6, 0.02], [x, y, out * 0.8], 0.03, IRON);
  f.box(0.2, 0.9, 0.04, IRON, { p: [x, y - 0.25, 0.02], bevel: 0, mat: 'paint' });
}
/** Where something has come through the wall: broken edges round a dark hole. */
function hole(f, x, y, r, tone) {
  const n = 9;
  const pts = (k, s) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; const q = r * k * (0.8 + 0.28 * Math.sin(i * 2.9 + s)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  plate(f, pts(1.22, 1), 0.03, tone, { p: [0, 0, 0.018], mat: 'brick' });
  plate(f, pts(0.98, 1), 0.02, '#0e0b0a', { p: [0, 0, 0.035] });
}

/** A round picture on both sides of a disc. */
function disc(f, name, r, thick, edge, seg = 26) {
  const g = new THREE.CircleGeometry(r, seg);
  f.cyl(r, r, thick, edge, { r: [HALF_PI, 0, 0], seg, open: true, glow: 0.1 });
  f.paint(name, g, { p: [0, 0, thick / 2], glow: 0.22 });
  f.paint(name, g, { p: [0, 0, -thick / 2], r: [0, Math.PI, 0], glow: 0.22 });
}

const GIANTS = {
  vinyl(f, W, H, south, fine) {
    bracket(f, W / 2, 5.6, 1.5);
    f.group([W / 2, 5.02, 1.25], [0, -south * -0.86, 0], () => {
      f.group(null, [0, 0, 0.35], () => disc(f, 'record', 1.42, 0.07, '#17161b', fine ? 32 : 18));
      // The arm that plays it, with a head shell as big as a shoebox.
      strut(f, [1.35, 1.35, 0.16], [0.55, 0.28, 0.12], 0.045, STEEL, { mat: 'metal' });
      f.box(0.2, 0.34, 0.1, '#e9b13f', { p: [0.52, 0.2, 0.12], r: [0, 0, -0.62], bevel: 0.02 });
      f.cyl(0.2, 0.2, 0.16, '#8f969f', { p: [1.38, 1.38, 0.08], r: [HALF_PI, 0, 0], seg: 10, mat: 'metal' });
    });
  },

  // First bird to take off without permission.
  chicken(f, W, H, south, fine) {
    const [x, y] = [W / 2, 5.3];
    const seg = fine ? 12 : 8;
    hole(f, x, y, 1.02, '#c98f22');
    f.group([x, y, 0.35], [-0.12, south * 0.42, 0], () => {
      const white = '#f6ecd8';
      f.ball(0.86, white, { p: [0, 0, 0.42], s: [0.96, 0.92, 1.2], seg, mat: 'cloth', glow: 0.1 });
      for (const s of [-1, 1]) {
        // Wings: three rows of feathers, spread as wide as the shop allows.
        for (let i = 0; i < 4; i++) f.capsule(0.17, 1.02 - i * 0.12, i % 2 ? '#e8d8ba' : white, { p: [s * (1.12 - i * 0.05), 0.42 - i * 0.24, 0.42 - i * 0.06], r: [0.1, s * 0.25, s * (-1.28 - i * 0.12)], seg: fine ? 6 : 5, s: [1, 1, 0.5], mat: 'cloth', glow: 0.1 });
        strut(f, [s * 0.3, -0.62, 0.7], [s * 0.42, -1.2, 1.0], 0.05, '#e8932c');
        for (const k of [-1, 0, 1]) strut(f, [s * 0.42, -1.2, 1.0], [s * 0.42 + k * 0.14, -1.28, 1.26], 0.035, '#e8932c');
      }
      f.group([0, 0.78, 1.22], [0.12, 0, 0], () => {
        f.cyl(0.26, 0.42, 0.6, white, { p: [0, -0.4, -0.22], r: [0.5, 0, 0], seg: 10, mat: 'cloth', glow: 0.1 });
        f.ball(0.42, white, { seg, mat: 'cloth', glow: 0.1 });
        f.dome(0.52, '#d8232a', { p: [0, 0.03, -0.04], r: [-0.16, 0, 0], seg: fine ? 16 : 10, glow: 0.16 });
        f.torus(0.5, 0.05, '#f4f1e8', { p: [0, 0.03, -0.04], r: [HALF_PI - 0.16, 0, 0], seg: fine ? 16 : 10, tseg: 5, glow: 0.12 });
        f.box(0.16, 0.05, 1.0, '#f4f1e8', { p: [0, 0.5, -0.1], r: [-0.16, 0, 0], bevel: 0.02, s: [1, 1, 0.7], glow: 0.12 });
        for (let i = 0; i < 3; i++) bead(f, 0.14, '#c81e26', { p: [0, 0.62 - i * 0.02, -0.02 - i * 0.18], s: [0.6, 1.3, 1], fine: 1 }); // the comb, through a slot
        for (const s of [-1, 1]) {
          f.torus(0.15, 0.04, '#2a2c33', { p: [s * 0.17, 0.02, 0.37], r: [0, s * 0.3, 0], seg: 10, tseg: 5 });
          f.cyl(0.14, 0.14, 0.03, '#bfe6f2', { p: [s * 0.17, 0.02, 0.37], r: [HALF_PI, 0, -s * 0.3], seg: 10, glow: 0.55 });
          bead(f, 0.06, '#15131d', { p: [s * 0.15, 0.03, 0.41] });
        }
        f.cyl(0.0, 0.15, 0.36, '#f0a02c', { p: [0, -0.13, 0.52], r: [HALF_PI + 0.2, 0, 0], seg: 6, glow: 0.14 });
        for (const s of [-1, 1]) bead(f, 0.1, '#c81e26', { p: [s * 0.06, -0.32, 0.4], s: [0.8, 1.5, 0.7], fine: 1 });
      });
      f.pipe([[0.32, 0.36, 0.86], [0.7, 0.5, 0.4], [1.2, 0.62, 0.3], [1.62, 0.86, 0.1]].map((p) => [p[0] * -south, p[1], p[2]]), 0.09, '#24508c', { seg: 7, sides: 5, mat: 'cloth' }); // his scarf
      f.torus(0.42, 0.1, '#24508c', { p: [0, 0.38, 0.95], r: [HALF_PI - 0.5, 0, 0], seg: 12, tseg: 5, mat: 'cloth' });
    });
  },

  // Dinner, and what one drinks while waiting for it.
  cafe(f, W, H, south, fine) {
    const seg = fine ? 18 : 11;
    f.group([W * 0.41, 4.82, 1.02], [0.62, 0, -south * 0.12], () => {
      f.cyl(0.98, 0.84, 0.36, '#2b2c30', { p: [0, 0, 0], seg, mat: 'metal' });
      f.torus(0.97, 0.05, '#4a4c52', { p: [0, 0.18, 0], r: [HALF_PI, 0, 0], seg, tseg: 5, mat: 'metal' });
      f.cyl(0.92, 0.92, 0.02, '#8a4a22', { p: [0, 0.13, 0], seg, glow: 0.2 });
      const bits = [['#a35a2c', 0.2], ['#c3342a', 0.17], ['#8a4422', 0.21], ['#4f8a3a', 0.16], ['#e0a53c', 0.16], ['#b06a34', 0.2]];
      for (let i = 0; i < (fine ? 24 : 14); i++) { const a = i * 2.4; const r = 0.84 * Math.sqrt((i + 0.4) / (fine ? 24 : 14)); const [t, k] = bits[(i * 5) % 6]; f.box(k, k * 0.8, k * 1.2, t, { p: [Math.cos(a) * r, 0.2 + (i % 3) * 0.03, Math.sin(a) * r], r: [i, i * 2, i * 3], bevel: 0, mat: 'leather', glow: 0.24 }); }
      f.box(0.2, 0.09, 1.0, '#1f2023', { p: [-0.55, 0.12, -1.2], r: [-0.2, 0.42, 0], bevel: 0.03 });
    });
    f.group([W * 0.71, 4.78, 0.85], [0.1, 0, south * 0.3], () => {
      const gold = '#e2a83a';
      f.lathe([[0.03, -0.42], [0.36, -0.4], [0.56, -0.12], [0.55, 0.1], [0.36, 0.36], [0.2, 0.44], [0.24, 0.5], [0.05, 0.64], [0.09, 0.72], [0.02, 0.8]], gold, { seg, mat: 'metal', glow: 0.2 });
      f.torus(0.56, 0.035, '#b8452e', { p: [0, -0.02, 0], r: [HALF_PI, 0, 0], seg, tseg: 4 });
      f.pipe([[south * 0.45, -0.14, 0], [south * 0.8, 0.02, 0.02], [south * 0.92, 0.36, 0.04], [south * 1.12, 0.5, 0.05]], 0.085, gold, { seg: 8, sides: 6, mat: 'metal' });
      f.pipe([[-south * 0.4, 0.3, 0], [-south * 0.86, 0.3, 0], [-south * 0.9, -0.1, 0], [-south * 0.48, -0.22, 0]], 0.06, '#8a3a24', { seg: 8, sides: 5 });
    });
    for (const x of [W * 0.41, W * 0.71]) bracket(f, x, 4.42, 1.1);
  },

  phones(f, W, H, south, fine) {
    f.group([W * 0.24, 5.0, 0.95], [0.1, south * 0.72, south * 0.12], () => {
      f.box(1.4, 2.7, 0.16, '#17181d', { bevel: fine ? 0.07 : 0, mat: 'plastic' });
      f.box(1.46, 2.76, 0.09, '#8f969f', { bevel: 0.03, mat: 'metal' });
      f.picture('screen', { p: [0, 0, 0.085], glow: 0.92, nx: 1, ny: 2 });
      f.box(0.3, 0.06, 0.02, '#17181d', { p: [0, 1.17, 0.09], bevel: 0.01 });
      f.box(1.2, 2.5, 0.01, '#e2538a', { p: [0, 0, -0.085], bevel: 0 });
      for (const [x, y] of [[0.4, 1.0], [0.4, 0.68]]) f.cyl(0.12, 0.12, 0.05, '#17181d', { p: [x, y, -0.09], r: [HALF_PI, 0, 0], seg: 10 });
    });
    bracket(f, W * 0.24, 5.5, 0.9);
  },

  // Nan says it was like that when she bought the place.
  tools(f, W, H, south, fine) {
    const [x, y] = [W * 0.6, 5.42];
    hole(f, x, y, 0.62, '#2a5a45');
    f.group([x, y, 0.62], aim([south * 0.55, 0.62, -0.62], [0.08, -0.36, -0.93]), () => {
      // The handle runs down and away from the head, which sits at the origin with its edge towards +x.
      f.cyl(0.115, 0.135, 3.9, '#c08a4c', { p: [0, -1.6, 0], seg: fine ? 9 : 6, s: [1.25, 1, 0.8], mat: 'wood', glow: 0.1 });
      f.cyl(0.15, 0.17, 0.5, '#c3272c', { p: [0, -3.4, 0], seg: 8, s: [1.25, 1, 0.8], glow: 0.1 });
      for (const k of [-0.6, -0.8]) f.cyl(0.13, 0.13, 0.09, '#f4f1e8', { p: [0, k, 0], seg: 8, s: [1.25, 1, 0.8], glow: 0.12 });
      f.slab([[-0.62, 0.02], [-0.3, 0.2], [0.2, 0.22], [0.72, 0.52], [0.72, -0.5], [0.2, -0.2], [-0.3, -0.16]], 0.24, '#d8232a', { bevel: 0.04, mat: 'paint', glow: 0.14 });
      f.slab([[0.72, 0.53], [0.94, 0.62], [1.02, 0], [0.94, -0.6], [0.72, -0.51]], 0.14, '#dfe3e8', { bevel: 0.03, mat: 'metal', glow: 0.1 });
      f.slab([[-0.62, 0.05], [-1.02, 0.0], [-0.62, -0.06]], 0.12, '#dfe3e8', { bevel: 0.02, mat: 'metal' });
      f.cyl(0.13, 0.13, 0.16, '#8a5a34', { p: [0, 0.24, 0], seg: 8, mat: 'wood' });
    });
  },

  norf(f, W, H, south, fine) {
    const tone = '#23b394';
    const dark = shade(tone, 0.72);
    f.box(3.4, 0.08, 0.08, IRON, { p: [W / 2, 6.0, 0.62], bevel: 0 });
    for (const x of [-1.5, 1.5]) f.box(0.08, 0.08, 0.62, IRON, { p: [W / 2 + x, 6.0, 0.31], bevel: 0 });
    f.group([W / 2, 4.86, 0.62], [0.06, south * 0.16, 0], () => {
      const o = { mat: 'nylon', glow: 0.14 };
      const seg = fine ? 8 : 6;
      for (let i = 0; i < 6; i++) {
        const w = [1.16, 1.24, 1.3, 1.3, 1.24, 1.02][i];
        // Two halves, zipped up only as far as is cool.
        for (const s of [-1, 1]) f.capsule(0.225, w / 2 - 0.2, i % 2 ? tone : shade(tone, 0.92), { p: [s * (w / 4 + 0.1), -0.86 + i * 0.34, i < 4 ? 0 : 0.02], r: [0, 0, HALF_PI], seg, s: [1, 1, 1.5], ...o });
        if (i < 5) for (const s of [-1, 1]) f.ball(0.25, i % 2 ? shade(tone, 0.92) : tone, { p: [s * (0.92 + (4 - i) * 0.1), -0.6 + i * 0.3, 0.05], s: [1, 0.8, 1.05], seg: seg - 1, ...o });
      }
      for (const s of [-1, 1]) f.cyl(0.17, 0.18, 0.16, dark, { p: [s * 1.36, -0.86, 0.06], r: [0, 0, s * 0.2], seg: 8, ...o });
      f.torus(0.36, 0.17, dark, { p: [0, 1.12, -0.06], r: [HALF_PI - 0.3, 0, 0], seg: fine ? 12 : 8, tseg: 6, ...o });
      f.box(0.05, 1.7, 0.05, '#15131d', { p: [0, -0.05, 0.36], bevel: 0 });
      f.box(0.09, 0.2, 0.05, STEEL, { p: [0, 0.72, 0.4], bevel: 0.01, mat: 'metal' });
      f.box(0.62, 0.3, 0.04, '#14161c', { p: [south * 0.44, 0.38, 0.36], bevel: 0.01 });
      [0.1, 0.15, 0.2].forEach((k, i) => f.box(0.07, k, 0.02, '#d3efe6', { p: [south * 0.44 - 0.14 + i * 0.13, 0.28 + k / 2, 0.39], bevel: 0, glow: 0.5 }));
      // The hanger.
      strut(f, [-0.75, 1.06, -0.05], [0, 1.24, -0.05], 0.04, '#b07a44');
      strut(f, [0.75, 1.06, -0.05], [0, 1.24, -0.05], 0.04, '#b07a44');
      f.torus(0.12, 0.022, STEEL, { p: [0, 1.36, -0.02], seg: 10, tseg: 4, mat: 'metal' });
    });
  },

  barber(f, W, H, south, fine) {
    // Scissors as tall as a front door, opened behind the pole.
    for (const s of [-1, 1]) {
      f.group([W / 2, 6.24, 0.2 + (s > 0 ? 0.05 : 0)], [0, 0, s * 0.42], () => {
        f.slab([[-0.02 * s, -0.1], [0.17 * s, 0.1], [0.12 * s, 1.5], [-0.02 * s, 1.95], [-0.1 * s, 1.4]], 0.05, '#cfd5dc', { mat: 'metal', glow: 0.16 });
        f.torus(0.29, 0.07, '#c3272c', { p: [-0.02 * s, -1.12, 0], seg: fine ? 14 : 9, tseg: 5, glow: 0.14 });
        f.box(0.13, 0.9, 0.06, '#c3272c', { p: [0.0, -0.46, 0], bevel: 0.02, glow: 0.14 });
      });
    }
    f.cyl(0.08, 0.08, 0.16, '#e9b13f', { p: [W / 2, 6.24, 0.24], r: [HALF_PI, 0, 0], seg: 8, mat: 'metal' });
    // The pole.
    const [y, l, r] = [4.75, 2.05, 0.27];
    f.group([W / 2, y, 0.78], null, () => {
      const g = new THREE.CylinderGeometry(r, r, l, fine ? 18 : 10, 3, true);
      const uv = g.attributes.uv; // twice round, and up as far as the stripes repeat: three pictures one on top of the other
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i));
      f.paint('stripes', g, { glow: 0.55 });
      for (const s of [-1, 1]) {
        f.cyl(s > 0 ? 0.24 : 0.32, s > 0 ? 0.32 : 0.24, 0.16, STEEL, { p: [0, s * (l / 2 + 0.06), 0], seg: 14, mat: 'metal' });
        f.box(0.12, 0.08, 0.78, STEEL, { p: [0, s * (l / 2 + 0.06), -0.39], bevel: 0, mat: 'metal' });
      }
      f.ball(0.27, '#fff4d8', { p: [0, l / 2 + 0.34, 0], seg: fine ? 12 : 8, glow: 0.95 });
    });
  },

  // It was cheaper than sending it back.
  basko(f, W, H, south, fine) {
    f.group([W * 0.6, H + 0.1, -0.35], [0.0, south * 0.5, 0], () => {
      const wire = '#c3c8ce';
      const lo = [[-1.25, 0.95, -0.7], [1.35, 0.95, -0.62], [1.35, 0.95, 0.62], [-1.25, 0.95, 0.7]];
      const hi = [[-1.6, 2.6, -0.95], [1.7, 2.3, -0.84], [1.7, 2.3, 0.84], [-1.6, 2.6, 0.95]];
      const mix = (a, b, k) => a.map((v, n) => v + (b[n] - v) * k);
      const o = { mat: 'metal', glow: 0.18 };
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        strut(f, lo[i], lo[j], 0.045, wire, o);
        strut(f, hi[i], hi[j], 0.06, wire, o);
        const n = (i % 2 ? 4 : 7) - (fine ? 0 : 2);
        for (let k = 0; k < n; k++) strut(f, mix(lo[i], lo[j], k / n), mix(hi[i], hi[j], k / n), 0.03, wire, { ...o, seg: 4 });
        strut(f, mix(lo[i], hi[i], 0.5), mix(lo[j], hi[j], 0.5), 0.028, wire, { ...o, seg: 4 });
      }
      strut(f, [-1.95, 2.75, -0.95], [-1.95, 2.75, 0.95], 0.1, '#e2621c', { seg: 7, glow: 0.2 });
      for (const s of [-1, 1]) {
        strut(f, [-1.95, 2.75, s * 0.9], [-1.4, 0.45, s * 0.75], 0.055, wire, o);
        strut(f, [-1.4, 0.45, s * 0.75], [1.45, 0.55, s * 0.66], 0.055, wire, o);
        for (const x of [-1.35, 1.4]) f.cyl(0.24, 0.24, 0.13, '#17181a', { p: [x, 0.25, s * 0.72], r: [HALF_PI, 0, 0], seg: 10, mat: 'rubber' });
      }
      // The big shop.
      f.box(0.72, 1.5, 0.62, '#f4f1e8', { p: [-0.7, 2.0, 0.1], r: [0.06, 0.3, 0.08], bevel: 0.03, glow: 0.2 });
      f.box(0.74, 0.5, 0.64, '#2f86a6', { p: [-0.7, 1.8, 0.1], r: [0.06, 0.3, 0.08], bevel: 0, glow: 0.2 });
      f.cyl(0.36, 0.36, 0.95, '#c3272c', { p: [0.2, 1.75, -0.2], r: [0, 0, -0.1], seg: 12, glow: 0.2 });
      f.cyl(0.365, 0.365, 0.4, '#f0c25a', { p: [0.2, 1.75, -0.2], r: [0, 0, -0.1], seg: 12, open: true, glow: 0.2 });
      f.capsule(0.17, 1.9, '#c98a3c', { p: [0.75, 2.5, 0.25], r: [0.2, 0, -0.35], seg: 8, glow: 0.2 });
      f.torus(0.6, 0.13, '#f0cf3c', { p: [1.0, 1.7, -0.3], r: [0.4, 0.3, 0.5], seg: 9, tseg: 6, arc: 1.9, glow: 0.24 });
      f.ball(0.42, '#7fae3f', { p: [0.95, 1.55, 0.25], seg: 9, mat: 'foliage', glow: 0.18 });
    });
  },

  chippy(f, W, H, south, fine) {
    const seg = fine ? 14 : 9;
    // It has learned to help itself.
    f.group([W * 0.62, 5.15, 0.95], [0, -south * 0.42, south * 0.18], () => {
      const s = south;
      const [skin, belly] = ['#f2823a', '#ffe9c4'];
      f.ball(1, skin, { s: [1.34, 0.78, 0.5], seg, glow: 0.14 });
      f.ball(1, belly, { p: [s * 0.06, -0.12, 0], s: [1.2, 0.67, 0.485], seg, glow: 0.14 });
      f.slab([[0, 0.3], [s * -0.9, 0.86], [s * -0.62, 0.02], [s * -0.94, -0.8], [0, -0.26]], 0.13, '#d9602a', { p: [-s * 1.16, 0, 0], bevel: 0.03, glow: 0.14 });
      f.slab([[s * 0.5, 0], [s * 0.1, 0.52], [-s * 0.7, 0.34], [-s * 0.6, -0.1]], 0.1, '#d9602a', { p: [0, 0.68, 0], bevel: 0.02, glow: 0.14 });
      for (const z of [-1, 1]) f.slab([[s * 0.16, 0.1], [-s * 0.5, 0.16], [-s * 0.62, -0.32], [-s * 0.1, -0.14]], 0.07, '#d9602a', { p: [s * 0.1, -0.16, z * 0.49], r: [0, z * s * -0.4, 0], bevel: 0.02, glow: 0.14 });
      // A mouth wide enough, and the reason for it.
      f.torus(0.27, 0.1, '#c8452a', { p: [s * 1.24, -0.08, 0], r: [0, HALF_PI, 0], seg: fine ? 12 : 8, tseg: 6, s: [1, 1.15, 1], glow: 0.14 });
      f.cyl(0.25, 0.25, 0.06, '#4a1010', { p: [s * 1.2, -0.08, 0], r: [0, 0, HALF_PI], seg: 10 });
      for (const [k, x, r] of [[0, 1.75, 0.06], [1, 1.62, 0.5]]) f.box(1.35 - k * 0.3, 0.2, 0.2, k ? '#e8b23a' : '#f6cc58', { p: [s * x, -0.08 + k * 0.1, k * 0.1 - 0.05], r: [0.3, 0, s * r], bevel: 0.03, glow: 0.3 });
      for (const z of [-1, 1]) {
        f.ball(0.2, '#fffdf4', { p: [s * 0.82, 0.32, z * 0.33], seg: 10, glow: 0.3 });
        bead(f, 0.11, '#15131d', { p: [s * 0.9, 0.34, z * 0.47], fine: 1 });
      }
      for (let i = 0; i < (fine ? 9 : 0); i++) f.torus(0.15, 0.022, '#d9602a', { p: [s * (0.32 - (i % 3) * 0.34), 0.2 - Math.floor(i / 3) * 0.2, 0.465 - (i % 3) * 0.02], r: [0.1, 0, s > 0 ? HALF_PI : -HALF_PI], seg: 6, tseg: 3, arc: Math.PI });
    });
    bracket(f, W * 0.62, 5.0, 0.8);
  },

  // Let down from the top window by somebody who has read the story.
  hair(f, W, H, south, fine) {
    const x = W / 2;
    f.box(1.3, 1.1, 0.1, '#17131c', { p: [x, 8.3, 0.0], bevel: 0 });
    f.box(1.5, 0.12, 0.22, '#4a2450', { p: [x, 7.72, 0.06], bevel: 0 });
    f.box(1.5, 0.14, 0.14, '#4a2450', { p: [x, 8.9, 0.04], bevel: 0 });
    const n = 15;
    for (let i = 0; i < n; i++) {
      const y = 8.35 - i * 0.29;
      const out = 0.34 + 0.1 * Math.sin(i * 0.5) + (i < 1 ? -0.16 : 0);
      const s = i % 2 ? 1 : -1;
      const k = 1 - Math.max(0, i - 10) * 0.05;
      const gold = i === 5 || i === 11;
      f.capsule(0.19 * k, 0.24, i % 3 ? '#33201c' : '#43291f', { p: [x + s * 0.13 * k + 0.12 * Math.sin(i * 0.42), y, out], r: [0.25, 0, s * 0.85], seg: fine ? 6 : 5, mat: 'cloth', glow: 0.16 });
      if (gold) f.cyl(0.33 * k, 0.33 * k, 0.17, '#f0b83c', { p: [x + 0.12 * Math.sin(i * 0.42), y - 0.12, out], seg: 12, mat: 'metal', glow: 0.35 });
    }
    // Beads at its end, one in every colour she had.
    ['#f0b83c', '#e2538a', '#3fae90', '#f4f1e8', '#e98a3a'].forEach((t, i) => bead(f, 0.15 - i * 0.012, t, { p: [x + 0.02 * i, 3.98 - i * 0.08 + (i % 2) * 0.1, 0.34 + (i % 3) * 0.09], fine: 1, glow: 0.3 }));
    // And the comb.
    f.group([x + south * 0.12, 6.7, 0.62], [0.1, south * 0.3, south * 0.75], () => {
      f.slab([[-0.42, 0], [-0.46, 0.34], [-0.2, 0.44], [-0.13, 1.24], [0.13, 1.24], [0.2, 0.44], [0.46, 0.34], [0.42, 0]], 0.09, '#f2a83a', { bevel: 0.02, glow: 0.22 });
      for (let i = 0; i < 7; i++) f.box(0.05, 1.05, 0.06, '#f2a83a', { p: [-0.36 + i * 0.12, -0.5, 0], bevel: 0, glow: 0.22 });
    });
  },

  parcels(f, W, H, south, fine) {
    // Off again. It was never going to stay in.
    f.group([W * 0.3, 5.02, 1.0], [0.05, south * 0.5, south * 0.16], () => {
      f.box(1.5, 1.3, 1.2, '#c0904f', { bevel: 0.03, mat: 'plaster', glow: 0.12 });
      f.box(1.52, 0.02, 0.24, '#e6d29c', { p: [0, 0.655, 0], bevel: 0, glow: 0.12 });
      f.box(0.24, 1.32, 1.22, '#dcc48a', { bevel: 0, glow: 0.1, s: [1, 1, 1.004] });
      f.picture('label', { p: [south * -0.36, 0.18, 0.612], w: 0.66, h: 0.5, r: [0, 0, 0.06], glow: 0.35 });
      f.box(0.5, 0.14, 0.01, '#d8232a', { p: [south * 0.42, -0.42, 0.606], r: [0, 0, 0.1], bevel: 0, glow: 0.3 });
      const leg = (x, a, b, c) => {
        strut(f, [x, -0.6, 0.1], a, 0.12, '#2f5a8a', { seg: 7 });
        strut(f, a, b, 0.1, '#2f5a8a', { seg: 7 });
        f.group(b, [0, 0, c], () => {
          f.box(0.62, 0.16, 0.3, '#f4f1e8', { p: [south * 0.14, -0.14, 0], bevel: 0.05, glow: 0.2 });
          f.box(0.46, 0.2, 0.26, '#e2538a', { p: [south * 0.04, 0.0, 0], bevel: 0.07, glow: 0.2 });
        });
      };
      leg(south * 0.36, [south * 0.92, -0.82, 0.24], [south * 0.98, -1.36, 0.24], south * 0.3);
      leg(-south * 0.36, [-south * 0.5, -1.12, 0.1], [-south * 1.02, -0.98, 0.0], -south * 1.1);
      for (const s of [-1, 1]) strut(f, [s * 0.74, 0.1, 0.1], [s * 1.16, s === south ? 0.42 : -0.22, 0.34], 0.05, '#a5714f', { seg: 6 });
    });
    bracket(f, W * 0.3, 5.2, 0.6);
  },

  // The meat itself turns, see `turning`.
  doner(f, W, H, south, fine) {
    const x = W / 2;
    f.box(2.1, 3.7, 0.18, '#3a3c42', { p: [x, 5.7, 0.09], bevel: 0, mat: 'metal' });
    f.box(2.3, 0.14, 0.5, '#e9b13f', { p: [x, 7.62, 0.22], bevel: 0, mat: 'paint' });
    for (let i = 0; i < 7; i++) f.box(1.7, 0.24, 0.03, i % 2 ? '#ff7a2a' : '#ff9a3c', { p: [x, 4.35 + i * 0.45, 0.195], bevel: 0, glow: 1.25 });
    for (const s of [-1, 1]) f.box(0.12, 3.5, 0.5, '#8f969f', { p: [x + s * 0.98, 5.7, 0.3], bevel: 0, mat: 'metal' });
    for (const y of [3.98, 7.62]) f.box(0.3, 0.16, 1.2, '#8f969f', { p: [x, y, 0.6], bevel: 0, mat: 'metal' });
    f.cyl(1.06, 1.16, 0.12, '#b9bfc6', { p: [x, 4.12, 1.14], seg: fine ? 20 : 12, mat: 'metal' });
    // The knife, halfway through a portion for four.
    f.group([x + south * 1.02, 5.7, 1.72], aim([south * 0.42, 0.88, 0.2], [-south * 0.9, 0.42, -0.1]), () => {
      f.slab([[-0.02, -1.5], [0.17, -1.4], [0.17, 0.5], [-0.09, 0.5], [-0.11, -1.0]], 0.035, '#dfe4ea', { mat: 'metal', glow: 0.2 });
      f.box(0.24, 0.72, 0.13, '#2a2320', { p: [0.04, 0.86, 0], bevel: 0.04, mat: 'wood' });
      for (const y of [0.66, 1.02]) f.cyl(0.03, 0.03, 0.15, '#e9b13f', { p: [0.04, y, 0], r: [HALF_PI, 0, 0], seg: 6, mat: 'metal' });
    });
    for (let i = 0; i < 4; i++) f.box(0.42, 0.05, 0.3, i % 2 ? '#b06a34' : '#8f4f28', { p: [x + south * (0.5 + (i % 2) * 0.24), 4.24 + i * 0.05, 1.55 - i * 0.12], r: [0.2, i, 0.12], bevel: 0, mat: 'leather', glow: 0.2 });
  },

  saris(f, W, H, south, fine) {
    // A bolt on two arms at the top, and five metres of silk that got away.
    const [x, w] = [W / 2, 1.5];
    f.cyl(0.34, 0.34, w + 0.3, '#c22a72', { p: [x, 8.55, 0.62], r: [0, 0, HALF_PI], seg: fine ? 14 : 9, mat: 'cloth', glow: 0.14 });
    f.cyl(0.09, 0.09, w + 0.9, '#d9b25a', { p: [x, 8.55, 0.62], r: [0, 0, HALF_PI], seg: 7, mat: 'metal' });
    for (const s of [-1, 1]) f.box(0.1, 0.12, 0.7, IRON, { p: [x + s * (w / 2 + 0.36), 8.55, 0.32], bevel: 0 });
    const n = fine ? 16 : 9;
    const line = [];
    for (let i = 0; i <= n; i++) { const k = i / n; line.push([x + south * 0.36 * k * k, 8.55 - 4.65 * k, 0.94 - 0.5 * Math.sin(k * 2.6) + 0.13 * Math.sin(k * 15) + 0.75 * k ** 5]); }
    line.push([x + south * 0.6, 3.92, 1.42]);
    const L = line.length;
    for (const back of [0, 1]) {
      const [pos, uv, idx] = [[], [], []];
      let along = 0;
      for (let i = 0; i + 1 < L; i++) {
        const [a, b] = [line[i], line[i + 1]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const [v0, v1] = [along % 1.4, (along % 1.4) + l]; // each cell takes its part of the picture, whose border shows once per length
        along += l;
        const k = pos.length / 3;
        for (const [p, s, v] of [[a, -1, v0], [a, 1, v0], [b, 1, v1], [b, -1, v1]]) { pos.push(p[0] + (s * w) / 2, p[1], p[2] + 0.05 * s * Math.sin(i * 0.9) - back * 0.012); uv.push((s + 1) / 2, 1 - Math.min(1, v / 1.75) * 0.8); }
        idx.push(...(back ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      f.paint('silk', g, { glow: back ? 0.1 : 0.24, tint: back ? '#a08090' : '#ffffff', mat: 'cloth' });
      // Its golden edges.
      if (!back) for (const s of [-1, 1]) for (let i = 0; i + 1 < L; i++) strut(f, [line[i][0] + (s * w) / 2, line[i][1], line[i][2] + 0.05 * s * Math.sin(i * 0.9)], [line[i + 1][0] + (s * w) / 2, line[i + 1][1], line[i + 1][2] + 0.05 * s * Math.sin((i + 1) * 0.9)], 0.035, '#f0c25a', { seg: 4, glow: 0.3 });
    }
  },

  quid(f, W, H, south, fine) {
    // Somebody checked whether it was real.
    const r = 1.08;
    const n = fine ? 34 : 20;
    const bite = [r * 0.82, r * 0.5, r * 0.46];
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      let [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      const d = Math.hypot(x - bite[0], y - bite[1]);
      if (d < bite[2]) { const e = Math.atan2(y - bite[1], x - bite[0]); const q = bite[2] * (0.94 + 0.12 * (i % 2)); const t = Math.atan2(-bite[1], -bite[0]) + (e - Math.atan2(bite[1], bite[0])) * -1; [x, y] = [bite[0] + Math.cos(t) * q, bite[1] + Math.sin(t) * q]; }
      pts.push([x, y]);
    }
    const face = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))));
    const uv = face.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * r) + 0.5, uv.getY(i) / (2 * r) + 0.5);
    f.group([W * 0.165, 4.95, 1.18], [0, south * 0.8, 0], () => {
      f.slab(pts, 0.2, '#c98f22', { mat: 'metal', glow: 0.14 });
      f.paint('coin', face, { p: [0, 0, 0.104], glow: 0.3 });
      f.paint('coin', face, { p: [0, 0, -0.104], s: [-1, 1, -1], glow: 0.3 });
    });
    bracket(f, W * 0.165, 6.16, 1.4);
    // The three balls over every shop of this sort.
    f.group([W * 0.165, 8.1, 0], null, () => {
      f.box(0.09, 0.09, 1.4, IRON, { p: [0, 0.5, 0.7], bevel: 0 });
      for (const [dx, dy, z] of [[-0.36, 0, 0.95], [0.36, 0, 0.95], [0, -0.5, 0.95]]) { f.ball(0.29, '#f0b83c', { p: [dx, dy - 0.1, z], seg: fine ? 12 : 8, mat: 'metal', glow: 0.32 }); strut(f, [dx, dy + 0.18, z], [0, 0.5, z], 0.018, IRON); }
    });
  },

  mithai(f, W, H, south, fine) {
    const seg = fine ? 10 : 7;
    const [x, z] = [W * 0.34, 1.0];
    bracket(f, x, 4.0, 1.2);
    f.group([x, 4.12, z], null, () => {
      f.cyl(1.26, 1.1, 0.1, '#e9b13f', { seg: fine ? 22 : 12, mat: 'metal', glow: 0.25 });
      f.torus(1.26, 0.05, '#f6d27a', { p: [0, 0.05, 0], r: [HALF_PI, 0, 0], seg: fine ? 22 : 12, tseg: 5, mat: 'metal', glow: 0.3 });
      const ladoo = (px, py, pz, r, t) => { f.ball(r, t, { p: [px, py, pz], seg, mat: 'plaster', glow: 0.26 }); if (fine) bead(f, r * 0.26, '#f4e8c0', { p: [px, py + r * 0.92, pz + r * 0.2], glow: 0.3 }); };
      for (let i = 0; i < 6; i++) ladoo(Math.cos(i * 1.047 + 0.3) * 0.68, 0.36, Math.sin(i * 1.047 + 0.3) * 0.68, 0.34, i % 2 ? '#f0922a' : '#f4a63a');
      ladoo(0, 0.36, 0, 0.34, '#f0922a');
      // Barfi: pistachio, rose, coconut, each with its scrap of silver.
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.9; f.box(0.52, 0.3, 0.52, ['#8fbf5a', '#f3a3b8', '#fff4e0'][i], { p: [Math.cos(a) * 0.36, 0.83, Math.sin(a) * 0.36], r: [0, a, 0], bevel: 0.03, mat: 'plaster', glow: 0.24 }); f.box(0.26, 0.012, 0.22, '#eef2f6', { p: [Math.cos(a) * 0.36, 0.988, Math.sin(a) * 0.36], r: [0, a + 0.4, 0], bevel: 0, mat: 'metal', glow: 0.4 }); }
      ladoo(0, 1.24, 0, 0.3, '#f4a63a');
      // Jalebi, leaning on the pile like somebody waiting for a bus.
      f.group([south * 0.78, 0.96, 0.52], [-0.24, south * 0.5, 0], () => {
        const pts = [];
        for (let i = 0; i <= 26; i++) { const a = i * 0.72; const r = 0.1 + i * 0.0165; pts.push([Math.cos(a) * r, Math.sin(a) * r, 0.03 * Math.sin(i * 1.7)]); }
        f.pipe(pts, 0.062, '#f07a1c', { seg: fine ? 52 : 26, sides: fine ? 5 : 3, glow: 0.4 });
      });
    });
  },
};

/** Hangs the giant of this shop on its wall, if it has one. */
export function giant(f, key, W, H, south, detail) {
  GIANTS[key]?.(f, W, H, south, detail > 0);
}

/** The part of the doner that turns, round its own axis: a flat with the meat on its spit, 2.9 m high. */
export function meat(f, detail) {
  const seg = detail > 1 ? 22 : detail ? 14 : 10;
  const g = new THREE.LatheGeometry([[0.02, 0], [0.5, 0.02], [0.62, 0.2], [0.7, 0.8], [0.84, 1.5], [0.98, 2.3], [0.96, 2.7], [0.74, 2.9], [0.02, 2.94]].map((q) => new THREE.Vector2(...q)), seg);
  f.paint('meat', g, { glow: 0.42 });
  f.cyl(0.055, 0.055, 3.6, '#c9ccd2', { p: [0, 1.6, 0], seg: 7, mat: 'metal', glow: 0.1 });
  f.ball(0.24, '#c3272c', { p: [0, 3.02, 0], seg: 10, s: [1.3, 0.8, 1.3], glow: 0.2 }); // a tomato, as it should be
  f.cyl(0.04, 0.16, 0.12, '#5f8a34', { p: [0, 3.2, 0], seg: 6, glow: 0.2 });
}
/** Where it stands in front of its house. */
export const MEAT = { y: 4.2, z: 1.14 };
