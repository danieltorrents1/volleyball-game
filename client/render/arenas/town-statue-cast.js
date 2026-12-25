// Casts somebody in bronze: takes what they and everything they wear are drawn with, as they stand at this moment, and makes one still
// mesh of it. Their own picture becomes the relief: seams, zips and eyes stand out as if they had been worked in by hand.
import { THREE } from '../kit.js';

const P = new THREE.Vector3();
const N = new THREE.Vector3();
const M3 = new THREE.Matrix3();
const M4 = new THREE.Matrix4();
const M3B = new THREE.Matrix3();
/** What it is made of: people of bare metal, and what they stand on of something duller, because broad flat metal in brown looks like wood. */
export const CAST = { mat: 'metal' };
export const BASE = { mat: 'plastic', wet: 0.4 };

/**
 * One mesh as it is drawn now, in the space of the scene: a geometry with only the corners it needs. range: { start, count } of its
 * index, if it is not to be the whole. Its bones are a rig of ours (people/rig.js) or, for weapons with moving parts, those of three.js.
 */
export function still(mesh, range = null) {
  const g = mesh.geometry;
  const { position, normal, uv, color, skinIndex, skinWeight } = g.attributes;
  const index = g.index?.array;
  const all = index ? index.length : position.count;
  const start = range ? range.start : g.drawRange.start;
  const end = Math.min(all, start + (range ? range.count : g.drawRange.count));
  mesh.updateWorldMatrix(true, true);
  const bones = mesh.isSkinnedMesh && skinIndex ? mesh.skeleton.boneMatrices : null;
  if (bones && mesh.skeleton.bones) mesh.skeleton.update();
  // Into the space of the bones, and out of it into the scene.
  const into = bones ? mesh.bindMatrix : mesh.matrixWorld;
  M4.identity();
  if (bones) M4.multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse);
  M3.getNormalMatrix(into);
  M3B.getNormalMatrix(M4);
  const found = new Map();
  const [pos, nor, at, tone, idx] = [[], [], [], [], []];
  const m = new Float64Array(12);
  const corner = (v) => {
    if (found.has(v)) return found.get(v);
    const i = pos.length / 3;
    found.set(v, i);
    P.fromBufferAttribute(position, v);
    N.fromBufferAttribute(normal, v);
    P.applyMatrix4(into);
    N.applyMatrix3(M3);
    if (bones) {
      m.fill(0);
      for (let k = 0; k < 4; k++) {
        const w = skinWeight ? skinWeight.getComponent(v, k) : k ? 0 : 1; // armour hangs on one bone each
        if (!w) continue;
        const o = skinIndex.getComponent(v, k) * 16;
        for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] += bones[o + c * 4 + r] * w;
      }
      const [x, y, z] = [P.x, P.y, P.z];
      P.set(m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]).applyMatrix4(M4);
      const [a, b, c] = [N.x, N.y, N.z];
      N.set(m[0] * a + m[3] * b + m[6] * c, m[1] * a + m[4] * b + m[7] * c, m[2] * a + m[5] * b + m[8] * c).applyMatrix3(M3B);
    }
    N.normalize();
    pos.push(P.x, P.y, P.z);
    nor.push(N.x, N.y, N.z);
    at.push(uv ? uv.getX(v) : 0, uv ? uv.getY(v) : 0);
    tone.push(color ? color.getX(v) * 0.3 + color.getY(v) * 0.59 + color.getZ(v) * 0.11 : 0.4);
    return i;
  };
  for (let i = start; i < end; i++) idx.push(corner(index ? index[i] : i));
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2));
  out.setIndex(idx);
  out.userData.tone = tone;
  return out;
}

/** Bronze by how light a place is, 0 to 1: brown in the folds, gold where hands and rain have rubbed it. As r, g, b from 0 to 255. */
export function bronze(t, out) {
  const [a, b, k] = t < 0.5 ? [DEEP, BROWN, t * 2] : [BROWN, GOLD, Math.min(1, t * 2 - 1)];
  for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
}
const DEEP = [32, 33, 24]; // green sits where nobody can polish
const BROWN = [124, 86, 44];
const GOLD = [226, 174, 98];

/** The picture somebody is painted with as a relief in bronze, in the square (x, y, size) of the canvas c. */
export function relief(c, image, x, y, size) {
  const sheet = (n) => {
    const s = document.createElement('canvas');
    s.width = s.height = n;
    const g = s.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    return g;
  };
  const fine = sheet(size);
  fine.drawImage(image, 0, 0, size, size);
  // What a place is like on average, so that a black coat is not a black hole and a white one no lamp.
  const small = sheet(24);
  small.drawImage(fine.canvas, 0, 0, 24, 24);
  const wide = sheet(size);
  wide.drawImage(small.canvas, 0, 0, size, size);
  const d = fine.getImageData(0, 0, size, size);
  const w = wide.getImageData(0, 0, size, size).data;
  const p = d.data;
  const out = [0, 0, 0];
  for (let i = 0; i < p.length; i += 4) {
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
    const m = (w[i] * 0.3 + w[i + 1] * 0.59 + w[i + 2] * 0.11) / 255;
    bronze(Math.max(0.05, Math.min(1, 0.5 + (l - m) * 1.5 + (m - 0.45) * 0.3)), out);
    [p[i], p[i + 1], p[i + 2], p[i + 3]] = [out[0], out[1], out[2], 255];
  }
  c.putImageData(d, x, y);
}
