// Small shapes that the files of the High Street and the railway build with, made of as few triangles as they can be.
import { THREE } from '../kit.js';

const E = new THREE.Euler();
const M = new THREE.Matrix4();

/** Rotation that turns a thing's own y towards d and its own x towards b (made square to it). */
export function aim(d, b) {
  const y = new THREE.Vector3(...d).normalize();
  const x = new THREE.Vector3(...b);
  x.addScaledVector(y, -x.dot(y)).normalize();
  E.setFromRotationMatrix(M.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
  return [E.x, E.y, E.z];
}

/** A round bar from a to b. */
export function strut(f, a, b, r, color, o = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  f.cyl(r, r, Math.hypot(...d), color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: aim(d, Math.abs(d[0]) > Math.abs(d[2]) ? [0, 0, 1] : [1, 0, 0]), seg: 5, open: true, ...o });
}

const round = [new THREE.OctahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1)];
// Lit as if they were balls: their corners look straight out of the middle.
for (const g of round) g.setAttribute('normal', g.attributes.position.clone());
/** Something round that is too small to be a ball: 8, 20 or 80 triangles (fine = 0, 1, 2). */
export function bead(f, r, color, o = {}) {
  const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
  f.add(round[o.fine || 0], color, { ...o, s: s.map((k) => k * r) });
}

/** A flat ring facing +z. */
export const ring = (f, r0, r1, color, o = {}) => f.add(new THREE.RingGeometry(r0, r1, o.seg || 16), color, o);
