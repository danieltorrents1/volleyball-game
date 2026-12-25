// Camlock High Street, the houses: walls with sash windows, shop fronts with pilasters and a painted board, parapets and
// chimneys. Every house is built in a frame of its own: x along its front from left to right as seen from the street,
// y up, z out of the wall towards the street.
import { shade } from '../kit.js';
import { free, toStreet } from './town-high-levels.js';
import { FASCIA } from './town-high-signs.js';
import { FLANKS, SHOPS } from './town-high-shops.js';
import { hang, hangBack, hasMural } from './town-high-walls.js';

export const KERB = 0.12;
const HALF_PI = Math.PI / 2;
const GROUND = 3.2;
const STOREY = 2.9;
const PILASTER = 0.28;
const [SILL, WIN_W, WIN_H] = [0.72, 1, 1.5];
/** How high the board of a shop window lies over the pavement, and how deep the window is. */
export const [STALL, WINDOW] = [0.52, 0.6];

/** Places what `draw` builds in front of house h. */
export const frontOf = (f, h, draw) => (h.face > 0 ? f.group([h.x1, 0, h.z1], [0, HALF_PI, 0], draw) : f.group([h.x0, 0, h.z0], [0, -HALF_PI, 0], draw));
/** From that frame to the world. */
export const toWorld = (h, x, y, z) => (h.face > 0 ? [h.x1 + z, y, h.z1 - x] : [h.x0 - z, y, h.z0 + x]);

/** The sides of a house that are free, [z1, z0]: from what height on nobody has built against it. */
const sidesOf = (h) => (h.face > 0 ? FLANKS[h.key] : [...FLANKS[h.key]].reverse());
/** What `draw` adds to the front of house h can only be seen from the street. */
export function forStreet(f, h, draw) {
  const [south, north] = sidesOf(h);
  toStreet(f, draw, [north ? null : h.z0, south ? null : h.z1]);
}

/** Height of the wall of a house, up to the coping. */
export const heightOf = (h) => GROUND + STOREY * (h.floors - 1) + 0.62 + SHOPS[h.key].high;

/**
 * detail: 2 = all of it, 1 = fewer ornaments, 0 = walls, windows, signs.
 * Returns what its ground floor consists of, [{ kind, x, w, name }], in the frame of `frontOf`: what is for sale goes there.
 */
export function house(f, h, detail) {
  const s = SHOPS[h.key];
  const W = h.z1 - h.z0;
  const H = heightOf(h);
  let parts = [];
  frontOf(f, h, () => {
    forStreet(f, h, () => {
      upper(f, s, W, H, h.floors, detail);
      parts = groundFloor(f, h, s, W, detail);
    });
    free(f, () => parapet(f, s, W, H, detail));
    if (s.awning) awning(f, W, s.awning);
    pipe(f, W - 0.12, 0.14, KERB, H - 0.7);
  });
  flanks(f, h, s, W, H, detail);
  free(f, () => roof(f, h, s, H, detail));
  return parts;
}

/** A window in a wall: the picture a hand's breadth behind the brick, its sill and what is over it. */
export function sash(f, name, x, y, trim, { w = WIN_W, h = WIN_H, over = 'lintel', glow = 0.62, deep = 0.12 } = {}) {
  f.picture(name, { p: [x, y + h / 2, f.least ? 0.03 : -deep], w, h, glow: name === 'w-dark' ? 0.3 : glow });
  if (f.least) { // from far away a window is a picture on the wall, in its frame
    f.card(w + 0.3, h + 0.4, trim, { p: [x, y + h / 2 + 0.05, 0.012], mat: 'plaster' });
    return;
  }
  const side = '#4a443c';
  f.card(deep, h, side, { p: [x - w / 2, y + h / 2, -deep / 2], r: [0, HALF_PI, 0], mat: 'plaster' });
  f.card(deep, h, side, { p: [x + w / 2, y + h / 2, -deep / 2], r: [0, -HALF_PI, 0], mat: 'plaster' });
  f.card(w, deep, shade(side, 0.6), { p: [x, y + h, -deep / 2], r: [HALF_PI, 0, 0] });
  f.box(w + 0.22, 0.09, deep + 0.12, trim, { p: [x, y - 0.045, 0.0], bevel: 0, mat: 'plaster' });
  if (over === 'lintel') f.box(w + 0.24, 0.16, 0.06, trim, { p: [x, y + h + 0.08, 0.02], bevel: 0, mat: 'plaster' });
  if (over === 'hood') {
    f.box(w + 0.2, 0.12, 0.06, trim, { p: [x, y + h + 0.06, 0.02], bevel: 0, mat: 'plaster' });
    f.box(w + 0.34, 0.07, 0.2, trim, { p: [x, y + h + 0.2, 0.08], bevel: 0, mat: 'plaster' });
  }
}

function upper(f, s, W, H, floors, detail) {
  const holes = [];
  const at = [];
  for (let i = 0; i < floors - 1; i++) {
    const row = s.up[i] || [];
    const y = STOREY * i + SILL;
    row.forEach((name, k) => {
      if (name === '-') return;
      const x = (W * (k + 0.5)) / row.length;
      holes.push([x - WIN_W / 2, x + WIN_W / 2, y, y + WIN_H]);
      at.push([name, x, GROUND + y]);
    });
  }
  f.group([0, GROUND, 0], null, () => f.tiled(s.wall[0], W, H - GROUND, { tint: s.wall[1], holes: f.least > 0.15 ? [] : holes, cell: detail > 1 ? 1.5 : 1.9 }));
  at.forEach(([name, x, y], i) => sash(f, `w-${name}`, x, y, s.trim, { over: y > 6 ? 'lintel' : detail ? 'hood' : 'lintel', glow: 0.56 + 0.12 * (i % 3) }));
  for (let i = 1; i < floors - 1; i++) f.box(W, 0.1, 0.08, s.trim, { p: [W / 2, GROUND + STOREY * i + 0.1, 0.04], bevel: 0, mat: 'plaster' });
}

function groundFloor(f, h, s, W, detail) {
  const [tone, wide] = FASCIA[h.key];
  const low = shade(s.trim, 0.86);
  const flush = s.floor[0][0] === 'flush';
  const y0 = flush ? 3.02 : 2.56;
  // The board with the name, tipped forward a little, between two consoles.
  f.group([W / 2, y0 + 0.35, 0.09], [0.07, 0, 0], () => {
    f.box(W - 0.4, 0.68, 0.1, tone, { bevel: 0, glow: 0.42 });
    f.picture(`sign-${h.key}`, { p: [0, 0, 0.062], w: Math.min(wide, W - 0.5), glow: flush ? 0.2 : 0.74 });
  });
  f.box(W, 0.1, 0.32, s.trim, { p: [W / 2, y0 + 0.75, 0.15], bevel: 0, mat: 'plaster' });
  if (!flush) f.box(W - PILASTER * 2, 0.08, 0.1, s.trim, { p: [W / 2, y0 - 0.02, 0.01], bevel: 0, mat: 'wood' }); // closes the slit under it
  for (const x of [0.14, W - 0.14]) {
    if (!flush) {
      f.box(PILASTER, y0 - KERB, 0.14, s.trim, { p: [x, (y0 + KERB) / 2, 0.04], bevel: 0, mat: 'plaster', to: shade(s.trim, 1.06) });
      f.box(PILASTER + 0.04, 0.3, 0.18, low, { p: [x, KERB + 0.15, 0.05], bevel: 0, mat: 'plaster' });
    }
    f.box(PILASTER, 0.78, 0.26, s.trim, { p: [x, y0 + 0.36, 0.1], bevel: detail > 1 ? 0.04 : 0, mat: 'plaster' });
  }
  // What lies between the pilasters. Whatever is left over becomes wall between the parts.
  const parts = s.floor;
  const rooms = [];
  const spare = W - PILASTER * 2 - parts.reduce((n, p) => n + p[1], 0);
  const gap = flush ? 0 : spare / (parts.length + 1);
  let x = flush ? 0 : PILASTER;
  const pier = (from, to) => to - from > 0.01 && f.group([from, KERB, 0], null, () => f.card(to - from, y0 - KERB, s.trim, { p: [(to - from) / 2, (y0 - KERB) / 2, 0], mat: 'plaster', ny: 2 }));
  for (const [kind, w, more, part] of parts) {
    pier(x, x + gap);
    x += gap;
    f.group([x, 0, 0], null, () => PARTS[kind](f, w, y0, s, more, part));
    rooms.push({ kind, x, w, name: more, top: y0 });
    x += w;
  }
  if (!flush) pier(x, W - PILASTER);
  if (flush) f.tiled('concrete', W, y0, { tint: '#7f7a70', cell: 1.4 });
  return rooms;
}

/** A box that is open to the street, seen from inside: floor, ceiling and two sides. The back is the caller's. */
export function recess(f, w, y0, y1, deep, { side = '#cbb892', floor = '#6a5a48', top = '#e8dcc4', mat = 'plaster', nx = 2, light = 0 } = {}) {
  const [h, m] = [y1 - y0, (y0 + y1) / 2];
  const o = { mat, glow: light };
  f.card(deep, h, side, { p: [0, m, -deep / 2], r: [0, HALF_PI, 0], ny: nx, nx, ...o });
  f.card(deep, h, side, { p: [w, m, -deep / 2], r: [0, -HALF_PI, 0], ny: nx, nx, ...o });
  f.card(w, deep, top, { p: [w / 2, y1, -deep / 2], r: [HALF_PI, 0, 0], nx: nx * 2, ...o });
  f.card(w, deep, floor, { p: [w / 2, y0, -deep / 2], r: [-HALF_PI, 0, 0], nx: nx * 2, ny: nx, ...o, mat: 'wood' });
}

const PARTS = {
  /** A shop window with a painted room behind it. part: how much of the picture's width there is room for. */
  win(f, w, y0, s, name, part = 1) {
    const [y, top, deep] = [KERB + STALL, y0 - 0.04, WINDOW];
    f.box(w, y - KERB, 0.1, shade(s.trim, 0.8), { p: [w / 2, (y + KERB) / 2, 0.0], bevel: 0, mat: 'wood' });
    f.box(w + 0.02, 0.05, 0.16, s.trim, { p: [w / 2, y + 0.02, 0.03], bevel: 0, mat: 'plaster' });
    recess(f, w, y, top, deep, { side: '#a98d62', floor: '#6a4a30', top: '#e8dcc4', nx: 1, light: 0.35 });
    pane(f, `in-${name}`, w, top - y, [w / 2, (y + top) / 2, -deep], part, name === 'basko' && part < 0.4 ? 0.62 : 0);
    const n = w > 3 ? 3 : w > 1.7 ? 2 : 1;
    for (let i = 1; i < n; i++) f.box(0.05, top - y, 0.07, s.trim, { p: [(w * i) / n, (y + top) / 2, 0.0], bevel: 0, mat: 'wood' });
    f.box(w, 0.05, 0.07, s.trim, { p: [w / 2, top - 0.42, 0.0], bevel: 0, mat: 'wood' });
  },
  door(f, w, y0, s, name) {
    const deep = 0.4;
    recess(f, w, KERB, y0, deep, { side: shade(s.trim, 0.7), floor: '#5a564e', top: shade(s.trim, 0.5), nx: 1 });
    f.picture(name, { p: [w / 2, KERB + 1.13, -deep], w: w + 0.01, h: 2.27, glow: 0.5 });
    f.box(w, y0 - 2.36, 0.05, s.trim, { p: [w / 2, (y0 + 2.36) / 2 + 0.0, -deep + 0.03], bevel: 0 });
  },
  flat(f, w, y0, s, color) {
    recess(f, w, KERB, y0, 0.22, { side: shade(s.trim, 0.8), floor: '#6a665e', top: shade(s.trim, 0.5), nx: 1 });
    f.picture('door-c', { p: [w / 2, KERB + 1.12, -0.22], w: w + 0.01, h: 2.25, tint: color, glow: 0.12 });
    f.box(w, y0 - 2.34, 0.05, s.trim, { p: [w / 2, (y0 + 2.34) / 2, -0.2], bevel: 0 });
  },
  wide(f, w, y0, s) {
    recess(f, w, KERB, y0, 0.5, { side: '#b9bfc6', floor: '#4a4a48', top: '#f4f1e8', nx: 1, light: 0.3 });
    for (const k of [0, 1]) f.picture('door-b', { p: [w * (0.25 + k * 0.5), KERB + 1.13, -0.5], w: w / 2 + 0.005, h: 2.27, glow: 0.7 });
    f.box(w, y0 - 2.36, 0.05, '#e2621c', { p: [w / 2, (y0 + 2.36) / 2, -0.46], bevel: 0, glow: 0.4 });
  },
  bay(f, w, y0) {
    const thin = 0.012; // its walls stand that much further in: what lies next door ends exactly where they would be
    f.group([thin, 0, 0], null, () => recess(f, w - thin * 2, KERB, y0, 1.7, { side: '#c9c2b2', floor: '#5c5a56', top: '#e8e2d2', nx: 2, light: 0.16 }));
    for (const x of [0, w]) f.box(0.06, y0 - KERB, 0.06, '#b9b2a2', { p: [x, (y0 + KERB) / 2, 0], bevel: 0, mat: 'plaster' });
    f.card(w, y0 - KERB, '#d9d2c0', { p: [w / 2, (y0 + KERB) / 2, -1.7], mat: 'plaster', nx: 3, ny: 2, glow: 0.2 });
  },
  open() {}, // town-high-counters.js
  flush() {},
};

/** A picture cut off at the sides so that it fills a window of w x h without being squeezed: part = share of its width, from `from` on. */
function pane(f, name, w, h, p, part, from) {
  const a = f.atlas.pictures.get(name);
  const base = f.pos.length / 3;
  f.picture(name, { p, w, h, glow: 0.86, nx: 2 });
  const k = Math.min(1, part);
  for (let i = f.uvAt.length - 3; i >= 0 && f.uvAt[i] >= base; i -= 3) f.uvAt[i + 1] = a.u0 + (from + ((f.uvAt[i + 1] - a.u0) / (a.u1 - a.u0)) * k) * (a.u1 - a.u0);
}

function parapet(f, s, W, H, detail) {
  const trim = s.trim;
  f.box(W + 0.06, 0.14, 0.34, trim, { p: [W / 2, H - 0.68, 0.12], bevel: 0, mat: 'plaster' });
  f.box(W + 0.1, 0.07, 0.42, trim, { p: [W / 2, H - 0.58, 0.14], bevel: 0, mat: 'plaster' });
  if (detail > 1) for (let i = 0; i < Math.round(W / 0.62); i++) f.box(0.12, 0.16, 0.16, trim, { p: [((i + 0.5) * W) / Math.round(W / 0.62), H - 0.83, 0.08], bevel: 0, mat: 'plaster' });
  const cope = (w, x, y) => f.box(w, 0.08, 0.36, '#8f8a80', { p: [x, y + 0.04, -0.12], bevel: 0, mat: 'concrete' });
  const wall = (points, o = {}) => f.slab(points, 0.26, s.wall[1], { p: [0, 0, -0.13], mat: 'brick', ...o });
  const m = W / 2;
  if (s.top === 'step') {
    cope(W, m, H);
    wall([[m - 1.3, H], [m + 1.3, H], [m + 1.3, H + 0.42], [m + 0.7, H + 0.42], [m + 0.7, H + 0.8], [m - 0.7, H + 0.8], [m - 0.7, H + 0.42], [m - 1.3, H + 0.42]]);
    cope(1.5, m, H + 0.8);
    for (const k of [-1, 1]) cope(0.62, m + k * 1.0, H + 0.42);
  } else if (s.top === 'gable') {
    cope(W, m, H);
    wall([[m - W * 0.34, H], [m + W * 0.34, H], [m, H + 1.25]]);
    for (const k of [-1, 1]) f.box(Math.hypot(W * 0.34, 1.25) + 0.1, 0.08, 0.36, '#8f8a80', { p: [m + k * W * 0.17, H + 0.66, -0.12], r: [0, 0, -k * Math.atan2(1.25, W * 0.34)], bevel: 0, mat: 'concrete' });
  } else if (s.top === 'curve') {
    cope(W, m, H);
    const arc = Array.from({ length: 9 }, (_, i) => [m + Math.cos((i / 8) * Math.PI) * 1.35, H + Math.sin((i / 8) * Math.PI) * 0.8]);
    wall(arc);
    if (detail) for (let i = 0; i < 8; i++) { const [a, b] = [arc[i], arc[i + 1]]; f.box(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.05, 0.08, 0.34, trim, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.12], r: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], bevel: 0, mat: 'plaster' }); }
  } else if (s.top === 'twin') {
    cope(W, m, H);
    for (const x of [0.3, W - 0.3]) {
      f.box(0.6, 0.5, 0.34, s.wall[1], { p: [x, H + 0.25, -0.13], bevel: 0, mat: 'brick' });
      f.box(0.7, 0.08, 0.42, trim, { p: [x, H + 0.54, -0.13], bevel: 0, mat: 'plaster' });
      if (detail) f.ball(0.17, trim, { p: [x, H + 0.74, -0.13], seg: 8, mat: 'plaster' });
    }
  } else cope(W, m, H);
}

/** Striped cloth over the board, on two arms. Its lower edge is well above everybody's head. */
function awning(f, W, [a, b]) {
  const n = Math.round(W / 0.46);
  const w = (W - 0.3) / n;
  const [y0, y1, out] = [3.86, 3.42, 0.95];
  const l = Math.hypot(y0 - y1, out);
  const tilt = Math.atan2(y0 - y1, out);
  for (let i = 0; i < n; i++) {
    const x = 0.15 + (i + 0.5) * w;
    const tone = i % 2 ? a : b;
    f.card(w, l, tone, { p: [x, (y0 + y1) / 2, out / 2 + 0.02], r: [-HALF_PI + tilt, 0, 0], mat: 'cloth', glow: 0.12 });
    f.card(w, l, shade(tone, 0.6), { p: [x, (y0 + y1) / 2 - 0.012, out / 2 + 0.02], r: [HALF_PI + tilt, 0, 0], mat: 'cloth', glow: 0.25 });
    f.card(w, 0.2, tone, { p: [x, y1 - 0.1, out + 0.02], mat: 'cloth', glow: 0.16 });
    if (!f.least) f.card(w, 0.2, shade(tone, 0.6), { p: [x, y1 - 0.1, out + 0.012], r: [0, Math.PI, 0], mat: 'cloth', glow: 0.2 }); // from below one sees it from behind
  }
  for (const x of [0.15, W - 0.15]) f.box(0.04, 0.04, out, '#3a3a3c', { p: [x, y1 - 0.02, out / 2], bevel: 0 });
}

export function pipe(f, x, z, y0, y1, color = '#1f2022') {
  f.cyl(0.05, 0.05, y1 - y0, color, { p: [x, (y0 + y1) / 2, z], seg: 6, open: true, mat: 'paint' });
  f.box(0.2, 0.2, 0.18, color, { p: [x, y1, z], bevel: 0, mat: 'paint' });
}

/** The sides nobody was meant to see: plain brick, years of soot, a small window for the bathroom, and what town-high-walls.js hangs there. */
function flanks(f, h, s, W, H, detail) {
  const D = h.x1 - h.x0;
  const [south, north] = sidesOf(h);
  const side = (p, yaw, y0, isSouth, window) => {
    if (y0 >= H) return;
    const plain = y0 > 0 || hasMural(h, isSouth); // a window would look out of the painting's eye
    f.group([p[0], 0, p[1]], [0, yaw, 0], () => {
      f.group([0, y0, 0], null, () => f.tiled('stock', D, H - y0, { tint: '#86694a', cell: detail > 1 ? 1.4 : 3, holes: plain || f.least > 0.15 ? [] : [[D - 2.1, D - 1.2, 4.2, 5.3]] }));
      if (y0) return;
      if (!plain) sash(f, window, D - 1.65, 4.2, '#8f8a80', { w: 0.9, h: 1.1 });
      hang(f, h, isSouth, H, detail);
    });
  };
  side([h.x0, h.z1], 0, south, true, 'w-lamp');
  side([h.x1, h.z0], Math.PI, north, false, 'w-blind');
}

/** The back of a house: whoever lives in the yard behind sees it, and nobody else. */
export function behind(f, h) {
  const W = h.z1 - h.z0;
  const H = heightOf(h);
  const n = Math.max(1, Math.round(W / 2.6));
  const kinds = ['w-dark', 'w-lamp', 'w-plant', 'w-dark', 'w-telly', 'w-nan'];
  const holes = [];
  for (let i = 0; i < h.floors - 1; i++) for (let k = 0; k < n; k++) { const x = (W * (k + 0.5)) / n; holes.push([x - 0.5, x + 0.5, GROUND + STOREY * i + 0.7, GROUND + STOREY * i + 2.2]); }
  const back = h.face > 0 ? [[h.x0, 0, h.z0], -HALF_PI] : [[h.x1, 0, h.z1], HALF_PI];
  f.group(back[0], [0, back[1], 0], () => {
    f.tiled('stock', W, H, { tint: '#86694a', cell: 2.4, holes: f.least > 0.15 ? [] : holes });
    holes.forEach((q, i) => sash(f, kinds[(i * 5 + h.key.length) % 6], (q[0] + q[1]) / 2, q[2], '#8f8a80'));
    f.picture('door-c', { p: [W * 0.3, 1.05, 0.02], tint: ['#3f5a4a', '#5a3a3a', '#3a4a6a'][h.key.length % 3] });
    f.box(1.1, 0.08, 0.5, '#6a665e', { p: [W * 0.3, 2.22, 0.22], bevel: 0, mat: 'concrete' });
    pipe(f, W * 0.41, 0.04, 0, H - 0.5);
    pipe(f, W * 0.02 + 0.06, 0.04, 0, 5.2, '#6a655c');
    hangBack(f, h.key, W, H);
  });
}

function roof(f, h, s, H, detail) {
  const [w, d] = [h.x1 - h.x0, h.z1 - h.z0];
  f.card(w, d, '#3a3a3e', { p: [(h.x0 + h.x1) / 2, H - 0.45, (h.z0 + h.z1) / 2], r: [-HALF_PI, 0, 0], mat: 'asphalt', wet: 0.8 });
  // The inside of the parapet, for whoever looks across from upstairs, and the wall between two houses.
  f.box(0.2, 0.5, d, '#6d553c', { p: [h.face > 0 ? h.x1 - 0.36 : h.x0 + 0.36, H - 0.22, (h.z0 + h.z1) / 2], bevel: 0, mat: 'brick' });
  if (!s.chimney) return;
  const [x, z] = [h.face > 0 ? h.x1 - 2.4 : h.x0 + 2.4, h.face > 0 ? h.z0 + 0.4 : h.z1 - 0.4];
  f.box(1.3, 1.9, 0.6, '#7a4a38', { p: [x, H + 0.4, z], bevel: 0, mat: 'brick', to: '#4a3028' });
  f.box(1.44, 0.12, 0.74, '#8f8a80', { p: [x, H + 1.38, z], bevel: 0, mat: 'concrete' });
  const pots = detail ? 3 : 2;
  for (let i = 0; i < pots; i++) f.cyl(0.1, 0.13, 0.42, '#a8593c', { p: [x + (i - (pots - 1) / 2) * 0.38, H + 1.64, z], seg: 6, mat: 'brick' });
}
