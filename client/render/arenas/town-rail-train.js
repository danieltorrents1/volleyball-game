// Camlock, what moves on the railway and under it: the train to Nowhere Central, and the sparks of the grinder in Arch 4.
// Both are pure functions of the town's clock, so that everybody sees the same.
import { TRAIN } from '../../../shared/crowd.js';
import { Batch, THREE } from '../kit.js';
import { coarse, levelOf } from './town-high-levels.js';

const HALF_PI = Math.PI / 2;
/** Middle of the two tracks. */
export const TRACKS = TRAIN.tracks;
const { every: EVERY, waits: WAITS, speed: SPEED, coach: COACH, coaches: COACHES, high: BED } = TRAIN; // one hears it by the same numbers

/** One coach round the origin, its wheels on y = 0, along x. */
function coach(f) {
  const [w, h] = [2.6, 2.5];
  const l = COACH - 0.5;
  for (const s of [0, 1]) {
    f.group([0, 1.0, 0], [0, s * Math.PI, 0], () => {
      for (const k of [-1, 1]) f.picture('coach', { p: [(k * l) / 4, h / 2, w / 2], w: l / 2, h, glow: 0.5, s: [k, 1, 1] });
    });
    f.card(w, h, '#1c2c4a', { p: [((s ? 1 : -1) * l) / 2, 1 + h / 2, 0], r: [0, (s ? 1 : -1) * HALF_PI, 0], glow: 0.3 });
    f.card(l, 0.78, '#3a4658', { p: [0, 1 + h + 0.16, (s ? -1 : 1) * 0.94], r: [(s ? HALF_PI + 1.15 : -HALF_PI + 0.43) * 1, 0, 0], glow: 0.3 });
  }
  f.card(l, 1.2, '#3a4658', { p: [0, 1 + h + 0.32, 0], r: [-HALF_PI, 0, 0], glow: 0.3 });
  f.box(l - 0.6, 0.6, w - 0.5, '#101114', { p: [0, 0.72, 0], bevel: 0 });
  for (const x of [-6, 6]) for (const k of [-1.1, 1.1]) f.cyl(0.42, 0.42, 1.7, '#1a1b1e', { p: [x + k, 0.42, 0], r: [HALF_PI, 0, 0], seg: 8 });
}

/** Adds the train; returns a function that puts it where it is at t. Every other one goes the other way, on the other track. */
export function train(town, atlas, end) {
  const f = town.flat(atlas);
  if (!levelOf(town).detail) coarse(f, 0.2);
  coach(f);
  const one = f.bake((x, y, z, nx, ny, nz, out) => { out[0] = 0.8; out[1] = 0.72; out[2] = 0.7; return out; }, 0.3).mesh(town.kit, { cast: false });
  const mesh = new THREE.InstancedMesh(one.geometry, town.kit.surface({ map: atlas.texture, use: 'many' }), COACHES);
  mesh.name = 'train';
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  town.add(mesh);
  const M = new THREE.Matrix4();
  const run = end * 2 + COACHES * COACH;
  return (t) => {
    const n = Math.floor(t / EVERY);
    const way = n % 2 ? -1 : 1;
    const gone = (t - n * EVERY - WAITS) * SPEED;
    mesh.visible = gone > 0 && gone < run + COACH;
    if (!mesh.visible && t > 0) return;
    let k = 0;
    for (let i = 0; i < COACHES; i++) {
      const x = -end - COACH / 2 + gone - i * COACH;
      if (Math.abs(x) > end + COACH / 2 + 0.5) continue; // still, or already, in the shed
      // It leans into nothing and rocks a little, as all of them do on this line.
      M.makeRotationFromEuler(new THREE.Euler(0.008 * Math.sin(t * 5 + i), way < 0 ? Math.PI : 0, 0));
      M.setPosition(x * way, BED + 0.02 * Math.abs(Math.sin(t * 7 + i * 2)), TRACKS[way < 0 ? 1 : 0]);
      mesh.setMatrixAt(k++, M);
    }
    mesh.count = Math.max(k, t > 0 ? 0 : 1);
    if (!k && t <= 0) mesh.setMatrixAt(0, M.makeTranslation(0, BED, TRACKS[0])); // a model of it for whoever ports the scenery
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/** Sparks off the grinder: for a second or so, now and then. */
export function sparks(town) {
  const N = 16;
  const b = new Batch();
  b.box(0.012, 0.012, 0.075, '#ffd27a', { bevel: 0, glow: 1.8 });
  const mesh = town.kit.instances(b, N, { cast: false, receive: false });
  mesh.name = 'sparks';
  const from = [-19.36, 1.1, -35.4];
  town.add(mesh);
  const [M, Q, P, S, D, Z] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 0, 1)];
  const seed = Array.from({ length: N }, (_, i) => [(i * 0.618) % 1, (i * 0.37 + 0.2) % 1, (i * 0.73 + 0.5) % 1]);
  mesh.visible = false;
  return (time) => {
    const s = time % 9;
    mesh.visible = s > 5 && s < 6.8;
    if (!mesh.visible) return;
    seed.forEach(([a, c, d], i) => {
      const age = ((time * 2.6 + a) % 1) * 0.42;
      const v = [0.5 + 1.5 * c, 0.8 + 1.3 * d, 1.4 + 1.6 * a];
      P.set(from[0] + v[0] * age * (i % 3 ? 1 : -0.4), Math.max(0.03, from[1] + v[1] * age - 4.9 * age * age), from[2] + v[2] * age);
      D.set(v[0] * (i % 3 ? 1 : -0.4), v[1] - 9.8 * age, v[2]).normalize();
      mesh.setMatrixAt(i, M.compose(P, Q.setFromUnitVectors(Z, D), S.set(1, 1, 1.2 - age * 2)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
