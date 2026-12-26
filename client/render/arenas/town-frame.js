// What the parts of Camlock are put together with: lamplight that is painted on, and pieces that are left out of the
// picture when nobody could see them. How to use it: see town.js.
import { Batch, THREE } from '../kit.js';
import { haloMaterial, haloMesh } from './estate-light.js';
import { Flat } from './estate-flat.js';

const DUSK = [0.6, 0.64, 0.74]; // what is left of the daylight
const CELL = 6; // metres

/** The light of all lamps, windows and signs, found quickly by place: the town has too many to ask every one of them. */
export class Lamplight {
  constructor() {
    this.cells = new Map();
  }

  /** p: where; c: its colour [r, g, b]; k: how strong; reach: metres after which it is down to a quarter. */
  add({ p, c, k, reach }) {
    const far = reach * 4; // the rest is not worth counting
    const lamp = { p, c, k, rr: reach * reach };
    for (let i = Math.floor((p[0] - far) / CELL); i <= (p[0] + far) / CELL; i++) {
      for (let j = Math.floor((p[2] - far) / CELL); j <= (p[2] + far) / CELL; j++) {
        const key = i * 1000 + j;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(lamp);
      }
    }
  }

  /** What a surface at (x, y, z) that looks along (nx, ny, nz) gets, as numbers to multiply its colour with. For Flat.bake. */
  at = (x, y, z, nx, ny, nz, out) => {
    // What looks up catches the sky, what stands near the ground is a little darker.
    const open = (0.86 + 0.2 * Math.max(0, ny)) * (ny > 0.9 ? 1 : 0.78 + 0.22 * Math.min(1, Math.max(0, y) / 0.7));
    let r = DUSK[0] * open;
    let g = DUSK[1] * open;
    let b = DUSK[2] * open;
    for (const s of this.cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || []) {
      const dx = s.p[0] - x;
      const dy = s.p[1] - y;
      const dz = s.p[2] - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const fall = 1 / (1 + d2 / s.rr);
      if (fall < 0.06) continue;
      const k = s.k * fall * fall * (0.35 + 0.65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + 1e-6)));
      r += s.c[0] * k;
      g += s.c[1] * k;
      b += s.c[2] * k;
    }
    out[0] = Math.min(1.5, r);
    out[1] = Math.min(1.4, g);
    out[2] = Math.min(1.3, b);
    return out;
  };

  /**
   * What the lamps give to somebody whose chest is at (x, y, z). out: where it comes from [0 to 2], as long as it comes from one side (0 = from all
   * round, 1 = from one lamp), then its colour [4 to 6]. For people, who walk about and so cannot have it painted on.
   */
  on(x, y, z, out, o = 0) {
    let all = 0;
    for (let i = 0; i < 8; i++) out[o + i] = 0;
    for (const s of this.cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || []) {
      const dx = s.p[0] - x;
      const dy = s.p[1] - y;
      const dz = s.p[2] - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const fall = 1 / (1 + d2 / s.rr);
      if (fall < 0.06) continue;
      const k = s.k * fall * fall;
      const each = k / Math.sqrt(d2 + 0.04);
      out[o] += dx * each;
      out[o + 1] += dy * each;
      out[o + 2] += dz * each;
      for (let c = 0; c < 3; c++) out[o + 4 + c] += s.c[c] * k;
      all += k;
    }
    if (all > 0) for (let c = 0; c < 3; c++) out[o + c] /= all;
    return out;
  }
}

export class Town {
  constructor(kit, map, quality) {
    this.kit = kit;
    this.map = map;
    this.quality = quality;
    this.group = new THREE.Group();
    this.above = new THREE.Group(); // the streets
    this.below = new THREE.Group(); // the rooms under them, see ROOM in shared/town.js
    this.group.add(this.above, this.below);
    this.lamps = new Lamplight();
    this.glow = haloMaterial(); // its `level` uniform makes neon flicker, see LEVEL in estate-light.js
    this.halos = [];
    this.pieces = []; // what is left out from some distance on
  }

  /** A new piece of scenery painted with pictures out of this atlas. `glass` is its see-through part. */
  flat(atlas, mats = null) {
    const f = new Flat(atlas);
    f.glass = new Flat(atlas);
    if (mats) Object.assign(f, { mats, mat: 'paint' });
    return f;
  }

  /** A soft glow round a lamp, at a point of the world. kind: see KINDS in estate-light.js. All of them together are one draw call. */
  halo(p, size, kind) {
    this.halos.push({ p, size, kind });
  }

  /**
   * Paints the light on and turns it into one mesh, and one more if there is glass. Keep it compact: three.js leaves it out
   * when the ball around it is out of the picture. far: from how many metres on nobody would miss it (0 = never);
   * fill: how far it shines by itself; cast: does it throw a shadow (dear); below: is it under the street?
   */
  piece(f, { far = 0, fill = 0.12, cast = false, receive = true, ground, below = false, light = this.lamps.at } = {}) {
    const g = new THREE.Group();
    if (!f.empty) g.add(f.bake(light, fill).mesh(this.kit, { cast, receive, fixed: true, ground }));
    if (f.glass && !f.glass.empty) {
      const see = f.glass.bake(light, fill).mesh(this.kit, { transparent: true, cast: false, receive: false, fixed: true });
      see.renderOrder = 2;
      g.add(see);
    }
    return this.add(g, { far, below });
  }

  /** The same for a mesh or group that somebody has made in another way. */
  add(g, { far = 0, below = false } = {}) {
    (below ? this.below : this.above).add(g);
    if (far) {
      const ball = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
      this.pieces.push({ g, at: ball.center, r: ball.radius, far });
    }
    return g;
  }

  /** What nobody draws yet, as plain blocks. */
  rest(boxes) {
    const cells = new Map();
    for (const b of boxes) {
      if (b.tag.startsWith('wall')) continue;
      const big = Math.max(b.h[0], b.h[2]) > 30;
      const under = b.c[1] < -5;
      const key = `${under}${big ? 'big' : `${Math.floor(b.c[0] / 26)},${Math.floor(b.c[2] / 28)}`}`;
      if (!cells.has(key)) cells.set(key, { batch: new Batch(), under });
      cells.get(key).batch.box(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, GREY[b.tag] || '#77716a', { p: b.c, q: b.q, bevel: big ? 0 : 0.02 });
    }
    for (const { batch, under } of cells.values()) this.add(this.kit.mesh(batch, { fixed: true, cast: false }), { below: under });
  }

  /** Call once, when all parts are there. */
  finish() {
    if (this.halos.length) this.above.add(haloMesh(this.halos, this.glow));
  }

  /** Before every picture: where is the camera? */
  see(p) {
    const under = p[1] < -5;
    this.above.visible = !under;
    this.below.visible = under;
    for (const { g, at, r, far } of this.pieces) g.visible = Math.hypot(at.x - p[0], at.y - p[1], at.z - p[2]) - r < far;
  }
}

const GREY = { floor: '#4b4d52', bed: '#2f3b38', bridge: '#5a5550', pavement: '#7d7b76', house: '#7a5a48', pier: '#6d4a3c', viaduct: '#6d4a3c', boat: '#2f4a3c', cabin: '#7a3030', car: '#3c4a5c', carTop: '#2c333c', bus: '#9a2020', lamp: '#2c2c2e', room: '#6a5f55' };
