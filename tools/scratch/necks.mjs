// A heavy blow at the neck, from both sides, over distance: node necks.mjs <weapons> <enemy's weapon>
const G = process.env.GAME || '/home/user/volleyball-game/';
const { duel, heavy } = await import(`${G}test/duel.js`);
const [ws = 'sword', b = 'sword'] = process.argv.slice(2);
console.log(' '.repeat(14) + [0.9, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.3].map((d) => d.toFixed(1).padEnd(10)).join(''));
for (const a of ws.split(',')) for (const line of ['neckR', 'neckL', 'chop']) {
  const row = [];
  for (const d of [0.9, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.3]) {
    let force = 0;
    const r = duel({ a, b, d, secs: 1.9, A: heavy(0.1, line), setup: (sim, f) => { const st = sim.step.bind(sim); sim.step = () => { st(); if (f.act) force = Math.max(force, f.act.force || 0); }; } });
    const n = r.log.find((e) => e.k === 'hit' && e.f === r.b.id && (e.neck || e.part === 0));
    const off = r.log.some((e) => e.k === 'sever' && e.part === 0);
    row.push(`${n ? n.dmg : '-'}${off ? 'OFF' : ''}/${force.toFixed(2)}`.padEnd(10));
  }
  console.log(`${a} ${line}`.padEnd(14) + row.join(''));
}
