// How the walls of Camlock are painted: rollers, spray cans and fat letters, and the mural of whoever holds a wall. In centimetres, on
// 400 x 240 of them. Nothing here looks like the sign of a real crew.
import { blend, seeded, shade } from '../kit.js';
import { INK, NARROW, ROUND, TAU, disc, fade, glowing, line, poly, rect, round, shape, words } from './town-homes-brush.js';

export const CREAM = '#f6eedb';

/** A soft puff out of the can. */
export const spray = (c, x, y, r, color, clear) => disc(c, x, y, r, glowing(c, x, y, r, color, clear));

/** The coat below everything: laid on with a roller, so its edges are ragged. */
export function rolled(c, w, h, colors, seed = 3) {
  const rnd = seeded(seed);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const y = 6 + (i * (h - 12)) / n;
    const [a, b] = [3 + rnd() * 11, 3 + rnd() * 11];
    round(c, a, y - 2, w - a - b, (h - 12) / n + 5, 4, colors[0]);
  }
  c.save();
  c.globalCompositeOperation = 'source-atop';
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, ...colors));
  for (let i = 0; i < 26; i++) rect(c, 0, rnd() * h, w, 1 + rnd() * 3, `rgba(255,255,255,${0.035 * rnd()})`);
  c.restore();
}

/** What runs down when one holds the can too long. list: [x, y, length, width]. */
export function drips(c, list, color) {
  for (const [x, y, l, w] of list) {
    line(c, [[x, y], [x, y + l]], w, color);
    disc(c, x, y + l, w * 0.75, color);
  }
}

/** Specks of paint in the air, which land all round. */
export function dust(c, w, h, colors, n = 160, seed = 9) {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) disc(c, w * (0.02 + 0.96 * rnd()), h * (0.02 + 0.96 * rnd()), 0.25 + rnd() * rnd() * 1.5, colors[i % colors.length]);
}

/** A round thing: filled, lit from the upper left, dark below. path draws it, (x, y, r) is about where it is. */
export function body(c, color, path, [x, y, r], { edge = 0, rim = CREAM, k = 1 } = {}) {
  if (edge) shape(c, null, path, edge * 2, rim);
  shape(c, color, path);
  c.save();
  c.beginPath();
  path();
  c.clip();
  spray(c, x - r * 0.35, y - r * 0.5, r * 1.1, `rgba(255,255,255,${0.34 * k})`, 'rgba(255,255,255,0)');
  spray(c, x + r * 0.5, y + r * 0.9, r * 1.25, `rgba(20,14,40,${0.5 * k})`, 'rgba(20,14,40,0)');
  c.restore();
}

const sheet = (w, h, k) => {
  const s = document.createElement('canvas');
  s.width = Math.ceil(w * k);
  s.height = Math.ceil(h * k);
  const c = s.getContext('2d');
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  return [s, c];
};

/**
 * Fat letters, each a little crooked, with a block behind them and light on their upper edge: one line of text in the box [x, y, w, h].
 * Answers with places along its lower edge where paint can run down.
 */
export function fat(c, text, [x, y, w, h], color, { side = INK, rim = CREAM, block = 7, seed = 4, turn = 0.05, top = null, font = ROUND } = {}) {
  const rnd = seeded(seed + text.length);
  const size = h / 0.72;
  c.save();
  c.font = `700 ${size}px ${font}`;
  c.lineJoin = c.lineCap = 'round';
  const wide = [...text].map((ch) => (ch === ' ' ? 0.3 * size : c.measureText(ch).width + size * 0.03));
  const all = wide.reduce((n, k) => n + k, 0);
  const k = Math.min(1.25, (w - 14) / all);
  let at = x + (w - all * k) / 2;
  const letters = [...text].map((ch, i) => {
    const l = { ch, x: at + (wide[i] * k) / 2, y: y + h / 2 + (rnd() - 0.5) * h * 0.09, r: (rnd() - 0.5) * 2 * turn, s: 0.97 + 0.08 * rnd() };
    at += wide[i] * k;
    return l;
  }).filter((l) => l.ch !== ' ');
  const each = (g, fn, dx = 0, dy = 0) => letters.forEach((l, i) => {
    g.save();
    g.font = `700 ${size}px ${font}`;
    g.textAlign = 'center';
    g.lineJoin = g.lineCap = 'round';
    g.translate(l.x + dx, l.y + dy);
    g.rotate(l.r);
    g.scale(k * l.s, l.s);
    g.translate(0, h / 2);
    fn(g, l.ch, i);
    g.restore();
  });
  const line0 = (color, width) => (g, ch) => { g.strokeStyle = g.fillStyle = color; g.lineWidth = width; g.strokeText(ch, 0, 0); g.fillText(ch, 0, 0); };
  const thick = h * 0.085;
  each(c, line0(rim, thick + h * 0.2), block * 0.5, block * 0.5);
  for (let i = Math.ceil(block); i > 0; i--) each(c, line0(side, thick + h * 0.07), i, i);
  each(c, line0(side, thick + h * 0.07));
  // Their faces are painted on a sheet of their own, so that the light can follow their edge.
  const m = c.getTransform().a;
  const [s, g] = sheet(w + 40, h + 60, m);
  g.translate(-x + 20, -y + 20);
  each(g, line0('#ffffff', thick));
  g.globalCompositeOperation = 'source-atop';
  each(g, line0(fade(g, 0, -h, 0, 0, top || shade(color, 1.35), color, color, shade(color, 0.72)), thick), h * 0.022, h * 0.032);
  c.drawImage(s, x - 20, y - 20, w + 40, h + 60);
  c.restore();
  return letters.map((l) => [l.x + (rnd() - 0.5) * 8, y + h * (0.94 + 0.08 * rnd())]);
}

/** The same picture in one colour. */
function flat(img, color) {
  const [s, c] = sheet(img.width, img.height, 1);
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-in';
  rect(c, 0, 0, img.width, img.height, color);
  return s;
}

/** Turns a photograph into paint: few tones, plain colours, none of them brighter than what comes out of a can. */
function stencil(img) {
  const s = document.createElement('canvas');
  s.width = img.width;
  s.height = img.height;
  const c = s.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, img.width, img.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
    // Five tones, with a soft step between them as a can leaves it.
    const x = Math.min(1, l * 1.12) * 5;
    const step = Math.floor(x);
    const e = x - step;
    const tone = (step + (e < 0.42 ? 0 : e > 0.58 ? 1 : (e - 0.42) / 0.16)) / 5;
    const k = Math.min(1.35, (0.09 + 0.86 * tone) / Math.max(0.04, l));
    // A colour as pure as that of a screen looks like a lamp on a wall: those lose the most.
    const [most, least] = [Math.max(p[i], p[i + 1], p[i + 2]) / 255, Math.min(p[i], p[i + 1], p[i + 2]) / 255];
    const own = 1.12 - 0.42 * Math.max(0, most - least - 0.45);
    for (let j = 0; j < 3; j++) p[i + j] = Math.max(0, Math.min(236, 255 * (l + (p[i + j] / 255 - l) * own) * k));
  }
  c.putImageData(d, 0, 0);
  return s;
}

/** Rays out of (x, y), every second one in this colour. */
export function rays(c, x, y, r, n, color, turn = 0) {
  for (let i = 0; i < n; i++) {
    const [a, b] = [turn + (i / n) * TAU, turn + ((i + 0.5) / n) * TAU];
    poly(c, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(b) * r, y + Math.sin(b) * r]], color);
  }
}

const dark = (hex) => blend(shade(hex, 0.32), '#14122c', 0.55);

/**
 * The mural of whoever holds the wall: their face, as large as the wall is high, and the name in the colour of the crew.
 * lines: one or two of them; small: what is written above, sign: who did it; face: a canvas with their portrait, or null.
 * It stops (`yield`) after each part of the work, so that nobody has to wait for the whole of it: see town-walls.js.
 */
export function* mural(c, w, h, { lines, small, sign, color, face, seed = 1 }) {
  const rnd = seeded(seed * 7 + 3);
  const night = dark(color);
  rolled(c, w, h, [blend(night, '#000000', 0.1), night, blend(night, color, 0.22)], seed + 2);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const [fx, fy, fr] = [92, 128, 96];
  rays(c, fx, fy, 420, 15, blend(night, color, 0.2), 0.12);
  spray(c, fx, fy, 210, `${blend(color, '#ffffff', 0.1)}88`, `${color}00`);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [170 + rnd() * 225, 8 + rnd() * 224, 0.8 + rnd() * 2.2];
    disc(c, x, y, r, i % 3 ? `${CREAM}66` : `${color}aa`);
  }
  c.restore();
  yield;
  // A sun of the crew's colour behind the head, with an edge that was sprayed twice.
  disc(c, fx, fy, fr + 5, CREAM);
  disc(c, fx, fy, fr, color);
  c.save();
  c.beginPath();
  c.arc(fx, fy, fr, 0, TAU);
  c.clip();
  rays(c, fx, fy, fr, 11, shade(color, 0.86), 0.4);
  spray(c, fx - 30, fy - 45, 90, 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)');
  c.restore();
  yield;
  if (face) {
    const size = 232;
    const [x, y] = [fx - size / 2 + 2, h - 1 - size];
    const rim = flat(face, CREAM);
    const paint = stencil(face);
    yield;
    // Down to where the roller stopped, and no further: the bust is cut off by the edge of the wall, not by one of its own.
    c.save();
    c.beginPath();
    c.rect(4, 0, w, h - 6);
    c.clip();
    for (let i = 0; i < 16; i++) c.drawImage(rim, x + Math.cos((i / 16) * TAU) * 4.5, y + Math.sin((i / 16) * TAU) * 4.5, size, size);
    c.drawImage(paint, x, y, size, size);
    c.restore();
    yield;
  }
  const box = [178, 0, 214, 0];
  const two = lines.length > 1;
  if (small) words(c, small, 285, two ? 30 : 46, 190, two ? 17 : 20, CREAM, { font: NARROW, lean: 0.12 });
  const run = [];
  for (let i = 0; i < lines.length; i++) {
    box[1] = two ? 50 + i * 82 : 82;
    box[3] = two ? 64 : 84;
    run.push(...fat(c, lines[i].toUpperCase(), [...box], color, { side: blend(night, '#000000', 0.35), seed: seed + i * 5, block: 6 }));
    yield;
  }
  drips(c, run.filter((_, i) => i % 2 === seed % 2).slice(0, 7).map(([x, y]) => [x, y, 7 + rnd() * 26, 1.1 + rnd() * 1.1]), shade(color, 0.86));
  if (sign) words(c, sign, 318, 219, 130, 9.5, CREAM, { font: ROUND, lean: 0.25 });
  // One stroke under it all, as one does at the end.
  shape(c, null, () => { c.moveTo(196, 214); c.bezierCurveTo(230, 203, 262, 209, 292, 204); }, 3.4, color);
  dust(c, w, h, [color, CREAM, shade(color, 0.6)], 130, seed + 21);
}
