// Signs, tiles and big painted walls of the Flats, the Cage and Boarded Row. For the atlas in town-homes-paint.js.
import { seeded } from '../kit.js';
import { INK, ROUND, TAU, WHITE, age, disc, fade, glowing, line, oval, plate, poly, rect, round, shape, solid, specks, words, worn } from './town-homes-brush.js';

// ------------------------------------------------------------------------------------------------
// Tiles and soft things that everybody uses

/** Chain link, seen through: galvanised wire, lit from above. */
function link(c, w, h) {
  const n = 14;
  const d = w / n;
  for (const [wide, color, off] of [[1.15, 'rgba(12,13,15,0.6)', 0.4], [0.75, 'rgba(150,160,162,0.95)', 0]]) {
    shape(c, null, () => {
      for (let i = -n; i <= n * 2; i++) {
        c.moveTo(i * d + off, off);
        c.lineTo(i * d + h + off, h + off);
        c.moveTo(i * d + off, off);
        c.lineTo(i * d - h + off, h + off);
      }
    }, wide, color);
  }
}

/** Upright bars under a rail, painted white by somebody who meant well. */
function bars(c, w, h) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * w) / n;
    rect(c, x - 1.1, 0, 2.2, h, fade(c, x - 1.1, 0, x + 1.1, 0, '#6d7274', '#c9cbc6', '#54595b'));
  }
}

const soft = (color, power) => (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(${color},${power * (1 - i / 10) ** 2})`);
  c.save();
  c.scale(1, h / w);
  rect(c, 0, 0, w, w, g);
  c.restore();
};

/** What stands on wet ground is dark at its foot: fades out from a hard edge at the bottom. */
const foot = (c, w, h) => rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, 'rgba(8,8,12,0)', 'rgba(8,8,12,0.22)', 'rgba(8,8,12,0.62)'));

/** Under every camera of a safe street: small, yellow, and it means it. */
const camera = plate('#f0b32c', [['SAFE STREET', 0.62, 0.13, INK, 0.84], ['weapons stay in the coat', 0.76, 0.07, INK, 0.86], ['the camera has a nan, too', 0.88, 0.06, INK, 0.84]], { inner: INK });
function cameraSign(c, w, h) {
  camera(c, w, h);
  round(c, w * 0.26, h * 0.2, w * 0.36, h * 0.17, 1.5, INK);
  rect(c, w * 0.62, h * 0.235, w * 0.1, h * 0.1, INK);
  rect(c, w * 0.4, h * 0.37, w * 0.05, h * 0.1, INK);
  disc(c, w * 0.33, h * 0.285, 1.6, '#d8322c');
}

/** Smoke or steam: one soft lump. */
function puff(c, w, h) {
  const rnd = seeded(5);
  for (let i = 0; i < 16; i++) {
    const [a, r] = [rnd() * TAU, 18 * rnd()];
    const s = 16 + rnd() * 14;
    disc(c, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, s, glowing(c, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, s, 'rgba(226,224,220,0.085)', 'rgba(226,224,220,0)'));
  }
}

/** Ivy and whatever else has found a crack in the wall. Grows up from below. */
function ivy(c, w, h) {
  const rnd = seeded(21);
  for (let i = 0; i < 420; i++) {
    const y = h * (1 - rnd() ** 1.5);
    const x = w * (0.5 + (rnd() - 0.5) * (0.96 - 0.62 * (1 - y / h) ** 1.4));
    const k = 0.5 + 0.5 * rnd();
    const s = 3.2 + rnd() * 3.4;
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * TAU);
    poly(c, [[0, -s], [s * 0.8, -s * 0.1], [s * 0.4, s * 0.8], [-s * 0.4, s * 0.8], [-s * 0.8, -s * 0.1]], `rgb(${Math.round(70 * k)},${Math.round(104 * k)},${Math.round(52 * k)})`);
    c.restore();
  }
}

/** Purple spikes: the bush that lives in gutters. */
function buddleia(c, w, h) {
  const rnd = seeded(33);
  for (let i = 0; i < 17; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
    const l = h * (0.5 + 0.42 * rnd());
    const [x, y] = [w / 2 + Math.cos(a) * l * 0.9, h + Math.sin(a) * l];
    line(c, [[w / 2, h], [x, y]], 1, '#3c3a26');
    for (let k = 0.25; k < 0.86; k += 0.12) for (const s of [-1, 1]) oval(c, w / 2 + (x - w / 2) * k + s * 4, h + (y - h) * k, 6, 2, rnd() < 0.5 ? '#50663c' : '#3d5230', 0, INK, a + s * 0.8);
    for (let k = 0; k < 7; k++) disc(c, x + Math.cos(a) * (k * 2.3 - 7), y + Math.sin(a) * (k * 2.3 - 7), 3.7 - k * 0.42, k % 2 ? '#8a6ac0' : '#7658ac');
  }
}

/** A bunch of flowers in front of leaves: for window boxes, planters and roofs of boats. */
const blooms = (colors, seed) => (c, w, h) => {
  const rnd = seeded(seed);
  const at = () => {
    const x = rnd();
    return [w * (0.06 + 0.88 * x), h * (1 - rnd() * (0.42 + 0.5 * Math.sin(x * Math.PI) ** 0.6))];
  };
  for (let i = 0; i < 230; i++) {
    const [x, y] = at();
    const k = 0.45 + 0.55 * rnd();
    oval(c, x, y, 4.6, 2.2, `rgb(${Math.round(84 * k)},${Math.round(124 * k)},${Math.round(56 * k)})`, 0, INK, rnd() * TAU);
  }
  for (let i = 0; i < 30; i++) {
    const [x, y] = at();
    const color = colors[Math.floor(rnd() * colors.length)];
    const r = 1.9 + rnd() * 1.5;
    for (let k = 0; k < 5; k++) disc(c, x + Math.cos(k * 1.257) * r, y - 3 + Math.sin(k * 1.257) * r, r * 0.82, color);
    disc(c, x, y - 3, r * 0.6, '#f0c83a');
  }
};

/** A house plant that has got out of hand: long leaves from one point at the bottom. */
function leafy(c, w, h) {
  const rnd = seeded(27);
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.6;
    const l = h * (0.4 + 0.52 * rnd());
    const [x, y] = [w / 2 + Math.cos(a) * l * 0.62, h + Math.sin(a) * l];
    const k = 0.5 + 0.5 * rnd();
    const wide = 3 + 4 * rnd();
    shape(c, `rgb(${Math.round(74 * k)},${Math.round(122 * k)},${Math.round(62 * k)})`, () => {
      c.moveTo(w / 2, h);
      c.quadraticCurveTo(w / 2 + (x - w / 2) * 0.4 - Math.sin(a) * wide, h + (y - h) * 0.6 + Math.cos(a) * wide, x, y);
      c.quadraticCurveTo(w / 2 + (x - w / 2) * 0.4 + Math.sin(a) * wide, h + (y - h) * 0.6 - Math.cos(a) * wide, w / 2, h);
    });
    line(c, [[w / 2 + (x - w / 2) * 0.3, h + (y - h) * 0.45], [x, y]], 0.6, 'rgba(200,220,160,0.35)');
  }
}

/** Weeds along the foot of a wall that nobody looks after. */
function weeds(c, w, h) {
  const rnd = seeded(12);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const l = h * (0.25 + 0.7 * rnd() ** 1.6);
    const lean = (rnd() - 0.5) * l * 0.7;
    const k = 0.6 + 0.4 * rnd();
    shape(c, null, () => {
      c.moveTo(x, h);
      c.quadraticCurveTo(x, h - l * 0.6, x + lean, h - l);
    }, 1.5, `rgb(${Math.round(98 * k)},${Math.round(118 * k)},${Math.round(58 * k)})`);
    if (rnd() < 0.13) disc(c, x + lean, h - l, 2.6, rnd() < 0.5 ? '#e8d24a' : '#ece7d8');
  }
}

// ------------------------------------------------------------------------------------------------
// The Flats

function lockside(c, w, h) {
  solid(c, 0, 0, w, h, '#1f5f66', 0.25);
  rect(c, 0, h - 9, w, 5, '#f0b32c');
  words(c, 'LOCKSIDE', w * 0.5, h * 0.42, w * 0.88, h * 0.46, WHITE);
  age(c, w, h, 0.7, 7);
}
const noGames = plate('#f0ece0', [['NO BALL GAMES', 0.22, 0.17, '#15131d'], ['WE MEAN IT THIS TIME', 0.45, 0.105, '#c8232a', 0.8], ['except in the Cage, where we give up', 0.65, 0.075, '#4a4658', 0.82], ['Lockside Residents (both of them)', 0.83, 0.065, '#4a4658', 0.7]], { inner: '#15131d' });
const cageSign = plate('#15131d', [['THE CAGE', 0.3, 0.34, '#f0b32c'], ['two in, one winner, everybody shakes hands', 0.66, 0.11, WHITE, 0.84], ['No weapons on the steps. No crisps on the pitch.', 0.84, 0.085, '#c9c5b8', 0.8]], { inner: '#f0b32c' });

/** A heron as high as three floors, with somebody's trainer. Painted on the end wall, seen from the lock. */
function heron(c, w, h) {
  c.save();
  c.scale(w / 560, h / 900);
  // A setting sun and the water it stands in.
  disc(c, 285, 330, 215, '#e8793a');
  disc(c, 285, 330, 178, '#f0a53c');
  for (let i = 0; i < 5; i++) rect(c, 40 + i * 22, 770 + i * 24, 480 - i * 44, 11, i % 2 ? '#2c8f94' : '#7cc4bd');
  // Legs, one of them tucked away because that is how it is done.
  line(c, [[300, 600], [306, 700], [298, 800]], 13, '#d9a43a');
  line(c, [[298, 800], [340, 806]], 11, '#d9a43a');
  line(c, [[298, 800], [262, 808]], 11, '#d9a43a');
  line(c, [[330, 590], [372, 660], [318, 690]], 12, '#c08a2c');
  // Tail, body, wing.
  poly(c, [[392, 520], [486, 640], [440, 650], [350, 590]], '#3f5872');
  shape(c, '#7f9ab4', () => {
    c.moveTo(196, 380);
    c.bezierCurveTo(150, 470, 190, 600, 300, 612);
    c.bezierCurveTo(400, 616, 452, 580, 440, 540);
    c.bezierCurveTo(400, 430, 320, 372, 250, 350);
    c.closePath();
  });
  shape(c, '#5a7690', () => {
    c.moveTo(262, 420);
    c.bezierCurveTo(330, 400, 430, 470, 470, 600);
    c.bezierCurveTo(380, 610, 268, 560, 262, 420);
  });
  for (const [x, y] of [[312, 470], [338, 504], [366, 536]]) shape(c, null, () => {
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 40, y + 12, x + 66, y + 56);
  }, 9, '#3f5872');
  shape(c, '#eef0ea', () => {
    c.moveTo(196, 384);
    c.bezierCurveTo(160, 450, 176, 520, 214, 560);
    c.bezierCurveTo(222, 500, 222, 440, 246, 380);
    c.closePath();
  });
  // The neck, an S, and a head with a plume.
  shape(c, null, () => {
    c.moveTo(222, 400);
    c.bezierCurveTo(120, 330, 330, 260, 236, 168);
  }, 58, '#aebfcd');
  shape(c, null, () => {
    c.moveTo(210, 408);
    c.bezierCurveTo(106, 330, 312, 258, 222, 178);
  }, 20, '#eef0ea');
  oval(c, 226, 150, 52, 36, '#eef0ea', 0, INK, -0.1);
  shape(c, '#26384a', () => {
    c.moveTo(182, 140);
    c.quadraticCurveTo(240, 96, 360, 176);
    c.quadraticCurveTo(268, 146, 214, 156);
    c.closePath();
  });
  poly(c, [[186, 132], [40, 168], [188, 172]], '#f0b32c');
  line(c, [[44, 168], [186, 156]], 5, '#a8661c');
  disc(c, 212, 142, 11, '#f0b32c');
  disc(c, 211, 142, 5.4, INK);
  // Dinner: a trainer, by its laces.
  line(c, [[74, 166], [84, 220], [62, 252]], 5, WHITE);
  line(c, [[74, 166], [98, 214], [92, 250]], 5, WHITE);
  shape(c, '#d8322c', () => {
    c.moveTo(38, 262);
    c.lineTo(98, 246);
    c.quadraticCurveTo(110, 278, 158, 288);
    c.quadraticCurveTo(176, 296, 170, 314);
    c.lineTo(44, 322);
    c.closePath();
  });
  poly(c, [[40, 314], [172, 306], [172, 326], [42, 334]], WHITE);
  for (let i = 0; i < 3; i++) line(c, [[92 + i * 17, 268 + i * 6], [80 + i * 17, 292 + i * 5]], 5, WHITE);
  c.restore();
  worn(c, w, h, 1.6, 9);
}

// ------------------------------------------------------------------------------------------------
// Boarded Row

/** What is left of an advertisement on the end of the terrace: painted before the war, and nobody has dared to touch it. */
function ghost(c, w, h) {
  c.globalAlpha = 0.86;
  rect(c, 0, 0, w, h, '#d8c49a');
  rect(c, 9, 9, w - 18, h - 18, null, 5, '#7a2a22');
  words(c, "PEMBERTON'S", w * 0.6, h * 0.17, w * 0.66, h * 0.15, '#7a2a22', { block: 3, side: '#c9a25a' });
  words(c, 'UMBRELLAS', w * 0.6, h * 0.42, w * 0.7, h * 0.2, '#1f3f58', { block: 4, side: '#a8894c' });
  words(c, 'MENDED WHILE YOU GET WET', w * 0.6, h * 0.64, w * 0.68, h * 0.075, '#7a2a22');
  words(c, 'GRUDGES HELD FREE OF CHARGE', w * 0.6, h * 0.78, w * 0.68, h * 0.075, '#1f3f58');
  // An umbrella, open, on its side.
  c.save();
  c.translate(w * 0.14, h * 0.5);
  c.rotate(-0.24);
  shape(c, '#1f3f58', () => {
    c.arc(0, 0, h * 0.27, Math.PI, TAU);
    for (let i = 0; i < 4; i++) c.arc(h * (0.2025 - i * 0.135), 0, h * 0.0675, 0, Math.PI, true);
  });
  line(c, [[0, -h * 0.31], [0, h * 0.27]], 5, '#7a2a22');
  shape(c, null, () => c.arc(-h * 0.04, h * 0.27, h * 0.04, 0, Math.PI), 5, '#7a2a22');
  c.restore();
  c.globalAlpha = 1;
  // The bricks come through, and so does the last hundred years.
  c.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < h; y += 7.5) rect(c, 0, y, w, 1.1, 'rgba(0,0,0,0.34)');
  const rnd = seeded(61);
  for (let i = 0; i < 40; i++) {
    const [x, y, r] = [rnd() * w, rnd() * h, 12 + rnd() * 46];
    disc(c, x, y, r, glowing(c, x, y, r, 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0)'));
  }
  specks(c, w, h, rnd, 900, 0.4, 3, ['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.35)']);
  c.globalCompositeOperation = 'source-over';
}

function streetPlate(c, w, h) {
  round(c, 0.4, 0.4, w - 0.8, h - 0.8, 1.5, '#f4f1e8', 0.6);
  round(c, 2, 2, w - 4, h - 4, 1, null, 0.9, INK);
  words(c, 'BOARDED ROW', w * 0.41, h * 0.5, w * 0.68, h * 0.5, INK);
  words(c, 'NW12', w * 0.875, h * 0.5, w * 0.15, h * 0.4, '#c8232a');
  age(c, w, h, 0.6, 11);
}
const shutOut = plate('#e8c22e', [['NOTICE', 0.2, 0.17, INK, 0.5], ['of nothing in particular', 0.42, 0.1, INK, 0.78], ['The council has been', 0.6, 0.09, INK, 0.7], ['meaning to say something', 0.72, 0.09, INK, 0.78], ['since 1996', 0.85, 0.09, '#c8232a', 0.42]], { inner: INK, r: 1.5, old: 1.5 });

/** Bubble letters on a wall, for walls that nobody has painted properly. */
const tag = (text, color, edge = WHITE) => (c, w, h) => {
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(-0.05);
  words(c, text, 0, 0, w * 0.86, h * 0.56, edge, { line: h * 0.085, ink: edge, font: ROUND, lean: 0.12 });
  words(c, text, 0, 0, w * 0.86, h * 0.56, color, { line: h * 0.035, ink: INK, font: ROUND, lean: 0.12, block: h * 0.05 });
  words(c, text, 0, -h * 0.005, w * 0.86, h * 0.56, fade(c, 0, -h * 0.3, 0, h * 0.3, 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)'), { font: ROUND, lean: 0.12 });
  c.restore();
  const rnd = seeded(text.length + 3);
  for (let i = 0; i < 6; i++) {
    const x = w * (0.14 + 0.72 * rnd());
    line(c, [[x, h * 0.72], [x, h * (0.82 + 0.16 * rnd())]], h * 0.018, INK);
  }
  worn(c, w, h, 1, text.length);
};

/** Rows of little flags on a string. */
function bunting(c, w, h) {
  const n = 8;
  line(c, [[0, 2], [w, 2]], 1, '#e8e2d2');
  for (let i = 0; i < n; i++) poly(c, [[(i * w) / n + 1.5, 2], [((i + 1) * w) / n - 1.5, 2], [((i + 0.5) * w) / n, h - 1]], ['#d8433a', '#f0b32c', '#2f9a94', '#e88aa8', '#f4f1e8', '#5a7ac0', '#e8793a', '#7fb35a'][i]);
}

/** The painted ground of the Cage: worn white lines. */
const paintLine = (c, w, h) => {
  rect(c, 0, 1, w, h - 2, 'rgba(244,241,232,0.9)');
  c.globalCompositeOperation = 'destination-out';
  specks(c, w, h, seeded(31), 80, 0.4, 2.4, ['#000']);
  c.globalCompositeOperation = 'source-over';
};
function circle(c, w, h) {
  shape(c, null, () => c.arc(w / 2, h / 2, w / 2 - 6, 0, TAU), 9, 'rgba(244,241,232,0.9)');
  disc(c, w / 2, h / 2, 9, 'rgba(244,241,232,0.9)');
  worn(c, w, h, 1.4, 6);
}

const poster = (paper, lines, extra = null) => (c, w, h) => {
  rect(c, 0, 0, w, h, paper);
  extra?.(c, w, h);
  for (const [text, y, k, ink, width = 0.86] of lines) words(c, text, w / 2, h * y, w * width, h * k, ink);
  for (let i = 0; i < 3; i++) rect(c, 0, h * (0.24 + i * 0.25), w, 0.7, 'rgba(0,0,0,0.12)');
  age(c, w, h, 1.2, lines.length);
};

export function signPictures(a) {
  a.define('link', 1.12, 1.12, 150, link, true).define('bars', 1.2, 1, 96, bars, true);
  a.define('pool', 1, 1, 96, soft('255,178,96', 0.24)).define('glow', 1, 1, 80, soft('255,206,140', 0.62)).define('blot', 1, 1, 64, soft('6,6,10', 0.72));
  a.define('foot', 0.3, 0.3, 64, foot, false).define('puff', 1, 1, 84, puff);
  a.define('ivy', 1.8, 2.2, 78, ivy).define('buddleia', 1.1, 1.1, 90, buddleia).define('weeds', 1.6, 0.5, 100, weeds);
  a.define('leafy', 1, 0.95, 110, leafy).define('blooms-red', 1.1, 0.5, 130, blooms(['#e0405a', '#ff8aa8', '#fff0e8'], 3)).define('blooms-gold', 1.1, 0.5, 130, blooms(['#f0a02c', '#fff0c0', '#e8623a'], 8));
  a.define('lockside', 3.6, 0.8, 100, lockside).define('no-games', 0.9, 0.62, 190, noGames).define('cage-sign', 1.7, 0.75, 170, cageSign);
  a.define('heron', 5.6, 9, 44, heron).define('ghost', 5.2, 2.9, 66, ghost);
  a.define('camera', 0.42, 0.52, 200, cameraSign).define('street', 1.15, 0.26, 200, streetPlate).define('notice', 0.42, 0.56, 190, shutOut);
  a.define('tag-allow', 2.2, 0.8, 90, tag('ALLOW', '#f0b32c')).define('tag-peng', 2.2, 0.8, 90, tag('PENG', '#e0567a')).define('tag-safe', 2.2, 0.8, 90, tag('SAFE', '#3fb0a4'));
  a.define('bunting', 2.4, 0.3, 100, bunting, false).define('line', 1.2, 0.1, 80, paintLine).define('circle', 3, 3, 60, circle);
  a.define('poster-cat', 0.42, 0.6, 170, poster('#efe9da', [['LOST', 0.12, 0.13, '#c8232a'], ['one cat, large opinions', 0.78, 0.07, INK], ['He knows where you live', 0.9, 0.055, INK, 0.8]], (c, w, h) => {
    oval(c, w / 2, h * 0.52, 11, 13, '#c4742c');
    oval(c, w / 2, h * 0.36, 9, 8, '#c4742c');
    for (const s of [-1, 1]) {
      poly(c, [[w / 2 + s * 8, h * 0.33], [w / 2 + s * 8.4, h * 0.22], [w / 2 + s * 1.6, h * 0.29]], '#c4742c');
      disc(c, w / 2 + s * 3.4, h * 0.355, 1.5, INK);
    }
  }));
  a.define('poster-choir', 0.42, 0.6, 170, poster('#f0b32c', [['THE', 0.1, 0.05, INK, 0.2], ['TOWPATH', 0.22, 0.11, INK], ['CHOIR', 0.36, 0.11, INK, 0.7], ['loud, not good', 0.5, 0.065, '#8a2a20', 0.7], ['THURSDAYS', 0.68, 0.075, INK, 0.7], ['UNDER THE BRIDGE', 0.79, 0.06, INK, 0.8], ['bring a coat', 0.9, 0.05, '#8a2a20', 0.5]]));
  a.define('poster-sofa', 0.42, 0.6, 170, poster('#5fb0a8', [['FREE SOFA', 0.14, 0.11, WHITE], ['It is behind you.', 0.32, 0.06, INK, 0.76], ['It has been', 0.68, 0.06, INK, 0.56], ['since March.', 0.78, 0.06, INK, 0.6]], (c, w, h) => {
    round(c, 7, h * 0.44, w - 14, 9, 3, '#8a3a2c');
    round(c, 5, h * 0.5, w - 10, 7, 3, '#a24a38');
  }));
}
