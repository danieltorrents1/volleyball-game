// What does a line across somebody mark, and what does the blow do there? node marks.mjs <weapon A> <weapon B> <heavy 0|1> [d]
const G = process.env.GAME || '/home/user/volleyball-game/';
const { duel, LINES } = await import(`${G}test/duel.js`);
const { BTN } = await import(`${G}shared/constants.js`);
const [a = 'sword', b = 'sword', hv = '0', d = '1.5'] = process.argv.slice(2);
const N = ['head', 'chest', 'pelv', 'armR', 'foreR', 'armL', 'foreL', 'thR', 'shR', 'thL', 'shL', 'neck'];
for (const [from, to, name] of [[-0.55, 0.1, 'from their weapon side'], [0.55, -0.1, 'from their other side']]) {
  console.log(a, 'at', b, name, +hv ? 'heavy' : 'light');
  for (let y = 0.45; y >= -0.31; y -= 0.075) {
    const line = { kind: 'slash', ax: from, ay: y, bx: to, by: y };
    let seen = null;
    const A = +hv ? [[0.1, (o) => { o.buttons |= BTN.HOLD; o.ax = from; o.ay = y; }], [0.75, (o) => { o.buttons &= ~BTN.HOLD; }], [0.75, (o) => o.gestures.push({ ...line, yaw: o.yaw })]] : [[0.1, (o) => o.gestures.push({ ...line, yaw: o.yaw })]];
    const r = duel({ a, b, d: +d, secs: 1.9, A, setup: (sim, f) => { const st = sim.step.bind(sim); sim.step = () => { st(); if (f.act && f.act.kind === 'slash' && !seen) seen = [f.act.aimed, f.act.marks]; }; } });
    const marks = seen ? N.filter((_, i) => seen[1] & (1 << i)).join('+') : '?';
    const ev = r.log.filter((e) => (e.k === 'hit' || e.k === 'injury' || e.k === 'sever') && e.f === r.b.id).map((e) => (e.k === 'hit' ? `${N[e.neck ? 11 : e.part]}:${e.dmg}` : e.k + (e.k === 'sever' ? ':' + N[e.part] : '')));
    console.log(`  y ${y.toFixed(2).padStart(5)} aimed ${(N[seen?.[0]] || '-').padEnd(6)} marks ${marks.padEnd(24)} ${ev.join(' ')}  blood ${r.b.blood.toFixed(0)}`);
  }
}
