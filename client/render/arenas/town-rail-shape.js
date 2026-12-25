// Camlock, the railway: the measures of its arches, and the shapes that several of its files draw with.
import { THREE } from '../kit.js';

/** Faces of the viaduct, the height at which its arches begin, its underside, and the bed of the rails. */
export const [FRONT, BACK, SPRING, LOW, HIGH] = [-29, -36, 2.7, 4.6, 7.4];
const RISE = LOW - SPRING - 0.06;

/** The curve of an arch from x0 to x1, n pieces, `out` metres outside it. */
export const curve = (x0, x1, n, out = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = Math.PI * (1 - i / n);
  return [(x0 + x1) / 2 + Math.cos(a) * ((x1 - x0) / 2 + out), SPRING + Math.sin(a) * (RISE + out)];
});

/** A strip of quads between two rows of points [x, y, z], seen from the side where a goes over into b clockwise. */
export function sheet(f, rowA, rowB, color, o = {}) {
  const pos = [];
  const idx = [];
  for (let i = 0; i + 1 < rowA.length; i++) {
    const k = pos.length / 3;
    pos.push(...rowA[i], ...rowA[i + 1], ...rowB[i + 1], ...rowB[i]);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return f.add(g, color, o);
}

/** A fern that nobody planted, growing out of a crack. */
export function fern(f, x, y, z, k, detail) {
  const n = detail > 1 ? 9 : 6;
  const pos = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.06 + (0.88 * i) / (n - 1));
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const l = k * (0.7 + 0.3 * ((i * 0.37) % 1) * 2);
    const w = k * 0.13;
    const tip = [dx * l, dy * l * 0.72 - (1 - dy) * l * 0.26, 0.1 + 0.16 * ((i * 0.61) % 1)];
    const mid = [dx * l * 0.55, dy * l * 0.62, 0.12];
    pos.push(0, 0, 0, mid[0] - dy * w, mid[1] + dx * w, mid[2], mid[0] + dy * w, mid[1] - dx * w, mid[2], ...tip, mid[0] + dy * w, mid[1] - dx * w, mid[2], mid[0] - dy * w, mid[1] + dx * w, mid[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(Array.from({ length: pos.length / 9 }, (_, i) => [i * 3, i * 3 + 2, i * 3 + 1]).flat());
  g.computeVertexNormals();
  f.add(g, '#587a3a', { p: [x, y, z], mat: 'foliage', glow: 0.06, to: '#7fa04a' });
}
