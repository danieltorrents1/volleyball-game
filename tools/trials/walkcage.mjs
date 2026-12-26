// Walking about in the Cage: arriving in the corners, looking round, in and out through both gates, forwards and backwards. node walkcage.mjs
import { town, go, report } from './stroll.mjs';
const { CAGE } = await import('../../shared/town.js');
const ins = (p) => p[0] > CAGE.x0 && p[0] < CAGE.x1 && p[2] > CAGE.z0 && p[2] < CAGE.z1;
const w = town();
for (let i = 0; i < 40; i++) w.frame(1 / 60, {});
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (to, n = 60, move = [0, 0]) => { for (let i = 0; i < n; i++) w.frame(1 / 60, (m, cam) => ({ move, look: [Math.max(-0.06, Math.min(0.06, wrap(to - cam.gaze.yaw) * 0.2)), 0] })); };
const show = (name) => {
  const l = w.log.filter((q) => q.me);
  const inn = l.filter((q) => ins(q.me));
  const out = inn.filter((q) => !ins(q.p));
  const tall = (q) => 0.5 / Math.hypot(q.p[0] - q.head[0], q.p[1] - q.head[1], q.p[2] - q.head[2]) / (2 * Math.tan((q.fov * Math.PI) / 360));
  const r = report(w.log);
  console.log(name.padEnd(26), `frames ${l.length}, in the Cage ${inn.length}, camera then outside ${out.length}; head over 40 %: ${l.filter((q) => tall(q) > 0.4 && q.ghost > 0.5).length}, figure gone ${r.hidden}, over 25 cm ${r.over}, hurried ${r.hurried}; ${r.top[0]?.slice(0, 150)}`);
  w.log.length = 0;
};
const b = w.body();
const put = (x, z, yaw) => { b.place([x, 0.15, z], yaw); w.log.length = 0; };
CAGE.corners.forEach(([x, , z], i) => {
  put(x, z, i ? -Math.PI / 2 : Math.PI / 2);
  for (let k = 0; k < 60; k++) w.frame(1 / 60, {});
  show(`corner ${i}, standing`);
  const y0 = w.camera.gaze.yaw;
  for (let k = 1; k <= 8; k++) turn(y0 + (k * Math.PI) / 4, 40);
  show(`corner ${i}, looking round`);
});
const mid = [(CAGE.x0 + CAGE.x1) / 2, (CAGE.z0 + CAGE.z1) / 2];
const gates = (process.env.GATES ? JSON.parse(process.env.GATES) : [[-26, 10.5], [-38, 20.5]]);
gates.forEach(([x, z], i) => {
  const s = Math.sign(x - mid[0]);
  const along = Math.abs(x - mid[0]) > 6;
  const from = along ? [x + s * 2.6, z] : [x, z + Math.sign(z - mid[1]) * 2.6];
  put(from[0], from[1], Math.atan2(mid[0] - from[0], mid[1] - from[1]));
  for (let k = 0; k < 30; k++) w.frame(1 / 60, {});
  go(w, [x, z], { near: 0.4 }); go(w, mid);
  show(`gate ${i}, in`);
  go(w, [x, z], { near: 0.4 }); go(w, from);
  show(`gate ${i}, and out`);
  // backwards in, and backwards out
  turn(Math.atan2(from[0] - mid[0], from[1] - mid[1]), 60);
  for (let k = 0; k < 200; k++) w.frame(1 / 60, { move: [0, -0.8] });
  show(`gate ${i}, backwards in`);
  turn(Math.atan2(mid[0] - from[0], mid[1] - from[1]), 60);
  go(w, mid); turn(Math.atan2(mid[0] - from[0], mid[1] - from[1]), 60);
  for (let k = 0; k < 260; k++) w.frame(1 / 60, { move: [0, -0.8] });
  show(`gate ${i}, backwards out`);
});
// Along all four sides, looking the way one goes, and then across
put(mid[0], mid[1], 0);
for (const p of [[-38, 11.5], [-38, 19.5], [-26, 19.5], [-26, 11.5], [-38, 11.5], mid]) go(w, p);
show('all round along the wire');
