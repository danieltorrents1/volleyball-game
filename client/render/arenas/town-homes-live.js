// The few things that move about the water, the market and the wharf: pigeons, steam and smoke. Each kind is one draw call.
import { Batch, THREE } from '../kit.js';
import { bud, lump } from './town-homes-tools.js';

const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3(1, 1, 1);

/** Pigeons on [x, y, z, yaw]: they nod, turn round now and then, and go up when somebody screams. */
export function flock(town, spots) {
  const b = new Batch();
  const grey = { mat: 'plain', glow: 0.24 };
  lump(b, 0.1, '#8790a8', [0, 0.13, 0], { ...grey, s: [0.82, 0.82, 1.3] });
  b.box(0.09, 0.025, 0.17, '#565d72', { p: [0, 0.13, -0.17], r: [0.15, 0, 0], bevel: 0, ...grey });
  b.cyl(0.04, 0.066, 0.1, '#38a08a', { p: [0, 0.21, 0.085], r: [0.25, 0, 0], seg: 5, open: true, ...grey });
  lump(b, 0.052, '#8790a8', [0, 0.28, 0.105], grey);
  bud(b, 0.02, '#ffb43a', [0, 0.275, 0.165]);
  for (const s of [-1, 1]) b.box(0.014, 0.06, 0.014, '#ff7a5c', { p: [s * 0.03, 0.03, 0], bevel: 0 });
  const mesh = town.kit.instances(b, spots.length, { cast: false, receive: false });
  mesh.name = 'pigeons';
  let fright = 9;
  const put = (time) => {
    spots.forEach(([x, y, z, yaw], i) => {
      const up = fright < 1.8 ? Math.sin((fright / 1.8) * Math.PI) : 0;
      const nod = Math.max(0, Math.sin(time * 2.3 + i * 2.1)) ** 6;
      E.set(nod * 0.35, yaw + (Math.floor(time * 0.31 + i * 0.37) % 2) * 0.9, up > 0 ? 0.35 * Math.sin(time * 34 + i) : 0, 'YXZ');
      M.compose(P.set(x + up * 0.7 * Math.sin(i * 2.4), y + up * (0.8 + 0.12 * (i % 5)), z + up * 0.5 * Math.cos(i * 1.7)), Q.setFromEuler(E), S);
      mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  put(0);
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += 2;
  return {
    mesh,
    scare() {
      if (fright > 2) fright = 0;
    },
    update(time, dt) {
      if (!mesh.visible) return;
      fright += dt;
      put(time);
    },
  };
}

/**
 * Steam and smoke: soft cards that rise, grow and thin out. sources: { p, n, size, high, speed, tint, drift: [x, z] }.
 * They turn to the camera about their upright axis, which is all one sees of it.
 */
export function vapour(town, atlas, sources) {
  const f = town.flat(atlas);
  const list = [];
  for (const s of sources) for (let i = 0; i < s.n; i++) {
    list.push({ ...s, at: i / s.n });
    f.glass.picture('puff', { w: 1, h: 1, tint: s.tint, glow: 0.42 });
  }
  const mesh = f.glass.mesh(town.kit, { transparent: true, cast: false, receive: false });
  mesh.name = 'vapour';
  mesh.frustumCulled = true;
  const pos = mesh.geometry.attributes.position;
  pos.setUsage(THREE.DynamicDrawUsage);
  const eye = new THREE.Vector3(0, 2, 40);
  mesh.onBeforeRender = (renderer, scene, camera) => eye.setFromMatrixPosition(camera.matrixWorld);
  const put = (time) => {
    list.forEach((s, i) => {
      const u = (time * s.speed + s.at) % 1;
      // Quickly there, slowly gone: the card shrinks at the end, when it is hardly to be seen any more.
      const size = s.size * (0.35 + 0.95 * u) * Math.min(1, u * 7, (1 - u) * 3.2);
      const x = s.p[0] + s.drift[0] * u * u + 0.05 * Math.sin(time * 1.7 + i * 2);
      const y = s.p[1] + s.high * u;
      const z = s.p[2] + s.drift[1] * u * u;
      const [dx, dz] = [eye.x - x, eye.z - z];
      const l = Math.hypot(dx, dz) || 1;
      const [cx, cz] = [((dz / l) * size) / 2, ((-dx / l) * size) / 2];
      for (const [k, a, b] of [[0, -1, 1], [1, 1, 1], [2, -1, -1], [3, 1, -1]]) pos.setXYZ(i * 4 + k, x + a * cx, y + (b * size) / 2, z + a * cz);
    });
    pos.needsUpdate = true;
  };
  put(0);
  const ball = new THREE.Box3();
  for (const s of sources) for (const k of [-1, 1]) ball.expandByPoint(P.set(s.p[0] + k * s.size + s.drift[0], s.p[1] + (k > 0 ? s.high + s.size : -s.size), s.p[2] + k * s.size + s.drift[1]));
  mesh.geometry.boundingSphere = ball.getBoundingSphere(new THREE.Sphere());
  return {
    mesh,
    update(time) {
      if (mesh.visible) put(time);
    },
  };
}
