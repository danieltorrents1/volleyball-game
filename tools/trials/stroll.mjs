// Walks through the town without a browser and says what the camera does. node stroll.mjs [route] [fps] [verbose]
import { performance } from 'node:perf_hooks';
const ROOT = '../..'; // from this file
const CAM = process.env.CAM || 'client/camera.js';
const from = (f) => import(f.startsWith('/') ? f : `${ROOT}/${f}`);
const [{ Room }, { Session }, { Camera, ROAM, sweep }, { Lock }, { pilot }, { Walk, jogs }, { WAYS }, { LINES }, { wrapAngle, clamp }] = await Promise.all(
  ['shared/room.js', 'client/net/session.js', CAM, 'client/lock.js', 'client/pilot.js', 'client/street/walk.js', 'shared/town.js', 'client/net/line.js', 'shared/constants.js'].map(from));
export const at = (names) => names.split(' ').map((n) => WAYS.nodes[WAYS.names.indexOf(n)]);
export const ROUTES = {
  bridge: 'e1 e2 e3 e4 e5 e6 e7 e8 e9 w9 t1 s1 m2 m3 n3 n4 m5 m6 s5 t3 g3 g4 u2 l3',
  towpath: 'l3 u2 l2 u1 l1 w7 e7 l5 l6 l7 f4 f3 f2 f1 h11 h10 h15 h9 h8 h16 h7 h13 h4 h3 h2 h1 e10',
  arches: 'e10 e11 e12 w12 w13 w14 e14 e13 w12 w11 m1 m2 n1 n2 garage n2 m3 s3 t2 g1 g2 u1 a4 a5 a6 a7 a15 a10 a9 a2 a1 w5',
  rows: 'e5 r1 r2 r3 r4 r5 r6 r10 r9 r8 r7 r14 r7 r13 l5',
};
export const size = { w: 1280, h: 720 };
export function town() {
  const room = new Room({});
  const said = [];
  const s = new Session({ room, look: { name: 'Eyes', color: 1, hat: 0, skin: 1 }, life: null, how: LINES.off, hooks: { room() {}, other: (m) => said.push(m) } });
  s.say('settings', { mode: 'streets' });
  s.say('start');
  const w = { room, s, said, camera: new Camera(), lock: new Lock(), walk: new Walk(), log: [], cost: 0 };
  w.me = () => w.view?.fighters.find((f) => f.id === w.view.me) || null;
  w.body = () => room.match.sim.fighters.find((f) => f.id === w.view.me);
  w.frame = (dt, wish) => {
    s.play(dt * 1000);
    const view = (w.view = s.timeline.frame(s.now, dt));
    const me = w.me();
    const alive = me?.alive ? me : null;
    const full = { move: [0, 0], buttons: 0, guard: null, at: null, strokes: [], next: 0, look: [0, 0], picks: [], drifts: false, ...(typeof wish === 'function' ? wish(me, w.camera) : wish) };
    const found = w.lock.update(view, me, full, w.camera, size, w.walk.threats(view, me, w.rival ?? -1));
    const fighting = w.walk.decide(me, found, w.lock.picked, dt);
    const target = fighting ? found : null;
    if (!fighting && alive) w.walk.turn(w.camera, me, full.look, full.drifts, dt);
    s.steer(pilot(full, { me: alive, target, cam: w.camera, size }));
    const t0 = performance.now();
    if (me) {
      if (process.env.ARENA && fighting) { w.camera.walls = null; w.camera.free = false; w.camera.left = 0; }
      if (fighting || !me.alive) w.camera.fight(view, { me, target, bird: null, winner: -1, size, dt, others: w.walk.others(view, target) });
      else w.camera.roam(view, { me, quick: jogs(me), size, dt });
      w.camera.near(me, dt);
    }
    w.cost += performance.now() - t0;
    const c = w.camera;
    w.log.push({ p: [...c.p], yaw: c.yaw, pitch: c.pitch, fov: c.fov, ghost: c.ghost, arm: c.arm, side: c.side, cuts: c.cuts, free: c.free, me: me && [me.pos[6], me.pos[7], me.pos[8]], head: me && [me.pos[0], me.pos[1], me.pos[2]], fighting, wall: view.ground });
    return me;
  };
  return w;
}
/** Goes to a point like somebody with a mouse. Returns whether they got there. */
export function go(w, [x, z], { most = 14, fps = 60, near = 0.7, look = -0.14, pace = 1, side = 0 } = {}) {
  for (let n = 0; n < most * fps; n++) {
    const me = w.me();
    if (me && Math.hypot(x - me.pos[6], z - me.pos[8]) < near) return true;
    w.frame(1 / fps, (m, cam) => {
      if (!m) return {};
      const err = wrapAngle(Math.atan2(x - m.pos[6], z - m.pos[8]) + side - cam.gaze.yaw);
      const k = pace * (Math.abs(err) > 0.7 ? 0.35 : 1); // nobody runs on while they turn round
      return { move: [Math.sin(side) * k, Math.cos(side) * k], look: [clamp(err * 0.14, -3.2 / fps, 3.2 / fps), clamp((look - cam.gaze.tilt) * 0.1, -0.02, 0.02)] };
    });
  }
  return false;
}
/** What jumps, against what the player themselves did. */
export function report(log, fps = 60) {
  const big = [];
  let near = 99, far = 0, over = 0, ghosts = 0, hidden = 0, buried = 0, bob = 0, hurried = 0, left = 0;
  for (let i = 1; i < log.length; i++) {
    const [a, b] = [log[i - 1], log[i]];
    if (!a.me || !b.me || a.cuts !== b.cuts) continue;
    const by = Math.hypot(...b.p.map((v, k) => v - a.p[k]));
    const span = (l) => Math.hypot(...l.p.map((v, k) => v - (k === 1 ? l.me[1] + 0.62 : l.me[k])));
    const pull = Math.abs(span(b) - span(a));
    big.push([pull, i, a, b, by]);
    if (pull > 0.25) over++;
    if (pull > 0.13) hurried++;
    const d = Math.hypot(...b.p.map((v, k) => v - b.head[k]));
    near = Math.min(near, d);
    far = Math.max(far, d);
    if (b.ghost < 1) ghosts++;
    if (b.side < 0) left++;
    if (b.ghost < 0.02) hidden++;
    if (sweep(b.wall, b.p, [0, 1, 0], 0.001, 0.05) < 0.001) buried++;
    if (i > 1 && log[i - 2].me) bob = Math.max(bob, Math.abs(b.p[1] - 2 * a.p[1] + log[i - 2].p[1]));
  }
  big.sort((x, y) => y[0] - x[0]);
  return { n: log.length, over, hurried, left, near: +near.toFixed(2), far: +far.toFixed(2), ghosts, hidden, buried, bob: +(bob * 1000).toFixed(1), top: big.slice(0, 5).map(([pull, i, a, b, by]) => `pull ${pull.toFixed(2)} of ${by.toFixed(2)}@${(i / fps).toFixed(1)}s [${b.me.map((v) => v.toFixed(1))}] arm ${a.arm.toFixed(2)}>${b.arm.toFixed(2)} side ${b.side.toFixed(2)}`) };
}
if (process.argv[1].endsWith('stroll.mjs')) {
  const fps = +(process.argv[3] || 60);
  for (const name of process.argv[2] && process.argv[2] !== 'all' ? [process.argv[2]] : Object.keys(ROUTES)) {
    const w = town();
    for (let i = 0; i < fps / 2; i++) w.frame(1 / fps, {});
    const points = at(ROUTES[name]);
    if (name !== 'bridge') w.body().place([points[0][0], 0.15, points[0][1]], 0);
    for (let i = 0; i < 10; i++) w.frame(1 / fps, {});
    w.log.length = 0;
    const lost = [];
    points.forEach((p, i) => { if (!go(w, p, { fps })) lost.push(`${ROUTES[name].split(' ')[i]}(${w.me()?.pos.slice(6, 9).map?.((v) => v.toFixed(1))})`); });
    const r = report(w.log, fps);
    console.log(name, `${(w.log.length / fps).toFixed(0)}s`, 'lost', lost.join(' ') || 'none', 'fights', w.log.filter((l) => l.fighting).length, 'cost ms', (w.cost / w.log.length).toFixed(3), JSON.stringify({ ...r, top: undefined }));
    console.log('  ', r.top.join('\n   '));
  }
}
