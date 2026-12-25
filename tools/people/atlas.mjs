// One picture for everything somebody wears: finds the islands of the textures, packs them and paints them over.
import { blank, halve } from './images.mjs';

const GAP = 3; // pixels round every island, so that smaller versions of the picture do not mix neighbours

/** Islands of a piece: lists of UV numbers that hang together, with their box. */
export function islands(piece) {
  const up = new Map();
  const root = (a) => { while (up.get(a) !== a) { up.set(a, up.get(up.get(a))); a = up.get(a); } return a; };
  const t = piece.uvTris;
  for (const a of t) up.set(a, a);
  for (let i = 0; i < t.length; i += 3) { up.set(root(t[i]), root(t[i + 1])); up.set(root(t[i + 1]), root(t[i + 2])); }
  const all = new Map();
  for (const a of up.keys()) {
    const r = root(a);
    let s = all.get(r);
    if (!s) all.set(r, (s = { uv: [], lo: [1e9, 1e9], hi: [-1e9, -1e9], area: 0, real: 0, mid: [0, 0, 0], piece }));
    s.uv.push(a);
    for (let k = 0; k < 2; k++) {
      s.lo[k] = Math.min(s.lo[k], piece.uv[a * 2 + k]);
      s.hi[k] = Math.max(s.hi[k], piece.uv[a * 2 + k]);
    }
  }
  // How large it is on the person, and how large in the picture: that says how many pixels it should get.
  const P = piece.positions;
  for (let i = 0; i < t.length; i += 3) {
    const s = all.get(root(t[i]));
    const [a, b, c] = [t[i] * 2, t[i + 1] * 2, t[i + 2] * 2];
    s.area += Math.abs((piece.uv[b] - piece.uv[a]) * (piece.uv[c + 1] - piece.uv[a + 1]) - (piece.uv[c] - piece.uv[a]) * (piece.uv[b + 1] - piece.uv[a + 1])) / 2;
    const [x, y, z] = [piece.tris[i] * 3, piece.tris[i + 1] * 3, piece.tris[i + 2] * 3];
    const u = [0, 1, 2].map((k) => P[y + k] - P[x + k]);
    const v = [0, 1, 2].map((k) => P[z + k] - P[x + k]);
    const real = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    s.real += real;
    for (let k = 0; k < 3; k++) s.mid[k] += P[x + k] * real;
  }
  for (const s of all.values()) {
    s.mid = s.mid.map((v) => v / Math.max(1e-9, s.real));
    s.scale = Math.sqrt(s.real / Math.max(1e-9, s.area)) * piece.fine(s.mid);
  }
  return [...all.values()].filter((s) => s.area > 0);
}

/** Puts boxes into rows (skyline). Returns false if they do not fit. */
export function pack(boxes, size) {
  const sky = new Int32Array(size);
  for (const b of boxes) {
    let best = null;
    for (let x = 0; x + b.w <= size; x += 2) {
      let y = 0;
      for (let i = x; i < x + b.w; i += 2) y = Math.max(y, sky[i]);
      if (y + b.h <= size && (!best || y < best[1])) best = [x, y];
    }
    if (!best) return false;
    [b.x, b.y] = best;
    sky.fill(best[1] + b.h, best[0], best[0] + b.w);
  }
  return true;
}

const lin = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2);
const srgb = (v) => 255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2);

/**
 * pieces: { positions, tris, uvTris, uv (0..1, v upwards), fine, look: { color, normal, rough, metal, tint, skin, mean } }; stamps: extra pictures { w, h, maps }.
 * Rewrites uv to pixels / size (v downwards) and returns { color, normal, rough, mask, stamps: [[x, y]] }.
 */
export function atlas(pieces, stamps, size) {
  const list = pieces.flatMap(islands);
  const extra = stamps.map((s) => ({ stamp: s, w: s.w + GAP * 2, h: s.h + GAP * 2 }));
  const fit = (k) => {
    const boxes = list.map((s) => {
      s.w = Math.max(4, Math.ceil((s.hi[0] - s.lo[0]) * s.scale * k)) + GAP * 2;
      s.h = Math.max(4, Math.ceil((s.hi[1] - s.lo[1]) * s.scale * k)) + GAP * 2;
      return s;
    });
    return boxes.every((b) => b.w < size) && pack([...boxes, ...extra].sort((a, b) => b.h - a.h || b.w - a.w), size);
  };
  let [lo, hi] = [50, 4000];
  for (let i = 0; i < 13; i++) {
    const mid = Math.sqrt(lo * hi);
    if (fit(mid)) lo = mid;
    else hi = mid;
  }
  if (!fit(lo)) throw new Error('the atlas is too small');
  const color = blank(size, size, [60, 60, 60, 255]);
  const normal = blank(size, size, [128, 128, 255, 255]);
  const rough = blank(size, size, [255, 210, 0, 255]); // glTF: g = roughness, b = metal
  const mask = blank(size, size, [0, 0, 0, 255]); // r = the player's colour, g = skin
  for (const s of list) {
    const { piece } = s;
    const look = piece.look;
    const [iw, ih] = [s.w - GAP * 2, s.h - GAP * 2];
    const [du, dv] = [(s.hi[0] - s.lo[0]) / iw, (s.hi[1] - s.lo[1]) / ih];
    const small = (img) => img && halve(img, Math.max(8, Math.ceil(1.5 / Math.max(du, 1e-6))));
    const [C, N, R, T] = [small(look.color), small(look.normal), small(look.roughMap), small(look.tintMap)];
    const get = (img, u, v, out) => {
      const x = (u - Math.floor(u)) * img.w - 0.5;
      const y = (1 - (v - Math.floor(v))) * img.h - 0.5;
      const [x0, y0] = [Math.floor(x), Math.floor(y)];
      for (let k = 0; k < 4; k++) {
        out[k] = 0;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const o = (Math.min(img.h - 1, Math.max(0, y0 + j)) * img.w + Math.min(img.w - 1, Math.max(0, x0 + i))) * 4;
          out[k] += img.data[o + k] * Math.abs(1 - i - (x - x0)) * Math.abs(1 - j - (y - y0));
        }
      }
      return out;
    };
    const q = [0, 0, 0, 0];
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        const u = s.lo[0] + (x - GAP + 0.5) * du;
        const v = s.hi[1] - (y - GAP + 0.5) * dv;
        const o = ((s.y + y) * size + s.x + x) * 4;
        get(C, u, v, q);
        color.data[o + 3] = look.clear ? q[3] : 255;
        const tint = T ? get(T, u, v, [0, 0, 0, 0])[0] / 255 : look.tint || 0;
        let c = [q[0], q[1], q[2]];
        if (look.skin) {
          // Skin is kept as "how much lighter or darker than the rest of it", so that any skin can be laid over it.
          // Light and dark count more than hue, or lips and palms of one skin would look painted on another.
          const l = 0.3 * lin[c[0] | 0] + 0.6 * lin[c[1] | 0] + 0.1 * lin[c[2] | 0];
          const m = 0.3 * look.mean[0] + 0.6 * look.mean[1] + 0.1 * look.mean[2];
          const light = (l / m) ** (l > m ? 0.35 : 0.65);
          c = c.map((a, k) => srgb(0.42 * light * Math.max(0.75, Math.min(1.35, (lin[a | 0] / l / (look.mean[k] / m)) ** 0.3))));
        } else if (look.dyed) {
          // From the wardrobe: alpha 0 = the player's colour, folds in it are black with a little alpha.
          const a = q[3] / 255;
          const dye = Math.max(0, Math.min(1, (0.8 - a) / 0.3));
          c = c.map((x) => x * a * (1 - dye) + 255 * (1 - a) * dye);
          mask.data[o] = dye * 255;
        } else if (tint) {
          const l = Math.min(1, ((0.3 * lin[c[0] | 0] + 0.6 * lin[c[1] | 0] + 0.1 * lin[c[2] | 0]) / look.mean[3]) ** (look.crisp || 0.7) * 0.8);
          c = c.map((a) => a * (1 - tint) + srgb(l) * tint);
        }
        for (let k = 0; k < 3; k++) color.data[o + k] = c[k];
        if (!look.dyed) mask.data[o] = tint * 255;
        mask.data[o + 1] = look.skin ? 255 : 0;
        if (N) { get(N, u, v, q); for (let k = 0; k < 3; k++) normal.data[o + k] = q[k]; }
        const r = R ? get(R, u, v, q) : null;
        rough.data[o + 1] = r ? r[1] : (look.rough ?? 0.85) * 255;
        rough.data[o + 2] = r ? r[2] : (look.metal || 0) * 255;
      }
    }
    piece.at ||= new Map();
    for (const a of s.uv) piece.at.set(a, [(s.x + GAP + (piece.uv[a * 2] - s.lo[0]) / Math.max(du, 1e-9)) / size, (s.y + GAP + (s.hi[1] - piece.uv[a * 2 + 1]) / Math.max(dv, 1e-9)) / size]);
  }
  for (const e of extra) {
    for (let y = 0; y < e.h; y++) {
      for (let x = 0; x < e.w; x++) {
        const o = ((e.y + y) * size + e.x + x) * 4;
        const i = (Math.min(e.stamp.h - 1, Math.max(0, y - GAP)) * e.stamp.w + Math.min(e.stamp.w - 1, Math.max(0, x - GAP))) * 4;
        for (const [to, from] of [[color, e.stamp.color], [normal, e.stamp.normal], [rough, e.stamp.rough]]) for (let k = 0; k < 3; k++) to.data[o + k] = from[i + k];
        rough.data[o + 1] = e.stamp.rough[i];
        rough.data[o + 2] = 0;
        mask.data[o] = mask.data[o + 1] = 0;
      }
    }
  }
  for (const p of pieces) {
    const uv = new Float32Array(p.uv.length);
    for (const [a, [x, y]] of p.at) { uv[a * 2] = x; uv[a * 2 + 1] = y; }
    p.uv = uv;
  }
  return { color, normal, rough, mask, scale: lo, stamps: extra.map((e) => [(e.x + GAP) / size, (e.y + GAP) / size, e.stamp.w / size]) };
}
