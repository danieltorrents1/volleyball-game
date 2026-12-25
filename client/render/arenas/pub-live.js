// The few things in the pub that move: the fire, a taxi going by in the rain, the fruit machine, the
// hanging sign, the cat's tail, and the soft halos round every lamp.
import { Batch, THREE, seeded } from '../kit.js';
import { TONE } from './pub-props.js';
import { Flat } from './pub-flat.js';

const HALF_PI = Math.PI / 2;
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();
const C = new THREE.Color();

// ------------------------------------------------------------------------------------------------
// Halos

// kind: [which level it follows, colour, strength]
const LEVELS = 7;
const KINDS = {
  lamp: [0, '#ffb45a', 0.5],
  candle: [1, '#ffbe5c', 0.5],
  fire: [2, '#ff7a2c', 0.62],
  window: [3, '#4f94e0', 0.2],
  fridge: [4, '#9fdcff', 0.28],
  bandit: [5, '#ff5a8a', 0.42],
  street: [6, '#ffe0a0', 0.55],
  bulb: [0, '#ffb870', 0.4],
};

/** One material for every halo in the pub, so that flicker is a single uniform. */
export function haloMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { level: { value: new Array(LEVELS).fill(1) } },
    vertexShader: `
      attribute vec3 corner; // xy = corner of the card, z = its half size in metres
      attribute vec4 tint;   // rgb, and which level it follows
      uniform float level[${LEVELS}];
      varying vec2 at;
      varying vec3 light;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        mv.xyz -= normalize(mv.xyz) * 0.22; // a little nearer, so that walls do not slice the glow
        mv.xy += corner.xy * corner.z;
        at = corner.xy;
        light = tint.rgb * level[int(tint.a + 0.5)];
        gl_Position = projectionMatrix * mv;
      }`,
    // Two flat steps over a soft falloff: a comic's idea of a glow.
    fragmentShader: `
      varying vec2 at;
      varying vec3 light;
      void main() {
        float d = length(at);
        float soft = max(0.0, 1.0 - d);
        float a = soft * soft * 0.7 + (1.0 - smoothstep(0.4, 0.43, d)) * 0.1 + (1.0 - smoothstep(0.7, 0.73, d)) * 0.06;
        gl_FragColor = vec4(light * a, 1.0);
      }`,
  });
}

/** list = [{p, size, kind}] in world space. */
export function haloMesh(list, material) {
  const pos = [];
  const corner = [];
  const tint = [];
  const idx = [];
  for (const h of list) {
    const [level, hex, k] = KINDS[h.kind];
    C.set(hex);
    const n = pos.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(...h.p);
      corner.push(x, y, h.size);
      tint.push(Math.sqrt(C.r) * k, Math.sqrt(C.g) * k, Math.sqrt(C.b) * k, level);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; // the cards are wider than the points they are built from
  mesh.renderOrder = 5;
  return mesh;
}

// ------------------------------------------------------------------------------------------------
// Fire

const FLAMES = [
  [-0.22, 0, 0.8, 0], [0.2, -0.02, 0.86, 1.3], [0, 0.02, 1.2, 2.1], [-0.36, -0.03, 0.5, 3.7], [0.35, 0, 0.54, 4.9], [-0.1, 0.05, 0.9, 5.3], [0.12, 0.06, 0.82, 0.7],
];

/** Tongues of flame: orange ones, each with a yellow one inside. Stands in the grate of the west wall. */
export function makeFire(kit) {
  const b = new Batch();
  b.lathe([[0, 0], [0.085, 0.05], [0.1, 0.12], [0.075, 0.22], [0.035, 0.34], [0, 0.46]], '#ffffff', { seg: 7, glow: 1, ink: false });
  const mesh = kit.instances(b, FLAMES.length * 2, { ink: 0, cast: false, receive: false });
  FLAMES.forEach((_, i) => {
    mesh.setColorAt(i * 2, C.set(i % 2 ? '#ff7a1f' : '#ff9427'));
    mesh.setColorAt(i * 2 + 1, C.set('#ffe58a'));
  });
  const update = (time) => {
    FLAMES.forEach(([z, x, size, at], i) => {
      const lick = 0.82 + 0.2 * Math.sin(time * 9.1 + at * 3) + 0.14 * Math.sin(time * 14.7 + at * 7);
      const sway = 0.16 * Math.sin(time * 5.3 + at * 5);
      E.set(sway, 0, 0.08 * Math.sin(time * 7.7 + at));
      Q.setFromEuler(E);
      M.compose(P.set(-8.2 + x, 0.2, z), Q, S.set(size, size * lick, size * 1.1));
      mesh.setMatrixAt(i * 2, M);
      M.compose(P.set(-8.12 + x, 0.2, z), Q, S.set(size * 0.55, size * lick * 0.62, size * 0.6));
      mesh.setMatrixAt(i * 2 + 1, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

// ------------------------------------------------------------------------------------------------
// The street

/** A black cab on its way somewhere better, headlights first. Faces +x. */
export function makeCab(kit) {
  const b = new Batch();
  const lit = (w, h, d, color, p, o = {}) => b.box(w, h, d, color, { p, bevel: 0, ink: false, glow: 1, ...o });
  b.slab([[-1.1, 0.16], [-1.12, 0.52], [-0.86, 0.6], [-0.7, 0.98], [0.32, 0.98], [0.5, 0.6], [1.06, 0.54], [1.12, 0.36], [1.12, 0.16]], 0.4, '#0b1220', { ink: false, glow: 1, to: '#243a5e' });
  b.slab([[-0.76, 0.6], [-0.64, 0.9], [-0.2, 0.9], [-0.2, 0.6]], 0.42, '#ffcf70', { ink: false, glow: 1 });
  b.slab([[-0.14, 0.6], [-0.14, 0.9], [0.28, 0.9], [0.42, 0.6]], 0.42, '#ffcf70', { ink: false, glow: 1 });
  b.ball(0.11, '#0b1220', { p: [0.08, 0.72, 0.18], seg: 8, ink: false, glow: 1 });
  lit(0.36, 0.1, 0.2, '#ff9c2e', [0, 1.03, 0]);
  lit(0.08, 0.12, 0.3, '#fff6d8', [1.12, 0.42, 0.06]);
  lit(0.06, 0.1, 0.3, '#ff3a30', [-1.12, 0.44, 0.06]);
  // Light thrown ahead on the rain.
  b.slab([[1.14, 0.46], [2.7, 0.78], [2.7, 0.08], [1.14, 0.38]], 0.01, '#8fb8dc', { ink: false, glow: 1, p: [0, 0, -0.3] });
  for (const x of [-0.72, 0.72]) b.cyl(0.17, 0.17, 0.42, '#060a14', { p: [x, 0.16, 0], r: [HALF_PI, 0, 0], seg: 12, ink: false, glow: 1 });
  return kit.mesh(b, { ink: 0, cast: false, receive: false });
}

/** Slanted streaks of rain; the mesh repeats itself every `period` metres, so it can fall for ever. */
export function makeRain(kit, spans, y0, y1) {
  const b = new Batch();
  const rnd = seeded(77);
  const period = y1 - y0;
  for (const [a, c] of spans) {
    for (let i = 0; i < 26; i++) {
      const x = a + (c - a) * rnd();
      const y = y0 + period * rnd();
      const l = 0.14 + 0.2 * rnd();
      for (const k of [0, period]) b.box(0.007, l, 0.002, '#a9cdf0', { p: [x, y + k, 0], r: [0, 0, 0.12], bevel: 0, ink: false, glow: 1 });
    }
  }
  const mesh = kit.mesh(b, { ink: 0, cast: false, receive: false });
  return { mesh, period };
}

// ------------------------------------------------------------------------------------------------
// The fruit machine

const REELS = 3;
const STOPS = 4;
const BULBS = 17;

/** Reels that spin by sliding their picture, and a chain of chasing bulbs round the top. */
export function makeBandit(kit, atlas) {
  const f = new Flat(atlas);
  const strip = atlas.pictures.get('reel');
  const h = (strip.v1 - strip.v0) / STOPS;
  for (let i = 0; i < REELS; i++) f.picture('reel', { p: [(i - 1) * 0.2, 1.3, 0.23], w: 0.18, h: 0.24, glow: 0.95 });
  const first = f.pos.length / 3;
  let per = 0;
  for (let i = 0; i < BULBS; i++) {
    const k = i / (BULBS - 1);
    // Up one side of the sign, across the top, down the other.
    const at = k < 0.2 ? [-0.41, 1.58 + k * 2] : k > 0.8 ? [0.41, 1.58 + (1 - k) * 2] : [-0.41 + ((k - 0.2) / 0.6) * 0.82, 2];
    f.ball(0.026, '#ffffff', { p: [at[0], at[1], 0.24], seg: 6, ink: false, glow: 1 });
    if (!i) per = f.pos.length / 3 - first;
  }
  const mesh = f.mesh(kit, { ink: 0, cast: false, receive: false });
  const uv = mesh.geometry.attributes.uv;
  const col = mesh.geometry.attributes.color;
  uv.setUsage(THREE.DynamicDrawUsage);
  col.setUsage(THREE.DynamicDrawUsage);
  const on = [new THREE.Color('#fff2b0'), new THREE.Color('#ff5a4a'), new THREE.Color('#5fe0a0')];
  const off = new THREE.Color('#7a2a3a');
  let step = -1;
  let jackpot = 0;

  const turn = (i, at) => {
    const v = strip.v0 + ((at % STOPS) / STOPS) * (strip.v1 - strip.v0);
    // PlaneGeometry corners: top left, top right, bottom left, bottom right.
    const top = Math.min(v + h, strip.v1);
    uv.setY(i * 4, top);
    uv.setY(i * 4 + 1, top);
    uv.setY(i * 4 + 2, v);
    uv.setY(i * 4 + 3, v);
  };
  return {
    mesh,
    /** Somebody lost an arm: the machine pays out. */
    win: () => { jackpot = 2.4; },
    update(time, dt) {
      jackpot = Math.max(0, jackpot - dt);
      const next = Math.floor(time * (jackpot ? 14 : 5));
      if (next === step) return;
      step = next;
      for (let i = 0; i < BULBS; i++) {
        const lit = jackpot ? (i + step) % 2 === 0 : (i + step) % 4 < 2;
        const c = lit ? on[jackpot ? step % 3 : i % 3] : off;
        for (let j = 0; j < per; j++) col.setXYZ(first + i * per + j, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
      // A lazy demonstration spin every eight seconds; three arms in a row for a jackpot.
      const s = time % 8;
      const round = Math.floor(time / 8);
      for (let i = 0; i < REELS; i++) {
        const spinning = !jackpot && s < 1.1 + i * 0.5;
        const rest = jackpot ? 3 : (round * (i + 2) + i * 3) % STOPS;
        turn(i, spinning ? (step * (i + 1)) % STOPS : rest);
      }
      uv.needsUpdate = true;
    },
  };
}

// ------------------------------------------------------------------------------------------------
// Sign and cat

/** The house sign on its two chains. The origin is the bar it swings from. */
export function makeSign(kit, atlas, light) {
  const f = new Flat(atlas);
  const { w, h } = atlas.pictures.get('sign');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) f.torus(0.028, 0.009, TONE.iron, { p: [s * 0.32, -0.03 - i * 0.045, 0], r: [0, i % 2 ? HALF_PI : 0, 0], seg: 8, tseg: 5 });
  }
  f.group([0, -0.14 - h / 2 - 0.05, 0], null, () => {
    f.box(w + 0.1, h + 0.1, 0.07, TONE.woodDark, { to: TONE.woodLight, bevel: 0.018 });
    f.picture('sign', { p: [0, 0, 0.037], glow: 0.55 });
  });
  f.bake(light);
  const group = new THREE.Group();
  group.add(f.mesh(kit, { ink: 0.012, cast: false }));
  return group;
}

/** The tail of the pub cat, hanging over the edge of the piano. The origin is where it joins the cat. */
export function makeTail(kit) {
  const b = new Batch();
  b.pipe([[-0.04, 0, -0.03], [0.03, 0.01, 0.06], [0.05, -0.08, 0.11], [0.04, -0.2, 0.1], [0.08, -0.29, 0.1]], 0.026, '#e0862c', { sides: 7, seg: 14 });
  b.ball(0.029, '#fff2dc', { p: [0.085, -0.3, 0.1], seg: 7 });
  return kit.mesh(b, { ink: 0.01, cast: false });
}
