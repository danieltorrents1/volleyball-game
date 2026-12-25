// Trainers by BUBBLES: a chunky sole, an upper of panels, tongue and laces. Built on the outline of the foot, sole on y = 0.
import { Sheet, bake, clamp, line, mirror, mix, noise, step } from './cloth.mjs';
import { TURN, measures } from './fit.mjs';
import { stitch } from './marks.mjs';

export function trainers(body, { upper = [0.86, 0.86, 0.84], panel = [0.62, 0.63, 0.65], sole = [0.9, 0.89, 0.86], accent = null, lace = [0.93, 0.93, 0.92], chunky = 1, sock = null } = {}) {
  let x0 = 9, x1 = -9, z0 = 9, z1 = -9; const P = body.positions;
  for (let v = 0; v < P.length / 3; v++) if (body.region[v] === 'LeftFoot' && P[v * 3 + 1] < 0.06) { x0 = Math.min(x0, P[v * 3]); x1 = Math.max(x1, P[v * 3]); z0 = Math.min(z0, P[v * 3 + 2]); z1 = Math.max(z1, P[v * 3 + 2]); }
  const back = z0 - 0.012, front = z1 + 0.016, len = front - back, cx = (x0 + x1) / 2, half = Math.max(0.043, (x1 - x0) / 2 + 0.004), ax = body.joints.LeftFoot[0], az = body.joints.LeftFoot[2];
  // Outline from above. a = 0 at the toe, quarter turn = outside of the foot. Broad at the ball, narrow at the heel, big toe inside.
  const outline = (a, grow = 0) => {
    const c = Math.cos(a), s = Math.sin(a), p = 2.35, r = 1 / Math.pow(Math.pow(Math.abs(c), p) + Math.pow(Math.abs(s), p), 1 / p), f = (c * r + 1) / 2;
    const w = half * mix(0.74, 1.03, step(0.1, 0.72, f)) * (s < 0 ? 1 - 0.13 * Math.exp(-(((f - 0.42) / 0.16) ** 2)) : 1), bend = -0.006 * step(0.55, 1, f);
    return [mix(ax, cx, step(0, 0.5, f)) + bend + s * r * (w + grow), back + len / 2 + c * r * (len / 2 + grow)];
  };
  const y0 = 0.026 + 0.006 * chunky, ring = (a) => [ax + Math.sin(a) * 0.041, az + 0.004 + Math.cos(a) * 0.052];
  const top = new Sheet(120, 90, true, (u, v) => {
    const a = (u - 0.5) * TURN, [ox, oz] = outline(a, -0.004), [ix, iz] = ring(a), far = Math.hypot(ox - ix, oz - iz), e = clamp((1 - v) / 0.93), long = step(0.05, 0.13, far), yTop = 0.098 + 0.02 * step(0.5, 1, Math.cos(a)) + 0.012 * step(-0.5, -1, Math.cos(a));
    const k = Math.pow(e, long * 0.2 + 0.9) , quick = Math.sqrt(1 - (1 - clamp(e / 0.24)) ** 2), g = mix(Math.pow(1 - Math.pow(1 - e, 2.2), 0.55), 0.36 * quick + 0.64 * Math.pow(e, 1.35), long);
    if (v < 0.07) { const q = v / 0.07; return [mix(ax, ix, 0.82 + 0.18 * q), yTop - 0.016 * (1 - q), mix(az, iz, 0.82 + 0.18 * q)]; } // the padded edge turns in
    return [mix(ox, ix, mix(k, Math.pow(e, 2.1), 1 - long)), y0 - 0.004 + (yTop - y0 + 0.004) * g, mix(oz, iz, mix(k, Math.pow(e, 2.1), 1 - long))];
  });
  const lines = (u, v) => { const a = (u - 0.5) * TURN, e = clamp((1 - v) / 0.93); return { a, e, c: Math.cos(a), s: Math.sin(a) }; };
  const tongue = ({ a, e }) => Math.abs(Math.sin(a)) * mix(1, 0.5, e) - 0.2 * step(0.3, 0.42, e); // below 0: between the lace rows
  top.push((u, v) => { const l = lines(u, v), on = l.c > 0 && l.e > 0.36 && tongue(l) < 0; return (on ? -0.002 : 0.0015) + (l.e > 0.93 ? 0.004 : 0); });
  const shoe = bake(top, {
    slot: 'shoes', name: 'trainer', mesh: [22, 12], px: [256, 192], shade: 0.9, lip: 0,
    skin(q, u, v, s, t) {
      const l = lines(u, v), T = tongue(l), toe = l.c > 0.0 && l.e < 0.3; let col = upper; const cut = (d, inside) => { q.h -= 0.001 * line(d, 0.0016 * 14); q.shade *= 1 - 0.3 * line(d, 0.02); if (inside) q.h += 0.0008; };
      const heel = l.c + 0.62 - 0.25 * l.e, guard = 0.2 + 0.1 * Math.cos(l.a * 2) - l.e; q.rough = 0.62;
      if (guard > 0 || heel < 0) col = panel; cut(guard, guard > 0); cut(heel, heel < 0);
      const swoop = Math.abs(l.s) > 0.45 ? l.e - 0.42 - 0.5 * (l.c + 0.35) : 9; if (Math.abs(swoop) < 0.06 && l.c < 0.55) { if (accent) col = accent; else q.tint = 1; q.h += 0.0008; }
      if (l.c > 0 && l.e > 0.36) { if (T < 0) { col = panel; q.h += noise(s * 500, t * 500, 3) * 0.0002; const k = Math.sin((l.e - 0.4) * 56); if (l.e < 0.9 && k > 0.1) { col = lace; q.h += 0.0032 * Math.sqrt(k); q.tint = 0; q.rough = 0.9; q.shade *= 0.8 + 0.25 * k; } } else if (T < 0.12) { q.h += 0.0012; q.tint = 0; col = panel; } q.shade *= 1 - 0.4 * line(T, 0.03); }
      if (l.e > 0.93) { col = panel; q.tint = 0; q.rough = 0.95; } if (l.e > 0.985) q.shade *= 0.45;
      if (toe && !(guard > 0)) q.h += (Math.sin(s * 900) * Math.sin(t * 900) > 0.3 ? -0.0004 : 0); // breathing holes
      q.h += 0.0004 * stitch(guard + 0.03, s, 0.012); for (let c = 0; c < 3; c++) q.color[c] = col[c]; q.shade *= 1 + 0.03 * noise(s * 40, t * 40, 2);
    },
  });
  const under = new Sheet(120, 60, true, (u, v) => {
    const a = (u - 0.5) * TURN, c = Math.cos(a), lift = 0.012 * step(0.72, 1, c) + 0.005 * step(-0.8, -1, c); // the toe springs up
    const f = clamp(v / 0.62), g = clamp((v - 0.62) / 0.38), bulge = Math.sin(f * Math.PI) * 0.0075 * chunky + 0.002, [x, z] = outline(a, bulge * (1 - g)), y = mix(y0 + 0.004, 0, Math.pow(f, 0.9)) + lift * (1 - 0.2 * f);
    const [mx, mz] = outline(a, -0.06); return g > 0 ? [mix(x, (mx + cx) / 2, g * 0.98), lift * 0.8 * (1 - g), mix(z, back + len / 2 + (mz - back - len / 2) * 0.35, g)] : [x, y, z];
  });
  const bottom = bake(under, {
    slot: 'shoes', name: 'sole', mesh: [22, 5], px: [256, 48], rowsAt: (t) => [0, 0.16, 0.36, 0.6, 0.72, 1][Math.round(t * 5)], shade: 0.5, lip: 0,
    skin(q, u, v, s) { for (let c = 0; c < 3; c++) q.color[c] = v > 0.6 ? 0.22 : sole[c]; q.rough = 0.72; const g = line(v - 0.26, 0.03) + line(v - 0.42, 0.02); q.h -= 0.0012 * g; q.shade *= 1 - 0.25 * g - (v > 0.5 && v < 0.62 ? 0.35 : 0); if (v > 0.44) q.h += 0.001 * Math.sign(Math.sin(s * 420)); },
  });
  const hides = (v) => /Foot|LowerLeg/.test(body.region[v]) && P[v * 3 + 1] < 0.095;
  shoe.hides = bottom.hides = hides; const out = [shoe, bottom, mirror(shoe, 'trainer right'), mirror(bottom, 'sole right')];
  if (sock) { // ribbed, up to the middle of the calf, only where trousers do not hide it
    const { leg } = measures(body), s = new Sheet(64, 60, true, (u, v) => { const w = (u - 0.5) * TURN, y = mix(0.255, 0.085, v); return leg.point(y, w, Math.max(0.03, leg.radius(Math.max(y, 0.12), w)) + 0.004); });
    const k = bake(s, { slot: 'shoes', name: 'sock', mesh: [14, 6], px: [96, 64], lip: 0, lipTop: 0.003, skin(q, u, v, S) { for (let c = 0; c < 3; c++) q.color[c] = sock[c]; q.rough = 0.95; q.h += Math.abs(Math.sin(S * 300)) * 0.0009; if (v > 0.06 && v < 0.14) q.tint = 1; } }); k.hides = (v) => /LowerLeg/.test(body.region[v]) && P[v * 3 + 1] < 0.21; out.push(k, mirror(k, 'sock right'));
  }
  return out;
}
