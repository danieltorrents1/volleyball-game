// Plain work on triangle meshes, { positions: [x, y, z, ...], index: [a, b, c, ...] }: joining, parting, thinning, cutting.

/** Joins vertices that lie in the same place (to a hundredth of a millimetre) and drops triangles without a surface. */
export function weld({ positions, index }) {
  const seen = new Map();
  const out = [];
  const to = new Uint32Array(positions.length / 3);
  for (let i = 0; i < to.length; i++) {
    const p = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
    const key = p.map((v) => Math.round(v * 1e5)).join();
    let id = seen.get(key);
    if (id === undefined) {
      seen.set(key, (id = out.length / 3));
      out.push(...p);
    }
    to[i] = id;
  }
  const faces = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [to[index[i]], to[index[i + 1]], to[index[i + 2]]];
    if (a !== b && b !== c && c !== a) faces.push(a, b, c);
  }
  return { positions: out, index: faces };
}

/**
 * One smooth skin round a cloud of loose bits, such as the airways of a lung: as far out as they reach in every direction from
 * their middle, smoothed.
 */
export function wrap(meshes, rows = 20, cols = 26) {
  const { lo, hi } = measured(join(meshes));
  const mid = lo.map((v, k) => (v + hi[k]) / 2);
  const half = lo.map((v, k) => (hi[k] - v) / 2);
  const reach = new Float64Array((rows + 1) * cols);
  for (const m of meshes) {
    for (let i = 0; i < m.positions.length; i += 3) {
      const d = mid.map((v, k) => (m.positions[i + k] - v) / half[k]);
      const r = Math.hypot(...d);
      const a = Math.round((Math.acos(d[1] / (r || 1)) / Math.PI) * rows);
      const b = Math.round((Math.atan2(d[2], d[0]) / Math.PI / 2 + 1) * cols) % cols;
      reach[a * cols + b] = Math.max(reach[a * cols + b], r);
    }
  }
  const at = (a, b) => reach[Math.min(rows, Math.max(0, a)) * cols + ((b + cols) % cols)];
  for (let n = 0; n < 5; n++) {
    const was = reach.slice();
    const old = (a, b) => was[Math.min(rows, Math.max(0, a)) * cols + ((b + cols) % cols)];
    for (let a = 0; a <= rows; a++) {
      for (let b = 0; b < cols; b++) {
        const round = (old(a - 1, b) + old(a + 1, b) + old(a, b - 1) + old(a, b + 1)) / 4;
        reach[a * cols + b] = n < 2 ? Math.max(old(a, b), round) : old(a, b) * 0.4 + round * 0.6;
      }
    }
  }
  const pole = (a) => Array.from({ length: cols }, (_, b) => at(a, b)).reduce((s, v) => s + v / cols, 0);
  const positions = [];
  const index = [];
  for (let a = 0; a <= rows; a++) {
    for (let b = 0; b < cols; b++) {
      const r = a === 0 || a === rows ? pole(a) : at(a, b);
      const [s, t] = [(a / rows) * Math.PI, (b / cols) * Math.PI * 2];
      positions.push(mid[0] + Math.sin(s) * Math.cos(t) * r * half[0], mid[1] + Math.cos(s) * r * half[1], mid[2] + Math.sin(s) * Math.sin(t) * r * half[2]);
      if (a === rows) continue;
      const [p, q] = [a * cols + b, a * cols + ((b + 1) % cols)];
      index.push(p, q, p + cols, q, q + cols, p + cols);
    }
  }
  return weld({ positions, index });
}

/** Only the vertices that are used. Normals go along if there are any. */
export function pack({ positions, normals: old, index }) {
  const to = new Map();
  const out = [];
  const n = [];
  const faces = index.map((v) => {
    let id = to.get(v);
    if (id === undefined) {
      to.set(v, (id = out.length / 3));
      out.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
      if (old) n.push(old[v * 3], old[v * 3 + 1], old[v * 3 + 2]);
    }
    return id;
  });
  return { positions: out, index: faces, ...(old && { normals: n }) };
}

/** Everything in a welded mesh that hangs together, as meshes of their own with { lo, hi, mid, size, tris }. */
export function pieces(mesh) {
  const { positions, index } = mesh;
  const root = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const find = (i) => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  for (let i = 0; i < index.length; i += 3) {
    root[find(index[i + 1])] = find(index[i]);
    root[find(index[i + 2])] = find(index[i]);
  }
  const groups = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const r = find(index[i]);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(index[i], index[i + 1], index[i + 2]);
  }
  return [...groups.values()].map((faces) => measured(pack({ positions, index: faces })));
}

export function measured(mesh) {
  const lo = [9, 9, 9];
  const hi = [-9, -9, -9];
  mesh.positions.forEach((v, i) => {
    lo[i % 3] = Math.min(lo[i % 3], v);
    hi[i % 3] = Math.max(hi[i % 3], v);
  });
  return Object.assign(mesh, { lo, hi, mid: lo.map((v, k) => (v + hi[k]) / 2), size: Math.hypot(...lo.map((v, k) => hi[k] - v)), tris: mesh.index.length / 3 });
}

export function join(meshes) {
  const out = { positions: [], index: [], ...(meshes[0].normals && { normals: [] }) };
  for (const m of meshes) {
    if (out.normals) for (const v of m.normals) out.normals.push(v);
    const n = out.positions.length / 3;
    for (const v of m.positions) out.positions.push(v);
    for (const v of m.index) out.index.push(v + n);
  }
  return out;
}

/** About `tris` triangles that look like the mesh. simplifier: MeshoptSimplifier. */
export function thin(mesh, tris, simplifier) {
  if (mesh.index.length <= tris * 3) return mesh;
  const [index] = simplifier.simplify(new Uint32Array(mesh.index), new Float32Array(mesh.positions), 3, Math.floor(tris) * 3, 1);
  return pack({ positions: mesh.positions, index: [...index] });
}

/** Lets the bumps settle where `soft(x, y, z)` is above 0: it is the share of the way to the neighbours' average. */
export function settle(mesh, rounds, soft) {
  const { positions: p, index } = mesh;
  const near = Array.from({ length: p.length / 3 }, () => new Set());
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k++) near[index[i + k]].add(index[i + ((k + 1) % 3)]).add(index[i + ((k + 2) % 3)]);
  }
  for (let r = 0; r < rounds; r++) {
    const was = p.slice();
    near.forEach((set, i) => {
      const s = soft(was[i * 3], was[i * 3 + 1], was[i * 3 + 2]);
      if (s <= 0 || !set.size) return;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const j of set) sum += was[j * 3 + k];
        p[i * 3 + k] += (sum / set.size - was[i * 3 + k]) * s;
      }
    });
  }
  return mesh;
}

/** Cuts a mesh at the height y: [what is above, what is below]. The normals stay as they were, so that no seam shows. */
export function cut(mesh, y) {
  const positions = mesh.positions.slice();
  const slopes = mesh.normals.slice();
  const at = (v) => positions[v * 3 + 1] - y;
  const between = new Map();
  const middle = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!between.has(key)) {
      const t = at(a) / (at(a) - at(b));
      between.set(key, positions.length / 3);
      for (const list of [positions, slopes]) for (let k = 0; k < 3; k++) list.push(list[a * 3 + k] + (list[b * 3 + k] - list[a * 3 + k]) * t);
    }
    return between.get(key);
  };
  const sides = [[], []];
  for (let i = 0; i < mesh.index.length; i += 3) {
    const f = mesh.index.slice(i, i + 3);
    const up = f.map((v) => at(v) >= 0);
    const n = up.filter(Boolean).length;
    if (n === 3 || n === 0) {
      sides[n ? 0 : 1].push(...f);
      continue;
    }
    // One corner is alone on its side: turn the triangle until it comes first.
    const k = up.indexOf(n === 1);
    const [a, b, c] = [f[k], f[(k + 1) % 3], f[(k + 2) % 3]];
    const p = middle(a, b);
    const q = middle(a, c);
    sides[n === 1 ? 0 : 1].push(a, p, q);
    sides[n === 1 ? 1 : 0].push(p, b, c, p, c, q);
  }
  return sides.map((index) => pack({ positions, normals: slopes, index }));
}

/** The other half of the body. */
export function mirror({ positions, normals: slopes, index }) {
  const faces = index.slice();
  for (let i = 0; i < faces.length; i += 3) [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]];
  const flip = (list) => list.map((v, i) => (i % 3 ? v : -v));
  return { positions: flip(positions), normals: flip(slopes), index: faces };
}

/** Soft normals, weighted by area. */
export function normals({ positions: p, index }) {
  const n = new Array(p.length).fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) n[o + k] += f[k];
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    for (let k = 0; k < 3; k++) n[i + k] /= l;
  }
  return n;
}

/** A tendon or a vessel: a tube through points [x, y, z, half width along x, half depth along z]. */
export function tube(points, sides = 6) {
  const positions = [];
  const index = [];
  points.forEach(([x, y, z, w, d], i) => {
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      positions.push(x + Math.cos(a) * w, y, z + Math.sin(a) * d);
      if (!i) continue;
      const [p, q] = [(i - 1) * sides, i * sides];
      const t = (s + 1) % sides;
      index.push(p + s, p + t, q + s, p + t, q + t, q + s);
    }
  });
  const end = (row, flip) => {
    for (let s = 1; s < sides - 1; s++) index.push(row, row + (flip ? s + 1 : s), row + (flip ? s : s + 1));
  };
  end(0, true);
  end((points.length - 1) * sides, false);
  return { positions, index };
}

/** A cord through points that may run in any direction: `high` up and down, `deep` across. */
export function cord(points, high, deep, sides = 6) {
  const positions = [];
  const { index } = tube(points.map(() => [0, 0, 0, 1, 1]), sides);
  points.forEach((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const d = a.map((v, k) => b[k] - v);
    const l = Math.hypot(...d);
    const [dx, dy, dz] = d.map((v) => v / l);
    // Across: level and square to the way the cord runs; up: square to both.
    const m = Math.hypot(dx, dz) || 1;
    const [ax, az] = [-dz / m, dx / m];
    const up = [dy * az, dz * ax - dx * az, -dy * ax];
    for (let s = 0; s < sides; s++) {
      const t = (s / sides) * Math.PI * 2;
      const [c, e] = [Math.cos(t) * deep, Math.sin(t) * high];
      positions.push(p[0] + ax * c + up[0] * e, p[1] + up[1] * e, p[2] + az * c + up[2] * e);
    }
  });
  return { positions, index };
}
