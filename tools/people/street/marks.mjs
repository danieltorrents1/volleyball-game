// Lettering and badges. The lines are printed into the picture; a badge is a small patch of its own with many pixels.
const GLYPHS = {
  A: [0.54, [[0, 0], [0.27, 1], [0.54, 0]], [[0.1, 0.34], [0.44, 0.34]]],
  B: [0.5, [[0, 0], [0, 1], [0.36, 0.96], [0.44, 0.76], [0.3, 0.55], [0.02, 0.52]], [[0.3, 0.54], [0.5, 0.34], [0.42, 0.06], [0, 0]]],
  C: [0.52, [[0.52, 0.84], [0.28, 1], [0.04, 0.78], [0, 0.42], [0.12, 0.1], [0.32, 0], [0.52, 0.14]]],
  D: [0.52, [[0, 0], [0, 1], [0.36, 0.86], [0.52, 0.5], [0.36, 0.13], [0, 0]]],
  E: [0.42, [[0.42, 1], [0, 1], [0, 0], [0.42, 0]], [[0, 0.52], [0.34, 0.52]]],
  F: [0.42, [[0.42, 1], [0, 1], [0, 0]], [[0, 0.52], [0.34, 0.52]]],
  G: [0.56, [[0.54, 0.84], [0.28, 1], [0.04, 0.78], [0, 0.42], [0.12, 0.08], [0.34, 0], [0.56, 0.16], [0.56, 0.46], [0.32, 0.46]]],
  N: [0.54, [[0, 0], [0, 1], [0.54, 0], [0.54, 1]]],
  O: [0.62, [[0.31, 1], [0.05, 0.8], [0, 0.45], [0.1, 0.12], [0.32, 0], [0.54, 0.14], [0.62, 0.5], [0.55, 0.84], [0.31, 1]]],
  R: [0.5, [[0, 0], [0, 1], [0.38, 0.94], [0.46, 0.72], [0.3, 0.5], [0.02, 0.48]], [[0.24, 0.48], [0.5, 0]]],
  2: [0.5, [[0.02, 0.78], [0.22, 1], [0.46, 0.82], [0.42, 0.54], [0, 0], [0.5, 0]]],
  H: [0.54, [[0, 0], [0, 1]], [[0.54, 0], [0.54, 1]], [[0, 0.52], [0.54, 0.52]]],
  I: [0.1, [[0.05, 0], [0.05, 1]]],
  K: [0.5, [[0, 0], [0, 1]], [[0.48, 1], [0.02, 0.44], [0.5, 0]]],
  L: [0.4, [[0, 1], [0, 0], [0.4, 0]]],
  M: [0.68, [[0, 0], [0.04, 1], [0.34, 0.24], [0.64, 1], [0.68, 0]]],
  P: [0.48, [[0, 0], [0, 1], [0.38, 0.94], [0.47, 0.72], [0.34, 0.48], [0.02, 0.44]]],
  S: [0.5, [[0.48, 0.84], [0.26, 1], [0.04, 0.84], [0.1, 0.6], [0.4, 0.42], [0.47, 0.18], [0.26, 0], [0, 0.14]]],
  U: [0.54, [[0, 1], [0, 0.25], [0.14, 0.02], [0.4, 0.02], [0.54, 0.25], [0.54, 1]]],
  Y: [0.52, [[0, 1], [0.26, 0.48], [0.52, 1]], [[0.26, 0.48], [0.26, 0]]],
  T: [0.52, [[0, 1], [0.52, 1]], [[0.26, 1], [0.26, 0]]],
  W: [0.76, [[0, 1], [0.18, 0], [0.38, 0.7], [0.58, 0], [0.76, 1]]],
  ' ': [0.2],
};

/** Words on a Form, x and y in the middle, `size` high. */
export function letters(c, F, text, { x = 0, y, size, width = size * 0.2, color = 'white', back = true, gap = 0.2, lift = 0.008, ...o }) {
  const list = [...text].map((ch) => GLYPHS[ch]);
  const total = list.reduce((sum, [w]) => sum + w + gap, -gap);
  let left = -total / 2;
  // On the back, the reader's right is the wearer's right, at -x.
  const dir = back ? -1 : 1;
  for (const [w, ...lines] of list) {
    for (const line of lines) c.stroke(F, line.map(([u, v]) => [x + dir * (left + u) * size, y + (v - 0.5) * size]), width, color, { back, lift, bone: 'trunk', ...o });
    left += w + gap;
  }
}

/** The badge of NORF: the word beside three towers: middling, tall, low. x, y: its middle; size: height of the letters. */
export function norf(c, F, x, y, size, { back = false, lift = 0.012, patch = 'ink', color = 'white' } = {}) {
  const dir = back ? -1 : 1;
  const w = size * 2.75;
  if (patch) c.patch(F, [[x - w, y - size * 0.95, x + w, y - size * 0.95], [x - w, y + size * 0.95, x + w, y + size * 0.95]], patch, { back, lift, thick: 0.03, across: 2, bone: 'trunk', fine: 3.4, even: true, until: 1, stiff: true, name: 'badge' });
  [0.8, 1.15, 0.55].forEach((h, i) => {
    const u = x - dir * size * (2.2 - i * 0.42);
    c.stroke(F, [[u, y - size * 0.5], [u, y + size * (h - 0.5)]], size * 0.27, i === 1 ? '#e0453c' : color, { back, lift: lift + 0.002, bone: 'trunk' });
  });
  letters(c, F, 'NORF', { x: x + dir * size * 0.72, y, size, width: size * 0.23, gap: 0.2, back, lift: lift + 0.002, color });
}

/** A word on a piece of cloth of its own, so that it can be read: sharp = how many times finer than the rest it is printed. */
export function label(c, F, text, x, y, size, { back = false, lift = 0.008, patch = 'ink', color = 'white', wide = 0.62, bone = 'trunk', sharp = 3.4, sheen, ...o } = {}) {
  const w = (text.length * size * wide) / 2 + size * 0.5;
  const across = Math.max(2, Math.round(w / 0.03));
  c.patch(F, [[x - w, y - size * 0.8, x + w, y - size * 0.8], [x - w, y + size * 0.8, x + w, y + size * 0.8]], patch, { back, lift, thick: 0.012, across, bone, fine: sharp, even: true, until: 1, gloss: sheen, stiff: size < 0.03, name: 'badge' });
  letters(c, F, text, { x, y, size, width: size * 0.24, gap: 0.2, back, lift: lift + 0.002, color, bone, ...o });
}

/** Teeth across the chest or the back: a zigzag of n points, `h` up and down. */
export const teeth = (c, F, y, h, n, x, width, color, o) => c.stroke(F, Array.from({ length: n * 2 + 1 }, (_, i) => [-x + (i / (n * 2)) * 2 * x, y + (i % 2 ? h : -h)]), width, color, { bone: 'trunk', lift: 0.008, ...o });

/** A zigzag round an arm or a leg. at(angle, height, lift) gives the points. */
export function limbZag(c, at, y, h, color, lift = 0.012, n = 12) {
  const row = (d) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * Math.PI * 2, y + d + (i % 2 ? 0.016 : -0.016), lift)).flat();
  c.grid([row(-h / 2), row(h / 2)], color, { flat: true });
}
