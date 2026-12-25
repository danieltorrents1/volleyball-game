// London planes: a trunk, limbs that fork, and leaves painted on cards. The bare wood goes into the scenery it stands in;
// all leaves of an arena are one mesh of their own, because leaves need holes.
import { THREE, seeded } from '../kit.js';

const TAU = Math.PI * 2;
let picture = null;

/** A twig full of leaves on a clear ground. */
function twig() {
  if (picture) return picture;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  const rnd = seeded(44);
  c.translate(size / 2, size / 2);
  c.strokeStyle = '#33291f';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rnd();
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(Math.cos(a) * 60, Math.sin(a) * 60 + 8, Math.cos(a + 0.3) * 108, Math.sin(a + 0.3) * 108);
    c.stroke();
  }
  for (let i = 0; i < 170; i++) {
    const a = rnd() * TAU;
    const r = 16 + 98 * Math.sqrt(rnd());
    const s = 6.5 + rnd() * 7;
    c.save();
    c.translate(Math.cos(a) * r, Math.sin(a) * r);
    c.rotate(rnd() * TAU);
    const k = 0.45 + 0.55 * rnd();
    c.fillStyle = rnd() < 0.16 ? `rgb(${150 * k},${112 * k},${44 * k})` : `rgb(${92 * k},${112 * k},${56 * k})`;
    // Five points, like a hand: the leaf of the plane tree.
    c.beginPath();
    for (let p = 0; p < 10; p++) {
      const q = ((p / 10) * TAU * 5) / 6 - 2.1;
      const l = p % 2 ? s * 0.52 : s;
      c.lineTo(Math.cos(q) * l, Math.sin(q) * l);
    }
    c.lineTo(0, s * 0.35);
    c.fill();
    c.restore();
  }
  picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/**
 * A tree of height h at the origin of the current group of flat f. `leaves` collects the crowns for `leafMesh`; the list is
 * in world space.
 */
export function tree(f, leaves, h, seed = 0) {
  const rnd = seeded(seed * 7 + 5);
  const bark = '#4d463c';
  const o = { mat: 'plaster', seg: 5, sides: 6 };
  const fork = h * 0.42;
  f.pipe([[0, 0, 0], [0.06, fork * 0.5, 0.04], [0, fork, 0]], h * 0.028, bark, o);
  const at = new THREE.Vector3();
  const middle = new THREE.Vector3(0, h * 0.72, 0).applyMatrix4(f.stack[f.stack.length - 1]);
  const limbs = 6;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU + rnd();
    const out = h * (0.18 + 0.12 * rnd());
    const top = h * (0.66 + 0.3 * rnd());
    const end = [Math.cos(a) * out, top, Math.sin(a) * out];
    f.pipe([[0, fork - 0.1, 0], [end[0] * 0.45, fork + (top - fork) * 0.42, end[2] * 0.45], end], h * 0.011, bark, { ...o, sides: 5 });
    for (let k = 0; k < 11; k++) {
      const u = 0.45 + 0.6 * rnd();
      const b = rnd() * TAU;
      const r = h * 0.13 * rnd();
      at.set(end[0] * u * 1.15 + Math.cos(b) * r, fork + (top - fork) * u + (rnd() - 0.4) * h * 0.1, end[2] * u * 1.15 + Math.sin(b) * r).applyMatrix4(f.stack[f.stack.length - 1]);
      leaves.push({ p: at.toArray(), middle: middle.toArray(), size: h * (0.10 + 0.05 * rnd()), turn: [rnd() * TAU, rnd() * TAU, rnd() * TAU] });
    }
  }
}

/** light(x, y, z, nx, ny, nz, out) as in Flat.bake. */
export function leafMesh(kit, leaves, light) {
  const [pos, nor, uv, col, idx] = [[], [], [], [], []];
  const [P, N, Q, E] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler()];
  const out = [1, 1, 1];
  for (const { p, middle, size, turn } of leaves) {
    Q.setFromEuler(E.set(...turn));
    const k = pos.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      P.set(x * size, y * size, 0).applyQuaternion(Q);
      P.x += p[0];
      P.y += p[1];
      P.z += p[2];
      // Lit as part of a round crown, not as a flat card.
      N.set(P.x - middle[0], P.y - middle[1] + 0.4, P.z - middle[2]).normalize();
      pos.push(P.x, P.y, P.z);
      nor.push(N.x, N.y, N.z);
      uv.push((x + 1) / 2, (y + 1) / 2);
      light(P.x, P.y, P.z, N.x, N.y, N.z, out);
      col.push(...out);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, kit.surface({ map: twig(), alphaTest: 0.45, side: THREE.DoubleSide }));
  m.matrixAutoUpdate = false;
  m.name = 'leaves';
  return m;
}
