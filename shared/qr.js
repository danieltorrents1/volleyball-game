// QR codes for the address that friends scan to join. Runs in Node and in browsers.
// Follows ISO/IEC 18004: byte mode, error correction level M, versions 1 to 10 (up to 213 bytes).

/** For each version: error correction bytes per block, then how many data bytes each block carries. */
const BLOCKS = [
  null,
  [10, [16]],
  [16, [28]],
  [26, [44]],
  [18, [32, 32]],
  [24, [43, 43]],
  [16, [27, 27, 27, 27]],
  [18, [31, 31, 31, 31]],
  [22, [38, 38, 39, 39]],
  [22, [36, 36, 36, 37, 37]],
  [26, [43, 43, 43, 43, 44]],
];
const MAX_VERSION = BLOCKS.length - 1;

/** Rows and columns that alignment patterns sit on, for each version. */
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

/** Which modules each mask flips. */
const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// Arithmetic in GF(256), which the error correction is made of.
const EXP = new Uint8Array(510);
const LOG = new Uint8Array(256);
for (let i = 0, v = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = v;
  LOG[v] = i;
  v = v & 128 ? (v << 1) ^ 0x11d : v << 1;
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

const sum = (list) => list.reduce((a, b) => a + b, 0);

/**
 * Encodes text as a QR code. get(x, y) is true for a dark module, with (0, 0) at the top left; anything outside is
 * light. The quiet zone is not included: whoever draws it must leave at least 2 light modules all round (4 is ideal).
 * Throws a RangeError when the text is longer than 213 bytes.
 */
export function encodeQR(text) {
  const bytes = new TextEncoder().encode(text);
  const version = smallestVersion(bytes.length);
  const size = 17 + version * 4;
  const code = { size, dark: new Uint8Array(size * size), fixed: new Uint8Array(size * size) };
  drawPatterns(code, version);
  drawData(code, withCorrection(toCodewords(bytes, version), version));

  let best = null;
  let lowest = Infinity;
  for (let mask = 0; mask < MASKS.length; mask++) {
    const dark = masked(code, mask);
    const score = penalty(dark, size);
    if (score < lowest) {
      lowest = score;
      best = dark;
    }
  }
  return { size, get: (x, y) => x >= 0 && y >= 0 && x < size && y < size && best[y * size + x] === 1 };
}

/** Bits taken by the mode and length in front of the text. */
const headerBits = (version) => (version < 10 ? 12 : 20);

function smallestVersion(length) {
  for (let v = 1; v <= MAX_VERSION; v++) {
    if (headerBits(v) + length * 8 <= sum(BLOCKS[v][1]) * 8) return v;
  }
  throw new RangeError(`Too long for a QR code: ${length} bytes`);
}

/** The text as data codewords: mode, length, bytes, end marker, then padding. */
function toCodewords(bytes, version) {
  const out = new Uint8Array(sum(BLOCKS[version][1]));
  let at = 0;
  const put = (value, bits) => {
    for (let i = bits - 1; i >= 0; i--, at++) out[at >> 3] |= ((value >> i) & 1) << (7 - (at & 7));
  };
  put(0b0100, 4);
  put(bytes.length, headerBits(version) - 4);
  for (const b of bytes) put(b, 8);
  // The end marker is four zero bits, or fewer if that fills the code; the rest of its byte is zero as well.
  const used = Math.min(out.length, Math.ceil((at + 4) / 8));
  for (let i = used; i < out.length; i++) out[i] = (i - used) % 2 ? 0x11 : 0xec;
  return out;
}

/** Splits the data into blocks, adds error correction to each and deals them out in turn, as the standard asks. */
function withCorrection(data, version) {
  const [ecSize, sizes] = BLOCKS[version];
  const generator = generatorOf(ecSize);
  const blocks = [];
  let at = 0;
  for (const n of sizes) {
    const part = data.subarray(at, at + n);
    blocks.push({ part, ec: remainder(part, generator) });
    at += n;
  }
  const out = [];
  for (let i = 0; i < Math.max(...sizes); i++) for (const b of blocks) if (i < b.part.length) out.push(b.part[i]);
  for (let i = 0; i < ecSize; i++) for (const b of blocks) out.push(b.ec[i]);
  return out;
}

/** Coefficients of (x - 1)(x - a)(x - a^2)..., highest power first, without the leading 1. */
function generatorOf(degree) {
  const g = new Uint8Array(degree);
  g[degree - 1] = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) g[j] = mul(g[j], EXP[i]) ^ (j + 1 < degree ? g[j + 1] : 0);
  }
  return g;
}

function remainder(data, generator) {
  const r = new Uint8Array(generator.length);
  for (const b of data) {
    const lead = b ^ r[0];
    r.copyWithin(0, 1);
    r[r.length - 1] = 0;
    for (let i = 0; i < r.length; i++) r[i] ^= mul(generator[i], lead);
  }
  return r;
}

/** Sets a module that belongs to the code itself: data and masks leave it alone. */
function setFixed(code, x, y, dark) {
  code.dark[y * code.size + x] = dark ? 1 : 0;
  code.fixed[y * code.size + x] = 1;
}

function drawPatterns(code, version) {
  const { size } = code;
  for (let i = 0; i < size; i++) {
    setFixed(code, 6, i, i % 2 === 0);
    setFixed(code, i, 6, i % 2 === 0);
  }
  // The three big squares, each with its light border.
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && y >= 0 && x < size && y < size) setFixed(code, x, y, ring !== 2 && ring !== 4);
      }
    }
  }
  const lines = ALIGN[version];
  const last = lines.length - 1;
  lines.forEach((cx, i) => {
    lines.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) setFixed(code, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    });
  });
  drawFormat(code, 0);
  if (version >= 7) drawVersion(code, version);
}

/** Error correction level M and the mask number, written twice. `target` lets each mask try its own copy. */
function drawFormat(code, mask, target = code.dark) {
  let rem = mask;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  const bits = ((mask << 10) | rem) ^ 0x5412;
  const { size, fixed } = code;
  const put = (x, y, dark) => {
    target[y * size + x] = dark;
    fixed[y * size + x] = 1;
  };
  for (let i = 0; i < 15; i++) {
    const dark = (bits >> i) & 1;
    // Down the right of the top left square, then leftwards underneath it, stepping over the timing lines.
    if (i < 8) put(8, i < 6 ? i : i + 1, dark);
    else put(i < 9 ? 7 : 14 - i, 8, dark);
    // The second copy is shared between the other two squares.
    if (i < 8) put(size - 1 - i, 8, dark);
    else put(8, size - 15 + i, dark);
  }
  put(8, size - 8, 1);
}

function drawVersion(code, version) {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const a = code.size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFixed(code, a, b, (bits >> i) & 1);
    setFixed(code, b, a, (bits >> i) & 1);
  }
}

/** Fills the free modules in pairs of columns, up and down in turn from the bottom right corner. */
function drawData(code, codewords) {
  const { size, dark, fixed } = code;
  let i = 0;
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let n = 0; n < size; n++) {
      const y = up ? size - 1 - n : n;
      for (let x = right; x > right - 2; x--) {
        const at = y * size + x;
        if (fixed[at]) continue;
        // A few modules are left over at the end in some versions: they stay light.
        if (i < codewords.length * 8) dark[at] = (codewords[i >> 3] >> (7 - (i & 7))) & 1;
        i++;
      }
    }
    up = !up;
  }
}

function masked(code, mask) {
  const { size, fixed } = code;
  const dark = code.dark.slice();
  const flips = MASKS[mask];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (!fixed[y * size + x] && flips(x, y)) dark[y * size + x] ^= 1;
  }
  drawFormat(code, mask, dark);
  return dark;
}

/** How hard the code would be to read, by the four rules of the standard. Lower is better. */
function penalty(dark, size) {
  let score = 0;
  let total = 0;
  for (let a = 0; a < size; a++) {
    score += linePenalty(dark, size, a * size, 1) + linePenalty(dark, size, a, size);
    for (let b = 0; b < size; b++) {
      const at = a * size + b;
      total += dark[at];
      // Rule 2: every 2 by 2 square of one colour.
      if (a && b && dark[at] === dark[at - 1] && dark[at] === dark[at - size] && dark[at] === dark[at - size - 1]) score += 3;
    }
  }
  // Rule 4: ten points for every full 5% away from an even mix.
  const cells = size * size;
  return score + Math.floor(Math.abs(total * 20 - cells * 10) / cells) * 10;
}

/** Rules 1 and 3 along one row or column. */
function linePenalty(dark, size, from, step) {
  let score = 0;
  let run = 0;
  let colour = -1;
  let recent = 0;
  // Four light modules beyond the end stand for the quiet zone, which counts as light for rule 3.
  for (let i = 0; i < size + 4; i++) {
    const d = i < size ? dark[from + i * step] : 0;
    if (i < size) {
      // Rule 1: five or more in a row of one colour.
      run = d === colour ? run + 1 : 1;
      colour = d;
      if (run === 5) score += 3;
      else if (run > 5) score++;
    }
    // Rule 3: anything that looks like a slice of a big square, with four light modules on either side of it.
    recent = ((recent << 1) | d) & 0xfff;
    if (recent === 0b010111010000 || recent === 0b000010111010) score += 40;
  }
  return score;
}

/**
 * The code as text for a terminal, two modules to a character. The colours are spelt out, black on white, so that it
 * scans whether the terminal itself is light or dark.
 */
export function qrToTerminal(qr) {
  const quiet = 2;
  const ink = '\x1b[30;107m';
  const lines = [];
  for (let y = -quiet; y < qr.size + quiet; y += 2) {
    let line = '';
    for (let x = -quiet; x < qr.size + quiet; x++) line += ' ▀▄█'[(qr.get(x, y) ? 1 : 0) + (qr.get(x, y + 1) ? 2 : 0)];
    lines.push(`${ink}${line}\x1b[0m`);
  }
  return lines.join('\n');
}
