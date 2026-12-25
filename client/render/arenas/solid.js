// Draws an arena's solid boxes exactly as the simulation sees them. Used as a stand-in and as the
// `?solid=1` overlay on the bench, to check that the art lines up with what you can stand on.
import { Batch, THREE } from '../kit.js';
import { Ground } from '../../../shared/maps.js';

const TONES = ['#8f8a80', '#a39a8c', '#7c8794', '#94806c', '#6f7b72'];

export function solidGroup(kit, map, { wire = false } = {}) {
  const group = new THREE.Group();
  const ground = new Ground(map);
  const moving = [];
  const still = new Batch();
  ground.boxes.forEach((b, i) => {
    const color = TONES[i % TONES.length];
    const wall = b.tag.startsWith('wall') || b.tag.startsWith('gate');
    if (wall && !wire) return;
    if (!b.m && !wire) {
      still.box(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, color, { p: b.c, q: b.q, bevel: 0.02 });
      return;
    }
    let mesh;
    if (wire) {
      mesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2)), new THREE.LineBasicMaterial({ color: '#00ff88', depthTest: false }));
      mesh.renderOrder = 20;
    } else {
      const one = new Batch();
      one.box(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, color, { bevel: 0.02 });
      mesh = kit.mesh(one);
    }
    group.add(mesh);
    moving.push([mesh, b]);
  });
  if (!still.empty) group.add(kit.mesh(still, { fixed: true }));
  const update = (t) => {
    ground.at(t);
    for (const [mesh, b] of moving) {
      mesh.position.set(...b.c);
      mesh.quaternion.set(...b.q);
    }
  };
  update(0);
  return { group, update };
}
