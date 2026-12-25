const { duel } = await import('/home/user/volleyball-game/test/duel.js');
const { LIFE } = await import('/home/user/volleyball-game/shared/life.js');
const { WEAPONS } = await import('/home/user/volleyball-game/shared/weapons.js');
const r = duel({ a: 'kettle', b: 'sword', d: 1.3, secs: 4, mercy: LIFE.floor, setup: (sim, a, b) => sim.kill(b, 'cut', a.id, WEAPONS.sword.id), A: [1.4, 2.4].map((t) => [t, (o) => o.gestures.push({ kind: 'tap', ax: 0, ay: 0.2, yaw: o.yaw })]) });
for (const e of r.log) if (!['step', 'foot'].includes(e.k)) console.log(JSON.stringify({ ...e, t: +e.t.toFixed(2), p: e.p?.map((v) => +v.toFixed(2)) }).slice(0, 190));
