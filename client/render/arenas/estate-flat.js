// The scene shop of The Ends. An Atlas keeps every painted picture on one canvas. A Flat (theatre word for a
// piece of painted scenery) is a Batch that mixes those pictures with plain shapes in a single mesh, so a
// whole side of the estate costs one draw call, and one more for what can be seen through.
import { Batch, THREE } from '../kit.js';

const PAD = 4; // pixels of spare edge round every picture, so that distant views do not blend neighbours

export class Atlas {
  /** `scale` shrinks everything alike: weak phones get the same pictures with fewer pixels. */
  constructor(width, height, scale = 1) {
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width * scale;
    this.canvas.height = height * scale;
    this.list = [];
    this.pictures = new Map();
    this.define('white', 0.08, 0.08, 100, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
    });
  }

  /**
   * Registers a picture of w x h metres at `density` pixels per metre. draw(ctx, w, h) works in centimetres.
   * A picture that `wraps` is a tile: its left edge continues at its right edge, its top at its bottom.
   */
  define(name, w, h, density, draw, wraps = false) {
    this.list.push({ name, w, h, pw: Math.round(w * density), ph: Math.round(h * density), draw, wraps });
    return this;
  }

  /** Finds a place for every picture and paints them. Call once, after the last define. */
  paint() {
    const { canvas, scale } = this;
    const c = canvas.getContext('2d');
    this.#arrange();
    for (const q of this.list) {
      c.save();
      c.scale(scale, scale);
      c.beginPath();
      c.rect(q.x, q.y, q.pw, q.ph);
      c.clip();
      c.translate(q.x, q.y);
      c.scale(q.pw / (q.w * 100), q.ph / (q.h * 100));
      q.draw(c, q.w * 100, q.h * 100);
      c.restore();
      this.pictures.set(q.name, {
        w: q.w, h: q.h, u0: q.x / this.width, u1: (q.x + q.pw) / this.width, v0: 1 - (q.y + q.ph) / this.height, v1: 1 - q.y / this.height,
      });
    }
    // Reading from a second canvas matters: a canvas that is drawn on itself copies itself every time.
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    for (const q of this.list) this.#spread(c, copy, q);
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    return this;
  }

  // Skyline packing: tallest first, each picture goes where the pile below it is lowest.
  #arrange() {
    let sky = [{ x: 0, w: this.width, y: 0 }];
    for (const q of [...this.list].sort((a, b) => b.ph - a.ph || b.pw - a.pw)) {
      const w = q.pw + PAD * 2;
      let best = null;
      for (const { x } of sky) {
        if (x + w > this.width) break;
        const y = Math.max(...sky.filter((s) => s.x < x + w && s.x + s.w > x).map((s) => s.y));
        if (!best || y < best.y) best = { x, y };
      }
      q.x = best.x + PAD;
      q.y = best.y + PAD;
      const top = best.y + q.ph + PAD * 2;
      if (top > this.height) console.warn(`Atlas is too small for ${q.name}: it would end at ${top} pixels`);
      const end = best.x + w;
      sky = [
        ...sky.flatMap((s) => [
          { x: s.x, w: Math.min(s.x + s.w, best.x) - s.x, y: s.y },
          { x: Math.max(s.x, end), w: s.x + s.w - Math.max(s.x, end), y: s.y },
        ]).filter((s) => s.w > 0),
        { x: best.x, w, y: top },
      ].sort((a, b) => a.x - b.x);
    }
  }

  // Fills the spare edge: with the same colours again, or for a tile with what lies on its far side.
  #spread(c, copy, q) {
    const [x, y, w, h] = [q.x, q.y, q.pw, q.ph].map((v) => v * this.scale);
    const n = PAD * this.scale;
    const d = q.wraps ? n : 1;
    for (const i of [-1, 0, 1]) {
      for (const j of [-1, 0, 1]) {
        if (!i && !j) continue;
        const from = (k, at, size) => (!k ? at : (k < 0) === q.wraps ? at + size - d : at);
        const to = (k, at, size) => (!k ? at : k < 0 ? at - n : at + size);
        c.drawImage(copy, from(i, x, w), from(j, y, h), i ? d : w, j ? d : h, to(i, x, w), to(j, y, h), i ? n : w, j ? n : h);
      }
    }
  }
}

/** Names for `tiled` that are no pictures: [material, colour]. */
const STUFF = {
  stock: ['brick', '#8d6f4c'], red: ['brick', '#7c4234'], tarmac: ['asphalt', '#5b5c60'], court: ['asphalt', '#777777'], concrete: ['concrete', '#8d8b86'],
};

const cache = new Map();
function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}
const plane = (w, h, nx, ny) => cached(`${w},${h},${nx},${ny}`, () => new THREE.PlaneGeometry(w, h, nx, ny));

export class Flat extends Batch {
  constructor(atlas) {
    super();
    this.atlas = atlas;
    this.uvAt = []; // [vertex, u, v, ...] of painted corners; every other corner samples the white patch
  }

  /** A flat rectangle facing +z in one colour. */
  card(w, h, color, o = {}) {
    return this.add(plane(w, h, o.nx || 1, o.ny || 1), color, o);
  }

  /** Any geometry with 0..1 uv coordinates, painted with a picture. */
  paint(name, geometry, o = {}) {
    const a = this.atlas.pictures.get(name);
    const base = this.pos.length / 3;
    this.add(geometry, o.tint || '#ffffff', { mat: 'plain', ...o });
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      this.uvAt.push(base + i, a.u0 + uv.getX(i) * (a.u1 - a.u0), a.v0 + uv.getY(i) * (a.v1 - a.v0));
    }
    return this;
  }

  /** A picture as a flat rectangle facing +z, at its own size unless w and h say otherwise. nx, ny: extra corners for baked light. */
  picture(name, o = {}) {
    const a = this.atlas.pictures.get(name);
    return this.paint(name, plane(o.w || a.w, o.h || a.h, o.nx || 1, o.ny || 1), o);
  }

  /** A picture with see-through parts, painted on this scenery: it goes into the see-through mesh `this.glass`. */
  decal(name, o = {}) {
    this.glass.stack.push(this.stack[this.stack.length - 1]);
    this.glass.picture(name, o);
    this.glass.stack.pop();
    return this;
  }

  /**
   * Covers a w x h rectangle facing +z (its lower left corner at the origin) with a repeating tile.
   * `holes` are [x0, x1, y0, y1] openings; `cell` is the largest patch, small enough to carry baked light;
   * `cutX` and `cutY` add corners where that light changes quickly.
   */
  tiled(name, w, h, o = {}) {
    // Brick, concrete and asphalt come from the kit's own surfaces; only what is really painted needs the picture.
    const stuff = STUFF[name];
    const a = stuff ? { w: w + 1, h: h + 1 } : this.atlas.pictures.get(name);
    const holes = o.holes || [];
    const xs = cuts(w, a.w, o.cell || 0.4, [...holes.flatMap((q) => [q[0], q[1]]), ...(o.cutX || [])]);
    const ys = cuts(h, a.h, o.cell || 0.4, [...holes.flatMap((q) => [q[2], q[3]]), ...(o.cutY || [])]);
    const pos = [];
    const uv = [];
    const idx = [];
    for (let j = 0; j + 1 < ys.length; j++) {
      for (let i = 0; i + 1 < xs.length; i++) {
        const mx = (xs[i] + xs[i + 1]) / 2;
        const my = (ys[j] + ys[j + 1]) / 2;
        if (holes.some((q) => mx > q[0] && mx < q[1] && my > q[2] && my < q[3])) continue;
        const tx = Math.floor(mx / a.w) * a.w;
        const ty = Math.floor(my / a.h) * a.h;
        const k = pos.length / 3;
        for (const [x, y] of [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]) {
          pos.push(x, y, 0);
          uv.push((x - tx) / a.w, (y - ty) / a.h);
        }
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    if (stuff) return this.add(g, o.tint || stuff[1], { mat: stuff[0], ...o });
    return this.paint(name, g, o);
  }

  /**
   * Bakes lamplight into the colours: light(x, y, z, nx, ny, nz, out) gives a red, green, blue multiplier.
   * `fill` is how far each surface shines by itself, for walls that the one real light never reaches.
   */
  bake(light, fill = 0) {
    const { pos, nor, col, glow } = this;
    const out = [1, 1, 1];
    for (let i = 0; i < glow.length; i++) {
      if (glow[i] >= 1) continue;
      const k = i * 3;
      light(pos[k], pos[k + 1], pos[k + 2], nor[k], nor[k + 1], nor[k + 2], out);
      const m = 1 - glow[i];
      col[k] *= glow[i] + out[0] * m;
      col[k + 1] *= glow[i] + out[1] * m;
      col[k + 2] *= glow[i] + out[2] * m;
      glow[i] = Math.max(glow[i], fill);
    }
    return this;
  }

  /** The finished mesh, painted and plain parts together. */
  mesh(kit, o = {}) {
    const mesh = kit.mesh(this, o);
    const white = this.atlas.pictures.get('white');
    const uv = new Float32Array((this.pos.length / 3) * 2);
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = (white.u0 + white.u1) / 2;
      uv[i + 1] = (white.v0 + white.v1) / 2;
    }
    for (let i = 0; i < this.uvAt.length; i += 3) {
      uv[this.uvAt[i] * 2] = this.uvAt[i + 1];
      uv[this.uvAt[i] * 2 + 1] = this.uvAt[i + 2];
    }
    mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.material = kit.surface({ map: this.atlas.texture, transparent: !!o.transparent, ground: o.ground });
    if (o.transparent) mesh.material.depthWrite = false; // only used for this atlas: wire and lines hide nothing behind them
    return mesh;
  }
}

/** Where to cut a length: at every tile edge and opening, and often enough that no piece is longer than `cell`. */
function cuts(length, tile, cell, extra) {
  const at = [0, length, ...extra];
  for (let x = tile; x < length; x += tile) at.push(x);
  const main = [...new Set(at.filter((x) => x >= 0 && x <= length).map((x) => Math.round(x * 1e4) / 1e4))].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < main.length; i++) {
    const n = Math.max(1, Math.ceil((main[i + 1] - main[i]) / cell - 0.01));
    for (let j = 0; j < n; j++) out.push(main[i] + ((main[i + 1] - main[i]) * j) / n);
  }
  out.push(length);
  return out;
}
