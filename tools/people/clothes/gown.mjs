// Long and loose: kurta, thobe, kameez, macawiis. A tube from the neck (or the waist) to its hem, cut wider than the body, slit at the sides, hung over hips and legs
// so that its folds start where the body carries it: at the chest, the shoulder blades and the seat.
import { bake, clamp, drape, line, mirror, mix, noise, step } from './cloth.mjs';
import { falling, measures, TURN } from './fit.mjs';
import { collar, hangSleeve, skirtWeights, sleeve, smooth, trunk, trunkHides } from './cut.mjs';
import { stitch } from './marks.mjs';

/** Embroidery: a vine with leaves and buds along s (metres), y = 0..1 across the band. How much of it is thread. */
export function vine(s, y, size = 0.034) {
  const p = s / size * Math.PI, c = 0.5 + 0.24 * Math.sin(p), stem = line(y - c, 0.05, 0.03), k = ((p / Math.PI) % 1 + 1) % 1, half = Math.floor(p / Math.PI) & 1, x = (k - 0.5) * 2, o = half ? 0.74 : 0.26;
  const leaf = 1 - step(0.75, 1, Math.hypot(x / 0.62, (y - o - 0.1 * x) / 0.17)), bud = 1 - step(0.7, 1, Math.hypot((Math.abs(x) - 0.82) / 0.16, (y - (half ? 0.3 : 0.7)) / 0.12));
  return Math.max(stem, leaf * (0.75 + 0.25 * Math.sin(x * 14)), bud);
}
/** A band of embroidery between two cords. */
const band = (s, y) => (y < 0 || y > 1 ? 0 : Math.max(line(y - 0.07, 0.04, 0.02), line(y - 0.93, 0.04, 0.02), y > 0.14 && y < 0.86 ? vine(s, (y - 0.14) / 0.72) : 0));
/** Small flowers all over, in a brick pattern; x, y in metres. */
export function sprigs(x, y, size = 0.03) {
  const r = Math.floor(y / size), X = x / size + (r & 1) * 0.5, a = (X - Math.floor(X) - 0.5) * 2, b = (y / size - r - 0.5) * 2, d = Math.hypot(a, b), w = Math.atan2(b, a);
  return Math.max(1 - step(0.24, 0.3, d * (1 - 0.35 * Math.abs(Math.sin(w * 2.5)))), 1 - step(0.08, 0.12, Math.hypot(Math.abs(a) - 0.75, Math.abs(b) - 0.75)));
}

/**
 * `hem`: height of the lower edge, `slit`: height up to which the sides are open (null = closed), `style`: 'kurta' | 'thobe' | 'kameez', `under`: metres of clothes below,
 * `sleeves`: false when something over it hides them. `color` null = player's colour. `thread`: colour of embroidery and print.
 */
export function gown(body, { m = smooth(measures(body)), hem = 0.47, slit = 0.8, style = 'kurta', color = null, thread = [0.86, 0.74, 0.45], under = 0.014, wide = 1.15, flare = 0.035, sleeves = true, neck = 0.03, seed = 7, px = [512, 512] } = {}) {
  const N = 96, out = [], V = [24, 71], fall = falling(m.skirt); m = { ...m, skirt: fall };
  const s = trunk(m, { top: 1.508, hem, nu: N, nv: 130, tube: m.skirt, ease: (y) => 0.007 + under * step(1.1, 0.95, y) + 0.006 * step(1.4, 1.25, y) + flare * step(1.0, hem, y) });
  const { yOf, wOf } = s, split = slit === null ? -1 : slit;
  drape(s, {
    wide: (u, v) => 1 + (wide - 1) * step(1.4, 1.15, yOf(v)) + 0.05 * step(0.9, 0.5, yOf(v)), pinned: (u, v) => yOf(v) > 1.4, cut: (i, v) => V.includes(i) && yOf(v) < split,
    collide(p, k, u, v) { let hit = m.skirt.collide(p, 0.005 + under * step(1.1, 0.95, p[1]), 0.12); const low = yOf(v) - 0.045; if (p[1] < low) { p[1] = low; hit = true; } return hit; }, seed, stir: 0.005, gravity: 0.00007, inner: 14, steps: 170,
  }).refine();
  const M = 192, front = Array.from({ length: 21 }, (_, i) => 50 + 92 * i / 20), side = (a, b) => Array.from({ length: 11 }, (_, i) => a + (b - a) * i / 10);
  const cols = [...side(0, 48), ...front, ...side(144, 192)].map((i) => i / M), tint = !color;
  const cloth = (q, S, T) => {
    q.tint = tint ? 1 : 0; if (color) for (let c = 0; c < 3; c++) q.color[c] = color[c]; q.rough = 0.9; q.h += noise(S * 520, T * 900, 2) * 0.00007 + noise(S * 180, T * 60, 6) * 0.00016;
  };
  const sew = (q, on, h = 0.0007) => { if (on <= 0) return; for (let c = 0; c < 3; c++) q.color[c] = mix(q.tint > 0 ? thread[c] : q.color[c], thread[c], on); q.tint *= 1 - on; q.h += h * on; q.rough = mix(q.rough, 0.55, on); };
  const g = bake(s, {
    slot: 'body', name: style, mesh: [0, 26], cols, cut: (i, v) => slit !== null && (i === 10 || i === 31) && yOf(v) < split + 0.004, px, shade: 1.3, lip: 0.006, lipLong: 0.1,
    skin(q, u, v, S, T) {
      const y = yOf(v), w = wOf(u, y), x = w * mix(0.12, 0.16, step(1.4, 1.1, y)), end = (v < 1 ? (y - hem) : 0); cloth(q, S, T);
      const sideways = Math.abs(Math.abs(w) - Math.PI / 2) * 0.15; if (slit !== null && y < split + 0.01) { q.h += 0.0005 * step(0.013, 0.011, sideways); q.shade *= 1 - 0.18 * line(sideways - 0.012, 0.0016); }
      if (style === 'thobe') {
        const open = 1.13; if (y > open) { const d = Math.abs(x - 0.006); q.h += 0.0006 * step(0.017, 0.0155, d); q.shade *= 1 - 0.16 * line(d - 0.0165, 0.0016); if (Math.abs(d) < 0.02) q.h += 0.0002 * stitch(d - 0.013, T); const b = ((y - 1.16) / 0.085) % 1, D = Math.hypot(x - 0.006, (b - 0.5) * 0.085); if (y > 1.16) { q.h += 0.0014 * (1 - step(0.0042, 0.0056, D)); q.shade *= 1 - 0.22 * line(D - 0.0056, 0.0012); } }
        const px0 = x - 0.075, py = y - 1.3; if (Math.abs(px0) < 0.052 && Math.abs(py) < 0.06) { const e = Math.min(0.052 - Math.abs(px0), 0.06 - Math.abs(py)); q.h += 0.0008 * step(0, 0.0015, e); q.shade *= 1 - 0.13 * line(e, 0.0018); }
        q.shade *= 1 - 0.1 * line(end - 0.022, 0.0016);
      } else {
        const wideBand = style === 'kameez' ? 0.075 : 0.03; sew(q, band(S, end / wideBand), 0.0007);
        if (style === 'kameez') { if (end > wideBand + 0.012 && y < 1.43) sew(q, sprigs(S, T, 0.034) * 0.7, 0.0002); const d = Math.hypot(x / 0.075, (y - 1.505) / 0.135); sew(q, band(Math.atan2(x, 1.5 - y) * 0.09, (d - 1) / 0.28), 0.0007); if (slit !== null && y < split) sew(q, band(T, (sideways - 0.004) / 0.024), 0.0006); }
        else if (y > 1.17) { const d = Math.abs(x); sew(q, band(T, (d - 0.007) / 0.024), 0.0008); q.shade *= 1 - 0.3 * line(d - 0.0045, 0.0012); q.h += 0.0008 * step(0.033, 0.031, d); if (d < 0.0065) { const b = ((y - 1.18) / 0.05) % 1, D = Math.hypot(x, (b - 0.5) * 0.05); if (D < 0.0048) { q.h += 0.002 * Math.sqrt(1 - D / 0.0048); q.tint = 0; q.metal = 0.6; q.rough = 0.35; for (let c = 0; c < 3; c++) q.color[c] = thread[c]; } } }
        else if (y > 1.13) sew(q, band(S, (y - 1.14) / 0.03) * step(0.036, 0.034, Math.abs(x)));
      }
    },
  });
  g.weights = skirtWeights(g.positions); out.push(g);
  if (neck) {
    const c = collar(m, { low: 1.47, high: 1.49 + neck, ease: 0.006, lean: 0.001, foot: 0.008, drop: 0.016, nv: 24 });
    out.push(bake(c, { slot: 'body', name: `${style} collar`, mesh: [26, 4], px: [256, 32], lipTop: 0.003, lipDeep: 0.8, lip: 0, skin(q, u, v, S, T) { cloth(q, S, T); if (style !== 'thobe') sew(q, band(S, v * 1.1)); const d = c.wOf(u) * 0.075; q.shade *= 1 - 0.4 * line(d, 0.0014); q.h += 0.0003 * stitch(v * 0.03 - 0.003, S); } }));
  }
  if (sleeves) {
    const base = sleeve(m, { ease: (t) => 0.004 + 0.014 * step(0.05, 0.3, t), end: -0.004, nu: 60, nv: 100 }), { tOf } = base, end = tOf(1), h = hangSleeve(base, { wide: 1.1, long: 1.07, cuff: 0.012 });
    const a = bake(h, { slot: 'body', name: `${style} sleeve`, mesh: [14, 18], px: [192, 256], shade: 1.3, lip: 0.006, skin(q, u, v, S, T) { cloth(q, S, T); const e = end - tOf(v); if (style === 'thobe') { q.shade *= 1 - 0.14 * line(e - 0.055, 0.0018); q.h += 0.0004 * step(0.055, 0.053, e); } else { sew(q, band(S, e / 0.034)); if (style === 'kameez' && e > 0.045) sew(q, sprigs(S, T, 0.036) * 0.85, 0.0002); } } });
    out.push(a, mirror(a, `${style} sleeve right`));
  }
  const P = body.positions, hides = (v) => { const y = P[v * 3 + 1], r = body.region[v]; return trunkHides(body, hem - 0.1)(v) || (sleeves && /UpperArm|LowerArm/.test(r)) || (/UpperLeg/.test(r) && y > hem + 0.12); };
  for (const p of out) p.hides = hides; return out;
}

/** Macawiis: a checked wrap from the waist to the calf, folded over in front and rolled at the waist. */
export function wrap(body, { m = smooth(measures(body)), hem = 0.2, waist = 1.0, colors = [[0.42, 0.13, 0.1], [0.82, 0.76, 0.62], [0.1, 0.2, 0.24]], under = 0.004 } = {}) {
  m = { ...m, skirt: falling(m.skirt) };
  const s = trunk(m, { top: waist, hem, nu: 96, nv: 100, tube: m.skirt, ease: (y) => 0.01 + under + 0.022 * step(0.95, 0.4, y) }), { yOf, wOf } = s, over = (u) => { const w = (u - 0.5) * TURN; return step(-0.62, -0.5, w) * step(1.2, 0.9, w); };
  drape(s, { wide: (u, v) => 1 + 0.14 * step(0, 0.25, v), pinned: (u, v) => v < 0.04, collide(p, k, u, v) { let hit = m.skirt.collide(p, 0.007 + under + 0.004 * over(u), 0.1); const low = yOf(v) - 0.035; if (p[1] < low) { p[1] = low; hit = true; } return hit; }, seed: 12, stir: 0.005, gravity: 0.00007, inner: 14 }).refine();
  const g = bake(s, {
    slot: 'skirt', name: 'macawiis', mesh: [36, 18], px: [512, 384], shade: 1.35, lip: 0.006, lipLong: 0.08,
    skin(q, u, v, S, T) {
      const [a, b, c] = colors, x = ((S / 0.075) % 1 + 1) % 1, y = ((T / 0.075) % 1 + 1) % 1, bx = x < 0.42 ? 1 : 0, by = y < 0.42 ? 1 : 0, thinX = line(x - 0.71, 0.045, 0.01), thinY = line(y - 0.71, 0.045, 0.01), tw = 0.5 + 0.5 * Math.sin((S + T) * 2600);
      for (let k = 0; k < 3; k++) { let z = mix(b[k], a[k], (bx + by) * 0.5); z = mix(z, c[k], Math.max(thinX, thinY) * 0.75); q.color[k] = z * (0.93 + 0.09 * tw); } q.rough = 0.92; q.h += noise(S * 600, T * 600, 4) * 0.00008;
      const w = wOf(u, 0), e = w + 0.56 + 0.05 * Math.sin(T * 5); q.shade *= 1 - 0.38 * step(-0.05, 0, e) * step(0.02, 0, e) - 0.12 * step(-0.22, 0, e) * step(0.01, -0.01, e); q.h += 0.0012 * step(-0.01, 0.01, e); void clamp;
    },
  });
  g.weights = skirtWeights(g.positions, 0.93); const P = body.positions; g.hides = (v) => /UpperLeg|LowerTorso/.test(body.region[v]) && P[v * 3 + 1] < waist - 0.04; return [g];
}
