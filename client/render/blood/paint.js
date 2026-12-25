// Wounds and blood on one person: a small picture laid out like their texture atlas, which their material mixes in.
//   r  blood: how much. Below 0.3 with no wetness it is a bruise.      g  how wet it still is
//   b  opened skin, as a distance: 0.75 and more = inside the wound     a  how deep that is
// A wound is drawn when it happens and a few more times while it soaks through; after that it costs nothing.
// Every pixel knows where on the resting body it lies, so a cut runs across seams of the atlas as if they were not there.
// On Roblox the same picture is an EditableImage, painted from a table with the resting position of every pixel.
import { THREE } from '../kit.js';
import { qRot } from '../../../shared/math3.js';

const OPS = 8; // marks painted in one go
const SOAKS = 9; // seconds that a wound goes on soaking
const TICK = 0.22; // seconds between two steps of that
const DRY = 6; // seconds between two steps of drying
const REST = 1 / 1.35; // how long a cut is on the body for a blow of strength 1, against its strength

/** What the marks are, as the shader knows them. */
const CUT = 0;
const HOLE = 1;
const BRUISE = 2;
const SPOT = 3;
const STUMP = 4;
const KINDS = { cut: CUT, saw: CUT, train: CUT, stab: HOLE, shot: HOLE };

export class Paint {
  constructor(renderer, px = 512) {
    this.renderer = renderer;
    this.px = px;
    this.target = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.target.texture.anisotropy = 4;
    this.frames = null;
    this.wounds = []; // those that are still soaking
    this.queue = []; // marks to be painted in the next `run`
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
    this.meshes = [];
    this.clear();
  }

  get texture() {
    return this.target.texture;
  }

  /**
   * Whose skin this is. `pieces` = [geometry, ...], positions in the rest pose and `uv` in the atlas; `frames` = for each of
   * the eleven physical parts where it is in the rest pose: { p: [x, y, z], q: [x, y, z, w] }.
   */
  body(pieces, frames) {
    for (const m of this.meshes) this.scene.remove(m);
    this.frames = frames;
    this.meshes = pieces.map((g) => {
      // Drawn five times, a pixel apart, so that the colour reaches a little beyond every edge of the atlas.
      const many = new THREE.InstancedBufferGeometry();
      many.setAttribute('position', g.attributes.position);
      many.setAttribute('uv', g.attributes.uv);
      if (g.index) many.setIndex(g.index);
      many.instanceCount = 5;
      const m = new THREE.Mesh(many, TOOLS.brush);
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    });
  }

  /** Paints nothing, once, with everything there is: what has to be compiled for it is then ready when the first blow lands. */
  warm() {
    this.#onto(() => {
      TOOLS.brush.uniforms.n.value = 0;
      this.#draw(true);
      this.#draw(false);
    });
  }

  /** Clean again: a new round, or somebody else. */
  clear() {
    this.wounds.length = this.queue.length = 0;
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

  #rest(part, v, out, place) {
    const f = this.frames[part];
    qRot(f.q, v, V);
    out.set(V[0] + (place ? f.p[0] : 0), V[1] + (place ? f.p[1] : 0), V[2] + (place ? f.p[2] : 0), out.w);
    return out;
  }

  /**
   * A blow of strength a (about 0 to 1.6) on `part`: `at`, `dir` and `down` (which way is down at that moment) in the
   * axes of the part.
   */
  wound(part, at, dir, down, kind, a) {
    if (!this.frames) return;
    const type = KINDS[kind] ?? BRUISE;
    const o = this.#mark(part, at, down, type, a);
    // Along the way of the blade, but not into the body: what points at the middle of the limb does not lengthen a cut.
    const out = Math.hypot(at[0], at[2]) || 1;
    const nx = at[0] / out;
    const nz = at[2] / out;
    const into = dir[0] * nx + dir[2] * nz;
    let x = dir[0] - nx * into;
    let y = dir[1];
    let z = dir[2] - nz * into;
    const l = Math.hypot(x, y, z);
    if (l < 0.2) {
      x = -nz;
      y = 0.4;
      z = nx;
    } else {
      x /= l;
      y /= l;
      z /= l;
    }
    const half = type === CUT ? 0.035 + 0.075 * Math.min(1.4, a) * REST : type === HOLE && kind === 'stab' ? 0.012 : 0.001;
    LINE[0] = x * half;
    LINE[1] = y * half;
    LINE[2] = z * half;
    this.#rest(part, LINE, W, false);
    o.to.copy(o.from).add(W);
    o.from.sub(W);
    o.from.w = type === CUT ? 0.0025 + 0.005 * Math.min(1.4, a) : type === HOLE ? 0.0042 : 0.03 + 0.03 * a;
    this.queue.push(o);
    if (type === BRUISE) return;
    this.wounds.push(o);
    if (this.wounds.length > OPS) this.wounds.shift();
  }

  /** A drop of radius r that has struck `part` at `at`, flying along `v`. */
  splash(part, at, v, r) {
    if (!this.frames || this.queue.length > OPS * 3) return;
    const o = this.#mark(part, at, NONE, SPOT, 1);
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    LINE[0] = (v[0] / l) * r * 2.2;
    LINE[1] = (v[1] / l) * r * 2.2;
    LINE[2] = (v[2] / l) * r * 2.2;
    this.#rest(part, LINE, W, false);
    o.to.copy(o.from).add(W);
    o.from.w = r;
    this.queue.push(o);
  }

  /** `part` has come off at its upper joint `at` (in its axes): both edges of the cut are soaked. */
  sever(part, at, down) {
    if (!this.frames) return;
    const o = this.#mark(part, at, down, STUMP, 1.4);
    o.to.copy(o.from);
    o.from.w = 0.105;
    this.queue.push(o);
    this.wounds.push(o);
  }

  #mark(part, at, down, type, a) {
    const o = { from: new THREE.Vector4(), to: new THREE.Vector4(), down: new THREE.Vector4(), away: new THREE.Vector4(), how: new THREE.Vector4(type, a, Math.random() * 40, 0), age: 0, wait: TICK };
    this.#rest(part, at, o.from, true);
    this.#rest(part, down, o.down, false);
    // Out of the body: where exactly the skin is under this blow is not known, so distances along this way count little.
    const l = Math.hypot(at[0], at[2]) || 1;
    LINE[0] = at[0] / l;
    LINE[1] = 0;
    LINE[2] = at[2] / l;
    this.#rest(part, LINE, o.away, false);
    return o;
  }

  /** Call once per frame. Paints what is new and lets wounds soak on; does nothing at all when nothing changes. */
  run(dt) {
    for (let i = this.wounds.length - 1; i >= 0; i--) {
      const w = this.wounds[i];
      w.age += dt;
      w.wait -= dt;
      if (w.wait > 0) continue;
      w.wait = TICK * (1 + w.age * 0.4);
      // Quick at first, then slower and slower. The square root is what cloth does.
      w.how.w = Math.sqrt(Math.min(1, w.age / SOAKS)) * (0.1 + 0.19 * w.how.y);
      if (!this.queue.includes(w)) this.queue.push(w);
      if (w.age > SOAKS) this.wounds.splice(i, 1);
    }
    let wipe = false;
    if (this.damp > 0) {
      this.dryIn -= dt;
      if (this.dryIn < 0) {
        this.dryIn = DRY;
        this.damp--;
        wipe = true;
      }
    }
    if (!wipe && !this.queue.length) return false;
    this.#onto(() => {
      if (wipe) this.#draw(true);
      if (this.queue.length) this.#marks();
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

  #marks() {
    this.dirty = true;
    this.damp = 11;
    const { from, to, down, away, how, n, px } = TOOLS.brush.uniforms;
    px.value = 1 / this.px;
    n.value = Math.min(OPS, this.queue.length);
    for (let i = 0; i < n.value; i++) {
      const o = this.queue[i];
      from.value[i].copy(o.from);
      to.value[i].copy(o.to);
      down.value[i].copy(o.down);
      away.value[i].copy(o.away);
      how.value[i].copy(o.how);
    }
    this.queue.splice(0, n.value);
    this.#draw(false);
  }

  #draw(wipe) {
    this.towel.visible = wipe;
    for (const m of this.meshes) m.visible = !wipe;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.target.dispose();
    for (const m of this.meshes) m.geometry.dispose();
  }
}

/** Brush and towel are the same for everybody, or they would be compiled again for every person who is hit. */
let TOOLS = null;
function tools() {
  const list = () => ({ value: Array.from({ length: OPS }, () => new THREE.Vector4()) });
  const flat = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
  return {
    brush: new THREE.ShaderMaterial({
      ...flat, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, blendEquation: THREE.MaxEquation,
      uniforms: { n: { value: 0 }, px: { value: 1 / 512 }, from: list(), to: list(), down: list(), away: list(), how: list() },
    }),
    // Drying takes a little off the wetness and nothing else.
    towel: new THREE.ShaderMaterial({
      ...flat, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0, 0.09, 0.0, 0.0); }',
      blendEquation: THREE.ReverseSubtractEquation,
    }),
    sheet: new THREE.PlaneGeometry(2, 2),
  };
}

const COLOR = new THREE.Color();
const W = new THREE.Vector4();
const V = [0, 0, 0];
const LINE = [0, 0, 0];
const NONE = [0, -1, 0];

const VERTEX = `
uniform float px;
varying vec3 vPlace;
flat varying vec2 vOff;
void main() {
  vPlace = position;
  int i = gl_InstanceID;
  vec2 off = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : i == 3 ? vec2(0, -1) : vec2(0);
  vOff = off * 1.3;
  gl_Position = vec4(uv * 2.0 - 1.0 + vOff * px * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform int n;
uniform vec4 from[${OPS}]; // one end of the line, half its width
uniform vec4 to[${OPS}];
uniform vec4 down[${OPS}];
uniform vec4 away[${OPS}]; // out of the body
uniform vec4 how[${OPS}]; // what it is, how strong, a number of its own, how far it has soaked
varying vec3 vPlace;
flat varying vec2 vOff;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float cloud(vec3 p) { return noise(p) * 0.6 + noise(p * 2.7) * 0.28 + noise(p * 6.1) * 0.12; }
void main() {
  // Drawn a pixel aside, but painted with what belongs here.
  vec3 vRest = vPlace + dFdx(vPlace) * vOff.x + dFdy(vPlace) * vOff.y;
  vec4 all = vec4(0.0);
  for (int k = 0; k < ${OPS}; k++) {
    if (k >= n) break;
    vec3 a = from[k].xyz;
    vec3 line = to[k].xyz - a;
    vec3 p = vRest - a;
    if (how[k].x < 3.5) p -= away[k].xyz * clamp(dot(p, away[k].xyz), -0.05, 0.05);
    float own = how[k].z;
    float kind = how[k].x;
    float strong = how[k].y;
    float wide = from[k].w;
    float t = clamp(dot(p, line) / max(1e-8, dot(line, line)), 0.0, 1.0);
    float d = length(p - line * t);
    if (d > wide * 2.0 + 0.08 + how[k].w * 1.45) continue; // most of the body is nowhere near it
    vec3 rough = vec3(noise(vRest * 90.0 + own), noise(vRest * 90.0 + own + 9.0), noise(vRest * 90.0 + own + 17.0)) - 0.5;
    float ragged = cloud(vRest * 34.0 + own);
    vec4 c = vec4(0.0);
    if (kind > 2.5 && kind < 3.5) {
      float r = wide * (1.0 - 0.75 * t);
      c.r = 0.8 * (1.0 - smoothstep(r * 0.8, r * 1.3, d));
      c.g = c.r;
    } else if (kind > 1.5 && kind < 2.5) {
      // Bruise: soft and blotchy, with a graze in the middle.
      float at = d / wide;
      c.r = 0.27 * (1.0 - smoothstep(0.3, 1.0, at + (ragged - 0.5) * 0.7));
      float graze = (1.0 - smoothstep(0.1, 0.6, at)) * smoothstep(0.5, 0.75, noise(vec3(vRest.x * 160.0, vRest.y * 60.0, vRest.z * 160.0) + own)) * strong;
      c.r = max(c.r, graze * 0.7);
      c.g = graze * 0.5;
    } else {
      float open;
      if (kind > 3.5) {
        d = max(0.0, length(p) - wide);
        open = 0.0;
      } else {
        // Widest in the middle, running out to nothing at both ends; the sides are clean.
        float gape = kind > 0.5 ? wide : wide * sqrt(max(0.0, 1.0 - pow(abs(t * 2.0 - 1.0), 2.2)));
        d = max(0.0, length(p + rough * 0.004 - line * t) - gape);
        open = 1.0 - d / 0.022;
      }
      c.b = clamp(open, 0.0, 1.0);
      c.a = c.b * min(1.0, 0.35 + strong * 0.5);
      // Blood: wet round the edges at once, then down from there, in threads that get thinner.
      float near = 1.0 - smoothstep(0.0, 0.012 + 0.03 * strong, d + (ragged - 0.5) * 0.03);
      vec3 g = down[k].xyz;
      vec3 from_ = p - line * clamp(t, 0.06, 0.94);
      if (kind > 3.5) from_ = p;
      float below = dot(from_, g);
      vec3 side = from_ - g * below;
      float reach = how[k].w * (0.45 + 0.95 * noise(vec3(dot(vRest, vec3(1.0, 0.31, 0.7)) * 46.0, own, 0.0)));
      float beside = length(side) - (kind > 3.5 ? wide : 0.0);
      float width = (0.006 + 0.02 * strong) * (1.0 - 0.55 * clamp(below / max(0.001, reach), 0.0, 1.0));
      float run = step(0.0, below) * (1.0 - smoothstep(reach * 0.86, reach + 0.004, below)) * (1.0 - smoothstep(width * 0.65, width * 1.2, beside + (ragged - 0.5) * 0.02));
      // Cloth draws it out sideways as well.
      float soak = 1.0 - smoothstep(0.82, 1.0, (length(from_ - g * reach * 0.3) - (kind > 3.5 ? wide * 0.5 : 0.0)) / (0.012 + how[k].w * 0.2) + (ragged - 0.5) * 0.6);
      // Thicker here, thinner there: only the edge of the wound itself is covered everywhere.
      near *= mix(1.0, 0.6 + 0.62 * ragged, smoothstep(0.002, 0.016, d));
      c.r = max(max(near, run * 0.92), soak * 0.62) * min(1.0, 0.55 + strong);
      c.g = max(max(near, run), soak * 0.35);
    }
    all = max(all, c);
  }
  if (all.r + all.b < 0.004) discard;
  gl_FragColor = all;
}`;
