// Tools shared by the two arenas that are covered in lettering and lamps: the Underground station and the night bus.
import { Sheet, THREE, surfaceData } from '../kit.js';

const V = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const M = new THREE.Matrix3();
const LO = new THREE.Color();
const HI = new THREE.Color();

export function canvasOf(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function textureOf(canvas, { repeat = false, anisotropy = 4 } = {}) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  if (repeat) map.wrapS = THREE.RepeatWrapping;
  return map;
}

/** A geometry with the attributes the kit's material expects, from plain arrays. */
export function geometryOf({ pos, nor, uv, col, glow, made, wets, idx, bone }) {
  const g = new THREE.BufferGeometry();
  const set = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  set('position', pos, 3);
  set('normal', nor, 3);
  set('uv', uv, 2);
  set('color', col, 3);
  g.setAttribute('glow', surfaceData(glow, made, wets));
  g.setIndex(idx);
  if (bone) boneAttributes(g, bone);
  return g;
}

/** Ties every vertex to one bone, as the kit does for batches. */
export function boneAttributes(g, bones) {
  const index = new Uint8Array(bones.length * 4);
  const weight = new Float32Array(bones.length * 4);
  bones.forEach((bone, i) => {
    index[i * 4] = bone;
    weight[i * 4] = 1;
  });
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}

/**
 * A Sheet whose pictures can be dealt out to several meshes, all sharing one texture. `add` also takes
 *   tint  a colour the picture is multiplied by, to sink it into a dark corner
 *   bone  the bone it moves with, for `geometry({ skin: true })`
 */
export class Paint extends Sheet {
  constructor(size, density) {
    super(size, density);
    this.tint = [];
    this.bone = [];
    this.map = null;
  }

  add(wm, hm, draw, o = {}) {
    super.add(wm, hm, draw, o);
    LO.set(o.tint || '#e8e8e8');
    for (let i = 0; i < 4; i++) {
      this.tint.push(LO.r, LO.g, LO.b);
      this.bone.push(o.bone || 0);
    }
    return this;
  }

  /** Everything placed since the last call. */
  geometry({ skin = false } = {}) {
    const g = geometryOf({ pos: this.pos, nor: this.nor, uv: this.uv, col: this.tint, glow: this.glow, idx: this.idx, bone: skin ? this.bone : null });
    for (const key of ['pos', 'nor', 'uv', 'tint', 'glow', 'idx', 'bone']) this[key] = [];
    return g;
  }

  material(kit, transparent = false) {
    this.map ||= textureOf(this.canvas);
    return kit.surface({ map: this.map, transparent });
  }

  mesh(kit, { transparent = false, receive = true } = {}) {
    const m = new THREE.Mesh(this.geometry(), this.material(kit, transparent));
    m.receiveShadow = receive;
    return m;
  }
}

/** Writes capitals to fill a box centred on (x, y): `h` is the height of the letters, `w` the most they may spread. */
export function words(c, text, x, y, w, h, fill, { font = 'Cabin', weight = 700, outline = null, line = h * 0.16, skew = 0, turn = 0 } = {}) {
  c.save();
  c.font = `${weight} ${h / 0.7}px "${font}", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const k = Math.min(1, w / c.measureText(text).width);
  c.translate(x, y);
  c.rotate(turn);
  // Narrow letters are fine, crushed ones are not: past a point they get shorter as well.
  c.transform(k, 0, skew, Math.min(1, k / 0.74), 0, 0);
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = line;
    c.strokeText(text, 0, h / 2);
  }
  c.fillStyle = fill;
  c.fillText(text, 0, h / 2);
  c.restore();
}

/** Fills and inks a closed shape. `draw` traces the path. */
export function shape(c, fill, draw, ink = null, line = 2) {
  c.beginPath();
  draw(c);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (ink) {
    c.strokeStyle = ink;
    c.lineWidth = line;
    c.lineJoin = c.lineCap = 'round';
    c.stroke();
  }
}

/** Path of a rectangle with round corners (`roundRect` is missing on older iPhones). */
export function pill(c, x, y, w, h, r) {
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/**
 * One flat four-cornered face, added straight to a batch: far cheaper than a whole shape, for windows, stripes and
 * stains. Corners go anticlockwise seen from the front. `to` colours the last two, for a gradient.
 */
export function face(b, corners, color, { to = null, glow = 0, bone = b.boneIndex } = {}) {
  const top = b.stack[b.stack.length - 1];
  const base = b.pos.length / 3;
  A.fromArray(corners[1]).sub(V.fromArray(corners[0]));
  B.fromArray(corners[3]).sub(V);
  A.cross(B).applyMatrix3(M.getNormalMatrix(top)).normalize();
  LO.set(color);
  HI.set(to || color);
  corners.forEach((q, i) => {
    V.set(q[0], q[1], q[2]).applyMatrix4(top);
    const k = i < 2 ? LO : HI;
    b.pos.push(V.x, V.y, V.z);
    b.nor.push(A.x, A.y, A.z);
    b.col.push(k.r, k.g, k.b);
    b.glow.push(glow);
    b.bone.push(bone);
  });
  b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** When light is drawn: the fog that ends a round goes in between, so that only lamps on things that kill get through it. */
export const SCENERY = 3.5;
export const DANGER = 5;

const HALO_VERTEX = `
  attribute vec2 off;
  attribute vec4 tint;
  uniform float time;
  uniform float fogNear;
  uniform float fogFar;
  varying vec2 vAt;
  varying vec3 vTint;
  #include <common>
  #include <skinning_pars_vertex>
  void main() {
    #include <skinbase_vertex>
    vec3 transformed = position;
    #include <skinning_vertex>
    vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
    float strength = tint.a > 0.0 ? 0.35 + 0.9 * step(0.5, fract(time * 1.7 - tint.a)) : 1.0;
    strength *= 1.0 - 0.85 * smoothstep(fogNear, fogFar, -mv.z);
    if (off.x != 0.0) {
      // Halos stand a little nearer than their lamps, or the lamps would cut them in half. Right in front of
      // the camera they fade, or one lamp would white out the fight.
      strength *= smoothstep(0.6, 5.0, -mv.z);
      mv.xyz *= 1.0 - 0.35 / max(1.0, length(mv.xyz));
      mv.xy += off;
    }
    vAt = uv;
    vTint = tint.rgb * strength;
    gl_Position = projectionMatrix * mv;
  }`;
const HALO_FRAGMENT = `
  uniform vec3 power;
  varying vec2 vAt;
  varying vec3 vTint;
  void main() {
    float d = max(0.0, 1.0 - length(vAt));
    gl_FragColor = vec4(vTint * power * d * d * d * 0.8, 1.0);
    #include <colorspace_fragment>
  }`;

/** Light laid on top of the scene: halos round lamps, pools on floors, streaks in the wet. All of it is one mesh. */
export class Halos {
  constructor() {
    this.pos = [];
    this.off = [];
    this.uv = [];
    this.tint = [];
    this.bone = [];
    this.idx = [];
  }

  #corners(place, color, power, beat, bone) {
    const base = this.pos.length / 3;
    LO.set(color).multiplyScalar(power);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      place(x, y);
      this.uv.push(x, y);
      this.tint.push(LO.r, LO.g, LO.b, beat);
      this.bone.push(bone);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** A round glow of radius r that always faces the camera. `beat` above 0 makes it blink, with that delay. */
  lamp(p, r, color, power = 1, { beat = 0, bone = 0, wide = 1 } = {}) {
    this.#corners((x, y) => {
      this.pos.push(...p);
      this.off.push(x * r * wide, y * r);
    }, color, power, beat, bone);
    return this;
  }

  /** A glow lying in the scene, centred on p, reaching along the vectors a and b. */
  pool(p, a, b, color, power = 1, { beat = 0, bone = 0 } = {}) {
    this.#corners((x, y) => {
      this.pos.push(p[0] + a[0] * x + b[0] * y, p[1] + a[1] * x + b[1] * y, p[2] + a[2] * x + b[2] * y);
      this.off.push(0, 0);
    }, color, power, beat, bone);
    return this;
  }

  geometry({ skin = false } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('off', new THREE.Float32BufferAttribute(this.off, 2));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 4));
    g.setIndex(this.idx);
    if (skin) boneAttributes(g, this.bone);
    return g;
  }

  /** `material` lets several meshes blink and dim together. */
  mesh(material = haloMaterial(), order = SCENERY) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.renderOrder = order;
    return m;
  }
}

export function haloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, power: { value: new THREE.Color(1, 1, 1) } }]),
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/** Folds an object away for any camera for which `hidden(x, y, z)` is true, however it got there. */
export function vanish(object, hidden) {
  object.traverse((m) => {
    if (!m.isMesh) return;
    // The kit's materials are shared by everything, so it is the mesh that has to go, not its material.
    m.onBeforeRender = (renderer, scene, camera) => {
      const e = camera.matrixWorld.elements;
      if (hidden(e[12], e[13], e[14])) m.matrixWorld.makeScale(0, 0, 0);
    };
  });
}
