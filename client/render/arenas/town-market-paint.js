// Everything that is painted in the Old Stables: signs over the stalls, and goods that are better painted than built. For the
// atlas in town-homes-paint.js.
import { seeded } from '../kit.js';
import { INK, ROUND, TAU, WHITE, age, disc, fade, glowing, line, oval, poly, rect, round, shape, solid, specks, words, worn } from './town-homes-brush.js';

/** A signboard over a stall: painted by hand, lit by a string of bulbs. */
const board = (paint, ink, name, sub, deco = null, side = INK) => (c, w, h) => {
  solid(c, 0, 0, w, h, paint, 0.22);
  rect(c, 2.4, 2.4, w - 4.8, h - 4.8, null, 1.4, ink);
  const room = w * (deco ? 0.58 : 0.86);
  words(c, name, w / 2, h * 0.4, room, h * 0.4, ink, { block: 1.6, side });
  words(c, sub, w / 2, h * 0.78, room, h * 0.15, ink);
  if (deco) for (const s of [0, 1]) {
    c.save();
    c.translate(s ? w - h * 0.46 : h * 0.46, h * 0.5);
    c.scale((s ? -1 : 1) * (h / 40), h / 40);
    deco(c);
    c.restore();
  }
  age(c, w, h, 0.7, name.length);
};

const glassOfTea = (c) => {
  poly(c, [[-7, -9], [7, -9], [5, 11], [-5, 11]], '#c8743a');
  rect(c, -7, -12, 14, 4, '#f4e8d0');
  for (const x of [-3, 3]) shape(c, null, () => {
    c.moveTo(x, -14);
    c.quadraticCurveTo(x + 4, -17, x, -20);
  }, 1.4, '#f4e8d0');
};
const pear = (c) => {
  disc(c, 0, 4, 9, '#f0b32c');
  disc(c, 0, -5, 6, '#f0b32c');
  line(c, [[0, -10], [2, -15]], 1.8, '#4a3020');
  oval(c, 6, -14, 5, 2.4, '#5a8a3a', 0, INK, -0.4);
};
const record = (c) => {
  disc(c, 0, 0, 14, '#101014');
  for (const r of [11, 8.6]) disc(c, 0, 0, r, null, 0.6, '#3a3a42');
  disc(c, 0, 0, 5, '#e0567a');
  disc(c, 0, 0, 1.2, WHITE);
};
const shoe = (c) => {
  shape(c, WHITE, () => {
    c.moveTo(-13, -7);
    c.lineTo(-3, -9);
    c.quadraticCurveTo(1, 0, 11, 2);
    c.quadraticCurveTo(15, 4, 14, 8);
    c.lineTo(-13, 8);
    c.closePath();
  });
  rect(c, -13, 7, 27, 3, '#e0567a');
};
const bally = (c) => {
  round(c, -10, -13, 20, 26, 9, '#15131d');
  round(c, -7, -5, 14, 6, 3, '#c89a78');
  for (const x of [-3, 3]) disc(c, x, -2, 1.2, '#15131d');
};
const leaf = (c) => {
  for (let i = 0; i < 5; i++) oval(c, Math.cos(i * 1.1 - 2.6) * 8, Math.sin(i * 1.1 - 2.6) * 8, 7, 3, i % 2 ? '#6fae52' : '#4f8a3e', 0, INK, i * 1.1 - 2.6);
  poly(c, [[-6, 3], [6, 3], [4, 13], [-4, 13]], '#c4602c');
};
const star = (c) => poly(c, [...Array(10)].map((_, i) => [Math.sin((i / 10) * TAU) * (i % 2 ? 6 : 14), -Math.cos((i / 10) * TAU) * (i % 2 ? 6 : 14)]), '#f0b32c');
const phone = (c) => {
  round(c, -7, -13, 14, 26, 3, '#15131d');
  rect(c, -5, -10, 10, 19, '#7ac8e8');
  line(c, [[-5, -6], [0, -1], [-2, 4], [4, 9]], 1.2, WHITE);
};

const BOARDS = {
  chai: board('#8a2f22', '#ffe2a0', 'CHAI', 'sorts most things out', glassOfTea),
  phones: board('#1f5a86', '#eaf6ff', 'SCREENS', 'fixed twice, dropped once', phone),
  rugs: board('#6a2a4a', '#f4d8a0', 'MAGIC CARPETS', 'flying not included', star),
  fruit: board('#2f6a3a', '#fff0c0', 'POUND A BOWL', 'no squeezing, no arguing', pear),
  caps: board('#e8c22e', '#15131d', 'BALLY GOOD', 'nobody will know it is you, Dave', bally, '#b08a10'),
  vinyl: board('#26222e', '#ff8ab0', 'SIDE B', 'the good side', record, '#0a080e'),
  trainers: board('#e0567a', '#ffffff', 'LACE UP', 'worn once, by an angel', shoe, '#7a1f38'),
  jackets: board('#2f4f9a', '#ffd84a', '2004 CALLED', 'it wants this back, tough', star, '#12224a'),
  plants: board('#e8e0c8', '#2f5a34', 'PLANT PARENTS', 'they need less than you think', leaf, '#a8b890'),
};

/** The name of the market, cut out of iron and painted, over the gate. Holes round the letters: see through. */
function arch(c, w, h) {
  round(c, 1, 1, w - 2, h - 2, 6, '#1d2a30');
  round(c, 4, 4, w - 8, h - 8, 4, null, 2, '#c8a24a');
  words(c, 'OLD STABLES MARKET', w / 2, h * 0.5, w * 0.8, h * 0.44, '#f0d48a', { block: 2.4, side: '#0c1216' });
  for (const s of [0, 1]) {
    const x = s ? w * 0.955 : w * 0.045;
    for (let i = 0; i < 6; i++) disc(c, x + Math.cos((i / 6) * TAU) * 5, h / 2 + Math.sin((i / 6) * TAU) * 5, 2.8, '#c8a24a');
    disc(c, x, h / 2, 3, '#1d2a30');
  }
  age(c, w, h, 0.8, 3);
}

/** Phone cases on a board, in every colour nobody needs. */
function cases(c, w, h) {
  solid(c, 0, 0, w, h, '#20242c', 0.3);
  const rnd = seeded(17);
  const [nx, ny] = [16, 3];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [x, y] = [(i + 0.5) * (w / nx), (j + 0.5) * (h / ny)];
    const color = ['#e0567a', '#3fb0a4', '#f0b32c', '#7a6ac8', '#e8e4da', '#d8433a', '#4a8ad0', '#26262c', '#8ac04a'][Math.floor(rnd() * 9)];
    const [pw, ph] = [w / nx - 3, h / ny - 4];
    round(c, x - pw / 2, y - ph / 2, pw, ph, 2.2, color);
    round(c, x - pw / 2 + 1.2, y - ph / 2 + 1.2, pw * 0.36, ph * 0.26, 1.2, 'rgba(10,10,14,0.6)');
    const kind = Math.floor(rnd() * 5);
    if (kind === 0) for (let k = 0; k < 4; k++) rect(c, x - pw / 2, y - ph * 0.1 + k * 3, pw, 1.2, 'rgba(255,255,255,0.5)');
    else if (kind === 1) disc(c, x, y + ph * 0.14, pw * 0.26, 'rgba(255,255,255,0.7)');
    else if (kind === 2) for (let k = 0; k < 7; k++) disc(c, x + (rnd() - 0.5) * pw * 0.7, y + (rnd() - 0.2) * ph * 0.6, 0.9, 'rgba(255,255,255,0.8)');
    else if (kind === 3) poly(c, [[x, y - 1], [x + 3, y + 4], [x, y + 9], [x - 3, y + 4]], 'rgba(20,20,26,0.55)');
  }
  rect(c, 0, 0, w, h, fade(c, 0, 0, w, h, 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.12)'));
}

/** Record sleeves of bands that never were. */
const SLEEVES = [
  (c, w) => {
    rect(c, 0, 0, w, w, '#f0b32c');
    disc(c, w / 2, w * 0.56, w * 0.3, '#d8433a');
    words(c, 'DELAYS', w / 2, w * 0.16, w * 0.8, 5, INK);
  },
  (c, w) => {
    rect(c, 0, 0, w, w, '#1f3f58');
    for (let i = 0; i < 6; i++) line(c, [[0, w * (0.4 + i * 0.1)], [w * 0.5, w * (0.3 + i * 0.12)], [w, w * (0.44 + i * 0.1)]], 1.4, '#7cd0c4');
    words(c, 'WET TOWEL', w / 2, w * 0.16, w * 0.84, 4.4, WHITE);
  },
  (c, w) => {
    rect(c, 0, 0, w, w, '#e8e0cc');
    oval(c, w / 2, w * 0.56, w * 0.24, w * 0.3, '#15131d');
    words(c, 'NAN', w / 2, w * 0.14, w * 0.5, 5, '#d8433a');
    for (const s of [-1, 1]) disc(c, w / 2 + s * 3.6, w * 0.5, 2.4, '#e8e0cc');
  },
  (c, w) => {
    rect(c, 0, 0, w, w, '#7a3a8a');
    poly(c, [[w / 2, 6], [w - 4, w - 5], [4, w - 5]], '#f08ab0');
    words(c, 'BIN DAY', w / 2, w * 0.78, w * 0.6, 4.6, INK);
  },
  (c, w) => {
    rect(c, 0, 0, w, w, '#2f7a4a');
    for (let i = 0; i < 4; i++) disc(c, w / 2, w / 2, w * (0.44 - i * 0.11), i % 2 ? '#f0d48a' : '#c8402c');
  },
  (c, w) => {
    rect(c, 0, 0, w, w, '#15131d');
    words(c, 'LOUD', w / 2, w * 0.34, w * 0.86, 8, '#ff5a3a');
    words(c, 'NEIGHBOUR', w / 2, w * 0.64, w * 0.86, 5, WHITE);
  },
];

/** Rugs with borders, each woven differently. */
const RUGS = [['#8a2a26', '#e8c88a', '#22304a'], ['#22466a', '#e8dcc0', '#a8342a'], ['#2f5a44', '#e8c04a', '#6a1f2a']];
const rug = ([field, light, dark], seed) => (c, w, h) => {
  rect(c, 0, 0, w, h, light);
  rect(c, 3, 3, w - 6, h - 6, dark);
  rect(c, 8, 8, w - 16, h - 16, field);
  const n = Math.round(w / 9);
  for (let i = 0; i < n; i++) for (const y of [5.5, h - 5.5]) poly(c, [[(i + 0.5) * (w / n), y - 2], [(i + 0.5) * (w / n) + 2.6, y], [(i + 0.5) * (w / n), y + 2], [(i + 0.5) * (w / n) - 2.6, y]], light);
  for (let k = 0; k < 3; k++) {
    const x = w * (0.22 + k * 0.28);
    const y = h / 2;
    const s = h * 0.3;
    poly(c, [[x, y - s], [x + s * 0.9, y], [x, y + s], [x - s * 0.9, y]], light);
    poly(c, [[x, y - s * 0.74], [x + s * 0.66, y], [x, y + s * 0.74], [x - s * 0.66, y]], k % 2 ^ (seed & 1) ? dark : field);
    poly(c, [[x, y - s * 0.36], [x + s * 0.32, y], [x, y + s * 0.36], [x - s * 0.32, y]], light);
  }
  for (let i = 0; i < w; i += 1.6) rect(c, i, 0, 0.7, h, 'rgba(0,0,0,0.09)');
  age(c, w, h, 0.5, seed);
};

/** A box of fruit from above. */
const fruit = (colors, r, leafy = false) => (c, w, h) => {
  rect(c, 0, 0, w, h, '#2a1c12');
  const rnd = seeded(colors.length + r * 7);
  for (let y = r * 0.6; y < h + r; y += r * 1.55) for (let x = r * 0.6 + (Math.round(y / r) % 2) * r * 0.9; x < w + r; x += r * 1.85) {
    const [px, py] = [x + (rnd() - 0.5) * r * 0.5, y + (rnd() - 0.5) * r * 0.4];
    const k = colors[Math.floor(rnd() * colors.length)];
    disc(c, px + 0.6, py + 0.8, r * 1.04, 'rgba(0,0,0,0.4)');
    disc(c, px, py, r, glowing(c, px - r * 0.35, py - r * 0.4, r * 1.6, '#ffffff', k, k, '#2a140c'));
    if (leafy) line(c, [[px, py - r * 0.5], [px + r * 0.5, py - r]], 0.9, '#4a6a2a');
  }
  rect(c, 0, 0, w, h, null, 4, '#8a6236');
};

/** Chalk on slate: prices of the day. */
const slate = (...rows) => (c, w, h) => {
  solid(c, 0, 0, w, h, '#1f2624', 0.2);
  rect(c, 0, 0, w, h, null, 4, '#7a5230');
  rows.forEach(([text, y, k, color = '#e8e4d8'], i) => words(c, text, w / 2, h * y, w * 0.78, h * k, color, { font: ROUND, lean: i % 2 ? 0.08 : -0.04 }));
  specks(c, w, h, seeded(3), 60, 0.3, 1.2, ['rgba(232,228,216,0.2)']);
};

/** Shoeboxes in a stack, all of them empty. */
function shoeboxes(c, w, h) {
  const rnd = seeded(23);
  const rows = 4;
  for (let j = 0; j < rows; j++) {
    let x = 0;
    while (x < w - 2) {
      const bw = Math.min(w - x, 26 + rnd() * 6);
      const color = ['#e0762c', '#15131d', '#d8433a', '#3a6ab0', '#e8e0cc', '#2f8a6a'][Math.floor(rnd() * 6)];
      const y = (j * h) / rows;
      solid(c, x, y, bw, h / rows, color, 0.4);
      rect(c, x, y, bw, 4, 'rgba(255,255,255,0.18)');
      rect(c, x, y + 4, bw, 1, 'rgba(0,0,0,0.5)');
      rect(c, x + bw - 1, y, 1, h / rows, 'rgba(0,0,0,0.6)');
      rect(c, x + bw * 0.6, y + 8, bw * 0.26, 6, '#f4f1e8');
      x += bw;
    }
  }
}

/** The plaque on the plinth, when nobody has earned it yet. */
function foxPlaque(c, w, h) {
  round(c, 0, 0, w, h, 2, '#6a4c22');
  round(c, 1.6, 1.6, w - 3.2, h - 3.2, 1.4, fade(c, 0, 0, w, h, '#c8a058', '#8a6430', '#b88c48'));
  words(c, 'THE FOX', w / 2, h * 0.26, w * 0.6, h * 0.24, '#2a1c0a');
  words(c, 'He was here first.', w / 2, h * 0.56, w * 0.76, h * 0.12, '#2a1c0a');
  words(c, 'Stand taller and the place is yours.', w / 2, h * 0.76, w * 0.86, h * 0.1, '#2a1c0a');
}

export function marketPictures(a) {
  for (const [k, draw] of Object.entries(BOARDS)) a.define(`sign-${k}`, 2.1, 0.5, 150, draw);
  a.define('arch', 4.4, 0.62, 120, arch).define('cases', 2.3, 0.72, 140, cases);
  SLEEVES.forEach((draw, i) => a.define(`sleeve-${i}`, 0.31, 0.31, 190, draw));
  RUGS.forEach((k, i) => a.define(`rug-${i}`, 1.5, 0.95, 100, rug(k, i)));
  a.define('fruit-orange', 0.5, 0.38, 130, fruit(['#f08a24', '#f0982c'], 5)).define('fruit-apple', 0.5, 0.38, 130, fruit(['#c8302a', '#8ab03a', '#d84a30'], 4.4, true));
  a.define('fruit-lemon', 0.5, 0.38, 130, fruit(['#f0d23a', '#e8c62c'], 4)).define('fruit-plum', 0.5, 0.38, 130, fruit(['#5a2a5a', '#70306a'], 3.4)).define('fruit-tomato', 0.5, 0.38, 130, fruit(['#d8322a', '#e0483a'], 3.8));
  a.define('slate-chai', 0.5, 0.7, 150, slate(['CHAI', 0.16, 0.13, '#f0b32c'], ['one pound', 0.32, 0.075], ['SAMOSA', 0.5, 0.1, '#f0b32c'], ['two for two', 0.63, 0.075], ['advice', 0.8, 0.075], ['free', 0.9, 0.06]));
  a.define('slate-fruit', 0.5, 0.36, 150, slate(['MANGOES', 0.34, 0.24, '#f0b32c'], ['worth the queue', 0.7, 0.16]));
  a.define('shoeboxes', 1.3, 0.56, 120, shoeboxes).define('fox-plaque', 0.7, 0.36, 220, foxPlaque);
}
