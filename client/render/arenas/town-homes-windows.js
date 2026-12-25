// Windows, doors and boards of the Flats and of Boarded Row: who lives behind them, and where nobody does. For the atlas
// in town-homes-paint.js.
import { seeded } from '../kit.js';
import { INK, NARROW, ROUND, TAU, WHITE, age, cat, disc, fade, figure, glowing, line, oval, poly, pot, rect, round, shape, solid, specks, words, worn } from './town-homes-brush.js';

// ------------------------------------------------------------------------------------------------
// What is behind the glass

const room = (c, w, h, light, dark, at = 0.42) => rect(c, 0, 0, w, h, glowing(c, w * at, h * 0.24, Math.max(w, h) * 0.95, light, dark));

const curtains = (c, w, h, color, open = 0.2, tied = false) => {
  for (const s of [0, 1]) {
    const cw = w * open;
    const x = s ? w - cw : 0;
    c.save();
    if (tied) {
      // Held back by a band, as nans do it.
      const edge = s ? 0 : w;
      shape(c, null, () => {
        c.moveTo(s ? w : 0, 0);
        c.lineTo(s ? w - cw * 1.5 : cw * 1.5, 0);
        c.quadraticCurveTo(s ? w - cw * 0.9 : cw * 0.9, h * 0.4, s ? w - cw * 0.4 : cw * 0.4, h * 0.6);
        c.quadraticCurveTo(s ? w - cw * 0.8 : cw * 0.8, h * 0.8, s ? w - cw * 0.9 : cw * 0.9, h);
        c.lineTo(s ? w : 0, h);
        c.closePath();
      });
      c.clip();
      rect(c, Math.min(edge, s ? w - cw * 1.6 : 0), 0, cw * 1.6, h, color);
    }
    const from = s && tied ? w - cw * 1.6 : x;
    const n = tied ? 8 : 6;
    const each = (tied ? cw * 1.6 : cw) / n;
    if (!tied) rect(c, x, 0, cw, h, color);
    for (let i = 0; i < n; i++) rect(c, from + i * each, 0, each, h, fade(c, from + i * each, 0, from + (i + 1) * each, 0, 'rgba(0,0,0,0.42)', 'rgba(255,240,210,0.16)', 'rgba(0,0,0,0.36)'));
    c.restore();
  }
};
const nets = (c, w, h, a = 0.5, top = 0) => {
  const n = Math.round(w / 4);
  for (let i = 0; i < n; i++) rect(c, (i * w) / n, top, w / n + 0.3, h - top, `rgba(240,232,216,${a * (0.55 + 0.45 * Math.sin(i * 2.1) ** 2)})`);
};
const lampshade = (c, x, y, k, color = '#fff1d2') => {
  rect(c, x - 0.8 * k, y - 60 * k, 1.6 * k, 60 * k, '#4a3020');
  poly(c, [[x - 6 * k, y], [x + 6 * k, y], [x + 13 * k, y + 15 * k], [x - 13 * k, y + 15 * k]], color);
  disc(c, x, y + 16 * k, 26 * k, glowing(c, x, y + 16 * k, 26 * k, 'rgba(255,244,214,0.75)', 'rgba(255,220,150,0)'));
};
const evening = (c, w, h) => rect(c, 0, 0, w, h, fade(c, 0, 0, w * 0.6, h, 'rgba(120,140,175,0.34)', 'rgba(60,70,90,0.05)', 'rgba(20,24,30,0.14)'));

/** Name of the scene -> painter. w and h: the size of the opening in centimetres. */
const INDOORS = {
  // A lamp, a dresser, pictures: people who are in.
  home(c, w, h) {
    room(c, w, h, '#ffdca0', '#9a5a26');
    rect(c, w * 0.52, h * 0.62, w * 0.42, h * 0.4, '#4b3222');
    rect(c, w * 0.56, h * 0.3, w * 0.2, h * 0.14, '#6a4028');
    rect(c, w * 0.58, h * 0.315, w * 0.16, h * 0.11, '#5f8a86');
    lampshade(c, w * 0.38, h * 0.16, 1);
    curtains(c, w, h, '#a24a30', 0.2);
  },
  // Nets, tied curtains, and somebody who misses nothing.
  nan(c, w, h) {
    room(c, w, h, '#ffe0ae', '#9c6430');
    nets(c, w, h, 0.3);
    figure(c, w * 0.52, h * 0.44, 1, '#5a4656', '#c99a7e', '#dcd8d0');
    curtains(c, w, h, '#7a3444', 0.3, true);
  },
  telly(c, w, h) {
    room(c, w, h, '#9fc6f0', '#1a2a4a', 0.4);
    round(c, w * 0.2, h * 0.36, w * 0.5, h * 0.2, 2, '#d6ecfa');
    rect(c, w * 0.22, h * 0.47, w * 0.46, h * 0.08, '#4f9a5c');
    figure(c, w * 0.72, h * 0.6, 0.85, '#15171d', '#1c1715');
    curtains(c, w, h, '#2a2f3c', 0.16);
  },
  cat(c, w, h) {
    room(c, w, h, '#ffd294', '#8f5726');
    for (let i = 0; i < 7; i++) rect(c, 0, 5 + i * 5, w, 3, '#d8c7a6');
    cat(c, w * 0.42, h * 0.97, Math.min(1.35, h / 100));
    pot(c, w * 0.78, h * 0.97, 0.9);
  },
  plants(c, w, h) {
    room(c, w, h, '#ffe3a6', '#6a6a30');
    lampshade(c, w * 0.62, h * 0.12, 0.8);
    for (const [x, k, clay] of [[0.2, 1.5, '#8a4a30'], [0.5, 1.1, '#cfc4ae'], [0.8, 1.7, '#3f6a72']]) pot(c, w * x, h * 0.98, k, { clay });
    shape(c, null, () => {
      for (let i = 0; i < 5; i++) {
        c.moveTo(w * 0.1 + i * 4, 0);
        c.quadraticCurveTo(w * 0.04 + i * 5, h * 0.2, w * 0.1 + i * 3, h * (0.24 + 0.05 * (i % 3)));
      }
    }, 2.4, '#3f6034');
  },
  books(c, w, h) {
    room(c, w, h, '#ffd79a', '#80461f');
    const rnd = seeded(8);
    for (let j = 0; j < 4; j++) {
      const y = h * (0.2 + j * 0.2);
      for (let x = w * 0.08; x < w * 0.9; ) {
        const bw = 2.5 + rnd() * 3;
        const bh = h * (0.1 + 0.05 * rnd());
        rect(c, x, y + h * 0.17 - bh, bw, bh, ['#8a3a2c', '#3f6a72', '#c9a25a', '#4a4a6a', '#6a7a4a', '#cbbda0'][Math.floor(rnd() * 6)]);
        x += bw + 0.4;
      }
      rect(c, w * 0.05, y + h * 0.17, w * 0.9, 2, '#5a3a22');
    }
    curtains(c, w, h, '#3f5a4a', 0.14);
  },
  fairy(c, w, h) {
    room(c, w, h, '#ffd294', '#7a3f4a');
    nets(c, w, h, 0.22);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) disc(c, (i + 0.5) * (w / 9) + (j % 2) * 3, h * (0.06 + 0.13 * j) + i * i * 0.2, 1.8, ['#ffe9b0', '#ff9a5c', '#fff4d4', '#8fd0c0'][(i + j) % 4]);
    curtains(c, w, h, '#a3552a', 0.17);
  },
  pink(c, w, h) {
    room(c, w, h, '#f090c0', '#4c1e4a');
    rect(c, 0, h * 0.05, w, 3, '#ffd8ec');
    figure(c, w * 0.46, h * 0.5, 1, '#1d1420', '#241a1c');
    curtains(c, w, h, '#54304c', 0.13);
  },
  kitchen(c, w, h) {
    room(c, w, h, '#fff0c4', '#a88a50');
    rect(c, 0, h * 0.24, w, h * 0.2, '#7fa09a');
    for (let i = 0; i < 4; i++) rect(c, (i * w) / 4 + 1, h * 0.25, w / 4 - 2, h * 0.18, '#8fb0a8');
    figure(c, w * 0.6, h * 0.42, 0.9, '#7a3a4a', '#6a4128', '#2a1c22');
    rect(c, 0, h * 0.84, w, h * 0.16, '#6a4a32');
    oval(c, w * 0.26, h * 0.82, 11, 6, '#8c9096');
  },
  // One bulb, no shade, nothing else: somebody has got the electricity going.
  bulb(c, w, h) {
    room(c, w, h, '#ffe9b4', '#6a4a26');
    rect(c, w * 0.5 - 0.5, 0, 1, h * 0.16, '#2a1c14');
    disc(c, w * 0.5, h * 0.2, 24, glowing(c, w * 0.5, h * 0.2, 24, 'rgba(255,255,238,1)', 'rgba(255,240,190,0.7)', 'rgba(255,220,150,0)'));
    curtains(c, w, h, '#5a6a86', 0.34);
  },
  dark(c, w, h) {
    room(c, w, h, '#36424f', '#12161c');
    nets(c, w, h, 0.09);
    curtains(c, w, h, '#2c2f36', 0.26);
  },
};

/** A sash window: two frames that slide past each other, one bar down the middle of the upper one. */
const sash = (scene) => (c, w, h) => {
  INDOORS[scene](c, w, h);
  evening(c, w, h);
  const bar = (x, y, bw, bh) => {
    rect(c, x, y, bw, bh, '#d8d4c8');
    rect(c, x, y + bh - 1, bw, 1, 'rgba(0,0,0,0.42)');
    rect(c, x + bw - 0.9, y, 0.9, bh, 'rgba(0,0,0,0.34)');
  };
  const n = w > 70 ? 2 : 1;
  for (let i = 1; i < n; i++) bar((i * w) / n - 1.3, 0, 2.6, h);
  for (const x of [0, w - 5]) bar(x, 0, 5, h);
  for (const [y, bh] of [[0, 5], [h * 0.5 - 2.4, 5], [h - 6.5, 6.5]]) bar(0, y, w, bh);
  rect(c, 5, h * 0.5 + 2.6, w - 10, 5, fade(c, 0, h * 0.5 + 2.6, 0, h * 0.5 + 7.6, 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0)'));
  age(c, w, h, 0.6, 5);
};

/** The council's plastic windows: one big pane, a narrow one that opens. */
const plastic = (scene) => (c, w, h) => {
  INDOORS[scene](c, w, h);
  evening(c, w, h);
  const bar = (x, y, bw, bh) => {
    rect(c, x, y, bw, bh, '#c4c2ba');
    rect(c, x, y + bh - 1, bw, 1, 'rgba(0,0,0,0.42)');
    rect(c, x + bw - 1, y, 1, bh, 'rgba(0,0,0,0.36)');
  };
  for (const y of [0, h - 6]) bar(0, y, w, 6);
  for (const x of [0, w - 6, w * 0.64 - 3]) bar(x, 0, 6, h);
  bar(w * 0.64, h * 0.34, w * 0.36, 4.5);
  age(c, w, h, 0.7, 6);
};

// ------------------------------------------------------------------------------------------------
// Doors: painted in greys, tinted where they hang

/** A street door with four panels, letterbox and knocker. */
function frontDoor(c, w, h) {
  solid(c, 0, 0, w, h, '#f2f2f2', 0.3);
  const panel = (x, y, pw, ph) => {
    rect(c, x, y, pw, ph, 'rgba(0,0,0,0.34)');
    rect(c, x + 2, y + 2.4, pw - 4, ph - 4.4, '#e4e4e4');
    rect(c, x + 2, y + 2.4, pw - 4, ph - 4.4, fade(c, 0, y, 0, y + ph, 'rgba(0,0,0,0.26)', 'rgba(255,255,255,0.12)'));
    rect(c, x + 5, y + 6, pw - 10, ph - 11.5, 'rgba(255,255,255,0.3)');
    rect(c, x, y + ph, pw, 1.2, 'rgba(255,255,255,0.6)');
  };
  const pw = (w - 30) / 2;
  for (const x of [10, w - 10 - pw]) {
    panel(x, 12, pw, h * 0.36);
    panel(x, h * 0.36 + 32, pw, h * 0.34);
  }
  rect(c, w / 2 - 14, h * 0.36 + 18, 28, 6.4, '#4a3c1c');
  rect(c, w / 2 - 13, h * 0.36 + 18.6, 26, 5, '#e6b84e');
  disc(c, w / 2, h * 0.2, 4.6, '#4a3c1c');
  disc(c, w / 2, h * 0.2 - 0.4, 3.9, '#e6b84e');
  disc(c, w / 2, h * 0.2, 2, '#8a6a24');
  disc(c, w - 6.4, h * 0.52, 3.2, '#e6b84e');
  rect(c, 0, h - 14, w, 11, 'rgba(230,184,78,0.55)');
  age(c, w, h, 0.5, 9);
}

/** The light over a door: a fan of glass. */
function fanlight(c, w, h) {
  rect(c, 0, 0, w, h, '#e9e4d8');
  const r = Math.min(w / 2 - 5, h - 6);
  c.save();
  c.beginPath();
  c.ellipse(w / 2, h - 3, w / 2 - 5, r, 0, Math.PI, TAU);
  c.closePath();
  c.clip();
  rect(c, 0, 0, w, h, glowing(c, w / 2, h, w * 0.6, '#ffeec2', '#e0943e'));
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (i * Math.PI) / 6;
    line(c, [[w / 2, h - 3], [w / 2 + Math.cos(a) * w, h - 3 + Math.sin(a) * w]], 2, '#e9e4d8');
  }
  c.restore();
  disc(c, w / 2, h - 3, 8, '#e9e4d8');
}

/** Behind it, on every floor of the Flats: one door with a window in it. */
function flatDoor(c, w, h) {
  solid(c, 0, 0, w, h, '#b9b9b9', 0.4);
  solid(c, 5, 5, w - 10, h - 5, '#f0f0f0', 0.42);
  round(c, 17, 16, w - 34, 48, 2, 'rgba(0,0,0,0.4)');
  round(c, 18.5, 17.5, w - 37, 45, 2, fade(c, 0, 18, 0, 64, '#ffd88e', '#b0713a'));
  rect(c, w / 2 - 1, 17, 2, 46, '#8a8a8a');
  for (const [y, ph] of [[80, 42], [134, 52]]) {
    rect(c, 18, y, w - 36, ph, 'rgba(0,0,0,0.3)');
    rect(c, 20, y + 2.4, w - 40, ph - 3, '#e2e2e2');
  }
  rect(c, w / 2 - 12, 126, 24, 4.6, '#6a6250');
  disc(c, w - 12, 112, 2.8, '#e0d8bc');
  rect(c, 5, h - 18, w - 10, 14, 'rgba(120,122,126,0.8)');
  age(c, w, h, 1.1, 9);
}

/** Up-and-over door of a lock-up. */
function garageDoor(c, w, h) {
  rect(c, 0, 0, w, h, '#e6e6e6');
  const n = 16;
  for (let i = 0; i < n; i++) rect(c, 0, (i * h) / n, w, h / n, fade(c, 0, (i * h) / n, 0, ((i + 1) * h) / n, 'rgba(255,255,255,0.4)', 'rgba(0,0,0,0.04)', 'rgba(0,0,0,0.42)'));
  rect(c, 0, h * 0.7, w, h * 0.3, fade(c, 0, h * 0.7, 0, h, 'rgba(30,22,16,0)', 'rgba(30,22,16,0.6)'));
  rect(c, w / 2 - 9, h * 0.62, 18, 3, '#1b1b1c');
  for (const [x, y, r] of [[w * 0.2, h * 0.76, 16], [w * 0.74, h * 0.84, 12]]) disc(c, x, y, r, glowing(c, x, y, r, 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0)'));
  age(c, w, h, 1.5, 24);
}

// ------------------------------------------------------------------------------------------------
// Boards over what used to be windows. Somebody has been round with paint.

const sheet = (color, draw, seed = 3) => (c, w, h) => {
  rect(c, 0, 0, w, h, color);
  const rnd = seeded(seed);
  for (let i = 0; i < 26; i++) {
    const y = rnd() * h;
    line(c, [[0, y], [w * 0.4, y + rnd() * 5 - 2.5], [w, y + rnd() * 6 - 3]], 0.4 + rnd() * 0.9, `rgba(60,34,14,${0.1 + 0.16 * rnd()})`);
  }
  for (let i = 0; i < 3; i++) oval(c, rnd() * w, rnd() * h, 5 + rnd() * 5, 2 + rnd() * 2, 'rgba(60,34,14,0.28)');
  draw(c, w, h, rnd);
  for (const x of [5, w / 2, w - 5]) for (const y of [5, h - 5]) disc(c, x, y, 1.3, '#2a2622');
  rect(c, 0, 0, w, h, null, 2, 'rgba(20,12,6,0.55)');
  age(c, w, h, 1.4, seed + 4);
};

const BOARDS = {
  plain: sheet('#a87d4c', (c, w, h) => {
    words(c, 'NOTHING IN HERE', w / 2, h * 0.4, w * 0.8, 8, 'rgba(30,20,12,0.8)', { font: ROUND });
    words(c, 'STILL', w / 2, h * 0.52, w * 0.4, 9, 'rgba(30,20,12,0.8)', { font: ROUND });
  }, 3),
  // The council paints windows on them, with a flowerpot, so that the street looks lived in. Nobody is fooled.
  window: sheet('#4f7f96', (c, w, h) => {
    rect(c, 9, 10, w - 18, h - 24, '#ffe08a');
    for (const s of [0, 1]) poly(c, s ? [[w - 9, 10], [w - 9, h - 14], [w - 22, h - 14], [w - 40, 10]] : [[9, 10], [9, h - 14], [22, h - 14], [40, 10]], '#d8433a');
    rect(c, w / 2 - 2, 10, 4, h - 24, WHITE);
    rect(c, 9, h * 0.46, w - 18, 4, WHITE);
    rect(c, 9, 10, w - 18, h - 24, null, 5, WHITE);
    pot(c, w * 0.5, h - 13, 1.25, { flower: '#ff5a8a', clay: '#c4602c' });
    rect(c, 4, h - 14, w - 8, 8, WHITE);
  }, 4),
  pigeon: sheet('#c8a06a', (c, w, h) => {
    disc(c, w / 2, h * 0.44, w * 0.42, '#f0b32c');
    oval(c, w * 0.5, h * 0.6, 25, 31, '#5f6f9a');
    oval(c, w * 0.64, h * 0.62, 17, 25, '#48557c', 0, INK, 0.3);
    shape(c, '#2fae8a', () => c.ellipse(w * 0.42, h * 0.42, 14, 15, 0, 0, TAU));
    disc(c, w * 0.4, h * 0.31, 15, '#6f80ac');
    poly(c, [[w * 0.28, h * 0.29], [w * 0.1, h * 0.335], [w * 0.28, h * 0.35]], '#e88a2c');
    disc(c, w * 0.37, h * 0.295, 5.4, WHITE);
    disc(c, w * 0.355, h * 0.298, 2.6, INK);
    line(c, [[w * 0.28, h * 0.255], [w * 0.43, h * 0.275]], 3, INK);
    for (const x of [0.46, 0.6]) line(c, [[w * x, h * 0.79], [w * x, h * 0.88]], 4, '#e8704a');
    words(c, 'COO', w * 0.72, h * 0.12, w * 0.42, 12, WHITE, { font: ROUND, lean: 0.12 });
  }, 5),
  eyes: sheet('#7a4c86', (c, w, h) => {
    for (const [x, y, k] of [[0.3, 0.3, 1], [0.72, 0.28, 0.9], [0.5, 0.62, 1.2]]) {
      oval(c, w * x, h * y, 17 * k, 12 * k, WHITE);
      disc(c, w * x + 3, h * y + 1, 7.4 * k, '#2f9a8a');
      disc(c, w * x + 3, h * y + 1, 3.6 * k, INK);
      for (let i = 0; i < 5; i++) line(c, [[w * x - 14 * k + i * 7 * k, h * y - 10 * k], [w * x - 18 * k + i * 9 * k, h * y - 18 * k]], 1.8, INK);
    }
    words(c, 'WE SEE YOU', w / 2, h * 0.82, w * 0.8, 9, '#f4c64a', { font: ROUND });
    words(c, 'WAVE', w / 2, h * 0.91, w * 0.36, 6.4, '#f4c64a', { font: ROUND });
  }, 6),
  stripes: sheet('#d9843a', (c, w, h) => {
    for (let i = -3; i < 7; i++) poly(c, [[i * 26, 0], [i * 26 + 13, 0], [i * 26 + 13 + h * 0.5, h], [i * 26 + h * 0.5, h]], i % 2 ? '#2f7f84' : '#e8d9b0');
    words(c, 'ALLOW IT', w / 2, h * 0.5, w * 0.84, 19, WHITE, { line: 3, font: ROUND, lean: 0.1 });
  }, 7),
};

/** The sheet of steel that goes over a door, full of little holes. */
function steelDoor(c, w, h) {
  solid(c, 0, 0, w, h, '#6d7a7c', 0.4);
  for (let y = 8; y < h - 6; y += 6) for (let x = 7 + ((y / 6) % 2) * 3; x < w - 5; x += 6) disc(c, x, y, 1.25, 'rgba(16,20,22,0.62)');
  rect(c, 3, 3, w - 6, h - 6, null, 3, '#4a5557');
  for (const y of [h * 0.3, h * 0.66]) rect(c, 0, y, w, 6, '#7d8a8c');
  round(c, w - 22, h * 0.46, 15, 22, 2, '#3a4446');
  disc(c, w - 14.5, h * 0.46 + 8, 3, '#c8b05a');
  round(c, 14, h * 0.4, 44, 26, 1.5, '#e8c22e');
  words(c, 'SEALED', 36, h * 0.4 + 9, 38, 8.4, INK);
  words(c, 'MOSTLY', 36, h * 0.4 + 19, 30, 5.4, INK);
  age(c, w, h, 1.6, 12);
}

/** Digits for doors and gates: brass, each a picture of its own. */
const digit = (n) => (c, w, h) => words(c, n, w / 2, h / 2, w * 0.95, h * 0.84, '#e6b84e', { line: 1.1, ink: '#3a2a10' });

export function windowPictures(a) {
  for (const k of ['home', 'nan', 'telly', 'cat', 'plants', 'books', 'fairy', 'bulb', 'dark']) a.define(`sash-${k}`, 1, 1.5, 128, sash(k));
  for (const k of ['home', 'dark', 'plants']) a.define(`slim-${k}`, 0.55, 1.5, 128, sash(k));
  for (const k of ['home', 'nan', 'telly', 'cat', 'fairy', 'pink', 'kitchen', 'dark']) a.define(`flat-${k}`, 1.5, 1.15, 92, plastic(k));
  a.define('front-door', 0.95, 2.1, 160, frontDoor).define('fanlight', 0.95, 0.4, 120, fanlight);
  a.define('flat-door', 0.9, 2.1, 96, flatDoor).define('garage-door', 2.5, 2.15, 92, garageDoor);
  for (const [k, draw] of Object.entries(BOARDS)) a.define(`board-${k}`, 1, 1.5, 118, draw);
  a.define('steel-door', 0.95, 2.1, 118, steelDoor);
  for (let i = 0; i < 10; i++) a.define(`n${i}`, 0.1, 0.15, 220, digit(String(i)));
}

/** A house number out of digits, centred at the origin of the current group and h metres high. For a Flat. */
export function number(f, n, h, o = {}) {
  const text = String(n);
  const w = h * 0.66;
  [...text].forEach((d, i) => f.decal(`n${d}`, { ...o, p: [(i - (text.length - 1) / 2) * w * 0.86 + (o.p?.[0] || 0), o.p?.[1] || 0, o.p?.[2] || 0], w, h }));
}
export { NARROW, specks, worn };
