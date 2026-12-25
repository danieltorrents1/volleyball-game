// STUB: a plain doll of capsules on a skinned mesh. To be replaced by the real characters.
import { ANKLE, COLORS, HAND, PARTS, PART_COUNT, SKINS } from '../../shared/constants.js';
import { onPart, partQ } from '../../shared/rig.js';
import { Batch, THREE } from './kit.js';

export class FighterView {
  constructor(kit, look) {
    const cloth = COLORS[look.color % COLORS.length].hex;
    const skin = SKINS[look.skin % SKINS.length];
    const b = new Batch();
    PARTS.forEach((p, i) => {
      const color = i === 0 || i === 4 || i === 6 ? skin : i > 6 ? '#2a2d3d' : cloth;
      if (p.hl) b.capsule(p.r, p.hl * 2, color, { bone: i });
      else b.ball(p.r, color, { bone: i });
    });
    b.ball(0.065, skin, { bone: 11 }).ball(0.065, skin, { bone: 12 });
    b.box(0.1, 0.09, 0.27, '#1c1a20', { p: [0, -0.02, 0.05], bone: 13 }).box(0.1, 0.09, 0.27, '#1c1a20', { p: [0, -0.02, 0.05], bone: 14 });
    this.bones = Array.from({ length: PART_COUNT + 4 }, () => new THREE.Bone());
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    this.group = new THREE.Group();
    for (const bone of this.bones) this.group.add(bone);
    const mesh = new THREE.SkinnedMesh(kit.geometry(b, true), kit.toon({ rim: 0.5 }));
    const line = new THREE.SkinnedMesh(kit.hullGeometry(b, true), kit.ink(0.016));
    for (const m of [mesh, line]) {
      m.bind(this.skeleton, new THREE.Matrix4());
      m.frustumCulled = false;
      this.group.add(m);
    }
    mesh.castShadow = mesh.receiveShadow = true;
    this.meshes = [mesh, line];
  }

  update(f) {
    const at = [0, 0, 0];
    const q = [0, 0, 0, 1];
    for (let i = 0; i < PART_COUNT; i++) {
      this.bones[i].position.set(f.pos[i * 3], f.pos[i * 3 + 1], f.pos[i * 3 + 2]);
      this.bones[i].quaternion.set(f.rot[i * 4], f.rot[i * 4 + 1], f.rot[i * 4 + 2], f.rot[i * 4 + 3]);
    }
    [[11, 4, HAND], [12, 6, HAND], [13, 8, ANKLE], [14, 10, ANKLE]].forEach(([bone, part, v]) => {
      onPart(f.pos, f.rot, part, v, at);
      partQ(f.rot, part, q);
      this.bones[bone].position.set(...at);
      this.bones[bone].quaternion.set(...q);
    });
  }

  dispose() {
    for (const m of this.meshes) m.geometry.dispose();
    this.skeleton.dispose();
  }
}

export class BirdView {
  constructor(kit, look) {
    const b = new Batch();
    b.ball(0.11, '#8b93a5', { s: [0.8, 0.8, 1.3] }).ball(0.06, '#5d6a80', { p: [0, 0.1, 0.12] });
    b.torus(0.05, 0.02, COLORS[look.color % COLORS.length].hex, { p: [0, 0.06, 0.1], r: [1.2, 0, 0] });
    this.group = kit.mesh(b, { ink: 0.008, rim: 0.5 });
  }

  update(b) {
    this.group.position.set(...b.p);
    this.group.rotation.y = b.yaw;
  }

  dispose() {
    this.group.geometry.dispose();
  }
}
