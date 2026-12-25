// Pictures without any dependency: reads PNG and JPEG (baseline and progressive), writes PNG and JPEG.
// A picture is { w, h, data } with four bytes a pixel. Only what the source files need: no 12 bit, no CMYK.
import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';

export const blank = (w, h, fill = [0, 0, 0, 0]) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i++) data[i] = fill[i & 3];
  return { w, h, data };
};

export function readImage(path) {
  const b = readFileSync(path);
  return b[0] === 0x89 ? readPng(b) : readJpeg(b);
}

/* ---------- PNG ---------- */

function readPng(b) {
  let at = 8;
  let head;
  let palette;
  let clear;
  const parts = [];
  while (at < b.length) {
    const n = b.readUInt32BE(at);
    const kind = b.toString('latin1', at + 4, at + 8);
    const d = b.subarray(at + 8, at + 8 + n);
    if (kind === 'IHDR') head = { w: d.readUInt32BE(0), h: d.readUInt32BE(4), depth: d[8], type: d[9], lace: d[12] };
    if (kind === 'PLTE') palette = d;
    if (kind === 'tRNS') clear = d;
    if (kind === 'IDAT') parts.push(d);
    at += n + 12;
  }
  const { w, h, depth, type } = head;
  if (head.lace || depth > 8) throw new Error('PNG kind not supported');
  const many = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const raw = inflateSync(Buffer.concat(parts));
  const line = Math.ceil((w * many * depth) / 8);
  const step = Math.max(1, (many * depth) >> 3);
  const out = blank(w, h);
  let before = new Uint8Array(line);
  for (let y = 0; y < h; y++) {
    const o = y * (line + 1);
    const how = raw[o];
    const row = raw.subarray(o + 1, o + 1 + line);
    for (let i = 0; i < line; i++) {
      const a = i >= step ? row[i - step] : 0;
      const u = before[i];
      const c = i >= step ? before[i - step] : 0;
      if (how === 1) row[i] += a;
      else if (how === 2) row[i] += u;
      else if (how === 3) row[i] += (a + u) >> 1;
      else if (how === 4) {
        const p = a + u - c;
        const [pa, pu, pc] = [Math.abs(p - a), Math.abs(p - u), Math.abs(p - c)];
        row[i] += pa <= pu && pa <= pc ? a : pu <= pc ? u : c;
      }
    }
    before = row;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const v = (k) => (depth === 8 ? row[x * many + k] : (row[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1));
      if (type === 3) {
        const c = v(0);
        for (let k = 0; k < 3; k++) out.data[p + k] = palette[c * 3 + k];
        out.data[p + 3] = clear && c < clear.length ? clear[c] : 255;
      } else if (many < 3) {
        out.data[p] = out.data[p + 1] = out.data[p + 2] = v(0) * (255 / ((1 << depth) - 1));
        out.data[p + 3] = many === 2 ? v(1) : 255;
      } else {
        for (let k = 0; k < 3; k++) out.data[p + k] = v(k);
        out.data[p + 3] = many === 4 ? v(3) : 255;
      }
    }
  }
  return out;
}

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

function readJpeg(b) {
  let at = 2;
  let head;
  let rest = 0;
  const quant = [];
  const trees = {};
  while (at < b.length) {
    if (b[at] !== 0xff) { at++; continue; }
    const mark = b[at + 1];
    if (mark === 0xff || mark === 0 || (mark >= 0xd0 && mark <= 0xd8)) { at += mark === 0xff ? 1 : 2; continue; }
    if (mark === 0xd9) break;
    const n = b.readUInt16BE(at + 2);
    let p = at + 4;
    const end = at + 2 + n;
    if (mark === 0xdb) {
      while (p < end) {
        const id = b[p++];
        const t = (quant[id & 15] = new Float32Array(64));
        for (let i = 0; i < 64; i++) t[ZIG[i]] = id >> 4 ? b.readUInt16BE((p += 2) - 2) : b[p++];
      }
    } else if (mark === 0xc4) {
      while (p < end) {
        const id = b[p++];
        const counts = b.subarray(p, p + 16);
        p += 16;
        // Codes up to 16 bits: a table by length, first code and first symbol.
        const t = { first: [], from: [], many: [...counts], sym: [] };
        let code = 0;
        for (let i = 0; i < 16; i++) {
          t.first.push(code);
          t.from.push(t.sym.length);
          for (let k = 0; k < counts[i]; k++) t.sym.push(b[p++]);
          code = (code + counts[i]) << 1;
        }
        trees[id] = t;
      }
    } else if (mark === 0xdd) rest = b.readUInt16BE(p);
    else if (mark >= 0xc0 && mark <= 0xc2) {
      head = { soft: mark === 0xc2, h: b.readUInt16BE(p + 1), w: b.readUInt16BE(p + 3), parts: [] };
      for (let i = 0; i < b[p + 5]; i++) head.parts.push({ id: b[p + 6 + i * 3], sx: b[p + 7 + i * 3] >> 4, sy: b[p + 7 + i * 3] & 15, q: b[p + 8 + i * 3], dc: 0 });
      head.mx = Math.max(...head.parts.map((c) => c.sx));
      head.my = Math.max(...head.parts.map((c) => c.sy));
      head.cols = Math.ceil(head.w / 8 / head.mx);
      head.rows = Math.ceil(head.h / 8 / head.my);
      for (const c of head.parts) {
        c.line = head.cols * c.sx;
        c.high = head.rows * c.sy;
        c.bw = Math.ceil((Math.ceil(head.w / 8) * c.sx) / head.mx);
        c.bh = Math.ceil((Math.ceil(head.h / 8) * c.sy) / head.my);
        c.coef = new Int16Array(c.line * c.high * 64);
      }
    } else if (mark === 0xda) {
      const parts = [];
      const many = b[p++];
      for (let i = 0; i < many; i++, p += 2) {
        const c = head.parts.find((q) => q.id === b[p]);
        c.td = trees[b[p + 1] >> 4];
        c.ta = trees[16 + (b[p + 1] & 15)];
        parts.push(c);
      }
      at = scan(b, end, head, parts, rest, b[p], b[p + 1], b[p + 2] >> 4, b[p + 2] & 15);
      continue;
    }
    at = end;
  }
  return pixels(head, quant);
}

function scan(b, at, head, parts, rest, from, to, high, low) {
  let bits = 0;
  let left = 0;
  let run = 0; // blocks still without anything (progressive)
  const bit = () => {
    if (!left) {
      bits = b[at];
      if (bits === 0xff) {
        if (b[at + 1]) return 0; // a marker: the rest is zeros
        at++;
      }
      at++;
      left = 8;
    }
    return (bits >> --left) & 1;
  };
  const read = (n) => {
    let v = 0;
    while (n--) v = v * 2 + bit();
    return v;
  };
  const signed = (n) => {
    const v = read(n);
    return n && v < 1 << (n - 1) ? v - (1 << n) + 1 : v;
  };
  const next = (t) => {
    let code = 0;
    for (let i = 0; i < 16; i++) {
      code = (code << 1) | bit();
      const k = code - t.first[i];
      if (k < t.many[i] && k >= 0) return t.sym[t.from[i] + k];
    }
    return 0;
  };
  const block = (c, o) => {
    const q = c.coef;
    if (!head.soft) {
      q[o] = c.dc += signed(next(c.td));
      for (let k = 1; k < 64; k++) {
        const s = next(c.ta);
        if (!(s & 15)) {
          if (s < 240) break;
          k += 15;
          continue;
        }
        k += s >> 4;
        q[o + ZIG[k]] = signed(s & 15);
      }
    } else if (!from) {
      if (!high) q[o] = (c.dc += signed(next(c.td))) * (1 << low);
      else if (bit()) q[o] |= 1 << low;
    } else if (!high) {
      if (run) return void run--;
      for (let k = from; k <= to; k++) {
        const s = next(c.ta);
        const r = s >> 4;
        if (!(s & 15)) {
          if (r < 15) {
            run = (1 << r) - 1 + read(r);
            break;
          }
          k += 15;
          continue;
        }
        k += r;
        q[o + ZIG[k]] = signed(s & 15) * (1 << low);
      }
    } else {
      const one = 1 << low;
      const mend = (i) => {
        if (bit() && !(q[i] & one)) q[i] += q[i] > 0 ? one : -one;
      };
      let k = from;
      if (!run) {
        for (; k <= to; k++) {
          const s = next(c.ta);
          let r = s >> 4;
          let v = 0;
          if (!(s & 15)) {
            if (r < 15) {
              run = (1 << r) + read(r);
              break;
            }
          } else v = bit() ? one : -one;
          for (; k <= to; k++) {
            const i = o + ZIG[k];
            if (q[i]) mend(i);
            else if (r-- === 0) {
              if (v) q[i] = v;
              break;
            }
          }
        }
      }
      if (run) {
        for (; k <= to; k++) if (q[o + ZIG[k]]) mend(o + ZIG[k]);
        run--;
      }
    }
  };
  const alone = parts.length === 1;
  const cols = alone ? parts[0].bw : head.cols;
  const total = cols * (alone ? parts[0].bh : head.rows);
  for (const c of parts) c.dc = 0;
  for (let i = 0; i < total; i++) {
    if (rest && i && i % rest === 0) {
      left = 0;
      while (!(b[at] === 0xff && b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7)) at++;
      at += 2;
      run = 0;
      for (const c of parts) c.dc = 0;
    }
    const x = i % cols;
    const y = (i / cols) | 0;
    if (alone) block(parts[0], (y * parts[0].line + x) * 64);
    else for (const c of parts) for (let v = 0; v < c.sy; v++) for (let u = 0; u < c.sx; u++) block(c, ((y * c.sy + v) * c.line + x * c.sx + u) * 64);
  }
  while (!(b[at] === 0xff && b[at + 1] && (b[at + 1] < 0xd0 || b[at + 1] > 0xd7))) at++;
  return at;
}

function pixels(head, quant) {
  const { w, h } = head;
  const tmp = new Float32Array(64);
  for (const c of head.parts) {
    c.px = new Uint8ClampedArray(c.line * c.high * 64);
    const t = quant[c.q];
    for (let n = 0; n < c.line * c.high; n++) {
      const o = n * 64;
      const ox = (n % c.line) * 8;
      const oy = ((n / c.line) | 0) * 8;
      for (let v = 0; v < 8; v++) {
        for (let x = 0; x < 8; x++) {
          let s = 0;
          for (let u = 0; u < 8; u++) if (c.coef[o + v * 8 + u]) s += c.coef[o + v * 8 + u] * t[v * 8 + u] * COS[x * 8 + u];
          tmp[v * 8 + x] = s;
        }
      }
      for (let x = 0; x < 8; x++) {
        for (let y = 0; y < 8; y++) {
          let s = 128;
          for (let v = 0; v < 8; v++) s += tmp[v * 8 + x] * COS[y * 8 + v];
          c.px[(oy + y) * c.line * 8 + ox + x] = s;
        }
      }
    }
    c.coef = null;
  }
  const out = blank(w, h, [0, 0, 0, 255]);
  const [Y, B, R] = head.parts;
  const get = (c, x, y) => c.px[((y * c.sy) / head.my | 0) * c.line * 8 + ((x * c.sx) / head.mx | 0)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const l = get(Y, x, y);
      const cb = B ? get(B, x, y) - 128 : 0;
      const cr = R ? get(R, x, y) - 128 : 0;
      out.data[o] = l + 1.402 * cr;
      out.data[o + 1] = l - 0.344136 * cb - 0.714136 * cr;
      out.data[o + 2] = l + 1.772 * cb;
    }
  }
  return out;
}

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

/** Shrinks by whole pixels averaged, to at most `max` wide. */
export function halve(img, max) {
  while (img.w > max) {
    const w = img.w >> 1;
    const h = img.h >> 1;
    const out = blank(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let alpha = 0;
        for (let k = 3; k >= 0; k--) {
          let s = 0;
          for (const o of [0, 1, img.w, img.w + 1]) {
            const i = ((y * 2) * img.w + x * 2 + o) * 4;
            s += img.data[i + k] * (k < 3 && alpha ? img.data[i + 3] : 1);
          }
          if (k === 3) alpha = s;
          out.data[(y * w + x) * 4 + k] = k < 3 && alpha ? s / alpha : s / 4;
        }
      }
    }
    img = { w, h, data: out.data };
  }
  return img;
}
