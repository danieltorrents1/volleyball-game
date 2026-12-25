// Everything in the pub that is painted rather than built: wallpaper, floors, signs, pictures, glass.
// All of it is drawn with canvas calls when the arena is built, so nothing has to be downloaded.
import { seeded } from '../kit.js';
import { Atlas } from './pub-flat.js';

const TAU = Math.PI * 2;
const INK = '#21141a';
const GOLD = '#f2c050';
const CREAM = '#f3e3bd';
const BOTTLE = '#17392f';
const NARROW = '"Archivo Narrow", "Arial Narrow", sans-serif';
const CABIN = 'Cabin, "Trebuchet MS", sans-serif';

export const BEERS = [
  { key: 'stump', name: ['STUMP', 'STOUT'], hex: '#2b2230', trim: '#e8b24a' },
  { key: 'elbow', name: ['ELBOW', 'GREASE'], hex: '#c8452f', trim: '#ffe3a0' },
  { key: 'legs', name: ['LAST', 'LEGS'], hex: '#24598a', trim: '#f4e4bd' },
  { key: 'hop', name: ['HOP', 'ALONG'], hex: '#4c8a3c', trim: '#ffe28a' },
  { key: 'mild', name: ['BLOODY', 'MILD'], hex: '#8c1f33', trim: '#f2c050' },
  { key: 'armless', name: ['ARMLESS', 'ALE'], hex: '#e0a030', trim: '#4a1f1a' },
];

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
const oval = (c, x, y, rx, ry, color, line, ink) => shape(c, color, () => c.ellipse(x, y, rx, ry, 0, 0, TAU), line, ink);

function round(c, x, y, w, h, r, color, line, ink) {
  shape(c, color, () => {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }, line, ink);
}

/** Straight-sided shape through [x, y] points. */
const poly = (c, points, color, line, ink) => shape(c, color, () => {
  points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}, line, ink);

/** Soft curve through [x, y] points, open or closed. */
function curve(c, points, color, line, ink, closed = false) {
  shape(c, color, () => {
    const n = points.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const start = closed ? mid(points[n - 1], points[0]) : points[0];
    c.moveTo(start[0], start[1]);
    for (let i = closed ? 0 : 1; i < n; i++) {
      const next = closed || i < n - 1 ? mid(points[i], points[(i + 1) % n]) : points[i];
      c.quadraticCurveTo(points[i][0], points[i][1], next[0], next[1]);
    }
  }, line, ink);
}

/** Several shapes with one outline round the lot: how a hand gets its fingers. Each path draws itself. */
function merged(c, color, line, ink, ...paths) {
  for (const path of paths) shape(c, null, path, line * 2, ink);
  for (const path of paths) shape(c, color, path);
}

/** The path of a finger from (x0, y0) to (x1, y1), r wide. */
const finger = (c, x0, y0, x1, y1, r) => () => {
  const a = Math.atan2(y1 - y0, x1 - x0);
  c.arc(x0, y0, r, a + Math.PI / 2, a - Math.PI / 2);
  c.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2);
  c.closePath();
};

function fade(c, x0, y0, x1, y1, ...colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
  return g;
}

function glowing(c, x, y, r, ...colors) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
  return g;
}

/**
 * One line of lettering centred on (x, y): capitals are h pixels tall and the line is squeezed to fit w.
 * `shade` = [dx, dy, colour] is a painted block shadow, `track` spreads the letters.
 */
function words(c, text, x, y, w, h, color, { font = NARROW, line = 0, ink = INK, shade = null, track = 0, widest = 1.2 } = {}) {
  c.save();
  c.font = `700 ${h / 0.7}px ${font}`;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.lineJoin = 'round';
  const chars = track ? [...text] : [text];
  const widths = chars.map((k) => c.measureText(k).width + track * h);
  const total = widths.reduce((a, b) => a + b, 0) - track * h;
  const k = Math.min(widest, w / total);
  c.translate(x - (total * k) / 2, y + h / 2);
  c.scale(k, 1);
  const each = (draw) => {
    let at = 0;
    chars.forEach((ch, i) => {
      draw(ch, at);
      at += widths[i];
    });
  };
  if (shade) {
    const steps = Math.max(1, Math.round(Math.hypot(shade[0], shade[1])));
    c.fillStyle = shade[2];
    for (let i = steps; i > 0; i--) each((ch, at) => c.fillText(ch, at + (shade[0] * i) / steps / k, (shade[1] * i) / steps));
  }
  if (line) {
    c.lineWidth = line * 2;
    c.strokeStyle = ink;
    each((ch, at) => c.strokeText(ch, at, 0));
  }
  c.fillStyle = color;
  each((ch, at) => c.fillText(ch, at, 0));
  c.restore();
}

/** Chalk: two thin uneven coats, so the board shows through. */
function chalk(c, text, x, y, w, h, color = '#f4f0e4', o = {}) {
  c.save();
  c.globalAlpha = 0.55;
  words(c, text, x + 0.7, y + 0.6, w, h, color, { font: CABIN, widest: 1.1, ...o });
  c.globalAlpha = 0.85;
  words(c, text, x, y, w, h, color, { font: CABIN, widest: 1.1, ...o });
  c.restore();
}

/** Draws a figure four times round the corners of a tile, so that it carries on across the joins. */
function corners(w, h, draw) {
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) draw(x, y);
}

// ------------------------------------------------------------------------------------------------
// The house emblem: a severed arm, still holding its drink

/**
 * An arm pointing up from (x, y), `n` pixels long, turned by `turn`. It ends in a clean cartoon cut.
 * `line` is the ink width. `mono` replaces every colour with one, for etched glass; null leaves only the
 * outlines, for chalk.
 */
function arm(c, x, y, n, turn, { sleeve = '#b3262e', cuff = CREAM, skin = '#f2bd92', pint = true, line = 0, ink = INK, flip = 1, mono } = {}) {
  const tone = (color) => (mono === undefined ? color : mono);
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(n * flip, n);
  const l = line / n;
  if (pint) {
    poly(c, [[-0.2, -1.42], [0.2, -1.42], [0.155, -0.84], [-0.155, -0.84]], tone('#e39a2c'), l, ink);
    if (mono === undefined) poly(c, [[-0.2, -1.42], [-0.08, -1.42], [-0.07, -0.84], [-0.155, -0.84]], '#f6c04e');
    curve(c, [[-0.23, -1.36], [-0.21, -1.54], [-0.07, -1.52], [0, -1.6], [0.1, -1.52], [0.22, -1.52], [0.23, -1.36], [0, -1.33]], tone('#fff6e2'), l, ink, true);
  }
  poly(c, [[-0.19, 0], [-0.155, -0.66], [0.155, -0.66], [0.19, 0]], tone(sleeve), l, ink);
  if (mono === undefined) poly(c, [[0.05, 0], [0.05, -0.66], [0.155, -0.66], [0.19, 0]], 'rgba(20,5,20,0.28)');
  oval(c, 0, 0, 0.19, 0.075, tone('#d5303f'), l, ink);
  oval(c, 0, 0, 0.075, 0.032, tone('#fff3da'), l * 0.7, ink);
  round(c, -0.19, -0.79, 0.38, 0.15, 0.04, tone(cuff), l, ink);
  round(c, -0.17, -1.13, 0.34, 0.35, 0.11, tone(skin), l, ink);
  for (const k of [-1.045, -0.96, -0.875]) shape(c, null, () => { c.moveTo(-0.17, k); c.lineTo(0.03, k); }, l * 0.8, ink);
  round(c, 0.03, -1.1, 0.13, 0.27, 0.06, tone(skin), l * 0.8, ink);
  c.restore();
}

/** The path of the shield, centred on (x, y); k = 1 makes it 86 pixels tall. */
const shield = (c, x, y, k) => () => {
  const p = [[-34, -34], [-12, -38], [0, -42], [12, -38], [34, -34], [35, -4], [26, 22], [16, 36], [0, 44], [-16, 36], [-26, 22], [-35, -4], [-34, -34]].map(([a, b]) => [x + a * k, y + b * k]);
  c.moveTo(...p[0]);
  for (let i = 1; i < p.length; i += 2) c.quadraticCurveTo(...p[i], ...p[i + 1]);
};

/** The two arms of the coat of arms, crossed at the wrist. */
function crossed(c, x, y, k, line, o = {}) {
  arm(c, x + 30 * k, y + 33 * k, 52 * k, -0.86, { line, sleeve: '#2f5fa8', flip: -1, ...o });
  arm(c, x - 30 * k, y + 33 * k, 52 * k, 0.86, { line, ...o });
}

/** The coat of arms, in the most literal sense. */
function crest(c, x, y, n, line = 2) {
  const k = n / 100;
  const at = (points) => points.map(([a, b]) => [x + a * k, y + b * k]);
  shape(c, GOLD, shield(c, x, y, k), line * 2.6);
  c.save();
  c.beginPath();
  shield(c, x, y, k)();
  c.clip();
  rect(c, x - 40 * k, y - 50 * k, 40 * k, 100 * k, '#1d4d63');
  rect(c, x, y - 50 * k, 40 * k, 100 * k, '#f0dcae');
  c.restore();
  shape(c, null, shield(c, x, y, k), line * 2.6, '#c98d2c');
  shape(c, null, shield(c, x, y, k), line);
  crossed(c, x, y, k, line);
  for (const s of [-1, 1]) poly(c, at([[s * 52, 41], [s * 45, 52], [s * 52, 62], [s * 33, 58], [s * 33, 44]]), '#8c2230', line);
  round(c, x - 40 * k, y + 41 * k, 80 * k, 19 * k, 4 * k, '#c43a42', line);
  words(c, '\u2019ARMLESS FUN', x, y + 50.5 * k, 70 * k, 9.5 * k, CREAM);
}

// ------------------------------------------------------------------------------------------------
// Tiles for floors and walls. Quiet on purpose: fighters are read against them.

function boards(c, w, h) {
  const rnd = seeded(5);
  const n = 11;
  const bw = w / n;
  const tones = ['#96643f', '#8f5e3b', '#9b6943', '#8a5a39', '#946241'];
  for (let i = 0; i < n; i++) {
    const cut = h * (0.12 + 0.76 * rnd());
    const base = tones[Math.floor(rnd() * tones.length)];
    const other = tones[Math.floor(rnd() * tones.length)];
    rect(c, i * bw, 0, bw + 1, h, base);
    rect(c, i * bw, cut, bw + 1, h, other);
    // The grain only runs along part of a plank, so it never crosses the join of two tiles.
    for (let j = 0; j < 7; j++) {
      const x = (i + 0.14 + 0.72 * rnd()) * bw;
      const y = h * (0.04 + rnd() * 0.6);
      const l = h * (0.08 + rnd() * 0.26);
      if (y < cut && y + l > cut) continue;
      curve(c, [[x, y], [x + (rnd() - 0.5) * 5, y + l * 0.4], [x + (rnd() - 0.5) * 6, y + l]], null, 1.4, 'rgba(82,44,28,0.2)');
    }
    rect(c, i * bw + 1.5, 0, 1.6, h, 'rgba(255,214,150,0.16)');
    rect(c, i * bw - 1.2, 0, 2.6, h, 'rgba(58,28,20,0.62)');
    rect(c, i * bw, cut - 1.2, bw, 2.4, 'rgba(58,28,20,0.62)');
    for (const s of [-1, 1]) for (const e of [0.22, 0.78]) disc(c, (i + e) * bw, cut + s * 7, 1.7, 'rgba(52,26,20,0.6)');
  }
}

/** Wine red with roses on a trellis: middling light, so that dark trousers and pale socks both show up. */
function carpet(c, w, h) {
  const [ground, trellis, leaf, heart, bud] = ['#83494b', '#8f5452', '#97605a', '#a87462', '#74403f'];
  rect(c, 0, 0, w, h, ground);
  for (const s of [1, -1]) {
    for (let i = -2; i < 3; i++) shape(c, null, () => { c.moveTo(w * i * 0.5, 0); c.lineTo(w * (i * 0.5 + s), h); c.moveTo(w * (i * 0.5 + 1), 0); c.lineTo(w * (i * 0.5 + 1 + s), h); }, w * 0.014, trellis);
  }
  const rose = (x, y, r, color, middle) => {
    for (let i = 0; i < 8; i++) {
      const l = i % 2 ? r * 0.66 : r;
      c.save();
      c.translate(x, y);
      c.rotate((i * TAU) / 8);
      curve(c, [[0, 0], [l * 0.36, -l * 0.45], [0, -l], [-l * 0.36, -l * 0.45]], color, 0, INK, true);
      c.restore();
    }
    disc(c, x, y, r * 0.2, middle);
  };
  corners(w, h, (x, y) => rose(x, y, w * 0.17, leaf, heart));
  rose(w / 2, h / 2, w * 0.17, leaf, heart);
  for (const [x, y] of [[0, h / 2], [w, h / 2], [w / 2, 0], [w / 2, h]]) rose(x, y, w * 0.09, bud, leaf);
}

export const CARPET_EDGE = '#4a2a36';
export const CARPET_GOLD = '#c0914a';

function carpetEdge(c, w, h) {
  rect(c, 0, 0, w, h, CARPET_EDGE);
  rect(c, 0, 0, w, h * 0.08, '#34202a');
  rect(c, 0, h * 0.16, w, h * 0.09, CARPET_GOLD);
  rect(c, 0, h * 0.82, w, h * 0.07, CARPET_GOLD);
  for (let i = 0; i < 2; i++) {
    const x = (i + 0.5) * (w / 2);
    poly(c, [[x, h * 0.36], [x + w * 0.09, h * 0.54], [x, h * 0.72], [x - w * 0.09, h * 0.54]], '#a56c4c');
    poly(c, [[x, h * 0.45], [x + w * 0.045, h * 0.54], [x, h * 0.63], [x - w * 0.045, h * 0.54]], CARPET_EDGE);
  }
  for (let i = 0; i < 3; i++) disc(c, (i * w) / 2, h * 0.54, h * 0.05, '#a56c4c');
}

/** Damask. Look closely and the leaves are two arms raising a glass. */
function wallpaper(c, w, h) {
  rect(c, 0, 0, w, h, '#a67b45');
  const tone = '#956b3b';
  const motif = (x, y) => {
    const k = w / 100;
    for (const s of [-1, 1]) {
      const at = (points) => points.map(([a, b]) => [x + s * a * k, y + b * k]);
      curve(c, at([[2, 30], [18, 24], [26, 8], [20, -8], [9, -14], [12, -2], [15, 8], [8, 18], [2, 20]]), tone, 0, INK, true);
      curve(c, at([[22, 24], [33, 14], [38, 0], [31, 4], [25, 13]]), tone, 0, INK, true);
      curve(c, at([[7, 38], [20, 34], [28, 25], [16, 29], [6, 32]]), tone, 0, INK, true);
      disc(c, x + s * 9 * k, y - 17 * k, 3.6 * k, tone);
    }
    poly(c, [[x - 7 * k, y - 38 * k], [x + 7 * k, y - 38 * k], [x + 5 * k, y - 19 * k], [x - 5 * k, y - 19 * k]], tone);
    oval(c, x, y - 40 * k, 8.4 * k, 4.4 * k, tone);
    disc(c, x, y + 2 * k, 4 * k, tone);
    poly(c, [[x, y + 26 * k], [x + 4 * k, y + 36 * k], [x, y + 47 * k], [x - 4 * k, y + 36 * k]], tone);
  };
  corners(w, h, motif);
  motif(w / 2, h / 2);
}

function plaster(c, w, h) {
  rect(c, 0, 0, w, h, '#b9935f');
  const rnd = seeded(9);
  for (let i = 0; i < 14; i++) oval(c, w * (0.2 + 0.6 * rnd()), h * (0.2 + 0.6 * rnd()), w * 0.13 * rnd(), h * 0.1 * rnd(), rnd() > 0.5 ? 'rgba(255,224,160,0.07)' : 'rgba(90,50,30,0.07)');
}

function woodgrain(c, w, h) {
  rect(c, 0, 0, w, h, '#ffffff');
  const rnd = seeded(31);
  for (let i = 0; i < 26; i++) {
    const y = h * rnd();
    const a = (rnd() - 0.5) * h * 0.05;
    const x0 = w * rnd() * 0.5;
    const x1 = x0 + w * (0.2 + rnd() * 0.3);
    curve(c, [[x0, y], [(x0 + x1) / 2, y + a], [x1, y]], null, 1 + rnd() * 1.6, `rgba(90,30,20,${0.1 + rnd() * 0.16})`);
  }
}

// ------------------------------------------------------------------------------------------------
// Signs

function fascia(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#1f4c3e', '#123128'));
  c.strokeStyle = GOLD;
  c.lineWidth = h * 0.035;
  c.strokeRect(h * 0.1, h * 0.12, w - h * 0.2, h * 0.76);
  const gold = fade(c, 0, h * 0.2, 0, h * 0.8, '#fff0b4', '#f6c855', '#d38f2a');
  words(c, 'THE SEVERED ARMS', w / 2, h * 0.5, w * 0.62, h * 0.52, gold, { line: h * 0.03, ink: '#2a130c', shade: [h * 0.05, h * 0.06, '#08170f'], track: 0.16 });
  for (const s of [-1, 1]) {
    words(c, s < 0 ? 'FREE HOUSE' : 'FINE ALES', w / 2 + s * w * 0.415, h * 0.5, w * 0.095, h * 0.24, CREAM, { track: 0.08 });
    for (const k of [0.355, 0.476]) {
      const x = w / 2 + s * w * k;
      poly(c, [[x, h * 0.33], [x + h * 0.09, h * 0.5], [x, h * 0.67], [x - h * 0.09, h * 0.5]], GOLD);
    }
  }
}

function hangingSign(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#25564a', '#143a30'));
  c.strokeStyle = GOLD;
  c.lineWidth = w * 0.02;
  c.strokeRect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09);
  words(c, 'THE SEVERED', w / 2, h * 0.125, w * 0.78, h * 0.082, GOLD, { line: 1.5, shade: [2, 2.5, '#0a1c16'], track: 0.06 });
  crest(c, w / 2, h * 0.47, w * 0.72, 2.4);
  words(c, 'ARMS', w / 2, h * 0.885, w * 0.5, h * 0.09, GOLD, { line: 1.5, shade: [2, 2.5, '#0a1c16'], track: 0.3 });
}

function pumpClip(beer) {
  return (c, w, h) => {
    rect(c, 0, 0, w, h, beer.trim);
    rect(c, w * 0.05, h * 0.045, w * 0.9, h * 0.91, beer.hex);
    disc(c, w / 2, h * 0.3, w * 0.24, beer.trim);
    arm(c, w * 0.5, h * 0.45, h * 0.18, 0.2, { sleeve: beer.hex, line: 1, cuff: '#ffffff' });
    words(c, beer.name[0], w / 2, h * 0.65, w * 0.82, h * 0.15, beer.trim, { widest: 1.3 });
    words(c, beer.name[1], w / 2, h * 0.84, w * 0.74, h * 0.12, '#ffffff', { widest: 1.3 });
  };
}

function towel(text, base, band) {
  return (c, w, h) => {
    rect(c, 0, 0, w, h, base);
    rect(c, 0, h * 0.09, w, h * 0.09, band);
    rect(c, 0, h * 0.82, w, h * 0.09, band);
    words(c, text, w / 2, h * 0.5, w * 0.84, h * 0.34, '#f8ecd2', { line: 1 });
    for (let i = 0; i < w; i += 4) rect(c, i, 0, 1.4, h, 'rgba(0,0,0,0.07)');
  };
}

function board(c, w, h) {
  rect(c, 0, 0, w, h, '#25302d');
  const rnd = seeded(12);
  for (let i = 0; i < 9; i++) {
    c.save();
    c.translate(w * rnd(), h * rnd());
    c.rotate(rnd() * 0.6 - 0.3);
    oval(c, 0, 0, w * (0.1 + 0.2 * rnd()), h * 0.03, 'rgba(230,240,230,0.05)');
    c.restore();
  }
}

function quiz(c, w, h) {
  board(c, w, h);
  chalk(c, 'QUIZ NIGHT', w / 2, h * 0.12, w * 0.86, h * 0.095, '#ffd867', { font: NARROW });
  curve(c, [[w * 0.1, h * 0.195], [w * 0.4, h * 0.205], [w * 0.7, h * 0.19], [w * 0.9, h * 0.2]], null, 2.4, '#f08fa0');
  chalk(c, 'Thursdays, 8 till late', w / 2, h * 0.255, w * 0.8, h * 0.04);
  chalk(c, 'ENTRY', w * 0.27, h * 0.37, w * 0.4, h * 0.042, '#9fdcf2');
  chalk(c, 'an arm', w * 0.27, h * 0.44, w * 0.4, h * 0.04);
  chalk(c, 'and a leg', w * 0.27, h * 0.505, w * 0.4, h * 0.04);
  arm(c, w * 0.7, h * 0.555, h * 0.13, 0.22, { mono: null, line: 2.2, ink: '#f4f0e4' });
  shape(c, null, () => { c.moveTo(w * 0.12, h * 0.6); c.lineTo(w * 0.88, h * 0.595); }, 1.6, 'rgba(244,240,228,0.6)');
  chalk(c, '1st prize: \u00a350', w / 2, h * 0.67, w * 0.78, h * 0.044, '#ffd867');
  chalk(c, '2nd prize: a pie', w / 2, h * 0.745, w * 0.78, h * 0.04);
  chalk(c, '3rd prize: your arm back', w / 2, h * 0.82, w * 0.84, h * 0.04);
  chalk(c, 'No phones. No swords.', w / 2, h * 0.915, w * 0.66, h * 0.032, '#f08fa0');
}

function specials(c, w, h) {
  board(c, w, h);
  chalk(c, 'TODAY\u2019S GRUB', w / 2, h * 0.11, w * 0.84, h * 0.075, '#ffd867', { font: NARROW });
  curve(c, [[w * 0.12, h * 0.18], [w * 0.5, h * 0.19], [w * 0.88, h * 0.178]], null, 2, '#9fdcf2');
  [['Finger food', '4.50', 0.28], ['Leg of lamb', '9.00', 0.385], ['Elbow pasta', '7.00', 0.49], ['Cold shoulder', '3.00', 0.595], ['Knuckle', '', 0.7], ['sandwich', 'FREE', 0.78]].forEach(([dish, price, y], i) => {
    chalk(c, dish, w * 0.37, h * y, w * 0.54, h * 0.046, i > 3 ? '#f7a8b4' : undefined);
    if (price) chalk(c, price, w * 0.82, h * y, w * 0.24, h * 0.046, i === 5 ? '#ffd867' : '#c9e8b0');
  });
  chalk(c, 'Soup of the day: gin', w / 2, h * 0.92, w * 0.8, h * 0.042, '#9fdcf2');
}

const BRASS = ['#f0cb72', '#c99a3c'];
const PAPER = ['#f4e8cc', '#e6d6b2'];

/** A small notice: one line of lettering for every entry of `lines`. `bg` runs from top to bottom. */
function plaque(lines, bg = BRASS, color = '#3a1d10') {
  return (c, w, h) => {
    rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, ...bg));
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.4, h * 0.04);
    c.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82);
    lines.forEach((t, i) => words(c, t, w / 2, (h * (i + 0.75)) / (lines.length + 0.5), w * 0.84, (h * 0.52) / lines.length, color, { track: 0.05 }));
  };
}

function lostArm(c, w, h) {
  rect(c, 0, 0, w, h, '#efe2c2');
  words(c, 'LOST', w / 2, h * 0.14, w * 0.8, h * 0.15, '#b3262e');
  arm(c, w * 0.5, h * 0.72, h * 0.34, 0.12, { line: 1.8, pint: false, sleeve: '#3f6fb0' });
  words(c, 'ONE LEFT ARM', w / 2, h * 0.81, w * 0.84, h * 0.055, INK);
  words(c, 'IF FOUND, PLEASE HAND IN', w / 2, h * 0.9, w * 0.86, h * 0.045, INK);
}

function beamSign(c, w, h) {
  rect(c, 0, 0, w, h, '#efe0b8');
  c.strokeStyle = '#8c1f26';
  c.lineWidth = h * 0.05;
  c.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82);
  words(c, 'MIND YOUR HEAD', w / 2, h * 0.5, w * 0.86, h * 0.48, '#8c1f26', { track: 0.06 });
}

// ------------------------------------------------------------------------------------------------
// Pictures for the walls

/** The house portrait, in dark oils: the founder, or what is left of him, waving to his public. */
function founder(c, w, h) {
  rect(c, 0, 0, w, h, glowing(c, w * 0.5, h * 0.36, h * 0.72, '#a3824c', '#5f4630', '#2c1d1a'));
  // A swag of curtain in the corner, as every sitter of quality was given.
  poly(c, [[0, 0], [w * 0.34, 0], [w * 0.2, h * 0.22], [w * 0.13, h * 0.56], [0, h * 0.62]], '#7a2028', 2);
  curve(c, [[w * 0.24, 0], [w * 0.15, h * 0.2], [w * 0.06, h * 0.56]], null, 5, '#a53a3c');
  curve(c, [[w * 0.12, 0], [w * 0.07, h * 0.22], [0, h * 0.5]], null, 5, '#5a161f');
  rect(c, 0, h * 0.84, w, h * 0.16, '#4a2e24');
  rect(c, 0, h * 0.84, w, h * 0.018, '#a06a42');
  curve(c, [[w * 0.16, h * 0.84], [w * 0.5, h * 0.8], [w * 0.84, h * 0.84], [w * 0.9, h * 0.91], [w * 0.5, h * 0.96], [w * 0.1, h * 0.91]], '#2f6f66', 2.6, INK, true);
  for (const x of [0.11, 0.89]) poly(c, [[w * x, h * 0.9], [w * (x + 0.035), h * 0.985], [w * (x - 0.035), h * 0.985]], GOLD, 1.8);
  const s = w / 100;
  c.save();
  c.translate(w * 0.5, h * 0.86);
  c.rotate(0.05);
  c.scale(s, s);
  const line = 1.15;
  // Dress uniform: gold braid, three medals and a lace cuff.
  poly(c, [[-17, 0], [-15, -46], [15, -46], [17, 0]], '#b3262e', line * 1.6);
  poly(c, [[7, 0], [6, -46], [15, -46], [17, 0]], 'rgba(30,5,20,0.3)');
  for (const y of [-40, -35.5]) shape(c, null, () => { c.moveTo(-15.2, y); c.lineTo(15.2, y); }, 2, GOLD);
  for (const [x, hue] of [[-9, '#3b7fc4'], [0, '#f3e3bd'], [9, '#3a8f55']]) {
    rect(c, x - 2.4, -27, 4.8, 8, hue, line * 0.8);
    disc(c, x, -15.6, 3.6, GOLD, line * 0.8);
  }
  oval(c, 0, 0, 17, 5, '#d5303f', line * 1.4);
  oval(c, 0, 0, 6.6, 2.1, '#fff3da', line);
  curve(c, [[-16, -45], [-20, -51], [-15, -58], [-7, -55], [0, -59], [7, -55], [15, -58], [20, -51], [16, -45], [8, -48], [0, -45], [-8, -48]], '#fbf4e4', line * 1.4, INK, true);
  // An open hand, thumb out, ring on.
  merged(c, '#f2bd92', line * 1.4, INK,
    () => c.ellipse(0, -66, 12.5, 12, 0, 0, TAU),
    finger(c, -8.6, -70, -13.4, -90, 3.5),
    finger(c, -3, -74, -4.8, -97, 3.7),
    finger(c, 3.2, -74, 4.4, -96.5, 3.7),
    finger(c, 8.8, -71, 12.8, -88, 3.4),
    finger(c, 9, -62, 22, -72, 3.8));
  curve(c, [[-7, -62], [-1, -66.5], [7, -64]], null, line, '#b9764e');
  curve(c, [[-8.6, -68], [0, -71.5], [8, -69.5]], null, line, '#b9764e');
  c.translate(3.7, -83);
  c.rotate(0.05);
  round(c, -4.6, -2, 9.2, 4, 1.4, GOLD, line);
  disc(c, 0, 0, 2.8, '#c93238', line);
  c.restore();
}

/** Pub walls need a fish. This one lost the argument. */
function pike(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#9fc3b4', '#d8d9a8'));
  for (let i = 0; i < 9; i++) curve(c, [[w * (0.04 + i * 0.115), h], [w * (0.06 + i * 0.11), h * 0.7], [w * (0.02 + i * 0.12), h * 0.5]], null, 3, i % 2 ? '#5f8a55' : '#7ba262');
  const at = (points) => points.map(([x, y]) => [w * x, h * y]);
  poly(c, at([[0.84, 0.46], [0.95, 0.22], [0.92, 0.5], [0.95, 0.74], [0.84, 0.54]]), '#8a7a3a', 2);
  poly(c, at([[0.66, 0.36], [0.74, 0.16], [0.78, 0.4]]), '#8a7a3a', 2);
  curve(c, at([[0.05, 0.5], [0.2, 0.36], [0.5, 0.27], [0.76, 0.36], [0.88, 0.5], [0.74, 0.64], [0.46, 0.7], [0.2, 0.62]]), '#5f7a42', 2.4, INK, true);
  curve(c, at([[0.12, 0.54], [0.46, 0.56], [0.86, 0.52], [0.7, 0.64], [0.46, 0.69], [0.2, 0.61]]), '#d9d29a', 0, INK, true);
  for (let i = 0; i < 9; i++) oval(c, w * (0.32 + i * 0.055), h * (0.43 + (i % 2) * 0.07), w * 0.014, h * 0.03, '#a9b86a');
  shape(c, null, () => { c.moveTo(w * 0.06, h * 0.51); c.lineTo(w * 0.17, h * 0.53); }, 2);
  for (let i = 0; i < 4; i++) poly(c, at([[0.075 + i * 0.022, 0.515], [0.085 + i * 0.022, 0.57], [0.095 + i * 0.022, 0.52]]), '#ffffff');
  disc(c, w * 0.17, h * 0.43, h * 0.05, '#ffffff', 1.6);
  disc(c, w * 0.17, h * 0.43, h * 0.022, INK);
  round(c, w * 0.33, h * 0.84, w * 0.34, h * 0.13, 3, GOLD, 1.4);
  words(c, 'WON ON POINTS, 1987', w / 2, h * 0.905, w * 0.31, h * 0.065, INK);
}

function river(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#f2c98a', '#e08f63', '#7d5a78'));
  disc(c, w * 0.7, h * 0.42, h * 0.13, '#fff0c0');
  for (const [x, a, b] of [[0.04, 0.2, 0.3], [0.2, 0.12, 0.42], [0.31, 0.16, 0.24], [0.8, 0.2, 0.34]]) rect(c, w * x, h * (0.68 - b), w * a, h * b, '#5b4468');
  disc(c, w * 0.42, h * 0.46, h * 0.13, '#5b4468');
  rect(c, w * 0.33, h * 0.46, w * 0.18, h * 0.24, '#5b4468');
  rect(c, w * 0.415, h * 0.24, w * 0.012, h * 0.12, '#5b4468');
  rect(c, 0, h * 0.68, w, h * 0.32, '#46506e');
  for (let i = 0; i < 7; i++) rect(c, w * (0.58 + ((i * 0.37) % 0.24)), h * (0.72 + i * 0.036), w * (0.1 - i * 0.008), 2, '#f2b878');
}

function pigeon(c, w, h) {
  rect(c, 0, 0, w, h, glowing(c, w / 2, h * 0.4, h * 0.8, '#5f7f86', '#2b3f4a'));
  curve(c, [[w * 0.06, h], [w * 0.14, h * 0.66], [w * 0.5, h * 0.52], [w * 0.86, h * 0.66], [w * 0.94, h]], '#a32b35', 2.2, INK, true);
  for (const x of [0.36, 0.64]) for (const y of [0.74, 0.88]) disc(c, w * x, h * y, w * 0.03, GOLD, 1);
  rect(c, w * 0.12, h * 0.66, w * 0.16, h * 0.05, GOLD, 1.2);
  rect(c, w * 0.72, h * 0.66, w * 0.16, h * 0.05, GOLD, 1.2);
  curve(c, [[w * 0.36, h * 0.66], [w * 0.34, h * 0.4], [w * 0.5, h * 0.24], [w * 0.66, h * 0.36], [w * 0.66, h * 0.64], [w * 0.5, h * 0.7]], '#8c97ab', 2.2, INK, true);
  curve(c, [[w * 0.36, h * 0.66], [w * 0.38, h * 0.52], [w * 0.5, h * 0.56], [w * 0.64, h * 0.52], [w * 0.66, h * 0.64], [w * 0.5, h * 0.7]], '#4d9a84', 0, INK, true);
  for (const x of [0.43, 0.59]) {
    disc(c, w * x, h * 0.4, w * 0.045, '#ff9a3c', 1.4);
    disc(c, w * x, h * 0.4, w * 0.018, INK);
  }
  poly(c, [[w * 0.47, h * 0.44], [w * 0.55, h * 0.44], [w * 0.51, h * 0.53]], '#efe2c2', 1.4);
  curve(c, [[w * 0.3, h * 0.27], [w * 0.5, h * 0.2], [w * 0.72, h * 0.27], [w * 0.64, h * 0.08], [w * 0.38, h * 0.08]], '#23202c', 2, INK, true);
  rect(c, w * 0.35, h * 0.2, w * 0.31, h * 0.03, GOLD);
}

function darts(c, w, h) {
  rect(c, 0, 0, w, h, '#cdb995');
  rect(c, 0, h * 0.72, w, h * 0.28, '#8f7a5c');
  const tones = ['#6d5a48', '#58493d', '#7d6852', '#4a3e37', '#66543f'];
  tones.forEach((t, i) => {
    const x = w * (0.14 + i * 0.18);
    const y = h * (0.4 + (i % 2) * 0.05);
    round(c, x - w * 0.075, y + h * 0.1, w * 0.15, h * 0.5, 5, t, 1.4);
    disc(c, x, y, w * 0.05, '#e6d2ac', 1.4);
    rect(c, x - w * 0.055, y - h * 0.11, w * 0.11, h * 0.045, t);
  });
  rect(c, 0, h * 0.86, w, h * 0.14, '#efe2c2');
  words(c, 'DARTS TEAM 1987: 3 ARMS, 2 TROPHIES', w / 2, h * 0.93, w * 0.92, h * 0.065, INK);
}

function boxing(c, w, h) {
  rect(c, 0, 0, w, h, '#e8b84c');
  rect(c, 0, 0, w, h * 0.22, '#b3262e');
  words(c, 'TONIGHT!', w / 2, h * 0.11, w * 0.84, h * 0.12, '#fff3d6', { line: 1.4 });
  words(c, 'BIG REG', w * 0.5, h * 0.33, w * 0.8, h * 0.1, INK);
  words(c, 'v', w * 0.5, h * 0.44, w * 0.2, h * 0.06, '#b3262e', { font: CABIN });
  words(c, 'THE DOOR', w * 0.5, h * 0.55, w * 0.84, h * 0.1, INK);
  for (const s of [-1, 1]) {
    const x = w * (0.5 + s * 0.17);
    round(c, x - w * 0.13, h * 0.64, w * 0.26, h * 0.17, w * 0.08, '#b3262e', 1.8);
    round(c, x - s * w * 0.15 - w * 0.045, h * 0.7, w * 0.09, h * 0.09, w * 0.04, '#b3262e', 1.6);
    rect(c, x - w * 0.09, h * 0.8, w * 0.18, h * 0.05, '#fff3d6', 1.4);
  }
  words(c, 'BERMONDSEY BATHS', w / 2, h * 0.92, w * 0.86, h * 0.055, INK);
}

function sheetMusic(c, w, h) {
  rect(c, 0, 0, w, h, '#f6ecd0');
  rect(c, w * 0.495, 0, w * 0.01, h, '#b9a67e');
  words(c, 'KNEES UP, ELBOWS OUT', w * 0.25, h * 0.12, w * 0.42, h * 0.07, INK);
  const rnd = seeded(3);
  for (const x of [0.05, 0.55]) {
    for (let j = 0; j < 4; j++) {
      const y = h * (0.26 + j * 0.18);
      for (let i = 0; i < 4; i++) rect(c, w * x, y + i * h * 0.024, w * 0.4, 1, '#6b5a48');
      for (let i = 0; i < 6; i++) disc(c, w * (x + 0.04 + i * 0.062), y + h * 0.075 * rnd(), h * 0.018, INK);
    }
  }
}

// ------------------------------------------------------------------------------------------------
// Behind the bar

/** Dim silvered glass: a cool sheen, a few blurred lamps, and etching round the edge. */
function mirror(emblem) {
  return (c, w, h) => {
    rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#4b6670', '#6d7f7c', '#8a7a5c'));
    const rnd = seeded(emblem ? 4 : 8);
    for (let i = 0; i < 9; i++) {
      const x = w * rnd();
      const y = h * (0.1 + 0.5 * rnd());
      const r = h * (0.08 + 0.12 * rnd());
      disc(c, x, y, r, glowing(c, x, y, r, 'rgba(255,214,130,0.75)', 'rgba(255,190,90,0)'));
    }
    for (const [x, t] of [[0.12, 0.1], [0.27, 0.03], [0.68, 0.14]]) {
      poly(c, [[w * x, h], [w * (x + t), h], [w * (x + t) + h * 0.5, 0], [w * x + h * 0.5, 0]], 'rgba(225,245,245,0.13)');
    }
    const e = h * 0.05;
    c.strokeStyle = 'rgba(240,226,180,0.75)';
    c.lineWidth = 2.4;
    c.strokeRect(e, e, w - 2 * e, h - 2 * e);
    if (!emblem) return;
    words(c, 'FINE ALES', w * 0.17, h * 0.42, w * 0.2, h * 0.085, GOLD, { line: 1.2 });
    words(c, '& FAIR FIGHTS', w * 0.17, h * 0.56, w * 0.21, h * 0.06, CREAM, { line: 1 });
    words(c, 'WINES', w * 0.83, h * 0.42, w * 0.18, h * 0.085, GOLD, { line: 1.2 });
    words(c, '& PLASTERS', w * 0.83, h * 0.56, w * 0.19, h * 0.06, CREAM, { line: 1 });
    crest(c, w * 0.5, h * 0.44, h * 0.8, 2.4);
  };
}

function fridge(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#e8f6ff', '#a9d3ea'));
  const hues = ['#3f8f4a', '#c8452f', '#e0a030', '#3a6fae', '#7a4a9a', '#2f8f86'];
  const rnd = seeded(21);
  for (let row = 0; row < 2; row++) {
    const y = h * (row ? 0.95 : 0.48);
    rect(c, 0, y, w, h * 0.035, '#6f8fa3');
    for (let i = 0; i < 9; i++) {
      const x = w * (0.02 + i * 0.109);
      const hue = hues[Math.floor(i / 3 + row * 2.4) % hues.length];
      const t = h * (0.3 + 0.03 * rnd());
      round(c, x, y - t, w * 0.09, t, 3, hue);
      rect(c, x + w * 0.025, y - t - h * 0.075, w * 0.04, h * 0.1, hue);
      rect(c, x + w * 0.02, y - t - h * 0.09, w * 0.05, h * 0.025, GOLD);
      rect(c, x, y - t * 0.62, w * 0.09, t * 0.3, '#fbf2dc');
      rect(c, x + w * 0.012, y - t * 0.96, w * 0.012, t * 0.9, 'rgba(255,255,255,0.45)');
    }
  }
}

function till(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#d9a441', '#a86f28'));
  const keys = ['#fbf2dc', '#fbf2dc', '#e06a5a', '#9fcbd8'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) disc(c, w * (0.14 + i * 0.145), h * (0.16 + j * 0.22), w * 0.052, keys[(i + j * 3) % 4 === 0 ? 2 : i === 5 ? 3 : 0], 1.6);
}

const label = (bg, fg, draw) => (c, w, h) => {
  rect(c, 0, 0, w, h, bg);
  rect(c, 0, h * 0.06, w, h * 0.06, fg);
  rect(c, 0, h * 0.88, w, h * 0.06, fg);
  draw(c, w, h, fg);
};

function barrelHead(c, w, h) {
  rect(c, 0, 0, w, h, '#a8713c');
  for (let i = 0; i < 6; i++) {
    rect(c, (i * w) / 6, 0, w / 6, h, i % 2 ? '#a06a37' : '#b27a43');
    rect(c, (i * w) / 6 - 1, 0, 2.2, h, 'rgba(50,24,16,0.65)');
  }
  words(c, 'STUMP', w / 2, h * 0.36, w * 0.62, h * 0.14, '#3a1d14');
  words(c, 'STOUT', w / 2, h * 0.54, w * 0.62, h * 0.14, '#3a1d14');
  words(c, 'E1', w / 2, h * 0.7, w * 0.3, h * 0.09, '#7c1f22');
}

// ------------------------------------------------------------------------------------------------
// Games

function dartboard(c, w, h) {
  const r = w / 2;
  disc(c, r, r, r, '#17141b');
  const slice = (i, a, b, color) => shape(c, color, () => {
    const t = ((i - 0.5) / 20) * TAU - Math.PI / 2;
    c.arc(r, r, r * a, t, t + TAU / 20);
    c.arc(r, r, r * b, t + TAU / 20, t, true);
    c.closePath();
  });
  for (let i = 0; i < 20; i++) {
    const odd = i % 2;
    slice(i, 0.08, 0.78, odd ? '#efe0bd' : '#231d24');
    slice(i, 0.44, 0.51, odd ? '#3a8f55' : '#c93238');
    slice(i, 0.71, 0.78, odd ? '#3a8f55' : '#c93238');
  }
  disc(c, r, r, r * 0.09, '#3a8f55');
  disc(c, r, r, r * 0.045, '#c93238');
  [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((n, i) => {
    const a = (i / 20) * TAU - Math.PI / 2;
    words(c, String(n), r + Math.cos(a) * r * 0.88, r + Math.sin(a) * r * 0.88, r * 0.17, r * 0.1, '#f0e6d2');
  });
}

function scores(c, w, h) {
  board(c, w, h);
  chalk(c, 'US', w * 0.27, h * 0.1, w * 0.3, h * 0.075, '#ffd867');
  chalk(c, 'THEM', w * 0.73, h * 0.1, w * 0.36, h * 0.075, '#9fdcf2');
  shape(c, null, () => { c.moveTo(w * 0.5, h * 0.04); c.lineTo(w * 0.51, h * 0.95); c.moveTo(w * 0.06, h * 0.17); c.lineTo(w * 0.94, h * 0.165); }, 2, '#f4f0e4');
  ['501', '441', '320', '180'].forEach((t, i) => {
    chalk(c, t, w * 0.27, h * (0.26 + i * 0.12), w * 0.3, h * 0.07);
    if (i < 3) shape(c, null, () => { c.moveTo(w * 0.1, h * (0.27 + i * 0.12)); c.lineTo(w * 0.43, h * (0.25 + i * 0.12)); }, 1.8, '#f4f0e4');
  });
  chalk(c, 'NO', w * 0.74, h * 0.34, w * 0.32, h * 0.08);
  chalk(c, 'ARMS', w * 0.74, h * 0.46, w * 0.36, h * 0.08);
  chalk(c, 'LEFT', w * 0.74, h * 0.58, w * 0.36, h * 0.08);
  chalk(c, 'winner buys', w * 0.5, h * 0.84, w * 0.7, h * 0.05, '#f08fa0');
}

function clock(c, w, h) {
  const r = w / 2;
  disc(c, r, r, r, '#f7ecd0');
  for (let i = 0; i < 12; i++) {
    c.save();
    c.translate(r, r);
    c.rotate((i / 12) * TAU);
    rect(c, -r * 0.03, -r * 0.92, r * 0.06, r * (i % 3 ? 0.12 : 0.22), INK);
    c.restore();
  }
  words(c, 'TIME, PLEASE', r, r * 1.42, r * 0.95, r * 0.13, '#8c1f26');
}

function banditTop(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#ff5a4a', '#c01f4a'));
  for (let i = 0; i < 16; i++) {
    const a = Math.PI + (i / 15) * Math.PI;
    poly(c, [[w / 2, h * 1.05], [w / 2 + Math.cos(a - 0.05) * w, h * 1.05 + Math.sin(a - 0.05) * w], [w / 2 + Math.cos(a + 0.05) * w, h * 1.05 + Math.sin(a + 0.05) * w]], 'rgba(255,210,90,0.32)');
  }
  words(c, 'ONE-ARMED', w / 2, h * 0.33, w * 0.84, h * 0.3, '#fff2c0', { line: 2.4, ink: '#4a0f26', shade: [2, 3, '#4a0f26'] });
  words(c, 'BANDIT', w / 2, h * 0.73, w * 0.76, h * 0.34, '#ffd23e', { line: 2.4, ink: '#4a0f26', shade: [2, 3, '#4a0f26'], widest: 1.5 });
}

function banditGlass(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#3b2a8c', '#7a2f9c', '#d8407a'));
  words(c, 'JACKPOT', w / 2, h * 0.13, w * 0.8, h * 0.13, '#ffd23e', { line: 1.8, ink: '#2a1040' });
  words(c, 'AN ARM AND A LEG', w / 2, h * 0.3, w * 0.84, h * 0.075, '#ffffff');
  ['5', '10', '20', '50'].forEach((t, i) => {
    const y = h * (0.47 + i * 0.13);
    round(c, w * 0.14, y - h * 0.05, w * 0.72, h * 0.1, h * 0.04, i === 3 ? '#ffd23e' : '#ff8fb8', 1.6, '#2a1040');
    words(c, `\u00a3${t}`, w / 2, y, w * 0.4, h * 0.065, '#2a1040');
  });
}

const SYMBOLS = {
  arm: (c, x, y, r) => arm(c, x, y + r * 0.72, r * 1.05, 0.2, { line: 1.6, pint: false }),
  pint: (c, x, y, r) => {
    poly(c, [[x - r * 0.42, y - r * 0.4], [x + r * 0.42, y - r * 0.4], [x + r * 0.32, y + r * 0.7], [x - r * 0.32, y + r * 0.7]], '#e39a2c', 1.6);
    round(c, x - r * 0.5, y - r * 0.68, r, r * 0.38, r * 0.16, '#fff6e2', 1.6);
  },
  cherry: (c, x, y, r) => {
    curve(c, [[x - r * 0.36, y + r * 0.2], [x - r * 0.1, y - r * 0.5], [x + r * 0.2, y - r * 0.7]], null, 2.4, '#3a8f55');
    curve(c, [[x + r * 0.36, y + r * 0.2], [x + r * 0.3, y - r * 0.4], [x + r * 0.2, y - r * 0.7]], null, 2.4, '#3a8f55');
    disc(c, x - r * 0.36, y + r * 0.34, r * 0.32, '#e0303c', 1.6);
    disc(c, x + r * 0.36, y + r * 0.34, r * 0.32, '#e0303c', 1.6);
  },
  seven: (c, x, y, r) => words(c, '7', x, y, r * 1.2, r * 1.25, '#e0303c', { line: 1.8, widest: 1.5 }),
};

/** A strip of fruit machine reel: it wraps from bottom to top. */
function reel(c, w, h) {
  rect(c, 0, 0, w, h, '#fff8e6');
  const order = ['arm', 'cherry', 'pint', 'seven'];
  order.forEach((k, i) => {
    SYMBOLS[k](c, w / 2, (h * (i + 0.5)) / order.length, w * 0.36);
    rect(c, 0, (h * i) / order.length - 0.8, w, 1.6, 'rgba(60,30,40,0.35)');
  });
}

function pianoKeys(c, w, h) {
  rect(c, 0, 0, w, h, '#f6eedb');
  const n = 35;
  for (let i = 1; i < n; i++) rect(c, (i * w) / n - 0.7, 0, 1.4, h, '#5a4a44');
  for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) rect(c, ((i + 0.69) * w) / n, 0, (w / n) * 0.62, h * 0.6, '#1d1a22');
  rect(c, 0, 0, w, h * 0.07, 'rgba(30,15,20,0.45)');
}

// ------------------------------------------------------------------------------------------------
// Glass. These pictures are partly see-through: the wet street shows behind the etching.

const FROST = 'rgba(176,212,238,0.66)';
const ETCH = 'rgba(244,251,255,0.95)';
const CUT = 'rgba(58,104,156,0.9)';

/** A frosted pane with a clear margin and a fine white line; `draw` adds what is etched in the middle. */
function etched(draw) {
  return (c, w, h) => {
    const m = w * 0.085;
    rect(c, 0, 0, w, h, 'rgba(120,168,214,0.12)');
    // The corners are bitten out, as glaziers liked it.
    const pane = (d) => () => {
      const q = m * 1.5;
      for (const [x, y, a] of [[d, d, 0], [w - d, d, 1], [w - d, h - d, 2], [d, h - d, 3]]) c.arc(x, y, q, (a * Math.PI) / 2 + Math.PI / 2, (a * Math.PI) / 2, true);
      c.closePath();
    };
    shape(c, FROST, pane(m));
    shape(c, null, pane(m * 1.45), w * 0.012, ETCH);
    for (const [x, y] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) disc(c, x, y, m * 0.5, ETCH);
    draw(c, w, h);
  };
}

/** Half a sun of white rays, pointing down (s = 1) or up from (x, y). */
function rays(c, x, y, r, s) {
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * Math.PI;
    const at = (d, l) => [x + Math.cos(a + d) * l, y + s * Math.sin(a + d) * l];
    poly(c, [at(-0.11, r * 0.42), at(0, r), at(0.11, r * 0.42)], ETCH);
  }
  shape(c, ETCH, () => c.arc(x, y, r * 0.3, 0, Math.PI, s < 0));
}

const glassBar = etched((c, w, h) => {
  rays(c, w / 2, h * 0.13, w * 0.24, 1);
  words(c, 'SALOON', w / 2, h * 0.44, w * 0.64, h * 0.11, ETCH, { widest: 2 });
  words(c, 'BAR', w / 2, h * 0.6, w * 0.44, h * 0.11, ETCH, { widest: 2, track: 0.12 });
  rays(c, w / 2, h * 0.87, w * 0.24, -1);
});

const glassCrest = etched((c, w, h) => {
  const k = (w * 0.66) / 100;
  const y = h * 0.47;
  shape(c, 'rgba(70,120,176,0.55)', shield(c, w / 2, y, k * 1.12), w * 0.022, ETCH);
  crossed(c, w / 2, y, k, w * 0.012, { mono: ETCH, ink: CUT });
  words(c, 'EST. 1666', w / 2, h * 0.845, w * 0.44, h * 0.05, ETCH, { track: 0.1 });
});

const glassDoor = etched((c, w, h) => {
  rays(c, w / 2, h * 0.14, w * 0.25, 1);
  words(c, 'PUSH', w / 2, h * 0.47, w * 0.6, h * 0.12, ETCH, { widest: 2 });
  words(c, 'OR SHOVE', w / 2, h * 0.61, w * 0.5, h * 0.055, ETCH);
  rays(c, w / 2, h * 0.86, w * 0.25, -1);
});

/** Leaded lights along the top of the windows: small jewels of colour. */
function leaded(c, w, h) {
  const hues = ['#e8a02c', '#2f8f6a', '#c23a3f', '#3b7fc4'];
  rect(c, 0, 0, w, h, '#7fb6dd');
  const n = 3;
  for (let i = 0; i < n; i++) {
    const x = (w * (i + 0.5)) / n;
    const r = w / n / 2;
    poly(c, [[x, 0], [x + r, h / 2], [x, h], [x - r, h / 2]], hues[i % 4], 3, '#1d1620');
    disc(c, x, h / 2, r * 0.34, '#fbe6a4', 3, '#1d1620');
  }
  rect(c, 0, 0, w, h, null, 5, '#1d1620');
}

// ------------------------------------------------------------------------------------------------

/** Paints every picture of the pub on one canvas. */
export function paintPub(scale) {
  const a = new Atlas(2048, 1024, scale);
  a.define('boards', 2.4, 2.4, 192, boards, true);
  a.define('carpet', 1.1, 1.1, 210, carpet, true);
  a.define('carpetEdge', 0.6, 0.42, 210, carpetEdge, true);
  a.define('wallpaper', 0.76, 0.76, 300, wallpaper, true);
  a.define('plaster', 1, 1, 100, plaster, true);
  a.define('grain', 1.4, 0.76, 190, woodgrain, true);
  a.define('fascia', 5, 0.42, 250, fascia);
  a.define('sign', 0.92, 1.18, 260, hangingSign);
  for (const b of BEERS) a.define(`clip-${b.key}`, 0.19, 0.24, 420, pumpClip(b));
  a.define('towel-legs', 0.52, 0.24, 260, towel('LAST LEGS', '#24598a', '#f2c050'));
  a.define('towel-mild', 0.52, 0.24, 260, towel('BLOODY MILD', '#8c1f33', '#f2c050'));
  a.define('quiz', 1.05, 1.4, 230, quiz);
  a.define('specials', 0.8, 1.1, 230, specials);
  a.define('founder', 1, 1.25, 230, founder);
  a.define('pike', 1.3, 0.52, 210, pike);
  a.define('river', 0.7, 0.5, 200, river);
  a.define('pigeon', 0.46, 0.6, 230, pigeon);
  a.define('darts', 0.74, 0.5, 230, darts);
  a.define('boxing', 0.5, 0.74, 230, boxing);
  a.define('lost', 0.36, 0.5, 280, lostArm);
  a.define('music', 0.46, 0.3, 260, sheetMusic);
  a.define('mirror', 2.1, 1.4, 200, mirror(true));
  a.define('sidemirror', 1.9, 1.4, 110, mirror(false));
  a.define('fridge', 1, 0.7, 170, fridge);
  a.define('till', 0.4, 0.26, 240, till);
  a.define('barrelhead', 0.6, 0.6, 210, barrelHead);
  a.define('dartboard', 0.6, 0.6, 300, dartboard);
  a.define('scores', 0.42, 0.62, 250, scores);
  a.define('clock', 0.5, 0.5, 220, clock);
  a.define('bandit-top', 0.68, 0.34, 300, banditTop);
  a.define('bandit-glass', 0.6, 0.62, 260, banditGlass);
  a.define('reel', 0.17, 0.68, 330, reel, true);
  a.define('keys', 1.3, 0.16, 230, pianoKeys);
  a.define('etched-bar', 0.84, 1.1, 230, glassBar);
  a.define('etched-crest', 0.84, 1.1, 230, glassCrest);
  a.define('etched-door', 0.6, 0.97, 230, glassDoor);
  a.define('leaded', 0.84, 0.3, 200, leaded);
  a.define('beam', 1.5, 0.2, 240, beamSign);
  a.define('founder-plate', 0.42, 0.11, 280, plaque(['OUR FOUNDER']));
  a.define('orders', 0.4, 0.14, 280, plaque(['LAST ORDERS']));
  a.define('leave', 0.62, 0.26, 260, plaque(['PLEASE LEAVE QUIETLY', 'AND IN ONE PIECE'], PAPER, '#8c1f26'));
  a.define('cellar', 0.46, 0.2, 260, plaque(['STAFF ONLY', 'YES, YOU'], PAPER, BOTTLE));
  a.define('property', 0.5, 0.2, 240, plaque(['LOST PROPERTY', 'ARMS, LEGS, BROLLIES'], PAPER, INK));
  a.define('label-gin', 0.12, 0.1, 380, label('#eaf3e6', '#2f7a68', (c, w, h, fg) => words(c, 'GIN', w / 2, h / 2, w * 0.76, h * 0.42, fg)));
  a.define('label-rum', 0.12, 0.1, 380, label('#f3d9a0', '#8c1f26', (c, w, h, fg) => words(c, 'RUM', w / 2, h / 2, w * 0.76, h * 0.42, fg)));
  a.define('label-arm', 0.12, 0.1, 380, label('#f7ecd0', '#a87420', (c, w, h) => arm(c, w * 0.5, h * 0.86, h * 0.44, 0.1, { line: 1 })));
  a.define('label-xxx', 0.12, 0.1, 380, label('#26222c', '#e8b24a', (c, w, h, fg) => words(c, 'XXX', w / 2, h / 2, w * 0.76, h * 0.42, fg)));
  return a.paint();
}
