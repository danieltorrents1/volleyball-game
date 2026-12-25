// Every sign, blind, billboard and lit window of the night bus arena: a West End that would rather you kept moving.
import { INK, blend, shade } from '../kit.js';
import { pill, shape, words } from './tube-tools.js';

const CREAM = '#eee4ce';
const RED = '#b24746';
const YELLOW = '#e0bf52';
const NARROW = { font: 'Archivo Narrow' };

const plain = (c, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
};
const fade = (c, w, h, top, bottom) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};
const path = (pts) => (c) => {
  pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.closePath();
};
const line = (c, color, width, pts) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.stroke();
};

/** Bent glass tubing: a soft blur, the colour, and a white-hot middle. */
function tube(c, color, width, draw) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.shadowColor = color;
  c.shadowBlur = width * 2.2;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  draw(c);
  c.stroke();
  c.shadowBlur = 0;
  c.strokeStyle = blend(color, '#e8e8e8', 0.72);
  c.lineWidth = width * 0.34;
  c.stroke();
  c.restore();
}

/** Neon lettering: the words as a glowing outline. */
function neon(c, text, x, y, w, h, color, o = {}) {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = h * 0.35;
  words(c, text, x, y, w, h, blend(color, '#e8e8e8', 0.55), { outline: color, line: h * 0.2, ...o });
  c.restore();
}

// ------------------------------------------------------------------------------------------------
// Billboards

/** A doner in three colours of neon, steaming. */
function doner(c, w, h) {
  fade(c, w, h, '#2d2044', '#333b46');
  c.save();
  c.translate(w * 0.2, h * 0.56);
  for (const x of [-26, 26]) tube(c, '#92dcec', 5, (p) => {
    p.moveTo(x, -50);
    p.bezierCurveTo(x + 12, -58, x - 12, -66, x, -76);
  });
  tube(c, '#e3ae63', 6, (p) => {
    p.moveTo(0, -72);
    p.lineTo(0, -52);
    p.moveTo(-34, 56);
    p.lineTo(34, 56);
  });
  tube(c, '#e49265', 8, (p) => {
    p.moveTo(-40, -44);
    p.quadraticCurveTo(0, -56, 40, -44);
    p.quadraticCurveTo(38, 8, 17, 44);
    p.lineTo(-17, 44);
    p.quadraticCurveTo(-38, 8, -40, -44);
  });
  tube(c, '#e3ae63', 5, (p) => {
    for (const [y, r] of [[-22, 27], [0, 22], [22, 15]]) {
      p.moveTo(-r, y);
      p.quadraticCurveTo(0, y + 9, r, y - 2);
    }
  });
  c.restore();
  neon(c, 'DONER!', w * 0.7, h * 0.4, w * 0.5, h * 0.3, '#df7fa7');
  neon(c, 'GO ON THEN', w * 0.7, h * 0.74, w * 0.46, h * 0.12, '#92dcec');
}

function nowt(c, w, h) {
  fade(c, w, h, '#1b555e', '#172b3d');
  for (let i = 0; i < 26; i++) shape(c, i % 3 ? 'rgba(170,240,255,0.5)' : 'rgba(255,255,255,0.7)', (p) => p.arc((i * 61) % w, h - ((i * 97) % h), 2 + (i % 4) * 1.6, 0, 7));
  c.save();
  c.translate(w / 2, h * 0.4);
  c.rotate(-0.12);
  c.scale(w / 178, w / 178);
  shape(c, '#dae8eb', (p) => pill(p, -42, -74, 84, 148, 14), INK, 4);
  shape(c, '#39a2ab', (p) => p.rect(-40, -46, 80, 92));
  shape(c, '#c7d4d7', (p) => p.ellipse(0, -70, 34, 7, 0, 0, 7), INK, 3);
  shape(c, '#8fd8dd', path([[-40, 46], [-40, 6], [40, -26], [40, 14]]));
  words(c, 'PEAK', 0, 2, 74, 27, '#e8e8e8', { outline: INK, line: 7 });
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.fillRect(-34, -58, 8, 112);
  c.restore();
  words(c, 'ZERO SUGAR', w / 2, h * 0.76, w * 0.84, h * 0.055, CREAM);
  words(c, 'ZERO TASTE', w / 2, h * 0.84, w * 0.84, h * 0.055, CREAM);
  words(c, 'ZERO POINT', w / 2, h * 0.92, w * 0.84, h * 0.055, YELLOW);
}

function oi(c, w, h) {
  plain(c, w, h, YELLOW);
  c.fillStyle = '#ebd58e';
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(w * 0.28, h * 0.5);
    c.arc(w * 0.28, h * 0.5, w, i * 0.698, i * 0.698 + 0.349);
    c.fill();
  }
  words(c, 'OI!', w * 0.3, h * 0.46, w * 0.46, h * 0.56, RED, { outline: INK, line: 13, turn: -0.1 });
  words(c, 'BUY', w * 0.76, h * 0.3, w * 0.4, h * 0.22, INK);
  words(c, 'THINGS', w * 0.76, h * 0.58, w * 0.4, h * 0.22, INK);
  words(c, 'WHILE YOU STILL HAVE ARMS', w * 0.5, h * 0.89, w * 0.9, h * 0.085, INK, NARROW);
}

function radio(c, w, h) {
  fade(c, w, h, '#3b4553', '#1c2241');
  for (let i = 1; i < 4; i++) tube(c, '#5dc9b3', 4, (p) => p.arc(w * 0.31, h * 0.42, 14 + i * 13, -0.75, 0.6));
  c.save();
  c.translate(w * 0.24, h * 0.54);
  shape(c, '#9b9ea4', (p) => p.ellipse(-8, 34, 38, 30, 0, 0, 7), INK, 4);
  shape(c, '#5d8779', (p) => p.ellipse(4, 6, 20, 26, 0.2, 0, 7), INK, 4);
  shape(c, '#a3a6ac', (p) => p.arc(6, -26, 22, 0, 7), INK, 4);
  shape(c, '#d59657', path([[24, -30], [50, -22], [24, -14]]), INK, 3);
  shape(c, '#e8e8e8', (p) => p.arc(12, -31, 7, 0, 7), INK, 3);
  shape(c, INK, (p) => p.arc(14, -30, 3, 0, 7));
  c.strokeStyle = RED;
  c.lineWidth = 7;
  c.beginPath();
  c.arc(4, -30, 28, Math.PI * 1.05, Math.PI * 1.9);
  c.stroke();
  shape(c, RED, (p) => p.ellipse(-16, -20, 8, 13, 0.1, 0, 7), INK, 3);
  c.restore();
  neon(c, 'PIGEON FM', w * 0.7, h * 0.34, w * 0.52, h * 0.2, '#e29d59');
  words(c, '29.0 COO', w * 0.7, h * 0.6, w * 0.46, h * 0.13, CREAM);
  words(c, 'ALL THE HITS. NONE OF THE TOES.', w * 0.68, h * 0.8, w * 0.56, h * 0.07, '#b2bfec', NARROW);
}

/** A theatre's name board, ringed with bulbs. */
const marquee = (title, small, back, colour) => (c, w, h) => {
  plain(c, w, h, back);
  c.strokeStyle = YELLOW;
  c.lineWidth = 3;
  c.strokeRect(13, 13, w - 26, h - 26);
  const bulbs = (n, at) => {
    for (let i = 0; i <= n; i++) shape(c, i % 2 ? '#f6edc9' : '#ebd08e', (p) => p.arc(...at(i / n), 3.6, 0, 7));
  };
  bulbs(26, (k) => [6 + k * (w - 12), 6.5]);
  bulbs(26, (k) => [6 + k * (w - 12), h - 6.5]);
  bulbs(5, (k) => [6, 6 + k * (h - 12)]);
  bulbs(5, (k) => [w - 6, 6 + k * (h - 12)]);
  words(c, title, w / 2, h * 0.42, w * 0.86, h * 0.36, colour, { outline: INK, line: 7 });
  words(c, small, w / 2, h * 0.75, w * 0.84, h * 0.12, CREAM, NARROW);
};

const fascia = (text, back, ink) => (c, w, h) => {
  plain(c, w, h, back);
  c.fillStyle = shade(back, 0.7);
  c.fillRect(0, h - 5, w, 5);
  words(c, text, w / 2, h * 0.48, w * 0.88, h * 0.52, ink);
};

// ------------------------------------------------------------------------------------------------
// The buses

/** Someone on their way home, seen against the lights: `kind` is what they brought. */
function passenger(c, kind, x, floor, k) {
  c.save();
  c.translate(x, floor);
  c.scale(k, k);
  c.fillStyle = '#3e4146';
  c.beginPath();
  c.ellipse(0, 2, 16, 23, 0, Math.PI, 0);
  c.fill();
  c.beginPath();
  c.arc(kind === 'asleep' ? 8 : 0, kind === 'asleep' ? -26 : -31, 10, 0, 7);
  c.fill();
  c.fillRect(-4, -24, 8, 8);
  if (kind === 'party') {
    shape(c, '#3e4146', path([[-8, -38], [2, -60], [9, -37]]));
    line(c, '#3e4146', 5, [[12, -14], [22, -36]]);
  } else if (kind === 'kebab') {
    line(c, '#3e4146', 6, [[10, -10], [16, -22]]);
    shape(c, '#af7c4f', path([[10, -36], [23, -34], [17, -14]]));
  } else if (kind === 'hood') {
    shape(c, '#3e4146', path([[-16, -14], [-16, -36], [-9, -46], [2, -50], [12, -44], [15, -34], [15, -14]]));
  } else if (kind === 'cone') {
    shape(c, '#c97953', path([[-11, -38], [0, -66], [11, -38]]));
    line(c, '#eee4ce', 4, [[-6, -50], [6, -50]]);
  } else if (kind === 'horns') {
    line(c, '#3e4146', 5, [[-10, -36], [-17, -48]]);
    line(c, '#3e4146', 5, [[10, -36], [17, -48]]);
  }
  c.restore();
}

/** A deck of windows, 11.2 x 1 m. */
const deck = (people, seats) => (c, w, h) => {
  plain(c, w, h, shade(RED, 0.8));
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = 8 + (i * (w - 16)) / n;
    const gw = (w - 16) / n - 9;
    shape(c, INK, (p) => pill(p, x - 3, 3, gw + 6, h - 6, 8));
    const g = c.createLinearGradient(0, 6, 0, h - 6);
    g.addColorStop(0, '#f6edcb');
    g.addColorStop(1, '#edd39c');
    c.save();
    c.beginPath();
    pill(c, x, 6, gw, h - 12, 6);
    c.clip();
    c.fillStyle = g;
    c.fillRect(x, 6, gw, h - 12);
    line(c, '#d2a648', 3, [[x + gw * 0.5, 0], [x + gw * 0.5, h]]);
    if (seats) shape(c, '#5b616a', (p) => pill(p, x + gw * 0.12, h * 0.62, gw * 0.28, h, 6));
    (people[i] || []).forEach((kind, k) => passenger(c, kind, x + gw * (0.28 + k * 0.42), h - 4, h / 72));
    c.restore();
  }
};

const blind = (where) => (c, w, h) => {
  plain(c, w, h, '#111214');
  words(c, 'N29', w * 0.17, h / 2, w * 0.27, h * 0.56, '#f0e0a9');
  words(c, where, w * 0.65, h / 2, w * 0.6, h * 0.42, '#f0e0a9');
};

const banner = (text, back, ink) => (c, w, h) => {
  plain(c, w, h, back);
  words(c, text, w / 2, h / 2, w * 0.94, h * 0.5, ink);
};

// ------------------------------------------------------------------------------------------------
// The low bridge

/** What hangs in your lane. 2.7 x 1.7 m. */
function beam(c, w, h) {
  plain(c, w, h, YELLOW);
  c.fillStyle = '#171819';
  const s = w / 6;
  for (let i = -2; i < 5; i++) {
    c.beginPath();
    path([[w / 2, i * s * 1.5 + s * 0.9], [w, i * s * 1.5 - s * 1.1], [w, i * s * 1.5 - s * 0.35], [w / 2, i * s * 1.5 + s * 1.65], [0, i * s * 1.5 - s * 0.35], [0, i * s * 1.5 - s * 1.1]])(c);
    c.fill();
  }
  shape(c, '#f7ebd3', (p) => pill(p, w * 0.14, h * 0.2, w * 0.72, h * 0.6, 12), RED, 9);
  words(c, 'LOW', w / 2, h * 0.38, w * 0.6, h * 0.19, INK);
  words(c, 'BRIDGE', w / 2, h * 0.63, w * 0.62, h * 0.17, INK);
}

function warning(c, w, h) {
  plain(c, w, h, '#f7ebd3');
  c.strokeStyle = RED;
  c.lineWidth = 7;
  c.strokeRect(6, 6, w - 12, h - 12);
  words(c, 'LOW BRIDGE. NO, LOWER.', w / 2, h / 2, w * 0.9, h * 0.44, INK);
}

/** Lives glimpsed behind first floor curtains. 1 x 1.6 m. */
const glimpse = (kind) => (c, w, h) => {
  fade(c, w, h, '#f3e3ba', '#e7ba74');
  c.fillStyle = '#4e535b';
  if (kind === 'cat') {
    c.beginPath();
    c.ellipse(w * 0.5, h * 0.86, w * 0.22, h * 0.18, 0, 0, 7);
    c.arc(w * 0.5, h * 0.64, w * 0.15, 0, 7);
    c.fill();
    shape(c, '#4e535b', path([[w * 0.36, h * 0.62], [w * 0.37, h * 0.5], [w * 0.47, h * 0.56]]));
    shape(c, '#4e535b', path([[w * 0.64, h * 0.62], [w * 0.63, h * 0.5], [w * 0.53, h * 0.56]]));
  } else if (kind === 'dance') {
    passenger(c, 'party', w * 0.36, h, w / 44);
    passenger(c, 'horns', w * 0.74, h, w / 50);
  } else if (kind === 'lamp') {
    shape(c, '#c77955', path([[w * 0.3, h * 0.5], [w * 0.4, h * 0.3], [w * 0.62, h * 0.3], [w * 0.72, h * 0.5]]));
    c.fillRect(w * 0.48, h * 0.5, w * 0.06, h * 0.5);
  } else {
    passenger(c, 'hood', w * 0.5, h, w / 40);
  }
  c.fillStyle = 'rgba(150,60,70,0.85)';
  c.fillRect(0, 0, w * 0.16, h);
  c.fillRect(w * 0.84, 0, w * 0.16, h);
};

/** name: [width, height in metres, painter, pixels per metre], tallest first so that the sheet packs well. */
export const SIGNS = {
  nowt: [2.4, 3.6, nowt, 62],
  beam: [2.7, 1.7, beam, 110],
  doner: [4.2, 2.6, doner, 70],
  oi: [3.6, 2.2, oi, 68],
  radio: [4.2, 2.5, radio, 70],
  mizzle: [5.4, 1.5, marquee('LES MIZZLE', 'IT RAINS. THEY SING. YOU LEAVE.', '#314168', YELLOW), 75],
  hamlet: [5.4, 1.5, marquee('HAMLET 2', 'STILL DEAD', '#6c2d3b', '#e8e8e8'), 75],
  mouseflap: [5.4, 1.5, marquee('THE MOUSEFLAP', '73RD YEAR. IT WAS THE MOUSE.', '#285046', YELLOW), 75],
  catInWindow: [1, 1.6, glimpse('cat'), 56],
  danceInWindow: [1, 1.6, glimpse('dance'), 56],
  lampInWindow: [1, 1.6, glimpse('lamp'), 56],
  hoodInWindow: [1, 1.6, glimpse('hood'), 56],
  topDeck: [11.2, 1, deck([['party', 'asleep'], ['kebab'], ['hood', 'horns'], ['asleep'], ['cone', 'party'], ['kebab', 'asleep'], ['horns']], true), 74],
  lowDeck: [11.2, 1, deck([['asleep'], [], ['kebab', 'party'], ['cone'], ['asleep', 'hood'], [], ['horns', 'kebab']], false), 74],
  rear: [1.5, 0.7, (c, w, h) => {
    plain(c, w, h, YELLOW);
    words(c, 'HOW\u2019S MY DRIVING?', w / 2, h * 0.32, w * 0.9, h * 0.2, INK);
    words(c, 'DON\u2019T TELL ME', w / 2, h * 0.68, w * 0.86, h * 0.2, RED);
  }, 110],
  low: [5, 0.86, warning, 74],
  bed: [2, 0.42, blind('BED, EVENTUALLY'), 110],
  kebab: [2, 0.42, blind('KEBAB SHOP'), 110],
  wrong: [2, 0.42, blind('WRONG WAY'), 110],
  street: [2.2, 0.46, (c, w, h) => {
    plain(c, w, h, CREAM);
    words(c, 'REGRET STREET', w * 0.42, h / 2, w * 0.74, h * 0.42, INK);
    words(c, 'W1', w * 0.9, h / 2, w * 0.13, h * 0.42, RED);
  }, 100],
  saris: [5, 0.62, fascia('SILK & SARI HOUSE', '#7a2348', '#f6ebce'), 74],
  somali: [5, 0.62, fascia('SUUGO SOMALI KITCHEN', '#28587a', '#f2e3b5'), 74],
  chips: [5, 0.62, fascia('FRY ME A RIVER', '#3e5c8e', '#f6ebce'), 74],
  kebabylon: [5, 0.62, fascia('KEBABYLON', '#c58645', '#1c1e22'), 74],
  mithai: [5, 0.62, fascia('MITHAI MAHAL', '#8a4a1c', '#f6ebce'), 74],
  pies: [5, 0.62, fascia('PIE HARD', '#454d58', '#e4c465'), 74],
  adGlue: [5.4, 0.6, banner('DR BODGER\u2019S LIMB GLUE: ARE YOU MISSING SOMETHING?', '#d2a847', '#6f2d35'), 78],
  adMoist: [5.4, 0.6, banner('MOIST! THE MUSICAL. \u201cIT ENDED\u201d', '#304363', '#e4c965'), 78],
  taxi: [0.5, 0.16, (c, w, h) => { plain(c, w, h, '#e1a852'); words(c, 'TAXI', w / 2, h / 2, w * 0.8, h * 0.6, INK); }, 150],
};

// ------------------------------------------------------------------------------------------------
// Painted on the roofs, for the benefit of helicopters

const letter = (text, ink) => (c, w, h) => {
  c.save();
  c.scale(1.12, 1);
  words(c, text, w / 2.24, h * 0.5, w * 0.9, h * 0.86, ink);
  c.restore();
};
const notice = (text, ink) => (c, w, h) => words(c, text, w / 2, h / 2, w * 0.96, h * 0.7, ink);

/** `N`, `M`, `S`: the bus's own letter. `sayN`...: a word of advice along its edge. No background: the roof shows. */
export const STENCILS = {
  N: [1.5, 1.5, letter('N', '#b28b7d'), 150],
  M: [1.5, 1.5, letter('M', '#7f343c'), 150],
  S: [1.5, 1.5, letter('S', '#59899a'), 150],
  sayN: [3.4, 0.24, notice('N 2901   NO STANDING UPSTAIRS', '#9b685c'), 150],
  sayM: [3.4, 0.24, notice('M 2902   PLEASE MOVE RIGHT DOWN INSIDE', '#752f37'), 150],
  sayS: [3.4, 0.24, notice('S 2903   NO STANDING ANYWHERE REALLY', '#477183'), 150],
};
