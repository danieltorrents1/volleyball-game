// Blood in the air: drops of a few millimetres, strings that hang together until they are pulled apart, a fine mist.
// Every piece is a strip that faces the camera, shaded as if it were round, all in one draw call.
// A drop that is thinner than a pixel is drawn one pixel wide and fainter instead: no sparkle, no crawling.
import { THREE } from '../kit.js';

const X = 0;
const Y = 1;
const Z = 2;
const VX = 3;
const VY = 4;
const VZ = 5;
const AGE = 6;
const LIFE = 7;
const R = 8;
const MATE = 9; // the piece that left just before it on the same string, or -1
const NAME = 10; // its own number, to know whether its mate is still the same piece
const MATES = 11;
const FLOOR = 12; // where it is expected to land
const KNOWN = 13; // 0 = only guessed
const WALL = 14; // age at which it reaches a wall, or Infinity
const KIND = 15; // 0 drop, 1 mist
const MARK = 16; // 1 = leaves a mark where it lands
const STRIDE = 17;

const PER = 12; // numbers per piece for the graphics card
const G = 11; // less than for bodies, or a jet would be over before anybody has seen it
const LOOKUPS = 12; // floors and walls looked up per frame
const TEAR = 0.1; // metres that a string can be pulled out to

export class Drops {
  /** `onLand(p, v, radius, hit)` is called with every drop that comes down and is to leave a mark; `onFly(x, y, z, vx, vy, vz, r)` answers true when it has struck somebody. */
  constructor({ scene, max, rnd, onLand }) {
    this.max = max;
    this.rnd = rnd;
    this.onLand = onLand;
    this.onFly = null;
    this.data = new Float32Array(max * STRIDE);
    this.used = new Uint8Array(max);
    this.high = 0; // slots above this one have never been used since the last clear
    this.alive = 0;
    this.hunt = 0;
    this.look = 0;
    this.turn = 0;
    this.names = 1;
    this.out = new Float32Array(max * PER);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.out, PER).setUsage(THREE.DynamicDrawUsage);
    this.range = { start: 0, count: 0 };
    for (let i = 0; i < 3; i++) g.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = 0;
    this.geometry = g;
    this.uniforms = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      toSun: { value: new THREE.Vector3(0, 1, 0) }, sun: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, ground: { value: new THREE.Color() },
      lamp: { value: new THREE.Vector4() }, lampAt: { value: new THREE.Vector3() }, pixel: { value: 0.001 },
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true, depthWrite: false, transparent: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    this.mesh.name = 'fx-blood';
    scene.add(this.mesh);
  }

  clear() {
    this.used.fill(0);
    this.high = this.alive = 0;
    this.geometry.instanceCount = 0;
    this.mesh.visible = false;
  }

  #free() {
    for (let k = 0; k < this.max; k++) {
      const i = (this.hunt + k) % this.max;
      if (this.used[i]) continue;
      this.hunt = i + 1;
      return i;
    }
    // Full: the slots are handed out in turn, so the next one is about the oldest.
    this.hunt = (this.hunt + 1) % this.max;
    this.alive--;
    return this.hunt;
  }

  /**
   * One piece of radius r metres. `mate` is the slot returned for the piece before it on the same string, -1 for none.
   * `floor` is the height below the wound: a first guess. Returns the slot.
   */
  add(x, y, z, vx, vy, vz, r, { life = 2.5, mate = -1, floor = -1e6, kind = 0, mark = 1, age = 0 } = NONE) {
    const i = this.#free();
    const d = this.data;
    const a = i * STRIDE;
    d[a + X] = x + vx * age;
    d[a + Y] = y + (vy - G * 0.5 * age) * age;
    d[a + Z] = z + vz * age;
    d[a + VX] = vx;
    d[a + VY] = vy - G * age; // or two pieces of one frame would drift apart later
    d[a + VZ] = vz;
    d[a + AGE] = 0;
    d[a + LIFE] = life;
    d[a + R] = r;
    d[a + MATE] = mate;
    d[a + MATES] = mate >= 0 ? d[mate * STRIDE + NAME] : 0;
    d[a + NAME] = this.names = (this.names % 1e6) + 1;
    d[a + FLOOR] = floor;
    d[a + KNOWN] = kind ? 1 : 0;
    d[a + WALL] = Infinity;
    d[a + KIND] = kind;
    d[a + MARK] = mark;
    this.used[i] = 1;
    this.alive++;
    this.high = Math.max(this.high, i + 1);
    return i;
  }

  #kill(i) {
    this.used[i] = 0;
    this.alive--;
  }

  /** Finds out where a few of the flying drops are going to come down, and whether a wall is in the way. */
  #ahead(ground) {
    const d = this.data;
    for (let k = 0, left = LOOKUPS; k < this.high && left > 0; k++) {
      this.look = (this.look + 1) % this.high;
      const a = this.look * STRIDE;
      if (!this.used[this.look] || d[a + KNOWN]) continue;
      d[a + KNOWN] = 1;
      left--;
      const fall = Math.max(0.05, d[a + Y] - Math.max(d[a + FLOOR], d[a + Y] - 4));
      const v = d[a + VY];
      const t = (v + Math.sqrt(Math.max(0, v * v + 2 * G * fall))) / G;
      const speed = Math.hypot(d[a + VX], d[a + VZ]);
      if (speed > 1.2) {
        P[0] = d[a + X];
        P[1] = d[a + Y];
        P[2] = d[a + Z];
        D[0] = d[a + VX] / speed;
        D[1] = 0;
        D[2] = d[a + VZ] / speed;
        const hit = ground.ray(P, D, Math.min(5, speed * t));
        if (hit && Math.abs(hit.n[1]) < 0.4) d[a + WALL] = d[a + AGE] + hit.t / speed;
      }
      const hit = ground.floor(d[a + X] + d[a + VX] * t, d[a + Z] + d[a + VZ] * t, d[a + Y] + 0.3);
      d[a + FLOOR] = hit ? hit.y : -1e6;
    }
  }

  /** `eye` is {p, r, u, f}, `pixel` the width of a pixel one metre away. */
  update(dt, ground, eye, pixel) {
    if (!this.alive) {
      this.mesh.visible = false;
      return 0;
    }
    if (ground) this.#ahead(ground);
    const d = this.data;
    this.turn = (this.turn + 1) % 3;
    for (let i = 0; i < this.high; i++) {
      if (!this.used[i]) continue;
      const a = i * STRIDE;
      d[a + AGE] += dt;
      if (d[a + AGE] >= d[a + LIFE] || d[a + Y] < -30) {
        this.#kill(i);
        continue;
      }
      const v = Math.sqrt(d[a + VX] ** 2 + d[a + VY] ** 2 + d[a + VZ] ** 2);
      // Air: the smaller the drop, the sooner it is stopped.
      const slow = 1 / (1 + (d[a + KIND] ? 7 : (0.00045 / d[a + R]) * v) * dt);
      d[a + VX] *= slow;
      d[a + VY] = (d[a + VY] - (d[a + KIND] ? G * 0.25 : G) * dt) * slow;
      d[a + VZ] *= slow;
      d[a + X] += d[a + VX] * dt;
      d[a + Y] += d[a + VY] * dt;
      d[a + Z] += d[a + VZ] * dt;
      if (d[a + KIND]) continue;
      if (i % 3 === this.turn && d[a + AGE] > 0.07 && this.onFly?.(d[a + X], d[a + Y], d[a + Z], d[a + VX], d[a + VY], d[a + VZ], d[a + R])) this.#kill(i);
      else if (d[a + AGE] >= d[a + WALL]) this.#wall(i, a, ground);
      else if (d[a + VY] < 0 && d[a + Y] <= d[a + FLOOR]) this.#floor(i, a, ground);
    }
    while (this.high && !this.used[this.high - 1]) this.high--;
    return this.#draw(eye, pixel);
  }

  #land(a, hit) {
    const d = this.data;
    if (!d[a + MARK]) return;
    D[0] = d[a + VX];
    D[1] = d[a + VY];
    D[2] = d[a + VZ];
    this.onLand(P, D, d[a + R], hit);
  }

  #wall(i, a, ground) {
    const d = this.data;
    d[a + WALL] = Infinity;
    const speed = Math.hypot(d[a + VX], d[a + VZ]) || 1;
    D[0] = d[a + VX] / speed;
    D[1] = 0;
    D[2] = d[a + VZ] / speed;
    P[0] = d[a + X] - D[0] * 0.5;
    P[1] = d[a + Y];
    P[2] = d[a + Z] - D[2] * 0.5;
    const hit = ground?.ray(P, D, 0.8);
    if (!hit) return; // flew over the top of it
    P[0] += D[0] * hit.t;
    P[2] += D[2] * hit.t;
    this.#land(a, hit);
    this.#kill(i);
  }

  #floor(i, a, ground) {
    const d = this.data;
    const hit = ground?.floor(d[a + X], d[a + Z], Math.max(d[a + Y], d[a + FLOOR]) + 0.25);
    if (hit && hit.y > d[a + Y] - 0.12) {
      P[0] = d[a + X];
      P[1] = hit.y;
      P[2] = d[a + Z];
      this.#land(a, hit);
      this.#kill(i);
    } else d[a + FLOOR] = hit ? hit.y : -1e6; // slid past an edge
  }

  #draw(eye, pixel) {
    const d = this.data;
    const o = this.out;
    let n = 0;
    for (let i = 0; i < this.high; i++) {
      if (!this.used[i]) continue;
      const a = i * STRIDE;
      const x = d[a + X];
      const y = d[a + Y];
      const z = d[a + Z];
      const deep = (x - eye.p[0]) * eye.f[0] + (y - eye.p[1]) * eye.f[1] + (z - eye.p[2]) * eye.f[2];
      if (deep < 0.25) continue;
      let r = d[a + R];
      let alpha = Math.min(1, (d[a + LIFE] - d[a + AGE]) * 8);
      let qx;
      let qy;
      let qz;
      let q = r;
      if (d[a + KIND]) {
        const t = d[a + AGE] / d[a + LIFE];
        r = q = r * (0.35 + 1.1 * Math.sqrt(t));
        alpha = 0.34 * (1 - t) ** 1.5;
        qx = x;
        qy = y;
        qz = z;
      } else {
        const m = d[a + MATE] * STRIDE;
        let long = 0;
        if (m >= 0) {
          if (this.used[d[a + MATE]] && d[m + NAME] === d[a + MATES]) long = Math.hypot(d[m + X] - x, d[m + Y] - y, d[m + Z] - z);
          if (!long || long > TEAR) d[a + MATE] = -1;
        }
        if (d[a + MATE] >= 0) {
          qx = d[m + X];
          qy = d[m + Y];
          qz = d[m + Z];
          q = d[m + R];
          // Pulled longer it gets thinner: there is only so much in it.
          const thin = Math.sqrt(1 / (1 + long * 26));
          r *= thin;
          q *= thin;
        } else {
          // As a camera sees it: smeared along its way for the time that the shutter is open.
          qx = x - d[a + VX] * SHUTTER;
          qy = y - d[a + VY] * SHUTTER;
          qz = z - d[a + VZ] * SHUTTER;
          q = r * 0.55;
        }
        const least = deep * pixel * 0.62;
        if (r < least) {
          alpha *= Math.max(0.3, r / least);
          r = least;
        }
        q = Math.max(q, least * 0.8);
      }
      const at = n++ * PER;
      o[at] = x;
      o[at + 1] = y;
      o[at + 2] = z;
      o[at + 3] = r;
      o[at + 4] = qx;
      o[at + 5] = qy;
      o[at + 6] = qz;
      o[at + 7] = q;
      o[at + 8] = alpha;
      o[at + 9] = d[a + KIND];
      o[at + 10] = Math.min(1, d[a + R] / 0.005);
      o[at + 11] = 0;
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) {
      this.range.count = n * PER;
      this.buffer.updateRanges.length = 0;
      this.buffer.updateRanges.push(this.range);
      this.buffer.needsUpdate = true;
    }
    return n;
  }
}

const NONE = {};
const P = [0, 0, 0];
const D = [0, 0, 0];
const SHUTTER = 1 / 130;

const VERTEX = `
attribute vec4 a0; // one end and its radius
attribute vec4 a1; // the other end
attribute vec4 a2; // opacity, 1 = mist, thickness
varying vec2 vAt;
varying vec3 vWay;
varying vec3 vSide;
varying vec3 vWorld;
flat varying vec3 vKind;
varying vec2 vEnds; // how far before the first and beyond the second end, in radii
#include <fog_pars_vertex>
void main() {
  vec3 eye = normalize(a0.xyz - cameraPosition);
  vec3 way = a1.xyz - a0.xyz;
  way -= eye * dot(way, eye);
  float l = length(way);
  way = l > 1e-5 ? way / l : normalize(cross(eye, vec3(0.31, 0.91, 0.27)));
  vec3 side = normalize(cross(way, eye));
  float r = mix(a0.w, a1.w, position.y);
  // The strip reaches one radius past both ends, where the round caps are.
  vec3 at = mix(a0.xyz - way * a0.w, a1.xyz + way * a1.w, position.y) + side * position.x * r;
  float along = position.y * (l + a0.w + a1.w) - a0.w;
  vAt = vec2(position.x, along / r);
  vEnds = vec2(-along / a0.w, (along - l) / a1.w);
  vWay = way;
  vSide = side;
  vWorld = at;
  vKind = vec3(a2.x, a2.y, a2.z);
  vec4 mvPosition = viewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = `
uniform vec3 toSun, sun, sky, ground, lampAt;
uniform vec4 lamp;
varying vec2 vAt;
varying vec3 vWay;
varying vec3 vSide;
varying vec3 vWorld;
flat varying vec3 vKind;
varying vec2 vEnds; // how far before the first and beyond the second end, in radii
#include <fog_pars_fragment>
void main() {
  vec3 toEye = normalize(cameraPosition - vWorld);
  float across = abs(vAt.x);
  float ends = max(0.0, max(vEnds.x, vEnds.y));
  float d = length(vec2(across, ends));
  float a;
  vec3 normal;
  vec3 light;
  vec3 c;
  if (vKind.y > 0.5) {
    float r = length(vec2(vAt.x, vAt.y));
    a = pow(max(0.0, 1.0 - r), 1.6);
    light = mix(ground, sky, 0.6) + sun * 0.35;
    c = vec3(0.33, 0.02, 0.016) * light;
  } else {
    float soft = max(fwidth(d), 0.02);
    a = 1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.2, d);
    normal = normalize(vSide * vAt.x + vWay * (vEnds.y > vEnds.x ? ends : -ends) + toEye * sqrt(max(0.05, 1.0 - d * d)));
    vec3 lampWay = lampAt - vWorld;
    float lampLight = lamp.w / (1.0 + dot(lampWay, lampWay));
    // Light goes through the thin edges and is swallowed in the middle.
    float deep = sqrt(max(0.0, 1.0 - d * d)) * vKind.z;
    vec3 tint = mix(vec3(0.36, 0.013, 0.01), vec3(0.11, 0.004, 0.004), deep);
    light = mix(ground, sky, normal.y * 0.5 + 0.5) + sun * (0.25 + 0.75 * max(0.0, dot(normal, toSun))) + lamp.rgb * lampLight;
    float glance = pow(1.0 - max(0.0, dot(normal, toEye)), 4.0);
    vec3 half_ = normalize(toSun + toEye);
    c = tint * light + sky * (0.04 + 0.35 * glance) * max(0.0, normal.y * 0.6 + 0.4) * vKind.z + sun * pow(max(0.0, dot(normal, half_)), 60.0) * 0.5 * vKind.z;
  }
  a *= vKind.x;
  if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
}`;
