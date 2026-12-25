// Camlock, painted surfaces: the ground, windows and doors, street art, and the skins of the giant things over the shops.
import { seeded } from '../kit.js';
import { pigeonHead, trainer } from './town-high-signs.js';
import { BROAD, INK, RED, TAU, WHITE, age, at, blob, disc, fade, figure, glowing, inside, oval, piece, poly, rect, round, shape, solid, specks, stroke, tag, words, worn } from './town-high-brush.js';

// ------------------------------------------------------------------------------------------------
// The ground (tiles, and things that lie on them)

/** Paving slabs, no two the same grey, some of them replaced by whoever had one left. */
function slabs(c, w, h) {
  const rnd = seeded(5);
  rect(c, 0, 0, w, h, '#4b4a48');
  const rows = 3;
  const rh = h / rows;
  for (let j = 0; j < rows; j++) {
    const n = j % 2 ? 3 : 4;
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      const g = 118 + Math.round(rnd() * 30);
      const x = i * sw + (j % 2 ? 0 : 0);
      rect(c, x + 0.7, j * rh + 0.7, sw - 1.4, rh - 1.4, `rgb(${g + 6},${g + 1},${g - 8})`);
      rect(c, x + 0.7, j * rh + 0.7, sw - 1.4, 1.2, 'rgba(255,255,255,0.12)');
      if (rnd() < 0.2) stroke(c, [[x + sw * 0.2, j * rh + 1], [x + sw * 0.4, j * rh + rh * 0.5], [x + sw * 0.34, j * rh + rh - 1]], 0.7, 'rgba(30,28,26,0.7)');
    }
  }
  specks(c, w, h, rnd, 90, 0.5, 2, ['rgba(30,28,28,0.45)', 'rgba(224,220,208,0.35)', 'rgba(60,56,52,0.5)']); // chewing gum
  specks(c, w, h, rnd, 9, 14, 50, ['rgba(30,28,26,0.1)', 'rgba(200,190,170,0.07)']);
}

/** Granite setts, worn round by hooves and later by trainers. */
function cobbles(c, w, h) {
  const rnd = seeded(9);
  rect(c, 0, 0, w, h, '#2b2927');
  const rows = 12;
  const rh = h / rows;
  for (let j = 0; j < rows; j++) {
    const n = 8;
    const sw = w / n;
    for (let i = -1; i <= n; i++) {
      const g = 92 + Math.round(seeded(j * 31 + ((i + n) % n) * 7)() * 44);
      const x = i * sw + (j % 2 ? sw / 2 : 0);
      round(c, x + 0.8, j * rh + 0.8, sw - 1.6, rh - 1.6, 3.4, `rgb(${g + 5},${g},${g - 8})`);
      round(c, x + 2.4, j * rh + 1.8, sw - 6, rh * 0.36, 2.4, 'rgba(255,250,240,0.13)');
    }
  }
  specks(c, w, h, rnd, 40, 0.6, 3, ['rgba(60,74,40,0.4)', 'rgba(24,22,20,0.4)']);
}

/** Road paint, with nothing round it: `tone` white or yellow, eaten by wheels. */
const paint = (tone, n) => (c, w, h) => {
  rect(c, 0, h * 0.04, w, h * 0.92, tone);
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, seeded(31), n, 0.4, 2.6, ['#000', 'rgba(0,0,0,0.6)']);
  c.globalCompositeOperation = 'source-over';
};

function pool(c, w) {
  const r = w / 2;
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,178,96,${0.26 * (1 - i / 10) ** 2})`);
  disc(c, r, r, r, g);
}

/** What stands on the ground darkens it: a soft square, and a strip for the foot of a wall (dark at its upper edge). */
function shadow(c, w, h) {
  const n = 12;
  for (let i = 0; i < n; i++) round(c, (i * w) / 2 / n, (i * h) / 2 / n, w - (i * w) / n, h - (i * h) / n, (w * 0.3 * (n - i)) / n, 'rgba(8,8,12,0.13)');
}
const foot = (c, w, h) => rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, 'rgba(8,8,12,0.72)', 'rgba(8,8,12,0.3)', 'rgba(8,8,12,0.09)', 'rgba(8,8,12,0)'));

function manhole(c, w) {
  const r = w / 2;
  disc(c, r, r, r, '#3a3936');
  disc(c, r, r, r * 0.9, '#6a6964');
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (Math.hypot(i, j) < 4.5) rect(c, r + i * r * 0.18 - 1.9, r + j * r * 0.18 - 1.9, 3.8, 3.8, (i + j) % 2 ? '#4b4a47' : '#7d7b75');
  round(c, r * 0.5, r * 0.82, r, r * 0.36, 1, '#6a6964');
  words(c, 'DO NOT', r, r, r * 0.8, 7, '#33322f');
}
function grate(c, w, h) {
  rect(c, 0, 0, w, h, '#5c5b57');
  rect(c, 2.4, 2.4, w - 4.8, h - 4.8, '#0c0c0d');
  for (let x = 6; x < w - 4; x += 6) rect(c, x, 2, 2.6, h - 4, '#6c6b66');
}
/** The little bumps that say "kerb" to whoever cannot see it. */
function bumps(c, w, h) {
  rect(c, 0, 0, w, h, '#8a5a48');
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const [x, y] = [(i + 0.5) * (w / 6), (j + 0.5) * (h / 6)]; disc(c, x + 0.4, y + 0.6, 2.2, 'rgba(20,10,6,0.5)'); disc(c, x, y, 2, '#a87058'); }
  rect(c, 0, 0, w, 0.8, 'rgba(20,10,8,0.6)');
  rect(c, 0, 0, 0.8, h, 'rgba(20,10,8,0.6)');
}
const mark = (draw) => (c, w, h) => { draw(c, w, h); worn(c, 0, 0, w, h, 5); };
/** What wind and people leave in corners: leaves, a flat cup, a receipt. */
function leaves(c, w, h) {
  const rnd = seeded(14);
  for (let i = 0; i < 90; i++) {
    const [x, y] = [rnd() * w, h * (0.02 + 0.96 * rnd() ** 1.6)];
    oval(c, x, y, 2.6 + rnd() * 2.4, 1.4 + rnd(), ['#6b4f22', '#7a5f2a', '#55401f', '#8a5a2a', '#4a4a28'][i % 5], 0, INK, rnd() * TAU);
  }
  at(c, w * 0.7, h * 0.2, 0.4, 1, () => { rect(c, 0, 0, 13, 9, '#d8d2c0'); rect(c, 1, 2, 9, 1, '#8d8a82'); rect(c, 1, 4.4, 11, 1, '#8d8a82'); });
  at(c, w * 0.3, h * 0.13, 1.1, 1, () => { round(c, 0, 0, 12, 8, 2, '#c3272c'); round(c, 9, 0.6, 4, 7, 1, WHITE); });
}
function skid(c, w, h) {
  for (const y of [0.18, 0.76]) for (let i = 0; i < 26; i++) rect(c, (i / 26) * w, h * y - 5 + Math.sin(i * 0.24) * 5, w / 26 + 0.5, 10, `rgba(12,12,13,${0.5 * Math.sin((Math.PI * (i + 0.5)) / 26)})`);
}

// ------------------------------------------------------------------------------------------------
// Windows and doors

/** A sash window, two panes over two: what is behind it, the evening in the glass, the frame. */
const sash = (light, dark, behind, frame = '#dcd8cc') => (c, w, h) => {
  rect(c, 0, 0, w, h, glowing(c, w * 0.45, h * 0.24, w * 1.1, light, dark));
  behind(c, w, h);
  rect(c, 0, 0, w, h, fade(c, 0, 0, w * 0.5, h, 'rgba(120,140,170,0.30)', 'rgba(60,70,90,0.05)', 'rgba(20,24,30,0.16)'));
  const bar = (x, y, bw, bh) => { rect(c, x, y, bw, bh, frame); rect(c, x, y + bh - 0.9, bw, 0.9, 'rgba(0,0,0,0.4)'); rect(c, x + bw - 0.8, y, 0.8, bh, 'rgba(0,0,0,0.32)'); };
  for (const x of [0, w - 5]) bar(x, 0, 5, h);
  for (const y of [0, h - 6, h * 0.5 - 2.4]) bar(0, y, w, 5.4);
  bar(w / 2 - 1.3, 0, 2.6, h);
  age(c, w, h, 0.6, 5);
};
const curtains = (c, w, h, color, open = 0.24) => {
  for (const s of [0, 1]) for (let i = 0; i < 5; i++) { const cw = (w * open) / 5; const x = s ? w - 5 - w * open + i * cw : 5 + i * cw; rect(c, x, 0, cw + 0.4, h, color); rect(c, x, 0, cw, h, fade(c, x, 0, x + cw, 0, 'rgba(0,0,0,0.35)', 'rgba(255,240,210,0.12)', 'rgba(0,0,0,0.3)')); }
};
const LAMP = (c, w, h) => { poly(c, [[w * 0.36, h * 0.56], [w * 0.64, h * 0.56], [w * 0.57, h * 0.42], [w * 0.43, h * 0.42]], '#fff4da'); rect(c, w * 0.485, h * 0.56, 3, h * 0.2, '#5a3a22'); rect(c, w * 0.2, h * 0.76, w * 0.6, h * 0.24, '#5b3d28'); };
const WINDOWS = {
  lamp: sash('#ffdba0', '#a8642c', (c, w, h) => { LAMP(c, w, h); curtains(c, w, h, '#a3452e'); }),
  nan: sash('#ffdca8', '#a06a30', (c, w, h) => { figure(c, w * 0.5, h * 0.55, 0.95, '#7a4a66', '#d3a68a', '#dcd8d0'); curtains(c, w, h, '#4f6a5a', 0.2); }),
  cat: sash('#ffcf90', '#96602c', (c, w, h) => { shape(c, '#191512', () => { c.ellipse(w * 0.4, h * 0.88, 13, 21, 0, 0, TAU); c.ellipse(w * 0.4, h * 0.7, 9, 8, 0, 0, TAU); }); for (const s of [-1, 1]) poly(c, [[w * 0.4 + s * 8, h * 0.69], [w * 0.4 + s * 8, h * 0.61], [w * 0.4 + s * 1, h * 0.65]], '#191512'); for (const s of [-1, 1]) disc(c, w * 0.4 + s * 3.4, h * 0.695, 1.3, '#f0c25a'); curtains(c, w, h, '#c98a3c', 0.16); }),
  dark: sash('#3f4a58', '#161b22', (c, w, h) => { for (let i = 0; i < 20; i++) rect(c, (i * w) / 20, 0, w / 20, h, `rgba(200,205,214,${0.05 + 0.07 * Math.sin(i * 2.1) ** 2})`); curtains(c, w, h, '#2c2f38', 0.28); }),
  telly: sash('#a9cdf2', '#22365a', (c, w, h) => { round(c, w * 0.2, h * 0.56, w * 0.6, h * 0.24, 2, '#d8ecf8'); rect(c, w * 0.22, h * 0.7, w * 0.56, h * 0.09, '#4f9a5c'); figure(c, w * 0.7, h * 0.72, 0.6, '#15171d', '#1c1715'); curtains(c, w, h, '#2a2f3c', 0.16); }),
  pink: sash('#f0a0c8', '#6a2a5c', (c, w, h) => { rect(c, 0, 8, w, 3, '#ffd0e8'); figure(c, w * 0.42, h * 0.58, 0.9, '#1d1420', '#241a1c'); curtains(c, w, h, '#6a3a5c', 0.13); }),
  plant: sash('#ffd8a0', '#8f5a2a', (c, w, h) => { for (let k = 0; k < 3; k++) { const x = w * (0.24 + k * 0.27); round(c, x - 8, h * 0.84, 16, 16, 2, ['#b4562f', '#e8dcc4', '#2f6a7a'][k]); for (let i = 0; i < 11; i++) oval(c, x + Math.cos(i * 2.4) * (5 + k * 2), h * (0.72 - k * 0.03) + Math.sin(i * 2.4) * (11 + k * 3), 7, 3, i % 2 ? '#2f4a2a' : '#4d6f3c', 0, INK, i); } }),
  blind: sash('#ffd096', '#8a5428', (c, w, h) => { at(c, 0, 0, 0.05, 1, () => { for (let i = 0; i < 15; i++) rect(c, -4, -4 + i * 6, w + 8, 4.4, '#e0cfae'); rect(c, -4, 86, w + 8, 4, '#c9b48c'); }); figure(c, w * 0.62, h * 0.72, 0.8, '#2f5a6a', '#a5714f'); }),
  // Somebody uses the first floor for something else: storerooms, an office, dance lessons.
  store: sash('#dfe9f0', '#5a6a7a', (c, w, h) => { rect(c, 0, 5, w, 3, '#ffffff'); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) solid(c, 8 + i * 28, h * (0.62 + j * 0.18), 26, 26, ['#b98a52', '#a87a45', '#c39a63'][(i + j) % 3]); }),
};

/** A glazed shop door with the light behind it. */
const shopDoor = (frame, sign, ink, tone = '#f0cf98') => (c, w, h) => {
  solid(c, 0, 0, w, h, frame, 0.3);
  const [x, y, gw, gh] = [11, 12, w - 22, h - 60];
  rect(c, x, y, gw, gh, fade(c, 0, y, 0, y + gh, tone, '#c98a4c', '#5a3a22'));
  poly(c, [[x + 6, y + gh], [x + 26, y + gh], [x + gw, y + 20], [x + gw, y]], 'rgba(230,240,255,0.14)');
  rect(c, x, y, gw, gh, null, 1.6, 'rgba(0,0,0,0.5)');
  round(c, w / 2 - 20, 58, 40, 17, 2, '#161214');
  words(c, sign, w / 2, 66.5, 34, 9, ink);
  rect(c, w - 17, h * 0.42, 3, 40, '#c9ccd2');
  solid(c, 11, h - 40, w - 22, 30, 'rgba(0,0,0,0.2)', 0.4);
  rect(c, 0, h - 7, w, 7, '#8f8d86');
  age(c, w, h, 0.9, 9);
};
/** The door beside the shop, to whoever lives above it. White, to be tinted. */
function streetDoor(c, w, h) {
  solid(c, 0, 0, w, h, '#ffffff', 0.4);
  round(c, 14, 12, w - 28, 32, 2, fade(c, 0, 12, 0, 44, '#ffe0a0', '#c98a4c'));
  rect(c, w / 2 - 1, 12, 2, 32, '#e8e8e8');
  for (const [y, ph] of [[60, 56], [134, 58]]) for (const s of [0, 1]) { const x = s ? w / 2 + 3 : 11; rect(c, x, y, w / 2 - 14, ph, 'rgba(0,0,0,0.28)'); rect(c, x + 2, y + 2, w / 2 - 18, ph - 3, '#f4f4f4'); }
  rect(c, w / 2 - 12, 121, 24, 5, '#6a5a3a');
  disc(c, w - 9, 112, 2.6, '#6a5a3a');
  for (let i = 0; i < 4; i++) rect(c, 4, 64 + i * 8, 4, 5, i % 2 ? '#d8c890' : '#b9bfc8'); // bells
  age(c, w, h, 1.2, 9);
}
/** Corrugated steel, white to be tinted: `ribs` to a tile. */
const ribs = (n) => (c, w, h) => {
  rect(c, 0, 0, w, h, '#ffffff');
  for (let i = 0; i < n; i++) rect(c, 0, (i * h) / n, w, h / n, fade(c, 0, (i * h) / n, 0, ((i + 1) * h) / n, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.08)', 'rgba(0,0,0,0.5)'));
};

// ------------------------------------------------------------------------------------------------
// Street art, all our own

function foxArt(c, w, h) {
  // A sleeping fox as long as the shutter, curled round a lamp.
  const [o, d, cream] = ['#e0702a', '#8a3a1c', '#f6e6cc'];
  oval(c, w * 0.52, h * 0.56, w * 0.47, h * 0.42, 'rgba(47,109,122,0.95)');
  oval(c, w * 0.52, h * 0.56, w * 0.4, h * 0.35, 'rgba(88,171,147,0.95)');
  blob(c, [[w * 0.2, h * 0.5], [w * 0.36, h * 0.2], [w * 0.62, h * 0.16], [w * 0.88, h * 0.4], [w * 0.92, h * 0.76], [w * 0.7, h * 0.92], [w * 0.34, h * 0.92], [w * 0.16, h * 0.76]], o, 3, INK);
  blob(c, [[w * 0.94, h * 0.62], [w * 0.98, h * 0.86], [w * 0.7, h * 1], [w * 0.36, h * 0.99], [w * 0.22, h * 0.9], [w * 0.4, h * 0.82], [w * 0.68, h * 0.82], [w * 0.84, h * 0.7]], d, 3, INK);
  blob(c, [[w * 0.22, h * 0.9], [w * 0.4, h * 0.83], [w * 0.4, h * 0.98], [w * 0.28, h * 0.98]], cream, 2, INK);
  poly(c, [[w * 0.1, h * 0.36], [w * 0.13, h * 0.12], [w * 0.23, h * 0.28], [w * 0.33, h * 0.24], [w * 0.42, h * 0.06], [w * 0.45, h * 0.34], [w * 0.4, h * 0.6], [w * 0.24, h * 0.78], [w * 0.12, h * 0.62]], o, 3, INK);
  poly(c, [[w * 0.15, h * 0.28], [w * 0.155, h * 0.18], [w * 0.2, h * 0.28]], '#3a1c14');
  poly(c, [[w * 0.36, h * 0.24], [w * 0.405, h * 0.15], [w * 0.42, h * 0.3]], '#3a1c14');
  poly(c, [[w * 0.115, h * 0.56], [w * 0.24, h * 0.6], [w * 0.4, h * 0.56], [w * 0.36, h * 0.68], [w * 0.24, h * 0.78], [w * 0.15, h * 0.68]], cream);
  disc(c, w * 0.235, h * 0.76, 5, INK);
  for (const x of [0.18, 0.33]) shape(c, null, () => c.arc(w * x, h * 0.46, w * 0.03, 0.2, Math.PI - 0.2), 3, INK);
  for (const [x, y, s] of [[0.5, 0.36, 9], [0.58, 0.28, 13], [0.68, 0.2, 18]]) words(c, 'Z', w * x, h * y, s * 1.4, s, cream, { font: BROAD });
  worn(c, 0, 0, w, h, 6);
}
function birdArt(c, w, h) {
  // Three pigeons in a row who run this street and know it.
  rect(c, 0, h * 0.08, w, h * 0.9, '#f0b93a');
  for (let i = 0; i < 9; i++) poly(c, [[w * (i / 9), h * 0.98], [w * ((i + 0.5) / 9), h * 0.98], [w * ((i + 0.9) / 9), h * 0.08], [w * ((i + 0.4) / 9), h * 0.08]], '#e8a42a');
  [['#6f7fae', '#38b090'], ['#4a5a8a', '#d6447f'], ['#9aa8c8', '#7a3f9a']].forEach(([b, n], i) => {
    const x = w * (0.19 + i * 0.31);
    pigeonHead(c, x, h * (0.6 - (i === 1 ? 0.05 : 0)), (h / 128) * (i === 1 ? 1.18 : 1), { body: b, neck: n });
  });
  // The one in the middle has a hat. Nobody mentions it.
  at(c, w * 0.49, h * 0.24, -0.1, h / 210, () => { round(c, -28, -16, 56, 26, 12, '#c3272c'); round(c, -36, 4, 74, 10, 5, '#8a1a20'); disc(c, 0, -18, 7, WHITE); });
  words(c, 'WHAT', w * 0.87, h * 0.2, w * 0.2, h * 0.13, INK, { font: BROAD, turn: 0.1 });
  worn(c, 0, 0, w, h, 8);
}
function heronArt(c, w, h) {
  stroke(c, [[w * 0.42, h * 0.62], [w * 0.4, h * 0.9]], 5, '#e0913c');
  stroke(c, [[w * 0.56, h * 0.62], [w * 0.6, h * 0.9]], 5, '#e0913c');
  trainer(c, w * 0.36, h * 0.93, w / 190, '#f4f1e8', '#ff4f9a');
  trainer(c, w * 0.58, h * 0.95, w / 190, '#f4f1e8', '#ff4f9a');
  blob(c, [[w * 0.3, h * 0.44], [w * 0.5, h * 0.36], [w * 0.8, h * 0.5], [w * 0.98, h * 0.7], [w * 0.62, h * 0.68], [w * 0.32, h * 0.62]], '#7f9ab8', 3, INK);
  blob(c, [[w * 0.5, h * 0.46], [w * 0.76, h * 0.52], [w * 0.9, h * 0.68], [w * 0.6, h * 0.6]], '#4a6488');
  shape(c, null, () => { c.moveTo(w * 0.36, h * 0.52); c.bezierCurveTo(w * 0.14, h * 0.4, w * 0.6, h * 0.3, w * 0.42, h * 0.14); }, 16, INK);
  shape(c, null, () => { c.moveTo(w * 0.36, h * 0.52); c.bezierCurveTo(w * 0.14, h * 0.4, w * 0.6, h * 0.3, w * 0.42, h * 0.14); }, 11, '#c9d6e4');
  oval(c, w * 0.42, h * 0.12, w * 0.1, h * 0.04, '#c9d6e4', 3);
  poly(c, [[w * 0.34, h * 0.1], [w * 0.02, h * 0.16], [w * 0.35, h * 0.145]], '#f0b93a', 3);
  stroke(c, [[w * 0.5, h * 0.1], [w * 0.72, h * 0.13]], 4, INK);
  disc(c, w * 0.39, h * 0.115, 3, '#fff7c0', 1.6);
  worn(c, 0, 0, w, h, 12);
}

// ------------------------------------------------------------------------------------------------
// Skins of the giants

/** Meat, layer on layer, browned where the fire has been. Wraps round the spit. */
function meat(c, w, h) {
  const rnd = seeded(4);
  rect(c, 0, 0, w, h, '#8a4a26');
  const n = 13;
  for (let j = 0; j < n; j++) {
    const y = (j * h) / n;
    for (let i = -1; i < 7; i++) {
      const x = ((i + (j % 2) * 0.5) * w) / 6;
      const t = ['#b06a34', '#9a5428', '#c27c3e', '#84421f', '#a85e2c'][Math.floor(seeded(j * 9 + ((i + 6) % 6))() * 5)];
      round(c, x, y + 1, w / 6 + 6, h / n - 1.4, h / n / 2.4, t);
      round(c, x + 4, y + 2, w / 9, h / n / 5, 2, 'rgba(255,214,150,0.32)');
    }
    rect(c, 0, y + h / n - 2.6, w, 3, 'rgba(50,18,6,0.55)');
  }
  specks(c, w, h, rnd, 60, 0.8, 4, ['rgba(60,24,8,0.5)', 'rgba(255,220,150,0.25)']);
}
function record(c, w) {
  const r = w / 2;
  disc(c, r, r, r, '#121116');
  for (let i = 0; i < 26; i++) disc(c, r, r, r * (0.36 + i * 0.024), null, 0.8, i % 6 === 5 ? '#050507' : 'rgba(120,118,136,0.32)');
  for (const a of [-0.7, 2.44]) { c.fillStyle = 'rgba(214,224,255,0.16)'; c.beginPath(); c.moveTo(r, r); c.arc(r, r, r * 0.98, a - 0.2, a + 0.2); c.closePath(); c.fill(); }
  disc(c, r, r, r * 0.33, '#e98a3a');
  shape(c, '#c3272c', () => { c.arc(r, r, r * 0.33, 0, Math.PI); c.closePath(); });
  words(c, 'THE FINAL', r, r * 0.84, r * 0.46, r * 0.07, INK, { font: BROAD });
  words(c, 'COUNTDOWN', r, r * 1.12, r * 0.5, r * 0.07, WHITE, { font: BROAD });
  words(c, '45, or thereabouts', r, r * 1.22, r * 0.36, r * 0.035, WHITE);
  disc(c, r, r, r * 0.035, '#d9d4c4');
}
function coin(c, w) {
  const r = w / 2;
  disc(c, r, r, r, '#b8c0ca');
  disc(c, r, r, r * 0.8, '#e2a62e');
  disc(c, r, r, r * 0.8, null, 3, '#a06c14');
  for (let i = 0; i < 40; i++) disc(c, r + Math.cos((i / 40) * TAU) * r * 0.9, r + Math.sin((i / 40) * TAU) * r * 0.9, r * 0.022, '#8a929c');
  words(c, 'ONE', r, r * 0.66, r * 0.7, r * 0.2, '#7a4e0c', { font: BROAD });
  words(c, 'QUID', r, r * 1.04, r * 1.2, r * 0.34, '#7a4e0c', { font: BROAD });
  words(c, 'CHEWED BUT GOOD', r, r * 1.4, r * 0.9, r * 0.09, '#7a4e0c');
}
function screen(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, w, h, '#2f2a6a', '#b84a8a', '#f0a05a'));
  words(c, '03:12', w / 2, h * 0.17, w * 0.72, h * 0.09, WHITE);
  words(c, 'Friday, probably', w / 2, h * 0.245, w * 0.6, h * 0.026, WHITE);
  [['MUM', '37 missed calls'], ['BATTERY', '1%, and that is a lie'], ['MUM', 'Saw you on the bus roof']].forEach(([a, b], i) => { round(c, w * 0.07, h * (0.34 + i * 0.13), w * 0.86, h * 0.11, 6, 'rgba(255,255,255,0.86)'); words(c, a, w * 0.13, h * (0.375 + i * 0.13), w * 0.5, h * 0.026, RED, { left: true }); words(c, b, w * 0.13, h * (0.418 + i * 0.13), w * 0.72, h * 0.026, INK, { left: true }); });
  const [x, y] = [w * 0.68, h * 0.72];
  for (let i = 0; i < 13; i++) { const a = i * 0.483; const l = w * (0.35 + 0.5 * seeded(i + 3)()); stroke(c, [[x, y], [x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5], [x + Math.cos(a + 0.12) * l, y + Math.sin(a + 0.12) * l]], 1.1, 'rgba(255,255,255,0.92)'); }
  for (const r of [0.1, 0.2, 0.32]) shape(c, null, () => { for (let i = 0; i <= 13; i++) { const a = i * 0.483; const p = [x + Math.cos(a) * w * r * (i % 2 ? 1 : 0.8), y + Math.sin(a) * w * r * (i % 2 ? 1 : 0.8)]; if (i) c.lineTo(...p); else c.moveTo(...p); } }, 0.9, 'rgba(255,255,255,0.8)');
  round(c, w * 0.36, h * 0.945, w * 0.28, h * 0.01, 2, WHITE);
}
/** Silk with a gold border along its lower edge. */
function silk(c, w, h) {
  rect(c, 0, 0, w, h, '#c22a72');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) at(c, (i + 0.5 + (j % 2) * 0.5) * (w / 4) % w, (j + 0.5) * (h * 0.2), 0.4, 1, () => { blob(c, [[0, -8], [6, -2], [5, 7], [-4, 7], [-6, 0]], '#f0c25a'); blob(c, [[0, -3], [3, 0], [2, 4], [-2, 4], [-3, 1]], '#2f7a5a'); });
  rect(c, 0, h * 0.82, w, h * 0.18, '#e2a62e');
  for (let i = 0; i < 12; i++) poly(c, [[(i * w) / 12, h * 0.985], [((i + 0.5) * w) / 12, h * 0.85], [((i + 1) * w) / 12, h * 0.985]], '#8a1f4c');
  rect(c, 0, h * 0.82, w, 2, '#7a1f4a');
}
/** The barber's stripes, wrapping both ways. */
function stripes(c, w, h) {
  rect(c, 0, 0, w, h, '#f4f1e8');
  for (let i = -2; i < 3; i++) for (const [k, t] of [[0, '#d8232a'], [0.5, '#24508c']]) poly(c, [[(i + k) * w, h], [(i + k + 0.25) * w, h], [(i + k + 1.25) * w, 0], [(i + k + 1) * w, 0]], t);
}
function label(c, w, h) {
  rect(c, 0, 0, w, h, WHITE);
  words(c, 'TO: YOU', w * 0.4, h * 0.17, w * 0.62, h * 0.12, INK, { font: BROAD });
  words(c, 'WE CALLED AT 07:59', w / 2, h * 0.38, w * 0.86, h * 0.09, INK);
  words(c, 'YOU OPENED AT 08:00', w / 2, h * 0.53, w * 0.86, h * 0.09, INK);
  for (let i = 0; i < 22; i++) rect(c, w * 0.08 + i * w * 0.038, h * 0.68, w * (0.01 + (i % 3) * 0.007), h * 0.24, INK);
}

// ------------------------------------------------------------------------------------------------
// Under the arches, on the rails, in the station

/** Shoe boxes, floor to vault. Tile. */
function boxes(c, w, h) {
  const tones = ['#d9702c', '#f0ead8', '#2c2f38', '#58ab93', '#c3272c', '#24508c', '#f0c25a', '#8a929c', '#7a3f9a'];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) { const [bw, bh] = [w / 5, h / 8]; const t = tones[(i * 5 + j * 7) % 9]; solid(c, i * bw, j * bh, bw, bh, t, 0.3); rect(c, i * bw, j * bh, bw, bh * 0.24, 'rgba(255,255,255,0.18)'); rect(c, i * bw + bw * 0.62, j * bh + bh * 0.4, bw * 0.28, bh * 0.36, WHITE); words(c, String(5 + ((i * 3 + j) % 8)), i * bw + bw * 0.76, j * bh + bh * 0.58, bw * 0.2, bh * 0.22, INK); rect(c, i * bw, j * bh, bw, bh, null, 1, 'rgba(10,8,8,0.6)'); }
}
/** Everything that has ever been needed once, with its outline painted behind it so that one can see what is missing. */
function pegs(c, w, h) {
  rect(c, 0, 0, w, h, '#5f7f8a');
  for (let j = 0; j < 9; j++) for (let i = 0; i < 34; i++) disc(c, 8 + i * 15, 8 + j * 16, 0.9, 'rgba(10,20,26,0.5)');
  for (let i = 0; i < 9; i++) { const l = 26 + i * 4; for (const [d, t] of [[1.6, '#f0ead8'], [0, i === 5 ? null : '#c9ccd2']]) if (t) { round(c, 20 + i * 15 - 3 - d, 14 - d, 6 + d * 2, l + d * 2, 2, t); disc(c, 20 + i * 15, 16, 6 + d, t); disc(c, 20 + i * 15, 14 + l, 5 + d, t); } }
  for (let i = 0; i < 4; i++) { rect(c, 176 + i * 22, 12, 4, 36, '#b07a44'); round(c, 167 + i * 22, 8, 22, 10, 2, ['#8f969f', '#5a5f68', '#8f969f', '#c3272c'][i]); }
  for (let i = 0; i < 3; i++) { disc(c, 292 + i * 48, 36, 21, '#17181a'); disc(c, 292 + i * 48, 36, 11, '#8f969f'); disc(c, 292 + i * 48, 36, 3, '#17181a'); }
  rect(c, 432, 8, 58, 76, WHITE);
  rect(c, 435, 11, 52, 38, '#58ab93');
  trainer(c, 461, 32, 0.7, '#f4f1e8', '#d6447f');
  words(c, 'JANUARY, STILL', 461, 58, 48, 7, RED);
  for (let i = 0; i < 21; i++) rect(c, 437 + (i % 7) * 7, 65 + Math.floor(i / 7) * 5.6, 5, 4, i === 9 ? RED : '#d8d2c4');
  for (let i = 0; i < 15; i++) { round(c, 14 + i * 19, 92, 13, 20, 2, ['#c3272c', '#f0c25a', '#24508c', '#e8e4d8', '#3f7a4f'][(i * 3) % 5]); rect(c, 16 + i * 19, 88, 9, 5, '#2a2c33'); }
  rect(c, 6, 112, 296, 4, '#6a4a2c');
  words(c, 'YOU BREAK IT, I MEND IT', 396, 106, 170, 11, '#f2d472', { font: BROAD });
}
/** Half a coach: lit windows with people going somewhere better. */
function coach(c, w, h) {
  solid(c, 0, 0, w, h, '#2b4a6a', 0.35);
  rect(c, 0, h * 0.78, w, h * 0.09, '#e9b13f');
  rect(c, 0, 0, w, h * 0.1, '#c9ccd2');
  const rnd = seeded(6);
  const pane = (x, pw) => {
    round(c, x, h * 0.2, pw, h * 0.42, 7, '#0f1318');
    inside(c, x + 3, h * 0.2 + 3, pw - 6, h * 0.42 - 6, (gw, gh) => {
      rect(c, 0, 0, gw, gh, fade(c, 0, 0, 0, gh, '#fff2cc', '#f0c27a', '#a86a34'));
      for (let i = 0; i * 44 < gw - 20; i++) if (rnd() < 0.75) figure(c, 24 + i * 44, 26 + rnd() * 12, 1.5, ['#24508c', '#7a2f3f', '#2f5a46', '#3a3a44', '#c3472f'][Math.floor(rnd() * 5)], ['#e2ba9e', '#7a4d35', '#a5714f', '#4a2e20'][Math.floor(rnd() * 4)]);
    });
  };
  for (const x of [20, 190, 548, 710]) pane(x, x === 710 ? 130 : 150);
  for (const x of [366, 446]) { solid(c, x, h * 0.13, 76, h * 0.72, '#e2621c', 0.3); round(c, x + 14, h * 0.22, 48, h * 0.34, 6, fade(c, 0, h * 0.2, 0, h * 0.56, '#fff2cc', '#d99a54')); }
  for (let i = 0; i < 40; i++) rect(c, rnd() * w, rnd() * h, 3 + rnd() * 20, 1, 'rgba(20,16,12,0.16)');
}
/** The way down to the platforms, or up; it depends whom one asks. */
function stairs(c, w, h) {
  rect(c, 0, 0, w, h, '#efe6cc');
  for (let i = 0; i < 9; i++) { const k = i / 9; const [x0, y0] = [w * 0.34 * k, h * (0.05 + 0.13 * k)]; rect(c, x0, y0, w - x0 * 2, h * 0.8, `rgba(${40 + 24 * (1 - k)},${30 + 20 * (1 - k)},${22},${0.1 + 0.02 * i})`); }
  rect(c, w * 0.3, h * 0.17, w * 0.4, h * 0.45, '#8a7a58');
  rect(c, w * 0.34, h * 0.22, w * 0.32, 5, '#fffbe6');
  const n = 13;
  for (let i = 0; i < n; i++) { const k = i / n; const y = h * (0.6 + 0.4 * k * k + 0.02 * k); const x = w * 0.3 * (1 - k); rect(c, x, y, w - x * 2, h * 0.07, `rgb(${96 + 90 * k},${88 + 82 * k},${74 + 70 * k})`); rect(c, x, y, w - x * 2, 2 + 2 * k, '#f0c25a'); }
  for (const s of [0, 1]) poly(c, [[s ? w : 0, h * 0.62], [s ? w * 0.7 : w * 0.3, h * 0.42], [s ? w * 0.7 : w * 0.3, h * 0.45], [s ? w : 0, h * 0.7]], '#7a2a22');
  for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const k = i / 3; const x = s ? w * (0.97 - k * 0.2) : w * (0.03 + k * 0.2); rect(c, x - 9 + k * 5, h * (0.26 + k * 0.03), 18 - k * 9, h * (0.17 - k * 0.05), ['#c3272c', '#2c6d84', '#f0c25a'][(i + s) % 3]); }
}

/** Defines everything of this file in an atlas. */
export function defineArt(a) {
  a.define('slab', 2.4, 1.8, 92, slabs, true);
  a.define('cobble', 1.6, 1.6, 105, cobbles, true);
  a.define('line', 2.4, 0.1, 110, paint('rgba(244,241,232,0.92)', 70), true);
  a.define('yellow', 2.4, 0.1, 110, paint('rgba(232,184,46,0.95)', 60), true);
  a.define('paint', 1.6, 0.6, 80, paint('rgba(240,238,228,0.92)', 130), true);
  a.define('pool', 6, 6, 24, pool);
  a.define('shadow', 1, 1, 56, shadow);
  a.define('foot', 0.4, 0.6, 50, foot, true);
  a.define('manhole', 0.7, 0.7, 130, manhole);
  a.define('grate', 0.7, 0.36, 130, grate);
  a.define('bumps', 0.4, 0.4, 110, bumps, true);
  a.define('leaves', 1.4, 1, 90, leaves);
  a.define('skid', 4, 1, 26, skid);
  a.define('busstop', 5.4, 1.3, 52, mark((c, w, h) => words(c, 'BUS STOP', w / 2, h / 2, w * 0.98, h * 0.9, '#e8b82e', { widest: 3 })));
  a.define('look', 1.6, 0.5, 80, mark((c, w, h) => words(c, 'LOOK UP', w / 2, h / 2, w * 0.96, h * 0.76, WHITE, { widest: 2 })));
  for (const [k, draw] of Object.entries(WINDOWS)) a.define(`w-${k}`, 1, 1.5, 100, draw);
  a.define('door-a', 0.96, 2.2, 96, shopDoor('#2a2c33', 'OPEN', '#ff6a48'));
  a.define('door-b', 0.96, 2.2, 96, shopDoor('#e8e2d2', 'SHUT', '#ff9d6a', '#e0b070'));
  a.define('door-c', 0.9, 2.1, 96, streetDoor);
  a.define('ribs', 1, 0.44, 64, ribs(4), true);
  a.define('art-fox', 3.3, 1.9, 74, foxArt);
  a.define('art-birds', 3.2, 1.9, 74, birdArt);
  a.define('art-heron', 1.7, 2.6, 74, heronArt);
  a.define('art-lock', 5.2, 1.7, 72, (c, w, h) => piece(c, 'CAMLOCK', 0, 0, w, h, { fill: ['#f6e08a', '#f09a3f', '#d6447f', '#6a3a9a'], block: '#1c1526', seed: 4 }));
  a.define('art-bob', 4.2, 1.6, 72, (c, w, h) => piece(c, 'TWO BOB', 0, 0, w, h, { fill: ['#d3efe2', '#4fb89a', '#2c6d94'], block: '#121d2a', seed: 8 }));
  a.define('art-wet', 3.4, 1.4, 72, (c, w, h) => piece(c, 'BARE', 0, 0, w, h, { fill: ['#ffd9e6', '#e8558f', '#8a2a6a'], block: '#231222', seed: 6 }));
  a.define('art-mind', 3.6, 1.4, 72, (c, w, h) => piece(c, 'SOLID', 0, 0, w, h, { fill: ['#fff2b0', '#f0b93a', '#c3472f'], block: '#2a1a16', seed: 11 }));
  a.define('tag-allow', 0.9, 0.3, 110, tag('allow it', '#8fd8c0'));
  a.define('tag-bare', 0.9, 0.3, 110, tag('was ere, left', '#e898b8'));
  a.define('tag-peak', 0.9, 0.3, 110, tag('peak', '#f4f1e8'));
  a.define('meat', 2.4, 2.4, 62, meat, true);
  a.define('record', 2.6, 2.6, 82, record);
  a.define('coin', 1.7, 1.7, 86, coin);
  a.define('screen', 1.24, 2.5, 108, screen);
  a.define('silk', 1.2, 1.5, 88, silk, true);
  a.define('stripes', 0.8, 0.8, 70, stripes, true);
  a.define('label', 0.9, 0.7, 120, label);
  a.define('boxes', 1.8, 1.2, 92, boxes, true);
  a.define('pegs', 5, 1.18, 82, pegs);
  a.define('coach', 8.5, 2.5, 40, coach);
  a.define('stairs', 2.6, 2.5, 80, stairs);
}
