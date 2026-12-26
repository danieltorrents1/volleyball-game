// Wounds and blood on one person: a small picture laid out like their texture atlas, which their material mixes in.
//   r  blood: how much. Below 0.3 with no wetness it is a bruise.      g  how wet it still is
//   b  opened skin, as a distance: 0.75 and more = inside the wound     a  how deep that is (a bruise: deep, but nothing open)
// What is to be painted comes from shared/wounds.js: lines over the cloth, holes, bruises, stumps, and how they look by now. A wound is
// painted when it happens and again while it opens and soaks; after that it costs nothing. Only what lies near it is touched.
// Every pixel knows where on the resting body it lies, so a cut runs across seams of the atlas as if they were not there.
// On Roblox the same picture is an EditableImage, painted from a table with the resting position of every pixel.
import { THREE } from '../kit.js';
import { qRot } from '../../../shared/math3.js';

export const POINTS = 7; // of one line, as in shared/wounds.js
const SPOTS = 8; // splashes painted in one go
const PASSES = 2; // wounds that are painted in one frame at the most: the others wait for the next one
const AROUND = 0.34; // metres from a wound that its blood can get
const DRY = 6; // seconds between two steps of drying

export class Paint {
  constructor(renderer, wide = 512, high = wide) {
    this.renderer = renderer;
    this.px = wide;
    this.py = high;
    this.target = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.target.texture.anisotropy = 4;
    this.frames = null;
    this.queue = []; // wounds to be painted
    this.spots = []; // drops that have struck them
    this.dirty = false; // anything on it at all?
    this.damp = 0; // steps of drying still to do
    this.dryIn = DRY;
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.camera = new THREE.Camera();
    TOOLS ??= tools();
    this.towel = new THREE.Mesh(TOOLS.sheet, TOOLS.towel);
    this.towel.frustumCulled = false;
    this.towel.visible = false;
    this.scene.add(this.towel);
    this.mesh = null;
    this.clear();
  }

  get texture() {
    return this.target.texture;
  }

  /**
   * Whose skin this is: `position` in metres in the rest pose and `uv` in the atlas, `corners` of all triangles; `frames` = for each of
   * the eleven physical parts where it is in the rest pose: { p: [x, y, z], q: [x, y, z, w] }.
   */
  body(position, uv, corners, frames) {
    if (this.mesh) this.scene.remove(this.mesh);
    this.frames = frames;
    this.corners = corners;
    // Drawn five times, a pixel apart, so that the colour reaches a little beyond every edge of the atlas.
    const many = new THREE.InstancedBufferGeometry();
    many.setAttribute('position', new THREE.BufferAttribute(position, 3));
    many.setAttribute('uv', uv);
    this.index = new THREE.BufferAttribute(corners.slice(), 1).setUsage(THREE.DynamicDrawUsage);
    many.setIndex(this.index);
    many.instanceCount = 5;
    this.mesh = new THREE.Mesh(many, TOOLS.brush);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    // The middle of every triangle, and how far its corners are from there.
    const n = corners.length / 3;
    this.middles = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [corners[i * 3] * 3, corners[i * 3 + 1] * 3, corners[i * 3 + 2] * 3];
      let far = 0;
      for (let k = 0; k < 3; k++) {
        const m = (position[a + k] + position[b + k] + position[c + k]) / 3;
        this.middles[i * 4 + k] = m;
        far = Math.max(far, Math.abs(position[a + k] - m), Math.abs(position[b + k] - m), Math.abs(position[c + k] - m));
      }
      this.middles[i * 4 + 3] = far * 1.8;
    }
  }

  /** Paints nothing, once, with everything there is: what has to be compiled for it is then ready when the first blow lands. */
  warm() {
    this.#onto(() => {
      for (const tool of [TOOLS.brush, TOOLS.dab]) {
        tool.uniforms.n.value = 0;
        tool.uniforms.look?.value.set(0, 0, 0, 0);
        this.mesh.material = tool;
        this.#draw(false);
      }
      this.#draw(true);
    });
  }

  /** Clean again: a new round, or somebody else. */
  clear() {
    this.queue.length = this.spots.length = 0;
    this.damp = 0;
    this.dirty = false;
    const { renderer } = this;
    const was = renderer.getRenderTarget();
    renderer.getClearColor(COLOR);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 0);
    renderer.clear(true, false, false);
    renderer.setRenderTarget(was);
    renderer.setClearColor(COLOR, alpha);
  }

  /**
   * One wound as it is now. o: { n, at, out: places in the rest pose and the way out of the body there, three numbers each, along: how far
   * along the line each is (0 to 1), down: which way is down for them, kind, wide, rough, strong, own: any number, look: lookOf(),
   * near: null whenever its places have changed }. Paint keeps `o`.
   */
  wound(o) {
    if (this.mesh && !this.queue.includes(o)) this.queue.push(o);
  }

  /** A drop of radius r that has struck `part` at `at`, flying along `v`, both in the axes of the part. */
  splash(part, at, v, r) {
    if (!this.mesh || this.spots.length > SPOTS * 3) return;
    const o = { from: new THREE.Vector4(), to: new THREE.Vector3() };
    const f = this.frames[part];
    qRot(f.q, at, V);
    o.from.set(V[0] + f.p[0], V[1] + f.p[1], V[2] + f.p[2], r);
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    qRot(f.q, v, V);
    o.to.set(o.from.x + (V[0] / l) * r * 2.2, o.from.y + (V[1] / l) * r * 2.2, o.from.z + (V[2] / l) * r * 2.2);
    this.spots.push(o);
  }

  /** Call once per frame. Paints what is new; does nothing at all when nothing changes. */
  run(dt) {
    let wipe = false;
    if (this.damp > 0) {
      this.dryIn -= dt;
      if (this.dryIn < 0) {
        this.dryIn = DRY;
        this.damp--;
        wipe = true;
      }
    }
    if (!wipe && !this.queue.length && !this.spots.length) return false;
    this.#onto(() => {
      if (wipe) this.#draw(true);
      for (let i = 0; i < PASSES && this.queue.length; i++) this.#open(this.queue.shift());
      if (this.spots.length) this.#dabs();
    });
    return true;
  }

  /** Does something with their picture instead of the screen. */
  #onto(what) {
    const { renderer } = this;
    const was = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    const clear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    what();
    renderer.setRenderTarget(was);
    renderer.autoClear = clear;
    renderer.shadowMap.autoUpdate = shadows;
  }

  /** Only the triangles within `reach` of one of these places are drawn. */
  #near(count, x, reach) {
    const { corners, middles } = this;
    const to = this.index.array;
    let k = 0;
    for (let i = 0, m = 0; i < corners.length; i += 3, m += 4) {
      const r = reach + middles[m + 3];
      for (let j = 0; j < count; j++) {
        const dx = middles[m] - x[j * 3];
        const dy = middles[m + 1] - x[j * 3 + 1];
        const dz = middles[m + 2] - x[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz > r * r) continue;
        to[k++] = corners[i];
        to[k++] = corners[i + 1];
        to[k++] = corners[i + 2];
        break;
      }
    }
    this.#shown(k);
    return k;
  }

  /** The same triangles as last time. */
  #only(list) {
    this.index.array.set(list);
    this.#shown(list.length);
  }

  #shown(k) {
    const { index } = this;
    index.clearUpdateRanges();
    index.addUpdateRange(0, k);
    index.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, k);
  }

  #open(o) {
    const { look } = o;
    // Which triangles those are is asked again only when the wound has outgrown them: that was most of the work.
    const reach = Math.min(AROUND, o.wide * 2 + 0.05 + look.soak * 1.5 + look.run * 1.2);
    if (o.near && reach <= o.reach) this.#only(o.near);
    else {
      o.reach = Math.min(AROUND, reach + 0.03);
      const k = this.#near(o.n, o.at, o.reach);
      if (!k) return;
      o.near = this.index.array.slice(0, k);
    }
    this.dirty = true;
    this.damp = 11;
    const u = TOOLS.brush.uniforms;
    u.px.value.set(1 / this.px, 1 / this.py);
    u.n.value = o.n;
    for (let i = 0; i < o.n; i++) {
      u.at.value[i].set(o.at[i * 3], o.at[i * 3 + 1], o.at[i * 3 + 2], o.along[i]);
      u.away.value[i].set(o.out[i * 3], o.out[i * 3 + 1], o.out[i * 3 + 2]);
    }
    u.down.value.set(o.down[0], o.down[1], o.down[2]);
    u.how.value.set(o.kind, o.rough, Math.min(1.5, o.strong), o.own);
    u.look.value.set(look.open, look.red, look.soak, look.run);
    u.size.value.set(o.wide, look.span);
    this.mesh.material = TOOLS.brush;
    this.#draw(false);
  }

  #dabs() {
    const u = TOOLS.dab.uniforms;
    const list = this.spots.splice(0, SPOTS);
    for (let i = 0; i < list.length; i++) {
      const { from, to } = list[i];
      u.from.value[i].copy(from);
      u.to.value[i].copy(to);
      AT[i * 3] = from.x;
      AT[i * 3 + 1] = from.y;
      AT[i * 3 + 2] = from.z;
    }
    if (!this.#near(list.length, AT, 0.08)) return;
    this.dirty = true;
    this.damp = 11;
    u.px.value.set(1 / this.px, 1 / this.py);
    u.n.value = list.length;
    this.mesh.material = TOOLS.dab;
    this.#draw(false);
  }

  #draw(wipe) {
    this.towel.visible = wipe;
    if (this.mesh) this.mesh.visible = !wipe;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.target.dispose();
    this.mesh?.geometry.dispose();
  }
}

/** Brushes and towel are the same for everybody, or they would be compiled again for every person who is hit. */
let TOOLS = null;
function tools() {
  const list = (n, kind) => ({ value: Array.from({ length: n }, () => new kind()) });
  const flat = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
  const brush = { ...flat, vertexShader: VERTEX, side: THREE.DoubleSide, blendEquation: THREE.MaxEquation };
  const px = () => ({ value: new THREE.Vector2(1 / 512, 1 / 512) });
  return {
    brush: new THREE.ShaderMaterial({
      ...brush, fragmentShader: WOUND,
      uniforms: {
        px: px(), n: { value: 0 }, at: list(POINTS, THREE.Vector4), away: list(POINTS, THREE.Vector3), down: { value: new THREE.Vector3(0, -1, 0) },
        how: { value: new THREE.Vector4() }, look: { value: new THREE.Vector4() }, size: { value: new THREE.Vector2() },
      },
    }),
    dab: new THREE.ShaderMaterial({ ...brush, fragmentShader: DABS, uniforms: { px: px(), n: { value: 0 }, from: list(SPOTS, THREE.Vector4), to: list(SPOTS, THREE.Vector3) } }),
    // Drying takes a little off the wetness and nothing else.
    towel: new THREE.ShaderMaterial({
      ...flat, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0, 0.09, 0.0, 0.0); }',
      blendEquation: THREE.ReverseSubtractEquation,
    }),
    sheet: new THREE.PlaneGeometry(2, 2),
  };
}

const COLOR = new THREE.Color();
const V = [0, 0, 0];
const AT = new Float32Array(SPOTS * 3);

const VERTEX = `
uniform vec2 px;
varying vec3 vPlace;
flat varying vec2 vOff;
void main() {
  vPlace = position;
  int i = gl_InstanceID;
  vec2 off = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : i == 3 ? vec2(0, -1) : vec2(0);
  vOff = off * 1.3;
  gl_Position = vec4(uv * 2.0 - 1.0 + vOff * px * 2.0, 0.0, 1.0);
}`;

const START = `
varying vec3 vPlace;
flat varying vec2 vOff;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float cloud(vec3 p) { return noise(p) * 0.6 + noise(p * 2.7) * 0.28 + noise(p * 6.1) * 0.12; }`;

const WOUND = `
uniform int n;
uniform vec4 at[${POINTS}]; // places on the line, and how far along it each is
uniform vec3 away[${POINTS}]; // out of the body there
uniform vec3 down;
uniform vec4 how; // what it is, how ragged, how strongly it bleeds, a number of its own
uniform vec4 look; // how far it gapes, how much blood is in it, how far the cloth has drawn it, how far it has run
uniform vec2 size; // half as wide as it gapes, how much of the line has opened
${START}
void main() {
  // Drawn a pixel aside, but painted with what belongs here.
  vec3 x = vPlace + dFdx(vPlace) * vOff.x + dFdy(vPlace) * vOff.y;
  float kind = how.x, rough = how.y, strong = how.z, own = how.w;
  // The nearest place on the line. Where exactly the cloth is under this blow is not known: distances out of the body count little.
  float d = 9.0, u = 0.5;
  vec3 off = vec3(9.0);
  int pieces = max(1, n - 1);
  for (int k = 0; k < ${POINTS - 1}; k++) {
    if (k >= pieces) break;
    int j = n > 1 ? k + 1 : k;
    vec3 a = at[k].xyz, line = at[j].xyz - a, p = x - a;
    float s = clamp(dot(p, line) / max(1e-8, dot(line, line)), 0.0, 1.0);
    vec3 out_ = normalize(mix(away[k], away[j], s) + 1e-5);
    vec3 q = p - line * s;
    if (kind < 3.5) q -= out_ * clamp(dot(q, out_), -0.075, 0.075);
    float e = length(q);
    if (e < d) { d = e; off = q; u = mix(at[k].w, at[j].w, s); }
  }
  if (d > size.x * 2.0 + 0.07 + look.z * 1.45 + look.w * 1.3) discard;
  float ragged = cloud(x * 34.0 + own);
  vec4 c = vec4(0.0);
  if (kind > 1.5 && kind < 2.5) {
    // Bruise: soft and blotchy. The material shows it on bare skin only.
    c.r = 0.27 * look.x * (1.0 - smoothstep(0.3, 1.0, d / size.x + (ragged - 0.5) * 0.7));
    c.a = c.r > 0.004 ? 0.4 : 0.0;
  } else {
    float gape = 0.0;
    if (kind > 3.5) d = max(0.0, d - size.x);
    else {
      // Widest in the middle and running out to nothing at both ends, clean where a blade was drawn, torn where it was not sharp.
      float t = abs(u * 2.0 - 1.0) / max(0.05, size.y);
      gape = size.x * look.x * (n > 1 ? sqrt(max(0.0, 1.0 - pow(min(t, 1.0), 2.4))) : 1.0);
      float tear = (noise(x * 420.0 + own) - 0.5) * 0.004 + (noise(x * 150.0 + own * 3.0) - 0.5) * 0.022 * rough;
      float over = t > 1.0 ? 1.0 : 0.0;
      d = max(0.0, d + tear * smoothstep(0.0, 0.004, gape) - gape) + over * 0.02;
      if (look.x > 0.0) {
        c.b = clamp(1.0 - d / 0.014, 0.0, 1.0);
        c.a = c.b * clamp(0.4 + strong * 0.5, 0.0, 1.0);
      }
    }
    // Blood: round the edges first, then the cloth draws it, and it runs down in threads that get thinner.
    float near = 1.0 - smoothstep(0.0, 0.005 + 0.012 * strong, d + (ragged - 0.5) * 0.012 * smoothstep(0.0, 0.004, d));
    near *= mix(1.0, 0.55 + 0.7 * ragged, smoothstep(0.002, 0.012, d));
    float below = dot(off, down);
    vec3 side = off - down * below;
    float beside = max(0.0, length(side) - (kind > 3.5 ? size.x : gape));
    float lane = noise(vec3(x.x * 58.0 + x.z * 31.0, own, x.z * 47.0));
    float reach = look.w * (0.08 + 2.1 * lane * lane * lane + 0.2 * noise(vec3(x.x * 21.0, own + 4.0, x.z * 21.0)));
    float slim = 1.0 - 0.5 * clamp(below / max(0.001, reach), 0.0, 1.0);
    float width = (0.004 + 0.011 * strong) * slim;
    float run = step(0.0, below) * (1.0 - smoothstep(reach * 0.88, reach + 0.004, below)) * (1.0 - smoothstep(width * 0.6, width * 1.15, beside + (ragged - 0.5) * 0.012));
    // It sinks into cloth on all sides, a little further downwards.
    float spread = length(off - down * clamp(below, 0.0, look.w * 0.32 + 0.35 * look.z)) - (kind > 3.5 ? size.x : gape);
    // Its edge is never round: it follows the threads, and those that hang run ahead.
    float thread = noise(vec3(x.x * 140.0, x.y * 24.0 + own, x.z * 140.0)) - 0.5;
    float soak = look.z > 0.0 ? 1.0 - smoothstep(0.5, 1.08, max(0.0, spread) / look.z + (ragged - 0.5) * 0.9 + thread * 0.38) : 0.0;
    float full = min(1.0, 0.7 + strong * 0.4);
    c.r = max(max(near, run * 0.95) * look.y, soak * 0.7) * full;
    c.g = max(max(near, run * 0.9) * look.y, soak * 0.4);
  }
  if (c.r + c.b < 0.004) discard;
  gl_FragColor = c;
}`;

const DABS = `
uniform int n;
uniform vec4 from[${SPOTS}]; // where it struck, and how big it is
uniform vec3 to[${SPOTS}];
${START}
void main() {
  vec3 x = vPlace + dFdx(vPlace) * vOff.x + dFdy(vPlace) * vOff.y;
  float r = 0.0;
  for (int k = 0; k < ${SPOTS}; k++) {
    if (k >= n) break;
    vec3 line = to[k] - from[k].xyz, p = x - from[k].xyz;
    float t = clamp(dot(p, line) / max(1e-8, dot(line, line)), 0.0, 1.0);
    float wide = from[k].w * (1.0 - 0.75 * t);
    // Not every drop is round, and none is seen from further away than the cloth is thick.
    r = max(r, 0.8 * (1.0 - smoothstep(wide * 0.8, wide * 1.3, length(p - line * t) + (noise(x * 300.0) - 0.5) * wide * 0.5)));
  }
  if (r < 0.004) discard;
  gl_FragColor = vec4(r, r, 0.0, 0.0);
}`;
