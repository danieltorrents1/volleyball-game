// Everything in the kebab shop that is painted rather than built: tiles, floor, menu boards, posters, neon.
// All of it is drawn with canvas calls when the arena is built, so nothing has to be downloaded.
import { seeded } from '../kit.js';
import { Atlas } from './shop-flat.js';

const TAU = Math.PI * 2;
const INK = '#15131d';
const WHITE = '#f4f1e8';
const RED = '#d8232a';
const BLUE = '#1f4fa3';
const YELLOW = '#ffc83a';
const PINK = '#ff4f9a';
const MINT = '#38e0b0';
const NARROW = '"Archivo Narrow", "Arial Narrow", sans-serif';
const CABIN = 'Cabin, "Trebuchet MS", sans-serif';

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

function fade(c, x0, y0, x1, y1, ...colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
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

// ------------------------------------------------------------------------------------------------
// The house speciality: an arm in a tracksuit sleeve

/** An arm pointing up from (x, y), `n` pixels long, turned by `turn`, ending in a clean cartoon cut. */
function arm(c, x, y, n, turn, { sleeve = BLUE, skin = '#d99a6c', line = 0, ink = INK, thumb = false } = {}) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(n, n);
  const l = line / n;
  poly(c, [[-0.19, 0], [-0.155, -0.66], [0.155, -0.66], [0.19, 0]], sleeve, l, ink);
  for (const k of [0.02, 0.085]) poly(c, [[k + 0.012, -0.02], [k, -0.64], [k + 0.032, -0.64], [k + 0.048, -0.02]], WHITE);
  oval(c, 0, 0, 0.19, 0.075, '#d5303f', l, ink);
  oval(c, 0, 0, 0.075, 0.032, '#fff3da', l * 0.7, ink);
  round(c, -0.17, -0.77, 0.34, 0.13, 0.04, '#2b2a38', l, ink);
  if (thumb) round(c, -0.1, -1.34, 0.13, 0.34, 0.06, skin, l, ink);
  round(c, -0.17, -1.1, 0.34, 0.35, 0.11, skin, l, ink);
  for (const k of [-1.02, -0.935, -0.85]) shape(c, null, () => { c.moveTo(-0.02, k); c.lineTo(0.17, k); }, l * 0.8, ink);
  c.restore();
}

/** A chunky trainer, `n` pixels long, toe to the right, standing on (x, y). */
function trainer(c, x, y, n, turn = 0, color = MINT, line = 2) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(n, n);
  const l = line / n;
  curve(c, [[-0.46, -0.1], [-0.5, -0.5], [-0.3, -0.58], [-0.16, -0.46], [0.1, -0.34], [0.42, -0.28], [0.52, -0.12], [0.3, -0.04], [-0.3, -0.04]], color, l, INK, true);
  round(c, -0.5, -0.17, 1.02, 0.18, 0.08, WHITE, l, INK);
  for (const k of [-0.32, -0.08, 0.16]) disc(c, k, -0.08, 0.05, '#ff9ac4');
  for (const k of [-0.12, 0, 0.12]) shape(c, null, () => { c.moveTo(k, -0.43 + k * 0.4); c.lineTo(k + 0.06, -0.28 + k * 0.3); }, l, WHITE);
  c.restore();
}

/** A doner on its spit, `h` pixels tall, standing on (x, y). */
function spit(c, x, y, h, line = 2) {
  const w = h * 0.34;
  shape(c, null, () => { c.moveTo(x, y); c.lineTo(x, y - h * 1.12); }, line * 2.6, '#4a5260');
  curve(c, [[x - w * 0.55, y - h * 0.04], [x - w * 1.02, y - h * 0.7], [x - w * 0.95, y - h * 0.97], [x, y - h * 1.02], [x + w * 0.95, y - h * 0.97], [x + w * 1.02, y - h * 0.7], [x + w * 0.55, y - h * 0.04], [x, y]], '#b06a3a', line, INK, true);
  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    const r = w * (0.5 + 0.42 * k);
    curve(c, [[x - r, y - h * k], [x, y - h * k + h * 0.035], [x + r, y - h * k - h * 0.01]], null, line * 1.2, i % 2 ? '#7d4224' : '#dd9a5c');
  }
}

/** A handful of chips round (x, y). */
function chips(c, x, y, r, count, line = 1.4) {
  const rnd = seeded(Math.round(x + y * 3 + count));
  for (let i = 0; i < count; i++) {
    c.save();
    c.translate(x + (rnd() - 0.5) * r * 1.7, y + (rnd() - 0.5) * r * 0.7);
    c.rotate((rnd() - 0.5) * 2.4);
    round(c, -r * 0.4, -r * 0.08, r * 0.8, r * 0.17, r * 0.03, i % 3 ? '#ffce4f' : '#f2ad35', line);
    c.restore();
  }
}

/** A doner in its bread, the way it looks in the photograph and never on the plate. */
function wrap(c, x, y, r, line = 2) {
  oval(c, x, y + r * 0.42, r * 1.15, r * 0.3, '#e9edf0', line);
  curve(c, [[x - r, y + r * 0.2], [x - r * 0.8, y - r * 0.5], [x, y - r * 0.72], [x + r * 0.8, y - r * 0.5], [x + r, y + r * 0.2], [x, y + r * 0.5]], '#e2b36b', line, INK, true);
  for (let i = 0; i < 6; i++) {
    const a = x - r * 0.66 + i * r * 0.26;
    curve(c, [[a, y + r * 0.1], [a + r * 0.1, y - r * 0.32], [a + r * 0.24, y + r * 0.05]], ['#58a83e', '#a3582f', '#d8232a'][i % 3], line * 0.6, INK, true);
  }
  curve(c, [[x - r * 0.7, y - r * 0.05], [x - r * 0.2, y + r * 0.16], [x + r * 0.2, y - r * 0.04], [x + r * 0.7, y + r * 0.12]], null, line * 2, '#fff6e4');
}

// ------------------------------------------------------------------------------------------------
// Tiles for floors and walls. Quiet on purpose: fighters are read against them.

/** Terrazzo in two close shades, 0.6 m to a check. */
function floor(c, w, h) {
  const rnd = seeded(5);
  const n = 4;
  const s = w / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const odd = (i + j) % 2;
      rect(c, i * s, j * s, s, s, odd ? '#765e5d' : '#988479');
      for (let k = 0; k < 16; k++) {
        const r = 1 + rnd() * 1.7;
        rect(c, i * s + 4 + rnd() * (s - 12), j * s + 4 + rnd() * (s - 12), r * 1.6, r, odd ? ['#84696a', '#6a5254', '#8a7472'][k % 3] : ['#a69187', '#8a766d', '#a88a7c'][k % 3]);
      }
      rect(c, i * s, j * s, s, 1.6, 'rgba(38,28,38,0.42)');
      rect(c, i * s, j * s, 1.6, s, 'rgba(38,28,38,0.42)');
    }
  }
}

/** Shop tiles, 0.2 m each: white once. */
function tiles(c, w, h) {
  const rnd = seeded(12);
  const n = 8;
  const s = w / n;
  rect(c, 0, 0, w, h, '#64748a');
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      rect(c, i * s + 1, j * s + 1, s - 2, s - 2, ['#8fa1b1', '#93a5b4', '#8b9dae', '#92a3b0'][Math.floor(rnd() * 4)]);
      rect(c, i * s + 1, j * s + 1, s - 2, 1.6, 'rgba(235,246,255,0.34)');
      rect(c, i * s + 1, j * s + s - 2.8, s - 2, 1.8, 'rgba(40,52,80,0.2)');
    }
  }
}

/** The proud stripe: a course of red over a course of blue. */
function band(c, w, h) {
  const n = 6;
  const s = w / n;
  rect(c, 0, 0, w, h, '#3a4460');
  for (let i = 0; i < n; i++) {
    rect(c, i * s + 1, 1, s - 2, h * 0.5 - 2, i % 3 ? '#b8323a' : '#a92b36');
    rect(c, i * s + 1, h * 0.5 + 1, s - 2, h * 0.5 - 2, i % 3 ? '#2c559c' : '#274c8e');
    rect(c, i * s + 1, 1, s - 2, 2, 'rgba(255,220,220,0.35)');
    rect(c, i * s + 1, h * 0.5 + 1, s - 2, 2, 'rgba(210,230,255,0.35)');
  }
}

/** A tile that somebody was introduced to. Everything else in the picture is see-through. */
function crack(c, w, h) {
  rect(c, 0, 0, w, h, '#64748a');
  const s = w / 2;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) rect(c, i * s + 1, j * s + 1, s - 2, s - 2, '#8b9caa');
  poly(c, [[w * 0.6, h * 0.1], [w * 0.92, h * 0.05], [w * 0.95, h * 0.4], [w * 0.72, h * 0.45]], '#6b6259');
  const spokes = [[0.05, 0.12], [0.3, 0.96], [0.86, 0.9], [0.98, 0.6], [0.08, 0.62], [0.6, 0.08]];
  for (const [x, y] of spokes) curve(c, [[w * 0.5, h * 0.45], [w * (0.25 + x * 0.5) + 4, h * (0.22 + y * 0.5)], [w * x, h * y]], null, 1.8, '#3f4a5c');
}

function ceiling(c, w, h) {
  rect(c, 0, 0, w, h, '#8f9298');
  const rnd = seeded(9);
  for (let i = 0; i < 90; i++) rect(c, 3 + rnd() * (w - 8), 3 + rnd() * (h - 8), 1.6, 1.6, 'rgba(50,55,70,0.3)');
  for (const k of [0, 0.5]) {
    rect(c, w * k - 1.5, 0, 3, h, '#c5cad0');
    rect(c, 0, h * k - 1.5, w, 3, '#c5cad0');
    rect(c, w * k + 1.5, 0, 1.5, h, '#555c69');
    rect(c, 0, h * k + 1.5, w, 1.5, '#555c69');
  }
}

/** A brown bloom from the flat upstairs. */
function stain(c, w, h) {
  rect(c, 0, 0, w, h, '#8f9298');
  for (const [r, k] of [[0.47, 'rgba(120,86,50,0.45)'], [0.4, 'rgba(160,125,80,0.6)'], [0.22, 'rgba(120,86,50,0.4)']]) {
    curve(c, Array.from({ length: 9 }, (_, i) => [w * (0.5 + r * Math.cos((i / 9) * TAU) * (0.8 + 0.2 * ((i * 7) % 3) / 2)), h * (0.5 + r * Math.sin((i / 9) * TAU) * (0.85 + 0.15 * ((i * 5) % 3) / 2))]), k, 0, INK, true);
  }
}

/** Brushed steel, to be tinted. */
function steel(c, w, h) {
  rect(c, 0, 0, w, h, '#ffffff');
  const rnd = seeded(31);
  for (let i = 0; i < 44; i++) rect(c, rnd() * w * 0.6, rnd() * h, w * (0.15 + rnd() * 0.25), 1, `rgba(50,70,100,${0.06 + rnd() * 0.12})`);
}

// ------------------------------------------------------------------------------------------------
// The menu: five lit boards. The photographs were taken by somebody's cousin.

function board(title, hue, photo, lines) {
  return (c, w, h) => {
    rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#fff8df', '#ffe7ac'));
    rect(c, 0, 0, w, h * 0.2, hue);
    words(c, title, w / 2, h * 0.1, w * 0.9, h * 0.12, '#fff6da');
    photo(c, w, h);
    lines.forEach(([name, price], i) => {
      const y = h * (0.3 + i * (0.68 / lines.length) + 0.34 / lines.length - 0.05);
      c.save();
      words(c, name, w * 0.63, y, w * 0.34, h * 0.088, INK);
      words(c, price, w * 0.9, y, w * 0.15, h * 0.1, RED);
      c.restore();
    });
    rect(c, 0, 0, w, h, null, 4, 'rgba(120,60,20,0.35)');
  };
}

const plate = (c, w, h, hue = '#7fd0e8') => {
  round(c, w * 0.03, h * 0.25, w * 0.4, h * 0.68, 6, hue, 2);
  oval(c, w * 0.23, h * 0.74, w * 0.17, h * 0.1, '#ffffff', 2);
};

const BOARDS = [
  board('THE CLASSICS', RED, (c, w, h) => { plate(c, w, h); wrap(c, w * 0.23, h * 0.62, w * 0.14); },
    [['Small doner', '5.00'], ['Large doner', '6.50'], ['Unwise doner', '9.00'], ['Just the salad', '0.10']]),
  board('ARM MEALS', BLUE, (c, w, h) => {
    plate(c, w, h, '#ffd06a');
    chips(c, w * 0.23, h * 0.72, w * 0.13, 16);
    arm(c, w * 0.14, h * 0.72, h * 0.4, 0.62, { line: 2 });
  }, [['Arm and chips', '8.00'], ['Extra leg', '2.00'], ['Hand (each)', '1.20'], ['Elbow grease', 'free']]),
  board('SPECIAL', '#7a2a86', (c, w, h) => {
    plate(c, w, h, '#ffb0cf');
    wrap(c, w * 0.23, h * 0.66, w * 0.15);
    trainer(c, w * 0.25, h * 0.55, w * 0.22, -0.35);
  }, [['Mystery wrap', '4.00'], ['Solved wrap', '7.00'], ['Size 9 meal', '9.00'], ['Laces', '0.50']]),
  board('SIDES', '#1c7a4a', (c, w, h) => {
    plate(c, w, h, '#a8e08c');
    chips(c, w * 0.23, h * 0.66, w * 0.14, 26);
    for (const s of [-1, 1]) disc(c, w * (0.23 + s * 0.045), h * 0.62, 5.5, '#ffffff', 2);
    for (const s of [-1, 1]) disc(c, w * (0.235 + s * 0.045), h * 0.625, 2.4, INK);
    curve(c, [[w * 0.19, h * 0.72], [w * 0.23, h * 0.76], [w * 0.27, h * 0.72]], null, 3, INK);
  }, [['Chips', '2.50'], ['Cheesy chips', '3.50'], ['Funny chips', '3.60'], ['One chip', '0.40']]),
  board('SAUCES', '#d0561a', (c, w, h) => {
    plate(c, w, h, '#ffe07a');
    [[0.13, RED], [0.23, '#fff3dc'], [0.33, '#5a3a86']].forEach(([x, hue]) => {
      round(c, w * (x - 0.035), h * 0.46, w * 0.07, h * 0.32, 5, hue, 2);
      poly(c, [[w * (x - 0.02), h * 0.46], [w * x, h * 0.32], [w * (x + 0.02), h * 0.46]], hue, 2);
    });
  }, [['Chilli', 'free'], ['Garlic', 'free'], ['Both, yeah?', 'free'], ['The purple one', 'sign here']]),
];

// ------------------------------------------------------------------------------------------------
// Signs and posters

/** Bent glass tubes: nothing but light, on a see-through ground. */
const neon = (text, hue, core) => (c, w, h) => {
  const o = { widest: 1.4, track: 0.1 };
  const clear = 'rgba(0,0,0,0)';
  words(c, text, w / 2, h / 2, w * 0.84, h * 0.5, clear, { ...o, line: h * 0.09, ink: `${hue}30` });
  words(c, text, w / 2, h / 2, w * 0.84, h * 0.5, clear, { ...o, line: h * 0.055, ink: `${hue}66` });
  words(c, text, w / 2, h / 2, w * 0.84, h * 0.5, clear, { ...o, line: h * 0.034, ink: hue });
  words(c, text, w / 2, h / 2, w * 0.84, h * 0.5, clear, { ...o, line: h * 0.012, ink: core });
  round(c, w * 0.02, h * 0.07, w * 0.96, h * 0.86, h * 0.22, null, h * 0.07, `${hue}88`);
  round(c, w * 0.02, h * 0.07, w * 0.96, h * 0.86, h * 0.22, null, h * 0.025, core);
};

/** Long pale scratches of light that say "window". */
function glare(c, w, h) {
  for (const [x, l, a] of [[0.15, 0.13, 0.13], [0.34, 0.04, 0.1], [0.62, 0.2, 0.08]]) {
    poly(c, [[w * x, h], [w * (x + l), h], [w * (x + l + 0.18), 0], [w * (x + 0.18), 0]], `rgba(220,238,255,${a})`);
  }
}

/** Donny, face of the business, painted straight on to the tiles. He gave an arm for this job. */
function mural(c, w, h) {
  round(c, 3, 3, w - 6, h - 6, 16, '#ffbe3a', 5);
  c.save();
  c.beginPath();
  c.rect(6, 6, w - 12, h - 12);
  c.clip();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    poly(c, [[w * 0.5, h * 0.56], [w * 0.5 + Math.cos(a) * w, h * 0.56 + Math.sin(a) * w], [w * 0.5 + Math.cos(a + 0.2) * w, h * 0.56 + Math.sin(a + 0.2) * w]], '#ffd368');
  }
  c.restore();
  // Legs first, then the great cone of him.
  for (const s of [-1, 1]) {
    shape(c, null, () => { c.moveTo(w * (0.5 + s * 0.06), h * 0.78); c.lineTo(w * (0.5 + s * 0.08), h * 0.9); }, 17, INK);
    shape(c, null, () => { c.moveTo(w * (0.5 + s * 0.06), h * 0.78); c.lineTo(w * (0.5 + s * 0.08), h * 0.9); }, 11, BLUE);
  }
  trainer(c, w * 0.6, h * 0.95, w * 0.15, 0, '#ff7ab0', 3);
  trainer(c, w * 0.43, h * 0.95, w * 0.15, 0, '#ff7ab0', 3);
  spit(c, w * 0.5, h * 0.84, h * 0.56, 4);
  // One arm where it should be, waving the other one.
  shape(c, null, () => { c.moveTo(w * 0.67, h * 0.5); c.quadraticCurveTo(w * 0.8, h * 0.56, w * 0.82, h * 0.44); }, 21, INK);
  shape(c, null, () => { c.moveTo(w * 0.67, h * 0.5); c.quadraticCurveTo(w * 0.8, h * 0.56, w * 0.82, h * 0.44); }, 14, '#b06a3a');
  arm(c, w * 0.8, h * 0.5, h * 0.25, 0.3, { sleeve: RED, line: 3.4, skin: '#b06a3a', thumb: true });
  disc(c, w * 0.82, h * 0.43, 12, '#c98350', 3.4);
  oval(c, w * 0.325, h * 0.5, 9, 13, '#d5303f', 3.4);
  oval(c, w * 0.32, h * 0.5, 3.6, 5.4, '#fff3da');
  for (const s of [-1, 1]) {
    disc(c, w * (0.5 + s * 0.066), h * 0.45, 17, '#ffffff', 3.4);
    disc(c, w * (0.512 + s * 0.062), h * 0.455, 7.5, INK);
    disc(c, w * (0.52 + s * 0.062), h * 0.446, 2.6, '#ffffff');
  }
  shape(c, '#6d1a24', () => { c.moveTo(w * 0.41, h * 0.54); c.quadraticCurveTo(w * 0.5, h * 0.71, w * 0.59, h * 0.54); c.closePath(); }, 3.6);
  poly(c, [[w * 0.43, h * 0.545], [w * 0.57, h * 0.545], [w * 0.555, h * 0.575], [w * 0.445, h * 0.575]], '#ffffff');
  words(c, 'ORGAN DONER', w / 2, h * 0.115, w * 0.86, h * 0.115, RED, { line: 4, shade: [3, 4, INK] });
  round(c, w * 0.05, h * 0.73, w * 0.31, h * 0.13, 8, WHITE, 3.4);
  words(c, 'GIVE US A HAND', w * 0.205, h * 0.795, w * 0.27, h * 0.05, INK);
}

/** Loyalty has its price. */
function loyalty(c, w, h) {
  rect(c, 0, 0, w, h, BLUE);
  rect(c, 0, 0, w, h * 0.24, YELLOW);
  words(c, 'LOYALTY CARD', w / 2, h * 0.12, w * 0.86, h * 0.09, INK);
  for (let i = 0; i < 10; i++) {
    const x = w * (0.14 + (i % 5) * 0.18);
    const y = h * (0.38 + Math.floor(i / 5) * 0.2);
    disc(c, x, y, w * 0.075, i === 9 ? YELLOW : WHITE, 2);
    if (i < 6) arm(c, x - 1, y + h * 0.055, h * 0.1, 0.2, { sleeve: RED, line: 1.2 });
    if (i === 9) words(c, 'FREE', x, y, w * 0.12, h * 0.03, RED);
  }
  words(c, 'TENTH LIMB', w / 2, h * 0.74, w * 0.84, h * 0.085, YELLOW);
  words(c, 'FREE', w / 2, h * 0.87, w * 0.6, h * 0.11, WHITE, { widest: 1.6 });
}

function challenge(c, w, h) {
  rect(c, 0, 0, w, h, RED);
  round(c, w * 0.05, h * 0.04, w * 0.9, h * 0.92, 8, '#fff1cf', 3);
  words(c, 'THE BIG MAN', w / 2, h * 0.12, w * 0.8, h * 0.07, INK);
  words(c, 'CHALLENGE', w / 2, h * 0.21, w * 0.8, h * 0.08, RED);
  wrap(c, w * 0.5, h * 0.42, w * 0.27, 3);
  chips(c, w * 0.5, h * 0.57, w * 0.24, 22);
  words(c, '4 kilos. 40 minutes.', w / 2, h * 0.7, w * 0.76, h * 0.05, INK);
  words(c, 'BOTH HANDS', w / 2, h * 0.79, w * 0.7, h * 0.06, BLUE);
  words(c, 'If you still have both.', w / 2, h * 0.88, w * 0.72, h * 0.042, INK);
}

/** Customers who finished it, more or less complete. */
function fame(c, w, h) {
  rect(c, 0, 0, w, h, '#6d4a34');
  const rnd = seeded(4);
  for (let i = 0; i < 80; i++) rect(c, rnd() * w, rnd() * h, 2, 2, i % 2 ? '#7d583f' : '#5f3f2c');
  round(c, w * 0.22, h * 0.03, w * 0.56, h * 0.13, 4, YELLOW, 2);
  words(c, 'WALL OF FAME', w / 2, h * 0.095, w * 0.5, h * 0.075, INK);
  const skins = ['#f2c7a0', '#8a5637', '#d99a6c', '#5e3826', '#b87748', '#f0b890'];
  const tops = [BLUE, RED, '#2f8f5a', '#e0862c', '#7a3f9a', '#2b2a38', PINK, '#2a9aa8'];
  const names = ['BIG DAZ', 'TOOTS', 'LEFTY', 'NO KNEES', 'STUMPY', 'KEV', 'NAN', 'ALSO KEV'];
  for (let i = 0; i < 8; i++) {
    const [pw, ph] = [w * 0.2, h * 0.36];
    c.save();
    c.translate(w * (0.14 + (i % 4) * 0.24), h * (0.38 + Math.floor(i / 4) * 0.41));
    c.rotate((rnd() - 0.5) * 0.16);
    rect(c, -pw / 2, -ph / 2, pw, ph, '#fbf8ee', 2);
    rect(c, -pw * 0.42, -ph * 0.42, pw * 0.84, ph * 0.66, ['#9fc4d8', '#d8c08a', '#c89ab0'][i % 3]);
    c.save();
    c.beginPath();
    c.rect(-pw * 0.42, -ph * 0.42, pw * 0.84, ph * 0.66);
    c.clip();
    round(c, -pw * 0.22, ph * 0.02, pw * 0.44, ph * 0.4, 6, tops[i], 2);
    disc(c, 0, -ph * 0.12, pw * 0.16, skins[i % 6], 2);
    if (i % 4 === 1) disc(c, 0, -ph * 0.33, pw * 0.09, '#2a1a18', 2);
    if (i % 4 === 3) round(c, -pw * 0.17, -ph * 0.3, pw * 0.34, ph * 0.12, 4, tops[(i + 3) % 8], 2);
    if (i % 4 === 0) { shape(c, tops[i], () => c.arc(0, -ph * 0.15, pw * 0.17, Math.PI, 0), 2); round(c, 0, -ph * 0.18, pw * 0.27, 4, 2, tops[i], 1.6); }
    for (const s of [-1, 1]) disc(c, s * pw * 0.06, -ph * 0.12, 1.9, INK);
    curve(c, [[-pw * 0.07, -ph * 0.05], [0, -ph * 0.01], [pw * 0.07, -ph * 0.05]], null, 2, INK);
    if (i % 3 !== 2) arm(c, pw * 0.2, ph * 0.16, ph * 0.26, 0.5, { sleeve: tops[i], skin: skins[i % 6], line: 1.6, thumb: true });
    else oval(c, pw * 0.23, ph * 0.12, 4, 5, '#d5303f', 1.6);
    c.restore();
    words(c, names[i], 0, ph * 0.36, pw * 0.8, ph * 0.12, INK);
    disc(c, 0, -ph * 0.46, 3.4, i % 2 ? RED : BLUE, 1.4);
    c.restore();
  }
}

/** One star. The inspector was being kind. */
function hygiene(c, w, h) {
  rect(c, 0, 0, w, h, '#1f8a4c');
  rect(c, w * 0.06, h * 0.05, w * 0.88, h * 0.9, '#fbfaf0');
  words(c, 'KITCHEN', w / 2, h * 0.14, w * 0.7, h * 0.08, INK);
  words(c, 'INSPECTION', w / 2, h * 0.25, w * 0.74, h * 0.07, INK);
  for (let i = 0; i < 5; i++) {
    const x = w * (0.18 + i * 0.16);
    const r = i ? w * 0.065 : w * 0.095;
    poly(c, Array.from({ length: 10 }, (_, k) => [x + Math.sin((k / 10) * TAU) * r * (k % 2 ? 0.45 : 1), h * 0.43 - Math.cos((k / 10) * TAU) * r * (k % 2 ? 0.45 : 1)]), i ? '#d5d8d0' : YELLOW, i ? 0 : 2);
  }
  words(c, 'ONE STAR', w / 2, h * 0.61, w * 0.76, h * 0.1, RED);
  words(c, 'The sink was nice.', w / 2, h * 0.75, w * 0.74, h * 0.055, INK);
  words(c, 'Do not ask about the rest.', w / 2, h * 0.85, w * 0.78, h * 0.05, INK);
}

function lostArm(c, w, h) {
  rect(c, 0, 0, w, h, '#fbf8ee', 2, '#9a9a90');
  words(c, 'LOST', w / 2, h * 0.12, w * 0.76, h * 0.13, RED, { widest: 1.5 });
  arm(c, w * 0.42, h * 0.66, h * 0.36, 0.3, { sleeve: '#2f8f5a', line: 1.8 });
  words(c, 'Left arm. Answers to', w / 2, h * 0.76, w * 0.86, h * 0.05, INK);
  words(c, '"Gary". Reward: chips.', w / 2, h * 0.84, w * 0.86, h * 0.05, INK);
  for (let i = 0; i < 6; i++) rect(c, (w * i) / 6, h * 0.91, 1.4, h * 0.09, '#8a8a80');
}

/** The cash machine's screen and keys. */
function cash(c, w, h) {
  rect(c, 0, 0, w, h, '#1b3f8f');
  rect(c, 0, 0, w, h * 0.24, YELLOW);
  words(c, 'CASH, INNIT', w / 2, h * 0.12, w * 0.84, h * 0.13, INK);
  words(c, 'Fee: 1.99', w / 2, h * 0.4, w * 0.76, h * 0.12, WHITE);
  words(c, 'Fee to see the fee: 1.99', w / 2, h * 0.6, w * 0.86, h * 0.09, '#a9d4ff');
  words(c, 'PRESS OK TO CRY', w / 2, h * 0.82, w * 0.74, h * 0.1, MINT);
}

const plaque = (lines, paper = '#f4f1e8', ink = INK, edge = true) => (c, w, h) => {
  rect(c, 0, 0, w, h, paper);
  if (edge) rect(c, 3, 3, w - 6, h - 6, null, 2, ink);
  lines.forEach((t, i) => words(c, t, w / 2, (h * (i + 0.5 + 0.12)) / (lines.length + 0.24), w * 0.84, (h * 0.56) / lines.length, ink));
};

/** Fridge headboard. */
function cold(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, w, 0, '#0f5ec0', '#18b4d8'));
  words(c, 'BARE COLD', w / 2, h / 2, w * 0.7, h * 0.6, WHITE, { line: 3, ink: '#0b2f6a', widest: 1.5 });
  for (const x of [0.08, 0.92]) for (let i = 0; i < 3; i++) shape(c, null, () => { const a = (i / 3) * Math.PI; c.moveTo(w * x + Math.cos(a) * h * 0.34, h / 2 + Math.sin(a) * h * 0.34); c.lineTo(w * x - Math.cos(a) * h * 0.34, h / 2 - Math.sin(a) * h * 0.34); }, 3, WHITE);
}

const can = (hue, ink, text) => (c, w, h) => {
  rect(c, 0, 0, w, h, hue);
  poly(c, [[0, h * 0.8], [w, h * 0.1], [w, h * 0.3], [0, h]], 'rgba(255,255,255,0.35)');
  words(c, text, w / 2, h / 2, w * 0.66, h * 0.42, ink);
};

function drum(c, w, h) {
  rect(c, 0, 0, w, h, WHITE, 6, RED);
  disc(c, w / 2, h * 0.33, h * 0.19, YELLOW, 2.4);
  for (let i = 0; i < 10; i++) shape(c, null, () => { const a = (i / 10) * TAU; c.moveTo(w / 2 + Math.cos(a) * h * 0.22, h * 0.33 + Math.sin(a) * h * 0.22); c.lineTo(w / 2 + Math.cos(a) * h * 0.28, h * 0.33 + Math.sin(a) * h * 0.28); }, 3, '#f0862c');
  words(c, 'SLIPPERY PETE', w / 2, h * 0.7, w * 0.82, h * 0.13, RED);
  words(c, 'cooking oil, mostly', w / 2, h * 0.86, w * 0.76, h * 0.075, INK);
}

function grabTop(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#ff6fb0', '#c42a7c'));
  words(c, 'GRAB A LIMB', w / 2, h * 0.42, w * 0.8, h * 0.34, YELLOW, { line: 3.4, shade: [2, 3, INK] });
  words(c, 'every go wins, eventually', w / 2, h * 0.8, w * 0.72, h * 0.12, WHITE);
}

// ------------------------------------------------------------------------------------------------
// Screens

const DIGIT = 8; // height of the digits' box, in segments
/** 0 to 9 side by side, in red lamps. */
function digits(c, w, h) {
  rect(c, 0, 0, w, h, '#1a0d14');
  const lit = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const s = w / 10;
  const bars = { a: [0.24, 0.12, 0.76, 0.12], b: [0.78, 0.16, 0.78, 0.47], c: [0.78, 0.53, 0.78, 0.84], d: [0.24, 0.88, 0.76, 0.88], e: [0.22, 0.53, 0.22, 0.84], f: [0.22, 0.16, 0.22, 0.47], g: [0.26, 0.5, 0.74, 0.5] };
  lit.forEach((on, i) => {
    for (const [k, [x0, y0, x1, y1]] of Object.entries(bars)) {
      shape(c, null, () => { c.moveTo((i + x0) * s, y0 * h); c.lineTo((i + x1) * s, y1 * h); }, h / DIGIT, on.includes(k) ? '#ff4a35' : '#3a1420');
    }
  });
}

const TV = [
  (c, w, h) => { // the news
    rect(c, 0, 0, w, h, '#2a63b0');
    disc(c, w * 0.3, h * 0.42, h * 0.17, '#8a5637', 2);
    round(c, w * 0.15, h * 0.58, w * 0.3, h * 0.3, 6, '#2b2a38', 2);
    rect(c, w * 0.52, h * 0.12, w * 0.42, h * 0.5, '#ffbe3a', 2);
    arm(c, w * 0.7, h * 0.58, h * 0.36, 0.3, { sleeve: RED, line: 1.6 });
    rect(c, 0, h * 0.76, w, h * 0.24, RED);
    words(c, 'E21: MAN MISLAYS ARM', w / 2, h * 0.88, w * 0.92, h * 0.12, WHITE);
  },
  (c, w, h) => { // the weather
    rect(c, 0, 0, w, h, '#5b7fa6');
    curve(c, [[w * 0.2, h * 0.5], [w * 0.22, h * 0.25], [w * 0.45, h * 0.12], [w * 0.7, h * 0.22], [w * 0.82, h * 0.5], [w * 0.5, h * 0.55]], '#dfe6ee', 2.4, INK, true);
    for (let i = 0; i < 6; i++) shape(c, null, () => { c.moveTo(w * (0.27 + i * 0.09), h * 0.6); c.lineTo(w * (0.24 + i * 0.09), h * 0.72); }, 3, '#bfe4ff');
    words(c, 'RAIN. OBVIOUSLY.', w / 2, h * 0.86, w * 0.84, h * 0.14, WHITE);
  },
  (c, w, h) => { // the football
    rect(c, 0, 0, w, h, '#2f9a4a');
    for (let i = 0; i < 4; i++) rect(c, (w * i) / 4, 0, w / 8, h, '#37a853');
    disc(c, w / 2, h / 2, h * 0.24, null, 2.4, '#dff5e2');
    rect(c, w / 2 - 1, 0, 2.4, h, '#dff5e2');
    for (const [x, y, hue] of [[0.2, 0.4, RED], [0.33, 0.7, RED], [0.42, 0.3, RED], [0.63, 0.5, WHITE], [0.75, 0.3, WHITE], [0.82, 0.68, WHITE]]) disc(c, w * x, h * y, 4.4, hue, 1.6);
    rect(c, 0, 0, w * 0.46, h * 0.18, INK);
    words(c, 'E21 0 - 9 N23', w * 0.23, h * 0.09, w * 0.4, h * 0.11, WHITE);
  },
  (c, w, h) => { // a limb has just come off
    rect(c, 0, 0, w, h, YELLOW);
    words(c, 'LIMB', w / 2, h * 0.3, w * 0.8, h * 0.32, RED, { line: 3, widest: 1.6 });
    words(c, 'DOWN', w / 2, h * 0.7, w * 0.8, h * 0.32, RED, { line: 3, widest: 1.6 });
  },
];

/** What is over the road: three shopfronts, mostly shut. */
const front = (text, paper, ink) => (c, w, h) => {
  rect(c, 0, 0, w, h, paper);
  words(c, text, w / 2, h / 2, w * 0.86, h * 0.56, ink);
};

// ------------------------------------------------------------------------------------------------

/** Paints every picture of the shop on one canvas. */
export function paintShop(scale) {
  const a = new Atlas(2048, 1024, scale);
  a.define('floor', 2.4, 2.4, 170, floor, true);
  a.define('tiles', 1.6, 1.6, 170, tiles, true);
  a.define('band', 1.2, 0.24, 190, band, true);
  a.define('crack', 0.4, 0.4, 200, crack);
  a.define('ceiling', 1.2, 1.2, 100, ceiling, true);
  a.define('stain', 0.57, 0.57, 110, stain);
  a.define('steel', 1.2, 0.7, 130, steel, true);
  BOARDS.forEach((draw, i) => a.define(`menu${i}`, 1.34, 0.78, 285, draw));
  a.define('neon', 2.5, 0.62, 200, neon('ORGAN DONER', PINK, '#ffe3f0'));
  a.define('open', 1.05, 0.52, 200, neon('OPEN', MINT, '#e4fff6'));
  a.define('glare', 1.4, 2, 70, glare);
  a.define('mural', 2.3, 1.95, 200, mural);
  a.define('loyalty', 0.82, 1.1, 220, loyalty);
  a.define('challenge', 0.86, 1.16, 210, challenge);
  a.define('fame', 2, 1.24, 195, fame);
  a.define('hygiene', 0.46, 0.6, 270, hygiene);
  a.define('lost', 0.36, 0.5, 280, lostArm);
  a.define('cash', 0.62, 0.42, 250, cash);
  a.define('cold', 2, 0.28, 180, cold);
  a.define('drum', 0.5, 0.46, 240, drum);
  a.define('grab', 0.74, 0.36, 270, grabTop);
  a.define('serving', 0.62, 0.16, 230, plaque(['NOW SERVING'], '#20222e', YELLOW, false));
  a.define('digits', 1.1, 0.2, 260, digits);
  TV.forEach((draw, i) => a.define(`tv${i}`, 0.92, 0.52, 150, draw));
  a.define('staff', 0.5, 0.2, 240, plaque(['STAFF ONLY', 'YES, YOU'], WHITE, RED));
  a.define('manners', 0.72, 0.3, 230, plaque(['NO CREDIT. NO REFUNDS.', 'NO SWORDS ON TABLES.'], YELLOW, INK));
  a.define('push', 0.3, 0.13, 240, plaque(['PULL'], WHITE, BLUE));
  a.define('both', 1.1, 0.4, 190, plaque(['CHILLI? GARLIC?', 'BOTH, YEAH?'], RED, WHITE));
  a.define('halve', 1.1, 0.4, 190, plaque(['EAT IN, TAKE AWAY', 'OR DROP ON FLOOR'], BLUE, WHITE));
  a.define('chilli', 0.12, 0.12, 330, can(WHITE, RED, 'CHILLI'));
  a.define('garlic', 0.12, 0.12, 330, can('#2f8f5a', WHITE, 'GARLIC'));
  a.define('can0', 0.12, 0.12, 330, can('#ff7a2a', WHITE, 'PEAK'));
  a.define('can1', 0.12, 0.12, 330, can('#d62f6c', WHITE, 'GASSED'));
  a.define('can2', 0.12, 0.12, 330, can('#1c9fd0', WHITE, 'WET'));
  a.define('can3', 0.12, 0.12, 330, can('#7cc42c', INK, 'SOUR'));
  a.define('front0', 2.6, 0.4, 110, front('FADE TO BLACK  BARBERS', '#1c2030', '#ffd98a'));
  a.define('front1', 2.6, 0.4, 110, front('PHONES. NO QUESTIONS.', '#7a1f6a', '#ffe3f0'));
  a.define('front2', 2.6, 0.4, 110, front('LAUNDRETTE  BRING BLEACH', '#1f6a8f', '#e4f7ff'));
  return a.paint();
}
