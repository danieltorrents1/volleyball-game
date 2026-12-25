const G = '/home/user/volleyball-game/';
const { attack, block, dodge, duel, heavy, kick, press, release, tap, walk } = await import(G + 'test/duel.js');
const { BTN, PART } = await import(G + 'shared/constants.js');
const names = Object.fromEntries(Object.entries(PART).map(([k, v]) => [v, k]));
const lay = (sim, it, x, z, y = 0.06) => {
  it.body.setPose([x, y, z], [0, 0, 0, 1]);
  it.body.vx = it.body.vy = it.body.vz = it.body.wx = it.body.wy = it.body.wz = 0;
  it.owner = -1;
};
const dropped = (x, d) => (sim, a, b) => {
  b.arm('fists');
  sim.kill(sim.spawn({ pid: 5, p: [0, 0, 9], weapon: 'sword' }), 'cut', -1, 0);
  lay(sim, sim.items[0], d / 2 + x, 0);
  b.empty = sim.time;
};
const show = (r) => {
  for (const e of r.log) if (['hit', 'back', 'injury', 'stoop', 'swing', 'block', 'clash'].includes(e.k)) {
    const { t, k, p, d, n, ...rest } = e;
    if (rest.i !== undefined) rest.part = names[rest.i];
    console.log('  ', t.toFixed(2), k, JSON.stringify(rest));
  }
  console.log('   blood', r.a.blood.toFixed(1), r.b.blood.toFixed(1));
};
for (const w of (process.argv[2] || 'sword').split(',')) for (const at of (process.argv[3] || '0.24').split(',')) for (const B of [tap(0.1, BTN.GRAB), []]) {
  console.log(w, at, B.length ? 'bent' : 'upright');
  show(duel({ a: w, d: 1.8, secs: 1.4, setup: dropped(-0.7, 1.8), B, A: [[+at, attack('chest')]] }));
}
