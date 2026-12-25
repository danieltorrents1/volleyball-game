// The music: two tunes in F minor, written down as patterns, rendered once and then looped.
//   title   UK garage: a shuffling two-step beat, organ stabs, and a pub piano that has had a few
//   fight   grime: square-wave bass, cold little melody, horns; its last layer is only heard in sudden death
// Each tune is a few layers of whole bars that run side by side, so that parts can come and go while it plays:
// `plan` has a letter for every four bars, x = heard, and goes round and round. Eight bars of memory are
// enough for half a minute that keeps changing.
import { note, seedOf } from './synth.js';
import { layer, pause, shots } from './studio.js';

const LOUDNESS = { X: 1, x: 0.72, o: 0.4 };

/**
 * Drums, sixteen steps to a bar. `lines` = [[drum, level, bar, bar, ...], ...]; in a bar X, x and o are loud,
 * medium and soft, and a digit is a roll of that many strokes within the step.
 */
function drums(s, box, step, lines, swing = 0) {
  return (b, at) => {
    for (const [name, g, ...bars] of lines) {
      const line = bars[b % bars.length];
      for (let i = 0; i < 16; i++) {
        const t = at + i * step + (i % 2 ? swing : 0);
        const strokes = +line[i];
        for (let j = 0; j < strokes; j++) s.sample(box[name], { at: t + (j * step) / strokes, g: g * (0.4 + 0.14 * j) });
        if (LOUDNESS[line[i]]) s.sample(box[name], { at: t, g: g * LOUDNESS[line[i]] });
      }
    }
  };
}

/** A bus that ducks under every kick, which is what makes this kind of music breathe. */
function pump(s, step, depth, bars) {
  const node = s.bus();
  const each = (b, at) => {
    const line = bars[b % bars.length];
    for (let i = 0; i < 16; i++) {
      if (line[i] === '.') continue;
      const t = s.t0 + at + i * step;
      node.gain.setValueAtTime(1 - depth, t);
      node.gain.linearRampToValueAtTime(1, t + 0.15);
    }
  };
  return [node, each];
}

// ------------------------------------------------------------------------------------------------
// The drum box

/** A kick drum: the pitch falls fast at first and then settles, a knock followed by a thud. */
const boom = (s, { from, to, fall, d, k = 2, click = 0.4 }) => {
  const f = [[0, from], [fall * 0.2, Math.sqrt(from * to) * 1.1], [fall * 0.6, to * 1.3], [fall * 1.5, to]];
  s.tone({ f, a: 0.0008, d, to: s.drive(k, 0.8) });
  s.noise({ f: 2600, a: 0.0003, d: 0.006, g: click });
};

const HAT = [1, 1.342, 1.7205, 2.1234, 2.4985, 3.1532]; // six clashing squares: how a cymbal is faked
function cymbal(s, d, { f = 360, hp = 7200, g = 0.16, noise = 0.5 } = {}) {
  const to = s.filter('highpass', hp, 0.8);
  for (const m of HAT) s.tone({ wave: 'square', f: f * m, a: 0.0006, d, g, to });
  s.noise({ type: 'highpass', f: hp, a: 0.0006, d, g: noise });
}

function clap(s, d = 0.2) {
  for (const at of [0, 0.011, 0.021]) s.noise({ at, f: 1500, q: 1.1, a: 0.0005, d: 0.018, g: 0.8 });
  s.noise({ at: 0.03, f: 1650, q: 0.9, a: 0.001, d, g: 0.8 });
}

const DRUMS = {
  kick: { len: 0.34, db: -12, make: (s) => boom(s, { from: 420, to: 52, fall: 0.07, d: 0.34, k: 2.6, click: 0.5 }) },
  softKick: { len: 0.28, db: -14, make: (s) => boom(s, { from: 330, to: 55, fall: 0.055, d: 0.27, k: 2, click: 0.3 }) },
  snare: {
    len: 0.3, db: -12,
    make(s) {
      s.tone({ f: [[0, 330], [0.03, 196]], a: 0.0008, d: 0.13, g: 0.5 });
      s.noise({ type: 'highpass', f: 2200, a: 0.0008, d: 0.22, g: 0.42 });
      clap(s, 0.24);
    },
  },
  clap: { len: 0.26, db: -14, make: (s) => clap(s, 0.22) },
  crack: {
    len: 0.2, db: -13,
    make(s) {
      s.tone({ f: [[0, 420], [0.02, 235]], a: 0.0008, d: 0.09, g: 0.6 });
      s.noise({ f: 3200, q: 0.6, a: 0.0006, d: 0.13, g: 0.7 });
    },
  },
  rim: { len: 0.08, db: -20, make: (s) => s.ring(1720, [[1, 1, 1], [1.62, 0.6, 0.6], [0.52, 0.5, 0.8]], { d: 0.045, g: 0.6 }) },
  block: { len: 0.12, db: -20, make: (s) => s.ring(note(84), [[1, 1, 1], [2.6, 0.4, 0.5]], { d: 0.09, g: 0.7 }) },
  hat: { len: 0.06, db: -24, make: (s) => cymbal(s, 0.045) },
  open: { len: 0.24, db: -22, make: (s) => cymbal(s, 0.24) },
  ride: { len: 0.4, db: -23, make: (s) => cymbal(s, 0.42, { f: 510, hp: 5200, g: 0.2, noise: 0.25 }) },
  shaker: { len: 0.09, db: -27, make: (s) => s.noise({ type: 'highpass', f: 5600, a: 0.018, d: 0.06, g: 0.7 }) },
  crash: { len: 1.4, db: -19, make: (s) => cymbal(s, 1.4, { f: 430, hp: 4200, g: 0.12, noise: 0.6 }) },
};

// ------------------------------------------------------------------------------------------------
// The band

/** An upright piano nobody has tuned since the war: every note is three strings that disagree. */
function piano(s, wave, at, n, len, g, to) {
  const lp = s.filter('lowpass', [[0, 5600], [0.2, 2600], [len + 0.4, 1100]], 0.8, to, at);
  for (const cents of [-10, 1, 12]) s.tone({ at, wave, f: note(n), cents, a: 0.002, h: len * 0.3, d: 0.55 + len, g: g * 0.34, to: lp });
  s.noise({ at, f: 1900, a: 0.0006, d: 0.012, g: g * 0.24, to });
}

/** An organ stab: all attack, over before you can hum along. */
function organ(s, wave, at, chord, len, g, to) {
  const lp = s.filter('lowpass', [[0, 3400], [len + 0.1, 900]], 1.2, to, at);
  for (const n of chord) for (const cents of [-5, 6]) s.tone({ at, wave, f: note(n), cents, a: 0.003, h: len, d: 0.13, g: (g * 0.5) / chord.length, to: lp });
}

/** Rubber bass: a round note with a little quack at the front, so that phones can hear it too. */
function rubber(s, wave, at, n, len, g, to) {
  const lp = s.filter('lowpass', [[0, 1900], [0.09, 640], [len + 0.1, 340]], 2.4, to, at);
  s.tone({ at, wave, f: note(n), a: 0.004, h: Math.max(0, len - 0.05), d: 0.09, g: g * 0.8, to: lp });
  s.tone({ at, f: note(n - 12), a: 0.006, h: Math.max(0, len - 0.05), d: 0.08, g: g * 0.35, to });
}

/** Square-wave bass that slides from the note before it when `from` is given. */
function square(s, at, n, len, from, g, to) {
  const f = from ? [[0, note(from)], [0.07, note(n)]] : note(n);
  const low = from ? [[0, note(from - 12)], [0.07, note(n - 12)]] : note(n - 12);
  const lp = s.filter('lowpass', [[0, 700], [0.03, 2600], [len + 0.05, 950]], 2, to, at);
  const shape = { at, a: 0.004, h: Math.max(0, len - 0.045), d: 0.05 };
  s.tone({ ...shape, wave: 'square', f, g: g * 0.34, to: lp });
  s.tone({ ...shape, wave: 'sawtooth', f, cents: 9, g: g * 0.2, to: lp });
  s.tone({ ...shape, f: low, g: g * 0.3, to });
}

/** Ice: a short square blip that rings on in its own echo. */
function ice(s, at, n, g, to) {
  const lp = s.filter('lowpass', [[0, 6500], [0.12, 1300]], 1.4, to, at);
  s.tone({ at, wave: 'square', f: note(n), a: 0.002, d: 0.26, g: g * 0.4, to: lp });
  s.tone({ at, wave: 'triangle', f: note(n + 12), cents: 7, a: 0.002, d: 0.18, g: g * 0.3, to });
}

/** Horns and low strings together, short and rude. */
function horns(s, at, chord, len, g, to) {
  const lp = s.filter('lowpass', [[0, 700], [0.045, 2700], [len + 0.2, 800]], 1.3, to, at);
  for (const n of chord) for (const cents of [-11, 9]) s.tone({ at, wave: 'sawtooth', f: [[0, note(n) * 0.975], [0.04, note(n)]], cents, a: 0.012, h: len, d: 0.16, g: (g * 0.5) / chord.length, to: lp });
}

// ------------------------------------------------------------------------------------------------
// Title: "Last Orders"

const TITLE = { bar: 1.8, step: 1.8 / 16, swing: 0.024 };
const TITLE_KICK = ['X.........X.....', 'X......o..X..o..'];
// Bar by bar: the root in the bass, how far above it the seventh lies, and the chord.
const TITLE_CHORDS = [
  [41, 10, [53, 56, 60, 63, 67]], [41, 10, [53, 56, 60, 63, 67]], [37, 11, [56, 60, 63, 65]], [37, 11, [53, 56, 60, 63]],
  [34, 10, [56, 60, 61, 65]], [34, 10, [53, 56, 60, 61]], [39, 10, [55, 58, 61, 65]], [36, 10, [52, 58, 61, 67]],
];
// The tune, bar by bar: [step, note, length in steps]
const TITLE_TUNE = [
  [[0, 72, 2], [2, 75, 1], [3, 77, 2], [6, 80, 2], [8, 79, 2], [10, 77, 2], [12, 75, 2], [14, 72, 1]],
  [[0, 77, 4], [6, 72, 1], [8, 75, 1], [10, 77, 4]],
  [[0, 80, 2], [2, 79, 1], [3, 80, 2], [6, 77, 2], [8, 75, 2], [10, 73, 2], [12, 72, 2], [14, 73, 1]],
  [[0, 68, 4], [6, 73, 1], [8, 75, 1], [10, 77, 4]],
  [[0, 77, 2], [2, 75, 1], [3, 77, 2], [6, 73, 2], [8, 70, 2], [10, 73, 2], [12, 77, 2], [14, 80, 1]],
  [[0, 79, 2], [3, 77, 2], [6, 73, 2], [8, 70, 4]],
  [[0, 79, 2], [3, 77, 2], [6, 75, 2], [8, 70, 1], [10, 75, 1], [12, 79, 3]],
  [[0, 76, 2], [3, 79, 2], [6, 84, 2], [8, 82, 2], [10, 79, 2], [12, 76, 2], [14, 72, 1]],
];
// The bass, in semitones above the root (7 = the fifth, S = the seventh of this bar's chord): [step, interval, length]
const S = -1;
const TITLE_BASS = [
  [[0, 0, 2], [3, 0, 1], [6, 12, 1], [7, S, 1], [10, 0, 2.5], [14, 7, 1]],
  [[0, 0, 2.5], [5, 7, 1], [7, 12, 1], [10, 0, 1], [11, 0, 1], [13, 7, 1], [15, S, 0.8]],
];
const TITLE_STABS = [[[0, 1], [3, 1], [6, 1], [10, 0.6], [13, 1]], [[2, 1], [5, 1], [8, 0.6], [14, 1]]];

const swung = (i) => i * TITLE.step + (i % 2 ? TITLE.swing : 0);

const TITLE_LAYERS = [
  {
    name: 'beat', bars: 2, rate: 32000, db: -17, pan: 0, plan: 'xxxxxx.x',
    play: (s, box) => drums(s, box, TITLE.step, [
      ['softKick', 1, ...TITLE_KICK],
      ['snare', 0.62, '....X.......X...', '....X.......X...'],
      ['rim', 0.6, '.......o..o....x', '..o....x.o.....o'],
      ['hat', 0.6, 'o.xoo.xoo.xoo.xo', 'o.xoo.xoo.xo2.xo'],
      ['open', 0.42, '..x...x...x...x.', '..x...x...x...X.'],
      ['shaker', 0.5, 'oxoxoxoxoxoxoxox'],
    ], TITLE.swing),
  },
  {
    name: 'organ', bars: 8, rate: 12000, db: -18.5, pan: 0, plan: 'x',
    play(s) {
      const drawbars = s.wave([1, 0.7, 0.55, 0.4, 0, 0.3, 0, 0.22]);
      const thick = s.wave([1, 0.62, 0.2, 0.34, 0.06, 0.16]);
      const [bus, duck] = pump(s, TITLE.step, 0.45, TITLE_KICK);
      return (b, at) => {
        duck(b, at);
        const [root, seventh, chord] = TITLE_CHORDS[b];
        for (const [i, up, len] of TITLE_BASS[b % 2]) rubber(s, thick, at + swung(i), root + (up === S ? seventh : up), len * TITLE.step, 0.62, bus);
        for (const [i, len] of TITLE_STABS[b % 2]) organ(s, drawbars, at + swung(i), chord, len * TITLE.step * 0.6, 1, bus);
      };
    },
  },
  {
    name: 'piano', bars: 8, rate: 16000, db: -22, pan: 0.22, plan: 'xx..xxxx',
    play(s) {
      const strings = s.wave([1, 0.62, 0.42, 0.34, 0.2, 0.16, 0.1, 0.1, 0.05, 0.04]);
      const bar = s.room(0.7, 3200, 0.28);
      return (b, at) => {
        for (const [i, n, len] of TITLE_TUNE[b]) {
          piano(s, strings, at + swung(i), n, len * TITLE.step, 0.8, bar);
          if (i % 6 === 0) piano(s, strings, at + swung(i) + 0.006, n - 12, len * TITLE.step, 0.45, bar);
        }
      };
    },
  },
];

// ------------------------------------------------------------------------------------------------
// Fight: "South of the River"

const FIGHT = { bar: 1.7, step: 1.7 / 16 };
const FIGHT_KICK = ['X..X..X...x.....', 'X..X..X...x..x..', 'X..X..X...x.....', 'X..X..x.X.x..x..'];
// [step, note, length, slide up or down from the note before]
const FIGHT_BASS = [
  [[0, 41, 3], [3, 41, 2], [6, 44, 3], [10, 41, 2], [12, 39, 2], [14, 41, 2]],
  [[0, 41, 3], [3, 41, 2], [6, 48, 2], [8, 47, 2, 1], [10, 46, 2, 1], [12, 42, 4, 1]],
  [[0, 41, 3], [3, 41, 2], [6, 44, 3], [10, 41, 2], [12, 39, 2], [14, 41, 2]],
  [[0, 41, 3], [3, 41, 2], [6, 44, 2], [8, 46, 2, 1], [10, 48, 3, 1], [13, 51, 3, 1]],
  [[0, 37, 3], [3, 37, 2], [6, 41, 3], [10, 37, 2], [12, 36, 2], [14, 37, 2]],
  [[0, 37, 3], [3, 37, 2], [6, 44, 2], [8, 42, 2, 1], [10, 41, 2, 1], [12, 37, 4, 1]],
  [[0, 39, 3], [3, 39, 2], [6, 43, 3], [10, 39, 2], [12, 41, 2], [14, 43, 2]],
  [[0, 36, 3], [3, 36, 2], [6, 40, 2], [8, 43, 2, 1], [10, 46, 2, 1], [12, 48, 4, 1]],
];
const FIGHT_TUNE = [
  [[0, 77], [3, 72], [6, 80], [8, 79], [11, 77], [14, 72]],
  [[0, 75], [3, 72], [6, 77], [10, 70], [12, 73]],
  [[0, 77], [3, 72], [6, 80], [8, 79], [11, 77], [14, 72]],
  [[0, 80], [3, 79], [6, 75], [8, 72], [10, 73], [12, 72]],
  [[0, 77], [3, 73], [6, 80], [8, 85], [11, 84], [14, 80]],
  [[0, 84], [3, 80], [6, 77], [10, 73], [12, 75]],
  [[0, 79], [3, 75], [6, 82], [8, 80], [11, 79], [14, 75]],
  [[0, 76], [3, 79], [6, 84], [8, 82], [10, 79], [12, 76], [14, 72]],
];
const FIGHT_HORNS = [
  [[0, 2], [3, 1]], [[12, 3]], [[0, 2], [3, 1]], [[8, 1], [10, 1], [12, 3]],
  [[0, 2], [3, 1]], [[12, 3]], [[0, 2], [3, 1]], [[0, 2], [3, 1], [6, 1], [12, 3]],
];
const FIGHT_CHORDS = [[53, 60, 65, 68], [54, 61, 66, 70], [53, 60, 65, 68], [51, 58, 63, 67], [49, 56, 61, 65], [49, 56, 61, 65], [51, 58, 63, 67], [48, 55, 60, 64]];

const FIGHT_LAYERS = [
  {
    name: 'beat', bars: 4, rate: 32000, db: -16.5, pan: 0, plan: 'x',
    play: (s, box) => drums(s, box, FIGHT.step, [
      ['kick', 1, ...FIGHT_KICK],
      ['snare', 0.8, '....X.......X...', '....X.......X...', '....X.......X...', '....X.......X.xx'],
      ['hat', 0.75, 'x.xox.xox.xox.xo', 'x.xox.xox.xox.32', 'x.xox.xox.xox.xo', 'x.xox.xo2.xox3x3'],
      ['open', 0.4, '..........x.....', '......x.........', '..........x.....', '......x.........'],
      ['rim', 0.55, '..x..x....x..x.x', '..x..x...x..x...'],
      ['crash', 0.5, 'x...............', '................', '................', '................'],
    ]),
  },
  {
    name: 'bass', bars: 8, rate: 12000, db: -18.5, pan: 0, plan: 'x',
    play(s) {
      const [bus, duck] = pump(s, FIGHT.step, 0.5, FIGHT_KICK);
      const wide = s.room(0.6, 2200, 0.25, bus);
      let last = 0;
      return (b, at) => {
        duck(b, at);
        for (const [i, n, len, slide] of FIGHT_BASS[b]) {
          square(s, at + i * FIGHT.step, n, len * FIGHT.step, slide ? last : 0, 0.8, bus);
          last = n;
        }
        for (const [i, len] of FIGHT_HORNS[b]) horns(s, at + i * FIGHT.step, FIGHT_CHORDS[b], len * FIGHT.step * 0.7, 0.9, wide);
      };
    },
  },
  {
    name: 'ice', bars: 8, rate: 16000, db: -23.5, pan: 0.25, plan: 'xx..xxxx..xx',
    play(s) {
      const echo = s.echoes([[FIGHT.step * 3, 0.36], [FIGHT.step * 6, 0.16]], 2600);
      return (b, at) => {
        for (const [i, n] of FIGHT_TUNE[b]) ice(s, at + i * FIGHT.step, n, 0.7, echo);
      };
    },
  },
  {
    name: 'rush', bars: 2, rate: 32000, db: -18, pan: 0, plan: '.',
    play(s, box) {
      const siren = s.filter('bandpass', 1500, 1.2, s.bus(0.8));
      const beat = drums(s, box, FIGHT.step, [
        ['kick', 0.7, '..x.......xx....', '..x.......x..x..'],
        ['crack', 0.75, '....X..x.x..X..x', '....X..x.x..X.xX'],
        ['ride', 0.62, 'x.x.x.x.x.x.x.x.'],
        ['hat', 0.55, 'oxoxoxoxoxoxoxox', 'oxoxoxoxoxoxo2x2'],
        ['block', 0.8, 'x...o...x...o...'],
      ]);
      return (b, at) => {
        beat(b, at);
        for (let i = 0; i < 16; i += 2) s.tone({ at: at + i * FIGHT.step, wave: 'sawtooth', f: note(i % 4 ? 78 : 77), a: 0.006, h: 0.12, d: 0.07, g: 0.2, to: siren });
      };
    },
  },
];

export const TUNES = {
  'tune.title': { bar: TITLE.bar, layers: TITLE_LAYERS },
  'tune.fight': { bar: FIGHT.bar, layers: FIGHT_LAYERS },
};

/** Renders a tune. Returns its layers, ready to be started together: [{buffer, pan, plan}, ...] */
export async function makeTune({ bar, layers }) {
  const names = Object.keys(DRUMS);
  const hits = await shots(names.map((name) => ({ spec: { ...DRUMS[name], rate: 32000 }, v: 0, seed: seedOf(name) })));
  const box = Object.fromEntries(names.map((name, i) => [name, hits[i]]));
  const made = [];
  for (const { name, bars, rate, db, play, pan, plan } of layers) {
    await pause(10);
    const buffer = await layer({ rate, bar, bars, db, play: (s) => play(s, box) }, seedOf(name));
    made.push({ buffer, pan, plan });
  }
  return made;
}
