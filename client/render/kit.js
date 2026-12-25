// The drawing kit every 3D module uses, so that the whole game looks like one comic:
// flat colours, three steps of light, a dark ink outline round everything, very few draw calls.
//
//   const b = new Batch();
//   b.box(1, 2, 0.5, '#d8232a', { p: [0, 1, 0], r: [0, 0.3, 0], bevel: 0.03 });
//   b.ball(0.2, '#ffd9b8', { p: [0, 2.2, 0] });
//   scene.add(kit.mesh(b));            // one mesh plus one outline mesh
import * as THREE from '../vendor/three.module.min.js';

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
 *   ink     false = no outline (use it for small surface details and for floors)
 *   flat    true = faceted instead of smooth shading
 *   bone    index of the bone this shape moves with (skinned meshes only)
 */
export class Batch {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.glow = [];
    this.bone = [];
    this.idx = [];
    this.hull = { pos: [], nor: [], bone: [], idx: [] };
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
    if (o.ink !== false) this.#outline(base, P.count, count, bone);
    return this;
  }

  // The outline is a second copy with one shared, averaged normal per corner, so it never splits open.
  #outline(base, count, indexCount, bone) {
    const h = this.hull;
    const start = h.pos.length / 3;
    const map = new Map();
    const remap = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      const k = (base + i) * 3;
      const key = `${Math.round(this.pos[k] * 2000)},${Math.round(this.pos[k + 1] * 2000)},${Math.round(this.pos[k + 2] * 2000)}`;
      let j = map.get(key);
      if (j === undefined) {
        j = map.size;
        map.set(key, j);
        h.pos.push(this.pos[k], this.pos[k + 1], this.pos[k + 2]);
        h.nor.push(0, 0, 0);
        h.bone.push(bone);
      }
      remap[i] = j;
    }
    const seen = new Set();
    for (let i = 0; i < count; i++) {
      const k = (base + i) * 3;
      const j = (start + remap[i]) * 3;
      const key = `${remap[i]}|${this.nor[k].toFixed(2)}|${this.nor[k + 1].toFixed(2)}|${this.nor[k + 2].toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      h.nor[j] += this.nor[k];
      h.nor[j + 1] += this.nor[k + 1];
      h.nor[j + 2] += this.nor[k + 2];
    }
    for (let j = start * 3; j < h.nor.length; j += 3) {
      const l = Math.hypot(h.nor[j], h.nor[j + 1], h.nor[j + 2]) || 1;
      h.nor[j] /= l;
      h.nor[j + 1] /= l;
      h.nor[j + 2] /= l;
    }
    for (let i = this.idx.length - indexCount; i < this.idx.length; i += 3) {
      const a = start + remap[this.idx[i] - base];
      const b = start + remap[this.idx[i + 1] - base];
      const c = start + remap[this.idx[i + 2] - base];
      if (a !== b && b !== c && a !== c) h.idx.push(a, b, c);
    }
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
    return this.add(cached(`k${r},${seg}`, () => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2)), color, { ink: false, ...o });
  }

  /** Flat rectangle facing +y (w along x, d along z). */
  plane(w, d, color, o = {}) {
    return this.add(cached(`q${w},${d}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), color, { ink: false, ...o });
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
  constructor() {
    // Sunlight by angle, from facing away to facing the light. Anything turned away gets none, which is
    // exactly what a cast shadow gives, so the two always match.
    const steps = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 150, 150, 255, 255, 255, 255, 255]);
    this.ramp = new THREE.DataTexture(steps, 16, 1, THREE.RedFormat);
    this.ramp.minFilter = this.ramp.magFilter = THREE.NearestFilter;
    this.ramp.needsUpdate = true;
    /** Multiplies the thickness of every outline on screen (set by the stage from the canvas size). */
    this.pixel = { value: 0.002 };
    this.inkOn = true;
    this.mats = new Map();
  }

  /** The one material nearly everything uses. rim = strength of the light edge (fighters use 0.5). */
  toon({ rim = 0, map = null, side = THREE.FrontSide, transparent = false } = {}) {
    const key = `toon${rim},${map ? map.uuid : ''},${side},${transparent}`;
    let m = this.mats.get(key);
    if (m) return m;
    m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.ramp, map, side, transparent });
    m.onBeforeCompile = (s) => {
      s.uniforms.rim = { value: rim };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float rim;')
        .replace(
          '#include <opaque_fragment>',
          `float edge = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
          outgoingLight += diffuseColor.rgb * smoothstep(0.62, 0.68, edge) * rim * (0.35 + 0.65 * max(normal.y, 0.0));
          outgoingLight = mix(outgoingLight, diffuseColor.rgb * max(vGlow, 1.0), min(vGlow, 1.0));
          #include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => key;
    this.mats.set(key, m);
    return m;
  }

  /** Ink for outlines. `width` in metres; it stays between about 1 and 5 pixels on screen. */
  ink(width = 0.014, color = INK) {
    const key = `ink${width},${color}`;
    let m = this.mats.get(key);
    if (m) return m;
    m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { width: { value: width }, color: { value: new THREE.Color(color) } }]),
      vertexShader: `
        #include <common>
        #include <fog_pars_vertex>
        #include <skinning_pars_vertex>
        uniform float width;
        uniform float pixel;
        void main() {
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <defaultnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
          #ifdef FLIP_SIDED
            transformedNormal = -transformedNormal; // three.js turns normals round for back faces
          #endif
          float d = max(0.1, -mvPosition.z);
          mvPosition.xyz += normalize(transformedNormal) * clamp(width, pixel * d * 1.1, pixel * d * 5.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <fog_pars_fragment>
        uniform vec3 color;
        void main() {
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    m.uniforms.pixel = this.pixel;
    this.mats.set(key, m);
    return m;
  }

  /** Buffer geometry of a batch. `skin` adds bone attributes for a SkinnedMesh. */
  geometry(b, skin = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(b.glow, 1));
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
   * One mesh with its outline as a child. `ink` is the outline width in metres (0 = none).
   * `cast` and `receive` switch shadows; `fixed` freezes the transform (scenery that never moves).
   */
  mesh(b, { ink = 0.014, rim = 0, cast = true, receive = true, fixed = false, side, inkColor } = {}) {
    const mesh = new THREE.Mesh(this.geometry(b), this.toon({ rim, side }));
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (ink > 0 && b.hull.idx.length) {
      const line = new THREE.Mesh(this.hullGeometry(b), this.ink(ink, inkColor));
      line.name = 'ink';
      mesh.add(line);
    }
    if (fixed) {
      mesh.matrixAutoUpdate = false;
      for (const c of mesh.children) c.matrixAutoUpdate = false;
    }
    return mesh;
  }

  /** Many copies of a batch that move separately: set matrices with `.setMatrixAt(i, m)` on the returned mesh. */
  instances(b, count, { ink = 0.014, rim = 0, cast = true, receive = true } = {}) {
    const mesh = new THREE.InstancedMesh(this.geometry(b), this.toon({ rim }), count);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.frustumCulled = false;
    if (ink > 0 && b.hull.idx.length) {
      const line = new THREE.InstancedMesh(this.hullGeometry(b), this.ink(ink), count);
      line.instanceMatrix = mesh.instanceMatrix;
      line.frustumCulled = false;
      line.name = 'ink';
      mesh.add(line);
    }
    return mesh;
  }

  /** Sky dome with a vertical gradient, drawn behind everything. */
  sky({ top, horizon, bottom = horizon, radius = 150, bend = 0.45 }) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(horizon) }, c: { value: new THREE.Color(bottom) }, bend: { value: bend } },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 a, b, c; uniform float bend;
        void main() {
          float y = normalize(d).y;
          gl_FragColor = vec4(y > 0.0 ? mix(b, a, pow(y, bend)) : mix(b, c, pow(-y, bend)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    return mesh;
  }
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
    const m = new THREE.Mesh(g, kit.toon({ map, transparent }));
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
