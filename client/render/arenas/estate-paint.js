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
/** A surface in evening light: a little brighter at the top, dark along the lower edge. */
function solid(c, x, y, w, h, color, k = 0.35) {
  rect(c, x, y, w, h, color);
  rect(c, x, y, w, h, fade(c, 0, y, 0, y + h, `rgba(255,255,255,${k * 0.25})`, 'rgba(0,0,0,0)', `rgba(0,0,0,${k})`));
}
/** Years of rain and hands: speckles, streaks from above, dark corners. Laid over a finished picture. */
function age(c, w, h, k = 1, seed = 12) {
  const rnd = seeded(seed);
  c.save();
  c.globalCompositeOperation = 'source-atop'; // only on what is painted
  for (let i = 0; i < 26; i++) rect(c, rnd() * w, 0, 0.6 + rnd() * w * 0.02, h * (0.2 + 0.8 * rnd()), `rgba(20,16,12,${0.05 * k * rnd()})`);
  specks(c, w, h, rnd, 60, 0.3, Math.min(w, h) * 0.012, [`rgba(20,16,12,${0.3 * k})`, `rgba(210,205,190,${0.12 * k})`]);
  rect(c, 0, h * 0.8, w, h * 0.2, fade(c, 0, h * 0.8, 0, h, 'rgba(20,16,12,0)', `rgba(20,16,12,${0.35 * k})`));
  c.restore();
}
/** A person indoors, seen through glass: soft, no face. */
function figure(c, x, y, k, cloth, skin = '#7a4d35', hair = '#1c1512') {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  shape(c, fade(c, -20, 0, 20, 0, 'rgba(0,0,0,0.1)', cloth, cloth), () => {
    c.moveTo(-24, 78);
    c.bezierCurveTo(-27, 34, -24, 24, -8, 18);
    c.lineTo(8, 18);
    c.bezierCurveTo(24, 24, 27, 34, 24, 78);
    c.closePath();
  });
  oval(c, 0, 6, 8.5, 11, skin);
  shape(c, hair, () => c.ellipse(0, 1, 9.4, 9, 0, Math.PI, TAU));
  c.restore();
}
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
  c.globalAlpha = 0.8;
  draw(rim, fat + 0.2, 0.03, 0.03);
  c.globalAlpha = 0.9;
  for (let i = 6; i >= 0; i--) draw(block, fat + 0.08, i * 0.014, i * 0.014);
  draw(fade(c, 0, -0.1, 0, 1.1, ...fill), fat);
  // The shine: a thin line up and to the left of every stroke.
  c.save();
  c.globalAlpha = 0.45;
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
  // Spray does not cover evenly, and the wall has weathered since.
  c.save();
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, seeded(seed + 40), 500, 0.2, 2.6, ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0.25)']);
  specks(c, w, h, seeded(seed + 41), 14, 10, 50, ['rgba(0,0,0,0.12)']);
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

/** Chain link, seen through: galvanised wire, lit from above. */
function link(c, w, h) {
  for (const [line, color, d] of [[1.5, 'rgba(12,13,15,0.75)', 0.5], [0.9, 'rgba(116,122,124,0.95)', 0]]) {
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
    rect(c, x - 1.3, 0, 2.6, h, fade(c, x - 1.3, 0, x + 1.3, 0, '#15201c', '#4f6a60', '#26352f', '#0f1714'));
  }
}

/** The pool of light under a lamp. */
function pool(c, w) {
  const r = w / 2;
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,178,96,${0.24 * (1 - i / 10) ** 2})`);
  disc(c, r, r, r, g);
}

/** A worn white line, with nothing round it. */
function lineTile(c, w, h) {
  rect(c, 0, 1, w, h - 2, 'rgba(244,241,232,0.92)');
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, seeded(31), 70, 0.4, 2.2, ['#000']);
  c.globalCompositeOperation = 'source-over';
}

// ------------------------------------------------------------------------------------------------
// Windows and doors of the long block: white plastic frames, and what people have behind them

const pane = (light, dark, paint) => (c, w, h) => {
  const g = c.createRadialGradient(w * 0.45, h * 0.2, 4, w * 0.45, h * 0.35, w * 0.75);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  rect(c, 0, 0, w, h, g);
  paint(c, w, h);
  // The evening in the glass, stronger towards the top.
  rect(c, 0, 0, w, h, fade(c, 0, 0, w * 0.5, h, 'rgba(120,140,170,0.30)', 'rgba(60,70,90,0.05)', 'rgba(20,24,30,0.12)'));
  const frame = (x, y, fw, fh) => {
    rect(c, x, y, fw, fh, '#b9b7b0');
    rect(c, x, y + fh - 1, fw, 1, 'rgba(0,0,0,0.4)');
    rect(c, x + fw - 1, y, 1, fh, 'rgba(0,0,0,0.35)');
  };
  for (const y of [0, h - 6]) frame(0, y, w, 6);
  for (const x of [0, w - 6, w * 0.62 - 3]) frame(x, 0, 6, h);
  frame(w * 0.62, h * 0.32, w * 0.38, 4);
  age(c, w, h, 0.7, 5);
};
const curtains = (c, w, h, color, open = 0.2) => {
  for (const s of [0, 1]) {
    const cw = w * open;
    const x = s ? w - 6 - cw : 6;
    rect(c, x, 0, cw, h, color);
    for (let i = 0; i < 6; i++) rect(c, x + (i * cw) / 6, 0, cw / 6, h, fade(c, x + (i * cw) / 6, 0, x + ((i + 1) * cw) / 6, 0, 'rgba(0,0,0,0.4)', 'rgba(255,240,210,0.12)', 'rgba(0,0,0,0.35)'));
  }
};
const nets = (c, w, h, a = 0.5) => {
  for (let i = 0; i < 26; i++) rect(c, (i * w) / 26, 0, w / 26, h, `rgba(238,230,214,${a * (0.55 + 0.45 * Math.sin(i * 2.1) ** 2)})`);
};

const WINDOWS = {
  home: pane('#ffd9a0', '#8a4f22', (c, w, h) => {
    rect(c, w * 0.3, h * 0.62, w * 0.34, h * 0.4, '#4b3222');
    poly(c, [[w * 0.41, 0], [w * 0.42, 14], [w * 0.36, 27], [w * 0.52, 27], [w * 0.46, 14], [w * 0.45, 0]], '#fff1d2');
    curtains(c, w, h, '#8a4b2e');
  }),
  // Nan, watching.
  nan: pane('#ffdca8', '#94602c', (c, w, h) => {
    nets(c, w, h, 0.28);
    figure(c, w * 0.42, h * 0.42, 1, '#5a4656', '#c99a7e', '#d8d4cc');
    curtains(c, w, h, '#7a3444', 0.2);
  }),
  // The match is on.
  telly: pane('#9fc0e8', '#1c2c4a', (c, w, h) => {
    round(c, 34, 46, 62, 36, 2, '#cfe6f6');
    rect(c, 36, 64, 58, 16, '#4f9a5c');
    figure(c, w * 0.75, h * 0.58, 0.8, '#15171d', '#1c1715');
    curtains(c, w, h, '#2a2f3c', 0.15);
  }),
  // A cat, and a plant that is doing well.
  cat: pane('#ffcf90', '#8a5526', (c, w, h) => {
    for (let i = 0; i < 9; i++) rect(c, 0, 4 + i * 4.4, w, 2.6, '#d2c1a2');
    shape(c, '#191512', () => {
      c.ellipse(48, 94, 14, 24, 0, 0, TAU);
      c.ellipse(48, 66, 10, 9, 0, 0, TAU);
    });
    poly(c, [[39, 63], [39, 50], [46, 58]], '#191512');
    poly(c, [[57, 63], [57, 50], [50, 58]], '#191512');
    rect(c, 98, 88, 18, 20, '#7d4630');
    for (let i = 0; i < 9; i++) oval(c, 107 + Math.cos(i * 2.4) * 11, 76 + Math.sin(i * 2.4) * 12, 7, 3.4, i % 2 ? '#2f4a2a' : '#456338', 0, INK, i);
  }),
  // Somebody has coloured strip lights and trains in front of them.
  pink: pane('#e58ab8', '#56224c', (c, w, h) => {
    rect(c, 0, 4, w, 3, '#ffd0e8');
    figure(c, w * 0.45, h * 0.44, 1, '#1d1420', '#241a1c');
    curtains(c, w, h, '#54304c', 0.12);
  }),
  // Strings of lights for a wedding or a festival, and a shelf of plants.
  fairy: pane('#ffd294', '#7a4522', (c, w, h) => {
    nets(c, w, h, 0.2);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) disc(c, 10 + i * 14 + (j % 2) * 5, 10 + i * i * 0.25 + j * 15, 1.6, ['#ffe9b0', '#ff9a5c', '#fff4d4', '#8fd0c0'][(i + j) % 4]);
    curtains(c, w, h, '#a3552a', 0.16);
  }),
  dark: pane('#39434f', '#14181e', (c, w, h) => {
    nets(c, w, h, 0.1);
    curtains(c, w, h, '#2c2f36', 0.26);
  }),
};

const door = (color, number) => (c, w, h) => {
  solid(c, 0, 0, w, h, '#8f8d86');
  solid(c, 5, 5, w - 10, h - 5, color, 0.5);
  round(c, 18, 18, w - 36, 46, 2, fade(c, 0, 18, 0, 64, '#f0c07c', '#8a5a2c'));
  rect(c, w / 2 - 1, 18, 2, 46, color);
  for (const [y, ph] of [[80, 44], [136, 50]]) {
    rect(c, 20, y, w - 40, ph, 'rgba(0,0,0,0.22)');
    rect(c, 22, y + 2, w - 44, ph - 3, color);
    rect(c, 22, y + ph - 3, w - 44, 1.4, 'rgba(255,255,255,0.18)');
  }
  rect(c, w / 2 - 13, 127, 26, 4.6, '#a9a08a');
  words(c, number, w / 2, 73, 20, 7, '#cfc6ae');
  disc(c, w - 12, 112, 2.6, '#c9bf9c');
  rect(c, 5, h - 18, w - 10, 14, '#8e8f90');
  age(c, w, h, 1.2, 9);
};

// ------------------------------------------------------------------------------------------------
// Signs

const text0 = (lines) => lines[0][0].length + 3;
const plate = (color, lines, { edge = INK, r = 4, inner = null } = {}) => (c, w, h) => {
  round(c, 0.5, 0.5, w - 1, h - 1, r, color, 0.6, edge);
  if (inner) round(c, 5, 5, w - 10, h - 10, r * 0.6, null, 1.8, inner);
  for (const [text, y, k, ink, width = 0.86] of lines) words(c, text, w / 2, h * y, w * width, h * k, ink);
  age(c, w, h, 0.9, text0(lines));
};

function noBallGames(c, w, h) {
  plate('#f4f1e8', [['NO BALL GAMES', 0.24, 0.2, '#15131d'], ['OR KNIFE FIGHTS', 0.52, 0.13, '#d8232a'], ['SERIOUSLY, WE MEAN IT', 0.73, 0.075, '#4a4658', 0.7], ['Nowhere Council', 0.87, 0.06, '#4a4658', 0.4]], { inner: '#15131d' })(c, w, h);
  disc(c, w * 0.06, h * 0.1, 1.8, '#8a8794', 1);
  disc(c, w * 0.94, h * 0.1, 1.8, '#8a8794', 1);
}

function estateSign(c, w, h) {
  round(c, 0.5, 0.5, w - 1, h - 1, 5, '#24406f');
  round(c, 6, 6, w - 12, h - 12, 3, null, 2, WHITE);
  words(c, 'NOWHERE ESTATE', w * 0.415, h * 0.38, w * 0.72, h * 0.3, WHITE);
  words(c, 'FLATS 1 TO 48. LIFT OUT OF ORDER SINCE 1994', w * 0.415, h * 0.74, w * 0.72, h * 0.12, '#bcd0ff');
  rect(c, w * 0.8, 6, 2, h - 12, WHITE);
  words(c, 'E21', w * 0.895, h * 0.5, w * 0.14, h * 0.36, '#e0b84a');
  age(c, w, h, 1, 14);
}

function knifeBin(c, w, h) {
  rect(c, 0, 0, w, h, '#1f4fa3');
  for (let i = -1; i < 7; i++) poly(c, [[i * 16, 0], [i * 16 + 8, 0], [i * 16 - 2, 12], [i * 16 - 10, 12]], '#e4f222');
  round(c, 9, 22, w - 18, 13, 3, INK, 2, '#8fb0ea');
  words(c, 'KNIVES', w / 2, 52, w * 0.82, 15, WHITE);
  words(c, 'IN HERE', w / 2, 70, w * 0.7, 9, WHITE);
  words(c, 'NOT IN PEOPLE', w / 2, 85, w * 0.8, 7, '#e4f222');
  words(c, 'NO QUESTIONS ASKED', w / 2, 100, w * 0.8, 4.4, '#bcd0ff');
  age(c, w, h, 1, 17);
}

const garage = (color, number) => (c, w, h) => {
  rect(c, 0, 0, w, h, color);
  const n = 18;
  for (let i = 0; i < n; i++) rect(c, 0, (i * h) / n, w, h / n, fade(c, 0, (i * h) / n, 0, ((i + 1) * h) / n, 'rgba(255,255,255,0.16)', 'rgba(0,0,0,0.02)', 'rgba(0,0,0,0.42)'));
  rect(c, 0, h * 0.7, w, h * 0.3, fade(c, 0, h * 0.7, 0, h, 'rgba(30,22,16,0)', 'rgba(30,22,16,0.6)'));
  rect(c, w / 2 - 8, h * 0.62, 16, 3, '#1b1b1c');
  words(c, number, w * 0.1, h * 0.12, 13, 11, '#c9c5b8');
  age(c, w, h, 1.6, 23 + number.length);
};

/** Shopfronts of the parade: a lit box sign over a window and a door. inside(c, w, h) paints the room behind the glass. */
const shop = (sign, ink, name, sub, inside, { walls = '#d9c7a4', open = 'OPEN' } = {}) => (c, w, h) => {
  solid(c, 0, 0, w, h, '#2a2c2f', 0.3);
  const glass = (x, y, gw, gh, draw) => {
    c.save();
    c.beginPath();
    c.rect(x, y, gw, gh);
    c.clip();
    c.translate(x, y);
    rect(c, 0, 0, gw, gh, walls);
    rect(c, 0, 0, gw, gh, fade(c, 0, 0, 0, gh, 'rgba(255,250,235,0.55)', 'rgba(120,80,40,0.05)', 'rgba(40,24,12,0.55)'));
    draw(c, gw, gh);
    rect(c, 0, 0, gw, gh, fade(c, 0, 0, gw, gh, 'rgba(150,170,200,0.20)', 'rgba(150,170,200,0.02)', 'rgba(150,170,200,0.14)'));
    c.restore();
    rect(c, x, y, gw, gh, null, 3.4, '#8d9094');
    rect(c, x, y, gw, gh, null, 1, '#202224');
  };
  glass(8, 76, w - 108, h - 104, (d, gw, gh) => {
    for (const x of [0.25, 0.7]) rect(d, gw * x - 28, 3, 56, 5, '#fffdf2'); // strip lights
    inside(d, gw, gh);
  });
  rect(c, 8 + (w - 108) / 2, 76, 3, h - 104, '#7c7f83');
  solid(c, 8, h - 28, w - 108, 26, '#3f4245');
  glass(w - 90, 76, 78, h - 78, (d, gw, gh) => rect(d, 0, gh * 0.75, gw, gh * 0.25, '#6d5b45'));
  rect(c, w - 27, h - 126, 3, 40, '#b9bcc0');
  round(c, w - 74, 96, 46, 15, 2, '#120e0e');
  words(c, open, w - 51, 103.5, 38, 8.5, '#ff5038');
  // The sign: a box with tubes in it, brighter where they are.
  rect(c, 0, 0, w, 64, sign);
  rect(c, 0, 0, w, 64, fade(c, 0, 0, 0, 64, 'rgba(0,0,0,0.3)', 'rgba(255,240,215,0.22)', 'rgba(0,0,0,0.3)'));
  rect(c, 0, 62, w, 4, '#1a1b1c');
  words(c, name, w / 2, sub ? 26 : 32, w * 0.9, sub ? 28 : 36, ink);
  if (sub) words(c, sub, w / 2, 52, w * 0.86, 8.4, ink);
  age(c, w, h, 0.8, name.length);
};

const donerShop = shop('#a3262b', '#ffe9b8', 'ORGAN DONER', 'KEBABS. BURGERS. SPARE PARTS. OPEN LATE', (c, w, h) => {
  rect(c, 0, 14, w, 34, '#23211f');
  for (let i = 0; i < 7; i++) rect(c, 6 + i * 48, 17, 44, 28, fade(c, 0, 17, 0, 45, ['#c98a3c', '#9a4a2c', '#b9a24a'][i % 3], '#4a2a18'));
  for (const x of [54, 132]) {
    rect(c, x - 26, 62, 52, 88, fade(c, x - 26, 0, x + 26, 0, '#5b1c08', '#ff8a34', '#5b1c08'));
    poly(c, [[x - 19, 72], [x + 19, 72], [x + 8, 142], [x - 8, 142]], fade(c, x - 19, 0, x + 19, 0, '#4a2412', '#a86434', '#5a2c16'));
    for (let i = 0; i < 7; i++) rect(c, x - 17 + i * 1.4, 77 + i * 9, 34 - i * 2.8, 1.6, 'rgba(40,16,6,0.45)');
    rect(c, x - 1.4, 58, 2.8, 98, '#8d9094');
  }
  figure(c, 205, 74, 1.15, '#e6e3da', '#a5714f');
  solid(c, 0, 152, w, 50, '#a9adb1', 0.6);
  for (let i = 0; i < 8; i++) oval(c, 26 + i * 40, 154, 17, 7, ['#6b8f3a', '#a83a2c', '#d8d3c0', '#8a5a8a', '#c9a23c'][i % 5]);
});
// Trays of mithai, piled up. The best shop on the parade.
const sweetShop = shop('#7a1f4a', '#ffdf9a', 'SHAHI SWEET CENTRE', 'MITHAI. SAMOSAS. JALEBI. CHAI. WEDDINGS', (c, w, h) => {
  for (let j = 0; j < 2; j++) {
    rect(c, 0, 42 + j * 34, w, 3, '#8a6a42');
    for (let i = 0; i < 13; i++) round(c, 6 + i * 25, 18 + j * 34, 19, 24, 1.5, ['#b5432f', '#d9a441', '#3f7a5a', '#8a2f5c'][(i + j * 2) % 4]);
  }
  figure(c, 78, 84, 1.05, '#c2562f', '#8a5636');
  figure(c, 214, 82, 1.1, '#2f5f5a', '#7a4a30');
  solid(c, 0, 138, w, 14, '#c9b27a');
  const sweets = ['#e58a1f', '#f2e2b8', '#7fa04a', '#d9684a', '#e9b93a', '#c98a5a', '#f0cfd0'];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) {
    const [x, y] = [18 + i * 36, 172 + j * 27];
    rect(c, x - 16, y, 32, 5, '#b9bcc0');
    for (let k = 0; k < 9; k++) {
      const row = k < 4 ? 0 : k < 7 ? 1 : 2;
      disc(c, x - 10.5 + (k < 4 ? k : k < 7 ? k - 4 + 0.5 : k - 7 + 1) * 7, y - 3 - row * 5, 3.9, sweets[(i * 3 + j) % 7]);
      disc(c, x - 11.5 + (k < 4 ? k : k < 7 ? k - 4 + 0.5 : k - 7 + 1) * 7, y - 4.4 - row * 5, 1.1, 'rgba(255,255,240,0.5)');
    }
  }
}, { walls: '#ecd2a0' });
// Bolts of cloth and three dummies in their best.
const sariShop = shop('#1f4d52', '#f3dca4', 'RANI SAREES', 'SILKS. LEHENGA. SHALWAR KAMEEZ. ALTERATIONS', (c, w, h) => {
  const cloth = ['#a3204a', '#d9892a', '#1f6a5c', '#5a2a7a', '#c9b03c', '#234a8a', '#b83a2c'];
  for (let i = 0; i < 26; i++) solid(c, 4 + i * 12.4, 20, 11, 62, cloth[(i * 5) % 7], 0.5);
  rect(c, 0, 82, w, 3, '#6a4a2c');
  [[50, 0], [130, 2], [232, 5]].forEach(([x, k]) => {
    disc(c, x, 82, 8, '#c9a583');
    shape(c, fade(c, x - 30, 0, x + 30, 0, 'rgba(0,0,0,0.6)', cloth[k], cloth[k], '#241018'), () => {
      c.moveTo(x - 14, 94);
      c.quadraticCurveTo(x - 10, 130, x - 30, 206);
      c.lineTo(x + 30, 206);
      c.quadraticCurveTo(x + 12, 130, x + 14, 94);
      c.closePath();
    });
    shape(c, null, () => { // the end of the sari over the shoulder, with its border
      c.moveTo(x + 12, 94);
      c.quadraticCurveTo(x - 6, 126, x - 20, 204);
    }, 5, '#e3c069');
    rect(c, x - 30, 199, 60, 5, '#e3c069');
  });
}, { walls: '#e9dcc0', open: 'SALE' });
// Shaah (spiced tea) in glasses, sambuus on a plate, the same four men at the same table.
const cafe = shop('#2f6a94', '#ffffff', "HOOYO'S KITCHEN", 'SOMALI FOOD. BARIIS. SAMBUUS. SHAAH ALL DAY', (c, w, h) => {
  rect(c, 0, 14, w, 52, '#3a5f78');
  for (let i = 0; i < 5; i++) round(c, 12 + i * 64, 22, 46, 34, 1, ['#d9b98a', '#7a9a5a', '#c96a3a', '#e9d9b0', '#8a5a3a'][i], 1.6, '#2a2018');
  figure(c, 44, 92, 1.05, '#4a4f58', '#4d3122', '#c9c4ba');
  figure(c, 116, 92, 1.05, '#8a6a4a', '#4a2e20', '#b5562a');
  figure(c, 206, 92, 1.05, '#30434a', '#553626');
  figure(c, 268, 92, 1.05, '#7a3430', '#4a2e20', '#3a2a5a');
  for (const x of [80, 238]) {
    oval(c, x, 160, 56, 10, '#7a5634');
    rect(c, x - 3, 166, 6, 40, '#3a2a1e');
    for (const dx of [-26, 4, 30]) {
      rect(c, x + dx, 146, 7, 12, 'rgba(190,120,60,0.95)');
      rect(c, x + dx, 144, 7, 3, '#e6cfa6');
    }
    oval(c, x - 10, 158, 11, 3.4, '#e9e6dc');
    poly(c, [[x - 18, 156], [x - 11, 148], [x - 4, 156]], '#c98a3c');
  }
}, { walls: '#e3cfae' });
const washShop = shop('#25766a', '#ffffff', "NAN'S LAUNDERETTE", 'WE DO NOT ASK ABOUT STAINS', (c, w, h) => {
  for (let i = 0; i < 5; i++) {
    solid(c, 8 + i * 64, 96, 58, 102, '#d6d5cf', 0.5);
    disc(c, 37 + i * 64, 150, 21, '#9b9ea2');
    disc(c, 37 + i * 64, 150, 16, '#1d2a36');
    oval(c, 35 + i * 64, 156, 11, 7, ['#7a3a4c', '#a98a3a', '#8a2a2c', '#3a7a68', '#4a5a8a'][i]);
    disc(c, 30 + i * 64, 143, 4, 'rgba(255,255,255,0.35)');
  }
}, { walls: '#dfe6dc' });

function sheetBanner(c, w, h) {
  shape(c, '#efe9dc', () => {
    c.moveTo(3, 3);
    c.quadraticCurveTo(w / 2, 14, w - 3, 3);
    c.lineTo(w - 8, h - 5);
    c.quadraticCurveTo(w / 2, h + 1, 6, h - 8);
    c.closePath();
  });
  words(c, 'BIG UP NAN', w * 0.47, h * 0.5, w * 0.76, h * 0.4, '#d8232a');
  const [x, y, r] = [w * 0.92, h * 0.5, h * 0.13];
  shape(c, '#ff4f9a', () => {
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.7, y - r * 1.5, x, y - r * 0.5);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.5, x + r * 2, y - r * 0.4, x, y + r);
  });
}

function hoopBoard(c, w, h) {
  round(c, 0.5, 0.5, w - 1, h - 1, 4, '#cfccc2');
  round(c, 8, 8, w - 16, h - 16, 3, null, 3, '#d8232a');
  rect(c, w * 0.33, h * 0.42, w * 0.34, h * 0.38, null, 3.4, '#d8232a');
  specks(c, w, h, seeded(6), 14, 1, 5, ['rgba(120,90,70,0.35)']);
  age(c, w, h, 1.4, 6);
}

function tableTop(c, w, h) {
  rect(c, 0, 0, w, h, '#47605a');
  specks(c, w, h, seeded(16), 160, 0.4, 4, ['rgba(150,148,142,0.6)', 'rgba(30,34,36,0.35)']);
  rect(c, 5, 5, w - 10, h - 10, null, 3, '#dfe6df');
  rect(c, 5, h / 2 - 1, w - 10, 2, '#dfe6df');
}

/** Paints every picture of the estate on one canvas. */
export function paintEstate(scale) {
  const a = new Atlas(2048, 1536, scale);
  a.define('link', 0.44, 0.44, 160, link, true);
  a.define('bars', 0.75, 0.3, 220, bars, true);
  a.define('line', 2.4, 0.1, 220, lineTile, true);
  a.define('pool', 6, 6, 30, pool);
  for (const [k, draw] of Object.entries(WINDOWS)) a.define(`win-${k}`, 1.4, 1.12, 130, draw);
  a.define('door-a', 0.84, 1.98, 130, door('#2c4a68', '12'));
  a.define('door-b', 0.84, 1.98, 130, door('#6e2a2a', '7'));
  a.define('door-c', 0.84, 1.98, 130, door('#2f5a46', '31'));
  a.define('garage-a', 2.4, 2.1, 100, garage('#4a666b', '1'));
  a.define('garage-b', 2.4, 2.1, 100, garage('#7d4a38', '22'));
  a.define('garage-c', 2.4, 2.1, 100, garage('#77766f', '333'));
  a.define('shop-doner', 4.4, 3, 125, donerShop);
  a.define('shop-sweets', 4.4, 3, 125, sweetShop);
  a.define('shop-cafe', 4.4, 3, 125, cafe);
  a.define('shop-saris', 4.4, 3, 100, sariShop);
  a.define('shop-wash', 4.4, 3, 100, washShop);
  a.define('ends', 6.4, 2.7, 95, (c, w, h) => piece(c, 'ENDS', 0, 0, w, h, { fill: ['#e8d27a', '#d9853f', '#b8456e', '#6a3a8a'], block: '#1c1526', seed: 4 }));
  a.define('norf', 2.5, 0.9, 170, (c, w, h) => piece(c, 'NORF', 0, 0, w, h, { fill: ['#c2ddd2', '#58ab93', '#2c6d84'], block: '#121d2a', drips: false }));
  a.define('norf-big', 3.6, 1.5, 100, (c, w, h) => piece(c, 'NORF', 0, 0, w, h, { fill: ['#c2ddd2', '#58ab93', '#2c6d84'], block: '#121d2a', seed: 8 }));
  a.define('peak', 2.6, 1.2, 130, (c, w, h) => piece(c, 'PEAK', 0, 0, w, h, { fill: ['#e3bccd', '#c4557f', '#8a2a55'], block: '#231222', seed: 6 }));
  a.define('safe', 2.4, 1, 130, (c, w, h) => piece(c, 'SAFE', 0, 0, w, h, { fill: ['#e6d487', '#d4a045', '#bb6231'], block: '#2a1a16', drips: false }));
  a.define('boss', 1.5, 1.75, 160, (c, w) => boss(c, w * 0.12, 24, w / 122));
  a.define('tag-allow', 0.9, 0.3, 120, tag('allow it', '#7fc4ae'));
  a.define('tag-bare', 0.9, 0.3, 120, tag('bare long', '#d487a4'));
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
