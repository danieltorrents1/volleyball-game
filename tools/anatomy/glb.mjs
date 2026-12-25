// Writes plain glTF 2.0 in one file: no extensions, so that Roblox Studio and Blender read it as well as our own loader.

/** nodes: [{ name, at: [x, y, z], positions, normals, uvs, index, extras }]; picture: PNG bytes. */
export function glb(nodes, picture, asset) {
  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  let size = 0;
  const view = (data, target) => {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target && { target }) });
    const rest = (4 - (bytes.length % 4)) % 4;
    chunks.push(bytes, Buffer.alloc(rest));
    size += bytes.length + rest;
    return bufferViews.length - 1;
  };
  const add = (data, type, count, target, more) => {
    const componentType = data instanceof Float32Array ? 5126 : 5123;
    accessors.push({ bufferView: view(data, target), componentType, count, type, ...more });
    return accessors.length - 1;
  };
  const meshes = nodes.map((n) => {
    const count = n.positions.length / 3;
    if (count > 65535) throw new Error(`${n.name} is too big`);
    const min = [9, 9, 9];
    const max = [-9, -9, -9];
    n.positions.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3], v);
      max[i % 3] = Math.max(max[i % 3], v);
    });
    const attributes = {
      POSITION: add(n.positions, 'VEC3', count, 34962, { min, max }),
      NORMAL: add(n.normals, 'VEC3', count, 34962),
      TEXCOORD_0: add(n.uvs, 'VEC2', count, 34962),
    };
    return { name: n.name, primitives: [{ attributes, indices: add(n.index, 'SCALAR', n.index.length, 34963), material: 0 }] };
  });
  const image = view(picture);
  const json = {
    asset: { version: '2.0', ...asset },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes: nodes.map((n, i) => ({ name: n.name, mesh: i, translation: n.at, extras: n.extras })),
    meshes,
    materials: [{ name: 'Anatomy', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.45 } }],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: [{ bufferView: image, mimeType: 'image/png', name: 'anatomy' }],
    accessors, bufferViews, buffers: [{ byteLength: size }],
  };
  let text = JSON.stringify(json);
  while (Buffer.byteLength(text) % 4) text += ' ';
  const head = Buffer.alloc(20);
  const long = Buffer.byteLength(text);
  [0x46546c67, 2, 28 + long + size, long, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(size);
  mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, Buffer.from(text), mid, ...chunks]);
}
