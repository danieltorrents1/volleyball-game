// Puts a finished person into glTF files: a small one for the web page and a plain one for Roblox Studio, see glb.mjs.
import { SKIN_MID, TONES } from '../../client/render/people/tones.js';
import { Glb } from './glb.mjs';
import { writeJpeg, writePng } from './images.mjs';
import { BONES, SEGMENTS, boneIndex } from './skeleton.mjs';

const N = BONES.length;
const REACH = 2; // metres that the whole numbers of a position stand for
const TONE = TONES[2]; // the skin of the file for Roblox

/** All vertices of all sizes, sorted by segment; the same corner in two segments is there twice. */
function gather(mesh, levels, pieces, morphs) {
  const slots = new Map(SEGMENTS.map((s) => [s, { list: [], seen: new Map(), tris: levels.map(() => []), clean: levels.map(() => []) }]));
  const corner = (v) => {
    const q = mesh.from[v] < 0 ? -1 : pieces[mesh.piece[v]].morph(mesh.from[v]); // corners made by a cut stay where they are
    return { pos: mesh.pos.slice(v * 3, v * 3 + 3), normal: mesh.normal.slice(v * 3, v * 3 + 3), uv: mesh.uv.slice(v * 2, v * 2 + 2), w: mesh.weights[v], face: q < 0 ? null : morphs.map((m) => [m.d[q * 3], m.d[q * 3 + 1], m.d[q * 3 + 2]]) };
  };
  levels.forEach((tris, l) => tris.forEach((v, i) => {
    const slot = slots.get(mesh.segment[tris.kept[(i / 3) | 0]]);
    let at = slot.seen.get(v);
    if (at === undefined) {
      at = slot.list.length;
      slot.seen.set(v, at);
      slot.list.push(corner(v));
    }
    (pieces[mesh.piece[tris[i - (i % 3)]]].clean ? slot.clean : slot.tris)[l].push(at);
  }));
  // What no blood may touch comes last; `stain` says how many of the others there are.
  for (const slot of slots.values()) {
    slot.stain = slot.tris[0].length;
    slot.tris = slot.tris.map((t, l) => [...t, ...slot.clean[l]]);
  }
  return slots;
}

/** The four bones that matter most, as bytes that add up to 255. */
function four(w) {
  const top = [...w.keys()].filter((b) => w[b] > 0.004).sort((a, b) => w[b] - w[a]).slice(0, 4);
  while (top.length < 4) top.push(top[0] ?? 0);
  const sum = [0, 1, 2, 3].reduce((s, i) => s + (top.indexOf(top[i]) === i ? w[top[i]] : 0), 0) || 1;
  const k = top.map((b, i) => (top.indexOf(b) === i ? Math.round((w[b] / sum) * 255) : 0));
  k[0] += 255 - k.reduce((a, b) => a + b);
  return [top.map((b, i) => (k[i] ? b : 0)), k];
}

const short = (v) => +v.toFixed(6); // a thousandth of a millimetre is plenty
const whole = (v, k) => Math.max(-k, Math.min(k, Math.round(v * k)));

function skeletonNodes(glb, rest, scale) {
  const first = glb.json.nodes.length;
  const turn = (f, v) => f.map((a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]);
  const inverse = new Float32Array(N * 16);
  rest.forEach((b, i) => {
    const up = b.parent ? rest[boneIndex(b.parent)] : null;
    const d = up ? turn(up.frame, b.rest.map((v, k) => v - up.rest[k])) : b.rest;
    // Rotation relative to the parent: conj(q parent) * q.
    const [x, y, z, w] = up ? [-up.q[0], -up.q[1], -up.q[2], up.q[3]] : [0, 0, 0, 1];
    const [a, e, c, g] = b.q;
    glb.node({ name: b.name, translation: d.map(short), rotation: [w * a + x * g + y * c - z * e, w * e - x * c + y * g + z * a, w * c + x * e - y * a + z * g, w * g - x * a - y * e - z * c].map(short) });
    if (up) (glb.json.nodes[first + boneIndex(b.parent)].children ||= []).push(first + i);
    const at = turn(b.frame, b.rest);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) inverse[i * 16 + c * 4 + r] = b.frame[r][c] * scale;
    for (let r = 0; r < 3; r++) inverse[i * 16 + 12 + r] = -at[r];
    inverse[i * 16 + 15] = 1;
  });
  glb.json.skins = [{ joints: rest.map((_, i) => first + i), inverseBindMatrices: glb.array(inverse, 'MAT4', { target: 0 }), skeleton: first }];
  glb.json.scenes[0].nodes.push(first);
}

/** A mesh with vertices of its own. whole numbers for the web, fractions for Roblox. */
function vertices(glb, list, small, morphs = null) {
  const n = list.length;
  const pos = small ? new Int16Array(n * 4) : new Float32Array(n * 3);
  const nor = small ? new Int8Array(n * 4) : new Float32Array(n * 3);
  const uv = small ? new Uint16Array(n * 2) : new Float32Array(n * 2);
  const joints = new Uint8Array(n * 4);
  const weights = new Uint8Array(n * 4);
  const step = small ? 4 : 3;
  list.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      pos[i * step + k] = small ? whole(v.pos[k] / REACH, 32767) : v.pos[k];
      nor[i * step + k] = small ? whole(v.normal[k], 127) : v.normal[k];
    }
    for (let k = 0; k < 2; k++) uv[i * 2 + k] = small ? Math.round(Math.max(0, Math.min(1, v.uv[k])) * 65535) : v.uv[k];
    const [b, w] = four(v.w);
    joints.set(b, i * 4);
    weights.set(w, i * 4);
  });
  const o = small ? { pad: 4, normalized: true } : {};
  const pool = (name) => (small ? { pool: name } : {});
  const attributes = {
    POSITION: glb.array(pos, 'VEC3', { ...o, bounds: true, ...pool('places') }), NORMAL: glb.array(nor, 'VEC3', { ...o, ...pool('normals') }), TEXCOORD_0: glb.array(uv, 'VEC2', { normalized: small, ...pool('uv') }),
    JOINTS_0: glb.array(joints, 'VEC4', pool('joints')), WEIGHTS_0: glb.array(weights, 'VEC4', { normalized: true, ...pool('weights') }),
  };
  const targets = morphs && list.some((v) => v.face) && morphs.map((_, m) => {
    const rows = new Map();
    list.forEach((v, i) => {
      const d = v.face?.[m].map((x) => whole(x / REACH, 32767));
      if (d && Math.hypot(...d) > (small ? 6 : 3)) rows.set(i, d); // less than half a millimetre is nothing
    });
    return { POSITION: glb.sparse(rows, n, Int16Array, true) };
  });
  return { attributes, targets };
}

function addMesh(glb, name, { attributes, targets }, tris, moods, small = false) {
  const p = { attributes, indices: glb.array(Uint16Array.from(tris), 'SCALAR', { target: 34963, pool: small ? 'corners' : null }), material: 0 };
  if (targets) p.targets = targets;
  glb.json.meshes.push({ ...(small ? {} : { name }), primitives: [p], ...(targets ? { extras: { targetNames: moods } } : {}) });
  glb.json.scenes[0].nodes.push(glb.node({ name, mesh: glb.json.meshes.length - 1, skin: 0 }));
}

const srgb = (v) => 255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2);

/**
 * Returns { web, roblox: the bytes of the files, note }. levels: lists of corners from `lighter`; lids: see build.mjs;
 * plains: the two places in the picture where a cut gets its colour at milder levels of blood; fit: how wide they are where
 * armour goes, see street/fit.mjs.
 *
 * The page gets four meshes over one list of vertices: the three sizes and all lids. The extras of the file say which
 * triangles belong to what: parts: { segment: [corners in each size, ..., those of the first that may be stained] }, in the
 * order of the segments, lids: { name: corners }. Studio gets a mesh for every segment, size and lid.
 */
export function save({ key, rest, m, pieces, levels, lids, picture, plains, morphs, fit, roblox, limit }) {
  const slots = gather(m, levels, pieces, morphs);
  const many = levels.map((l) => l.length / 3);
  const names = morphs.map((x) => x.name);
  const discs = lids.map(({ name, bone, pos, uv, normal, tris, weights }) => {
    const own = new Float32Array(N);
    own[boneIndex(bone)] = 1;
    return { name, tris, list: weights.map((w, i) => ({ pos: pos.slice(i * 3, i * 3 + 3), normal: normal.slice(i * 3, i * 3 + 3), uv: uv.slice(i * 2, i * 2 + 2), w: w || own })) };
  });
  const few = fewer(picture.mask); // red = the player's colour, green = skin, blue = roughness

  const web = (quality) => {
    const glb = new Glb();
    glb.json.extensionsUsed = glb.json.extensionsRequired = ['KHR_mesh_quantization'];
    skeletonNodes(glb, rest, REACH);
    glb.json.materials = [{ name: key, pbrMetallicRoughness: { metallicFactor: 0, baseColorTexture: { index: glb.image(writeJpeg(picture.color, quality, true), 'image/jpeg') } } }];
    const mask = glb.image(writePng(few, few.colors), 'image/png');
    const every = [...slots.values(), ...discs];
    const shared = vertices(glb, every.flatMap((s) => s.list), true, morphs);
    const from = new Map();
    let at = 0;
    for (const s of every) { from.set(s, at); at += s.list.length; }
    const placed = (s, tris) => tris.map((v) => v + from.get(s));
    levels.forEach((_, l) => addMesh(glb, `size ${l}`, l ? { attributes: shared.attributes } : shared, [...slots.values()].flatMap((s) => placed(s, s.tris[l])), names, true));
    addMesh(glb, 'lids', { attributes: shared.attributes }, discs.flatMap((d) => placed(d, d.tris)), null, true);
    glb.json.asset.extras = { look: key, mask, fit, plains: plains.map((p) => p.map(short)), parts: Object.fromEntries([...slots].map(([name, s]) => [name, [...s.tris.map((t) => t.length), s.stain]])), lids: Object.fromEntries(discs.map((d) => [d.name, d.tris.length])) };
    return glb.bytes();
  };

  const studio = () => {
    const glb = new Glb();
    skeletonNodes(glb, rest, 1);
    // The mask goes into the alpha: 0 = the player's colour shows; shading on it is black with a little alpha.
    const { w, h, data } = picture.mask;
    const from = picture.color.data;
    const c = new Uint8ClampedArray(from);
    const gloss = new Uint8ClampedArray(c.length);
    for (let i = 0; i < c.length; i += 4) {
      const [dye, skin] = [data[i] / 255, data[i + 1] / 255];
      if (skin) for (let k = 0; k < 3; k++) c[i + k] = srgb(((c[i + k] / 255) ** 2.2 / SKIN_MID) * TONE[k]) * skin + c[i + k] * (1 - skin);
      c[i + 3] = 255 * (1 - dye * (from[i] / 255));
      for (let k = 0; k < 3; k++) c[i + k] *= 1 - dye;
      [gloss[i], gloss[i + 1], gloss[i + 3]] = [255, data[i + 2], 255];
    }
    glb.json.materials = [{ name: key, pbrMetallicRoughness: { metallicFactor: 0, baseColorTexture: { index: glb.image(writePng({ w, h, data: c }), 'image/png') }, metallicRoughnessTexture: { index: glb.image(writeJpeg({ w, h, data: gloss }, 85, true), 'image/jpeg') } } }];
    glb.json.asset.extras = { look: key, triangles: many };
    for (const [name, slot] of slots) slot.tris.forEach((tris, l) => {
      if (!tris.length) return;
      const seen = new Map();
      const list = [];
      const own = tris.map((v) => { if (!seen.has(v)) { seen.set(v, list.length); list.push(slot.list[v]); } return seen.get(v); });
      addMesh(glb, `${name}@${l}`, vertices(glb, list, false, morphs), own, names);
    });
    for (const d of discs) addMesh(glb, d.name, vertices(glb, d.list, false), d.tris);
    return glb.bytes();
  };

  // A look has a limit to its weight: pictures give way before shapes do.
  let quality = 92;
  let bytes = web(quality);
  while (bytes.length > limit && quality > 62) bytes = web(quality -= 2);
  return { web: bytes, roblox: roblox ? studio() : null, note: `${Math.round(bytes.length / 1000)} kB, picture ${quality}, triangles ${many.join(' / ')}, vertices ${[...slots.values()].reduce((s, x) => s + x.list.length, 0)}` };
}

/** A mask in 256 colours takes half the room. The rarest go into the one that is nearest, until no more are left. */
function fewer({ w, h, data }) {
  const count = new Map();
  const ids = new Uint32Array(w * h);
  const round = (v) => Math.round(Math.round((v / 255) * 51) * 5);
  for (let i = 0; i < w * h; i++) {
    ids[i] = (round(data[i * 4]) << 16) | (round(data[i * 4 + 1]) << 8) | round(data[i * 4 + 2]);
    count.set(ids[i], (count.get(ids[i]) || 0) + 1);
  }
  const parts = (id) => [id >> 16, (id >> 8) & 255, id & 255];
  const list = [...count.keys()].sort((a, b) => count.get(b) - count.get(a)).map((id) => ({ id, c: parts(id), n: count.get(id) }));
  // Whose colour shows matters more than how much something shines.
  const far = (a, b) => 3 * (a[0] - b[0]) ** 2 + 3 * (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const kept = [];
  while (list.length && kept.length < 256) {
    // By turns the most used one that is left and the one furthest from everything there is.
    let best = 0;
    if (kept.length % 2) list.forEach((x, i) => { if (x.d * Math.sqrt(x.n) > list[best].d * Math.sqrt(list[best].n)) best = i; });
    const [x] = list.splice(best, 1);
    kept.push(x.c);
    for (const y of list) y.d = Math.min(y.d ?? Infinity, far(x.c, y.c));
  }
  const index = new Map();
  for (const id of count.keys()) { const c = parts(id); let best = 0; kept.forEach((k, i) => { if (far(k, c) < far(kept[best], c)) best = i; }); index.set(id, best); }
  return { w, h, data: Uint8Array.from(ids, (id) => index.get(id)), colors: kept };
}
