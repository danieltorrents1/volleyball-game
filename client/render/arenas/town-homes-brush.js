// Brushes for the pictures of Camlock's water, market, wharf and homes. Everything is painted in centimetres on the atlas
// (estate-flat.js) when the town is built. No real brands, crews or tags anywhere.
import { seeded } from '../kit.js';

export const TAU = Math.PI * 2;
export const INK = '#15131d';
export const WHITE = '#f4f1e8';
export const NARROW = '"Archivo Narrow", "Arial Narrow", sans-serif';
export const ROUND = 'Cabin, "Trebuchet MS", sans-serif';

export function shape(c, color, path, line = 0, ink = INK) {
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
export const rect = (c, x, y, w, h, color, line, ink) => shape(c, color, () => c.rect(x, y, w, h), line, ink);
export const disc = (c, x, y, r, color, line, ink) => shape(c, color, () => c.arc(x, y, r, 0, TAU), line, ink);
export const oval = (c, x, y, rx, ry, color, line, ink, turn = 0) => shape(c, color, () => c.ellipse(x, y, rx, ry, turn, 0, TAU), line, ink);
export const round = (c, x, y, w, h, r, color, line, ink) => shape(c, color, () => c.roundRect(x, y, w, h, r), line, ink);
export const poly = (c, points, color, line, ink) => shape(c, color, () => {
  points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}, line, ink);
/** An open line through points. */
export const line = (c, points, w, ink) => shape(c, null, () => points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))), w, ink);

export function fade(c, x0, y0, x1, y1, ...colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
  return g;
}
export function glowing(c, x, y, r, ...colors) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
  return g;
}

/** A surface in evening light: a little brighter at the top, dark along the lower edge. */
export function solid(c, x, y, w, h, color, k = 0.35) {
  rect(c, x, y, w, h, color);
  rect(c, x, y, w, h, fade(c, 0, y, 0, y + h, `rgba(255,255,255,${k * 0.25})`, 'rgba(0,0,0,0)', `rgba(0,0,0,${k})`));
}

/** One line of lettering centred on (x, y): capitals are h tall, squeezed to fit w. */
export function words(c, text, x, y, w, h, color, { line: edge = 0, ink = INK, font = NARROW, weight = 700, lean = 0, block = 0, side = INK } = {}) {
  c.save();
  c.font = `${weight} ${h / 0.7}px ${font}`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.translate(x, y + h / 2);
  c.transform(1, 0, -lean, 1, 0, 0);
  c.scale(Math.min(1.15, w / c.measureText(text).width), 1);
  if (block) {
    // Fairground letters: a shadow that goes down and to the left, one step after the other.
    c.fillStyle = side;
    for (let i = Math.ceil(block / 0.4); i > 0; i--) c.fillText(text, -i * 0.4, i * 0.4);
  }
  if (edge) {
    c.lineWidth = edge * 2;
    c.strokeStyle = ink;
    c.strokeText(text, 0, 0);
  }
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
}

/** Specks and stains that carry on across the edges of a tile. */
export function specks(c, w, h, rnd, n, r0, r1, colors) {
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

/** Years of rain and hands: speckles, streaks from above, dark corners. Only on what is painted already. */
export function age(c, w, h, k = 1, seed = 12) {
  const rnd = seeded(seed);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 22; i++) rect(c, rnd() * w, 0, 0.6 + rnd() * w * 0.02, h * (0.2 + 0.8 * rnd()), `rgba(20,16,12,${0.05 * k * rnd()})`);
  specks(c, w, h, rnd, 46, 0.3, Math.min(w, h) * 0.012, [`rgba(20,16,12,${0.3 * k})`, `rgba(210,205,190,${0.12 * k})`]);
  rect(c, 0, h * 0.8, w, h * 0.2, fade(c, 0, h * 0.8, 0, h, 'rgba(20,16,12,0)', `rgba(20,16,12,${0.35 * k})`));
  c.restore();
}

/** Rubs holes into what has been painted so far: spray, chalk and old lettering never cover evenly. */
export function worn(c, w, h, k = 1, seed = 5) {
  const rnd = seeded(seed);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, rnd, 260 * k, 0.2, Math.min(w, h) * 0.02, ['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.28)']);
  specks(c, w, h, rnd, 12 * k, Math.min(w, h) * 0.04, Math.min(w, h) * 0.18, ['rgba(0,0,0,0.12)']);
  c.restore();
}

/** A person indoors, seen through glass: soft, no face. */
export function figure(c, x, y, k, cloth, skin = '#7a4d35', hair = '#1c1512') {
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
  oval(c, 0, 5, 10.5, 13, skin);
  shape(c, hair, () => c.ellipse(0, -1, 11.4, 10, 0, Math.PI, TAU));
  c.restore();
}

/** A cat that has seen you first. (x, y) is where it sits, k its size: 1 = 34 cm tall. */
export function cat(c, x, y, k, color = '#191512', eyes = '#e8d25a') {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  oval(c, 0, -11, 9, 12, color);
  oval(c, 0, -26, 7.6, 6.6, color);
  poly(c, [[-7, -28], [-7, -38], [-1.6, -31]], color);
  poly(c, [[7, -28], [7, -38], [1.6, -31]], color);
  for (const s of [-1, 1]) oval(c, s * 3, -27, 1.5, 1.8, eyes);
  shape(c, null, () => {
    c.moveTo(7, -2);
    c.quadraticCurveTo(17, -2, 14, -13);
  }, 2.6, color);
  c.restore();
}

/** A potted plant: (x, y) is the foot of the pot. */
export function pot(c, x, y, k, { clay = '#8a4a30', leaf = ['#2f4a2a', '#456338'], n = 9, flower = null } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (let i = 0; i < n; i++) oval(c, Math.cos(i * 2.4) * 11, -26 + Math.sin(i * 2.4) * 11, 7, 3.2, leaf[i % leaf.length], 0, INK, i);
  if (flower) for (let i = 0; i < 5; i++) disc(c, Math.cos(i * 2.1) * 9, -29 + Math.sin(i * 2.1) * 9, 2.6, flower);
  poly(c, [[-8, -16], [8, -16], [6, 0], [-6, 0]], clay);
  rect(c, -9, -18, 18, 4, clay);
  c.restore();
}

/** A sign: [text, middle 0..1, height 0..1, colour, width 0..1] per line. */
export const plate = (color, lines, { edge = INK, r = 4, inner = null, font = NARROW, old = 0.9 } = {}) => (c, w, h) => {
  round(c, 0.5, 0.5, w - 1, h - 1, r, color, 0.6, edge);
  if (inner) round(c, 4, 4, w - 8, h - 8, r * 0.6, null, 1.6, inner);
  for (const [text, y, k, ink, width = 0.86] of lines) words(c, text, w / 2, h * y, w * width, h * k, ink, { font });
  age(c, w, h, old, lines[0][0].length + 3);
};
