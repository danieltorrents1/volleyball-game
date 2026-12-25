// Puffer jacket and gilet: down in horizontal chambers. What makes one look bought: chambers swell between the seams and are pinched at them, no two
// alike; the shell puckers across every seam; collar, cuffs and hem pull in; a yoke in a second colour, a zip, a small label.
import { bake, clamp, fbm, line, mirror, noise, step } from './cloth.mjs';
import { measures, TURN } from './fit.mjs';
import { collar, sleeve, smooth, trunk, trunkHides } from './cut.mjs';
import { norf, stitch, zip } from './marks.mjs';

const DARK = [0.045, 0.046, 0.052];

/** Height of the down at `d` metres along the chambers, `s` metres across. Seams lie at whole multiples of `size`. */
function down(d, s, size, fat, seed) {
  const i = Math.floor(d / size), f = d / size - i, fill = 0.8 + 0.28 * fbm(s * 9 + i * 5.3, i * 1.7, seed, 0, 2); // down shifts about in its chamber
  const swell = Math.pow(Math.sin(Math.PI * clamp(f, 0.001, 0.999)), 0.58), near = Math.min(f, 1 - f) * size;
  const pucker = noise(s * 75, i * 7.7, seed + 3) * Math.exp(-near / 0.011) * 0.0021 + noise(s * 34, d * 22, seed + 5) * 0.0016 * swell;
  return fat * swell * fill + pucker;
}

/** `open`: half the opening in front in metres (0 = zipped up). `sleeves: false` makes the gilet. `under`: metres of clothes beneath. */
export function puffer(body, { open = 0, sleeves = true, under = 0.008, fat = 0.02, hem = 0.915, size = 0.073, yoke = 1.352, shell = 0.5, m = smooth(measures(body)), dark = DARK, tone = null, tinted = 'body', neck: high = open ? 1.548 : 1.558, part = open ? 0.5 : 0 } = {}) {
  const ease = (y) => under + 0.012 - 0.006 * step(hem + 0.05, hem, y), out = [];
  const flare = (y) => (open ? clamp((open + 0.05 * step(1.25, hem, y)) / 0.15, 0.05, 0.7) : 0);
  const body0 = trunk(m, { top: 1.505, hem, ease: (y, w) => ease(y, w), gap: open ? flare : null, nu: 200, nv: 260 });
  const yo = yoke - hem, seam = (y) => (y - hem) - 0.022, armpit = (y, w) => 1 - 0.55 * step(1.05, 1.2, y) * step(1.42, 1.36, y) * Math.pow(Math.abs(Math.sin(w)), 6);
  body0.push((u, v) => {
    const y = body0.yOf(v), w = body0.wOf(u, y), s = w * 0.17, d = seam(y) + 0.004 * noise(s * 6, 1.3, 9);
    if (d < 0) return 0.004 * Math.abs(Math.sin(d / 0.022 * Math.PI)) + 0.0012 * noise(s * 90, 2, 4); // elastic hem
    const edge = open ? 0.35 + 0.65 * step(0, 0.03, Math.min(u, 1 - u) * 1.05) : 1 - 0.4 * line(w * 0.13, 0.014, 0.012);
    return down(d, s, size, fat * armpit(y, w) * edge * (1 - 0.45 * step(1.4, 1.46, y)) * step(1.516, 1.468, y), 11);
  });
  const top = (y) => y > yoke - 0.004, cloth = (m2, s, t, isDark) => {
    m2.tint = (tinted === 'body' ? !isDark && !tone : tinted === 'yoke' && isDark) ? 1 : 0; const c = isDark ? dark : tone || dark; if (c) for (let k = 0; k < 3; k++) m2.color[k] = c[k];
    m2.rough = shell + 0.05 * noise(s * 60, t * 60, 8); m2.h += noise(s * 420, t * 420, 2) * 0.00007 + noise(s * 150, t * 110, 6) * 0.0003;
  };
  void yo;
  out.push(bake(body0, {
    slot: 'jacket', name: 'puffer', mesh: [40, 30], px: [512, 384], shade: 1.15, lipTop: open ? 0.01 : 0,
    skin(q, u, v, s, t) {
      const y = body0.yOf(v), w = body0.wOf(u, y), a = w * 0.17, d = seam(y) + 0.004 * noise(a * 6, 1.3, 9); cloth(q, s, t, top(y));
      if (d > -0.01) { const k = Math.round(d / size) * size - d; q.h -= 0.0016 * line(k, 0.0022); q.shade *= 1 - 0.35 * line(k, 0.0025); q.h += 0.0006 * stitch(k - 0.003, s); }
      if (open ? Math.min(u, 1 - u) * 1.05 < 0.011 : Math.abs(w * 0.135) < 0.02) zip(q, open ? 0.012 - Math.min(u, 1 - u) * 1.05 : w * 0.135, t);
      if (y < 1.42) norf(q, (w - (open ? 0.95 : 0.62)) * 0.16, 1.318 - y);
      norf(q, (Math.abs(w) > 2 ? (((w + TURN) % TURN) - Math.PI) * 0.17 + 0.07 : 9), 1.405 - y);
    },
  }));
  const neck = collar(m, { low: 1.45, high, ease: 0.013 + under * 0.4, lean: part ? 0.012 : 0.006, foot: part ? -0.004 : 0.006, gap: part, drop: part ? 0.022 : 0.012 });
  neck.push((u, v) => down((1 - v) * 0.1, u * 0.6, 0.05, 0.012, 23) * step(0, 0.12, v));
  out.push(bake(neck, {
    slot: 'jacket', name: 'puffer collar', mesh: [28, 8], px: [256, 96], lipTop: 0.014, lipDeep: 0.8,
    skin(q, u, v, s, t) { cloth(q, s, t, true); const w = neck.wOf(u), k = ((1 - v) * 0.1) % 0.05; q.h -= 0.001 * line(Math.min(k, 0.05 - k), 0.002); if (!part ? Math.abs(w * 0.1) < 0.02 : Math.min(u, 1 - u) * 0.6 < 0.011) zip(q, part ? 0.012 - Math.min(u, 1 - u) * 0.6 : w * 0.1, t); },
  }));
  if (sleeves) {
    const sl = sleeve(m, { ease: (t) => under * 0.7 + 0.007 + 0.006 * step(0.1, 0.3, t), end: 0.004 }), cuff = sl.tOf(1) - 0.02;
    sl.push((u, v) => {
      const t = sl.tOf(v), w = sl.wOf(u), s = w * 0.07, d = cuff - t + 0.005 * noise(s * 9, 4.4, 9);
      if (d < 0) return -0.007 + 0.0014 * noise(s * 110, 1, 4); return down(d, s, size, fat * 0.8 * step(-0.05, 0.12, t), 31) - 0.004 * step(0.03, 0, d);
    });
    const arm = bake(sl, {
      slot: 'jacket', name: 'puffer sleeve', mesh: [18, 26], px: [256, 384], shade: 1.15,
      skin(q, u, v, s, t) {
        const T = sl.tOf(v), w = sl.wOf(u), a = w * 0.07, d = cuff - T + 0.005 * noise(a * 9, 4.4, 9); cloth(q, s, t, T < cuff - size * 5 + 0.02 && T < 0.13);
        if (d > -0.005) { const k = Math.round(d / size) * size - d; q.h -= 0.0016 * line(k, 0.0022); q.shade *= 1 - 0.35 * line(k, 0.0025); } else { q.tint = 0; for (let c = 0; c < 3; c++) q.color[c] = dark[c]; q.rough = 0.85; }
      },
    });
    out.push(arm, mirror(arm, 'puffer sleeve right'));
  }
  const skin = trunkHides(body, hem), hides = (v) => skin(v) || (sleeves && /UpperArm|LowerArm/.test(body.region[v]));
  for (const p of out) p.hides = hides;
  return out;
}
