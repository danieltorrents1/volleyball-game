// Where the lamps of The Ends stand and how much of their light reaches a surface. The game has one real
// light; the pools of sodium orange are baked into the colours from this list and cost nothing while playing.
import { THREE } from '../kit.js';

export const YARD = { x: 9, z: 6.5, fence: 4.3 };

/** The lamp heads that lean over the fence: [x, z]. The puddles mirror them too. */
export const LAMPS = [[-5.6, -7.3], [5.6, -7.3], [-5.6, 7.3], [5.6, 7.3]];
export const LAMP_Y = 5.5;

const SODIUM = [1, 0.62, 0.24];
const WARM = [1, 0.72, 0.4];
const SOURCES = [
  ...LAMPS.map(([x, z]) => ({ p: [x * 0.86, LAMP_Y - 0.6, z * 0.72], c: SODIUM, k: 9, reach: 3 })), // a little further in than the lamps, to light the court
  // Along the walkways of the long block.
  ...[-17.6, -12.6, -7.6, -2.6].flatMap((x) => [2.4, 5.2, 8].map((y) => ({ p: [x, y, -14.2], c: WARM, k: 0.9, reach: 1.6 }))),
  { p: [-14.2, 2.2, -1.2], c: [1, 0.36, 0.26], k: 1.5, reach: 2.4 }, // Organ Doner
  { p: [-14.2, 2.2, 3.6], c: [0.3, 0.95, 0.8], k: 0.9, reach: 2.2 },
  { p: [-14.2, 2.2, -5.8], c: [0.7, 0.8, 1], k: 0.9, reach: 2.2 },
  { p: [-6.6, 3.1, 10.2], c: WARM, k: 0.9, reach: 1.6 }, // over the garages
  { p: [1.8, 3.1, 10.2], c: WARM, k: 0.9, reach: 1.6 },
  { p: [12.6, 3.4, -3], c: WARM, k: 1, reach: 2 },
];
const DUSK = [0.52, 0.56, 0.78];

/** The multiplier for a surface at (x, y, z) with normal (nx, ny, nz). */
export function dusklight(x, y, z, nx, ny, nz, out) {
  // What looks up catches the sky, what stands near the ground is a little darker.
  const open = (0.86 + 0.2 * Math.max(0, ny)) * (ny > 0.9 ? 1 : 0.78 + 0.22 * Math.min(1, Math.max(0, y) / 0.7));
  let r = DUSK[0] * open;
  let g = DUSK[1] * open;
  let b = DUSK[2] * open;
  for (const s of SOURCES) {
    const dx = s.p[0] - x;
    const dy = s.p[1] - y;
    const dz = s.p[2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const fall = 1 / (1 + d2 / (s.reach * s.reach));
    if (fall < 0.06) continue;
    const k = s.k * fall * fall * (0.35 + 0.65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + 1e-6)));
    r += s.c[0] * k;
    g += s.c[1] * k;
    b += s.c[2] * k;
  }
  out[0] = Math.min(1.5, r);
  out[1] = Math.min(1.4, g);
  out[2] = Math.min(1.3, b);
  return out;
}

// ------------------------------------------------------------------------------------------------
// Halos: soft glows on cards that face the camera. kind = [which level it follows, colour, strength]

const LEVELS = 5;
export const LEVEL = { steady: 0, flicker: 1, neon: 2, crane: 3, telly: 4 };
const KINDS = {
  lamp: [LEVEL.steady, '#ff9a3c', 0.55],
  tired: [LEVEL.flicker, '#ff9a3c', 0.55],
  door: [LEVEL.steady, '#ffc070', 0.34],
  neon: [LEVEL.neon, '#ff4a3c', 0.42],
  mint: [LEVEL.steady, '#38e0b0', 0.26],
  crane: [LEVEL.crane, '#ff3030', 0.85],
  telly: [LEVEL.telly, '#5aa0ff', 0.32],
};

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
        mv.xyz -= normalize(mv.xyz) * 0.3; // a little nearer, so that walls do not slice the glow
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
        float a = soft * soft * 0.75 + (1.0 - smoothstep(0.36, 0.39, d)) * 0.1 + (1.0 - smoothstep(0.66, 0.69, d)) * 0.05;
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
  const C = new THREE.Color();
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
