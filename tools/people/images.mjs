// Writes PNG and JPEG without any dependency. A picture is { w, h, data } with four bytes a pixel.
import { deflateSync } from 'node:zlib';

export const blank = (w, h, fill = [0, 0, 0, 0]) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i++) data[i] = fill[i & 3];
  return { w, h, data };
};

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(kind, d) {
  const b = Buffer.alloc(d.length + 12);
  b.writeUInt32BE(d.length, 0);
  b.write(kind, 4, 'latin1');
  Buffer.from(d).copy(b, 8);
  let c = 0xffffffff;
  for (let i = 4; i < d.length + 8; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  b.writeUInt32BE((c ^ 0xffffffff) >>> 0, d.length + 8);
  return b;
}

/** as: 'rgba', 'rgb', 'grey' (red channel), or a palette (list of [r, g, b] or [r, g, b, a]) with data = one index a pixel. */
export function writePng({ w, h, data }, as = 'rgba') {
  const list = Array.isArray(as);
  const [type, many] = list ? [3, 1] : { rgba: [6, 4], rgb: [2, 3], grey: [0, 1] }[as];
  const line = w * many;
  const raw = Buffer.alloc((line + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (line + 1);
    raw[o] = list ? 0 : 2; // pictures of clothes pack best as differences to the line above
    for (let x = 0; x < w; x++) {
      for (let k = 0; k < many; k++) {
        const v = list ? data[y * w + x] : data[(y * w + x) * 4 + k];
        raw[o + 1 + x * many + k] = list || !y ? v : v - data[((y - 1) * w + x) * 4 + k];
      }
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = type;
  const more = list ? [chunk('PLTE', as.flatMap((c) => c.slice(0, 3))), ...(as.some((c) => c[3] < 255) ? [chunk('tRNS', as.map((c) => c[3]))] : [])] : [];
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), ...more, chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', [])]);
}

/* ---------- JPEG ---------- */

const ZIG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const COS = Float32Array.from({ length: 64 }, (_, i) => Math.cos(((2 * (i >> 3) + 1) * (i & 7) * Math.PI) / 16) * ((i & 7) === 0 ? Math.SQRT1_2 : 1) * 0.5);

const LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const CHROMA = [17, 18, 24, 47, 18, 21, 26, 66, 24, 26, 56, 99, 47, 66].concat(Array(50).fill(99));
const chromaAt = (i) => (i % 8 < 4 && i < 32 ? [17, 18, 24, 47, 18, 21, 26, 66, 24, 26, 56, 99, 47, 66, 99, 99][(i >> 3) * 4 + (i % 8)] : 99);

/** Baseline JPEG with Huffman tables made for this picture. small: colour at half the size. */
export function writeJpeg({ w, h, data }, quality = 80, small = true) {
  const f = quality < 50 ? 5000 / quality : 200 - quality * 2;
  const q = [LUMA, CHROMA.map((_, i) => chromaAt(i))].map((t) => t.map((v) => Math.min(255, Math.max(1, Math.floor((v * f + 50) / 100)))));
  const s = small ? 2 : 1;
  const cols = Math.ceil(w / 8 / s);
  const rows = Math.ceil(h / 8 / s);
  const plane = (k, size) => {
    const W = cols * 8 * (s / size);
    const H = rows * 8 * (s / size);
    const p = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let sum = 0;
        for (let v = 0; v < size; v++) {
          for (let u = 0; u < size; u++) {
            const o = (Math.min(h - 1, y * size + v) * w + Math.min(w - 1, x * size + u)) * 4;
            const [r, g, b] = [data[o], data[o + 1], data[o + 2]];
            sum += k === 0 ? 0.299 * r + 0.587 * g + 0.114 * b - 128 : k === 1 ? -0.168736 * r - 0.331264 * g + 0.5 * b : 0.5 * r - 0.418688 * g - 0.081312 * b;
          }
        }
        p[y * W + x] = sum / size / size;
      }
    }
    return { p, W, n: s / size, k };
  };
  const planes = [plane(0, 1), plane(1, s), plane(2, s)];
  const words = []; // [table, symbol, bits, how many]
  const dc = [0, 0, 0];
  const tmp = new Float32Array(64);
  const co = new Int32Array(64);
  const size = (v) => 32 - Math.clz32(Math.abs(v));
  const code = (v, n) => (v < 0 ? v + (1 << n) - 1 : v);
  for (let i = 0; i < cols * rows; i++) {
    for (const { p, W, n, k } of planes) {
      for (let b = 0; b < n * n; b++) {
        const ox = ((i % cols) * n + (b % n)) * 8;
        const oy = (((i / cols) | 0) * n + ((b / n) | 0)) * 8;
        for (let y = 0; y < 8; y++) {
          for (let u = 0; u < 8; u++) {
            let sum = 0;
            for (let x = 0; x < 8; x++) sum += p[(oy + y) * W + ox + x] * COS[x * 8 + u];
            tmp[y * 8 + u] = sum;
          }
        }
        const t = q[k ? 1 : 0];
        for (let u = 0; u < 8; u++) {
          for (let v = 0; v < 8; v++) {
            let sum = 0;
            for (let y = 0; y < 8; y++) sum += tmp[y * 8 + u] * COS[y * 8 + v];
            co[v * 8 + u] = Math.round(sum / t[v * 8 + u]);
          }
        }
        const c = k ? 1 : 0;
        const d = co[0] - dc[k];
        dc[k] = co[0];
        words.push([c, size(d), code(d, size(d)), size(d)]);
        let zeros = 0;
        for (let z = 1; z < 64; z++) {
          const v = co[ZIG[z]];
          if (!v) { zeros++; continue; }
          for (; zeros > 15; zeros -= 16) words.push([2 + c, 240, 0, 0]);
          words.push([2 + c, (zeros << 4) | size(v), code(v, size(v)), size(v)]);
          zeros = 0;
        }
        if (zeros) words.push([2 + c, 0, 0, 0]);
      }
    }
  }
  const out = [0xff, 0xd8];
  const mark = (m, body) => out.push(0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255, ...body);
  mark(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  q.forEach((t, i) => mark(0xdb, [i, ...ZIG.map((z) => t[z])]));
  mark(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, s * 17, 0, 2, 17, 1, 3, 17, 1]);
  const books = [0, 1, 2, 3].map((t) => {
    const many = new Float64Array(257);
    for (const x of words) if (x[0] === t) many[x[1]]++;
    const { counts, order } = huffman(many);
    mark(0xc4, [[0, 1, 16, 17][t], ...counts, ...order]);
    const book = [];
    let c = 0;
    let k = 0;
    counts.forEach((n, i) => {
      for (let j = 0; j < n; j++) book[order[k++]] = [c++, i + 1];
      c <<= 1;
    });
    return book;
  });
  mark(0xda, [3, 1, 0, 2, 17, 3, 17, 0, 63, 0]);
  const body = Buffer.alloc(words.length * 4 + 16);
  let n = 0;
  let acc = 0;
  let have = 0;
  const put = (v, k) => {
    for (let i = k - 1; i >= 0; i--) {
      acc = (acc << 1) | ((v >> i) & 1);
      if (++have === 8) {
        body[n++] = acc;
        if (acc === 255) body[n++] = 0;
        acc = have = 0;
      }
    }
  };
  for (const [t, sym, v, k] of words) {
    put(...books[t][sym]);
    put(v, k);
  }
  while (have) put(1, 1);
  return Buffer.concat([Buffer.from(out), body.subarray(0, n), Buffer.from([0xff, 0xd9])]);
}

/** Lengths of at most 16 bits, as the standard describes it (annex K.2). */
function huffman(many) {
  const f = Float64Array.from(many);
  f[256] = 1;
  const long = new Int32Array(257);
  const other = new Int32Array(257).fill(-1);
  for (;;) {
    let a = -1;
    let b = -1;
    for (let i = 0; i < 257; i++) if (f[i] && (a < 0 || f[i] <= f[a])) a = i;
    for (let i = 0; i < 257; i++) if (f[i] && i !== a && (b < 0 || f[i] <= f[b])) b = i;
    if (b < 0) break;
    f[a] += f[b];
    f[b] = 0;
    for (let i = a; ; i = other[i]) { long[i]++; if (other[i] < 0) { other[i] = b; break; } }
    for (let i = b; i >= 0; i = other[i]) long[i]++;
  }
  const bits = new Int32Array(64);
  for (const l of long) if (l) bits[l]++;
  for (let i = 63; i > 16; i--) {
    while (bits[i] > 0) {
      let j = i - 2;
      while (!bits[j]) j--;
      bits[i] -= 2;
      bits[i - 1]++;
      bits[j + 1] += 2;
      bits[j]--;
    }
  }
  let i = 16;
  while (!bits[i]) i--;
  bits[i]--; // the code of ones alone stays free
  const order = Array.from({ length: 256 }, (_, s) => s).filter((s) => long[s]).sort((a, b) => long[a] - long[b] || a - b);
  return { counts: [...bits.slice(1, 17)], order };
}
