// Which part does a blow meet that is aimed at something? node parts.mjs <weapon A> <weapon B> [lines]
import { duel, attack, LINES } from '/home/user/volleyball-game/test/duel.js';
const [a = 'sword', b = 'sword', want = ''] = process.argv.slice(2);
const names = ['head', 'chest', 'pelvis', 'arm R', 'fore R', 'arm L', 'fore L', 'thigh R', 'shin R', 'thigh L', 'shin L'];
const { PART } = await import('/home/user/volleyball-game/shared/constants.js').catch(() => ({}));
const back = {}; for (const [k, v] of Object.entries(PART || {})) back[v] = k.toLowerCase();
for (const line of want ? want.split(',') : Object.keys(LINES)) {
  const row = [];
  for (let d = 1; d <= 2.2; d += 0.2) {
    const r = duel({ a, b, d, secs: 1.4, A: [[0.1, attack(line)]] });
    const h = r.log.filter((e) => e.k === 'hit' && e.f === r.b.id).map((e) => `${back[e.part] ?? e.part}${e.neck ? '!' : ''}:${Math.round(e.dmg)}`);
    row.push((h.slice(0, 2).join(' ') || '-').padEnd(24));
  }
  console.log(line.padEnd(8), row.join(''));
}
