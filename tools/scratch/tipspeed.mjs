// Tip speed, tick by tick: node tipspeed.mjs <weapon> <line> <distance>
const G = process.env.GAME || '/home/user/volleyball-game/';
const { attack, duel, LINES } = await import(G + 'test/duel.js');
const [w, m, d] = [process.argv[2], process.argv[3], +process.argv[4]];
let last = null, n = 0;
const DT = 1 / 60;
const rows = [];
duel({ a: w, b: 'fists', d, secs: 1.3, setup: (sim, f, foe) => {
  const st = sim.step.bind(sim);
  sim.step = () => {
    st(); n++;
    const tip = [...f.tip1];
    const act = f.act;
    const hits = sim.events.filter((e) => e.k === 'hit').map((e) => `${e.part}:${e.dmg}`).join(' ');
    if (act && act.phase !== 'recover' && last) {
      const v = Math.hypot(tip[0] - last[0], tip[1] - last[1], tip[2] - last[2]) / DT;
      const c = foe.chest;
      const s = Math.sin(f.yaw), k = Math.cos(f.yaw);
      const dx = tip[0] - c.x, dz = tip[2] - c.z;
      rows.push(`${(n * DT).toFixed(2)} ${act.phase} u ${(act.u ?? 0).toFixed(2)} v ${v.toFixed(1)} tip to chest: ahead ${(dx * s + dz * k).toFixed(2)} right ${(-dx * k + dz * s).toFixed(2)} up ${(tip[1] - c.y).toFixed(2)} gap ${(Math.hypot(foe.pelvis.x - f.pelvis.x, foe.pelvis.z - f.pelvis.z)).toFixed(2)} twist ${f.spine.twist.toFixed(2)} ${act.force ? 'force ' + act.force.toFixed(2) : ''} ${hits}`);
    }
    last = tip;
  };
}, A: [[0, attack(m)]] });
console.log(rows.join('\n'));
