import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, Joint, World, segments } from '../shared/physics.js';
import { Ground } from '../shared/maps.js';
import { DT } from '../shared/constants.js';
import { dist, qAxis, qConj, qLog, qMul, qRot, norm } from '../shared/math3.js';

const slab = (tag, c, h, extra) => ({ tag, c, h, q: [0, 0, 0, 1], mover: null, ...extra });
const arena = (boxes, movers = {}) => new World(new Ground({ boxes, movers }));
const floor = () => slab('floor', [0, -1, 0], [50, 1, 50]);
const run = (world, seconds, each) => {
  for (let i = 0; i < seconds * 60; i++) {
    world.ground.at(i * DT, DT);
    each?.(i);
    world.step(DT);
  }
};
const limb = (o = {}) => new Body({ mass: 3, inertia: 3 * 0.03, r: 0.06, ends: [-0.15, 0.15], ...o });

test('a capsule falls, lies down on the floor and stays there', () => {
  const w = arena([floor()]);
  const b = w.add(limb());
  b.setPose([0, 1.5, 0], qAxis(norm([1, 0, 0.3]), 0.6));
  run(w, 3);
  assert.ok(Math.abs(b.y - 0.06) < 0.012, `rests at ${b.y}`);
  assert.ok(b.speed < 0.05 && b.still > 0.3, `still for ${b.still}, speed ${b.speed}`);
});

test('nothing passes through a thin floor or wall at bullet-like speed', () => {
  for (const v of [20, 45, 70]) {
    const w = arena([slab('floor', [0, -0.1, 0], [20, 0.1, 20]), slab('wall', [8, 2, 0], [0.1, 3, 20])]);
    const b = w.add(limb());
    b.setPose([0, 1.5, 0], [0, 0, 0, 1]);
    b.vx = v;
    b.vy = -v;
    b.wz = 30;
    let lowest = 9;
    let furthest = 0;
    run(w, 2, () => {
      lowest = Math.min(lowest, b.y);
      furthest = Math.max(furthest, b.x);
    });
    assert.ok(lowest > -0.02 && furthest < 8, `v ${v}: lowest ${lowest}, furthest ${furthest}`);
  }
});

test('a limb draped over a table edge is held by its middle', () => {
  const w = arena([floor(), slab('table', [0.5, 0.4, 0], [0.5, 0.4, 0.5])]);
  const b = w.add(new Body({ mass: 5, inertia: 0.3, r: 0.06, ends: [-0.5, 0.5], axis: [1, 0, 0] }));
  b.setPose([0.2, 1, 0], [0, 0, 0, 1]);
  run(w, 2);
  assert.ok(b.y > 0.8, `lies on the table at ${b.y}`);
});

const chain = (w, n = 5) => {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const b = w.add(limb({ mass: i ? 2 : 14 }));
    b.setPose([0, 3 - i * 0.4, 0], [0, 0, 0, 1]);
    parts.push(b);
    if (i) w.join(new Joint(parts[i - 1], b, [0, -0.2, 0], [0, 0.2, 0], { lo: [-0.6, -0.3, -0.6], hi: [0.6, 0.3, 0.6] }));
  }
  return parts;
};
const gap = (w) => Math.max(...w.joints.map((j) => dist(j.a.point(j.la), j.b.point(j.lb))));

test('joints hold a flailing chain together', () => {
  const w = arena([floor()]);
  const parts = chain(w);
  parts[4].vx = 45;
  parts[4].vy = 20;
  let worst = 0;
  run(w, 3, (i) => {
    if (i > 1) worst = Math.max(worst, gap(w));
  });
  assert.ok(worst < 0.05, `joints opened by ${worst} m`);
  assert.ok(gap(w) < 0.006, `at rest they are ${gap(w)} m apart`);
});

test('limp joints stay inside their limits', () => {
  const w = arena([floor()]);
  chain(w);
  for (const j of w.joints) j.limp = 1;
  run(w, 4);
  for (const j of w.joints) {
    const rel = qLog(qMul(qConj([j.a.qx, j.a.qy, j.a.qz, j.a.qw]), [j.b.qx, j.b.qy, j.b.qz, j.b.qw]));
    rel.forEach((v, i) => assert.ok(v > j.lo[i] - 0.15 && v < j.hi[i] + 0.15, `axis ${i} at ${v}`));
  }
});

test('a muscle reaches its target, follows a moving one closely, and gives way when overpowered', () => {
  const w = arena([floor()]);
  const b = w.add(limb({ solid: false }));
  b.gravity = 0;
  b.setPose([0, 5, 0], [0, 0, 0, 1]);
  Object.assign(b, { power: 1, omega: 45, zeta: 1, torque: 6000 });
  const goal = qAxis([0, 0, 1], 2);
  [b.tx, b.ty, b.tz, b.tw] = goal;
  run(w, 0.25);
  const left = () => Math.hypot(...qLog(qMul([b.tx, b.ty, b.tz, b.tw], qConj([b.qx, b.qy, b.qz, b.qw]))));
  assert.ok(left() < 0.03, `off by ${left()}`);
  b.sz = 20; // a sword swing
  run(w, 0.3);
  assert.ok(left() < 0.08, `lags by ${left()}`);
  b.sz = 0;
  b.torque = 5;
  b.wz = 40;
  run(w, 0.05);
  assert.ok(left() > 0.5, 'a weak muscle cannot stop a hard knock at once');
});

test('things ride on moving floors', () => {
  const mover = (t, m) => {
    m.p[0] = 2 * t;
    m.p[1] = 0;
    m.p[2] = 0;
    m.q[0] = m.q[1] = m.q[2] = 0;
    m.q[3] = 1;
  };
  const w = arena([slab('bus', [0, -0.5, 0], [3, 0.5, 1], { mover: 'bus' })], { bus: mover });
  const b = w.add(limb({ axis: [1, 0, 0] }));
  b.setPose([0, 0.1, 0], [0, 0, 0, 1]);
  run(w, 3);
  assert.ok(Math.abs(b.x - 6) < 0.5, `carried to ${b.x} of 6`);
  assert.ok(Math.abs(b.vx - 2) < 0.1);
});

test('the same start always gives the same end', () => {
  const go = () => {
    const w = arena([floor(), slab('box', [1, 0.3, 0], [0.5, 0.3, 0.5], { q: qAxis([0, 1, 0], 0.4) })]);
    const parts = chain(w);
    parts[0].vx = 5;
    for (const j of w.joints) j.limp = 1;
    run(w, 3);
    return parts.map((b) => [b.x, b.y, b.z, b.qw]);
  };
  assert.deepEqual(go(), go());
});

test('segment distance agrees with brute force', () => {
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 4 - 2;
  const out = {};
  for (let k = 0; k < 200; k++) {
    const p = Array.from({ length: 4 }, () => [rnd(), rnd(), rnd()]);
    if (k % 20 === 0) p[1] = [...p[0]];
    segments(...p, out);
    let best = 99;
    for (let i = 0; i <= 60; i++) {
      for (let j = 0; j <= 60; j++) {
        const a = p[0].map((v, n) => v + ((p[1][n] - v) * i) / 60);
        const b = p[2].map((v, n) => v + ((p[3][n] - v) * j) / 60);
        best = Math.min(best, dist(a, b));
      }
    }
    assert.ok(out.d <= best + 1e-9 && out.d > best - 0.06, `${out.d} against ${best}`);
  }
});

test('rays hit turned boxes on the right face', () => {
  const g = new Ground({ boxes: [slab('b', [0, 0, 0], [1, 0.5, 2], { q: qAxis([0, 1, 0], 0.5) })], movers: {} });
  const hit = g.ray([0, 3, 0], [0, -1, 0]);
  assert.ok(Math.abs(hit.t - 2.5) < 1e-9 && hit.n[1] > 0.999);
  const side = g.ray(qRot(qAxis([0, 1, 0], 0.5), [5, 0, 0.5]), qRot(qAxis([0, 1, 0], 0.5), [-1, 0, 0]));
  assert.ok(Math.abs(side.t - 4) < 1e-9);
  assert.equal(g.ray([0, 3, 0], [0, 1, 0]), null);
});
