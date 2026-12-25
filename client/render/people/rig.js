// The table of matrices that moves a person. It is written by hand, straight into the texture that three.js reads
// bones from, so that posing somebody costs no allocation and no scene graph.
import { THREE } from '../kit.js';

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
