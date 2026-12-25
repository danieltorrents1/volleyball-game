// Camlock, the lettering: what is written over the shops, on boards, papers and posters. All names and jokes are our own.
import { BROAD, INK, RED, TAU, WHITE, age, at, blob, disc, fade, figure, inside, lines, oval, poly, rect, round, shape, solid, stroke, words } from './town-high-brush.js';

const GOLD = '#f0c25a';

// ------------------------------------------------------------------------------------------------
// Over the shops: one hand painted board each. The board behind them carries on in the same colour, so no shading here

const board = (paper, draw, k = 0.5) => (c, w, h) => {
  rect(c, 0, 0, w, h, paper);
  draw(c, w, h);
  age(c, w, h, k, Math.round(w));
};
const small = (c, w, h, text, ink, y = 0.85) => words(c, text, w / 2, h * y, w * 0.9, h * 0.13, ink);

/** key -> [colour of the board, width of the lettering in metres, how it is painted] */
export const FASCIA = {
  vinyl: ['#1f1a30', 5.4, (c, w, h) => {
    ['#e2533f', '#f0a23a', '#f2d472', '#58ab93'].forEach((k, i) => rect(c, 0, h * (0.24 + i * 0.105), w, h * 0.1, k));
    round(c, w * 0.07, h * 0.06, w * 0.86, h * 0.72, 8, '#1f1a30');
    words(c, 'THE VINYL COUNTDOWN', w / 2, h * 0.42, w * 0.8, h * 0.46, '#f6cf73', { font: BROAD, shade: 2.4, deep: '#b4472f', slant: -0.12 });
    small(c, w, h, 'RECORDS. TAPES. OPINIONS', '#e8dcc4', 0.88);
  }],
  chicken: ['#b8252a', 4.2, (c, w, h) => {
    for (const s of [-1, 1]) at(c, w / 2 + s * w * 0.44, h * 0.42, 0, 1, () => { for (let i = 0; i < 4; i++) oval(c, s * (4 - i * 7), i * 6 - 10, 17 - i * 2, 4.4, i % 2 ? '#f0c25a' : '#fff2c8', 0, INK, s * (0.5 - i * 0.14)); });
    words(c, 'WING COMMANDER', w / 2, h * 0.4, w * 0.72, h * 0.44, '#fff2c8', { line: 2.4, ink: '#4a0f16', shade: 2, deep: '#4a0f16' });
    small(c, w, h, 'CHICKEN. CHIPS. CLEARED FOR TAKE-OFF', '#f6cf73', 0.84);
  }],
  cafe: ['#1f6a94', 4.5, (c, w, h) => {
    words(c, 'HOOYO\u2019S KITCHEN', w / 2, h * 0.4, w * 0.92, h * 0.46, '#ffffff', { font: BROAD, shade: 1.8, deep: '#0f3f5e' });
    small(c, w, h, 'SOMALI FOOD. BARIIS. SUQAAR. SAMBUUS. SHAAH ALL DAY', '#ffe2a0', 0.84);
  }],
  phones: ['#20202a', 3.5, (c, w, h) => {
    words(c, 'CRACKED IT', w / 2, h * 0.42, w * 0.86, h * 0.5, '#8ff0d0', { slant: -0.16 });
    stroke(c, [[w * 0.44, 0], [w * 0.49, h * 0.24], [w * 0.455, h * 0.42], [w * 0.52, h * 0.6], [w * 0.5, h * 0.76]], 1.8, '#20202a');
    stroke(c, [[w * 0.49, h * 0.24], [w * 0.58, h * 0.34], [w * 0.66, h * 0.2]], 1.2, '#20202a');
    stroke(c, [[w * 0.455, h * 0.42], [w * 0.36, h * 0.52], [w * 0.3, h * 0.72]], 1.2, '#20202a');
    small(c, w, h, 'SCREENS. BATTERIES. EXCUSES', '#ff9dc2', 0.87);
  }],
  tools: ['#24493a', 4.8, (c, w, h) => {
    round(c, 4, 4, w - 8, h - 8, 5, null, 1.6, GOLD);
    words(c, 'NAN\u2019S HARDWARE', w / 2, h * 0.4, w * 0.84, h * 0.42, GOLD, { font: BROAD, shade: 1.8, deep: '#0d211a' });
    small(c, w, h, 'EVERYTHING WITH A HANDLE. SINCE 1971', '#e8dcc4', 0.8);
  }],
  norf: ['#14161c', 3, (c, w, h) => {
    words(c, 'NORF', w * 0.42, h * 0.42, w * 0.62, h * 0.6, '#d3efe6', { font: BROAD, widest: 1.4 });
    [0.3, 0.46, 0.62].forEach((k, i) => rect(c, w * (0.78 + i * 0.06), h * (0.73 - k), w * 0.042, h * k, '#7fc4ae'));
    small(c, w, h, 'COLDER THAN YOU', '#7fc4ae', 0.88);
  }],
  barber: ['#efe9da', 3.5, (c, w, h) => {
    rect(c, 0, 0, w, h * 0.09, RED);
    rect(c, 0, h * 0.91, w, h * 0.09, '#24508c');
    words(c, 'FRESH TRIM', w / 2, h * 0.42, w * 0.84, h * 0.46, '#1d2a4a', { font: BROAD, shade: 1.8, deep: '#c98a7a' });
    small(c, w, h, 'FADES. BEARDS. SILENCE ON REQUEST', '#8a2a2c', 0.8);
  }],
  basko: ['#e2621c', 4.4, (c, w, h) => {
    disc(c, w * 0.13, h * 0.5, h * 0.4, '#fff4dc');
    stroke(c, [[w * 0.07, h * 0.34], [w * 0.1, h * 0.34], [w * 0.12, h * 0.6], [w * 0.17, h * 0.6], [w * 0.185, h * 0.42], [w * 0.105, h * 0.42]], 2.6, '#e2621c');
    for (const x of [0.125, 0.165]) disc(c, w * x, h * 0.72, 2.6, '#e2621c');
    words(c, 'BASKO', w * 0.58, h * 0.42, w * 0.66, h * 0.58, '#fff4dc', { font: BROAD, slant: -0.2, widest: 1.4 });
    small(c, w * 1.16, h, 'CHEAP. NEARLY FRESH. OPEN TILL WE SHUT', '#5a1f08', 0.88);
  }],
  chippy: ['#eef0e6', 4.6, (c, w, h) => {
    for (let i = 0; i < 12; i++) shape(c, null, () => c.arc(w * ((i + 0.5) / 12), h * 1.02, w / 25, Math.PI, TAU), 2.2, '#8fc3cc');
    words(c, 'ANY FIN GOES', w / 2, h * 0.4, w * 0.8, h * 0.48, '#17607e', { font: BROAD, shade: 1.8, deep: '#a9d3d6' });
    words(c, 'FISH. CHIPS. SCRAPS. MUSHY THINGS', w / 2, h * 0.79, w * 0.7, h * 0.12, '#b8252a');
  }],
  hair: ['#3b1d3f', 4.6, (c, w, h) => {
    for (const s of [-1, 1]) stroke(c, Array.from({ length: 9 }, (_, i) => [w / 2 + s * w * (0.42 + 0.018 * Math.sin(i * 1.6)), (h * i) / 8]), 3, '#b06a8a');
    words(c, 'LOCKS BY THE LOCK', w / 2, h * 0.41, w * 0.76, h * 0.42, '#ffc46b', { font: BROAD });
    small(c, w, h, 'BRAIDS. TWISTS. WIGS. BEAUTY SUPPLIES', '#f0b8c8', 0.82);
  }],
  parcels: ['#a87a45', 3.4, (c, w, h) => {
    rect(c, 0, h * 0.14, w, h * 0.5, '#c3272c');
    words(c, 'SORRY WE MISSED YOU', w / 2, h * 0.39, w * 0.9, h * 0.32, WHITE);
    small(c, w, h, 'PARCELS. NEXT DAY, OR THE ONE AFTER', '#3a2412', 0.82);
  }],
  doner: ['#a3262b', 4.4, (c, w, h) => {
    words(c, 'ORGAN DONER', w / 2, h * 0.4, w * 0.92, h * 0.5, '#ffe9b8', { line: 1.4, ink: '#5a1014', shade: 2, deep: '#5a1014' });
    small(c, w, h, 'KEBABS. BURGERS. SPARE PARTS. OPEN LATE', '#f6cf73', 0.85);
  }],
  saris: ['#1f4d52', 4.4, (c, w, h) => {
    for (const s of [0, 1]) for (let i = 0; i < 2; i++) at(c, s ? w * 0.95 : w * 0.05, h * (0.3 + i * 0.38), s ? 0.5 : -0.5, 1, () => blob(c, [[0, -9], [7, -2], [5, 8], [-4, 8], [-7, 0]], i ? '#d9684a' : '#e3b55a'));
    words(c, 'RANI SAREES', w / 2, h * 0.4, w * 0.76, h * 0.48, '#f3dca4', { font: BROAD, slant: -0.1 });
    small(c, w, h, 'SILKS. LEHENGA. SHALWAR KAMEEZ. ALTERATIONS', '#ffffff', 0.84);
  }],
  quid: ['#14264a', 4.6, (c, w, h) => {
    for (const s of [-1, 1]) for (const [dx, dy] of [[-0.018, 0.28], [0.018, 0.28], [0, 0.5]]) disc(c, w / 2 + s * w * 0.42 + dx * w, h * dy, h * 0.1, '#e9b13f');
    words(c, 'QUID PRO QUO', w / 2, h * 0.4, w * 0.7, h * 0.48, '#f2c64d', { font: BROAD, shade: 1.8, deep: '#070f22' });
    small(c, w, h, 'WE BUY ANYTHING. WE ASK NOTHING', '#dfe8f4', 0.84);
  }],
  mithai: ['#7a1f4a', 4.2, (c, w, h) => {
    for (let i = 0; i < 26; i++) disc(c, (w * (i + 0.5)) / 26, h * 0.05, 1.8, i % 2 ? '#ffdf9a' : '#e98aa6');
    words(c, 'SHAHI SWEET CENTRE', w / 2, h * 0.42, w * 0.9, h * 0.42, '#ffdf9a', { font: BROAD });
    small(c, w, h, 'MITHAI. SAMOSAS. JALEBI. CHAI. WEDDINGS', '#ffffff', 0.84);
  }],
  empty: ['#5c5a55', 3.3, (c, w, h) => {
    words(c, 'FAMOUS JEANS', w * 0.5, h * 0.42, w * 0.86, h * 0.44, '#7a7770', { font: BROAD });
    c.globalAlpha = 0.6;
    words(c, 'EVERYTHING MUST GO', w / 2, h * 0.8, w * 0.6, h * 0.14, '#8d8a82');
    c.globalAlpha = 1;
    words(c, 'IT WENT', w * 0.85, h * 0.5, w * 0.2, h * 0.24, '#ff4f9a', { font: `italic ${BROAD}`, turn: -0.12 });
  }],
};

// ------------------------------------------------------------------------------------------------
// Papers and boards

const paper = (tone, draw, k = 0.7) => (c, w, h) => {
  rect(c, 0, 0, w, h, tone);
  draw(c, w, h);
  age(c, w, h, k, Math.round(w + h));
};
/** A plate with lines of text: [text, y, height, ink, width]. */
const plate = (tone, list, { edge = null, r = 3 } = {}) => (c, w, h) => {
  round(c, 0, 0, w, h, r, tone);
  if (edge) round(c, 2.5, 2.5, w - 5, h - 5, r * 0.7, null, 1.4, edge);
  for (const [text, y, k, ink, width = 0.86] of list) words(c, text, w / 2, h * y, w * width, h * k, ink);
  age(c, w, h, 0.8, list.length + 7);
};

function glove(c, x, y, k, color, flip = 1) {
  at(c, x, y, 0, k, () => {
    c.scale(flip, 1);
    blob(c, [[-16, -20], [8, -26], [22, -12], [20, 12], [4, 20], [-14, 14], [-20, -4]], color);
    blob(c, [[-20, -8], [-8, -14], [0, -2], [-8, 8], [-20, 4]], color, 1.4, 'rgba(0,0,0,0.4)');
    round(c, -14, 16, 26, 13, 3, WHITE);
    oval(c, 8, -14, 7, 4, 'rgba(255,255,255,0.35)', 0, INK, 0.6);
  });
}

export function pigeonHead(c, x, y, k, { body = '#7f8fb4', neck = '#3fae90' } = {}) {
  at(c, x, y, 0, k, () => {
    shape(c, body, () => {
      c.moveTo(-34, 60);
      c.bezierCurveTo(-40, 20, -26, 6, -22, -12);
      c.bezierCurveTo(-18, -40, 24, -40, 26, -8);
      c.bezierCurveTo(28, 10, 44, 28, 42, 60);
      c.closePath();
    });
    shape(c, neck, () => {
      c.moveTo(-26, 8);
      c.quadraticCurveTo(2, 22, 29, 4);
      c.quadraticCurveTo(38, 24, 40, 40);
      c.quadraticCurveTo(0, 56, -36, 40);
      c.quadraticCurveTo(-34, 22, -26, 8);
    });
    poly(c, [[-19, -14], [-42, -4], [-18, -2]], '#e8a24a');
    oval(c, -16, -16, 6, 4, '#dfe3ea');
    disc(c, -4, -16, 7, '#f0a23a');
    disc(c, -5, -16, 3.4, INK);
  });
}

const POSTERS = {
  fight: paper('#e9d8a8', (c, w, h) => {
    rect(c, 0, 0, w, h * 0.2, '#b8252a');
    words(c, 'BIG KEV\u2019S GYM', w / 2, h * 0.075, w * 0.86, h * 0.075, '#fff2c8');
    words(c, 'PRESENTS', w / 2, h * 0.155, w * 0.5, h * 0.03, '#fff2c8');
    glove(c, w * 0.34, h * 0.4, w / 76, '#b8252a');
    glove(c, w * 0.68, h * 0.44, w / 76, '#24508c', -1);
    words(c, 'NO KNEES', w / 2, h * 0.63, w * 0.88, h * 0.1, '#15131d', { font: BROAD });
    words(c, 'against', w / 2, h * 0.72, w * 0.4, h * 0.035, '#8a2a2c');
    words(c, 'THE OTHER ONE', w / 2, h * 0.8, w * 0.88, h * 0.09, '#15131d', { font: BROAD });
    words(c, 'SATURDAY. BRING YOUR OWN CHAIR', w / 2, h * 0.92, w * 0.88, h * 0.042, '#8a2a2c');
  }),
  taps: paper('#2c6d84', (c, w, h) => {
    disc(c, w * 0.5, h * 0.44, w * 0.38, '#f0c25a');
    // A tap, dripping.
    round(c, w * 0.3, h * 0.34, w * 0.34, h * 0.09, 5, '#dfe3ea');
    round(c, w * 0.56, h * 0.34, w * 0.1, h * 0.17, 4, '#dfe3ea');
    rect(c, w * 0.4, h * 0.28, w * 0.05, h * 0.07, '#b9bfc8');
    round(c, w * 0.32, h * 0.245, w * 0.21, h * 0.04, 3, '#b8252a');
    for (const y of [0.56, 0.62]) blob(c, [[w * 0.61, h * (y - 0.025)], [w * 0.64, h * (y + 0.012)], [w * 0.61, h * (y + 0.025)], [w * 0.58, h * (y + 0.012)]], '#8fd0e6');
    words(c, 'THE LEAKY TAPS', w / 2, h * 0.13, w * 0.9, h * 0.1, WHITE, { font: BROAD });
    words(c, 'LIVE UNDER ARCH 9', w / 2, h * 0.78, w * 0.86, h * 0.07, '#f0c25a');
    words(c, 'BRING A BUCKET', w / 2, h * 0.89, w * 0.7, h * 0.05, WHITE);
  }),
  pigeon: paper('#e98a3a', (c, w, h) => {
    for (let i = 0; i < 14; i++) poly(c, [[w / 2, h * 0.5], [w / 2 + Math.cos((i / 14) * TAU) * w, h * 0.5 + Math.sin((i / 14) * TAU) * w], [w / 2 + Math.cos(((i + 0.5) / 14) * TAU) * w, h * 0.5 + Math.sin(((i + 0.5) / 14) * TAU) * w]], '#f0a955');
    pigeonHead(c, w * 0.5, h * 0.45, w / 105);
    // Headphones.
    shape(c, null, () => c.arc(w * 0.51, h * 0.32, w * 0.26, Math.PI * 1.02, TAU * 0.98), 4, INK);
    for (const s of [-1, 1]) round(c, w * (0.51 + s * 0.26) - 5, h * 0.3, 10, 16, 4, INK);
    words(c, 'DJ PIGEON', w / 2, h * 0.11, w * 0.9, h * 0.12, INK, { font: BROAD });
    rect(c, 0, h * 0.76, w, h * 0.24, INK);
    words(c, 'ALL NIGHT. ON YOUR LEDGE', w / 2, h * 0.84, w * 0.86, h * 0.055, '#f0a955');
    words(c, 'FREE CRUMBS BEFORE NINE', w / 2, h * 0.93, w * 0.74, h * 0.04, WHITE);
  }),
  room: paper('#f4f1e8', (c, w, h) => {
    words(c, 'ROOM TO LET', w / 2, h * 0.12, w * 0.86, h * 0.13, RED, { font: BROAD });
    rect(c, w * 0.1, h * 0.24, w * 0.8, h * 0.34, '#c9c2b0');
    rect(c, w * 0.62, h * 0.3, w * 0.2, h * 0.28, '#8a6a4a');
    rect(c, w * 0.12, h * 0.47, w * 0.44, h * 0.1, '#7a8a9a');
    lines(c, ['Cosy. You can cook', 'without leaving bed.', '1,900 a month. Bills extra.', 'Bed extra.'], w / 2, h * 0.66, w * 0.86, h * 0.052, h * 0.085, INK);
  }),
  shoe: paper('#f0ead8', (c, w, h) => {
    words(c, 'MISSING', w / 2, h * 0.12, w * 0.84, h * 0.14, RED, { font: BROAD });
    trainer(c, w * 0.5, h * 0.42, w / 74, '#eef0f2', '#58ab93');
    lines(c, ['Left trainer, size 9.', 'Its friend is not eating.', 'Last seen on a wire.'], w / 2, h * 0.68, w * 0.86, h * 0.06, h * 0.1, INK);
  }),
  cat: paper('#dfe8d8', (c, w, h) => {
    words(c, 'FOUND', w / 2, h * 0.12, w * 0.7, h * 0.14, '#24508c', { font: BROAD });
    at(c, w * 0.5, h * 0.44, 0, w / 90, () => {
      blob(c, [[-24, 26], [-28, -4], [-18, -18], [18, -18], [28, -4], [24, 26]], '#e0913c');
      for (const s of [-1, 1]) poly(c, [[s * 24, -6], [s * 26, -32], [s * 6, -16]], '#e0913c');
      for (const s of [-1, 1]) oval(c, s * 10, 2, 4, 5.6, '#2f4a2a');
      poly(c, [[-3, 10], [3, 10], [0, 14]], '#8a3a3c');
      for (const s of [-1, 1]) for (const y of [12, 16]) stroke(c, [[s * 8, y], [s * 30, y + (y - 13)]], 0.9, INK);
    });
    lines(c, ['One cat. He has moved in.', 'He has the good chair now.', 'Please do not ring.'], w / 2, h * 0.7, w * 0.88, h * 0.058, h * 0.095, INK);
  }),
};

/** A chunky trainer seen from its side, pointing left, about 60 wide. */
export function trainer(c, x, y, k, upper, trim, sole = '#f7f5ee') {
  at(c, x, y, 0, k, () => {
    shape(c, upper, () => {
      c.moveTo(-28, 12);
      c.bezierCurveTo(-30, 2, -20, -2, -8, -6);
      c.lineTo(2, -18);
      c.lineTo(20, -20);
      c.bezierCurveTo(24, -8, 28, -2, 27, 12);
      c.closePath();
    }, 1, 'rgba(0,0,0,0.35)');
    shape(c, trim, () => { c.moveTo(-4, -4); c.lineTo(6, 8); c.lineTo(13, 8); c.lineTo(3, -8); c.closePath(); });
    shape(c, trim, () => { c.moveTo(20, -20); c.lineTo(27, 0); c.lineTo(22, 2); c.lineTo(14, -19); c.closePath(); });
    for (let i = 0; i < 3; i++) stroke(c, [[-12 + i * 5, -4 - i * 4], [-6 + i * 5, 0 - i * 4]], 1.6, '#ffffff');
    round(c, -31, 9, 61, 9, 4, sole, 0.8, 'rgba(0,0,0,0.35)');
    rect(c, -28, 14, 55, 2, trim);
  });
}

/** Papers on the cork of the notice board, all in one picture. */
function cork(c, w, h) {
  rect(c, 0, 0, w, h, '#a87b4c');
  for (let i = 0; i < 700; i++) disc(c, (i * 73.7) % w, (i * 41.3) % h, 0.5 + (i % 4) * 0.25, i % 2 ? '#8f6439' : '#bb8f5e');
  const sheet = (x, y, sw, sh, turn, tone, draw) => at(c, x, y, turn, 1, () => {
    rect(c, 1, 1.4, sw, sh, 'rgba(30,16,8,0.4)');
    rect(c, 0, 0, sw, sh, tone);
    draw(sw, sh);
    disc(c, sw / 2, 2.4, 1.6, x % 2 ? RED : '#24508c');
  });
  sheet(6, 8, 38, 52, -0.04, '#f4f1e8', (sw, sh) => {
    words(c, 'WORK GOING', sw / 2, sh * 0.16, sw * 0.86, 5.4, RED);
    lines(c, ['Hot dinner, cold night.', 'Take it to the door.', 'Do not eat it.'], sw / 2, sh * 0.34, sw * 0.86, 2.7, 5, INK);
    for (let i = 0; i < 6; i++) { rect(c, (i * sw) / 6 + 0.4, sh * 0.72, sw / 6 - 0.8, sh * 0.28, i === 2 ? '#a87b4c' : '#fffdf4'); if (i !== 2) words(c, 'RING ME', (i + 0.5) * (sw / 6), sh * 0.86, sh * 0.22, 1.9, INK, { turn: -TAU / 4 }); }
  });
  sheet(49, 12, 34, 24, 0.05, '#f2d472', (sw) => { words(c, 'LEAFLETS', sw / 2, 8, sw * 0.8, 5, INK); lines(c, ['200 of them. 200 doors.', 'You do the maths.'], sw / 2, 15, sw * 0.88, 2.4, 4, INK); });
  sheet(50, 41, 32, 40, -0.03, '#cfe3ea', (sw) => { words(c, 'BAND NEEDS', sw / 2, 8, sw * 0.84, 4.6, INK); words(c, 'DRUMMER', sw / 2, 15, sw * 0.84, 5.4, RED); lines(c, ['Ours has gone to live', 'on a boat. It is quieter', 'there, he says.'], sw / 2, 23, sw * 0.86, 2.4, 4.2, INK); });
  sheet(90, 7, 44, 58, 0.03, '#f4f1e8', (sw, sh) => {
    words(c, 'THE BEST', sw / 2, 8, sw * 0.84, 6, INK, { font: BROAD });
    words(c, 'IN CAMLOCK', sw / 2, 15.4, sw * 0.84, 4.6, RED);
    for (let i = 0; i < 6; i++) { rect(c, 5, 22 + i * 5.4, sw - 10, 0.5, '#8d8a82'); rect(c, 9, 19 + i * 5.4, 10 + ((i * 7) % 13), 2, 'rgba(21,19,29,0.75)'); rect(c, sw - 14, 19 + i * 5.4, 7, 2, 'rgba(138,42,44,0.8)'); }
    words(c, 'Ask anybody.', sw / 2, sh - 5, sw * 0.7, 2.8, INK);
  });
  sheet(140, 10, 26, 34, -0.06, '#e6b8c8', (sw) => { words(c, 'YOGA', sw / 2, 8, sw * 0.7, 5.6, '#7a1f4a'); lines(c, ['on the towpath.', 'We have fished out', 'everybody so far.'], sw / 2, 16, sw * 0.88, 2.3, 4, INK); });
  sheet(9, 66, 35, 26, 0.04, '#dfe8d8', (sw) => { words(c, 'FOX SEEN', sw / 2, 7, sw * 0.8, 4.6, '#b4472f'); lines(c, ['wearing one (1) glove.', 'Mine. Pls return glove.'], sw / 2, 14, sw * 0.86, 2.4, 4.2, INK); });
  sheet(88, 72, 42, 22, -0.02, '#ffffff', (sw) => { words(c, 'I CAN MEND IT', sw / 2, 7, sw * 0.86, 4.4, '#24508c'); lines(c, ['Whatever it is. Mostly.', 'Arch 4. Ask for Harj.'], sw / 2, 13.4, sw * 0.8, 2.4, 4.2, INK); });
  sheet(136, 52, 32, 42, 0.05, '#f0ead8', (sw) => { words(c, 'SWAP', sw / 2, 8, sw * 0.7, 5.4, INK, { font: BROAD }); trainer(c, sw / 2, 21, 0.42, '#3a4a6a', '#e98a3a'); lines(c, ['One canoe for', 'two smaller canoes.'], sw / 2, 31, sw * 0.86, 2.5, 4.2, INK); });
}

/** Estate agents' boards on a pole; somebody has been at the first one. */
const toLet = (c, w, h) => {
  rect(c, 0, 0, w, h, '#f4f1e8');
  rect(c, 0, h * 0.68, w, h * 0.32, '#24508c');
  words(c, 'TO  LET', w / 2, h * 0.34, w * 0.88, h * 0.4, '#24508c', { font: BROAD });
  words(c, 'I', w * 0.47, h * 0.34, w * 0.1, h * 0.46, '#d8232a', { font: BROAD, turn: 0.1 });
  words(c, 'BODGE AND SONS', w / 2, h * 0.84, w * 0.84, h * 0.15, WHITE);
  age(c, w, h, 0.8, 5);
};

/** A hygiene of notices, menus and stickers for doors and walls: name -> [w, h, pixels a metre, painter]. */
export const PAPERS = {
  'p-fight': [0.6, 0.85, 165, POSTERS.fight],
  'p-taps': [0.6, 0.85, 150, POSTERS.taps],
  'p-pigeon': [0.6, 0.85, 150, POSTERS.pigeon],
  'p-room': [0.5, 0.6, 170, POSTERS.room],
  'p-shoe': [0.42, 0.52, 190, POSTERS.shoe],
  'p-cat': [0.42, 0.52, 190, POSTERS.cat],
  cork: [1.72, 1, 180, cork],
  tolet: [0.8, 0.6, 130, toLet],
  problem: [1.5, 0.5, 150, plate('#f0c25a', [['THIS SPACE COULD BE', 0.3, 0.26, INK], ['YOUR PROBLEM', 0.68, 0.34, RED]])],
  works: [1.5, 0.56, 130, plate(RED, [['ROAD CLOSED', 0.36, 0.34, WHITE], ['FOR YOUR INCONVENIENCE', 0.76, 0.17, WHITE]], { edge: WHITE })],
  sorry: [1.1, 0.74, 140, plate('#f2c12e', [['WE ARE SORRY', 0.24, 0.2, INK], ['ABOUT THE HOLE.', 0.5, 0.17, INK], ['WORK ENDS WHEN IT ENDS', 0.78, 0.1, '#5a4410']])],
  street: [1.3, 0.27, 190, (c, w, h) => {
    rect(c, 0, 0, w, h, WHITE);
    rect(c, 1.2, 1.2, w - 2.4, h - 2.4, null, 1, INK);
    words(c, 'CAMLOCK HIGH STREET', w * 0.4, h * 0.52, w * 0.7, h * 0.5, INK);
    words(c, 'NW12', w * 0.875, h * 0.52, w * 0.16, h * 0.42, RED);
    age(c, w, h, 0.6);
  }],
  stop: [0.46, 0.62, 190, (c, w, h) => {
    rect(c, 0, 0, w, h, WHITE);
    rect(c, 0, 0, w, h * 0.36, RED);
    words(c, 'BUS STOP', w / 2, h * 0.13, w * 0.86, h * 0.13, WHITE);
    words(c, 'Camlock Station', w / 2, h * 0.28, w * 0.8, h * 0.07, WHITE);
    round(c, w * 0.1, h * 0.42, w * 0.36, h * 0.18, 2, '#24508c');
    words(c, '24', w * 0.28, h * 0.51, w * 0.26, h * 0.12, WHITE);
    lines(c, ['to Nowhere', 'every 12 min', '(all of them', 'at once)'], w * 0.72, h * 0.45, w * 0.46, h * 0.052, h * 0.075, INK);
    rect(c, w * 0.08, h * 0.74, w * 0.84, h * 0.2, '#e4e0d2');
    words(c, 'STAND BACK. IT WILL NOT', w / 2, h * 0.84, w * 0.76, h * 0.05, '#5b5a55');
  }],
  cctv: [0.84, 0.5, 125, plate('#f0c25a', [['SMILE', 0.27, 0.32, INK, 0.7], ['CAMERAS ALL THE WAY FROM HERE', 0.56, 0.13, INK], ['FIX YOUR HAIR', 0.8, 0.13, RED]])],
  'no-cctv': [0.84, 0.5, 125, plate('#f4f1e8', [['CAMERAS END HERE', 0.27, 0.2, INK], ['GOOD LUCK', 0.57, 0.27, RED], ['THE COUNCIL', 0.84, 0.1, '#5b5a55']], { edge: RED })],
  flowers: [2.3, 0.34, 120, plate('#1f5a4c', [['SORRY FLOWERS', 0.38, 0.42, '#ffe9b8'], ['FOR WHATEVER IT WAS YOU DID', 0.79, 0.19, WHITE]])],
  trolleys: [2.2, 0.62, 90, plate('#e2621c', [['TAKE ONE. BRING IT BACK.', 0.34, 0.24, WHITE], ['YOU WILL NOT, BUT WE HAVE TO SAY IT', 0.7, 0.14, '#3a1608']])],
  boxing: [1.4, 0.32, 140, plate('#15131d', [['PEOPLE WHO SIT HERE WAIT', 0.5, 0.34, '#f0c25a']])],
  // Shop doors
  open: [0.44, 0.2, 200, (c, w, h) => { rect(c, 0, 0, w, h, '#120e0e'); words(c, 'OPEN', w / 2, h / 2, w * 0.78, h * 0.5, '#ff6a48', { widest: 1.4 }); }],
  shut: [0.4, 0.26, 190, plate('#f4f1e8', [['BACK IN 5', 0.36, 0.32, INK], ['MINUTES OR YEARS', 0.74, 0.16, INK]])],
  hygiene: [0.24, 0.32, 230, plate('#2f7a4f', [['KITCHEN', 0.16, 0.12, WHITE], ['4', 0.5, 0.36, '#f0c25a', 0.5], ['OUT OF 5. IT IS FINE', 0.86, 0.07, WHITE]])],
  // The arches
  'a-gym': [3.4, 0.62, 125, (c, w, h) => { rect(c, 0, 0, w, h, '#15131d'); rect(c, 0, h * 0.86, w, h * 0.14, RED); words(c, 'BIG KEV\u2019S GYM', w / 2, h * 0.36, w * 0.86, h * 0.46, WHITE, { font: BROAD }); words(c, 'IT HURTS LESS IN HERE', w / 2, h * 0.73, w * 0.6, h * 0.13, '#f0c25a'); age(c, w, h, 1, 3); }],
  'a-garage': [3.6, 0.62, 125, (c, w, h) => { rect(c, 0, 0, w, h, '#2b5a8a'); rect(c, 0, 0, w, h * 0.1, '#f0c25a'); words(c, 'ARCH 4 REPAIRS', w / 2, h * 0.43, w * 0.86, h * 0.44, WHITE, { font: BROAD }); words(c, 'CARS. BLADES. ZIPS. FEELINGS EXTRA', w / 2, h * 0.82, w * 0.76, h * 0.13, '#f2d472'); age(c, w, h, 1.2, 4); }],
  'a-kicks': [4, 0.62, 125, (c, w, h) => { rect(c, 0, 0, w, h, '#f0ead8'); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) rect(c, i * 9 - (j % 2) * 4.5, h * 0.7 + j * 6.4, 8.4, 5.8, '#b4472f'); words(c, 'KICKS AND MORTAR', w * 0.5, h * 0.36, w * 0.9, h * 0.46, '#1c3f5a', { font: BROAD }); words(c, 'TRAINERS. STACKED WITH CARE', w * 0.6, h * 0.8, w * 0.62, h * 0.13, '#b4472f'); age(c, w, h, 0.8, 5); }],
  'a-one': [2.6, 0.5, 120, plate('#5a3a6a', [['CUSHION RESCUE', 0.4, 0.4, '#f2d472'], ['PLEASE DO NOT PLUMP', 0.8, 0.15, WHITE]])],
  'a-six': [2.6, 0.5, 120, plate('#24493a', [['HALF A PIANO LTD', 0.4, 0.38, '#e8dcc4'], ['THE OTHER HALF IS IN ARCH 9', 0.8, 0.14, GOLD]])],
  'a-nine': [2.6, 0.5, 120, plate('#8a3a2c', [['LOST PROPERTY', 0.4, 0.4, '#ffe9b8'], ['WE CANNOT FIND IT EITHER', 0.8, 0.15, WHITE]])],
  'a-ten': [2.6, 0.5, 120, plate('#e8dcc4', [['MANNEQUINS', 0.4, 0.42, '#1d2a4a'], ['ARMS SOLD SEPARATELY', 0.8, 0.16, RED]])],
  'a-studio': [2.4, 0.5, 125, plate('#15131d', [['STUDIO 2', 0.38, 0.42, '#ff6a9a'], ['THERE IS NO STUDIO 1', 0.8, 0.16, WHITE]])],
  hush: [0.7, 0.24, 180, (c, w, h) => { round(c, 0, 0, w, h, 3, '#3a0a0c'); words(c, 'RECORDING', w / 2, h / 2, w * 0.86, h * 0.46, '#ff7a5c'); }],
};

/** What the railway and the station have to say. */
export const RAIL_SIGNS = {
  camlock: [8.6, 1.42, 72, (c, w, h) => {
    rect(c, 0, 0, w, h, '#1f5a4c');
    for (const y of [0.04, 0.9]) rect(c, 0, h * y, w, h * 0.06, '#e9b13f');
    words(c, 'CAMLOCK', w / 2, h * 0.5, w * 0.78, h * 0.62, '#f6ecd0', { font: BROAD, widest: 1.7, line: 4, ink: '#0f3228', shade: 7, deep: '#c3472f' });
    // Two things the place is proud of, one on each side.
    pigeonHead(c, w * 0.065, h * 0.52, 0.62);
    at(c, w * 0.94, h * 0.52, 0, 0.62, () => { // a fox
      poly(c, [[-34, -34], [-10, -20], [12, -20], [36, -34], [30, 4], [2, 40], [-28, 4]], '#d9702c');
      poly(c, [[-26, 2], [-4, 8], [2, 40]], '#f4ead8');
      poly(c, [[28, 2], [8, 8], [2, 40]], '#f4ead8');
      for (const s of [-1, 1]) oval(c, 2 + s * 13, 0, 3.4, 4.6, INK);
      disc(c, 2, 35, 5, INK);
    });
    age(c, w, h, 1.6, 21);
  }],
  'st-name': [5.6, 0.62, 115, (c, w, h) => { rect(c, 0, 0, w, h, '#f1e8cf'); round(c, 4, 4, w - 8, h - 8, 2, null, 1.6, '#5a1a1c'); words(c, 'CAMLOCK STATION', w / 2, h * 0.5, w * 0.9, h * 0.5, '#5a1a1c', { font: BROAD }); }],
  'st-warm': [2.2, 0.42, 150, plate('#1f5a4c', [['WELCOME TO CAMLOCK', 0.34, 0.32, '#f6ecd0'], ['MIND THE GAP. AND THE PIGEONS. AND YOURSELF', 0.74, 0.16, '#f0c25a']])],
  'st-trains': [1.8, 0.56, 150, (c, w, h) => {
    rect(c, 0, 0, w, h, '#0f0f12');
    [['1 Nowhere Central', '2 min'], ['2 Far End', '9 min'], ['3 Leaf on the line', 'big one']].forEach(([a, b], i) => {
      words(c, a, 6, h * (0.2 + i * 0.3), w * 0.62, h * 0.17, '#ffb43a', { left: true });
      words(c, b, w * 0.86, h * (0.2 + i * 0.3), w * 0.22, h * 0.17, '#ffb43a');
    });
  }],
  'st-map': [1.9, 1.2, 150, map],
  'st-tix': [0.8, 1.5, 150, (c, w, h) => {
    solid(c, 0, 0, w, h, '#2f3a44', 0.3);
    rect(c, 0, 0, w, h * 0.13, '#e9b13f');
    words(c, 'TICKETS', w / 2, h * 0.065, w * 0.8, h * 0.06, INK);
    rect(c, w * 0.1, h * 0.2, w * 0.56, h * 0.26, '#bfe3ea');
    words(c, 'WHERE TO?', w * 0.38, h * 0.25, w * 0.44, h * 0.035, INK);
    ['ANYWHERE', 'ELSEWHERE', 'BACK HOME'].forEach((t, i) => { round(c, w * 0.14, h * (0.29 + i * 0.055), w * 0.48, h * 0.045, 2, ['#24508c', '#b8252a', '#2f7a4f'][i]); words(c, t, w * 0.38, h * (0.3125 + i * 0.055), w * 0.4, h * 0.024, WHITE); });
    round(c, w * 0.72, h * 0.22, w * 0.18, h * 0.05, 2, '#0f1216');
    for (let i = 0; i < 9; i++) round(c, w * (0.71 + (i % 3) * 0.07), h * (0.31 + Math.floor(i / 3) * 0.04), w * 0.055, h * 0.03, 1, '#b9bfc8');
    words(c, 'NO CHANGE GIVEN.', w / 2, h * 0.53, w * 0.8, h * 0.032, '#f2d472');
    words(c, 'NOTHING EVER CHANGES.', w / 2, h * 0.575, w * 0.8, h * 0.028, '#f2d472');
    round(c, w * 0.14, h * 0.66, w * 0.72, h * 0.15, 3, '#14181c');
    rect(c, w * 0.18, h * 0.69, w * 0.64, h * 0.02, '#4a545e');
    age(c, w, h, 0.8, 8);
  }],
  'st-arms': [0.75, 1.05, 165, paper('#24508c', (c, w, h) => {
    words(c, 'LOST AN ARM', w / 2, h * 0.12, w * 0.86, h * 0.09, WHITE, { font: BROAD });
    words(c, 'ON THE TRAIN?', w / 2, h * 0.24, w * 0.86, h * 0.08, WHITE, { font: BROAD });
    round(c, w * 0.16, h * 0.36, w * 0.68, h * 0.3, 5, '#f0c25a');
    at(c, w * 0.42, h * 0.5, -0.1, 1, () => { round(c, -22, -8, 36, 16, 6, RED); round(c, 12, -6, 20, 12, 5, '#a5714f'); for (let i = 0; i < 4; i++) round(c, 28, -7 + i * 3.6, 9, 3, 1.5, '#a5714f'); });
    lines(c, ['Ask at the window.', 'Describe the arm.'], w / 2, h * 0.77, w * 0.8, h * 0.055, h * 0.085, WHITE);
    words(c, 'Office hours: when it is not open', w / 2, h * 0.95, w * 0.8, h * 0.032, '#bcd0ff');
  })],
  'st-gate': [0.5, 0.3, 200, plate('#1f5a4c', [['TICKETS THAT WAY', 0.34, 0.24, WHITE], ['OR JUMP. EVERYBODY DOES', 0.72, 0.14, '#f0c25a']])],
  way: [1.5, 0.34, 150, plate('#24508c', [['WAY OUT, SUCH AS IT IS', 0.5, 0.42, WHITE, 0.8]])],
  clock: [0.9, 0.9, 150, (c, w, h) => {
    rect(c, 0, 0, w, h, '#f6efd8');
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; const [r0, r1] = [w * (i % 5 ? 0.43 : 0.38), w * 0.46]; stroke(c, [[w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0], [w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1]], i % 5 ? 0.7 : 2, INK); }
    ['12', '3', '6', '9'].forEach((t, i) => words(c, t, w / 2 + Math.sin((i * TAU) / 4) * w * 0.3, h / 2 - Math.cos((i * TAU) / 4) * h * 0.3, 16, 9, INK, { font: BROAD }));
    words(c, 'CAMLOCK', w / 2, h * 0.36, w * 0.28, 3.4, '#8a2a2c');
  }],
  // The bus
  blind: [1.7, 0.44, 150, (c, w, h) => { rect(c, 0, 0, w, h, '#0d0d10'); words(c, '24', w * 0.15, h / 2, w * 0.24, h * 0.7, '#ffc44a', { widest: 1.4 }); words(c, 'NOT IN SERVICE', w * 0.64, h / 2, w * 0.64, h * 0.42, '#ffc44a'); }],
  number: [0.44, 0.3, 160, (c, w, h) => { rect(c, 0, 0, w, h, '#0d0d10'); words(c, '24', w / 2, h / 2, w * 0.8, h * 0.72, '#ffc44a', { widest: 1.4 }); }],
  busad: [3.4, 0.62, 105, (c, w, h) => { rect(c, 0, 0, w, h, '#f0c25a'); trainer(c, w * 0.1, h * 0.46, 1, '#eef0f2', '#ff4f9a'); trainer(c, w * 0.9, h * 0.46, 1, '#1f1a30', '#38e0b0'); words(c, 'BUBBLES', w * 0.5, h * 0.36, w * 0.5, h * 0.4, '#7a1f4a', { font: BROAD }); words(c, 'TRAINERS THAT LEFT BEFORE THIS BUS DID', w * 0.5, h * 0.78, w * 0.56, h * 0.15, INK); age(c, w, h, 0.8, 6); }],
  // The kiosks
  kiosk: [0.94, 2.1, 105, (c, w, h) => {
    rect(c, 0, 0, w, h, '#131820');
    rect(c, 4, 30, w - 8, h - 96, fade(c, 0, 30, 0, h - 60, '#8a3f7a', '#e98a5a', '#f0c25a'));
    words(c, 'RING HOME', w / 2, 15, w * 0.8, 11, '#8ff0d0');
    words(c, 'BUBBLES', w / 2, 52, w * 0.8, 17, WHITE, { font: BROAD, line: 1.6, ink: '#5a1a4a' });
    trainer(c, w / 2, 96, 1.3, '#f4f1e8', '#38a08a');
    words(c, 'WALK AWAY', w / 2, 128, w * 0.7, 9, '#5a1a4a');
    round(c, w * 0.3, h - 58, w * 0.4, 44, 3, '#2a313c');
    for (let i = 0; i < 12; i++) round(c, w * 0.35 + (i % 3) * w * 0.105, h - 50 + Math.floor(i / 3) * 8, w * 0.08, 5.6, 1, '#9aa3ae');
  }],
  kiosk2: [0.94, 2.1, 105, (c, w, h) => {
    rect(c, 0, 0, w, h, '#131820');
    rect(c, 4, 30, w - 8, h - 96, fade(c, 0, 30, 0, h - 60, '#1f5a7a', '#58ab93'));
    words(c, 'RING HOME', w / 2, 15, w * 0.8, 11, '#8ff0d0');
    words(c, 'CAMLOCK', w / 2, 50, w * 0.8, 13, WHITE, { font: BROAD });
    lines(c, ['It is not as bad', 'as it looks.', 'It is worse.', 'Stay for dinner.'], w / 2, 78, w * 0.78, 6.6, 13, '#f4f1e8');
    round(c, w * 0.3, h - 58, w * 0.4, 44, 3, '#2a313c');
    for (let i = 0; i < 12; i++) round(c, w * 0.35 + (i % 3) * w * 0.105, h - 50 + Math.floor(i / 3) * 8, w * 0.08, 5.6, 1, '#9aa3ae');
  }],
};

/** The lines that lead away from here. Whoever follows one ends up back at Camlock. */
function map(c, w, h) {
  rect(c, 0, 0, w, h, '#f7f4ea');
  rect(c, 0, 0, w, h * 0.13, '#24508c');
  words(c, 'TRAINS FROM HERE, IN THEORY', w / 2, h * 0.066, w * 0.8, h * 0.06, WHITE);
  const lineOf = (color, pts, names) => {
    stroke(c, pts, 3.4, color);
    pts.forEach((p, i) => { disc(c, p[0], p[1], 2.6, '#ffffff', 1.2, INK); if (names[i]) words(c, names[i], p[0], p[1] - 6, 27, 2.7, INK); });
  };
  lineOf('#d8232a', [[14, 40], [44, 40], [72, 62], [104, 62], [134, 40], [176, 40]], ['Far End', 'Farther End', '', 'Mind Street', 'Elbow Park', '']);
  lineOf('#2f7a4f', [[20, 98], [52, 98], [72, 80], [72, 62], [96, 36], [150, 24]], ['Damp', 'Lower Damp', '', '', 'Bin Lane', 'Sky']);
  lineOf('#e98a3a', [[104, 62], [104, 88], [132, 104], [178, 104]], ['', 'Peckish', 'Very Peckish', 'Dinner']);
  words(c, 'Nowhere Central', 170, 48, 32, 2.9, INK);
  lineOf('#7a3f9a', [[134, 40], [134, 72], [168, 72]], ['', 'Late', 'Later']);
  disc(c, 72, 62, 5.4, '#ffffff', 2, INK);
  words(c, 'CAMLOCK', 49, 70, 32, 5, RED, { font: BROAD });
  words(c, 'you are here. sorry', 49, 76.4, 30, 2.6, INK);
  words(c, 'Upper Damp', 90, 82, 24, 2.7, INK);
}

/** Defines everything of this file in an atlas. */
export function defineSigns(a) {
  for (const [key, [tone, w, draw]] of Object.entries(FASCIA)) a.define(`sign-${key}`, w, 0.66, 112, board(tone, draw));
  for (const list of [PAPERS, RAIL_SIGNS]) for (const [key, [w, h, px, draw]] of Object.entries(list)) a.define(key, w, h, px, draw);
}

export { figure, inside, oval };
