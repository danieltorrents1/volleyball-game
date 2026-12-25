// The tape measure: how big is the body round a straight axis, slice by slice. Cloth spans hollows instead of following them, so each slice is
// the outline of a string pulled tight round it (convex hull), as a radius for each direction.
import { clamp } from './cloth.mjs';

export const TURN = Math.PI * 2, ANGLES = 96;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Upright axis through (x, z(y)); t is the height. For trunk, legs, neck and head. */
export const upright = (x = 0, z = () => 0) => (t) => ({ o: [x, t, z(t)], up: [0, 1, 0], front: [0, 0, 1] });

/** Axis along the points of a limb, corners rounded by `round` metres; t is the distance from the first point, so "up" looks back to it. */
export function along(points, front = [0, 0, 1], round = 0.07, zero = 0) {
  const len = [0]; for (let i = 1; i < points.length; i++) len.push(len[i - 1] + Math.hypot(...sub(points[i], points[i - 1])));
  { const z = len[zero]; for (let i = 0; i < len.length; i++) len[i] -= z; } // t counts from this point
  const at = (t) => { let i = 1; while (i < points.length - 1 && t > len[i]) i++; const f = (t - len[i - 1]) / (len[i] - len[i - 1]); return points[i].map((x, k) => points[i - 1][k] + (x - points[i - 1][k]) * f); };
  const soft = (t) => { const o = [0, 0, 0]; for (let i = -4; i <= 4; i++) at(t + i / 4 * round).forEach((x, k) => { o[k] += x / 9; }); return o; };
  const f = (t) => { const up = unit(sub(soft(t - 0.01), soft(t + 0.01))), d = dot(front, up); return { o: soft(t), up, front: unit(front.map((x, k) => x - up[k] * d)) }; };
  f.total = len.at(-1); f.joints = len; return f;
}

const regionName = (body, v) => { const r = body.region[v]; return typeof r === 'number' ? body.segments[r] : r; };

function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) h.pop(); else break; } h.push(p); } h.pop(); return h; };
  return half(pts).concat(half(pts.slice().reverse()));
}

export class Tube {
  /** `axis(t)`: see above. `keep(body, v)`: which skin counts. */
  constructor(body, { axis, from, to, n = 48, keep }) {
    Object.assign(this, { from, to, n, r: new Float64Array((n + 1) * ANGLES), f: [] });
    for (let j = 0; j <= n; j++) { const { o, up, front } = axis(from + (to - from) * j / n); this.f.push({ o, up, front, right: cross(up, front) }); }
    const P = body.positions, F = body.faces, tri = [], at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    for (let i = 0; i < F.length; i += 3) { const v = [F[i], F[i + 1], F[i + 2]]; if (v.every((k) => keep(body, k))) tri.push(v.map(at)); }
    const got = [];
    for (let j = 0; j <= n; j++) {
      const pts = [], { o, up, right, front } = this.f[j];
      for (const q of tri) {
        const d = q.map((p) => dot(sub(p, o), up)); if ((d[0] < 0) === (d[1] < 0) && (d[1] < 0) === (d[2] < 0)) continue;
        for (let e = 0; e < 3; e++) {
          const i = (e + 1) % 3; if ((d[e] < 0) === (d[i] < 0)) continue;
          const f = d[e] / (d[e] - d[i]), p = sub(q[e].map((x, k) => x + (q[i][k] - x) * f), o); if (Math.hypot(...p) < 0.45) pts.push([dot(p, right), dot(p, front)]);
        }
      }
      if (pts.length < 6) continue;
      const h = hull(pts); let ok = true;
      for (let k = 0; k < ANGLES; k++) {
        const w = k / ANGLES * TURN, dx = Math.sin(w), dz = Math.cos(w); let best = 0;
        for (let e = 0; e < h.length; e++) {
          const a = h[e], b = h[(e + 1) % h.length], ex = b[0] - a[0], ez = b[1] - a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-12) continue;
          const s = (a[0] * ez - a[1] * ex) / den, m = (a[0] * dz - a[1] * dx) / den; if (s > 0 && m >= -1e-6 && m <= 1.000001) best = Math.max(best, s);
        }
        if (!best) ok = false; this.r[j * ANGLES + k] = best;
      }
      if (ok) got.push(j);
    }
    for (let j = 0; j <= n; j++) if (!got.includes(j)) { // beyond the ends: like the nearest good slice
      const g = got.reduce((a, b) => (Math.abs(b - j) < Math.abs(a - j) ? b : a), got[0]); this.r.copyWithin(j * ANGLES, g * ANGLES, (g + 1) * ANGLES);
    }
  }

  /** Radius at height t in direction w (0 = front, quarter turn = towards the left hand). */
  radius(t, w) {
    const y = clamp((t - this.from) / (this.to - this.from)) * this.n, j = Math.min(this.n - 1, Math.floor(y)), b = y - j;
    let x = w / TURN * ANGLES; x = ((x % ANGLES) + ANGLES) % ANGLES; const i = Math.floor(x) % ANGLES, a = x - Math.floor(x), i1 = (i + 1) % ANGLES, A = j * ANGLES, B = A + ANGLES;
    return (this.r[A + i] * (1 - a) + this.r[A + i1] * a) * (1 - b) + (this.r[B + i] * (1 - a) + this.r[B + i1] * a) * b;
  }

  /** Changes the table: f(radius, t, w). To let trousers know of the shoe, or a coat of the jumper below. */
  adjust(f) { for (let j = 0; j <= this.n; j++) for (let k = 0; k < ANGLES; k++) this.r[j * ANGLES + k] = f(this.r[j * ANGLES + k], this.from + (this.to - this.from) * j / this.n, k / ANGLES * TURN); return this; }

  /** Smooths along the axis and round it: cloth does not show every muscle. */
  soften(rt = 2, rw = 2) {
    const { n } = this;
    for (let q = 0; q < 2; q++) {
      const s = this.r.slice();
      for (let j = 0; j <= n; j++) for (let k = 0; k < ANGLES; k++) {
        let x = 0, c = 0; for (let a = -rt; a <= rt; a++) for (let b = -rw; b <= rw; b++) { x += s[clamp(j + a, 0, n) * ANGLES + (k + b + ANGLES) % ANGLES]; c++; }
        this.r[j * ANGLES + k] = x / c;
      }
    }
    return this;
  }

  frame(t) {
    const y = clamp((t - this.from) / (this.to - this.from)) * this.n, j = Math.min(this.n - 1, Math.floor(y)), b = y - j, A = this.f[j], B = this.f[j + 1], g = {}, past = t - clamp(t, Math.min(this.from, this.to), Math.max(this.from, this.to));
    for (const k of ['o', 'up', 'right', 'front']) g[k] = [0, 1, 2].map((c) => A[k][c] + (B[k][c] - A[k][c]) * b);
    if (past) for (let c = 0; c < 3; c++) g.o[c] += A.up[c] * past * Math.sign((B.o[0] - A.o[0]) * A.up[0] + (B.o[1] - A.o[1]) * A.up[1] + (B.o[2] - A.o[2]) * A.up[2]); // straight on beyond the ends
    return g;
  }

  point(t, w, r) {
    const { o, right, front } = this.frame(t), x = Math.sin(w) * r, z = Math.cos(w) * r;
    return [0, 1, 2].map((c) => o[c] + right[c] * x + front[c] * z);
  }

  /** Where a point is: height t, direction w, distance r from the axis. `near`: a height to start looking from. */
  locate(p, near) {
    const { n, f, from, to } = this, s = Math.sign(f[1].o.reduce((a, x, k) => a + (x - f[0].o[k]) * f[0].up[k], 0)) || 1;
    const d = (j) => { const g = f[j]; return ((p[0] - g.o[0]) * g.up[0] + (p[1] - g.o[1]) * g.up[1] + (p[2] - g.o[2]) * g.up[2]) * s; };
    let j = clamp(Math.floor((near - from) / (to - from) * n), 0, n - 1); // slices in order: d falls from + to -
    while (j < n - 1 && d(j + 1) > 0) j++;
    while (j > 0 && d(j) < 0) j--;
    const a = d(j), b = d(j + 1), q = clamp(a / (a - b || 1)), A = f[j], B = f[j + 1]; let x = 0, z = 0;
    for (let k = 0; k < 3; k++) { const e = p[k] - A.o[k] - (B.o[k] - A.o[k]) * q; x += e * (A.right[k] + (B.right[k] - A.right[k]) * q); z += e * (A.front[k] + (B.front[k] - A.front[k]) * q); }
    return { t: from + (j + q) / n * (to - from), w: Math.atan2(x, z), r: Math.hypot(x, z), x, z, j, q };
  }

  /** Keeps a point between `min` and `max` metres off the body. */
  collide(p, min, max = 9, near = p[1]) {
    const l = this.locate(p, near), R = this.radius(l.t, l.w), f = l.r < R + min ? (R + min) / Math.max(l.r, 1e-6) : l.r > R + max ? (R + max) / l.r : 1; if (f === 1) return false;
    const e = f - 1, A = this.f[l.j], B = this.f[l.j + 1];
    for (let k = 0; k < 3; k++) p[k] += (A.right[k] + (B.right[k] - A.right[k]) * l.q) * l.x * e + (A.front[k] + (B.front[k] - A.front[k]) * l.q) * l.z * e;
    return true;
  }
}

/** The tubes every garment starts from. `legs`: how far down a long garment has to go round both legs. */
export function measures(body) {
  const J = (n) => body.joints[n], inn = (...n) => { const s = new Set(n); return (b, v) => s.has(regionName(b, v)); };
  const mid = (t) => 0.02 - 0.03 * clamp((t - 1.3) / 0.2) + 0.0 * t, S = (s) => [`${s}UpperLeg`, `${s}LowerLeg`];
  const trunk = (...n) => { const a = inn(...n), b = inn('LeftUpperArm', 'RightUpperArm'); return (g, v) => a(g, v) || (Math.abs(g.positions[v * 3]) < 0.218 && b(g, v)); }; // the shoulders belong to it, the arms do not
  const arm = along([[0.1, 1.395, 0.002], J('LeftUpperArm'), J('LeftLowerArm'), J('LeftHand')], [0, 0, 1], 0.07, 1); // begins inside the chest, so that a sleeve comes out of the shoulder level, not upwards
  return {
    arm: Object.assign(new Tube(body, { axis: arm, from: -0.13, to: arm.total + 0.05, n: 60, keep: inn('LeftUpperArm', 'LeftLowerArm', 'LeftHand') }), { joints: arm.joints.slice(1) }),
    torso: new Tube(body, { axis: upright(0, mid), from: 0.8, to: 1.56, n: 76, keep: trunk('UpperTorso', 'LowerTorso', 'LeftUpperLeg', 'RightUpperLeg') }),
    skirt: new Tube(body, { axis: upright(0, mid), from: 0.05, to: 1.56, n: 151, keep: trunk('UpperTorso', 'LowerTorso', ...S('Left'), ...S('Right')) }),
    leg: new Tube(body, { axis: upright(0.1), from: 0.04, to: 1.16, n: 112, keep: (b, v) => b.positions[v * 3] > -0.0005 && inn('LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'LowerTorso', 'UpperTorso')(b, v) }),
    neck: new Tube(body, { axis: upright(0, () => 0), from: 1.44, to: 1.62, n: 36, keep: (b, v) => Math.hypot(b.positions[v * 3], b.positions[v * 3 + 2]) < 0.1 }),
  };
}

/** Cloth that hangs free does not come back in below the widest place: it falls straight down from there. */
export function falling(tube, from = 0.9) {
  const t = Object.assign(Object.create(Object.getPrototypeOf(tube)), tube, { r: tube.r.slice() }), dy = (t.to - t.from) / t.n;
  for (let j = t.n - 1; j >= 0; j--) if (t.from + j * dy < from) for (let k = 0; k < ANGLES; k++) t.r[j * ANGLES + k] = Math.max(t.r[j * ANGLES + k], t.r[(j + 1) * ANGLES + k] - 0.035 * dy);
  return t;
}

/** The measures of somebody who already wears `pieces`: what goes over them is cut to fit over them. */
export function over(m, pieces) {
  const out = { ...m }, take = (key, list) => {
    if (!list.length) return; const old = m[key], tube = Object.assign(Object.create(Object.getPrototypeOf(old)), old, { r: old.r.slice() });
    const all = { positions: [], faces: [] }; for (const g of list) { const at = all.positions.length / 3; for (const x of g.positions) all.positions.push(x); for (const f of g.faces) all.faces.push(f + at); } // both legs together, or a groove runs down the middle
    const P = all.positions; let lo = 9, hi = -9; for (let i = 0; i < P.length; i += 3) { const t = key === 'arm' ? old.locate([P[i], P[i + 1], P[i + 2]], 0.2).t : P[i + 1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    const n = new Tube(all, { axis: (t) => old.frame(t), from: old.from, to: old.to, n: old.n, keep: () => true });
    for (let j = 0; j <= old.n; j++) { const t = old.from + (old.to - old.from) * j / old.n; if (t < lo - 0.005 || t > hi - 0.004) continue; for (let k = 0; k < ANGLES; k++) tube.r[j * ANGLES + k] = Math.max(tube.r[j * ANGLES + k], n.r[j * ANGLES + k]); }
    if (key !== 'arm') { // no steps where a waistband ends below: the cloth above slopes off gently
      const dt = Math.abs(old.to - old.from) / old.n, reach = Math.round(0.06 / dt), high = Math.min(old.n, Math.round((1.4 - old.from) / dt));
      for (let pass = 0; pass < 2; pass++) { const wide = tube.r.slice(); for (let j = 0; j <= high; j++) for (let k = 0; k < ANGLES; k++) { let sum = 0, n = 0, top = 0; for (let i = Math.max(0, j - reach); i <= Math.min(old.n, j + reach); i++) { const q = wide[i * ANGLES + k], c = reach + 1 - Math.abs(i - j); sum += q * c; n += c; top = Math.max(top, q); } const at = j * ANGLES + k, f = Math.min(1, (high - j) / (reach * 2.5)); tube.r[at] += (Math.max(sum / n, pass ? 0 : top - 0.004) - tube.r[at]) * f; } }
    }
    out[key] = tube;
  };
  const trunk = pieces.filter((g) => /body|jacket|skirt|trousers/.test(g.slot) && !/sleeve|collar/.test(g.name)); take('torso', trunk); take('skirt', trunk);
  take('arm', pieces.filter((g) => /sleeve/.test(g.name) && !g.mirrored)); return out;
}

/** Landmarks of the face as [height, depth]: vertices of the source down the middle of the face, the same on every body. */
export function face(body) {
  const P = body.positions, at = (v) => [P[v * 3 + 1], P[v * 3 + 2]], h = (v) => P[v * 3 + 1]; let top = 0;
  for (let v = 0; v < P.length / 3; v++) if (body.region[v] === 'Head') top = Math.max(top, h(v));
  return { nose: at(294), under: at(343), mouth: (h(474) + h(493)) / 2, chin: at(5162), jaw: h(5296), throat: at(991), brow: h(227), hair: at(251), top };
}
