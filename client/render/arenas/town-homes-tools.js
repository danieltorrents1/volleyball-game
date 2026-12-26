// Things that the water, the market, the wharf and the homes of Camlock are all built with. Every function draws into a Flat
// (estate-flat.js) round the origin of its current group.
import { THREE, shade } from '../kit.js';

export const HALF_PI = Math.PI / 2;
export const TAU = Math.PI * 2;
export const FLAT_UP = [-HALF_PI, 0, 0];

/** Colours that come back everywhere, and what they are made of (for Town.flat). */
export const TONE = {
  iron: '#23282b', steel: '#8c9096', dark: '#3c4146', stone: '#a39e92', lead: '#565a62', slate: '#4a4d5c', white: '#d9d6cc', wood: '#6e4d33', plank: '#8a6844', rubber: '#1a1a1c', soil: '#33261c', brass: '#c8a24a', cream: '#e8dfc6',
};
export const MADE_OF = {
  [TONE.iron]: 'paint', [TONE.steel]: 'metal', [TONE.dark]: 'paint', [TONE.stone]: 'concrete', [TONE.lead]: 'metal', [TONE.slate]: 'tile', [TONE.white]: 'paint', [TONE.wood]: 'wood', [TONE.plank]: 'wood', [TONE.rubber]: 'rubber', [TONE.soil]: 'asphalt',
};
export const BRICK = { stock: '#8d6f4c', red: '#7c4234', soot: '#5c4a3e' };

/** A box from corner to corner, as the map gives them. o.bevel is 0 unless asked for: most of them are seen from afar. */
export const block = (f, x0, x1, y0, y1, z0, z1, color, o = {}) => f.box(x1 - x0, y1 - y0, z1 - z0, color, { bevel: 0, ...o, p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });

/** Is this the version for afar? See `flatFor` in town-homes-far.js. */
export const afar = (f) => f.least >= 0.2;
/** Where the picture in a window belongs: d metres behind the front, or from afar just before it, because there the wall has no hole. */
export const setBack = (f, d) => (afar(f) ? 0.025 : -d);

/**
 * A w x h wall facing +z, its lower left corner at the origin, with openings [x0, x1, y0, y1]. Like Flat.tiled for what the kit draws
 * itself (brick, plaster), but cut into as few pieces as the openings allow: a front with sixty windows needs a sixth of the triangles.
 * cell: the longest piece, so that lamplight shows. A dark card behind it hides hairlines where pieces of different length meet.
 * panes: openings that are filled with a picture, see `setBack`.
 */
export function wall(f, w, h, color, { mat = 'brick', holes: open = [], panes = [], cell = 2.4, cutY = [0.55], back = true } = {}) {
  const holes = afar(f) ? open : [...open, ...panes];
  const ys = [...new Set([0, h, ...cutY, ...holes.flatMap((q) => [q[2], q[3]])].filter((y) => y >= 0 && y <= h).map((y) => +y.toFixed(3)))].sort((a, b) => a - b);
  const pos = [];
  const idx = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    const m = (ys[j] + ys[j + 1]) / 2;
    const inside = holes.filter((q) => m > q[2] && m < q[3]).sort((a, b) => a[0] - b[0]);
    const runs = [];
    let at = 0;
    for (const q of inside) {
      if (q[0] > at + 1e-3) runs.push([at, q[0]]);
      at = Math.max(at, q[1]);
    }
    if (at < w - 1e-3) runs.push([at, w]);
    const rows = Math.max(1, Math.ceil((ys[j + 1] - ys[j]) / (cell * 1.4)));
    for (let r = 0; r < rows; r++) {
      const [y0, y1] = [r, r + 1].map((k) => ys[j] + ((ys[j + 1] - ys[j]) * k) / rows);
      for (const [a, b] of runs) {
        const n = Math.max(1, Math.ceil((b - a) / cell - 0.01));
        const k = pos.length / 3;
        for (let i = 0; i <= n; i++) pos.push(a + ((b - a) * i) / n, y0, 0, a + ((b - a) * i) / n, y1, 0);
        for (let i = 0; i < n; i++) idx.push(k + i * 2, k + i * 2 + 2, k + i * 2 + 3, k + i * 2, k + i * 2 + 3, k + i * 2 + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setIndex(idx);
  f.add(g, color, { mat });
  if (back && holes.length) f.card(w - 0.02, h - 0.02, shade(color, 0.4), { p: [w / 2, h / 2, -0.16] });
  return f;
}

/** A bar from a to b. sides: 4 looks square, 6 round. */
/** keep: also from afar, where thin things are left out, see `coarse` in town-high-levels.js. */
export function strut(f, a, b, r, color, o = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d) || 1e-6;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0] / l, d[1] / l, d[2] / l));
  const cyl = o.keep ? Object.getPrototypeOf(f).cyl : f.cyl;
  cyl.call(f, r, r, l, color, { seg: 5, open: true, ...o, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q: [q.x, q.y, q.z, q.w] });
}

/** Draws into the see-through part of f, in the group f is in. */
export function through(f, fn) {
  f.glass.stack.push(f.stack[f.stack.length - 1]);
  fn(f.glass);
  f.glass.stack.pop();
}

/** The dark strip where something heavy stands on wet ground: a frame of `d` metres round the rectangle, just over the floor. */
export function footDark(f, x0, x1, z0, z1, d = 0.45, y = 0.014, sides = 'nsew') {
  const strip = (x, z, w, yaw) => f.decal('foot', { p: [x + Math.sin(yaw) * d / 2, y, z + Math.cos(yaw) * d / 2], r: [-HALF_PI, 0, yaw + Math.PI], w, h: d });
  const [w, l, x, z] = [x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2];
  if (sides.includes('n')) strip(x, z0, w, Math.PI);
  if (sides.includes('s')) strip(x, z1, w, 0);
  if (sides.includes('w')) strip(x0, z, l, -HALF_PI);
  if (sides.includes('e')) strip(x1, z, l, HALF_PI);
}

/** Cloth in stripes between two edges: a and b are [x, y, z] of the left end of its upper and lower edge, w its width along x. Seen from both sides. */
export function awning(f, w, a, b, n, colors, o = {}) {
  const pos = [];
  const away = b[2] < a[2]; // it slopes to the back: then the other side is the upper one
  const quad = (x0, x1, up) => {
    const list = [[x0, a[1], a[2]], [x0, b[1], b[2]], [x1, b[1], b[2]], [x1, a[1], a[2]]];
    const order = up !== away ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) pos.push(...list[i]);
  };
  for (const up of afar(f) ? [true] : [true, false]) { // from afar it is too low to look under it
    colors.forEach((color, k) => {
      pos.length = 0;
      for (let i = k; i < n; i += colors.length) quad(a[0] + (i * w) / n, a[0] + ((i + 1) * w) / n, up);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map(() => 0), 3));
      g.computeVertexNormals();
      f.add(g, up ? color : shade(color, 0.72), { mat: 'cloth', ...o, glow: up ? o.glow || 0 : (o.glow || 0) + 0.12 });
    });
  }
}
/** The teeth that hang from an awning's edge: h deep, from (x, y, z) along x. Seen from both sides, four triangles each; from afar they are square. */
export function valance(f, w, [x, y, z], h, n, colors, o = {}) {
  const s = w / n;
  const [shape, faces] = f.least > 0.08 ? [[[0, 0], [0, -h * 0.84], [1, -h * 0.84], [1, 0]], [[0, 1, 3], [3, 1, 2]]]
    : [[[0, 0], [0, -h * 0.55], [0.25, -h], [0.75, -h], [1, -h * 0.55], [1, 0]], [[0, 1, 5], [5, 1, 4], [1, 2, 4], [4, 2, 3]]];
  colors.forEach((color, k) => {
    for (const front of [true, false]) {
      const pos = [];
      for (let i = k; i < n; i += colors.length) {
        const at = shape.map(([u, v]) => [x + (i + u) * s, y + v, z]);
        for (const [a, b, c] of faces) pos.push(...at[a], ...at[front ? b : c], ...at[front ? c : b]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? (front ? 1 : -1) : 0)), 3));
      f.add(g, front ? color : shade(color, 0.8), { mat: 'cloth', ...o });
    }
  });
}

/** Points of a wire that hangs between a and b. */
export const sagging = (a, b, sag, n = 8) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
});
/** A picture on something thin that hangs or stands free: once more on its back. */
export function bothSides(f, name, { r = [0, 0, 0], ...o }) {
  f.picture(name, { ...o, r }).picture(name, { ...o, r: [r[0], Math.PI, -r[2]] });
}
/** A light bulb, s metres wide: hundreds of them hang in this town, so from afar it has the fewest triangles that still look round. */
export function lightbulb(f, s, color, p) {
  if (!afar(f)) return f.box(s, s * 1.5, s, color, { p, glow: 1.7, bevel: 0 });
  return f.add(BUD, color, { p, s: [s * 0.62, s * 0.85, s * 0.62], glow: 1.7 });
}
/** A wire with bulbs on it. bulb(p, i) may add a glow. */
export function lampString(f, a, b, sag, bulbs, { colors = ['#ffe2a4'], size = 0.07, bulb = null } = {}) {
  const points = sagging(a, b, sag);
  for (let i = 0; i + 1 < points.length; i++) strut(f, points[i], points[i + 1], 0.012, TONE.rubber, { seg: 3 });
  for (let i = 0; i < bulbs; i++) {
    const u = (i + 0.5) / bulbs;
    const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u) - size, a[2] + (b[2] - a[2]) * u];
    lightbulb(f, size, colors[i % colors.length], p);
    bulb?.(p, i);
  }
}

/** Flat faces through these corners, seen from the side they turn to anticlockwise. */
export function facets(f, corners, faces, color, o) {
  for (const face of faces) {
    const pts = face.map((i) => corners[i]);
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pts.flatMap(() => n.map((k) => k / l)), 3));
    g.setIndex(pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
    f.add(g, color, o);
  }
}

/** A brick box with a coping, planted: x0..x1, z0..z1, h high. grow(f, w, d) draws what grows, from the top of the soil. */
export function planter(f, x0, x1, z0, z1, h, color, grow) {
  const [w, d] = [x1 - x0, z1 - z0];
  f.group([(x0 + x1) / 2, 0, (z0 + z1) / 2], null, () => {
    f.box(w, h - 0.07, d, color, { mat: 'brick', p: [0, (h - 0.07) / 2, 0], bevel: 0.015 });
    for (const s of [-1, 1]) {
      f.box(w, 0.07, 0.22, TONE.stone, { p: [0, h - 0.035, s * (d / 2 - 0.11)], bevel: 0.015 });
      f.box(0.22, 0.07, d - 0.44, TONE.stone, { p: [s * (w / 2 - 0.11), h - 0.035, 0], bevel: 0.015 });
    }
    f.box(w - 0.4, 0.04, d - 0.4, TONE.soil, { p: [0, h - 0.05, 0], bevel: 0 });
    f.group([0, h - 0.03, 0], null, () => grow(f, w - 0.5, d - 0.5));
  });
}

/** Leaves on crossed cards, h high: any see-through plant of the atlas. */
export function bush(f, name, w, h, o = {}) {
  for (let i = 0; i < (o.n || 2); i++) {
    const yaw = (o.turn || 0) + (i * Math.PI) / (o.n || 2);
    for (const s of [0, Math.PI]) f.decal(name, { p: [0, h / 2, 0], r: [0, yaw + s, 0], w, h, tint: o.tint });
  }
}

const LUMP = new THREE.IcosahedronGeometry(1, 0);
const BUD = new THREE.OctahedronGeometry(1, 0);
/** A lump of leaves, or a flower: a handful of triangles each, because there are hundreds of them. */
export const lump = (f, r, color, p, o = {}) => f.add(afar(f) ? BUD : LUMP, color, { mat: 'foliage', ...o, p, s: o.s ? o.s.map((k) => k * r) : r });
export const bud = (f, r, color, p, o = {}) => f.add(BUD, color, { glow: 0.2, ...o, p, s: r });

/** A wheelie bin, its front to +z. */
export function bin(f, color, k = 1) {
  f.group([0, 0, 0], null, () => {
    f.box(0.5, 0.88, 0.56, color, { mat: 'plastic', p: [0, 0.52, 0], bevel: 0 });
    f.box(0.58, 0.07, 0.66, shade(color, 0.7), { mat: 'plastic', p: [0, 0.99, 0.01], bevel: 0 });
    f.box(0.3, 0.05, 0.05, shade(color, 0.55), { p: [0, 0.93, -0.32], bevel: 0 });
    for (const s of [-1, 1]) f.cyl(0.1, 0.1, 0.07, TONE.rubber, { p: [s * 0.22, 0.1, -0.2], r: [0, 0, HALF_PI], seg: 7 });
  }, k);
}

/** A flowerpot, r wide, with a plant on crossed cards in it: 'leafy', 'blooms-red' or 'blooms-gold'. Cheap enough for dozens. */
export function pot(f, r, { clay = '#9a5236', grows = 'leafy', h = r * 1.5, k = 1, turn = 0 } = {}) {
  f.cyl(r, r * 0.7, h, clay, { p: [0, h / 2, 0], seg: 6, open: true });
  f.disc(r * 0.98, TONE.soil, { p: [0, h * 0.86, 0], seg: 6 });
  f.group([0, h * 0.8, 0], null, () => bush(f, grows, r * 4.2 * k, r * 3.4 * k, { turn }));
}

/** A satellite dish on its bracket; it looks out along +z and up, turned aside by `turn`. */
export function dish(f, turn = 0.5, r = 0.27) {
  if (f.least > 0.2) return f.group([0, 0, 0.2], [0.42, turn, 0], () => f.disc(r, '#c4c6c8', { r: [HALF_PI, 0, 0], seg: 6 }));
  f.group([0, 0, 0.17], [0.42, turn, 0], () => {
    f.cyl(r, r * 0.35, 0.07, '#8f9296', { r: [HALF_PI, 0, 0], seg: 10, open: true });
    f.disc(r, '#c4c6c8', { p: [0, 0, 0.034], r: [HALF_PI * 2, 0, 0], seg: 10 });
    f.disc(r, '#c4c6c8', { p: [0, 0, 0.034], r: [HALF_PI, 0, 0], seg: 10 });
    f.box(0.03, 0.03, 0.24, TONE.dark, { p: [0, -r * 0.5, 0.13], r: [-0.45, 0, 0], bevel: 0 });
  });
  f.box(0.05, 0.05, 0.2, TONE.dark, { p: [0, 0, 0.08], bevel: 0 });
  return f;
}

// ------------------------------------------------------------------------------------------------
// Pieces that change

const KEEP = [['position', 3], ['normal', 3], ['color', 3], ['glow', 3], ['uv', 2]];

/** One geometry out of many of the same kind. */
export function joined(list) {
  const g = new THREE.BufferGeometry();
  const count = list.reduce((n, q) => n + q.attributes.position.count, 0);
  for (const [name, size] of KEEP) {
    const all = new Float32Array(count * size);
    let at = 0;
    for (const q of list) {
      all.set(q.attributes[name].array, at);
      at += q.attributes[name].array.length;
    }
    g.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const index = new Uint32Array(list.reduce((n, q) => n + q.index.count, 0));
  let [at, base] = [0, 0];
  for (const q of list) {
    const from = q.index.array;
    for (let i = 0; i < from.length; i++) index[at + i] = from[i] + base;
    at += from.length;
    base += q.attributes.position.count;
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  if (count) g.computeBoundingSphere();
  return g;
}

/**
 * Several Flats in one mesh, and one more for what is see-through. Each has a place of its own and can be drawn anew or left out
 * without baking the others again: that is how a house gets a new door while somebody walks past.
 */
export class Slots {
  /** film: who takes what is see-through, as a list of geometries, instead of a mesh for it; false: nobody needs it. */
  constructor(town, { fill = 0.12, cast = false, light = town.lamps.at, name = '', film = null } = {}) {
    Object.assign(this, { town, fill, cast, light, film });
    this.solid = [];
    this.seen = [];
    this.group = new THREE.Group();
    this.group.name = name;
    this.meshes = null;
  }

  /** What stands in place i: a Flat of Town.flat, or null for nothing. light: only if it brings lamps of its own. */
  set(i, f, light = this.light) {
    const make = (flat, transparent) => (flat && !flat.empty ? flat.bake(light, this.fill).mesh(this.town.kit, { transparent, cast: false, fixed: true }) : null);
    const [a, b] = [make(f, false), this.film === false ? null : make(f?.glass, true)];
    this.solid[i] = a?.geometry || null;
    this.seen[i] = b?.geometry || null;
    if (!this.meshes) this.meshes = [null, null];
    for (const [k, mesh] of [a, b].entries()) {
      if (!mesh || this.meshes[k] || (k && this.film)) continue;
      mesh.castShadow = this.cast && !k;
      mesh.receiveShadow = !k;
      mesh.renderOrder = k ? 2 : 1;
      mesh.name = this.group.name;
      this.meshes[k] = mesh;
      this.group.add(mesh);
    }
    return this;
  }

  /** Puts the places together. Call once after the last `set`. */
  join() {
    if (this.film) this.film(this.seen.filter(Boolean));
    for (const [k, list] of [this.solid, this.seen].entries()) {
      const mesh = this.meshes?.[k];
      if (!mesh) continue;
      const there = list.filter(Boolean);
      mesh.visible = there.length > 0;
      if (!there.length) continue;
      const old = mesh.geometry;
      mesh.geometry = joined(there);
      if (!there.includes(old)) old.dispose();
    }
    return this.group;
  }
}

/** A light that adds a few lamps to somebody else's: [{ p, c, k, reach }]. For Slots.set. */
export const withLamps = (light, lamps) => (x, y, z, nx, ny, nz, out) => {
  light(x, y, z, nx, ny, nz, out);
  for (const s of lamps) {
    const [dx, dy, dz] = [s.p[0] - x, s.p[1] - y, s.p[2] - z];
    const d2 = dx * dx + dy * dy + dz * dz;
    const fall = 1 / (1 + d2 / (s.reach * s.reach));
    if (fall < 0.06) continue;
    const k = s.k * fall * fall * (0.35 + 0.65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + 1e-6)));
    out[0] = Math.min(1.5, out[0] + s.c[0] * k);
    out[1] = Math.min(1.4, out[1] + s.c[1] * k);
    out[2] = Math.min(1.3, out[2] + s.c[2] * k);
  }
  return out;
};
