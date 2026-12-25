// Rain, the splashes it makes on the roofs, and what the end of the street looks like through it.
import { Batch, THREE, seeded } from '../kit.js';

const FIELD = [11, 7, 11]; // the box of rain that travels with the camera
const WIND = [-11.5, -10.5, 1.1]; // as it feels from the top deck

const RAIN_VERTEX = `
  attribute vec3 seed;
  attribute vec2 corner;
  uniform vec3 drift;
  uniform vec3 field;
  uniform vec3 along;
  varying float vFade;
  void main() {
    // Drops belong to the world, not to the camera: only the box they are drawn in follows it about.
    vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    vec3 middle = cameraPosition + ahead * field.x * 0.36;
    vec3 p = middle + mod(seed * field + drift - middle, field) - field * 0.5;
    float d = distance(p, cameraPosition);
    vec3 across = normalize(cross(along, p - cameraPosition));
    p += along * corner.y * (0.6 + 0.8 * seed.x) + across * corner.x * (0.0026 + 0.0009 * d);
    vFade = smoothstep(0.7, 1.8, d) * (1.0 - smoothstep(4.5, 7.5, d)) * (1.0 - corner.y) * (0.5 + 0.5 * seed.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const RAIN_FRAGMENT = `
  uniform vec3 color;
  varying float vFade;
  void main() {
    gl_FragColor = vec4(color, 0.62 * vFade);
    #include <colorspace_fragment>
  }`;

const SPLASH_VERTEX = `
  attribute vec4 seed;
  attribute vec2 corner;
  uniform float time;
  uniform vec2 at[3];
  varying vec2 vAt;
  varying float vAge;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float clock = time * (1.7 + seed.w) + seed.y;
    float turn = mod(floor(clock), 97.0);
    vAge = fract(clock);
    vAt = corner;
    vec2 roof = at[int(seed.x)];
    vec2 p = vec2(hash(turn + seed.y * 91.0) * 11.0 - 5.5, hash(turn * 1.7 + seed.z * 57.0) * 2.2 - 1.1);
    float r = 0.03 + 0.1 * sqrt(vAge);
    vec4 world = vec4(roof.x + p.x + corner.x * r, 0.02, roof.y + p.y + corner.y * r, 1.0);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const SPLASH_FRAGMENT = `
  uniform vec3 color;
  varying vec2 vAt;
  varying float vAge;
  void main() {
    float r = length(vAt);
    float ring = smoothstep(0.55, 0.75, r) * (1.0 - smoothstep(0.85, 1.0, r));
    float drop = (1.0 - smoothstep(0.15, 0.35, r)) * step(vAge, 0.3);
    gl_FragColor = vec4(color, max(ring, drop) * (1.0 - vAge) * 0.62);
    #include <colorspace_fragment>
  }`;

/** `count` separate rectangles, each with its own random `seed` of `size` numbers. */
function quads(count, size, corners, fill) {
  const seed = new Float32Array(count * 4 * size);
  const corner = new Float32Array(count * 8);
  const index = new Uint16Array(count * 6);
  const one = new Array(size);
  for (let i = 0; i < count; i++) {
    fill(one, i);
    for (let k = 0; k < 4; k++) {
      seed.set(one, (i * 4 + k) * size);
      corner.set(corners[k], (i * 4 + k) * 2);
    }
    index.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 12), 3)); // three.js insists on one
  g.setAttribute('seed', new THREE.BufferAttribute(seed, size));
  g.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

const glassy = (vertexShader, fragmentShader, uniforms) =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { color: { value: new THREE.Color('#dfe6ff') }, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide });

export class Rain {
  constructor(quality) {
    const rnd = seeded(29);
    const few = quality === 'low' ? 0.5 : 1;
    const speed = Math.hypot(...WIND);
    this.drift = new THREE.Vector3();
    const drops = quads(300 * few, 3, [[-1, 0], [1, 0], [1, 1], [-1, 1]], (s) => s.splice(0, 3, rnd(), rnd(), rnd()));
    this.rain = new THREE.Mesh(drops, glassy(RAIN_VERTEX, RAIN_FRAGMENT, {
      drift: { value: this.drift },
      field: { value: new THREE.Vector3(...FIELD) },
      along: { value: new THREE.Vector3(...WIND).multiplyScalar(-1 / speed) },
    }));
    this.at = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
    const rings = quads(150 * few, 4, [[-1, -1], [-1, 1], [1, 1], [1, -1]], (s, i) => s.splice(0, 4, i % 3, rnd(), rnd(), rnd()));
    this.splash = new THREE.Mesh(rings, glassy(SPLASH_VERTEX, SPLASH_FRAGMENT, { time: { value: 0 }, at: { value: this.at } }));
    this.group = new THREE.Group();
    for (const [m, order] of [[this.splash, 4], [this.rain, 8]]) {
      m.frustumCulled = false;
      m.renderOrder = order;
      this.group.add(m);
    }
  }

  update(time, roofs) {
    // Kept small, so that a phone's floating point never runs out of drops.
    this.drift.set((time * WIND[0]) % FIELD[0], (time * WIND[1]) % FIELD[1], (time * WIND[2]) % FIELD[2]);
    this.splash.material.uniforms.time.value = time % 600;
    for (let i = 0; i < 3; i++) this.at[i].copy(roofs[i]);
  }
}

/** The far end of the street, both ways: paper cut-outs that never come any nearer. */
export function skyline(kit, tone, lamp) {
  const b = new Batch();
  const block = (z, w, h, x) => b.box(1, h + 5, w, tone, { p: [x, (h - 5) / 2 - 1, z], bevel: 0, ink: false });
  for (const s of [1, -1]) {
    const x = s * 78;
    [[-30, 9, 15], [-22, 7, 19], [-14.5, 8, 13], [-7, 6, 10], [7, 7, 12], [14, 6, 17], [21, 8, 13], [30, 9, 18]].forEach(([z, w, h]) => block(z * s, w, h, x));
    const y = -4;
    if (s > 0) {
      // Somebody very important on top of a very long pole.
      b.cyl(0.75, 0.95, 17, tone, { p: [x, y + 10, 0], seg: 10, ink: false });
      b.box(2.6, 1.2, 2.6, tone, { p: [x, y + 19, 0], bevel: 0, ink: false });
      b.capsule(0.55, 1.9, tone, { p: [x, y + 21.2, 0], seg: 8, ink: false });
      b.ball(0.5, tone, { p: [x, y + 23.2, 0], seg: 8, ink: false });
      b.box(0.5, 0.34, 2, tone, { p: [x, y + 23.7, 0], bevel: 0, ink: false });
    } else {
      b.cyl(3.6, 3.6, 9, tone, { p: [x, y + 6, 1], seg: 16, ink: false });
      b.dome(4.2, tone, { p: [x, y + 10.5, 1], s: [1, 1.15, 1], seg: 20, ink: false });
      b.cyl(0.4, 0.7, 2.4, tone, { p: [x, y + 16, 1], seg: 8, ink: false });
      b.ball(0.45, tone, { p: [x, y + 17.4, 1], seg: 8, ink: false });
    }
    const rnd = seeded(s + 9);
    for (let i = 0; i < 44; i++) {
      const z = (rnd() - 0.5) * 66;
      b.box(0.1, 0.7, 0.45, lamp, { p: [x - s * 0.6, rnd() * 11 - 1, z], bevel: 0, ink: false });
    }
  }
  const m = new THREE.Mesh(kit.geometry(b), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  m.renderOrder = -5;
  return m;
}
