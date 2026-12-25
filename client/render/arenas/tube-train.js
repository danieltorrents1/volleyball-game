// The train that does not stop, the tunnels it comes out of, and the light it pushes ahead of itself.
import { Batch, INK, THREE, blend, shade } from '../kit.js';
import { smooth } from '../../../shared/constants.js';
import { nextTrain, trainAt } from '../../../shared/maps.js';
import { DANGER, Halos, haloMaterial, vanish } from './tube-tools.js';

const RED = '#cf2f31';
const CREAM = '#f1e6c9';
const ROOF = '#8b919d';
const WARM = '#ffd58a';

/** The collision box of the train: nothing may show while the camera is inside it. */
const HALF = 16.5;
const LOW = -0.95;
const HIGH = 2.5;
const SIDE = 1.5;

// Outline of a carriage seen from the front, from the foot of one side to the middle of the roof: [z, y, colour of
// the strip above].
const SHELL = [
  [1.34, -0.66, shade(RED, 0.62)],
  [1.46, -0.3, RED],
  [1.5, 0.02, RED],
  [1.5, 0.2, '#f7d98c'],
  [1.5, 0.27, CREAM],
  [1.5, 1.44, RED],
  [1.43, 1.72, blend(ROOF, INK, 0.25)],
  [1.24, 2.03, ROOF],
  [0.93, 2.28, shade(ROOF, 1.08)],
  [0.48, 2.44, shade(ROOF, 1.14)],
  [0, HIGH, null],
];

/** A strip of the shell between two cross-sections; `k` shrinks a section for the rounded nose. */
function strip(b, i, x0, k0, x1, k1, color) {
  const at = (j, side, x, k) => [x, LOW + (SHELL[j][1] - LOW) * (1 - (1 - k) * 0.5), SHELL[j][0] * side * k];
  for (const side of [1, -1]) {
    const q = [at(i, side, x0, k0), at(i, side, x1, k1), at(i + 1, side, x1, k1), at(i + 1, side, x0, k0)];
    if (side < 0) q.reverse();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    b.add(g, color);
  }
}

function carriage(b, x0, x1) {
  for (let i = 0; i < SHELL.length - 1; i++) strip(b, i, x0, 1, x1, 1, SHELL[i][2]);
}

/** One end of the train, built facing +x with its flat front at x = 0. */
function cab(b, lamp) {
  for (let i = 0; i < SHELL.length - 1; i++) strip(b, i, -0.42, 1, 0, 0.86, i < 3 ? shade(RED, 0.92) : i < 6 ? RED : SHELL[i][2]);
  // The face. It has never liked anybody.
  const front = SHELL.map(([z, y]) => [z * 0.86, LOW + (y - LOW) * 0.93]);
  const outline = [...front, ...front.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
  const face = (pts, depth, color, x, o = {}) => b.slab(pts.map(([z, y]) => [-z, y]), depth, color, { p: [x, 0, 0], r: [0, Math.PI / 2, 0], ...o });
  face(outline, 0.06, RED, -0.03);
  face([[1.18, 0.52], [1.18, 1.62], [0.95, 1.84], [-0.95, 1.84], [-1.18, 1.62], [-1.18, 0.52], [-0.5, 0.18], [0.5, 0.18]], 0.05, CREAM, 0.01);
  for (const s of [1, -1]) {
    // Windows slope down to the middle, like eyebrows.
    face([[s * 0.42, 0.72], [s * 1.06, 0.72], [s * 1.06, 1.52], [s * 0.42, 1.22]], 0.05, '#2a3550', 0.035);
    face([[s * 0.5, 0.82], [s * 0.66, 0.82], [s * 0.86, 1.34], [s * 0.72, 1.28]], 0.02, '#6c7fa6', 0.062, { ink: false });
    face([[s * 0.34, 1.22], [s * 1.14, 1.6], [s * 1.14, 1.76], [s * 0.34, 1.38]], 0.16, shade(RED, 0.7), 0.05);
    b.cyl(0.25, 0.27, 0.12, '#3a3540', { p: [0.06, -0.06, s * 0.86], r: [0, 0, -Math.PI / 2] });
    b.cyl(0.19, 0.19, 0.06, lamp, { p: [0.12, -0.06, s * 0.86], r: [0, 0, -Math.PI / 2], glow: 1.6, ink: false });
    b.cyl(0.09, 0.1, 0.1, '#3a3540', { p: [0.05, 0.36, s * 1.05], r: [0, 0, -Math.PI / 2], seg: 10 });
    b.cyl(0.065, 0.065, 0.05, lamp, { p: [0.1, 0.36, s * 1.05], r: [0, 0, -Math.PI / 2], seg: 10, glow: 1.6, ink: false });
  }
  face([[-0.3, 0.02], [0.3, 0.02], [0.3, 1.36], [-0.3, 1.36]], 0.05, shade(RED, 0.86), 0.04);
  face([[-0.19, 0.74], [0.19, 0.74], [0.19, 1.24], [-0.19, 1.24]], 0.03, '#2a3550', 0.065);
  // Bared teeth: the grille over the coupling.
  b.box(0.1, 0.28, 1.1, '#241d26', { p: [0.03, -0.42, 0] });
  for (let i = -3; i <= 3; i++) b.box(0.06, 0.24, 0.09, '#d9d3c4', { p: [0.08, -0.42, i * 0.15], ink: false });
  b.box(0.16, 0.13, 2.3, '#3a3540', { p: [0.04, -0.68, 0] });
}

function trainBatch() {
  const b = new Batch();
  for (let i = 0; i < 3; i++) {
    const x0 = -HALF + 0.42 + i * 10.85;
    const x1 = x0 + 10.46;
    carriage(b, x0, x1);
    for (const x of [x0, x1]) {
      if (Math.abs(x) < HALF - 1) b.box(0.05, 2.7, 2.5, '#5a4a4c', { p: [x, 0.7, 0], ink: false, bevel: 0 });
    }
    if (i < 2) b.box(0.5, 2.3, 1.5, '#2b242c', { p: [x1 + 0.2, 0.7, 0], ink: false });
    b.box(9.4, 0.3, 2.1, '#2b242c', { p: [(x0 + x1) / 2, -0.7, 0], ink: false });
    for (const w of [1.5, 2.9, 7.5, 8.9]) {
      for (const s of [1, -1]) b.cyl(0.36, 0.36, 0.14, '#4b4650', { p: [x0 + w, -0.66, s * 0.82], r: [Math.PI / 2, 0, 0], seg: 12, ink: false });
    }
    // Ventilators along the roof.
    for (const v of [2, 5.2, 8.4]) b.box(1.1, 0.12, 0.5, shade(ROOF, 0.8), { p: [x0 + v, HIGH - 0.04, 0], bevel: 0.04 });
  }
  b.group([HALF, 0, 0], null, () => cab(b, '#fff6d8'));
  b.group([-HALF, 0, 0], [0, Math.PI, 0], () => cab(b, '#ff3b30'));
  return b;
}

/** Light from the windows on the platforms, streaks of speed along the sides, sparks off the live rail. */
function rush() {
  const h = new Halos();
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      for (const w of [0.93, 4.35, 6.15, 9.65]) h.pool([-HALF + 0.35 + i * 10.85 + w, 0.012, s * 2.5], [1.2, 0, 0], [0, 0, 1], WARM, 0.34);
    }
    for (let i = 0; i < 9; i++) {
      const y = -0.3 + ((i * 0.61) % 2.3);
      h.pool([-HALF - 1 + ((i * 7.3) % 32), y, s * (y > 1.5 ? 1.36 : 1.53)], [3.4, 0, 0], [0, 0.03, 0], '#fff3d0', 0.75);
    }
  }
  // Tails of light left behind the last carriage.
  for (const [y, z, l] of [[0.35, 1.3, 7], [-0.06, 0.86, 9], [1.5, 1.2, 6], [2.3, 0.4, 5]]) {
    for (const s of [1, -1]) h.pool([-HALF - l, y, z * s], [l, 0, 0], [0, 0.05, 0], y < 0 ? '#ff5a3c' : '#ffe2a8', 0.6);
  }
  for (let i = 0; i < 6; i++) h.lamp([-13 + i * 5.3, -0.98, 1.22], 0.5, '#9fd0ff', 1.1, { beat: 0.13 + i * 0.29 });
  return h;
}

/** Headlamps: two hard spots with a haze round them. Centred on the front of the train. */
function glare() {
  const h = new Halos();
  for (const s of [1, -1]) {
    h.lamp([0.2, -0.06, s * 0.86], 0.62, '#fff6d8', 1.6);
    h.lamp([0.25, -0.06, s * 0.86], 1.9, WARM, 0.5);
    h.lamp([0.2, 0.36, s * 1.05], 0.36, '#fff6d8', 0.9);
    h.pool([4.5, -1.06, s * 0.8], [4.8, 0, 0], [0, 0, 1.1], WARM, 0.6);
  }
  return h;
}

const TUNNEL_VERTEX = `
  varying vec3 vAt;
  void main() {
    vAt = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const TUNNEL_FRAGMENT = `
  uniform float lamp;
  uniform float level;
  uniform vec3 glow;
  varying vec3 vAt;
  void main() {
    // Iron rings bolted together, a course of sleepers underfoot.
    float ring = smoothstep(0.38, 0.44, abs(fract(vAt.x / 1.1) - 0.5));
    float plate = smoothstep(0.44, 0.47, abs(fract(atan(vAt.y - 0.95, vAt.z) * 1.91 + 0.5 * floor(vAt.x / 1.1)) - 0.5));
    float metal = vAt.y < -1.05 ? 0.55 : 1.0 - 0.62 * max(ring, plate * 0.7);
    vec3 dark = vec3(0.024, 0.017, 0.03) * metal / (1.0 + vAt.x * 0.09);
    float ahead = lamp - vAt.x;
    float near = ahead > 0.0 ? exp(-ahead / 8.0) * 1.7 : exp(ahead * 2.5);
    float lit = level * (0.16 + 0.05 * min(vAt.x, 20.0)) + near;
    gl_FragColor = vec4(dark + glow * lit * metal * 0.34, 1.0);
    #include <colorspace_fragment>
  }`;

export const MOUTH = { y: 0.95, r: 1.72 }; // centre height and radius of the tunnel arch
const DEEP = 96;

/** The bore behind one tunnel mouth, built along +x from x = 0. */
function boreGeometry() {
  const ring = [];
  const { y, r } = MOUTH;
  ring.push([-1.1, -r]);
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    ring.push([y + Math.sin(a) * r, Math.cos(a) * r]);
  }
  ring.push([-1.1, r], [-1.1, -r]);
  const pos = [];
  const idx = [];
  const n = ring.length;
  for (const x of [0, DEEP]) for (const [py, pz] of ring) pos.push(x, py, pz);
  for (let i = 0; i < n - 1; i++) idx.push(i, i + 1, n + i, i + 1, n + i + 1, n + i);
  for (let i = 1; i < n - 2; i++) idx.push(n, n + i, n + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A tunnel mouth's insides. `side` is 1 for the east end (+x), -1 for the west. */
function bore(geometry, side) {
  const material = new THREE.ShaderMaterial({
    uniforms: { lamp: { value: DEEP }, level: { value: 0 }, glow: { value: new THREE.Color() } },
    vertexShader: TUNNEL_VERTEX,
    fragmentShader: TUNNEL_FRAGMENT,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = side * 13;
  if (side < 0) mesh.rotation.y = Math.PI;
  return mesh;
}

/** The haze that fills a tunnel mouth, and the light that spills out of it over the track. */
function spill(side) {
  const h = new Halos();
  h.lamp([side * 13.6, 0.7, 0], 3.4, WARM, 0.62);
  h.pool([side * 9, -1.05, 0], [side * 7, 0, 0], [0, 0, 2.2], WARM, 0.6);
  for (const s of [1, -1]) h.pool([side * 10.6, 0.02, s * 2.1], [side * 5, 0, 0], [0, 0, 1.2], WARM, 0.4);
  return h.mesh(haloMaterial(), DANGER);
}

export class Train {
  /** `paint` is the sheet with the pictures `windows` and `blind`. */
  constructor(kit, paint, picture) {
    this.group = new THREE.Group();
    this.group.add(kit.mesh(trainBatch(), { ink: 0.022, cast: false, receive: false }));
    for (let i = 0; i < 3; i++) {
      const x = -HALF + 0.42 + i * 10.85 + 5.23;
      picture('windows', { p: [x, 0.855, SIDE + 0.006], glow: 0.9 });
      picture('windows', { p: [x, 0.855, -SIDE - 0.006], r: [0, Math.PI, 0], glow: 0.9 });
    }
    picture('blind', { p: [HALF + 0.05, 1.98, 0], r: [0, Math.PI / 2, 0], glow: 1 });
    this.group.add(paint.mesh(kit, { receive: false }));
    this.wake = haloMaterial();
    this.group.add(rush().mesh(this.wake, DANGER));
    vanish(this.group, (x, y, z) => Math.abs(x - this.x) < HALF + 0.35 && y > LOW - 0.2 && y < HIGH + 0.2 && Math.abs(z) < SIDE + 0.15);

    // The lamps are seen long before the train is in play, so they travel on their own.
    this.lamps = glare().mesh(haloMaterial(), DANGER);
    this.lamps.frustumCulled = false;
    this.tail = new THREE.Color('#ff4a34');
    this.warm = new THREE.Color(WARM);
    const geometry = boreGeometry();
    this.ends = [1, -1].map((side) => ({ side, bore: bore(geometry, side), spill: spill(side) }));
    this.x = 0;
  }

  /** How much light comes out of the end the next train is due at, 0 to 1. */
  update(t, time) {
    const tr = trainAt(t);
    const next = nextTrain(t);
    this.group.visible = !!tr;
    this.wake.uniforms.time.value = time;
    let dir = next.dir;
    let front = -13 - 27 * next.in; // where its lamps are, as if it always came from the left
    if (tr) {
      this.x = tr.x;
      dir = tr.dir;
      front = tr.dir * tr.x + HALF;
      this.group.position.x = tr.x;
      this.group.rotation.y = dir > 0 ? 0 : Math.PI;
    }
    const level = smooth(1 + (front + 13) / 100) ** 2;
    this.lamps.visible = front < 13 + DEEP && level > 0;
    this.lamps.position.x = front * dir;
    this.lamps.rotation.y = dir > 0 ? 0 : Math.PI;
    for (const end of this.ends) {
      const u = end.bore.material.uniforms;
      const incoming = end.side !== dir;
      if (incoming) {
        // Once the front is through, the carriages fill the mouth and cut the light off.
        const gone = front > -13;
        u.lamp.value = gone ? -60 : -13 - front;
        u.level.value = gone ? 0 : level;
        u.glow.value.copy(this.warm);
        this.#shine(end.spill, gone ? Math.max(0, 1 - (front + 13) / 9) : level ** 1.5);
      } else {
        // At the other end: white lamps going in, red ones after them.
        const back = front - 2 * HALF;
        u.lamp.value = back > 13 ? back - 13 : -60;
        u.level.value = back > 13 ? Math.max(0, 0.5 - (back - 13) / 34) : 0;
        u.glow.value.copy(back > 13 ? this.tail : this.warm);
        this.#shine(end.spill, front > 2 && front < 13 ? (front - 2) / 14 : 0);
      }
    }
  }

  #shine(mesh, k) {
    mesh.visible = k > 0.01;
    mesh.material.uniforms.power.value.setScalar(k);
  }
}
