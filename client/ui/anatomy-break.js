// Breaks one piece of the anatomy where the blow landed: a bone cracks aslant and its ends slip past each other, a tendon
// parts and springs back, an artery gapes. Worked out once for every flash, a few hundred triangles at most.
import * as THREE from '../vendor/three.module.min.js';
import { RAW } from './anatomy-model.js';

const MOST = 9000; // corners: the biggest piece that can break, cut into slices
const NEAR_RIB = 0.05; // metres of a curved bone that count as straight
const SLICES = [0, -0.012, 0.012, -0.03, 0.03, -0.06, 0.06]; // extra cuts, so that long triangles can bend near the break

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const long = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => {
  const l = long(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export class Broken {
  constructor(model, material) {
    this.model = model;
    const g = new THREE.BufferGeometry();
    this.at = {};
    for (const [name, wide] of [['position', 3], ['normal', 3], ['uv', 2], ['shift', 3], ['part', 1]]) {
      this.at[name] = new THREE.BufferAttribute(new Float32Array(MOST * wide), wide).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, this.at[name]);
    }
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /**
   * Takes over a piece. point: where the blow came in, in the axes of its part. how: 'bone', 'tendon', 'vessel' or anything else
   * (then it stays whole). Returns { at, axis }: the middle of the break in the axes of the part.
   */
  take(piece, point, how) {
    const { model } = this;
    const { position: p, normal: n, uv } = model.geometry;
    const face = (k) => {
      const v = model.index[piece.start + k];
      return { p: [p.getX(v), p.getY(v), p.getZ(v)], n: [n.getX(v), n.getY(v), n.getZ(v)], t: [uv.getX(v), uv.getY(v)], v };
    };
    let faces = [];
    for (let k = 0; k < piece.count; k += 3) faces.push([face(k), face(k + 1), face(k + 2)]);
    let nearest = null;
    let least = 9;
    let start = 0;
    for (const f of faces) {
      const q = onFace(f, point);
      const d = long(sub(q, point));
      if (d < least) [least, nearest, start] = [d, q, f[0].v];
    }
    if (how !== 'bone' && how !== 'tendon' && how !== 'vessel') {
      this.#fill(faces.map((f) => ({ f })), piece.part);
      return { at: nearest, axis: [0, 1, 0] };
    }

    // Of several bones in one piece, such as the ribs, only the one that was hit. All the tendons of a hand go together.
    let rest = [];
    if (how === 'bone') {
      const own = linked(faces, start);
      rest = faces.filter((f) => !own.has(f[0].v));
      faces = faces.filter((f) => own.has(f[0].v));
    }
    const curved = piece.key === 'upperRibs' || piece.key === 'lowerRibs';
    const some = faces.flat().map((c) => c.p).filter((q) => !curved || long(sub(q, nearest)) < NEAR_RIB);
    const { mid, axis } = lie(some);
    const s = (q) => dot(sub(q, mid), axis);
    const all = faces.flat().map((c) => s(c.p));
    const [lo, hi] = [Math.min(...all), Math.max(...all)];
    const edge = Math.min(0.03, (hi - lo) * 0.2);
    const cut = Math.min(hi - edge, Math.max(lo + edge, s(curved ? nearest : point)));

    // The break runs aslant through a bone, straight through anything soft.
    const aside = unit(sub(point, mid).map((v, i) => v - axis[i] * dot(sub(point, mid), axis)));
    const slant = how === 'bone' ? unit(axis.map((v, i) => v + aside[i] * 0.55)) : axis;
    const onAxis = middle(faces, axis, dot(mid.map((v, i) => v + axis[i] * cut), axis)) ?? mid.map((v, i) => v + axis[i] * cut);
    const depth = dot(onAxis, slant);
    const from = (q) => dot(q, slant) - depth;
    const rim = [];
    for (const d of SLICES) faces = slice(faces, (q) => from(q) - d, d === 0 ? rim : null);

    const push = aside.map((v) => -v); // away from the blow
    const move = (q, side) => {
      const reach = Math.min(0.1, (side > 0 ? hi - cut : cut - lo) + 0.001);
      const f = Math.max(0, 1 - Math.abs(from(q)) / reach);
      const k = f * f * (3 - 2 * f);
      if (how === 'bone') return push.map((v, i) => v * (side < 0 ? 0.011 : -0.004) * k + axis[i] * side * 0.003 * k);
      if (how === 'vessel') return axis.map((v) => v * side * 0.005 * k);
      // A tendon is a stretched rope: both ends jump back and curl up.
      return axis.map((v, i) => v * side * 0.015 * k + aside[i] * 0.004 * k * k);
    };
    const parts = rest.map((f) => ({ f }));
    for (const f of faces) {
      const side = from(f[0].p) + from(f[1].p) + from(f[2].p) >= 0 ? 1 : -1;
      parts.push({ f, shift: f.map((c) => move(c.p, side)) });
    }
    // What the ends look like from inside: marrow, or a torn cord.
    for (const [a, b] of rim) {
      for (const side of [1, -1]) {
        const f = [a, b, { p: onAxis }].map((c) => ({ p: c.p, n: slant.map((v) => -v * side), t: how === 'tendon' ? a.t : RAW }));
        parts.push({ f, shift: f.map((c) => move(c.p, side)) });
      }
    }
    this.#fill(parts, piece.part);
    return { at: onAxis, axis };
  }

  #fill(parts, part) {
    const { position, normal, uv, shift, part: owner } = this.at;
    let k = 0;
    for (const { f, shift: by } of parts) {
      if (k + 3 > MOST) break;
      for (let i = 0; i < 3; i++, k++) {
        position.array.set(f[i].p, k * 3);
        normal.array.set(f[i].n, k * 3);
        uv.array.set(f[i].t, k * 2);
        if (by) shift.array.set(by[i], k * 3);
        else shift.array.fill(0, k * 3, k * 3 + 3);
        owner.array[k] = part;
      }
    }
    for (const a of [position, normal, uv, shift, owner]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, k * a.itemSize);
      a.needsUpdate = true;
    }
    this.mesh.geometry.setDrawRange(0, k);
    this.mesh.visible = true;
    this.triangles = k / 3;
  }
}

/** The point of a triangle nearest to q: straight below it, or else on one of the edges. */
function onFace([a, b, c], q) {
  const [u, v, w] = [sub(b.p, a.p), sub(c.p, a.p), sub(q, a.p)];
  const [uu, uv, vv, wu, wv] = [dot(u, u), dot(u, v), dot(v, v), dot(w, u), dot(w, v)];
  const det = uu * vv - uv * uv;
  if (det > 1e-16) {
    const s = (vv * wu - uv * wv) / det;
    const t = (uu * wv - uv * wu) / det;
    if (s >= 0 && t >= 0 && s + t <= 1) return a.p.map((x, i) => x + u[i] * s + v[i] * t);
  }
  let best = a.p;
  for (const [d, e] of [[a, b], [b, c], [c, a]]) {
    const way = sub(e.p, d.p);
    const t = Math.min(1, Math.max(0, dot(sub(q, d.p), way) / (dot(way, way) || 1)));
    const p = mix(d.p, e.p, t);
    if (long(sub(p, q)) < long(sub(best, q))) best = p;
  }
  return best;
}

/** All corners that hang together with this one. */
function linked(faces, start) {
  const own = new Set([start]);
  for (let grown = true; grown;) {
    grown = false;
    for (const f of faces) {
      const n = own.has(f[0].v) + own.has(f[1].v) + own.has(f[2].v);
      if (n === 0 || n === 3) continue;
      for (const c of f) own.add(c.v);
      grown = true;
    }
  }
  return own;
}

/** The middle of some points and the direction they stretch in, always upwards or to the front. */
function lie(points) {
  const mid = [0, 1, 2].map((k) => (Math.min(...points.map((p) => p[k])) + Math.max(...points.map((p) => p[k]))) / 2);
  let axis = [0.3, 1, 0.2];
  for (let n = 0; n < 12; n++) {
    const next = [0, 0, 0];
    for (const p of points) {
      const d = sub(p, mid);
      const k = dot(d, axis);
      for (let i = 0; i < 3; i++) next[i] += d[i] * k;
    }
    axis = unit(next);
  }
  return { mid, axis: axis[1] < 0 ? axis.map((v) => -v) : axis };
}

/** The middle of what a plane cuts out of the faces, or null. */
function middle(faces, axis, depth) {
  const sum = [0, 0, 0];
  let n = 0;
  slice(faces, (q) => dot(q, axis) - depth, { push([a, b]) {
    for (const c of [a, b]) for (let i = 0; i < 3; i++) sum[i] += c.p[i];
    n += 2;
  } });
  return n ? sum.map((v) => v / n) : null;
}

/** Cuts triangles along the plane where side(point) is 0 and keeps both halves. rim: gets the edges of the cut. */
function slice(faces, side, rim) {
  const out = [];
  for (const f of faces) {
    const d = f.map((c) => side(c.p));
    const n = d.filter((v) => v >= 0).length;
    if (n === 0 || n === 3) {
      out.push(f);
      continue;
    }
    const k = d.findIndex((v) => (v >= 0) === (n === 1));
    const [a, b, c] = [f[k], f[(k + 1) % 3], f[(k + 2) % 3]];
    const [x, y, z] = [d[k], d[(k + 1) % 3], d[(k + 2) % 3]];
    const on = (e, t) => ({ p: mix(a.p, e.p, t), n: mix(a.n, e.n, t), t: mix(a.t, e.t, t) });
    const p = on(b, x / (x - y));
    const q = on(c, x / (x - z));
    out.push([a, p, q], [p, b, c], [p, c, q]);
    rim?.push([p, q]);
  }
  return out;
}
