// What stands on the Wharf: containers that were going to be sent somewhere, an old crane with somebody living in it, the van of the
// boot sale and all that is for sale. Everything solid is as large as its box in shared/town.js.
import { shade } from '../kit.js';
import { gnome } from './town-homes-row.js';
import { HALF_PI, TAU, TONE, block, bud, facets, lump, strut, through, wall } from './town-homes-tools.js';

const TALL = 2.6;

/**
 * A container x0..x1, z0..z1, standing at height y. long: its length runs along x (or else along z). name: what is painted on both
 * long sides; door: at which end its doors are, 1 or -1.
 */
export function container(f, [x0, x1, z0, z1], y, color, name, door = 1) {
  const [w, d] = [x1 - x0, z1 - z0];
  const long = w > d;
  const [L, B] = long ? [w, d] : [d, w];
  const dark = shade(color, 0.62);
  f.group([(x0 + x1) / 2, y, (z0 + z1) / 2], [0, long ? 0 : HALF_PI, 0], () => {
    for (const s of [1, -1]) f.group([0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0], () => {
      f.group([-L / 2, 0.12, B / 2 - 0.02], null, () => f.tiled('ribs', L, TALL - 0.24, { tint: color, cell: 9 }));
      f.decal(name, { p: [0, 1.72, B / 2 - 0.004], w: L * 0.62, h: L * 0.165, nx: 2, glow: 0.16 });
      f.decal('rust', { p: [L * 0.3, 1.2, B / 2 - 0.008], w: 1.7, h: 1.4 }).decal('rust', { p: [-L * 0.34, 0.8, B / 2 - 0.006], w: 1.4, h: 1.2 });
      for (const t of [-1, 1]) f.box(0.14, TALL, 0.14, dark, { mat: 'metal', p: [t * (L / 2 - 0.07), TALL / 2, B / 2 - 0.07], bevel: 0 });
      for (const [h, k] of [[0.06, 0.12], [TALL - 0.07, 0.14]]) f.box(L - 0.28, k, 0.1, dark, { mat: 'metal', p: [0, h, B / 2 - 0.05], bevel: 0 });
    });
    for (const s of [1, -1]) f.group([0, 0, 0], [0, s * HALF_PI, 0], () => {
      if (s === door) f.picture('box-doors', { p: [0, TALL / 2, L / 2 - 0.02], w: B - 0.28, h: TALL - 0.24, tint: shade(color, 1.1) });
      else f.group([-B / 2, 0.12, L / 2 - 0.02], null, () => f.tiled('ribs', B, TALL - 0.24, { tint: color, cell: 9 }));
      for (const h of [0.06, TALL - 0.07]) f.box(B - 0.28, 0.13, 0.1, dark, { mat: 'metal', p: [0, h, L / 2 - 0.05], bevel: 0 });
    });
    f.box(L - 0.1, 0.02, B - 0.1, shade(color, 0.8), { mat: 'metal', p: [0, TALL - 0.06, 0], bevel: 0, wet: 0.5 });
    if (y) f.card(L - 0.1, B - 0.1, dark, { mat: 'metal', p: [0, 0.02, 0], r: [HALF_PI, 0, 0] }); // stacked a little askew: one sees its floor from below
  });
}

/** A wooden crate with battens, and whatever `top` puts on it. */
export function crate(f, [x0, x1, z0, z1], h, top) {
  const [w, d] = [x1 - x0, z1 - z0];
  f.group([(x0 + x1) / 2, 0, (z0 + z1) / 2], null, () => {
    f.box(w - 0.06, h - 0.02, d - 0.06, '#8a6844', { mat: 'wood', p: [0, h / 2 - 0.01, 0], bevel: 0 });
    for (let s = 0; s < 4; s++) f.group([0, 0, 0], [0, s * HALF_PI, 0], () => {
      const [a, b] = s % 2 ? [d, w] : [w, d];
      for (const t of [-1, 1]) f.box(0.12, h, 0.04, '#a8845a', { mat: 'wood', p: [t * (a / 2 - 0.06), h / 2, b / 2 - 0.02], bevel: 0 });
      for (const y of [0.06, h - 0.06]) f.box(a - 0.24, 0.12, 0.04, '#a8845a', { mat: 'wood', p: [0, y, b / 2 - 0.02], bevel: 0 });
      strut(f, [-a / 2 + 0.1, 0.12, b / 2 - 0.025], [a / 2 - 0.1, h - 0.12, b / 2 - 0.025], 0.045, '#9a774e', { mat: 'wood', seg: 4 });
    });
    f.group([0, h, 0], null, () => top?.());
  });
}
export function rope(f, r = 0.24) {
  for (let i = 0; i < 3; i++) f.torus(r - 0.01 * i, 0.04, i % 2 ? '#c8b48a' : '#b8a478', { mat: 'cloth', p: [0.01 * i, 0.04 + i * 0.075, 0], r: [HALF_PI, 0, 0], seg: 10, tseg: 4 });
}

// ------------------------------------------------------------------------------------------------
// The crane: x 40..41.2, z -12.8..-11.6, nine metres of iron, and a jib over the canal with a rowing boat on its hook

export const CRANE_LAMPS = [{ p: [40.6, 6.9, -10.4], c: [1, 0.74, 0.44], k: 2, reach: 1.7 }, { p: [40.6, 3, -10.9], c: [1, 0.62, 0.3], k: 1.4, reach: 1.8 }];
export function crane(f, town) {
  const [X, Z, R] = [40.6, -12.2, 0.55];
  const IRON = '#c8862c'; // yellow once
  const RUSTY = '#7a4a2c';
  // One steers by the crane: from afar it has fewer and simpler struts, but it is there.
  const far = f.least > 0.2;
  const bar = far ? { keep: true, seg: 3 } : {};
  f.group([X, 0, Z], null, () => {
    block(f, -0.6, 0.6, 0, 0.5, -0.6, 0.6, TONE.stone);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * R, b * R]);
    for (const [a, b] of corners) {
      if (far) strut(f, [a, 0.5, b], [a, 6, b], 0.06, IRON, { mat: 'paint', ...bar });
      else block(f, a - 0.05, a + 0.05, 0.5, 6, b - 0.05, b + 0.05, IRON, { mat: 'paint' });
    }
    const n = 5;
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const [p, q] = [corners[k], corners[(k + 1) % 4]];
      const [y0, y1] = [0.5 + (i * 5.5) / n, 0.5 + ((i + 1) * 5.5) / n];
      const [a, b] = (i + k) % 2 ? [p, q] : [q, p];
      strut(f, [a[0], y0, a[1]], [b[0], y1, b[1]], 0.028, i % 2 ? RUSTY : IRON, { mat: 'rust', seg: 4, ...bar });
      if (!far) strut(f, [p[0], y1, p[1]], [q[0], y1, q[1]], 0.028, IRON, { mat: 'paint', seg: 4 });
    }
    for (let i = 0; i < 12; i++) f.box(0.36, 0.03, 0.03, TONE.steel, { mat: 'metal', p: [-0.6, 0.8 + i * 0.44, 0], r: [0, HALF_PI, 0], bevel: 0 });
    // The cabin, with curtains and a pot plant.
    f.group([0, 6, 0], null, () => {
      block(f, -0.6, 0.6, 0, 0.12, -0.6, 0.6, TONE.dark);
      block(f, -0.58, 0.58, 0.12, 1.75, -0.58, 0.58, '#2f6a60', { mat: 'paint' });
      for (let k = 0; k < 4; k++) f.group([0, 0, 0], [0, k * HALF_PI, 0], () => f.picture('crane-cab', { p: [0, 1.02, 0.6], w: 0.98, h: 0.92, glow: 0.9 }));
      block(f, -0.85, 0.85, 1.75, 1.9, -0.85, 0.85, '#a8322a', { mat: 'metal' });
      f.cyl(0.05, 0.05, 0.6, TONE.iron, { p: [-0.5, 2.15, -0.5], seg: 6 });
      f.cyl(0.12, 0.12, 0.05, TONE.iron, { p: [-0.5, 2.48, -0.5], seg: 6 });
    });
    // The jib leans out over the water; a weight of stone behind it keeps the peace.
    const [foot, tip] = [[0, 7.9, 0.3], [0, 11.6, 9]];
    const at = (u, dx, dy) => [dx * (1 - 0.55 * u), foot[1] + (tip[1] - foot[1]) * u + dy * (1 - 0.6 * u), foot[2] + (tip[2] - foot[2]) * u];
    for (const [dx, dy] of [[-0.34, 0], [0.34, 0], [0, 0.55]]) strut(f, at(0, dx, dy), at(1, dx, dy), 0.05, IRON, { mat: 'paint', seg: 4, ...bar });
    for (let i = 0; i < 8; i++) {
      const [u, v] = [i / 8, (i + 1) / 8];
      for (const s of [-1, 1]) strut(f, at(i % 2 ? u : v, s * 0.34, 0), at(i % 2 ? v : u, 0, 0.55), 0.024, RUSTY, { mat: 'rust', seg: 3, ...bar });
      if (!far) strut(f, at(u, i % 2 ? 0.34 : -0.34, 0), at(v, i % 2 ? -0.34 : 0.34, 0), 0.024, RUSTY, { mat: 'rust', seg: 3 });
    }
    block(f, -0.5, 0.5, 7.9, 8.9, -2.4, -1.3, '#6a665e', { mat: 'concrete' });
    for (const s of [-1, 1]) {
      strut(f, [s * 0.4, 8, -1.8], [s * 0.3, 8, 0.4], 0.05, IRON, { mat: 'paint', seg: 4, ...bar });
      strut(f, [s * 0.4, 8.9, -1.6], [0, 10.4, -0.2], 0.03, IRON, { mat: 'paint', seg: 4, ...bar });
    }
    strut(f, [0, 8, 0], [0, 10.4, -0.2], 0.06, IRON, { mat: 'paint', seg: 4, ...bar });
    strut(f, [0, 10.4, -0.2], tip, 0.018, TONE.rubber, { seg: 3 });
    // On the hook since the winter of the flood.
    strut(f, tip, [0, 5.5, 9], 0.016, TONE.rubber, { seg: 3, ...bar });
    f.torus(0.12, 0.035, TONE.steel, { mat: 'metal', p: [0, 5.4, 9], seg: 8, tseg: 4 });
    f.group([0, 4.1, 9], [0, 0.5, 0.12], () => {
      for (const s of [-1, 1]) for (const t of [-1, 1]) strut(f, [s * 1.1, 0.24, t * 0.42], [0, 1.24, 0], 0.014, '#d8cba0', { seg: 3 });
      dinghy(f);
    });
  });
  town.halo([X, 7, Z + 0.7], 2, 'door');
  town.halo([X, 11.75, Z + 9], 1.5, 'crane');
}

/** A clinker rowing boat about three metres long, along x. */
function dinghy(f) {
  const ribs = [[-1.55, 0.02, 0.42], [-0.9, 0.4, 0.02], [0, 0.58, -0.06], [0.9, 0.46, 0], [1.55, 0.3, 0.12]]; // x, half its width, bottom
  const [out, inn] = ['#e8e0cc', '#8a5a34'];
  for (let i = 0; i + 1 < ribs.length; i++) {
    const [a, b] = [ribs[i], ribs[i + 1]];
    for (const s of [-1, 1]) {
      const p = [[a[0], 0.5, s * a[1]], [b[0], 0.5, s * b[1]], [b[0], b[2], s * b[1] * 0.45], [a[0], a[2], s * a[1] * 0.45]];
      facets(f, p, [s > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3]], out, { mat: 'paint' });
      facets(f, p, [s > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]], inn, { mat: 'wood' });
      strut(f, p[0], p[1], 0.035, '#2f6f86', { mat: 'paint', seg: 4 });
    }
    const q = [[a[0], a[2], a[1] * 0.45], [b[0], b[2], b[1] * 0.45], [b[0], b[2], -b[1] * 0.45], [a[0], a[2], -a[1] * 0.45]];
    facets(f, q, [[3, 2, 1, 0]], out, { mat: 'paint' });
    facets(f, q, [[0, 1, 2, 3]], inn, { mat: 'wood' });
  }
  f.box(0.04, 0.4, 0.56, '#2f6f86', { mat: 'paint', p: [1.55, 0.31, 0], bevel: 0 });
  for (const x of [-0.5, 0.5]) f.box(0.2, 0.03, 1, '#a8784a', { mat: 'wood', p: [x, 0.38, 0], bevel: 0 });
}

// ------------------------------------------------------------------------------------------------
// The boot sale: a van, x 21.2..23.3, z -20.5..-15.7, 2.3 m high. Its frame: x across, z out of the open back

export const VAN = [22.25, 0, -15.7];
export const VAN_LAMPS = [{ p: [22.1, 1.75, -16.3], c: [1, 0.76, 0.46], k: 2.6, reach: 1.1 }, { p: [22.2, 1.7, -14.9], c: [1, 0.74, 0.42], k: 1.6, reach: 1.6 }, { p: [24.4, 1.4, -17.4], c: [1, 0.74, 0.42], k: 0.8, reach: 1.4 }];

export function van(f, town) {
  const PAINT = '#dcdad2';
  const [W, L, H] = [1.05, 4.8, 2.3];
  const [floor, roof] = [0.58, 2.24];
  f.group(VAN, null, () => {
    // The box of it is hollow as far as one can see in.
    for (const s of [-1, 1]) {
      f.group([s * W, 0, s > 0 ? 0 : -3.3], [0, s * HALF_PI, 0], () => {
        const holes = [[s > 0 ? 0.55 : 1.95, s > 0 ? 1.35 : 2.75, 0, 0.62]]; // over the back wheel
        f.group([0, 0.3, 0], null, () => wall(f, 3.3, H - 0.34, PAINT, { mat: 'paint', holes: holes.map(([a, b, c, d]) => [a, b, c, d - 0.2]), cell: 2, cutY: [0.6], back: false }));
        f.decal('van', { p: [1.65, 1.5, 0.01], nx: 2, glow: 0.12 });
        f.box(3.3, 0.06, 0.03, '#26262c', { p: [1.65, 0.78, 0.005], bevel: 0 });
        if (s > 0) f.decal('wash-me', { p: [1.5, 0.98, 0.022], glow: 0.1 });
        f.decal('rust', { p: [2.6, 0.62, 0.016], w: 1.1, h: 0.6 });
      });
      block(f, s * W - 0.05 * (s > 0 ? 1 : 0) + (s > 0 ? -0.01 : 0.01), s * W + 0.05 * (s > 0 ? 0 : 1) + (s > 0 ? -0.01 : 0.01), floor, roof, -2.2, 0, '#a8a69e', { mat: 'metal' });
      // The doors, folded right back against the sides.
      f.box(0.045, 1.58, 0.94, PAINT, { mat: 'paint', p: [s * (W + 0.03), 1.42, -0.5], bevel: 0 });
      f.box(0.01, 0.5, 0.62, '#1c2430', { mat: 'glass', p: [s * (W + 0.056), 1.82, -0.5], bevel: 0 });
      f.box(0.16, 0.34, 0.05, '#d8322c', { p: [s * (W - 0.09), 0.76, 0.0], bevel: 0, glow: 0.25 });
      for (const z of [-0.95, -4]) f.cyl(0.33, 0.33, 0.2, TONE.rubber, { p: [s * (W - 0.12), 0.33, z], r: [0, 0, HALF_PI], seg: 11 }).cyl(0.17, 0.17, 0.02, '#8a8e94', { mat: 'metal', p: [s * (W - 0.012), 0.33, z], r: [0, 0, HALF_PI], seg: 8 });
    }
    block(f, -W, W, roof, H, -3.35, 0, PAINT, { mat: 'paint' });
    block(f, -W + 0.02, W - 0.02, 0.3, floor, -3.3, -0.02, '#4a4a4c', { mat: 'metal' });
    f.box(W * 2 - 0.1, 0.12, 0.1, '#26262c', { mat: 'plastic', p: [0, 0.42, -0.03], bevel: 0 });
    f.card(W * 2 - 0.04, roof - floor, '#7a746a', { mat: 'wood', p: [0, (roof + floor) / 2, -2.2] });
    f.card(W * 2 - 0.04, 2.2, '#8a7a62', { mat: 'cloth', p: [0, floor + 0.004, -1.1], r: [-HALF_PI, 0, 0] });
    f.card(W * 2 - 0.04, 2.2, '#8a8880', { p: [0, roof - 0.004, -1.1], r: [HALF_PI, 0, 0] });
    cab(f, PAINT, W, L);
    f.box(0.52, 0.12, 0.02, '#f0c83a', { p: [0.4, 0.5, 0.026], bevel: 0, glow: 0.12 });
    loot(f);
    rack(f, H);
  });
  town.halo([22, 1.9, -16.2], 1.9, 'door');
}

/** Bonnet, windscreen, lamps: the end that nobody looks at. */
function cab(f, paint, W, L) {
  const side = [[-3.3, 0.3], [-3.3, 2.28], [-3.62, 2.28], [-4.2, 1.42], [-4.74, 1.2], [-L, 0.95], [-L, 0.3]];
  f.slab(side.map(([z, y]) => [z, y]), W * 2 - 0.02, paint, { mat: 'paint', r: [0, -HALF_PI, 0], p: [0, 0, 0] });
  facets(f, [[-0.9, 1.46, -4.19], [0.9, 1.46, -4.19], [0.82, 2.2, -3.69], [-0.82, 2.2, -3.69]], [[1, 0, 3, 2]], '#1a222e', { mat: 'glass', p: [0, 0.012, -0.012] });
  for (const s of [-1, 1]) {
    facets(f, [[s * (W + 0.002), 1.4, -3.42], [s * (W + 0.002), 2.12, -3.42], [s * (W + 0.002), 2.12, -3.68], [s * (W + 0.002), 1.4, -4.1]], [s > 0 ? [0, 3, 2, 1] : [0, 1, 2, 3]], '#1a222e', { mat: 'glass' });
    f.box(0.3, 0.17, 0.02, '#e8e4d2', { p: [s * 0.78, 0.8, -L - 0.004], bevel: 0, glow: 0.2 });
  }
  f.box(W * 2 - 0.06, 0.16, 0.06, '#26262c', { mat: 'plastic', p: [0, 0.42, -L], bevel: 0 });
}

/** Everything has a story. */
function loot(f) {
  const y = 0.585;
  // A standing lamp, on: it lights the lot.
  f.cyl(0.13, 0.15, 0.04, '#5a3a22', { mat: 'wood', p: [-0.2, y + 0.02, -0.75], seg: 8 });
  strut(f, [-0.2, y, -0.75], [-0.2, 1.72, -0.75], 0.02, '#c8a24a', { mat: 'metal' });
  f.cyl(0.13, 0.25, 0.27, '#ffcf8a', { p: [-0.2, 1.84, -0.75], seg: 9, open: true, glow: 1.25 });
  for (let i = 0; i < 9; i++) f.box(0.02, 0.05, 0.02, '#c84a5a', { p: [-0.2 + 0.25 * Math.cos((i / 9) * TAU), 1.69, -0.75 + 0.25 * Math.sin((i / 9) * TAU)], bevel: 0, glow: 0.4 });
  // Three brollies in a pot, one of them open for no reason. (Never indoors. But is a van indoors?)
  f.cyl(0.14, 0.11, 0.42, '#3f6a72', { mat: 'paint', p: [0.62, y + 0.21, -0.38], seg: 8 });
  for (const [dx, r, c] of [[-0.05, 0.12, '#1c1c22'], [0.04, -0.1, '#d8322c'], [0.0, 0.02, '#f0b32c']]) {
    f.cyl(0.045, 0.012, 0.6, c, { mat: 'nylon', p: [0.62 + dx, y + 0.62, -0.38 + dx], r: [0, 0, r], seg: 6 });
    f.torus(0.045, 0.012, '#8a5a34', { p: [0.62 + dx * 1.2 - r * 0.32, y + 1.0, -0.38 + dx], seg: 7, tseg: 3 });
  }
  for (let i = 0; i < 8; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 8) * TAU);
    const [p, q] = [a, b].map((t) => [0.42 * Math.cos(t), 0.42 * Math.sin(t), 0]);
    f.group([0.56, 1.66, -1.5], [0.3, -0.25, 0], () => facets(f, [[0, 0, 0.17], p, q], [[0, 1, 2], [2, 1, 0]], i % 2 ? '#f4f1e8' : '#e0567a', { mat: 'nylon' }));
  }
  // The canoe paddle; the canoe is on the roof and costs extra.
  strut(f, [0.93, y, -0.3], [0.82, 2.05, -0.5], 0.018, '#c8965a', { mat: 'wood' });
  f.box(0.17, 0.44, 0.025, '#d8322c', { mat: 'wood', p: [0.835, 1.86, -0.475], r: [-0.1, 0, 0.06], bevel: 0.01 });
  f.group([-0.62, y, -0.32], [0, 0.35, 0], () => gnome(f, 1.7));
  // Boxes, a globe, a telly from before colours, a rolled rug, and a duck.
  for (const [x, z, h, r] of [[-0.72, -0.95, 0.4, 0.1], [0.12, -1.3, 0.4, -0.2], [-0.66, -1.05, 0.8, -0.12], [0.1, -1.75, 0.8, 0.06]]) f.group([x, y + h - 0.2, z], [0, r, 0], () => {
    f.box(0.5, 0.4, 0.42, '#a8845a', { bevel: 0 });
    f.picture('card', { p: [0, 0, 0.212], w: 0.5, h: 0.4, glow: 0.1 });
  });
  f.ball(0.17, '#3f7aa8', { p: [-0.68, y + 1.0, -1.02], seg: 8, glow: 0.1 });
  for (const [x, yy, z] of [[-0.6, 1.06, -0.88], [-0.76, 0.96, -0.87], [-0.55, 0.93, -0.95]]) lump(f, 0.07, '#6fae52', [x, y + yy, z], { mat: 'plain' });
  f.group([0.16, y, -0.36], [0, -0.2, 0], () => {
    f.box(0.52, 0.4, 0.34, '#6e4d33', { mat: 'wood', p: [0, 0.2, 0], bevel: 0.015 });
    f.box(0.32, 0.28, 0.02, '#5a6a72', { mat: 'glass', p: [-0.06, 0.21, 0.172], bevel: 0.02 });
    for (const yy of [0.28, 0.18]) f.cyl(0.025, 0.025, 0.02, '#d8cba0', { p: [0.18, yy, 0.175], r: [HALF_PI, 0, 0], seg: 6 });
    for (const s of [-1, 1]) strut(f, [0, 0.4, 0], [s * 0.2, 0.66, -0.05], 0.007, TONE.steel, { mat: 'metal', seg: 3 });
  });
  lump(f, 0.06, '#f0c82c', [-0.3, y + 0.06, -0.12], { mat: 'plain', s: [1.2, 0.8, 0.9] });
  lump(f, 0.04, '#f0c82c', [-0.25, y + 0.13, -0.11], { mat: 'plain' });
  bud(f, 0.018, '#ff7a2c', [-0.205, y + 0.125, -0.1]);
}

/** On the roof: the canoe, a sign, and a flamingo's worse cousin. */
function rack(f, H) {
  for (const z of [-0.5, -2.8]) f.box(2, 0.05, 0.05, TONE.dark, { p: [0, H + 0.1, z], bevel: 0 });
  const hull = [[-2.5, 0.02, 0.3], [-1.5, 0.3, 0.42], [0, 0.4, 0.46], [1.5, 0.3, 0.42], [2.5, 0.02, 0.3]];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const [a, b] = [hull[i], hull[i + 1]];
    const p = [[s * a[1] - 0.4, H + 0.14, a[0] - 1.6], [s * b[1] - 0.4, H + 0.14, b[0] - 1.6], [-0.4, H + 0.14 + b[2], b[0] - 1.6], [-0.4, H + 0.14 + a[2], a[0] - 1.6]];
    facets(f, p, [s > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3]], '#ff7a2c', { mat: 'plastic' });
    if (s > 0) facets(f, [-1, 1].flatMap((t) => [a, b].map((q) => [t * q[1] - 0.4, H + 0.16, q[0] - 1.6])), [[0, 2, 3, 1]], '#5a2c14', { mat: 'plastic' }); // the dark inside, from below
  }
  f.group([0.45, H + 0.62, -0.1], [-0.08, 0, 0.03], () => {
    f.box(1.36, 0.86, 0.03, '#8a6844', { mat: 'wood', p: [0, 0, -0.02], bevel: 0 });
    f.picture('boot-sale', { glow: 0.4 });
  });
  for (const x of [0, 0.9]) strut(f, [x, H, -0.6], [x, H + 0.8, -0.14], 0.02, TONE.dark, { seg: 4 });
}

/** East of the van: a blanket with what did not fit in. All of it lower than a shoe, because nobody looks where they walk. */
export function blanket(f) {
  f.group([24.55, 0.02, -17.5], [0, 0.06, 0], () => {
    f.box(1.7, 0.016, 2.3, '#7a3a5a', { mat: 'cloth', bevel: 0 });
    f.group([0, 0.012, 0], [-HALF_PI, 0, 0], () => f.picture('blanket', { w: 1.58, h: 2.18, glow: 0.12 }));
    for (let i = 0; i < 5; i++) f.disc(0.09 - 0.008 * i, i % 2 ? '#e8e4da' : '#5a8ac0', { p: [-0.55, 0.02 + i * 0.012, -0.8], seg: 9 });
    ['#d8322c', '#3f8a4a', '#e8b02c', '#2f5f9a'].forEach((c, i) => f.box(0.11, 0.07, 0.07, c, { mat: 'paint', p: [-0.5 + i * 0.15, 0.06, 0.82], r: [0, 0.06 * i, 0], bevel: 0 })); // a train, four coaches, no driver
    for (const [x, z, k] of [[-0.05, -0.75, 0], [0.32, -0.7, 0.4], [0.62, -0.78, -0.2]]) f.picture(`sleeve-${Math.round(Math.abs(x * 9)) % 6}`, { p: [x, 0.022, z], r: [-HALF_PI, 0, k] });
    f.box(0.26, 0.09, 0.2, '#e8e0cc', { mat: 'plastic', p: [-0.55, 0.06, -0.2], r: [0, 0.4, 0], bevel: 0.01 });
    f.disc(0.065, '#26262c', { p: [-0.55, 0.112, -0.2], seg: 8 });
    f.cyl(0.03, 0.03, 0.26, '#26262c', { p: [-0.5, 0.13, -0.32], r: [HALF_PI, 0, HALF_PI + 0.4], seg: 6 });
    for (const [x, z, c] of [[0.3, 0.1, '#5ac0b0'], [0.42, -0.1, '#e0a02c'], [0.58, 0.14, '#c85a7a']]) f.cyl(0.05, 0.035, 0.14, c, { p: [x, 0.08, z], seg: 7 });
    for (const s of [-1, 1]) f.box(0.09, 0.09, 0.27, '#3a2a22', { mat: 'leather', p: [-0.02 + s * 0.07, 0.055, 0.34], r: [0, s * 0.12, 0], bevel: 0.01 });
    f.group([0.6, 0.02, 0.62], [0, -0.5, 0], () => gnome(f, 0.85));
  });
}

/** Nets and floats on the wall of a container that looks south: they hang from hooks, flat against the steel. */
export function nets(f, x, z, w) {
  through(f, (g) => g.group([x - w / 2, 0.35, z + 0.035], null, () => g.tiled('net', w, 1.7, { cell: 2 })));
  for (let i = 0; i <= 5; i++) {
    const u = i / 5;
    lump(f, 0.07, i % 2 ? '#ff7a2c' : '#f4f1e8', [x - w / 2 + w * u, 2.03 - 0.24 * Math.sin(u * Math.PI), z + 0.04], { mat: 'plastic', s: [1, 1, 0.7] });
  }
}
