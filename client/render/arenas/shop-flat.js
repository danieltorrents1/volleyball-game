// The kebab shop's scene shop. An Atlas keeps every painted picture on one canvas. A Flat (theatre word for a
// piece of painted scenery) is a Batch that mixes those pictures with plain shapes in a single mesh, so a
// whole wall with everything on it costs two draw calls: the wall and its ink.
import { Batch, THREE } from '../kit.js';

const PAD = 4; // pixels of spare edge round every picture, so that distant views do not blend neighbours

const M = new THREE.Matrix4();
const N3 = new THREE.Matrix3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const V = new THREE.Vector3();
const C = new THREE.Color();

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
   * Registers a picture of w x h metres at `density` pixels per metre. draw(ctx, w, h) works in pixels.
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
      q.draw(c, q.pw, q.ph);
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

/**
 * A box with bevelled front edges and no back, for joinery fixed to a wall: far fewer triangles than a
 * whole box. `n` pieces along its length give baked light something to vary over, and `warp(x)` = [dy, dz]
 * somewhere to bend.
 */
function openBox(w, h, d, bevel, n, warp) {
  const b = Math.min(bevel, w * 0.49, h * 0.49, d * 0.98);
  const pos = [];
  const idx = [];
  const quad = (...p) => {
    const k = pos.length / 3;
    for (const v of p) pos.push(...v);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const x = w / 2;
  const y = h / 2;
  const [z0, z1, z2] = [-d / 2, d / 2 - b, d / 2];
  const at = (i) => -x + (w * i) / n;
  const inner = (i) => Math.min(Math.max(at(i), -x + b), x - b);
  for (let i = 0; i < n; i++) {
    const [a, c, p, q] = [at(i), at(i + 1), inner(i), inner(i + 1)];
    quad([p, -y + b, z2], [q, -y + b, z2], [q, y - b, z2], [p, y - b, z2]);
    quad([p, y - b, z2], [q, y - b, z2], [c, y, z1], [a, y, z1]);
    quad([a, -y, z1], [c, -y, z1], [q, -y + b, z2], [p, -y + b, z2]);
    quad([a, y, z1], [c, y, z1], [c, y, z0], [a, y, z0]);
    quad([a, -y, z0], [c, -y, z0], [c, -y, z1], [a, -y, z1]);
  }
  quad([x, -y, z1], [x, -y, z0], [x, y, z0], [x, y, z1]);
  quad([x - b, -y + b, z2], [x, -y, z1], [x, y, z1], [x - b, y - b, z2]);
  quad([-x, -y, z0], [-x, -y, z1], [-x, y, z1], [-x, y, z0]);
  quad([-x, -y, z1], [-x + b, -y + b, z2], [-x + b, y - b, z2], [-x, y, z1]);
  for (let i = 0; warp && i < pos.length; i += 3) {
    const [dy, dz] = warp(pos[i]);
    pos[i + 1] += dy;
    pos[i + 2] += dz;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A mitred picture frame round a w x h opening: `rim` wide, `thick` deep, its back open at z = 0. */
function frameRing(w, h, rim, thick) {
  const pos = [];
  const idx = [];
  // Rings from the wall outwards: outer edge, outer lip, inner lip, and the slope down to the picture.
  const rings = [[rim, 0], [rim, thick * 0.8], [rim * 0.72, thick], [rim * 0.3, thick], [0, thick * 0.4]];
  const at = ([d, z], i) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * (w / 2 + d), y * (h / 2 + d), z])[i % 4];
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < 4; i++) {
      const k = pos.length / 3;
      pos.push(...at(rings[r], i), ...at(rings[r], i + 1), ...at(rings[r + 1], i + 1), ...at(rings[r + 1], i));
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Flat extends Batch {
  constructor(atlas) {
    super();
    this.atlas = atlas;
    this.uvAt = []; // [vertex, u, v, ...] of painted corners; every other corner samples the white patch
  }

  /** Like box(), but open at the back (-z): for anything fixed to a wall. See openBox for `n` and `warp`. */
  panel(w, h, d, color, o = {}) {
    const bevel = o.bevel ?? Math.min(0.02, Math.min(w, h, d) * 0.25);
    const make = () => openBox(w, h, d, bevel, o.n || 1, o.warp);
    return this.add(o.warp ? make() : cached(`o${w},${h},${d},${bevel},${o.n || 1}`, make), color, o);
  }

  /** A picture frame round a w x h opening, with an open back. */
  frame(w, h, rim, thick, color, o = {}) {
    return this.add(cached(`f${w},${h},${rim},${thick}`, () => frameRing(w, h, rim, thick)), color, o);
  }

  /** A flat rectangle facing +z in one colour, without ink. */
  card(w, h, color, o = {}) {
    return this.add(plane(w, h, o.nx || 1, o.ny || 1), color, { ink: false, ...o });
  }

  /** Any geometry with 0..1 uv coordinates, painted with a picture. */
  paint(name, geometry, o = {}) {
    const a = this.atlas.pictures.get(name);
    const base = this.pos.length / 3;
    this.add(geometry, o.tint || '#ffffff', { ink: false, ...o });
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

  /** A round picture facing +z. */
  round(name, r, o = {}) {
    return this.paint(name, new THREE.CircleGeometry(r, o.seg || 28), o);
  }

  /**
   * Covers a w x h rectangle facing +z (its lower left corner at the origin) with a repeating tile.
   * `holes` are [x0, x1, y0, y1] openings; `cell` is the largest patch, small enough to carry baked light;
   * `cutX` and `cutY` add corners where that light changes quickly.
   */
  tiled(name, w, h, o = {}) {
    const a = this.atlas.pictures.get(name);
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
    return this.paint(name, g, o);
  }

  /**
   * Copies a finished batch into this one, many times faster than building it again.
   * `tint` colours only what is pure white in the original.
   */
  stamp(b, { p = [0, 0, 0], r = [0, 0, 0], s = 1, tint = null } = {}) {
    M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), S.set(...(Array.isArray(s) ? s : [s, s, s])));
    M.premultiply(this.stack[this.stack.length - 1]);
    N3.getNormalMatrix(M);
    const flip = M.determinant() < 0;
    const base = this.pos.length / 3;
    if (tint) C.set(tint);
    copyCorners(b.pos, b.nor, this.pos, this.nor);
    for (let i = 0; i < b.glow.length; i++) {
      const k = i * 3;
      const white = tint && b.col[k] + b.col[k + 1] + b.col[k + 2] > 2.999;
      this.col.push(white ? C.r : b.col[k], white ? C.g : b.col[k + 1], white ? C.b : b.col[k + 2]);
      this.glow.push(b.glow[i]);
      this.bone.push(0);
    }
    copyFaces(b.idx, this.idx, base, flip);
    const h = this.hull.pos.length / 3;
    copyCorners(b.hull.pos, b.hull.nor, this.hull.pos, this.hull.nor);
    for (let i = 0; i < b.hull.bone.length; i++) this.hull.bone.push(0);
    copyFaces(b.hull.idx, this.hull.idx, h, flip);
    const uv = b.uvAt || [];
    for (let i = 0; i < uv.length; i += 3) this.uvAt.push(base + uv[i], uv[i + 1], uv[i + 2]);
    return this;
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

  /** The finished mesh, painted and plain parts together, with its outline as a child. */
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
    mesh.material = kit.toon({ map: this.atlas.texture, transparent: !!o.transparent });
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

function copyCorners(pos, nor, toPos, toNor) {
  for (let i = 0; i < pos.length; i += 3) {
    V.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(M);
    toPos.push(V.x, V.y, V.z);
    V.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(N3).normalize();
    toNor.push(V.x, V.y, V.z);
  }
}

function copyFaces(idx, to, base, flip) {
  for (let i = 0; i < idx.length; i += 3) to.push(base + idx[i], base + idx[i + (flip ? 2 : 1)], base + idx[i + (flip ? 1 : 2)]);
}
