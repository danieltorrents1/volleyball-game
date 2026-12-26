// Geometry for the people: joins pieces, makes them lighter step by step without tearing their textures, and cuts
// them at the joints. A mesh here is { pos, uv, normal, tris, piece, weights } with one entry per corner that needs
// one of its own; `same[v]` names the first vertex at the same place.
import { BONES } from './skeleton.mjs';

const N = BONES.length;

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
 * until[v]: the last level that still has the piece it belongs to; since[v]: the first one, and such a piece stays as it is. If the mesh was cut before (see `slice`), what lies on
 * the edge of a cut only moves along it. Every result knows which triangles of the full mesh it still has (`kept`).
 * turned: cloth that is lit as if it looked elsewhere is as bad as cloth that lies so many metres off.
 */
const HOLD = 200;
export function lighter(m, goals, care, until = null, turned = 0, since = null) {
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
  // Which way each place looks, how much cloth lies round it, and which way that looks. A corner that moves from the outside of
  // a hem on to what is turned under takes the dark from there along: that shows more than a dent.
  const look = new Float64Array(n * 3);
  const cloth = new Float64Array(n);
  const facing = new Float64Array(n * 3);
  for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) look[S[v] * 3 + k] += m.normal[v * 3 + k];
  for (let v = 0; v < n; v++) { const l = Math.hypot(look[v * 3], look[v * 3 + 1], look[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) look[v * 3 + k] /= l; }
  const edges = new Map();
  const later = []; // what only smaller sizes have
  let left = 0;
  for (let t = 0; t < alive.length; t++) {
    const v = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    if (since?.[v[0]]) { later.push(t); alive[t] = 0; continue; }
    if (S[v[0]] === S[v[1]] || S[v[1]] === S[v[2]] || S[v[0]] === S[v[2]]) { alive[t] = 0; continue; }
    left++;
    const c = cross(...v);
    const l = Math.hypot(...c) || 1e-12;
    const [a, b, d] = c.map((x) => x / l);
    const k = -(a * P[v[0] * 3] + b * P[v[0] * 3 + 1] + d * P[v[0] * 3 + 2]);
    for (let i = 0; i < 3; i++) {
      at[S[v[i]]].push(t);
      const o = S[v[i]] * 3;
      cloth[S[v[i]]] += l;
      facing[o] += a * l;
      facing[o + 1] += b * l;
      facing[o + 2] += d * l;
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
    let turn = 0;
    for (let k = 0; k < 3; k++) turn += facing[u * 3 + k] * (look[u * 3 + k] - look[v * 3 + k]);
    return Math.max(0, e) + (d * d * d * d * 0.02 + (turn > 0 ? (turned * turned * turn * turn) / cloth[u] : 0)) * care[u];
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
    const come = later.filter((t) => since[tris[t * 3]] <= level && (!until || until[tris[t * 3]] >= level));
    while (left > goal - come.length && heap.length) {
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
      cloth[v] += cloth[u];
      for (let k = 0; k < 3; k++) facing[v * 3 + k] += facing[u * 3 + k];
      at[v] = at[v].filter((t) => alive[t]);
      stamp[u] = -1;
      stamp[v]++;
      offer(v);
    }
    const kept = [];
    for (let t = 0; t < alive.length; t++) if (alive[t]) kept.push(t);
    kept.push(...come);
    out.push(Object.assign(kept.flatMap((t) => [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]]), { kept }));
  }
  return out;
}

/** Where the halves of a coat or a gown part when a leg comes off: the plane between the legs. */
const MIDDLE = { p: [0, 0, 0], n: [1, 0, 0], kind: 'middle' };

/**
 * Cuts a mesh at the joints before it is made lighter, so that every size has the same clean edges and no splinters
 * along them. Returns a mesh like that of `join` with the segment of every triangle and, for corners that lie on a cut,
 * `ring`: the number of that cut, or a number of their own if there are several. What nearly lies on a cut is put on it.
 * hoods: pieces that are not cut at the neck but go with the head, as far down as they hang.
 */
export function slice(m, list, hoods, near = 0.004) {
  const count = m.piece.length;
  const pos = [...m.pos];
  const on = new Array(count).fill(null); // the cuts that a corner lies on
  const put = (v, c) => (on[v] ||= []).push(c);
  const share = (v, c) => { let w = 0; for (let b = 0; b < N; b++) if (c.gone[b]) w += m.weights[v][b]; return w; };
  const hips = list.filter((c) => c.kind === 'hip');
  const legs = (v) => share(v, hips[0]) + share(v, hips[1]);
  // Both hips meet in the middle at this height. Whatever goes round both legs below it has to part there.
  const fork = hips[0].p[1] + (hips[0].p[0] * hips[0].n[0]) / hips[0].n[1];
  const low = new Map();
  for (let i = 0; i < m.tris.length; i += 3) {
    const t = [m.tris[i], m.tris[i + 1], m.tris[i + 2]];
    if (!t.some((v) => pos[v * 3] > 0.004) || !t.some((v) => pos[v * 3] < -0.004) || !t.some((v) => legs(v) > 0.015)) continue;
    const k = m.piece[t[0]];
    low.set(k, Math.min(low.get(k) ?? 9, ...t.map((v) => pos[v * 3 + 1])));
  }
  const parts = new Set([...low].filter(([, y]) => y < fork - 0.005).map(([k]) => k));
  for (let v = 0; v < count; v++) if (parts.has(m.piece[v]) && Math.abs(pos[v * 3]) < near && legs(v) > 0.015) { pos[v * 3] = 0; put(v, MIDDLE); }
  for (const c of list) for (let v = 0; v < count; v++) {
    const w = share(v, c);
    if (w < 0.015 || w > 0.985 || (c.kind === 'neck' && hoods.has(m.piece[v])) || (c.side && pos[v * 3] * c.side < -0.001)) continue;
    const d = [0, 1, 2].reduce((s, k) => s + (pos[v * 3 + k] - c.p[k]) * c.n[k], 0);
    if (Math.abs(d) > near) continue;
    if (on[v]?.includes(MIDDLE)) pos[v * 3 + 1] -= d / c.n[1];
    else for (let k = 0; k < 3; k++) pos[v * 3 + k] -= d * c.n[k];
    put(v, c);
  }
  const { faces, extra } = split({ ...m, pos, on, hoods, apart: (f) => parts.has(m.piece[f.v[0]]) && f.v.some((v) => legs(v) > 0.015) }, m.tris, [MIDDLE, ...list]);
  const number = (cuts, v) => (!cuts?.length ? 0 : cuts.length === 1 ? 1 + (cuts[0] === MIDDLE ? list.length : list.indexOf(cuts[0])) : 1000 + v);
  const out = { pos, uv: [...m.uv], normal: [...m.normal], piece: [...m.piece], from: [...m.from], same: [...m.same], weights: [...m.weights], ring: on.map(number), tris: [], segment: [] };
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
    out.ring.push(number(e.cuts, v));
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
    // `side`: only this half of whatever goes round both legs.
    Object.assign(list.at(-1), { stays: 'LowerTorso', side: s });
    limb('LowerLeg', 'UpperLeg', 'knee');
    list.at(-1).side = s;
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

/** Splits the triangles at every cut. Returns { faces: [{ v, s: segment }], extra } where extra are new corners { a, b, t } between two old ones. */
function split(m, tris, list) {
  const extra = [];
  const count = m.piece.length;
  const val = (v) => (v < count ? null : extra[v - count]);
  const pos = (v, k) => { const e = val(v); return e ? e.pos[k] : m.pos[v * 3 + k]; };
  const row = (v) => { const e = val(v); return e ? e.weights : m.weights[v]; };
  const on = (v) => { const e = val(v); return (e ? e.cuts : m.on[v]) || []; };
  let faces = [];
  for (let i = 0; i < tris.length; i += 3) faces.push({ v: [tris[i], tris[i + 1], tris[i + 2]], s: 'UpperTorso' });
  // From the trunk outwards, so that the last word has the outermost segment.
  const size = (c) => (c === MIDDLE ? 1000 : c.segment === 'LowerTorso' ? 999 : c.gone.filter(Boolean).length);
  for (const c of [...list].sort((a, b) => size(b) - size(a))) {
    const memo = new Map();
    const d = (v) => {
      let x = memo.get(v);
      if (x !== undefined) return x;
      if (on(v).includes(c)) x = 0;
      else {
        x = (pos(v, 0) - c.p[0]) * c.n[0] + (pos(v, 1) - c.p[1]) * c.n[1] + (pos(v, 2) - c.p[2]) * c.n[2];
        if (c !== MIDDLE) {
          let w = 0;
          const r = row(v);
          for (let b = 0; b < N; b++) if (c.gone[b]) w += r[b];
          if (w > 0.985) x = Math.max(x, 1e-4);
          // Round the neck the plane alone decides; elsewhere it also runs through parts that do not belong to the limb.
          if (w < 0.015 && c.kind !== 'neck') x = Math.min(x, -1e-4);
        }
        if (Math.abs(x) < 1e-5) x = 1e-5;
      }
      memo.set(v, x);
      return x;
    };
    const mine = c === MIDDLE ? m.apart : c.side ? (f) => f.v.some((v) => pos(v, 0) * c.side > 0.0005) : () => true;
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
        const e = { a, b, t, piece: a < count ? m.piece[a] : extra[a - count].piece, pos: [0, 1, 2].map((k) => mix((x) => pos(x, k))), weights: w, cuts: [c, ...on(a).filter((x) => on(b).includes(x))] };
        if (c === MIDDLE) e.pos[0] = 0;
        v = count + extra.length;
        extra.push(e);
        made.set(id, v);
      }
      return v;
    };
    const next = [];
    for (const f of faces) {
      if (!mine(f)) { next.push(f); continue; }
      if (c.kind === 'neck' && m.hoods.has(m.piece[f.v[0] < count ? f.v[0] : extra[f.v[0] - count].piece])) { next.push({ v: f.v, s: c.segment }); continue; }
      const s = f.v.map(d);
      const up = s.filter((x) => x > 0).length;
      const down = s.filter((x) => x < 0).length;
      const falls = c === MIDDLE ? f.s : c.segment;
      if (!down) { next.push({ v: f.v, s: up ? falls : f.s }); continue; }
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
        for (let i = 1; i < poly[k].length - 1; i++) next.push({ v: [poly[k][0], poly[k][i], poly[k][i + 1]], s: k > 0 ? falls : f.s });
      }
    }
    faces = next;
  }
  return { faces, extra };
}

/** The cross-section of a mesh at a cut, from triangles whose corners all count: { lines, o: their middle, u, w: the axes they are measured in }. */
export function section(pos, tris, c, counts) {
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
    if (!t.every(counts)) continue;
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
  return { u, w, o: o.map((v) => v / sum), lines };
}

/**
 * The edges along which a mesh has been cut at c: a cross-section like that of `section`, in the same axes, and for every
 * line the weights of its two ends. tris: a list of `lighter`; counts(piece): whether that piece matters; hoods: pieces that
 * go through the cut in one, where the line is wherever the cut would be.
 */
export function seam(m, tris, c, { u, w, o }, counts, hoods = null) {
  const falls = new Set(BONES.filter((_, i) => c.gone[i]).map((b) => b.segment));
  const away = (v, axis) => axis[0] * (m.pos[v * 3] - c.p[0]) + axis[1] * (m.pos[v * 3 + 1] - c.p[1]) + axis[2] * (m.pos[v * 3 + 2] - c.p[2]);
  const lines = [];
  const ends = [];
  for (let i = 0; i < tris.length; i += 3) {
    const k = m.piece[tris[i]];
    if (!falls.has(m.segment[tris.kept[i / 3]]) || !counts(k)) continue;
    const t = [tris[i], tris[i + 1], tris[i + 2]];
    let two = t.filter((v) => Math.abs(away(v, c.n)) < 3e-4).map((v) => [v, v, 0]);
    if (hoods?.has(k)) two = t.map((v, e) => { const q = t[(e + 1) % 3]; const [x, y] = [away(v, c.n), away(q, c.n)]; return x < 0 !== y < 0 && [v, q, x / (x - y)]; }).filter(Boolean);
    if (two.length !== 2) continue;
    lines.push(two.map(([a, b, x]) => [u, w].map((axis) => away(a, axis) + (away(b, axis) - away(a, axis)) * x)));
    ends.push(two.map(([a, b, x]) => m.weights[a].map((v, n) => v + (m.weights[b][n] - v) * x)));
  }
  return { u, w, o, lines, ends };
}

/**
 * How far a cross-section reaches from the point `from` in `many` directions. Where it is open it goes on as beside the
 * gap, but never past the middle. `by` of the result: for every direction the line it met and how far along it, [line, 0..1].
 */
export function outline({ lines, u, w }, from, many, c) {
  const r = new Float64Array(many);
  r.by = new Array(many).fill(null);
  const way = (i) => [Math.cos((i / many) * Math.PI * 2), Math.sin((i / many) * Math.PI * 2)];
  for (let i = 0; i < many; i++) {
    const [x, y] = way(i);
    for (let l = 0; l < lines.length; l++) {
      const [a, b] = lines[l];
      const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
      const det = x * ey - y * ex;
      if (Math.abs(det) < 1e-12) continue;
      const [px, py] = [a[0] - from[0], a[1] - from[1]];
      const s = (px * y - py * x) / det;
      const t = (px * ey - py * ex) / det;
      if (s > -1e-4 && s < 1.0001 && t > r[i]) { r[i] = t; r.by[i] = [l, s]; }
    }
  }
  const was = [...r];
  for (let i = 0; i < many && lines.length; i++) {
    if (!was[i]) {
      let [a, b] = [1, 1];
      while (a < many && !was[(i + a) % many]) a++;
      while (b < many && !was[(i - b + many) % many]) b++;
      r[i] = (was[(i + a) % many] * b + was[(i - b + many) % many] * a) / (a + b);
      r.by[i] = r.by[(a < b ? i + a : i - b + many) % many];
    }
    if (c.side) {
      const [x, y] = way(i);
      const at = c.p[0] + from[0] * u[0] + from[1] * w[0];
      const go = x * u[0] + y * w[0];
      if (go * c.side < -1e-6) r[i] = Math.min(r[i], -(at + c.side * 0.003) / go);
    }
  }
  return r;
}
