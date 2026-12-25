const G = '/home/user/volleyball-game/';
const { attack, block, dodge, duel, heavy, kick, press, release, tap, walk } = await import(G + 'test/duel.js');
const { BTN, PART } = await import(G + 'shared/constants.js');
const show = (r, n = 14) => console.log(r.log.filter((e) => !['step', 'heave', 'swing'].includes(e.k)).slice(0, n).map((e) => `${e.t.toFixed(2)} ${e.k} f${e.f} ${e.by !== undefined ? 'by' + e.by : ''} ${e.i !== undefined ? 'part ' + e.i : ''} ${e.d ? 'dmg ' + (+e.d).toFixed?.(1) : ''} ${e.v ? 'v' + (+e.v).toFixed?.(1) : ''}`).join(' | '), '| blood', r.a.blood.toFixed(1), r.b.blood.toFixed(1));
const which = process.argv[2];
if (which === 'kick') {
  const hit = duel({ d: 2.3, A: kick(0.3) }); show(hit);
  const t = hit.first('hit').t;
  for (const e of [0.2, 0.26, 0.32, 0.38]) { console.log('dodge', e); show(duel({ d: 2.3, A: kick(0.3), B: dodge(t - e, 0, 1) })); show(duel({ d: 2.3, A: kick(0.3), B: dodge(t - e, 0, -1) })); }
}
if (which === 'clash') for (const d of [1.7, 1.8, 1.9, 2.0, 2.1]) {
  console.log('even', d); show(duel({ d, A: [[0, attack('neckR')]], B: [[0, attack('neckR')]] }));
  console.log('uneven', d); show(duel({ d, A: heavy(0, 'neckR'), B: [[0.78, attack('neckL')]] }));
}
if (which === 'bullet') for (const t of [0.36, 0.38, 0.4, 0.42, 0.44, 0.46]) { console.log(t); show(duel({ a: 'pistol', d: 4, secs: 1.2, A: [[0.3, attack('chest')]], B: [[t, block()]] })); }
if (which === 'back') {
  const lay = (sim, it, x, z, y = 0.06) => { const b = it.body; b.setPose([x, y, z], [0, 0, 0, 1]); };
  const src = await import('node:fs');
  console.log(src.readFileSync(G + 'test/floor.test.js', 'utf8').split('\n').slice(0, 45).join('\n'));
}
