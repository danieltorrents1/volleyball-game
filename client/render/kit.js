// The drawing kit every 3D module uses: simple shapes poured into few meshes, and one place that makes materials.
//
//   const b = new Batch();
//   b.box(1, 2, 0.5, '#d8232a', { p: [0, 1, 0], r: [0, 0.3, 0], bevel: 0.03, mat: 'paint' });
//   b.ball(0.2, '#8a5a44', { p: [0, 2.2, 0], mat: 'brick' });
//   scene.add(kit.mesh(b));            // one mesh, one draw call, whatever the shapes are made of
import * as THREE from '../vendor/three.module.min.js';
import { bakeSurfaces } from './surfaces/bake.js';
import { teach } from './surfaces/shader.js';
import { LAYER, code } from './surfaces/table.js';

export { THREE };
export const INK = '#15131d';

const M4 = new THREE.Matrix4();
const M3 = new THREE.Matrix3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const N = new THREE.Vector3();
const C1 = new THREE.Color();
const C2 = new THREE.Color();

/** Darkens (k < 1) or lightens (k > 1) a hex colour. */
export function shade(hex, k) {
  C1.set(hex);
  if (k <= 1) C1.multiplyScalar(k);
  else C1.lerp(C2.set('#ffffff'), Math.min(1, k - 1));
  return `#${C1.getHexString()}`;
}
/** Blends two hex colours. */
export function blend(a, b, t) {
  return `#${C1.set(a).lerp(C2.set(b), t).getHexString()}`;
}

// Geometry is cached by its description: asking for the same cylinder twice costs nothing.
const cache = new Map();
function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

/** A box with bevelled edges that catch the light. */
function bevelBox(w, h, d, bevel) {
  const b = Math.min(bevel, w * 0.49, h * 0.49, d * 0.49);
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const pos = [];
  const idx = [];
  const quad = (a, b2, c, e) => {
    const k = pos.length / 3;
    pos.push(...a, ...b2, ...c, ...e);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const tri = (a, b2, c) => {
    const k = pos.length / 3;
    pos.push(...a, ...b2, ...c);
    idx.push(k, k + 1, k + 2);
  };
  for (const s of [1, -1]) {
    const f = (list) => (s > 0 ? list : [list[0], list[3], list[2], list[1]]);
    quad(...f([[s * x, -y + b, z - b], [s * x, -y + b, -z + b], [s * x, y - b, -z + b], [s * x, y - b, z - b]]));
    quad(...f([[-x + b, s * y, z - b], [x - b, s * y, z - b], [x - b, s * y, -z + b], [-x + b, s * y, -z + b]]));
    quad(...f([[-x + b, -y + b, s * z], [x - b, -y + b, s * z], [x - b, y - b, s * z], [-x + b, y - b, s * z]]));
  }
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      const flip = sx * sy < 0;
      const a = [[sx * x, sy * (y - b), z - b], [sx * x, sy * (y - b), -z + b], [sx * (x - b), sy * y, -z + b], [sx * (x - b), sy * y, z - b]];
      quad(...(flip ? [a[0], a[3], a[2], a[1]] : a));
      const c = [[sx * (x - b), sy * (y - b), 0], [sx * x, sy * (y - b), 0], [sx * (x - b), sy * y, 0]];
      for (const sz of [1, -1]) {
        const t = [[c[0][0], c[0][1], sz * z], [c[1][0], c[1][1], sz * (z - b)], [c[2][0], c[2][1], sz * (z - b)]];
        tri(...(sx * sy * sz > 0 ? t : [t[0], t[2], t[1]]));
      }
    }
  }
  for (const sz of [1, -1]) {
    for (const s of [1, -1]) {
      const a = [[s * x, -y + b, sz * (z - b)], [s * x, y - b, sz * (z - b)], [s * (x - b), y - b, sz * z], [s * (x - b), -y + b, sz * z]];
      quad(...(s * sz > 0 ? a : [a[0], a[3], a[2], a[1]]));
      const c = [[-x + b, s * y, sz * (z - b)], [x - b, s * y, sz * (z - b)], [x - b, s * (y - b), sz * z], [-x + b, s * (y - b), sz * z]];
      quad(...(s * sz < 0 ? c : [c[0], c[3], c[2], c[1]]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Collects simple shapes into one mesh. Every shape method takes the same last argument:
 *   p [x,y,z] position      r [x,y,z] rotation in radians (XYZ order)   q [x,y,z,w] instead of r
 *   s scale, a number or [x,y,z]
 *   to      colour at the top of the shape, for a vertical gradient (its own colour is at the bottom)
 *   glow    0 = lit normally, 1 = shines in its own colour (lamps, windows, neon); up to 2 for extra bright
 *   mat     what it is made of: a key of surfaces/table.js. Without it the batch's list `mats` (colour -> key) decides, then `mat`
 *   wet     0..1: how much rain lies on it
 *   flat    true = faceted instead of smooth shading
 *   bone    index of the bone this shape moves with (skinned meshes only)
 */
const NOTHING = {};

export class Batch {
  /** `stuff` sets `mats`, `mat` and `wet` below for the whole batch. */
  constructor(stuff = {}) {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.glow = [];
    this.made = []; // material number of each corner, see surfaces/table.js
    this.wets = [];
    this.bone = [];
    this.idx = [];
    /** What shapes are made of that do not say so themselves, by colour (a list or a function), and what all others are made of. */
    this.mats = stuff.mats || NOTHING;
    this.mat = stuff.mat || 'plain';
    this.wet = stuff.wet || 0;
    this.hull = { pos: [], nor: [], bone: [], idx: [] }; // always empty: outlines are gone, some callers still look here
    this.stack = [new THREE.Matrix4()];
    this.boneIndex = 0;
  }

  /** Everything added inside `fn` is placed relative to this position, rotation and scale. */
  group(p, r, fn, s = 1) {
    const m = new THREE.Matrix4();
    E.set(r?.[0] || 0, r?.[1] || 0, r?.[2] || 0);
    S.set(...(Array.isArray(s) ? s : [s, s, s]));
    m.compose(V.set(p?.[0] || 0, p?.[1] || 0, p?.[2] || 0), Q.setFromEuler(E), S);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn(this);
    this.stack.pop();
    return this;
  }

  /** Adds any three.js geometry. */
  add(geometry, color, o = {}) {
    const p = o.p || [0, 0, 0];
    if (o.q) Q.set(...o.q);
    else {
      E.set(...(o.r || [0, 0, 0]));
      Q.setFromEuler(E);
    }
    S.set(...(o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
    M4.compose(V.set(p[0], p[1], p[2]), Q, S).premultiply(this.stack[this.stack.length - 1]);
    M3.getNormalMatrix(M4);
    const mirrored = M4.determinant() < 0;
    let g = geometry;
    if (o.flat && g.index) {
      g = g.toNonIndexed();
      g.computeVertexNormals();
    }
    const P = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const G = g.attributes.normal;
    const base = this.pos.length / 3;
    const bone = o.bone ?? this.boneIndex;
    const made = this.#madeOf(o.mat || (typeof this.mats === 'function' ? this.mats(color) : this.mats[color]) || this.mat, g);
    const wet = o.wet ?? this.wet;
    const lo = C1.set(color).clone();
    const hi = o.to ? C2.set(o.to).clone() : null;
    let y0 = Infinity;
    let y1 = -Infinity;
    if (hi) {
      for (let i = 0; i < P.count; i++) {
        y0 = Math.min(y0, P.getY(i));
        y1 = Math.max(y1, P.getY(i));
      }
    }
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i);
      const k = hi ? (V.y - y0) / (y1 - y0 || 1) : 0;
      V.applyMatrix4(M4);
      N.fromBufferAttribute(G, i).applyMatrix3(M3).normalize();
      this.pos.push(V.x, V.y, V.z);
      this.nor.push(N.x, N.y, N.z);
      if (hi) this.col.push(lo.r + (hi.r - lo.r) * k, lo.g + (hi.g - lo.g) * k, lo.b + (hi.b - lo.b) * k);
      else this.col.push(lo.r, lo.g, lo.b);
      this.glow.push(o.glow || 0);
      this.made.push(made);
      this.wets.push(wet);
      this.bone.push(bone);
    }
    const index = g.index ? g.index.array : null;
    const count = index ? index.length : P.count;
    for (let i = 0; i < count; i += 3) {
      const a = base + (index ? index[i] : i);
      const b = base + (index ? index[i + 1] : i + 1);
      const c = base + (index ? index[i + 2] : i + 2);
      if (mirrored) this.idx.push(a, c, b);
      else this.idx.push(a, b, c);
    }
    return this;
  }

  // Wood and brushed metal run along the longest side of a shape, so the number says which way that is once it is in place.
  #madeOf(key, g) {
    const i = code(key);
    if (code(key, 1) === i) return i;
    if (!g.boundingBox) g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    V.subVectors(max, min);
    const longest = V.x >= V.y && V.x >= V.z ? 0 : V.y >= V.z ? 1 : 2;
    const e = M4.elements;
    let along = 0;
    for (let a = 1; a < 3; a++) if (Math.abs(e[longest * 4 + a]) > Math.abs(e[longest * 4 + along])) along = a;
    return code(key, along);
  }

  /** Box of width x, height y, depth z. `bevel` rounds its edges (default a little; 0 = sharp). */
  box(w, h, d, color, o = {}) {
    const bevel = o.bevel ?? Math.min(0.03, Math.min(w, h, d) * 0.18);
    return this.add(
      bevel > 0
        ? cached(`bb${w},${h},${d},${bevel}`, () => bevelBox(w, h, d, bevel))
        : cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
      color,
      o,
    );
  }

  /** Cylinder or cone standing along y. `seg` sides. */
  cyl(rTop, rBottom, h, color, o = {}) {
    const seg = o.seg || 16;
    return this.add(cached(`c${rTop},${rBottom},${h},${seg},${o.open || 0}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, !!o.open)), color, o);
  }

  ball(r, color, o = {}) {
    const seg = o.seg || 16;
    return this.add(cached(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)))), color, o);
  }

  /** Half a ball, flat side down. */
  dome(r, color, o = {}) {
    const seg = o.seg || 16;
    return this.add(cached(`d${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.4)), 0, Math.PI * 2, 0, Math.PI / 2)), color, o);
  }

  /** Capsule along y: `len` is the length of the straight part. */
  capsule(r, len, color, o = {}) {
    const seg = o.seg || 12;
    return this.add(cached(`p${r},${len},${seg}`, () => new THREE.CapsuleGeometry(r, len, Math.max(3, seg >> 2), seg)), color, o);
  }

  /** Ring lying in the xy plane. `arc` in radians for part of a ring. */
  torus(r, tube, color, o = {}) {
    const seg = o.seg || 20;
    const arc = o.arc || Math.PI * 2;
    return this.add(cached(`t${r},${tube},${seg},${arc}`, () => new THREE.TorusGeometry(r, tube, o.tseg || 8, seg, arc)), color, o);
  }

  /** Flat disc facing +y. */
  disc(r, color, o = {}) {
    const seg = o.seg || 24;
    return this.add(cached(`k${r},${seg}`, () => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2)), color, o);
  }

  /** Flat rectangle facing +y (w along x, d along z). */
  plane(w, d, color, o = {}) {
    return this.add(cached(`q${w},${d}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), color, o);
  }

  /** Profile [[radius, y], ...] from bottom to top, spun round the y axis. */
  lathe(points, color, o = {}) {
    const seg = o.seg || 16;
    return this.add(new THREE.LatheGeometry(points.map((q) => new THREE.Vector2(q[0], q[1])), seg), color, o);
  }

  /** Outline [[x, y], ...] pushed out along z by `depth` and centred on z = 0. */
  slab(points, depth, color, o = {}) {
    const shape = new THREE.Shape(points.map((q) => new THREE.Vector2(q[0], q[1])));
    for (const hole of o.holes || []) shape.holes.push(new THREE.Path(hole.map((q) => new THREE.Vector2(q[0], q[1]))));
    const bevel = o.bevel || 0;
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      curveSegments: 10,
    });
    g.translate(0, 0, -depth / 2 + bevel);
    return this.add(g, color, o);
  }

  /** Round pipe through points [[x, y, z], ...]. */
  pipe(points, r, color, o = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)), !!o.closed, 'catmullrom', o.tension ?? 0.5);
    return this.add(new THREE.TubeGeometry(curve, o.seg || points.length * 5, r, o.sides || 8, !!o.closed), color, o);
  }

  get empty() {
    return this.idx.length === 0;
  }
}

/** Makes materials and turns batches into meshes. One Kit per renderer. */
export class Kit {
  /** level: { plain, detail, anisotropy } from post/levels.js. Without a renderer surfaces have no fine structure (tests). */
  constructor(renderer = null, level = {}) {
    this.renderer = renderer;
    this.level = level;
    /** The colours of the sky, for shining things on machines that have no real reflections. */
    this.horizon = { skyHigh: { value: new THREE.Color('#222a44') }, skyLow: { value: new THREE.Color('#554a52') } };
    /** The box in which wet ground mirrors the arena, and where its picture was taken; set by the stage. */
    this.room = { roomLow: { value: new THREE.Vector3(-20, 0, -20) }, roomHigh: { value: new THREE.Vector3(20, 12, 20) }, roomEye: { value: new THREE.Vector3(0, 1.7, 0) } };
    this.stack = renderer ? bakeSurfaces(renderer, level.detail || 512, level.anisotropy || 4) : null;
    this.pixel = { value: 0.002 };
    this.mats = new Map();
  }

  /**
   * The one place that makes materials. Everything with the same wishes shares one.
   *   mat      what the mesh is made of where its corners do not say (key of surfaces/table.js)
   *   map      picture in the mesh's own uv; `mask` (grey) or its alpha says how much of it shows over `tint`
   *   normal, rough   textures that go with it (rough: r = roughness, g = metal)
   *   cut      texture of client/render/blood/paint.js in the same uv: blood, wetness, opened skin, depth
   *   skin     true: light comes out red at the edge of a shadow
   *   ground   height of the ground in the mesh's own space: walls get dirty just above it
   *   use      'bones' or 'many' for skinned and instanced meshes: sharing a material between those and plain meshes would
   *            make three look its program up again at every change from one to the other
   *   side, transparent, alphaTest, colours (false = the mesh has no vertex colours)
   */
  surface({ mat = 'plain', tint = null, map = null, mask = null, normal = null, rough = null, cut = null, skin = false, ground, side = THREE.FrontSide, transparent = false, alphaTest = 0, colours = true, own = false, old = false, use = '' } = {}) {
    const id = (t) => t?.uuid || '';
    const shape = `${map ? 'm' : ''}${mask ? 'k' : ''}${normal ? 'n' : ''}${rough ? 'r' : ''}${cut ? 'c' : ''}${skin ? 's' : ''}${tint ? 't' : ''}${ground ?? ''}${old ? 'o' : ''}`;
    const key = `${mat},${shape},${tint || ''},${id(map)},${id(mask)},${id(normal)},${id(rough)},${id(cut)},${side},${transparent},${alphaTest},${colours},${use}`;
    let m = own ? null : this.mats.get(key);
    if (m) return m;
    // What one looks through covers half the screen in some arenas: it gets the cheap light everywhere but at the top.
    const plain = !!this.level.plain || (transparent && !this.level.wide);
    const common = { vertexColors: colours, map, side, transparent, alphaTest };
    if (plain) m = new THREE.MeshLambertMaterial(common);
    else {
      m = new THREE.MeshStandardMaterial({ ...common, normalMap: normal, roughness: rough ? 1 : 0.7, metalness: rough ? 1 : 0, roughnessMap: rough });
    }
    m.name = mat;
    const lesson = teach({ plain, waves: !this.level.wide, ground, cut, skin, base: LAYER[mat], stack: this.stack?.texture || null, sky: this.horizon, room: this.room, tint: tint ? new THREE.Color(tint) : null, mask, rough: !!rough, map: !!map, old });
    m.onBeforeCompile = lesson;
    m.customProgramCacheKey = () => `surface,${plain},${shape}`;
    if (!own) this.mats.set(key, m);
    return m;
  }

  /** The old name, for models that have not moved to `surface` yet. */
  toon({ rim = 0, map = null, side = THREE.FrontSide, transparent = false } = {}) {
    return this.surface({ mat: rim > 0.1 ? 'cloth' : 'plain', map, side, transparent, old: true });
  }

  /** Nothing is outlined any more: a material that three does not even draw, for models that still ask for one. */
  ink() {
    if (!this.unseen) {
      this.unseen = new THREE.ShaderMaterial({ visible: false, uniforms: { pixel: this.pixel, width: { value: 0 }, color: { value: new THREE.Color() } } });
    }
    return this.unseen;
  }

  /** Buffer geometry of a batch. `skin` adds bone attributes for a SkinnedMesh. */
  geometry(b, skin = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setAttribute('glow', surfaceData(b.glow, b.made, b.wets));
    g.setIndex(b.idx);
    if (skin) skinAttributes(g, b.bone);
    return g;
  }

  hullGeometry(b, skin = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.hull.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.hull.nor, 3));
    g.setIndex(b.hull.idx);
    if (skin) skinAttributes(g, b.hull.bone);
    return g;
  }

  /**
   * One mesh. `cast` and `receive` switch shadows; `fixed` freezes the transform (scenery that never moves);
   * `mat` and `ground` as in `surface`.
   */
  mesh(b, { mat, rim = 0, ground, cast = true, receive = true, fixed = false, side } = {}) {
    const mesh = new THREE.Mesh(this.geometry(b), this.surface({ mat: mat || (rim > 0.1 ? 'cloth' : 'plain'), side, ground }));
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (fixed) {
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 1; // after the people, who hide some of it
    }
    return mesh;
  }

  /** Many copies of a batch that move separately: set matrices with `.setMatrixAt(i, m)` on the returned mesh. */
  instances(b, count, { mat = 'plain', cast = true, receive = true } = {}) {
    const mesh = new THREE.InstancedMesh(this.geometry(b), this.surface({ mat, use: 'many' }), count);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.frustumCulled = false;
    return mesh;
  }

  /**
   * Sky dome, drawn behind everything. With `clouds` (0..1, how much of the sky they cover) the sky is painted once, by the
   * graphics card, into a picture: `under` is the colour the town throws up at them, `last` = [colour, compass angle] is
   * where the last daylight is.
   */
  sky({ top, horizon, bottom = horizon, radius = 150, bend = 0.45, clouds = 0, under = horizon, over = top, last = [horizon, 0] }) {
    const color = (c) => ({ value: new THREE.Color(c) });
    const uniforms = { a: color(top), b: color(horizon), c: color(bottom), bend: { value: bend } };
    const common = { depthWrite: false, fog: false };
    const colour = `
      uniform vec3 a, b, c; uniform float bend;
      vec3 air(float y) { return y > 0.0 ? mix(b, a, pow(y, bend)) : mix(b, c, pow(-y, bend)); }`;
    const vertexShader = 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    let material;
    if (clouds && this.renderer) {
      Object.assign(uniforms, { cover: { value: clouds }, under: color(under), over: color(over), last: color(last[0]), way: { value: last[1] } });
      const picture = this.#paint(1024, 512, uniforms, `${colour}
        varying vec2 uv0; uniform float cover, way; uniform vec3 under, over, last;
        float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
        float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
        float f(vec2 p) { float s = 0.0, k = 0.5; for (int i = 0; i < 6; i++) { s += n(p) * k; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; k *= 0.5; } return s; }
        void main() {
          float t = (uv0.x - 0.5) * 6.2831853, e = (uv0.y - 0.5) * 3.14159265;
          vec3 d = vec3(sin(t) * cos(e), sin(e), cos(t) * cos(e));
          vec3 sky = air(d.y);
          float near = max(0.0, cos(t - way));
          sky = mix(sky, last, pow(near, 3.0) * exp(-max(0.0, d.y) * 7.0) * 0.85);
          if (d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.16) * vec2(1.1, 1.7) + 40.0;
            float thick = f(p + 0.7 * f(p * 0.6));
            float a = smoothstep(1.0 - cover - 0.22, 1.0 - cover + 0.2, thick) * smoothstep(0.0, 0.05, d.y);
            float lump = f(p * 2.1 + 9.0);
            vec3 cloud = mix(under, over, smoothstep(0.05, 0.75, d.y) * 0.7 + 0.5 * (lump - 0.4));
            cloud = mix(cloud, last, pow(near, 4.0) * exp(-d.y * 4.0) * 0.55 * lump);
            sky = mix(sky, cloud, a * 0.92);
          }
          gl_FragColor = vec4(sky, 1.0);
        }`);
      material = new THREE.ShaderMaterial({
        ...common, side: THREE.BackSide, uniforms: { picture: { value: picture } }, vertexShader,
        fragmentShader: `varying vec3 d; uniform sampler2D picture;
          void main() {
            vec3 n = normalize(d);
            gl_FragColor = vec4(textureLod(picture, vec2(atan(n.x, n.z) / 6.2831853 + 0.5, asin(clamp(n.y, -1.0, 1.0)) / 3.14159265 + 0.5), 0.0).rgb, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
    } else {
      material = new THREE.ShaderMaterial({
        ...common, side: THREE.BackSide, uniforms, vertexShader,
        fragmentShader: `varying vec3 d; ${colour} void main() { gl_FragColor = vec4(air(normalize(d).y), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }`,
      });
    }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material);
    mesh.renderOrder = 10; // last of the solid things: most of it is hidden
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Lets the graphics card paint a picture once. The shader gets uv0, 0..1. */
  #paint(w, h, uniforms, fragmentShader) {
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    const vertexShader = 'varying vec2 uv0; void main() { uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false }));
    quad.frustumCulled = false;
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target);
    this.renderer.render(quad, new THREE.Camera());
    this.renderer.setRenderTarget(before);
    quad.geometry.dispose();
    quad.material.dispose();
    return target.texture;
  }
}

/** Shine, material and wetness of every corner in one attribute; lists that are missing count as 0. */
export function surfaceData(glow, made, wets) {
  const a = new Float32Array(glow.length * 3);
  for (let i = 0; i < glow.length; i++) {
    a[i * 3] = glow[i];
    a[i * 3 + 1] = made?.[i] || 0;
    a[i * 3 + 2] = wets?.[i] || 0;
  }
  return new THREE.BufferAttribute(a, 3);
}

function skinAttributes(g, bones) {
  const n = bones.length;
  const index = new Uint8Array(n * 4);
  const weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    index[i * 4] = bones[i];
    weight[i * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}

/**
 * Painted surfaces: signs, posters, dials, tiles. All the pictures added to one sheet share a single
 * canvas texture and become a single mesh.
 *   sheet.add(1.2, 0.4, (ctx, w, h) => { ctx.fillRect(...) }, { p, r, glow })
 * The picture is wm x hm metres, faces +z, and is drawn on a w x h pixel canvas.
 */
export class Sheet {
  constructor(size = 1024, density = 200) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d');
    this.size = size;
    this.density = density;
    this.x = 2;
    this.y = 2;
    this.row = 0;
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.glow = [];
    this.idx = [];
    this.pictures = new Map();
  }

  /** density = pixels per metre for this picture. `name` lets several places reuse one picture. */
  add(wm, hm, draw, { p = [0, 0, 0], r = [0, 0, 0], glow = 0, density = this.density, name = null } = {}) {
    let rect = name && this.pictures.get(name);
    if (!rect) {
      const w = Math.max(4, Math.round(wm * density));
      const h = Math.max(4, Math.round(hm * density));
      if (this.x + w + 2 > this.size) {
        this.x = 2;
        this.y += this.row + 4;
        this.row = 0;
      }
      if (this.y + h + 2 > this.size) console.warn(`Sheet is full: no room for a ${w} x ${h} picture`);
      rect = [this.x, this.y, w, h];
      const c = this.ctx;
      c.save();
      c.translate(this.x, this.y);
      c.beginPath();
      c.rect(-1, -1, w + 2, h + 2);
      c.clip();
      draw(c, w, h);
      c.restore();
      this.x += w + 4;
      this.row = Math.max(this.row, h);
      if (name) this.pictures.set(name, rect);
    }
    const [x, y, w, h] = rect;
    const s = this.size;
    E.set(...r);
    Q.setFromEuler(E);
    M4.compose(V.set(...p), Q, S.set(1, 1, 1));
    const k = this.pos.length / 3;
    N.set(0, 0, 1).applyQuaternion(Q);
    for (const [cx, cy, u, v] of [[-1, -1, x, y + h], [1, -1, x + w, y + h], [1, 1, x + w, y], [-1, 1, x, y]]) {
      V.set((cx * wm) / 2, (cy * hm) / 2, 0).applyMatrix4(M4);
      this.pos.push(V.x, V.y, V.z);
      this.nor.push(N.x, N.y, N.z);
      this.uv.push(u / s, 1 - v / s);
      this.glow.push(glow);
    }
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    return this;
  }

  /** The finished mesh. `transparent` keeps see-through parts of the pictures see-through. */
  mesh(kit, { transparent = false, receive = true } = {}) {
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.pos.length).fill(1), 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, kit.surface({ map, transparent }));
    m.receiveShadow = receive;
    return m;
  }
}

/** Repeatable numbers for scattering scenery: `const rnd = seeded(7); rnd()` gives 0..1. */
export function seeded(seed) {
  let s = seed * 48271 + 11;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s & 0xfffffff) / 0x10000000;
  };
}
