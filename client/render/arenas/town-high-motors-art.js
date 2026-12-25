// Camlock High Street, what is painted on the cars and on number 24: glass with somebody's things behind it, lamps, doors, wheels,
// plates. The shapes they go on are in town-high-motors.js. All of it is drawn in centimetres.
import { INK, NARROW, RED, WHITE, at, disc, fade, glowing, inside, oval, poly, rect, round, shape, specks, stroke, words } from './town-high-brush.js';
import { seeded } from '../kit.js';

/** A pane in its black rubber: dusk behind it, `draw` for what can be made out inside, and the sky across it. */
function pane(c, x, y, w, h, r, draw = null, sky = 0.5) {
  round(c, x, y, w, h, r, '#0a0b0e');
  const e = Math.min(2.2, h * 0.06);
  c.save();
  round(c, x + e, y + e, w - e * 2, h - e * 2, r - e * 0.6, null);
  c.clip();
  c.translate(x + e, y + e);
  const [pw, ph] = [w - e * 2, h - e * 2];
  rect(c, 0, 0, pw, ph, fade(c, 0, 0, 0, ph, '#33425a', '#1b2432', '#10151d'));
  draw?.(pw, ph);
  // The sky lies on it as slanting light, brighter towards the top.
  const s = ph * 0.6;
  for (const [a, b, k] of [[0.08, 0.3, 0.2], [0.34, 0.4, 0.13], [0.72, 0.84, 0.12]]) poly(c, [[pw * a + s, 0], [pw * b + s, 0], [pw * b - s * 0.3, ph], [pw * a - s * 0.3, ph]], fade(c, 0, 0, 0, ph, `rgba(190,208,232,${k * sky * 2})`, 'rgba(190,208,232,0)'));
  rect(c, 0, 0, pw, 1.1, 'rgba(210,222,240,0.35)');
  c.restore();
}
const seat = (c, x, y, w, h, tone) => { round(c, x, y, w, h, w * 0.24, tone); round(c, x + w * 0.2, y - h * 0.24, w * 0.6, h * 0.3, w * 0.12, tone); };

// ------------------------------------------------------------------------------------------------
// Cars

function screen(c, w, h) {
  rect(c, 0, 0, w, h, '#0a0b0e');
  pane(c, 1, 1, w - 2, h - 2, 7, (pw, ph) => {
    for (const k of [0.27, 0.73]) seat(c, pw * k - 13, ph * 0.46, 26, ph, '#07090c');
    c.lineWidth = 2.4;
    c.strokeStyle = '#05060a';
    c.beginPath();
    c.arc(pw * 0.73, ph * 1.02, 15, Math.PI, Math.PI * 2);
    c.stroke();
    round(c, pw / 2 - 9, 1, 18, 5, 2, '#07090c'); // mirror, with a tree that stopped smelling in spring
    poly(c, [[pw / 2, 7], [pw / 2 + 4, 16], [pw / 2 - 4, 16]], '#4f8a5a');
    disc(c, pw * 0.09, ph * 0.86, 3.2, '#e9dcc0');
  });
  for (const s of [0, 1]) stroke(c, [[w * (0.3 + s * 0.42), h - 1.5], [w * (0.05 + s * 0.42), h - 9]], 1.6, '#050506');
}
function rearglass(c, w, h) {
  rect(c, 0, 0, w, h, '#0a0b0e');
  pane(c, 1, 1, w - 2, h - 2, 7, (pw, ph) => {
    for (const k of [0.27, 0.73]) seat(c, pw * k - 14, ph * 0.5, 28, ph, '#07090c');
    for (let i = 1; i < 7; i++) rect(c, 4, (ph * i) / 7, pw - 8, 0.5, 'rgba(210,150,90,0.4)');
    // A dog that agrees with everybody.
    oval(c, pw * 0.5, ph - 4, 9, 5, '#8a6236');
    oval(c, pw * 0.5 + 8, ph - 11, 5, 4.4, '#a87a45');
    oval(c, pw * 0.5 + 5, ph - 12, 2, 4, '#6a4626');
  }, 0.4);
}
const window = (k) => (c, w, h) => {
  rect(c, 0, 0, w, h, '#0a0b0e');
  pane(c, 0.5, 0.5, w - 1, h - 1, 4, (pw, ph) => { seat(c, pw * k - 14, ph * 0.34, 26, ph, '#07090c'); });
};

/** Two doors on white, so that they take any colour. */
function doors(c, w, h) {
  rect(c, 0, 0, w, h, '#ffffff');
  rect(c, 0, 0, w, 3, 'rgba(255,255,255,1)');
  rect(c, 0, h * 0.86, w, h * 0.14, fade(c, 0, h * 0.86, 0, h, 'rgba(30,22,16,0)', 'rgba(30,22,16,0.6)')); // what the road throws up
  const seam = (list) => { stroke(c, list, 1.4, 'rgba(12,12,16,0.9)'); stroke(c, list.map(([x, y]) => [x + 1.2, y]), 0.6, 'rgba(255,255,255,0.7)'); };
  seam([[w * 0.485, 0], [w * 0.485, h * 0.84]]);
  seam([[w * 0.985, 0], [w * 0.985, h * 0.5], [w * 0.95, h * 0.84], [w * 0.485, h * 0.84]]);
  seam([[w * 0.03, 0], [w * 0.03, h * 0.4], [w * 0.09, h * 0.84], [w * 0.485, h * 0.84]]);
  round(c, 0, h * 0.5, w, 4.4, 1, '#26272b'); // the strip that is there for other people's doors
  rect(c, 0, h * 0.5, w, 1, '#5a5c62');
  for (const x of [0.4, 0.9]) {
    round(c, w * x - 9, h * 0.17, 14, 4.2, 2, 'rgba(12,12,16,0.75)');
    round(c, w * x - 9, h * 0.15, 14, 3, 1.4, '#2c2d31');
    disc(c, w * x + 8, h * 0.2, 1.1, '#3a3a3e');
  }
  specks(c, w, h, seeded(5), 24, 0.3, 1, ['rgba(40,30,22,0.35)']);
}

/** Between bonnet and bumper: lamps that have gone a little blind, and a grille. */
function face(c, w, h) {
  rect(c, 0, 0, w, h, '#141518');
  for (let i = 0; i < 5; i++) rect(c, 42, 3.4 + i * ((h - 5) / 5), w - 84, 1.4, '#54575d');
  for (const s of [0, 1]) {
    at(c, s ? w : 0, 0, 0, 1, () => {
      if (s) c.scale(-1, 1);
      round(c, 1.5, 1.5, 10, h - 3, 2, fade(c, 0, 0, 0, h, '#ffb45a', '#c86a1c'));
      round(c, 13, 1.5, 28, h - 3, 3, '#8f969e');
      round(c, 14.4, 2.8, 25.2, h - 5.6, 2.4, fade(c, 14, 0, 40, h, '#fbfdff', '#c3d0da', '#8794a0'));
      disc(c, 27, h / 2, h * 0.24, glowing(c, 27, h / 2, h * 0.24, '#ffffff', '#dfe9f0', '#9fb0bd'));
      for (let i = 1; i < 5; i++) rect(c, 14.4 + i * 5, 2.8, 0.5, h - 5.6, 'rgba(60,72,84,0.4)');
    });
  }
  disc(c, w / 2, h / 2, 4.6, '#c9ced4');
  shape(c, '#2a3340', () => { c.moveTo(w / 2 - 2.4, h / 2 + 2); c.lineTo(w / 2, h / 2 - 2.8); c.lineTo(w / 2 + 2.4, h / 2 + 2); }); // its make: a hill, seen by an optimist
}
/** The lid of the boot with its lamps, on white. */
function tail(c, w, h) {
  rect(c, 0, 0, w, h, '#ffffff');
  stroke(c, [[25, 0], [27, h * 0.86], [w - 27, h * 0.86], [w - 25, 0]], 1.4, 'rgba(12,12,16,0.85)');
  for (const s of [0, 1]) {
    at(c, s ? w : 0, 0, 0, 1, () => {
      if (s) c.scale(-1, 1);
      round(c, 1, 2, 23, h - 5, 3, '#2a0c0c');
      rect(c, 2.6, 3.6, 19.8, (h - 8) * 0.46, fade(c, 0, 3, 0, h * 0.5, '#ff5a48', '#c0161c'));
      rect(c, 2.6, 4.6 + (h - 8) * 0.46, 9.4, (h - 8) * 0.5, fade(c, 0, h * 0.5, 0, h, '#ffb04a', '#c86a1c'));
      rect(c, 13, 4.6 + (h - 8) * 0.46, 9.4, (h - 8) * 0.5, fade(c, 0, h * 0.5, 0, h, '#f4f1e8', '#b9b4a8'));
      for (let i = 1; i < 6; i++) rect(c, 2.6 + i * 3.3, 3.6, 0.5, h - 8, 'rgba(40,4,4,0.35)');
    });
  }
  disc(c, w / 2, h * 0.5, 2, '#3a3a3e');
  words(c, '1.1 L', w * 0.7, h * 0.32, 14, 4.4, '#3a3d42');
  words(c, 'GLIMPSE', w * 0.32, h * 0.32, 22, 4.4, '#3a3d42');
}

/** Wheels: with a cap that has lost its shine, without one, and with everything he has. */
const wheel = (kind) => (c, w) => {
  const m = w / 2;
  disc(c, m, m, m, '#16171a');
  disc(c, m, m, m * 0.95, null, 1, '#2c2d31');
  if (kind === 'steel') {
    disc(c, m, m, m * 0.66, '#33353a');
    disc(c, m, m, m * 0.6, glowing(c, m, m * 0.8, m * 0.7, '#7c5a40', '#5a4638', '#3a302a'));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; disc(c, m + Math.cos(a) * m * 0.44, m + Math.sin(a) * m * 0.44, m * 0.07, '#111214'); }
    disc(c, m, m, m * 0.2, '#2a2623');
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; disc(c, m + Math.cos(a) * m * 0.13, m + Math.sin(a) * m * 0.13, m * 0.045, '#8f959c'); }
    return;
  }
  const flash = kind === 'flash';
  disc(c, m, m, m * (flash ? 0.8 : 0.68), flash ? '#0c0d10' : '#6a6f76');
  if (!flash) disc(c, m, m, m * 0.64, fade(c, 0, m * 0.4, 0, m * 1.6, '#dfe4e9', '#8d949c'));
  const n = flash ? 5 : 7;
  for (let i = 0; i < n; i++) {
    at(c, m, m, (i / n) * Math.PI * 2, 1, () => {
      if (flash) { poly(c, [[-m * 0.11, -m * 0.12], [m * 0.11, -m * 0.12], [m * 0.17, -m * 0.76], [-m * 0.17, -m * 0.76]], fade(c, -8, 0, 8, 0, '#f4f6f8', '#8f969e')); poly(c, [[-m * 0.02, -m * 0.3], [m * 0.02, -m * 0.3], [m * 0.06, -m * 0.74], [-m * 0.06, -m * 0.74]], '#3a3f46'); }
      else poly(c, [[-m * 0.05, -m * 0.26], [m * 0.05, -m * 0.26], [m * 0.1, -m * 0.54], [-m * 0.1, -m * 0.54]], '#4a4f56');
    });
  }
  disc(c, m, m, m * 0.19, flash ? '#c0161c' : '#aab1b8');
  disc(c, m, m, m * 0.19, null, 0.7, '#3a3f46');
};

/** White, so that it can be the yellow one as well. */
const plate = (text) => (c, w, h) => {
  round(c, 0, 0, w, h, 1.6, WHITE);
  round(c, 0.6, 0.6, w - 1.2, h - 1.2, 1.2, null, 0.5, 'rgba(20,20,24,0.8)');
  words(c, text, w / 2, h / 2 + 0.2, w - 6, h * 0.62, '#101014', { font: NARROW });
};
/** What they are called where one has to be called something. */
const PLATES = ['T1CK ET5', 'FA5T 1SH', 'B1N BAG', 'M0V3 1T', 'P4RK 3D', 'N0 WH33L', 'Y35 M8'];

// ------------------------------------------------------------------------------------------------
// Number 24

/** Two seats by the window, in the pattern that hides everything. */
function benches(c, pw, ph, seed, rail = true) {
  const rnd = seeded(seed);
  for (const k of [0.18, 0.64]) {
    const [x, y, w] = [pw * k, ph * 0.5, pw * 0.26];
    round(c, x, y, w, ph, 6, '#24304a');
    for (let i = 0; i < 16; i++) disc(c, x + 3 + rnd() * (w - 6), y + 4 + rnd() * ph * 0.5, 1.2, ['#8a3a4a', '#3a6a8a', '#a8883a'][i % 3]);
    round(c, x, y - 1, w, 3.4, 1.6, '#c9a227');
  }
  if (rail) rect(c, pw * 0.52, 0, 2.6, ph, fade(c, pw * 0.52, 0, pw * 0.52 + 2.6, 0, '#a87a1c', '#f0c23a', '#a87a1c'));
}
const bay = (seed) => (c, w, h) => { rect(c, 0, 0, w, h, '#0a0b0e'); pane(c, 1, 1, w - 2, h - 2, 9, (pw, ph) => benches(c, pw, ph, seed), 0.42); };

/** Upstairs at the front. Somebody has moved in: a curtain, a plant, fairy lights, and a cat that pays nothing. */
function lodger(c, w, h) {
  rect(c, 0, 0, w, h, '#0a0b0e');
  pane(c, 1, 1, w - 2, h - 2, 12, (pw, ph) => {
    rect(c, 0, 0, pw, ph, glowing(c, pw * 0.62, ph * 0.5, pw * 0.5, 'rgba(255,190,110,0.62)', 'rgba(255,170,90,0.2)', 'rgba(255,170,90,0)'));
    for (const s of [0, 1]) for (let i = 0; i < 5; i++) { const x = s ? pw - 8 - i * 7 : i * 7; rect(c, x, 0, 8, ph, i % 2 ? '#7a3a4a' : '#944a5a'); }
    for (let i = 0; i <= 12; i++) { const x = 36 + (i / 12) * (pw - 72); const y = 7 + Math.sin((i / 12) * Math.PI) * 11; disc(c, x, y, 1.9, ['#ffd48a', '#ff8a8a', '#8ad0ff'][i % 3]); }
    // the plant
    poly(c, [[52, ph], [54, ph - 14], [70, ph - 14], [72, ph]], '#c3593a');
    for (let i = 0; i < 7; i++) oval(c, 62 + (i - 3) * 5.4, ph - 24 - Math.abs(3 - i) * -2.4 - 5, 3.4, 11, i % 2 ? '#3f7a4a' : '#5a9a5a', 0, INK, (i - 3) * 0.34);
    // the cat, looking down on everybody
    shape(c, '#17130f', () => { c.moveTo(132, ph); c.bezierCurveTo(128, ph - 26, 136, ph - 32, 144, ph - 32); c.bezierCurveTo(154, ph - 32, 160, ph - 22, 158, ph); });
    disc(c, 144, ph - 38, 8.6, '#17130f');
    for (const s of [-1, 1]) { poly(c, [[144 + s * 8, ph - 40], [144 + s * 6.4, ph - 50], [144 + s * 1.6, ph - 45]], '#17130f'); oval(c, 144 + s * 3.2, ph - 39, 1.5, 1.9, '#f0c23a'); }
  }, 0.3);
}
/** The driver's place. He has gone to ask about it. */
function cab(c, w, h) {
  rect(c, 0, 0, w, h, '#0a0b0e');
  pane(c, 1, 1, w - 2, h - 2, 14, (pw, ph) => {
    round(c, pw * 0.63, ph * 0.34, 40, ph, 9, '#0b0e14');
    round(c, pw * 0.63 + 8, ph * 0.18, 24, 26, 7, '#0b0e14');
    c.lineWidth = 3.4;
    c.strokeStyle = '#05060a';
    c.beginPath();
    c.ellipse(pw * 0.72, ph * 0.98, 30, 15, 0, Math.PI, Math.PI * 2);
    c.stroke();
    rect(c, pw * 0.4, 0, 3, ph, fade(c, pw * 0.4, 0, pw * 0.4 + 3, 0, '#a87a1c', '#f0c23a', '#a87a1c'));
    // His note.
    at(c, pw * 0.22, ph * 0.8, -0.06, 1, () => { rect(c, -20, -13, 40, 26, WHITE); words(c, 'BACK SOON', 0, -5, 34, 6.4, '#24508c'); words(c, '(1998)', 0, 5.6, 22, 5.4, RED); });
  }, 0.55);
  for (const [a, b] of [[0.46, 0.2], [0.54, 0.82]]) { stroke(c, [[w * a, h - 2], [w * b, h * 0.36]], 2, '#040405'); stroke(c, [[w * b - 5, h * 0.24], [w * b + 6, h * 0.62]], 1.7, '#040405'); }
}
/** Lamps, grille and plate, on red. */
function snout(c, w, h) {
  rect(c, 0, 0, w, h, '#c22a2c');
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, 'rgba(255,255,255,0.1)', 'rgba(0,0,0,0.3)'));
  round(c, w / 2 - 44, 4, 88, h - 14, 4, '#121316');
  for (let i = 0; i < 6; i++) rect(c, w / 2 - 41, 7 + i * 4.2, 82, 1.6, '#5a5d63');
  round(c, w / 2 - 15, 8, 30, 15, 3, '#c22a2c', 1.4, '#c9ced4');
  words(c, 'PATIENCE', w / 2, 15.6, 25, 5, WHITE); // its make
  for (const s of [-1, 1]) {
    for (const [d, r] of [[82, 11.5], [57, 10]]) {
      disc(c, w / 2 + s * d, 18, r + 1.8, '#a9b0b7');
      disc(c, w / 2 + s * d, 18, r, glowing(c, w / 2 + s * d - 2, 14, r * 1.5, '#ffffff', '#cdd9e2', '#6f7f8c'));
      for (let i = -2; i < 3; i++) rect(c, w / 2 + s * d + i * r * 0.36, 18 - r * 0.8, 0.5, r * 1.6, 'rgba(50,62,74,0.35)');
    }
    round(c, w / 2 + s * 70 - 8, 34, 16, 5, 2, fade(c, 0, 34, 0, 39, '#ffb45a', '#c86a1c'));
  }
  rect(c, w / 2 - 26, h - 9.4, 52, 9, WHITE);
  words(c, 'W41T 24', w / 2, h - 4.8, 44, 6, '#101014');
}
/** The part of a bus that Londoners know best. */
function stern(c, w, h) {
  rect(c, 0, 0, w, h, '#c22a2c');
  rect(c, 0, h * 0.5, w, h * 0.5, fade(c, 0, h * 0.5, 0, h, 'rgba(20,12,8,0)', 'rgba(20,12,8,0.7)')); // soot
  round(c, 26, h * 0.42, w - 52, h * 0.5, 5, null, 1.4, 'rgba(60,6,8,0.9)');
  for (let i = 0; i < 8; i++) { round(c, 38, h * 0.48 + i * 8, w - 76, 4.6, 2, '#2a0a0b'); rect(c, 38, h * 0.48 + i * 8 + 4.6, w - 76, 0.8, '#e04a48'); }
  for (const s of [0, 1]) for (const [y, a, b] of [[0.5, '#ff5a48', '#a0141a'], [0.62, '#ffb04a', '#b45a14'], [0.74, '#ff5a48', '#a0141a'], [0.86, '#f4f1e8', '#a9a498']]) { const x = s ? w - 13 : 13; disc(c, x, h * y, 8.6, '#1a0607'); disc(c, x, h * y, 7.4, glowing(c, x - 2, h * y - 2, 9, a, b)); }
  // Written into the dirt with a finger, and answered.
  const dirt = 'rgba(255,214,200,0.62)';
  words(c, 'clean me', w * 0.34, h * 0.33, 52, 8, dirt, { font: 'Cabin, sans-serif', turn: -0.06 });
  words(c, 'you first', w * 0.68, h * 0.37, 44, 7, dirt, { font: 'Cabin, sans-serif', turn: 0.05 });
  round(c, 12, 6, 74, 34, 4, '#0d0d10');
  words(c, '24', 36, 23, 36, 22, '#ffd36a');
  for (let i = 0; i < 3; i++) rect(c, 60, 14 + i * 7, 20, 2.4, 'rgba(255,211,106,0.5)');
  round(c, w - 82, 8, 68, 28, 3, '#f0c23a');
  words(c, 'HOW IS MY PARKING?', w - 48, 17, 60, 6.4, INK);
  words(c, 'TELL SOMEBODY ELSE', w - 48, 27.6, 58, 5, INK);
}
/** Folding doors: glass from top to bottom in black rubber, a yellow pole behind. */
function doorway(c, w, h) {
  rect(c, 0, 0, w, h, '#0d0d10');
  for (const s of [0, 1]) pane(c, s ? w / 2 + 0.6 : 2, 3, w / 2 - 2.6, h - 6, 6, (pw, ph) => { rect(c, s ? 5 : pw - 8, 0, 3, ph, fade(c, s ? 5 : pw - 8, 0, s ? 8 : pw - 5, 0, '#a87a1c', '#f0c23a', '#a87a1c')); rect(c, 0, ph * 0.82, pw, 1.4, '#c9a227'); });
  rect(c, w / 2 - 0.9, 2, 1.8, h - 4, '#2a2b30');
  words(c, 'MIND THE PIGEON', w * 0.26, h * 0.62, w * 0.36, 4.2, WHITE);
}

export function defineMotors(a) {
  a.define('car-screen', 1.3, 0.52, 105, screen);
  a.define('car-back', 1.2, 0.5, 100, rearglass);
  a.define('car-win', 0.84, 0.44, 105, window(0.42));
  a.define('car-doors', 1.62, 0.46, 110, doors);
  a.define('car-face', 1.4, 0.21, 130, face);
  a.define('car-tail', 1.44, 0.28, 120, tail);
  a.define('wheel', 0.64, 0.64, 125, wheel('cap'));
  a.define('wheel-steel', 0.64, 0.64, 110, wheel('steel'));
  a.define('wheel-flash', 0.64, 0.64, 110, wheel('flash'));
  PLATES.forEach((text, i) => a.define(`plate-${i}`, 0.52, 0.11, 190, plate(text)));
  a.define('bus-bay', 1.34, 0.92, 95, bay(3));
  a.define('bus-bay2', 1.34, 0.92, 95, bay(8));
  a.define('bus-lodger', 2.0, 0.9, 100, lodger);
  a.define('bus-cab', 2.0, 1.16, 110, cab);
  a.define('bus-snout', 2.0, 0.48, 115, snout);
  a.define('bus-stern', 1.96, 1.62, 100, stern);
  a.define('bus-door', 1.24, 1.92, 100, doorway);
}
