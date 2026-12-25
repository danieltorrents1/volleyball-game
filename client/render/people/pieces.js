// Reads the files of client/assets/wear, one for a face, one for the hands and one for every piece of clothes. They are written by
// tools/people/build.mjs only: three's own loader would be eight times as large. load.js puts a person together from them.
import { SKELETON } from '../../../shared/skeleton.js';

const KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5126: Float32Array };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export const LEVELS = 3;
/** So many stay open even though nobody wears them. */
const KEPT = 36;

const bones = new Map(SKELETON.map((b, i) => [b.name, i]));
const files = new Map(); // name -> { promise, piece: null until it is there, waits: so many still need it }, the one that has been idle longest first

export const pieceNow = (name) => files.get(name)?.piece || null;

/** Resolves with what `use` makes of all these files (null for a name that is null), and keeps them open until then. */
export async function withPieces(names, use) {
  const list = names.map((n) => n && open(n));
  for (const file of list) if (file) file.waits++;
  try {
    return use(await Promise.all(list.map((file) => file && file.promise)));
  } finally {
    for (const file of list) if (file) file.waits--;
    tidy();
  }
}

function open(name) {
  let file = files.get(name);
  if (file) files.delete(name);
  else {
    file = { piece: null, waits: 0 };
    file.promise = fetch(new URL(`../../assets/wear/${name}.glb`, import.meta.url))
      .then((r) => { if (!r.ok) throw new Error(`${name}.glb: ${r.status}`); return r.arrayBuffer(); })
      .then((b) => read(name, b))
      .then((piece) => (file.piece = piece));
    file.promise.catch(() => files.delete(name)); // the next person to wear it tries again
  }
  files.set(name, file);
  return file;
}

function tidy() {
  for (const [name, { piece, waits }] of files) {
    if (files.size <= KEPT) return;
    if (!piece || waits) continue;
    files.delete(name);
    for (const { color, mask } of piece.parts) { color.close(); mask.close(); }
  }
}

/** 'hood=up face=bare,sides' -> [['hood', ['up']], ['face', ['bare', 'sides']]], see `company` in shared/wear.js. */
const words = (when) => when.split(' ').filter(Boolean).map((w) => { const [what, list] = w.split('='); return [what, list.split(',')]; });

/**
 * { name, extras (fit, ride, plains), attributes: arrays with position 4, normal 4, uv 2, joints 4 and weights 4 numbers per
 *   vertex, under: joints and weights below a long coat, or null,
 *   parts   [{ when, w, h, color, mask: pictures, slots: [{ bone: that carries this segment, from, to: vertices, tris: corners per size, stain: of the first size, so many may be stained }] }]
 *   lids    [{ name, when, corners, from, to: vertices, flesh: so many of them are flesh }]
 *   morphs  [{ name, at: vertices, by: how far each of them goes }] }
 */
async function read(name, buffer) {
  const n = new DataView(buffer).getUint32(12, true);
  const file = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n)));
  const bytes = (view, Kind, count, from = 0) => {
    const v = file.bufferViews[view];
    return new Kind(buffer, 28 + n + (v.byteOffset || 0) + from, count ?? v.byteLength / Kind.BYTES_PER_ELEMENT);
  };
  const raw = (id) => {
    const { bufferView, byteOffset, componentType, count, type } = file.accessors[id];
    const Kind = KIND[componentType];
    const { byteStride } = file.bufferViews[bufferView];
    return bytes(bufferView, Kind, count * (byteStride ? byteStride / Kind.BYTES_PER_ELEMENT : WIDE[type]), byteOffset);
  };
  const picture = (i) => {
    const { bufferView, mimeType } = file.images[i];
    return createImageBitmap(new Blob([bytes(bufferView, Uint8Array)], { type: mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  };
  const { parts, lids, ...extras } = file.asset.extras;
  const meshes = file.meshes.map((m) => m.primitives[0]);
  const a = meshes[0].attributes;
  const attributes = { position: raw(a.POSITION), normal: raw(a.NORMAL), uv: raw(a.TEXCOORD_0), joints: raw(a.JOINTS_0), weights: raw(a.WEIGHTS_0) };
  const under = a.JOINTS_1 === undefined ? null : { joints: raw(a.JOINTS_1), weights: raw(a.WEIGHTS_1) };
  const sizes = meshes.slice(0, LEVELS).map((p) => raw(p.indices));
  const pictures = await Promise.all(file.images.map((_, i) => picture(i)));

  const at = sizes.map(() => 0);
  let vertex = 0;
  const list = parts.map(([when, w, h, ...rest], i) => {
    const slots = [];
    for (let k = 0; k < rest.length; k += LEVELS + 2) {
      const tris = sizes.map((l, s) => l.subarray(at[s], (at[s] += rest[k + 1 + s])));
      const from = vertex;
      for (const l of tris) for (const v of l) if (v >= vertex) vertex = v + 1;
      slots.push({ bone: bones.get(rest[k]), from, to: vertex, tris, stain: rest[k + 1 + LEVELS] });
    }
    return { when: words(when), w, h, color: pictures[i * 2], mask: pictures[i * 2 + 1], slots };
  });
  const flesh = meshes[LEVELS] ? raw(meshes[LEVELS].indices) : [];
  let corner = 0;
  const caps = lids.map(([lid, when, corners, vertices, own]) => {
    const from = vertex;
    vertex += vertices;
    return { name: lid, when: words(when), corners: flesh.subarray(corner, (corner += corners)), from, to: vertex, flesh: own };
  });
  const morphs = (meshes[0].targets || []).map((t, i) => {
    const { sparse: s } = file.accessors[t.POSITION];
    return { name: file.meshes[0].extras.targetNames[i], at: s ? bytes(s.indices.bufferView, Uint16Array, s.count) : new Uint16Array(0), by: s ? bytes(s.values.bufferView, Int16Array, s.count * 3) : new Int16Array(0) };
  });
  return { name, extras, attributes, under, parts: list, lids: caps, morphs };
}
