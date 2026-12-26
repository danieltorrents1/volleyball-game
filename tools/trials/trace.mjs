// What the fight camera does at one place, picture by picture: node trace.mjs <name> <from> <to>
import { town, size } from './stroll.mjs';
const ROOT = '../..'; // from this file
const { sweep } = await import(`${ROOT}/client/camera.js`);
const { WAYS } = await import(`${ROOT}/shared/town.js`);
const [name, t0, t1] = [process.argv[2], +process.argv[3], +process.argv[4]];
const dt = 1 / 60;
const { zoneAt } = await import(`${ROOT}/shared/town.js`);
const spots = WAYS.nodes.map(([x, z], i) => [WAYS.names[i], x, z]).filter(([n, x, z]) => zoneAt(x, 0, z) === 'road');
let k = 0;
for (const [n, x, z] of spots) {
  // the way one looks depends on how many places came before: the same as in duels.mjs
  const w0 = n === name ? town() : null;
  const g0 = (globalThis.G ??= town().room.match.sim.ground);
  let dir = null;
  const w = w0;
  if (w) for (let i = 0; i < 40; i++) w.frame(dt, {});
  const g = w ? w.view.ground : g0;
  for (let i = 0; i < 12 && dir === null; i++) { const a = ((i * 5 + k) % 12) * Math.PI / 6; if (sweep(g, [x, 1, z], [Math.sin(a), 0, Math.cos(a)], 4.4, 0.3) >= 4.39) dir = a; }
  if (dir === null) continue;
  k++;
  if (!w) continue;
  const b = w.body(); const m = w.room.match;
  const foe = m.sim.fighters.find((f) => f.alive && f.id !== b.id && f.away === true) || m.sim.fighters.find((f) => f.alive && f.id !== b.id);
  b.place([x, 0.15, z], dir); if (b.away) b.pull();
  foe.place([x + Math.sin(dir) * 4, 0.15, z + Math.cos(dir) * 4], dir + Math.PI); if (foe.away) foe.pull();
  w.camera.cut(); w.camera.gaze.yaw = dir;
  let last = null;
  for (let i = 0; i < t1 * 60; i++) {
    const t = i * dt;
    const turn = Math.floor(t / 1.3) % 4;
    w.frame(dt, { move: [[0.8, 0.3], [-0.8, 0.2], [0, -0.7], [0.5, 0.6]][turn], buttons: 0, strokes: i % 55 === 54 ? [{ kind: 'slash', line: [-0.4, 0.45, 0.4, 0.2] }] : [], at: [size.w * 0.58, size.h * 0.45] });
    const c = w.camera; const me = w.me();
    const e = w.view.fighters.find((f) => f.id === w.lock.id);
    if (t >= t0 && me) {
      const jump = last ? Math.hypot(c.p[0] - last.p[0] - (me.pos[6] - last.m[0]), c.p[1] - last.p[1], c.p[2] - last.p[2] - (me.pos[8] - last.m[1])) : 0;
      const free = sweep(g, [c.at[0], c.at[1] + 0.62, c.at[2]], [-Math.sin(c.stand) * Math.cos(c.tip), Math.sin(c.tip), -Math.cos(c.stand) * Math.cos(c.tip)], c.long, 0.2);
      console.log(t.toFixed(2), `me ${me.pos[6].toFixed(2)},${me.pos[8].toFixed(2)}`, `cam ${c.p.map((v) => v.toFixed(2))}`, `jump ${jump.toFixed(2)} arm ${(c.arm * c.long).toFixed(2)} of ${c.long.toFixed(2)} free ${free.toFixed(2)} stand ${(c.stand - c.round).toFixed(2)} spot ${c.spot.side} ${c.spot.turn} ${c.spot.tip} tip ${c.tip.toFixed(2)} behind ${c.behind.toFixed(2)} foe ${e ? Math.hypot(e.pos[6] - me.pos[6], e.pos[8] - me.pos[8]).toFixed(1) : '-'}`);
    }
    if (me) last = { p: [...c.p], m: [me.pos[6], me.pos[8]] };
  }
}
