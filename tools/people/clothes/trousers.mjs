// Joggers, tracksuit bottoms, plain trousers: one leg is cut too wide and too long, hung on the body and let fall; the other is its mirror image.
import { bake, clamp, drape, fbm, line, mirror, noise, step } from './cloth.mjs';
import { measures } from './fit.mjs';
import { leg, shinWeights, smooth } from './cut.mjs';
import { norf, rib, stitch } from './marks.mjs';

const known = new WeakMap();
/** Below the ankle a leg is as thick as at the ankle: the foot belongs to the shoe. */
function ankle(t) {
  if (!known.has(t)) { const c = Object.assign(Object.create(Object.getPrototypeOf(t)), t, { r: t.r.slice() }); known.set(t, c.adjust((r, y, w) => (y < 0.125 ? Math.max(t.radius(0.125, w), 0.04) : r))); }
  return known.get(t);
}

/**
 * `cuff`: a ribbed cuff that the leg bunches up over; without it the leg falls onto the shoe. `wide`: width of the cut, `long`: surplus of length.
 * `stripes`: colour of two stripes down the side. `gloss`: 0 cotton, 1 nylon. `hem`: height of the lower edge.
 */
export function trousers(body, { m = smooth(measures(body)), color = [0.06, 0.062, 0.07], tint = false, cuff = true, wide = 1.12, long = 1.09, ease = 0.012, hem = cuff ? 0.085 : 0.045, stripes = null, crease = false, gloss = 0, patch = true, seed = 4, waist = 1.0 } = {}) {
  const shoe = (y) => (cuff ? 0 : 0.024 * step(0.2, 0.09, y)), band = 0.045;
  m = { ...m, leg: ankle(m.leg) }; const sheet = leg(m, { waist, hem, nu: 72, nv: 120, ease: (y) => ease * step(waist + 0.02, waist - 0.08, y) + 0.004 + shoe(y) + (cuff ? 0.012 : ease) * step(0.55, 0.3, y) * step(hem + band, hem + band + 0.06, y) });
  const V = (y) => (waist - y) / (waist - hem), start = sheet.p.slice();
  const low = V(hem + band), floor = cuff ? hem + band * 0.55 : hem - 0.01;
  drape(sheet, {
    wide: (u, v) => 1 + (wide - 1) * step(0.03, 0.25, v) * (cuff ? step(1, low - 0.03, v) : 1),
    long: (u, v) => 1 + (long - 1) * step(0.35, 0.85, v) * (cuff ? step(1, low, v) : 1),
    pinned: (u, v) => v < 0.03 || (cuff && v > low),
    collide(p, k, u, v) {
      const y = sheet.yOf(v), inside = y > sheet.crotch - 0.02 && start[k * 3] < 0.0045; let hit = inside;
      if (inside) p[0] = 0; else { hit = sheet.tube.collide(p, 0.004 + shoe(p[1]), 0.05); if (p[0] < 0.003) { p[0] = 0.003; hit = true; } const lowest = Math.max(floor, y - (cuff ? 0.06 : 0.03)); if (p[1] < lowest) { p[1] = lowest; hit = true; } }
      return hit;
    },
    seed, stir: 0.004, bend: 0.3, gravity: cuff ? 0.00016 : 0.00007,
  }).refine();
  const L = (waist - hem), piece = bake(sheet, {
    slot: 'trousers', name: 'trousers', mesh: [18, 30], px: [256, 512], shade: 1.25, lip: 0.008,
    skin(q, u, v, s, t) {
      const y = waist - v * L, w = sheet.wOf(u); q.tint = tint ? 1 : 0; for (let c = 0; c < 3; c++) q.color[c] = color[c];
      q.rough = 0.92 - gloss * 0.45; q.h += noise(s * 300, t * 90, 2) * 0.00012 * (1 - gloss) + noise(s * 420, t * 420, 7) * 0.00006 + 0.0008 * fbm(s * 40, t * 26, 5) * (0.4 + gloss);
      const side = (w - Math.PI / 2) * 0.09, pocket = (y - 0.93) * 0.35 - (side + 0.035); // the pocket runs slanting forward from the side seam
      if (stripes) for (const x of [-0.011, 0.011]) { const a = line(side - x, 0.0062, 0.0012); if (a > 0) { for (let c = 0; c < 3; c++) q.color[c] += (stripes[c] - q.color[c]) * a; q.tint *= 1 - a; q.h += 0.0004 * a; } }
      else { q.h -= 0.0007 * line(side, 0.0016); q.shade *= 1 - 0.2 * line(side, 0.002); }
      if (y > 0.84 && y < 0.985 && !crease) { q.h -= 0.0014 * line(pocket, 0.002); q.shade *= 1 - 0.4 * line(pocket, 0.0022); q.h += 0.0004 * stitch(pocket - 0.006, t); }
      if (crease) q.h += 0.0012 * line(w * 0.08, 0.004) + 0.0012 * line((Math.PI - Math.abs(w)) * 0.08, 0.004);
      if (cuff && y < hem + band) { q.h += rib(s); q.shade *= 0.94; }
      if (cuff) q.shade *= 1 - 0.35 * line(y - hem - band, 0.0022);
      if (patch) norf(q, (w - 0.35) * 0.1, 0.885 - y, 0.042);
    },
  });
  // Where the two halves meet inside the body nothing is needed.
  const f = piece.faces, P = piece.positions, keep = []; for (let i = 0; i < f.length; i += 3) if (!(P[f[i] * 3] < 0.0011 && P[f[i + 1] * 3] < 0.0011 && P[f[i + 2] * 3] < 0.0011)) keep.push(f[i], f[i + 1], f[i + 2]);
  piece.faces = keep; for (let i = 0; i < P.length; i += 3) if (P[i] < 0.0011) { P[i] = 0; const n = piece.normals, l = Math.hypot(n[i + 1], n[i + 2]) || 1; n[i] = 0; n[i + 1] /= l; n[i + 2] /= l; }
  const hides = (v) => { const y = body.positions[v * 3 + 1]; return /Leg|LowerTorso/.test(body.region[v]) && y < waist - 0.06 && y > hem + 0.03; };
  piece.hides = hides; const other = mirror(piece, 'trousers right'); piece.weights = shinWeights(piece.positions, 'Left'); other.weights = shinWeights(other.positions, 'Right'); return [piece, other];
}
void clamp;
