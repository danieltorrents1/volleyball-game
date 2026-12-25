// The anatomy as the X-ray and the chart both use it: client/assets/anatomy.glb, loaded once, the first time anybody needs it,
// and put together into one mesh, so that a whole skeleton costs one draw call. What is shown is a matter of the index only.
import * as THREE from '../vendor/three.module.min.js';
import { PARTS } from '../../shared/constants.js';

const FILE = new URL('../assets/anatomy.glb', import.meta.url);
const LOOSE = PARTS.length; // the skin belongs to no part: it is only shown standing still
let once = null;

/** The model: { geometry, index, pieces, map }. pieces: [{ i, key, kind, id, part, side, name, plain, segment, start, count, mid, r }]. */
export function loadAnatomy() {
  once ??= fetch(FILE).then((r) => {
    if (!r.ok) throw new Error(`anatomy.glb: ${r.status}`);
    return r.arrayBuffer();
  }).then(read);
  once.catch(() => { once = null; }); // the network may be back next time
  return once;
}

async function read(buffer) {
  const long = new DataView(buffer).getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, long)));
  const from = 28 + long;
  const list = (id, wide) => {
    const a = json.accessors[id];
    const at = from + json.bufferViews[a.bufferView].byteOffset;
    return a.componentType === 5126 ? new Float32Array(buffer, at, a.count * wide) : new Uint16Array(buffer, at, a.count * wide);
  };
  const parts = json.nodes.map((n) => {
    const { attributes: a, indices } = json.meshes[n.mesh].primitives[0];
    return { n, p: list(a.POSITION, 3), nor: list(a.NORMAL, 3), uv: list(a.TEXCOORD_0, 2), f: list(indices, 1) };
  });
  const verts = parts.reduce((s, m) => s + m.p.length / 3, 0);
  const position = new Float32Array(verts * 3);
  const normal = new Int8Array(verts * 3);
  const uv = new Float32Array(verts * 2);
  const part = new Uint8Array(verts);
  const index = new Uint32Array(parts.reduce((s, m) => s + m.f.length, 0));
  const pieces = [];
  let v = 0;
  let k = 0;
  for (const { n, p, nor, uv: t, f } of parts) {
    const e = n.extras;
    // Every vertex in the axes of the physical part it moves with, measured from that part's centre.
    const c = PARTS[e.part]?.pos ?? [0, 0, 0];
    const lo = [9, 9, 9];
    const hi = [-9, -9, -9];
    for (let i = 0; i < p.length; i++) {
      const x = p[i] + n.translation[i % 3] - c[i % 3];
      position[v * 3 + i] = x;
      normal[v * 3 + i] = Math.round(nor[i] * 127);
      lo[i % 3] = Math.min(lo[i % 3], x);
      hi[i % 3] = Math.max(hi[i % 3], x);
    }
    uv.set(t, v * 2);
    part.fill(e.part < 0 ? LOOSE : e.part, v, v + p.length / 3);
    for (let i = 0; i < f.length; i++) index[k + i] = f[i] + v;
    pieces.push({ ...e, i: pieces.length, start: k, count: f.length, lo, hi, mid: lo.map((a, i) => (a + hi[i]) / 2), r: Math.hypot(...lo.map((a, i) => hi[i] - a)) / 2 });
    v += p.length / 3;
    k += f.length;
  }
  const img = json.bufferViews[json.images[0].bufferView];
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(buffer, from + img.byteOffset, img.byteLength)], { type: 'image/png' }));
  const map = new THREE.Texture(bitmap);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const geometry = {
    position: new THREE.BufferAttribute(position, 3), normal: new THREE.BufferAttribute(normal, 3, true),
    uv: new THREE.BufferAttribute(uv, 2), part: new THREE.BufferAttribute(part, 1),
  };
  return { geometry, index, pieces, map };
}

/** Where the eleven parts are when somebody stands still, and a twelfth place that never moves. */
export function bonesAtRest() {
  const pos = new Float32Array((PARTS.length + 1) * 3);
  const rot = new Float32Array((PARTS.length + 1) * 4);
  PARTS.forEach((p, i) => pos.set(p.pos, i * 3));
  for (let i = 0; i <= PARTS.length; i++) rot[i * 4 + 3] = 1;
  return { pos, rot };
}

/** The place in the picture that looks like marrow and torn flesh: the middle of the darkest red tile (see tools/anatomy/paint.mjs). */
export const RAW = [0.625, 0.875];

/** A mesh that shows a choice of the pieces: show(list of pieces). Its vertices are shared by all of them. */
export class Choice {
  constructor(model, material) {
    this.model = model;
    this.index = new THREE.BufferAttribute(new Uint32Array(model.index.length), 1).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(model.geometry)) g.setAttribute(name, a);
    g.setIndex(this.index);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.show([]);
  }

  show(pieces) {
    let n = 0;
    for (const p of pieces) {
      this.index.array.set(this.model.index.subarray(p.start, p.start + p.count), n);
      n += p.count;
    }
    this.index.clearUpdateRanges();
    this.index.addUpdateRange(0, n);
    this.index.needsUpdate = n > 0;
    this.mesh.geometry.setDrawRange(0, n);
    this.mesh.visible = n > 0;
    this.triangles = n / 3;
  }
}

const VERTEX = `
attribute float part;
#ifdef BROKEN
attribute vec3 shift; // how far this vertex is out of its place once the break has opened
uniform float open;
#endif
uniform vec3 at[12];
uniform vec4 turn[12];
uniform float front;
uniform float layer;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
vec3 rotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  int i = int(part + 0.5);
  vec3 p = position;
  #ifdef BROKEN
  p += shift * open;
  #endif
  vWorld = at[i] + rotate(turn[i], p);
  vNormal = rotate(turn[i], normal);
  vUv = uv;
  vec4 eye = viewMatrix * vec4(vWorld, 1.0);
  gl_Position = projectionMatrix * eye;
  // In front of everything else in the picture, yet sorted among itself: two metres around the wound get a slice of the depth.
  if (front > 0.0) gl_Position.z = gl_Position.w * (-0.99 + layer + 0.1 * clamp(0.5 + (-eye.z - front) * 0.5, 0.0, 1.0));
}`;
const FRAGMENT = `
uniform sampler2D map;
uniform float alpha;
uniform vec4 window; // where one can see inside, and how far around
uniform vec4 hole; // an open place in an organ
uniform float glow;
uniform float dim;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
void main() {
  float a = alpha;
  if (window.w > 0.0) a *= 1.0 - smoothstep(window.w * 0.55, window.w, distance(vWorld, window.xyz));
  if (a < 0.01) discard;
  vec3 look = normalize(cameraPosition - vWorld);
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 c = texture2D(map, vUv).rgb * dim;
  if (!gl_FrontFacing) c *= vec3(0.8, 0.62, 0.62);
  float gap = 0.0;
  if (hole.w > 0.0) {
    float d = distance(vWorld, hole.xyz);
    gap = 1.0 - smoothstep(hole.w * 0.35, hole.w, d);
    c = mix(c, vec3(0.09, 0.004, 0.004), gap);
    c += vec3(0.35, 0.01, 0.01) * smoothstep(hole.w * 1.9, hole.w, d) * (1.0 - gap);
  }
  // A lamp above and beside whoever looks, light from the sky, and the wet edge of everything that lives.
  vec3 lamp = normalize(look + vec3(0.25, 0.9, 0.2));
  float light = 0.34 + 0.2 * n.y + 0.85 * max(dot(n, lamp), 0.0);
  float edge = 1.0 - max(dot(n, look), 0.0);
  c *= light;
  c += 0.16 * pow(max(dot(n, normalize(lamp + look)), 0.0), 40.0) * (1.0 - dim * 0.4);
  c += (c * 0.5 + vec3(1.0, 0.42, 0.2) * edge * edge * 0.55) * glow * (1.0 - gap);
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** What all of it is drawn with. at, turn: twelve places, shared by reference. layer: 0.1 = behind everything that has 0. */
export function insideMaterial(map, { at, turn }, { side = THREE.DoubleSide, dim = 1, broken = false, layer = 0 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, side, defines: broken ? { BROKEN: 1 } : {},
    uniforms: {
      map: { value: map }, at: { value: at }, turn: { value: turn }, front: { value: 0 }, alpha: { value: 1 },
      window: { value: new THREE.Vector4(0, 0, 0, 0) }, hole: { value: new THREE.Vector4(0, 0, 0, 0) }, glow: { value: 0 }, dim: { value: dim }, open: { value: 0 }, layer: { value: layer },
    },
  });
}
