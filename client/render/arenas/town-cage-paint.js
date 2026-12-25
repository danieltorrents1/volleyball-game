// What is painted for the Cage: old bed sheets, stencils on the ground, Pat's sign, and the board that says who fights and who holds
// it. Everything on one sheet of 1024 x 512 px, but for the board, which has a canvas of its own because it changes. What stands
// where: town-cage.js.
import { COLORS } from '../../../shared/constants.js';
import { seeded, shade } from '../kit.js';
import { Atlas } from './estate-flat.js';
import { INK, NARROW, ROUND, TAU, WHITE, age, disc, fade, glowing, line, plate, poly, rect, round, specks, words, worn } from './town-homes-brush.js';

export const GOLD = '#ffcf4a';
const AMBER = '#f0b32c';
const SAFE = '#46b87c'; // the colours of the two lines one reads when one crosses over, see "Safe, road, Cage" in docs/STREETS.md
const ROAD = '#e8503e';

// ------------------------------------------------------------------------------------------------
// Bed sheets with something to say, tied to the fence

/** Letters painted with a wide brush by somebody who had one go at it: no two stand alike. */
function brushed(c, text, x, y, w, h, color, seed) {
  const rnd = seeded(seed);
  c.save();
  c.font = `700 ${h / 0.7}px ${ROUND}`;
  const k = Math.min(1.1, w / c.measureText(text).width);
  let at = x - (c.measureText(text).width * k) / 2;
  c.textAlign = 'center';
  c.fillStyle = color;
  for (const letter of text) {
    const wide = c.measureText(letter).width * k;
    c.save();
    c.translate(at + wide / 2, y + (rnd() - 0.5) * h * 0.13);
    c.rotate((rnd() - 0.5) * 0.11);
    c.scale(k * (0.95 + rnd() * 0.1), 0.94 + rnd() * 0.14);
    c.fillText(letter, 0, h / 2);
    if (letter !== ' ' && rnd() < 0.3) rect(c, (rnd() - 0.5) * wide * 0.4, h * 0.42, h * 0.035, h * (0.1 + rnd() * 0.16), color); // it runs
    c.restore();
    at += wide;
  }
  c.restore();
}

/** cloth(c, w, h) draws what was on it when somebody still slept in it; lines: [text, middle 0..1, height 0..1, colour, width 0..1]. */
const sheet = (color, cloth, lines, seed) => (c, w, h) => {
  rect(c, 0, 0, w, h, color);
  cloth(c, w, h);
  for (const [text, y, k, ink, width] of lines) brushed(c, text, w / 2, h * y, w * width, h * k, ink, seed + text.length);
  // The folds of the cupboard, a hem, and a corner that has seen the ground.
  for (const x of [0.25, 0.5, 0.75]) rect(c, w * x - 1.5, 0, 3, h, fade(c, w * x - 1.5, 0, w * x + 1.5, 0, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.13)', 'rgba(255,255,255,0.12)'));
  rect(c, 0, h * 0.5 - 1, w, 2, 'rgba(0,0,0,0.07)');
  for (const y of [0, h - 3]) rect(c, 0, y, w, 3, 'rgba(255,255,255,0.18)');
  age(c, w, h, 1.1, seed);
};
const stripes = (color, step) => (c, w, h) => { for (let x = step / 2; x < w; x += step) rect(c, x, 0, step * 0.28, h, color); };
const checks = (color, step) => (c, w, h) => { stripes(color, step)(c, w, h); for (let y = step / 2; y < h; y += step) rect(c, 0, y, w, step * 0.28, color); };
const flowers = (colors, n) => (c, w, h) => {
  const rnd = seeded(n);
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [rnd() * w, rnd() * h, 2.4 + rnd() * 2.6];
    for (let k = 0; k < 5; k++) disc(c, x + Math.cos((k * TAU) / 5) * r, y + Math.sin((k * TAU) / 5) * r, r * 0.7, colors[i % colors.length]);
    disc(c, x, y, r * 0.55, '#f0d27a');
  }
};

// ------------------------------------------------------------------------------------------------
// Small things

/** What Pat has held up for forty years in the middle of the road. */
function stop(c, w, h) {
  const [x, r] = [w / 2, w / 2 - 0.5];
  disc(c, x, x, r, '#17161a');
  disc(c, x, x, r - 1.6, '#ffdc3c');
  c.save();
  c.beginPath();
  c.arc(x, x, r - 1.6, 0, TAU);
  c.clip();
  rect(c, 0, h * 0.335, w, h * 0.33, '#17161a');
  c.restore();
  words(c, 'STOP', x, h * 0.505, w * 0.8, h * 0.2, WHITE, { font: ROUND });
  words(c, 'I SAID', x, h * 0.8, w * 0.44, h * 0.095, '#17161a', { font: ROUND });
  disc(c, x, h * 0.2, w * 0.05, '#17161a');
  age(c, w, h, 0.5, 8);
}

/** Two cones in a box somebody has built himself. */
function speaker(c, w, h) {
  round(c, 0, 0, w, h, 2, '#22222a');
  for (const [y, r] of [[h * 0.67, w * 0.4], [h * 0.23, w * 0.23]]) {
    disc(c, w / 2, y, r, '#4c4c56');
    disc(c, w / 2, y, r * 0.88, glowing(c, w / 2, y, r * 0.88, '#1b1b22', '#34343e'));
    disc(c, w / 2, y, r * 0.34, '#b9bcc6');
    disc(c, w / 2 - r * 0.08, y - r * 0.08, r * 0.2, '#e8eaf0');
  }
  for (const x of [0.08, 0.92]) for (const y of [0.05, 0.95]) disc(c, w * x, h * y, 1.2, '#8c9096');
  age(c, w, h, 0.7, 3);
}

/** Paint on the ground that hundreds have walked over: flakes of it gone, and stripes where all of them step. n: flakes. */
function trodden(c, w, h, n, seed) {
  const rnd = seeded(seed);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, rnd, n, 0.4, 3.4, ['rgba(0,0,0,0.95)', 'rgba(0,0,0,0.6)']);
  specks(c, w, h, rnd, Math.round(n / 14), 5, 15, ['rgba(0,0,0,0.42)', 'rgba(0,0,0,0.3)']);
  for (let i = 0; i < 4; i++) rect(c, ((i + 0.2 + rnd() * 0.5) * w) / 4, 0, 10 + rnd() * 26, h, 'rgba(0,0,0,0.34)');
  c.restore();
}

/** A stencil and one can: soft at the edges, and half of it gone. mark: a picture beside the words. */
const stencil = (lines, k = 1.2, mark = null) => (c, w, h) => {
  for (const [text, y, high, color, width] of lines) {
    words(c, text, w / 2, h * y, w * width, h * high, color, { font: NARROW, weight: 700 });
  }
  mark?.(c, w, h);
  // The bridges of the stencil, without which the middle of an O falls out.
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let x = w * 0.06; x < w; x += w * 0.115) rect(c, x, 0, w * 0.009, h, 'rgba(0,0,0,0.9)');
  c.restore();
  worn(c, w, h, k, lines.length * 7 + 2);
  trodden(c, w, h, 330, lines[0][0].length);
};
const feet = (c, w, h) => {
  for (const s of [-1, 1]) {
    c.save();
    c.translate(w / 2 + s * w * 0.085, h * 0.74);
    c.rotate(s * 0.16);
    // The sole of a trainer: wide in front, narrow in the middle, a heel, and the lines of its tread.
    c.fillStyle = GOLD;
    c.beginPath();
    c.moveTo(0, -h * 0.21);
    c.bezierCurveTo(w * 0.07, -h * 0.21, w * 0.062, -h * 0.06, w * 0.036, h * 0.02);
    c.bezierCurveTo(w * 0.034, h * 0.06, w * 0.052, h * 0.09, w * 0.046, h * 0.15);
    c.bezierCurveTo(w * 0.04, h * 0.21, -w * 0.04, h * 0.21, -w * 0.046, h * 0.15);
    c.bezierCurveTo(-w * 0.052, h * 0.09, -w * 0.034, h * 0.06, -w * 0.04, h * 0.02);
    c.bezierCurveTo(-w * 0.07, -h * 0.07, -w * 0.066, -h * 0.21, 0, -h * 0.21);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    for (const y of [-0.14, -0.1, -0.06, -0.02, 0.1, 0.135]) rect(c, -w * 0.06, h * y, w * 0.12, h * 0.012, 'rgba(0,0,0,0.85)');
    rect(c, -w * 0.06, h * 0.03, w * 0.12, h * 0.03, 'rgba(0,0,0,0.9)');
    c.restore();
  }
};

/** The border of a safe street: green towards the cameras (the lower edge), red towards the road. It goes on from tile to tile. */
function border(c, w, h) {
  rect(c, 0, h * 0.06, w, h * 0.36, ROAD);
  rect(c, 0, h * 0.58, w, h * 0.36, SAFE);
  trodden(c, w, h, 460, 17);
}

const camera = plate('#f0b32c', [['SAFE STREET', 0.63, 0.135, INK, 0.86], ['weapons stay', 0.775, 0.085, INK, 0.7], ['in the coat', 0.885, 0.085, INK, 0.6]], { inner: INK, old: 0.6 });
function cameraSign(c, w, h) {
  camera(c, w, h);
  round(c, w * 0.24, h * 0.17, w * 0.4, h * 0.2, 2, INK);
  poly(c, [[w * 0.64, h * 0.2], [w * 0.8, h * 0.14], [w * 0.8, h * 0.4], [w * 0.64, h * 0.34]], INK);
  line(c, [[w * 0.38, h * 0.36], [w * 0.38, h * 0.5], [w * 0.22, h * 0.5]], 2.4, INK);
  disc(c, w * 0.32, h * 0.27, 1.9, ROAD);
}

/** White on green, as on every first aid box, with the bandage already hanging out. */
function aid(c, w, h) {
  round(c, 0, 0, w, h, 3, '#1f8a5a');
  rect(c, w * 0.5 - h * 0.1, h * 0.22, h * 0.2, h * 0.6, WHITE);
  rect(c, w * 0.5 - h * 0.3, h * 0.42, h * 0.6, h * 0.2, WHITE);
  age(c, w, h, 0.8, 5);
}

/** Yellow and black at both ends: something heavy moves here. */
const hazard = (lines) => (c, w, h) => {
  plate(AMBER, lines, { r: 2, old: 0.9 })(c, w, h);
  for (const [from, s] of [[2, 1], [w - 2, -1]]) for (let i = 0; i < 2; i++) poly(c, [[from + s * (2 + i * 6), 2], [from + s * (5 + i * 6), 2], [from + s * (2 + i * 6) , h - 2], [from + s * (i * 6 - 1), h - 2]].map(([x, y]) => [Math.max(1, Math.min(w - 1, x)), y]), INK);
};

const foot = (c, w, h) => rect(c, 0, 0, w, h, glowing(c, w / 2, h / 2, w / 2, 'rgba(8,8,12,0.62)', 'rgba(8,8,12,0.4)', 'rgba(8,8,12,0)'));

/** The atlas of the Cage and of the borders. */
export function cageAtlas(quality) {
  const a = new Atlas(1024, 512, quality === 'low' ? 0.5 : 1);
  a.define('stays', 3.6, 0.92, 112, sheet('#e9e4d6', stripes('rgba(120,160,200,0.4)', 11), [['WINNER STAYS ON', 0.5, 0.52, '#c8262c', 0.9]], 4));
  a.define('nice', 3.4, 0.92, 112, sheet('#e6b7c4', checks('rgba(255,255,255,0.4)', 12), [['LOSE NICE. WIN QUIET.', 0.5, 0.46, '#4a2468', 0.9]], 7));
  a.define('son', 2.5, 0.92, 112, sheet('#2f62a8', stripes('rgba(255,255,255,0.12)', 9), [['GO ON', 0.3, 0.3, GOLD, 0.6], ['MY SON', 0.7, 0.34, GOLD, 0.8]], 9));
  a.define('daughter', 2.5, 0.92, 112, sheet('#d8574a', checks('rgba(255,255,255,0.14)', 13), [['GO ON', 0.3, 0.3, WHITE, 0.6], ['MY DAUGHTER', 0.7, 0.34, WHITE, 0.88]], 12));
  a.define('nan', 2.5, 0.92, 112, sheet('#efe8d8', flowers(['rgba(214,110,140,0.55)', 'rgba(110,150,200,0.5)'], 34), [['MY NAN WOULD HAVE', 0.3, 0.25, INK, 0.9], ['SEEN THAT COMING', 0.7, 0.25, INK, 0.9]], 15));
  a.define('stop', 0.56, 0.56, 260, stop).define('aid', 0.44, 0.3, 170, aid).define('speaker', 0.5, 0.72, 150, speaker);
  a.define('bucket', 0.34, 0.2, 230, plate('#f4f1e8', [["PAT'S", 0.32, 0.3, '#c8262c', 0.5], ['you get it back', 0.72, 0.2, INK, 0.86]], { r: 1.5, old: 0.6 }));
  a.define('shut', 1.5, 0.34, 170, hazard([['TWO IN, NOBODY OUT', 0.5, 0.5, INK, 0.84]]));
  a.define('camera', 0.42, 0.52, 230, cameraSign).define('step-up', 1.9, 1.3, 88, stencil([['STEP UP', 0.17, 0.25, GOLD, 0.94], ['TAKE ON WHOEVER STAYS', 0.4, 0.1, GOLD, 0.94]], 0.8, feet));
  a.define('safe', 2.2, 0.66, 92, stencil([['SAFE STREET', 0.5, 0.62, SAFE, 0.96]])).define('road', 2.2, 0.66, 92, stencil([['ON ROAD', 0.5, 0.62, ROAD, 0.8]]));
  a.define('border', 3, 0.3, 110, border, true).define('foot', 0.4, 0.4, 64, foot);
  const patch = (color, cloth) => (c, w, h) => { round(c, 0, 0, w, h, 5, color); cloth(c, w, h); round(c, 1.6, 1.6, w - 3.2, h - 3.2, 4, null, 1, 'rgba(0,0,0,0.25)'); age(c, w, h, 0.7, 4); };
  a.define('cushion1', 0.44, 0.44, 130, patch('#c84a3a', checks('rgba(255,220,150,0.55)', 11))).define('cushion2', 0.44, 0.44, 130, patch('#2f8a86', flowers(['#f4d9a0', '#f0a0b4'], 9)));
  a.define('cushion3', 0.44, 0.44, 130, patch('#e8b43c', stripes('rgba(150,50,40,0.6)', 9))).define('carrier', 0.36, 0.36, 130, (c, w, h) => { rect(c, 0, 0, w, h, '#f0eee6'); stripes('#3a78c8', 6)(c, w, h); age(c, w, h, 0.5, 2); });
  return a.paint();
}

// ------------------------------------------------------------------------------------------------
// The board. 1024 x 512, and under it the figures of the clock, which are laid over it so that a new second costs nothing.
// What it says: shared/scoreboard.js

export const BOARD = { w: 1024, h: 512, figure: [88, 120], clock: 146 };
const TONES = { gold: GOLD, blue: '#8fe0ff', red: '#ff6a58' };
export const colorOf = (i) => COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length].hex;

/** The figures 0 to 9 and a colon, white, so that whoever uses them can tint them. */
export function paintFigures(c) {
  const [w, h] = BOARD.figure;
  rect(c, 0, BOARD.h, BOARD.w, h + 8, '#0d0c12');
  rect(c, BOARD.w - 48, BOARD.h + 8, 40, 40, '#ffffff'); // for whatever is only one colour
  for (let i = 0; i <= 10; i++) words(c, i < 10 ? String(i) : ':', i * w + w / 2, BOARD.h + 4 + h / 2, w * 0.86, h * 0.8, '#ffffff', { font: NARROW });
}

/** One line of capitals. at: 0 = (x, y) is its left end, 0.5 = its middle. */
function text(c, say, x, y, w, h, color, at = 0.5) {
  c.save();
  c.font = `700 ${h / 0.7}px ${NARROW}`;
  c.textAlign = 'left';
  const s = say.toUpperCase();
  const long = c.measureText(s).width;
  const k = Math.min(1.1, w / long);
  c.translate(x - long * k * at, y + h / 2);
  c.scale(k, 1);
  c.fillStyle = color;
  c.fillText(s, 0, 0);
  c.restore();
}

const MOST = 15; // more wins than that are a number and no strokes
const strokes = (n) => (n > 0 ? (Math.floor((Math.min(n, MOST) - 1) / 5) * 5.4 + ((Math.min(n, MOST) - 1) % 5) + 0.4) * 0.3 : 0);
/** Wins in a row, five to a gate, as on any wall that is counted on. (x, y) is their left upper corner, or their upper middle. */
function tally(c, x, y, n, h, color, middle = false) {
  const step = h * 0.3;
  const from = middle ? x - (strokes(n) * h) / 2 : x;
  for (let i = 0; i < Math.min(n, MOST); i++) {
    const at = from + Math.floor(i / 5) * step * 5.4;
    const k = i % 5;
    if (k < 4) line(c, [[at + k * step, y + (k % 2) * 3], [at + k * step + h * 0.05, y + h]], h * 0.13, color);
    else line(c, [[at - step * 0.6, y + h * 0.78], [at + step * 3.7, y + h * 0.2]], h * 0.13, color);
  }
}

/** Somebody's head before their own colour, with a glow behind it, and their name below. won: 1 = they did, -1 = they did not. */
function corner(c, x, y, w, h, who, face, won, deep = 0.32) {
  const color = colorOf(who.color);
  const name = y + h * (1 - deep);
  const [mx, my] = [x + w / 2, y + (h * (1 - deep)) / 2 + 6];
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  rect(c, x, y, w, h, fade(c, 0, y, 0, name, shade(color, 0.95), shade(color, 0.45)));
  // Rays, as on every poster for a fight there has ever been.
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + 0.1;
    poly(c, [[mx, my], [mx + Math.cos(a) * w, my + Math.sin(a) * w], [mx + Math.cos(a + 0.26) * w, my + Math.sin(a + 0.26) * w]], 'rgba(255,255,255,0.11)');
  }
  disc(c, mx, my, h * 0.44, glowing(c, mx, my, h * 0.44, 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)'));
  const size = name - y + h * 0.08;
  if (face) c.drawImage(face, mx - size / 2, y + 3, size, size);
  if (won < 0) rect(c, x, y, w, h, 'rgba(10,9,14,0.72)');
  rect(c, x, name, w, h * deep, won > 0 ? GOLD : 'rgba(12,11,17,0.92)');
  rect(c, x, name, w, 5, won > 0 ? '#fff3c8' : color);
  if (deep) text(c, who.name, mx, name + h * deep * 0.53, w * 0.93, h * deep * 0.68, won > 0 ? INK : won < 0 ? '#8f8a86' : WHITE);
  c.restore();
  round(c, x, y, w, h, 6, null, 6, won > 0 ? GOLD : '#2c2934');
}

/** says: scoreboardOf() in shared/scoreboard.js; faces: { a, b, holder }, each a canvas or null. */
export function paintBoard(c, says, faces) {
  const { w, h } = BOARD;
  const { sides, holder: held } = says;
  const m = w / 2;
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#1a1822', '#0d0c12'));
  const tone = TONES[says.tone];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) poly(c, [[m + s * (330 + i * 34), 20], [m + s * (346 + i * 34), 20], [m + s * (336 + i * 34), 50], [m + s * (320 + i * 34), 50]], tone);
  text(c, says.title, m, 35, 600, 40, tone);
  if (sides.length) {
    corner(c, 18, 66, 350, 290, sides[0], faces.a, sides[0].won);
    corner(c, w - 368, 66, 350, 290, sides[1], faces.b, sides[1].won);
    if (says.big) text(c, says.big, m, 146, 250, 84, says.winner < 0 ? '#a9a3b4' : GOLD);
    if (says.winner >= 0) {
      const s = says.winner === 0 ? -1 : 1;
      poly(c, [[m + s * 122, 234], [m + s * 54, 200], [m + s * 54, 220], [m - s * 112, 220], [m - s * 112, 248], [m + s * 54, 248], [m + s * 54, 268]], GOLD);
    }
    text(c, says.small, m, 300, 250, 52, WHITE);
    text(c, says.under, m, 343, 240, 21, '#c9c3d2');
    // Whoever holds the Cage: a strip of their colour across the bottom.
    const [y, high] = [378, says.foot ? 84 : 116];
    round(c, 18, y, w - 36, high, 8, fade(c, 18, 0, w - 18, 0, shade(colorOf(held.color), 0.85), shade(colorOf(held.color), 0.35)));
    if (faces.holder) c.drawImage(faces.holder, 0, 0, faces.holder.width, faces.holder.height * 0.9, 40, y - 14, (high + 14) / 0.9, high + 14);
    text(c, held.over, high + 92, y + high * 0.25, 330, high * 0.2, 'rgba(255,255,255,0.86)', 0);
    text(c, held.name, high + 92, y + high * 0.67, 430, high * 0.44, WHITE, 0);
    tally(c, 846, y + high * 0.14, held.run, high * 0.42, GOLD, true);
    text(c, held.note, 846, y + high * 0.8, 280, high * 0.19, GOLD);
    if (says.foot) text(c, says.foot, m, 488, 940, 25, GOLD);
    return;
  }
  corner(c, 18, 72, 392, 346, held, faces.holder, 0, 0);
  text(c, held.over, 712, 112, 540, 42, '#d6d0de');
  text(c, held.name, 712, 206, 560, 96, WHITE);
  tally(c, 712, 276, held.run, 88, GOLD, true);
  text(c, held.note, 712, 396, 420, 30, GOLD);
  round(c, 18, 434, w - 36, 64, 8, fade(c, 18, 0, w - 18, 0, '#ffd75e', AMBER));
  text(c, says.foot, m, 467, 930, 36, INK);
}
