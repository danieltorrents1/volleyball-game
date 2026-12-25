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

/** A slab that sits on a wall: from far away its front is all of it. */
export function plate(f, points, depth, color, o = {}) {
  if (!(f.least > 0.15)) return f.slab(points, depth, color, o);
  const [x, y, z] = o.p || [0, 0, 0];
  return f.add(new THREE.ShapeGeometry(new THREE.Shape(points.map((q) => new THREE.Vector2(...q)))), color, { ...o, p: [x, y, z + depth / 2] });
}

const ROUND = new THREE.CircleGeometry(1, 8);
/** A lampshade: a cone open at the top, r1 wide at the bottom, and there one looks into the light instead of through it. */
export function lampshade(f, r0, r1, h, color, { p, r, ...o } = {}) {
  if (f.least > r1 * 2) return;
  f.group(p, r, () => {
    f.cyl(r0, r1, h, color, { seg: 8, open: true, ...o });
    f.add(ROUND, '#ffe2b0', { p: [0, 0.01 - h / 2, 0], r: [Math.PI / 2, 0, Math.PI / 8], s: [r1 * 0.97, r1 * 0.97, 1], glow: 1.2 });
  });
}

/** A flat ring facing +z. */
export const ring = (f, r0, r1, color, o = {}) => f.add(new THREE.RingGeometry(r0, r1, o.seg || 16), color, o);

/**
 * A smooth skin over rows of points [x, y, z], every row equally long: bodies of cars, a bus, whatever is round but no ball.
 * wrap: the last point of a row joins the first. It looks outwards by itself, seen from the middle of all points.
 */
export function skin(f, rows, color, { wrap = false, ...o } = {}) {
  const n = rows[0].length;
  const idx = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j < (wrap ? n : n - 1); j++) {
      const [a, b, c, d] = [i * n + j, i * n + ((j + 1) % n), (i + 1) * n + ((j + 1) % n), (i + 1) * n + j];
      idx.push(a, b, c, a, c, d);
    }
  }
  return hull(f, rows.flat(), idx, color, o);
}
/** A flat lid over points in a ring. */
export const lid = (f, ring, color, o = {}) => hull(f, ring, ring.slice(2).flatMap((_, i) => [0, i + 1, i + 2]), color, o);

/** Triangles over points, turned so that they look away from `o.mid` or the middle of all points. */
function hull(f, points, idx, color, { mid, ...o }) {
  const m = mid || [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
  let out = 0;
  const [A, B, C, D] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(...m)];
  for (let i = 0; i < idx.length; i += 3) {
    A.set(...points[idx[i]]);
    B.set(...points[idx[i + 1]]).sub(A);
    C.set(...points[idx[i + 2]]).sub(A);
    out += B.cross(C).dot(A.sub(D));
  }
  if (out < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return f.add(g, color, o);
}

/** A picture stretched over four points: lower left, lower right, upper right, upper left as one looks at it. */
export function sheetOf(f, name, [a, b, c, d], o = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return f.paint(name, g, o);
}
