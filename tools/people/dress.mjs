// Dresses one person: body, eyes, brows, beard, hair and clothes, all in the rest pose, as pieces that atlas.mjs and
// mesh.mjs understand: { positions, normal, tris, uvTris, uv, weights, fine, care, look, morph }.
import { blank, halve, readImage } from './images.mjs';
import { Near, normals } from './mesh.mjs';
import { BONES, boneIndex } from './skeleton.mjs';
import { BODY } from './source.mjs';

const N = BONES.length;
const HEAD = boneIndex('Head');
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** What a face can do. Each is a mix of shapes of the source; lids shut one by one, so that a black eye can stay shut. */
export const FACES = {
  lidL: { 'eye-left-closure': 1 },
  lidR: { 'eye-right-closure': 1 },
  jaw: { 'mouth-open': 0.85 },
  brows: { 'eyebrows-left-down': 1, 'eyebrows-right-down': 1, 'nose-compression': 0.6 },
  pain: { 'eyebrows-left-inner-up': 0.8, 'eyebrows-right-inner-up': 0.8, 'eye-left-slit': 0.5, 'eye-right-slit': 0.5, 'nose-left-elevation': 0.6, 'nose-right-elevation': 0.6 },
  teeth: { 'mouth-retraction': 0.8, 'mouth-part-later': 0.8, 'mouth-depression-retraction': 0.4 },
};

/** Worn for faith: blood and wounds never show on it. */
const FAITH = /turban|hijab|kufi|koofiyad/;

const pictures = new Map();
const picture = (path) => { if (!pictures.has(path)) pictures.set(path, readImage(path)); return pictures.get(path); };

function mixPictures(src, name) {
  // One photograph, or several mixed: { name: share }.
  if (typeof name === 'string') return picture(src.texture(name));
  const all = Object.entries(name).map(([n, w]) => [halve(picture(src.texture(`${n}.jpg`)), 2048), w]);
  const out = blank(all[0][0].w, all[0][0].h);
  for (let i = 0; i < out.data.length; i++) { let s = 0; for (const [p, w] of all) s += p.data[i] * w; out.data[i] = s; }
  return out;
}

/** Fills triangles in a picture: at(corner) = [x, y, a, b, c...], put(offset, values). */
function fill(img, tris, at, put) {
  for (let i = 0; i < tris.length; i += 3) {
    const [A, B, C] = [at(i), at(i + 1), at(i + 2)];
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(img.h - 1, Math.max(A[1], B[1], C[1])); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(img.w - 1, Math.max(A[0], B[0], C[0])); x++) {
        const b = ((x + 0.5 - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y + 0.5 - A[1])) / area;
        const c = ((B[0] - A[0]) * (y + 0.5 - A[1]) - (x + 0.5 - A[0]) * (B[1] - A[1])) / area;
        if (b < 0 || c < 0 || b + c > 1) continue;
        put((y * img.w + x) * 4, A.map((v, k) => v * (1 - b - c) + B[k] * b + C[k] * c));
      }
    }
  }
}

/** Noise that is the same every time. */
const rnd = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Short hair seen close: fine strands with light between them. */
function strands(color, w = 256) {
  const img = blank(w, w, [...color, 255]);
  const bump = blank(w, w, [128, 128, 255, 255]);
  const h = new Float32Array(w * w);
  for (let i = 0; i < 5200; i++) {
    let x = rnd(i, 1) * w;
    let y = rnd(i, 2) * w;
    const lean = (rnd(i, 3) - 0.5) * 0.9;
    const s = 0.35 + rnd(i, 4) * 0.9;
    for (let k = 0; k < 16; k++) {
      const o = (((y | 0) + w) % w) * w + (((x | 0) + w) % w);
      h[o] = s;
      x += lean + (rnd(i, k) - 0.5) * 0.4;
      y += 1;
    }
  }
  for (let o = 0; o < w * w; o++) {
    for (let k = 0; k < 3; k++) img.data[o * 4 + k] = color[k] * (0.4 + h[o] * 1.1);
    const [x, y] = [o % w, (o / w) | 0];
    bump.data[o * 4] = 128 + 70 * (h[y * w + ((x + w - 1) % w)] - h[y * w + ((x + 1) % w)]);
    bump.data[o * 4 + 1] = 128 - 30 * (h[((y + w - 1) % w) * w + x] - h[((y + 1) % w) * w + x]);
  }
  return { color: img, normal: bump };
}

export async function dress({ src, W: common, rest, key, look, clothes, toRest }) {
  const W = common.slice(); // the shoulders are changed below
  const raw = src.person(look.mix);
  const all = toRest(raw);
  const quads = src.faces;
  const faces = [];
  const uvFaces = [];
  for (let f = 0; f < quads.verts.length; f += 4) {
    if (quads.verts[f] >= BODY || quads.verts[f + 2] >= BODY) continue;
    for (const c of [0, 1, 2, 0, 2, 3]) { faces.push(quads.verts[f + c]); uvFaces.push(quads.uvs[f + c]); }
  }
  const positions = all.slice(0, BODY * 3);
  const normal = normals(positions, faces);
  const region = [];
  for (let v = 0; v < BODY; v++) {
    let best = 0;
    for (let b = 1; b < N; b++) if (W[v * N + b] > W[v * N + best]) best = b;
    region.push(BONES[best].segment);
  }
  // Where the face is, for whoever makes something that sits on it.
  const eye = src.joint(all, 'eye.L____head');
  const face = { eyes: eye[1], apart: Math.abs(eye[0]) * 2, front: eye[2], mouth: src.joint(all, 'oris05____head')[1], chin: src.joint(all, 'jaw____tail')[1], top: tall(all) };
  const body = { face, positions, faces, normal, region, weights: W, joints: Object.fromEntries(rest.map((b) => [b.name, [...b.rest]])) };
  const skin = new Near(positions, 0.02);
  const hidden = new Uint8Array(BODY);
  const pieces = [];
  const sheer = [];
  const headOf = (w, v) => w[v * N + HEAD];

  // ---- faces: how far every vertex of the skin moves
  const race = ['african', 'asian', 'caucasian'].map((r) => [r, Object.entries(look.mix).reduce((s, [n, w]) => (n.startsWith(`${r}-`) ? s + w : s), 0)]);
  const total = race.reduce((s, [, w]) => s + w, 0) || 1;
  const grow = (positions[skin.find(0, 2, 0, 60) * 3 + 1] - 1.618) / (tall(raw) - src.joint(raw, 'head____head')[1]);
  const morphs = Object.entries(FACES).map(([name, mix]) => {
    const d = new Float64Array(src.count * 3);
    for (const [shape, w] of Object.entries(mix)) for (const [r, part] of race) if (part) src.shape(d, `expression/units/${r}/${shape}`, (w * part) / total);
    for (let v = 0; v < BODY; v++) for (let k = 0; k < 3; k++) d[v * 3 + k] *= grow * headOf(W, v);
    return { name, d };
  });

  // Arms rest at 45 degrees and hang in the game: what lies on top of a shoulder would swing out like a puffed sleeve.
  // So it follows the arm only half as much, and the trunk for the rest.
  const trunk = boneIndex('UpperTorso');
  for (const side of ['Right', 'Left']) {
    const arm = boneIndex(`${side}UpperArm`);
    const [from, to] = [rest[arm].rest, rest[boneIndex(`${side}LowerArm`)].rest];
    const long = Math.hypot(...to.map((v, k) => v - from[k]));
    const axis = to.map((v, k) => (v - from[k]) / long);
    for (let v = 0; v < BODY; v++) {
      const d = [0, 1, 2].map((k) => positions[v * 3 + k] - from[k]);
      const along = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];
      if (along > 0.15) continue;
      const above = (d[1] - along * axis[1]) / Math.sqrt(1 - axis[1] * axis[1]);
      const moved = W[v * N + arm] * 0.55 * step(0.15, 0.02, along) * step(-0.01, 0.05, above);
      W[v * N + arm] -= moved;
      W[v * N + trunk] += moved;
    }
  }

  // Clothes do not follow the skin right below them but the even flow of it: the same place gives the same movement, so that
  // a sleeve and the jacket it is sewn into never part.
  const flow = W.slice(0, BODY * N);
  soften(flow, faces, positions, 10);
  const field = (x, y, z, w, v) => {
    const o = skin.around(x, y, z, 0.035);
    let sum = 0;
    for (const [q, d] of o) {
      const k = (1 - d) ** 2 / (0.02 + d * d);
      sum += k;
      for (let b = 0; b < N; b++) w[v * N + b] += flow[q * N + b] * k;
    }
    for (let b = 0; b < N; b++) w[v * N + b] /= sum;
  };

  // ---- clothes: from the wardrobe if it has them, otherwise from the source
  const own = clothes?.LOOKS?.[key] ? clothes.clothes(key, body) : null;
  if (own) {
    const drawn = new Map();
    // Trousers under a long garment are only there from a hand's breadth above its hem: what nobody sees cannot poke through.
    const long = Math.min(9, ...own.filter((g) => /kurta|thobe|kameez|gown|macawiis|skirt/.test(`${g.slot} ${g.name}`)).map((g) => { let y = 9; for (let i = 1; i < g.positions.length; i += 3) y = Math.min(y, g.positions[i]); return y; }));
    for (const g of own) {
      if (g.slot === 'trousers' && long < 0.8) g.faces = g.faces.filter((_, i) => { const t = i - (i % 3); return [0, 1, 2].some((c) => g.positions[g.faces[t + c] * 3 + 1] < long + 0.05); });
      if (g.two) inside(g);
      const n = g.positions.length / 3;
      const w = new Float32Array(n * N);
      const uv = Float32Array.from(g.uvs, (v, i) => (i % 2 ? 1 - v : v));
      const follow = new Int32Array(n);
      for (let v = 0; v < n; v++) {
        const [x, y, z] = [g.positions[v * 3], g.positions[v * 3 + 1], g.positions[v * 3 + 2]];
        const s = skin.find(x, y, z);
        follow[v] = s;
        const given = g.weights?.(v);
        if (given) for (const [b, k] of given) w[v * N + boneIndex(b)] += k;
        else field(x, y, z, w, v);
      }
      if (!drawn.has(g.paint)) {
        const d = g.paint.draw();
        const [pw, ph] = g.paint.size;
        const wide = (a) => { const o = blank(pw, ph, [0, 0, 0, 255]); for (let i = 0; i < pw * ph; i++) for (let k = 0; k < 3; k++) o.data[i * 4 + k] = a[i * 3 + k]; return o; };
        const color = { w: pw, h: ph, data: new Uint8ClampedArray(d.color) };
        if (d.holes) for (let i = 0; i < pw * ph; i++) color.data[i * 4 + 3] = d.holes[i];
        drawn.set(g.paint, { color, normal: wide(d.normal), roughMap: wide(d.rough), dyed: !d.holes, clear: !!d.holes });
      }
      const face = /hat|head|mask|beard|hair|turban|hijab|hood/.test(`${g.slot} ${g.name}`);
      (g.holes ? sheer : pieces).push({ name: g.name, clean: FAITH.test(g.name), positions: Float64Array.from(g.positions), normal: Float64Array.from(g.normals), tris: [...g.faces], uvTris: [...g.faces], uv, weights: w, fine: () => (face ? 1.25 : 1), care: () => (face ? 2 : 1), look: drawn.get(g.paint), morph: (v) => (/beard|mask/.test(g.name) ? follow[v] : -1) });
      if (g.hides) for (let v = 0; v < BODY; v++) if (g.hides(v)) hidden[v] = 1;
    }
  } else {
    for (const name of look.wear || []) pieces.push(kit(name));
  }
  if (look.hair && !own?.some((g) => /hair|hat|turban|hijab/.test(g.slot))) {
    const h = kit(look.hair.name);
    const dye = hex(look.hair.color);
    const img = halve(h.look.color, 1024);
    let sum = 0;
    let many = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] > 128) { sum += img.data[i] + img.data[i + 1] + img.data[i + 2]; many += 3; }
    const color = { w: img.w, h: img.h, data: new Uint8ClampedArray(img.data) };
    for (let i = 0; i < img.data.length; i += 4) {
      const l = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3 / (sum / many);
      for (let k = 0; k < 3; k++) color.data[i + k] = dye[k] * (0.3 + 0.7 * l);
    }
    h.look = { color, clear: true, rough: 0.6 };
    for (let v = 0; v < h.weights.length / N; v++) { h.weights.fill(0, v * N, v * N + N); h.weights[v * N + HEAD] = 1; }
    sheer.push(h);
  }

  function kit(name) {
    const g = src.proxy(name, all);
    const n = g.positions.length / 3;
    // Now and then a guide of the source stands where nobody is: pull such points back to their neighbours.
    const w = new Float32Array(n * N);
    for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) for (let b = 0; b < N; b++) w[v * N + b] += W[g.refs[v * 3 + c] * N + b] * g.weights[v * 3 + c];
    for (const v of g.hides || []) if (v < BODY) hidden[v] = 1;
    const color = picture(src.texture(g.material.diffuse));
    let map = null;
    try { map = picture(src.texture(g.material.normal || 'none')); } catch { map = null; }
    const mean = [0, 0, 0, 0.35];
    const top = /casualsuit|sportsuit/.test(name);
    return { name, positions: g.positions, normal: normals(g.positions, g.tris), tris: g.tris, uvTris: g.uvTris, uv: g.uv, weights: w, fine: () => (/shoes/.test(name) ? 0.8 : 1), care: () => 1, look: { color, normal: map, rough: 0.85, mean, tint: 0, top }, morph: () => -1 };
  }

  // ---- skin with brows and stubble painted on
  const paint = mixPictures(src, typeof look.skin === 'string' ? { [`skin_${look.skin}`]: 1 } : look.skin);
  const uv = quads.uv;
  const uvOf = new Int32Array(BODY).fill(-1);
  for (let i = 0; i < faces.length; i++) if (uvOf[faces[i]] < 0) uvOf[faces[i]] = uvFaces[i];
  const lin = (v) => (v / 255) ** 2.2;
  const brow = src.joint(all, 'eye.L____head')[1] + 0.05;
  const mean = middle(paint);
  function middle(img) {
    const list = [];
    for (let v = 0; v < BODY; v++) {
      // The forehead, just above the brows: no lips, no shadows, no beard.
      if (Math.abs(positions[v * 3 + 1] - brow) > 0.02 || Math.abs(positions[v * 3]) > 0.045 || positions[v * 3 + 2] < 0.05) continue;
      const u = uvOf[v] * 2;
      const o = (Math.min(img.h - 1, Math.floor((1 - uv[u + 1]) * img.h)) * img.w + Math.min(img.w - 1, Math.floor(uv[u] * img.w))) * 4;
      list.push([0, 1, 2].map((k) => lin(img.data[o + k])));
    }
    return [0, 1, 2].map((k) => list.map((c) => c[k]).sort((a, b) => a - b)[list.length >> 1]);
  }
  if (look.brows) {
    const b = src.proxy(`eyebrows_eyebrow0${String(look.brows).padStart(2, '0')}`, all);
    const img = picture(src.texture(b.material.diffuse));
    const dye = hex(look.beard?.color && !look.hair ? (key === 'adeer' ? '#5e5148' : look.beard.color) : look.hair?.color || '#17120f');
    fill(paint, b.tris, (i) => {
      const v = b.tris[i];
      const at = [0, 0];
      for (let c = 0; c < 3; c++) for (let k = 0; k < 2; k++) at[k] += uv[uvOf[b.refs[v * 3 + c]] * 2 + k] * b.weights[v * 3 + c];
      return [at[0] * paint.w, (1 - at[1]) * paint.h, b.uv[b.uvTris[i] * 2], b.uv[b.uvTris[i] * 2 + 1]];
    }, (o, q) => {
      const p = (Math.min(img.h - 1, Math.floor((1 - q[3]) * img.h)) * img.w + Math.min(img.w - 1, Math.floor(q[2] * img.w))) * 4;
      const a = Math.min(1, (img.data[p + 3] / 255) * 1.5);
      for (let k = 0; k < 3; k++) paint.data[o + k] = paint.data[o + k] * (1 - a) + dye[k] * a;
    });
  }
  const mouth = src.joint(all, 'oris05____head');
  const chin = src.joint(all, 'jaw____tail');
  const grows = (v) => {
    // How thick the beard stands here, 0 to 1: cheeks below a line from the corner of the mouth to the ear, chin, moustache.
    const [x, y, z] = [Math.abs(positions[v * 3]), positions[v * 3 + 1] - mouth[1], positions[v * 3 + 2]];
    const front = mouth[2];
    const back = Math.max(0, Math.min(1, (front - z) / 0.085));
    const cheek = step(0.008, -0.006, y - (0.052 * back ** 3 - 0.004 * (1 - back))) * step(1.12, 0.98, (front - z) / 0.088);
    const side = step(0.02, 0.012, Math.abs(front - z - 0.078)) * step(0.075, 0.055, y) * step(-0.02, 0, y);
    const lip = step(0.036, 0.029, x) * step(0.005, 0.01, y) * step(0.026, 0.02, y) * step(0.05, 0.02, front - z);
    const mouthOpen = step(0.031, 0.026, x) * step(-0.016, -0.012, y) * step(0.0085, 0.0055, y);
    const under = step(chin[1] - mouth[1] - 0.035, chin[1] - mouth[1] - 0.015, y);
    return Math.max(cheek * under, side, lip) * (1 - mouthOpen) * Math.min(1, headOf(W, v) * 1.4);
  };
  if (look.beard) {
    const b = Float64Array.from({ length: BODY }, (_, v) => (headOf(W, v) > 0.3 ? grows(v) : 0));
    const dye = hex(look.beard.color);
    const thick = own?.some((g) => /beard/.test(`${g.slot} ${g.name}`)) ? 0.3 : look.beard.long > 0.003 ? 0.8 : 0.42; // under a beard from the wardrobe only its shadow
    const head = [];
    faces.forEach((v, i) => { if (i % 3 === 0 && b[v] + b[faces[i + 1]] + b[faces[i + 2]] > 0) head.push(i, i + 1, i + 2); });
    fill(paint, head, (i) => { const c = head[i]; const u = uvFaces[c] * 2; return [uv[u] * paint.w, (1 - uv[u + 1]) * paint.h, b[faces[c]]]; }, (o, q) => {
      const a = q[2] ** 1.6 * thick * (0.55 + 0.6 * rnd(o, 7));
      for (let k = 0; k < 3; k++) paint.data[o + k] = paint.data[o + k] * (1 - Math.min(1, a)) + dye[k] * Math.min(1, a);
    });
    if (look.beard.long > 0.003 && !own?.some((g) => /beard/.test(`${g.slot} ${g.name}`))) pieces.push(shell(b, look.beard, dye));
  }

  function shell(b, { long, low = 0 }, dye) {
    const use = new Map();
    const p = [];
    const uvs = [];
    const from = [];
    const tris = [];
    for (let i = 0; i < faces.length; i += 3) {
      const f = [faces[i], faces[i + 1], faces[i + 2]];
      if (!f.every((v) => b[v] > 0.05)) continue;
      for (const v of f) {
        if (!use.has(v)) {
          use.set(v, from.length);
          from.push(v);
          const down = step(mouth[1], chin[1], positions[v * 3 + 1]) * step(-0.02, 0.05, positions[v * 3 + 2] - mouth[2] + 0.08);
          const t = long * Math.sqrt(b[v]) * (0.55 + 0.45 * down);
          for (let k = 0; k < 3; k++) p.push(positions[v * 3 + k] + normal[v * 3 + k] * t + (k === 1 ? -low * down * b[v] : 0));
          uvs.push(Math.atan2(positions[v * 3], positions[v * 3 + 2]) * 0.9, positions[v * 3 + 1] * 9);
        }
        tris.push(use.get(v));
      }
    }
    const w = new Float32Array(from.length * N);
    for (let i = 0; i < from.length; i++) w[i * N + HEAD] = 1;
    const pos = Float64Array.from(p);
    return { name: 'beard', positions: pos, normal: normals(pos, tris), tris, uvTris: [...tris], uv: Float32Array.from(uvs), weights: w, fine: () => 1, care: () => 1.5, look: { ...strands(dye), rough: 0.8 }, morph: (v) => from[v] };
  }

  // ---- skin that shows, and the eyes
  const tris = [];
  const uvTris = [];
  for (let i = 0; i < faces.length; i += 3) {
    if (hidden[faces[i]] && hidden[faces[i + 1]] && hidden[faces[i + 2]]) continue;
    for (let c = 0; c < 3; c++) { tris.push(faces[i + c]); uvTris.push(uvFaces[i + c]); }
  }
  pieces.push({
    name: 'skin', positions, normal, tris, uvTris, uv, weights: W, morph: (v) => v,
    fine: (mid) => (mid[1] > 1.5 ? 2 : Math.abs(mid[0]) > 0.48 ? 1.4 : 0.9),
    care: (v) => (headOf(W, v) > 0.5 ? (positions[v * 3 + 2] > 0.03 ? 9 : 3) : /Hand/.test(region[v]) ? 3 : 1),
    look: { color: paint, skin: 0.85, mean, rough: 0.5 },
  });
  const eyes = src.proxy('eyes_low-poly', all);
  const ew = new Float32Array((eyes.positions.length / 3) * N);
  for (let v = 0; v < ew.length / N; v++) ew[v * N + HEAD] = 1;
  pieces.push({ name: 'eyes', positions: eyes.positions, normal: normals(eyes.positions, eyes.tris), tris: eyes.tris, uvTris: eyes.uvTris, uv: eyes.uv, weights: ew, morph: () => -1, fine: () => 2.5, care: () => 30, look: { color: picture(src.texture(`eyes_${look.eyes || 'darkbrown'}.png`)), rough: 0.12 } });
  return { body, pieces: pieces.filter((p) => p.tris.length), sheer, morphs };
}

/** A cloth seen from both sides gets a second skin, a millimetre behind the first. */
function inside(g) {
  const n = g.positions.length / 3;
  g.positions = [...g.positions, ...g.positions.map((v, i) => v - g.normals[i] * 0.001)];
  g.normals = [...g.normals, ...g.normals.map((v) => -v)];
  g.uvs = [...g.uvs, ...g.uvs];
  const back = [];
  for (let i = 0; i < g.faces.length; i += 3) back.push(g.faces[i] + n, g.faces[i + 2] + n, g.faces[i + 1] + n);
  g.faces = [...g.faces, ...back];
  const { weights } = g;
  if (weights) g.weights = (v) => weights(v % n);
}

const tall = (p) => { let y = -9; for (let v = 0; v < BODY; v++) y = Math.max(y, p[v * 3 + 1]); return y; };

/** Evens out weights over neighbours, so that cloth bends in curves. Points at the same place stay together. */
function soften(w, faces, p, times) {
  const n = w.length / N;
  const first = new Map();
  const same = new Int32Array(n);
  for (let v = 0; v < n; v++) { const k = [0, 1, 2].map((c) => Math.round(p[v * 3 + c] * 20000)).join(); if (!first.has(k)) first.set(k, v); same[v] = first.get(k); }
  const next = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < faces.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) next[same[faces[i + a]]].add(same[faces[i + b]]);
  for (let t = 0; t < times; t++) {
    const old = w.slice();
    for (let v = 0; v < n; v++) {
      if (same[v] !== v) continue;
      for (let b = 0; b < N; b++) { let s = old[v * N + b] * 2; for (const q of next[v]) s += old[q * N + b]; w[v * N + b] = s / (next[v].size + 2); }
    }
  }
  for (let v = 0; v < n; v++) if (same[v] !== v) w.copyWithin(v * N, same[v] * N, same[v] * N + N);
}
