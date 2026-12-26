// The drawing tools of the street style: rounded shapes laid round the body, quilting, bands, ribbons and everything sewn
// on top of them. A drawing is a Cloth; `sewn` in shape.mjs turns it into the pieces that build.mjs wants.
//
// Space: metres, feet on y = 0, facing +z, the right side at -x, arms hanging straight down, thumbs to the front.
// Colours are names of colours.mjs, '#rrggbb', or { skin: [r, g, b] } / { main: [r, g, b] } (linear, times skin or player's colour).
// Options that every shape takes:
//   to     colour at the top of the shape, for a vertical gradient        tint   (x, y, z) => brightness, for shadows in corners
//   flat   true: no triangles at all, the shape is only painted on whatever lies up to 3.5 cm below it (patches and
//          strokes without `thick`, unless flat: false)
//   paint  (p) => colour, [colour, 0..1] or null: a pattern. p = { u: metres round the shape, v: metres up it, x, y, z }
//   fine   how many pixels it gets, 1 = as many as cloth           gloss  0 = cloth ... 1 = wet
//   stiff  does not bend, like a button
//   care   how much its shape matters when the mesh is made lighter   until  0, 1 or 2: the smallest size that still has it   since  the first size that has it
//   hold   the height of a row that keeps all its corners in every size, because something in another file is sewn to it
//   holy   worn for faith: no blood on it                          bone   see `on`
import * as THREE from '../../../client/vendor/three.module.min.js';

const TAU = Math.PI * 2;

/** Tangents for a smooth curve through keys that never overshoots them (Fritsch and Carlson). */
function tangents(t, v) {
  const n = t.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (t[i + 1] - t[i] || 1e-9));
  return v.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    return (3 * (d[i - 1] + d[i])) / ((2 * d[i] + d[i - 1]) / d[i - 1] + (d[i] + 2 * d[i - 1]) / d[i]) || 0;
  });
}

/** Rows of keys with `steps` sections between two of them, on a smooth curve. */
export function curve(keys, steps) {
  if (steps < 2) return keys;
  const t = keys.map((_, i) => i);
  const m = keys[0].map((_, j) => tangents(t, keys.map((k) => k[j])));
  const out = [];
  for (let i = 0; i < keys.length - 1; i++) {
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push(keys[i].map((a, j) => a * (2 * u3 - 3 * u2 + 1) + m[j][i] * (u3 - 2 * u2 + u) + keys[i + 1][j] * (3 * u2 - 2 * u3) + m[j][i + 1] * (u3 - u2)));
    }
  }
  out.push(keys[keys.length - 1]);
  return out;
}

/** Point of a cross-section at angle a. */
export function around([y, w, f, b, n, z, x], a) {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const d = c > 0 ? f : b;
  const r = (Math.abs(s / w) ** n + Math.abs(c / d) ** n) ** (-1 / n);
  return [x + r * s, y, z + r * c];
}

/**
 * A solid described by its horizontal cross-sections, from bottom to top:
 *   [y, half width, front depth, back depth, squareness (2 = oval, 4 = nearly a box), z, x]
 * `steps` adds in-between sections on a smooth curve. Pieces of clothing are measured against a Form.
 */
export class Form {
  constructor(keys, { steps = 1, x = 0, z = 0 } = {}) {
    this.rings = curve(keys.map(([y, w, f = w, b = f, n = 2.2, dz = 0, dx = 0]) => [y, w, f, b, n, dz + z, dx + x]), steps);
  }

  /** The cross-section at height y. */
  at(y) {
    const R = this.rings;
    let i = 0;
    while (i < R.length - 2 && R[i + 1][0] < y) i++;
    const a = R[i];
    const b = R[i + 1];
    const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1e-9)));
    return a.map((v, j) => (j ? v + (b[j] - v) * t : y));
  }

  /** The same, wider by d all round. */
  wider(d) {
    const f = new Form([[0, 1]]);
    f.rings = this.rings.map(([y, w, a, b, n, z, x]) => [y, w + d, a + d, b + d, n, z, x]);
    return f;
  }

  /** Point on the surface at angle a (0 = front, PI/2 = the wearer's left), lifted off it by `lift`. */
  point(a, y, lift = 0) {
    const p = around(this.at(y), a);
    if (!lift) return p;
    const n = this.normal(a, y);
    return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
  }

  normal(a, y) {
    const p = around(this.at(y), a - 0.03);
    const q = around(this.at(y), a + 0.03);
    const r = around(this.at(y - 0.004), a);
    const s = around(this.at(y + 0.004), a);
    return unit(cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [s[0] - r[0], s[1] - r[1], s[2] - r[2]])) || [0, 0, 1];
  }

  /** The angle at which the surface passes x at height y, on the front or the back. */
  angle(x, y, back = false) {
    const [, w, f, b, n, , cx] = this.at(y);
    const k = Math.max(-0.999, Math.min(0.999, (x - cx) / w));
    const z = (back ? b : f) * (1 - Math.abs(k) ** n) ** (1 / n);
    return Math.atan2(k * w, back ? -z : z);
  }
}

/** Half of a roll of down, from one seam to the next: [place, how full]. It is round at the outline, where everybody sees it. */
export const ROLL = [[0.15, 0.76], [0.48, 1], [0.83, 0.8]];

/** Cloth gathers where it is stitched: short creases on both sides of every seam. seams: how far up the picture they are. */
const gathers = (seams) => ({ u, v }) => {
  let h = 0;
  for (const s of seams) {
    const d = (v - s) / 0.024;
    if (d > -2 && d < 2) h += 0.0052 * Math.exp(-d * d) * Math.sin(u * 104 + 2.1 * Math.sin(u * 37 + s * 90) + s * 50);
  }
  return h;
};

/** A Form is straight between its sections, so a patch gets an extra row wherever it crosses one. */
function laid(form, rows) {
  const out = [rows[0]];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1];
    const b = rows[i];
    const from = (a[1] + a[3]) / 2;
    const to = (b[1] + b[3]) / 2;
    const cuts = form.rings.map((r) => (r[0] - from) / (to - from)).filter((t) => t > 0.12 && t < 0.88).sort((p, q) => p - q);
    for (const t of cuts) out.push(a.map((v, j) => v + (b[j] - v) * t));
    out.push(b);
  }
  return out;
}

export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : null;
};
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Cloth {
  /** detail: 1 = full, less = fewer sides on everything. */
  constructor(detail = 1) {
    this.detail = detail;
    this.pos = []; // per vertex
    this.nor = [];
    this.fade = []; // 0..1 between the two colours of the shape
    this.dim = []; // brightness
    this.bone = [];
    this.uv = []; // per point of the texture, metres
    this.idx = []; // three vertices per triangle
    this.uvIdx = []; // and their points of the texture
    this.shapes = []; // { from, to: vertices, first, last: corners in idx, low, high: colours, o: options }
    this.stack = [new THREE.Matrix4()];
    this.boneIndex = 'trunk';
  }

  sides(n) {
    return Math.max(4, Math.round(n * this.detail));
  }

  /** Everything added inside fn moves with this bone: see `follow` in shape.mjs for what it can be. */
  on(bone, fn) {
    const was = this.boneIndex;
    this.boneIndex = bone;
    fn();
    this.boneIndex = was;
    return this;
  }

  /** Runs fn for the right side of the body and again, mirrored, for the left. side = 1 right, -1 left. */
  both(fn) {
    for (const side of [1, -1]) this.group([0, 0, 0], [0, 0, 0], () => fn(side), [side, 1, 1]);
    return this;
  }

  /** Everything added inside fn is placed relative to this position, rotation (radians, x then y then z) and scale. */
  group(p, r, fn, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn(this);
    this.stack.pop();
    return this;
  }

  /** Begins a shape: returns the functions that take in vertices, points of the texture and triangles. */
  #shape(color, o, y0, y1) {
    const M = this.stack[this.stack.length - 1];
    const e = M.elements;
    const flip = M.determinant() < 0 !== !!o.flip;
    const N = new THREE.Matrix3().getNormalMatrix(M).elements;
    const bone = o.bone ?? this.boneIndex;
    const shape = { from: this.pos.length / 3, to: 0, first: this.idx.length, last: 0, low: color, high: o.to || color, o };
    this.shapes.push(shape);
    return {
      put: ([x, y, z], n, bright = 1) => {
        const X = e[0] * x + e[4] * y + e[8] * z + e[12];
        const Y = e[1] * x + e[5] * y + e[9] * z + e[13];
        const Z = e[2] * x + e[6] * y + e[10] * z + e[14];
        const s = o.flip ? -1 : 1;
        const turned = [(N[0] * n[0] + N[3] * n[1] + N[6] * n[2]) * s, (N[1] * n[0] + N[4] * n[1] + N[7] * n[2]) * s, (N[2] * n[0] + N[5] * n[1] + N[8] * n[2]) * s];
        if (o.middle && Math.abs(X) < 1e-4) { turned[0] = 0; if (Math.hypot(turned[1], turned[2]) < 0.2 * Math.hypot(...n)) turned[1] = -1; }
        const m = unit(turned) || [0, 1, 0];
        this.pos.push(X, Y, Z);
        this.nor.push(m[0], m[1], m[2]);
        this.fade.push(o.to ? (y - y0) / (y1 - y0 || 1) : 0);
        this.dim.push((o.tint ? o.tint(X, Y, Z) : 1) * bright);
        this.bone.push(bone);
        return this.pos.length / 3 - 1;
      },
      point: (u, v) => this.uv.push(u, v) / 2 - 1,
      tri: (a, b, c, p, q, r) => {
        if (flip) { this.idx.push(a, c, b); this.uvIdx.push(p, r, q); } else { this.idx.push(a, b, c); this.uvIdx.push(p, q, r); }
      },
      end: () => { shape.to = this.pos.length / 3; shape.last = this.idx.length; return this; },
    };
  }

  /**
   * Skins a grid of points: rows from bottom to top, columns anticlockwise seen from above. Each row is a flat array x, y, z, x, y, z...
   *   closed       the last column joins the first
   *   base, top    'round' or 'flat' closes that end of a tube       hard   rows with a sharp edge
   *   bright       brightness per column                             skip   (row, column) => true leaves that quad out
   *   up           the normal where the grid has none
   *   middle       this is one half of something: where it meets the other half at x = 0 the light runs on
   *   gathers      the rows with a sharp edge are stitched seams, where the cloth gathers
   */
  grid(rows, color, o = {}) {
    const R = rows.length;
    const cols = rows[0].length / 3;
    const wrap = o.closed ? cols + 1 : cols;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const row of rows) for (let c = 0; c < cols; c++) { y0 = Math.min(y0, row[c * 3 + 1]); y1 = Math.max(y1, row[c * 3 + 1]); }
    const stitched = [];
    if (o.gathers) o = { ...o, fold: gathers(stitched) };
    const { put, point, tri, end } = this.#shape(color, o, y0, y1);
    const P = (r, c) => {
      const k = (o.closed ? (c + cols) % cols : Math.max(0, Math.min(cols - 1, c))) * 3;
      return [rows[r][k], rows[r][k + 1], rows[r][k + 2]];
    };
    const slope = (r, c, lo, hi) => unit(cross(minus(P(r, c + 1), P(r, c - 1)), minus(P(Math.min(hi, r + 1), c), P(Math.max(lo, r - 1), c))));

    // The texture is a rectangle: as wide as the widest row, as high as the way up the shape. The middles of round and
    // flat ends are one more row each.
    const long = rows.map((_, r) => { let s = 0; for (let c = 0; c < wrap - 1; c++) s += far(P(r, c), P(r, c + 1)); return s; });
    const widest = long.indexOf(Math.max(...long));
    const U = [0];
    const V = [0];
    // The sides of something sewn on are sunk into what is below it: nobody sees more than a thread of them.
    const seen = (d, i, n) => Math.max(1e-5, o.rim && (i === 1 || i === n - 1) ? Math.min(d, o.rim) : d);
    for (let c = 1; c < wrap; c++) U.push(U[c - 1] + seen(far(P(widest, c - 1), P(widest, c)), c, wrap));
    for (let r = 1; r < R; r++) { let s = 0; for (let c = 0; c < cols; c++) s += far(P(r - 1, c), P(r, c)); V.push(V[r - 1] + seen(s / cols, r, R)); }
    const points = V.map((v) => U.map((u) => point(u, v)));

    const cuts = [0, ...(o.hard || []), R - 1];
    if (o.gathers) stitched.push(...cuts.map((r) => V[r]));
    const ends = [];
    for (let s = 0; s < cuts.length - 1; s++) {
      const lo = cuts[s];
      const hi = cuts[s + 1];
      if (hi <= lo) continue;
      const at = [];
      for (let r = lo; r <= hi; r++) {
        const ns = [];
        for (let c = 0; c < cols; c++) {
          let n = slope(r, c, lo, hi);
          for (let k = 1; !n && k <= hi - lo; k++) n = slope(Math.min(hi, Math.max(lo, r + (r === lo ? k : -k))), c, lo, hi);
          ns.push(n || o.up || [0, 1, 0]);
        }
        at.push(Array.from({ length: wrap }, (_, c) => put(P(r, c % cols), ns[c % cols], o.bright?.[c % cols])));
      }
      if (lo === 0) ends[0] = at[0];
      if (hi === R - 1) ends[1] = at[hi - lo];
      for (let r = lo; r < hi; r++) {
        const [a, b] = [at[r - lo], at[r - lo + 1]];
        const [p, q] = [points[r], points[r + 1]];
        for (let c = 0; c < wrap - 1; c++) {
          if (o.skip?.(r, c)) continue;
          tri(a[c], a[c + 1], b[c + 1], p[c], p[c + 1], q[c + 1]);
          tri(a[c], b[c + 1], b[c], p[c], q[c + 1], q[c]);
        }
      }
    }
    for (const [kind, r, sign, at] of [[o.base, 0, -1, ends[0]], [o.top, R - 1, 1, ends[1]]]) {
      if (!kind) continue;
      const mid = [0, 0, 0];
      const axis = [0, 0, 0];
      for (let c = 0; c < cols; c++) {
        const p = P(r, c);
        for (let k = 0; k < 3; k++) mid[k] += p[k] / cols;
        const x = cross(p, P(r, c + 1));
        for (let k = 0; k < 3; k++) axis[k] += x[k];
      }
      const out = (unit(axis) || [0, 1, 0]).map((v) => v * sign);
      let reach = 0;
      for (let c = 0; c < cols; c++) reach += far(P(r, c), mid) / cols;
      const rim = kind === 'flat' ? Array.from({ length: wrap }, (_, c) => put(P(r, c % cols), out)) : at;
      const m = put(mid, out);
      const v = V[r] + sign * Math.max(1e-5, reach);
      for (let c = 0; c < wrap - 1; c++) {
        const q = point((U[c] + U[c + 1]) / 2, v);
        if (sign > 0) tri(m, rim[c], rim[c + 1], q, points[r][c], points[r][c + 1]);
        else tri(m, rim[c + 1], rim[c], q, points[r][c + 1], points[r][c]);
      }
    }
    return end();
  }

  /** A plain list of triangles in local space with normals per vertex: { pos, nor, idx }. Its texture is laid out side by side. */
  solid({ pos, nor, idx }, color, o = {}) {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
    const { put, point, tri, end } = this.#shape(color, o, y0, y1);
    const S = new THREE.Vector3().setFromMatrixScale(this.stack[this.stack.length - 1]);
    const scale = [S.x, S.y, S.z];
    const vertex = new Map();
    const points = new Map();
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]];
      const p = t.map((v) => [0, 1, 2].map((k) => pos[v * 3 + k]));
      const n = unit(cross(minus(p[1], p[0]), minus(p[2], p[0]))) || [0, 1, 0];
      // Seen from the side that the triangle looks to most.
      const k = [0, 1, 2].reduce((a, b) => (Math.abs(n[b]) > Math.abs(n[a]) + 1e-6 ? b : a), 0);
      const side = k * 2 + (n[k] > 0 ? 1 : 0);
      const [a, b] = [[2, 1], [0, 2], [0, 1]][k];
      const vs = t.map((v) => { if (!vertex.has(v)) vertex.set(v, put([0, 1, 2].map((c) => pos[v * 3 + c]), [0, 1, 2].map((c) => nor[v * 3 + c]))); return vertex.get(v); });
      // Corners at the same place share their point of the texture: a box has six fields, its bevels belong to them.
      const ps = p.map((q) => { const id = `${side},${q.map((x) => Math.round(x * 1e5))}`; if (!points.has(id)) points.set(id, point(q[a] * scale[a], q[b] * scale[b])); return points.get(id); });
      tri(...vs, ...ps);
    }
    return end();
  }

  /** Box of width w, height h, depth d. `bevel` rounds its edges. p, r, s: place, rotation, scale. */
  box(w, h, d, color, o = {}) {
    const make = () => this.solid(boxOf(w, h, d, o.bevel ?? Math.min(0.03, Math.min(w, h, d) * 0.18)), color, o);
    return o.p || o.r || o.s ? this.group(o.p, o.r, make, o.s) : make();
  }

  /** A closed solid through the sections of a Form, or of a list of sections. Ends are rounded by default. */
  loft(form, color, o = {}) {
    const rings = form.rings || new Form(form, o).rings;
    const n = this.sides(o.seg || 16);
    const angles = Array.from({ length: n }, (_, i) => (i / n) * TAU - Math.PI);
    const rows = rings.map((ring) => angles.flatMap((a) => { const p = around(ring, a); return [p[0], p[1] + (o.dip ? o.dip(a, ring[0]) : 0), p[2]]; }));
    return this.grid(rows, color, { base: 'round', top: 'round', ...o, closed: true });
  }

  /**
   * Down quilting: a tube round a Form whose surface swells between seams. seams: heights from bottom to top.
   *   puff   [lift at a seam, lift between two], or (y) => such a pair
   *   arc    [from, to] or (y) => such a pair leaves the tube open; its two edges bend in by `tuck`
   */
  quilt(form, seams, puff, color, o = {}) {
    const closed = !o.arc;
    const arc = typeof o.arc === 'function' ? o.arc : () => o.arc || [-Math.PI, Math.PI];
    const n = this.sides(o.seg || 20);
    const angles = (y) => { const [a0, a1] = arc(y); return Array.from({ length: closed ? n : n + 1 }, (_, i) => a0 + (i / n) * (a1 - a0)); };
    const rows = [];
    const hard = [];
    const swell = typeof puff === 'function' ? puff : () => puff;
    const add = (y, k) => {
      const [lo, hi] = swell(y);
      const [, w, f, b, q, z, x] = form.at(y);
      rows.push(angles(y).flatMap((a, i) => {
        const l = !closed && (i === 0 || i === n) ? o.tuck ?? -0.004 : lo + (hi - lo) * k;
        return around([y + (o.dip ? o.dip(a, y) : 0), w + l, f + l, b + l, q, z, x], a);
      }));
    };
    for (let i = 0; i < seams.length - 1; i++) {
      const h = seams[i + 1] - seams[i];
      if (i) hard.push(rows.length);
      add(seams[i], 0);
      for (const [t, k] of ROLL) add(seams[i] + h * t, k);
    }
    add(seams[seams.length - 1], 0);
    return this.grid(rows, color, { base: closed && 'round', top: closed && 'round', gathers: true, ...o, hard, closed });
  }

  /**
   * Something pulled over a head: skins a Form from height y0 to y1 and leaves a hole at the front.
   * hole = { y, h, w, n }: its middle, half height, half width as an angle, and how square it is.
   * Returns `edge(t)`: the hole's outline as [angle, height], once round for t from 0 to 1.
   */
  cowl(form, y0, y1, hole, color, o = {}) {
    const { y, h, w, n: q = 2.4 } = hole;
    const n = this.sides(o.seg || 18);
    const gap = (v) => w * Math.max(0, 1 - Math.min(1, Math.abs(v - y) / h) ** q) ** (1 / q);
    const levels = [y0, ...form.rings.map((r) => r[0]).filter((v) => v > y0 + 0.01 && v < y1 - 0.004 && Math.abs(v - y) > h + 0.012), y1];
    for (let i = 0; i <= 8; i++) {
      const v = y + h * Math.sin((i / 8 - 0.5) * Math.PI);
      if (v > y0 + 0.004 && v < y1 - 0.004) levels.push(v);
    }
    levels.sort((a, b) => a - b);
    const rows = levels.map((v) => { const g = gap(v); return Array.from({ length: n + 1 }, (_, i) => form.point(g + (i / n) * (TAU - 2 * g), v, o.lift || 0)).flat(); });
    // Closed at the crown.
    const last = rows[rows.length - 1];
    const mid = [0, 1, 2].map((k) => last.reduce((sum, v, i) => sum + (i % 3 === k ? v : 0), 0) / (n + 1));
    mid[1] += 0.002;
    rows.push(Array.from({ length: n + 1 }, () => mid).flat());
    this.grid(rows, color, o);
    return (t) => {
      const s = Math.sin(t * TAU);
      const c = Math.cos(t * TAU);
      const r = (Math.abs(s) ** q + Math.abs(c) ** q) ** (-1 / q);
      return [s * r * w, y + c * r * h];
    };
  }

  /**
   * A band of cloth round a Form from height y0 to y1, standing `lift` off it: belts, cuffs, hems, collars.
   * `mids` adds rows in between so that a tall band follows a curved body; `arc` leaves it open.
   */
  band(form, y0, y1, lift, color, o = {}) {
    const n = this.sides(o.seg || 16);
    const [a0, a1] = o.arc || [-Math.PI, Math.PI];
    const closed = !o.arc;
    const angles = Array.from({ length: closed ? n : n + 1 }, (_, i) => a0 + (i / n) * (a1 - a0));
    const low = -(o.sink ?? 0.006);
    const edge = o.edge ?? 0.003;
    const mids = Array.from({ length: o.mids || 0 }, (_, i) => y0 + ((i + 1) / (o.mids + 1)) * (y1 - y0));
    const levels = [[y0, low], [y0 + edge, lift], ...mids.map((y) => [y, lift]), [y1 - edge, lift], [y1, low]];
    const flare = o.flare || (() => 0);
    const rows = levels.map(([y, l], r) => {
      const k = r / (levels.length - 1);
      return angles.flatMap((a, i) => form.point(a, y + (o.dip ? o.dip(a, k) : 0), !closed && (i === 0 || i === n) ? low : l + (l > 0 ? flare(k, a) : 0)));
    });
    return this.grid(rows, color, { ...o, closed });
  }

  /**
   * A piece sewn on to a Form. rows: [x0, y0, x1, y1] from bottom to top, the left and right ends of each row.
   *   lift    how far it stands off the cloth     thick   > 0 gives it rounded edges that reach down to the cloth
   *   back    sewn on the back                    across  number of strips between the two ends
   */
  patch(form, given, color, o = {}) {
    const { lift = 0.004, thick = 0, back = false, across = 2 } = o;
    const rows = laid(form, given);
    const list = thick ? [rows[0], ...rows, rows[rows.length - 1]] : rows;
    const ts = Array.from({ length: across + 1 }, (_, i) => i / across);
    const cols = thick ? [0, ...ts, 1] : ts;
    const out = list.map(([x0, y0, x1, y1], r) => cols.flatMap((t, c) => {
      const rim = thick && (r === 0 || r === list.length - 1 || c === 0 || c === cols.length - 1);
      const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
      return form.point(form.angle(x, y, back), y, rim ? lift - thick : lift);
    }));
    return this.#facing(out, form, color, { flat: !thick, rim: thick ? 0.005 : 0, ...o }, back);
  }

  /** A ribbon of constant width along a line of [x, y] points on a Form: seams, stripes, stitches, letters. */
  stroke(form, given, width, color, o = {}) {
    // What is only printed has to follow the curve of the body closely, or the line breaks up.
    const points = o.thick || o.loop ? given : given.flatMap((p, i) => {
      const q = given[i + 1];
      if (!q) return [p];
      const m = Math.max(1, Math.ceil(Math.max(Math.abs(q[0] - p[0]) / 0.03, Math.abs(q[1] - p[1]) / 0.05)));
      return Array.from({ length: m }, (_, k) => [0, 1, 2].map((j) => (j < 2 ? p[j] + ((q[j] - p[j]) * k) / m : (p[2] ?? 1) + (((q[2] ?? 1) - (p[2] ?? 1)) * k) / m)));
    });
    const n = points.length;
    const rows = points.map((p, i) => {
      const a = points[o.loop ? (i + n - 1) % n : Math.max(0, i - 1)];
      const b = points[o.loop ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = ((p[2] ?? 1) * width) / 2;
      const nx = (-(b[1] - a[1]) / l) * w;
      const ny = ((b[0] - a[0]) / l) * w;
      return [p[0] + nx, p[1] + ny, p[0] - nx, p[1] - ny];
    });
    if (o.loop) rows.push(rows[0]);
    return this.patch(form, rows, color, { across: 1, lift: 0.005, ...o });
  }

  // Turns a patch the right way out, whichever way its rows were listed.
  #facing(rows, form, color, o, back) {
    const at = (i, j) => rows[i].slice(j * 3, j * 3 + 3);
    let score = 0;
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < rows[0].length / 3 - 1; j++) {
        const p = at(i, j);
        const n = cross(minus(at(i, j + 1), p), minus(at(i + 1, j), p));
        const m = form.normal(form.angle(p[0], p[1], back), p[1]);
        score += n[0] * m[0] + n[1] * m[1] + n[2] * m[2];
      }
    }
    if (score < 0) rows.reverse();
    return this.grid(rows, color, { up: [0, 0, back ? -1 : 1], ...o });
  }

  /** A round button or stud with a raised middle, and a dark ring painted under it so that it reads from afar. */
  button(form, x, y, r, color, o = {}) {
    const a = form.angle(x, y, o.back);
    this.stud(form.point(a, y, o.lift ?? 0.004), form.normal(a, y), r, color, o);
    return this;
  }

  /** A low cone at p facing along n. */
  stud(p, n, r, color, o = {}) {
    const side = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
    const up = cross(n, side);
    const sides = this.sides(o.seg || 7);
    const ring = (rad, h) => {
      const row = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * TAU;
        for (let k = 0; k < 3; k++) row.push(p[k] + (side[k] * Math.cos(a) + up[k] * Math.sin(a)) * rad + n[k] * h);
      }
      return row;
    };
    if (o.rim !== false) this.grid([ring(r * 1.5, 0), ring(r * 0.5, 0.0005)], o.rim || 'ink', { closed: true, top: 'flat', flat: true });
    return this.grid([ring(r, 0), ring(r * 0.72, o.h ?? r * 0.6)], color, { closed: true, top: 'round', until: 1, stiff: true, ...o });
  }

  /**
   * A round bar bent through points [x, y, z, radius, (thickness)]: fingers, moustaches, straps, pipes.
   *   steps   extra sections between points      face   direction that the thickness is measured along
   */
  sweep(points, color, o = {}) {
    const keys = points.map(([x, y, z, r, t = r]) => [x, y, z, r, t]);
    let path = keys;
    const steps = o.steps || 1;
    if (steps > 1) {
      path = [];
      const K = (i) => keys[Math.max(0, Math.min(keys.length - 1, i))];
      for (let i = 0; i < keys.length - 1; i++) {
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          path.push(keys[i].map((_, j) => {
            const [a, b, c, d] = [K(i - 1)[j], K(i)[j], K(i + 1)[j], K(i + 2)[j]];
            return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
          }));
        }
      }
      path.push(keys[keys.length - 1]);
    }
    const n = this.sides(o.seg || 6);
    // Bent into a ring it has no ends: they lean the same way and do not part.
    const last = path.length - 1;
    const loop = last > 2 && far(path[0], path[last]) < 1e-5;
    let side = null;
    const frames = path.map((p, i) => {
      const [on, back] = loop && (i === 0 || i === last) ? [1, last - 1] : [Math.min(last, i + 1), Math.max(0, i - 1)];
      const T = unit(minus(path[on], path[back])) || [0, 1, 0];
      const f = o.face || side || (Math.abs(T[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0]);
      const k = f[0] * T[0] + f[1] * T[1] + f[2] * T[2];
      side = unit([f[0] - T[0] * k, f[1] - T[1] * k, f[2] - T[2] * k]) || side || [1, 0, 0];
      return { T, side, B: cross(T, side) };
    });
    // Whatever it has twisted by on the way round is shared out.
    const [s0, e] = [frames[0].side, frames[last]];
    const twist = loop ? Math.atan2(s0[0] * e.B[0] + s0[1] * e.B[1] + s0[2] * e.B[2], s0[0] * e.side[0] + s0[1] * e.side[1] + s0[2] * e.side[2]) : 0;
    const rows = path.map((p, i) => {
      const { side: S, B } = frames[i];
      const row = [];
      for (let c = 0; c < n; c++) {
        const w = (c / n) * TAU + (twist * i) / last;
        const s = Math.sin(w) * Math.max(0.0005, p[3]);
        const q = Math.cos(w) * Math.max(0.0005, p[4]);
        for (let j = 0; j < 3; j++) row.push(p[j] + S[j] * q + B[j] * s);
      }
      return row;
    });
    return this.grid(rows, color, { base: loop ? null : 'round', top: loop ? null : 'round', ...o, closed: true });
  }

  /** An egg at p with radii r. `lat` cuts it: [-1, 1] is whole, [0, 1] is the upper half. */
  orb(p, r, color, o = {}) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    const seg = o.seg || 12;
    const [lo, hi] = o.lat || [-1, 1];
    const a0 = (lo * Math.PI) / 2;
    const a1 = (hi * Math.PI) / 2;
    const n = Math.max(2, Math.round((this.sides(seg) * (a1 - a0)) / TAU) - (lo === -1 ? 1 : 0));
    const rings = [];
    for (let i = 0; i <= n; i++) {
      // The tips are closed by a cap, so the outermost rings stop a little short of them.
      const t = lo === -1 && i === 0 ? 0.45 / n : hi === 1 && i === n ? 1 - 0.45 / n : i / n;
      const a = a0 + (a1 - a0) * t;
      rings.push([p[1] + Math.sin(a) * ry, Math.cos(a) * rx, Math.cos(a) * rz, Math.cos(a) * rz, 2, p[2], p[0]]);
    }
    return this.loft({ rings }, color, { base: lo === -1 ? 'round' : 'flat', top: hi === 1 ? 'round' : 'flat', ...o, seg });
  }
}

/** A box with bevelled edges that catch the light. */
function boxOf(w, h, d, bevel) {
  const b = Math.max(1e-5, Math.min(bevel, w * 0.49, h * 0.49, d * 0.49));
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const pos = [];
  const nor = [];
  const idx = [];
  const face = (...p) => {
    const k = pos.length / 3;
    const n = unit(cross(minus(p[1], p[0]), minus(p[2], p[0]))) || [0, 1, 0];
    const out = n[0] * p[0][0] + n[1] * p[0][1] + n[2] * p[0][2] < 0;
    for (const q of p) { pos.push(...q); nor.push(...(out ? n.map((v) => -v) : n)); }
    for (let i = 1; i < p.length - 1; i++) idx.push(k, k + (out ? i + 1 : i), k + (out ? i : i + 1));
  };
  for (const s of [1, -1]) {
    face([s * x, -y + b, z - b], [s * x, -y + b, -z + b], [s * x, y - b, -z + b], [s * x, y - b, z - b]);
    face([-x + b, s * y, z - b], [x - b, s * y, z - b], [x - b, s * y, -z + b], [-x + b, s * y, -z + b]);
    face([-x + b, -y + b, s * z], [x - b, -y + b, s * z], [x - b, y - b, s * z], [-x + b, y - b, s * z]);
    if (bevel < 1e-4) continue;
    for (const t of [1, -1]) {
      face([s * x, t * (y - b), z - b], [s * x, t * (y - b), -z + b], [s * (x - b), t * y, -z + b], [s * (x - b), t * y, z - b]);
      face([s * x, -y + b, t * (z - b)], [s * x, y - b, t * (z - b)], [s * (x - b), y - b, t * z], [s * (x - b), -y + b, t * z]);
      face([-x + b, s * y, t * (z - b)], [x - b, s * y, t * (z - b)], [x - b, s * (y - b), t * z], [-x + b, s * (y - b), t * z]);
      for (const q of [1, -1]) face([s * (x - b), t * (y - b), q * z], [s * x, t * (y - b), q * (z - b)], [s * (x - b), t * y, q * (z - b)]);
    }
  }
  return { pos, nor, idx };
}
