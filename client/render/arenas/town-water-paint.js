// What is painted along the canal: roses and castles, names of boats, weed on the bricks, signs of the lock. For the atlas in
// town-homes-paint.js.
import { seeded } from '../kit.js';
import { INK, NARROW, TAU, WHITE, age, disc, fade, glowing, line, oval, plate, poly, rect, round, shape, solid, specks, words, worn } from './town-homes-brush.js';

/** A rose as boat people paint it: a dark ball, and petals laid on with single strokes. */
function rose(c, x, y, r, [dark, mid, light]) {
  disc(c, x, y, r, dark);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.5;
    oval(c, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, mid, 0, INK, a + 1.57);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.2;
    oval(c, x + Math.cos(a) * r * 0.24, y + Math.sin(a) * r * 0.24, r * 0.32, r * 0.2, light, 0, INK, a + 1.57);
  }
}
const RED = ['#7a1420', '#d8322c', '#ff9a80'];
const YELLOW = ['#9a5a14', '#f0b32c', '#fff0b0'];
const PALE = ['#9a4a5a', '#f0c8c0', '#ffffff'];

function roses(c, w, h) {
  solid(c, 0, 0, w, h, '#12382c', 0.2);
  rect(c, 3, 3, w - 6, h - 6, null, 1.6, '#e8b83e');
  const rnd = seeded(9);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const r = w * (0.16 + 0.24 * rnd());
    oval(c, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 5.4, 2.4, rnd() < 0.5 ? '#4f9a4a' : '#8ac05a', 0, INK, a);
  }
  rose(c, w * 0.36, h * 0.36, w * 0.155, RED);
  rose(c, w * 0.66, h * 0.4, w * 0.14, YELLOW);
  rose(c, w * 0.48, h * 0.68, w * 0.16, PALE);
  rose(c, w * 0.76, h * 0.7, w * 0.1, RED);
  rose(c, w * 0.22, h * 0.68, w * 0.09, YELLOW);
}

/** A castle nobody has ever found, by a lake with a sailing boat. */
function castle(c, w, h) {
  rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#5aa0d0', '#f4d8a8', '#f4d8a8'));
  poly(c, [[0, h * 0.52], [w * 0.2, h * 0.32], [w * 0.42, h * 0.5], [w * 0.7, h * 0.28], [w, h * 0.5], [w, h], [0, h]], '#6a8aa8');
  poly(c, [[0, h * 0.62], [w * 0.5, h * 0.5], [w, h * 0.6], [w, h], [0, h]], '#3f7a3e');
  for (const [x, y, tw, th] of [[0.34, 0.3, 0.12, 0.34], [0.46, 0.4, 0.2, 0.24], [0.64, 0.24, 0.13, 0.4]]) {
    rect(c, w * x, h * y, w * tw, h * th, '#efe6d2');
    rect(c, w * (x + tw * 0.7), h * y, w * tw * 0.3, h * th, 'rgba(90,70,60,0.3)');
  }
  for (const [x, y] of [[0.4, 0.3], [0.705, 0.24]]) poly(c, [[w * (x - 0.085), h * y], [w * x, h * (y - 0.16)], [w * (x + 0.085), h * y]], '#c8322c');
  for (const [x, y] of [[0.38, 0.4], [0.53, 0.47], [0.685, 0.34], [0.685, 0.48]]) rect(c, w * x, h * y, w * 0.035, h * 0.06, '#4a3a4a');
  shape(c, '#4a90c0', () => {
    c.moveTo(0, h * 0.78);
    c.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.76);
    c.lineTo(w, h);
    c.lineTo(0, h);
  });
  poly(c, [[w * 0.18, h * 0.84], [w * 0.36, h * 0.84], [w * 0.32, h * 0.9], [w * 0.21, h * 0.9]], '#5a2a1c');
  poly(c, [[w * 0.27, h * 0.62], [w * 0.27, h * 0.82], [w * 0.37, h * 0.82]], WHITE);
  rect(c, 3, 3, w - 6, h - 6, null, 1.8, '#e8b83e');
}

/** The side of a cabin: name in fairground letters between scrolls. */
const boatName = (paint, panel, name, home, side) => (c, w, h) => {
  solid(c, 0, 0, w, h, paint, 0.2);
  round(c, 5, 5, w - 10, h - 10, 6, panel, 1.8, '#e8b83e');
  words(c, name, w / 2, h * 0.44, w * 0.66, h * 0.42, '#ffe9b0', { block: 3, side });
  words(c, home, w / 2, h * 0.8, w * 0.56, h * 0.11, '#ffe9b0', { font: NARROW });
  for (const s of [0, 1]) {
    const x = s ? w - 24 : 24;
    rose(c, x, h * 0.42, 9, s ? YELLOW : RED);
    for (let i = 0; i < 4; i++) oval(c, x + (s ? -1 : 1) * (8 + i * 4), h * (0.62 + (i % 2) * 0.1), 5, 2, '#8ac05a', 0, INK, i);
  }
  age(c, w, h, 0.5, 6);
};

/** A round window with a brass ring, somebody's kettle behind it. */
const porthole = (light, dark, thing) => (c, w, h) => {
  disc(c, w / 2, h / 2, w / 2 - 0.5, '#7a5a22');
  disc(c, w / 2, h / 2, w / 2 - 1.4, '#e0b24e');
  c.save();
  c.beginPath();
  c.arc(w / 2, h / 2, w / 2 - 5, 0, TAU);
  c.clip();
  rect(c, 0, 0, w, h, glowing(c, w * 0.5, h * 0.4, w * 0.6, light, dark));
  thing(c, w, h);
  rect(c, 0, 0, w, h, fade(c, 0, 0, w, h, 'rgba(190,210,240,0.35)', 'rgba(190,210,240,0)', 'rgba(0,0,0,0.2)'));
  c.restore();
};

/** What years of water leave on a wall: a dark band with moss on it, and weed that hangs down. */
function slime(c, w, h) {
  rect(c, 0, h * 0.42, w, h * 0.58, fade(c, 0, h * 0.42, 0, h, 'rgba(20,30,20,0)', 'rgba(24,36,24,0.8)', 'rgba(14,20,16,0.95)'));
  const rnd = seeded(14);
  for (let i = 0; i < 230; i++) {
    const x = rnd() * w;
    const y = h * (0.5 + 0.5 * rnd());
    const l = 3 + rnd() * 9;
    const k = 0.5 + 0.5 * rnd();
    for (const dx of [-w, 0, w]) line(c, [[x + dx, y], [x + dx + (rnd() - 0.5) * 3, y + l]], 0.7 + rnd(), `rgba(${Math.round(76 * k)},${Math.round(112 * k)},${Math.round(50 * k)},0.85)`);
  }
  for (let i = 0; i < 9; i++) {
    const x = rnd() * w;
    rect(c, x, 0, 1 + rnd() * 3, h, fade(c, 0, 0, 0, h, 'rgba(230,226,210,0)', 'rgba(210,206,190,0.22)', 'rgba(20,26,20,0.2)'));
  }
}

/** Ferns and a lost dandelion that hang out of the joints. */
function fern(c, w, h) {
  const rnd = seeded(8);
  for (let i = 0; i < 9; i++) {
    const a = -0.4 + (i / 8) * 3.94;
    const l = w * (0.3 + 0.17 * rnd());
    const [x, y] = [w / 2 + Math.cos(a) * l, h * 0.34 + Math.sin(a) * l * 0.8 + 6];
    const mid = [w / 2 + Math.cos(a) * l * 0.55, h * 0.34 + Math.sin(a) * l * 0.36 - 5];
    for (let k = 0.15; k <= 1; k += 0.09) {
      const px = (1 - k) ** 2 * (w / 2) + 2 * k * (1 - k) * mid[0] + k * k * x;
      const py = (1 - k) ** 2 * (h * 0.34) + 2 * k * (1 - k) * mid[1] + k * k * y;
      for (const s of [-1, 1]) oval(c, px + s * 2.2 * (1.2 - k), py + 1, 3.4 * (1.25 - k), 1.2, i % 2 ? '#5a8a3e' : '#43702f', 0, INK, a + s);
    }
  }
}

/** Reeds and bulrushes. */
function reeds(c, w, h) {
  const rnd = seeded(18);
  for (let i = 0; i < 46; i++) {
    const x = w * (0.1 + 0.8 * rnd());
    const l = h * (0.45 + 0.5 * rnd());
    const lean = (rnd() - 0.5) * 34;
    const k = 0.6 + 0.4 * rnd();
    shape(c, `rgb(${Math.round(110 * k)},${Math.round(136 * k)},${Math.round(62 * k)})`, () => {
      c.moveTo(x - 1.7, h);
      c.quadraticCurveTo(x - 1, h - l * 0.6, x + lean, h - l);
      c.quadraticCurveTo(x + 2, h - l * 0.6, x + 1.7, h);
    });
  }
  for (const [x, l, lean] of [[0.3, 0.86, -6], [0.52, 0.95, 4], [0.66, 0.78, 9], [0.8, 0.66, 5]]) {
    line(c, [[w * x, h], [w * x + lean, h * (1 - l)]], 1.4, '#7a8a48');
    round(c, w * x + lean - 2.6, h * (1 - l) + 3, 5.2, 19, 2.6, '#5a3420');
  }
}

/** Where a gate does not quite shut: thin white water. */
function leak(c, w, h) {
  const rnd = seeded(28);
  for (let i = 0; i < 40; i++) {
    const x = w * (0.2 + 0.6 * rnd());
    line(c, [[x, h * 0.1 * rnd()], [x + (rnd() - 0.5) * 14, h]], 0.7 + rnd() * 1.6, `rgba(226,238,236,${0.2 + 0.4 * rnd()})`);
  }
  for (let i = 0; i < 26; i++) disc(c, w * (0.1 + 0.8 * rnd()), h * (0.86 + 0.12 * rnd()), 1 + rnd() * 3, `rgba(236,244,242,${0.3 + 0.4 * rnd()})`);
}

const lockSign = plate('#1c1c20', [['CAMLOCK', 0.2, 0.2, WHITE, 0.7], ['LOCK 1½', 0.44, 0.17, WHITE, 0.6], ['Depth 1.25 m. Dignity 0.', 0.66, 0.095, '#f0b32c', 0.82], ['Climb out where you fell in.', 0.82, 0.08, WHITE, 0.8]], { inner: WHITE, old: 0.6 });
const noSwim = plate('#f4f1e8', [['NO SWIMMING', 0.34, 0.26, '#c8232a'], ['the trolleys were here first', 0.72, 0.14, INK]], { inner: '#c8232a', old: 0.8 });
const tunnel = plate('#f4f1e8', [['TUNNEL', 0.3, 0.3, INK, 0.7], ['no whistling, it whistles back', 0.7, 0.15, INK]], { inner: INK });

/** Lattice of a riveted girder, seen through. */
function lattice(c, w, h) {
  const bar = (x0, y0, x1, y1) => {
    line(c, [[x0, y0], [x1, y1]], 7, '#123a40');
    line(c, [[x0, y0 - 0.8], [x1, y1 - 0.8]], 5, '#2f7f86');
  };
  bar(0, 0, w, h);
  bar(0, h, w, 0);
  for (const [x, y] of [[w / 2, h / 2], [0, 0], [w, 0], [0, h], [w, h]]) {
    disc(c, x, y, 7.5, '#1c5a60');
    disc(c, x, y, 2.4, '#e0b24e');
  }
}

/** The mouth of a tunnel: black, and a little less black further down. */
const mouth = (c, w, h) => rect(c, 0, 0, w, h, fade(c, 0, 0, 0, h, '#050607', '#0a0c0d', '#141b1a'));

export function waterPictures(a) {
  a.define('roses', 0.62, 0.62, 200, roses).define('castle', 0.62, 0.62, 200, castle);
  a.define('boat-dave', 3, 0.62, 170, boatName('#1d4a3a', '#a82a24', 'DAVE', 'registered at Camlock, mostly afloat', '#5a1210'));
  a.define('boat-sink', 3, 0.62, 170, boatName('#223a6a', '#2f6f86', 'UNSINKABLE II', 'ask about the first one', '#12303c'));
  a.define('port-kettle', 0.36, 0.36, 180, porthole('#ffe2a4', '#b0682c', (c, w, h) => {
    oval(c, w * 0.52, h * 0.66, 7, 6, '#3f6a72');
    rect(c, w * 0.42, h * 0.46, 7, 4, '#3f6a72');
  }));
  a.define('port-plant', 0.36, 0.36, 180, porthole('#ffe8b4', '#a8702c', (c, w, h) => {
    for (let i = 0; i < 7; i++) oval(c, w * 0.5 + Math.cos(i * 0.9) * 6, h * 0.52 + Math.sin(i * 0.9) * 6, 4, 2, '#3f6a34', 0, INK, i * 0.9);
    rect(c, w * 0.42, h * 0.64, 6, 7, '#8a4a30');
  }));
  a.define('slime', 2, 0.7, 72, slime, false).define('fern', 0.9, 0.8, 100, fern).define('reeds', 1.4, 1.5, 88, reeds).define('leak', 0.8, 0.5, 80, leak);
  a.define('lock-sign', 0.95, 0.72, 180, lockSign).define('no-swim', 0.9, 0.4, 180, noSwim).define('tunnel-sign', 0.9, 0.4, 180, tunnel);
  a.define('lattice', 0.8, 0.8, 96, lattice).define('mouth', 1, 1, 24, mouth);
}
export { glowing, specks, worn };
