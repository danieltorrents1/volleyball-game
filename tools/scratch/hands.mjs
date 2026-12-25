// node hands.mjs [weapons] [moves] [line]  how far is the second hand from the haft, and is it inside the body?
const G = '/home/user/volleyball-game/';
const { scene, MOVES_OF } = await import(G + 'tools/figure-scenes.js');
const { HAND, PART } = await import(G + 'shared/constants.js');
const { qRot } = await import(G + 'shared/math3.js');
const [ws = 'sword,axe,pike,bat', ms = '', line = ''] = process.argv.slice(2);
for (const w of ws.split(',')) {
  const rows = [];
  for (const m of ms ? ms.split(',') : MOVES_OF(w)) {
    if (m === 'throw') continue;
    const s = scene(w, m);
    const f = s.f || s.sim.fighters[0];
    let n = 0, bad = 0, max = 0, inside = 0, at = 0, tl = [];
    for (let t = 0; t < (s.to || 0.9); t += 1 / 60) {
      s.step();
      if (!f.weapon) break;
      const fore = f.parts[f.hand < 0 ? PART.FORE_R : PART.FORE_L];
      const p = fore.point(HAND, [0, 0, 0]);
      const z = qRot(f.wq, [0, 0, 1]);
      const d = [p[0] - f.wp[0], p[1] - f.wp[1], p[2] - f.wp[2]];
      const k = d[0] * z[0] + d[1] * z[1] + d[2] * z[2];
      const want = f.w.grip2 === null ? 0 : f.second;
      const gap = Math.hypot(d[0] - z[0] * want, d[1] - z[1] * want, d[2] - z[2] * want);
      const c = f.chest;
      const h = Math.hypot(p[0] - c.x, p[2] - c.z);
      const y = p[1] - c.y;
      const deep = y > -0.45 && y < 0.2 ? Math.max(0, 0.15 - h) : 0;
      n++; if (gap > 0.05) bad++; if (gap > max) { max = gap; at = t; }
      if (deep > 0) inside++;
      tl.push(`${t.toFixed(2)} ${(f.act?.kind || '-') + '/' + (f.act?.phase || '')} main ${f.slide.toFixed(2)} second ${f.second.toFixed(2)} gap ${gap.toFixed(3)} along ${k.toFixed(2)} from chest ${h.toFixed(2)} y ${y.toFixed(2)}`);
    }
    rows.push(`${m}: ${Math.round((bad / n) * 100)}%/${max.toFixed(2)}@${at.toFixed(2)}${inside ? ` IN ${inside}` : ''}`);
    if (line) console.log(tl.filter((_, i) => i % (process.env.EV || 3) === 0).join('\n'));
  }
  console.log(w.padEnd(9), rows.join('  '));
}
