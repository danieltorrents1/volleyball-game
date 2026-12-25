// node plan.mjs weapon move from to : the other arm's plan, tick by tick: how far it turns and how far the arm is behind it
const G = '/home/user/volleyball-game/';
const { scene } = await import(G + 'tools/figure-scenes.js');
const { HAND, PART, PARTS } = await import(G + 'shared/constants.js');
const { qRot, qMul, qConj } = await import(G + 'shared/math3.js');
const [w, m, from = 0, to = 9, which = 'L'] = process.argv.slice(2);
const s = scene(w, m);
const f = s.A;
const U = PART['ARM_' + which], F = PART['FORE_' + which];
let pu = [...f.goal[U]], pf = [...f.goal[F]];
const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
for (let t = 0; t < Math.min(+to, s.to); t += 1 / 60) {
  s.step();
  const gu = [...f.goal[U]], gf = [...f.goal[F]];
  const bu = f.parts[U], bf = f.parts[F];
  const pole = f.poles[which === 'R' ? 0 : 1];
  if (t >= +from) console.log(t.toFixed(3), (f.act?.kind || '-') + '/' + (f.act?.phase || ''), 'plan turns', ang(gu, pu).toFixed(2), ang(gf, pf).toFixed(2), 'arm behind', ang(gu, [bu.qx, bu.qy, bu.qz, bu.qw]).toFixed(2), ang(gf, [bf.qx, bf.qy, bf.qz, bf.qw]).toFixed(2), 'numb', f.numb[U].toFixed(2), f.numb[F].toFixed(2), 'pole', pole.map((x) => x.toFixed(2)).join(' '), 'hand', f.free.map((x) => x.toFixed(2)).join(' '));
  pu = gu; pf = gf;
}
