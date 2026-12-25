// Writes glTF 2.0 files (.glb) without a library.
//   web     small: whole numbers instead of fractions (KHR_mesh_quantization), JPEG colour, mask as a picture of its own
//   roblox  plain: fractions, colour with the mask as alpha in a PNG, every mesh with vertices of its own, for Studio's importer
export class Glb {
  constructor() {
    this.json = { asset: { version: '2.0', generator: 'tools/people/build.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
    this.parts = [];
    this.size = 0;
    this.pools = new Map();
  }

  view(bytes, target, stride) {
    const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const pad = (4 - (b.length % 4)) % 4;
    const v = { buffer: 0, byteOffset: this.size, byteLength: b.length };
    if (target) v.target = target;
    if (stride) v.byteStride = stride;
    this.parts.push(b, Buffer.alloc(pad));
    this.size += b.length + pad;
    this.json.bufferViews.push(v);
    return this.json.bufferViews.length - 1;
  }

  /** Room in one view that all arrays of a kind share: one line of text less for each. Returns the view and where the array begins. */
  #pooled(kind, bytes, stride) {
    let p = this.pools.get(kind);
    if (!p) {
      p = { parts: [], size: 0, view: { buffer: 0, byteOffset: 0, byteLength: 0 } };
      if (stride) p.view.byteStride = stride;
      p.index = this.json.bufferViews.push(p.view) - 1;
      this.pools.set(kind, p);
    }
    const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const at = p.size;
    const pad = (4 - (b.length % 4)) % 4;
    p.parts.push(b, Buffer.alloc(pad));
    p.size += b.length + pad;
    return { bufferView: p.index, ...(at ? { byteOffset: at } : {}) };
  }

  accessor(a) {
    this.json.accessors.push(a);
    return this.json.accessors.length - 1;
  }

  /**
   * array: a typed array whose kind says how numbers are stored. pad: numbers per vertex in the array, if more than in the type.
   * pool: a name; arrays of the same name share a view.
   */
  array(array, type, { normalized = false, target = 34962, pad = 0, bounds = false, pool = null } = {}) {
    const n = pad || { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const wide = n * array.BYTES_PER_ELEMENT;
    const a = { ...(pool ? this.#pooled(pool, array, target === 34963 ? 0 : wide) : { bufferView: this.view(array, target, pad ? wide : 0) }), componentType: KIND.get(array.constructor), count: array.length / n, type };
    if (normalized) a.normalized = true;
    if (bounds) {
      a.min = [1e9, 1e9, 1e9];
      a.max = [-1e9, -1e9, -1e9];
      for (let i = 0; i < array.length; i += n) for (let k = 0; k < 3; k++) { a.min[k] = Math.min(a.min[k], array[i + k]); a.max[k] = Math.max(a.max[k], array[i + k]); }
    }
    return this.accessor(a);
  }

  /** Mostly nothing: only the numbers that are not zero are stored. rows: Map vertex → [x, y, z]. */
  sparse(rows, count, Kind, normalized) {
    const keys = [...rows.keys()].sort((a, b) => a - b);
    const values = new Kind(keys.length * 3);
    keys.forEach((v, i) => values.set(rows.get(v), i * 3));
    const a = { componentType: KIND.get(Kind), count, type: 'VEC3', min: [0, 1, 2].map((k) => Math.min(0, ...keys.map((v) => rows.get(v)[k]))), max: [0, 1, 2].map((k) => Math.max(0, ...keys.map((v) => rows.get(v)[k]))) };
    if (normalized) a.normalized = true;
    if (keys.length) a.sparse = { count: keys.length, indices: { bufferView: this.view(Uint16Array.from(keys)), componentType: 5123 }, values: { bufferView: this.view(values) } };
    return this.accessor(a);
  }

  image(bytes, mimeType, name) {
    (this.json.images ||= []).push({ bufferView: this.view(bytes), mimeType, name });
    (this.json.textures ||= []).push({ source: this.json.images.length - 1 });
    return this.json.textures.length - 1;
  }

  node(n) {
    this.json.nodes.push(n);
    return this.json.nodes.length - 1;
  }

  bytes() {
    for (const { view, parts, size } of this.pools.values()) {
      view.byteOffset = this.size;
      view.byteLength = size;
      this.parts.push(...parts);
      this.size += size;
    }
    this.pools.clear();
    this.json.buffers[0].byteLength = this.size;
    let text = Buffer.from(JSON.stringify(this.json));
    text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
    const head = Buffer.alloc(20);
    head.write('glTF', 0, 'latin1');
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + text.length + this.size, 8);
    head.writeUInt32LE(text.length, 12);
    head.write('JSON', 16, 'latin1');
    const bin = Buffer.alloc(8);
    bin.writeUInt32LE(this.size, 0);
    bin.write('BIN\0', 4, 'latin1');
    return Buffer.concat([head, text, bin, ...this.parts]);
  }
}
const KIND = new Map([[Int8Array, 5120], [Uint8Array, 5121], [Int16Array, 5122], [Uint16Array, 5123], [Uint32Array, 5125], [Float32Array, 5126]]);
