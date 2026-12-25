const G = '/home/user/volleyball-game/';
const { attack, block, dodge, duel, heavy, kick, press, release, tap, walk } = await import(G + 'test/duel.js');
const { BTN, PART } = await import(G + 'shared/constants.js');
const names = Object.fromEntries(Object.entries(PART).map(([k, v]) => [v, k]));
const show = (r, ks = ['hit', 'clash', 'parry', 'block', 'guard', 'back', 'injury', 'down', 'stoop', 'shot']) => {
  for (const e of r.log) if (ks.includes(e.k)) {
    const { t, k, p, d, n, ...rest } = e;
    if (rest.i !== undefined) rest.part = names[rest.i];
    console.log('  ', t.toFixed(2), k, JSON.stringify(rest));
  }
  console.log('   blood', r.a.blood.toFixed(1), r.b.blood.toFixed(1));
};
const which = process.argv[2];
if (which === 'bullet') show(duel({ a: 'pistol', d: 4, secs: 1.2, A: [[0.3, attack('chest')]], B: [[0.42, block()]] }));
if (which === 'open') show(duel({ a: 'pistol', d: 4, secs: 0.8, A: [[0.3, attack('chest')]] }));
if (which === 'clash') for (let s = 0.5; s < 1; s += 0.04) { const r = duel({ d: +(process.argv[3] || 1.9), A: heavy(0, 'neckR'), B: [[s, attack('neckL')]] }); const c = r.first('clash'); console.log(s.toFixed(2), 'clash', c?.t.toFixed(2), 'hits', r.log.filter((e) => e.k === 'hit').map((e) => `${e.t.toFixed(2)}:${e.f}`).join(' '), 'blood', r.a.blood.toFixed(0), r.b.blood.toFixed(0)); }
if (which === 'back') {
  const { Item } = await import(G + 'shared/sim.js').catch(() => ({}));
  const src = (await import('node:fs')).readFileSync(G + 'test/floor.test.js', 'utf8').split('\n').slice(0, 42).join('\n');
  console.log(src);
}
