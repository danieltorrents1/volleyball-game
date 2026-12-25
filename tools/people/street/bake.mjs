// Paints the one picture of a character: every shape gets a field of its own, and in it its colours,
// its pattern, whatever is sewn or printed on it (the `flat` shapes), folds, and the shadow in seams and corners, worked
// out from the finished shape. No light from one side: that comes from the game.
import { islands, pack } from '../atlas.mjs';
import { blank } from '../images.mjs';
import { colour } from './colours.mjs';

const GAP = 2; // pixels round every field, so that smaller versions of the picture do not mix neighbours
const S = 2; // everything is painted this many times larger and then shrunk: smooth edges
const SPOTS = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]];
const FOUR = [-0.375, -0.125, 0.125, 0.375];
const REACH = 0.035; // metres within which something flat is printed on what lies below it
const RAYS = 28;
const FAR = 0.13; // metres that shadows in corners reach

const srgb = (v) => { const x = Math.max(0, Math.min(1, v)); return 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055); };

/** Triangles in a grid of cells, for short rays. */
class Rays {
  constructor(cell) { this.cell = cell; this.cells = new Map(); this.t = []; this.seen = []; this.turn = 0; }

  key(i, j, k) { return (i + 512) * 1048576 + (j + 512) * 1024 + k + 512; }

  add(a, b, c, tag) {
    const id = this.t.length / 9;
    this.t.push(...a, b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    this.seen.push(0);
    (this.tags ||= []).push(tag);
    const lo = [0, 1, 2].map((k) => Math.floor((Math.min(a[k], b[k], c[k]) - 1e-5) / this.cell));
    const hi = [0, 1, 2].map((k) => Math.floor((Math.max(a[k], b[k], c[k]) + 1e-5) / this.cell));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
      const q = this.key(i, j, k);
      const l = this.cells.get(q);
      if (l) l.push(id);
      else this.cells.set(q, [id]);
    }
  }

  /** Calls hit(tag, distance) for everything on the way from p along d (length 1) up to `far`; stops when it returns true. */
  cast(px, py, pz, dx, dy, dz, far, hit) {
    const { t, seen, tags, cell } = this;
    const turn = ++this.turn;
    let last = -1;
    const n = Math.ceil(far / cell * 2.2) + 1;
    for (let s = 0; s <= n; s++) {
      const q = (s / n) * far;
      const key = this.key(Math.floor((px + dx * q) / cell), Math.floor((py + dy * q) / cell), Math.floor((pz + dz * q) / cell));
      if (key === last) continue;
      last = key;
      const list = this.cells.get(key);
      if (!list) continue;
      for (const id of list) {
        if (seen[id] === turn) continue;
        seen[id] = turn;
        const o = id * 9;
        const [ex, ey, ez, fx, fy, fz] = [t[o + 3], t[o + 4], t[o + 5], t[o + 6], t[o + 7], t[o + 8]];
        const hx = dy * fz - dz * fy;
        const hy = dz * fx - dx * fz;
        const hz = dx * fy - dy * fx;
        const det = ex * hx + ey * hy + ez * hz;
        if (det > -1e-12 && det < 1e-12) continue;
        const [sx, sy, sz] = [px - t[o], py - t[o + 1], pz - t[o + 2]];
        const u = (sx * hx + sy * hy + sz * hz) / det;
        if (u < -1e-4 || u > 1.0001) continue;
        const [qx, qy, qz] = [sy * ez - sz * ey, sz * ex - sx * ez, sx * ey - sy * ex];
        const v = (dx * qx + dy * qy + dz * qz) / det;
        if (v < -1e-4 || u + v > 1.0001) continue;
        const w = (fx * qx + fy * qy + fz * qz) / det;
        if (w > 1e-5 && w < far && hit(tags[id], w)) return;
      }
    }
  }
}

/** Directions round +z, more of them where light counts most. */
const FAN = Array.from({ length: RAYS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS);
  const a = i * 2.399963;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
});

/**
 * pieces and flats as shape.mjs makes them; stamps: extra pictures { w, h, color, rough, skin (where, if at all) }.
 * Rewrites uv to 0..1 (v downwards) and returns { color, mask, scale, stamps: [[x, y, size]] }.
 * mask: r = the player's colour, g = skin, b = roughness.
 */
export function bake(pieces, flats, stamps, size) {
  const list = pieces.flatMap(islands);
  const extra = stamps.map((s) => ({ stamp: s, w: s.w + GAP * 2, h: s.h + GAP * 2 }));
  const fit = (k) => {
    for (const s of list) {
      s.w = Math.max(3, Math.ceil((s.hi[0] - s.lo[0]) * s.scale * k)) + GAP * 2;
      s.h = Math.max(3, Math.ceil((s.hi[1] - s.lo[1]) * s.scale * k)) + GAP * 2;
      // Long flat fields lie on their side, so that rows fill up.
      s.lay = s.h > s.w;
      if (s.lay) [s.w, s.h] = [s.h, s.w];
    }
    return list.every((b) => b.w < size) && pack([...list, ...extra].sort((a, b) => b.h - a.h || b.w - a.w), size);
  };
  let [lo, hi] = [40, 2000];
  for (let i = 0; i < 12; i++) { const mid = Math.sqrt(lo * hi); if (fit(mid)) lo = mid; else hi = mid; }
  if (!fit(lo)) throw new Error('the atlas is too small');

  const W = size * S;
  const F = 13; // per pixel: place and normal in the drawing, place and normal at rest, fade
  const at = new Float32Array(W * W * F);
  const uvAt = new Float32Array(W * W * 2);
  const dim = new Float32Array(W * W);
  const own = new Int32Array(W * W).fill(-1);
  const field = new Int32Array(W * W).fill(-1);
  list.forEach((s, n) => {
    const p = s.piece;
    p.id ??= pieces.indexOf(p);
    const g = GAP * S;
    const [iw, ih] = [s.w * S - g * 2, s.h * S - g * 2];
    const [du, dv] = [(s.hi[0] - s.lo[0]) / (s.lay ? ih : iw), (s.hi[1] - s.lo[1]) / (s.lay ? iw : ih)];
    const spot = (q) => {
      const a = (p.uv[q * 2] - s.lo[0]) / Math.max(du, 1e-9);
      const b = (s.hi[1] - p.uv[q * 2 + 1]) / Math.max(dv, 1e-9);
      return s.lay ? [s.x * S + g + b, s.y * S + g + a] : [s.x * S + g + a, s.y * S + g + b];
    };
    p.at ||= new Map();
    const mine = new Set(s.uv);
    for (const q of s.uv) { const [x, y] = spot(q); p.at.set(q, [x / W, y / W]); }
    const d = p.drawn;
    for (let i = 0; i < p.tris.length; i += 3) {
      if (!mine.has(p.uvTris[i])) continue;
      const [A, B, C] = [0, 1, 2].map((k) => spot(p.uvTris[i + k]));
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      if (Math.abs(area) < 1e-9) continue;
      const v = [p.tris[i], p.tris[i + 1], p.tris[i + 2]];
      const [x0, x1] = [Math.floor(Math.min(A[0], B[0], C[0])), Math.ceil(Math.max(A[0], B[0], C[0]))];
      const [y0, y1] = [Math.floor(Math.min(A[1], B[1], C[1])), Math.ceil(Math.max(A[1], B[1], C[1]))];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const b = ((x + 0.5 - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y + 0.5 - A[1])) / area;
        const c = ((B[0] - A[0]) * (y + 0.5 - A[1]) - (x + 0.5 - A[0]) * (B[1] - A[1])) / area;
        const a = 1 - b - c;
        if (a < -1e-3 || b < -1e-3 || c < -1e-3) continue;
        const o = y * W + x;
        own[o] = p.id;
        field[o] = n;
        const w = [a, b, c];
        for (let k = 0; k < F; k++) at[o * F + k] = 0;
        dim[o] = 0;
        for (let k = 0; k < 2; k++) uvAt[o * 2 + k] = 0;
        for (let j = 0; j < 3; j++) {
          const q = v[j];
          for (let k = 0; k < 3; k++) {
            at[o * F + k] += d.old[q * 3 + k] * w[j];
            at[o * F + 3 + k] += d.nor[q * 3 + k] * w[j];
            at[o * F + 6 + k] += p.positions[q * 3 + k] * w[j];
            at[o * F + 9 + k] += p.normal[q * 3 + k] * w[j];
          }
          at[o * F + 12] += d.fade[q] * w[j];
          dim[o] += d.dim[q] * w[j];
          for (let k = 0; k < 2; k++) uvAt[o * 2 + k] += p.uv[p.uvTris[i + j] * 2 + k] * w[j];
        }
      }
    }
  });

  // ---- shadow in corners, for every fourth pixel (every second of the finished picture)
  const solid = new Rays(0.035);
  for (const p of pieces) {
    const P = p.positions;
    for (let i = 0; i < p.tris.length; i += 3) solid.add(...[0, 1, 2].map((k) => { const v = p.tris[i + k] * 3; return [P[v], P[v + 1], P[v + 2]]; }), p.drawn.o.shade ?? 1);
  }
  const Q = 4;
  const w = W / Q;
  const dark = new Float32Array(w * w).fill(-1);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    // Any covered pixel of the sixteen will do.
    let o = -1;
    for (const [i, j] of [[1, 1], [2, 2], [2, 1], [1, 2], [0, 0], [3, 3], [3, 0], [0, 3]]) { const q = (y * Q + j) * W + x * Q + i; if (own[q] >= 0) { o = q; break; } }
    if (o < 0) continue;
    const a = o * F + 6;
    let [nx, ny, nz] = [at[a + 3], at[a + 4], at[a + 5]];
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const [ux, uy, uz] = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny];
    const m = Math.hypot(ux, uy, uz);
    const [tx, ty, tz] = [ux / m, uy / m, uz / m];
    const [bx, by, bz] = [ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx];
    let sum = 0;
    for (const [i, j, k] of FAN) {
      let near = 1;
      solid.cast(at[a] + nx * 0.0015, at[a + 1] + ny * 0.0015, at[a + 2] + nz * 0.0015, tx * i + bx * j + nx * k, ty * i + by * j + ny * k, tz * i + bz * j + nz * k, FAR, (shade, t) => { const f = 1 - (1 - t / FAR) * shade; if (f < near) near = f; return near < 0.05; });
      sum += near;
    }
    dark[y * w + x] = sum / RAYS;
  }
  const lightAt = (x, y, n) => {
    const fx = (x + 0.5) / Q - 0.5;
    const fy = (y + 0.5) / Q - 0.5;
    const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
    let sum = 0;
    let many = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const [cx, cy] = [Math.min(w - 1, Math.max(0, x0 + i)), Math.min(w - 1, Math.max(0, y0 + j))];
      const v = dark[cy * w + cx];
      if (v < 0) continue;
      const q = (cy * Q + 1) * W + cx * Q + 1;
      if (field[q] >= 0 && field[q] !== n) continue;
      const k = Math.abs(1 - i - (fx - x0)) * Math.abs(1 - j - (fy - y0)) + 1e-4;
      sum += v * k;
      many += k;
    }
    return many ? sum / many : 1;
  };

  // ---- what is printed and sewn on. A stripe down the arm is for the arm, not for the jacket that it brushes.
  const limb = (d) => { const b = d.chain.limb || d.chain; return typeof b === 'string' ? b.replace(/^(skirt|neck)$/, 'trunk') : 'other'; };
  const print = new Rays(0.03);
  const sheets = flats.map((s) => ({ ...s, low: colour(s.low), high: colour(s.high) }));
  sheets.forEach((s, n) => {
    for (let i = 0; i < s.tris.length; i += 3) {
      const v = [0, 1, 2].map((k) => s.tris[i + k]);
      print.add(...v.map((q) => [s.old[q * 3], s.old[q * 3 + 1], s.old[q * 3 + 2]]), { n, v, limb: limb(s), nor: [0, 1, 2].map((k) => (s.normal[v[0] * 3 + k] + s.normal[v[1] * 3 + k] + s.normal[v[2] * 3 + k]) / 3) });
    }
  });

  const rows = pieces.map((p) => ({ low: colour(p.drawn.low), high: colour(p.drawn.high), o: p.drawn.o, limb: limb(p.drawn) }));
  /** What is printed on pixel o, or i to the right and j below its middle; null: nothing. */
  const printed = (o, i = 0, j = 0) => {
    const { o: how, limb: mine } = rows[own[o]];
    if (how.bare === true) return null;
    const go = (step, k) => { const n = field[o + step] === field[o] ? 1 : field[o - step] === field[o] ? -1 : 0; return n ? (at[(o + n * step) * F + k] - at[o * F + k]) * n : 0; };
    const [x, y, z, a, b, c] = [0, 1, 2, 3, 4, 5].map((k) => at[o * F + k] + (i ? go(1, k) * i : 0) + (j ? go(W, k) * j : 0));
    const l = Math.hypot(a, b, c) || 1;
    const [nx, ny, nz] = [a / l, b / l, c / l];
    let best = -1;
    let top = null;
    print.cast(x - nx * 0.007, y - ny * 0.007, z - nz * 0.007, nx, ny, nz, REACH + 0.007, (tag, t) => { if (t > best && tag.limb === mine && tag.nor[0] * nx + tag.nor[1] * ny + tag.nor[2] * nz > 0.35) { best = t; top = tag; } return false; });
    return top;
  };
  const prints = new Array(W * W).fill(null);
  if (flats.length) for (let o = 0; o < W * W; o++) if (own[o] >= 0) prints[o] = printed(o);

  const big = new Float32Array(W * W * 6); // rgb, dye, skin, roughness
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x;
    if (own[o] < 0) continue;
    const { low, high, o: how } = rows[own[o]];
    const a = o * F;
    const f = at[a + 12];
    let c = [0, 1, 2].map((k) => low.rgb[k] + (high.rgb[k] - low.rgb[k]) * f);
    let dye = low.dye + (high.dye - low.dye) * f;
    let skin = low.skin + (high.skin - low.skin) * f;
    const [X, Y, Z] = [at[a], at[a + 1], at[a + 2]];
    let [nx, ny, nz] = [at[a + 3], at[a + 4], at[a + 5]];
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const p = { u: uvAt[o * 2], v: uvAt[o * 2 + 1], x: X, y: Y, z: Z, nx, ny, nz };
    if (how.paint) {
      // Patterns are finer than pixels: they are asked in four places, between here and the next pixels of the same field.
      const plain = { rgb: c, dye, skin };
      const sum = [0, 0, 0, 0, 0];
      const right = x + 1 < W && field[o + 1] === field[o] ? 1 : 0;
      const down = y + 1 < W && field[o + W] === field[o] ? W : 0;
      for (const [i, j] of SPOTS) {
        const at2 = (list, wide, k) => list[o * wide + k] + (list[(o + right) * wide + k] - list[o * wide + k]) * i + (list[(o + down) * wide + k] - list[o * wide + k]) * j;
        const seen = how.paint(i + j ? { ...p, u: at2(uvAt, 2, 0), v: at2(uvAt, 2, 1), x: at2(at, F, 0), y: at2(at, F, 1), z: at2(at, F, 2) } : p);
        const [q, k] = !seen ? [plain, 0] : Array.isArray(seen) ? [colour(seen[0]), seen[1]] : [colour(seen), 1];
        for (let n = 0; n < 3; n++) sum[n] += plain.rgb[n] + (q.rgb[n] - plain.rgb[n]) * k;
        sum[3] += dye + (q.dye - dye) * k;
        sum[4] += skin + (q.skin - skin) * k;
      }
      c = sum.slice(0, 3).map((v) => v / 4);
      [dye, skin] = [sum[3] / 4, sum[4] / 4];
    }
    let gloss = how.gloss ?? (skin > 0.5 ? 0.42 : 0.12);
    let bright = dim[o];
    // Along the edge of a print a pixel gets as much of it as it covers.
    const here = prints[o];
    const edge = [1, -1, W, -W].some((k) => field[o + k] === field[o] && prints[o + k]?.n !== here?.n);
    if (here || edge) {
      const tops = edge ? FOUR.flatMap((j) => FOUR.map((i) => printed(o, i, j))) : [here];
      const sum = [0, 0, 0, 0, 0, 0];
      for (const top of tops) {
        let q = [...c, dye, skin, gloss];
        if (top) {
          const s = sheets[top.n];
          const h = s.o.to ? top.v.reduce((n, v) => n + s.fade[v], 0) / 3 : 0;
          q = [...s.low.rgb.map((v, i) => v + (s.high.rgb[i] - v) * h), s.low.dye, s.low.skin, s.o.gloss ?? gloss];
        }
        for (let k = 0; k < 6; k++) sum[k] += q[k] / tops.length;
      }
      c = sum.slice(0, 3);
      [dye, skin, gloss] = sum.slice(3);
    }
    if (how.fold) {
      // Folds, seen from above: what looks up is lighter, what looks down darker, valleys darker still.
      const e = 0.005;
      const h = how.fold(p);
      const up = how.fold({ ...p, v: p.v + e, y: p.y + e });
      const on = how.fold({ ...p, u: p.u + e, x: p.x + nz * e, z: p.z - nx * e });
      bright *= Math.max(0.6, Math.min(1.22, 1 + ((h - up) / e) * 0.5 + ((h - on) / e) * 0.18 + Math.min(0, h) * 14));
    }
    // Corners are darker, and what light there is has been thrown back by the cloth itself.
    const free = how.even ? 1 : Math.min(1, lightAt(x, y, field[o]) * 1.16);
    const k = bright * (0.3 + 0.7 * free);
    const b = o * 6;
    for (let i = 0; i < 3; i++) big[b + i] = c[i] * k * (skin > 0.5 ? 1 - (1 - free) * [0, 0.16, 0.2][i] : 1);
    big[b + 3] = dye;
    big[b + 4] = skin;
    big[b + 5] = Math.max(0.05, 0.94 - 0.8 * gloss);
  }

  // ---- shrunk, and drawn out over the gaps
  const out = new Float32Array(size * size * 6);
  const full = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let n = 0;
    const o = (y * size + x) * 6;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const q = (y * S + j) * W + x * S + i;
      if (own[q] < 0) continue;
      n++;
      for (let k = 0; k < 6; k++) out[o + k] += big[q * 6 + k];
    }
    if (!n) continue;
    full[y * size + x] = 1;
    for (let k = 0; k < 6; k++) out[o + k] /= n;
  }
  for (let turn = 0; turn < 24; turn++) {
    const was = full.slice();
    let left = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const o = y * size + x;
      if (was[o]) continue;
      let n = 0;
      const sum = [0, 0, 0, 0, 0, 0];
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [a, b] = [x + i, y + j];
        if (a < 0 || b < 0 || a >= size || b >= size || !was[b * size + a]) continue;
        n++;
        for (let k = 0; k < 6; k++) sum[k] += out[(b * size + a) * 6 + k];
      }
      if (!n) { left++; continue; }
      for (let k = 0; k < 6; k++) out[o * 6 + k] = sum[k] / n;
      full[o] = 1;
    }
    if (!left) break;
  }
  const color = blank(size, size, [60, 60, 60, 255]);
  const mask = blank(size, size, [0, 0, 220, 255]);
  for (let o = 0; o < size * size; o++) {
    for (let k = 0; k < 3; k++) color.data[o * 4 + k] = srgb(out[o * 6 + k]);
    for (let k = 0; k < 3; k++) mask.data[o * 4 + k] = Math.round(out[o * 6 + 3 + k] * 255);
  }
  for (const e of extra) for (let y = 0; y < e.h; y++) for (let x = 0; x < e.w; x++) {
    const o = ((e.y + y) * size + e.x + x) * 4;
    const i = (Math.min(e.stamp.h - 1, Math.max(0, y - GAP)) * e.stamp.w + Math.min(e.stamp.w - 1, Math.max(0, x - GAP))) * 4;
    for (let k = 0; k < 3; k++) color.data[o + k] = e.stamp.color[i + k];
    mask.data[o] = 0;
    mask.data[o + 1] = e.stamp.skin ? e.stamp.skin[i] : 0;
    mask.data[o + 2] = e.stamp.rough[i];
  }
  for (const p of pieces) {
    const uv = new Float32Array(p.uv.length);
    for (const [a, [x, y]] of p.at) { uv[a * 2] = x; uv[a * 2 + 1] = y; }
    p.uv = uv;
  }
  return { color, mask, scale: lo, stamps: extra.map((e) => [(e.x + GAP) / size, (e.y + GAP) / size, e.stamp.w / size]) };
}
