// How much picture a machine gets. `auto` finds out what the graphics card can do before anything is built, and after
// that only the sharpness of the picture moves, quickly for three seconds, then hardly at all.
//
//   plain    light without gloss and reflections (Lambert), one texture fetch instead of two, no relief
//   dpr      at most so many drawn pixels per page pixel          shadow   size of the shadow map, 0 = soft blobs
//   wide     a second, very wide look at the texture against repetition; without it a wave does
//   detail   pixels of the surface textures                       post     after effects: { ao: samples, bloom }
import * as THREE from '../../vendor/three.module.min.js';
import { MAKE } from '../surfaces/recipes.js';
import { LAYER } from '../surfaces/table.js';

export const LEVELS = {
  low: { plain: true, dpr: 1, shadow: 0, msaa: false, detail: 256, anisotropy: 2, mirror: 0, post: null },
  medium: { plain: false, dpr: 1, shadow: 1024, msaa: true, detail: 512, anisotropy: 2, mirror: 128, post: null },
  high: { plain: false, wide: true, dpr: 1.5, shadow: 2048, msaa: true, detail: 512, anisotropy: 8, mirror: 256, post: { ao: 8, bloom: 0.05 } },
  ultra: { plain: false, wide: true, dpr: 2, shadow: 4096, msaa: true, detail: 512, anisotropy: 16, mirror: 256, post: { ao: 14, bloom: 0.05 } },
};

// Milliseconds the card may take for the test below. An integrated chip of the last years needs about 10, a gaming card 1 or 2,
// a phone of the middle range 25, a computer that draws in software more than 200. (Worked out, not yet measured on many machines.)
const FAST = 5;
const SLOW = 45;

/** Lets the card draw the most expensive texture sixteen times and holds the watch. Takes less than a tenth of a second. */
export function probe(renderer) {
  const px = 256;
  const target = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false });
  const material = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float turn; ${MAKE} void main() { float s, r, h; make(${LAYER.concrete}, fract(gl_FragCoord.xy / ${px}.0 + turn), s, r, h); gl_FragColor = vec4(s, r, h, 1.0); }`,
    uniforms: { turn: { value: 0 } }, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const camera = new THREE.Camera();
  const pixel = new Uint8Array(4);
  const run = (n) => {
    const t = performance.now();
    for (let i = 0; i < n; i++) {
      material.uniforms.turn.value = i / 16;
      renderer.render(quad, camera);
    }
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel); // waits until it is really done
    return performance.now() - t;
  };
  renderer.setRenderTarget(target);
  let ms = run(1); // compiles the program, does not count
  ms = run(16);
  if (ms < 60) ms = Math.min(ms, run(16)); // cards sleep until there is work
  renderer.setRenderTarget(null);
  for (const o of [target, material, quad.geometry]) o.dispose();
  return ms;
}

export function pickLevel() {
  // On a canvas of its own: how the real one is made depends on the answer.
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
  const ms = probe(renderer);
  renderer.dispose();
  renderer.forceContextLoss();
  return ms < FAST ? 'high' : ms < SLOW ? 'medium' : 'low';
}
