// How many blows at the arm until it is useless or off? node arms.mjs [weapons] [GAME=folder/]
const G = process.env.GAME || '/home/user/volleyball-game/';
const { duel, attack, heavy, LINES } = await import(`${G}test/duel.js`);
const weapons = (process.argv[2] || 'sword,axe,knife,bat,pike').split(',');
for (const a of weapons) {
  for (const [name, plan] of [['light x4', [0.1, 1.2, 2.3, 3.4].map((t) => [t, attack('arm')])], ['heavy x2', [...heavy(0.1, 'arm'), ...heavy(2.2, 'arm')]]]) {
    const row = [];
    for (const d of { pike: [1.5, 1.9, 2.3] }[a] || [1.1, 1.4, 1.7]) {
      const r = duel({ a, b: 'sword', d, secs: 4.6, A: plan });
      const ev = r.log.filter((e) => (e.k === 'hit' || e.k === 'injury' || e.k === 'sever' || e.k === 'off' || e.k === 'drop') && e.f === r.b.id).map((e) => (e.k === 'hit' ? `h${e.part}:${Math.round(e.dmg)}` : `${e.k}${e.w !== undefined ? e.w : ''}${e.part !== undefined ? '/' + e.part : ''}`));
      row.push(`${d}m ${ev.join(' ')} | blood ${r.b.blood.toFixed(0)} off ${r.b.off}`);
    }
    console.log(a, name, '\n   ' + row.join('\n   '));
  }
}
