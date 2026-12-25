// What every recipe works with: the four drawing systems, a source of random numbers, the camera, the ground,
// and a few ways of throwing handfuls of things about.
import { Batch, THREE, seeded } from '../kit.js';
import { Ribbons } from './ribbons.js';
import { Solids } from './solids.js';
import { Sprites } from './sprites.js';
import { Stains } from './stains.js';
import { MATTER, WHITE } from './looks.js';

// Sprites per layer (back, middle, one-frame, front), then the other pools. `many` scales every handful.
const ROOM = {
  high: { sprites: [84, 170, 44, 44], drops: 190, chips: 130, stains: 200, ribbons: 26, sheet: 1, many: 1 },
  medium: { sprites: [60, 110, 36, 36], drops: 120, chips: 80, stains: 140, ribbons: 20, sheet: 1, many: 0.7 },
  low: { sprites: [34, 58, 26, 24], drops: 64, chips: 44, stains: 80, ribbons: 14, sheet: 0.5, many: 0.45 },
};

export class Toolbox {
  constructor({ kit, scene, quality }) {
    const room = ROOM[quality] || ROOM.high;
    this.many = room.many;
    this.rnd = seeded(1666);
    /** Where the camera is and its right, up and forward axes. */
    this.eye = { p: [0, 1.7, 5], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
    this.ground = null;
    this.map = 'pub';
    this.time = 0;
    /** No more lettering before this time. */
    this.quiet = 0;
    /** The last direction that `cone` picked. */
    this.d = [0, 1, 0];
    /** What `under` found: height, arena box and its index. */
    this.floor = { y: 0, box: null, index: -1 };
    /** Called with every drop or scrap of paper that lands and should leave a mark. */
    this.onLand = null;
    const land = (...a) => this.onLand?.(...a);
    const common = { kit, scene, rnd: this.rnd, onLand: land };
    this.sprites = new Sprites({ scene, room: room.sprites, scale: room.sheet, rnd: this.rnd });
    this.drops = new Solids({ ...common, batch: dropShape(), max: room.drops, pointed: true, ink: 0.007, name: 'fx-drops' });
    this.chips = new Solids({ ...common, batch: chipShape(), max: room.chips, pointed: false, ink: 0.006, name: 'fx-chips' });
    this.stains = new Stains({ kit, scene, max: room.stains, scale: room.sheet });
    this.ribbons = new Ribbons({ scene, max: room.ribbons });
  }

  paint() {
    this.sprites.paint();
    this.stains.paint();
  }

  clear() {
    for (const s of [this.sprites, this.drops, this.chips, this.stains, this.ribbons]) s.clear();
  }

  /** Notes where the camera is. The camera's own matrix is only worked out later, when the scene is drawn. */
  look(camera) {
    const { eye } = this;
    const p = camera.position;
    const q = camera.quaternion;
    eye.p[0] = p.x;
    eye.p[1] = p.y;
    eye.p[2] = p.z;
    axis(eye.r, 1, 0, 0, q);
    axis(eye.u, 0, 1, 0, q);
    axis(eye.f, 0, 0, -1, q);
  }

  update(dt, height) {
    this.sprites.update(dt, this.eye, height);
    this.drops.update(dt, this.ground, this.eye);
    this.chips.update(dt, this.ground, this.eye);
    this.stains.update(dt);
    this.ribbons.update(dt, this.eye);
  }

  /** How many of n things to throw at this quality: never none. */
  count(n) {
    return Math.max(1, Math.round(n * this.many));
  }

  range(a, b) {
    return a + (b - a) * this.rnd();
  }

  /** Distance from the camera. */
  away(p) {
    return Math.hypot(p[0] - this.eye.p[0], p[1] - this.eye.p[1], p[2] - this.eye.p[2]);
  }

  /** Picks a direction near d into `this.d`. spread 0 = exactly d, 1 = a wide cone, 9 = anywhere. */
  cone(d, spread) {
    const a = this.rnd() * Math.PI * 2;
    const h = this.rnd() * 2 - 1;
    const r = Math.sqrt(1 - h * h) * spread;
    const x = d[0] + Math.cos(a) * r;
    const y = d[1] + h * spread;
    const z = d[2] + Math.sin(a) * r;
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    this.d[0] = x / l;
    this.d[1] = y / l;
    this.d[2] = z / l;
    return this.d;
  }

  /** Looks up the floor below p, once per handful. */
  under(p, above = 0.2) {
    const hit = this.ground?.floor(p[0], p[2], p[1] + above);
    this.floor.y = hit ? hit.y : -1e6;
    this.floor.box = hit ? hit.b : null;
    this.floor.index = hit ? this.ground.boxes.indexOf(hit.b) : -1;
    return hit;
  }

  /** n sprites out of p around direction d, at speeds from slow to fast. `colors` are tints to take turns with. */
  spray(o, n, p, d, spread, slow, fast, k = 1, colors = null) {
    for (let i = this.count(n); i > 0; i--) {
      const c = this.cone(d, spread);
      const v = this.range(slow, fast);
      this.sprites.add(o, p[0], p[1], p[2], c[0] * v, c[1] * v, c[2] * v, k * this.range(0.75, 1.25), colors ? colors[i % colors.length].screen : undefined).aim(c[0], c[1], c[2]);
    }
  }

  /** The same with solid pieces: `pool` is this.drops or this.chips. Call `under` first so that they know the floor. */
  scatter(pool, o, n, p, d, spread, slow, fast, k, colors) {
    for (let i = this.count(n); i > 0; i--) {
      const c = this.cone(d, spread);
      const v = this.range(slow, fast);
      pool.add(o, p[0], p[1], p[2], c[0] * v, c[1] * v, c[2] * v, k, colors[i % colors.length].light, this.floor.y, this.floor.index);
    }
  }

  /** n puffs in a ring, rolling outwards along the ground: landings, blasts, falls. */
  ringOf(o, n, p, radius, speed, k, color, lift = 0.05) {
    const count = Math.max(3, this.count(n));
    const turn = this.rnd() * 6.28;
    for (let i = 0; i < count; i++) {
      const a = turn + ((i + this.rnd() * 0.5) / count) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const v = speed * this.range(0.7, 1.2);
      this.sprites.add(o, p[0] + c * radius, p[1] + lift, p[2] + s * radius, c * v, speed * 0.12, s * v, k * this.range(0.75, 1.25), color.screen);
    }
  }

  /** The [chips, dust] tints of whatever box of this arena was struck. */
  matter(box) {
    const m = MATTER[this.map] || MATTER.studio;
    if (box) for (const key in m) if (key !== 'any' && box.tag.startsWith(key)) return m[key];
    return m.any;
  }

  /** A mark on the floor under p. Returns false when there is nothing to mark. */
  mark(pic, p, size, time, color = WHITE, strength = 1) {
    const hit = this.under(p);
    if (!hit || hit.y < p[1] - 2.5) return false;
    const a = this.rnd() * 6.28;
    this.across[0] = Math.cos(a);
    this.across[2] = Math.sin(a);
    this.stains.add(pic, p[0], hit.y, p[2], hit.n, this.across, size, time, color.light, hit.b, strength);
    return true;
  }

  across = [1, 0, 0];
}

function axis(out, x, y, z, q) {
  const tx = 2 * (q.y * z - q.z * y);
  const ty = 2 * (q.z * x - q.x * z);
  const tz = 2 * (q.x * y - q.y * x);
  out[0] = x + q.w * tx + q.y * tz - q.z * ty;
  out[1] = y + q.w * ty + q.z * tx - q.x * tz;
  out[2] = z + q.w * tz + q.x * ty - q.y * tx;
}

/** A drop with its fat end leading along +y, about one unit across. */
function dropShape() {
  const b = new Batch();
  b.lathe([[0, -1.15], [0.12, -0.8], [0.27, -0.4], [0.42, 0], [0.5, 0.3], [0.44, 0.58], [0.25, 0.76], [0, 0.82]], '#ffffff', { seg: 8 });
  return b;
}

/** A chip: a box knocked out of true, so that a handful of them never looks like a handful of boxes. */
function chipShape() {
  const rnd = seeded(5);
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  const moved = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`;
    if (!moved.has(key)) moved.set(key, [p.getX(i) * (0.78 + rnd() * 0.44), p.getY(i), p.getZ(i) * (0.78 + rnd() * 0.44)]);
    p.setXYZ(i, ...moved.get(key));
  }
  g.computeVertexNormals();
  const b = new Batch();
  b.add(g, '#ffffff');
  return b;
}
