// Real fights in many places of the town: does one always see both? node duels.mjs [seconds] [verbose]
import { town, size, go } from './stroll.mjs';
import { judge } from './judge.mjs';
const ROOT = '../..'; // from this file
const { BTN } = await import(`${ROOT}/shared/constants.js`);
const { sweep } = await import(`${ROOT}/client/camera.js`);
const { WAYS, zoneAt } = await import(`${ROOT}/shared/town.js`);
const secs = +(process.argv[2] || 6);
const ARENA = !!process.env.ARENA; // as if nothing stood there: what the camera of the arenas does
const near = {};
const top = +(process.argv[3] || 0);
const only = process.argv[4] ? process.argv[4].split(',') : null;
const dt = 1 / 60;
const sum = { frames: 0, seen: 0, bad: 0, awful: 0, big: 0, jump: 0, swing: 0, nofight: 0, close: 0, dark: 0 };
const worst = [];
const spots = WAYS.nodes.map(([x, z], i) => [WAYS.names[i], x, z]).filter(([n, x, z]) => zoneAt(x, 0, z) === 'road' && (!only || only.includes(n)));
let k = 0;
const drops = [];
const eyeline = (g, me, e) => { const q = [me.pos[0], me.pos[1] + 0.1, me.pos[2]]; const no = (t) => { const d = [t[0] - q[0], t[1] - q[1], t[2] - q[2]]; const l = Math.hypot(...d); return sweep(g, q, d.map((v) => v / l), l, 0.05) < l - 0.4; }; return no([e.pos[0], e.pos[1], e.pos[2]]) && no([e.pos[3], e.pos[4], e.pos[5]]); };
// which box stands between the head and where the camera was
function what(g, c, me) {
  const eye = [c.at[0], c.at[1] + 0.62, c.at[2]];
  const y = c.stand ?? 0, tp = c.tip ?? 0.07;
  const d = [-Math.sin(y) * Math.cos(tp), Math.sin(tp), -Math.cos(y) * Math.cos(tp)];
  let best = null, most = 2.8;
  for (const b of g.boxes) { const one = { near: () => [b] }; const l = sweep(one, eye, d, most, 0.2); if (l < most) { most = l; best = b; } }
  return best ? `${best.tag} h ${best.h.map((v) => v.toFixed(2))} at ${most.toFixed(2)}` : 'nothing';
}
let cost = 0;
for (const [name, x, z] of spots) {
  const w = town();
  for (let i = 0; i < 40; i++) w.frame(dt, {});
  const b = w.body();
  const m = w.room.match;
  const foe = m.sim.fighters.find((f) => f.alive && f.id !== b.id && f.away === true) || m.sim.fighters.find((f) => f.alive && f.id !== b.id);
  // the others go far away, so that two fight and nobody else
  b.place([x, 0.15, z], 0);
  let dir = null;
  const g = w.view.ground;
  for (let i = 0; i < 12 && dir === null; i++) { const a = ((i * 5 + k) % 12) * Math.PI / 6; if (sweep(g, [x, 1, z], [Math.sin(a), 0, Math.cos(a)], 4.4, 0.3) >= 4.39) dir = a; }
  if (dir === null) continue;
  k++;
  b.place([x, 0.15, z], dir);
  if (b.away) b.pull();
  foe.place([x + Math.sin(dir) * 4, 0.15, z + Math.cos(dir) * 4], dir + Math.PI);
  if (foe.away) foe.pull();
  w.camera.cut(); w.camera.gaze.yaw = dir;
  w.log.length = 0;
  const from = sum.frames;
  let last = null;
  let bits = [];
  for (let i = 0; i < secs * 60; i++) {
    const t = i * dt;
    const turn = Math.floor(t / 1.3) % 4;
    w.frame(dt, {
      move: [[0.8, 0.3], [-0.8, 0.2], [0, -0.7], [0.5, 0.6]][turn], buttons: Math.floor(t * 1.1) % 3 === 0 ? BTN.HOLD * 0 : 0,
      strokes: i % 55 === 54 ? [{ kind: 'slash', line: [-0.4, 0.45, 0.4, 0.2] }] : [], at: [size.w * 0.58, size.h * 0.45],
    });
    const me = w.me();
    if (!me || !me.alive || !foe.alive) break;
    const e = w.view.fighters.find((f) => f.id === w.lock.id); // whoever one is locked on to
    if (e && w.walk.fighting && t >= 0.6 && eyeline(w.view.ground, me, e)) { sum.apart = (sum.apart || 0) + 1; last = null; continue; }
    if (!w.walk.fighting || !e) { sum.nofight++; last = null; continue; }
    if (t < 0.6) { last = null; continue; }
    const c = w.camera;
    const veiled = c.ghost < 0.9;
    const g0 = c.ghost;
    if (c.ghost > 0.02) c.ghost = 1; // counted as if the figure were whole
    const j = judge(w.view.ground, me, e, w.camera, size);
    c.ghost = g0;
    const dd = Math.hypot(e.pos[6] - me.pos[6], e.pos[8] - me.pos[8]);
    const bin = dd < 0.8 ? '0.0' : dd < 1.2 ? '0.8' : dd < 2 ? '1.2' : dd < 3.5 ? '2.0' : '3.5';
    const q0 = (near[bin] ??= { n: 0, self: 0, wall: 0, off: 0, veil: 0 });
    q0.n++; q0.self += j.self; q0.wall += j.wall; q0.off += j.off; if (veiled) q0.veil++;
    sum.frames++;
    sum.seen += j.seen;
    if (j.seen < 0.8) sum.bad++;
    if (j.seen < 0.5) sum.awful++;
    if (j.big > 0.35 && c.ghost > 0.5) sum.big++;
    if (j.head < 1) sum.close++;
    if (c.ghost < 0.5) sum.dark++;
    let jump = 0;
    let swing = 0;
    if (last) {
      jump = Math.hypot(c.p[0] - last.p[0] - (me.pos[6] - last.me[0]), c.p[1] - last.p[1], c.p[2] - last.p[2] - (me.pos[8] - last.me[2]));
      swing = Math.abs(Math.atan2(Math.sin(c.yaw - last.yaw), Math.cos(c.yaw - last.yaw)));
      if (jump > 0.28) sum.jump++;
      if (swing > 0.09) sum.swing++;
    }
    if (last && last.arm - c.arm > 0.15) drops.push([name, t.toFixed(2), `arm ${last.arm.toFixed(2)} to ${c.arm.toFixed(2)}`, what(w.view.ground, c, me)]);
    if (last && c.spot && last.spot && last.spot !== c.spot && (last.spot.side !== c.spot.side || last.spot.turn !== c.spot.turn || last.spot.tip !== c.spot.tip)) { sum.moves = (sum.moves || 0) + 1; if (last.spot.side !== c.spot.side) sum.flips = (sum.flips || 0) + 1; }
    last = { spot: c.spot, arm: c.arm, p: [...c.p], yaw: c.yaw, me: [me.pos[6], me.pos[7], me.pos[8]] };
    bits.push([j.seen - (j.big > 0.35 ? 0.3 * j.big : 0) - jump * 2, name, t, j, c.arm, c.flank, jump, swing, Math.hypot(e.pos[6] - me.pos[6], e.pos[8] - me.pos[8]), [me.pos[6], me.pos[8]], [e.pos[6], e.pos[8]], c.ghost]);
  }
  cost += w.cost;
  bits.sort((p, q) => p[0] - q[0]);
  worst.push(...bits.slice(0, 3));
}
const pc = (v) => `${(100 * v / sum.frames).toFixed(1)}%`;
console.log(`places ${k}, frames ${sum.frames}; seen ${pc(sum.seen)}, under 80%: ${pc(sum.bad)}, under 50%: ${pc(sum.awful)}, head over 35%: ${pc(sum.big)}, nearer than 1 m: ${pc(sum.close)}, own figure gone ${pc(sum.dark)}, jumps over 28 cm: ${sum.jump}, swings over 5 deg: ${sum.swing}, not a fight ${sum.nofight}, a wall between the two ${sum.apart}; other sides ${(3600 * (sum.flips || 0) / sum.frames).toFixed(1)} and other spots ${(3600 * (sum.moves || 0) / sum.frames).toFixed(1)} a minute`);
for (const b of Object.keys(near).sort()) console.log(`from ${b} m`, near[b].n, ['self', 'wall', 'off', 'veil'].map((k) => `${k} ${(100 * near[b][k] / near[b].n).toFixed(1)}`).join(' '));
if (process.env.DROPS) { console.log('drops', drops.length); for (const d of drops.slice(0, 40)) console.log('  ', ...d); }
worst.sort((p, q) => p[0] - q[0]);
for (const [s, name, t, j, arm, flank, jump, swing, d, p, q, ghost] of worst.slice(0, top)) console.log(s.toFixed(2), name.padEnd(4), `t ${t.toFixed(2)}`, `d ${d.toFixed(2)}`, `self ${j.self.toFixed(2)} wall ${j.wall.toFixed(2)} off ${j.off.toFixed(2)} big ${j.big.toFixed(2)} head ${j.head.toFixed(2)} ghost ${ghost.toFixed(1)}`, `arm ${arm.toFixed(2)} flank ${flank.toFixed(2)} jump ${jump.toFixed(2)} swing ${(swing * 57).toFixed(1)}`, p.map((v) => v.toFixed(1)).join(','), q.map((v) => v.toFixed(1)).join(','));
