// The cutting table: every garment is a sheet of cloth (a grid, u across, v down) that is laid round the body, hung by gravity if it is
// loose, and then baked. The fine grid keeps every fold; the mesh that ships is a coarse copy of it, and what the coarse one cannot show goes
// into a normal map. So folds in the picture and folds in the silhouette are always the same folds.
// Pure arithmetic without dependencies and without chance: the same input always gives the same clothes.

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }; // also falls, when b < a
/** 1 on a line at x = 0, 0 at the distance w: for seams, zips and stripes. */
export const line = (x, w, soft = w * 0.35) => 1 - step(w - soft, w + soft, Math.abs(x));
export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise from -1 to 1. With `wrap` it repeats after that many cells in x, so that a tube has no seam. */
export function noise(x, y, seed = 0, wrap = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const w = (k) => (wrap ? ((k % wrap) + wrap) % wrap : k);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(w(xi), yi, seed), b = hash(w(xi + 1), yi, seed), c = hash(w(xi), yi + 1, seed), d = hash(w(xi + 1), yi + 1, seed);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, seed = 0, wrap = 0, n = 3) {
  let s = 0, a = 0.55;
  for (let i = 0; i < n; i++) { s += a * noise(x, y, seed + i * 17, wrap); x *= 2; y *= 2; wrap *= 2; a *= 0.5; }
  return s;
}

/** A sheet of nu x nv points. `closed`: the last column is sewn to the first. */
export class Sheet {
  constructor(nu, nv, closed, at) {
    Object.assign(this, { nu, nv, closed, p: new Float64Array(nu * nv * 3) });
    if (at) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) this.p.set(at(i / (closed ? nu : nu - 1), j / (nv - 1), i, j), (j * nu + i) * 3);
  }

  col(i) { return this.closed ? ((i % this.nu) + this.nu) % this.nu : clamp(i, 0, this.nu - 1); }

  /** Unit normals, outwards. */
  normals() {
    const { nu, nv, p } = this, n = new Float64Array(p.length);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = (j * nu + this.col(i - 1)) * 3, b = (j * nu + this.col(i + 1)) * 3, c = (Math.max(0, j - 1) * nu + i) * 3, d = (Math.min(nv - 1, j + 1) * nu + i) * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[d], vy = p[c + 1] - p[d + 1], vz = p[c + 2] - p[d + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      n.set([x / l, y / l, z / l], (j * nu + i) * 3);
    }
    return n;
  }

  /** Moves every point along its normal by h(u, v, x, y, z) metres. */
  push(h) {
    const n = this.normals(), { nu, nv, p } = this;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = (j * nu + i) * 3, d = h(i / (this.closed ? nu : nu - 1), j / (nv - 1), p[k], p[k + 1], p[k + 2]);
      p[k] += n[k] * d; p[k + 1] += n[k + 1] * d; p[k + 2] += n[k + 2] * d;
    }
    return this;
  }

  /** Value of a field (three numbers per point) between the points. */
  sample(f, u, v, out) {
    const { nu, nv } = this, x = u * (this.closed ? nu : nu - 1), y = clamp(v) * (nv - 1);
    const i = Math.floor(x), j = Math.min(nv - 2, Math.floor(y)), a = x - i, b = y - j;
    const i0 = this.col(i), i1 = this.col(i + 1), A = (j * nu + i0) * 3, B = (j * nu + i1) * 3, C = A + nu * 3, D = B + nu * 3;
    const wa = (1 - a) * (1 - b), wb = a * (1 - b), wc = (1 - a) * b, wd = a * b;
    for (let k = 0; k < 3; k++) out[k] = f[A + k] * wa + f[B + k] * wb + f[C + k] * wc + f[D + k] * wd;
    return out;
  }

  /** Twice as fine, rounded (cubic B-spline): hung on a coarse grid, which is quick and does not stretch, baked from a fine one. */
  refine() {
    const { nu, nv, closed } = this, mu = closed ? nu * 2 : nu * 2 - 1, mv = nv * 2 - 1, a = new Float64Array(mu * nv * 3), b = new Float64Array(mu * mv * 3);
    for (let j = 0; j < nv; j++) for (let i = 0; i < mu; i++) for (let c = 0; c < 3; c++) {
      const h = i >> 1, at = (k) => this.p[(j * nu + this.col(k)) * 3 + c], edge = !closed && (h === 0 || h >= nu - 1);
      a[(j * mu + i) * 3 + c] = i & 1 ? (edge || (!closed && h + 2 >= nu) ? (at(h) + at(h + 1)) / 2 : (at(h - 1) + 23 * at(h) + 23 * at(h + 1) + at(h + 2)) / 48) : edge ? at(h) : (at(h - 1) + 4 * at(h) + at(h + 1)) / 6;
    }
    for (let j = 0; j < mv; j++) for (let i = 0; i < mu; i++) for (let c = 0; c < 3; c++) {
      const h = j >> 1, at = (k) => a[(clamp(k, 0, nv - 1) * mu + i) * 3 + c];
      b[(j * mu + i) * 3 + c] = j & 1 ? (h === 0 || h + 2 >= nv ? (at(h) + at(h + 1)) / 2 : (at(h - 1) + 23 * at(h) + 23 * at(h + 1) + at(h + 2)) / 48) : h === 0 || h === nv - 1 ? at(h) : (at(h - 1) + 4 * at(h) + at(h + 1)) / 6;
    }
    return Object.assign(this, { nu: mu, nv: mv, p: b });
  }

  /** Softens the sheet (and gives the smoothed points back): the difference is what lies in a fold and what stands out. */
  blurred(ru, rv) {
    const { nu, nv } = this; let a = this.p.slice();
    for (let pass = 0; pass < 2; pass++) {
      for (const [du, dv, r] of [[1, 0, ru], [0, 1, rv]]) {
        if (!r) continue;
        const b = new Float64Array(a.length);
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          let x = 0, y = 0, z = 0, w = 0;
          for (let s = -r; s <= r; s++) {
            const jj = j + dv * s; if (jj < 0 || jj >= nv) continue;
            const k = (jj * nu + this.col(i + du * s)) * 3; x += a[k]; y += a[k + 1]; z += a[k + 2]; w++;
          }
          const k = (j * nu + i) * 3; b[k] = x / w; b[k + 1] = y / w; b[k + 2] = z / w;
        }
        a = b;
      }
    }
    return a;
  }
}

/**
 * Lets the sheet hang: threads keep their length, gravity pulls, `collide(p, k, u, v)` keeps points off the body. The pattern is the sheet itself,
 * made wider by `wide(u, v)` and longer by `long(u, v)`; that surplus is what falls into folds.
 */
export function drape(sheet, { wide = () => 1, long = () => 1, pinned = () => false, collide, cut = () => false, steps = 150, inner = 9, gravity = 0.00016, bend = 0.25, seed = 1, stir = 0.002 }) {
  const { nu, nv, p, closed } = sheet, n = nu * nv, U = (i) => i / (closed ? nu : nu - 1);
  const fixed = new Uint8Array(n), old = p.slice(), A = [], B = [], L = [], K = [];
  const dist = (a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
  const tie = (a, b, k, f) => { A.push(a * 3); B.push(b * 3); L.push(dist(a, b) * f); K.push(k); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * nu + i, u = U(i), v = j / (nv - 1), w = wide(u, v), l = long(u, v); fixed[a] = pinned(u, v) ? 1 : 0;
    const right = (closed || i + 1 < nu) && !cut(i, v), r2 = (closed || i + 2 < nu) && right && !cut(sheet.col(i + 1), v);
    if (right) tie(a, j * nu + sheet.col(i + 1), 1, w);
    if (j + 1 < nv) tie(a, a + nu, 1, l);
    if (right && j + 1 < nv) { const f = Math.sqrt((w * w + l * l) / 2); tie(a, (j + 1) * nu + sheet.col(i + 1), 0.25, f); tie(j * nu + sheet.col(i + 1), a + nu, 0.25, f); }
    if (r2) tie(a, j * nu + sheet.col(i + 2), bend, w);
    if (j + 2 < nv) tie(a, a + 2 * nu, bend, l);
  }
  const N = sheet.normals(), a = Int32Array.from(A), b = Int32Array.from(B), len = Float64Array.from(L), k = Float64Array.from(K), pt = [0, 0, 0];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = j * nu + i; if (fixed[q]) continue;
    const d = stir * (fbm(U(i) * 14, j / nv * 9, seed, closed ? 14 : 0) + 0.6);
    for (let c = 0; c < 3; c++) p[q * 3 + c] += N[q * 3 + c] * d;
  }
  for (let s = 0; s < steps; s++) {
    const damp = s > steps * 0.8 ? 0.8 : 0.96;
    for (let q = 0; q < n; q++) {
      if (fixed[q]) continue;
      for (let c = 0; c < 3; c++) { const x = p[q * 3 + c], v = (x - old[q * 3 + c]) * damp; old[q * 3 + c] = x; p[q * 3 + c] = x + v - (c === 1 ? gravity : 0); }
    }
    for (let it = 0; it < inner; it++) {
      for (let e = 0; e < a.length; e++) {
        const x = a[e], y = b[e], fx = fixed[x / 3], fy = fixed[y / 3]; if (fx && fy) continue;
        const dx = p[y] - p[x], dy = p[y + 1] - p[x + 1], dz = p[y + 2] - p[x + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        // Threads hold when pulled; the long ties only stop sharp bends.
        const f = k[e] * (d - len[e]) / d * (fx || fy ? 1 : 0.5);
        if (!fx) { p[x] += dx * f; p[x + 1] += dy * f; p[x + 2] += dz * f; }
        if (!fy) { p[y] -= dx * f; p[y + 1] -= dy * f; p[y + 2] -= dz * f; }
      }
    }
    if (collide) for (let q = 0; q < n; q++) {
      if (fixed[q]) continue;
      pt[0] = p[q * 3]; pt[1] = p[q * 3 + 1]; pt[2] = p[q * 3 + 2];
      if (collide(pt, q, U(q % nu), Math.floor(q / nu) / (nv - 1))) {
        for (let c = 0; c < 3; c++) { p[q * 3 + c] = pt[c]; old[q * 3 + c] += (pt[c] - old[q * 3 + c]) * 0.6; } // cloth on cloth does not slide freely
      }
    }
  }
  return sheet;
}

/**
 * From the fine sheet to a piece that ships. `mesh: [columns, rows]`, `px: [w, h]`; `rowsAt(t)` may gather rows where they are needed.
 * `skin(m, u, v, s, t)` describes the cloth at a point (s, t = metres from the left and from the top): it fills m.color (0..1, three numbers), m.tint
 * (1 = player's colour), m.rough, m.metal, m.h (height in metres: seams, stitches, ribs), m.hole (1 = nothing there).
 */
export function bake(sheet, { slot, name, mesh: [mu, mv], cols: across = null, cut = () => false, px: [w, h], rowsAt = (t) => t, skin, hides, weights, shade = 1, lip = 0.012, lipLong = 0.035, lipTop = 0, lipDeep = 0.03, holes = false, share, wear = 0 }) {
  const { nu, nv, closed } = sheet, lowN = sheet.normals(), tmp = [0, 0, 0], tm2 = [0, 0, 0];
  // The coarse mesh. A hem is turned inwards, so that cloth has a thickness and nobody looks into an empty tube.
  const rows = []; for (let j = 0; j <= mv; j++) rows.push(rowsAt(j / mv));
  if (across) mu = across.length - 1; // columns where they are wanted, for slits
  const pos = [], nor = [], uvs = [], faces = [], cols = mu + 1;
  const soft = new Sheet(nu, nv, closed); soft.p = sheet.blurred(Math.max(1, Math.round(nu / mu / 4)), Math.max(1, Math.round(nv / mv / 4)));
  const softN = soft.normals();
  const row = (v, inw, out, flip) => {
    for (let i = 0; i <= mu; i++) {
      const u = across ? across[i] : i / mu; soft.sample(soft.p, u, v, tmp); soft.sample(softN, u, v, tm2);
      const l = Math.hypot(...tm2) || 1; for (let c = 0; c < 3; c++) tm2[c] /= l;
      pos.push(tmp[0] - tm2[0] * inw, tmp[1] - tm2[1] * inw + out, tmp[2] - tm2[2] * inw); nor.push(...(flip ? tm2.map((x) => -x) : tm2)); uvs.push(u, v);
    }
  };
  if (lipTop) { row(rows[0] + lipDeep, lipTop, 0, true); row(rows[0], lipTop * 0.8, 0, true); }
  const first = pos.length / 3 / cols;
  for (const v of rows) row(v, 0, 0);
  if (lip) { row(1, lip * 0.8, 0, true); row(1 - lipLong, lip, 0, true); }
  const total = pos.length / 3 / cols;
  for (let j = 0; j + 1 < total; j++) for (let i = 0; i < mu; i++) {
    const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1; if (cut(i, uvs[c * 2 + 1])) continue;
    faces.push(a, c, b, b, c, d);
  }
  void first; void lowN;
  const paint = { size: [w, h], share, draw: () => draw() };
  const piece = { slot, name, positions: pos, normals: nor, uvs, faces, thickness: 0.004, paint, tint: true, holes, hides, weights };

  function draw() {
    const hiN = sheet.normals(), blur = sheet.blurred(Math.max(2, Math.round(nu * 0.03)), Math.max(2, Math.round(nv * 0.03)));
    const off = new Float64Array(nu * nv * 3); // x: how far the point stands out of its surroundings; y, z: metres along the sheet
    const { p } = sheet;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = (j * nu + i) * 3; off[k] = (p[k] - blur[k]) * hiN[k] + (p[k + 1] - blur[k + 1]) * hiN[k + 1] + (p[k + 2] - blur[k + 2]) * hiN[k + 2];
      const len = (a) => Math.hypot(p[k] - p[a], p[k + 1] - p[a + 1], p[k + 2] - p[a + 2]);
      off[k + 1] = i ? off[k - 2] + len(k - 3) : 0; off[k + 2] = j ? off[k + 2 - nu * 3] + len(k - nu * 3) : 0;
    }
    const n = w * h, H = new Float32Array(n), color = new Uint8Array(n * 4), normal = new Uint8Array(n * 3), rough = new Uint8Array(n * 3), M = [];
    const m = { color: [0.5, 0.5, 0.5], tint: 0, rough: 0.8, metal: 0, h: 0, hole: 0, shade: 1 }, o = [0, 0, 0];
    const rowLen = new Float64Array(h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, v = (y + 0.5) / h, q = y * w + x;
      sheet.sample(off, closed ? Math.min(u, 1 - 1 / nu) : u, v, o);
      if (!x) rowLen[y] = 0;
      m.tint = 0; m.rough = 0.8; m.metal = 0; m.h = 0; m.hole = 0; m.shade = 1; m.color[0] = m.color[1] = m.color[2] = 0.5;
      skin(m, u, v, o[1], o[2], o[0]); H[q] = m.h;
      // Hollows are darker, ridges a little worn: baked, because no shader does it on Roblox.
      const s = clamp(1 + shade * clamp(o[0] * 26, -0.42, 0.1) + wear * clamp(o[0] * 40, 0, 0.3)) * m.shade, a = 1 - m.tint * Math.min(1, s);
      for (let c = 0; c < 3; c++) color[q * 4 + c] = 255 * clamp(a > 0.004 ? (1 - m.tint) * m.color[c] * s / a : 0) + 0.5;
      color[q * 4 + 3] = 255 * clamp(a) + 0.5;
      if (m.hole) { M[q] = 1; }
      rough[q * 3] = rough[q * 3 + 1] = 255 * clamp(m.rough) + 0.5; rough[q * 3 + 2] = 255 * clamp(m.metal) + 0.5;
    }
    const N = [0, 0, 0], L = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
    const hAt = (x, y) => H[clamp(y, 0, h - 1) * w + (closed ? (x + w) % w : clamp(x, 0, w - 1))];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, v = (y + 0.5) / h, q = y * w + x, e = 0.5 / nu, f = 0.5 / nv;
      sheet.sample(hiN, u, v, N); soft.sample(softN, u, v, L);
      sheet.sample(p, u + e, v, a); sheet.sample(p, u - e, v, b); let tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2]; const lu = Math.hypot(tx, ty, tz) || 1e-6;
      sheet.sample(p, u, Math.max(0, v - f), a); sheet.sample(p, u, Math.min(1, v + f), b); let bx = a[0] - b[0], by = a[1] - b[1], bz = a[2] - b[2]; const lv = Math.hypot(bx, by, bz) || 1e-6;
      tx /= lu; ty /= lu; tz /= lu; bx /= lv; by /= lv; bz /= lv;
      const du = lu / (2 * e) * (2 / w), dv = lv / (2 * f) * (2 / h), gx = clamp((hAt(x + 1, y) - hAt(x - 1, y)) / du, -1.4, 1.4), gy = clamp((hAt(x, y - 1) - hAt(x, y + 1)) / dv, -1.4, 1.4);
      const nx = N[0] - tx * gx - bx * gy, ny = N[1] - ty * gx - by * gy, nz = N[2] - tz * gx - bz * gy;
      // Into the frame of the coarse mesh.
      const l = Math.hypot(...L) || 1; L[0] /= l; L[1] /= l; L[2] /= l;
      const d = tx * L[0] + ty * L[1] + tz * L[2]; tx -= L[0] * d; ty -= L[1] * d; tz -= L[2] * d; const lt = Math.hypot(tx, ty, tz) || 1; tx /= lt; ty /= lt; tz /= lt;
      const cx = L[1] * tz - L[2] * ty, cy = L[2] * tx - L[0] * tz, cz = L[0] * ty - L[1] * tx;
      const X = nx * tx + ny * ty + nz * tz, Y = nx * cx + ny * cy + nz * cz, Z = Math.max(0.08, nx * L[0] + ny * L[1] + nz * L[2]), k = Math.hypot(X, Y, Z);
      normal[q * 3] = 127.5 + 127 * X / k; normal[q * 3 + 1] = 127.5 + 127 * Y / k; normal[q * 3 + 2] = 127.5 + 127 * Z / k;
    }
    const out = { color, normal, rough };
    if (holes) { out.holes = new Uint8Array(n); for (let q = 0; q < n; q++) out.holes[q] = M[q] ? 0 : 255; }
    return out;
  }
  return piece;
}

/** The same piece for the other side of the body. It uses the same picture. */
export function mirror(piece, name = piece.name) {
  const positions = piece.positions.map((x, i) => (i % 3 ? x : -x)), normals = piece.normals.map((x, i) => (i % 3 ? x : -x)), faces = [];
  for (let i = 0; i < piece.faces.length; i += 3) faces.push(piece.faces[i], piece.faces[i + 2], piece.faces[i + 1]);
  return { ...piece, name, positions, normals, faces, mirrored: true };
}

/** Points that lie on each other get one normal: at the crotch seam, where sheets meet and round a tube. */
export function weld(pieces, reach = 0.0004) {
  const map = new Map(), key = (p, i) => `${Math.round(p[i] / reach)},${Math.round(p[i + 1] / reach)},${Math.round(p[i + 2] / reach)}`;
  for (const g of pieces) for (let i = 0; i < g.positions.length; i += 3) {
    const k = key(g.positions, i), s = map.get(k); if (s) { s[0] += g.normals[i]; s[1] += g.normals[i + 1]; s[2] += g.normals[i + 2]; } else map.set(k, [g.normals[i], g.normals[i + 1], g.normals[i + 2]]);
  }
  for (const g of pieces) for (let i = 0; i < g.positions.length; i += 3) {
    const s = map.get(key(g.positions, i)), l = Math.hypot(...s); if (l < 0.2) continue;
    for (let c = 0; c < 3; c++) g.normals[i + c] = s[c] / l;
  }
  return pieces;
}
