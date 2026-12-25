// The few things in the shop that move: the two doners, a car going by in the wet, the screens, the bulbs
// on the grabber, a dying strip light, and the soft halos round every lamp.
import { Batch, THREE, seeded } from '../kit.js';
import { Flat } from './shop-flat.js';
import { TUBE, TUBES } from './shop-light.js';

const HALF_PI = Math.PI / 2;
const C = new THREE.Color();

// ------------------------------------------------------------------------------------------------
// Halos

// kind: [which level it follows, colour, strength]
const LEVELS = 6;
const KINDS = {
  tube: [0, '#c8e1f1', 0.3],
  dying: [1, '#c8e1f1', 0.34],
  grill: [2, '#df824c', 0.55],
  street: [3, '#e1a258', 0.6],
  fridge: [0, '#b2d7ec', 0.26],
  bulb: [4, '#de7baa', 0.42],
  menu: [0, '#eed3a1', 0.2],
  pink: [0, '#d96596', 0.4],
  mint: [0, '#4ac59e', 0.3],
  zapper: [5, '#857dde', 0.6],
  cash: [0, '#6ea2db', 0.28],
};

/** One material for every halo in the shop, so that flicker is a single uniform. */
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
    // What damp air does to a lamp: a small bright middle and a long, faint skirt.
    fragmentShader: `
      varying vec2 at;
      varying vec3 light;
      void main() {
        float d = length(at);
        float soft = max(0.0, 1.0 - d);
        float a = soft * soft * soft * 0.6;
        gl_FragColor = vec4(light * a, 1.0);
        #ifndef TONE_MAPPING
          gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(2.2)); // the picture is still to be developed: write light
        #endif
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
// The doners

/** A great cone of meat on its spit, one metre high, standing on y = 0. `extra` is what the van also delivered. */
export function makeDoner(kit, seed, extra) {
  const b = new Batch();
  const rnd = seeded(seed);
  const at = (k) => 0.11 + 0.23 * Math.sin(Math.min(1, 0.1 + k) * 1.62);
  b.cyl(0.016, 0.016, 1.34, '#b2b5b8', { p: [0, 0.6, 0], seg: 6 });
  b.cyl(0.18, 0.18, 0.025, '#b2b5b8', { p: [0, -0.02, 0], seg: 14 });
  // One body with a slightly wavy edge, so that it is meat and not a pile of plates.
  const n = 14;
  const edge = [[0, 0]];
  for (let i = 0; i <= n; i++) edge.push([at(i / n) * (i % 2 ? 1.035 : 0.975) - (i === n ? 0.03 : 0), i / n]);
  edge.push([0, 1.01]);
  b.lathe(edge, '#6e402e', { seg: 13, to: '#9e6a4c', glow: 0.42 });
  // Slices: charred edges, juicy ones, and the pale stripes where the last portion came off.
  for (let i = 0; i < 74; i++) {
    const a = rnd() * 6.28;
    const k = 0.05 + rnd() * 0.89;
    const r = at(k) * 1.005;
    const hue = ['#4d2b23', '#b6825b', '#895139', '#d0a47a', '#61392c'][i % 5];
    b.box(0.07 + rnd() * 0.09, 0.02 + rnd() * 0.022, 0.026, hue, { p: [Math.sin(a) * r, k, Math.cos(a) * r], r: [0.12, a, (rnd() - 0.5) * 0.35], bevel: 0, glow: 0.42 });
  }
  b.ball(0.075, '#ab3e42', { p: [0, 1.08, 0], seg: 9, s: [1, 0.85, 1], to: '#e57c6a', glow: 0.3 });
  b.ball(0.06, '#4c8c48', { p: [0, 1.18, 0], seg: 8, s: [1, 0.85, 1], to: '#93c96e', glow: 0.3 });
  if (extra === 'trainer') trainer(b);
  else thumb(b);
  return kit.mesh(b, { inkColor: '#181a1c', cast: false });
}

/** Chunky, mint and pink, and up to the ankle in it. */
function trainer(b) {
  b.group([0.3, 0.6, 0], [0, 0, -0.25], () => {
    b.box(0.34, 0.06, 0.14, '#e9e5db', { p: [0.12, -0.05, 0], bevel: 0.022, glow: 0.35 });
    b.box(0.2, 0.09, 0.125, '#51c7a5', { p: [0.17, 0.02, 0], bevel: 0.035, glow: 0.35 });
    b.box(0.17, 0.17, 0.125, '#40a387', { p: [0.02, 0.06, 0], bevel: 0.035, to: '#75dabd', glow: 0.35 });
    for (const x of [0.04, 0.15, 0.24]) b.ball(0.024, '#dc729f', { p: [x, -0.05, 0.066], seg: 6, glow: 0.5 });
    for (const x of [0.11, 0.155, 0.2]) b.box(0.018, 0.012, 0.1, '#e8e8e8', { p: [x, 0.072 - (x - 0.11) * 0.1, 0], bevel: 0, glow: 0.5 });
  });
}

/** A glove giving a thumbs up. The chef is looking for it. */
function thumb(b) {
  b.group([0.3, 0.42, 0], null, () => {
    b.cyl(0.05, 0.05, 0.1, '#5982b2', { p: [0.02, 0, 0], r: [0, 0, HALF_PI], seg: 9, glow: 0.3 });
    b.box(0.1, 0.11, 0.1, '#6a9ac8', { p: [0.11, 0, 0], bevel: 0.035, glow: 0.35 });
    b.capsule(0.022, 0.07, '#6a9ac8', { p: [0.1, 0.09, 0.01], seg: 8, glow: 0.35 });
  });
}

/** The tube that will be replaced next week. Drawn over its own dark self. */
export function makeDyingTube(kit) {
  const [x, z] = TUBES[TUBES.length - 1];
  const b = new Batch();
  b.cyl(0.034, 0.034, TUBE.length - 0.02, '#d5eef8', { p: [x, TUBE.y, z], r: [0, 0, HALF_PI], seg: 8, glow: 1 });
  return kit.mesh(b, { cast: false, receive: false });
}

// ------------------------------------------------------------------------------------------------
// The street

/** Somebody's lowered hatchback, headlights first. Faces +x, wheels on y = 0. */
export function makeCar(kit) {
  const b = new Batch();
  const o = { glow: 1 };
  const lit = (w, h, d, color, p) => b.box(w, h, d, color, { p, bevel: 0, ...o });
  b.slab([[-1.9, 0.28], [-1.95, 0.8], [-1.5, 0.95], [-1.1, 1.38], [0.3, 1.4], [0.95, 0.92], [1.8, 0.78], [1.95, 0.56], [1.92, 0.28]], 0.7, '#1e2026', { ...o, to: '#4e555e' });
  b.slab([[-1.2, 0.94], [-0.98, 1.28], [-0.4, 1.3], [-0.4, 0.94]], 0.72, '#94b6d3', o);
  b.slab([[-0.32, 0.94], [-0.32, 1.3], [0.24, 1.3], [0.74, 0.94]], 0.72, '#94b6d3', o);
  b.ball(0.14, '#1e2026', { p: [0.1, 1.05, 0.33], seg: 8, ...o });
  lit(3.3, 0.04, 0.74, '#dc729f', [0, 0.22, 0]);
  lit(0.1, 0.16, 0.6, '#f6eccc', [1.9, 0.62, 0.1]);
  lit(0.08, 0.14, 0.6, '#e0564f', [-1.92, 0.72, 0.1]);
  // Light thrown ahead on the wet road, and a pink smear below.
  b.slab([[1.95, 0.68], [4.6, 1.05], [4.6, 0.04], [1.95, 0.5]], 0.01, '#aab4c1', { ...o, p: [0, 0, -0.4] });
  b.plane(3.4, 0.9, '#434a54', { p: [0, 0.012, 0.2], ...o });
  for (const x of [-1.2, 1.25]) {
    b.cyl(0.32, 0.32, 0.74, '#0e0f12', { p: [x, 0.32, 0], r: [HALF_PI, 0, 0], seg: 14, ...o });
    b.cyl(0.19, 0.19, 0.76, '#c2c6cb', { p: [x, 0.32, 0], r: [HALF_PI, 0, 0], seg: 6, ...o });
  }
  return kit.mesh(b, { cast: false, receive: false });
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
      for (const k of [0, period]) b.box(0.007, l, 0.002, '#b7cde2', { p: [x, y + k, 0], r: [0, 0, 0.12], bevel: 0, glow: 1 });
    }
  }
  const mesh = kit.mesh(b, { cast: false, receive: false });
  return { mesh, period };
}

// ------------------------------------------------------------------------------------------------
// The grabber's bulbs

const BULBS = 17;

/** A chain of chasing bulbs round the top of the machine. */
export function makeBulbs(kit) {
  const b = new Batch();
  let per = 0;
  for (let i = 0; i < BULBS; i++) {
    const k = i / (BULBS - 1);
    // Up one side of the sign, across the top, down the other.
    const at = k < 0.2 ? [-0.42, 1.68 + k * 2] : k > 0.8 ? [0.42, 1.68 + (1 - k) * 2] : [-0.42 + ((k - 0.2) / 0.6) * 0.84, 2.1];
    b.ball(0.026, '#e8e8e8', { p: [at[0], at[1], 0.25], seg: 6, glow: 1 });
    if (!i) per = b.pos.length / 3;
  }
  const mesh = kit.mesh(b, { cast: false, receive: false });
  const col = mesh.geometry.attributes.color;
  col.setUsage(THREE.DynamicDrawUsage);
  const on = ['#f3eabc', '#e47065', '#72cda0'].map((k) => new THREE.Color(k));
  const off = new THREE.Color('#46505e');
  let step = -1;
  let jackpot = 0;
  return {
    mesh,
    /** Somebody lost an arm: the machine takes an interest. */
    win: () => { jackpot = 2.4; },
    update(time, dt) {
      jackpot = Math.max(0, jackpot - dt);
      const next = Math.floor(time * (jackpot ? 14 : 5));
      if (next === step) return;
      step = next;
      for (let i = 0; i < BULBS; i++) {
        const lit = jackpot ? (i + step) % 2 === 0 : (i + step) % 4 < 2;
        const c = lit ? on[jackpot ? step % 3 : i % 3] : off;
        for (let j = 0; j < per; j++) col.setXYZ(i * per + j, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
    },
  };
}

// ------------------------------------------------------------------------------------------------
// Screens

export const SCREEN = { tv: [4.55, 2.98, 0.25], ticket: [4.55, 2.2, 0.075] };
const CHANNELS = 3;

/** The television and the ticket counter in one mesh, both changed by swapping their pictures. */
export function makeScreens(kit, atlas) {
  const f = new Flat(atlas);
  f.picture('tv0', { p: SCREEN.tv, r: [0.12, 0, 0], glow: 1 });
  const [x, y, z] = SCREEN.ticket;
  for (let i = 0; i < 3; i++) f.picture('digits', { p: [x + (i - 1) * 0.15, y - 0.07, z], w: 0.145, h: 0.24, glow: 1 });
  const mesh = f.mesh(kit, { cast: false, receive: false });
  const uv = mesh.geometry.attributes.uv;
  uv.setUsage(THREE.DynamicDrawUsage);
  // PlaneGeometry corners: top left, top right, bottom left, bottom right.
  const show = (quad, a, u0, u1) => {
    [[u0, a.v1], [u1, a.v1], [u0, a.v0], [u1, a.v0]].forEach(([u, v], i) => uv.setXY(quad * 4 + i, u, v));
    uv.needsUpdate = true;
  };
  const pages = atlas.pictures.get('digits');
  let served = 0;
  let alarm = 0;
  let shown = '';
  return {
    mesh,
    /** Another customer dealt with, live on every channel. */
    next: () => { served++; alarm = 2.6; },
    update(time, dt) {
      alarm = Math.max(0, alarm - dt);
      const channel = alarm ? 3 : Math.floor(time / 7) % CHANNELS;
      const number = (47 + served + Math.floor(time / 23)) % 1000;
      const key = `${channel}/${number}`;
      if (key === shown) return;
      shown = key;
      const tv = atlas.pictures.get(`tv${channel}`);
      show(0, tv, tv.u0, tv.u1);
      const w = (pages.u1 - pages.u0) / 10;
      [100, 10, 1].forEach((k, i) => {
        const d = Math.floor(number / k) % 10;
        show(1 + i, pages, pages.u0 + d * w, pages.u0 + (d + 1) * w);
      });
    },
  };
}
