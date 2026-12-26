// Ten minutes through the whole district, along every way there is, looking about like a person. node round.mjs [seed] [secs]
import { town, go, report } from './stroll.mjs';
const { WAYS } = await import('../../shared/town.js');
const { sweep } = await import('../../client/camera.js');
let seed = +(process.argv[2] || 7);
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const secs = +(process.argv[3] || 600);
const n = WAYS.nodes.length;
const next = WAYS.next ?? WAYS.links ?? WAYS.edges;
const near = Array.from({ length: n }, () => new Set());
if (Array.isArray(next[0]) && next.length === n) next.forEach((l, i) => l.forEach((e) => { const j = Array.isArray(e) ? e[0] : e; near[i].add(j); near[j].add(i); }));
else next.forEach(([a, b]) => { near[a].add(b); near[b].add(a); });
const left = new Set();
near.forEach((s, i) => s.forEach((j) => left.add(i < j ? `${i},${j}` : `${j},${i}`)));
const all = left.size;
const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
const toNew = (at) => { // the shortest way to an edge nobody has walked yet
  const was = new Map([[at, -1]]);
  const q = [at];
  while (q.length) {
    const i = q.shift();
    const fresh = [...near[i]].filter((j) => left.has(key(i, j)));
    if (fresh.length) { const path = [fresh[Math.floor(rnd() * fresh.length)]]; for (let k = i; k !== at; k = was.get(k)) path.unshift(k); return path; }
    for (const j of near[i]) if (!was.has(j)) { was.set(j, i); q.push(j); }
  }
  return null;
};
const w = town();
for (let i = 0; i < 40; i++) w.frame(1 / 60, {});
let at = WAYS.names.indexOf('e2');
w.body().place([WAYS.nodes[at][0], 0.15, WAYS.nodes[at][1]], 0);
for (let i = 0; i < 20; i++) w.frame(1 / 60, {});
w.log.length = 0;
const lost = [];
while (left.size && w.log.length < secs * 60) {
  const path = toNew(at);
  if (!path) break;
  for (const j of path) {
    const r = rnd();
    const o = r < 0.6 ? {} : r < 0.75 ? { side: (rnd() - 0.5) * 2.6 } : r < 0.9 ? { look: rnd() < 0.5 ? 0.35 : -0.7 } : { pace: 0.45 };
    const ok = go(w, WAYS.nodes[j], { most: 12, ...o });
    left.delete(key(at, j));
    if (!ok) { lost.push(`${WAYS.names[at]}>${WAYS.names[j]}@${w.me()?.pos.slice(6, 9).map((v) => +v.toFixed(1))}`); w.body().place([WAYS.nodes[j][0], 0.15, WAYS.nodes[j][1]], 0); for (let i = 0; i < 30; i++) w.frame(1 / 60, {}); w.log[w.log.length - 1].cuts = -1; }
    at = j;
    if (rnd() < 0.12) { const yaw = w.camera.gaze.yaw + Math.PI * (rnd() < 0.5 ? 1 : -1) * 0.9; for (let i = 0; i < 40; i++) w.frame(1 / 60, (m, cam) => ({ look: [Math.max(-0.12, Math.min(0.12, (yaw - cam.gaze.yaw) * 0.2)), 0] })); }
    if (w.log.length >= secs * 60) break;
  }
}
const r = report(w.log);
const { top, ...rest } = r;
console.log(`${(w.log.length / 3600).toFixed(1)} min, ${all - left.size} of ${all} ways walked, fights ${w.log.filter((l) => l.fighting).length}, ${(w.cost / w.log.length).toFixed(3)} ms a frame`, JSON.stringify(rest));
console.log('lost', lost.join(' ') || 'none');
console.log('  ' + top.join('\n  '));
// Where one's own head is big for longer than half a second, or gone.
let run = null;
const runs = [];
for (const l of w.log) {
  if (!l.me) continue;
  const far = Math.hypot(l.p[0] - l.head[0], l.p[1] - l.head[1], l.p[2] - l.head[2]);
  const tall = 0.5 / far / (2 * Math.tan((l.fov * Math.PI) / 360));
  if (tall > 0.4) { run ??= { n: 0, tall: 0, l }; run.n++; if (tall > run.tall) { run.tall = tall; run.l = l; } } else if (run) { if (run.n > 30) runs.push(run); run = null; }
}
runs.sort((a, b) => b.n - a.n);
console.log(`head over 40 % of the height: ${((100 * runs.reduce((s, q) => s + q.n, 0)) / w.log.length).toFixed(1)} % of the time in ${runs.length} places`);
for (const q of runs.slice(0, 8)) console.log(`   ${(q.n / 60).toFixed(1)} s, up to ${(100 * q.tall).toFixed(0)} % at ${q.l.me.map((v) => v.toFixed(1))} yaw ${q.l.yaw.toFixed(2)}`);
