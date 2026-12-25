// Cuts what people wear on top of their clothes out of grids of points: rounded shapes laid round a doll (doll.js) and
// thin pieces sewn on to them. Works on top of the kit's Batch.
//
// Colours are given by palette name ('main', 'skin', 'steel'...), not as hex values. One cut can then
// be dyed for any player in a fraction of a millisecond: see `dye`.
import { Batch, THREE, surfaceData } from './kit.js';
import { code } from './surfaces/table.js';

const TAU = Math.PI * 2;
/** Everything whose second number in `mail` is above 30 is painted as mail. */
const MAIL = 40;

const NM = new THREE.Matrix3();
const C = new THREE.Color();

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

/**
 * A solid described by its horizontal cross-sections, from bottom to top:
 *   [y, half width, front depth, back depth, squareness (2 = oval, 4 = nearly a box), z, x]
 * `steps` adds in-between sections on a smooth curve. Pieces of clothing are measured against a Form.
 */
export class Form {
  constructor(keys, { steps = 1, x = 0, z = 0 } = {}) {
    const full = keys.map(([y, w, f = w, b = f, n = 2.2, dz = 0, dx = 0]) => [y, w, f, b, n, dz + z, dx + x]);
    if (steps < 2) this.rings = full;
    else {
      const t = full.map((_, i) => i);
      const m = full[0].map((_, j) => tangents(t, full.map((k) => k[j])));
      this.rings = [];
      for (let i = 0; i < full.length - 1; i++) {
        for (let s = 0; s < steps; s++) {
          const u = s / steps;
          const u2 = u * u;
          const u3 = u2 * u;
          this.rings.push(full[i].map((a, j) => a * (2 * u3 - 3 * u2 + 1) + m[j][i] * (u3 - 2 * u2 + u) + full[i + 1][j] * (3 * u2 - 2 * u3) + m[j][i + 1] * (u3 - u2)));
        }
      }
      this.rings.push(full[full.length - 1]);
    }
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

  #skin(a, y) {
    return around(this.at(y), a);
  }

  /** Point on the surface at angle a (0 = front, PI/2 = the wearer's left), lifted off it by `lift`. */
  point(a, y, lift = 0) {
    const p = this.#skin(a, y);
    if (!lift) return p;
    const n = this.normal(a, y);
    return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
  }

  normal(a, y) {
    const p = this.#skin(a - 0.03, y);
    const q = this.#skin(a + 0.03, y);
    const r = this.#skin(a, y - 0.004);
    const s = this.#skin(a, y + 0.004);
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const v = [s[0] - r[0], s[1] - r[1], s[2] - r[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }

  /** The angle at which the surface passes x at height y, on the front or the back. */
  angle(x, y, back = false) {
    const [, w, f, b, n, , cx] = this.at(y);
    const k = Math.max(-0.999, Math.min(0.999, (x - cx) / w));
    const z = (back ? b : f) * (1 - Math.abs(k) ** n) ** (1 / n);
    return Math.atan2(k * w, back ? -z : z);
  }
}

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

/** Point of a cross-section at angle a. */
function around([y, w, f, b, n, z, x], a) {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const d = c > 0 ? f : b;
  const r = (Math.abs(s / w) ** n + Math.abs(c / d) ** n) ** (-1 / n);
  return [x + r * s, y, z + r * c];
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : null;
};

/**
 * A Batch for clothes. Options shared by every shape, besides the Batch's own `bone`, `glow` and `mat`:
 *   to     palette colour at the top, for a vertical gradient
 *   tint   (x, y, z) => brightness, to fake the shadow in corners
 *   mail   radius in metres: knitted from rings, which the material draws (sewing.js) as wide as they are on a tube of this size
 */
export class Cloth extends Batch {
  /** detail: 1 = full, less = fewer sides on everything. mats: what the colours are made of, { name: key of surfaces/table.js }. */
  constructor(detail = 1, mats = {}) {
    super({ mats });
    this.detail = detail;
    this.mail = [];
    this.dyes = [];
  }

  sides(n) {
    return Math.max(4, Math.round(n * this.detail));
  }

  /** Everything added inside fn moves with this bone. */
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

  /** Any shape of the kit's Batch. Colour and gradient are kept as numbers for `dye`. */
  add(geometry, color, o = {}) {
    const v = this.pos.length / 3;
    super.add(geometry, '#000000', { ...o, mat: o.mat || this.mats[color], to: o.to ? '#ffffff' : '#000000' });
    const n = this.pos.length / 3;
    for (let i = v; i < n; i++) {
      this.col[i * 3 + 1] = o.tint ? o.tint(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]) : 1;
      this.mail.push(0, 0);
    }
    this.dyes.push([v, n, color, o.to || color]);
    return this;
  }

  /**
   * Skins a grid of points: rows from bottom to top, columns anticlockwise seen from above.
   * Each row is a flat array x, y, z, x, y, z...
   *   closed       the last column joins the first
   *   base, top    'round' or 'flat' closes that end of a tube       hard   rows with a sharp edge
   *   uv           [u per column, v per row] in metres, for mail
   *   bright       brightness per column
   */
  grid(rows, color, o = {}) {
    const R = rows.length;
    const cols = rows[0].length / 3;
    const M = this.stack[this.stack.length - 1];
    const e = M.elements;
    const flip = M.determinant() < 0 !== !!o.flip;
    const N = NM.getNormalMatrix(M).elements;
    const bone = o.bone ?? this.boneIndex;
    const made = code(o.mat || this.mats[color] || this.mat);
    const first = this.pos.length / 3;
    const wrap = o.closed && o.uv ? cols + 1 : cols;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const row of rows) {
      for (let c = 0; c < cols; c++) {
        y0 = Math.min(y0, row[c * 3 + 1]);
        y1 = Math.max(y1, row[c * 3 + 1]);
      }
    }
    const P = (r, c) => {
      const k = (o.closed ? (c + cols) % cols : Math.max(0, Math.min(cols - 1, c))) * 3;
      return [rows[r][k], rows[r][k + 1], rows[r][k + 2]];
    };
    const slope = (r, c, lo, hi) => {
      const u0 = P(r, c - 1);
      const u1 = P(r, c + 1);
      const v0 = P(Math.max(lo, r - 1), c);
      const v1 = P(Math.min(hi, r + 1), c);
      return unit(cross([u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]], [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]]));
    };
    const put = (p, n, u, v, bright = 1) => {
      const [x, y, z] = p;
      const X = e[0] * x + e[4] * y + e[8] * z + e[12];
      const Y = e[1] * x + e[5] * y + e[9] * z + e[13];
      const Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const m = unit([N[0] * n[0] + N[3] * n[1] + N[6] * n[2], N[1] * n[0] + N[4] * n[1] + N[7] * n[2], N[2] * n[0] + N[5] * n[1] + N[8] * n[2]]) || [0, 1, 0];
      this.pos.push(X, Y, Z);
      this.nor.push(m[0], m[1], m[2]);
      this.col.push(o.to ? (y - y0) / (y1 - y0 || 1) : 0, (o.tint ? o.tint(X, Y, Z) : 1) * bright, 0);
      this.glow.push(o.glow || 0);
      this.made.push(made);
      this.bone.push(bone);
      this.mail.push(u, v);
    };
    const tri = (a, b, c) => (flip ? this.idx.push(a, c, b) : this.idx.push(a, b, c));

    const cuts = [0, ...(o.hard || []), R - 1];
    const smooth = Array.from({ length: R }, () => null);
    for (let s = 0; s < cuts.length - 1; s++) {
      const lo = cuts[s];
      const hi = cuts[s + 1];
      if (hi <= lo) continue;
      const start = this.pos.length / 3;
      for (let r = lo; r <= hi; r++) {
        const ns = [];
        for (let c = 0; c < cols; c++) {
          let n = slope(r, c, lo, hi);
          for (let k = 1; !n && k <= hi - lo; k++) n = slope(Math.min(hi, Math.max(lo, r + (r === lo ? k : -k))), c, lo, hi);
          n ||= o.up || [0, 1, 0];
          ns.push(n);
        }
        smooth[r] = ns;
        for (let c = 0; c < wrap; c++) put(P(r, c % cols), ns[c % cols], o.uv ? o.uv[0][c] : 0, o.uv ? o.uv[1][r] : 0, o.bright?.[c % cols]);
      }
      for (let r = 0; r < hi - lo; r++) {
        for (let c = 0; c < (o.closed ? cols : cols - 1); c++) {
          const a = start + r * wrap + c;
          const b = start + r * wrap + ((c + 1) % wrap);
          tri(a, b, b + wrap);
          tri(a, b + wrap, a + wrap);
        }
      }
    }

    for (const [kind, r, sign] of [[o.base, 0, -1], [o.top, R - 1, 1]]) {
      if (!kind) continue;
      const mid = [0, 0, 0];
      const axis = [0, 0, 0];
      for (let c = 0; c < cols; c++) {
        const p = P(r, c);
        const q = P(r, c + 1);
        for (let k = 0; k < 3; k++) mid[k] += p[k] / cols;
        const x = cross(p, q);
        for (let k = 0; k < 3; k++) axis[k] += x[k];
      }
      const n = unit(axis) || [0, 1, 0];
      const out = [n[0] * sign, n[1] * sign, n[2] * sign];
      // The columns run anticlockwise round +y, so their own normal points up the tube.
      const v = o.uv ? o.uv[1][r] : 0;
      const start = this.pos.length / 3;
      put(mid, out, 0, v);
      for (let c = 0; c < cols; c++) put(P(r, c), kind === 'flat' || !smooth[r] ? out : smooth[r][c], o.uv ? o.uv[0][c] : 0, v);
      for (let c = 0; c < cols; c++) {
        const a = start + 1 + c;
        const b = start + 1 + ((c + 1) % cols);
        if (sign > 0) tri(start, a, b);
        else tri(start, b, a);
      }
    }

    this.dyes.push([first, this.pos.length / 3, color, o.to || color]);
    return this;
  }

  /** A closed solid through the sections of a Form, or of a list of sections. Ends are rounded by default. */
  loft(form, color, o = {}) {
    const rings = form.rings || new Form(form, o).rings;
    const n = this.sides(o.seg || 16);
    const angles = Array.from({ length: n }, (_, i) => (i / n) * TAU - Math.PI);
    const rows = rings.map((ring) => {
      const row = [];
      for (const a of angles) {
        const p = around(ring, a);
        row.push(p[0], p[1] + (o.dip ? o.dip(a, ring[0]) : 0), p[2]);
      }
      return row;
    });
    const uv = o.mail && [[...angles, Math.PI].map((a) => a * o.mail), rings.map((r) => MAIL - r[0])];
    return this.grid(rows, color, { base: 'round', top: 'round', ...o, closed: true, uv });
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
    const rows = levels.map((v) => {
      const g = gap(v);
      return Array.from({ length: n + 1 }, (_, i) => form.point(g + (i / n) * (TAU - 2 * g), v, o.lift || 0)).flat();
    });
    // Closed at the crown.
    const last = rows[rows.length - 1];
    const mid = [0, 1, 2].map((k) => last.reduce((sum, v, i) => sum + (i % 3 === k ? v : 0), 0) / (n + 1));
    mid[1] += 0.002;
    rows.push(Array.from({ length: n + 1 }, () => mid).flat());
    this.grid(rows, color, o);
    const edge = (t) => {
      const a = t * TAU;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const r = (Math.abs(s) ** q + Math.abs(c) ** q) ** (-1 / q);
      return [s * r * w, y + c * r * h];
    };
    return edge;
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
      const row = [];
      const k = r / (levels.length - 1);
      angles.forEach((a, i) => {
        const end = !closed && (i === 0 || i === n);
        row.push(...form.point(a, y + (o.dip ? o.dip(a, k) : 0), end ? low : l + (l > 0 ? flare(k, a) : 0)));
      });
      return row;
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
    const spot = (x, y, l) => {
      const a = form.angle(x, y, back);
      return [form.point(a, y, l), form.normal(a, y)];
    };
    const list = thick ? [rows[0], ...rows, rows[rows.length - 1]] : rows;
    const ts = Array.from({ length: across + 1 }, (_, i) => i / across);
    const cols = thick ? [0, ...ts, 1] : ts;
    const out = list.map(([x0, y0, x1, y1], r) => {
      const row = [];
      const rim = thick && (r === 0 || r === list.length - 1);
      cols.forEach((t, c) => {
        const side = thick && (c === 0 || c === cols.length - 1);
        row.push(...spot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rim || side ? lift - thick : lift)[0]);
      });
      return row;
    });
    return this.#facing(out, form, color, o, back);
  }

  /** A ribbon of constant width along a line of [x, y] points on a Form: seams, stripes, stitches, letters. */
  stroke(form, points, width, color, o = {}) {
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
    const r = Math.max(0, (rows.length >> 1) - 1);
    const c = Math.max(0, (rows[0].length / 6) | 0) - 1;
    const at = (i, j) => rows[i].slice(j * 3, j * 3 + 3);
    let score = 0;
    // A ribbon that zigzags folds over itself at its corners, so all of it is asked.
    const ribbon = rows[0].length === 6;
    for (let i = ribbon ? 0 : r; i < (ribbon ? rows.length - 1 : Math.min(rows.length - 1, r + 2)); i++) {
      for (let j = Math.max(0, c); j < Math.min(rows[0].length / 3 - 1, c + 2); j++) {
        const p = at(i, j);
        const u = at(i, j + 1);
        const v = at(i + 1, j);
        const n = cross([u[0] - p[0], u[1] - p[1], u[2] - p[2]], [v[0] - p[0], v[1] - p[1], v[2] - p[2]]);
        const m = form.normal(form.angle(p[0], p[1], back), p[1]);
        score += n[0] * m[0] + n[1] * m[1] + n[2] * m[2];
      }
    }
    if (score < 0) rows.reverse();
    return this.grid(rows, color, { up: [0, 0, back ? -1 : 1], ...o });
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
    const h = o.h ?? r * 0.6;
    if (o.rim !== false) this.grid([ring(r * 1.45, -0.004), ring(r * 1.45, 0.0005)], o.rim || 'ink', { closed: true, top: 'flat' });
    return this.grid([ring(r, 0), ring(r * 0.72, h)], color, { closed: true, top: 'round', ...o });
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
    let side = null;
    const rows = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(path.length - 1, i + 1)];
      const T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) || [0, 1, 0];
      const f = o.face || side || (Math.abs(T[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0]);
      const k = f[0] * T[0] + f[1] * T[1] + f[2] * T[2];
      side = unit([f[0] - T[0] * k, f[1] - T[1] * k, f[2] - T[2] * k]) || side || [1, 0, 0];
      const B = cross(T, side);
      const row = [];
      for (let c = 0; c < n; c++) {
        const w = (c / n) * TAU;
        const s = Math.sin(w) * Math.max(0.0005, p[3]);
        const q = Math.cos(w) * Math.max(0.0005, p[4]);
        row.push(p[0] + side[0] * q + B[0] * s, p[1] + side[1] * q + B[1] * s, p[2] + side[2] * q + B[2] * s);
      }
      return row;
    });
    return this.grid(rows, color, { base: 'round', top: 'round', ...o, closed: true });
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

  /** Moves every vertex into the space of its bone: `origins` holds each bone's place on the doll. */
  settle(origins) {
    this.bone.forEach((b, i) => { for (let k = 0; k < 3; k++) this.pos[i * 3 + k] -= origins[b][k]; });
    return this;
  }

  /** Buffer attributes of everything except the colour. */
  attributes() {
    return {
      position: new THREE.Float32BufferAttribute(this.pos, 3),
      normal: new THREE.Int16BufferAttribute(packed(this.nor), 4, true),
      glow: surfaceData(this.glow, this.made),
      mail: new THREE.Float32BufferAttribute(this.mail, 2),
      skinIndex: new THREE.Uint8BufferAttribute(spread(this.bone), 4),
    };
  }
}

/** Unit vectors as 16-bit numbers, padded to four so that every vertex starts on a word. */
function packed(list) {
  const n = list.length / 3;
  const out = new Int16Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(list[i * 3 + k] * 32767);
  return out;
}

function spread(bones) {
  const out = new Uint8Array(bones.length * 4);
  bones.forEach((b, i) => {
    out[i * 4] = b;
  });
  return out;
}

/** The colour of every vertex of a cut, for a palette of { name: hex }. `each` can change the finished colours. */
export function dye({ dyes, col }, palette) {
  const out = new Float32Array(col.length);
  const mixed = new Map();
  const rgb = (name) => {
    let v = mixed.get(name);
    if (!v) {
      if (!palette[name]) throw new Error(`No colour called ${name}`);
      C.set(palette[name]);
      v = [C.r, C.g, C.b];
      mixed.set(name, v);
    }
    return v;
  };
  for (const [from, to, lo, hi] of dyes) {
    const a = rgb(lo);
    const b = rgb(hi);
    for (let i = from * 3; i < to * 3; i += 3) {
      const k = col[i];
      const t = col[i + 1];
      for (let j = 0; j < 3; j++) out[i + j] = (a[j] + (b[j] - a[j]) * k) * t;
    }
  }
  return out;
}
