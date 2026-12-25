// Soft dark patches under feet and hips, for machines that cannot afford a shadow map: without them people float.
// One draw call for everybody. Roblox needs none of this, it has shadows of its own at every setting.
import * as THREE from '../../vendor/three.module.min.js';
import { onPart } from '../../../shared/rig.js';

const MOST = 8 * 3;
const FEET = [[8, 0.22, 0.8], [10, 0.22, 0.8], [2, 0.46, 0.7]]; // part of the body, radius, darkness
const SOLE = [0, -0.2, 0.06];
const MIDDLE = [0, 0, 0];
const P = [0, 0, 0];
const M = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const N = new THREE.Vector3();
const Q = new THREE.Quaternion();
const AT = new THREE.Vector3();
const S = new THREE.Vector3();

export class Feet {
  /** box: the effects' toolbox, which knows where the ground is. */
  constructor(box) {
    this.box = box;
    const n = 14;
    const pos = [0, 0, 0];
    const col = [0, 0, 0, 1];
    const idx = [];
    for (const [r, a] of [[0.45, 0.62], [1, 0]]) {
      for (let i = 0; i < n; i++) {
        pos.push(Math.cos((i / n) * 6.2832) * r, 0, Math.sin((i / n) * 6.2832) * r);
        col.push(0, 0, 0, a);
      }
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      idx.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + n + i, 1 + j, 1 + n + j, 1 + n + i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.mesh = new THREE.InstancedMesh(g, material, MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  update(view) {
    let n = 0;
    for (const f of view.fighters) {
      for (const [part, radius, dark] of FEET) {
        if (n >= MOST) break;
        onPart(f.pos, f.rot, part, part === 2 ? MIDDLE : SOLE, P);
        const hit = this.box.under(P, 0.3);
        if (!hit) continue;
        const high = P[1] - hit.y;
        const k = dark * 1.6 * (1 - high / (part === 2 ? 1.6 : 0.7)); // fades as the foot leaves the ground
        if (k <= 0.05) continue;
        const size = radius * (0.7 + 0.5 * Math.min(1, k));
        Q.setFromUnitVectors(UP, N.set(hit.n[0], hit.n[1], hit.n[2]));
        this.mesh.setMatrixAt(n++, M.compose(AT.set(P[0], hit.y + 0.006, P[2]), Q, S.set(size, 1, size)));
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
