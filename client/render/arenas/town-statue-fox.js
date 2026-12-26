// The fox of the market in bronze, sitting very upright, as if somebody was painting it. One metre high up to the tips of its ears.
import { THREE } from '../kit.js';
import { TAU } from './town-homes-tools.js';
import { CAST } from './town-statue-cast.js';

const V = new THREE.Vector3();
const SIDE = new THREE.Vector3();
const UP = new THREE.Vector3();
const DIR = new THREE.Vector3();

/** A round thing with a different girth at every point: rings of [x, y, z, wide, high]. Closed at both ends. */
function sweep(f, rings, color, sides, o) {
  const pos = [];
  const idx = [];
  rings.forEach(([x, y, z, a, b], i) => {
    const [p, q] = [rings[Math.max(0, i - 1)], rings[Math.min(rings.length - 1, i + 1)]];
    DIR.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    SIDE.set(DIR.z, 0, -DIR.x);
    if (SIDE.lengthSq() < 0.02) SIDE.set(1, 0, 0);
    SIDE.normalize();
    UP.crossVectors(DIR, SIDE);
    for (let k = 0; k < sides; k++) {
      const t = (k / sides) * TAU;
      V.set(x, y, z).addScaledVector(SIDE, Math.cos(t) * a).addScaledVector(UP, Math.sin(t) * b);
      pos.push(V.x, V.y, V.z);
    }
  });
  const n = rings.length;
  for (let i = 0; i + 1 < n; i++) {
    for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [i * sides + k, i * sides + ((k + 1) % sides), (i + 1) * sides + k, (i + 1) * sides + ((k + 1) % sides)];
      idx.push(a, b, d, a, d, c);
    }
  }
  for (const [ring, turn] of [[0, true], [n - 1, false]]) {
    const at = pos.length / 3;
    pos.push(...rings[ring].slice(0, 3));
    for (let k = 0; k < sides; k++) {
      const [a, b] = [ring * sides + k, ring * sides + ((k + 1) % sides)];
      if (turn) idx.push(at, b, a);
      else idx.push(at, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  f.add(g, color, o);
}

/** tone: { bronze, dark, shiny }: everybody who walks past rubs its nose for luck, and that is what a nose looks like after that. fine: 2, 1 or 0 from afar. */
export function fox(f, { bronze, dark, shiny }, fine = 2) {
  const o = CAST;
  const n = [5, 7, 10][fine];
  const six = fine ? 6 : 4;
  // From the seat up the back to the neck, one line; then the haunches, which carry it all.
  sweep(f, [[0, 0.02, -0.16, 0.1, 0.08], [0, 0.1, -0.2, 0.155, 0.14], [0, 0.22, -0.17, 0.15, 0.15], [0, 0.36, -0.08, 0.128, 0.135], [0, 0.48, 0, 0.115, 0.13], [0, 0.6, 0.045, 0.09, 0.105], [0, 0.7, 0.06, 0.07, 0.08]], bronze, n + 2, o);
  for (const s of [-1, 1]) {
    f.ball(0.115, bronze, { ...o, p: [s * 0.125, 0.135, -0.075], s: [0.62, 1.06, 1.25], r: [0.35, 0, 0], seg: n });
    sweep(f, [[s * 0.15, 0.035, -0.14, 0.03, 0.03], [s * 0.155, 0.03, 0, 0.034, 0.026], [s * 0.155, 0.028, 0.09, 0.036, 0.026], [s * 0.155, 0.02, 0.13, 0.024, 0.016]], bronze, six, o);
    // Front legs, straight as a guardsman's.
    sweep(f, [[s * 0.075, 0.44, 0.04, 0.05, 0.06], [s * 0.07, 0.28, 0.105, 0.037, 0.04], [s * 0.066, 0.12, 0.12, 0.027, 0.029], [s * 0.066, 0.035, 0.125, 0.029, 0.03]], bronze, six, o);
    f.ball(0.036, bronze, { ...o, p: [s * 0.066, 0.022, 0.15], s: [0.95, 0.6, 1.4], seg: six });
    // Cheeks and ears
    sweep(f, [[s * 0.05, 0.775, 0.075, 0.05, 0.05], [s * 0.1, 0.742, 0.05, 0.035, 0.026], [s * 0.135, 0.712, 0.03, 0.006, 0.006]], bronze, six, o);
    f.group([s * 0.066, 0.86, 0.045], [-0.1, 0, -s * 0.2], () => {
      f.cyl(0.004, 0.047, 0.16, bronze, { ...o, p: [0, 0.055, 0], s: [1, 1, 0.55], seg: 5, r: [0, 0.4, 0] });
      if (fine > 1) f.cyl(0.002, 0.03, 0.11, dark, { ...o, p: [0, 0.046, 0.016], s: [1, 1, 0.5], seg: 4 });
    });
    f.ball(0.0125, dark, { ...o, p: [s * 0.046, 0.812, 0.146], s: [1.25, 0.8, 0.7], r: [0, s * 0.35, s * 0.35], seg: six });
  }
  // A ruff on the chest, then head and snout in one.
  f.ball(0.1, bronze, { ...o, p: [0, 0.545, 0.08], s: [0.86, 1.25, 0.72], r: [-0.25, 0, 0], seg: n });
  sweep(f, [[0, 0.79, -0.055, 0.03, 0.03], [0, 0.8, -0.02, 0.085, 0.078], [0, 0.8, 0.045, 0.1, 0.086], [0, 0.788, 0.105, 0.078, 0.066], [0, 0.768, 0.155, 0.043, 0.04], [0, 0.755, 0.225, 0.027, 0.025]], bronze, n, o);
  f.ball(0.026, shiny, { ...o, p: [0, 0.765, 0.24], s: [1, 0.85, 0.85], seg: 7 });
  // The brush lies round the feet, its tip up a little: that is where the pigeons sit.
  sweep(f, [[0.02, 0.07, -0.29, 0.04, 0.045], [0.13, 0.07, -0.31, 0.065, 0.065], [0.25, 0.075, -0.23, 0.08, 0.075], [0.305, 0.08, -0.08, 0.082, 0.078], [0.28, 0.08, 0.07, 0.066, 0.062], [0.235, 0.1, 0.17, 0.03, 0.03], [0.21, 0.12, 0.21, 0.004, 0.004]], bronze, n - 2, o);
}

/** The hat that every statue in this country gets sooner or later. One size, 46 cm. */
export function cone(f) {
  const [orange, white] = ['#e8541c', '#e8e6de'];
  const o = { mat: 'plastic' };
  f.box(0.34, 0.03, 0.34, orange, { ...o, p: [0, 0.015, 0], bevel: 0.01 });
  for (const [r0, r1, y0, y1, color] of [[0.128, 0.098, 0.03, 0.15, orange], [0.098, 0.066, 0.15, 0.28, white], [0.066, 0.032, 0.28, 0.42, orange]]) {
    f.cyl(r1, r0, y1 - y0, color, { ...o, p: [0, (y0 + y1) / 2, 0], seg: 12, open: true });
  }
  f.cyl(0.026, 0.032, 0.012, orange, { ...o, p: [0, 0.425, 0], seg: 10 });
}
