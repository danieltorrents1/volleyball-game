// Loads the people of client/assets/people. A look is loaded when the first person wears it and then shared by all
// who do. Reads only files written by tools/people/build.mjs: three's own loader would be eight times as large.
import { HATS } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { THREE } from '../kit.js';
import { halve } from './halves.js';

const KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5126: Float32Array };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export const LEVELS = 3;

const looks = new Map(); // key -> Promise of a look
const ready = new Map(); // key -> look

/** The look of `HATS[hat]` if it is there already, otherwise null, and it is fetched. */
export function lookNow(hat, small = false) {
  const { key } = HATS[hat] || HATS[0];
  const look = ready.get(key);
  if (!look) loadLook(hat, small);
  return look || null;
}

/** small: textures at half their size, for phones. */
export function loadLook(hat, small = false) {
  const { key } = HATS[hat] || HATS[0];
  let p = looks.get(key);
  if (!p) {
    p = fetch(new URL(`../../assets/people/${key}.glb`, import.meta.url))
      .then((r) => { if (!r.ok) throw new Error(`${key}.glb: ${r.status}`); return r.arrayBuffer(); })
      .then((b) => read(key, b, small))
      .then((look) => { ready.set(key, look); return look; });
    p.catch(() => looks.delete(key)); // the next person to wear it tries again
    looks.set(key, p);
  }
  return p;
}

/**
 * Where everything is in the picture. At the milder levels of blood a cut shows one plain colour instead of the flesh:
 * `mild` dark and shut, `off` their own skin, as if they were solid like a shop window dummy.
 */
export function cutsAt(look, gore) {
  const { uv } = look.attributes;
  const plain = look.plains?.[gore === 'mild' ? 0 : gore === 'off' ? 1 : -1];
  if (!plain) return uv;
  if (!look.shut[gore]) {
    const a = uv.array.slice();
    // The first half of the vertices of a lid is flesh, the rest is the lining of the clothes.
    for (const corners of look.lids.values()) {
      let [from, to] = [1e9, 0];
      for (const v of corners) { from = Math.min(from, v); to = Math.max(to, v); }
      for (let v = from; v < (from + to + 1) / 2; v++) for (let k = 0; k < 2; k++) a[v * 2 + k] = plain[k] * 65535;
    }
    look.shut[gore] = new THREE.BufferAttribute(a, 2, true);
  }
  return look.shut[gore];
}

/**
 * A look is { attributes: of all vertices, index: the corners of the three sizes one after another, color, mask,
 *   ranges    per size { start, count, parts: per bone that carries a segment [start, count] }
 *   segments  per vertex the bone that carries the segment it belongs to; a lid belongs to the one it closes
 *   stains    the corners of the finest size without what is worn for faith
 *   lids      name -> corners
 *   plains    places in the picture that a cut shows instead of flesh, see `cutsAt`
 *   fit       how wide they are where armour goes, and `hem`, the lower end of what hangs round both legs (tools/people/street/fit.mjs)
 *   morphs    [{ name, at: vertices, by: how far each of them goes }], moving: all of these vertices, in their order }
 */
async function read(key, buffer, small) {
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
  const picture = async (texture, srgb = false) => {
    const image = file.images[file.textures[texture].source];
    const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    let bitmap = await createImageBitmap(new Blob([bytes(image.bufferView, Uint8Array)], { type: image.mimeType }), o);
    if (small && bitmap.width > 256) bitmap = await createImageBitmap(bitmap, { ...o, resizeWidth: bitmap.width / 2, resizeHeight: bitmap.height / 2, resizeQuality: 'medium' });
    const t = new THREE.Texture(bitmap);
    t.flipY = false;
    t.anisotropy = small ? 1 : 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  const { parts, lids, fit, mask, plains } = file.asset.extras;
  const meshes = file.meshes.map((m) => m.primitives[0]);
  const { POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0 } = meshes[0].attributes;
  const attribute = (id, wide, normalized) => new THREE.BufferAttribute(raw(id), wide, normalized);
  const attributes = { position: attribute(POSITION, 4, true), normal: attribute(NORMAL, 4, true), uv: attribute(TEXCOORD_0, 2, true), skinIndex: attribute(JOINTS_0, 4, false), skinWeight: attribute(WEIGHTS_0, 4, true) };
  halve(attributes.position.array, 2 / 32767, attributes.skinIndex.array, attributes.skinWeight.array);

  const sizes = meshes.slice(0, LEVELS).map((p) => raw(p.indices));
  const index = new Uint16Array(sizes.reduce((s, l) => s + l.length, 0));
  const segments = new Int8Array(attributes.position.count);
  const stains = [];
  let k = 0;
  const ranges = sizes.map((list, l) => {
    const range = { start: k, count: list.length, parts: SKELETON.map(() => [0, 0]) };
    index.set(list, k);
    for (const [name, counts] of Object.entries(parts)) {
      const bone = SKELETON.findIndex((b) => b.name === name);
      range.parts[bone] = [k, counts[l]];
      for (let i = k; i < k + counts[l]; i++) {
        segments[index[i]] = bone;
        if (l === 0 && i < k + counts[LEVELS]) stains.push(index[i]);
      }
      k += counts[l];
    }
    return range;
  });
  const flesh = raw(meshes[LEVELS].indices);
  const caps = new Map();
  let at = 0;
  for (const [name, count] of Object.entries(lids)) {
    const own = flesh.subarray(at, at + count);
    at += count;
    caps.set(name, own);
    const [falls, end] = name.split('_');
    const bone = SKELETON.findIndex((b) => b.name === falls);
    for (const v of own) segments[v] = end === 'CapUp' ? bone : SKELETON[SKELETON[bone].parent].segment;
  }
  const morphs = (meshes[0].targets || []).map((t, i) => {
    const { sparse: s } = file.accessors[t.POSITION];
    return { name: file.meshes[0].extras.targetNames[i], at: s ? bytes(s.indices.bufferView, Uint16Array, s.count) : new Uint16Array(0), by: s ? bytes(s.values.bufferView, Int16Array, s.count * 3) : null };
  });
  const [color, tint] = await Promise.all([picture(file.materials[0].pbrMetallicRoughness.baseColorTexture.index, true), picture(mask)]);
  return { key, attributes, index: new THREE.BufferAttribute(index, 1), ranges, segments, stains: Uint16Array.from(stains), lids: caps, plains, shut: {}, fit, morphs, moving: Uint16Array.from(new Set(morphs.flatMap((m) => [...m.at]))).sort(), color, mask: tint };
}
