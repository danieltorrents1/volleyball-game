// Loads the people of client/assets/people. A look is loaded when the first person wears it and then shared by all
// who do. Reads only files written by tools/people/build.mjs: three's own loader would be eight times as large.
import { HATS } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { THREE } from '../kit.js';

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

async function read(key, buffer, small) {
  const head = new DataView(buffer);
  const n = head.getUint32(12, true);
  const file = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n)));
  const bin = 28 + n;
  const bytes = (view, Kind, count) => {
    const v = file.bufferViews[view];
    return new Kind(buffer, bin + (v.byteOffset || 0), count ?? v.byteLength / Kind.BYTES_PER_ELEMENT);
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
  const raw = (id) => {
    const { bufferView, byteOffset = 0, componentType, count, type } = file.accessors[id];
    const { byteOffset: at = 0, byteStride } = file.bufferViews[bufferView];
    const Kind = KIND[componentType];
    return new Kind(buffer, bin + at + byteOffset, count * (byteStride ? byteStride / Kind.BYTES_PER_ELEMENT : WIDE[type]));
  };

  // Many meshes share their vertices, so each set is taken in once and gets a place in one long list.
  const body = collector();
  const hair = collector();
  const caps = new Map();
  const morphs = [];
  for (const node of file.nodes) {
    if (node.mesh === undefined) continue;
    const [name, level] = node.name.split('@');
    const p = file.meshes[node.mesh].primitives[0];
    const into = p.material ? hair : body;
    const at = into.place(p.attributes, raw, file.accessors[p.attributes.POSITION].count);
    const index = raw(p.indices);
    if (level !== undefined) into.mark(index, at, name);
    const stain = file.asset.extras.stain?.[name] ?? index.length; // the triangles after these stay clean
    if (level === undefined) caps.set(name, Uint16Array.from(index, (v) => v + at));
    else into.levels[level].push([index, at, stain]);
    if (level === '0' && p.targets) {
      p.targets.forEach((t, i) => {
        const { sparse } = file.accessors[t.POSITION];
        morphs.push({ name: file.meshes[node.mesh].extras.targetNames[i], at: sparse ? bytes(sparse.indices.bufferView, Uint16Array, sparse.count).map((v) => v + at) : new Uint16Array(0), by: sparse ? bytes(sparse.values.bufferView, Int16Array, sparse.count * 3) : null });
      });
    }
  }
  const [skin, curls] = file.materials;
  // Drawn people have neither a relief nor a picture of their gloss: that sits in the blue of the mask.
  const maybe = (t) => (t ? picture(t.index) : null);
  const [color, normal, rough, mask, strands] = await Promise.all([
    picture(skin.pbrMetallicRoughness.baseColorTexture.index, true), maybe(skin.normalTexture),
    maybe(skin.pbrMetallicRoughness.metallicRoughnessTexture), picture(file.textures.findIndex((t) => t.source === file.asset.extras.mask)),
    curls ? picture(curls.pbrMetallicRoughness.baseColorTexture.index, true) : null,
  ]);
  return { key, body: body.done(), hair: hair.empty ? null : hair.done(), caps, morphs, color, normal, rough, mask, strands };
}

/** Gathers the vertices of many meshes into one long list. */
function collector() {
  const sets = new Map(); // accessor of the positions -> where they begin
  const parts = [];
  const marks = []; // which corners belong to which segment
  let n = 0;
  return {
    levels: Array.from({ length: LEVELS }, () => []),
    get empty() { return n === 0; },
    mark(index, at, segment) { marks.push([index, at, SKELETON.findIndex((b) => b.name === segment)]); },
    place(attributes, raw, count) {
      let at = sets.get(attributes.POSITION);
      if (at === undefined) {
        at = n;
        n += count;
        sets.set(attributes.POSITION, at);
        parts.push({ at, count, arrays: [attributes.POSITION, attributes.NORMAL, attributes.TEXCOORD_0, attributes.JOINTS_0, attributes.WEIGHTS_0].map(raw) });
      }
      return at;
    },
    done() {
      const join = (k, wide, Kind, normalized) => {
        const all = new Kind(n * wide);
        for (const p of parts) all.set(p.arrays[k].subarray(0, p.count * wide), p.at * wide);
        return new THREE.BufferAttribute(all, wide, normalized);
      };
      const segments = new Int8Array(n).fill(-1);
      for (const [index, at, segment] of marks) for (const v of index) segments[v + at] = segment;
      const index = new Uint16Array(this.levels.reduce((s, l) => s + l.reduce((q, [i]) => q + i.length, 0), 0));
      let k = 0;
      const ranges = this.levels.map((l) => {
        const start = k;
        for (const [list, at] of l) for (const v of list) index[k++] = v + at;
        return { start, count: k - start };
      });
      const stains = Uint16Array.from(this.levels[0].flatMap(([list, at, stain]) => Array.from(list.subarray(0, stain), (v) => v + at)));
      return {
        stains, // the near size without what is worn for faith
        attributes: { position: join(0, 4, Int16Array, true), normal: join(1, 4, Int8Array, true), uv: join(2, 2, Uint16Array, true), skinIndex: join(3, 4, Uint8Array, false), skinWeight: join(4, 4, Uint8Array, true) },
        index: new THREE.BufferAttribute(index, 1), ranges, segments,
      };
    },
  };
}
