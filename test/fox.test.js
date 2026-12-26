// The fox of Camlock: it keeps up, stays out of walls and fights, and nobody makes up its mind for it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FOX_BONES, foxPose, lives, newFox } from '../shared/fox.js';
import { Ground, MAPS } from '../shared/maps.js';
import { DOORS, ROOMS, WAYS } from '../shared/town.js';

const ground = new Ground(MAPS.town);
const floor = (x, z, y) => ground.floor(x, z, y)?.y ?? 0;
const free = (x, z) => ground.clear([x, 0.55, z], [x + 0.12, 0.3, z]) && ground.clear([x, 0.55, z], [x - 0.12, 0.3, z]);
const line = (x, z, tx, tz) => {
  const [a, b] = [floor(x, z, 3), floor(tx, tz, 3)];
  return Math.abs(a - b) < 0.8 && ground.clear([x, a + 0.35, z], [tx, b + 0.35, tz]);
};
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const person = (id, x, z) => ({ id, x, y: 0, z, h: 1.62, vx: 0, vz: 0, armed: false, down: false });
const DT = 1 / 60;
const node = (name) => WAYS.nodes[WAYS.names.indexOf(name)];
/** The middle of a fox in a wall? */
const stuck = (f) => ground.boxes.some((b) => {
  if (b.ay[1] < 0.999 || b.c[1] + b.h[1] < f.y + 0.3 || b.c[1] - b.h[1] > f.y + 0.4) return false;
  const [dx, dz] = [f.x - b.c[0], f.z - b.c[2]];
  return Math.abs(dx * b.ax[0] + dz * b.ax[2]) < b.h[0] && Math.abs(dx * b.az[0] + dz * b.az[2]) < b.h[2];
});

/** Walks somebody through these corners of the town at v m/s and calls each(clock) after every step. */
function walks(fox, me, all, names, v, clock, each = () => {}) {
  for (const name of names) {
    const [x, z] = node(name);
    for (;;) {
      const d = Math.hypot(x - me.x, z - me.z);
      if (d < 0.1) break;
      me.vx = ((x - me.x) / d) * v;
      me.vz = ((z - me.z) / d) * v;
      me.x += me.vx * Math.min(DT, d / v);
      me.z += me.vz * Math.min(DT, d / v);
      me.y = floor(me.x, me.z, me.y + 0.8);
      clock += DT;
      lives(fox, DT, clock, me.id, all, floor, free, line);
      each(clock);
    }
  }
  me.vx = 0;
  me.vz = 0;
  return clock;
}
const passes = (fox, me, all, secs, clock, each = () => {}) => {
  for (let t = 0; t < secs; t += DT) {
    clock += DT;
    lives(fox, DT, clock, me === null ? -1 : me.id, all, floor, free, line);
    each(t);
  }
  return clock;
};

test('it keeps up at any pace, round corners and over the bridge, and never through a wall', () => {
  for (const v of [1.4, 3.6, 5.4]) {
    const [x, z] = node('w3');
    const me = person(1, x, z);
    const fox = newFox();
    let clock = passes(fox, me, [me], 1, 0);
    let far = 0;
    let near = 9;
    clock = walks(fox, me, [me], ['w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11', 'm1', 'm2', 's1', 't1', 'w9', 'e9', 'e8', 'e7'], v, clock, () => {
      far = Math.max(far, gap(fox, me));
      near = Math.min(near, gap(fox, me));
      assert.ok(!stuck(fox), `at ${v} m/s it is in a wall at ${fox.x.toFixed(1)}, ${fox.z.toFixed(1)}`);
    });
    assert.ok(far < 5.5, `at ${v} m/s it falls ${far.toFixed(1)} m behind`);
    assert.ok(near > (v > 5 ? 0.3 : 0.4), `at ${v} m/s it comes within ${near.toFixed(2)} m`);
    // They stand: it comes near, sits down and looks up; in the end it sleeps.
    clock = passes(fox, me, [me], 5, clock);
    assert.ok(fox.sit > 0.95 && fox.v === 0 && gap(fox, me) < 2.6, `it sits ${gap(fox, me).toFixed(1)} m away`);
    clock = passes(fox, me, [me], 50, clock);
    assert.ok(fox.curl > 0.95, 'it sleeps');
  }
});

test('it runs from a fight, sits down and watches it, and comes back afterwards', () => {
  const [me, foe] = [person(1, 0, 20), person(2, 0, 23)];
  const fox = newFox();
  let clock = passes(fox, me, [me, foe], 4, 0);
  me.armed = true;
  clock = passes(fox, me, [me, foe], 2, clock);
  assert.ok(gap(fox, me) < 3, 'a weapon that is only carried does not frighten it');
  foe.armed = true;
  clock = passes(fox, me, [me, foe], 5, clock);
  assert.ok(gap(fox, { x: 0, z: 21.5 }) > 4.4, `it sits ${gap(fox, { x: 0, z: 21.5 }).toFixed(1)} m from the fight`);
  assert.ok(fox.sit > 0.9 && fox.does === 'watches');
  me.armed = false;
  foe.armed = false;
  passes(fox, me, [me, foe], 8, clock);
  assert.ok(gap(fox, me) < 2.7 && fox.does === 'rests', `it is back: ${fox.does}`);
});

test('when its person lies on the floor it goes between the two, looks at both of them, and only then walks over', () => {
  const [me, foe] = [person(1, 0, 20), person(2, 0, 22.5)];
  const fox = newFox();
  let clock = passes(fox, me, [me, foe], 3, 0);
  me.armed = true;
  foe.armed = true;
  clock = passes(fox, me, [me, foe], 6, clock);
  Object.assign(me, { armed: false, down: true, h: 0.3 });
  foe.armed = false;
  const told = [];
  let beside = 9;
  const face = (o) => Math.abs(Math.atan2(Math.sin(Math.atan2(o.x - fox.x, o.z - fox.z) - fox.yaw - fox.look), Math.cos(Math.atan2(o.x - fox.x, o.z - fox.z) - fox.yaw - fox.look))) < 0.45;
  let took = 0;
  passes(fox, foe, [me, foe], 40, clock, (t) => {
    if (fox.does !== 'moment') return;
    took = t;
    beside = Math.min(beside, gap(fox, me));
    const at = face(me) && !face(foe) ? 'old' : face(foe) && !face(me) ? 'new' : '';
    if (at && told.at(-1) !== at) told.push(at);
  });
  assert.ok(took > 9 && took < 26, `it takes ${took.toFixed(1)} s`);
  assert.ok(beside > 0.5 && beside < 1.5, `it stands ${beside.toFixed(2)} m from the old one`);
  assert.deepEqual(told.slice(-4), ['old', 'new', 'old', 'new'], told.join(' '));
  assert.ok(gap(fox, foe) < 2.4 && fox.sit > 0.9, 'and in the end it sits before the new one');
});

test('somebody far away, a door, a flat, and nobody at all', () => {
  const [a, b] = [person(1, ...node('w3')), person(2, ...node('s4'))];
  const fox = newFox();
  let clock = passes(fox, a, [a, b], 2, 0);
  // The town gives it to somebody else, at the other end: there it runs, along the paths.
  clock = passes(fox, b, [a, b], 40, clock, () => assert.ok(!stuck(fox), `it is in a wall at ${fox.x.toFixed(1)}, ${fox.z.toFixed(1)}`));
  assert.ok(gap(fox, b) < 2.7, `it is ${gap(fox, b).toFixed(1)} m away, ${fox.does}`);
  // Into the gym: it sits down outside.
  Object.assign(b, { x: -13, z: -27 });
  clock = passes(fox, b, [b], 12, clock);
  Object.assign(b, { x: -13, z: -32 });
  clock = passes(fox, b, [b], 6, clock);
  assert.ok(fox.z > -29.2 && fox.sit > 0.9, `it waits outside: ${fox.z.toFixed(1)}`);
  // Home: on the sofa, and out of the door again behind them.
  const [rx, ry, rz] = ROOMS[2];
  const room = { ...b, x: rx, y: ry, z: rz };
  clock = passes(fox, room, [room], 1, clock);
  assert.ok(fox.curl === 1 && Math.abs(fox.y - ry) < 1);
  Object.assign(b, { x: DOORS[2].p[0], z: DOORS[2].p[2] - 1 });
  clock = passes(fox, b, [b], 4, clock);
  assert.ok(fox.y > -1 && gap(fox, b) < 2.7 && fox.curl === 0);
  // Its person goes home for the night: it waits.
  passes(fox, null, [], 5, clock);
  assert.ok(fox.sit > 0.9 && fox.v === 0);
});

test('its bones hang together and its paws stand', () => {
  const fox = newFox();
  const me = person(1, 0, 20);
  const out = new Float64Array(14 * 12);
  let clock = 0;
  let slides = 0;
  let n = 0;
  let last = null;
  const check = () => {
    foxPose(fox, out, clock, floor);
    const at = (b, p) => [0, 1, 2].map((r) => out[b * 12 + 9 + r] + [0, 1, 2].reduce((s, k) => s + out[b * 12 + r * 3 + k] * (p[k] - FOX_BONES[b].at[k]), 0));
    FOX_BONES.forEach((bone, b) => {
      if (bone.parent < 0) return;
      const d = Math.hypot(...at(bone.parent, bone.at).map((v, k) => v - out[b * 12 + 9 + k]));
      assert.ok(d < 0.012, `${bone.name} is ${d.toFixed(3)} m out of its joint when ${fox.does}`);
    });
    const paws = [6, 8, 10, 12].map((b) => at(b + 1, [FOX_BONES[b].at[0], 0, b < 10 ? 0.17 : -0.245]));
    for (const p of paws) {
      const y = p[1] - floor(p[0], p[2], fox.y + 0.5);
      assert.ok(y > -0.06, `a paw is ${-y.toFixed(3)} m under the ground when it ${fox.does}, v ${fox.v.toFixed(1)}, curl ${fox.curl.toFixed(1)}, sit ${fox.sit.toFixed(1)}`);
    }
    if (last && fox.v > 0.8 && fox.v < 2.2) {
      n++;
      if (Math.min(...paws.map((p, i) => Math.hypot(p[0] - last[i][0], p[2] - last[i][2]))) > 0.004) slides++;
    }
    last = paws;
  };
  clock = passes(fox, me, [me], 1, clock, check);
  clock = walks(fox, me, [me], ['w5', 'w6', 'w7'], 1.4, clock, (t) => { clock = t; check(); });
  clock = walks(fox, me, [me], ['w6', 'w5', 'w4'], 5, clock, (t) => { clock = t; check(); });
  passes(fox, me, [me], 48, clock, check);
  assert.ok(slides < n * 0.18, `in ${slides} of ${n} pictures no paw stands still`);
});
