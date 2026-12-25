// The feds, who end every round. Police tape runs round the part of the arena that is still safe, and it closes in.
// Behind it hangs a thin blue mist, built like the clouds in a toy theatre: painted flats, one behind the other, low
// enough to see over, with the light of four patrol cars sweeping round in it. One draw call; the lamps themselves and
// the searchlight on whoever stays outside are ordinary sprites.
import { THREE, seeded } from '../kit.js';
import { clearZone, fogDepth } from '../../../shared/maps.js';
import { FED, LOOK, WHITE } from './looks.js';

const ARC = 6; // steps round each corner
const SIDE = 5; // steps along each straight side
const COLUMNS = 4 * (ARC + SIDE) + 1;
/** The flats, back to front: [metres outside the edge, height, opacity]. */
const FLATS = [[3.2, 3, 0.62], [1.5, 2.1, 0.5], [0, 1.5, 0.4]];
/** Across the floor: metres outside the edge. */
const FLOOR = [-0.5, 0.35, 9];
const ROWS = FLOOR.length + FLATS.length * 2;
/** Every row of corners: metres outwards, metres up, the same again for the shader, and which surface it belongs to. */
const ROW = new Float32Array([
  ...FLOOR.flatMap((out) => [out, 0.035, out, 0]),
  ...FLATS.flatMap(([out, top], i) => [out, -0.6, -0.6, i + 1, out, top, top, i + 1]),
]);
const PER = 6; // x, y, z, metres round the edge, metres up (or outwards on the floor), which surface
const TILE = 4.5; // metres that one repeat of the cloud pattern covers
const TAPE = 0.95; // metres above the floor
const POSTS = 14;
const CARS = 4; // patrol cars round the cordon, each with a lamp at either end of its roof
const PARKED = 1.9; // metres outside the tape
const SPIN = 1.35; // turns of a lamp per second
const LOOKUPS = 5; // floor heights looked up per frame

const P = [0, 0, 0];

export class Fog {
  constructor({ scene, size }) {
    this.size = size;
    // Corner (cx, cz) and outward normal (nx, nz) of every column. The edge is c * (half size - r) + n * r.
    this.shape = new Float32Array(COLUMNS * 4);
    let k = 0;
    const put = (cx, cz, a) => this.shape.set([cx, cz, Math.cos(a), Math.sin(a)], k++ * 4);
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    corners.forEach(([cx, cz], q) => {
      for (let i = 0; i <= ARC; i++) put(cx, cz, ((q + i / ARC) * Math.PI) / 2);
      const [dx, dz] = corners[(q + 1) % 4];
      for (let i = 1; i < SIDE; i++) put(cx + ((dx - cx) * i) / SIDE, cz + ((dz - cz) * i) / SIDE, ((q + 1) * Math.PI) / 2);
    });
    put(1, 1, 0);
    this.floor = new Float32Array(COLUMNS);
    this.cursor = 0;

    const g = new THREE.BufferGeometry();
    this.out = new Float32Array(COLUMNS * ROWS * PER);
    this.buffer = new THREE.InterleavedBuffer(this.out, PER);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(this.buffer, 3, 0));
    g.setAttribute('at', new THREE.InterleavedBufferAttribute(this.buffer, 3, 3));
    const idx = [];
    const strip = (row) => {
      for (let i = 0; i < COLUMNS - 1; i++) {
        const a = row * COLUMNS + i;
        idx.push(a, a + 1, a + COLUMNS, a + COLUMNS, a + 1, a + COLUMNS + 1);
      }
    };
    for (let r = 0; r < FLOOR.length - 1; r++) strip(r);
    FLATS.forEach((_, i) => strip(FLOOR.length + i * 2));
    g.setIndex(idx);

    this.map = null;
    this.uniforms = {
      map: { value: null },
      time: { value: 0 },
      girth: { value: 1 },
      strength: { value: 0 },
      open: { value: 2.5 },
      caught: { value: 0 },
      light: { value: new THREE.Vector3(1, 1, 1) },
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      depthWrite: false,
      transparent: true,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.name = 'fx-fog';
    this.warm = 2;
    this.beat = 0; // which flash of the blue lights was the last one to light up the arena
    this.lamp = { p: [0, 0, 0], power: 0, seconds: 0.2 };
    scene.add(this.mesh);
  }

  paint() {
    if (this.map) return;
    this.map = cloudTexture(this.size);
    this.uniforms.map.value = this.map;
  }

  reset(light) {
    this.floor.fill(0);
    this.uniforms.light.value.set(...light).multiplyScalar(0.6).addScalar(0.4);
  }

  /**
   * `open` is how far away the player's own fighter `me` is: anything nearer than that is kept thin.
   * Returns {p, power, seconds} when a blue light should flash over the arena, or null.
   */
  update(view, open, box, me) {
    const strength = Math.min(1, Math.max(0, view.t - view.fogStart + 1));
    // Drawn empty for the first frames, so that its shader is ready long before it is needed.
    const warm = this.warm > 0;
    if (warm) this.warm--;
    this.mesh.visible = strength > 0 || warm;
    this.uniforms.strength.value = strength;
    if (!strength) return null;
    this.uniforms.time.value = view.time;
    this.uniforms.open.value = open;
    const zone = clearZone(view.ground.map, view.t, view.fogStart);
    this.#heights(view.ground, zone);
    this.#place(zone);
    const out = me?.alive && view.t > view.fogStart ? fogDepth(zone, me.pos[6], me.pos[8]) : -1;
    this.uniforms.caught.value = Math.min(1, Math.max(0, out * 4));
    this.#search(view, zone, box);
    return this.#cars(view, zone, box, strength, out > 0 ? me : null);
  }

  /** A point on the edge (0..1 round it), `out` metres outside. The height is that of the floor there. */
  #edge(at, zone, out, p) {
    const c = Math.floor((at % 1) * (COLUMNS - 1));
    const s = this.shape;
    p[0] = s[c * 4] * (zone.x - zone.r) + s[c * 4 + 2] * (zone.r + out);
    p[1] = this.floor[c];
    p[2] = s[c * 4 + 1] * (zone.z - zone.r) + s[c * 4 + 3] * (zone.r + out);
    return c;
  }

  /** The lamps on the cars, left and right in turn, and once per turn a wash of blue over everything. */
  #cars(view, zone, box, strength, me) {
    const turn = view.time * SPIN;
    for (let i = 0; i < CARS * 2; i++) {
      const c = this.#edge((Math.floor(i / 2) + 0.5) / CARS, zone, PARKED, P);
      const side = i % 2 ? 0.55 : -0.55;
      const blink = Math.max(0, Math.sin((turn + (i % 2) * 0.5 + i * 0.13) * Math.PI * 2)) ** 2;
      if (blink < 0.05) continue;
      const x = P[0] - this.shape[c * 4 + 3] * side;
      const y = P[1] + 1.55;
      const z = P[2] + this.shape[c * 4 + 2] * side;
      box.sprites.add(LOOK.beacon, x, y, z, 0, 0, 0, 1, FED.screen).shape(2.3 * blink, 2.3 * blink, 0.85 * strength);
      box.sprites.add(LOOK.beacon, x, y, z, 0, 0, 0, 1, WHITE.screen).shape(0.6 * blink, 0.6 * blink, strength);
    }
    const beat = Math.floor(turn * (me ? 2 : 1));
    if (beat === this.beat) return null;
    this.beat = beat;
    const { lamp } = this;
    if (me) for (let k = 0; k < 3; k++) lamp.p[k] = me.pos[3 + k] + (k === 1 ? 1.2 : 0);
    else {
      this.#edge((beat % CARS + 0.5) / CARS, zone, 0.3, lamp.p);
      lamp.p[1] += 2.2;
    }
    lamp.power = (me ? 5 : 3.2) * strength;
    lamp.seconds = me ? 0.24 : 0.42;
    return lamp;
  }

  /** Whoever stays outside stands in a searchlight with a red ring round it. */
  #search(view, zone, box) {
    if (view.t <= view.fogStart) return;
    for (const f of view.fighters) {
      if (!f.alive || fogDepth(zone, f.pos[6], f.pos[8]) <= 0) continue;
      P[0] = f.pos[6];
      P[1] = f.pos[7];
      P[2] = f.pos[8];
      const hit = box.under(P);
      if (!hit || P[1] - hit.y > 3) continue;
      const on = Math.sin(view.time * 13) > -0.3;
      box.sprites.add(LOOK.search, P[0], hit.y + 0.04, P[2], 0, 0, 0, 1).aim(...hit.n).shape(2.6, 2.6, 0.75);
      box.sprites.add(LOOK.wanted, P[0], hit.y + 0.05, P[2], 0, 0, 0, 1).aim(...hit.n).shape(1.7, 1.7, on ? 0.95 : 0.3);
    }
  }

  /** Follows the floor: the bridge lifts, the platforms have a pit between them. A few columns per frame. */
  #heights(ground, zone) {
    const s = this.shape;
    for (let n = 0; n < LOOKUPS; n++) {
      this.cursor = (this.cursor + 1) % (COLUMNS - 1);
      const i = this.cursor * 4;
      const x = s[i] * (zone.x - zone.r) + s[i + 2] * zone.r;
      const z = s[i + 1] * (zone.z - zone.r) + s[i + 3] * zone.r;
      const hit = ground.floor(x, z, 5);
      // Tables, rails and passing trains are not floor.
      const ok = hit && hit.n[1] > 0.8 && Math.min(hit.b.h[0], hit.b.h[2]) > 0.9 && hit.b.tag !== 'train' && !hit.b.tag.startsWith('wall');
      // Where there is none, over the river, it carries on at the height it had.
      this.floor[this.cursor] = ok ? hit.y : this.floor[(this.cursor || COLUMNS - 1) - 1];
    }
    this.floor[COLUMNS - 1] = this.floor[0];
  }

  #place(zone) {
    const s = this.shape;
    const o = this.out;
    let girth = 0;
    let px = 0;
    let pz = 0;
    for (let c = 0; c < COLUMNS; c++) {
      const cx = s[c * 4] * (zone.x - zone.r);
      const cz = s[c * 4 + 1] * (zone.z - zone.r);
      const nx = s[c * 4 + 2];
      const nz = s[c * 4 + 3];
      const x = cx + nx * zone.r;
      const z = cz + nz * zone.r;
      if (c) girth += Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
      const y = this.floor[c];
      for (let row = 0; row < ROWS; row++) {
        const r = row * 4;
        const k = (row * COLUMNS + c) * PER;
        o[k] = x + nx * ROW[r];
        o[k + 1] = y + ROW[r + 1];
        o[k + 2] = z + nz * ROW[r];
        o[k + 3] = girth;
        o[k + 4] = ROW[r + 2];
        o[k + 5] = ROW[r + 3];
      }
    }
    this.uniforms.girth.value = girth;
    this.buffer.needsUpdate = true;
  }
}

/**
 * Heaped cloud lumps that repeat without a seam: red = how far the nearest lump bulges, green = light on it.
 * The light is taken from the lump whose middle is lowest, as if each stood in front of the ones above it: that is
 * what makes round billows out of circles.
 */
function cloudTexture(size) {
  const rnd = seeded(1952);
  const lumps = Array.from({ length: 30 }, (_, i) => [((i % 6) + rnd()) / 6, (Math.floor(i / 6) + rnd()) / 5, 0.1 + rnd() * 0.08]);
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let bulge = 0;
      let front = -1;
      let tone = 0.3;
      for (const [x, y, r] of lumps) {
        let dx = (i + 0.5) / size - x;
        let dy = (j + 0.5) / size - y;
        dx -= Math.round(dx);
        dy -= Math.round(dy);
        const inside = r * r - dx * dx - dy * dy;
        if (inside <= 0) continue;
        bulge = Math.max(bulge, inside);
        if (dy < front) continue;
        front = dy;
        tone = 0.5 + (0.9 - Math.hypot(dx + r * 0.3, dy - r * 0.5) / r) * 0.8;
      }
      const at = (j * size + i) * 4;
      data[at] = (Math.sqrt(bulge) / 0.18) * 255;
      data[at + 1] = Math.max(0, Math.min(255, tone * 255));
      data[at + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const VERTEX = `
attribute vec3 at;
varying vec3 vAt;
varying float vFar;
void main() {
  vAt = at;
  vec4 p = viewMatrix * vec4(position, 1.0);
  vFar = length(p.xyz);
  gl_Position = projectionMatrix * p;
}`;

const FRAGMENT = `
uniform sampler2D map;
uniform float time;
uniform float girth;
uniform float strength;
uniform float open;
uniform float caught;
uniform vec3 light;
varying vec3 vAt;
varying float vFar;

// The pattern runs round the edge in metres. Where the end meets the beginning, one is faded into the other.
vec2 cloud(vec2 p, vec2 shift, float squeeze) {
  vec2 a = texture2D(map, (p + shift) * vec2(1.0, squeeze) / ${TILE.toFixed(1)}).rg;
  vec2 b = texture2D(map, (p + shift - vec2(girth, 0.0)) * vec2(1.0, squeeze) / ${TILE.toFixed(1)}).rg;
  return mix(a, b, smoothstep(girth - 2.5, girth, p.x));
}

void main() {
  vec3 pale = vec3(0.60, 0.70, 0.92) * light;
  vec3 murk = vec3(0.24, 0.30, 0.52) * light;
  vec3 line = vec3(0.10, 0.12, 0.26);
  vec3 blue = vec3(0.12, 0.31, 0.85);
  // Four beams of blue going round in the mist, as if the lamps on the cars were turning.
  float beam = pow(0.5 + 0.5 * cos((vAt.x / girth * ${CARS.toFixed(1)} - time * 0.42) * 6.2832), 7.0);
  float pulse = 0.5 + 0.5 * sin(time * 11.0);
  vec3 c;
  float a;
  // Keep a clear view of our own fighter, whatever is between them and the camera.
  float clear = smoothstep(open - 0.1, open + 1.3, vFar);
  if (vAt.z < 0.5) {
    float o = vAt.y;
    vec2 t = cloud(vec2(vAt.x, o), vec2(time * 0.2, time * -0.15), 1.0);
    float fine = fwidth(o);
    float lick = smoothstep(-0.02, 0.02, t.r * 0.62 - 0.12 + o);
    // On the floor right under the tape: blue between two lines of white, so that it shows on any ground.
    float edge = smoothstep(0.13 + fine, 0.13, abs(o));
    c = mix(murk, pale, smoothstep(0.46, 0.54, t.g));
    c = mix(c, vec3(0.35, 0.62, 1.0), beam * smoothstep(-0.1, 0.6, o) * 0.85);
    c = mix(c, mix(vec3(0.95, 0.97, 1.0), mix(blue, vec3(1.0, 0.16, 0.14), caught * pulse), smoothstep(0.08 + fine, 0.08, abs(o))), edge);
    a = o < 0.0 ? 0.26 * lick : mix(0.36, 0.62, smoothstep(0.0, 2.5, o));
    a = max(a * mix(0.6, 1.0, clear), edge * mix(0.85, 1.0, clear));
  } else {
    float n = vAt.z;
    float top = n < 1.5 ? ${FLATS[0][1].toFixed(1)} : n < 2.5 ? ${FLATS[1][1].toFixed(1)} : ${FLATS[2][1].toFixed(1)};
    float way = n < 1.5 ? 0.22 : n < 2.5 ? -0.3 : 0.4;
    vec2 t = cloud(vAt.xy, vec2(time * way + n * 1.7, n * 0.9 - time * 0.16), 1.0);
    float slope = clamp(length(vec2(dFdx(t.r), dFdy(t.r))), 0.002, 0.08);
    float turn = fwidth(t.g) + 0.001;
    float water = mix(-0.2, 1.02, smoothstep(top - 1.4, top, vAt.y));
    float cover = smoothstep(water - slope, water + slope, t.r);
    float ink = 1.0 - smoothstep(water + slope * 2.4, water + slope * 4.0, t.r);
    float lit = smoothstep(-turn, turn, t.g - 0.5);
    float depth = n < 1.5 ? 0.7 : n < 2.5 ? 0.86 : 1.0;
    c = mix(mix(murk, pale, lit) * depth, line, ink);
    a = cover * (n < 1.5 ? ${FLATS[0][2]} : n < 2.5 ? ${FLATS[1][2]} : ${FLATS[2][2]});
    // From outside looking in, it must be possible to see the way back.
    if (!gl_FrontFacing) a *= 0.4;
    a *= 1.0 - 0.5 * caught;
    c = mix(c, vec3(0.32, 0.60, 1.0), beam * 0.75);
    a = min(1.0, a * (1.0 + beam * 0.7)) * mix(0.12, 1.0, clear);
    if (n > 2.5) {
      // The tape itself: it sags between its posts and flutters a little.
      float u = vAt.x / girth * ${POSTS.toFixed(1)};
      float bay = fract(u);
      float sag = 4.0 * bay * (1.0 - bay);
      float y = vAt.y - ${TAPE} + sag * (0.10 + 0.02 * sin(time * 2.3 + floor(u) * 1.7)) + 0.012 * sin(vAt.x * 5.0 - time * 7.0);
      float soft = fwidth(vAt.y) + 0.002;
      float tape = smoothstep(0.085 + soft, 0.085, abs(y));
      float rim = smoothstep(0.062, 0.062 + soft, abs(y));
      float slant = fract((vAt.x + y * 0.9) / 0.44);
      float wide = fwidth(vAt.x) / 0.44 + 0.01;
      float white = smoothstep(0.5 - wide, 0.5 + wide, slant) - smoothstep(1.0 - wide, 1.0, slant);
      vec3 paint = mix(blue, vec3(0.96, 0.97, 1.0), white);
      paint = mix(paint, vec3(0.08, 0.07, 0.11), rim);
      paint = mix(paint, vec3(1.0, 0.2, 0.16), caught * pulse * 0.6);
      float across = min(bay, 1.0 - bay) * girth / ${POSTS.toFixed(1)};
      float thin = fwidth(vAt.x) + 0.002;
      float post = smoothstep(0.034 + thin, 0.034, across) * step(vAt.y, ${(TAPE + 0.1).toFixed(2)});
      float seen = mix(0.45, 1.0, clear);
      c = mix(c, vec3(0.08, 0.07, 0.11), post * seen);
      a = max(a, post * seen);
      c = mix(c, paint, tape);
      a = max(a, tape * seen);
    }
  }
  gl_FragColor = vec4(c, a * strength);
}`;
