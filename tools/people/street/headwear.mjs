// Everything on a head, by the keys of shared/wear.js. It is drawn on a head as large as any, so it fits all of them, and
// faces show through its holes. What lies on a mouth or a jaw moves with it: these are drawn once per mood, as faces are.
import { Form } from './cloth.mjs';
import { feelings, grown, natural, rnd, step, stirred } from './face.mjs';
import { COMMON, only, patka } from './folk.mjs';
import { beanie, bucket, cap, checked, flatcap, koofiyad, kufi, rolled, turban } from './hats.mjs';
import { bally, drape, hijab, lining, ribs, rim, sheet, snood } from './hoods.mjs';
import { relight } from './light.mjs';
import { helmet, pigeon } from './masks.mjs';
import { rollers } from './trinkets.mjs';
import { stones } from './tops.mjs';

const { P, S } = COMMON;
const TAU = Math.PI * 2;
/** Draws on the head as it is before it is made larger. */
const on = (fn) => (c, m) => c.on('head', () => grown(c, () => fn(c, m, feelings(P, m))));

/** Three holes, each with an edge that is sewn round. The points of the sheet next to a hole move on to its edge. */
function three(c, m, move) {
  const M = P.mouth;
  const holes = [[-0.055, 1.73, 0.047, 0.04], [0.055, 1.73, 0.047, 0.04], [0, M.y - 0.001, 0.055, 0.023]];
  const W = new Form([[1.43, 0.088, 0.084, 0.092], [1.475, 0.082, 0.081, 0.088], [1.512, 0.085, 0.089, 0.09, 2.1, 0.001], [1.54, 0.1, 0.112, 0.1, 2.15, 0.006], [1.562, 0.117, 0.133, 0.11, 2.3, 0.01], [1.592, 0.142, 0.151, 0.124, 2.45, 0.012], ...P.skull.filter((r) => r[0] > 1.61).map(([y, w, f, b, n, z]) => [y, w + 0.015, f + 0.0145, b + 0.015, n, z]), [1.901, 0.012, 0.012, 0.014, 2, 0.01]].sort((a, b) => a[0] - b[0]), { steps: 3 });
  const at = (x, y) => { const q = W.point(W.angle(x, y), y); q[2] += 0.02 * Math.exp(-((Math.hypot(x / 1.25, y - 1.672) / 0.024) ** 2)); return q; };
  const near = (x, y) => holes.reduce((best, [hx, hy, w, h]) => { const d = Math.hypot((x - hx) / w, (y - hy) / h); return d < best[0] ? [d, hx, hy] : best; }, [9]);
  // The front as a flat grid of squares, bent on to the wool.
  const xs = Array.from({ length: 25 }, (_, i) => -0.138 + (i / 24) * 0.276);
  const ys = Array.from({ length: 25 }, (_, i) => 1.567 + (i / 24) * 0.236);
  const put = ys.map((y) => xs.map((x, i) => {
    const [d, hx, hy] = near(x, y);
    const k = i > 0 && i < 24 && d > 0.55 && d < 1.34 ? 1 / d : 1;
    return [hx === undefined ? x : hx + (x - hx) * k, hy === undefined ? y : hy + (y - hy) * k, near(x, y)[0]];
  }));
  const thread = (p) => 0.0011 * Math.sin(p.v * 620) + 0.0007 * Math.sin(p.u * 330);
  c.on(drape(1.475, 1.56), () => stirred(c, move, () => {
    const from = c.pos.length / 3;
    c.grid(put.map((row) => row.flatMap(([x, y]) => at(x, y))), 'mainMid', { to: 'main', name: 'wool', fine: 1.1, care: 2.4, fold: thread, skip: (r, i) => [put[r][i], put[r][i + 1], put[r + 1][i], put[r + 1][i + 1]].every((q) => near(q[0], q[1])[0] < 1.02) });
    relight(c, from, 25);
    // The rest of it: round the back, over the crown and down into the collar, on the same edge.
    const side = (y) => Math.abs(W.angle(0.136, y));
    const o = { to: 'main', name: 'wool', fine: 0.8, care: 1.4, fold: thread };
    const back = [1.43, 1.475, 1.515, 1.545, 1.566, 1.584]; // the last row lies inside the upper part, or one sees through between the two
    c.grid(back.map((y) => Array.from({ length: 21 }, (_, i) => W.point((i / 20) * TAU, y, y > 1.57 ? -0.004 : 0)).flat()), 'mainMid', { ...o });
    c.grid(ys.filter((_, i) => i % 3 === 0).map((y) => Array.from({ length: 15 }, (_, i) => W.point(side(y) + (i / 14) * (TAU - 2 * side(y)), y)).flat()), 'mainMid', { ...o });
    c.loft({ rings: [[1.802, ...W.at(1.802).slice(1)], ...W.rings.filter((r) => r[0] > 1.81)] }, 'mainMid', { ...o, seg: 20, base: null, top: 'round' });
    for (const [hx, hy, w, h] of holes) c.sweep(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [...at(hx + Math.sin(a) * w, hy + Math.cos(a) * h), 0.0095, 0.0088]; }), 'mainLo', { to: 'mainMid', seg: 5, base: null, top: null, name: 'rim', care: 3, fine: 0.9, fold: (p) => 0.0016 * Math.sin(p.v * 330) });
  }));
}

/** Nan knitted this: thick wool round the whole face, a bobble on top, two bands of another colour. */
const BONNET = new Form([[1.45, 0.1, 0.098, 0.106, 2.1, -0.002], [1.49, 0.104, 0.108, 0.112, 2.1, 0], [1.535, 0.128, 0.134, 0.13, 2.15, 0.004], [1.575, 0.158, 0.157, 0.156, 2.2, 0.006], [1.64, 0.18, 0.17, 0.182, 2.2, 0.006], [1.72, 0.189, 0.176, 0.2, 2.15, 0.004], [1.8, 0.185, 0.175, 0.199, 2.1, 0.002], [1.87, 0.162, 0.157, 0.177, 2.1, -0.002], [1.92, 0.122, 0.12, 0.134, 2, -0.006], [1.95, 0.074, 0.072, 0.08, 2, -0.01], [1.962, 0.03, 0.03, 0.03, 2, -0.012]], { steps: 2 });
function bonnet(c, m, move) {
  const at = (a, y) => BONNET.point(a, y);
  const knit = (p) => { const q = natural(p); const a = Math.atan2(q[0], q[2]); return 0.0034 * Math.cos(a * 34) + 0.0012 * Math.sin(p.v * 430); };
  const bands = (p) => { const y = natural(p)[1]; const z = natural(p)[2]; if (y < 1.835 && z > 0) return null; if (Math.abs(y - 1.862) < 0.011 || Math.abs(y - 1.892) < 0.0055) return 'print'; return null; };
  const jaw = (p) => (p[1] < 1.6 && p[2] > 0 ? move(p) : p);
  c.on(drape(1.47, 1.565), () => stirred(c, jaw, () => {
    const edge = sheet(c, at, [1.45, 1.49, 1.53, 1.85, 1.885, 1.92, 1.95], { y: 1.695, h: 0.132, w: 0.82, n: 2.2 }, 'mainMid', { to: 'main', name: 'bonnet', seg: 17, fold: knit, paint: bands, fine: 1, care: 1.4 });
    rim(c, at, edge, 0.0205, 'mainMid', { to: 'mainHi', thick: 0.018, n: 20, seg: 6, care: 2.6, fine: 0.9, fold: (p) => 0.0028 * Math.sin(p.v * 210) });
    lining(c, S, at, edge, 'mainLo', { n: 20 });
  }));
  c.orb([0, 1.995, -0.014], [0.057, 0.052, 0.057], 'mainSoft', { to: 'mainHi', seg: 12, name: 'bobble', care: 1.6, fine: 1, fold: (p) => 0.0065 * Math.sin(p.u * 110 + 2 * Math.sin(p.v * 60)) * Math.sin(p.v * 120 + 2 * Math.sin(p.u * 50)), paint: (p) => (rnd(Math.floor(p.u * 90), Math.floor(p.v * 90)) > 0.72 ? 'print' : null) });
}

export const HEADWEAR = {
  // Eyes only. Or a hat, and everybody knows that it is not one.
  bally: on((c, m, move) => { only(c, 'hat=bally', () => bally(c, P, S, move, m)); only(c, 'hat=roll', () => rolled(c)); }),
  three: on(three),
  // Smooth as a second skin, one slit from temple to temple.
  thin: on((c, m, move) => bally(c, P, S, move, m, { hole: { y: 1.735, h: 0.05, w: 1.06, n: 3 }, edge: 0.0062, gloss: 0.42, fold: (p) => 0.0016 * Math.sin(p.v * 95 + 1.4 * Math.sin(p.u * 11)) * step(1.6, 1.52, natural(p)[1]), paint: (p) => { const [x, y, z] = natural(p); const a = Math.atan2(x, z); return Math.abs(Math.abs(a) - 1.5 - (1.7 - y) * 0.5) < 0.012 && y < 1.86 ? ['mainLo', 0.6] : null; } })),
  open: on(bonnet),
  // Four thousand stones, stuck on by hand.
  stones: on((c, m, move) => bally(c, P, S, move, m, { hole: { y: 1.737, h: 0.074, w: 0.9, n: 2.7 }, gloss: 0.97, fine: 1.8, fold: (p) => 0.0015 * Math.sin(p.u * 520) * Math.sin(p.v * 520), paint: (p) => { const [i, j] = [Math.floor(p.u * 165), Math.floor(p.v * 165)]; const r = rnd(i, j); return r > 0.9 ? 'white' : r > 0.62 ? 'mainHi' : r > 0.4 ? null : r > 0.16 ? 'mainMid' : ['mainLo', 0.9]; } })),
  beanie: on((c) => beanie(c)),
  cap: on((c) => cap(c)),
  check: on((c) => checked(c)),
  flatcap: on((c) => flatcap(c)),
  rollers: on((c) => rollers(c)),
  bucket: on((c) => bucket(c)),
  helmet: on((c) => helmet(c, S)),
  pigeon: on((c, m) => pigeon(c, m)),
  turban: on((c) => turban(c)),
  patka: on((c) => patka(c, P, S)),
  kufi: on((c) => kufi(c)),
  koofiyad: on((c) => koofiyad(c)),
  // The ends go into the coat; over a low collar they fall on the shoulders.
  hijab: on((c, m, move) => hijab(c, S, move, (fn) => only(c, 'collar=low hood=down', fn))),
};
export { ribs, snood, stones };
