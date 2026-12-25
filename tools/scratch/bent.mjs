const G = '/home/user/volleyball-game/';
const { attack, duel, tap } = await import(G + 'test/duel.js');
const { BTN } = await import(G + 'shared/constants.js');
const lay = (sim, it, x, z, y = 0.06) => { it.body.setPose([x, y, z], [0, 0, 0, 1]); it.body.vx = it.body.vy = it.body.vz = it.body.wx = it.body.wy = it.body.wz = 0; it.owner = -1; };
const [w, at, d, x] = [process.argv[2] || 'sword', +(process.argv[3] || 0.24), +(process.argv[4] || 1.8), +(process.argv[5] || -0.7)];
let n = 0, last = null;
const r = duel({ a: w, d, secs: 1.4, B: tap(0.1, BTN.GRAB), A: [[at, attack('chest')]], setup: (sim, f, foe) => {
  foe.arm('fists');
  sim.kill(sim.spawn({ pid: 5, p: [0, 0, 9], weapon: 'sword' }), 'cut', -1, 0);
  lay(sim, sim.items[0], d / 2 + x, 0);
  foe.empty = sim.time;
  const st = sim.step.bind(sim);
  sim.step = () => { st(); n++; const { act } = f; if (!act || act.kind !== 'stab') return;
    const v = last ? Math.hypot(f.tip1[0] - last[0], f.tip1[1] - last[1], f.tip1[2] - last[2]) * 60 : 0; last = [...f.tip1];
    const c = foe.chest, h = foe.parts[0];
    if (act.phase !== 'recover') console.log((n / 60).toFixed(2), act.phase, 'u', act.u?.toFixed(2), 'v', v.toFixed(1), 'aimed', act.aimed, 'tip', f.tip1.map((q) => q.toFixed(2)).join(' '), 'chest', [c.x, c.y, c.z].map((q) => q.toFixed(2)).join(' '), 'head', [h.x, h.y, h.z].map((q) => q.toFixed(2)).join(' '), 'to', act.a.map((q) => q.toFixed(2)).join(' '), 'force', act.force.toFixed(2), 'peak', act.peak.toFixed(1), sim.events.filter((e) => ['hit', 'back'].includes(e.k)).map((e) => `${e.k} ${e.part ?? ''}:${e.dmg ?? ''}`).join(' '));
  };
} });
console.log('blood', r.b.blood.toFixed(1));
