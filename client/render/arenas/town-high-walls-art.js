// Camlock, what has been painted on bare brick: two advertisements that have outlived what they were for, a pigeon, a welcome for
// everybody, and arrows for whoever is new here. All of it is worn, so that the brick shows through. Bills and ivy as well.
// Drawn in centimetres; town-high-walls.js says what hangs where.
import { BROAD, INK, WHITE, at, blob, disc, oval, poly, rect, round, shape, stroke, words } from './town-high-brush.js';
import { seeded } from '../kit.js';

/** Takes paint off again: along the joints, brick by brick, and in streaks where water runs down. */
function worn(c, w, h, k, seed) {
  const rnd = seeded(seed);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < h; y += 7.5) {
    rect(c, 0, y, w, 1.1, `rgba(0,0,0,${0.35 + 0.3 * k})`);
    const shift = Math.round(y / 7.5) % 2 ? 11 : 0;
    for (let x = -shift; x < w; x += 22.5) {
      rect(c, x, y, 1, 7.5, `rgba(0,0,0,${0.3 + 0.3 * k})`);
      if (rnd() < 0.16 * k) rect(c, x + 1, y + 1, 21.5, 6.5, `rgba(0,0,0,${0.35 + 0.65 * rnd()})`);
    }
  }
  for (let i = 0; i < w / 14; i++) rect(c, rnd() * w, 0, 2 + rnd() * 9, h * (0.3 + 0.7 * rnd()), `rgba(0,0,0,${0.28 * k * rnd()})`);
  c.restore();
}

/** Rain guaranteed: from the days when a firm painted its whole house front. */
function umbrella(c, w, h) {
  const [cream, blue] = ['#efe3c4', '#2a4a78'];
  rect(c, 0, 0, w, h, 'rgba(42,74,120,0.72)');
  rect(c, 10, 10, w - 20, h - 20, null, 5, cream);
  words(c, 'BLOTT & SONS', w / 2, 60, w - 80, 46, cream, { font: BROAD, shade: 5, deep: '#152a48' });
  words(c, 'UMBRELLAS', w / 2, 128, w - 60, 62, '#f0c23a', { font: BROAD, shade: 6, deep: '#152a48' });
  at(c, w / 2, 300, 0.1, 1, () => {
    // The umbrella, blown inside out by the third day.
    shape(c, cream, () => { c.moveTo(-128, 20); c.bezierCurveTo(-116, -96, 116, -96, 128, 20); c.quadraticCurveTo(96, -6, 64, 20); c.quadraticCurveTo(32, -6, 0, 20); c.quadraticCurveTo(-32, -6, -64, 20); c.quadraticCurveTo(-96, -6, -128, 20); });
    for (const k of [-64, 0, 64]) shape(c, null, () => { c.moveTo(0, -68); c.quadraticCurveTo(k * 0.9, -50, k, 20); }, 4, blue);
    stroke(c, [[0, -68], [0, -84]], 7, cream);
    shape(c, null, () => { c.moveTo(0, 14); c.lineTo(0, 108); c.arc(17, 108, 17, Math.PI, 0, true); }, 9, cream);
    for (const [x, y] of [[-150, -70], [-100, -100], [104, -104], [156, -56], [-160, 20], [160, 34], [-96, 66], [92, 76], [-46, 96], [60, 116]]) stroke(c, [[x, y], [x - 7, y + 24]], 5, 'rgba(239,227,196,0.8)');
  });
  words(c, 'RAIN GUARANTEED', w / 2, h - 88, w - 70, 36, cream, { font: BROAD });
  words(c, 'SINCE 1894', w / 2, h - 42, 170, 24, '#f0c23a', { font: BROAD });
  worn(c, w, h, 1, 4);
}

/** Why the kebab shop is called what it is called. */
function organs(c, w, h) {
  const [ochre, ink] = ['#e6b45a', '#3a1c14'];
  rect(c, 0, 0, w, h, 'rgba(230,180,90,0.7)');
  rect(c, 10, 10, w - 20, h - 20, null, 5, ink);
  words(c, 'J. HUMBLE & DAUGHTER', w / 2, 46, w - 60, 28, ink, { font: BROAD });
  words(c, 'ORGANS', w / 2, 112, w - 70, 78, '#a02a20', { font: BROAD, shade: 6, deep: ink });
  // Pipes, tallest in the middle, and a cat asleep on the keys.
  for (let i = 0; i < 11; i++) {
    const x = w / 2 + (i - 5) * 27;
    const l = 150 - Math.abs(i - 5) * 15;
    round(c, x - 11, 340 - l, 22, l, 6, '#f2e2b8', 3, ink);
    poly(c, [[x - 6, 322], [x + 6, 322], [x, 308]], ink);
  }
  rect(c, w / 2 - 166, 344, 332, 22, '#f8f0dc', 3, ink);
  for (let i = 1; i < 24; i++) if (i % 7 !== 3 && i % 7 !== 0) rect(c, w / 2 - 166 + i * 13.8 - 3.4, 344, 7, 13, ink);
  shape(c, ink, () => { c.moveTo(w / 2 + 34, 344); c.bezierCurveTo(w / 2 + 44, 316, w / 2 + 96, 316, w / 2 + 104, 344); });
  disc(c, w / 2 + 40, 333, 11, ink);
  for (const s of [0, 1]) poly(c, [[w / 2 + 31 + s * 10, 327], [w / 2 + 33 + s * 10, 316], [w / 2 + 39 + s * 10, 324]], ink);
  words(c, 'TUNED. MENDED. MOURNED.', w / 2, h - 88, w - 70, 30, ink, { font: BROAD });
  words(c, 'PLEASE DO NOT PLAY AFTER TEN', w / 2, h - 44, w - 110, 19, '#a02a20', { font: BROAD });
  worn(c, w, h, 1.1, 9);
}

/** The one who really runs the place: crown of chips, puffer jacket, one gold tooth short of a full set. */
function pigeon(c, w, h) {
  const m = w / 2;
  disc(c, m, h * 0.46, w * 0.485, '#f0b43a');
  for (let i = 0; i < 18; i++) at(c, m, h * 0.46, (i / 18) * Math.PI * 2, 1, () => poly(c, [[-12, -w * 0.485], [12, -w * 0.485], [3, -w * 0.2], [-3, -w * 0.2]], '#e2621c'));
  disc(c, m, h * 0.46, w * 0.36, '#d6447f');
  // jacket
  const coat = '#1f8f86';
  blob(c, [[m - 150, h * 0.8], [m - 158, h * 0.66], [m - 120, h * 0.55], [m - 60, h * 0.5], [m + 60, h * 0.5], [m + 120, h * 0.55], [m + 158, h * 0.66], [m + 150, h * 0.8], [m + 60, h * 0.86], [m - 60, h * 0.86]], coat, 7);
  for (const y of [0.6, 0.68, 0.76]) shape(c, null, () => { c.moveTo(m - 152, h * y + 4); c.quadraticCurveTo(m, h * y + 26, m + 152, h * y + 4); }, 5, '#125a56');
  stroke(c, [[m, h * 0.53], [m, h * 0.85]], 7, '#0f3a38');
  // neck and head
  blob(c, [[m - 62, h * 0.56], [m - 66, h * 0.4], [m - 58, h * 0.26], [m, h * 0.2], [m + 58, h * 0.26], [m + 66, h * 0.4], [m + 62, h * 0.56], [m, h * 0.6]], '#7a86a8', 7);
  for (const [y, t] of [[0.42, '#4aa88a'], [0.46, '#9a5ab0'], [0.5, '#4aa88a']]) shape(c, null, () => { c.moveTo(m - 60, h * y); c.quadraticCurveTo(m, h * y + 26, m + 60, h * y); }, 9, t);
  for (const s of [-1, 1]) { disc(c, m + s * 33, h * 0.31, 17, '#f58a2c', 5); disc(c, m + s * 33, h * 0.31, 7.5, INK); rect(c, m + s * 33 - 21, h * 0.31 - 22, 42, 13, '#5a6688'); stroke(c, [[m + s * 12, h * 0.31 - 8], [m + s * 54, h * 0.31 - 11]], 6, INK); }
  poly(c, [[m - 17, h * 0.345], [m + 17, h * 0.345], [m, h * 0.44]], '#3a3a42', 5);
  oval(c, m, h * 0.342, 20, 9, WHITE, 4);
  // chain
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.06 + (0.88 * i) / 14); disc(c, m + Math.cos(a) * 84, h * 0.53 + Math.sin(a) * 66, 8, '#f0c23a', 3); }
  round(c, m - 30, h * 0.53 + 64, 60, 38, 6, '#f0c23a', 5);
  words(c, 'COO', m, h * 0.53 + 83, 46, 20, INK);
  // crown, out of what people drop
  for (let i = 0; i < 7; i++) at(c, m + (i - 3) * 17, h * 0.2 - 2 + Math.abs(i - 3) * 5, (i - 3) * 0.13, 1, () => round(c, -6.5, -52 + Math.abs(i - 3) * 5, 13, 56, 3, i % 2 ? '#f4c95a' : '#ffe08a', 4));
  words(c, 'KING OF THE CROSSING', m, h - 38, w - 50, 34, WHITE, { line: 5, shade: 5, font: BROAD });
  worn(c, w, h, 0.55, 21);
}

/** On the wall where the safe street begins, in some of the languages one hears in it. */
function welcome(c, w, h) {
  const bands = ['#1f8f86', '#f0b43a', '#d6447f', '#2f6ab0', '#e2621c', '#5a9a5a', '#7a4aa0', '#c8282c'];
  const said = ['SOO DHAWOOW', 'SWAGAT', 'WAGWAN', 'KHUSH AAMDEED', 'E KAABO', 'SHAGOTOM', 'AHLAN', 'WITAMY'];
  const y0 = 128;
  const row = (h - y0) / said.length;
  rect(c, 0, 0, w, y0, '#f4ead2');
  words(c, 'WELCOME', w / 2, 66, w - 36, 84, '#c8282c', { font: BROAD, shade: 6, deep: INK });
  said.forEach((text, i) => {
    rect(c, 0, y0 + i * row, w, row + 0.5, bands[i]);
    // Every band its own cloth.
    for (let x = 0; x < w; x += 24) {
      const y = y0 + i * row;
      const t = 'rgba(255,255,255,0.32)';
      if (i % 4 === 0) poly(c, [[x, y], [x + 12, y + 7], [x + 24, y]], t);
      else if (i % 4 === 1) disc(c, x + 12, y + 5, 3.4, t);
      else if (i % 4 === 2) poly(c, [[x + 12, y + 1], [x + 18, y + 6], [x + 12, y + 11], [x + 6, y + 6]], t);
      else rect(c, x + 3, y + 3, 16, 4, t);
    }
    words(c, text, w / 2, y0 + (i + 0.58) * row, w - 60, row * 0.52, WHITE, { font: BROAD, line: 2.4, shade: 3 });
  });
  worn(c, w, h, 0.4, 33);
}

/** Which way things are. to: -1 = to the left, 1 = to the right. */
const way = (text, under, tone, to) => (c, w, h) => {
  const hand = 74;
  rect(c, 0, 0, w, h, tone);
  rect(c, 5, 5, w - 10, h - 10, null, 3, WHITE);
  at(c, to < 0 ? 12 : w - 12, h / 2, 0, 1, () => {
    if (to > 0) c.scale(-1, 1);
    // A hand with a cuff that has pointed the same way for a hundred years.
    round(c, 0, -6, 34, 11, 5, WHITE);
    round(c, 26, -14, 30, 30, 8, WHITE);
    for (const y of [-3, 5]) stroke(c, [[30, y + 1], [40, y + 1]], 2, tone);
    rect(c, 54, -17, 13, 36, WHITE);
    rect(c, 57, -17, 2.4, 36, tone);
  });
  const x = to < 0 ? hand + (w - hand) / 2 - 2 : (w - hand) / 2 + 2;
  words(c, text, x, h * 0.4, w - hand - 22, h * 0.36, WHITE, { font: BROAD });
  words(c, under, x, h * 0.76, w - hand - 26, h * 0.16, '#ffe08a', { font: BROAD });
  worn(c, w, h, 0.45, Math.round(w + text.length * 7));
};

/** Bills on bills: nobody ever takes the old ones off first. */
function posters(c, w, h) {
  const bill = (x, y, turn, bw, bh, paper, draw) => at(c, x, y, turn, 1, () => {
    rect(c, -bw / 2 + 2, -bh / 2 + 3, bw, bh, 'rgba(10,8,14,0.4)');
    rect(c, -bw / 2, -bh / 2, bw, bh, paper);
    draw(bw, bh);
    // A corner has come off and the wall shows, or the bill before.
    poly(c, [[bw / 2, bh / 2], [bw / 2 - 15, bh / 2], [bw / 2, bh / 2 - 19]], '#b8ab90');
  });
  bill(118, 62, 0.02, 74, 100, '#d9c9a4', (bw) => { words(c, 'LOST', 0, -34, bw - 12, 22, '#8a7a5a'); });
  bill(45, 72, -0.03, 80, 112, '#f0b43a', (bw) => {
    words(c, 'THE DAMP', 0, -40, bw - 8, 19, INK, { font: BROAD });
    words(c, 'PATCHES', 0, -20, bw - 8, 19, INK, { font: BROAD });
    disc(c, 0, 12, 21, '#d6447f');
    for (const s of [-1, 1]) disc(c, s * 7, 7, 2.6, INK);
    shape(c, null, () => c.arc(0, 26, 8, Math.PI * 1.15, Math.PI * 1.85), 2.6, INK);
    words(c, 'WORLD TOUR: CAMLOCK', 0, 41, bw - 10, 8, INK);
    words(c, 'THEN HOME', 0, 50, bw - 26, 7, INK);
  });
  bill(130, 78, 0.05, 78, 106, '#1f8f86', (bw) => {
    words(c, 'SHAAH', 0, -36, bw - 12, 23, WHITE, { font: BROAD });
    words(c, 'AND POETRY', 0, -17, bw - 14, 12, '#ffe08a', { font: BROAD });
    // A glass of tea with steam.
    poly(c, [[-13, 0], [13, 0], [9, 27], [-9, 27]], '#c46a2c', 2.4, WHITE);
    for (const x of [-6, 1, 8]) shape(c, null, () => { c.moveTo(x, -3); c.quadraticCurveTo(x + 4, -7, x, -10); }, 1.8, WHITE);
    words(c, 'THURSDAYS, UPSTAIRS', 0, 37, bw - 10, 8, WHITE);
    words(c, 'BRING A POEM OR A CAKE', 0, 46, bw - 10, 6.4, WHITE);
  });
  bill(214, 70, -0.02, 82, 114, '#c8282c', (bw) => {
    words(c, 'BHANGRA', 0, -38, bw - 8, 20, '#ffe08a', { font: BROAD });
    words(c, 'FOR BEGINNERS', 0, -21, bw - 12, 10, WHITE, { font: BROAD });
    // Two who have got the hang of it.
    for (const [x, tone] of [[-17, '#f0b43a'], [17, '#4ab0a0']]) {
      stroke(c, [[x, 6], [x - 13, -7]], 5, tone); stroke(c, [[x, 6], [x + 13, -7]], 5, tone);
      blob(c, [[x - 8, 24], [x - 7, 3], [x, 0], [x + 7, 3], [x + 8, 24]], tone);
      disc(c, x, -6, 6.4, '#7a4d35');
      stroke(c, [[x - 3, 24], [x - 9, 34]], 4.4, WHITE); stroke(c, [[x + 3, 24], [x + 6, 35]], 4.4, WHITE);
    }
    words(c, 'MIND THE LAMPS', 0, 47, bw - 16, 9, WHITE);
  });
  bill(290, 76, 0.03, 66, 96, '#f4f1e8', (bw) => {
    words(c, 'MISSING', 0, -34, bw - 10, 17, '#c8282c');
    round(c, -23, -22, 46, 38, 3, '#8fa3a8');
    // Cheese and pickle, last seen on this bench.
    poly(c, [[-18, 10], [15, 10], [15, -16]], '#f2e2b8', 2.4, INK);
    poly(c, [[-15, 13], [18, 13], [18, 8], [-13, 8]], '#e8b03a');
    poly(c, [[-16, 16], [19, 16], [19, 12], [-16, 12]], '#c98f4a', 1.6, INK);
    words(c, 'ONE SANDWICH', 0, 25, bw - 14, 9, INK);
    words(c, 'NO QUESTIONS ASKED', 0, 35, bw - 14, 6.4, INK);
  });
  worn(c, w, h, 0.3, 51);
}

/** Ivy, thick at the foot and with thin fingers at the top. */
function ivy(c, w, h) {
  const rnd = seeded(77);
  const arms = [[0.3, 0.92], [0.46, 1], [0.62, 0.8], [0.16, 0.56], [0.82, 0.5]];
  c.lineCap = 'round';
  for (const [x, high] of arms) stroke(c, Array.from({ length: 9 }, (_, i) => [w * (0.5 + (x - 0.5) * (0.5 + 0.5 * (i / 8))) + Math.sin(i * 1.7 + x * 20) * 7, h * (1 - (high * i) / 8)]), 3, '#3a2c1c');
  const leaf = (x, y, r, tone) => at(c, x, y, rnd() * 6.3, r, () => shape(c, tone, () => { c.moveTo(0, 1); c.quadraticCurveTo(-0.9, 0.7, -1, -0.1); c.lineTo(-0.45, -0.25); c.lineTo(0, -1.05); c.lineTo(0.45, -0.25); c.lineTo(1, -0.1); c.quadraticCurveTo(0.9, 0.7, 0, 1); }));
  const tones = ['#1f3a1c', '#2a4c22', '#38602a', '#4a7834', '#5f9040'];
  // From dark to light, so that the lit leaves lie on top.
  for (let q = 0; q < 5; q++) {
    for (const [x, high] of arms) {
      for (let i = 0; i < 46; i++) {
        const k = rnd() ** 1.35;
        const wide = (1 - k) * 0.17 + 0.035;
        const px = w * (0.5 + (x - 0.5) * (0.5 + 0.5 * k)) + (rnd() - 0.5) * 2 * wide * w;
        const py = h * (1 - high * k) + (rnd() - 0.5) * 12;
        leaf(Math.min(w - 7, Math.max(7, px)), Math.min(h - 6, Math.max(8, py)), 5 + rnd() * 4.2 - q * 0.4, tones[q]);
      }
    }
  }
}

/** The hands of the infants' class, every one a different colour, at the height of the infants' class. */
function hands(c, w, h) {
  const rnd = seeded(5);
  const tones = ['#f0b43a', '#d6447f', '#4ab0a0', '#e2621c', '#5a9ad6', '#f4f1e8', '#8fc04a'];
  for (let i = 0; i < 17; i++) {
    at(c, 16 + ((i * 0.618) % 1) * (w - 32), 18 + rnd() * (h - 36), (rnd() - 0.5) * 0.9, 0.82 + rnd() * 0.3, () => {
      const t = tones[i % 7];
      round(c, -6, -3, 12, 12, 4, t);
      for (const [x, l] of [[-4.6, 9], [-1.5, 11], [1.6, 10.4], [4.6, 8]]) stroke(c, [[x, 0], [x * 1.3, -l]], 2.7, t);
      stroke(c, [[5, 5], [11, 0]], 2.9, t);
    });
  }
}

export function defineWalls(a) {
  a.define('posters', 3.3, 1.42, 90, posters);
  a.define('ivy', 2.6, 4.4, 58, ivy);
  a.define('hands', 1.9, 0.9, 80, hands);
  a.define('wall-umbrella', 4.6, 5.2, 62, umbrella);
  a.define('wall-organs', 4.6, 4.9, 62, organs);
  a.define('wall-pigeon', 4.6, 5.0, 62, pigeon);
  a.define('wall-welcome', 4.4, 5.6, 62, welcome);
  a.define('arrow-market', 2.7, 0.9, 82, way('OLD STABLES', 'MARKET. HAGGLE NICELY', '#2f6653', -1));
  a.define('arrow-cage', 2.7, 0.9, 82, way('THE CAGE', 'SETTLE IT PROPERLY', '#7a2a24', -1));
  a.define('arrow-row', 2.7, 0.9, 82, way('BOARDED ROW', 'NOBODY LIVES THERE. HONEST', '#3a3f5a', 1));
  a.define('arrow-wharf', 2.7, 0.9, 82, way('THE WHARF', 'BRING YOUR OWN LIGHT', '#2f5a78', 1));
}
