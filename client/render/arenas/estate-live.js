// The few things on the estate that move: washing on the walkway, a fox on its rounds, pigeons on the lamps.
import { Batch, THREE } from '../kit.js';

const HALF_PI = Math.PI / 2;
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3(1, 1, 1);

// ------------------------------------------------------------------------------------------------
// Washing: hangs from y = 0, faces +z

export function makeWashing(kit) {
  const b = new Batch();
  const g = 0.35;
  const bottoms = (x, color, stripe) => {
    b.slab([[-0.2, 0], [0.2, 0], [0.24, -0.92], [0.05, -0.92], [0, -0.3], [-0.05, -0.92], [-0.24, -0.92]], 0.05, color, { p: [x, -0.02, 0], glow: g });
    for (const s of [-1, 1]) for (const k of [0.17, 0.21]) b.box(0.018, 0.84, 0.056, stripe, { p: [x + s * k, -0.48, 0], r: [0, 0, s * 0.035], ink: false, bevel: 0, glow: g });
  };
  const top = (x, color, to) => b.slab([[-0.22, 0], [0.22, 0], [0.5, -0.5], [0.36, -0.58], [0.25, -0.36], [0.26, -0.7], [-0.26, -0.7], [-0.25, -0.36], [-0.36, -0.58], [-0.5, -0.5]], 0.07, color, { p: [x, -0.02, 0], to, glow: g });
  b.box(6.2, 0.02, 0.02, '#e9e6dc', { p: [0, 0, 0], ink: false, bevel: 0 });
  top(-2.6, '#d8232a', '#e8474a');
  bottoms(-1.72, '#28407e', '#f4f1e8');
  b.box(1.1, 0.8, 0.03, '#f0ddec', { p: [-0.7, -0.42, 0], glow: g });
  bottoms(0.32, '#3a3f4c', '#e4f222');
  top(1.22, '#38a98a', '#52c8a4');
  for (const x of [1.98, 2.2]) b.box(0.13, 0.42, 0.05, '#ff7ab4', { p: [x, -0.22, 0], glow: g });
  bottoms(2.72, '#7a5cc8', '#f4f1e8');
  return kit.mesh(b, { cast: false, receive: false });
}

// ------------------------------------------------------------------------------------------------
// The fox: trots along behind the fence, stops to look when somebody loses something

export function makeFox(kit) {
  const [red, dark, white] = ['#e0702c', '#2b1c26', '#f4e9d8'];
  const b = new Batch();
  const o = { glow: 0.25 };
  b.capsule(0.13, 0.4, red, { p: [0, 0.42, 0], r: [0, 0, HALF_PI], s: [1.05, 1, 0.9], seg: 10, ...o });
  b.ball(0.11, white, { p: [0.2, 0.36, 0], s: [0.9, 0.9, 0.95], seg: 8, ink: false, ...o });
  b.group([0.42, 0.56, 0], null, () => {
    b.ball(0.125, red, { s: [1, 0.86, 1], seg: 10, ...o });
    b.cyl(0.025, 0.08, 0.2, white, { p: [0.15, -0.04, 0], r: [0, 0, -1.75], seg: 8, ...o });
    b.ball(0.028, dark, { p: [0.255, -0.05, 0], seg: 6, ink: false });
    for (const s of [-1, 1]) {
      b.cyl(0.004, 0.055, 0.14, dark, { p: [-0.02, 0.13, s * 0.07], r: [s * 0.18, 0, 0], seg: 5, ...o });
      b.ball(0.02, dark, { p: [0.1, 0.03, s * 0.065], seg: 6, ink: false });
    }
  });
  b.pipe([[-0.28, 0.44, 0], [-0.45, 0.4, 0], [-0.62, 0.36, 0], [-0.76, 0.4, 0]], 0.085, red, { seg: 6, sides: 8, ...o });
  b.ball(0.095, white, { p: [-0.8, 0.41, 0], s: [1.3, 0.95, 0.95], seg: 8, ...o });
  const body = kit.mesh(b, { cast: false, receive: false });
  const l = new Batch();
  l.cyl(0.035, 0.024, 0.36, dark, { p: [0, -0.18, 0], seg: 6, ...o });
  const legs = kit.instances(l, 4, { cast: false, receive: false });
  const group = new THREE.Group();
  group.add(body, legs);
  const at = [[0.2, 0.08, 0], [0.2, -0.08, Math.PI], [-0.22, 0.08, Math.PI], [-0.22, -0.08, 0]];
  let x = -14;
  let wait = 0;
  let phase = 0;
  return {
    group,
    look() {
      if (Math.abs(x) < 9) wait = 1.6;
    },
    /** Along x at the given z: from one end to the other, a pause out of sight, and back. */
    update(dt) {
      wait -= dt;
      const going = wait <= 0;
      if (going) {
        x += dt * 2.1;
        phase += dt * 11;
        if (x > 14) {
          x = -14;
          wait = 7;
        }
      }
      group.visible = Math.abs(x) < 13.5;
      if (!group.visible) return;
      group.position.x = x;
      body.position.y = going ? 0.015 * Math.sin(phase * 2) : 0;
      at.forEach(([lx, lz, f], i) => {
        M.compose(P.set(lx, 0.37, lz), Q.setFromEuler(E.set(0, 0, going ? 0.55 * Math.sin(phase + f) : 0)), S);
        legs.setMatrixAt(i, M);
      });
      legs.instanceMatrix.needsUpdate = true;
    },
  };
}

// ------------------------------------------------------------------------------------------------
// Pigeons

/** spots = [[x, y, z, yaw], ...]. They shuffle and nod, and go up in the air when somebody loses a limb. */
export function makePigeons(kit, spots) {
  const b = new Batch();
  const o = { glow: 0.3 };
  b.ball(0.1, '#8790b4', { p: [0, 0.13, 0], s: [0.85, 0.85, 1.35], r: [-0.25, 0, 0], seg: 9, ...o });
  b.box(0.1, 0.03, 0.18, '#565d80', { p: [0, 0.12, -0.18], r: [0.2, 0, 0], bevel: 0.01, ...o });
  b.cyl(0.045, 0.07, 0.1, '#38c09a', { p: [0, 0.21, 0.09], r: [0.25, 0, 0], seg: 8, ...o });
  b.ball(0.052, '#8790b4', { p: [0, 0.28, 0.11], seg: 8, ...o });
  b.cyl(0.004, 0.018, 0.05, '#ffb43a', { p: [0, 0.275, 0.175], r: [HALF_PI, 0, 0], seg: 5, ink: false });
  for (const s of [-1, 1]) b.cyl(0.008, 0.008, 0.06, '#ff7a5c', { p: [s * 0.03, 0.03, 0], seg: 4, ink: false });
  const mesh = kit.instances(b, spots.length, { cast: false, receive: false });
  let fright = 9;
  return {
    mesh,
    scare() {
      if (fright > 2) fright = 0;
    },
    update(time, dt) {
      fright += dt;
      spots.forEach(([x, y, z, yaw], i) => {
        const up = fright < 1.8 ? Math.sin((fright / 1.8) * Math.PI) : 0;
        const nod = Math.max(0, Math.sin(time * 2.3 + i * 2.1)) ** 6;
        const flap = up > 0 ? 0.35 * Math.sin(time * 34 + i) : 0;
        E.set(nod * 0.35, yaw + (Math.floor(time * 0.31 + i * 0.37) % 2) * 0.9, flap, 'YXZ');
        M.compose(P.set(x + up * 0.7 * Math.sin(i * 2.4), y + up * (0.8 + 0.25 * i), z + up * 0.5 * Math.cos(i * 1.7)), Q.setFromEuler(E), S);
        mesh.setMatrixAt(i, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
