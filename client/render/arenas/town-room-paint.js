// What is painted in the rooms under Boarded Row: damp, pictures, a rug, the telly. For the atlas in town-homes-paint.js.
import { seeded } from '../kit.js';
import { INK, NARROW, ROUND, TAU, WHITE, age, cat, disc, fade, figure, glowing, line, oval, poly, rect, round, shape, solid, specks, words, worn } from './town-homes-brush.js';

/** Bare boards. */
function boards(c, w, h) {
  const rnd = seeded(4);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const y = (i * h) / n;
    const k = 0.86 + 0.28 * rnd();
    rect(c, 0, y, w, h / n, `rgb(${Math.round(142 * k)},${Math.round(104 * k)},${Math.round(68 * k)})`);
    for (let j = 0; j < 5; j++) {
      const gy = y + (h / n) * rnd();
      rect(c, 0, gy, w, 0.4 + rnd() * 0.7, `rgba(60,34,16,${0.12 + 0.2 * rnd()})`);
    }
    rect(c, 0, y, w, 1.2, 'rgba(20,10,4,0.75)');
    rect(c, 0, y + 1.2, w, 0.8, 'rgba(255,230,190,0.16)');
    const x = w * rnd();
    rect(c, x, y, 1, h / n, 'rgba(20,10,4,0.7)');
    for (const s of [-3, 4]) disc(c, x + s, y + h / n / 2, 0.7, 'rgba(20,10,4,0.8)');
  }
}

/** A map of rising damp. */
function damp(c, w, h) {
  const rnd = seeded(19);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [w * (0.2 + 0.6 * rnd()), h * (0.5 + 0.5 * rnd()), 12 + rnd() * 34];
    disc(c, x, y, r, glowing(c, x, y, r, 'rgba(18,24,18,0.36)', 'rgba(30,38,26,0.18)', 'rgba(30,38,26,0)'));
  }
  for (let i = 0; i < 90; i++) disc(c, w * (0.12 + 0.76 * rnd()), h * (0.4 + 0.6 * rnd()), 0.5 + rnd() * 1.5, `rgba(20,30,18,${0.3 + 0.4 * rnd()})`);
}

/** A good rug, bought from the market. */
function carpet(c, w, h) {
  rect(c, 0, 0, w, h, '#e4cc94');
  rect(c, 5, 5, w - 10, h - 10, '#26405a');
  rect(c, 14, 14, w - 28, h - 28, '#9a2f28');
  for (let i = 0; i < 18; i++) for (const y of [9.5, h - 9.5]) disc(c, ((i + 0.5) * w) / 18, y, 2.4, i % 2 ? '#e4cc94' : '#c8743a');
  for (let i = 1; i < 11; i++) for (const x of [9.5, w - 9.5]) disc(c, x, ((i + 0.5) * h) / 12, 2.4, i % 2 ? '#e4cc94' : '#c8743a');
  for (const [x, k] of [[0.5, 1], [0.24, 0.62], [0.76, 0.62]]) {
    for (const [s, color] of [[1, '#e4cc94'], [0.8, '#26405a'], [0.5, '#c8743a'], [0.26, '#e4cc94']]) {
      const r = h * 0.32 * k * s;
      poly(c, [...Array(8)].map((_, i) => [w * x + Math.cos((i / 8) * TAU) * r * (i % 2 ? 0.72 : 1.1), h / 2 + Math.sin((i / 8) * TAU) * r * (i % 2 ? 0.72 : 1.1)]), color);
    }
  }
  for (let i = 0; i < w; i += 1.6) rect(c, i, 0, 0.6, h, 'rgba(0,0,0,0.08)');
}

/** A film with ducks in it. */
function telly(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#a8d8f0', '#e8f0d8', '#5a9ab0', '#3f7a90'));
  for (const [x, y, k] of [[0.3, 0.62, 1], [0.52, 0.7, 1.3], [0.78, 0.6, 0.8]]) {
    oval(c, w * x, h * y, 9 * k, 5 * k, '#e8d4a0');
    disc(c, w * x + 7 * k, h * y - 7 * k, 4 * k, '#2f7a4a');
    poly(c, [[w * x + 10 * k, h * y - 7 * k], [w * x + 16 * k, h * y - 6 * k], [w * x + 10 * k, h * y - 4 * k]], '#f0b32c');
  }
  rect(c, w * 0.06, h * 0.86, w * 0.6, h * 0.07, 'rgba(0,0,0,0.6)');
  words(c, 'and then nobody said anything', w * 0.36, h * 0.895, w * 0.54, h * 0.045, WHITE);
}

const framed = (frame, draw) => (c, w, h) => {
  rect(c, 0, 0, w, h, frame);
  rect(c, 1.4, 1.4, w - 2.8, h - 2.8, 'rgba(255,255,255,0.18)');
  rect(c, 3.4, 3.4, w - 6.8, h - 6.8, '#efe9da');
  c.save();
  c.beginPath();
  c.rect(6.4, 6.4, w - 12.8, h - 12.8);
  c.clip();
  draw(c, w, h);
  c.restore();
};
/** Everybody from the street, squeezed into one picture. */
function family(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#7ab0d0', '#e8d0a0'));
  figure(c, w * 0.26, h * 0.5, 0.66, '#c8302a', '#7a4d35');
  figure(c, w * 0.52, h * 0.42, 0.72, '#2f6a5a', '#c89a7a', '#d8d4cc');
  figure(c, w * 0.76, h * 0.52, 0.62, '#e0a83a', '#5a3a28', '#e0567a');
}
function canal(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#f0a53c', '#e8793a', '#3a5a6a', '#1f3f48'));
  disc(c, w * 0.62, h * 0.42, 9, '#fff0c0');
  poly(c, [[w * 0.14, h * 0.62], [w * 0.7, h * 0.62], [w * 0.64, h * 0.74], [w * 0.18, h * 0.74]], '#1d4a3a');
  rect(c, w * 0.22, h * 0.54, w * 0.36, h * 0.08, '#a82a24');
  for (let i = 0; i < 4; i++) rect(c, w * 0.5, h * (0.78 + i * 0.05), w * 0.24 - i * 4, 1.6, '#fff0c0');
}
const boxing = (c, w, h) => {
  rect(c, 0, 0, w, h, '#c8302a');
  poly(c, [[0, h * 0.3], [w, h * 0.16], [w, h * 0.5], [0, h * 0.66]], '#f0d48a');
  words(c, 'FIGHT', w / 2, h * 0.12, w * 0.76, h * 0.11, WHITE);
  words(c, 'NIGHT', w / 2, h * 0.41, w * 0.8, h * 0.17, INK, { lean: 0.1 });
  words(c, "BIG KEV'S GYM", w / 2, h * 0.75, w * 0.8, h * 0.07, WHITE);
  words(c, 'home by ten, please', w / 2, h * 0.88, w * 0.7, h * 0.05, '#f0d48a');
  age(c, w, h, 0.9, 5);
};
const crew = (c, w, h) => {
  rect(c, 0, 0, w, h, '#1c1f2a');
  for (let i = 0; i < 60; i++) disc(c, (i * 37) % w, (i * 53) % (h * 0.6), 0.5, WHITE);
  oval(c, w / 2, h * 0.58, w * 0.2, h * 0.16, '#e0702c');
  oval(c, w / 2, h * 0.4, w * 0.14, h * 0.1, '#e0702c');
  for (const s of [-1, 1]) {
    poly(c, [[w / 2 + s * 7, h * 0.36], [w / 2 + s * 8, h * 0.24], [w / 2 + s * 1.6, h * 0.32]], '#e0702c');
    disc(c, w / 2 + s * 2.6, h * 0.39, 0.9, INK);
  }
  oval(c, w / 2, h * 0.62, w * 0.1, h * 0.1, '#f4e9d8');
  words(c, 'STAY FOXY', w / 2, h * 0.86, w * 0.8, h * 0.08, '#f0b32c', { font: ROUND });
};

/** Somebody has started writing on the wall and has run out of paint. */
function welcome(c, w, h) {
  words(c, 'HOME SWEET', w * 0.5, h * 0.32, w * 0.9, h * 0.32, 'rgba(226,222,208,0.85)', { font: ROUND, lean: 0.08 });
  words(c, 'HO', w * 0.2, h * 0.76, w * 0.3, h * 0.32, 'rgba(226,222,208,0.6)', { font: ROUND, lean: 0.08 });
  worn(c, w, h, 1.5, 4);
}

/** The town outside, on a camera that nobody asked for. */
function monitor(c, w, h) {
  rect(c, 0, 0, w, h, '#0e1a16');
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    c.save();
    c.translate(2 + (i * (w - 3)) / 2, 2 + (j * (h - 3)) / 2);
    const [pw, ph] = [(w - 6) / 2, (h - 6) / 2];
    rect(c, 0, 0, pw, ph, fade(c, 0, 0, 0, ph, '#3a5a4a', '#1a2c24'));
    rect(c, pw * (0.1 + i * 0.3), ph * 0.2, pw * 0.3, ph * 0.6, '#5f8a72');
    if (i !== j) figure(c, pw * 0.7, ph * 0.4, 0.14, '#0e1a16', '#0e1a16', '#0e1a16');
    c.restore();
  }
  for (let y = 0; y < h; y += 1.6) rect(c, 0, y, w, 0.5, 'rgba(0,0,0,0.3)');
  words(c, 'REC', w * 0.12, h * 0.1, 8, 3.4, '#ff5038', { font: NARROW });
}

/** Knitted by somebody, for somebody. */
function blanket(c, w, h) {
  const colors = ['#c8443a', '#f0b32c', '#2f8a86', '#e8e0cc', '#7a5aa0', '#e8793a'];
  const s = w / 8;
  for (let j = 0; j * s < h; j++) for (let i = 0; i < 8; i++) {
    const [x, y] = [i * s, j * s];
    [0, 1, 2].forEach((k) => rect(c, x + k * s * 0.16, y + k * s * 0.16, s * (1 - k * 0.32), s * (1 - k * 0.32), colors[(i * 2 + j * 3 + k * 2) % 6]));
    rect(c, x, y, s, s, null, 0.8, '#1c1a20');
  }
}

export function roomPictures(a) {
  a.define('boards', 1.6, 1.2, 100, boards, true).define('damp', 2, 1.5, 60, damp).define('carpet', 2, 1.4, 104, carpet);
  a.define('telly', 0.96, 0.56, 150, telly).define('monitor', 0.4, 0.3, 200, monitor).define('blanket', 1.4, 1, 100, blanket);
  a.define('pic-family', 0.46, 0.38, 170, framed('#7a4a24', family)).define('pic-canal', 0.62, 0.42, 160, framed('#c8a24a', canal));
  a.define('pic-boxing', 0.42, 0.6, 160, boxing).define('pic-fox', 0.42, 0.6, 160, crew).define('welcome', 1.5, 0.5, 110, welcome);
  a.define('pic-cat', 0.3, 0.38, 170, framed('#2a2622', (c, w, h) => {
    rect(c, 0, 0, w, h, '#8ac0b0');
    cat(c, w / 2, h * 0.92, 0.62, '#c4742c', '#2a1c10');
  }));
}
export { line, shape, solid, specks, round };
