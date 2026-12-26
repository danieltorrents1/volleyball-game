// Where one looks from, out in the streets: in a fight one sees both, on a walk nothing jumps and nothing stands in the way, and it is clear when it is which.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Camera, ROAM, sweep } from '../client/camera.js';
import { onScreen } from '../client/input/aim.js';
import { Lock } from '../client/lock.js';
import { LINES } from '../client/net/line.js';
import { Session } from '../client/net/session.js';
import { pilot } from '../client/pilot.js';
import { EYES, Walk, jogs } from '../client/street/walk.js';
import { BTN, PHASE, clamp, wrapAngle } from '../shared/constants.js';
import { Ground, MAPS } from '../shared/maps.js';
import { Room } from '../shared/room.js';
import { CAGE, ROOMS, WAYS } from '../shared/town.js';

const SIZE = { w: 1280, h: 720 };
const DT = 1 / 60;
const ground = new Ground(MAPS.town);
const part = (f, i) => [f.pos[i * 3], f.pos[i * 3 + 1], f.pos[i * 3 + 2]];

/** Somebody who stands there with their fists up. */
const STANDS = [[0, 1.63, 0.02], [0, 1.23, 0], [0, 0.92, 0], [-0.22, 1.2, 0.08], [-0.16, 1.18, 0.28], [0.22, 1.2, 0.08], [0.16, 1.18, 0.3], [-0.1, 0.7, 0.05], [-0.12, 0.28, 0], [0.1, 0.7, 0.05], [0.12, 0.28, 0]];
function stands(id, x, z, yaw, y = 0) {
  const pos = new Float64Array(33);
  STANDS.forEach(([a, b, c], i) => pos.set([x + a * Math.cos(yaw) + c * Math.sin(yaw), y + b, z - a * Math.sin(yaw) + c * Math.cos(yaw)], i * 3));
  return { id, pid: id, pos, yaw, vel: [0, 0, 0], alive: true, down: false, air: false, floor: 0, away: false, w: 1, strike: null, windup: 0, target: -1 };
}

/** What one sees of `e` past oneself and past the walls: the share of head, chest, hips and hands. And how much of the height of the picture one's own head takes. */
function sees(cam, me, e) {
  const self = [[0, 0.21], [1, 0.2], [2, 0.18]].map(([i, r]) => [part(me, i), r]);
  let n = 0;
  for (const i of [0, 1, 2, 4, 6]) {
    const p = part(e, i);
    const d = p.map((v, k) => v - cam.p[k]);
    const l = Math.hypot(...d);
    const u = d.map((v) => v / l);
    const s = onScreen(p, cam, SIZE);
    if (!s || s[0] < 0 || s[0] > SIZE.w || s[1] < 0 || s[1] > SIZE.h || sweep(ground, cam.p, u, l, 0.02) < l - 0.35) continue;
    if (cam.ghost > 0.5 && self.some(([c, r]) => {
      const v = c.map((q, k) => q - cam.p[k]);
      const t = clamp(v[0] * u[0] + v[1] * u[1] + v[2] * u[2], 0, l - 0.15);
      return Math.hypot(...v.map((q, k) => q - u[k] * t)) < r;
    })) continue;
    n++;
  }
  const h = onScreen(part(me, 0), cam, SIZE);
  return { share: n / 5, head: h && cam.ghost > 0.5 && h[0] > -200 && h[0] < SIZE.w + 200 ? (0.42 * h[2]) / SIZE.h : 0 };
}

test('In a fight in the streets one sees the enemy, wherever the two of them stand', () => {
  const spots = WAYS.nodes.filter((_, i) => i % 3 === 0).map(([x, z]) => [x, 0.3, z]);
  for (const [x, y, z] of ROOMS.slice(0, 2)) spots.push([x, y + 0.4, z], [x + 2, y + 0.4, z + 2]);
  let [all, hidden, close] = [0, 0, 0];
  for (const [x, y, z] of spots) {
    const floor = ground.floor(x, z, y + 0.6);
    if (floor === null) continue;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      for (const far of [1.5, 3, 6, 10]) {
        if (sweep(ground, [x, floor.y + 0.95, z], [Math.sin(a), 0, Math.cos(a)], far + 0.3, 0.3) < far + 0.29) continue;
        const [ex, ez] = [x + Math.sin(a) * far, z + Math.cos(a) * far];
        const there = ground.floor(ex, ez, floor.y + 0.8);
        if (there === null || Math.abs(there.y - floor.y) > 0.5) continue;
        const [me, foe] = [stands(1, x, z, a, floor.y), stands(2, ex, ez, a + Math.PI, there.y)];
        const cam = new Camera();
        cam.walls = ground;
        for (let i = 0; i < 60; i++) {
          cam.fight({ phase: PHASE.FIGHT, clock: 9, fighters: [me, foe], ground }, { me, target: foe, bird: null, winner: -1, size: SIZE, dt: DT });
          cam.near(me, DT);
        }
        const s = sees(cam, me, foe);
        all++;
        if (s.share < 0.8) hidden++;
        if (s.head > 0.35) close++;
      }
    }
  }
  assert.ok(all > 700, `${all} cases`);
  assert.ok(hidden / all < 0.01, `hidden in ${hidden} of ${all}`);
  assert.ok(close / all < 0.03, `one's own head fills the picture in ${close} of ${all}`);
});

test('With two enemies both are in the picture where there is room', () => {
  const [x, z] = [22.6, 23.9]; // where Boarded Row is wide
  for (const turn of [-1.2, -0.6, 0.6, 1.2]) {
    const yaw = 3.93;
    const me = stands(1, x, z, yaw);
    const foe = stands(2, x + Math.sin(yaw) * 2.5, z + Math.cos(yaw) * 2.5, yaw + Math.PI);
    const other = stands(3, x + Math.sin(yaw + turn) * 3, z + Math.cos(yaw + turn) * 3, yaw + turn + Math.PI);
    const cam = new Camera();
    cam.walls = ground;
    for (let i = 0; i < 90; i++) cam.fight({ phase: PHASE.FIGHT, clock: 9, fighters: [me, foe, other], ground }, { me, target: foe, bird: null, winner: -1, size: SIZE, dt: DT, others: [other] });
    for (const f of [foe, other]) {
      const p = onScreen(part(f, 1), cam, SIZE);
      assert.ok(p && p[0] > 0 && p[0] < SIZE.w, `${turn}: ${f.id} at ${p}`);
    }
  }
});

/** One player in the town without a browser, as client/main.js does it. */
function town() {
  const room = new Room({});
  const s = new Session({ room, look: { name: 'Eyes', color: 1, hat: 0, skin: 1 }, life: null, how: LINES.off, hooks: { room() {}, other() {} } });
  s.say('settings', { mode: 'streets' });
  s.say('start');
  const w = { camera: new Camera(), lock: new Lock(), walk: new Walk(), me: null, view: null, target: null };
  w.bodies = () => room.match.sim.fighters;
  w.body = () => w.bodies().find((f) => f.id === w.view.me);
  w.frame = (wish = {}) => {
    s.play(DT * 1000);
    const view = (w.view = s.timeline.frame(s.now, DT));
    const me = (w.me = view.fighters.find((f) => f.id === view.me) ?? null);
    const full = { move: [0, 0], buttons: 0, guard: null, at: null, strokes: [], next: 0, look: [0, 0], picks: [], drifts: false, ...wish };
    const found = w.lock.update(view, me, full, w.camera, SIZE, w.walk.threats(view, me));
    const fighting = w.walk.decide(me, found, w.lock.picked, DT);
    if (!fighting && me) w.walk.turn(w.camera, me, full.look, false, DT);
    const target = (w.target = fighting ? found : null);
    s.steer(pilot(full, { me: me && me.alive ? me : null, target, cam: w.camera, size: SIZE }));
    if (!me) return;
    if (fighting || !me.alive) w.camera.fight(view, { me, target, bird: null, winner: -1, size: SIZE, dt: DT, others: w.walk.others(view, target) });
    else w.camera.roam(view, { me, quick: jogs(me), size: SIZE, dt: DT });
    w.camera.near(me, DT);
  };
  for (let i = 0; i < 40; i++) w.frame();
  return w;
}

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('Whoever fights in the Cage sees no fence: the camera stays in there, comes along the wire without a jump, and still sees the other one', () => {
  const keeps = (v, a, b) => clamp(v, a + 0.45, b - 0.45);
  let [n, seen, before] = [0, 0, null];
  for (let run = 0; run < 6; run++) {
    const cam = new Camera();
    cam.walls = ground;
    before = null;
    for (let i = 0; i < 12 * 60; i++) {
      const t = i * DT;
      // Both of them wander all over the pitch and along its sides, and go round one another.
      const [x, z] = [(CAGE.x0 + CAGE.x1) / 2 + Math.sin(t * 0.31 + run) * 7, (CAGE.z0 + CAGE.z1) / 2 + Math.sin(t * 0.43 + run * 2.1) * 5];
      const a = run * 0.7 + t * (run % 2 ? 0.8 : -0.6) + Math.sin(t * 0.9 + run) * 0.9;
      const d = (1.7 + Math.sin(t * 1.7 + run) * 0.8) / 2;
      const spot = (k) => [keeps(x + Math.sin(a) * d * k, CAGE.x0, CAGE.x1), keeps(z + Math.cos(a) * d * k, CAGE.z0, CAGE.z1)];
      const [p, q] = [spot(-1), spot(1)];
      const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
      const [me, e] = [stands(1, ...p, yaw), stands(2, ...q, yaw + Math.PI)];
      if (before) me.vel = [(p[0] - before.x) / DT, 0, (p[1] - before.z) / DT];
      cam.fight({ phase: PHASE.FIGHT, clock: t, fighters: [me, e], ground }, { me, target: e, bird: null, winner: -1, size: SIZE, dt: DT, others: [] });
      assert.ok(cam.p[0] > CAGE.x0 && cam.p[0] < CAGE.x1 && cam.p[2] > CAGE.z0 && cam.p[2] < CAGE.z1, `outside of the wire at ${cam.p}`);
      if (before) {
        const jump = Math.hypot(cam.p[0] - before.p[0] - (p[0] - before.x), cam.p[1] - before.p[1], cam.p[2] - before.p[2] - (p[1] - before.z));
        assert.ok(jump < 0.28, `a jump of ${jump.toFixed(2)} m, run ${run} at ${t.toFixed(2)} s`);
      }
      before = { p: [...cam.p], x: p[0], z: p[1] };
      if (t > 1 && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.7) {
        n++;
        seen += sees(cam, me, e).share;
      }
    }
  }
  assert.ok(seen / n > 0.8, `one sees ${(100 * seen / n).toFixed(0)}% of the other one`);
});

test('On a walk the camera follows without a jump, never stands in a wall and never looks into a head', () => {
  const w = town();
  const way = ['e2', 'e4', 'e6', 'e8', 'e9', 'w9', 't1', 's1', 'm2', 'm3'].map((n) => WAYS.nodes[WAYS.names.indexOf(n)]);
  let i = 0;
  let last = null;
  for (let n = 0; n < 60 * 40 && i < way.length; n++) {
    const [x, z] = way[i];
    const [dx, dz] = [x - w.me.pos[6], z - w.me.pos[8]];
    if (Math.hypot(dx, dz) < 0.8) {
      i++;
      continue;
    }
    const err = wrapAngle(Math.atan2(dx, dz) - w.camera.gaze.yaw);
    w.frame({ move: [0, Math.abs(err) > 0.7 ? 0.35 : 1], look: [clamp(err * 0.14, -0.053, 0.053), 0] });
    const { p, ghost } = w.camera;
    assert.equal(ghost, 1);
    assert.ok(sweep(ground, p, [0, 1, 0], 0.001, 0.05) > 0, `in a wall at ${p}`);
    const eye = [w.me.pos[6], w.me.pos[7] + ROAM.eye, w.me.pos[8]];
    const far = apart(p, eye);
    if (last !== null) assert.ok(Math.abs(far - last) < 0.25, `${last} to ${far} at ${eye}`);
    last = far;
  }
  assert.equal(i, way.length, 'got there');
});

test('A blade nearby makes it a fight, and when they are gone it is a walk again: once there and once back, without a jump', () => {
  const w = town();
  w.body().place([30, 0.15, 22], 1.57);
  for (let i = 0; i < 90; i++) w.frame({ look: [clamp(wrapAngle(1.57 - w.camera.gaze.yaw) * 0.2, -0.1, 0.1), 0] });
  w.frame({ buttons: BTN.DRAW });
  for (let i = 0; i < 40; i++) w.frame();
  assert.equal(w.walk.fighting, false, 'nobody is there');
  const foe = w.bodies().find((f) => f.alive && f.id !== w.view.me);
  foe.place([38, 0.15, 21.5], -1.57);
  if (foe.away) foe.pull();
  let [turns, was, last, seen, frames, begun] = [0, false, null, 0, 0, null];
  const step = (i) => {
    w.frame();
    if (w.walk.fighting !== was) turns++;
    was = w.walk.fighting;
    if (was && begun === null) begun = i;
    if (last !== null) assert.ok(apart(w.camera.p, last) < 0.3, `a jump of ${apart(w.camera.p, last)} at ${i}`);
    last = [...w.camera.p];
  };
  for (let i = 0; i < 180; i++) {
    step(i);
    if (!w.target || i < begun + 24) continue;
    frames++;
    if (sees(w.camera, w.me, w.target).share >= 0.8) seen++;
  }
  assert.ok(begun !== null && begun < 45, `begun ${begun}`);
  assert.ok(seen / frames > 0.95, `seen ${seen} of ${frames}`);
  for (const f of w.bodies()) if (f.id !== w.view.me) f.place([-44 + (f.id % 6), 0.15, -20], 0);
  for (let i = 0; i < 60 * (EYES.after + 1); i++) step(1000 + i);
  assert.equal(w.walk.fighting, false);
  assert.equal(turns, 2);
});

const NOTHING = { next: 0, strokes: [], picks: [] };
const viewOf = (fighters, time = 9) => ({ fighters, time, ground, phase: PHASE.FIGHT });
const camera = () => Object.assign(new Camera(), { p: [0, 1.7, -3] });

test('In the streets nobody is an enemy who is not a danger, and whom one has chosen stays chosen', () => {
  const me = { ...stands(1, 0, 0, 0), team: -1 };
  const near = { ...stands(2, 0.6, 2, Math.PI), team: -1, w: 0 }; // minds their own business
  const blade = { ...stands(3, -1, 6, Math.PI), team: -1, w: 1 };
  const [lock, walk] = [new Lock(), new Walk()];
  assert.equal(new Lock().update(viewOf([me, near, blade]), me, NOTHING, camera(), SIZE).id, 2, 'in an arena it is the nearest');
  const view = viewOf([me, near, blade]);
  assert.equal(lock.update(view, me, NOTHING, camera(), SIZE, walk.threats(view, me)).id, 3);
  // Pointed at: now it is the one with empty hands, and stays so when the other comes nearer.
  const [x, y] = onScreen(part(near, 1), camera(), SIZE);
  assert.equal(lock.update(view, me, { ...NOTHING, picks: [{ a: [x, y] }] }, camera(), SIZE, walk.threats(view, me)).id, 2);
  assert.ok(lock.picked);
  assert.equal(lock.update(viewOf([me, near, blade], 40), me, NOTHING, camera(), SIZE, walk.threats(view, me)).id, 2);
  const close = viewOf([me, near, { ...stands(3, -0.5, 1, Math.PI), team: -1, w: 1 }], 80);
  assert.equal(lock.update(close, me, NOTHING, camera(), SIZE, walk.threats(close, me)).id, 3, 'until a blade is right in front of us');
  // In the Cage it is one's rival and nobody else.
  assert.equal(lock.update(view, me, NOTHING, camera(), SIZE, walk.threats(view, me, 2)).id, 2);
  // Away with the weapon: no danger at all.
  assert.equal(lock.update(view, { ...me, away: true }, NOTHING, camera(), SIZE, walk.threats(view, { ...me, away: true })), null);
});

test('Whoever lies beaten at our feet stays in the picture, for they wait for our word, until a danger comes near', () => {
  const me = { ...stands(1, 0, 0, 0), team: -1, w: 1 };
  const [lock, walk] = [new Lock(), new Walk()];
  const goes = (list, time) => {
    const view = viewOf(list, time);
    const found = lock.update(view, me, NOTHING, camera(), SIZE, walk.threats(view, me));
    return walk.decide(me, found, lock.picked, DT) && found !== null ? found.id : -1;
  };
  const nan = { ...stands(2, 0, 1.5, Math.PI), team: -1, w: 1 };
  const paul = (z) => ({ ...stands(3, 1, z, Math.PI), team: -1, w: 1 });
  assert.equal(goes([me, nan, paul(7)], 0), 2);
  const beaten = { ...nan, floor: true, w: 0 };
  for (const time of [10, 300, 600]) assert.equal(goes([me, beaten, paul(7)], time), 2, 'somebody else with a blade is far enough away');
  assert.equal(goes([me, beaten, paul(3)], 700), 3, 'now they are not');
  assert.equal(goes([me, { ...beaten, floor: false }, paul(30)], 800), -1, 'nobody any more');
});

test('Whoever stands before the lens fades, and a danger never does', () => {
  const cam = camera();
  const me = stands(1, 0, 0, 0);
  const foe = { ...stands(2, 0.6, 5, Math.PI), w: 1 };
  cam.p = [0.3, 1.5, -2.6];
  const solid = (f, target = null) => {
    const view = viewOf([me, foe, f]);
    for (let i = 0; i < 30; i++) cam.fades(view, me, target, DT);
    return f.solid;
  };
  assert.equal(solid(stands(3, 2.5, 0, 0)), 1, 'beside us');
  assert.ok(solid(stands(3, 0.15, -1.3, 0)) < 0.4, 'between the camera and us');
  assert.ok(solid(stands(3, 0.35, -2.5, 0)) < 0.02, 'and nobody is seen from inside');
  assert.ok(solid({ ...stands(3, 0.45, 1.8, 0), w: 0 }, foe) < 0.6, 'somebody harmless before the enemy');
  assert.equal(solid({ ...stands(3, 0.45, 1.8, 0), w: 1 }, foe), 1, 'but nobody with a blade');
  assert.equal(solid(foe, foe), 1, 'nor the enemy');
  assert.equal(me.solid, 1);
});

test('Walking about in the Cage the camera stays on this side of the wire, once it has come in through the gate', () => {
  const cam = new Camera();
  const view = { ground, phase: PHASE.FIGHT, clock: 0, fighters: [] };
  let before = null;
  const walks = (x, z, yaw, n = 1, by = [0, 0]) => {
    for (let i = 0; i < n; i++) {
      const me = stands(1, x + by[0] * i, z + by[1] * i, yaw);
      me.vel = [by[0] / DT, 0, by[1] / DT];
      cam.gaze.yaw += clamp(wrapAngle(yaw - cam.gaze.yaw), -0.05, 0.05);
      cam.roam(view, { me, quick: 0, size: SIZE, dt: DT });
      if (before && !before.cut) assert.ok(Math.hypot(cam.p[0] - before.p[0] - by[0], cam.p[2] - before.p[2] - by[1]) < 0.28, `a jump at ${cam.p.map((v) => v.toFixed(1))}`);
      before = { p: [...cam.p] };
    }
  };
  const caged = () => cam.p[0] > CAGE.x0 && cam.p[0] < CAGE.x1 && cam.p[2] > CAGE.z0 && cam.p[2] < CAGE.z1;
  // Put into a corner, as before and after a bout, with the wire right behind us.
  const [x, , z] = CAGE.corners[1];
  cam.gaze.yaw = -Math.PI / 2;
  walks(x, z, -Math.PI / 2, 60);
  assert.ok(caged(), `behind the wire at ${cam.p}`);
  for (const turn of [0, 1, 2, 3, 4]) walks(x, z, wrapAngle(-Math.PI / 2 + (turn * Math.PI) / 2), 60);
  assert.ok(caged());
  // In through the gate: it follows from outside, and nothing jumps when we step over the line.
  cam.cut();
  cam.gaze.yaw = 0;
  before = null;
  const gate = CAGE.x1 - CAGE.gap / 2;
  walks(gate, CAGE.z0 - 2, 0, 30);
  walks(gate, CAGE.z0 - 2, 0, 120, [0, 0.06]);
  assert.ok(caged(), 'and it has come in as well');
});

test('It does not flip to and fro between walk and fight', () => {
  const me = stands(1, 0, 0, 0);
  const walk = new Walk();
  const at = (far) => {
    const foe = stands(2, 0, far, Math.PI);
    walk.threats(viewOf([me, foe]), me);
    return walk.decide(me, foe, false, DT);
  };
  assert.equal(at(EYES.near + 1), false);
  assert.equal(at(EYES.near - 0.5), true);
  assert.equal(at(EYES.far - 0.5), true, 'they step back a little');
  let n = 0;
  while (at(EYES.far + 1)) n++;
  assert.ok(Math.abs(n * DT - EYES.after) < 0.1, `${n * DT} s`);
  // Whoever has put it away is left alone sooner.
  for (let i = 0; i < 60; i++) at(EYES.near + 1);
  assert.equal(at(3), true);
  me.away = true;
  n = 0;
  while (at(3)) n++;
  assert.ok(Math.abs(n * DT - EYES.put) < 0.1, `${n * DT} s`);
});
