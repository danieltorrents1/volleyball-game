// Cloth that goes round the whole head and leaves the face free: hijab, hoods, balaclava. Its rings turn like the pages of a book about a line under the chin,
// from the opening round the face, over the crown and down the nape to the neck. So folds gather under the chin, as they do in life.
import { Sheet, bake, clamp, fbm, line, mix, noise, step } from './cloth.mjs';
import { TURN, Tube, face } from './fit.mjs';

/** The rings: t = 0 at the face .. 1 at the neck. `hinge`: [height, depth] of the line under the chin, `from`, `to`: angles in degrees from upright. */
export function book(body, { hinge, from = -4, to = 96, n = 60, reach = 0.17 }) {
  const P = body.positions, ang = (t) => (from + (to - from) * t) * Math.PI / 180;
  const axis = (t) => { const a = ang(t), d = [0, Math.cos(a), -Math.sin(a)], r = mix(0.095, 0.062, step(0.55, 1, t)); return { o: [0, hinge[0] + d[1] * r, hinge[1] + d[2] * r], up: [0, Math.sin(a), Math.cos(a)], front: d }; };
  const tube = new Tube(body, { axis, from: 0, to: 1, n, keep: (b, v) => { const y = P[v * 3 + 1], x = P[v * 3]; return (b.region[v] === 'Head' || (y > 1.44 && Math.abs(x) < 0.075 && !/Arm/.test(b.region[v]))) && Math.hypot(x, y - hinge[0], P[v * 3 + 2] - hinge[1]) < reach + 0.12; } });
  return tube.soften(2, 2);
}

/** Jersey hijab: a dark band at the forehead, one smooth cloth, a second turn that crosses under the chin and is pinned at the side; the ends vanish in the collar. */
export function hijab(body, { px = [512, 448] } = {}) {
  const f = face(body), hinge = [f.jaw - 0.046, f.chin[1] - 0.034], tube = book(body, { hinge, from: -3, to: 98 });
  const s = new Sheet(200, 170, true, (u, v) => { const w = (u - 0.5) * TURN; const t = Math.min(1, v / 0.88), q = Math.max(0, (v - 0.88) / 0.12), p = tube.point(t, w, tube.radius(t, w) + 0.008 * q); p[1] -= 0.035 * q; p[2] -= 0.03 * q * (1 - Math.cos(w)) / 2; return p; }); // u = 0.5: over the crown; the seam is under the chin
  const crown = (w) => (1 + Math.cos(w)) / 2; // 1 over the head, 0 under the chin
  const turnAt = (w) => 0.3 + 0.17 * Math.sin(w - 0.5) + 0.05 * Math.cos(w * 2); // edge of the second turn
  const folds = (u, v) => {
    const w = (u - 0.5) * TURN, c = crown(w), low = step(0.75, 0.1, c); // folds run along the rings, deep under the chin, gone at the crown
    const k = v * 11 + 0.9 * Math.sin(w * 1 + 1) + 0.6 * fbm(w * 1.3, v * 4, 5), wave = Math.pow(0.5 + 0.5 * Math.sin(k * TURN * 0.62), 1.5);
    return low * wave * 0.0068 * step(0.02, 0.12, v) + 0.0022 * fbm(k * 1.4, w * 1.1, 8) * step(0.05, 0.2, v) * (0.35 + 0.65 * low) + 0.0036 * step(turnAt(w) - 0.006, turnAt(w) + 0.006, v) * step(1, 0.6, v);
  };
  s.push((u, v) => { const w = (u - 0.5) * TURN, c = crown(w); return 0.0058 + 0.006 * step(0, 0.2, v) * (0.35 + 0.65 * c) + 0.013 * Math.exp(-(((v - 0.62) / 0.2) ** 2)) * step(0.5, 1, c) + 0.005 * step(0.6, 1, v) + folds(u, v) - 0.004 * step(0.035, 0, v); });
  const g = bake(s, {
    slot: 'head', name: 'hijab', mesh: [36, 30], px, shade: 1.25, lip: 0, lipTop: 0.006, rowsAt: (t) => Math.pow(t, 1.12),
    skin(q, u, v, S, T) {
      const w = (u - 0.5) * TURN, c = crown(w), e = v - turnAt(w); q.tint = 1; q.color.fill(0.04); q.rough = 0.93; q.h += noise(S * 700, T * 700, 3) * 0.00006 + noise(S * 260, T * 160, 4) * 0.00013;
      if (v < 0.03 * step(0.45, 0.62, c)) { q.tint = 0; q.color.fill(0.055); q.rough = 0.85; } q.shade *= 1 - 0.3 * line(v - 0.03 * step(0.45, 0.62, c), 0.006) * step(0.5, 0.6, c);
      q.shade *= 1 - 0.3 * step(-0.018, 0, e) * step(0.004, 0, e); q.shade *= 1 - 0.3 * step(0.3, 0.02, c) * step(0.5, 0.95, v);
    },
  });
  const P = body.positions; g.weights = (v) => { const y = g.positions[v * 3 + 1], k = step(1.545, 1.47, y); return k <= 0 ? [['Head', 1]] : [['Head', 1 - k * 0.92], ['Neck', k * 0.62], ['UpperTorso', k * 0.3]].filter((q) => q[1] > 0.002); };
  g.hides = (v) => { const y = P[v * 3 + 1], z = P[v * 3 + 2]; return (body.region[v] === 'Head' && (z < hinge[1] - 0.012 || y > f.hair[0] + 0.012)) || (y > 1.46 && y < 1.53 && Math.abs(P[v * 3]) < 0.08 && z < 0.05); };
  void clamp; return g;
}
