// Brushes for everything that is painted on the High Street, along the railway and on the ground of Camlock.
// All of it is drawn with canvas calls when the town is built, in centimetres; nothing has to be downloaded.
import { seeded } from '../kit.js';

export const TAU = Math.PI * 2;
export const INK = '#15131d';
export const WHITE = '#f4f1e8';
export const RED = '#d8232a';
export const NARROW = '"Archivo Narrow", "Arial Narrow", sans-serif';
export const BROAD = 'Cabin, "Trebuchet MS", sans-serif';

/** Fills and lines whatever `path` traces. */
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
export const poly = (c, points, color, line, ink) => shape(c, color, () => {
  points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}, line, ink);
/** An open line through points. */
export const stroke = (c, points, line, ink) => shape(c, null, () => points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))), line, ink);
/** A soft closed shape through points. */
export const blob = (c, points, color, line, ink) => shape(c, color, () => {
  const n = points.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.moveTo(...mid(points[n - 1], points[0]));
  points.forEach((p, i) => c.quadraticCurveTo(p[0], p[1], ...mid(p, points[(i + 1) % n])));
  c.closePath();
}, line, ink);

/** A rectangle with round corners (`roundRect` is missing on older iPhones). */
export function round(c, x, y, w, h, r, color, line, ink) {
  const q = Math.min(r, w / 2, h / 2);
  shape(c, color, () => {
    c.moveTo(x + q, y);
    c.arcTo(x + w, y, x + w, y + h, q);
    c.arcTo(x + w, y + h, x, y + h, q);
    c.arcTo(x, y + h, x, y, q);
    c.arcTo(x, y, x + w, y, q);
    c.closePath();
  }, line, ink);
}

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

/** Runs `draw` with nothing drawn outside this rectangle and its corner as the origin. */
export function inside(c, x, y, w, h, draw) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.translate(x, y);
  draw(w, h);
  c.restore();
}

/** Draws with the origin moved, turned and scaled. */
export function at(c, x, y, turn, k, draw) {
  c.save();
  c.translate(x, y);
  if (turn) c.rotate(turn);
  if (k !== 1) c.scale(k, k);
  draw();
  c.restore();
}

/** A surface in evening light: a little brighter at the top, dark along the lower edge. */
export function solid(c, x, y, w, h, color, k = 0.35) {
  rect(c, x, y, w, h, color);
  rect(c, x, y, w, h, fade(c, 0, y, 0, y + h, `rgba(255,255,255,${k * 0.25})`, 'rgba(0,0,0,0)', `rgba(0,0,0,${k})`));
}

/** Years of rain and hands: speckles, streaks from above, dark corners. Laid over a finished picture. */
export function age(c, w, h, k = 1, seed = 12) {
  const rnd = seeded(seed);
  c.save();
  c.globalCompositeOperation = 'source-atop'; // only on what is painted
  for (let i = 0; i < 22; i++) rect(c, rnd() * w, 0, 0.6 + rnd() * w * 0.02, h * (0.2 + 0.8 * rnd()), `rgba(20,16,12,${0.05 * k * rnd()})`);
  specks(c, w, h, rnd, 50, 0.3, Math.min(w, h) * 0.012, [`rgba(20,16,12,${0.3 * k})`, `rgba(210,205,190,${0.12 * k})`]);
  rect(c, 0, h * 0.8, w, h * 0.2, fade(c, 0, h * 0.8, 0, h, 'rgba(20,16,12,0)', `rgba(20,16,12,${0.35 * k})`));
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

/** One line of lettering centred on (x, y): capitals are h tall, squeezed to fit w. shade: a second, solid edge down and to the right. */
export function words(c, text, x, y, w, h, color, { line = 0, ink = INK, font = NARROW, widest = 1.15, shade = 0, deep = INK, slant = 0, turn = 0, left = false } = {}) {
  c.save();
  c.font = `700 ${h / 0.7}px ${font}`;
  c.textAlign = left ? 'left' : 'center';
  c.lineJoin = 'round';
  c.translate(x, y);
  if (turn) c.rotate(turn);
  c.transform(Math.min(widest, w / c.measureText(text).width), 0, slant, 1, 0, h / 2);
  if (shade) {
    c.fillStyle = c.strokeStyle = deep;
    c.lineWidth = line * 2;
    for (let i = 5; i > 0; i--) {
      if (line) c.strokeText(text, (shade * i) / 5, (shade * i) / 5);
      c.fillText(text, (shade * i) / 5, (shade * i) / 5);
    }
  }
  if (line) {
    c.lineWidth = line * 2;
    c.strokeStyle = ink;
    c.strokeText(text, 0, 0);
  }
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
}

/** Several lines of one size, from y downwards, `step` apart. */
export const lines = (c, list, x, y, w, h, step, color, o) => list.forEach((t, i) => words(c, t, x, y + i * step, w, h, color, o));

/** A person indoors, seen through glass: soft, no face. */
export function figure(c, x, y, k, cloth, skin = '#7a4d35', hair = '#1c1512') {
  at(c, x, y, 0, k, () => {
    const body = () => {
      c.moveTo(-24, 78);
      c.bezierCurveTo(-27, 34, -24, 24, -8, 18);
      c.lineTo(8, 18);
      c.bezierCurveTo(24, 24, 27, 34, 24, 78);
      c.closePath();
    };
    shape(c, cloth, body);
    shape(c, fade(c, -26, 0, 26, 0, 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0)', 'rgba(255,240,210,0.14)'), body);
    oval(c, 0, 6, 10.5, 12.5, skin);
    if (hair) shape(c, hair, () => c.ellipse(0, 1.5, 11.6, 11, 0, Math.PI, TAU));
  });
}

/** What the light of a lamp does to the wall or shelf behind it. */
export function lampOn(c, x, y, r, a = 0.5, color = '255,226,170') {
  rect(c, x - r, y - r, r * 2, r * 2, glowing(c, x, y, r, `rgba(${color},${a})`, `rgba(${color},${a * 0.35})`, `rgba(${color},0)`));
}

// ------------------------------------------------------------------------------------------------
// Spray paint

// Letters as pen strokes in a box one unit high; the fat round pen makes them swell like a proper throw-up.
const PEN = {
  A: [0.76, [[0, 1], [0.38, 0], [0.76, 1]], [[0.2, 0.68], [0.56, 0.68]]],
  B: [0.62, [[0, 0], [0.4, 0], [0.56, 0.2], [0.42, 0.44], [0.04, 0.48], [0.46, 0.5], [0.62, 0.76], [0.44, 1], [0, 1], [0, 0]]],
  C: [0.64, [[0.64, 0.16], [0.42, 0], [0.12, 0.14], [0, 0.5], [0.12, 0.86], [0.42, 1], [0.64, 0.84]]],
  D: [0.7, [[0, 0], [0.4, 0], [0.7, 0.32], [0.7, 0.68], [0.4, 1], [0, 1], [0, 0]]],
  E: [0.6, [[0.6, 0], [0, 0], [0, 1], [0.6, 1]], [[0, 0.5], [0.46, 0.5]]],
  I: [0.02, [[0, 0], [0, 1]]],
  K: [0.66, [[0, 0], [0, 1]], [[0.62, 0], [0.04, 0.52], [0.66, 1]]],
  L: [0.56, [[0, 0], [0, 1], [0.56, 1]]],
  M: [0.86, [[0, 1], [0.08, 0], [0.43, 0.66], [0.78, 0], [0.86, 1]]],
  N: [0.72, [[0, 1], [0, 0], [0.72, 1], [0.72, 0]]],
  O: [0.76, 'o'],
  R: [0.68, [[0, 1], [0, 0], [0.5, 0], [0.66, 0.24], [0.5, 0.5], [0.06, 0.5], [0.3, 0.52], [0.68, 1]]],
  S: [0.62, [[0.62, 0.1], [0.4, 0], [0.12, 0.06], [0, 0.26], [0.14, 0.46], [0.5, 0.56], [0.62, 0.78], [0.46, 0.96], [0.2, 1], [0, 0.88]]],
  T: [0.7, [[0, 0], [0.7, 0]], [[0.35, 0], [0.35, 1]]],
  U: [0.68, [[0, 0], [0, 0.66], [0.16, 0.96], [0.52, 0.96], [0.68, 0.66], [0.68, 0]]],
  W: [0.96, [[0, 0], [0.2, 1], [0.48, 0.3], [0.76, 1], [0.96, 0]]],
  Y: [0.7, [[0, 0], [0.35, 0.52], [0.7, 0]], [[0.35, 0.52], [0.35, 1]]],
};
const TILT = [-0.08, 0.05, -0.03, 0.09, -0.06];
const LIFT = [0.03, -0.05, 0.05, -0.02, 0.02];

/** A bubble-letter piece filling the box (x, y, w, h). `fill` runs from the top of the letters to the bottom. */
export function piece(c, text, x, y, w, h, { fill, rim = WHITE, block = INK, fat = 0.31, drips = true, seed = 3 }) {
  const letters = [...text].map((k) => PEN[k]);
  const gap = fat * 0.74;
  const total = letters.reduce((s, l) => s + (l ? l[0] : 0.2) + gap, 0) - gap + fat;
  const k = Math.min(w / (total + 0.36), h / (1 + fat + 0.36));
  const draw = (color, width, dx = 0, dy = 0) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    let along = fat / 2;
    letters.forEach((l, i) => {
      if (!l) {
        along += 0.2 + gap;
        return;
      }
      at(c, along + l[0] / 2 + dx, 0.5 + LIFT[i % 5] + dy, TILT[i % 5], 1, () => {
        c.translate(-l[0] / 2, -0.5);
        for (const s of l.slice(1)) {
          c.beginPath();
          if (s === 'o') c.ellipse(l[0] / 2, 0.5, l[0] / 2, 0.5, 0, 0, TAU);
          else s.forEach((p, j) => (j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
          c.stroke();
        }
      });
      along += l[0] + gap;
    });
  };
  c.save();
  c.translate(x + (w - total * k) / 2, y + (h - k) / 2);
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  c.globalAlpha = 0.85;
  draw(rim, fat + 0.2, 0.03, 0.03);
  c.globalAlpha = 0.95;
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
      stroke(c, [[dx, 1.05], [dx, 1.2 + rnd() * 0.22]], 0.028, block);
    }
  }
  c.restore();
  worn(c, x, y, w, h, seed);
}

/** Spray does not cover evenly, and the wall has weathered since. */
export function worn(c, x, y, w, h, seed = 3) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.translate(x, y);
  specks(c, w, h, seeded(seed + 40), 380, 0.2, 2.6, ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0.25)']);
  specks(c, w, h, seeded(seed + 41), 12, 10, 50, ['rgba(0,0,0,0.12)']);
  c.restore();
}

/** A quick signature in fat marker. */
export const tag = (text, color) => (c, w, h) => {
  words(c, text, w / 2, h * 0.46, w * 0.9, h * 0.52, color, { font: `italic ${BROAD}`, turn: -0.06 });
  shape(c, null, () => {
    c.moveTo(w * 0.1, h * 0.92);
    c.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.9, h * 0.88);
  }, h * 0.06, color);
};
