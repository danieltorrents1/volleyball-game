// Jackets of plain cloth: suit jacket, cardigan, tracksuit top, work jacket. Hung on the body like the gown, open or closed in front.
import { Sheet, bake, clamp, drape, fbm, line, mirror, mix, noise, step } from './cloth.mjs';
import { TURN, measures } from './fit.mjs';
import { collar, hangSleeve, sleeve, smooth, trunk, trunkHides } from './cut.mjs';
import { letters, norf, rib, stitch, zip } from './marks.mjs';

const STYLES = {
  suit: { hem: 0.86, wide: 1.05, rough: 0.9, cuff: 0, neck: 0.03, ease: 0.013 },
  cardigan: { hem: 0.88, wide: 1.06, rough: 0.96, cuff: 0.05, neck: 0, ease: 0.011 },
  track: { hem: 0.92, wide: 1.1, rough: 0.62, cuff: 0.05, neck: 0.05, ease: 0.013 },
  work: { hem: 0.88, wide: 1.06, rough: 0.9, cuff: 0.03, neck: 0.04, ease: 0.016 },
};
/**
 * `style`: see above. `open`: metres of half the opening in front at the hem, `vee`: height at which the opening begins to widen to the neck (null = none).
 * `color` null = player's colour, `second` for bands, `stripes` down the sleeve.
 */
export function coat(body, { m = smooth(measures(body)), style = 'track', open = 0, vee = null, color = null, second = [0.07, 0.07, 0.08], stripes = null, sleeves = true, hem = STYLES[style].hem, seed = 21, px = [512, 384], label = null } = {}) {
  const K = STYLES[style], out = [], gapped = open > 0 || vee !== null, gap = (y) => clamp(open / 0.16 + (vee !== null ? 0.52 * step(vee, 1.47, y) : 0), 0.002, 1.1);
  const banded = style === 'track' ? 0.045 : style === 'cardigan' ? 0.05 : 0, s = trunk(m, { top: 1.5, hem, nu: 96, nv: 100, gap: gapped ? gap : null, tube: m.torso, ease: (y) => K.ease }), { yOf, wOf } = s;
  drape(s, {
    wide: (u, v) => 1 + (K.wide - 1) * step(1.4, 1.2, yOf(v)) * (banded ? step(hem, hem + 0.05, yOf(v)) : 1), long: (u, v) => (banded ? 1 + 0.05 * step(1.25, 1.0, yOf(v)) : 1),
    pinned: (u, v) => yOf(v) > 1.4 || (style === 'suit' && Math.min(u, 1 - u) < 0.012 && yOf(v) < vee + 0.02) || (banded && yOf(v) < hem + banded * 0.8), collide(p, k, u, v) { let hit = m.torso.collide(p, 0.005, 0.07); const low = yOf(v) - 0.025; if (p[1] < low) { p[1] = low; hit = true; } return hit; },
    seed, stir: 0.004, gravity: 0.00008, inner: 10, steps: 130,
  }).refine();
  const cloth = (q, S, T) => {
    q.tint = color ? 0 : 1; if (color) for (let c = 0; c < 3; c++) q.color[c] = color[c]; q.rough = K.rough;
    if (style === 'suit') { const h = Math.sin((S + Math.abs(((T / 0.012) % 2) - 1) * 0.006) * 2100); q.shade *= 0.97 + 0.05 * h + 0.05 * noise(S * 200, T * 200, 3); q.h += 0.00012 * h; } // herringbone
    else if (style === 'cardigan') { const r = Math.sin(S * 1250); q.h += 0.0006 * r + 0.0003 * Math.sin(T * 1500 + r); q.shade *= 0.94 + 0.08 * r; } else { q.h += noise(S * 420, T * 420, 7) * 0.00007 + 0.0007 * fbm(S * 42, T * 30, 5); }
  };
  const plain = (q, col, tint = 0) => { q.tint = tint; for (let c = 0; c < 3; c++) q.color[c] = col[c]; };
  out.push(bake(s, {
    slot: 'jacket', name: style, mesh: [36, 20], px, shade: 1.3, lipTop: gapped ? 0.008 : 0, lip: 0.008,
    skin(q, u, v, S, T) {
      const y = yOf(v), w = wOf(u, y), g = gapped ? gap(y) : 0, edge = gapped ? Math.min(u, 1 - u) * (TURN - 2 * g) * 0.13 : 9, x = w * 0.155, right = w > Math.PI ? w - TURN : w; cloth(q, S, T);
      if (style === 'suit') {
        const width = 0.062 * step(vee - 0.04, vee + 0.12, y), d = width - edge; // the lapel, a notch below the collar
        if (width > 0.004) { const notch = Math.abs(y - 1.415 + edge * 0.4) - 0.004; q.h += 0.0026 * step(-0.001, 0.002, d) * step(-0.001, 0.0015, notch); q.shade *= 1 - 0.34 * line(d + 0.002, 0.0035) - 0.3 * step(0.002, -0.001, notch) * step(0, 0.002, d) * step(0.03, 0.036, edge); }
        const px0 = Math.abs(right) * 0.155 - 0.115, py = y - 0.985; if (Math.abs(px0) < 0.068 && Math.abs(py) < 0.026) { const e = Math.min(0.068 - Math.abs(px0), 0.026 - Math.abs(py)); q.h += 0.002 * step(0, 0.002, e); q.shade *= 1 - 0.25 * line(e, 0.002); }
        const bx = edge - 0.016; for (const by of [vee - 0.02, vee - 0.12]) { const D = Math.hypot(bx, y - by); if (D < 0.0095 && u < 0.5) { plain(q, [0.09, 0.07, 0.055]); q.h += 0.003; q.rough = 0.4; q.shade *= D > 0.0075 ? 0.6 : 1; } }
        q.shade *= 1 - 0.2 * line(edge, 0.002); if (right > 0.4 && right < 1.05 && Math.abs(y - 1.335 - (right - 0.7) * 0.02) < 0.0022) { q.shade *= 0.45; q.h -= 0.001; }
      } else if (gapped && edge < 0.03 && style === 'cardigan') { q.h += 0.001 + 0.0007 * Math.sin(T * 1250); q.shade *= edge > 0.0275 ? 0.7 : 1; const b = ((y - 0.95) / 0.085) % 1, D = Math.hypot(edge - 0.015, (b - 0.5) * 0.085); if (D < 0.0085 && y > 0.95 && u < 0.5) { plain(q, second); q.h += 0.0025; q.rough = 0.35; q.shade *= D > 0.0068 ? 0.6 : 1; } }
      else if (!gapped) { if (Math.abs(x) < 0.018) zip(q, x, T); } else if (edge < 0.011) zip(q, 0.012 - edge, T);
      if (style === 'track') {
        const yoke = y - 1.33 - 0.03 * Math.abs(Math.sin(w)); if (yoke > 0) plain(q, second); q.shade *= 1 - 0.3 * line(yoke, 0.002); if (Math.abs(yoke + 0.012) < 0.005) plain(q, stripes || [0.9, 0.9, 0.88]);
        for (const k of [1, -1]) { const p = (y - 1.0) * 0.45 - (right * k * 0.155 - 0.115); if (y > 0.985 && y < 1.12) { q.h -= 0.0016 * line(p, 0.002); q.shade *= 1 - 0.45 * line(p, 0.0024); } }
        if (label) { const on = letters(label, (right * 0.155 - 0.05) / 0.016, (1.31 - y) / 0.016); if (on > 0) { for (let c = 0; c < 3; c++) q.color[c] = mix(q.color[c] * (1 - q.tint), 0.93, on); q.tint *= 1 - on; q.h += 0.0004 * on; } }
      }
      if (style === 'work') { for (const k of [1, -1]) { const X = right * k * 0.155 - 0.09; for (const [cy, hh] of [[1.27, 0.07], [1.02, 0.08]]) if (Math.abs(X) < 0.062 && Math.abs(y - cy) < hh) { const e = Math.min(0.062 - Math.abs(X), hh - Math.abs(y - cy)); q.h += 0.0016 * step(0, 0.002, e); q.shade *= 1 - 0.25 * line(e, 0.002); q.h += 0.0004 * stitch(e - 0.006, T); if (y - cy > hh - 0.03) { q.h += 0.001; q.shade *= 1 - 0.3 * line(y - cy - hh + 0.03, 0.002); } } } norf(q, right * 0.155 - 0.09, 1.31 - y, 0.045); }
      if (banded && y < hem + banded) { q.h += rib(S, style === 'cardigan' ? 260 : 330); q.shade *= 0.93 - 0.25 * line(y - hem - banded, 0.002); if (style === 'track') plain(q, second); } else q.shade *= 1 - 0.14 * line(y - hem - 0.022, 0.0016);
    },
  }));
  if (K.neck) {
    const c = collar(m, { low: 1.452, high: 1.488 + K.neck, ease: 0.012, lean: style === 'suit' ? 0.014 : 0.004, gap: gapped ? Math.min(0.75, gap(1.46)) : 0, drop: gapped ? 0.03 : 0.012, foot: -0.002, nv: 24 });
    out.push(bake(c, { slot: 'jacket', name: `${style} collar`, mesh: [24, 5], px: [256, 48], lipTop: 0.006, lipDeep: 0.8, lip: 0, skin(q, u, v, S, T) { cloth(q, S, T); if (style === 'track') { plain(q, second); if (!gapped && Math.abs(c.wOf(u) * 0.09) < 0.018) zip(q, c.wOf(u) * 0.09, T); } q.shade *= 1 - 0.2 * line(v - 0.08, 0.03); } }));
  }
  if (sleeves) {
    const b = sleeve(m, { ease: (t) => K.ease * 0.6 + 0.01 * step(0.05, 0.3, t) - (K.cuff ? 0.012 * step(0.44, 0.49, t) : 0), end: 0.002, nu: 60, nv: 100 }), { tOf } = b, end = tOf(1), h = hangSleeve(b, { wide: K.wide + 0.03, long: K.cuff ? 1.1 : 1.05, cuff: K.cuff || 0.012, seed: seed + 3 });
    const a = bake(h, { slot: 'jacket', name: `${style} sleeve`, mesh: [16, 22], px: [192, 320], shade: 1.35, lip: 0.007, skin(q, u, v, S, T) {
      cloth(q, S, T); const t = tOf(v), e = end - t, side = (u - 0.5) * TURN - Math.PI / 2, d = side * 0.065; // the stripes run down the outside
      if (stripes) for (const x of [-0.011, 0.011]) { const on = line(d - x, 0.006, 0.0012); for (let c = 0; c < 3; c++) q.color[c] = mix(q.color[c] * (1 - q.tint), stripes[c], on); q.tint *= 1 - on; }
      if (K.cuff && e < K.cuff) { q.h += rib(S, 300); q.shade *= 0.93 - 0.25 * line(e - K.cuff, 0.002); if (style === 'track') plain(q, second); }
      if (style === 'suit' && Math.abs(side - 1.3) < 0.09) for (const k of [0.02, 0.036, 0.052]) if (Math.abs(e - k) < 0.0055) { plain(q, [0.09, 0.07, 0.055]); q.h += 0.002; }
    } });
    out.push(a, mirror(a, `${style} sleeve right`));
  }
  const P = body.positions, hides = (v) => { const y = P[v * 3 + 1], r = body.region[v]; return (trunkHides(body, hem)(v) && (!gapped || y < 1.2 || Math.abs(P[v * 3]) > 0.1 || P[v * 3 + 2] < 0)) || (sleeves && /UpperArm|LowerArm/.test(r)); };
  for (const p of out) p.hides = hides; return out;
}

/** A knitted scarf, once round the neck, both ends on the chest. In the player's colour, with bars at the ends. */
export function scarf(body, { m = smooth(measures(body)), color = null, bars = [0.9, 0.88, 0.82] } = {}) {
  const knit = (q, S, T) => { q.tint = color ? 0 : 1; if (color) for (let c = 0; c < 3; c++) q.color[c] = color[c]; q.rough = 0.97; const r = Math.sin(S * 900); q.h += 0.0008 * r + 0.0003 * Math.sin(T * 1100 + r * 2); q.shade *= 0.93 + 0.09 * r; };
  const c = collar(m, { low: 1.445, high: 1.538, ease: 0.03, lean: -0.006, drop: 0.03, foot: 0.016, nu: 120, nv: 60 });
  c.push((u, v) => { const w = c.wOf(u); return 0.012 * Math.pow(Math.sin(Math.PI * clamp(v * 0.96 + 0.02)), 0.6) + 0.004 * Math.sin(v * 9 + 2.4 * Math.sin(w + 0.6)) * step(0, 0.2, v) + 0.003 * fbm(u * 8, v * 5, 3, 8); });
  const ring = bake(c, { slot: 'scarf', name: 'scarf', mesh: [28, 10], px: [320, 96], lipTop: 0.02, lipDeep: 0.4, shade: 1.3, skin(q, u, v, S, T) { knit(q, T, S); } }), out = [ring];
  for (const [w0, w1, low, lift, name] of [[0.06, 0.5, 1.13, 0.012, 'scarf end'], [-0.42, 0.04, 1.07, 0.007, 'scarf end under']]) {
    const s = new Sheet(24, 80, false, (u, v) => { const y = mix(1.455, low, v), w = mix(w0, w1, u) * mix(1, 0.85, v); return m.torso.point(y, w, m.torso.radius(y, w) + lift + 0.004 * Math.sin(u * Math.PI)); });
    s.push((u, v) => 0.0035 * Math.sin(u * 9 + v * 3) * step(1, 0.3, v) + 0.002 * fbm(u * 3, v * 7, 9));
    const g = bake(s, { slot: 'scarf', name, mesh: [5, 12], px: [64, 224], lipTop: 0, lip: 0.006, shade: 1.2, skin(q, u, v, S, T) { knit(q, S, T); const e = (1 - v) * (1.455 - low); for (const k of [0.045, 0.075]) if (Math.abs(e - k) < 0.009) { q.tint = 0; for (let i = 0; i < 3; i++) q.color[i] = bars[i]; } if (e < 0.022 && Math.sin(S * 700) < 0) q.hole = 1; }, holes: true });
    g.two = true; g.weights = () => [['UpperTorso', 1]]; out.push(g);
  }
  return out;
}

/** Rings round the wrist: `count` bangles side by side. */
export function bangles(body, { m = smooth(measures(body)), count = 4, color = [0.86, 0.6, 0.22], sides = 'both', thick = 0.0032 } = {}) {
  const at = m.arm.joints[2] - 0.012, long = count * thick * 1.9, s = new Sheet(72, count * 10, true, (u, v) => { const t = at - long * (1 - v), w = (u - 0.5) * TURN; return m.arm.point(t, w, 0.0365 + thick * Math.sqrt(Math.max(0, 1 - ((v * count % 1) * 2 - 1) ** 2)) + 0.0025 * Math.sin(w + Math.floor(v * count * 0.999) * 2)); });
  const g = bake(s, { slot: 'hands', name: 'bangles', mesh: [18, count * 3], px: [128, 32], lip: 0.005, lipTop: 0.005, shade: 0.4, skin(q, u, v, S) { for (let c = 0; c < 3; c++) q.color[c] = color[c]; q.metal = 1; q.rough = 0.24 + 0.1 * noise(S * 300, v * 40, 2); q.h += 0.0004 * Math.sin(S * 1300); } });
  g.weights = () => [['LeftLowerArm', 1]]; if (sides === 'left') return [g]; const r = mirror(g, 'bangles right'); r.weights = () => [['RightLowerArm', 1]]; return sides === 'right' ? [r] : [g, r];
}
