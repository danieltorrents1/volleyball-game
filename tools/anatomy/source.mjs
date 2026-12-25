// Reads the source model (open-anatomy-3d: quantised, meshopt compressed) into plain arrays, in metres.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const KIND = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
const WIDE = { SCALAR: 1, VEC3: 3, VEC4: 4 };

/** folder: the unpacked package; decoder: MeshoptDecoder of meshoptimizer. Returns Map name → { positions, index }. */
export async function readSource(folder, decoder) {
  await decoder.ready;
  const file = readFileSync(join(folder, 'models/anatomy-male.glb'));
  const head = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + head).toString());
  const bin = file.subarray(28 + head);
  const views = gltf.bufferViews.map((v) => {
    const c = v.extensions?.EXT_meshopt_compression;
    if (!c) return { bytes: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const bytes = new Uint8Array(c.count * c.byteStride);
    decoder.decodeGltfBuffer(bytes, c.count, c.byteStride, bin.subarray(c.byteOffset ?? 0, (c.byteOffset ?? 0) + c.byteLength), c.mode, c.filter);
    return { bytes, stride: c.byteStride };
  });
  const read = (id) => {
    const a = gltf.accessors[id];
    const [Kind, full] = KIND[a.componentType];
    const n = WIDE[a.type];
    const { bytes, stride = Kind.BYTES_PER_ELEMENT * n } = views[a.bufferView];
    const out = a.type === 'SCALAR' ? new Uint32Array(a.count) : new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) {
      const row = new Kind(bytes.buffer.slice(bytes.byteOffset + (a.byteOffset ?? 0) + i * stride, bytes.byteOffset + (a.byteOffset ?? 0) + i * stride + n * Kind.BYTES_PER_ELEMENT));
      for (let k = 0; k < n; k++) out[i * n + k] = a.normalized ? Math.max(-1, row[k] / full) : row[k];
    }
    return out;
  };
  const found = new Map();
  const walk = (id, place) => {
    const node = gltf.nodes[id];
    if (node.rotation || node.matrix) throw new Error(`${node.name} is turned: not expected in this model`);
    const s = node.scale ?? [1, 1, 1];
    const t = node.translation ?? [0, 0, 0];
    const here = { s: place.s.map((v, k) => v * s[k]), t: place.t.map((v, k) => v + t[k] * place.s[k]) };
    if (node.mesh !== undefined) {
      for (const p of gltf.meshes[node.mesh].primitives) {
        const positions = read(p.attributes.POSITION);
        for (let i = 0; i < positions.length; i++) positions[i] = positions[i] * here.s[i % 3] + here.t[i % 3];
        found.set(node.name ?? gltf.meshes[node.mesh].name, { positions, index: read(p.indices) });
      }
    }
    for (const c of node.children ?? []) walk(c, here);
  };
  for (const id of gltf.scenes[gltf.scene ?? 0].nodes) walk(id, { s: [1, 1, 1], t: [0, 0, 0] });
  return found;
}
