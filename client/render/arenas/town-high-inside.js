// Camlock, what one sees inside the shops: windows full of goods for those that are shut to us (in-...), and the back walls
// of the six that are open to the street (back-...). Painted lit, because their lamps are on.
import { seeded, shade } from '../kit.js';
import { trainer } from './town-high-signs.js';
import { BROAD, INK, RED, TAU, WHITE, at, blob, disc, fade, figure, inside, lampOn, oval, poly, rect, round, shape, solid, stroke, words } from './town-high-brush.js';

const CLOTH = ['#a3204a', '#d9892a', '#1f6a5c', '#5a2a7a', '#c9b03c', '#234a8a', '#b83a2c', '#2f8a9a'];
const SKINS = ['#e2ba9e', '#7a4d35', '#a5714f', '#553626', '#c99d7c', '#4a2e20'];

/** A room behind glass: wall, strip lights, the goods, and the evening in the pane. */
const room = (wall, draw, { floor = '#4a3a2c', light = 'rgba(255,248,226,0.6)', sheen = true } = {}) => (c, w, h) => {
  rect(c, 0, 0, w, h, wall);
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, light, 'rgba(160,110,60,0.04)', 'rgba(40,24,12,0.5)'));
  rect(c, 0, h * 0.9, w, h * 0.1, floor);
  for (const x of [0.22, 0.72]) rect(c, w * x - 30, 2, 60, 4, '#fffdf2');
  draw(c, w, h);
  if (!sheen) return;
  poly(c, [[w * 0.1, h], [w * 0.2, h], [w * 0.42, 0], [w * 0.32, 0]], 'rgba(220,234,255,0.09)');
  poly(c, [[w * 0.62, h], [w * 0.66, h], [w * 0.88, 0], [w * 0.84, 0]], 'rgba(220,234,255,0.08)');
};

/** A shelf board with things on it: thing(x, i) draws one that stands on y. */
function shelf(c, x, y, w, step, thing, wood = '#8a6a42') {
  const n = Math.max(1, Math.floor(w / step));
  for (let i = 0; i < n; i++) thing(x + (w / n) * (i + 0.5), y, i);
  rect(c, x, y, w, 3, wood);
  rect(c, x, y + 3, w, 5, 'rgba(0,0,0,0.28)');
}

function sleeve(c, x, y, s, i) {
  const tones = ['#e2533f', '#2c6d84', '#f0c25a', '#5a3a8a', '#e8dcc4', '#2f7a5a', '#1f1a30', '#d6447f', '#e98a3a'];
  rect(c, x, y, s, s, tones[(i * 4) % 9]);
  const t = tones[(i * 7 + 2) % 9];
  if (i % 5 === 0) disc(c, x + s / 2, y + s / 2, s * 0.32, t);
  else if (i % 5 === 1) poly(c, [[x, y + s], [x + s, y], [x + s, y + s]], t);
  else if (i % 5 === 2) for (let k = 0; k < 3; k++) rect(c, x, y + s * (0.2 + k * 0.26), s, s * 0.12, t);
  else if (i % 5 === 3) { oval(c, x + s / 2, y + s * 0.4, s * 0.18, s * 0.22, SKINS[i % 6]); round(c, x + s * 0.2, y + s * 0.62, s * 0.6, s * 0.4, 3, t); } else for (let k = 0; k < 4; k++) disc(c, x + s * (0.3 + (k % 2) * 0.4), y + s * (0.3 + (k >> 1) * 0.4), s * 0.13, t);
  rect(c, x, y, s, s, null, 0.7, 'rgba(0,0,0,0.4)');
}

function chickenLeg(c, x, y, k, turn = 0) {
  at(c, x, y, turn, k, () => {
    stroke(c, [[0, 0], [12, 5]], 3, '#f2e6c8');
    disc(c, 13, 4, 2.4, '#f2e6c8');
    disc(c, 12, 7, 2.2, '#f2e6c8');
    blob(c, [[-13, -3], [-6, -10], [3, -5], [4, 4], [-6, 8], [-14, 4]], '#c0742a');
    oval(c, -6, -4, 4, 2, '#e0a04c', 0, INK, -0.5);
  });
}

function box(c, x, y, w, h, i) {
  solid(c, x, y, w, h, ['#b98a52', '#a87a45', '#c39a63', '#9a6c3a'][i % 4], 0.3);
  rect(c, x + w * 0.42, y, w * 0.14, h, 'rgba(236,220,180,0.55)');
  if (i % 3 === 0) rect(c, x + w * 0.08, y + h * 0.2, w * 0.28, h * 0.32, WHITE);
  if (i % 4 === 1) words(c, 'THIS WAY UP', x + w * 0.5, y + h * 0.75, w * 0.8, h * 0.13, RED);
  if (i % 5 === 2) words(c, 'FRAGILE', x + w * 0.5, y + h * 0.3, w * 0.8, h * 0.2, RED);
}

function menu(c, x, y, w, h, tone, rows, ink = WHITE) {
  rect(c, x, y, w, h, tone);
  rect(c, x, y, w, h, null, 1.2, '#1a1412');
  rows.forEach(([a, b], i) => {
    const step = h / (rows.length + 0.3);
    words(c, a, x + 4, y + step * (i + 0.65), w * 0.66, step * 0.46, ink, { left: true });
    if (b) words(c, b, x + w - 11, y + step * (i + 0.65), 16, step * 0.46, '#ffd95c');
  });
}

/** A head in a wig, or only its stand. */
function wig(c, x, y, i) {
  oval(c, x, y - 13, 7, 9, ['#c99d7c', '#6a4530', '#a5714f'][i % 3]);
  rect(c, x - 3, y - 6, 6, 6, '#3a3030');
  const tone = ['#1c1512', '#7a2f1f', '#d9a441', '#d6447f', '#2c2220', '#8a5a3a', '#5a3a8a'][(i * 3) % 7];
  if (i % 3 === 0) { shape(c, tone, () => { c.arc(x, y - 17, 12, Math.PI * 0.9, TAU * 1.05); c.closePath(); }); } else if (i % 3 === 1) { shape(c, tone, () => { c.moveTo(x - 9, y); c.quadraticCurveTo(x - 15, y - 28, x, y - 26); c.quadraticCurveTo(x + 15, y - 28, x + 9, y); c.lineTo(x + 5, y); c.quadraticCurveTo(x + 8, y - 19, x, y - 19); c.quadraticCurveTo(x - 8, y - 19, x - 5, y); c.closePath(); }); } else { for (let k = 0; k < 7; k++) disc(c, x + Math.cos(Math.PI + (k * Math.PI) / 6) * 8, y - 16 + Math.sin(Math.PI + (k * Math.PI) / 6) * 8, 4.6, tone); }
}

/** A dummy in a sari, its border in gold. */
function sari(c, x, y, k, tone) {
  at(c, x, y, 0, k, () => {
    disc(c, 0, -128, 8, '#c9a583');
    shape(c, tone, () => {
      c.moveTo(-14, -114);
      c.quadraticCurveTo(-10, -78, -28, 0);
      c.lineTo(28, 0);
      c.quadraticCurveTo(12, -78, 14, -114);
      c.closePath();
    });
    rect(c, -28, -114, 56, 114, fade(c, -28, 0, 28, 0, 'rgba(0,0,0,0.25)', 'rgba(255,255,255,0.1)', 'rgba(0,0,0,0.3)'));
    shape(c, null, () => { c.moveTo(12, -114); c.quadraticCurveTo(-6, -82, -18, -4); }, 5, '#f0c96a');
    rect(c, -28, -7, 56, 6, '#f0c96a');
  });
}

/** Trays of mithai: laddoos piled up, squares and spirals. */
function sweets(c, x, y, i) {
  const tone = ['#e58a1f', '#f2e2b8', '#7fa04a', '#d9684a', '#e9b93a', '#f0cfd0'][i % 6];
  rect(c, x - 17, y - 4, 34, 4, '#c9b27a');
  if (i % 3 === 2) for (let k = 0; k < 8; k++) solid(c, x - 15 + (k % 4) * 7.6, y - 10 - (k >> 2) * 6, 7, 5.4, tone, 0.3);
  else for (let k = 0; k < 9; k++) {
    const row = k < 4 ? 0 : k < 7 ? 1 : 2;
    const dx = (k < 4 ? k : k < 7 ? k - 3.5 : k - 6) * 7.4;
    disc(c, x - 11 + dx, y - 8 - row * 5.6, 4.1, tone);
    disc(c, x - 12 + dx, y - 9.4 - row * 5.6, 1.2, 'rgba(255,255,240,0.55)');
  }
}

/** A puffer jacket on its hanger, seen from the front. */
function puffer(c, x, y, k, tone) {
  at(c, x, y, 0, k, () => {
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) round(c, s * (24 - i * 0.5) - 8, i * 11 + 2, 16, 12, 5, shade(tone, 0.72 + (i % 2) * 0.08));
    for (let i = 0; i < 5; i++) round(c, -20, i * 11, 40, 12.5, 6, i % 2 ? shade(tone, 0.9) : tone);
    for (let i = 0; i < 5; i++) rect(c, -18, i * 11 + 2.4, 36, 2, 'rgba(255,255,255,0.22)');
    rect(c, -0.8, 0, 1.6, 55, INK);
    round(c, -11, -8, 22, 10, 5, shade(tone, 0.8));
  });
}

function clipper(c, x, y, k = 1) {
  round(c, x - 3 * k, y - 16 * k, 6 * k, 16 * k, 2, '#2a2c33');
  rect(c, x - 3.4 * k, y - 19 * k, 6.8 * k, 3.4 * k, '#c9ccd2');
}

/** Hand tools on a board, by number. All of them can also be bought, which is the point of the shop. */
function tool(c, x, y, i) {
  const [ash, iron] = ['#b07a44', '#aab0b8'];
  at(c, x, y, [0.06, -0.05, 0.03, 0][i % 4], 1, () => {
    switch (i % 9) {
      case 0: rect(c, -1.6, -26, 3.4, 52, ash); poly(c, [[-14, -30], [-2, -26], [3, -26], [3, -14], [-2, -14], [-15, -8]], RED); poly(c, [[-14, -30], [-18, -29], [-19, -9], [-15, -8]], iron); break; // fire axe
      case 1: rect(c, -1.6, -18, 3.4, 40, ash); round(c, -10, -26, 20, 9, 2, iron); break; // hammer
      case 2: poly(c, [[-5, 26], [5, 26], [12, -26], [2, -26]], iron); for (let k = 0; k < 12; k++) poly(c, [[-5 + k * 0.6, 26 - k * 4.3], [-8 + k * 0.6, 24 - k * 4.3], [-4.4 + k * 0.6, 22 - k * 4.3]], iron); round(c, -9, 24, 20, 12, 4, '#d9702c'); break; // saw
      case 3: rect(c, -2.4, -4, 4.8, 28, '#2a2c33'); round(c, -8, -26, 16, 24, 5, '#8f969f'); disc(c, 0, -24, 5.6, '#3a3e46'); break; // spanner
      case 4: rect(c, -1.4, -28, 2.8, 40, ash); poly(c, [[-8, 10], [8, 10], [6, 30], [0, 34], [-6, 30]], iron); round(c, -6, -34, 12, 7, 3, ash); break; // spade
      case 5: poly(c, [[-3, 26], [3, 26], [4.6, -10], [2, -30], [-2, -30], [-4.6, -10]], '#c9a26a'); rect(c, -3, 12, 6, 15, '#2a5a8a'); break; // bat
      case 6: for (const s of [-1, 1]) { poly(c, [[s * 1, -4], [s * 5, -28], [s * 9, -26], [s * 5, -2]], iron); stroke(c, [[s * 2, -2], [s * 8, 24]], 4, '#2f7a4f'); } disc(c, 0, -3, 2.6, '#4a4e56'); break; // shears
      case 7: shape(c, '#3a4a7a', () => { c.moveTo(0, -28); c.lineTo(7, 14); c.lineTo(-7, 14); c.closePath(); }); stroke(c, [[0, 12], [0, 26], [4, 30], [8, 26]], 2.4, ash); break; // brolly
      default: round(c, -10, -22, 20, 26, 4, '#f0a23a'); disc(c, 0, 12, 13, '#9aa1aa'); disc(c, 0, 12, 4, '#3a3e46'); round(c, -4, -32, 8, 12, 3, '#2a2c33'); // disc cutter
    }
  });
}

// ------------------------------------------------------------------------------------------------

const WINDOWS_OF = {
  vinyl: [3.4, 1.9, 92, room('#6a4a8a', (c, w, h) => {
    for (let j = 0; j < 3; j++) shelf(c, 6, 40 + j * 36, w - 12, 33, (x, y, i) => sleeve(c, x - 14, y - 29, 28, i * 3 + j * 11), '#4a3324');
    figure(c, w * 0.7, 62, 1.25, '#2f8a9a', '#7a4d35');
    shape(c, null, () => c.arc(w * 0.7, 68, 15.5, Math.PI, TAU), 3, INK);
    for (const s of [-1, 1]) round(c, w * 0.7 + s * 15.5 - 3.5, 63, 7, 11, 3, RED);
    for (let i = 0; i < 4; i++) {
      solid(c, 6 + i * 83, 146, 80, 30, '#7a5634', 0.5);
      for (let k = 0; k < 15; k++) rect(c, 10 + i * 83 + k * 5, 132 + (k % 3), 4, 18, ['#e2533f', '#f0c25a', '#2c6d84', '#e8dcc4', '#5a3a8a'][(k + i) % 5]);
      rect(c, 6 + i * 83, 148, 80, 28, '#6a4a2c');
      words(c, ['ROCK', 'DUB', 'SAD', 'SADDER'][i], 46 + i * 83, 162, 50, 10, '#f0c25a');
    }
  })],
  chicken: [3.2, 1.9, 92, room('#c9422f', (c, w, h) => {
    for (let j = 0; j < 8; j++) for (let i = 0; i < 17; i++) rect(c, i * 20 - (j % 2) * 10 + 0.7, 54 + j * 9, 18.6, 7.8, '#e8dcc4');
    menu(c, 4, 9, 102, 42, '#7a1218', [['THE CO-PILOT', '3.50'], ['LONG HAUL BUCKET', '9.99'], ['CHIPS, WINGS', '2.80']]);
    menu(c, 110, 9, 102, 42, '#1f3f6a', [['JET LEG', '4.20'], ['TURBULENCE (HOT)', '4.40'], ['BLACK BOX', '?']]);
    rect(c, 216, 9, 100, 42, '#f0c25a');
    chickenLeg(c, 246, 30, 1.5, -0.3);
    chickenLeg(c, 284, 32, 1.5, 0.2);
    figure(c, 228, 62, 1.2, '#f4f1e8', '#a5714f', '#c3272c');
    // The hot cabinet.
    solid(c, 14, 100, 178, 70, '#a9adb1', 0.4);
    rect(c, 20, 106, 166, 44, fade(c, 0, 106, 0, 150, '#ffd48a', '#c96a1f'));
    for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) chickenLeg(c, 32 + i * 20, 124 + j * 20, 0.86, (i % 3) * 0.3 - 0.2);
    solid(c, 0, 160, w, 14, '#8f969f', 0.4);
  })],
  chippy: [3.6, 1.9, 92, room('#e8efe8', (c, w, h) => {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 24; i++) rect(c, i * 15 + 0.6, 44 + j * 15, 13.8, 13.8, (i + j) % 9 === 0 ? '#8fc3cc' : '#f7f7f0');
    menu(c, 6, 8, 110, 46, '#17607e', [['COD', '8.50'], ['COD, BUT BIGGER', '9.90'], ['A FISH', '6.00']]);
    menu(c, 122, 8, 110, 46, '#17607e', [['CHIPS', '3.20'], ['SCRAPS', 'FREE'], ['GRAVY, IF YOU MUST', '1.10']]);
    menu(c, 238, 8, 116, 46, '#b8252a', [['MUSHY PEAS', '1.20'], ['MUSHY THINGS', '1.20'], ['PICKLED EGG', 'DARE']]);
    figure(c, 96, 66, 1.2, '#dfe8ea', '#e2ba9e', '#f4f1e8');
    figure(c, 268, 66, 1.2, '#dfe8ea', '#553626', '#f4f1e8');
    solid(c, 0, 112, w, 60, '#b9bfc6', 0.6);
    for (let i = 0; i < 5; i++) { rect(c, 10 + i * 70, 118, 60, 20, fade(c, 0, 118, 0, 138, '#ffd98a', '#d98a2c')); for (let k = 0; k < 9; k++) at(c, 16 + i * 70 + k * 6, 130, (k % 3) - 1, 1, () => rect(c, -1.4, -6, 2.8, 13, k % 2 ? '#f0c25a' : '#e0a53c')); }
    for (const x of [148, 164, 180]) { round(c, x - 6, 92, 12, 20, 3, 'rgba(190,210,150,0.85)'); disc(c, x - 2, 106, 3.4, '#efe6cc'); disc(c, x + 3, 101, 3.4, '#efe6cc'); }
  })],
  hair: [3.2, 1.9, 92, room('#e8a5a0', (c, w, h) => {
    shelf(c, 4, 50, 200, 34, (x, y, i) => wig(c, x, y, i), '#f4ead8');
    shelf(c, 4, 94, 200, 34, (x, y, i) => wig(c, x, y, i + 4), '#f4ead8');
    // Packs of braiding hair in every colour there is.
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const t = ['#1c1512', '#7a2f1f', '#d9a441', '#2c2220', '#d6447f', '#5a3a8a', '#8a5a3a', '#2f8a9a', '#e8dcc4'][(i * 2 + j * 5) % 9]; round(c, 212 + i * 11.6, 14 + j * 46, 10, 40, 1.5, t); rect(c, 212 + i * 11.6, 14 + j * 46, 10, 9, '#fff4e4'); }
    shelf(c, 4, 138, 312, 13, (x, y, i) => { round(c, x - 4, y - 18 - (i % 3) * 4, 8, 18 + (i % 3) * 4, 2, ['#f0c25a', '#2f7a5a', '#d6447f', '#5a3a8a', '#f4f1e8'][i % 5]); rect(c, x - 2, y - 22 - (i % 3) * 4, 4, 4, INK); }, '#f4ead8');
    figure(c, 262, 108, 1.1, '#5a3a8a', '#553626', '#1c1512');
    figure(c, 296, 116, 1, '#e2b13a', '#7a4d35', '#7a2f1f');
  })],
  parcels: [2.5, 1.9, 92, room('#d9c7a4', (c, w, h) => {
    const rnd = seeded(8);
    for (let j = 0; j < 4; j++) shelf(c, 3, 40 + j * 38, w - 6, 40, (x, y, i) => { const [bw, bh] = [24 + rnd() * 14, 18 + rnd() * 14]; box(c, x - bw / 2, y - bh, bw, bh, i * 3 + j * 5); }, '#5d6167');
    figure(c, w * 0.52, 84, 1.15, '#c3272c', '#c99d7c', '#3a2a1e');
    rect(c, 12, 8, 92, 15, '#f2d472');
    words(c, 'WE HAVE YOUR PARCEL', 58, 15.6, 84, 7, INK);
    rect(c, 128, 8, 110, 15, '#f2d472');
    words(c, 'WE JUST CANNOT SEE IT', 183, 15.6, 100, 7, INK);
  })],
  phones: [2.7, 1.9, 92, room('#2c2a3a', (c, w, h) => {
    const hues = ['#ff4f9a', '#38e0b0', '#f0c25a', '#5a8ae0', '#e2533f', '#b48ae8', '#f4f1e8', '#58c0d8'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) { const x = 10 + i * 12.2; const y = 14 + j * 25; round(c, x, y, 9.6, 20, 2, hues[(i * 3 + j * 5) % 8]); disc(c, x + 2.6, y + 3, 1.4, INK); if ((i + j) % 4 === 0) disc(c, x + 5, y + 12, 2.6, 'rgba(255,255,255,0.7)'); }
    // The bench: a lamp, a patient man and a screen in pieces.
    lampOn(c, 222, 78, 60, 0.6);
    figure(c, 224, 66, 1.25, '#3a5f78', '#a5714f');
    stroke(c, [[252, 128], [256, 92], [240, 78]], 3, '#8f969f');
    poly(c, [[232, 70], [250, 78], [240, 88], [226, 82]], '#d6447f');
    solid(c, 0, 126, w, 46, '#4a4658', 0.5);
    for (let i = 0; i < 9; i++) { round(c, 8 + i * 29, 132, 22, 32, 3, '#0f1016'); rect(c, 10 + i * 29, 135, 18, 25, ['#58c0d8', '#ff9dc2', '#8ff0d0', '#f0c25a'][i % 4]); if (i % 3 === 1) { stroke(c, [[12 + i * 29, 138], [20 + i * 29, 147], [16 + i * 29, 158]], 0.8, WHITE); stroke(c, [[20 + i * 29, 147], [28 + i * 29, 143]], 0.8, WHITE); } }
  }, { light: 'rgba(150,190,255,0.3)' })],
  saris: [3.6, 1.9, 92, room('#e9dcc0', (c, w, h) => {
    for (let i = 0; i < 29; i++) solid(c, 4 + i * 12.2, 14, 11, 56, CLOTH[(i * 5) % 8], 0.5);
    rect(c, 0, 70, w, 3, '#6a4a2c');
    [[46, 0], [122, 2], [240, 5], [314, 3]].forEach(([x, k]) => sari(c, x, 184, 0.8, CLOTH[k]));
    figure(c, 182, 84, 1.2, '#c2562f', '#a5714f');
  })],
  mithai: [3.4, 1.9, 92, room('#ecd2a0', (c, w, h) => {
    for (let j = 0; j < 2; j++) shelf(c, 2, 40 + j * 32, w - 4, 26, (x, y, i) => { round(c, x - 11, y - 25, 22, 25, 1.5, ['#b5432f', '#d9a441', '#3f7a5a', '#8a2f5c'][(i + j * 2) % 4]); disc(c, x, y - 13, 5, 'rgba(255,240,200,0.65)'); });
    figure(c, 86, 74, 1.15, '#c2562f', '#a5714f');
    figure(c, 236, 72, 1.2, '#2f5f5a', '#7a4d35');
    solid(c, 0, 128, w, 50, '#f4ead8', 0.2);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) sweets(c, 20 + i * 37.5, 150 + j * 25, i * 2 + j);
    rect(c, 0, 176, w, 14, '#8a2f5c');
  })],
  basko: [4, 1.9, 92, room('#f0ead8', (c, w, h) => {
    for (let j = 0; j < 3; j++) shelf(c, 6, 44 + j * 30, 236, 10, (x, y, i) => { const t = ['#c3272c', '#2f7a4f', '#24508c', '#f0c25a', '#e98a3a', '#7a3f9a', '#f4f1e8'][((i >> 1) + j * 3) % 7]; if (j === 1) { round(c, x - 4, y - 17, 8, 17, 1, t); rect(c, x - 4, y - 12, 8, 5, 'rgba(255,255,255,0.6)'); } else { round(c, x - 4.4, y - 21 + (i % 3), 8.8, 21 - (i % 3), 0.8, t); rect(c, x - 3, y - 15, 6, 4, 'rgba(255,255,255,0.5)'); } }, '#b9bfc6');
    // Fruit, piled up by somebody proud of it.
    for (let i = 0; i < 6; i++) { solid(c, 6 + i * 40, 142, 37, 26, '#7a5634', 0.4); for (let k = 0; k < 12; k++) disc(c, 11 + i * 40 + (k % 6) * 5.4, 142 - (k > 5 ? 4 : 0), 3.6, ['#c3272c', '#e98a2c', '#7fa04a', '#f0c25a', '#8a3a5c', '#b8d06a'][i]); }
    // The tills, and the queue.
    figure(c, 300, 74, 1.2, '#e2621c', '#a5714f');
    figure(c, 348, 78, 1.15, '#3a4a6a', '#553626', '#7a2f1f');
    figure(c, 378, 80, 1.1, '#5a5a62', '#e2ba9e', '#c9c4ba');
    solid(c, 262, 128, 138, 44, '#8f969f', 0.5);
    rect(c, 262, 124, 138, 6, '#2a2c33');
    for (const [x, t] of [[272, '#7fa04a'], [286, '#f0c25a'], [330, '#c3272c'], [362, '#e98a2c']]) round(c, x, 114, 10, 10, 2, t);
    for (const [x, t] of [[70, '2 FOR THE PRICE OF 3'], [196, 'REDUCED TO TEARS']]) { rect(c, x - 44, 8, 88, 15, '#f2d21e'); words(c, t, x, 15.6, 80, 7.4, RED); }
  })],
};

const BACKS = {
  doner: [4.8, 2.36, 80, room('#e9e2d2', (c, w, h) => {
    for (let j = 0; j < 16; j++) for (let i = 0; i < 25; i++) rect(c, i * 20 - (j % 2) * 10 + 0.6, 70 + j * 10, 18.8, 8.8, '#f4eee0');
    rect(c, 0, 96, w, 10, '#24508c');
    menu(c, 8, 12, 146, 58, '#2a2622', [['LARGE DONER', '7.50'], ['SMALL DONER (LARGE)', '6.50'], ['THE WHOLE LEG', '18.00'], ['ARM, NOT YOURS', '9.00']]);
    menu(c, 160, 12, 146, 58, '#7a1218', [['CHICKEN WRAP', '6.00'], ['LAMB SHISH', '8.20'], ['BURGER, PROBABLY', '4.50'], ['FALAFEL', '5.50']]);
    menu(c, 312, 12, 160, 58, '#2a2622', [['CHIPS', '2.50'], ['CHILLI SAUCE', 'FREE'], ['REGRET', 'FREE'], ['MILK, FOR AFTER', '1.00']]);
    // The fridge, and a shelf of sauce.
    solid(c, 372, 90, 92, 134, '#39434f', 0.3);
    rect(c, 378, 96, 80, 122, '#cfe3ea');
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) round(c, 381 + i * 8.6, 104 + j * 29, 7, 18, 1.4, ['#e98a3a', '#d6447f', '#2f8a9a', '#7fa04a'][(j + (i >> 1)) % 4]);
    shelf(c, 14, 150, 130, 13, (x, y, i) => { round(c, x - 4, y - 24, 8, 24, 2.4, i % 2 ? '#b8252a' : '#e8e4d8'); poly(c, [[x - 1.6, y - 24], [x + 1.6, y - 24], [x, y - 31]], i % 2 ? '#7a1218' : '#b9b4a6'); }, '#8f969f');
    lampOn(c, 250, 130, 90, 0.5, '255,150,60');
    solid(c, 0, 196, w, 40, '#a9adb1', 0.5);
  }, { sheen: false })],
  cafe: [4.8, 2.36, 80, room('#4f9cc0', (c, w, h) => {
    rect(c, 0, 128, w, 108, '#f0e4c8');
    rect(c, 0, 124, w, 5, '#1f5a7a');
    // Home, as remembered: a white town by a blue sea.
    solid(c, 14, 18, 150, 88, '#6a4a2c', 0.2);
    inside(c, 20, 24, 138, 76, (pw, ph) => {
      rect(c, 0, 0, pw, ph, fade(c, 0, 0, 0, ph, '#f6c27a', '#f8dcae', '#58b0c8', '#2f86a6'));
      disc(c, 104, 32, 8, '#fff0c0');
      for (let i = 0; i < 9; i++) rect(c, i * 9, 30 - (i % 3) * 5, 9.4, 20 + (i % 3) * 5, i % 2 ? '#fffaf0' : '#efe4d0');
      for (let i = 0; i < 9; i++) rect(c, i * 9 + 3, 38 - (i % 3) * 3, 2.6, 4, '#7a9ab0');
      poly(c, [[88, 54], [122, 54], [116, 60], [94, 60]], '#7a4a2c');
      poly(c, [[104, 52], [104, 26], [122, 52]], '#fffaf0');
      poly(c, [[0, ph], [0, 62], [60, 68], [pw, ph]], '#e9d3a0');
    });
    menu(c, 176, 16, 128, 92, '#1f3a4a', [['BARIIS AND HILIB', '8.00'], ['SUQAAR', '7.50'], ['SAMBUUS', '1.00'], ['CANJEERO', '3.00'], ['SHAAH', '1.50'], ['SECONDS', 'OF COURSE']]);
    shelf(c, 318, 60, 150, 21, (x, y, i) => { round(c, x - 7, y - 30, 14, 30, 4, ['#c3472f', '#f0c25a', '#2f7a5a', '#d6447f', '#e8dcc4'][i % 5]); round(c, x - 5, y - 37, 10, 8, 2, '#b9bfc6'); oval(c, x, y - 15, 4, 5, 'rgba(255,255,255,0.4)'); }, '#6a4a2c'); // flasks of spiced tea
    shelf(c, 318, 108, 150, 15, (x, y, i) => { round(c, x - 6, y - 20, 12, 20, 2, 'rgba(240,226,190,0.9)'); rect(c, x - 5, y - 13, 10, 12, ['#c98a3c', '#8a5a2c', '#b8252a', '#7fa04a'][i % 4]); rect(c, x - 6, y - 23, 12, 4, '#5a3a22'); }, '#6a4a2c');
    for (let i = 0; i < 24; i++) poly(c, [[i * 20, 129], [i * 20 + 10, 140], [i * 20 + 20, 129]], i % 2 ? '#c3472f' : '#2f86a6');
    solid(c, 20, 176, 200, 60, '#b9bfc6', 0.5);
    for (const x of [60, 120, 180]) { oval(c, x, 176, 24, 6, '#3a3e46'); solid(c, x - 24, 154, 48, 22, '#c9ccd2', 0.4); rect(c, x - 30, 158, 60, 3, '#3a3e46'); }
  }, { sheen: false })],
  tools: [5.2, 2.36, 80, room('#c49a62', (c, w, h) => {
    for (let j = 0; j < 14; j++) for (let i = 0; i < 40; i++) disc(c, 7 + i * 13, 16 + j * 13, 0.9, 'rgba(60,34,14,0.55)');
    for (let j = 0; j < 2; j++) for (let i = 0; i < 13; i++) tool(c, 26 + i * 39, 52 + j * 76, i * 2 + j * 5);
    for (let i = 0; i < 13; i++) { rect(c, 12 + i * 39, 90, 28, 7, WHITE); words(c, ['4.99', '12.50', '8.00', '19.99', '6.50'][(i * 2) % 5], 26 + i * 39, 93.6, 20, 4, RED); }
    shelf(c, 6, 196, w - 12, 24, (x, y, i) => { round(c, x - 9, y - 19, 18, 19, 1.5, ['#c3272c', '#24508c', '#f0c25a', '#3f7a5a', '#e8dcc4'][i % 5]); rect(c, x - 9, y - 13, 18, 6, 'rgba(255,255,255,0.6)'); rect(c, x - 9.6, y - 21, 19.2, 3, '#b9bfc6'); }, '#6a4a2c');
  }, { sheen: false })],
  norf: [4.8, 2.36, 80, room('#39424c', (c, w, h) => {
    [0.3, 0.46, 0.62].forEach((k, i) => rect(c, w * 0.5 + 62 + i * 15, 62 - k * 62, 10, k * 62, '#7fc4ae'));
    words(c, 'NORF', w * 0.5 - 14, 42, 130, 36, '#e4f4ee', { font: BROAD, widest: 1.4 });
    for (const [x0, n] of [[16, 5], [252, 5]]) { rect(c, x0, 84, 212, 3, '#b9bfc6'); for (let i = 0; i < n; i++) { stroke(c, [[x0 + 24 + i * 42, 84], [x0 + 24 + i * 42, 92]], 1.4, '#b9bfc6'); puffer(c, x0 + 24 + i * 42, 100, 0.98, ['#d8232a', '#e98a2c', '#2f86a6', '#2c2f38', '#58ab93', '#e8dcc4', '#5a3a8a', '#f0c25a', '#8a2a4c', '#3f7a4f'][(i + (x0 > 100 ? 5 : 0)) % 10]); } }
    shelf(c, 16, 212, w - 32, 31, (x, y, i) => { round(c, x - 13, y - 10, 26, 10, 3, ['#2c2f38', '#58ab93', '#d8232a', '#e8dcc4'][i % 4]); round(c, x - 13, y - 20, 26, 10, 3, ['#e8dcc4', '#2f86a6', '#2c2f38'][i % 3]); }, '#8f969f');
  }, { sheen: false, light: 'rgba(214,236,250,0.5)' })],
  barber: [3.9, 2.36, 90, room('#3b5a6a', (c, w, h) => {
    rect(c, 0, 150, w, 86, '#e8e2d2');
    for (let i = 0; i < 20; i++) rect(c, i * 20, 150, 10, 86, '#d6cfbd');
    for (const x of [72, 195, 318]) {
      round(c, x - 47, 24, 94, 112, 8, '#c9a45a');
      rect(c, x - 40, 31, 80, 98, fade(c, x - 40, 31, x + 40, 129, '#a9c4d0', '#dfeaee', '#8fa9b6'));
      poly(c, [[x - 40, 110], [x - 6, 31], [x + 12, 31], [x - 34, 129], [x - 40, 129]], 'rgba(255,255,255,0.4)');
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { disc(c, x + s * 43.5, 38 + i * 17, 3.4, '#fff4d0'); lampOn(c, x + s * 43.5, 38 + i * 17, 9, 0.5); }
      solid(c, x - 50, 142, 100, 6, '#6a4a2c', 0.3);
      for (let i = 0; i < 5; i++) round(c, x - 42 + i * 11, 126 - (i % 2) * 5, 7, 16 + (i % 2) * 5, 2, ['#2f7a5a', '#d8232a', '#f0c25a', '#24508c', '#f4f1e8'][i]);
      clipper(c, x + 22, 142);
      clipper(c, x + 34, 142);
    }
    for (const [x, t] of [[134, 0], [256, 1]]) { rect(c, x - 12, 40, 24, 34, WHITE); oval(c, x, 60, 7, 9, SKINS[t * 3 + 1]); rect(c, x - 7.6, 48, 15, 6 + t * 3, INK); words(c, t ? 'No 2' : 'No 1', x, 79, 20, 5, '#f0c25a'); }
  }, { sheen: false })],
  quid: [5.2, 2.36, 80, room('#5a4a6a', (c, w, h) => {
    shelf(c, 6, 72, 210, 70, (x, y, i) => { round(c, x - 31, y - 46, 62, 44, 3, '#17181c'); rect(c, x - 28, y - 43, 56, 36, [fade(c, 0, y - 43, 0, y - 7, '#8fc4e8', '#4f9a5c'), fade(c, 0, y - 43, 0, y - 7, '#f0a23a', '#8a2a5c'), '#2f5fa0'][i]); if (i === 2) words(c, 'NO SIGNAL', x, y - 25, 44, 7, WHITE); }, '#4a3324');
    for (let i = 0; i < 4; i++) at(c, 246 + i * 34, 18, 0.05 * (i % 2 ? 1 : -1), 1, () => { rect(c, -2, 0, 4, 44, '#4a2c1a'); rect(c, -4, -6, 8, 8, '#2a1a10'); blob(c, [[-13, 44], [0, 40], [13, 44], [11, 56], [16, 70], [0, 80], [-16, 70], [-11, 56]], ['#c3472f', '#d9a441', '#2c6d84', '#2a2c33'][i]); disc(c, 0, 58, 4, '#17120f'); for (let k = -1; k < 2; k++) stroke(c, [[k, 0], [k, 66]], 0.3, '#e8e4d8'); }); // guitars
    shelf(c, 388, 46, 126, 25, (x, y, i) => { disc(c, x, y - 12, 11, ['#d9b25a', '#b9bfc6', '#7a5634', '#f4f1e8', '#d9b25a'][i % 5]); disc(c, x, y - 12, 8.6, '#fbf6e6'); stroke(c, [[x, y - 12], [x + 4, y - 15]], 1, INK); stroke(c, [[x, y - 12], [x - 1, y - 18]], 1, INK); }, '#4a3324'); // clocks, none of them right
    shelf(c, 388, 96, 126, 31, (x, y, i) => trainer(c, x, y - 9, 0.48, ['#f4f1e8', '#d8232a', '#2c2f38', '#f0c25a'][i % 4], ['#58ab93', '#f4f1e8', '#d6447f', '#24508c'][i % 4]), '#4a3324');
    shelf(c, 6, 128, 210, 30, (x, y, i) => { if (i % 3 === 0) { round(c, x - 12, y - 24, 24, 24, 3, '#c9b27a'); disc(c, x, y - 12, 8, '#3a3a40'); disc(c, x, y - 12, 3, '#8f969f'); } else if (i % 3 === 1) { poly(c, [[x - 5, y], [x + 5, y], [x + 3, y - 10], [x + 11, y - 26], [x - 11, y - 26], [x - 3, y - 10]], '#e9b13f'); } else { round(c, x - 11, y - 15, 22, 15, 2, '#2a2c33'); disc(c, x + 2, y - 7.5, 5.4, '#5a6a7a'); rect(c, x - 8, y - 18, 7, 4, '#2a2c33'); } }, '#4a3324'); // speakers, cups, cameras
    // The glass case: gold.
    solid(c, 6, 142, w - 12, 82, '#3a2a44', 0.2);
    rect(c, 12, 148, w - 24, 34, fade(c, 0, 148, 0, 182, '#fff2c8', '#c98a3c'));
    for (let i = 0; i < 26; i++) { const x = 24 + i * 18.6; if (i % 4 === 3) shape(c, null, () => c.arc(x, 158, 6, 0, Math.PI), 2, '#8a5a14'); else { disc(c, x, 168, 4.6, null, 2, i % 4 === 1 ? '#8f969f' : '#b57a1c'); disc(c, x, 162, 2, ['#d8232a', '#2f86a6', '#fffdf4'][i % 3]); } }
    words(c, 'PRICES ARE A CONVERSATION', w / 2, 203, 300, 13, '#f2c64d');
  }, { sheen: false })],
};

/** Defines everything of this file in an atlas. */
export function defineInside(a) {
  for (const [key, [w, h, px, draw]] of Object.entries(WINDOWS_OF)) a.define(`in-${key}`, w, h, px, draw);
  for (const [key, [w, h, px, draw]] of Object.entries(BACKS)) a.define(`back-${key}`, w, h, px, draw);
}
export { puffer };
