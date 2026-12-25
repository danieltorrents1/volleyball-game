// What is painted on the Wharf: containers, a van, and the boot sale. For the atlas in town-homes-paint.js.
import { seeded } from '../kit.js';
import { INK, NARROW, ROUND, WHITE, age, disc, fade, glowing, line, oval, plate, poly, rect, round, shape, solid, specks, words, worn } from './town-homes-brush.js';

/** Corrugated steel, in greys: tinted where it is used. */
function ribs(c, w, h) {
  rect(c, 0, 0, w, h, '#d6d6d6');
  const n = 5;
  const s = w / n;
  for (let i = 0; i < n; i++) {
    rect(c, i * s, 0, s * 0.2, h, fade(c, i * s, 0, i * s + s * 0.2, 0, '#d6d6d6', '#5e5e5e'));
    rect(c, i * s + s * 0.2, 0, s * 0.3, h, '#8e8e8e');
    rect(c, i * s + s * 0.5, 0, s * 0.2, h, fade(c, i * s + s * 0.5, 0, i * s + s * 0.7, 0, '#8e8e8e', '#ffffff'));
    rect(c, i * s + s * 0.7, 0, s * 0.3, h, '#e2e2e2');
  }
  specks(c, w, h, seeded(6), 40, 0.4, 2.4, ['rgba(60,40,30,0.35)', 'rgba(255,255,255,0.2)']);
}

/** Rust that has run down from a dent. */
function rust(c, w, h) {
  const rnd = seeded(41);
  for (let i = 0; i < 7; i++) {
    const [x, y, r] = [w * (0.12 + 0.76 * rnd()), h * (0.1 + 0.4 * rnd()), 4 + rnd() * 13];
    disc(c, x, y, r, glowing(c, x, y, r, 'rgba(96,44,20,0.95)', 'rgba(120,60,28,0.7)', 'rgba(120,60,28,0)'));
    for (let k = 0; k < 4; k++) rect(c, x + (rnd() - 0.5) * r * 1.4, y, 0.8 + rnd() * 2, h * (0.2 + 0.4 * rnd()), fade(c, 0, y, 0, y + h * 0.5, 'rgba(110,52,24,0.7)', 'rgba(110,52,24,0)'));
  }
}

/** Names of lines that never ship: stencilled white, half washed off. */
const line2 = (big, small, ink = '#f2eee2') => (c, w, h) => {
  words(c, big, w / 2, h * 0.36, w * 0.97, h * 0.44, ink, { font: NARROW });
  words(c, small, w / 2, h * 0.79, w * 0.9, h * 0.19, ink, { font: NARROW });
  worn(c, w, h, 1.8, big.length);
};

/** Bars, handles and warnings on the doors of a container. */
function boxDoors(c, w, h) {
  for (const x of [0.13, 0.37, 0.63, 0.87]) {
    rect(c, w * x - 2.4, 4, 4.8, h - 8, fade(c, w * x - 2.4, 0, w * x + 2.4, 0, '#55585c', '#d2d4d2', '#4a4c50'));
    for (const y of [0.1, 0.5, 0.9]) rect(c, w * x - 6, h * y, 12, 7, '#3a3c40');
    rect(c, w * x + (x < 0.5 ? 0 : -30), h * 0.44, 30, 4, '#b8bab8');
  }
  rect(c, w / 2 - 1.2, 0, 2.4, h, 'rgba(0,0,0,0.75)');
  words(c, 'CAMU 120024 7', w * 0.75, h * 0.12, 60, 7, WHITE);
  words(c, 'MAX. GROSS', w * 0.25, h * 0.7, 40, 4.5, WHITE);
  words(c, 'VERY', w * 0.25, h * 0.75, 26, 6, WHITE);
  poly(c, [[w * 0.75, h * 0.62], [w * 0.75 + 14, h * 0.72], [w * 0.75 - 14, h * 0.72]], '#f0b32c', 1.4);
  words(c, '!', w * 0.75, h * 0.685, 10, 9, INK);
}

function van(c, w, h) {
  words(c, 'MAN WITH VAN', w * 0.46, h * 0.3, w * 0.84, h * 0.34, '#24406f', { block: 2, side: '#a8b4c8' });
  words(c, '(MAN OUT)', w * 0.46, h * 0.66, w * 0.48, h * 0.2, '#c8302a', { font: ROUND, lean: 0.12 });
  words(c, 'no job too small, some too big', w * 0.46, h * 0.88, w * 0.66, h * 0.1, '#24406f');
  worn(c, w, h, 0.6, 4);
}

/** Finger writing on a dirty van. */
function washMe(c, w, h) {
  rect(c, 0, 0, w, h, 'rgba(74,62,48,0.42)');
  c.globalCompositeOperation = 'destination-out';
  words(c, 'also available in white', w / 2, h * 0.5, w * 0.86, h * 0.34, '#000', { font: ROUND, lean: 0.1 });
  c.globalCompositeOperation = 'source-over';
}

const boot = (c, w, h) => {
  solid(c, 0, 0, w, h, '#c8a470', 0.2);
  words(c, 'BOOT SALE', w / 2, h * 0.24, w * 0.86, h * 0.23, '#c8232a', { font: ROUND });
  words(c, 'EVERYTHING HAS A STORY.', w / 2, h * 0.52, w * 0.88, h * 0.12, INK, { font: ROUND });
  words(c, 'DO NOT ASK FOR IT.', w / 2, h * 0.72, w * 0.76, h * 0.12, INK, { font: ROUND, lean: 0.06 });
  line(c, [[w * 0.1, h * 0.88], [w * 0.9, h * 0.86]], 1.6, '#c8232a');
  age(c, w, h, 0.8, 2);
};
const flats = plate('#e8e4da', [['LUXURY FLATS', 0.16, 0.12, '#1f3f58', 0.8], ['from only everything you have', 0.29, 0.05, '#1f3f58', 0.8], ['COMING NEVER', 0.86, 0.1, '#c8232a', 0.8]], { inner: '#1f3f58', old: 1.2 });
/** The hoarding: somebody has added a moustache to the happy buyers. */
function hoarding(c, w, h) {
  flats(c, w, h);
  rect(c, w * 0.1, h * 0.36, w * 0.8, h * 0.42, fade(c, 0, h * 0.36, 0, h * 0.78, '#8ac4e0', '#f4e0b8'));
  rect(c, w * 0.52, h * 0.4, w * 0.3, h * 0.38, '#cfd8dc');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) rect(c, w * (0.54 + i * 0.068), h * (0.42 + j * 0.07), w * 0.045, h * 0.045, '#5a8aa8');
  for (const [x, skin, cloth] of [[0.24, '#c89a7a', '#e8e4da'], [0.38, '#7a4d35', '#3f6a72']]) {
    oval(c, w * x, h * 0.55, w * 0.05, w * 0.056, skin);
    shape(c, cloth, () => c.ellipse(w * x, h * 0.78, w * 0.085, h * 0.12, 0, Math.PI, Math.PI * 2));
    line(c, [[w * x - 5, h * 0.572], [w * x - 1, h * 0.56], [w * x + 1, h * 0.56], [w * x + 5, h * 0.572]], 2.2, INK);
    for (const s of [-1, 1]) disc(c, w * x + s * 3, h * 0.538, 1.1, INK);
  }
}

/** Brown card box with tape, seen from the side; for piles of them. */
function card(c, w, h) {
  solid(c, 0, 0, w, h, '#b08a5a', 0.25);
  rect(c, 0, h * 0.42, w, h * 0.14, 'rgba(226,206,160,0.6)');
  words(c, 'FRAGILE', w * 0.5, h * 0.2, w * 0.6, h * 0.13, '#c8302a');
  words(c, 'ish', w * 0.72, h * 0.72, w * 0.2, h * 0.12, INK, { font: ROUND });
  age(c, w, h, 0.8, 5);
}

/** Fishing net, seen through. */
function net(c, w, h) {
  const n = 6;
  for (let i = 0; i <= n; i++) {
    for (const s of [-1, 1]) line(c, [[(i * w) / n, 0], [(i * w) / n + s * w * 0.5, h * 0.5], [(i * w) / n, h]], 0.9, 'rgba(120,140,110,0.9)');
    line(c, [[(i * w) / n - w, 0], [(i * w) / n - w * 0.5, h * 0.5]], 0.9, 'rgba(120,140,110,0.9)');
  }
  for (let i = 0; i < n; i++) for (const y of [0, 0.25, 0.5, 0.75, 1]) disc(c, ((i + (y * 4 % 2 ? 0.5 : 0)) * w) / n + w / n / 4, h * y, 1.2, 'rgba(140,160,126,0.9)');
}

/** The lit cabin of the crane: somebody lives up there, with curtains. */
function cabin(c, w, h) {
  rect(c, 0, 0, w, h, glowing(c, w * 0.4, h * 0.35, w * 0.8, '#ffe4a8', '#b06a30'));
  for (const s of [0, 1]) for (let i = 0; i < 3; i++) {
    const x = s ? w - 6 * (i + 1) : i * 6;
    rect(c, x, 0, 6, h, fade(c, x, 0, x + 6, 0, '#7a2a24', '#c84a3a', '#7a2a24'));
  }
  oval(c, w * 0.6, h * 0.86, 9, 8, '#3f6a34');
  rect(c, w * 0.6 - 5, h * 0.86, 10, 12, '#c4602c');
  rect(c, 0, 0, w, h, null, 4, '#26302e');
  rect(c, w / 2 - 1.2, 0, 2.4, h, '#26302e');
}

export function wharfPictures(a) {
  a.define('ribs', 1.4, 1.3, 96, ribs, true).define('rust', 1.6, 1.3, 80, rust);
  a.define('ship-problem', 3.6, 0.95, 105, line2('NOT MY PROBLEM', 'SHIPPING'));
  a.define('ship-tuesday', 3.6, 0.95, 105, line2('MAYBE TUESDAY', 'FREIGHT AND FORWARDING, MOSTLY FORWARDING'));
  a.define('ship-heavy', 3.6, 0.95, 105, line2('HEAVIER THAN IT LOOKS', 'LIFT WITH SOMEBODY ELSE\'S KNEES'));
  a.define('ship-leaves', 3.6, 0.95, 105, line2('WRONG KIND OF RAIN', 'LOGISTICS'));
  a.define('box-doors', 2.2, 2.4, 92, boxDoors).define('van', 2.6, 0.8, 130, van).define('wash-me', 1.1, 0.3, 120, washMe);
  a.define('boot-sale', 1.3, 0.8, 180, boot).define('hoarding', 2.4, 1.9, 110, hoarding);
  a.define('card', 0.5, 0.4, 130, card).define('net', 1.2, 1.2, 80, net, true).define('crane-cab', 0.9, 0.8, 110, cabin);
}
