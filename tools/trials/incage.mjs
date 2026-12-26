// Two who fight all over the Cage, made-up movements: does the camera stay on this side of the wire, does one see both, does it jump? node incage.mjs [camera.js] [w h]
import { Ground, MAPS } from '../../shared/maps.js';
import { CAGE } from '../../shared/town.js';
import { judge } from './judge.mjs';
const file = process.argv[2] && process.argv[2] !== 'now' ? process.argv[2] : '../../client/camera.js';
const { Camera } = await import(file);
const size = { w: +(process.argv[3] || 1366), h: +(process.argv[4] || 768) };
const g = new Ground(MAPS.town);
const dt = 1 / 60;
// Arms hang at their sides, legs under them: what `judge` asks for has to be somewhere near the body.
const rest = (x, z) => Array.from({ length: 60 }, (_, i) => [x, i < 12 ? 1.2 : 0.5, z][i % 3]);
const body = (id, x, z, yaw, vx, vz) => ({ id, pid: id, alive: true, yaw, vel: [vx, 0, vz], held: 'hands', away: false, pos: [x, 0.92 + 0.71, z, x, 0.92 + 0.38, z, x, 0.92, z, ...rest(x, z)] });
const s = { n: 0, out: 0, near: 0, seen: 0, bad: 0, awful: 0, big: 0, jump: 0, swing: 0, worst: 0 };
const clampIn = (x, z) => [Math.min(CAGE.x1 - 0.45, Math.max(CAGE.x0 + 0.45, x)), Math.min(CAGE.z1 - 0.45, Math.max(CAGE.z0 + 0.45, z))];
const [cx, cz] = [(CAGE.x0 + CAGE.x1) / 2, (CAGE.z0 + CAGE.z1) / 2];
for (let run = 0; run < 12; run++) {
  const c = new Camera();
  let last = null;
  let before = null;
  for (let i = 0; i < 60 * 20; i++) {
    const t = i * dt;
    // The middle of the two wanders all over the pitch, in some runs right along the fence.
    const mx = cx + Math.sin(t * 0.31 + run) * (CAGE.x1 - CAGE.x0) * 0.5;
    const mz = cz + Math.sin(t * 0.43 + run * 2.1) * (CAGE.z1 - CAGE.z0) * 0.5;
    const a = run * 0.7 + t * (run % 2 ? 0.8 : -0.6) + Math.sin(t * 0.9 + run) * 0.9;
    const d = t < 1.5 ? 6 - t * 2.4 : 1.7 + Math.sin(t * 1.7 + run) * 0.9;
    const [x, z] = clampIn(mx - Math.sin(a) * d / 2, mz - Math.cos(a) * d / 2);
    const [ex, ez] = clampIn(mx + Math.sin(a) * d / 2, mz + Math.cos(a) * d / 2);
    const v = before ? [(x - before[0]) / dt, (z - before[1]) / dt] : [0, 0];
    before = [x, z];
    const me = body(1, x, z, Math.atan2(ex - x, ez - z), ...v);
    const foe = body(2, ex, ez, Math.atan2(x - ex, z - ez), 0, 0);
    if (i === 0) { c.walls = g; c.gaze.yaw = me.yaw; }
    const view = { ground: g, phase: 'streets', clock: t, fighters: [me, foe], me: 1 };
    c.walls = g;
    c.fight(view, { me, target: foe, bird: null, winner: 0, size, dt, others: [] });
    if (Math.hypot(ex - x, ez - z) < 0.6 || t < 0.5) { last = null; continue; }
    const j = judge(g, me, foe, c, size);
    s.n++; s.seen += j.seen; if (j.seen < 0.8) s.bad++; if (j.seen < 0.5) s.awful++; if (j.big > 0.35) s.big++;
    const out = c.p[0] < CAGE.x0 || c.p[0] > CAGE.x1 || c.p[2] < CAGE.z0 || c.p[2] > CAGE.z1;
    if (out) s.out++;
    const gap = Math.min(Math.abs(c.p[0] - CAGE.x0), Math.abs(c.p[0] - CAGE.x1), Math.abs(c.p[2] - CAGE.z0), Math.abs(c.p[2] - CAGE.z1));
    if (out && gap < 1.2) s.near++;
    if (last) {
      const jump = Math.hypot(c.p[0] - last.p[0] - (x - last.x), c.p[1] - last.p[1], c.p[2] - last.p[2] - (z - last.z));
      if (jump > 0.28) { s.jump++; if (process.env.JUMPS && s.jump < 26) console.log(`run ${run} t ${t.toFixed(2)} jump ${jump.toFixed(2)} me ${x.toFixed(1)},${z.toFixed(1)} foe ${ex.toFixed(1)},${ez.toFixed(1)} arm ${last.arm.toFixed(2)}>${c.arm.toFixed(2)} long ${c.long.toFixed(2)} stand ${last.stand.toFixed(2)}>${c.stand.toFixed(2)} round ${c.round.toFixed(2)} spot ${last.spot.side},${last.spot.turn},${last.spot.tip}>${c.spot.side},${c.spot.turn},${c.spot.tip} cam ${last.p.map((v) => v.toFixed(2))}>${c.p.map((v) => v.toFixed(2))}`); }
      s.worst = Math.max(s.worst, jump);
      if (Math.abs(Math.atan2(Math.sin(c.yaw - last.yaw), Math.cos(c.yaw - last.yaw))) > 0.09) s.swing++;
    }
    last = { p: [...c.p], yaw: c.yaw, x, z, arm: c.arm, stand: c.stand, spot: c.spot };
  }
}
const pc = (v) => `${((100 * v) / s.n).toFixed(1)}%`;
console.log(`frames ${s.n}: outside the wire ${pc(s.out)}, less than 1.2 m behind it ${pc(s.near)}; seen ${pc(s.seen)}, under 80%: ${pc(s.bad)}, under 50%: ${pc(s.awful)}, head over 35%: ${pc(s.big)}, jumps over 28 cm ${s.jump} (worst ${s.worst.toFixed(2)}), swings ${s.swing}`);
