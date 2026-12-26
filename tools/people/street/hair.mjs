// Hair and beards. Everything is drawn close to the skin of a face (`surface` in face.mjs) and goes where the skin goes.
import { rnd, step, stirred } from './face.mjs';
import { relight } from './light.mjs';

const TAU = Math.PI * 2;

/** Strands: lighter and darker along the way hair falls. dir: 0 = down, 1 = round the head. */
export const strands = (light, { k = 0.5, dir = 0, n = 75 } = {}) => (p) => {
  const [a, b] = dir ? [p.v, p.u] : [p.u, p.v];
  const t = a * n + 0.5 * Math.sin(b * 40 + a * 20);
  const i = Math.floor(t);
  const f = t - i;
  return [light, k * (rnd(i, 3) * (1 - f) + rnd(i + 1, 3) * f) * (0.7 + 0.3 * Math.sin(b * 60 + rnd(i) * 6))];
};
/** The same as heights, for the light in the grooves. */
export const grooves = (n = 75, high = 0.0016) => (p) => high * Math.sin(p.u * n * TAU * 0.5 + 0.8 * Math.sin(p.v * 45));
/** Short curls. */
export const curls = (high = 0.003, n = 230) => (p) => high * Math.sin(p.u * n + 1.7 * Math.sin(p.v * n * 0.6)) * Math.sin(p.v * n + 1.7 * Math.sin(p.u * n * 0.55));

/**
 * Hair that lies on the skull, from the hairline to height `top` under a hat, or over the crown (top = null).
 *   front, nape  height of the hairline there      temple   the angle where it turns down      burns  how far the sideburns reach
 *   ear          how high it is cut out over the ear, null: not at all      open  true: nothing at the front between the temples
 *   lift         metres off the skin, or (a, y) => metres                   jag   points along the nape
 *   edge         the hairline itself, instead of all of these: [[angle, height], ...] from the front to the nape
 *   shade        false: there is skin at the back of the head, so nothing has to be closed there
 */
export function scalp(c, P, S, { front = 1.822, temple = 1.02, burns = 1.7, wide = 0.17, ear = 1.745, nape = 1.6, lift = 0.012, top = null, open = false, jag = 0, rows = 3, edge = null, shade = true, color = P.hair, light = '#54433a', ...o } = {}) {
  const off = typeof lift === 'function' ? lift : () => lift;
  const line = [[0, front], [temple * 0.5, front], [temple * 0.86, front - 0.005], [temple, front - 0.03], [temple + 0.09, burns + 0.02], [temple + 0.16, burns], [temple + 0.16 + wide, burns + 0.004]];
  if (ear) line.push([temple + 0.24 + wide, ear], [1.86, ear - 0.012], [2.02, nape + 0.05]);
  line.push([2.3, nape + 0.004], [2.72, nape + (jag ? jag * 0.8 : 0)], [Math.PI, nape - 0.004]);
  let half = edge || line.filter(([a]) => !open || a >= temple - 1e-6);
  if (open) half = [[temple - 0.02, half[0][1] + 0.012], ...half];
  const cols = open ? [...half, ...half.slice(0, -1).reverse().map(([a, y]) => [TAU - a, y])] : [...half.slice(1).reverse().map(([a, y]) => [-a, y]), ...half];
  if (!open) cols.shift(); // both ends of a closed sheet meet at the nape
  // Rows at even distances along the skull, up to the crown or to the edge of a hat.
  const crown = top ?? 1.8835;
  const climb = (a, y0, t) => {
    if (top) return y0 + (crown - y0) * t;
    const n = 40;
    const ys = Array.from({ length: n + 1 }, (_, i) => y0 + (crown - y0) * (1 - (1 - i / n) ** 2));
    const way = [0];
    for (let i = 1; i <= n; i++) { const [p, q] = [S.F.point(a, ys[i - 1]), S.F.point(a, ys[i])]; way.push(way[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); }
    let i = 1;
    while (i < n && way[i] < way[n] * t) i++;
    return ys[i - 1] + ((ys[i] - ys[i - 1]) * (way[n] * t - way[i - 1])) / (way[i] - way[i - 1] || 1);
  };
  const ts = [0, 0.012, ...Array.from({ length: rows }, (_, i) => (i + 1) / rows)];
  const list = ts.map((t, r) => cols.flatMap(([a, y]) => {
    const v = r === 0 ? y : r === 1 ? y + 0.007 : climb(a, y + 0.007, t);
    // Its edge goes well into the skin, or one would look in between them once both have few corners.
    // Hair of one's own lies clear of the skull below it, however few triangles both have left; under a hat there is no room for that.
    return S.F.point(a, v, r === 0 ? -0.011 : off(a > Math.PI ? TAU - a : Math.abs(a), v) + (open ? 0 : 0.0045));
  }));
  const from = c.pos.length / 3;
  c.grid(list, color, { closed: !open, name: 'hair', care: open ? 1.5 : 1.8, fine: 0.9, gloss: 0.25, fold: grooves(), paint: strands(light), top: top ? null : 'round', ...o });
  relight(c, from, cols.length + (open ? 0 : 1), { closed: !open, rows: ts.length });
  if (!shade) return;
  // The face ends behind the ears and the hair above the neck. This closes the gap between them, or one would look into the
  // head from behind: up the edge of the jaw, along the hairline, down on the other side.
  const i = half.findIndex(([a]) => a > 1.98);
  const [[a0, y0], [a1, y1]] = [half[i - 1], half[i]];
  const high = y0 + ((y1 - y0) * (1.95 - a0)) / (a1 - a0);
  const edgeOf = [0.002, 0.03, 0.06].map((d) => S.lo + d).filter((y) => y < high - 0.02).map((y) => [2.0, S.at(2.0, y)]);
  const back = [...edgeOf, ...[[1.95, high], ...half.slice(i)].map(([a, y]) => [a, S.F.point(a, y + 0.002, -0.002)])];
  const all = [...back, ...back.slice(0, -1).reverse().map(([a, [x, y, z]]) => [TAU - a, [-x, y, z]])];
  c.grid([all.flatMap(([a, p]) => [Math.sin(a) * 0.05, Math.min(p[1], 1.604), Math.cos(a) * 0.05 - 0.004]), all.flatMap(([, p]) => p)], { skin: [0.42, 0.3, 0.29] }, { name: 'nape', fine: 0.4, even: true, care: 3 });
}

/**
 * A full beard from ear to ear: a sheet that starts on the cheeks, passes under the lower lip and hangs from the chin.
 *   long    metres below the chin       thick   how far it stands off the skin       cheek   how high on the cheek it starts (0 to 1)
 *   point   0 = straight across, 1 = to a point
 */
export function beard(c, P, S, move, { long = 0.04, thick = 0.014, cheek = 0.5, point = 0.5, color = P.hair, light = '#54433a', seg = 14, from = 1.42, ...o } = {}) {
  const { mouth: M } = P;
  const cols = Array.from({ length: seg + 1 }, (_, i) => { const t = (i / seg) * 2 - 1; return Math.sign(t) * from * Math.abs(t) ** 1.12; });
  const rows = [[], [], [], [], [], []];
  for (const a of cols) {
    const t = Math.min(1, Math.abs(a) / from);
    // Its upper edge: below the lip, past the corner of the mouth, up the cheek to the ear.
    const wide = step(0.16, 0.42, Math.abs(a));
    const y = M.y - 0.0185 + wide * (0.024 + 0.03 * cheek * step(0.4, 1, Math.abs(a))) + 0.078 * step(0.75, 1, t);
    const front = 1 - step(0.25, 1, t);
    const p = S.at(a, y);
    const jaw = S.at(a, S.lo + 0.012);
    const l = Math.hypot(p[0], p[2]) || 1;
    const n = [p[0] / l, p[2] / l];
    const full = thick * (0.45 + 0.55 * front);
    const mid = S.at(a, y - (y - S.lo) * 0.42);
    const drop = long * (1 - point + point * front) * (0.25 + 0.75 * front);
    const out = (q, k, dy = 0) => [q[0] + n[0] * k, q[1] + dy, q[2] + n[1] * k];
    rows[5].push(...out(p, -0.003));
    rows[4].push(...out(S.at(a, y - 0.0055), full * 0.55));
    rows[3].push(...out(mid, full * 1.02));
    rows[2].push(...out(jaw, full * 1.0, -0.012 - drop * 0.3));
    rows[1].push(jaw[0] * (0.92 - 0.3 * point * front), jaw[1] - 0.012 - drop, jaw[2] * 0.9 + full * 0.4 * front);
    rows[0].push(jaw[0] * 0.66, jaw[1] + 0.004 - drop * 0.45, jaw[2] * 0.52);
  }
  const under = (p) => move(p, p[1] < M.y && Math.abs(p[0]) < M.w * 1.3 ? 1 : 0);
  stirred(c, under, () => { const first = c.pos.length / 3; c.grid(rows, color, { name: 'beard', fine: 1.1, care: 3, gloss: 0.2, fold: grooves(70, 0.0018), paint: strands(light), ...o }); relight(c, first, cols.length); });
}

/** A moustache of two halves. up: how far its ends are lifted. */
export function moustache(c, P, S, move, { wide = 0.05, thick = 0.0135, drop = 0.02, up = 0, y = P.mouth.y + 0.0235, color = P.hair, light = '#54433a', ...o } = {}) {
  stirred(c, (p) => move(p, -1), () => {
    for (const s of [-1, 1]) {
      const at = (t, r) => {
        const v = y - drop * t ** 1.7 + up * Math.max(0, t - 0.6) ** 2 * 6;
        const p = S.on(s * wide * t, v);
        return [p[0], p[1], p[2] + r * 0.62 + 0.002, r, r * 0.85];
      };
      c.sweep([at(0.0, thick * 0.74), at(0.3, thick), at(0.65, thick * 0.86), at(1, thick * 0.3)], color, { seg: 6, name: 'moustache', face: [0, 0, 1], fine: 1.1, care: 40, bare: true, paint: strands(light, { dir: 1, n: 130 }), ...o });
    }
  });
}

/** A plait that starts at the nape and comes forward over the left shoulder: lobes that lie over one another left and right. */
export function plait(c, bone, path, r, color, light, tie) {
  const n = path.length;
  c.on(bone, () => {
    for (let i = 0; i < n - 1; i++) {
      const [a, b] = [path[i], path[i + 1]];
      const k = r * (1 - 0.42 * (i / n));
      const s = i % 2 ? 1 : -1;
      const m = a.map((v, j) => (v + b[j]) / 2);
      c.sweep([[a[0] + s * k * 0.45, a[1] + k * 0.75, a[2] - k * 0.2, k * 0.42], [m[0] + s * k * 0.28, m[1] + k * 0.2, m[2] + k * 0.12, k * 0.95, k * 0.8], [b[0] - s * k * 0.5, b[1] - k * 0.1, b[2], k * 0.36]], color, { seg: 6, name: 'plait', fine: 0.8, gloss: 0.25, paint: strands(light, { n: 110 }), until: 2 });
    }
    const [x, y, z] = path[n - 1];
    const e = r * 0.5;
    c.sweep([[x, y + e * 0.6, z, e], [x, y - e * 0.5, z, e]], tie, { seg: 6, name: 'tie', fine: 0.5, until: 1 });
    c.sweep([[x, y - e * 0.4, z, e * 0.8], [x + 0.002, y - e * 2, z + 0.002, e * 1.15], [x + 0.004, y - e * 4.4, z, e * 0.25]], color, { seg: 6, name: 'plait', fine: 0.6 });
  });
}
