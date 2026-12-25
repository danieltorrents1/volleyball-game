// Geometry for the people: joins pieces, makes them lighter step by step without tearing their textures, and cuts
// them at the joints. A mesh here is { pos, uv, normal, tris, piece, weights } with one entry per corner that needs
// one of its own; `same[v]` names the first vertex at the same place.
import { BONES } from './skeleton.mjs';

const N = BONES.length;

/** Finds the nearest of many points, with a grid. */
export class Near {
  constructor(p, cell = 0.03, use = null) {
    this.p = p;
    this.cell = cell;
    this.grid = new Map();
    for (let v = 0; v < p.length / 3; v++) {
      if (use && !use(v)) continue;
      const k = this.key(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
      const l = this.grid.get(k);
      if (l) l.push(v);
      else this.grid.set(k, [v]);
    }
  }

  key(x, y, z, dx = 0, dy = 0, dz = 0) {
    const c = this.cell;
    return (Math.floor(x / c) + dx + 500) * 1e6 + (Math.floor(y / c) + dy + 500) * 1e3 + Math.floor(z / c) + dz + 500;
  }

  /** All points in reach as [index, distance 0..1 of the reach], which is `r` beyond the nearest one. */
  around(x, y, z, r) {
    this.find(x, y, z);
    const far = this.d + r;
    const n = Math.ceil(far / this.cell);
    const out = [];
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) {
      for (const v of this.grid.get(this.key(x, y, z, a, b, c)) || []) {
        const d = Math.hypot(this.p[v * 3] - x, this.p[v * 3 + 1] - y, this.p[v * 3 + 2] - z);
        if (d < far) out.push([v, d / far]);
      }
    }
    return out;
  }

  /** Index of the nearest point; its distance is left in `this.d`. */
  find(x, y, z, far = 12) {
    let best = -1;
    let d = 1e9;
    for (let r = 0; r <= far; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== r) continue;
        for (const v of this.grid.get(this.key(x, y, z, a, b, c)) || []) {
          const q = Math.hypot(this.p[v * 3] - x, this.p[v * 3 + 1] - y, this.p[v * 3 + 2] - z);
          if (q < d) { d = q; best = v; }
        }
      }
      if (best >= 0 && d <= r * this.cell) break;
    }
    this.d = d;
    return best;
  }
}

/** Smooth normals of a plain triangle list. */
export function normals(pos, tris) {
  const n = new Float64Array(pos.length);
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i] * 3, tris[i + 1] * 3, tris[i + 2] * 3];
    const [ux, uy, uz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const [vx, vy, vz] = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let o = 0; o < n.length; o += 3) {
    const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1;
    n[o] /= l; n[o + 1] /= l; n[o + 2] /= l;
  }
  return n;
}

/** Makes one mesh of pieces { positions, normal, tris, uvTris, uv, weights (rows of N) }. uv is in pixels of the atlas already. */
export function join(pieces) {
  const m = { pos: [], uv: [], normal: [], tris: [], piece: [], from: [], same: [], weights: null };
  const rows = [];
  const places = new Map(); // halves of a garment that are sewn together are one surface: the same place, whatever the piece
  pieces.forEach((p, k) => {
    const seen = new Map();
    const first = new Map();
    for (let i = 0; i < p.tris.length; i++) {
      const v = p.tris[i];
      const id = v * 1048576 + p.uvTris[i];
      let o = seen.get(id);
      if (o === undefined) {
        o = m.piece.length;
        seen.set(id, o);
        if (!first.has(v)) {
          const at = [0, 1, 2].map((c) => Math.round(p.positions[v * 3 + c] * 10000)).join();
          if (!places.has(at)) places.set(at, o);
          first.set(v, places.get(at));
        }
        m.same.push(first.get(v));
        m.piece.push(k);
        m.from.push(v);
        for (let c = 0; c < 3; c++) {
          m.pos.push(p.positions[v * 3 + c]);
          m.normal.push(p.normal[v * 3 + c]);
        }
        m.uv.push(p.uv[p.uvTris[i] * 2], p.uv[p.uvTris[i] * 2 + 1]);
        rows.push(m.same[o] < o ? rows[m.same[o]] : p.weights.subarray(v * N, v * N + N));
      }
      m.tris.push(o);
    }
  });
  m.weights = rows;
  return m;
}

/**
 * Takes away triangles one edge at a time, where it shows least (quadric error), until each of `goals` is reached.
 * Corners only ever move onto a neighbour, so all levels share the vertices. care[v]: how much a vertex matters, from HOLD
 * on it stays in every size: pupils are small, and a face is lost without them.
 * until[v]: the last level that still has the piece it belongs to. If the mesh was cut before (see `slice`), what lies on
 * the edge of a cut only moves along it. Every result knows which triangles of the full mesh it still has (`kept`).
 */
const HOLD = 200;
export function lighter(m, goals, care, until = null) {
  const ring = m.ring || null;
  const n = m.piece.length;
  const Q = new Float64Array(n * 10);
  const tris = Int32Array.from(m.tris);
  const alive = new Uint8Array(tris.length / 3).fill(1);
  const at = Array.from({ length: n }, () => []); // triangles round each place
  const S = m.same;
  const P = m.pos;
  const plane = (v, a, b, c, d, w) => {
    const o = S[v] * 10;
    const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let i = 0; i < 10; i++) Q[o + i] += q[i] * w;
  };
  const cross = (a, b, c) => {
    const [ux, uy, uz] = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
    const [vx, vy, vz] = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  const edges = new Map();
  let left = 0;
  for (let t = 0; t < alive.length; t++) {
    const v = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    if (S[v[0]] === S[v[1]] || S[v[1]] === S[v[2]] || S[v[0]] === S[v[2]]) { alive[t] = 0; continue; }
    left++;
    const c = cross(...v);
    const l = Math.hypot(...c) || 1e-12;
    const [a, b, d] = c.map((x) => x / l);
    const k = -(a * P[v[0] * 3] + b * P[v[0] * 3 + 1] + d * P[v[0] * 3 + 2]);
    for (let i = 0; i < 3; i++) {
      at[S[v[i]]].push(t);
      plane(v[i], a, b, d, k, l * care[v[i]]);
      const [e, f] = [v[i], v[(i + 1) % 3]];
      const id = Math.min(S[e], S[f]) * n + Math.max(S[e], S[f]);
      const was = edges.get(id);
      const wedge = e < f ? `${e},${f}` : `${f},${e}`;
      if (!was) edges.set(id, { e, f, n: [a, b, d], wedge, open: true });
      else was.open = was.wedge !== wedge;
    }
  }
  // An open edge or a seam in the texture stays where it is: a plane upright on the surface holds it.
  for (const { e, f, n: s, open } of edges.values()) {
    if (!open) continue;
    const d = [P[f * 3] - P[e * 3], P[f * 3 + 1] - P[e * 3 + 1], P[f * 3 + 2] - P[e * 3 + 2]];
    const c = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const l = Math.hypot(...c) || 1e-12;
    const [a, b, g] = c.map((x) => x / l);
    const k = -(a * P[e * 3] + b * P[e * 3 + 1] + g * P[e * 3 + 2]);
    for (const v of [e, f]) plane(v, a, b, g, k, l * l * 3 * care[v]);
  }
  const heap = [];
  const push = (x) => {
    heap.push(x);
    let i = heap.length - 1;
    while (i && heap[(i - 1) >> 1][0] > heap[i][0]) {
      const j = (i - 1) >> 1;
      [heap[i], heap[j]] = [heap[j], heap[i]];
      i = j;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let j = i * 2 + 1;
        if (j >= heap.length) break;
        if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++;
        if (heap[i][0] <= heap[j][0]) break;
        [heap[i], heap[j]] = [heap[j], heap[i]];
        i = j;
      }
    }
    return top;
  };
  const stamp = new Int32Array(n);
  const costOf = (u, v) => {
    const [x, y, z] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    let e = 0;
    for (const o of [u * 10, v * 10]) {
      e += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9];
    }
    const d = Math.hypot(P[u * 3] - x, P[u * 3 + 1] - y, P[u * 3 + 2] - z);
    return Math.max(0, e) + d * d * d * d * 0.02 * care[u];
  };
  const offer = (u) => {
    const seen = new Set();
    for (const t of at[u]) if (alive[t]) for (let i = 0; i < 3; i++) seen.add(S[tris[t * 3 + i]]);
    seen.delete(u);
    for (const v of seen) {
      push([costOf(u, v), u, v, stamp[u], stamp[v]]);
      push([costOf(v, u), v, u, stamp[v], stamp[u]]);
    }
  };
  for (const { e, f } of edges.values()) {
    push([costOf(S[e], S[f]), S[e], S[f], 0, 0]);
    push([costOf(S[f], S[e]), S[f], S[e], 0, 0]);
  }
  const held = (u, v) => care[u] >= HOLD || (ring && ring[u] && ring[u] !== ring[v]);
  const out = [];
  for (const [level, goal] of goals.entries()) {
    if (until) for (let t = 0; t < alive.length; t++) if (alive[t] && until[tris[t * 3]] < level) { alive[t] = 0; left--; }
    while (left > goal && heap.length) {
      const [, u, v, su, sv] = pop();
      if (stamp[u] !== su || stamp[v] !== sv || stamp[u] < 0 || held(u, v)) continue;
      const map = new Map();
      const shared = [];
      const stay = [];
      let ok = true;
      for (const t of at[u]) {
        if (!alive[t]) continue;
        const c = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
        const a = c.find((x) => S[x] === u);
        const b = c.find((x) => S[x] === v);
        if (b === undefined) stay.push(t);
        else {
          shared.push(t);
          if (map.has(a) && map.get(a) !== b) ok = false;
          map.set(a, b);
        }
      }
      if (!shared.length) continue;
      for (const t of stay) {
        const c = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
        const i = c.findIndex((x) => S[x] === u);
        if (!map.has(c[i])) { ok = false; break; }
        const before = cross(...c);
        c[i] = map.get(c[i]);
        const after = cross(...c);
        const l = Math.hypot(...before) * Math.hypot(...after);
        if (before[0] * after[0] + before[1] * after[1] + before[2] * after[2] < 0.35 * l || l < 1e-16) { ok = false; break; }
      }
      if (!ok) continue;
      for (const t of shared) { alive[t] = 0; left--; }
      for (const t of stay) {
        for (let i = 0; i < 3; i++) if (S[tris[t * 3 + i]] === u) tris[t * 3 + i] = map.get(tris[t * 3 + i]);
        at[v].push(t);
      }
      for (let i = 0; i < 10; i++) Q[v * 10 + i] += Q[u * 10 + i];
      at[v] = at[v].filter((t) => alive[t]);
      stamp[u] = -1;
      stamp[v]++;
      offer(v);
    }
    const kept = [];
    for (let t = 0; t < alive.length; t++) if (alive[t]) kept.push(t);
    out.push(Object.assign(kept.flatMap((t) => [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]]), { kept }));
  }
  return out;
}

/**
 * Cuts a mesh at the joints before it is made lighter, so that every size has the same clean edges and no splinters
 * along them. Returns a mesh like that of `join` with the segment of every triangle and, for corners that lie on a cut,
 * `ring`: the number of that cut.
 */
export function slice(m, list, near = 0.004) {
  const count = m.piece.length;
  const pos = [...m.pos];
  // What nearly lies on the plane already is put on it.
  const on = new Array(count).fill(null);
  for (const c of list) for (let v = 0; v < count; v++) {
    let w = 0;
    for (let b = 0; b < N; b++) if (c.gone[b]) w += m.weights[v][b];
    if (w < 0.015 || w > 0.985 || (c.side && pos[v * 3] * c.side < -0.001)) continue;
    const d = [0, 1, 2].reduce((s, k) => s + (m.pos[v * 3 + k] - c.p[k]) * c.n[k], 0);
    if (Math.abs(d) > near) continue;
    for (let k = 0; k < 3; k++) pos[v * 3 + k] = m.pos[v * 3 + k] - d * c.n[k];
    on[v] = c;
  }
  const { faces, extra } = split({ ...m, pos, on }, m.tris, list);
  const out = { pos, uv: [...m.uv], normal: [...m.normal], piece: [...m.piece], from: [...m.from], same: [...m.same], weights: [...m.weights], ring: on.map((c) => list.indexOf(c) + 1), tris: [], segment: [] };
  const places = new Map();
  for (const e of extra) {
    const v = out.piece.length;
    const mix = (from, n) => Array.from({ length: n }, (_, k) => from[e.a * n + k] + (from[e.b * n + k] - from[e.a * n + k]) * e.t);
    const id = [out.same[e.a], out.same[e.b]].sort((x, y) => x - y).join();
    if (!places.has(id)) places.set(id, v);
    out.same.push(places.get(id));
    out.pos.push(...e.pos);
    out.uv.push(...mix(out.uv, 2));
    const normal = mix(out.normal, 3);
    const l = Math.hypot(...normal) || 1;
    out.normal.push(...normal.map((x) => x / l));
    out.piece.push(out.piece[e.a]);
    out.from.push(-1);
    out.weights.push(e.weights);
    out.ring.push(list.indexOf([...e.cuts][0]) + 1);
  }
  for (const f of faces) { out.tris.push(...f.v); out.segment.push(f.s); }
  return out;
}

const RT = Math.SQRT1_2;
/** Where a person can be cut: the segment that falls, a point of the plane, its normal (towards what falls) and the picture for the flesh. */
export function cuts(rest) {
  const at = (name) => rest.find((b) => b.name === name);
  const list = [{ segment: 'Head', stays: 'Neck', p: [0, 1.535, 0], n: [0, RT * 1.38, RT * 0.3], kind: 'neck' }];
  for (const [S, s] of [['Right', -1], ['Left', 1]]) {
    const limb = (name, stays, kind, p = null, n = null) => {
      const b = at(S + name);
      list.push({ segment: S + name, stays: S + stays, p: p || b.rest, n: n || at(S + stays).frame[1].map((v) => -v), kind, mirror: s > 0 });
    };
    limb('UpperArm', 'Clavicle', 'shoulder', [s * 0.26, 1.41, 0], [s * 0.92, -0.39, 0]);
    limb('LowerArm', 'UpperArm', 'elbow');
    limb('Hand', 'LowerArm', 'wrist');
    limb('UpperLeg', 'UpperLeg', 'hip', [s * 0.1, 0.895, 0], [s * 0.5, -0.866, 0]);
    Object.assign(list.at(-1), { stays: 'LowerTorso', side: s });
    limb('LowerLeg', 'UpperLeg', 'knee');
    limb('Foot', 'LowerLeg', 'ankle');
  }
  list.push({ segment: 'LowerTorso', stays: 'Spine', p: [0, 1.1, 0], n: [0, -1, 0], kind: 'waist' });
  for (const c of list) {
    const l = Math.hypot(...c.n);
    c.n = c.n.map((v) => v / l);
    // Every bone that goes with the piece. The waist works the other way round: hips and legs are the piece.
    c.gone = BONES.map((b) => {
      for (let q = b; q; q = BONES.find((x) => x.name === q.parent)) {
        if (c.segment === 'LowerTorso') { if (q.name === 'Spine') return false; } else if (q.name === c.segment) return true;
      }
      return c.segment === 'LowerTorso';
    });
  }
  return list;
}

/** Splits the triangles at every cut. Returns { tris, extra } where extra are new vertices { a, b, t } between two old ones. */
export function split(m, tris, list) {
  const extra = [];
  const count = m.piece.length;
  const val = (v) => (v < count ? null : extra[v - count]);
  const pos = (v, k) => { const e = val(v); return e ? e.pos[k] : m.pos[v * 3 + k]; };
  const row = (v) => { const e = val(v); return e ? e.weights : m.weights[v]; };
  let faces = [];
  for (let i = 0; i < tris.length; i += 3) faces.push({ v: [tris[i], tris[i + 1], tris[i + 2]], s: 'UpperTorso' });
  const order = [...list].sort((a, b) => a.gone.filter(Boolean).length - b.gone.filter(Boolean).length).reverse();
  // From the trunk outwards, so that the last word has the outermost segment.
  for (const c of [...order.filter((x) => x.segment === 'LowerTorso'), ...order.filter((x) => x.segment !== 'LowerTorso')]) {
    const memo = new Map();
    const d = (v) => {
      let x = memo.get(v);
      if (x !== undefined) return x;
      let w = 0;
      const r = row(v);
      for (let b = 0; b < N; b++) if (c.gone[b]) w += r[b];
      const e = val(v);
      if ((e && e.cuts.has(c)) || (m.on && m.on[v] === c)) x = 0;
      else {
        x = (pos(v, 0) - c.p[0]) * c.n[0] + (pos(v, 1) - c.p[1]) * c.n[1] + (pos(v, 2) - c.p[2]) * c.n[2];
        if (w > 0.985) x = Math.max(x, 1e-4);
        // Round the neck the plane alone decides; elsewhere it also runs through parts that do not belong to the limb.
        if (w < 0.015 && c.kind !== 'neck') x = Math.min(x, -1e-4);
        if (c.side && pos(v, 0) * c.side < -0.001) x = Math.min(x, -1e-4);
        if (Math.abs(x) < 1e-5) x = 1e-5;
      }
      memo.set(v, x);
      return x;
    };
    const made = new Map();
    const middle = (a, b) => {
      const id = a < b ? `${a},${b}` : `${b},${a}`;
      let v = made.get(id);
      if (v === undefined) {
        const t = d(a) / (d(a) - d(b));
        const mix = (f) => f(a) + (f(b) - f(a)) * t;
        const w = new Float32Array(N);
        const [ra, rb] = [row(a), row(b)];
        for (let k = 0; k < N; k++) w[k] = ra[k] + (rb[k] - ra[k]) * t;
        const e = { a, b, t, pos: [0, 1, 2].map((k) => mix((x) => pos(x, k))), weights: w, cuts: new Set([c]) };
        v = count + extra.length;
        extra.push(e);
        made.set(id, v);
      }
      return v;
    };
    const next = [];
    for (const f of faces) {
      const s = f.v.map(d);
      const up = s.filter((x) => x > 0).length;
      const down = s.filter((x) => x < 0).length;
      if (!down) { next.push({ v: f.v, s: up ? c.segment : f.s }); continue; }
      if (!up) { next.push(f); continue; }
      const poly = { 1: [], [-1]: [] };
      for (let i = 0; i < 3; i++) {
        const [a, b] = [f.v[i], f.v[(i + 1) % 3]];
        const [x, y] = [s[i], s[(i + 1) % 3]];
        if (x >= 0) poly[1].push(a);
        if (x <= 0) poly[-1].push(a);
        if (x * y < 0) { const v = middle(a, b); poly[1].push(v); poly[-1].push(v); }
      }
      for (const k of [1, -1]) {
        for (let i = 1; i < poly[k].length - 1; i++) next.push({ v: [poly[k][0], poly[k][i], poly[k][i + 1]], s: k > 0 ? c.segment : f.s });
      }
    }
    faces = next;
  }
  return { faces, extra };
}

/** Radius of a cross-section round `c.p`, seen in 24 directions, from edges that cross the plane. Returns { o, u, w, r }. */
export function section(pos, tris, c, { weight, sectors = 24 } = {}) {
  const [n, p] = [c.n, c.p];
  // w points to the front of the body, u to the right hand of somebody who looks along the normal.
  const front = Math.abs(n[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1];
  const k = front[0] * n[0] + front[1] * n[1] + front[2] * n[2];
  let w = front.map((v, i) => v - n[i] * k);
  const l = Math.hypot(...w);
  w = w.map((v) => v / l);
  const u = [w[1] * n[2] - w[2] * n[1], w[2] * n[0] - w[0] * n[2], w[0] * n[1] - w[1] * n[0]];
  const d = (v) => (pos[v * 3] - p[0]) * n[0] + (pos[v * 3 + 1] - p[1]) * n[1] + (pos[v * 3 + 2] - p[2]) * n[2];
  const lines = [];
  for (let i = 0; i < tris.length; i += 3) {
    const t = [tris[i], tris[i + 1], tris[i + 2]];
    if (weight && !t.every(weight)) continue;
    const s = t.map(d);
    const at = [];
    for (let e = 0; e < 3; e++) {
      const [x, y] = [s[e], s[(e + 1) % 3]];
      if (x < 0 === y < 0) continue;
      const q = x / (x - y);
      const h = [0, 1, 2].map((j) => pos[t[e] * 3 + j] + (pos[t[(e + 1) % 3] * 3 + j] - pos[t[e] * 3 + j]) * q - p[j]);
      at.push([h[0] * u[0] + h[1] * u[1] + h[2] * u[2], h[0] * w[0] + h[1] * w[1] + h[2] * w[2]]);
    }
    if (at.length === 2) lines.push(at);
  }
  if (!lines.length) return null;
  let o = [0, 0];
  let sum = 0;
  for (const [a, b] of lines) {
    const q = Math.hypot(a[0] - b[0], a[1] - b[1]);
    o = [o[0] + (a[0] + b[0]) * q / 2, o[1] + (a[1] + b[1]) * q / 2];
    sum += q;
  }
  o = o.map((v) => v / sum);
  return { u, w, o, lines, r: (from) => {
    const r = new Float64Array(sectors);
    for (const [a, b] of lines) {
      for (let i = 0; i <= 6; i++) {
        const x = a[0] + (b[0] - a[0]) * i / 6 - from[0];
        const y = a[1] + (b[1] - a[1]) * i / 6 - from[1];
        const k = (Math.round((Math.atan2(y, x) / Math.PI / 2 + 1) * sectors)) % sectors;
        r[k] = Math.max(r[k], Math.hypot(x, y));
      }
    }
    for (let i = 0; i < sectors; i++) if (!r[i]) { let a = i; let b = i; while (!r[a % sectors]) a++; while (!r[(b + sectors * 2) % sectors]) b--; r[i] = (r[a % sectors] + r[(b + sectors * 2) % sectors]) / 2; }
    return r;
  } };
}
