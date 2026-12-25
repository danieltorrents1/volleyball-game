// Does a blow at somebody beaten on the floor finish them? node finish.mjs [weapons] [distances]
// The winner stands d metres away, a real way: they were beaten by a heavy cut, then the winner walks to that distance and strikes.
const G = process.env.GAME || '/home/user/volleyball-game/';
const { duel, LINES } = await import(`${G}test/duel.js`);
const { LIFE } = await import(`${G}shared/life.js`);
const { WEAPONS } = await import(`${G}shared/weapons.js`);
const all = (process.argv[2] || Object.keys(WEAPONS).filter((k) => WEAPONS[k].kind !== 'gun' && WEAPONS[k].kind !== 'bomb').join()).split(',');
const ds = (process.argv[3] || '0.8,1.0,1.2,1.4').split(',').map(Number);
const blows = { stab: (o) => o.gestures.push({ kind: 'tap', ax: 0, ay: 0.2, yaw: o.yaw }), slash: (o) => o.gestures.push({ kind: 'slash', ax: 0.45, ay: 0.3, bx: -0.45, by: 0.1, yaw: o.yaw }), chop: (o) => o.gestures.push({ kind: 'slash', ax: 0, ay: 0.95, bx: 0, by: 0, yaw: o.yaw }) };
for (const w of all) {
  const row = [];
  for (const [name, blow] of Object.entries(blows)) for (const d of ds) {
    let done = '-', n = 0;
    const r = duel({ a: w, b: 'sword', d: 1.5, secs: 5.4, mercy: LIFE.floor, setup: (sim, a, b) => {
      sim.kill(b, 'cut', a.id, WEAPONS.sword.id);
      const st = sim.step.bind(sim); let t = 0, next = 1.2;
      sim.step = () => {
        t += 1 / 60;
        const o = a.input;
        const m = b.floor > 0 ? b.chest : b.pelvis;
        const dx = m.x - a.pelvis.x, dz = m.z - a.pelvis.z, gap = Math.hypot(dx, dz);
        o.yaw = Math.atan2(dx, dz); o.target = b.id;
        const k = t < 1.1 ? Math.max(-1, Math.min(1, (gap - d) * 3)) : 0;
        o.mx = (dx / gap) * k; o.mz = (dz / gap) * k;
        if (t > next && b.floor > 0 && b.alive && !a.act && n < 3) { blow(o); n++; next = t + 0.3; }
        st();
        if (!b.alive && done === '-') done = String(n);
      };
    } });
    row.push(done);
  }
  const k = ds.length;
  console.log(w.padEnd(9), Object.keys(blows).map((b, i) => `${b} ${row.slice(i * k, i * k + k).join(' ')}`).join('   '));
}
