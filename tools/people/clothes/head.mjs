// What sits on the head: turban, crocheted and embroidered caps. All are domes from the crown to an edge that may run up and down round the head.
import { Sheet, bake, clamp, fbm, line, mirror, mix, noise, step } from './cloth.mjs';
import { TURN, Tube, along, face, upright } from './fit.mjs';

const heads = new WeakMap();
/** Head without ears: a tube round the skull with its axis through the middle of it. */
export function skull(body) {
  if (heads.has(body)) return heads.get(body);
  const f = face(body), mid = 0.006, P = body.positions;
  const tube = new Tube(body, { axis: upright(0, () => mid), from: f.jaw - 0.02, to: f.top - 0.002, n: 60, keep: (b, v) => b.region[v] === 'Head' && Math.abs(P[v * 3]) < 0.08 }).soften(1, 2);
  const h = { ...f, mid, tube, ear: f.nose[0] + 0.045 }; heads.set(body, h); return h;
}
const onHead = () => [['Head', 1]];

/** A dome: `edge(w)` height of the rim, `top` of the crown, `fill(e, w)` metres off the skull at e = 0 (crown) .. 1 (rim), `round`: how boxy it is (2 = ball). */
function dome(h, { edge, top, fill, round = 2.3, nu = 176, nv = 150 }) {
  const wOf = (u) => (u - 0.5) * TURN, s = new Sheet(nu, nv, true, (u, v) => {
    const w = wOf(u), y1 = edge(w), a = clamp(v, 0.004, 1) * Math.PI / 2, up = Math.pow(Math.cos(a), 2 / round), out = Math.pow(Math.sin(a), 2 / round), y = y1 + (top - y1) * up;
    const r = h.tube.radius(Math.min(y1, h.top - 0.035) * 0.5 + Math.min(y, h.top - 0.035) * 0.5, w) + fill(v, w), low = y < h.top - 0.012 ? h.tube.radius(y, w) + 0.0016 : 0; return h.tube.point(y, w, Math.max(low, r * out)); // never inside the skull
  });
  return Object.assign(s, { wOf });
}

/**
 * Turban, wrapped: folded lengths of cloth lie over each other like tiles, meet over the forehead in a point and run down to the ears; those of the left and of
 * the right side cross in front. The upper part is covered by the last turn, drawn tight from back to front.
 */
export function turban(body, { layers = 5, px = [512, 320] } = {}) {
  const h = skull(body), brow = h.nose[0] + 0.075, wrap = (a) => mix(brow + 0.022 * Math.exp(-((a / 0.42) ** 2)), h.ear - 0.012, step(0.35, 1.45, a)) - 0.014 * step(1.7, 3.1, a);
  const s = dome(h, { edge: (w) => wrap(Math.abs(w)), top: h.top + 0.068, round: 2.1, fill: (v, w) => 0.003 - 0.006 * step(0.9, 1, v) * Math.abs(Math.sin(w)) + 0.034 * Math.pow(Math.sin(Math.PI * clamp(v * 0.78 + 0.22)), 1.1) * (1 - 0.12 * Math.cos(w)) });
  const lay = (u, v) => { // which length of cloth, and how far up on it
    const w = s.wOf(u), cross = w + 0.13 * Math.sin(v * 14) * step(0.2, 0, Math.abs(w)) > 0 ? 1 : 0, a = Math.abs(w), span = mix(0.66, 0.2, step(0.15, 2.5, a)), k = (1 - v) / span * layers + (cross ? 0.5 : 0), i = Math.floor(k);
    return { w, a, i, f: k - i, k, over: k >= layers + (cross ? 0.5 : 0), span, cross };
  };
  const tile = (f) => Math.pow(1 - f, 1.2) * step(0, 0.06, f);
  s.push((u, v) => {
    const l = lay(u, v), q = l.over ? 0.0045 * step(0, 0.5, l.k - layers) : 0.0072 * tile(l.f) * step(0.02, 0.12, l.span);
    return q + 0.0012 * fbm(l.k * 2.2, l.w * 2.5, 3) + (l.over ? 0.0022 * noise((v + l.a * 0.12) * 26, l.w * 1.6, 8) * step(0.02, 0.15, v) : 0);
  });
  const g = bake(s, {
    slot: 'head', name: 'turban', mesh: [44, 26], px, lip: 0.014, shade: 1.3, rowsAt: (t) => Math.pow(t, 0.9),
    skin(q, u, v, S, T) {
      const l = lay(u, v), under = v > 0.995; q.tint = under ? 0 : 1; q.color.fill(0.05); q.rough = 0.88;
      const d = l.over ? 0 : l.f; q.shade *= 1 - 0.45 * step(0.93, 1, d) - 0.1 * d; // shadow under the edge of the length above
      q.h += 0.0006 * noise(l.k * 6, l.w * 2.6, 5) + 0.0003 * noise(l.k * 19, l.w * 4, 6) + noise(S * 700, T * 700, 2) * 0.00008; q.shade *= 1 + 0.05 * noise(l.k * 6, l.w * 2.6, 5);
      q.h += 0.0005 * line(l.f - 0.1, 0.03);
    },
  });
  g.weights = onHead; g.hides = (v) => body.region[v] === 'Head' && body.positions[v * 3 + 1] > brow + 0.045; return g;
}

/** Small cap: `kind` 'crochet' (kufi, soft, round) or 'embroidered' (koofiyad, upright, flat on top). */
export function kufi(body, { kind = 'crochet', color = [0.9, 0.89, 0.85], thread = [0.62, 0.36, 0.12], second = [0.12, 0.3, 0.26] } = {}) {
  const h = skull(body), stiff = kind === 'embroidered', rim = h.nose[0] + 0.079, edge = (w) => rim - 0.014 * step(0.6, 2.6, Math.abs(w)) - 0.012 * step(2, 3.14, Math.abs(w));
  const s = dome(h, { edge, top: h.top + (stiff ? 0.024 : 0.011), round: stiff ? 5.2 : 2.7, fill: (v) => 0.0055 + (stiff ? 0.004 * (1 - v) : 0.003 * Math.sin(v * Math.PI)) });
  if (!stiff) s.push((u, v) => 0.0012 * fbm(u * 9, v * 5, 4, 9));
  const g = bake(s, {
    slot: 'head', name: stiff ? 'koofiyad' : 'kufi', mesh: [32, 14], px: [384, 192], lip: 0.006, shade: 0.8, rowsAt: (t) => (stiff ? Math.pow(t, 0.75) : t),
    skin(q, u, v, S, T) {
      const w = s.wOf(u), a = u * 48; for (let c = 0; c < 3; c++) q.color[c] = color[c]; q.rough = 0.93;
      if (!stiff) { // rounds of crochet with a row of open work
        const rounds = v * 34, row = Math.floor(rounds), k = Math.sin(rounds * TURN) * 0.5 + 0.5, st = Math.sin((a + row * 0.5) * TURN) * 0.5 + 0.5, open = row % 6 === 3 || row % 6 === 4;
        q.h += 0.0012 * k * (0.5 + 0.5 * st); q.shade *= 0.8 + 0.22 * k * st; if (open) { const hole = step(0.45, 0.75, (1 - st) * (0.4 + k)); q.shade *= 1 - 0.62 * hole; q.h -= 0.0016 * hole; } if (v > 0.955) { q.h += 0.0008; q.shade *= 0.97; }
      } else {
        const side = step(0.42, 0.5, v), f = (v - 0.5) / 0.5, n = 14, x = ((u * n) % 1) * 2 - 1, y = f * 2 - 1, d = Math.abs(x) + Math.abs(y) * 0.95; let on = 0, two = 0; // lozenges round the band, bars above and below
        if (side > 0.5) { on = line(d - 0.86, 0.1, 0.05) + line(d - 0.5, 0.08, 0.04) + (d < 0.22 ? 1 : 0); two = d > 0.55 && d < 0.8 ? 1 : 0; if (Math.abs(x) > 0.75 && Math.abs(y) < 0.3) two = 1; if (Math.abs(y) > 0.86) { on = Math.sin(u * TURN * 60) > 0 ? 1 : 0.2; two = 0; } } else { const r = v / 0.45, p = Math.sin(u * TURN * 10) * 0.5 + 0.5; on = line(r - 0.45 - 0.35 * p, 0.05, 0.03) + line(r - 0.93, 0.035, 0.02); two = r < 0.3 * p + 0.08 ? 1 : 0; }
        on = clamp(on); for (let c = 0; c < 3; c++) q.color[c] = mix(mix(color[c], second[c], two), thread[c], on); q.h += (0.0007 * on + 0.0005 * two) * (0.7 + 0.3 * Math.sin((S + T) * 1700)); q.shade *= 0.95 + 0.07 * Math.sin((S - T) * 1500) * Math.max(on, two); void w;
      }
    },
  });
  g.weights = onHead; g.hides = (v) => body.region[v] === 'Head' && body.positions[v * 3 + 1] > rim + 0.04; g.rim = rim; return g;
}

/**
 * A full beard in shells of cut-out strands: the inner shell is dense, the outer ones only carry single hairs. `long`: metres it hangs below the chin,
 * `thick`: off the cheeks. `cheek`: how high it grows (0..1).
 */
export function beard(body, { long = 0.045, thick = 0.014, cheek = 0.5, color = [0.085, 0.068, 0.058], tip = null, shells = long > 0.02 ? 4 : 3, ragged = 0.3, px = [512, 256] } = {}) {
  const h = skull(body), wide = 1.62, jaw = h.jaw, below = 0.003 + long * 1.45, nose = h.under[0] - 0.002, lip = h.mouth, out = [];
  const upper = (a) => mix(nose - 0.0025, mix(mix(lip, nose, 0.35 + cheek * 0.5), h.ear - 0.004, step(0.55, 1.5, a)), step(0.16, 0.42, a)); // under the nose, down round the mouth, up to the ear
  const radius = (y, w) => { const a = Math.abs(w), up = y - jaw - 0.03, at = jaw + 0.03 + (up + Math.hypot(up, 0.012)) / 2, r = [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((s, q) => s + (5 - Math.abs(q)) * h.tube.radius(Math.max(jaw + 0.012, at + q * 0.0095), w), 0) / 25, d = clamp((jaw + 0.026 - y) / (below + 0.014)), under = mix(0.42, 0.88, step(0.9, 0.2, a)) * mix(1, 0.92, step(0.01, 0.05, long)); return r * mix(1, under, Math.pow(d, 1.7)); };
  const bottom = (a) => jaw + 0.004 - (0.005 + below * step(1.35, 0.25, a)) - 0.0;
  for (let k = 0; k < shells; k++) {
    const f = shells > 1 ? k / (shells - 1) : 1, mu = 26, mv = 14;
    const s = new Sheet(104, 72, false, (u, v) => { const w = (u - 0.5) * 2 * wide, a = Math.abs(w), top = upper(a) + 0.002, low = mix(jaw + 0.006, bottom(a), 0.35 + 0.65 * f), y = mix(top, low, Math.pow(v, 0.9)); return h.tube.point(y, w, radius(y, w)); });
    s.push((u, v) => { const w = Math.abs(u - 0.5) * 2, y = Math.pow(v, 0.8); return 0.0032 + 0.005 * step(0.12, 0.36, v) * (long > 0.02) + thick * f * step(0, 0.35, y + 0.1) * mix(0.35, 1, step(0, 0.55, y)) * mix(1, 0.12, step(0.4, 0.85, w)) + 0.0015 * noise(u * 24, v * 7, k); });
    const g = bake(s, {
      slot: 'hair', name: `beard ${k}`, mesh: [mu, mv], px, lip: 0, shade: 0, holes: true,
      skin(q, u, v, S, T, o) {
        const w = (u - 0.5) * 2 * wide, a = Math.abs(w), top = upper(a), low = bottom(a), y = mix(top + 0.002, mix(jaw + 0.006, low, 0.35 + 0.65 * f), Math.pow(v, 0.9)), x = Math.sin(w) * 0.09;
        // Strands: long thin noise that follows the growth, a little wavy; each has its own length.
        const wave = u * 230 + 2.2 * noise(u * 9, v * 3, 9) + 0.5 * noise(u * 40, v * 16, 4), st = noise(wave, v * 6, 11 + k * 7) * 0.5 + 0.5, fine = noise(wave * 2.1, v * 19, 5 + k) * 0.5 + 0.5, lock = noise(wave * 0.23, v * 2.2, 31 + k) * 0.5 + 0.5, hair = 0.4 * st + 0.35 * fine + 0.25 * lock;
        const mouth = 1 - step(0.8, 1.2, Math.hypot(x / 0.026, (y - lip + 0.0045) / 0.0078)), edge = Math.min(step(-0.003, mix(0.0005, 0.016, step(0.15, 0.5, a)), top - y), step(0, 0.09, wide - a), 1 - step(1 - 0.05 - ragged * 0.4, 1, v) * (0.75 + 0.25 * f)) * (1 - mouth), dense = mix(1.25, 0.62, f) * edge;
        q.hole = hair > dense ? 1 : 0; if (k === 0 && edge > 0.9) q.hole = 0;
        const light = 0.45 + 0.95 * hair, t2 = clamp(step(0.2, 1, v) + 0.9 * (fine - 0.5)); for (let c = 0; c < 3; c++) q.color[c] = mix(color[c], (tip || color)[c], t2) * light * mix(0.6, 1.1, f); q.rough = 0.86; q.h = hair * 0.0014; void o;
      },
    });
    g.weights = onHead; g.two = true; if (long > 0.02) g.hides = (v) => { const P = body.positions, y = P[v * 3 + 1]; return body.region[v] === 'Head' && P[v * 3 + 2] > 0.045 && y < lip - 0.013 && y > jaw - 0.012; }; out.push(g);
  }
  return out;
}

/**
 * Hair combed tight to the head from a parting (`parting` = 0) or straight back (null), gathered at the nape into a `plait` down the back or a `bun`.
 * `grey`: share of grey strands, more of them at the temples.
 */
export function combed(body, { color = [0.05, 0.043, 0.04], grey = 0, parting = 0, plait = 0.42, bun = 0 } = {}) {
  const h = skull(body), tail = [], tint = (q, hair, g) => { const k = step(1 - g, 1.02 - g * 0.4, hair); for (let c = 0; c < 3; c++) q.color[c] = mix(color[c], 0.5, k) * (0.55 + 0.75 * hair); q.rough = 0.46 + 0.2 * k; };
  const edge = hairline(h);
  const s = dome(h, { edge, top: h.top + 0.012, round: 2.25, fill: (v, w) => 0.0028 + 0.009 * step(1, 0.62, v) + 0.004 * step(1.6, 2.6, Math.abs(w)) * step(0.3, 0.8, v) });
  const part = (u, v) => { const w = s.wOf(u); return parting === null || Math.abs(w) > 1.7 ? 9 : Math.abs(Math.sin(w)) * v * 0.1; };
  s.push((u, v) => -0.003 * line(part(u, v), 0.006, 0.006));
  const g = bake(s, {
    slot: 'hair', name: 'combed hair', mesh: [36, 14], px: [384, 256], lip: 0, shade: 0.8, holes: true,
    skin(q, u, v, S, T) {
      const w = s.wOf(u), a = Math.abs(w), flow = parting === null ? w * 26 : v * 60 - a * 13 * step(0, 1.2, a), wave = flow * 2.4 + 1.2 * noise(u * 26, v * 7, 3), hair = 0.6 * (noise(wave, u * 7 + v * 2, 5) * 0.5 + 0.5) + 0.4 * (noise(wave * 2.7, u * 12, 8) * 0.5 + 0.5);
      tint(q, hair, grey * (1 + step(1.7, 0.9, Math.abs(a - 1.1) + 0.6))); q.h = 0.0009 * hair; const p = part(u, v); if (p < 0.0022) { q.color[0] = 0.34; q.color[1] = 0.21; q.color[2] = 0.15; q.rough = 0.7; } q.shade *= 1 - 0.25 * line(p - 0.003, 0.002);
      if (v > 0.93 && noise(u * 330, v * 9, 4) * 0.5 + 0.5 < (v - 0.93) / 0.07 * 1.15) q.hole = 1; void S; void T;
    },
  });
  g.hides = (v) => { const P = body.positions; return body.region[v] === 'Head' && Math.abs(P[v * 3]) < 0.078 && P[v * 3 + 1] > edge(Math.atan2(P[v * 3], P[v * 3 + 2] - h.mid)) + 0.022; };
  g.two = true; tail.push(g);
  const nape = [0, h.ear - 0.055, h.tube.point(h.ear - 0.055, Math.PI, h.tube.radius(h.ear - 0.055, Math.PI))[2] - 0.004];
  if (plait) { // three strands: each shows as a row of lobes that slips under its neighbour
    const path = along([nape, [0.012, nape[1] - 0.06, nape[2] - 0.045], [0.03, nape[1] - 0.2, nape[2] - 0.075], [0.035, nape[1] - plait, nape[2] - 0.07]], [0, 0, -1], 0.05), n = Math.round(plait / 0.021);
    const lobe = (u, v) => { const w = (u - 0.5) * TURN, side = Math.sin(w) > 0 ? 0.5 : 0, k = v * n + side + 0.55 * Math.abs(Math.sin(w)), f = k - Math.floor(k); return { f, k: Math.floor(k), swell: Math.pow(Math.sin(Math.PI * clamp(f, 0.01, 0.99)), 0.6), mid: Math.abs(Math.sin(w)) }; };
    const t = new Sheet(48, 260, true, (u, v) => { const { o, up, front } = path(v * path.total), w = (u - 0.5) * TURN, r = mix(0.021, 0.011, v) * step(0, 0.05, v) * mix(1, 0.6, step(0.93, 1, v)) + 0.002, x = Math.sin(w) * r * 1.25, z = Math.cos(w) * r * 0.85, right = [up[1] * front[2] - up[2] * front[1], up[2] * front[0] - up[0] * front[2], up[0] * front[1] - up[1] * front[0]], l = lobe(u, v), d = v < 0.93 ? 0.0055 * (l.swell - 0.6) * (1 - 0.35 * v) : 0; return [0, 1, 2].map((c) => o[c] + right[c] * x * (1 + d / r) + front[c] * z * (1 + d / r)); });
    const b = bake(t, { slot: 'hair', name: 'plait', mesh: [10, 44], px: [96, 384], lip: 0.004, shade: 1.6, skin(q, u, v, S, T) { const l = lobe(u, v), hair = noise((u * 60 + (Math.sin((u - 0.5) * TURN) > 0 ? 1 : -1) * v * 260) * 0.9, v * 30, 6) * 0.5 + 0.5; tint(q, hair, grey); q.h = 0.0007 * hair; q.shade *= 0.55 + 0.5 * l.swell; if (v > 0.905 && v < 0.935) { q.color[0] = 0.35; q.color[1] = 0.05; q.color[2] = 0.1; q.h += 0.001; } void S; void T; } });
    const P = b.positions; b.weights = (v) => { const y = P[v * 3 + 1], k = step(nape[1] - 0.01, nape[1] - 0.13, y); return [['Head', 1 - k], ['UpperTorso', k]].filter((q) => q[1] > 0.002); }; tail.push(b);
  }
  if (bun) {
    const c = [0, h.ear + 0.03, h.tube.point(h.ear + 0.03, Math.PI, h.tube.radius(h.ear + 0.03, Math.PI))[2] - bun * 0.72], t = new Sheet(72, 60, true, (u, v) => { const w = (u - 0.5) * TURN, a = v * Math.PI, r = bun * (1 + 0.07 * Math.sin(w * 2 + a * 5)); return [c[0] + Math.sin(w) * Math.sin(a) * r, c[1] + Math.cos(a) * r, c[2] + Math.cos(w) * Math.sin(a) * r * 0.9]; });
    tail.push(bake(t, { slot: 'hair', name: 'bun', mesh: [16, 10], px: [128, 96], lip: 0, skin(q, u, v) { const k = u * 34 + v * 22, hair = 0.6 * (noise(k * 2, v * 4, 3) * 0.5 + 0.5) + 0.4 * (0.5 + 0.5 * Math.sin(k * 1.1)); tint(q, hair, grey); q.h = 0.0014 * hair; } }));
  }
  for (const p of tail) p.weights ||= onHead; return tail;
}

/** The hairline all round the head: brow, temples, in front of the ears, nape. */
const hairline = (h) => (w) => { const a = Math.abs(w), top = h.hair[0] - 0.004; return mix(mix(mix(top, top - 0.012, step(0.2, 0.6, a)), h.ear - 0.012, step(0.72, 1.12, a)), h.ear - 0.07, step(1.62, 2.1, a)); };

/**
 * A barber's fade: skin at the ears and the nape, growing denser upwards. `top`: metres of hair on top (0 = under a cap, only the sides show). `curl`: 0 straight, 1 tight curls.
 */
export function fade(body, { color = [0.05, 0.04, 0.035], top = 0.02, curl = 0.4, high = 0.5 } = {}) {
  const h = skull(body), edge = hairline(h), out = [];
  const s = dome(h, { edge, top: h.top + 0.004, round: 2.25, fill: () => 0.0028 }), side = (w, y) => step(0.5, 0.8, Math.abs(w)) * (1 - step(0.02, 0.02 + 0.075 * high * 1.6, y - edge(w)));
  const g = bake(s, {
    slot: 'hair', name: 'fade', mesh: [32, 12], px: [448, 256], lip: 0, shade: 0, holes: true,
    skin(q, u, v) {
      const w = s.wOf(u), y = mix(edge(w), h.top, Math.pow(Math.cos(clamp(v) * Math.PI / 2), 0.9)), dense = 1.1 - 1.0 * side(w, y), n = noise(u * 420, v * 190, 3) * 0.55 + noise(u * 190, v * 90, 6) * 0.25 + 0.5, rim = step(1, 0.985, v);
      q.hole = n > dense * rim + 0.02 ? 1 : 0; for (let c = 0; c < 3; c++) q.color[c] = color[c] * (0.8 + 0.5 * n); q.rough = 0.85; q.h = 0.0004 * n;
    },
  });
  out.push(g);
  if (top) { // short on top: a second layer that thins out towards the sides, broken up into small tufts
    const crown = (w) => { const a = Math.abs(w); return mix(h.hair[0] - 0.001, h.top - 0.05, step(0.4, 1.05, a)) - 0.004 * step(2.2, 3, a); };
    for (let k = 0; k < 3; k++) {
      const f = (k + 1) / 3, t = dome(h, { edge: crown, top: h.top + 0.004 + top * f, round: 2.2, fill: (v, w) => 0.003 + top * f * (0.35 * step(1, 0.5, v) + 0.35 * step(0.8, 0.2, Math.abs(w)) * step(1, 0.85, v)) });
      t.push((u, v) => top * 0.12 * fbm(u * 26, v * 10, 6, 26) * step(1, 0.8, v));
      out.push(bake(t, {
        slot: 'hair', name: `crop ${k}`, mesh: [24, 8], px: [448, 256], lip: 0, shade: 0.4, holes: true,
        skin(q, u, v) {
          const w = t.wOf(u), x = Math.sin(w) * v * 40, z = Math.cos(w) * v * 40, tuft = noise(x * 1.1 + curl * 1.6 * noise(x * 0.8, z * 0.8, 3), z * 1.1 + curl * 1.6 * noise(x * 0.8, z * 0.8, 5), 8) * 0.5 + 0.5, hair = 0.6 * tuft + 0.4 * (noise(x * 3.1, z * 3.1, 9) * 0.5 + 0.5);
          for (let c = 0; c < 3; c++) q.color[c] = color[c] * (0.35 + 1.1 * hair) * mix(0.6, 1.1, f); q.rough = 0.8; q.h = 0.002 * hair; q.hole = hair < mix(0.2, 0.52, f) + 0.6 * step(0.8, 1, v) * mix(0.5, 1, f) ? 1 : 0;
        },
      }));
    }
  }
  const P = body.positions, hides = (v) => body.region[v] === 'Head' && P[v * 3 + 1] > edge(Math.atan2(P[v * 3], P[v * 3 + 2] - h.mid)) + 0.03 + 0.045 * step(0.5, 0.8, Math.abs(Math.atan2(P[v * 3], P[v * 3 + 2] - h.mid)));
  for (const p of out) { p.weights = onHead; p.two = true; p.hides = hides; } return out;
}

/** Rings or studs in the ears; `size`: radius of the ring in metres. */
export function earrings(body, { size = 0.02, thick = 0.0016, color = [0.88, 0.64, 0.26] } = {}) {
  const P = body.positions, f = face(body); let lobe = null; // lowest point of the ear that still stands off the cheek
  for (let v = 0; v < P.length / 3; v++) if (body.region[v] === 'Head' && P[v * 3] > 0.068 && P[v * 3 + 1] > f.mouth && P[v * 3 + 1] < f.brow && P[v * 3 + 2] < 0.03 && (!lobe || P[v * 3 + 1] < lobe[1])) lobe = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  const c = [lobe[0] + 0.001, lobe[1] + 0.004 - size, lobe[2]], s = new Sheet(12, 48, true, (u, v) => { const a = u * TURN, b = v * TURN, r = size + thick * Math.cos(a); return [c[0] + thick * Math.sin(a) + 0.12 * size * (1 + Math.cos(b)) * -0.3, c[1] + Math.cos(b) * r, c[2] + Math.sin(b) * r]; });
  const g = bake(s, { slot: 'head', name: 'earring', mesh: [5, 16], px: [16, 32], lip: 0, shade: 0, skin(q) { for (let k = 0; k < 3; k++) q.color[k] = color[k]; q.metal = 1; q.rough = 0.22; } });
  g.weights = onHead; g.two = true; return [g, mirror(g, 'earring right')];
}
