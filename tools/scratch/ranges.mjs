// How hard does every weapon hit at every distance? node ranges.mjs [weapons] [moves]
const G = process.env.GAME || '/home/user/volleyball-game/';
const { attack, duel, heavy } = await import(G + 'test/duel.js');
const { WEAPON_LIST } = await import(G + 'shared/weapons.js');
const keys = process.argv[2] ? process.argv[2].split(',') : WEAPON_LIST.map((w) => w.key);
const moves = (process.argv[3] || 'cut,back,chop,legs,stab').split(',');
const line = { cut: 'neckR', back: 'neckL', chop: 'chop', legs: 'legs', stab: 'chest', head: 'head' };
const D = []; for (let d = 0.6; d < 3.01; d += 0.15) D.push(+d.toFixed(2));
console.log('            ' + D.map((d) => d.toFixed(2).padStart(9)).join(''));
for (const a of keys) for (const m of moves) {
  const row = [];
  for (const d of D) {
    let seen = null;
    const big = m.startsWith('H');
    const g = line[big ? m.slice(1).toLowerCase() : m];
    const r = duel({ a, b: 'fists', d, secs: big ? 1.9 : 1.3, setup: (sim, f) => { const st = sim.step.bind(sim); sim.step = () => { st(); if (f.act && (f.act.kind === 'slash' || f.act.kind === 'stab')) seen = f.act; }; }, A: big ? heavy(0, g) : [[0, attack(g)]] });
    const hit = r.first('hit');
    const lost = 100 - (r.b.alive ? r.b.blood : 0);
    row.push((hit ? `${seen ? seen.force.toFixed(2) : '?'}/${r.b.alive ? lost.toFixed(0) : 'XX'}` : '-').padStart(9));
  }
  console.log((a + ' ' + m).padEnd(12) + row.join(''));
}
