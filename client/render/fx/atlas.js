// The pictures the effects in the air use, drawn once at the start: nothing is loaded from files, nothing has an outline.
//
//   painted   ordinary pictures with their own colours: sparks, muzzle flashes, a feather
//   depth     red = how deep a pixel lies inside the shape, green = how much light it gets, blue = when it burns
//             away. The shader makes soft smoke, dust and fire out of these three.
// Marks on the ground and on walls have a sheet of their own: ../blood/sheet.js.
import { seeded } from '../kit.js';

export const SIZE = 1024;
const GAP = 8; // keeps neighbours from bleeding into each other in the small mipmaps
const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------
// Light

/** White hot in front, nothing behind: sparks, tracers. */
function streak(c, w, h) {
  const img = c.createLinearGradient(0, 0, w, 0);
  img.addColorStop(0, 'rgba(255,255,255,0)');
  img.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  img.addColorStop(0.92, 'rgba(255,255,255,1)');
  img.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = img;
  // Several thinner and thinner strokes on top of each other are soft at the sides.
  for (const k of [0.9, 0.6, 0.32]) {
    c.globalAlpha = 0.45;
    c.beginPath();
    c.ellipse(w * 0.62, h / 2, w * 0.38, (h / 2) * k, 0, 0, TAU);
    c.moveTo(0, h / 2);
    c.lineTo(w * 0.62, h / 2 - (h / 2) * k);
    c.lineTo(w * 0.62, h / 2 + (h / 2) * k);
    c.fill();
  }
}

/** `stops` = [[place, opacity], ...] from the middle outwards. */
const halo = (stops) => (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};
const glow = halo([[0, 1], [0.16, 0.6], [0.4, 0.17], [0.7, 0.04], [1, 0]]);
const speck = halo([[0, 1], [0.2, 0.9], [0.45, 0.2], [1, 0]]);

/** Light caught by an edge: a small bright point with a short smear along the blade, never a star. */
function glint(c, w, h) {
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(1, 0.5);
  c.translate(-w / 2, -h / 2);
  halo([[0, 0.9], [0.07, 0.55], [0.2, 0.12], [0.55, 0.02], [1, 0]])(c, w, h);
  c.restore();
}

/** Burning gas leaving a barrel on the left: white at the muzzle, orange further out, torn at the edges. */
const muzzle = (seed, wide) => (c, w, h) => {
  const rnd = seeded(seed);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const t = rnd() ** 1.3;
    const a = (rnd() - 0.5) * wide * (0.4 + t);
    const x = w * (0.1 + 0.72 * t * Math.cos(a));
    const r = h * (0.07 + 0.13 * Math.sin(Math.PI * (0.15 + 0.8 * t)) * (0.6 + rnd() * 0.6));
    const y = h / 2 + Math.max(-1, Math.min(1, (w * 0.6 * t * Math.sin(a)) / (h / 2 - r))) * (h / 2 - r);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,${Math.round(214 - 110 * t)},${Math.round(130 - 110 * t)},${0.34 * (1 - t * 0.6)})`);
    g.addColorStop(1, 'rgba(255,90,20,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const g = c.createRadialGradient(w * 0.17, h / 2, 0, w * 0.17, h / 2, w * 0.165);
  g.addColorStop(0, 'rgba(255,250,232,1)');
  g.addColorStop(0.35, 'rgba(255,232,170,0.7)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};

// ------------------------------------------------------------------------------------------------
// Things

function feather(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#6f7785');
  g.addColorStop(0.35, '#a9afba');
  g.addColorStop(1, '#d6d9de');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(w * 0.5, h * 0.03);
  c.bezierCurveTo(w * 1.02, h * 0.2, w * 0.98, h * 0.62, w * 0.56, h * 0.82);
  c.lineTo(w * 0.62, h * 0.66);
  c.lineTo(w * 0.42, h * 0.8);
  c.bezierCurveTo(w * -0.04, h * 0.6, w * 0.04, h * 0.2, w * 0.5, h * 0.03);
  c.fill();
  c.strokeStyle = 'rgba(60,64,74,0.35)';
  c.lineWidth = 0.7;
  c.beginPath();
  for (let y = 0.16; y < 0.72; y += 0.045) {
    c.moveTo(w * 0.5, h * (y + 0.07));
    c.lineTo(w * 0.12, h * y);
    c.moveTo(w * 0.5, h * (y + 0.07));
    c.lineTo(w * 0.88, h * y);
  }
  c.stroke();
  c.strokeStyle = '#efe9dc';
  c.lineWidth = w * 0.05;
  c.beginPath();
  c.moveTo(w * 0.5, h * 0.08);
  c.lineTo(w * 0.47, h * 0.97);
  c.stroke();
}

/** A crossbow bolt flying to the right, the one of drawBolt in weapons.js: steel point, yellow shaft, pink vanes. */
function quarrel(c, w, h) {
  const m = h * 0.5;
  const shape = (points, color) => {
    c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * w, m + y * h));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  shape([[0.04, -0.07], [0.84, -0.07], [0.84, 0.07], [0.04, 0.07]], '#ffd21f');
  shape([[0.04, 0.03], [0.84, 0.03], [0.84, 0.07], [0.04, 0.07]], '#c99a12');
  shape([[0.82, -0.14], [0.97, 0], [0.82, 0.14]], '#aab2bb');
  shape([[0.05, -0.32], [0.2, -0.32], [0.28, -0.06], [0.08, -0.06]], '#ff4f9a');
  shape([[0.05, 0.32], [0.2, 0.32], [0.28, 0.06], [0.08, 0.06]], '#d33a7c');
}

/** A sheet of water thrown up: broad at the left, torn into drops at the right. */
const jet = (seed) => (c, w, h) => {
  const rnd = seeded(seed);
  for (let i = 0; i < 190; i++) {
    const t = rnd() ** 0.8;
    const y = h * (0.5 + (rnd() - 0.5) * (0.8 - 0.5 * t));
    const r = h * (0.02 + 0.11 * (1 - t) * rnd());
    c.fillStyle = `rgba(${205 + Math.round(rnd() * 40)},${218 + Math.round(rnd() * 30)},${226 + Math.round(rnd() * 28)},${0.2 + 0.4 * rnd()})`;
    c.beginPath();
    c.ellipse(w * (0.05 + t * 0.9), y, r * (1.5 + 2 * rnd()), r, 0, 0, TAU);
    c.fill();
  }
};

// ------------------------------------------------------------------------------------------------
// Depth pictures. Every pixel answers three questions, in F: how deep it lies inside the shape, how much light it gets, and
// when it burns away (0 = first, 1 = last).

const F = [0, 0, 0];

/** A picture worked out pixel by pixel: `at(x, y)` fills F. */
function field(at) {
  return (c, w, h, X, Y, k) => {
    const W = Math.round(w * k);
    const H = Math.round(h * k);
    const img = c.createImageData(W, H);
    for (let j = 0, o = 0; j < H; j++) {
      for (let i = 0; i < W; i++, o += 4) {
        at((i + 0.5) / k, (j + 0.5) / k);
        img.data[o] = F[0] * 255;
        img.data[o + 1] = F[1] * 255;
        img.data[o + 2] = F[2] * 255;
        img.data[o + 3] = 255;
      }
    }
    c.putImageData(img, X * k, Y * k);
  };
}

const fade = (t) => t * t * (3 - 2 * t);
/** Smooth noise out of a table of its own. */
function cloth(rnd) {
  const table = Float32Array.from({ length: 1024 }, rnd);
  const at = (i, j) => table[((i & 31) * 32 + (j & 31)) & 1023];
  const one = (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = fade(x - i);
    const v = fade(y - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  return (x, y) => one(x, y) * 0.52 + one(x * 2.1 + 5, y * 2.1) * 0.27 + one(x * 4.3, y * 4.3 + 9) * 0.14 + one(x * 8.7, y * 8.7) * 0.07;
}

/** A small cloud of dust or smoke: billows, denser in the middle, lit from above. */
function puff(seed) {
  const n = cloth(seeded(seed));
  return field((x, y) => {
    const u = x / 64 - 1;
    const v = y / 64 - 1;
    const bend = n(x * 0.03 + 3, y * 0.03) - 0.5;
    const d = Math.sqrt(u * u + v * v);
    const thick = n(x * 0.055 + bend * 2, y * 0.055 - bend);
    const above = n(x * 0.055 + bend * 2, (y - 7) * 0.055 - bend);
    F[0] = Math.max(0, Math.min(1, (1 - d) * 1.5 + (thick - 0.5) * 1.5 * Math.min(1, (1 - d) * 3)));
    F[1] = Math.max(0, Math.min(1, 0.55 + (thick - above) * 2.6 - v * 0.25));
    F[2] = Math.max(0, Math.min(1, thick * 1.3 - 0.1 + (1 - d) * 0.25));
  });
}

/** Drops thrown to the right: only for what is not blood, which has drops of its own. */
function splash(seed) {
  const rnd = seeded(seed);
  const beads = Array.from({ length: 34 }, () => {
    const t = rnd() ** 0.8;
    return [16 + t * 160, 64 + (rnd() - 0.5) * (20 + 80 * t), (2.2 + 7 * rnd() * rnd()) * (1.15 - 0.6 * t)];
  });
  return field((x, y) => {
    let inside = 0;
    for (const [bx, by, r] of beads) inside = Math.max(inside, 1 - Math.sqrt(((x - bx) / 1.7) ** 2 + (y - by) ** 2) / r);
    F[0] = inside;
    F[1] = 0.55 + inside * 0.3;
    F[2] = 0.1 + (0.9 * x) / 192;
  });
}

// ------------------------------------------------------------------------------------------------
// Laying the pictures out

const list = {
  puffA: [128, 128, puff(3), 1],
  puffB: [128, 128, puff(12), 1],
  puffC: [128, 128, puff(29), 1],
  puffD: [128, 128, puff(41), 1],
  splashA: [192, 128, splash(5), 1],
  splashB: [192, 128, splash(23), 1],
  muzzleA: [176, 112, muzzle(4, 0.7)],
  muzzleB: [192, 176, muzzle(9, 1.5)],
  glint: [128, 128, glint],
  streak: [128, 24, streak],
  glow: [64, 64, glow],
  speck: [32, 32, speck],
  feather: [48, 112, feather],
  quarrel: [176, 40, quarrel],
  jet: [176, 72, jet(6)],
};

/** Shelf packing, tallest first, each picture on the first shelf with room. Returns {name: index} and the rectangles. */
function layOut() {
  const index = {};
  const cells = [];
  const shelves = [];
  let bottom = 0;
  for (const [name, [w, h, paint, isDepth]] of Object.entries(list).sort((a, b) => b[1][1] - a[1][1])) {
    let shelf = shelves.find((s) => s.x + w + GAP * 2 <= SIZE && h <= s.h);
    if (!shelf) {
      shelf = { x: 0, y: bottom, h };
      bottom += h + GAP * 2;
      shelves.push(shelf);
    }
    index[name] = cells.length;
    cells.push({ name, x: shelf.x + GAP, y: shelf.y + GAP, w, h, paint, isDepth: !!isDepth });
    shelf.x += w + GAP * 2;
  }
  return { index, cells, high: 2 ** Math.ceil(Math.log2(bottom)) };
}

const { index, cells, high } = layOut();

/** Picture numbers by name. */
export const SPRITE = index;
/** Width over height of every picture. */
export const SPRITE_SHAPE = cells.map((c) => c.w / c.h);
export const IS_DEPTH = cells.map((c) => c.isDepth);

/** Corners of every picture as [u0, v0, u1, v1], ready for a uniform array. */
export const SPRITE_UV = new Float32Array(cells.length * 4);
cells.forEach((c, i) => SPRITE_UV.set([c.x / SIZE, 1 - (c.y + c.h) / high, (c.x + c.w) / SIZE, 1 - c.y / high], i * 4));

/** Draws the whole sheet at `k` times full size. */
export function paintSprites(k) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(SIZE * k);
  canvas.height = Math.round(high * k);
  const c = canvas.getContext('2d');
  for (const cell of cells) {
    if (cell.isDepth) {
      // Black all round, or the gap would be read as solid.
      c.fillStyle = '#000';
      c.fillRect((cell.x - GAP) * k, (cell.y - GAP) * k, (cell.w + GAP * 2) * k, (cell.h + GAP * 2) * k);
      cell.paint(c, cell.w, cell.h, cell.x, cell.y, k);
      continue;
    }
    c.save();
    c.scale(k, k);
    c.translate(cell.x, cell.y);
    c.beginPath();
    c.rect(-1, -1, cell.w + 2, cell.h + 2);
    c.clip();
    cell.paint(c, cell.w, cell.h);
    c.restore();
  }
  return canvas;
}
