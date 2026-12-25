// Reads the source of the people (ara3d-data, CC0, made from MakeHuman): the body with its shapes, joints and weights,
// and everything that hangs on it (clothes, hair, eyes). Lengths come out in metres, the pose is the source's own.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const KINDS = { Uint32Array, Uint8Array, Float32Array, Int16Array, Uint16Array, Int32Array };
const DM = 0.1; // the source measures in decimetres
export const BODY = 13380; // the vertices after these are helpers: joints and guides for clothes

export class Source {
  constructor(folder) {
    this.folder = existsSync(join(folder, 'base.pack')) ? folder : join(folder, 'assets');
    this.packs = new Map();
    const { meta, data } = this.pack('base.pack');
    this.base = data;
    this.joints = meta.joints;
    this.bones = meta.bones;
    this.count = data.positions.length / 3;
  }

  /** One file of the package: a header in JSON, then plain arrays. */
  pack(name) {
    let p = this.packs.get(name);
    if (p) return p;
    const b = gunzipSync(readFileSync(join(this.folder, name)));
    const n = b.readUInt32LE(4);
    const head = JSON.parse(b.subarray(8, 8 + n).toString());
    const data = {};
    const start = 8 + n; // offsets count from the end of the header; some files have spare bytes at their end
    for (const a of head.arrays) {
      const Kind = KINDS[a.type];
      const at = b.byteOffset + start + a.offset;
      data[a.name] = new Kind(b.buffer.slice(at, at + a.length * Kind.BYTES_PER_ELEMENT));
    }
    p = { meta: head.meta, data };
    this.packs.set(name, p);
    return p;
  }

  /** Path of a texture. */
  texture(name) {
    for (const d of ['textures', 'web/textures']) if (existsSync(join(this.folder, d, name))) return join(this.folder, d, name);
    throw new Error(`no texture ${name}`);
  }

  /** Adds a shape (delta coded) to positions p, in place. */
  shape(p, name, w = 1) {
    const { meta, data } = this.pack('targets.pack');
    const t = meta.targets[name];
    if (!t) throw new Error(`no shape ${name}`);
    const [s, n, k] = t;
    let x = 0;
    let y = 0;
    let z = 0;
    let v = 0;
    const f = k * w * DM;
    for (let i = s; i < s + n; i++) {
      x = (x + data.xlo[i] + (data.xhi[i] << 8)) << 16 >> 16;
      y = (y + data.ylo[i] + (data.yhi[i] << 8)) << 16 >> 16;
      z = (z + data.zlo[i] + (data.zhi[i] << 8)) << 16 >> 16;
      v += data.idx[i];
      p[v * 3] += x * f;
      p[v * 3 + 1] += y * f;
      p[v * 3 + 2] += z * f;
    }
    return p;
  }

  /** The body with a mix of shapes { name: weight }. A name without a folder is one of `macrodetails`; `l-` shapes are done on both sides. */
  person(mix) {
    const p = Float64Array.from(this.base.positions, (v) => v * DM);
    for (const [name, w] of Object.entries(mix)) {
      this.shape(p, name.includes('/') ? name : `macrodetails/${name}`, w);
      if (name.includes('/l-')) this.shape(p, name.replace('/l-', '/r-'), w);
    }
    return p;
  }

  joint(p, name) {
    const out = [0, 0, 0];
    const vs = this.joints[name];
    for (const v of vs) for (let k = 0; k < 3; k++) out[k] += p[v * 3 + k] / vs.length;
    return out;
  }

  /** The body itself as faces of four: corner vertices and corner UVs. */
  get faces() {
    return { verts: this.base.faceVerts, uvs: this.base.faceUVs, uv: this.base.uvs };
  }

  /** Something that hangs on the body: { positions, tris, uvTris, uv, refs, weights, hides, material }. */
  proxy(name, p) {
    const { meta, data } = this.pack(`proxies/${name}.pack`);
    const n = data.refs.length / 3;
    const size = meta.scale.map(([a, b, d], k) => Math.abs(p[a * 3 + k] - p[b * 3 + k]) / d);
    const positions = new Float64Array(n * 3);
    for (let v = 0; v < n; v++) {
      for (let k = 0; k < 3; k++) {
        let s = data.offsets[v * 3 + k] * size[k];
        for (let c = 0; c < 3; c++) s += p[data.refs[v * 3 + c] * 3 + k] * data.weights[v * 3 + c];
        positions[v * 3 + k] = s;
      }
    }
    const tris = [];
    const uvTris = [];
    let at = 0;
    for (const size of data.faceSizes) {
      for (let c = 1; c < size - 1; c++) {
        for (const o of [0, c, c + 1]) {
          tris.push(data.faceVerts[at + o]);
          uvTris.push(data.faceUVs[at + o]);
        }
      }
      at += size;
    }
    return { positions, tris, uvTris, uv: data.uvs, refs: data.refs, weights: data.weights, hides: data.deleteVerts, material: meta.material || {} };
  }
}
