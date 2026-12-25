// The pea-souper that ends every round. It is built like the clouds in a toy theatre: painted flats, one behind
// the other, sliding round the edge of the part of the arena that is still safe. The innermost one stands exactly
// on that edge, and a sulphur-yellow line on the floor says where it is. One draw call.
import { THREE, seeded } from '../kit.js';
import { clearZone } from '../../../shared/maps.js';

const ARC = 6; // steps round each corner
const SIDE = 5; // steps along each straight side
const COLUMNS = 4 * (ARC + SIDE) + 1;
/** The flats, back to front: [metres outside the edge, height, opacity]. */
const FLATS = [[3.4, 4.6, 0.96], [1.5, 3.3, 0.84], [0, 2.3, 0.66]];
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
const LOOKUPS = 5; // floor heights looked up per frame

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
    scene.add(this.mesh);
  }

  paint() {
    if (this.map) return;
    this.map = cloudTexture(this.size);
    this.uniforms.map.value = this.map;
  }

  reset(light) {
    this.floor.fill(0);
    this.uniforms.light.value.set(...light).multiplyScalar(0.75).addScalar(0.25);
  }

  /** `open` is how far away the player's own fighter is: anything nearer than that is kept thin. */
  update(view, open) {
    const strength = Math.min(1, Math.max(0, view.t - view.fogStart + 1));
    // Drawn empty for the first frames, so that its shader is ready long before it is needed.
    const warm = this.warm > 0;
    if (warm) this.warm--;
    this.mesh.visible = strength > 0 || warm;
    this.uniforms.strength.value = strength;
    if (!strength) return;
    this.uniforms.time.value = view.time;
    this.uniforms.open.value = open;
    const zone = clearZone(view.ground.map, view.t, view.fogStart);
    this.#heights(view.ground, zone);
    this.#place(zone);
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
  vec3 pale = vec3(0.95, 0.90, 0.68) * light;
  vec3 murk = vec3(0.80, 0.73, 0.50) * light;
  vec3 line = vec3(0.42, 0.36, 0.20) * light;
  vec3 c;
  float a;
  // Keep a clear view of our own fighter, whatever is between them and the camera.
  float clear = smoothstep(open - 0.1, open + 1.3, vFar);
  if (vAt.z < 0.5) {
    float o = vAt.y;
    vec2 t = cloud(vec2(vAt.x, o), vec2(time * 0.2, time * -0.15), 1.0);
    float fine = fwidth(o);
    float lick = smoothstep(-0.02, 0.02, t.r * 0.62 - 0.12 + o);
    // The line: sulphur yellow between two of ink, so that it shows on a dark road and on a white clock face.
    float edge = smoothstep(0.15 + fine, 0.15, abs(o));
    float beat = 0.85 + 0.15 * sin(time * 5.0);
    c = mix(murk, pale, smoothstep(0.46, 0.54, t.g));
    c = mix(c, mix(vec3(0.1, 0.09, 0.13), vec3(1.0, 0.83, 0.12) * beat, smoothstep(0.1 + fine, 0.1, abs(o))), edge);
    a = o < 0.0 ? 0.42 * lick : mix(0.55, 0.92, smoothstep(0.0, 2.5, o));
    a = max(a * mix(0.45, 1.0, clear), edge * mix(0.8, 1.0, clear));
  } else {
    float n = vAt.z;
    float top = n < 1.5 ? ${FLATS[0][1].toFixed(1)} : n < 2.5 ? ${FLATS[1][1].toFixed(1)} : ${FLATS[2][1].toFixed(1)};
    float way = n < 1.5 ? 0.22 : n < 2.5 ? -0.3 : 0.4;
    vec2 t = cloud(vAt.xy, vec2(time * way + n * 1.7, n * 0.9 - time * 0.16), 1.0);
    float slope = clamp(length(vec2(dFdx(t.r), dFdy(t.r))), 0.002, 0.08);
    float turn = fwidth(t.g) + 0.001;
    float water = mix(-0.2, 1.02, smoothstep(top - 1.7, top, vAt.y));
    float cover = smoothstep(water - slope, water + slope, t.r);
    float ink = 1.0 - smoothstep(water + slope * 2.4, water + slope * 4.0, t.r);
    float lit = smoothstep(-turn, turn, t.g - 0.5);
    float depth = n < 1.5 ? 0.7 : n < 2.5 ? 0.86 : 1.0;
    c = mix(mix(murk, pale, lit) * depth, line, ink);
    a = cover * (n < 1.5 ? ${FLATS[0][2]} : n < 2.5 ? ${FLATS[1][2]} : ${FLATS[2][2]});
    // From outside looking in, it must be possible to see the way back.
    if (!gl_FrontFacing) a *= 0.4;
    a *= mix(0.12, 1.0, clear);
  }
  gl_FragColor = vec4(c, a * strength);
}`;
