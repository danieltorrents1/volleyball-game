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
  T: [0.52, [[0, 1], [0.52, 1]], [[0.26, 1], [0.26, 0]]],
  W: [0.76, [[0, 1], [0.18, 0], [0.38, 0.7], [0.58, 0], [0.76, 1]]],
  ' ': [0.2],
};

/** Words on a Form, x and y in the middle, `size` high. */
export function letters(c, F, text, { x = 0, y, size, width = size * 0.2, color = 'white', back = true, gap = 0.2, lift = 0.008 }) {
  const list = [...text].map((ch) => GLYPHS[ch]);
  const total = list.reduce((sum, [w]) => sum + w + gap, -gap);
  let left = -total / 2;
  // On the back, the reader's right is the wearer's right, at -x.
  const dir = back ? -1 : 1;
  for (const [w, ...lines] of list) {
    for (const line of lines) c.stroke(F, line.map(([u, v]) => [x + dir * (left + u) * size, y + (v - 0.5) * size]), width, color, { back, lift, bone: 'trunk' });
    left += w + gap;
  }
}

/** The badge of NORF: the word beside three towers of rising height. x, y: its middle; size: height of the letters. */
export function norf(c, F, x, y, size, { back = false, lift = 0.012, patch = 'ink', color = 'white' } = {}) {
  const dir = back ? -1 : 1;
  const w = size * 2.75;
  if (patch) c.patch(F, [[x - w, y - size * 0.95, x + w, y - size * 0.95], [x - w, y + size * 0.95, x + w, y + size * 0.95]], patch, { back, lift, thick: 0.009, across: 2, bone: 'trunk', fine: 3.4, even: true, until: 1, stiff: true, name: 'badge' });
  [0.55, 0.85, 1.15].forEach((h, i) => {
    const u = x - dir * size * (2.2 - i * 0.42);
    c.stroke(F, [[u, y - size * 0.5], [u, y + size * (h - 0.5)]], size * 0.27, i === 2 ? 'own' : color, { back, lift: lift + 0.002, bone: 'trunk' });
  });
  letters(c, F, 'NORF', { x: x + dir * size * 0.72, y, size, width: size * 0.23, gap: 0.2, back, lift: lift + 0.002, color });
}

/** Teeth across the chest or the back: a zigzag of n points, `h` up and down. */
export const teeth = (c, F, y, h, n, x, width, color, o) => c.stroke(F, Array.from({ length: n * 2 + 1 }, (_, i) => [-x + (i / (n * 2)) * 2 * x, y + (i % 2 ? h : -h)]), width, color, { bone: 'trunk', lift: 0.008, ...o });

/** A zigzag round an arm or a leg. at(angle, height, lift) gives the points. */
export function limbZag(c, at, y, h, color, lift = 0.012, n = 12) {
  const row = (d) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * Math.PI * 2, y + d + (i % 2 ? 0.016 : -0.016), lift)).flat();
  c.grid([row(-h / 2), row(h / 2)], color, { flat: true });
}
