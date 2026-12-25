// Room in one picture for everything somebody wears: finds the islands of the textures and packs them. street/bake.mjs paints them.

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

/** Puts boxes into rows (skyline). Returns the height they take, or 0 if they do not fit. */
export function pack(boxes, size, tall = size) {
  const sky = new Int32Array(size);
  for (const b of boxes) {
    let best = null;
    for (let x = 0; x + b.w <= size; x += 2) {
      let y = 0;
      for (let i = x; i < x + b.w; i += 2) y = Math.max(y, sky[i]);
      if (y + b.h <= tall && (!best || y < best[1])) best = [x, y];
    }
    if (!best) return 0;
    [b.x, b.y] = best;
    sky.fill(best[1] + b.h, best[0], best[0] + b.w);
  }
  return Math.max(...boxes.map((b) => b.y + b.h));
}
