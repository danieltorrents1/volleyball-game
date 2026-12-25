// Everything on the estate that is painted rather than built. All of it is drawn with canvas calls when the
// arena is built, in centimetres, so nothing has to be downloaded. No real brands, crews or tags anywhere.
import { seeded } from '../kit.js';
import { Atlas } from './estate-flat.js';

const TAU = Math.PI * 2;
const INK = '#15131d';
const WHITE = '#f4f1e8';
const NARROW = '"Archivo Narrow", "Arial Narrow", sans-serif';

// ------------------------------------------------------------------------------------------------
// Brushes

function shape(c, color, path, line = 0, ink = INK) {
  c.beginPath();
  path();
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.lineJoin = c.lineCap = 'round';
    c.stroke();
  }
}
const rect = (c, x, y, w, h, color, line, ink) => shape(c, color, () => c.rect(x, y, w, h), line, ink);
const disc = (c, x, y, r, color, line, ink) => shape(c, color, () => c.arc(x, y, r, 0, TAU), line, ink);
const oval = (c, x, y, rx, ry, color, line, ink, turn = 0) => shape(c, color, () => c.ellipse(x, y, rx, ry, turn, 0, TAU), line, ink);
const poly = (c, points, color, line, ink) => shape(c, color, () => {
  points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}, line, ink);
function round(c, x, y, w, h, r, color, line, ink) {
  shape(c, color, () => c.roundRect(x, y, w, h, r), line, ink);
}
function fade(c, x0, y0, x1, y1, ...colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
  return g;
}

/** One line of lettering centred on (x, y): capitals are h tall, squeezed to fit w. */
function words(c, text, x, y, w, h, color, { line = 0, ink = INK, font = NARROW } = {}) {
  c.save();
  c.font = `700 ${h / 0.7}px ${font}`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.translate(x, y + h / 2);
  c.scale(Math.min(1.15, w / c.measureText(text).width), 1);
  if (line) {
    c.lineWidth = line * 2;
    c.strokeStyle = ink;
    c.strokeText(text, 0, 0);
  }
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
}

/** Specks and stains that carry on across the edges of a tile. */
function specks(c, w, h, rnd, n, r0, r1, colors) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = r0 + (r1 - r0) * rnd() * rnd();
    const turn = rnd() * TAU;
    c.fillStyle = colors[Math.floor(rnd() * colors.length)];
    for (const dx of [-w, 0, w]) {
      for (const dy of [-h, 0, h]) {
        if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue;
        c.beginPath();
        c.ellipse(x + dx, y + dy, r, r * 0.7, turn, 0, TAU);
        c.fill();
      }
    }
  }
}

// ------------------------------------------------------------------------------------------------
// Spray paint

// Letters as pen strokes in a box one unit high; the fat round pen makes them swell like a proper throw-up.
const PEN = {
  N: [0.72, [[0, 1], [0, 0], [0.72, 1], [0.72, 0]]],
  O: [0.76, 'o'],
  R: [0.68, [[0, 1], [0, 0], [0.5, 0], [0.66, 0.24], [0.5, 0.5], [0.06, 0.5], [0.3, 0.52], [0.68, 1]]],
  F: [0.6, [[0.6, 0], [0, 0], [0, 1]], [[0, 0.5], [0.46, 0.5]]],
  E: [0.6, [[0.6, 0], [0, 0], [0, 1], [0.6, 1]], [[0, 0.5], [0.46, 0.5]]],
  D: [0.7, [[0, 0], [0.4, 0], [0.7, 0.32], [0.7, 0.68], [0.4, 1], [0, 1], [0, 0]]],
  S: [0.62, [[0.62, 0.1], [0.4, 0], [0.12, 0.06], [0, 0.26], [0.14, 0.46], [0.5, 0.56], [0.62, 0.78], [0.46, 0.96], [0.2, 1], [0, 0.88]]],
  P: [0.64, [[0, 1], [0, 0], [0.46, 0], [0.64, 0.26], [0.46, 0.54], [0, 0.54]]],
  A: [0.76, [[0, 1], [0.38, 0], [0.76, 1]], [[0.2, 0.68], [0.56, 0.68]]],
  K: [0.66, [[0, 0], [0, 1]], [[0.62, 0], [0.04, 0.52], [0.66, 1]]],
};
const TILT = [-0.08, 0.05, -0.03, 0.09, -0.06];
const LIFT = [0.03, -0.05, 0.05, -0.02, 0.02];

/** A bubble-letter piece filling the box (x, y, w, h). `fill` runs from the top of the letters to the bottom. */
function piece(c, text, x, y, w, h, { fill, rim = WHITE, block = INK, fat = 0.31, drips = true, seed = 3 }) {
  const letters = [...text].map((k) => PEN[k]);
  const gap = fat * 0.74;
  const total = letters.reduce((s, l) => s + l[0] + gap, 0) - gap + fat;
  const k = Math.min(w / (total + 0.36), h / (1 + fat + 0.36));
  const draw = (color, width, dx = 0, dy = 0) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    let at = fat / 2;
    letters.forEach((l, i) => {
      c.save();
      c.translate(at + l[0] / 2 + dx, 0.5 + LIFT[i % 5] + dy);
      c.rotate(TILT[i % 5]);
      c.translate(-l[0] / 2, -0.5);
      for (const s of l.slice(1)) {
        c.beginPath();
        if (s === 'o') c.ellipse(l[0] / 2, 0.5, l[0] / 2, 0.5, 0, 0, TAU);
        else s.forEach((p, j) => (j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.stroke();
      }
      c.restore();
      at += l[0] + gap;
    });
  };
  c.save();
  c.translate(x + (w - total * k) / 2, y + (h - k) / 2);
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  draw(rim, fat + 0.3, 0.05, 0.05);
  for (let i = 6; i >= 0; i--) draw(block, fat + 0.12, i * 0.018, i * 0.018);
  draw(fade(c, 0, -0.1, 0, 1.1, ...fill), fat);
  // The shine: a thin line up and to the left of every stroke.
  c.save();
  c.globalAlpha = 0.75;
  c.setLineDash([0.34, 0.22, 0.05, 5]);
  draw('#ffffff', 0.045, -fat * 0.24, -fat * 0.24);
  c.restore();
  if (drips) {
    const rnd = seeded(seed);
    for (let i = 0; i < 5; i++) {
      const dx = total * (0.1 + 0.8 * rnd());
      shape(c, null, () => {
        c.moveTo(dx, 1.05);
        c.lineTo(dx, 1.2 + rnd() * 0.22);
      }, 0.028, block);
    }
  }
  c.restore();
}

/** The pigeon that runs the ends: chest out, crown on, one trainer. Fills a 100 x 120 box. */
function boss(c, x, y, k, { body = '#8ea0c8', neck = '#38e0b0', crown = '#ffd23a' } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  const l = 3.4;
  poly(c, [[80, 84], [104, 104], [98, 112], [68, 98]], '#6b7aa4', l);
  shape(c, null, () => {
    c.moveTo(42, 100);
    c.lineTo(40, 116);
    c.moveTo(56, 100);
    c.lineTo(58, 116);
  }, 5, '#ff7a5c');
  shape(c, body, () => {
    c.moveTo(30, 40);
    c.bezierCurveTo(8, 60, 16, 104, 48, 104);
    c.bezierCurveTo(74, 104, 90, 92, 88, 78);
    c.bezierCurveTo(74, 66, 60, 60, 58, 38);
    c.closePath();
  }, l);
  shape(c, '#6b7aa4', () => {
    c.moveTo(48, 66);
    c.bezierCurveTo(60, 60, 82, 72, 88, 88);
    c.bezierCurveTo(70, 98, 46, 90, 48, 66);
  }, l);
  shape(c, neck, () => {
    c.moveTo(28, 38);
    c.lineTo(59, 38);
    c.quadraticCurveTo(60, 50, 64, 56);
    c.quadraticCurveTo(40, 64, 19, 52);
    c.closePath();
  }, l);
  disc(c, 43, 30, 17, body, l);
  poly(c, [[27, 28], [8, 36], [28, 40]], '#ffb43a', l);
  disc(c, 37, 27, 6, '#ffffff', 2.6);
  disc(c, 35, 28, 2.6, INK);
  shape(c, null, () => {
    c.moveTo(28, 19);
    c.lineTo(44, 24);
  }, 3.6);
  poly(c, [[27, 13], [24, -8], [35, 2], [43, -13], [51, 2], [62, -8], [60, 13]], crown, l);
  // A chain, because of course.
  shape(c, null, () => c.arc(40, 46, 19, 0.35, Math.PI - 0.5), 3.4, crown);
  c.restore();
}

const tag = (text, color) => (c, w, h) => {
  c.font = `italic 700 ${h * 0.9}px Cabin, sans-serif`;
  c.textAlign = 'center';
  c.fillStyle = color;
  c.save();
  c.translate(w / 2, h * 0.74);
  c.rotate(-0.06);
  c.scale(Math.min(1, (w * 0.92) / c.measureText(text).width), 1);
  c.fillText(text, 0, 0);
  c.restore();
  shape(c, null, () => {
    c.moveTo(w * 0.1, h * 0.92);
    c.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.9, h * 0.88);
  }, h * 0.06, color);
};

// ------------------------------------------------------------------------------------------------
// Surfaces (tiles)

/** Worn paint on tarmac, in greys: the colour of the paint comes from the corners. */
function court(c, w, h) {
  const rnd = seeded(11);
  rect(c, 0, 0, w, h, '#d9d9d9');
  specks(c, w, h, rnd, 20, 14, 40, ['rgba(255,255,255,0.05)', 'rgba(60,60,70,0.05)']);
  specks(c, w, h, rnd, 420, 0.6, 1.5, ['rgba(40,40,55,0.2)', 'rgba(255,255,255,0.22)']);
  specks(c, w, h, rnd, 22, 1.5, 5, ['rgba(84,82,96,0.32)', 'rgba(84,82,96,0.22)']);
  // Cracks.
  for (const [x, y, n] of [[40, 60, 7], [170, 190, 6]]) {
    shape(c, null, () => {
      let [px, py] = [x, y];
      c.moveTo(px, py);
      for (let i = 0; i < n; i++) c.lineTo(px += 6 + rnd() * 6, py += (rnd() - 0.5) * 16);
    }, 1.3, 'rgba(36,34,48,0.7)');
  }
}

function tarmac(c, w, h) {
  const rnd = seeded(5);
  rect(c, 0, 0, w, h, '#4a4a58');
  specks(c, w, h, rnd, 240, 0.6, 1.4, ['#565664', '#40404e']);
  specks(c, w, h, rnd, 6, 14, 34, ['rgba(30,30,42,0.16)', 'rgba(110,110,130,0.08)']);
}

const bricks = (base, dark, light, mortar) => (c, w, h) => {
  const rnd = seeded(9);
  rect(c, 0, 0, w, h, mortar);
  const [nx, ny] = [5, 14];
  const [bw, bh] = [w / nx, h / ny];
  for (let j = 0; j < ny; j++) {
    for (let i = -1; i <= nx; i++) {
      const at = ((i + (nx * 7)) % nx) * 31 + j * 17;
      const pick = seeded(at + 3);
      pick();
      const v = pick();
      rect(c, (i + (j % 2) / 2) * bw + 0.6, j * bh + 0.6, bw - 1.2, bh - 1.2, v < 0.2 ? dark : v > 0.84 ? light : base);
    }
  }
  specks(c, w, h, rnd, 5, 10, 24, ['rgba(30,20,40,0.12)']);
};

function concrete(c, w, h) {
  const rnd = seeded(21);
  rect(c, 0, 0, w, h, '#b4b2ac');
  specks(c, w, h, rnd, 12, 10, 34, ['rgba(80,76,92,0.10)', 'rgba(255,255,255,0.10)']);
  specks(c, w, h, rnd, 90, 0.6, 1.6, ['rgba(60,56,72,0.35)', 'rgba(255,255,255,0.3)']);
}

/** Chain link, seen through. */
function link(c, w, h) {
  for (const [line, color, d] of [[2.2, 'rgba(18,16,28,0.5)', 0.7], [1.2, 'rgba(128,150,158,0.9)', 0]]) {
    shape(c, null, () => {
      for (const k of [-1, 0, 1]) {
        c.moveTo(k * w - 5 + d, -5 + d);
        c.lineTo(k * w + w + 5 + d, h + 5 + d);
        c.moveTo(k * w + w + 5 + d, -5 + d);
        c.lineTo(k * w - 5 + d, h + 5 + d);
      }
    }, line, color);
  }
}

/** Upright steel bars, seen through: the part of the cage that takes the kicks. */
function bars(c, w, h) {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * w) / n;
    rect(c, x - 1.9, 0, 3.8, h, INK);
    rect(c, x - 1.2, 0, 2.4, h, '#4f8f7a');
    rect(c, x - 1.2, 0, 0.9, h, '#86c4a8');
  }
}

/** The pool of light under a lamp: flat steps, as everywhere in this comic. */
function pool(c, w) {
  const r = w / 2;
  for (const [k, a] of [[1, 0.05], [0.8, 0.06], [0.52, 0.07]]) {
    const g = c.createRadialGradient(r, r, 0, r, r, r * k);
    g.addColorStop(0, `rgba(255,160,70,${a * 1.5})`);
    g.addColorStop(0.95, `rgba(255,150,60,${a})`);
    g.addColorStop(1, 'rgba(255,150,60,0)');
    disc(c, r, r, r * k, g);
  }
}

/** A worn white line, with nothing round it. */
function lineTile(c, w, h) {
  rect(c, 0, 1, w, h - 2, 'rgba(244,241,232,0.92)');
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, seeded(31), 70, 0.4, 2.2, ['#000']);
  c.globalCompositeOperation = 'source-over';
}

/** Rows of windows far away: some lit, some not. Four by four flats. */
function flats(c, w, h) {
  rect(c, 0, 0, w, h, '#2b2f55');
  const rnd = seeded(77);
  const lit = ['#ffcf70', '#ffb347', '#ffe2a0', '#8fc8ff', '#ff9d6a'];
  for (let j = 0; j < 4; j++) {
    rect(c, 0, (j * h) / 4, w, 10, '#383d6a');
    for (let i = 0; i < 4; i++) {
      const x = (i * w) / 4;
      const y = (j * h) / 4;
      for (const [dx, ww] of [[40, 110], [180, 70]]) rect(c, x + dx, y + 70, ww, 130, rnd() < 0.42 ? lit[Math.floor(rnd() * 5)] : '#1b1e3c');
    }
  }
}

// ------------------------------------------------------------------------------------------------
// Windows and doors of the long block

const pane = (sky, paint) => (c, w, h) => {
  rect(c, 0, 0, w, h, WHITE);
  rect(c, 6, 6, w - 12, h - 12, sky);
  c.save();
  c.beginPath();
  c.rect(6, 6, w - 12, h - 12);
  c.clip();
  paint(c, w, h);
  c.restore();
  rect(c, w * 0.62 - 2.5, 6, 5, h - 12, WHITE);
  rect(c, 6, 6, w - 12, h - 12, null, 2, INK);
  rect(c, 0, 0, w, h, null, 4, INK);
};
const curtains = (c, w, h, color, dark, open = 0.2) => {
  for (const s of [0, 1]) {
    for (let i = 0; i < 4; i++) {
      const cw = (w * open) / 4;
      rect(c, s ? w - 6 - (i + 1) * cw : 6 + i * cw, 0, cw, h, i % 2 ? dark : color);
    }
  }
};

const WINDOWS = {
  // Curtains and a lampshade.
  home: pane('#ffc861', (c, w, h) => {
    curtains(c, w, h, '#ff9a4a', '#e87d38');
    poly(c, [[w * 0.42, 8], [w * 0.44, 24], [w * 0.36, 40], [w * 0.56, 40], [w * 0.48, 24], [w * 0.46, 8]], '#fff3c8');
  }),
  // Nan, watching.
  nan: pane('#ffd684', (c, w, h) => {
    curtains(c, w, h, '#ff6f91', '#de5277', 0.24);
    poly(c, [[36, h], [42, 74], [60, 66], [80, 74], [88, h]], '#4a3f78');
    disc(c, 61, 54, 15, '#4a3f78');
    for (const [x, y] of [[47, 50], [51, 38], [62, 33], [73, 39], [76, 51]]) disc(c, x, y, 9, '#4a3f78');
  }),
  // The match is on.
  telly: pane('#3f7fe0', (c, w, h) => {
    rect(c, 0, 0, w, h * 0.45, '#2a5bb8');
    curtains(c, w, h, '#28407e', '#1f3266', 0.18);
    round(c, 40, 52, 56, 34, 3, '#d8f4ff', 3, '#0d1636');
    rect(c, 43, 72, 50, 11, '#5fd08a');
  }),
  // A cat, and a plant that has given up.
  cat: pane('#ffbf56', (c, w, h) => {
    rect(c, 0, 0, w, 30, '#f0a23e');
    for (let i = 0; i < 6; i++) rect(c, 0, 6 + i * 5, w, 1.4, '#c97f2c');
    shape(c, '#2b2440', () => {
      c.ellipse(48, 92, 17, 26, 0, 0, TAU);
      c.ellipse(48, 62, 13, 12, 0, 0, TAU);
    });
    poly(c, [[36, 58], [36, 40], [46, 52]], '#2b2440');
    poly(c, [[60, 58], [60, 40], [50, 52]], '#2b2440');
    rect(c, 94, 84, 18, 22, '#b8502e');
    shape(c, null, () => {
      c.moveTo(103, 84);
      c.quadraticCurveTo(100, 58, 88, 66);
      c.moveTo(103, 84);
      c.quadraticCurveTo(106, 54, 117, 70);
    }, 4, '#3d6b3a');
  }),
  // Somebody has gym lights and thinks they are famous.
  pink: pane('#ff5fae', (c, w, h) => {
    rect(c, 0, 0, w, 18, '#ffa0d2');
    curtains(c, w, h, '#b83590', '#9a2a7c', 0.16);
    poly(c, [[70, h], [68, 78], [80, 62], [100, 62], [112, 78], [112, h]], '#4c1c5e');
    disc(c, 90, 48, 13, '#4c1c5e');
    poly(c, [[104, 66], [122, 40], [116, 34], [98, 60]], '#4c1c5e');
  }),
  dark: pane('#232a4e', (c, w, h) => {
    curtains(c, w, h, '#39406c', '#303760', 0.3);
    poly(c, [[56, 6], [74, 6], [46, h], [28, h]], 'rgba(150,175,230,0.22)');
  }),
};

const door = (color, dark, number) => (c, w, h) => {
  rect(c, 0, 0, w, h, dark);
  rect(c, 5, 5, w - 10, h - 5, color, 3);
  round(c, 18, 18, w - 36, 46, 3, '#ffc861', 3);
  rect(c, w / 2 - 1.5, 18, 3, 46, INK);
  rect(c, 20, 80, w - 40, 44, null, 3, dark);
  rect(c, 20, 136, w - 40, 50, null, 3, dark);
  rect(c, w / 2 - 14, 127, 28, 6, '#ffd77a', 1.6);
  words(c, number, w / 2, 74, 26, 9, WHITE);
  disc(c, w - 13, 112, 3.4, '#ffd77a', 1.6);
};

// ------------------------------------------------------------------------------------------------
// Signs

const plate = (color, lines, { edge = INK, r = 4, inner = null } = {}) => (c, w, h) => {
  round(c, 1.5, 1.5, w - 3, h - 3, r, color, 3, edge);
  if (inner) round(c, 5, 5, w - 10, h - 10, r * 0.6, null, 1.8, inner);
  for (const [text, y, k, ink, width = 0.86] of lines) words(c, text, w / 2, h * y, w * width, h * k, ink);
};

function noBallGames(c, w, h) {
  plate('#f4f1e8', [['NO BALL GAMES', 0.24, 0.2, '#15131d'], ['OR KNIFE FIGHTS', 0.52, 0.13, '#d8232a'], ['SERIOUSLY, WE MEAN IT', 0.73, 0.075, '#4a4658', 0.7], ['Nowhere Council', 0.87, 0.06, '#4a4658', 0.4]], { inner: '#15131d' })(c, w, h);
  disc(c, w * 0.06, h * 0.1, 1.8, '#8a8794', 1);
  disc(c, w * 0.94, h * 0.1, 1.8, '#8a8794', 1);
}

function estateSign(c, w, h) {
  round(c, 1.5, 1.5, w - 3, h - 3, 5, '#1c3f8f', 3);
  round(c, 6, 6, w - 12, h - 12, 3, null, 2, WHITE);
  words(c, 'NOWHERE ESTATE', w * 0.415, h * 0.38, w * 0.72, h * 0.3, WHITE);
  words(c, 'FLATS 1 TO 48. LIFT OUT OF ORDER SINCE 1994', w * 0.415, h * 0.74, w * 0.72, h * 0.12, '#bcd0ff');
  rect(c, w * 0.8, 6, 2, h - 12, WHITE);
  words(c, 'E21', w * 0.895, h * 0.5, w * 0.14, h * 0.36, '#ffd23a');
}

function knifeBin(c, w, h) {
  rect(c, 0, 0, w, h, '#1f4fa3');
  for (let i = -1; i < 7; i++) poly(c, [[i * 16, 0], [i * 16 + 8, 0], [i * 16 - 2, 12], [i * 16 - 10, 12]], '#e4f222');
  round(c, 9, 22, w - 18, 13, 3, INK, 2, '#8fb0ea');
  words(c, 'KNIVES', w / 2, 52, w * 0.82, 15, WHITE);
  words(c, 'IN HERE', w / 2, 70, w * 0.7, 9, WHITE);
  words(c, 'NOT IN PEOPLE', w / 2, 85, w * 0.8, 7, '#e4f222');
  words(c, 'NO QUESTIONS ASKED', w / 2, 100, w * 0.8, 4.4, '#bcd0ff');
}

const garage = (color, dark, number) => (c, w, h) => {
  rect(c, 0, 0, w, h, color);
  for (let i = 0; i < 9; i++) rect(c, 0, (i * h) / 9, w, h * 0.022, dark);
  c.save();
  c.globalAlpha = 0.35;
  rect(c, 0, h * 0.86, w, h * 0.14, dark);
  c.restore();
  rect(c, w / 2 - 9, h * 0.62, 18, 4, INK);
  words(c, number, w * 0.1, h * 0.12, 16, 13, WHITE);
};

/** Shopfronts of the parade: a lit box sign over a window and a door. */
const shop = (sign, ink, name, sub, inside) => (c, w, h) => {
  rect(c, 0, 0, w, h, '#2a2436');
  rect(c, 6, 78, w - 104, h - 118, '#fff0c4', 4);
  rect(c, w - 88, 78, 78, h - 78, '#ffe2a0', 4);
  c.save();
  c.beginPath();
  c.rect(8, 80, w - 108, h - 122);
  c.clip();
  inside(c, w - 104, h);
  c.restore();
  rect(c, 6, h - 40, w - 104, 36, '#4b4560', 3);
  rect(c, 6, 78, w - 104, h - 118, null, 4);
  rect(c, w - 80, h - 58, 62, 50, '#4b4560', 3);
  rect(c, w - 28, h - 120, 5, 34, INK);
  round(c, w - 72, 100, 46, 18, 3, '#15131d');
  words(c, 'OPEN', w - 49, 109, 38, 10, '#ff5a4a');
  rect(c, 0, 0, w, 66, sign, 5);
  words(c, name, w / 2, sub ? 27 : 33, w * 0.9, sub ? 31 : 38, ink, { line: 2.4 });
  if (sub) words(c, sub, w / 2, 54, w * 0.8, 9, ink);
};

const donerShop = shop('#d8232a', '#ffe27a', 'ORGAN DONER', 'KEBABS. BURGERS. SPARE PARTS. OPEN LATE', (c, w, h) => {
  rect(c, 0, 78, w, h, '#ffd67c');
  for (const x of [70, 150]) {
    rect(c, x - 26, 92, 52, 106, '#ff7a34');
    rect(c, x - 2, 88, 4, 120, '#6a6474');
    poly(c, [[x - 20, 104], [x + 20, 104], [x + 9, 186], [x - 9, 186]], '#9b5427', 3);
    for (let i = 0; i < 4; i++) rect(c, x - 17 + i * 2, 112 + i * 18, 34 - i * 4, 5, '#c97a3c');
  }
  rect(c, 0, 204, w, 40, '#c9ccd8', 3);
  poly(c, [[212, 210], [218, 150], [232, 142], [256, 142], [270, 150], [276, 210]], '#f4f1e8', 3);
  disc(c, 244, 124, 16, '#a86a44', 3);
  poly(c, [[226, 116], [230, 104], [258, 104], [262, 116]], '#f4f1e8', 3);
});
const phoneShop = shop('#3a56c8', '#ffffff', 'PHONES FIXED', 'HEARTS BROKEN. SCREENS TOO', (c, w) => {
  rect(c, 0, 78, w, 200, '#bfe2ff');
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 9; i++) round(c, 14 + i * 30, 90 + j * 48, 19, 36, 4, ['#ff4f9a', '#38e0b0', '#ffd23a', '#7a5cff', '#f4f1e8'][(i * 2 + j) % 5], 2.4);
  }
});
const washShop = shop('#129a86', '#ffffff', "NAN'S LAUNDERETTE", 'WE DO NOT ASK ABOUT STAINS', (c, w) => {
  rect(c, 0, 78, w, 200, '#e6f6e8');
  for (let i = 0; i < 4; i++) {
    round(c, 10 + i * 74, 122, 66, 104, 4, '#f4f1e8', 3);
    disc(c, 43 + i * 74, 180, 23, '#4f8fd0', 4);
    oval(c, 40 + i * 74, 186, 14, 8, ['#ff4f9a', '#ffd23a', '#d8232a', '#38e0b0'][i]);
  }
});

function sheetBanner(c, w, h) {
  shape(c, '#efe9dc', () => {
    c.moveTo(3, 3);
    c.quadraticCurveTo(w / 2, 14, w - 3, 3);
    c.lineTo(w - 8, h - 5);
    c.quadraticCurveTo(w / 2, h + 1, 6, h - 8);
    c.closePath();
  }, 3);
  words(c, 'BIG UP NAN', w * 0.47, h * 0.5, w * 0.76, h * 0.4, '#d8232a');
  const [x, y, r] = [w * 0.92, h * 0.5, h * 0.13];
  shape(c, '#ff4f9a', () => {
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.7, y - r * 1.5, x, y - r * 0.5);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.5, x + r * 2, y - r * 0.4, x, y + r);
  });
}

function hoopBoard(c, w, h) {
  round(c, 2, 2, w - 4, h - 4, 5, '#e9e6dc', 4);
  round(c, 8, 8, w - 16, h - 16, 3, null, 3, '#d8232a');
  rect(c, w * 0.33, h * 0.42, w * 0.34, h * 0.38, null, 3.4, '#d8232a');
  specks(c, w, h, seeded(6), 14, 1, 5, ['rgba(120,90,70,0.35)']);
}

function tableTop(c, w, h) {
  rect(c, 0, 0, w, h, '#4d7f78');
  specks(c, w, h, seeded(16), 90, 0.6, 4, ['rgba(180,178,172,0.55)', 'rgba(30,40,50,0.25)']);
  rect(c, 5, 5, w - 10, h - 10, null, 3, '#dfe6df');
  rect(c, 5, h / 2 - 1, w - 10, 2, '#dfe6df');
}

/** Paints every picture of the estate on one canvas. */
export function paintEstate(scale) {
  const a = new Atlas(2048, 1280, scale);
  a.define('court', 2.4, 2.4, 170, court, true);
  a.define('tarmac', 2, 2, 90, tarmac, true);
  a.define('stock', 1.15, 1.05, 170, bricks('#b48c58', '#8f6b45', '#cfa871', '#857a70'), true);
  a.define('red', 1.15, 1.05, 170, bricks('#94473a', '#76352f', '#ab5b47', '#6f5a5c'), true);
  a.define('concrete', 2, 2, 90, concrete, true);
  a.define('link', 0.44, 0.44, 160, link, true);
  a.define('bars', 0.75, 0.3, 220, bars, true);
  a.define('line', 2.4, 0.1, 220, lineTile, true);
  a.define('pool', 6, 6, 30, pool);
  a.define('flats', 12, 11.2, 22, flats, true);
  for (const [k, draw] of Object.entries(WINDOWS)) a.define(`win-${k}`, 1.4, 1.12, 130, draw);
  a.define('door-a', 0.84, 1.98, 110, door('#2f6fb0', '#1d3f70', '12'));
  a.define('door-b', 0.84, 1.98, 110, door('#b23a3a', '#6e2330', '7'));
  a.define('door-c', 0.84, 1.98, 110, door('#3f8f6a', '#23533f', '31'));
  a.define('garage-a', 2.4, 2.1, 90, garage('#3f7f8c', '#28545f', '1'));
  a.define('garage-b', 2.4, 2.1, 90, garage('#b0533a', '#743226', '2'));
  a.define('garage-c', 2.4, 2.1, 90, garage('#8a8798', '#5b586c', '3'));
  a.define('shop-doner', 4.4, 3, 125, donerShop);
  a.define('shop-phone', 4.4, 3, 100, phoneShop);
  a.define('shop-wash', 4.4, 3, 100, washShop);
  a.define('ends', 6.4, 2.7, 95, (c, w, h) => piece(c, 'ENDS', 0, 0, w, h, { fill: ['#fff27a', '#ff9a3c', '#ff4f9a', '#a03ad8'], block: '#2a1450', seed: 4 }));
  a.define('norf', 2.5, 0.9, 170, (c, w, h) => piece(c, 'NORF', 0, 0, w, h, { fill: ['#c8fff0', '#38e0b0', '#1a8fb0'], block: '#0f2a4a', drips: false }));
  a.define('norf-big', 3.6, 1.5, 100, (c, w, h) => piece(c, 'NORF', 0, 0, w, h, { fill: ['#c8fff0', '#38e0b0', '#1a8fb0'], block: '#0f2a4a', seed: 8 }));
  a.define('peak', 2.6, 1.2, 130, (c, w, h) => piece(c, 'PEAK', 0, 0, w, h, { fill: ['#ffd0e6', '#ff4f9a', '#c8246e'], block: '#3a0f3c', seed: 6 }));
  a.define('safe', 2.4, 1, 130, (c, w, h) => piece(c, 'SAFE', 0, 0, w, h, { fill: ['#fff27a', '#ffc23a', '#ff7a2c'], block: '#4a1f1a', drips: false }));
  a.define('boss', 1.5, 1.75, 160, (c, w) => boss(c, w * 0.12, 24, w / 122));
  a.define('tag-allow', 0.9, 0.3, 120, tag('allow it', '#38e0b0'));
  a.define('tag-bare', 0.9, 0.3, 120, tag('bare long', '#ff7ab4'));
  a.define('tag-gassed', 0.9, 0.3, 120, tag('gassed', '#f4f1e8'));
  a.define('ball-games', 1.15, 0.78, 260, noBallGames);
  a.define('estate-sign', 3.2, 0.86, 170, estateSign);
  a.define('knife-bin', 0.8, 1.3, 190, knifeBin);
  a.define('banner', 2.3, 0.9, 150, sheetBanner);
  a.define('hoop', 1.2, 0.86, 130, hoopBoard);
  a.define('table', 2.74, 1.5, 120, tableTop);
  a.define('nicked', 0.5, 0.26, 200, plate('#e4f222', [['COUNCIL AWARE', 0.36, 0.26, INK], ['(COUNCIL BUSY)', 0.7, 0.18, INK]], { r: 2 }));
  a.define('house', 1.5, 0.5, 150, plate('#1c3f8f', [['NOWHERE HOUSE', 0.36, 0.3, WHITE], ['1 TO 48', 0.74, 0.2, '#ffd23a']], { inner: null }));
  a.define('e21', 0.8, 0.5, 130, (c, w, h) => words(c, 'E21', w / 2, h / 2, w * 0.9, h * 0.72, '#38e0b0'));
  a.define('doner-box', 0.42, 0.4, 180, plate('#d8232a', [['ORGAN', 0.32, 0.24, '#ffe27a'], ['DONER', 0.66, 0.24, '#ffe27a']], { r: 3 }));
  return a.paint();
}
