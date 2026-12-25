// Camlock, near and far: big things are built twice by the same code, once in full and once without small parts and with few
// corners, and only one of the two is in the picture. That halves what a look down the whole street costs.
//
// Measured, worst of 24 views, these three parts together: high 25 calls and 61,000 triangles, medium 24 and 41,000, low 19 and
// 30,000 (allowed: 35 and 65,000, 27 and 45,000, 20 and 30,000, which is half of what the whole town may cost).
//
// The way of the High Street, the railway and the ground to Roblox (tools/roblox/scenery.mjs takes them as they are on `high`):
// - Groups: what stands still is merged there by stuff and by picture and cut into meshes of at most 20,000 triangles. The pieces
//   made here are for the page only. Far versions join the scene with the first picture, so an exporter finds everything once.
// - Pictures: one canvas of six sheets of 1024 px (town-high-paint.js says what is on which); no picture crosses the edge of a
//   sheet, and `map.userData.sheet` is their size. Everything else is plain stuff in its own colour: MaterialVariants.
// - `paint` (sharedPaint) is the only see-through mesh: lettering, bills, ivy, shutter art and the pools of light on the road.
// - Meshes with a name of their own move: `doner` turns, `clock` is told the time, `train` drives along x, `sparks` fly (a
//   ParticleEmitter there), `tired` is the glass and the pools of light of the lamps that flicker: seen or not seen. The code that moves them is in town-high.js, town-high-station.js and town-rail-train.js.
// - Light: lamplight is baked into the colours of the corners and comes along. Halos exist only as a shader: there a small
//   neon part and, for the few worth it, a PointLight at the points of `lamps()`; `tired` ones flicker. Wet ground mirrors the
//   sky here by its roughness, which Roblox can do as well.
import { THREE } from '../kit.js';
import { Flat } from './estate-flat.js';
import { bead } from './town-high-shapes.js';

const base = Flat.prototype;
const cache = new Map();
/** A box without its back (-z), which nobody sees when it sits on a wall. */
function shell(w, h, d) {
  const key = `${w},${h},${d}`;
  if (!cache.has(key)) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.setIndex([...g.index.array].slice(0, 30));
    cache.set(key, g);
  }
  return cache.get(key);
}

/** On a flat whose boxes all sit on walls: they lose their backs. on = false: from here on they are whole again. See also `free`. */
export function onWall(f, on = true) {
  f.onWall = on;
  if (on && !f.least) f.box = (w, h, d, color, o = {}) => (f.onWall && o.bevel === 0 ? f.add(shell(w, h, d), color, o) : base.box.call(f, w, h, d, color, o));
  return f;
}

/** What `draw` adds hangs or stands free: there one can walk round a box, so it keeps its back. */
export function free(f, draw) {
  const was = f.onWall;
  f.onWall = false;
  draw();
  f.onWall = was;
}

/** Makes a flat leave out what is smaller than `least` metres, unless it shines, and draw round things with few corners. */
export function coarse(f, least) {
  const thin = least * 0.4;
  const shines = (o) => (o.glow || 0) >= 1;
  const skip = (long, wide, o) => (long < least || wide < thin) && !shines(o);
  const few = (n, r) => Math.max(3, Math.min(r * 2 < least ? 3 : 8, Math.round((n || 12) * 0.55)));
  f.least = least;
  f.box = (w, h, d, color, o = {}) => {
    const [long, wide] = [w, h, d].sort((a, b) => b - a);
    if (skip(long, wide, o)) return f;
    // A board on a wall is as good as its front.
    if (f.onWall && d <= thin * 1.5) return base.card.call(f, w, h, color, { ...o, p: undefined, nx: 1, ny: 1, ...front(o, d) });
    return f.onWall ? f.add(shell(w, h, d), color, o) : base.box.call(f, w, h, d, color, { ...o, bevel: 0 });
  };
  f.cyl = (a, b, h, color, o = {}) => (skip(Math.max(h, a * 2, b * 2), Math.max(a, b) * 2, o) ? f : base.cyl.call(f, a, b, h, color, { ...o, seg: few(o.seg, Math.max(a, b)) }));
  f.ball = (r, color, o = {}) => (skip(r * 2, r * 2, o) ? f : bead(f, r * 1.05, color, { ...o, fine: r > 0.6 ? 2 : r > 0.16 ? 1 : 0 }));
  f.capsule = (r, len, color, o = {}) => {
    if (skip(len + r * 2, r * 2, o)) return f;
    const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    return bead(f, r * 1.1, color, { ...o, s: [s[0], (s[1] * (len / 2 + r)) / r, s[2]], fine: r > 0.12 ? 1 : 0 });
  };
  f.torus = (r, tube, color, o = {}) => (skip(r * 2, tube * 2, o) ? f : f.add(new THREE.TorusGeometry(r, tube, 3, Math.max(5, Math.min(9, Math.round((o.seg || 14) * 0.6))), o.arc || Math.PI * 2), color, o));
  f.dome = (r, color, o = {}) => (skip(r * 2, r * 2, o) ? f : f.add(new THREE.SphereGeometry(r, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2), color, o));
  f.lathe = (points, color, o = {}) => base.lathe.call(f, points, color, { ...o, seg: 6 });
  f.pipe = (points, r, color, o = {}) => (r * 2 < thin && !shines(o) ? f : base.pipe.call(f, points, r, color, { ...o, seg: Math.max(3, Math.round((o.seg || 12) * 0.5)), sides: 3 }));
  f.slab = (points, depth, color, o = {}) => {
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    return skip(Math.max(w, h), Math.min(w, h), o) ? f : base.slab.call(f, points, depth, color, { ...o, bevel: 0 });
  };
  f.card = (w, h, color, o = {}) => (skip(Math.max(w, h), Math.min(w, h), o) ? f : base.card.call(f, w, h, color, { ...o, nx: Math.ceil((o.nx || 1) / 2), ny: Math.ceil((o.ny || 1) / 2) }));
  f.picture = (name, o = {}) => { const a = f.atlas.pictures.get(name); return Math.max(o.w || a.w, o.h || a.h) < least * 2 && !shines(o) ? f : base.picture.call(f, name, o); };
  f.tiled = (name, w, h, o = {}) => base.tiled.call(f, name, w, h, { ...o, cell: Math.max(o.cell || 0.4, 1) * 1.6 });
  return f;
}
/** Where the front of a box d deep with these options is. */
function front(o, d) {
  const [x, y, z] = o.p || [0, 0, 0];
  const at = new THREE.Vector3(0, 0, d / 2).applyEuler(new THREE.Euler(...(o.r || [0, 0, 0])));
  return { p: [x + at.x, y + at.y, z + at.z] };
}

const ROUND = 0.8; // metres from the free end of a row of houses: so far one can see round the corner what sticks out in front
/** What `draw` adds is there for the street alone. ends: [north, south], where the house ends and no neighbour begins, or null. See `fromBehind`. */
export function toStreet(f, draw, [north, south] = [null, null]) {
  const from = f.idx.length;
  draw();
  (f.street ||= []).push({ from, to: f.idx.length, z0: north === null ? -Infinity : north + ROUND, z1: south === null ? Infinity : south - ROUND });
}
/** The far version for somebody behind the house: the same corners with fewer triangles, without all that looks at the street or is there for it alone. */
function fromBehind({ pos, idx, street = [] }, whole, east) {
  const left = [];
  const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < idx.length; i += 3) {
    [A, B, C].forEach((v, k) => v.fromArray(pos, idx[i + k] * 3));
    const z = (A.z + B.z + C.z) / 3;
    if (street.some((s) => i >= s.from && i < s.to && z > s.z0 && z < s.z1)) continue;
    const looks = B.sub(A).cross(C.sub(A)).normalize().x;
    if ((east ? looks : -looks) < 0.98) left.push(idx[i], idx[i + 1], idx[i + 2]); // anything rounder shows a side of itself in the passages
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(whole.attributes)) g.setAttribute(name, list);
  g.setIndex(left);
  return g;
}

const VAST = 1e5;
/**
 * Shows `near` from close by and `off` from more than `metres` away. east: from which side of the plane x = `at` it can be seen
 * in full at all (true, false, or null = all round); from the other side it is `off` with the triangles of `behind`. Town.see in
 * town-frame.js only knows how to leave things out, so what it gets is a switch. `off` joins the scene with the first picture:
 * whoever copies the town without looking at it, such as tools/roblox/scenery.mjs, finds everything once.
 */
export function swap(town, near, off, metres, east = null, at = 0, behind = null) {
  const ball = new THREE.Box3().setFromObject(near).getBoundingSphere(new THREE.Sphere());
  off.removeFromParent();
  const whole = behind && off.children[0].geometry;
  let close = true;
  const show = (here) => {
    if (!off.parent) town.above.add(off);
    near.visible = close && here;
    off.visible = !near.visible;
    if (behind) off.children[0].geometry = here ? whole : behind;
  };
  town.pieces.push({ at: ball.center, r: ball.radius, far: metres, g: { set visible(v) { close = v; if (east === null) show(true); } } });
  if (east !== null) town.pieces.push({ ...half(east, at), g: { set visible(v) { show(v); } } });
}

/** What can only be seen by somebody east (or west) of the plane x = at. */
export const onlyFrom = (town, g, east, at) => town.pieces.push({ ...half(east, at), g });
/** Half of the world is a ball so large that its side is straight. */
const half = (east, at) => ({ at: { x: east ? VAST : -VAST, y: 0, z: 0 }, r: 0, far: VAST + (east ? -at : at) });

/** detail: how much of its ornaments a thing gets near by; rough: from what size on they count even there; metres: how near that is; least: the same as rough for the far version. */
export const LEVELS = {
  high: { detail: 2, rough: 0, metres: 10, least: 0.2 },
  medium: { detail: 1, rough: 0.05, metres: 8, least: 0.26 },
  low: { detail: 0, rough: 0.09, metres: 3, least: 0.34 },
};
export const levelOf = (town) => LEVELS[town.quality] || LEVELS.high;
const DARK = { halo() {} };

const films = new WeakMap();
const SHARERS = 3; // town-ground.js, town-high.js, town-rail.js
/**
 * Everything see-through of the ground, the street and the railway: lettering, bills, panes, the lamps' light on the road. It
 * all comes from the same pictures, so it is one mesh. Whoever has drawn his part into `paint` says done(); the last one makes it.
 * With it comes a small second one, see `tired`; lit(true or false) puts that on and out.
 */
export function sharedPaint(town, atlas) {
  if (!films.has(town)) {
    const film = { flat: town.flat(atlas), tired: town.flat(atlas), left: SHARERS, lit: null };
    film.flat.glass.tired = film.tired.glass;
    films.set(town, film);
  }
  const film = films.get(town);
  const done = () => {
    if (--film.left) return;
    town.piece(film.flat, { fill: 0.1 }).name = 'paint';
    [film.lit] = town.piece(film.tired, { fill: 0.1 }).children;
    film.lit.name = 'tired';
  };
  return { paint: film.flat.glass, done, lit: (on) => { if (film.lit) film.lit.visible = on; } };
}

/** draw(flat) adds what only shows while the tired lamps burn: lit glass, light on the ground. Where it belongs stays with `f`. */
export function tired(f, draw) {
  const to = f.glass.tired;
  if (!to) return; // a far version: the near one has it already
  to.stack.push(f.stack[f.stack.length - 1]);
  draw(to);
  to.stack.pop();
}

/**
 * Builds a piece of scenery twice and lets the distance decide which one shows: draw(flat, detail, near, town) is called for
 * both; the far one gets a town that takes no halos, because there is only one set of them. paint: a flat for everything
 * see-through (see `sharedPaint`). It never changes with the distance: a mural that comes and goes is the first thing one
 * would notice. wall: its boxes sit on walls.
 * east, at: see `swap`. The rest is for Town.piece.
 */
export function twice(town, atlas, name, draw, { paint, wall = false, east = null, at = 0, metres = 0, ...o } = {}) {
  const level = levelOf(town);
  let behind = null;
  const make = (near) => {
    const f = town.flat(atlas);
    f.glass = near ? paint : town.flat(atlas);
    if (wall) onWall(f);
    const size = near ? level.rough : level.least;
    if (size) coarse(f, size);
    draw(f, near ? level.detail : 0, near, near ? town : DARK);
    f.glass = null;
    const g = town.piece(f, { fill: 0.12, ...o });
    g.name = near ? name : `${name} far`;
    if (!near && east !== null) behind = fromBehind(f, g.children[0].geometry, east);
    return g;
  };
  swap(town, make(true), make(false), metres || level.metres, east, at, behind);
}
