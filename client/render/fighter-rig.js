// The table of matrices that moves a character. Bones are written by hand, straight into the texture that
// three.js reads them from, so posing somebody costs no allocation and no scene graph.
import { THREE } from './kit.js';

/** Shaped so that three.js accepts it as a skeleton. */
export class Rig {
  constructor(n) {
    const size = Math.ceil(Math.sqrt(n * 4) / 4) * 4;
    this.boneMatrices = new Float32Array(size * size * 4);
    this.boneTexture = new THREE.DataTexture(this.boneMatrices, size, size, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
  }

  update() {}

  dispose() {
    this.boneTexture.dispose();
  }
}

const STILL = new THREE.Matrix4();

/** A mesh moved by a rig alone, culled by a sphere that its owner keeps up to date. */
export function rigged(rig, sphere, geometry, material) {
  const m = new THREE.SkinnedMesh(geometry, material);
  m.bindMode = THREE.DetachedBindMode;
  m.bind(rig, STILL);
  m.boundingSphere = sphere;
  m.matrixAutoUpdate = false;
  return m;
}

const IDENTITY = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
/** The latest local rotation made by `turn`, by columns. */
export const L = new Float64Array(9);

/** Writes a rotation and a position into matrix `bone`. */
export function place(m, bone, x, y, z, w, px, py, pz) {
  const o = bone * 16;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  m[o] = 1 - yy - zz;
  m[o + 1] = xy + wz;
  m[o + 2] = xz - wy;
  m[o + 4] = xy - wz;
  m[o + 5] = 1 - xx - zz;
  m[o + 6] = yz + wx;
  m[o + 8] = xz + wy;
  m[o + 9] = yz - wx;
  m[o + 10] = 1 - xx - yy;
  m[o + 12] = px;
  m[o + 13] = py;
  m[o + 14] = pz;
  m[o + 15] = 1;
}

/**
 * Makes the function that hangs bones on others, for a skeleton given as bone origins in the bind pose
 * and a table of hosts: attach(m, bone, l, dx, dy, dz) turns `bone` by the local matrix l and moves it by
 * dx, dy, dz in its host's space.
 */
export function hanger(origin, host) {
  const pivot = new Float64Array(origin.length * 3);
  origin.forEach((p, b) => p.forEach((v, i) => {
    pivot[b * 3 + i] = v - origin[host[b]][i];
  }));
  return function attach(m, bone, l = IDENTITY, dx = 0, dy = 0, dz = 0) {
    const o = bone * 16;
    const h = host[bone] * 16;
    const x = pivot[bone * 3] + dx;
    const y = pivot[bone * 3 + 1] + dy;
    const z = pivot[bone * 3 + 2] + dz;
    for (let c = 0; c < 3; c++) {
      const a = l[c * 3];
      const b = l[c * 3 + 1];
      const d = l[c * 3 + 2];
      for (let r = 0; r < 3; r++) m[o + c * 4 + r] = m[h + r] * a + m[h + 4 + r] * b + m[h + 8 + r] * d;
    }
    for (let r = 0; r < 3; r++) m[o + 12 + r] = m[h + 12 + r] + m[h + r] * x + m[h + 4 + r] * y + m[h + 8 + r] * z;
    m[o + 3] = m[h + 3];
    m[o + 7] = m[h + 7];
    m[o + 11] = m[h + 11];
    m[o + 15] = 1;
  };
}

/** Shrinks a bone to nothing, far under the floor. */
export function hide(m, bone) {
  const o = bone * 16;
  m.fill(0, o, o + 16);
  m[o] = m[o + 5] = m[o + 10] = 1e-4;
  m[o + 13] = -900;
  m[o + 15] = 1;
}

/** Copies a bone's matrix. */
export const copy = (m, to, from) => m.copyWithin(to * 16, from * 16, from * 16 + 16);

/** Local rotation: first about z, then x, then y, with a scale per axis. */
export function turn(rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  const a = Math.cos(rx);
  const b = Math.sin(rx);
  const c = Math.cos(ry);
  const d = Math.sin(ry);
  const e = Math.cos(rz);
  const f = Math.sin(rz);
  L[0] = (c * e + d * b * f) * sx;
  L[1] = a * f * sx;
  L[2] = (-d * e + c * b * f) * sx;
  L[3] = (-c * f + d * b * e) * sy;
  L[4] = a * e * sy;
  L[5] = (d * f + c * b * e) * sy;
  L[6] = d * a * sz;
  L[7] = -b * sz;
  L[8] = c * a * sz;
  return L;
}
