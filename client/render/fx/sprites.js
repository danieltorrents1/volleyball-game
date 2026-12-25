// Flat pictures in the air: flashes, sparks, smoke, rings, lettering. One texture, one material, one draw call.
// Each frame every living sprite is turned to the camera here and written into one instance buffer.
import { INK, THREE } from '../kit.js';
import { IS_DEPTH, SPRITE, SPRITE_SHAPE, SPRITE_UV, paintSprites } from './atlas.js';

/** A ring is drawn by the shader, not from the sheet, so it stays sharp at any size. */
export const RING = IS_DEPTH.length;

// What one sprite remembers.
const X = 0;
const Y = 1;
const Z = 2;
const VX = 3;
const VY = 4;
const VZ = 5;
const AGE = 6;
const LIFE = 7;
const S0 = 8;
const S1 = 9;
const GROW = 10;
const PIC = 11;
const ROLL = 12;
const SPIN = 13;
const R = 14;
const G = 15;
const B = 16;
const ALPHA = 17;
const FADE = 18;
const HEAT = 19;
const LIFT = 20;
const K0 = 21;
const K1 = 22;
const FALL = 23;
const DRAG = 24;
const WAY = 25;
const NX = 26;
const NY = 27;
const NZ = 28;
const STRETCH = 29;
const TWINKLE = 30;
const SWAY = 31;
const FLOOR = 32;
const L0 = 33;
const L1 = 34;
const STRIDE = 35;

const FACE = 0; // square to the camera
const ALONG = 1; // long side along a direction
const FLAT = 2; // lies on a surface
const PER = 16; // numbers per sprite in the instance buffer
const LIFT_RANGE = 6; // the lift is packed into the fraction of a number: this many metres,
const LIFT_LEAST = -3; // starting here

const LAYERS = ['back', 'mid', 'now', 'front'];
const NOW = 2;

const between = (v, d) => (v === undefined ? [d, d] : Array.isArray(v) ? v : [v, v]);

/**
 * How one kind of sprite looks and behaves. Pairs are ranges picked at random, except for the ones marked "to",
 * which run from start to end of its life.
 *   pic     picture name, or several to pick from; 'ring' for a circle
 *   life    seconds       size  height in metres (to)    long  width in metres (to), if not the picture's own shape
 *   grow    1 = even, 3 = quick at first, 0 = up and back down again
 *   turn, spin    radians, radians per second
 *   alpha, fade   opacity, and the part of its life it spends fading out at the end
 *   heat    pictures: 0 = paint, 1 = light. Smoke: 0 = smoke, 1 = fire
 *   k       (to) smoke: 0 whole, 1 burnt away. Rings: thickness as part of the radius
 *   fall, drag, sway, floor   metres per second squared, per second, metres, 1 = lies down when it lands
 *   way     'face' | 'along' its flight or a given direction | 'flat' on a surface
 *   stretch seconds of flight added to its length        twinkle  flickers per second
 *   lift    metres nearer than it is, for the depth test: shows flashes in front of the body they hit.
 *           Less than 0 puts them behind it, so that big ones frame the fighters instead of hiding them
 *   matte   1 = takes the light of the arena (smoke and dust), 0 = shines
 *   layer   'back' | 'mid' | 'now' | 'front', drawn in that order. 'now' = shown for a single frame
 */
export function look(o) {
  const pics = (Array.isArray(o.pic) ? o.pic : [o.pic]).map((p) => (p === 'ring' ? RING : SPRITE[p]));
  if (pics.includes(undefined)) throw new Error(`No such picture: ${o.pic}`);
  return {
    pics,
    life: between(o.life, 0.3),
    size: between(o.size, 0.1),
    long: o.long ? between(o.long) : null,
    grow: o.grow ?? 1,
    turn: o.turn === 'any' ? [-Math.PI, Math.PI] : between(o.turn, 0),
    spin: between(o.spin, 0),
    alpha: o.alpha ?? 1,
    fade: o.fade ?? 0.3,
    heat: o.heat ?? 0,
    k: between(o.k, 0),
    fall: o.fall ?? 0,
    drag: o.drag ?? 0,
    way: { along: ALONG, flat: FLAT }[o.way] ?? FACE,
    stretch: o.stretch ?? 0,
    twinkle: o.twinkle ?? 0,
    sway: o.sway ?? 0,
    floor: o.floor ?? 0,
    lift: o.lift ?? 0.05,
    matte: o.matte ?? 0,
    layer: LAYERS.indexOf(o.layer ?? 'mid'),
    color: o.color ?? null,
  };
}

export class Sprites {
  /** `room` = how many sprites each layer can hold. */
  constructor({ scene, room, scale, rnd }) {
    this.rnd = rnd;
    this.scale = scale;
    this.layers = room.map((max) => ({ data: new Float32Array(max * STRIDE), n: 0, max }));
    const total = room.reduce((a, b) => a + b, 0);
    /** Colour and strength of the arena's light, for smoke and dust. */
    this.light = [1, 1, 1];

    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.out = new Float32Array(total * PER);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.out, PER);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.range = { start: 0, count: 0 };
    for (let i = 0; i < 4; i++) g.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = 0;
    this.geometry = g;

    this.map = new THREE.CanvasTexture(document.createElement('canvas'));
    this.map.premultiplyAlpha = true;
    this.map.anisotropy = 2;
    this.painted = false;
    const cells = new Float32Array((RING + 1) * 4);
    cells.set(SPRITE_UV);
    this.uniforms = { map: { value: this.map }, cells: { value: cells }, inkWidth: { value: 3 }, ink: { value: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthWrite: false,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.name = 'fx-sprites';
    scene.add(this.mesh);
  }

  /** Paints the sheet. Waits for the first arena so that a page can show something before it does this work. */
  paint() {
    if (this.painted) return;
    this.painted = true;
    this.map.image = paintSprites(this.scale);
    this.map.needsUpdate = true;
  }

  clear() {
    for (const l of this.layers) l.n = 0;
  }

  /**
   * Adds a sprite at x, y, z moving at vx, vy, vz. `k` scales its size, `color` replaces the look's own.
   * Returns true, and leaves `this.last` pointing at it, so that `aim`, `wait` and `rest` can adjust it.
   */
  add(o, x, y, z, vx = 0, vy = 0, vz = 0, k = 1, color = o.color) {
    const l = this.layers[o.layer];
    const at = (l.n < l.max ? l.n++ : this.#oldest(l)) * STRIDE;
    const d = l.data;
    const rnd = this.rnd;
    const pick = (r) => r[0] + (r[1] - r[0]) * rnd();
    const c = color || WHITE;
    d[at + X] = x;
    d[at + Y] = y;
    d[at + Z] = z;
    d[at + VX] = vx;
    d[at + VY] = vy;
    d[at + VZ] = vz;
    d[at + AGE] = 0;
    d[at + LIFE] = pick(o.life);
    d[at + S0] = o.size[0] * k;
    d[at + S1] = o.size[1] * k;
    d[at + GROW] = o.grow;
    const pic = o.pics[Math.floor(rnd() * o.pics.length) % o.pics.length];
    const shape = pic === RING ? 1 : SPRITE_SHAPE[pic];
    d[at + PIC] = pic;
    d[at + L0] = (o.long ? o.long[0] : o.size[0] * shape) * k;
    d[at + L1] = (o.long ? o.long[1] : o.size[1] * shape) * k;
    d[at + ROLL] = pick(o.turn);
    d[at + SPIN] = pick(o.spin);
    d[at + R] = c[0] * (o.matte ? this.light[0] : 1);
    d[at + G] = c[1] * (o.matte ? this.light[1] : 1);
    d[at + B] = c[2] * (o.matte ? this.light[2] : 1);
    d[at + ALPHA] = o.alpha;
    d[at + FADE] = o.fade;
    d[at + HEAT] = o.heat;
    d[at + LIFT] = o.lift;
    d[at + K0] = o.k[0];
    d[at + K1] = o.k[1];
    d[at + FALL] = o.fall;
    d[at + DRAG] = o.drag;
    d[at + WAY] = o.way;
    d[at + NX] = 0;
    d[at + NY] = o.way === FLAT ? 1 : 0;
    d[at + NZ] = 0;
    d[at + STRETCH] = o.stretch;
    d[at + TWINKLE] = o.twinkle;
    d[at + SWAY] = o.sway;
    d[at + FLOOR] = o.floor ? -1e6 : -1e9;
    this.data = d;
    this.last = at;
    return this;
  }

  /** Points the last sprite along a direction, or lays it on a surface with this normal. */
  aim(x, y, z) {
    this.data[this.last + NX] = x;
    this.data[this.last + NY] = y;
    this.data[this.last + NZ] = z;
    return this;
  }

  /** Sets the exact height, length and opacity of the last sprite, for ones that are worked out every frame. */
  shape(height, length, alpha) {
    const at = this.last;
    this.data[at + S0] = this.data[at + S1] = height;
    this.data[at + L0] = this.data[at + L1] = length;
    this.data[at + ALPHA] = alpha;
    return this;
  }

  /** Holds the last sprite back for some seconds. */
  wait(seconds) {
    this.data[this.last + AGE] = -seconds;
    return this;
  }

  /** The height at which the last sprite lies down, if its look says it does. */
  rest(y) {
    if (this.data[this.last + FLOOR] > -1e8) this.data[this.last + FLOOR] = y;
    return this;
  }

  // The one with the least life left. Layers are small and this only happens in the thickest of a fight.
  #oldest(l) {
    let best = 0;
    let least = Infinity;
    for (let i = 0, at = 0; i < l.n; i++, at += STRIDE) {
      const left = l.data[at + LIFE] - l.data[at + AGE];
      if (left < least) {
        least = left;
        best = i;
      }
    }
    return best;
  }

  /** Moves everything and writes the instance buffer. `eye` is {p, r, u, f}: camera place and axes. */
  update(dt, eye, height) {
    this.uniforms.inkWidth.value = height * 0.0042;
    let n = 0;
    for (let i = 0; i < this.layers.length; i++) {
      const l = this.layers[i];
      if (i !== NOW) n = this.#layer(l, dt, eye, n);
      else {
        for (let k = 0; k < l.n; k++) n = this.#draw(l.data, k * STRIDE, 0, eye, this.out, n);
        l.n = 0;
      }
    }
    this.geometry.instanceCount = n;
    if (n) {
      this.range.count = n * PER;
      this.buffer.updateRanges.length = 0;
      this.buffer.updateRanges.push(this.range);
      this.buffer.needsUpdate = true;
    }
    return n;
  }

  #layer(l, dt, eye, n) {
    const d = l.data;
    const o = this.out;
    let keep = 0;
    for (let i = 0; i < l.n; i++) {
      let a = i * STRIDE;
      const age = d[a + AGE] + dt;
      const life = d[a + LIFE];
      if (age >= life) continue;
      d[a + AGE] = age;
      // Close the gaps but keep the order: swapping would make overlapping smoke flicker.
      if (keep !== i) {
        d.copyWithin(keep * STRIDE, a, a + STRIDE);
        a = keep * STRIDE;
      }
      keep++;
      if (age < 0) continue;
      this.#move(d, a, dt);
      n = this.#draw(d, a, age / life, eye, o, n);
    }
    l.n = keep;
    return n;
  }

  #move(d, a, dt) {
    const slow = 1 / (1 + d[a + DRAG] * dt);
    d[a + VX] *= slow;
    d[a + VY] = (d[a + VY] - d[a + FALL] * dt) * slow;
    d[a + VZ] *= slow;
    d[a + X] += d[a + VX] * dt;
    d[a + Y] += d[a + VY] * dt;
    d[a + Z] += d[a + VZ] * dt;
    d[a + ROLL] += d[a + SPIN] * dt;
    if (d[a + Y] < d[a + FLOOR]) {
      d[a + Y] = d[a + FLOOR];
      d[a + VX] = d[a + VY] = d[a + VZ] = d[a + SPIN] = d[a + SWAY] = d[a + FALL] = 0;
      d[a + WAY] = FLAT;
      d[a + NY] = 1;
      d[a + NX] = d[a + NZ] = 0;
    }
  }

  #draw(d, a, t, eye, o, n) {
    let x = d[a + X];
    let y = d[a + Y];
    let z = d[a + Z];
    const sway = d[a + SWAY];
    let roll = d[a + ROLL];
    if (sway) {
      const s = Math.sin(d[a + AGE] * 5 + d[a + LIFE] * 40) * sway;
      x += eye.r[0] * s;
      z += eye.r[2] * s;
      roll += s * 5;
    }
    let ex = x - eye.p[0];
    let ey = y - eye.p[1];
    let ez = z - eye.p[2];
    const away = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-3;
    if (ex * eye.f[0] + ey * eye.f[1] + ez * eye.f[2] < 0.05) return n;
    const way = d[a + WAY];
    // Anything about to fill the screen melts away instead: the fight must stay visible.
    const near = way === FLAT ? 1 : Math.min(1, Math.max(0, (away - 0.35) / 0.75));
    let alpha = d[a + ALPHA] * Math.min(1, (1 - t) / d[a + FADE]) * near;
    const flicker = d[a + TWINKLE];
    if (flicker && Math.sin(d[a + AGE] * flicker * 6.28 + d[a + LIFE] * 90) < -0.35) return n;
    if (alpha < 0.01) return n;
    const pic = d[a + PIC];
    const grow = d[a + GROW];
    const g = grow ? 1 - (1 - t) ** grow : Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.6;
    const half = 0.5 * (d[a + S0] + (d[a + S1] - d[a + S0]) * g);
    let length = 0.5 * (d[a + L0] + (d[a + L1] - d[a + L0]) * g);
    let ux;
    let uy;
    let uz;
    let wx;
    let wy;
    let wz;
    if (way === ALONG) {
      ex /= away;
      ey /= away;
      ez /= away;
      let lx = d[a + NX];
      let ly = d[a + NY];
      let lz = d[a + NZ];
      if (d[a + STRETCH]) {
        const v = Math.sqrt(d[a + VX] * d[a + VX] + d[a + VY] * d[a + VY] + d[a + VZ] * d[a + VZ]) || 1e-3;
        length += v * d[a + STRETCH] * 0.5;
        lx = d[a + VX] / v;
        ly = d[a + VY] / v;
        lz = d[a + VZ] / v;
      }
      // Seen end-on it would vanish, so it never gets shorter than a third.
      const along = lx * ex + ly * ey + lz * ez;
      lx -= ex * along;
      ly -= ey * along;
      lz -= ez * along;
      const across = Math.sqrt(lx * lx + ly * ly + lz * lz);
      if (across < 1e-3) {
        lx = eye.r[0];
        ly = eye.r[1];
        lz = eye.r[2];
      } else {
        lx /= across;
        ly /= across;
        lz /= across;
      }
      length = Math.max(Math.min(half, length), length * Math.max(0.34, across));
      ux = lx * length;
      uy = ly * length;
      uz = lz * length;
      wx = (ly * ez - lz * ey) * -half;
      wy = (lz * ex - lx * ez) * -half;
      wz = (lx * ey - ly * ex) * -half;
      if (wy < 0) {
        wx = -wx;
        wy = -wy;
        wz = -wz;
      }
    } else {
      const c = Math.cos(roll);
      const s = Math.sin(roll);
      let r = eye.r;
      let u = eye.u;
      if (way === FLAT) {
        surface(d[a + NX], d[a + NY], d[a + NZ]);
        r = SR;
        u = SU;
      }
      ux = (r[0] * c + u[0] * s) * length;
      uy = (r[1] * c + u[1] * s) * length;
      uz = (r[2] * c + u[2] * s) * length;
      wx = (u[0] * c - r[0] * s) * half;
      wy = (u[1] * c - r[1] * s) * half;
      wz = (u[2] * c - r[2] * s) * half;
    }
    const at = n * PER;
    o[at] = x;
    o[at + 1] = y;
    o[at + 2] = z;
    o[at + 3] = pic + Math.min(0.99, (d[a + LIFT] - LIFT_LEAST) / LIFT_RANGE);
    o[at + 4] = ux;
    o[at + 5] = uy;
    o[at + 6] = uz;
    o[at + 7] = alpha;
    o[at + 8] = wx;
    o[at + 9] = wy;
    o[at + 10] = wz;
    o[at + 11] = (pic === RING ? 4 : IS_DEPTH[pic] ? 2 : 0) + d[a + HEAT];
    o[at + 12] = d[a + R];
    o[at + 13] = d[a + G];
    o[at + 14] = d[a + B];
    // Smoke keeps its shape at first and then burns away faster and faster; a ring thins steadily.
    o[at + 15] = d[a + K0] + (d[a + K1] - d[a + K0]) * (pic === RING ? t : t * t);
    return n + 1;
  }
}

const WHITE = [1, 1, 1];
const SR = [1, 0, 0];
const SU = [0, 0, -1];

/** Two axes SR and SU lying in the surface with normal x, y, z. */
function surface(x, y, z) {
  if (Math.abs(y) > 0.9) {
    // r = any x-ish direction made square to the normal
    const l = Math.hypot(y, x) || 1;
    SR[0] = y / l;
    SR[1] = -x / l;
    SR[2] = 0;
  } else {
    const l = Math.hypot(x, z) || 1;
    SR[0] = z / l;
    SR[1] = 0;
    SR[2] = -x / l;
  }
  SU[0] = y * SR[2] - z * SR[1];
  SU[1] = z * SR[0] - x * SR[2];
  SU[2] = x * SR[1] - y * SR[0];
}

const VERTEX = `
attribute vec4 a0; // centre, picture + lift
attribute vec4 a1; // half its width as a vector, opacity
attribute vec4 a2; // half its height as a vector, kind * 2 + heat
attribute vec4 a3; // colour, k
uniform vec4 cells[${RING + 1}];
varying vec2 vAt;
varying vec2 vPic;
flat varying vec4 vTint;
flat varying vec3 vKind;
void main() {
  vAt = position.xy;
  float cell = floor(a0.w);
  vec4 r = cells[int(cell + 0.5)];
  vPic = mix(r.xy, r.zw, vAt * 0.5 + 0.5);
  vTint = vec4(a3.rgb, a1.w);
  float kind = floor(a2.w * 0.5 + 0.001);
  vKind = vec3(kind, a2.w - kind * 2.0, a3.w);
  vec4 p = viewMatrix * vec4(a0.xyz + a1.xyz * vAt.x + a2.xyz * vAt.y, 1.0);
  gl_Position = projectionMatrix * p;
  float z = min(p.z + (a0.w - cell) * ${LIFT_RANGE.toFixed(1)} + ${LIFT_LEAST.toFixed(1)}, -0.1);
  if (p.z < -0.1) gl_Position.z = (projectionMatrix[2][2] * z + projectionMatrix[3][2]) / -z * gl_Position.w;
}`;

const FRAGMENT = `
uniform sampler2D map;
uniform vec3 ink;
uniform float inkWidth;
varying vec2 vAt;
varying vec2 vPic;
flat varying vec4 vTint;
flat varying vec3 vKind;
void main() {
  vec4 t = texture2D(map, vPic);
  float slope = max(length(vec2(dFdx(t.r), dFdy(t.r))), 0.0015);
  float turn = fwidth(t.g) + 0.001;
  float r = length(vAt);
  float fine = fwidth(r);
  vec4 c = vec4(t.rgb * vTint.rgb, t.a);
  float light = vKind.y;
  if (vKind.x > 1.5) {
    // A brushed ring: the hole sits a little off centre, so the line swells on one side. White inside, colour
    // outside, and a thin line of ink round the lot.
    float hole = length(vAt - vec2(0.22, 0.16) * vKind.z) - 1.0 + vKind.z;
    float cover = smoothstep(1.0, 1.0 - fine * 1.5, r) * smoothstep(-fine, fine, hole);
    vec3 band = mix(vec3(1.0), vTint.rgb, smoothstep(0.35, 0.35 + fine / vKind.z, hole / vKind.z));
    float line = min(fine * inkWidth * 0.5, vKind.z * 0.3);
    c = vec4(mix(ink, band, smoothstep(line - fine, line + fine, 1.0 - r)), 1.0) * cover;
  } else if (vKind.x > 0.5) {
    // Smoke, fire and splashes. The two edges, the shape's own and the one that burns through it, are measured
    // in pixels, so the line of ink is equally thick along both and at any size.
    float left = t.b - vKind.z;
    float burn = max(length(vec2(dFdx(t.b), dFdy(t.b))), 0.0015);
    float inner = min((t.r - 0.03) / slope, left / burn);
    float line = min(inkWidth, 0.15 / slope) * (1.0 - 0.6 * vKind.z);
    float body = smoothstep(line - 0.7, line + 0.7, inner);
    float lit = smoothstep(-turn, turn, t.g - 0.5);
    vec3 fill = vTint.rgb * mix(vec3(0.64, 0.63, 0.71), vec3(1.0), lit);
    fill = mix(ink, fill, smoothstep(0.1, 0.1 + turn, t.g));
    float deep = min(t.r, left * 1.3);
    vec3 fire = mix(vTint.rgb, vec3(1.0, 0.82, 0.2), smoothstep(-slope, slope, deep - 0.24));
    fire = mix(fire, vec3(1.0, 0.98, 0.86), smoothstep(-slope, slope, deep - 0.52));
    c = vec4(mix(ink, mix(fill, fire, vKind.y), body), 1.0) * smoothstep(-0.7, 0.7, inner);
    light = 0.0;
  }
  gl_FragColor = vec4(c.rgb, c.a * (1.0 - light)) * vTint.a;
}`;
