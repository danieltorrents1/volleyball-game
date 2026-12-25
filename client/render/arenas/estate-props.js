// What stands about on the estate. Every function draws into a Flat round the origin of the current group.
import { shade } from '../kit.js';

const HALF_PI = Math.PI / 2;
export const TONE = {
  steel: '#8f98a6', steelDark: '#4a5262', cage: '#2f6f60', cageLight: '#58a68b', rubber: '#1d1b28', concrete: '#a7a59e', white: '#f4f1e8', red: '#d8232a',
};

const strut = (f, a, b, r, color, o = {}) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const yaw = Math.atan2(d[0], d[2]);
  const tilt = Math.acos(d[1] / l);
  f.group([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, yaw, 0], () => f.cyl(r, r, l, color, { r: [tilt, 0, 0], seg: 6, ...o }));
};

const wheel = (f, x, y, z, r, w, hub = '#b9bfcc') => {
  f.cyl(r, r, w, TONE.rubber, { p: [x, y, z], r: [HALF_PI, 0, 0], seg: 16 });
  f.cyl(r * 0.55, r * 0.55, w + 0.02, hub, { p: [x, y, z], r: [HALF_PI, 0, 0], seg: 12, ink: false });
};

/** A street lamp whose head leans towards +z by `reach`, its light at height `top`. */
export function lampPost(f, room, top, reach, kind = 'lamp') {
  f.cyl(0.05, 0.085, top - 0.3, '#5b6474', { p: [0, (top - 0.3) / 2, 0], seg: 8 });
  f.cyl(0.13, 0.15, 0.9, '#4a5262', { p: [0, 0.45, 0], seg: 8 });
  f.pipe([[0, top - 0.4, 0], [0, top + 0.05, 0.08], [0, top + 0.16, reach * 0.5], [0, top + 0.12, reach]], 0.045, '#5b6474', { seg: 8, sides: 6 });
  f.box(0.3, 0.12, 0.62, '#4a5262', { p: [0, top + 0.1, reach + 0.1], bevel: 0.03 });
  f.box(0.22, 0.07, 0.46, '#ffd08a', { p: [0, top + 0.02, reach + 0.12], glow: 1.5, ink: false, bevel: 0.02 });
  room.halo(f, [0, top - 0.02, reach + 0.12], 1.5, kind);
}

export function wheelieBin(f, color, number) {
  f.group([0, 0.09, 0], null, () => {
    f.box(0.54, 0.84, 0.6, color, { p: [0, 0.42, 0], to: shade(color, 1.12), bevel: 0.05 });
    f.box(0.42, 0.28, 0.02, shade(color, 0.8), { p: [0, 0.42, 0.305], ink: false, bevel: 0 });
    f.box(0.6, 0.075, 0.68, shade(color, 0.78), { p: [0, 0.875, 0], bevel: 0.03 });
    f.box(0.4, 0.05, 0.07, shade(color, 0.6), { p: [0, 0.8, -0.36], ink: false });
  });
  for (const s of [-1, 1]) f.cyl(0.1, 0.1, 0.07, TONE.rubber, { p: [s * 0.24, 0.1, -0.22], r: [0, 0, HALF_PI], seg: 10 });
  if (number) f.decal('e21', { p: [0, 0.52, 0.318], w: 0.36, h: 0.22 });
}

/** A small hatchback that has had a very bad night, on bricks. Nose towards +x. */
export function hatchback(f) {
  const rust = '#8a4a38';
  f.group([0, 0.12, 0], null, () => {
    f.slab([[-1.8, 0.3], [-1.86, 0.72], [-1.78, 0.98], [-1.42, 1.42], [0.2, 1.42], [0.86, 0.96], [1.62, 0.84], [1.82, 0.66], [1.82, 0.3], [1.5, 0.3], [1.42, 0.5], [1.2, 0.6], [0.98, 0.5], [0.9, 0.3], [-0.9, 0.3], [-0.98, 0.5], [-1.2, 0.6], [-1.42, 0.5], [-1.5, 0.3]], 1.5, rust, { to: '#3a3040', bevel: 0.05 });
    // Empty window frames, black with soot.
    for (const s of [-1, 1]) {
      f.group([0, 0, s * 0.752], null, () => {
        f.slab([[-1.5, 1.0], [-1.32, 1.32], [-0.62, 1.32], [-0.62, 1.0]], 0.02, '#15131d', { ink: false });
        f.slab([[-0.52, 1.0], [-0.52, 1.32], [0.14, 1.32], [0.6, 1.0]], 0.02, '#15131d', { ink: false });
        f.box(0.02, 0.6, 0.02, '#3a2430', { p: [-0.57, 0.7, 0], ink: false, bevel: 0 });
        f.box(0.16, 0.03, 0.04, '#c9ccd8', { p: [-0.42, 0.84, 0], ink: false, bevel: 0 });
      });
    }
    f.slab([[0.2, 1.42], [0.84, 0.98], [0.74, 0.96], [0.12, 1.36]], 1.28, '#15131d', { p: [0.04, 0.03, 0], ink: false });
    f.box(0.06, 0.16, 0.3, '#d9d6cc', { p: [1.8, 0.66, 0.5] });
    f.cyl(0.09, 0.09, 0.05, '#15131d', { p: [1.82, 0.66, -0.5], r: [0, 0, HALF_PI], seg: 10, ink: false });
    f.box(0.14, 0.16, 1.5, '#4a4452', { p: [1.86, 0.4, 0], r: [0.05, 0, 0] });
    f.box(0.9, 0.05, 1.3, rust, { p: [1.02, 1.22, 0], r: [0, 0, 0.62] }); // the bonnet, up for good
    f.picture('nicked', { p: [-0.1, 1.18, 0.775], r: [0, 0, 0.06] });
  });
  for (const [x, z] of [[-1.2, 0.55], [1.2, 0.55], [-1.2, -0.55], [1.2, -0.55]]) {
    for (let i = 0; i < 3; i++) f.box(0.34, 0.11, 0.2, i % 2 ? '#ab5b47' : '#94473a', { p: [x, 0.06 + i * 0.115, z], r: [0, i * 0.35, 0], bevel: 0.01 });
  }
}

/** A delivery moped on its stand, nose towards +x. */
export function moped(f) {
  wheel(f, -0.55, 0.24, 0, 0.24, 0.12);
  wheel(f, 0.6, 0.24, 0, 0.24, 0.12);
  f.slab([[-0.86, 0.36], [-0.84, 0.66], [-0.1, 0.72], [-0.04, 0.34], [0.3, 0.3], [0.42, 0.92], [0.52, 0.94], [0.6, 0.6], [0.42, 0.2], [-0.4, 0.2]], 0.26, '#2f8fd0', { bevel: 0.04, to: '#5ab4ea' });
  f.box(0.7, 0.1, 0.27, TONE.rubber, { p: [-0.42, 0.76, 0], bevel: 0.04 });
  f.box(0.34, 0.12, 0.17, '#2f8fd0', { p: [0.6, 0.5, 0], r: [0, 0, 0.1] });
  strut(f, [0.6, 0.26, 0], [0.42, 1.02, 0], 0.035, TONE.steel);
  strut(f, [0.4, 1.04, -0.3], [0.4, 1.04, 0.3], 0.025, TONE.rubber);
  f.box(0.1, 0.16, 0.2, '#2f8fd0', { p: [0.48, 0.98, 0] });
  f.ball(0.07, '#fff3c8', { p: [0.55, 0.9, 0], seg: 8, glow: 1 });
  f.box(0.05, 0.08, 0.16, '#ff3a30', { p: [-0.88, 0.6, 0], glow: 1, ink: false });
  f.box(0.44, 0.44, 0.44, TONE.red, { p: [-0.72, 1.04, 0], bevel: 0.03 });
  for (const s of [0, 1]) f.picture('doner-box', { p: [-0.72, 1.04, s ? -0.226 : 0.226], r: [0, s * Math.PI, 0], w: 0.38, h: 0.36 });
}

/** A shopping trolley a long way from its supermarket. */
export function trolley(f) {
  const lo = [[-0.36, 0.42, -0.2], [0.36, 0.42, -0.2], [0.36, 0.42, 0.2], [-0.36, 0.42, 0.2]];
  const hi = [[-0.46, 0.92, -0.27], [0.4, 0.84, -0.24], [0.4, 0.84, 0.24], [-0.46, 0.92, 0.27]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    strut(f, lo[i], lo[j], 0.014, TONE.steel);
    strut(f, hi[i], hi[j], 0.018, TONE.steel);
    for (const k of [0, 0.33, 0.66]) {
      const mix = (a, b) => a.map((v, n) => v + (b[n] - v) * k);
      strut(f, mix(lo[i], lo[j]), mix(hi[i], hi[j]), 0.009, TONE.steel, { ink: false });
    }
  }
  strut(f, [-0.54, 0.96, -0.27], [-0.54, 0.96, 0.27], 0.025, TONE.red);
  for (const s of [-1, 1]) {
    strut(f, [-0.54, 0.96, s * 0.26], [-0.4, 0.14, s * 0.22], 0.016, TONE.steel);
    strut(f, [-0.4, 0.14, s * 0.22], [0.42, 0.18, s * 0.2], 0.016, TONE.steel);
    for (const x of [-0.4, 0.4]) f.cyl(0.06, 0.06, 0.04, TONE.rubber, { p: [x, 0.07, s * 0.21], r: [HALF_PI, 0, 0], seg: 8 });
  }
  f.ball(0.13, '#ff8a2c', { p: [0.1, 0.56, 0], seg: 12 }); // the ball nobody is allowed to play with
}

/** The council's knife bin. Its front faces +z. */
export function knifeBin(f) {
  f.box(0.82, 1.32, 0.5, '#1f4fa3', { p: [0, 1.23, 0], bevel: 0.03 });
  f.box(0.92, 0.08, 0.6, '#173a78', { p: [0, 1.93, 0], bevel: 0.02 });
  f.box(0.9, 0.58, 0.58, TONE.concrete, { p: [0, 0.29, 0] }); // high enough to be read over the bars
  f.picture('knife-bin', { p: [0, 1.24, 0.256], tint: '#ffffff', glow: 0.35 });
}

export function dish(f, turn = 0.5) {
  f.group([0, 0, 0.16], [-0.5, turn, 0], () => {
    f.lathe([[0.02, 0], [0.14, 0.03], [0.24, 0.1]], '#c9ccd8', { r: [HALF_PI, 0, 0], seg: 12 });
    f.cyl(0.23, 0.05, 0.001, '#aeb3c4', { p: [0, 0, 0.095], r: [HALF_PI, 0, 0], seg: 12, ink: false });
    f.box(0.03, 0.03, 0.22, TONE.steelDark, { p: [0, -0.08, 0.16], r: [-0.4, 0, 0], ink: false, bevel: 0 });
  });
  f.box(0.05, 0.05, 0.2, TONE.steelDark, { p: [0, 0, 0.06], bevel: 0 });
}
export function tree(f, h, seed = 0) {
  f.pipe([[0, 0, 0], [0.08, h * 0.3, 0.05], [-0.05, h * 0.62, 0]], 0.13, '#4a3a40', { seg: 5, sides: 7 });
  const greens = ['#2f5a48', '#376a50', '#274c42'];
  [[0, 0.8, 0, 1.15], [0.8, 0.66, 0.2, 0.85], [-0.75, 0.7, -0.1, 0.9], [0.15, 0.98, 0.1, 0.8], [-0.2, 0.62, 0.6, 0.7]].forEach(([x, y, z, r], i) =>
    f.ball(r, greens[(i + seed) % 3], { p: [x, h * y, z], seg: 10, s: [1, 0.8, 1], flat: true }));
}

/** An old mattress leaning against whatever is behind it. */
export function mattress(f) {
  f.group([0, 0.72, 0.2], [-0.24, 0, 0.05], () => {
    f.box(1.9, 1.4, 0.2, '#cfc9dc', { bevel: 0.07 });
    for (let i = -2; i <= 2; i++) f.box(0.07, 1.3, 0.21, '#8fa8d8', { p: [i * 0.34, 0, 0], ink: false, bevel: 0 });
  });
}
