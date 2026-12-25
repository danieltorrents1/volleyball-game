// The one picture all of the anatomy shares: sixteen small tiles, one for each kind of tissue. The same file goes to
// Roblox as the ColorMap of a SurfaceAppearance, so nothing here depends on a shader.
import { deflateSync } from 'node:zlib';

const TILE = 64;
const SIDE = 4;
export const SIZE = TILE * SIDE;

/** name: [colour, second colour, pattern, how far the pattern goes]. fibres run along v. */
const TISSUE = {
  bone: ['#e3d6b8', '#b9a47c', 'grain', 0.45],
  tooth: ['#f4efe2', '#dccfae', 'grain', 0.3],
  gristle: ['#cfd3c4', '#9db0a8', 'rings', 0.7],
  tendon: ['#ece6d6', '#bdb19a', 'fibres', 0.8],
  muscle: ['#9c2f2a', '#5d1413', 'fibres', 0.9],
  sinewy: ['#a63a32', '#d9c4b0', 'ends', 0.9],
  artery: ['#c4161a', '#7c0a0e', 'grain', 0.4],
  vein: ['#3b4a86', '#232a55', 'grain', 0.4],
  lung: ['#c98a86', '#7d5358', 'cells', 0.75],
  liver: ['#6d2a20', '#4a1812', 'grain', 0.5],
  heart: ['#a02a28', '#d9a873', 'marble', 0.6],
  gut: ['#d6978a', '#a9584f', 'veined', 0.6],
  colon: ['#b98a78', '#7c4a41', 'veined', 0.6],
  brain: ['#d9b3a6', '#96645c', 'folds', 0.85],
  spleen: ['#7a2430', '#47121b', 'grain', 0.5],
  skin: ['#c99a7c', '#b98468', 'grain', 0.25],
};
/** Tissues that share a tile with something close enough. */
const SAME = { eye: 'tooth', gall: 'gristle', pancreas: 'gut' };
export const TILES = Object.keys(TISSUE);

/** Corner and width of a tile in UV, a few pixels in from its edge so that neighbours never bleed in. */
export function tileOf(name) {
  const i = TILES.indexOf(SAME[name] ?? name);
  if (i < 0) throw new Error(`no tile for ${name}`);
  const rim = 4;
  return { u: ((i % SIDE) * TILE + rim) / SIZE, v: (Math.floor(i / SIDE) * TILE + rim) / SIZE, w: (TILE - rim * 2) / SIZE };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The same "random" number for the same place, every time the file is built. */
const hash = (x, y, s) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const noise = (x, y, s) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  const row = (k) => hash(i, k, s) * (1 - f) + hash(i + 1, k, s) * f;
  return row(j) * (1 - g) + row(j + 1) * g;
};
const cloud = (x, y, s) => noise(x, y, s) * 0.5 + noise(x * 2.1, y * 2.1, s + 1) * 0.3 + noise(x * 4.3, y * 4.3, s + 2) * 0.2;

const PATTERN = {
  grain: (u, v, s) => cloud(u * 5, v * 5, s) ** 1.5,
  fibres: (u, v, s) => 0.65 * noise(u * 30 + noise(u * 3, v * 3, s) * 2, v * 2.5, s) ** 1.4 + 0.35 * cloud(u * 4, v * 3, s + 9),
  // A muscle that turns into its tendon at both ends.
  ends: (u, v, s) => Math.min(1, Math.max(0, Math.abs(v - 0.5) * 5.5 - 1.9 + noise(u * 22, 3, s) * 0.9)) * 0.85 + 0.15 * noise(u * 30, v * 3, s),
  rings: (u, v, s) => (0.5 + 0.5 * Math.sin(v * 70)) * 0.7 + cloud(u * 5, v * 5, s) * 0.3,
  cells: (u, v, s) => (noise(u * 14, v * 14, s) > 0.62 ? 0.75 : 0.1) * 0.6 + cloud(u * 5, v * 5, s) * 0.5,
  marble: (u, v, s) => Math.max(0, cloud(u * 5, v * 5, s) - 0.5) * 3,
  veined: (u, v, s) => Math.max(0, 1 - Math.abs(cloud(u * 5, v * 5, s) - 0.5) * 16) * 0.8 + cloud(u * 4, v * 4, s + 5) * 0.35,
  folds: (u, v, s) => Math.max(0, 1 - Math.abs(Math.sin((cloud(u * 5, v * 5, s) + u * 0.4) * 22)) * 1.7),
};

/** The picture as RGB bytes, SIZE x SIZE. */
export function atlas() {
  const px = Buffer.alloc(SIZE * SIZE * 3);
  TILES.forEach((name, i) => {
    const [a, b, pattern, far] = TISSUE[name];
    const [p, q] = [rgb(a), rgb(b)];
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const t = Math.min(1, Math.max(0, PATTERN[pattern](x / TILE, y / TILE, i * 13))) * far;
        const o = ((Math.floor(i / SIDE) * TILE + y) * SIZE + (i % SIDE) * TILE + x) * 3;
        for (let k = 0; k < 3; k++) px[o + k] = Math.round((p[k] + (q[k] - p[k]) * t) / 3) * 3;
      }
    }
  });
  return px;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (b) => {
  let c = 0xffffffff;
  for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

export function png(px, w, h) {
  const rows = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    const at = y * (w * 3 + 1);
    rows[at] = 1; // every pixel as the difference from its neighbour: half the size
    for (let x = 0; x < w * 3; x++) rows[at + 1 + x] = px[y * w * 3 + x] - (x < 3 ? 0 : px[y * w * 3 + x - 3]);
  }
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length);
    b.write(type, 4, 'latin1');
    data.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
