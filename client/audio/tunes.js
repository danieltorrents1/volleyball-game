// The music: two tunes in F minor, written down as patterns, rendered once and then looped.
//   title   drill, slow and dark: half-time drums with rolling hats, an 808 that slides, strings, a few cold bells
//   fight   grime with the same 808 under a growling square wave, a cold little melody, horns; its last layer is
//           only heard in sudden death
// Each tune is a few layers of whole bars that run side by side, so that parts can come and go while it plays:
// `plan` has a letter for every four bars, x = heard, and goes round and round. Eight bars of memory are
// enough for half a minute that keeps changing.
import { note, seedOf } from './synth.js';
import { layer, pause, shots } from './studio.js';

const LOUDNESS = { X: 1, x: 0.72, o: 0.4 };

/**
 * Drums, sixteen steps to a bar. `lines` = [[drum, level, bar, bar, ...], ...]; in a bar X, x and o are loud,
 * medium and soft, and a digit is a roll of that many strokes within the step, each louder than the last.
 */
function drums(s, box, step, lines) {
  return (b, at) => {
    for (const [name, g, ...bars] of lines) {
      const line = bars[b % bars.length];
      for (let i = 0; i < 16; i++) {
        const t = at + i * step;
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

function clap(s, d = 0.24) {
  for (const at of [0, 0.011, 0.021]) s.noise({ at, f: 1500, q: 1.1, a: 0.0005, d: 0.018, g: 0.8 });
  s.noise({ at: 0.03, f: 1650, q: 0.9, a: 0.001, d, g: 0.8 });
}

const DRUMS = {
  kick: { len: 0.34, db: -12, make: (s) => boom(s, { from: 420, to: 52, fall: 0.07, d: 0.34, k: 2.6, click: 0.5 }) },
  snare: {
    len: 0.3, db: -12,
    make(s) {
      s.tone({ f: [[0, 330], [0.03, 196]], a: 0.0008, d: 0.13, g: 0.5 });
      s.noise({ type: 'highpass', f: 2200, a: 0.0008, d: 0.22, g: 0.42 });
      clap(s);
    },
  },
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
  crash: { len: 1.4, db: -19, make: (s) => cymbal(s, 1.4, { f: 430, hp: 4200, g: 0.12, noise: 0.6 }) },
};

// ------------------------------------------------------------------------------------------------
// The band

/** An 808: hardly more than a kick drum that sings. It slides up from `from`, or falls off to `to` at its end. */
function sub(s, at, n, len, { from = 0, fall = 0 }, g, to) {
  const path = from ? [[0, note(from)], [0.09, note(n)]] : [[0, note(n) * 1.9], [0.022, note(n)]];
  if (fall) path.push([Math.max(0.12, len - 0.14), note(n)], [len, note(fall)]);
  const shape = { at, a: 0.003, h: len * 0.55, d: len * 0.75 };
  s.tone({ ...shape, f: path, g, to });
  s.tone({ ...shape, wave: 'triangle', f: path.map(([t, f]) => [t, f * 2]), g: g * 0.22, to }); // for phones
}

/** Low strings behind a wall: slow to arrive, slow to go, never quite in tune with each other. */
function strings(s, at, chord, len, g, to) {
  const lp = s.filter('lowpass', [[0, 480], [len * 0.6, 1500], [len + 0.3, 560]], 0.9, to, at);
  for (const n of chord) {
    for (const cents of [-9, 8]) s.tone({ at, wave: 'sawtooth', f: note(n), cents, env: [[0, 0.02], [len * 0.3, 0.8], [len * 0.75, 1], [len + 0.3, 0.004]], g: (g * 0.5) / chord.length, to: lp });
  }
}

/** A small cold bell, the sort that turns up in films just before something happens. */
function bell(s, at, n, g, to) {
  s.ring(note(n), [[1, 1, 1], [2.01, 0.3, 0.6], [2.76, 0.34, 0.4], [5.4, 0.12, 0.18]], { at, a: 0.002, d: 1.5, g: g * 0.55, to });
  s.tone({ at, wave: 'triangle', f: note(n - 12), cents: 6, a: 0.004, d: 0.9, g: g * 0.22, to });
}

/** Square-wave bass that slides from the note before it when `from` is given. */
function square(s, at, n, len, from, g, to) {
  const f = from ? [[0, note(from)], [0.07, note(n)]] : note(n);
  const low = from ? [[0, note(from - 12)], [0.07, note(n - 12)]] : note(n - 12);
  const lp = s.filter('lowpass', [[0, 700], [0.03, 3000], [len * 0.5, 900], [len + 0.05, 1500]], 3, to, at);
  const shape = { at, a: 0.004, h: Math.max(0, len - 0.045), d: 0.05 };
  s.tone({ ...shape, wave: 'square', f, g: g * 0.34, to: lp });
  s.tone({ ...shape, wave: 'sawtooth', f, cents: 9, g: g * 0.2, to: lp });
  s.tone({ ...shape, f: low, g: g * 0.34, to });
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
// Title: "Fourth Floor". Half-time at 142: the snare falls on the third beat, and every other bar once more, late.

const TITLE = { bar: 240 / 142, step: 15 / 142 };
const TITLE_KICK = ['X.....x...x.....', 'X..x......x.....', 'X.....x...x..x..', 'X..x.....x......'];
const TITLE_CHORDS = [[53, 60, 68], [53, 60, 67], [49, 56, 65], [49, 56, 68], [46, 58, 65], [46, 61, 65], [48, 58, 64], [48, 55, 66]];
// [step, note, length, where it slides from (`from`) or falls to (`fall`)]
const TITLE_BASS = [
  [[0, 41, 5], [6, 41, 3], [10, 44, 5, { from: 41 }]],
  [[0, 41, 3], [3, 41, 5, { fall: 29 }], [10, 48, 2, { from: 41 }], [12, 46, 3, { from: 48 }]],
  [[0, 37, 5], [6, 37, 3], [10, 41, 5, { from: 37 }]],
  [[0, 37, 3], [3, 37, 5, { fall: 32 }], [9, 49, 3, { from: 37 }], [12, 44, 3, { from: 49 }]],
  [[0, 34, 5], [6, 34, 3], [10, 41, 5, { from: 34 }]],
  [[0, 34, 3], [3, 34, 5], [10, 46, 2, { from: 34 }], [12, 44, 3, { from: 46 }]],
  [[0, 36, 5], [6, 36, 3], [10, 43, 3, { from: 36 }], [13, 42, 3, { from: 43 }]],
  [[0, 36, 3], [3, 36, 5, { fall: 31 }], [9, 48, 6, { from: 36, fall: 42 }]],
];
// Few bells, and room to hear them die away: [step, note, level]
const TITLE_BELLS = [
  [[0, 84, 1], [6, 80, 0.7], [12, 79, 0.8]],
  [[6, 77, 0.8], [10, 72, 0.6]],
  [[0, 80, 1], [6, 77, 0.7], [12, 73, 0.8]],
  [[6, 72, 0.8], [14, 73, 0.5]],
  [[0, 82, 1], [6, 77, 0.7], [12, 80, 0.8]],
  [[6, 73, 0.8], [10, 70, 0.6]],
  [[0, 79, 1], [6, 76, 0.7], [12, 72, 0.8]],
  [[3, 78, 0.9], [8, 72, 0.8], [11, 78, 0.5]],
];

const TITLE_LAYERS = [
  {
    name: 'beat', bars: 4, rate: 28000, db: -17, pan: 0, plan: 'xxxxxx.x',
    play: (s, box) => drums(s, box, TITLE.step, [
      ['kick', 0.9, ...TITLE_KICK],
      ['snare', 0.8, '........X.......', '........X.....x.', '........X.......', '........X...o.x.'],
      ['rim', 0.7, '...x..o......x..', '......x..x......', '...x..o......x..', '......x..x.x....'],
      ['hat', 0.95, 'x..x..x.x..x..x.', 'x..x..x.x..x.3x.', 'x..x..x.x..x..2o', 'x..x..3.x.x2x4x.'],
      ['open', 0.4, '..............x.', '................', '......x.........', '................'],
      ['block', 0.45, '................', '....o.....o.....', '................', '....o.......o...'],
    ]),
  },
  {
    name: 'low', bars: 8, rate: 12000, db: -20, pan: 0, plan: 'x',
    play(s) {
      const [bus, duck] = pump(s, TITLE.step, 0.55, TITLE_KICK);
      const fat = s.drive(5, 0.55, s.filter('highpass', 48, 0.7, s.filter('lowpass', 1900, 0.7)));
      const hall = s.room(1.1, 1800, 0.35, bus);
      return (b, at) => {
        duck(b, at);
        for (const [i, n, len, slide = {}] of TITLE_BASS[b]) sub(s, at + i * TITLE.step, n, len * TITLE.step, slide, 0.42, fat);
        strings(s, at, TITLE_CHORDS[b], TITLE.bar, 0.85, hall);
      };
    },
  },
  {
    name: 'bells', bars: 8, rate: 12000, db: -23.5, pan: 0.2, plan: 'xx.xxxx.',
    play(s) {
      const far = s.echoes([[TITLE.step * 3, 0.34], [TITLE.step * 6, 0.2]], 1900, s.room(1.2, 3000, 0.4));
      return (b, at) => {
        for (const [i, n, g] of TITLE_BELLS[b]) bell(s, at + i * TITLE.step, n, g, far);
      };
    },
  },
];

// ------------------------------------------------------------------------------------------------
// Fight: "South of the River"

const FIGHT = { bar: 1.6, step: 0.1 }; // 150 to the minute
const FIGHT_KICK = ['X..X..X...x.....', 'X..X..X...x..x..', 'X..X..X...x.....', 'X..X..x.X.x..x..'];
// [step, note, length, slide up or down from the note before]
const FIGHT_BASS = [
  [[0, 41, 3], [3, 41, 2], [6, 44, 3], [10, 41, 2], [12, 42, 2], [14, 41, 2]],
  [[0, 41, 3], [3, 41, 2], [6, 53, 2, 1], [8, 48, 2, 1], [10, 47, 2, 1], [12, 42, 4, 1]],
  [[0, 41, 3], [3, 41, 2], [6, 44, 3], [10, 41, 2], [12, 42, 2], [14, 41, 2]],
  [[0, 41, 3], [3, 41, 2], [6, 47, 2, 1], [8, 48, 2, 1], [10, 41, 3, 1], [13, 54, 3, 1]],
  [[0, 37, 3], [3, 37, 2], [6, 41, 3], [10, 37, 2], [12, 36, 2], [14, 37, 2]],
  [[0, 37, 3], [3, 37, 2], [6, 49, 2, 1], [8, 44, 2, 1], [10, 42, 2, 1], [12, 37, 4, 1]],
  [[0, 39, 3], [3, 39, 2], [6, 42, 3], [10, 39, 2], [12, 41, 2], [14, 42, 2]],
  [[0, 36, 3], [3, 36, 2], [6, 48, 2, 1], [8, 42, 2, 1], [10, 43, 2, 1], [12, 36, 4, 1]],
];
const FIGHT_TUNE = [
  [[0, 77], [3, 72], [6, 80], [8, 79], [11, 77], [14, 72]],
  [[0, 75], [3, 72], [6, 78], [10, 77], [12, 72]],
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
    name: 'beat', bars: 4, rate: 32000, db: -16, pan: 0, plan: 'x',
    play: (s, box) => drums(s, box, FIGHT.step, [
      ['kick', 1, ...FIGHT_KICK],
      ['snare', 0.8, '....X.......X...', '....X.......X...', '....X.......X...', '....X.......X.xx'],
      ['hat', 0.75, 'x.xx.xx.x.xx.xo2', 'x.xx.xx.x.xx3x32', 'x.xx.xx.x.xx.xo2', 'x.xx.x3.x2xx3x34'],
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
