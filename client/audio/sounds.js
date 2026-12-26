// The recipe for every sound effect. Nothing is recorded: each one is built from tones and noise the way
// the real thing makes its noise (a blade is moving air, a bat is a short plank ringing, a cut is wet).
//
//   n      how many different takes are made, so that repeats do not sound like a machine
//   len    seconds            loop   seconds, for sounds that repeat without a seam
//   db     how loud it is made: the loudest tenth of a second, before distance and volume
//   rate   sample rate, 24000 if not given; bright sounds need more, dull ones save memory with less
//
// Everything with a clear pitch belongs to F minor, the key of the music, so nothing ever sounds sour.
import { townSounds } from './town-sounds.js';
import { note } from './synth.js';

// How things ring when struck: [pitch ratio, level, how long it lasts compared to the lowest tone]
const WOOD = [[1, 1, 1], [1.72, 0.6, 0.7], [2.9, 0.42, 0.45], [4.4, 0.25, 0.3]];
const STEEL = [[1, 1, 1], [1.53, 0.5, 0.8], [2.76, 0.85, 0.75], [3.92, 0.45, 0.6], [5.4, 0.5, 0.45], [7.21, 0.3, 0.35], [8.93, 0.25, 0.28]];
const KATANA = [[1, 1, 1], [2.02, 0.45, 0.8], [2.93, 0.3, 0.6]]; // long, thin and hard: hardly anything but one high line
const ALLOY = [[1, 1, 1], [1.004, 0.6, 0.95], [2.32, 0.5, 0.55], [3.9, 0.3, 0.3], [5.7, 0.16, 0.2]]; // an aluminium tube
const PLATE = [[1, 1, 1], [1.42, 0.85, 0.9], [1.91, 0.7, 0.8], [2.33, 0.6, 0.7], [3.12, 0.5, 0.55], [4.24, 0.35, 0.45], [5.63, 0.25, 0.35]];
const GLASS = [[1, 1, 1], [2.32, 0.5, 0.6], [4.25, 0.3, 0.4], [6.63, 0.2, 0.25]];
const CHIME = [[1, 1, 1], [2, 0.32, 0.7], [2.76, 0.3, 0.45], [5.4, 0.16, 0.2]];
const VIBES = [[1, 1, 1], [4, 0.28, 0.4], [10.1, 0.08, 0.12]];
// A great bell: hum, prime, tierce, quint, nominal and the brighter partials above them.
const BELL = [[0.5, 0.4, 1.5], [1, 0.7, 1], [1.2, 0.75, 0.9], [1.5, 0.32, 0.7], [2, 1.15, 0.85], [2.52, 0.5, 0.5], [2.66, 0.45, 0.45], [3.01, 0.75, 0.48], [4.17, 0.7, 0.34], [5.43, 0.45, 0.25], [6.8, 0.3, 0.18], [8.2, 0.2, 0.14]];

// ------------------------------------------------------------------------------------------------
// Building blocks

/** Something moving through the air: noise whose pitch and loudness follow its speed. */
function whoosh(s, { len, peak = 0.45, f, q = 2.2, body = 0, air = 0, ring = 0, song = len, flap = 0, flaps = 0.6 }) {
  const t = len * peak;
  const after = len - t;
  const k = s.r(0.95, 1.05);
  const env = [[0, 0.004], [t * 0.5, 0.12], [t * 0.85, 0.65], [t, 1], [t + after * 0.3, 0.42], [t + after * 0.65, 0.09], [len, 0.002]];
  const top = s.ctx.sampleRate * 0.46;
  const path = (m) => [0, t, len].map((at, i) => [at, Math.min(top, f[i] * k * m)]);
  const to = flap ? s.tremolo(flap, flaps) : s.out;
  s.noise({ f: path(1), q, env, g: 0.8, to });
  s.noise({ f: path(2.2), q: q * 1.2, env, g: 0.24, to });
  s.noise({ color: 'pink', f: path(0.55), q: 0.7, env, g: 0.2, to });
  if (air) s.noise({ type: 'highpass', f: 5200, env, g: air, to });
  if (body) {
    s.noise({ f: [[0, 130], [t, 300], [len, 120]], q: 1.3, env, g: body, to });
    s.tone({ f: [[0, 66], [t, 124], [len, 60]], env, g: body * 0.25, to: s.drive(2) });
  }
  if (ring) s.ring(3150 * k, KATANA, { at: t * 0.6, a: 0.04, d: song, g: ring });
}

/**
 * The low part of a blow: a tone that starts high enough to knock and drops at once. Saturated, so that
 * a phone speaker, which plays nothing below about 200 Hz, still lets you hear it.
 */
function thump(s, { at = 0, from = 300, to = 75, fall = 0.045, d = 0.12, g = 0.4, k = 3, a = 0.001, into = s.out }) {
  s.tone({ at, f: [[0, from], [fall, to]], a, d, to: s.drive(k, g, into) });
}

/** A short smack of noise. */
const slap = (s, o) => s.noise({ a: 0.0006, d: 0.03, q: 0.8, ...o });

/** Something wet: noise through a sharp resonance that wanders quickly, plus a few bubbles. */
function squelch(s, { at = 0, len = 0.14, lo = 350, hi = 1500, n = 5, q = 4.5, g = 0.6, drops = 9 }) {
  const path = [];
  for (let i = 0; i <= n; i++) path.push([(i / n) * len, i % 2 ? s.r(hi * 0.6, hi) : s.r(lo, lo * 1.7)]);
  s.noise({ at, f: path, q, env: [[0, 0.02], [0.012, 1], [len * 0.55, 0.45], [len, 0.004]], g });
  if (drops) s.grains({ at, len, n: drops, f: [lo * 1.4, hi * 1.7], d: [0.007, 0.024], chirp: 1.7, g: g * 0.8 });
}

/** Clatter: the same thing landing again and again, quicker and quieter. */
function bounces(s, times, hit) {
  times.forEach((t, i) => hit(t, 0.78 ** i * s.r(0.85, 1.1), s.r(0.94, 1.07)));
}

/** A gun: crack of the shock wave, body of the blast, boom underneath, then the street answering. */
function gun(s, { at = 0, crack = 1, bright = 9000, crackLen = 0.07, body = 0.8, mid = 1100, bodyLen = 0.14, boom = 0.8, from = 160, to = 50, boomLen = 0.18, tail = 0.15, tailLen = 0.5, tailLp = 1600, roll = 0 }) {
  const hot = s.drive(3.2);
  s.noise({ at, type: 'highpass', f: 900, a: 0.0002, d: 0.006, g: crack });
  s.noise({ at, type: 'lowpass', f: [[0, bright], [crackLen, 1300]], a: 0.0003, h: 0.004, d: crackLen * 1.5, g: crack * 0.55, to: hot });
  s.noise({ at, type: 'lowpass', f: [[0, mid * 2], [bodyLen, mid * 0.4]], a: 0.001, h: 0.008, d: bodyLen * 1.5, g: body * 0.6, to: hot });
  thump(s, { at, from, to, fall: boomLen * 0.4, d: boomLen * 1.4, g: boom, k: 3 });
  if (!tail) return;
  const env = [[0, 0.02], [0.03, 1]];
  const steps = roll || 1;
  for (let i = 1; i <= steps; i++) {
    const t = 0.03 + (tailLen * i) / steps;
    if (roll) env.push([t - (tailLen / steps) * 0.4, 0.45 ** (i / steps * 5) * s.r(0.2, 0.7)]);
    env.push([t, i === steps ? 0.001 : 0.45 ** (i / steps * 5) * s.r(0.8, 1.25)]);
  }
  s.noise({ at, color: 'pink', type: 'lowpass', f: [[0, tailLp], [tailLen, tailLp * 0.22]], env, g: tail });
}

/** Brass: two reeds slightly apart whose brightness blooms after each attack. */
function brass(s, n, { at = 0, len = 0.3, g = 0.5, bright = 2600, scoop = 0.97, to = s.out }) {
  const f = note(n);
  const lp = s.filter('lowpass', [[0, 420], [0.05, bright], [len, bright * 0.45]], 1.1, to, at);
  for (const cents of [-7, 6]) s.tone({ at, wave: 'sawtooth', f: [[0, f * scoop], [0.045, f]], cents, a: 0.018, h: Math.max(0, len - 0.12), d: 0.22, g: g * 0.5, to: lp });
}

const footstep = (hit) => (s, v) => hit(s, [1, 0.92, 1.09, 0.97][v % 4]);

// ------------------------------------------------------------------------------------------------

/** Two sounds per kind of weapon: a quick blow and a heavy one. Longer and heavier means lower and slower. */
const SWINGS = {
  fists: [{ len: 0.15, f: [380, 1050, 420], q: 1.4 }, { len: 0.27, f: [230, 820, 260], q: 1.4, body: 0.3 }],
  knife: [{ len: 0.13, f: [2500, 6400, 3000], q: 2.4, air: 0.15 }, { len: 0.23, f: [1500, 5200, 1900], q: 2.4, air: 0.15 }],
  sword: [{ len: 0.21, f: [800, 2900, 1100], air: 0.06, ring: 0.12, song: 0.5 }, { len: 0.38, f: [350, 1950, 480], air: 0.05, body: 0.24, ring: 0.16, song: 0.8 }],
  machete: [{ len: 0.17, f: [1300, 4100, 1700], q: 1.9, air: 0.1, flap: 58, flaps: 0.45 }, { len: 0.31, f: [650, 3000, 900], q: 1.9, air: 0.08, body: 0.3, flap: 44, flaps: 0.5 }],
  axe: [{ len: 0.29, f: [230, 980, 280], q: 1.8, body: 0.3 }, { len: 0.48, f: [130, 760, 150], q: 1.8, body: 0.55, flap: 17, flaps: 0.45 }],
  pike: [{ len: 0.25, f: [600, 2100, 800], q: 3.4 }, { len: 0.42, f: [300, 1450, 380], q: 3.2, body: 0.2, flap: 26, flaps: 0.6 }],
  bat: [{ len: 0.23, f: [280, 1200, 340], q: 1.2, body: 0.1 }, { len: 0.4, f: [150, 860, 190], q: 1.2, body: 0.45 }],
  umbrella: [{ len: 0.19, f: [1100, 3200, 1300], q: 1.4, flap: 44, flaps: 0.8 }, { len: 0.34, f: [550, 2300, 680], q: 1.4, body: 0.12, flap: 36, flaps: 0.85 }],
};

export const SOUNDS = {};
for (const key in SWINGS) {
  SWINGS[key].forEach((o, heavy) => {
    SOUNDS[`swing.${key}.${heavy}`] = { n: 2, len: o.len + (o.song ? o.song * 0.6 : 0.02), db: heavy ? -20 : -25, make: (s) => whoosh(s, o) };
  });
}

Object.assign(SOUNDS, {
  // Full wind-up: one small high glint. Quiet, but nothing else in the game is this high and this pure.
  glint: {
    n: 1, len: 0.42, db: -25, rate: 32000,
    make(s) {
      const to = s.room(0.4, 9000, 0.3);
      s.ring(note(108), [[1, 1, 1], [1.5, 0.35, 0.6], [2.02, 0.2, 0.4]], { g: 0.5, d: 0.3, to });
      s.tone({ f: [[0, note(101)], [0.05, note(108)]], a: 0.02, d: 0.09, g: 0.4, to });
      s.grains({ len: 0.18, n: 9, f: [7000, 12000], d: [0.01, 0.03], g: 0.12, to });
    },
  },

  // ---------------------------------------------------------------------------------------------- flesh

  'hit.cut': {
    n: 3, len: 0.3, db: -15.5,
    make(s, v) {
      const k = [1, 0.9, 1.12][v];
      slap(s, { type: 'highpass', f: 2800, d: 0.016, g: 0.6 });
      s.noise({ f: [[0, 7200 * k], [0.1, 1900 * k]], q: 1.3, a: 0.002, d: 0.14, g: 0.7 });
      squelch(s, { at: 0.012, len: 0.2, lo: 420 * k, hi: 1700 * k, g: 0.62 });
      thump(s, { from: 330 * k, to: 74, fall: 0.05, d: 0.13, g: 0.36 });
    },
  },
  // Added under a heavy or a deep blow.
  'hit.deep': {
    n: 2, len: 0.4, db: -15,
    make(s, v) {
      const k = v ? 0.9 : 1;
      thump(s, { from: 340 * k, to: 52, fall: 0.09, d: 0.22, g: 0.5 });
      s.noise({ type: 'lowpass', f: [[0, 2200], [0.12, 420]], a: 0.001, d: 0.15, g: 0.8 });
      s.grains({ at: 0.004, len: 0.07, n: 9, d: [0.002, 0.006], g: 0.5 }); // gristle
      squelch(s, { at: 0.045, len: 0.28, lo: 260 * k, hi: 1100 * k, n: 7, g: 0.6, drops: 12 });
    },
  },
  'hit.neck': {
    n: 1, len: 0.5, db: -22,
    make(s) {
      const pump = s.tremolo(9, 0.8);
      s.noise({ f: [[0, 4200], [0.45, 2100]], q: 1.6, a: 0.012, d: 0.62, g: 0.6, to: pump });
      s.grains({ len: 0.42, n: 26, f: [900, 3200], d: [0.006, 0.018], chirp: 1.5, g: 0.22 });
    },
  },
  'hit.stab': {
    n: 3, len: 0.26, db: -15.5,
    make(s, v) {
      const k = [1, 0.92, 1.1][v];
      slap(s, { type: 'highpass', f: 3600, d: 0.008, g: 0.8 });
      slap(s, { f: 1300 * k, q: 1.5, d: 0.05, g: 1 });
      thump(s, { from: 300 * k, to: 88, fall: 0.03, d: 0.085, g: 0.4 });
      // In, and out again.
      s.noise({ at: 0.03, f: [[0, 700 * k], [0.12, 2700 * k]], q: 3, env: [[0, 0.03], [0.055, 1], [0.15, 0.004]], g: 0.4 });
      squelch(s, { at: 0.035, len: 0.14, lo: 500, hi: 1500, n: 3, g: 0.3 });
    },
  },
  'hit.thwack': {
    n: 3, len: 0.22, db: -15,
    make(s, v) {
      const k = [1, 0.93, 1.08][v];
      slap(s, { f: 1500 * k, q: 0.7, d: 0.036, g: 1.1 });
      s.ring(420 * k, WOOD, { d: 0.12, g: 0.5 });
      s.noise({ type: 'lowpass', f: 700, a: 0.002, d: 0.08, g: 0.5 });
      thump(s, { from: 300 * k, to: 92, fall: 0.03, d: 0.09, g: 0.34 });
    },
  },
  // The middle of an aluminium bat: PING. One clean high note that hangs over the whole estate, with a knock under it.
  'hit.ping': {
    n: 2, len: 0.75, db: -12,
    make(s, v) {
      const k = v ? 1.04 : 1;
      const to = s.echoes([[0.118, 0.13], [0.205, 0.07]], 3600);
      slap(s, { type: 'highpass', f: 2600, a: 0.0002, d: 0.005, g: 0.9, to });
      s.ring(1690 * k, ALLOY, { a: 0.0004, d: 0.62, g: 0.42, to });
      s.ring(520 * k, WOOD, { d: 0.05, g: 0.5, to });
      slap(s, { f: 1300 * k, q: 1, d: 0.02, g: 0.8, to });
      thump(s, { from: 330 * k, to: 105, fall: 0.03, d: 0.1, g: 0.34 });
    },
  },
  // The same bat, only a tap.
  'hit.tink': {
    n: 2, len: 0.32, db: -15,
    make(s, v) {
      const k = v ? 1.06 : 1;
      s.ring(1510 * k, ALLOY, { d: 0.2, g: 0.3 });
      slap(s, { f: 1300 * k, q: 0.7, d: 0.034, g: 1.1 });
      s.noise({ type: 'lowpass', f: 700, a: 0.002, d: 0.08, g: 0.5 });
      thump(s, { from: 300 * k, to: 92, fall: 0.03, d: 0.09, g: 0.34 });
    },
  },
  'hit.punch': {
    n: 3, len: 0.24, db: -14.5,
    make(s, v) {
      const k = [1, 0.9, 1.12][v];
      slap(s, { f: 1250 * k, q: 0.65, d: 0.042, g: 1.2 });
      slap(s, { type: 'highpass', f: 3200, d: 0.011, g: 0.4 });
      s.noise({ type: 'lowpass', f: 560, a: 0.004, d: 0.1, g: 0.6 });
      thump(s, { from: 360 * k, to: 90 * k, fall: 0.036, d: 0.105, g: 0.42 });
    },
  },
  // Both feet: one lands a moment after the other.
  'hit.kick': {
    n: 2, len: 0.46, db: -12.5,
    make(s, v) {
      const k = v ? 0.94 : 1;
      slap(s, { f: 850 * k, q: 0.55, d: 0.06, g: 1.1 });
      slap(s, { type: 'highpass', f: 2200, d: 0.018, g: 0.5 });
      slap(s, { at: 0.026, f: 1100 * k, q: 0.6, d: 0.06, g: 0.9 });
      thump(s, { from: 400 * k, to: 58, fall: 0.09, d: 0.25, g: 0.55 });
      s.noise({ at: 0.01, type: 'lowpass', f: [[0, 1100], [0.25, 300]], a: 0.004, d: 0.28, g: 0.55 });
    },
  },
  'hit.shot': {
    n: 3, len: 0.17, db: -16,
    make(s, v) {
      const k = [1, 0.9, 1.13][v];
      s.noise({ f: [[0, 5200 * k], [0.03, 1100 * k]], q: 1.6, a: 0.0004, d: 0.045, g: 1 });
      squelch(s, { at: 0.01, len: 0.11, lo: 500 * k, hi: 1900 * k, n: 3, g: 0.62, drops: 6 });
      thump(s, { from: 330 * k, to: 110, fall: 0.02, d: 0.065, g: 0.34 });
    },
  },
  // One bite of the disc cutter. Many of these follow each other, so each is short and dry.
  'hit.saw': {
    n: 3, len: 0.17, db: -16.5,
    make(s, v) {
      const teeth = s.tremolo([74, 82, 67][v], 0.95, s.out, 'square');
      s.noise({ f: [[0, 2700], [0.15, 1700]], q: 1.4, a: 0.004, h: 0.05, d: 0.11, g: 0.7, to: teeth });
      s.tone({ wave: 'sawtooth', f: 148, a: 0.004, h: 0.06, d: 0.1, g: 0.3, to: s.filter('lowpass', 1800, 1, teeth) });
      squelch(s, { len: 0.15, lo: 420, hi: 1500, n: 4, g: 0.5, drops: 12 });
    },
  },
  'hit.train': {
    n: 1, len: 1.1, db: -11,
    make(s) {
      const to = s.room(0.8, 3600, 0.3);
      slap(s, { type: 'highpass', f: 1200, d: 0.04, g: 0.9, to });
      thump(s, { from: 330, to: 42, fall: 0.18, d: 0.46, g: 0.6, k: 4 });
      s.noise({ type: 'lowpass', f: [[0, 2600], [0.5, 320]], a: 0.001, d: 0.5, g: 0.6, to });
      s.ring(233, PLATE, { d: 0.7, g: 0.3, to });
      squelch(s, { at: 0.03, len: 0.36, lo: 300, hi: 1500, n: 9, g: 0.9, drops: 24 });
      bounces(s, [0.36, 0.52, 0.64, 0.72], (t, g, k) => s.ring(890 * k, PLATE, { at: t, d: 0.14, g: g * 0.2, to }));
    },
  },
  'hit.hand': {
    n: 1, len: 0.62, db: -14, rate: 22050,
    make(s) {
      s.ring(233, [[1, 1, 1], [1.61, 0.9, 0.85], [2.83, 0.8, 0.65], [4.6, 0.5, 0.45], [6.9, 0.28, 0.3]], { d: 0.55, g: 0.42 });
      slap(s, { f: 1100, d: 0.045, g: 0.9 });
      thump(s, { from: 300, to: 66, fall: 0.06, d: 0.17, g: 0.42 });
    },
  },
  // A road sign in the face: a big wobbling sheet of tin.
  'hit.sign': {
    n: 1, len: 1.1, db: -13,
    make(s) {
      const wobble = s.tremolo(7.5, 0.75);
      PLATE.forEach(([ratio, level, last], i) => {
        const osc = s.tone({ f: 233 * ratio, a: 0.001, d: 1.05 * last, g: (0.55 + level * 0.45) * 0.34, to: wobble });
        s.lfo(osc.frequency, 7.5, 233 * ratio * (0.018 + i * 0.003));
      });
      slap(s, { f: 1700, q: 0.6, d: 0.04, g: 1 });
      s.noise({ f: 2900, q: 0.7, a: 0.002, d: 0.42, g: 0.3, to: wobble });
      thump(s, { from: 320, to: 76, fall: 0.05, d: 0.13, g: 0.4 });
    },
  },
  'hit.fall': {
    n: 1, len: 0.42, db: -14,
    make(s) {
      thump(s, { from: 320, to: 58, fall: 0.07, d: 0.19, g: 0.5 });
      slap(s, { f: 820, q: 0.6, d: 0.07, g: 1 });
      s.grains({ at: 0.01, len: 0.06, n: 8, d: [0.002, 0.005], g: 0.9 });
      slap(s, { at: 0.16, f: 620, d: 0.06, g: 0.5 });
      thump(s, { at: 0.16, from: 220, to: 80, d: 0.08, g: 0.2 });
    },
  },

  // Cloth, flesh and bone by themselves: reactions.js puts a blow together from them, by weapon and by the place that it hits.
  // All of them short and dry, because that is how it sounds without a cinema.

  // A point through cotton: hardly more than a tick.
  'cloth.in': {
    n: 2, len: 0.1, db: -22,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { type: 'highpass', f: 3800 * k, a: 0.0004, d: 0.01, g: 1 });
      s.noise({ f: [[0, 2600 * k], [0.05, 1200 * k]], q: 1.2, a: 0.001, d: 0.045, g: 0.6 });
      s.grains({ len: 0.05, n: 8, f: [2500, 6000], d: [0.001, 0.003], g: 0.3 });
    },
  },
  // An edge through it: thread after thread.
  'cloth.rip': {
    n: 3, len: 0.24, db: -20,
    make(s, v) {
      const k = [1, 0.88, 1.13][v];
      const env = [[0, 0.05], [0.008, 1], [0.1, 0.6], [0.2, 0.004]];
      s.noise({ type: 'highpass', f: 2500 * k, env, g: 0.8, to: s.tremolo(112 * k, 0.9, s.out, 'square') });
      s.noise({ f: [[0, 3300 * k], [0.18, 1700 * k]], q: 1.1, env, g: 0.5 });
    },
  },
  // Nylon with down in it: a hiss, and the air goes out.
  'cloth.down': {
    n: 2, len: 0.32, db: -20,
    make(s, v) {
      const k = v ? 0.9 : 1;
      s.noise({ type: 'highpass', f: 3000 * k, env: [[0, 0.1], [0.008, 1], [0.06, 0.35], [0.14, 0.01]], g: 0.7 });
      s.noise({ color: 'pink', type: 'lowpass', f: [[0, 1500 * k], [0.25, 400]], a: 0.01, d: 0.2, g: 0.8 });
    },
  },
  // In goes the point: dull, the wet part of it is inside.
  'flesh.in': {
    n: 3, len: 0.24, db: -16,
    make(s, v) {
      const k = [1, 0.9, 1.1][v];
      thump(s, { from: 215 * k, to: 70, fall: 0.035, d: 0.1, g: 0.5 });
      s.noise({ type: 'lowpass', f: [[0, 1500 * k], [0.08, 380]], a: 0.001, d: 0.08, g: 0.9 });
      squelch(s, { at: 0.012, len: 0.13, lo: 260 * k, hi: 900 * k, n: 3, q: 3, g: 0.42, drops: 4 });
    },
  },
  // And out again: it lets go at once, because one hears this at the moment when the blade is free.
  'flesh.out': {
    n: 2, len: 0.3, db: -20,
    make(s, v) {
      const k = v ? 0.9 : 1;
      s.noise({ f: [[0, 520 * k], [0.03, 1150 * k]], q: 3.2, env: [[0, 0.1], [0.01, 0.8], [0.03, 1], [0.045, 0.06], [0.12, 0.003]], g: 0.8 });
      squelch(s, { at: 0.02, len: 0.13, lo: 420 * k, hi: 1300 * k, n: 3, q: 4, g: 0.5, drops: 5 });
      s.grains({ at: 0.08, len: 0.13, n: 6, f: [900, 2200], d: [0.006, 0.014], chirp: 1.5, g: 0.22 });
    },
  },
  // An edge drawn through it.
  'flesh.cut': {
    n: 3, len: 0.26, db: -16.5,
    make(s, v) {
      const k = [1, 0.9, 1.1][v];
      s.noise({ f: [[0, 5200 * k], [0.06, 1700 * k]], q: 1, a: 0.002, d: 0.1, g: 0.65 });
      s.noise({ type: 'lowpass', f: [[0, 1800], [0.1, 500]], a: 0.003, d: 0.11, g: 0.7 });
      squelch(s, { at: 0.02, len: 0.15, lo: 330 * k, hi: 1150 * k, n: 4, q: 3.2, g: 0.4, drops: 6 });
      thump(s, { from: 230 * k, to: 70, fall: 0.04, d: 0.09, g: 0.28 });
    },
  },
  // Something blunt where there is only muscle and belly under the clothes.
  'flesh.thud': {
    n: 3, len: 0.3, db: -14,
    make(s, v) {
      const k = [1, 0.9, 1.1][v];
      thump(s, { from: 195 * k, to: 48, fall: 0.06, d: 0.17, g: 0.6, k: 2 });
      s.noise({ type: 'lowpass', f: [[0, 1100 * k], [0.1, 260]], a: 0.0015, d: 0.12, g: 1 });
      slap(s, { f: 640 * k, q: 0.6, d: 0.05, g: 0.7 });
    },
  },
  // On the skull: hollow, and over at once.
  'bone.skull': {
    n: 2, len: 0.22, db: -13.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { f: 1500 * k, q: 0.9, a: 0.0003, d: 0.012, g: 1.1 });
      s.ring(585 * k, [[1, 1, 1], [1.58, 0.5, 0.6], [2.4, 0.25, 0.4]], { d: 0.055, g: 0.8 });
      thump(s, { from: 270 * k, to: 90, fall: 0.025, d: 0.09, g: 0.45 });
      s.noise({ type: 'lowpass', f: 800, a: 0.001, d: 0.05, g: 0.5 });
    },
  },
  // On a forearm or a shin, where there is nothing between.
  'bone.limb': {
    n: 2, len: 0.18, db: -14.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { type: 'highpass', f: 1700, a: 0.0002, d: 0.008, g: 1 });
      s.ring(830 * k, WOOD, { d: 0.04, g: 0.65 });
      slap(s, { f: 1000 * k, q: 0.8, d: 0.035, g: 0.9 });
      thump(s, { from: 240 * k, to: 85, fall: 0.03, d: 0.08, g: 0.36 });
    },
  },
  // A heavy blade that a bone has stopped.
  'bone.chop': {
    n: 2, len: 0.26, db: -13.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { type: 'highpass', f: 2300, a: 0.0002, d: 0.01, g: 1 });
      s.ring(640 * k, WOOD, { d: 0.05, g: 0.6 });
      s.grains({ at: 0.004, len: 0.06, n: 10, d: [0.0015, 0.005], g: 0.6 });
      thump(s, { from: 260 * k, to: 62, fall: 0.05, d: 0.14, g: 0.5 });
      s.noise({ type: 'lowpass', f: [[0, 1600], [0.09, 420]], a: 0.001, d: 0.1, g: 0.7 });
    },
  },

  // Off it comes: through cloth, flesh and bone in one, and then what falls.
  'sever.limb': {
    n: 3, len: 0.5, db: -12.5,
    make(s, v) {
      const k = [1, 1.1, 0.9][v];
      slap(s, { type: 'highpass', f: 2600, a: 0.0003, d: 0.012, g: 0.9 });
      s.noise({ f: [[0, 5600 * k], [0.05, 1600 * k]], q: 1, a: 0.001, d: 0.09, g: 0.8 });
      s.ring(610 * k, WOOD, { at: 0.012, d: 0.05, g: 0.8 });
      s.grains({ at: 0.012, len: 0.07, n: 14, d: [0.0015, 0.006], g: 0.8 });
      thump(s, { at: 0.008, from: 250 * k, to: 58, fall: 0.06, d: 0.17, g: 0.55 });
      squelch(s, { at: 0.05, len: 0.24, lo: 280 * k, hi: 1050 * k, n: 5, q: 3.4, g: 0.5, drops: 12 });
      s.grains({ at: 0.2, len: 0.28, n: 12, f: [800, 2300], d: [0.007, 0.018], chirp: 1.6, g: 0.24 });
    },
  },
  'sever.head': {
    n: 2, len: 0.7, db: -11.5,
    make(s, v) {
      const k = v ? 0.92 : 1;
      slap(s, { type: 'highpass', f: 2400, a: 0.0003, d: 0.014, g: 0.9 });
      s.noise({ f: [[0, 5000 * k], [0.07, 1300 * k]], q: 1, a: 0.001, d: 0.12, g: 0.8 });
      s.ring(480 * k, WOOD, { at: 0.014, d: 0.06, g: 0.8 });
      s.grains({ at: 0.014, len: 0.08, n: 14, d: [0.002, 0.007], g: 0.8 });
      thump(s, { at: 0.01, from: 230 * k, to: 50, fall: 0.08, d: 0.22, g: 0.6 });
      squelch(s, { at: 0.06, len: 0.34, lo: 250 * k, hi: 1000 * k, n: 7, q: 3.4, g: 0.55, drops: 18 });
      s.noise({ at: 0.1, f: [[0, 3400], [0.45, 1500]], q: 1.6, env: [[0, 0.02], [0.05, 0.8], [0.5, 0.003]], g: 0.35, to: s.tremolo(8, 0.8) });
    },
  },

  // -------------------------------------------------------------------------------------------- defence

  'block.steel': {
    n: 3, len: 0.24, db: -16,
    make(s, v) {
      const k = [1, 0.91, 1.1][v];
      s.ring(415 * k, [[1, 0.8, 1], [1.63, 0.9, 0.9], [2.57, 0.9, 0.7], [4.1, 0.6, 0.5], [6.3, 0.3, 0.35]], { d: 0.16, g: 0.5 });
      slap(s, { f: 1250 * k, q: 0.7, d: 0.028, g: 1 });
      thump(s, { from: 260, to: 100, fall: 0.025, d: 0.07, g: 0.3 });
    },
  },
  'block.wood': {
    n: 2, len: 0.2, db: -16,
    make(s, v) {
      const k = v ? 0.92 : 1;
      s.ring(330 * k, WOOD, { d: 0.12, g: 0.8 });
      slap(s, { f: 950 * k, d: 0.02, g: 1 });
      thump(s, { from: 240, to: 105, fall: 0.025, d: 0.06, g: 0.25 });
    },
  },

  'block.tin': {
    n: 2, len: 0.3, db: -16,
    make(s, v) {
      const k = v ? 0.93 : 1;
      s.ring(1180 * k, ALLOY, { d: 0.2, g: 0.36 });
      slap(s, { f: 1000 * k, d: 0.022, g: 1 });
      thump(s, { from: 250, to: 105, fall: 0.025, d: 0.06, g: 0.28 });
    },
  },
  // Laid over whatever a samurai sword meets: a thin line that rings on after the knock is over.
  'song.sword': {
    n: 1, len: 0.85, db: -23,
    make(s) {
      s.ring(3150, KATANA, { at: 0.01, a: 0.004, d: 0.85, g: 0.5, to: s.room(0.5, 9000, 0.2) });
    },
  },
  // The disc against anything that is harder than flesh: a scream of steel in a rain of sparks.
  grind: {
    n: 3, len: 0.26, db: -15.5,
    make(s, v) {
      const k = [1, 0.93, 1.08][v];
      const teeth = s.tremolo(96, 0.6, s.out, 'square');
      const env = [[0, 0.1], [0.008, 1], [0.12, 0.6], [0.25, 0.004]];
      s.noise({ f: [[0, 4300 * k], [0.24, 5600 * k]], q: 3, env, g: 0.8, to: teeth });
      s.tone({ wave: 'sawtooth', f: [[0, 1180 * k], [0.24, 1420 * k]], env, g: 0.24, to: s.filter('highpass', 1500, 1, teeth) });
      s.grains({ at: 0.01, len: 0.22, n: 40, f: [4500, 11000], d: [0.003, 0.012], g: 0.4 });
    },
  },
  'block.soft': {
    n: 2, len: 0.2, db: -17,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { f: 520 * k, q: 0.6, a: 0.002, d: 0.07, g: 1.1 });
      slap(s, { f: 1500 * k, d: 0.02, g: 0.4 });
      thump(s, { from: 250 * k, to: 95, fall: 0.03, d: 0.08, g: 0.3 });
    },
  },
  // The best sound in the game. Steel kisses steel, then two bells a rising fourth apart land on the home
  // note of the music: "ta-DING". Bright, clean, long, and in tune, where every other blow is short and rough.
  parry: {
    n: 1, len: 1.4, db: -12, rate: 44100,
    make(s) {
      const to = s.room(1.2, 9000, 0.36);
      slap(s, { type: 'highpass', f: 4500, a: 0.0002, d: 0.012, g: 0.8, to });
      s.ring(1870, STEEL, { d: 0.18, g: 0.15, to });
      thump(s, { from: 480, to: 150, fall: 0.022, d: 0.07, g: 0.3 });
      // Each bell is two bells a hair apart, which is what makes it shimmer.
      const ding = (at, n, g, d) => {
        for (const cents of [0.9985, 1.0015]) s.ring(note(n) * cents, CHIME, { at, d, g: g * 0.5, to });
      };
      ding(0.002, 96, 0.5, 0.6);
      ding(0.062, 101, 0.85, 1.35);
      ding(0.062, 89, 0.34, 0.9);
      ding(0.105, 108, 0.24, 0.8);
      s.noise({ at: 0.06, f: [[0, 7000], [0.35, 11500]], q: 1.8, a: 0.012, d: 0.4, g: 0.12, to });
      s.grains({ at: 0.08, len: 0.6, n: 26, f: [6000, 13000], d: [0.015, 0.06], g: 0.16, crowd: 1.5, to });
    },
  },
  clash: {
    n: 3, len: 0.6, db: -14, rate: 32000,
    make(s, v) {
      const k = [1, 0.9, 1.12][v];
      const to = s.room(0.5, 7000, 0.18);
      slap(s, { type: 'highpass', f: 2500, a: 0.0003, d: 0.016, g: 0.8, to });
      s.ring(1310 * k, STEEL, { d: 0.42, g: 0.3, spread: 0.05, to });
      s.ring(1745 * k, STEEL, { d: 0.3, g: 0.24, spread: 0.06, at: 0.004, to });
      s.noise({ at: 0.01, f: [[0, 6500 * k], [0.2, 3800 * k]], q: 2, a: 0.01, d: 0.2, g: 0.28, to: s.tremolo(63, 0.7, to) });
      thump(s, { from: 320, to: 120, fall: 0.025, d: 0.07, g: 0.26 });
    },
  },
  // Guard broken: something cracks, and everything sags.
  'guard.break': {
    n: 1, len: 0.85, db: -12.5,
    make(s) {
      slap(s, { type: 'highpass', f: 1500, d: 0.045, g: 1 });
      s.ring(349, PLATE, { d: 0.42, g: 0.26, spread: 0.03 });
      s.grains({ len: 0.18, n: 30, d: [0.002, 0.008], g: 1, crowd: 1.5 });
      thump(s, { from: 380, to: 62, fall: 0.1, d: 0.22, g: 0.42 });
      const lp = s.filter('lowpass', [[0, 3200], [0.75, 520]], 2.2);
      const sag = s.tone({ at: 0.03, wave: 'sawtooth', f: [[0, 622], [0.72, 131]], a: 0.02, h: 0.2, d: 0.7, g: 0.42, to: lp });
      s.lfo(sag.detune, 10.5, 110);
    },
  },
  'disarm.metal': {
    n: 2, len: 0.95, db: -15.5,
    make(s, v) {
      const k = v ? 0.88 : 1;
      s.ring(1480 * k, STEEL, { d: 0.3, g: 0.4 });
      slap(s, { f: 2600, d: 0.02, g: 0.7 });
      bounces(s, v ? [0.2, 0.39, 0.52, 0.61, 0.67, 0.71] : [0.17, 0.33, 0.45, 0.53, 0.59, 0.63], (t, g, j) => {
        s.ring(1720 * k * j, STEEL, { at: t, d: 0.13, g: g * 0.42, spread: 0.04 });
        slap(s, { at: t, f: 700, d: 0.02, g: g * 0.45 });
      });
    },
  },
  'disarm.wood': {
    n: 1, len: 0.85, db: -15.5,
    make(s) {
      slap(s, { f: 1300, d: 0.02, g: 0.7 });
      bounces(s, [0, 0.19, 0.34, 0.45, 0.53, 0.59], (t, g, j) => {
        s.ring(360 * j, WOOD, { at: t, d: 0.08, g: g * 0.6 });
        slap(s, { at: t, f: 1100, d: 0.012, g: g * 0.4 });
      });
    },
  },

  // ------------------------------------------------------------------------------------------- footwork
  // These are read by ear in a fight, so each has a shape of its own: a dodge goes sideways, a duck goes
  // down, a heavy blow rises and rises until it lands.

  // A shoe on the floor and a coat following it.
  dodge: {
    n: 3, len: 0.22, db: -20.5,
    make(s, v) {
      const k = [1, 0.9, 1.1][v];
      s.noise({ f: [[0, 1500 * k], [0.07, 3100 * k]], q: 2.4, env: [[0, 0.1], [0.012, 1], [0.05, 0.4], [0.09, 0.004]], g: 0.8 });
      s.noise({ at: 0.03, color: 'pink', f: [[0, 700 * k], [0.08, 1900 * k], [0.18, 900 * k]], q: 1, env: [[0, 0.02], [0.06, 1], [0.18, 0.003]], g: 0.8 });
      thump(s, { from: 240 * k, to: 110, fall: 0.02, d: 0.05, g: 0.2 });
    },
  },
  duck: {
    n: 2, len: 0.32, db: -21,
    make(s, v) {
      const k = v ? 0.9 : 1;
      s.noise({ color: 'pink', f: [[0, 1500 * k], [0.24, 300 * k]], q: 1.1, env: [[0, 0.03], [0.05, 1], [0.28, 0.003]], g: 0.9 });
      s.tone({ f: [[0, 400 * k], [0.2, 130 * k]], a: 0.02, d: 0.24, g: 0.4 });
    },
  },
  // "Now it comes": a grunt and a rush of air that climb for exactly as long as the blow takes to land. It is made
  // for a sword and played slower and lower for an axe. One take only: people learn to parry on the end of it.
  heave: {
    n: 1, len: 0.5, db: -14.5,
    make(s) {
      const swell = [[0, 0.12], [0.03, 0.5], [0.27, 0.55], [0.42, 1], [0.48, 0.003]];
      const pitch = [[0, 138], [0.14, 150], [0.43, 330]];
      for (const [f, q, g] of [[[[0, 480], [0.43, 900]], 5, 1], [[[0, 1150], [0.43, 1750]], 6, 0.6]]) {
        s.tone({ wave: 'sawtooth', f: pitch, env: swell, g: 0.9 * g, to: s.filter('bandpass', f, q) });
      }
      s.noise({ f: [[0, 420], [0.24, 950], [0.44, 3400]], q: 2.6, env: [[0, 0.02], [0.14, 0.25], [0.43, 1], [0.49, 0.003]], g: 0.7 });
      s.tone({ f: [[0, note(77)], [0.44, note(89)]], env: [[0, 0.01], [0.16, 0.3], [0.43, 1], [0.48, 0.003]], g: 0.16 });
    },
  },
  // A sharp breath in through the teeth, held for a moment.
  lean: {
    n: 1, len: 0.28, db: -18,
    make(s) {
      s.noise({ f: [[0, 1300], [0.2, 4200]], q: 2.2, env: [[0, 0.03], [0.14, 0.8], [0.21, 1], [0.25, 0.003]], g: 0.8 });
      s.noise({ f: [[0, 700], [0.2, 1500]], q: 4, env: [[0, 0.05], [0.18, 1], [0.24, 0.003]], g: 0.4 });
    },
  },
  butt: {
    n: 2, len: 0.24, db: -15,
    make(s, v) {
      const k = v ? 0.93 : 1;
      s.ring(520 * k, WOOD, { d: 0.09, g: 0.8 });
      slap(s, { f: 1100 * k, q: 0.7, d: 0.03, g: 0.9 });
      thump(s, { from: 380 * k, to: 95, fall: 0.03, d: 0.11, g: 0.45 });
    },
  },
  // Straight through a guard: whatever was in the way gives.
  'butt.guard': {
    n: 1, len: 0.38, db: -14.5,
    make(s) {
      s.ring(370, PLATE, { d: 0.16, g: 0.3 });
      s.grains({ len: 0.13, n: 24, d: [0.002, 0.007], g: 0.9, crowd: 1.6 });
      s.ring(480, WOOD, { at: 0.03, d: 0.1, g: 0.7 });
      slap(s, { at: 0.03, f: 1000, d: 0.035, g: 0.8 });
      thump(s, { at: 0.03, from: 360, to: 85, fall: 0.035, d: 0.13, g: 0.42 });
    },
  },
  // Two skulls, one pair of coconuts.
  'butt.clonk': {
    n: 1, len: 0.75, db: -11.5,
    make(s) {
      const to = s.room(0.5, 3500, 0.25);
      for (const [at, f, g] of [[0, 740, 1], [0.075, 622, 0.8]]) {
        s.ring(f, [[1, 1, 1], [1.51, 0.5, 0.6], [2.44, 0.35, 0.35]], { at, d: 0.13, g: 0.7 * g, to });
        slap(s, { at, f: f * 2, q: 1.5, d: 0.012, g: 0.7 * g, to });
      }
      thump(s, { from: 330, to: 100, fall: 0.03, d: 0.1, g: 0.3 });
      [96, 101, 98].forEach((n, i) => s.ring(note(n), VIBES, { at: 0.22 + i * 0.09, d: 0.16, g: 0.13, to })); // stars
    },
  },
  // A blade that found only air: thin, high and clean.
  shave: {
    n: 2, len: 0.6, db: -18.5, rate: 32000,
    make(s, v) {
      const k = v ? 1.06 : 1;
      const to = s.room(0.5, 9000, 0.3);
      s.noise({ f: [[0, 5200 * k], [0.09, 9800 * k], [0.24, 7600 * k]], q: 5, env: [[0, 0.02], [0.05, 1], [0.24, 0.004]], g: 0.6, to });
      s.ring(note(105) * k, [[1, 1, 1], [1.502, 0.5, 0.8], [2.51, 0.2, 0.5]], { at: 0.045, a: 0.012, d: 0.4, g: 0.45, to });
      s.grains({ at: 0.05, len: 0.05, n: 5, d: [0.002, 0.004], g: 0.3 }); // snip
    },
  },
  // Beaten aside and answered in one movement: two clashes, the second one higher.
  counter: {
    n: 1, len: 0.95, db: -12.5, rate: 32000,
    make(s) {
      const to = s.room(0.7, 8000, 0.25);
      for (const [at, f, n, g] of [[0, 1245, 89, 0.7], [0.095, 1661, 96, 1]]) {
        slap(s, { at, type: 'highpass', f: 3000, a: 0.0003, d: 0.014, g: 0.8 * g, to });
        s.ring(f, STEEL, { at, d: 0.26, g: 0.28 * g, spread: 0.03, to });
        s.ring(note(n), CHIME, { at, d: 0.5, g: 0.5 * g, to });
      }
      thump(s, { from: 360, to: 120, fall: 0.025, d: 0.08, g: 0.28 });
    },
  },
  // Laid over the parry when it was timed to perfection: one more bell, an octave up.
  'parry.spot': {
    n: 1, len: 1.7, db: -14, rate: 44100,
    make(s) {
      const to = s.room(1.3, 9500, 0.4);
      for (const cents of [0.9985, 1.0015]) {
        s.ring(note(105) * cents, CHIME, { at: 0.11, d: 1.4, g: 0.45, to });
        s.ring(note(113) * cents, [[1, 1, 1]], { at: 0.18, d: 1.1, g: 0.2, to });
      }
    },
  },

  // --------------------------------------------------------------------------------------- what goes wrong
  // Each comes a moment after the blow that did it, so that both can be told apart.

  winded: {
    n: 2, len: 0.42, db: -16,
    make(s, v) {
      const k = v ? 0.9 : 1;
      for (const [f, q, g] of [[620, 5, 1], [1050, 6, 0.5]]) {
        s.tone({ at: 0.06, wave: 'sawtooth', f: [[0, 235 * k], [0.05, 260 * k], [0.24, 120 * k]], env: [[0, 0.03], [0.025, 1], [0.12, 0.45], [0.27, 0.003]], g: 0.8 * g, to: s.filter('bandpass', [[0, f], [0.25, f * 0.55]], q, s.out, 0.06) });
      }
      s.noise({ at: 0.06, f: [[0, 1500], [0.3, 500]], q: 0.9, env: [[0, 0.05], [0.02, 1], [0.32, 0.003]], g: 0.6 });
    },
  },
  // A tendon gives: one dull snap under the skin.
  'injury.tendon': {
    n: 2, len: 0.2, db: -16,
    make(s, v) {
      const k = v ? 0.89 : 1;
      slap(s, { at: 0.012, type: 'highpass', f: 2000, a: 0.0002, d: 0.007, g: 1 });
      s.ring(340 * k, WOOD, { at: 0.012, d: 0.035, g: 0.7 });
      thump(s, { at: 0.012, from: 260 * k, to: 100, fall: 0.02, d: 0.06, g: 0.4 });
    },
  },
  // A bone goes: the crack, its splinters, and what it was holding up.
  'injury.bone': {
    n: 2, len: 0.28, db: -13,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { at: 0.012, type: 'highpass', f: 1400, a: 0.0002, d: 0.011, g: 1.2 });
      s.ring(700 * k, WOOD, { at: 0.012, d: 0.045, g: 0.85 });
      s.grains({ at: 0.016, len: 0.055, n: 13, d: [0.0015, 0.006], g: 0.9 });
      slap(s, { at: 0.044, type: 'highpass', f: 1900, a: 0.0002, d: 0.007, g: 0.7 });
      thump(s, { at: 0.012, from: 235 * k, to: 75, fall: 0.03, d: 0.1, g: 0.42 });
    },
  },
  'injury.ribs': {
    n: 1, len: 0.3, db: -14.5,
    make(s) {
      for (const [at, k, g] of [[0.05, 1, 1], [0.09, 0.84, 0.7], [0.125, 0.93, 0.5]]) {
        slap(s, { at, f: 1300 * k, q: 1.2, a: 0.0003, d: 0.014, g });
        s.ring(410 * k, WOOD, { at, d: 0.075, g: 0.7 * g });
      }
    },
  },
  // A slow puncture.
  'injury.lung': {
    n: 1, len: 0.7, db: -18.5,
    make(s) {
      s.noise({ at: 0.05, f: [[0, 4600], [0.55, 2700]], q: 2.6, env: [[0, 0.05], [0.02, 1], [0.22, 0.45], [0.6, 0.003]], g: 0.8, to: s.tremolo(27, 0.3) });
      s.tone({ at: 0.05, f: [[0, 1500], [0.5, 760]], env: [[0, 0.02], [0.03, 1], [0.5, 0.003]], g: 0.14 });
    },
  },
  'injury.gut': {
    n: 1, len: 0.34, db: -14.5,
    make(s) {
      slap(s, { at: 0.045, f: 620, q: 0.7, d: 0.05, g: 1 });
      squelch(s, { at: 0.05, len: 0.24, lo: 260, hi: 1050, n: 5, g: 0.8, drops: 12 });
      thump(s, { at: 0.045, from: 260, to: 80, d: 0.09, g: 0.3 });
    },
  },
  // Throat and artery: a short squirt, twice.
  'injury.spurt': {
    n: 1, len: 0.55, db: -17,
    make(s) {
      for (const [at, g] of [[0.05, 1], [0.3, 0.55]]) {
        s.noise({ at, f: [[0, 1500], [0.05, 4000], [0.18, 2100]], q: 2, env: [[0, 0.02], [0.04, 1], [0.19, 0.003]], g: 0.8 * g });
        s.grains({ at: at + 0.03, len: 0.16, n: 10, f: [900, 3000], d: [0.006, 0.016], chirp: 1.6, g: 0.3 * g });
      }
    },
  },

  // -------------------------------------------------------------------------------------- hype and first aid

  // Hyped: everything rushes upwards, hits the floor, and the whole estate goes "ohhh".
  hyped: {
    n: 1, len: 1.35, db: -13.5,
    make(s) {
      s.noise({ f: [[0, 380], [0.3, 5200]], q: 1.8, env: [[0, 0.02], [0.27, 1], [0.32, 0.003]], g: 0.6 });
      s.tone({ wave: 'sawtooth', f: [[0, note(41)], [0.3, note(77)]], env: [[0, 0.03], [0.28, 0.9], [0.31, 0.003]], g: 0.3, to: s.filter('lowpass', [[0, 500], [0.3, 4500]], 2) });
      thump(s, { at: 0.31, from: 340, to: note(29), fall: 0.12, d: 0.5, g: 0.8, k: 4 });
      slap(s, { at: 0.31, type: 'highpass', f: 1800, d: 0.03, g: 0.7 });
      s.grains({ at: 0.31, len: 0.22, n: 16, d: [0.001, 0.004], g: 0.5, crowd: 1.6 }); // a crackle of electricity
      ohh(s, { at: 0.38, len: 0.92, g: 0.9 });
    },
  },
  // Cloth torn off a roll, a pat, and one kind note.
  aid: {
    n: 2, len: 0.5, db: -18,
    make(s, v) {
      const k = v ? 1.1 : 1;
      s.noise({ f: [[0, 1900 * k], [0.2, 4600 * k]], q: 1.2, env: [[0, 0.2], [0.04, 0.8], [0.18, 1], [0.21, 0.003]], g: 0.8, to: s.tremolo(88, 0.85, s.out, 'square') });
      slap(s, { at: 0.25, f: 700, d: 0.04, g: 0.6 });
      s.ring(note(84), VIBES, { at: 0.26, d: 0.22, g: 0.35 });
    },
  },

  // --------------------------------------------------------------------------------------------- armour

  'armour.thud': {
    n: 2, len: 0.22, db: -17.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      s.noise({ type: 'lowpass', f: 620 * k, a: 0.002, d: 0.09, g: 1 });
      slap(s, { f: 900 * k, q: 0.6, a: 0.002, d: 0.04, g: 0.5 });
      thump(s, { from: 290 * k, to: 105, fall: 0.04, d: 0.1, g: 0.4 });
    },
  },
  // Rings against rings: many small notes at once.
  'armour.chink': {
    n: 2, len: 0.3, db: -15.5, rate: 32000,
    make(s, v) {
      const k = v ? 0.92 : 1;
      s.grains({ len: 0.16, n: 26, f: [3000 * k, 8200 * k], d: [0.01, 0.04], g: 0.5, crowd: 1.8 });
      s.ring(2330 * k, STEEL.slice(0, 5), { d: 0.07, g: 0.35 });
      slap(s, { f: 1100, d: 0.03, g: 0.6 });
    },
  },
  'armour.clang': {
    n: 2, len: 0.55, db: -14,
    make(s, v) {
      const k = v ? 0.91 : 1;
      s.ring(523 * k, PLATE, { d: 0.34, g: 0.5, spread: 0.02 });
      slap(s, { f: 2100, q: 0.7, d: 0.022, g: 0.9 });
      thump(s, { from: 300, to: 110, fall: 0.03, d: 0.08, g: 0.3 });
    },
  },
  // A strap goes, and the piece finds the floor.
  'gear.thud': {
    n: 1, len: 0.7, db: -15.5,
    make(s) {
      s.noise({ at: 0.04, f: [[0, 1400], [0.14, 3600]], q: 1.2, a: 0.02, h: 0.07, d: 0.05, g: 0.8, to: s.tremolo(70, 0.8, s.out, 'square') });
      bounces(s, [0.36, 0.5], (t, g, k) => {
        s.noise({ at: t, type: 'lowpass', f: 700 * k, a: 0.002, d: 0.08, g });
        thump(s, { at: t, from: 250 * k, to: 90, d: 0.08, g: 0.3 * g });
      });
    },
  },
  'gear.clang': {
    n: 1, len: 1.05, db: -14.5,
    make(s) {
      slap(s, { at: 0.04, type: 'highpass', f: 2200, d: 0.02, g: 1 });
      s.ring(1245, STEEL, { at: 0.04, d: 0.14, g: 0.35 });
      bounces(s, [0.34, 0.54, 0.68, 0.77, 0.83, 0.87], (t, g, k) => {
        s.ring(622 * k, PLATE, { at: t, d: 0.17, g: 0.42 * g, spread: 0.03 });
        slap(s, { at: t, f: 1500, d: 0.012, g: 0.4 * g });
      });
    },
  },

  // ----------------------------------------------------------------------------------------------- guns

  'gun.pistol': {
    n: 2, len: 0.55, db: -12.5, rate: 32000,
    make(s, v) {
      gun(s, { crack: 1.1, bright: 11000, crackLen: 0.06, body: 0.8, mid: 1400, bodyLen: 0.1, boom: 0.34, from: v ? 380 : 410, to: 95, boomLen: 0.09, tail: 0.2, tailLen: 0.42, tailLp: 2800 });
      s.ring(3150, STEEL.slice(0, 3), { at: 0.07, d: 0.035, g: 0.05 }); // the hammer settling
    },
  },
  'gun.shotgun': {
    n: 2, len: 0.95, db: -10.5,
    make(s, v) {
      gun(s, { crack: 0.85, bright: 6800, crackLen: 0.11, body: 1.25, mid: 1050, bodyLen: 0.26, boom: 0.6, from: v ? 250 : 275, to: 44, boomLen: 0.28, tail: 0.32, tailLen: 0.75, tailLp: 1700 });
    },
  },
  'gun.smg': {
    n: 4, len: 0.15, db: -15,
    make(s, v) {
      const k = [1, 0.94, 1.05, 0.98][v];
      gun(s, { crack: 0.9, bright: 8200, crackLen: 0.03, body: 1.1, mid: 1600 * k, bodyLen: 0.05, boom: 0.36, from: 400 * k, to: 130, boomLen: 0.045, tail: 0 });
      s.ring(1240 * k, STEEL.slice(0, 5), { at: 0.034, d: 0.04, g: 0.2 }); // the bolt slamming
    },
  },
  // A crossbow: the trigger, the string, the stock kicking back. No bang at all, and the bolt is already gone.
  'gun.musket': {
    n: 2, len: 0.75, db: -14,
    make(s, v) {
      const k = v ? 0.95 : 1;
      slap(s, { type: 'highpass', f: 2600, a: 0.0002, d: 0.006, g: 0.8 });
      // The string: it slackens as it stops, and hums between the limbs.
      const string = s.filter('lowpass', [[0, 5200], [0.22, 900]], 2);
      const hum = s.tone({ at: 0.006, wave: 'sawtooth', f: [[0, 330 * k], [0.05, 196 * k], [0.5, 175 * k]], a: 0.001, d: 0.5, g: 0.5, to: string });
      s.lfo(hum.detune, 31, 45);
      s.tone({ at: 0.006, wave: 'triangle', f: [[0, 660 * k], [0.05, 392 * k]], a: 0.001, d: 0.26, g: 0.26 });
      s.ring(233 * k, WOOD, { at: 0.012, d: 0.11, g: 0.8 });
      thump(s, { at: 0.01, from: 310 * k, to: 70, fall: 0.05, d: 0.15, g: 0.55 });
      s.noise({ at: 0.012, f: [[0, 5200], [0.16, 1500]], q: 2.2, env: [[0, 0.1], [0.015, 1], [0.17, 0.004]], g: 0.45 }); // off it goes
    },
  },
  // The hammer goes back: the last moment to step aside. Two hard clicks, and a little spring in the second.
  'gun.click': {
    n: 1, len: 0.2, db: -14,
    make(s) {
      slap(s, { type: 'highpass', f: 2600, d: 0.003, g: 0.9 });
      s.ring(2900, STEEL.slice(0, 4), { d: 0.018, g: 0.55 });
      slap(s, { at: 0.052, f: 1700, d: 0.008, g: 1 });
      s.ring(1980, STEEL.slice(0, 5), { at: 0.052, d: 0.05, g: 0.8 });
      thump(s, { at: 0.052, from: 420, to: 190, fall: 0.02, d: 0.05, g: 0.35 });
    },
  },
  dry: {
    n: 1, len: 0.12, db: -23,
    make(s) {
      s.ring(2400, STEEL.slice(0, 4), { d: 0.02, g: 0.6 });
      slap(s, { type: 'highpass', f: 2500, d: 0.004, g: 0.8 });
      s.ring(1650, STEEL.slice(0, 4), { at: 0.045, d: 0.03, g: 0.7 });
      slap(s, { at: 0.045, f: 1500, d: 0.007, g: 0.6 });
    },
  },

  // ------------------------------------------------------------------------------------- hitting scenery

  'spark.metal': {
    n: 3, len: 0.6, db: -18,
    make(s, v) {
      const k = [1, 0.84, 1.2][v];
      slap(s, { type: 'highpass', f: 2500, a: 0.0002, d: 0.01, g: 1 });
      s.ring(1950 * k, STEEL, { d: 0.16, g: 0.34 });
      // The bullet going off somewhere else, tumbling.
      const path = [[0, 3700 * k], [0.12, 2900 * k], [0.52, 1250 * k]];
      const env = [[0, 0.05], [0.03, 0.8], [0.2, 0.4], [0.54, 0.002]];
      for (const [m, g] of [[1, 0.36], [2.03, 0.12]]) {
        const whine = s.tone({ at: 0.015, f: path.map(([t, f]) => [t, f * m]), env, g });
        s.lfo(whine.detune, [31, 24, 38][v], 70);
      }
      s.noise({ at: 0.015, f: path, q: 9, env, g: 0.2 });
    },
  },
  'spark.wood': {
    n: 2, len: 0.2, db: -18.5,
    make(s, v) {
      const k = v ? 0.88 : 1;
      slap(s, { f: 2400, d: 0.012, g: 0.8 });
      s.ring(345 * k, WOOD, { d: 0.07, g: 0.6 });
      s.grains({ at: 0.006, len: 0.09, n: 14, d: [0.0015, 0.005], g: 0.55, crowd: 1.5 });
    },
  },
  'spark.stone': {
    n: 3, len: 0.28, db: -18.5,
    make(s, v) {
      const k = [1, 0.87, 1.13][v];
      slap(s, { type: 'highpass', f: 2000, a: 0.0002, d: 0.009, g: 1 });
      slap(s, { f: 1500 * k, q: 1.4, d: 0.035, g: 0.7 });
      s.grains({ at: 0.015, len: 0.22, n: 20, f: [1800, 6000], d: [0.002, 0.008], g: 0.5, crowd: 1.7 });
    },
  },
  'spark.glass': {
    n: 2, len: 0.42, db: -19,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { type: 'highpass', f: 4000, a: 0.0002, d: 0.008, g: 0.9 });
      s.ring(1850 * k, GLASS, { d: 0.2, g: 0.45 });
      s.grains({ at: 0.01, len: 0.3, n: 18, f: [3200, 9500], d: [0.012, 0.045], g: 0.35, crowd: 1.6 });
    },
  },
  'chip.metal': {
    n: 2, len: 0.34, db: -18.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { type: 'highpass', f: 2200, d: 0.012, g: 0.7 });
      s.ring(1120 * k, STEEL, { d: 0.2, g: 0.42 });
      s.noise({ at: 0.006, f: [[0, 4200], [0.1, 6200]], q: 2, a: 0.006, d: 0.1, g: 0.3 });
    },
  },
  'chip.wood': {
    n: 2, len: 0.18, db: -18,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { f: 1700, d: 0.014, g: 0.8 });
      s.ring(311 * k, WOOD, { d: 0.1, g: 0.8 });
      thump(s, { from: 240, to: 110, fall: 0.02, d: 0.05, g: 0.22 });
    },
  },
  'chip.stone': {
    n: 2, len: 0.24, db: -18.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      slap(s, { type: 'highpass', f: 1800, d: 0.01, g: 0.8 });
      s.ring(1480 * k, STEEL.slice(0, 5), { d: 0.07, g: 0.3 });
      s.noise({ at: 0.005, f: [[0, 2600], [0.14, 4300]], q: 1.5, a: 0.006, d: 0.13, g: 0.45 });
    },
  },
  'chip.glass': {
    n: 2, len: 0.36, db: -19.5,
    make(s, v) {
      const k = v ? 0.88 : 1;
      slap(s, { type: 'highpass', f: 3500, d: 0.007, g: 0.7 });
      s.ring(1320 * k, GLASS, { d: 0.22, g: 0.55 });
    },
  },
  bonk: {
    n: 2, len: 0.22, db: -18,
    make(s, v) {
      const k = v ? 0.88 : 1;
      s.ring(247 * k, WOOD, { d: 0.15, g: 0.75 });
      slap(s, { f: 760, d: 0.03, g: 1 });
      thump(s, { from: 220, to: 95, fall: 0.02, d: 0.06, g: 0.22 });
    },
  },

  // ------------------------------------------------------------------------------------- handling things

  'grab.blade': {
    n: 1, len: 0.42, db: -21,
    make(s) {
      s.noise({ f: [[0, 3200], [0.13, 7800]], q: 2.4, env: [[0, 0.02], [0.1, 1], [0.2, 0.004]], g: 0.5 });
      s.ring(2350, STEEL, { at: 0.09, a: 0.012, d: 0.3, g: 0.3 });
      slap(s, { f: 700, d: 0.02, g: 0.5 });
    },
  },
  'grab.gun': {
    n: 1, len: 0.26, db: -20.5,
    make(s) {
      slap(s, { f: 900, d: 0.02, g: 0.5 });
      for (const [t, f] of [[0.03, 1900], [0.125, 1350]]) {
        slap(s, { at: t, type: 'highpass', f: 1800, d: 0.012, g: 0.8 });
        s.ring(f, STEEL.slice(0, 5), { at: t, d: 0.045, g: 0.45 });
      }
    },
  },
  'grab.wood': {
    n: 1, len: 0.2, db: -21,
    make(s) {
      slap(s, { f: 800, a: 0.002, d: 0.03, g: 0.7 });
      s.ring(480, WOOD, { at: 0.02, d: 0.06, g: 0.55 });
      s.tone({ at: 0.02, f: [[0, 380], [0.07, 620]], a: 0.006, d: 0.09, g: 0.25 });
    },
  },
  'throw.spin': {
    n: 2, len: 0.42, db: -20.5,
    make(s, v) {
      whoosh(s, { len: 0.4, peak: 0.25, f: v ? [600, 1900, 700] : [700, 2200, 800], body: 0.12, flap: v ? 15 : 18, flaps: 0.95 });
    },
  },
  'throw.dart': {
    n: 1, len: 0.32, db: -20.5,
    make(s) {
      whoosh(s, { len: 0.3, peak: 0.3, f: [1200, 3300, 900], q: 2.6, air: 0.08, body: 0.08 });
    },
  },
  // Buried in the wood, and still shivering.
  stick: {
    n: 2, len: 0.95, db: -15,
    make(s, v) {
      const k = v ? 0.88 : 1;
      slap(s, { f: 1500, d: 0.014, g: 0.8 });
      s.ring(262 * k, WOOD, { d: 0.12, g: 0.8 });
      thump(s, { from: 280, to: 95, fall: 0.025, d: 0.08, g: 0.3 });
      shiver(s, { at: 0.02, f: 311 * k, len: 0.85, g: 0.6 });
    },
  },

  // A crossbow bolt going into something solid: tock.
  'stick.bolt': {
    n: 2, len: 0.5, db: -14.5,
    make(s, v) {
      const k = v ? 0.92 : 1;
      slap(s, { type: 'highpass', f: 1900, a: 0.0002, d: 0.007, g: 0.9 });
      s.ring(540 * k, WOOD, { a: 0.0004, d: 0.1, g: 1 });
      thump(s, { from: 320 * k, to: 120, fall: 0.02, d: 0.07, g: 0.4 });
      shiver(s, { at: 0.012, f: 466 * k, len: 0.42, g: 0.34 });
    },
  },
  // Foil off a doner, one proper bite, two chews, and the warm chord of somebody who feels better.
  doner: {
    n: 1, len: 2.1, db: -17,
    make(s) {
      const foil = s.filter('peaking', 5200, 0.9);
      foil.gain.value = 6;
      for (const [at, len, n] of [[0, 0.16, 34], [0.17, 0.24, 60]]) {
        s.grains({ at, len, n, f: [2600, 9500], d: [0.002, 0.009], fade: 0.4, g: 0.5, to: foil });
        s.noise({ at, f: [[0, 3400], [len, 6800]], q: 1, env: [[0, 0.03], [len * 0.6, 1], [len, 0.004]], g: 0.24 });
      }
      // The bite: crisp salad first, then something soft.
      s.grains({ at: 0.47, len: 0.09, n: 26, d: [0.002, 0.006], g: 1.1, crowd: 1.4 });
      slap(s, { at: 0.47, f: 1500, q: 0.8, d: 0.05, g: 1 });
      thump(s, { at: 0.48, from: 260, to: 110, d: 0.07, g: 0.3 });
      for (const [at, g] of [[0.7, 0.55], [0.92, 0.4]]) {
        squelch(s, { at, len: 0.1, lo: 420, hi: 1100, n: 3, q: 3, g, drops: 3 });
        s.grains({ at, len: 0.07, n: 9, d: [0.002, 0.005], g: g * 0.8 });
      }
      const warm = s.filter('lowpass', 1500, 0.7, s.room(0.7, 2500, 0.3));
      [56, 63, 68, 72, 75, 79].forEach((n, i) => {
        s.tone({ at: 0.62 + i * 0.028, wave: 'triangle', f: note(n), cents: i % 2 ? 5 : -5, a: 0.07, h: 0.15, d: 1.5, g: 0.2, to: warm });
      });
    },
  },

  // --------------------------------------------------------------------------------------------- moving

  leap: {
    n: 2, len: 0.3, db: -22,
    make(s, v) {
      const k = v ? 1.1 : 1;
      s.noise({ color: 'pink', f: [[0, 380 * k], [0.13, 1250 * k], [0.28, 800 * k]], q: 0.9, env: [[0, 0.05], [0.07, 1], [0.28, 0.003]], g: 0.8 });
      slap(s, { f: 500, d: 0.025, g: 0.6 });
      s.tone({ f: [[0, 130 * k], [0.12, 260 * k]], a: 0.01, d: 0.13, g: 0.35 });
    },
  },
  land: {
    n: 2, len: 0.24, db: -19.5,
    make(s, v) {
      const k = v ? 0.9 : 1;
      thump(s, { from: 290 * k, to: 72, fall: 0.035, d: 0.11, g: 0.45 });
      s.noise({ type: 'lowpass', f: 950, a: 0.002, d: 0.09, g: 1 });
      slap(s, { at: 0.035, f: 700, q: 0.6, d: 0.05, g: 0.6 }); // the other foot
    },
  },
  // Tiles that have been mopped, more or less: a hard click, and the sole letting go of them.
  'step.shop': {
    n: 4, len: 0.16, db: -28,
    make: footstep((s, k) => {
      slap(s, { type: 'highpass', f: 2600, d: 0.006, g: 0.6 });
      s.ring(1280 * k, WOOD, { d: 0.03, g: 0.6 });
      thump(s, { from: 250 * k, to: 115, fall: 0.015, d: 0.045, g: 0.25 });
      s.noise({ at: s.r(0.05, 0.065), f: [[0, 1900 * k], [0.05, 3100 * k]], q: 4, env: [[0, 0.03], [0.025, 1], [0.055, 0.004]], g: 0.24 });
    }),
  },
  // Chunky trainers on wet asphalt: soft, with grit in it and a bit of a splash.
  'step.estate': {
    n: 4, len: 0.17, db: -28.5,
    make: footstep((s, k) => {
      slap(s, { f: 560 * k, q: 0.6, a: 0.002, d: 0.05, g: 0.9 });
      thump(s, { from: 210 * k, to: 92, fall: 0.02, d: 0.05, g: 0.24 });
      s.grains({ at: 0.004, len: 0.05, n: 10, d: [0.001, 0.003], g: 0.8 });
      s.noise({ at: 0.025, type: 'highpass', f: 3400, env: [[0, 0.05], [0.02, 1], [0.12, 0.004]], g: 0.22 });
      s.grains({ at: 0.04, len: 0.1, n: 5, f: [1500, 4200], d: [0.004, 0.012], chirp: 1.5, g: 0.3 });
    }),
  },
  'step.bridge': {
    n: 4, len: 0.13, db: -29,
    make: footstep((s, k) => {
      slap(s, { f: 2300 * k, q: 0.6, a: 0.003, d: 0.05, g: 0.8 });
      slap(s, { f: 480 * k, a: 0.002, d: 0.04, g: 0.7 });
      thump(s, { from: 220 * k, to: 100, fall: 0.02, d: 0.04, g: 0.2 });
      s.grains({ at: 0.02, len: 0.08, n: 14, d: [0.001, 0.004], g: 0.9 });
    }),
  },
  'step.tube': {
    n: 4, len: 0.3, db: -28,
    make: footstep((s, k) => {
      const to = s.room(0.45, 4200, 0.3);
      slap(s, { type: 'highpass', f: 2400, d: 0.007, g: 0.8, to });
      s.ring(1150 * k, WOOD, { d: 0.034, g: 0.6, to });
      thump(s, { from: 260 * k, to: 120, fall: 0.015, d: 0.04, g: 0.25, into: to });
    }),
  },
  'step.ben': {
    n: 4, len: 0.22, db: -28,
    make: footstep((s, k) => {
      s.ring(980 * k, GLASS, { d: 0.13, g: 0.5 });
      slap(s, { f: 3300, d: 0.008, g: 0.6 });
      thump(s, { from: 240 * k, to: 115, fall: 0.02, d: 0.04, g: 0.2 });
    }),
  },
  'step.bus': {
    n: 4, len: 0.26, db: -27,
    make: footstep((s, k) => {
      s.ring(233 * k, PLATE, { d: 0.2, g: 0.6 });
      slap(s, { f: 1700 * k, d: 0.014, g: 0.8 });
      s.noise({ at: 0.01, f: 2600, q: 1, a: 0.004, d: 0.07, g: 0.2 });
    }),
  },
  // Knocked flat: knees, then the rest.
  down: {
    n: 2, len: 0.55, db: -16.5,
    make(s, v) {
      const k = v ? 0.92 : 1;
      slap(s, { f: 620, q: 0.6, d: 0.06, g: 0.7 });
      thump(s, { from: 260 * k, to: 90, d: 0.08, g: 0.25 });
      thump(s, { at: 0.13, from: 330 * k, to: 58, fall: 0.06, d: 0.19, g: 0.5 });
      s.noise({ at: 0.13, type: 'lowpass', f: [[0, 1500], [0.2, 400]], a: 0.002, d: 0.17, g: 1.1 });
      slap(s, { at: 0.24, f: 800, d: 0.045, g: 0.5 });
    },
  },

  // --------------------------------------------------------------------------------------- leaving the arena

  'splash.thames': {
    n: 1, len: 1.7, db: -13,
    make(s) {
      thump(s, { from: 280, to: 62, fall: 0.14, d: 0.26, g: 0.5 });
      s.noise({ type: 'lowpass', f: [[0, 700], [0.09, 6500], [0.9, 900]], env: [[0, 0.1], [0.07, 1], [0.3, 0.42], [0.8, 0.09], [1.4, 0.002]], g: 0.9 });
      s.noise({ at: 0.16, f: [[0, 3800], [0.9, 1500]], q: 0.8, env: [[0, 0.05], [0.12, 0.8], [0.5, 0.2], [1.2, 0.002]], g: 0.45 });
      s.grains({ at: 0.3, len: 1.1, n: 44, f: [320, 1500], d: [0.02, 0.06], chirp: 1.8, g: 0.8, crowd: 1.2 }); // bubbles
      s.grains({ at: 0.35, len: 0.9, n: 60, f: [1800, 5200], d: [0.004, 0.012], chirp: 1.4, g: 0.5 }); // spray falling back
    },
  },
  // Into the traffic: brakes, a horn, a crunch and a hubcap rolling off.
  'splash.road': {
    n: 1, len: 1.7, db: -13,
    make(s) {
      const skid = s.filter('bandpass', 1450, 2.2);
      for (const f of [1180, 1420]) {
        const o = s.tone({ wave: 'sawtooth', f: [[0, f], [0.4, f * 0.86]], env: [[0, 0.05], [0.05, 1], [0.32, 0.8], [0.42, 0.004]], g: 0.4, to: skid });
        s.lfo(o.detune, 38, 60);
      }
      const horn = s.filter('lowpass', 2300, 1);
      for (const f of [349, 440]) s.tone({ at: 0.1, wave: 'sawtooth', f, a: 0.012, h: 0.62, d: 0.12, g: 0.26, to: horn });
      slap(s, { at: 0.42, type: 'highpass', f: 1000, d: 0.05, g: 0.9 });
      thump(s, { at: 0.42, from: 330, to: 55, fall: 0.08, d: 0.22, g: 0.6 });
      s.noise({ at: 0.42, type: 'lowpass', f: [[0, 2600], [0.25, 400]], a: 0.001, d: 0.24, g: 1 });
      s.ring(277, PLATE, { at: 0.42, d: 0.34, g: 0.4 });
      s.grains({ at: 0.44, len: 0.4, n: 40, f: [2500, 8000], d: [0.004, 0.02], g: 0.4, crowd: 1.4 });
      bounces(s, [0.86, 1.05, 1.19, 1.29, 1.36, 1.41, 1.45, 1.48], (t, g, k) => s.ring(910 * k, PLATE, { at: t, d: 0.08, g: g * 0.2 }));
    },
  },
  // A long way down: the whistle, then a small puff of dust.
  'splash.fall': {
    n: 1, len: 1.7, db: -17, rate: 22050,
    make(s) {
      const pipe = s.tone({ f: [[0, 1650], [0.12, 1720], [1.25, 330]], env: [[0, 0.02], [0.06, 1], [0.9, 0.5], [1.28, 0.02]], g: 0.6 });
      s.lfo(pipe.detune, 6.5, 32);
      s.noise({ f: [[0, 1700], [1.25, 420]], q: 5, env: [[0, 0.02], [0.08, 1], [1.28, 0.01]], g: 0.12 });
      thump(s, { at: 1.38, from: 260, to: 70, d: 0.11, g: 0.35 });
      s.noise({ at: 1.38, type: 'lowpass', f: [[0, 1300], [0.25, 300]], a: 0.004, d: 0.26, g: 0.35 });
    },
  },

  // ------------------------------------------------------------------------------------------ life and death

  die: {
    n: 2, len: 0.85, db: -15.5, rate: 22050,
    make(s, v) {
      const k = v ? 0.92 : 1;
      thump(s, { from: 280 * k, to: 55, fall: 0.13, d: 0.3, g: 0.45 });
      const lp = s.filter('lowpass', [[0, 2200], [0.6, 450]], 2);
      const groan = s.tone({ wave: 'sawtooth', f: [[0, 262 * k], [0.55, 98]], env: [[0, 0.02], [0.04, 1], [0.3, 0.5], [0.7, 0.003]], g: 0.45, to: lp });
      s.lfo(groan.detune, 13, 60);
      s.noise({ f: [[0, 1200], [0.6, 420]], q: 1, env: [[0, 0.02], [0.08, 1], [0.7, 0.003]], g: 0.45 });
    },
  },
  // The local player got one: a short, low, proud two-note stamp.
  kill: {
    n: 1, len: 0.75, db: -14.5,
    make(s) {
      const to = s.room(0.5, 4000, 0.22);
      thump(s, { from: 300, to: 62, fall: 0.05, d: 0.18, g: 0.45 });
      s.ring(note(72), VIBES, { d: 0.24, g: 0.5, to });
      s.ring(note(77), VIBES, { at: 0.085, d: 0.6, g: 0.75, to });
      s.ring(note(65), VIBES, { at: 0.085, d: 0.45, g: 0.5, to });
      s.ring(note(89), CHIME, { at: 0.085, d: 0.35, g: 0.18, to });
    },
  },
  dead: {
    n: 1, len: 1.7, db: -14, rate: 22050,
    make(s) {
      thump(s, { from: 250, to: 40, fall: 0.25, d: 0.55, g: 0.5 });
      const lp = s.filter('lowpass', [[0, 2600], [1.3, 360]], 1.4, s.room(0.9, 2200, 0.35));
      for (const [n, cents] of [[53, -8], [56, 6], [60, 0], [65, 4]]) {
        s.tone({ wave: 'sawtooth', f: [[0, note(n)], [1.4, note(n - 3)]], cents, env: [[0, 0.02], [0.03, 1], [0.5, 0.5], [1.5, 0.004]], g: 0.3, to: lp });
      }
    },
  },
  spawn: {
    n: 1, len: 0.8, db: -21,
    make(s) {
      const to = s.room(0.6, 6000, 0.3);
      s.noise({ f: [[0, 500], [0.4, 3800]], q: 1.8, env: [[0, 0.01], [0.38, 1], [0.6, 0.004]], g: 0.3, to });
      [65, 72, 77, 84].forEach((n, i) => s.ring(note(n), VIBES, { at: 0.1 + i * 0.075, d: 0.32, g: 0.36, to }));
    },
  },
  heart: {
    n: 1, len: 0.5, db: -19, rate: 11025,
    make(s) {
      for (const [at, k, g] of [[0, 1, 1], [0.24, 1.22, 0.72]]) {
        thump(s, { at, from: 190 * k, to: 62 * k, fall: 0.05, d: 0.13, g: 0.5 * g, a: 0.006 });
        s.noise({ at, f: 250 * k, q: 1.4, a: 0.006, d: 0.085, g });
      }
    },
  },

  // --------------------------------------------------------------------------------------------- deliveries

  'pad.side': {
    n: 1, len: 0.75, db: -22,
    make(s) {
      const to = s.room(0.4, 5000, 0.2);
      s.ring(note(84), VIBES, { d: 0.6, g: 0.7, to });
      s.ring(note(77), VIBES, { d: 0.45, g: 0.35, to });
    },
  },
  'pad.power': {
    n: 1, len: 1.15, db: -19,
    make(s) {
      const to = s.room(0.6, 6000, 0.28);
      [77, 84, 89].forEach((n, i) => s.ring(note(n), VIBES, { at: i * 0.09, d: 0.5 + i * 0.2, g: 0.5 + i * 0.12, to }));
      s.ring(note(65), VIBES, { d: 0.6, g: 0.4, to });
      s.grains({ at: 0.18, len: 0.5, n: 14, f: [5000, 9500], d: [0.01, 0.04], g: 0.1, to });
    },
  },
  // A wrapped one put down on the counter: foil, and "order up" on the bell.
  'pad.doner': {
    n: 1, len: 0.75, db: -22,
    make(s) {
      s.grains({ len: 0.16, n: 30, f: [2800, 9000], d: [0.002, 0.008], g: 0.5 });
      slap(s, { at: 0.02, f: 620, d: 0.04, g: 0.5 });
      s.ring(note(92), CHIME, { at: 0.12, d: 0.55, g: 0.4 });
      s.ring(note(80), VIBES, { at: 0.12, d: 0.45, g: 0.4 });
    },
  },

  // ------------------------------------------------------------------------------------- the arena's timetable

  // Station chime: two soft bells down a tiled tunnel.
  'cue.chime': {
    n: 1, len: 1.9, db: -17, rate: 16000,
    make(s) {
      const to = s.room(1.1, 3500, 0.5);
      for (const [t, n] of [[0, 80], [0.42, 75]]) {
        s.ring(note(n), [[1, 1, 1], [2, 0.35, 0.7], [3, 0.16, 0.5], [4.2, 0.1, 0.3]], { at: t, a: 0.004, d: 1.1, g: 0.6, to });
        s.ring(note(n - 12), [[1, 1, 1]], { at: t, a: 0.006, d: 0.8, g: 0.25, to });
      }
    },
  },
  // The bridge is about to lift: a siren winding up twice, and the barrier bells hammering away.
  'cue.siren': {
    n: 1, len: 3.2, db: -15.5, rate: 16000,
    make(s) {
      const horn = s.filter('peaking', 1100, 1.2, s.filter('lowpass', 2800, 0.8, s.room(0.7, 2200, 0.25)));
      horn.gain.value = 7;
      const cry = [[0, 230], [0.75, 622], [1.05, 640], [1.5, 330], [2.2, 640], [2.5, 640], [3.15, 190]];
      const loud = [[0, 0.05], [0.4, 0.8], [1.1, 1], [1.5, 0.45], [2.1, 1], [2.5, 0.9], [3.15, 0.004]];
      s.tone({ wave: 'sawtooth', f: cry, env: loud, g: 0.3, to: horn });
      s.tone({ wave: 'square', f: cry.map(([t, f]) => [t, f * 1.5]), env: loud, g: 0.13, to: horn });
      for (let t = 0.02; t < 3; t += 0.17) s.ring(1245 * (Math.round(t / 0.17) % 2 ? 1 : 1.06), [[1, 1, 1], [2.41, 0.6, 0.6], [4.2, 0.35, 0.35]], { at: t, d: 0.16, g: 0.2 });
    },
  },
  // Great bolts and chains letting go, or taking hold again.
  'cue.clunk': {
    n: 1, len: 1.2, db: -14, rate: 22050,
    make(s) {
      const to = s.room(0.8, 2400, 0.3);
      s.ring(139, PLATE, { d: 0.75, g: 0.4, to });
      s.ring(417, PLATE.slice(0, 5), { d: 0.4, g: 0.24, to });
      thump(s, { from: 260, to: 48, fall: 0.09, d: 0.25, g: 0.5 });
      slap(s, { f: 1000, q: 0.6, d: 0.07, g: 1.1, to });
      bounces(s, [0.16, 0.24, 0.31, 0.38, 0.44, 0.5, 0.56], (t, g, k) => {
        s.ring(620 * k, PLATE, { at: t, d: 0.1, g: g * 0.24, to });
        slap(s, { at: t, f: 1700, d: 0.016, g: g * 0.5, to });
      });
    },
  },
  // Big Ben's works engage: a ratchet, then a very large cog.
  'cue.hands': {
    n: 1, len: 1.2, db: -14.5, rate: 22050,
    make(s) {
      const to = s.room(0.8, 2800, 0.28);
      for (let i = 0; i < 6; i++) {
        s.ring(1650, STEEL.slice(0, 4), { at: i * 0.062, d: 0.035, g: 0.22 + i * 0.03, to });
        slap(s, { at: i * 0.062, f: 2600, d: 0.007, g: 0.5, to });
      }
      s.ring(156, PLATE, { at: 0.42, d: 0.7, g: 0.45, to });
      s.ring(466, PLATE.slice(0, 5), { at: 0.42, d: 0.4, g: 0.24, to });
      slap(s, { at: 0.42, f: 900, q: 0.6, d: 0.07, g: 1.1, to });
      thump(s, { at: 0.42, from: 280, to: 52, fall: 0.07, d: 0.22, g: 0.5 });
    },
  },
  // The Great Bell strikes E in real life; here it leans down to E flat, and so into the music's key.
  'cue.bong': {
    n: 1, len: 6.5, db: -12.5, rate: 11025,
    make(s) {
      const to = s.room(1.3, 1800, 0.25);
      const f = note(51);
      slap(s, { f: 1700, q: 0.7, a: 0.0008, d: 0.06, g: 0.7, to }); // the hammer
      slap(s, { f: 520, q: 0.8, a: 0.001, d: 0.1, g: 0.6, to });
      // Each partial is a pair a hair apart: the slow throb of a very big, slightly cracked bell.
      BELL.forEach(([ratio, level, last], i) => {
        const hz = f * ratio;
        const beat = 0.35 + i * 0.16;
        s.tone({ f: hz - beat / 2, a: 0.002 + 0.004 / (i + 1), d: 5.8 * last, g: level * 0.3, to });
        s.tone({ f: hz + beat / 2, a: 0.002 + 0.004 / (i + 1), d: 5.4 * last, g: level * 0.2, to });
      });
      thump(s, { from: 240, to: 78, fall: 0.05, d: 0.3, g: 0.25 });
    },
  },
  // Low bridge! One blast for the middle bus, two for the outer pair.
  'cue.horn1': { n: 1, len: 1.05, db: -14, rate: 16000, make: (s) => airHorn(s, [[0, 0.85]]) },
  'cue.horn2': { n: 1, len: 1.05, db: -14, rate: 16000, make: (s) => airHorn(s, [[0, 0.3], [0.44, 0.45]]) },
  // The feds: sirens a few streets away that turn a corner, and suddenly they are here.
  'cue.feds': {
    n: 1, len: 4, db: -14, rate: 12000,
    make(s) {
      const to = s.filter('lowpass', [[0, 800], [2.1, 1700], [2.5, 4200]], 0.8, s.room(1.1, 2000, 0.4));
      const near = [[0, 0.05], [1.2, 0.2], [2.3, 0.6], [2.8, 1], [3.5, 0.9], [3.95, 0.004]];
      const wail = [[0, 620], [0.7, 1250], [1.4, 640], [2.1, 1300], [2.4, 700]];
      for (let t = 2.55; t < 3.95; t += 0.3) wail.push([t, 1350], [t + 0.15, 720]); // the yelp
      s.tone({ wave: 'sawtooth', f: wail, env: near, g: 0.3, to });
      s.tone({ wave: 'square', f: wail.map(([t, f]) => [t, f * 1.006]), env: near, g: 0.16, to });
      // A second car, not quite together with the first.
      s.tone({ at: 0.5, wave: 'triangle', f: [[0, 1100], [0.8, 560], [1.6, 1150], [2.4, 600], [3.4, 1100]], env: [[0, 0.02], [2, 0.6], [3, 0.7], [3.4, 0.004]], g: 0.3, to });
      thump(s, { from: 240, to: 40, fall: 0.3, d: 0.8, g: 0.7, k: 4 });
      s.tone({ wave: 'sawtooth', f: [[0, note(41)], [3.8, note(37)]], env: [[0, 0.1], [0.05, 1], [3, 0.6], [3.9, 0.004]], g: 0.3, to: s.filter('lowpass', 420, 1.6) });
    },
  },

  // --------------------------------------------------------------------------------------------- pigeons

  flap: {
    n: 3, len: 0.13, db: -25,
    make(s, v) {
      const k = [1, 1.12, 0.9][v];
      s.noise({ color: 'pink', f: [[0, 700 * k], [0.05, 1500 * k], [0.12, 600 * k]], q: 0.8, env: [[0, 0.05], [0.03, 1], [0.12, 0.004]], g: 0.8 });
      slap(s, { at: 0.02, f: 2300 * k, d: 0.012, g: 0.35 });
    },
  },
  coo: {
    n: 2, len: 1.05, db: -23, rate: 11025,
    make(s, v) {
      const k = v ? 1.12 : 1;
      const throat = s.tremolo(21, 0.55, s.filter('lowpass', 900, 0.8));
      for (const [t, len, a, b, c] of [[0, 0.2, 300, 335, 310], [0.25, 0.5, 330, 420, 335], [0.8, 0.2, 320, 340, 300]]) {
        s.tone({ at: t, f: [[0, a * k], [len * 0.45, b * k], [len, c * k]], env: [[0, 0.02], [len * 0.35, 1], [len * 0.7, 0.7], [len, 0.004]], g: 0.6, to: throat });
        s.tone({ at: t, f: [[0, a * 2 * k], [len * 0.45, b * 2 * k], [len, c * 2 * k]], env: [[0, 0.02], [len * 0.35, 1], [len, 0.004]], g: 0.12, to: throat });
      }
    },
  },
  poop: {
    n: 1, len: 0.42, db: -21,
    make(s) {
      const lips = s.tremolo(46, 0.95, s.out, 'square');
      s.noise({ f: [[0, 520], [0.12, 820], [0.22, 430]], q: 2.4, env: [[0, 0.05], [0.03, 1], [0.24, 0.004]], g: 0.8, to: lips });
      s.tone({ at: 0.16, f: [[0, 2100], [0.24, 900]], env: [[0, 0.02], [0.04, 0.8], [0.25, 0.004]], g: 0.22 });
    },
  },
  splat: {
    n: 2, len: 0.32, db: -17.5,
    make(s, v) {
      const k = v ? 0.88 : 1;
      slap(s, { f: 1600 * k, q: 0.7, d: 0.035, g: 0.9 });
      squelch(s, { at: 0.01, len: 0.22, lo: 380 * k, hi: 1700 * k, n: 4, q: 6, g: 0.7, drops: 16 });
      thump(s, { from: 300 * k, to: 100, d: 0.06, g: 0.25 });
    },
  },

  // ------------------------------------------------------------------------------------------ menus and scores

  'ui.tap': {
    n: 1, len: 0.09, db: -26,
    make(s) {
      s.tone({ f: [[0, note(89)], [0.02, note(84)]], a: 0.001, d: 0.05, g: 0.6 });
      slap(s, { f: 2600, d: 0.005, g: 0.35 });
    },
  },
  'ui.back': {
    n: 1, len: 0.11, db: -26,
    make(s) {
      s.tone({ f: [[0, note(84)], [0.045, note(77)]], a: 0.001, d: 0.07, g: 0.6 });
      slap(s, { f: 1600, d: 0.005, g: 0.3 });
    },
  },
  'ui.toggle': {
    n: 1, len: 0.14, db: -26,
    make(s) {
      s.tone({ f: note(84), a: 0.001, d: 0.04, g: 0.5 });
      s.tone({ at: 0.05, f: note(89), a: 0.001, d: 0.06, g: 0.6 });
    },
  },
  'ui.error': {
    n: 1, len: 0.3, db: -24,
    make(s) {
      const lp = s.filter('lowpass', 1100, 1);
      for (const t of [0, 0.12]) s.tone({ at: t, wave: 'square', f: note(53), a: 0.004, h: 0.05, d: 0.05, g: 0.4, to: lp });
    },
  },
  'ui.join': {
    n: 1, len: 0.6, db: -21.5,
    make(s) {
      s.ring(note(77), VIBES, { d: 0.3, g: 0.6 });
      s.ring(note(84), VIBES, { at: 0.1, d: 0.45, g: 0.7 });
    },
  },
  'ui.leave': {
    n: 1, len: 0.6, db: -22,
    make(s) {
      s.ring(note(84), VIBES, { d: 0.3, g: 0.6 });
      s.ring(note(77), VIBES, { at: 0.1, d: 0.45, g: 0.7 });
    },
  },
  'ui.ready': {
    n: 1, len: 0.7, db: -20.5,
    make(s) {
      [77, 80, 84].forEach((n, i) => s.ring(note(n), VIBES, { at: i * 0.07, d: 0.42, g: 0.6 }));
    },
  },
  // Three short pips. Everybody knows what comes after them.
  'ui.count': {
    n: 1, len: 0.17, db: -18.5, rate: 16000,
    make(s) {
      s.tone({ f: note(84), a: 0.003, h: 0.1, d: 0.04, g: 0.6 });
      s.tone({ f: note(96), a: 0.003, h: 0.08, d: 0.05, g: 0.05 });
    },
  },
  // Seconds out: the bell of a boxing ring on top of a very large drum.
  'ui.fight': {
    n: 1, len: 1.5, db: -11.5,
    make(s) {
      const to = s.room(0.9, 5000, 0.28);
      thump(s, { from: 340, to: 46, fall: 0.1, d: 0.34, g: 0.6, k: 3.4 });
      slap(s, { type: 'highpass', f: 1500, d: 0.04, g: 0.7, to });
      const lp = s.filter('lowpass', [[0, 5200], [0.5, 800]], 1, to);
      for (const n of [41, 48, 53, 60, 65]) for (const cents of [-9, 8]) s.tone({ wave: 'sawtooth', f: note(n), cents, a: 0.004, h: 0.06, d: 0.6, g: 0.15, to: lp });
      for (const t of [0, 0.17]) {
        s.ring(note(84) * 0.998, [[1, 1, 1], [1.504, 0.4, 0.8], [2.02, 0.6, 0.7], [2.74, 0.6, 0.5], [3.76, 0.4, 0.35], [5.1, 0.28, 0.25]], { at: t, d: t ? 1.4 : 0.5, g: 0.42, to });
        slap(s, { at: t, type: 'highpass', f: 3500, d: 0.01, g: 0.5, to });
      }
    },
  },
  // A round to you: two rude stabs of horns and an 808 that slides down to the bottom.
  'ui.round': {
    n: 1, len: 1.7, db: -15.5,
    make(s) {
      const to = s.room(0.7, 4500, 0.25);
      for (const [at, len, chord] of [[0, 0.1, [60, 65, 68]], [0.16, 0.1, [60, 65, 68]], [0.4, 0.6, [61, 65, 68, 73]]]) {
        for (const n of chord) brass(s, n, { at, len, g: 0.34, bright: 3000, to });
        thump(s, { at, from: 300, to: 62, d: 0.16, g: 0.36 });
      }
      slide808(s, [[0, note(41)], [0.35, note(41)], [0.5, note(29)]], { at: 0.4, len: 1.1, g: 0.26 });
      s.ring(note(92), CHIME, { at: 0.4, d: 0.8, g: 0.14, to });
      s.noise({ at: 0.4, type: 'highpass', f: 6000, a: 0.002, d: 0.6, g: 0.1, to });
    },
  },
  // Unlucky. Two notes on a muted trombone.
  'ui.lose': {
    n: 1, len: 1.5, db: -17, rate: 16000,
    make(s) {
      womp(s, 0, 0.36, 60, 59.5);
      womp(s, 0.42, 0.9, 56, 54.5);
    },
  },
  'ui.draw': {
    n: 1, len: 1, db: -17, rate: 22050,
    make(s) {
      const to = s.room(0.6, 3500, 0.25);
      for (const n of [65, 70, 72]) brass(s, n, { at: 0, len: 0.6, g: 0.4, bright: 1900, to });
      thump(s, { from: 280, to: 66, d: 0.16, g: 0.4 });
    },
  },
  // The match is won: the air horn goes off, the tune is pulled up and rewound, and it drops again with everybody shouting.
  'ui.win': {
    n: 1, len: 4, db: -14, rate: 22050,
    make(s) {
      const to = s.room(0.9, 4500, 0.25);
      for (const [at, h] of [[0, 0.09], [0.17, 0.09], [0.34, 0.09], [0.51, 0.52]]) hornBlast(s, at, h, to);
      thump(s, { from: 310, to: 60, d: 0.2, g: 0.5 });
      rewind(s, 1.18, 0.86);
      // The drop.
      thump(s, { at: 2.12, from: 340, to: 46, fall: 0.1, d: 0.3, g: 0.7, k: 4 });
      slide808(s, [[0, note(41)], [0.7, note(41)], [0.95, note(29)]], { at: 2.12, len: 1.6, g: 0.32 });
      for (const n of [53, 60, 65, 69, 72]) brass(s, n, { at: 2.12, len: 0.9, g: 0.26, bright: 3000, to });
      for (const [at, h] of [[2.12, 0.09], [2.3, 0.7]]) hornBlast(s, at, h, to, 0.8);
      s.noise({ at: 2.12, type: 'highpass', f: 5500, a: 0.002, d: 1.2, g: 0.13, to });
      cheer(s, { at: 1.95, len: 2, g: 0.42 });
    },
  },
  'ui.beaten': {
    n: 1, len: 2.4, db: -16, rate: 16000,
    make(s) {
      womp(s, 0, 0.34, 65, 64.7);
      womp(s, 0.4, 0.34, 64, 63.7);
      womp(s, 0.8, 0.34, 63, 62.7);
      womp(s, 1.2, 1.1, 62, 60.8, 6.5);
    },
  },

  // ------------------------------------------------------------------------------------- odd noises off stage

  // Somebody comes in, or thinks better of it: the bell on the door.
  'far.bell': {
    n: 2, len: 0.9, db: -30,
    make(s, v) {
      const to = s.room(0.4, 4500, 0.5);
      for (const [at, g] of v ? [[0, 1], [0.13, 0.6], [0.3, 0.35]] : [[0, 1], [0.09, 0.5]]) s.ring(2480 * s.r(0.985, 1.015), BELL.slice(1, 8), { at, d: 0.42, g: 0.3 * g, to });
    },
  },
  // The long knife being put to the steel, twice, by a man who is not looking at it.
  'far.knife': {
    n: 2, len: 0.75, db: -31,
    make(s, v) {
      const to = s.room(0.35, 4500, 0.4);
      for (const at of [0, 0.3]) {
        s.noise({ at, f: [[0, 3000], [0.2, v ? 6400 : 5600]], q: 4, env: [[0, 0.03], [0.14, 1], [0.22, 0.004]], g: 0.5, to });
        s.ring(3300, KATANA, { at: at + 0.12, a: 0.02, d: 0.25, g: 0.16, to });
      }
    },
  },
  // Streets away and going to somebody else: it wails, yelps at a junction, and is gone.
  'far.siren': {
    n: 1, len: 5, db: -33, rate: 8000,
    make(s) {
      const to = s.filter('lowpass', 1500, 0.7, s.room(1.2, 1100, 0.7));
      const swell = s.amp({ env: [[0, 0.02], [1.6, 0.9], [2.6, 1], [4.8, 0.01]], to }).node;
      const cry = [[0, 700], [0.6, 1220], [1.3, 640], [1.9, 1210], [2.4, 640]];
      for (let t = 2.55; t < 3.5; t += 0.32) cry.push([t, 1180], [t + 0.16, 700]);
      cry.push([3.9, 1120], [4.8, 560]);
      s.tone({ wave: 'triangle', f: cry, a: 0.03, h: 4.6, d: 0.2, g: 0.5, to: swell });
    },
  },
  // A dog on a balcony with opinions.
  'far.dog': {
    n: 2, len: 1.5, db: -32, rate: 11025,
    make(s, v) {
      const to = s.filter('lowpass', 1900, 0.7, s.room(1, 1700, 0.6));
      for (const [at, k] of v ? [[0, 1], [0.24, 1.05], [0.62, 0.95]] : [[0, 0.85], [0.38, 0.88]]) {
        const f = 330 * k;
        for (const [m, q, g] of [[720, 3, 1], [1350, 4, 0.6]]) {
          s.tone({ at, wave: 'sawtooth', f: [[0, f * 0.8], [0.04, f * 1.35], [0.14, f * 0.7]], env: [[0, 0.03], [0.025, 1], [0.08, 0.6], [0.15, 0.004]], g, to: s.filter('bandpass', m * k, q, to) });
        }
        s.noise({ at, f: 1100, q: 1, a: 0.006, d: 0.08, g: 0.35, to });
      }
    },
  },
  // A moped with a hole in its exhaust, along the road behind the flats.
  'far.moped': {
    n: 1, len: 4.2, db: -33, rate: 8000,
    make(s) {
      const to = s.filter('lowpass', 1300, 0.8, s.room(0.9, 1100, 0.5));
      const env = [[0, 0.01], [1.5, 0.6], [2.1, 1], [2.7, 0.5], [4.1, 0.004]];
      const f = [[0, 150], [1, 205], [1.15, 168], [2.1, 214], [2.5, 186], [4.1, 176]];
      const pops = s.amp({ env, to }).node;
      const buzz = s.tone({ wave: 'sawtooth', f, a: 0.02, h: 3.9, d: 0.2, g: 0.45, to: s.filter('bandpass', 620, 1.1, pops) });
      s.lfo(buzz.detune, 23, 60);
      s.noise({ f: 480, q: 1, a: 0.02, h: 3.9, d: 0.2, g: 0.3, to: s.tremolo(41, 0.8, pops) });
    },
  },
  // Somebody else's football against somebody else's wall.
  'far.ball': {
    n: 2, len: 1.7, db: -32, rate: 11025,
    make(s, v) {
      const to = s.room(0.8, 1800, 0.6);
      bounces(s, v ? [0, 0.52, 0.93, 1.22, 1.42] : [0, 0.6, 1.02], (at, g, k) => {
        s.tone({ at, f: [[0, 250 * k], [0.05, 165 * k]], a: 0.002, d: 0.13, g: 0.7 * g, to });
        s.ring(930 * k, ALLOY, { at, d: 0.06, g: 0.12 * g, to });
        slap(s, { at, f: 900, d: 0.02, g: 0.4 * g, to });
      });
    },
  },
  // "Oi!", more or less, from the fourth floor. No words, only the tune of them.
  'far.shout': {
    n: 2, len: 1.6, db: -33, rate: 11025,
    make(s, v) {
      const to = s.filter('lowpass', 1900, 0.7, s.echoes([[0.19, 0.4], [0.31, 0.22]], 1300, s.room(1, 1500, 0.5)));
      const f0 = v ? 285 : 190;
      talker(s, { t0: 0, f0, vowels: [[500, 860], [390, 1950], [640, 1190]], times: v ? [[0, 0.2], [0.21, 0.42], [0.72, 0.3]] : [[0, 0.16], [0.17, 0.5], [0.8, 0.36]], g: 0.8, to });
    },
  },
  'far.gull': {
    n: 1, len: 1.7, db: -32, rate: 16000,
    make(s) {
      const to = s.filter('bandpass', 1700, 1.1, s.room(0.9, 2600, 0.5));
      [[0, 0.42], [0.5, 0.26], [0.82, 0.22], [1.1, 0.2]].forEach(([t, len]) => {
        s.tone({ at: t, wave: 'sawtooth', f: [[0, 760], [len * 0.25, 1130], [len, 720]], env: [[0, 0.03], [len * 0.25, 1], [len * 0.7, 0.6], [len, 0.004]], g: 0.4, to });
      });
    },
  },
  'far.drip': {
    n: 3, len: 0.75, db: -31, rate: 16000,
    make(s, v) {
      const to = s.room(0.7, 3800, 0.55);
      const f = [760, 980, 640][v];
      s.tone({ f: [[0, f], [0.045, f * 2.3]], a: 0.002, d: 0.06, g: 0.7, to });
      slap(s, { f: 3200, d: 0.004, g: 0.25, to });
    },
  },
  // Big Ben ticks slowly: the beat of a four-metre pendulum.
  'far.tick': {
    n: 2, len: 0.5, db: -27, rate: 16000,
    make(s, v) {
      const to = s.room(0.5, 2200, 0.35);
      const k = v ? 0.8 : 1;
      s.ring(690 * k, WOOD, { d: 0.06, g: 0.8, to });
      s.ring(2300 * k, STEEL.slice(0, 4), { d: 0.05, g: 0.24, to });
      thump(s, { from: 260 * k, to: 110, fall: 0.02, d: 0.07, g: 0.3 });
    },
  },
  'far.car': {
    n: 2, len: 2.6, db: -29, rate: 11025,
    make(s, v) {
      const env = [[0, 0.01], [1, 0.35], [1.35, 1], [1.7, 0.4], [2.5, 0.006]];
      s.noise({ color: 'pink', f: [[0, 700], [1.35, 1100], [2.5, 480]], q: 0.7, env, g: 0.8 });
      const f = v ? 118 : 96;
      s.tone({ wave: 'sawtooth', f: [[0, f * 1.07], [1.2, f * 1.06], [1.5, f * 0.94], [2.5, f * 0.93]], env, g: 0.25, to: s.filter('lowpass', 420) });
    },
  },
  'far.toot': {
    n: 1, len: 0.8, db: -33, rate: 11025,
    make(s) {
      const to = s.filter('lowpass', 1500, 0.8, s.room(0.6, 1200, 0.6));
      for (const [t, h] of [[0, 0.09], [0.2, 0.22]]) for (const f of [392, 494]) s.tone({ at: t, wave: 'sawtooth', f, a: 0.01, h, d: 0.06, g: 0.3, to });
    },
  },

  // ---------------------------------------------------------------------------------------------- loops

  // Winding up a heavy blow: straining rope and held breath. Played faster and louder as the charge grows.
  'loop.wind': {
    n: 1, loop: 0.75, db: -23, rate: 16000,
    make(s) {
      s.noise({ f: 900, q: 1.6, g: 0.4, to: s.tremolo(24, 0.7) });
      s.tone({ wave: 'sawtooth', f: s.fit(88), g: 0.45, to: s.filter('bandpass', 620, 3, s.tremolo(24, 0.5)) });
      s.tone({ f: s.fit(233), g: 0.12 });
      s.tone({ f: s.fit(349), g: 0.1 });
    },
  },
  // The disc cutter: a big, badly kept two-stroke, ticking over...
  'loop.idle': {
    n: 1, loop: 1, db: -20, rate: 16000,
    make(s) {
      const shell = s.filter('peaking', 420, 1.4, s.filter('highpass', 100));
      shell.gain.value = 8;
      s.every((t0) => {
        for (let i = 0; i < 27; i++) {
          const at = t0 + (i / 27) * s.loop + s.r(-0.0032, 0.0032) + 0.0034;
          const g = s.r(0.55, 1) * (i % 5 === 4 ? 0.35 : 1);
          s.tone({ at, f: [[0, 235], [0.02, 88]], a: 0.0015, d: 0.036, g: g * 0.6, to: shell });
          s.noise({ at, f: 1500, q: 0.6, a: 0.001, d: 0.017, g: g * 0.7, to: shell });
        }
      });
      s.noise({ f: 2600, q: 1, g: 0.05 });
      s.tone({ f: s.fit(1240), g: 0.015 }); // the disc, still turning
    },
  },
  // ... and flat out: the engine howls, and above it the thin scream of the disc.
  'loop.rev': {
    n: 1, loop: 0.5, db: -13.5,
    make(s) {
      const f = s.fit(196);
      const shell = s.filter('peaking', 1050, 1, s.filter('highpass', 170, 0.8));
      shell.gain.value = 10;
      const howl = s.drive(3.5, 0.55, shell);
      const main = s.tone({ wave: 'sawtooth', f, g: 0.45, to: howl });
      s.lfo(main.detune, 6, 22);
      s.tone({ wave: 'sawtooth', f: s.fit(f / 2), g: 0.26, to: howl });
      s.tone({ wave: 'square', f: s.fit(f * 1.02), g: 0.14, to: shell });
      s.noise({ f: 900, q: 0.8, g: 0.26, to: s.tremolo(98, 0.7, shell, 'square') });
      const disc = s.tone({ wave: 'triangle', f: s.fit(2790), g: 0.13 });
      s.lfo(disc.detune, 14, 35);
      s.noise({ f: 5200, q: 1.4, g: 0.26, to: s.tremolo(46, 0.5) });
    },
  },
  // Eight carriages that do not stop here: roar, wheels over joints, and the rails singing.
  'loop.train': {
    n: 1, loop: 1.2, db: -12,
    make(s) {
      s.noise({ color: 'pink', f: 420, q: 0.6, g: 0.34 });
      s.noise({ f: 2300, q: 0.7, g: 0.2, to: s.tremolo(5, 0.35) });
      const rail = s.tone({ f: s.fit(1870), g: 0.05 });
      s.lfo(rail.detune, 2.5, 25);
      s.tone({ wave: 'sawtooth', f: s.fit(87), g: 0.2, to: s.filter('bandpass', 380, 0.8) });
      s.every((t0) => {
        for (const [t, g] of [[0.05, 1], [0.135, 0.8], [0.65, 1], [0.735, 0.8]]) {
          thump(s, { at: t0 + t, from: 300, to: 90, fall: 0.03, d: 0.1, g: 0.5 * g });
          slap(s, { at: t0 + t, f: 1700, q: 0.6, d: 0.045, g: 1.4 * g });
          s.ring(640, PLATE.slice(0, 5), { at: t0 + t, d: 0.09, g: 0.24 * g });
        }
      });
    },
  },
  'loop.rumble': {
    n: 1, loop: 2, db: -18, rate: 8000,
    make(s) {
      s.noise({ color: 'pink', type: 'lowpass', f: 190, g: 0.55, to: s.tremolo(3.5, 0.3) });
      s.noise({ f: 360, q: 0.9, g: 0.5, to: s.tremolo(7.5, 0.5) });
      s.tone({ f: s.fit(47), g: 0.4, to: s.drive(3, 0.3) });
      s.tone({ f: s.fit(63.5), g: 0.3, to: s.drive(3, 0.3) });
    },
  },
  // The bascules: motors, cogs, and a thousand tonnes of Victorian steel complaining.
  'loop.machine': {
    n: 1, loop: 2, db: -18, rate: 11025,
    make(s) {
      for (const [f, g] of [[98, 0.16], [147, 0.12], [196, 0.14], [294, 0.12]]) s.tone({ wave: 'triangle', f: s.fit(f), g });
      const groan = s.tone({ wave: 'sawtooth', f: s.fit(131), g: 0.34, to: s.filter('bandpass', 520, 2.5) });
      s.lfo(groan.detune, 0.5, 160);
      s.noise({ f: 1100, q: 0.8, g: 0.12 });
      s.every((t0) => {
        for (let i = 0; i < 16; i++) {
          const at = t0 + (i / 16) * s.loop + 0.004;
          s.ring(470 * s.r(0.97, 1.03), PLATE.slice(0, 5), { at, d: 0.06, g: i % 4 ? 0.14 : 0.26 });
          slap(s, { at, f: 1300, d: 0.018, g: i % 4 ? 0.24 : 0.5 });
        }
      });
    },
  },
  // A clock hand as long as a bus going by at knee height.
  'loop.sweep': {
    n: 1, loop: 1.5, db: -17, rate: 11025,
    make(s) {
      s.noise({ color: 'pink', f: 420, q: 1.1, g: 0.8, to: s.tremolo(5.4, 0.35) });
      s.noise({ f: 1200, q: 1.4, g: 0.22, to: s.tremolo(8, 0.5) });
      s.tone({ f: s.fit(87.3), g: 0.2, to: s.drive(3, 0.3) });
      s.tone({ f: s.fit(130.8), g: 0.14 });
      s.tone({ f: s.fit(207.6), g: 0.12, to: s.tremolo(4, 0.6) });
    },
  },
  // A steel beam coming at head height, at seventeen metres a second.
  'loop.sign': {
    n: 1, loop: 1, db: -15.5, rate: 16000,
    make(s) {
      s.noise({ color: 'pink', f: 620, q: 0.8, g: 0.7, to: s.tremolo(13, 0.4) });
      s.noise({ f: 2300, q: 1.2, g: 0.2, to: s.tremolo(9, 0.5) });
      for (const f of [174.6, 261.6, 277.2]) s.tone({ wave: 'triangle', f: s.fit(f), g: 0.09 });
    },
  },
  // The cordon: sirens streets away that never stop, idling engines, and a radio nobody can make out.
  'loop.feds': {
    n: 1, loop: 4, db: -25, rate: 8000,
    make(s) {
      const far = s.filter('lowpass', 1500, 0.7, s.room(1.1, 1300, 0.6));
      for (const [f, hz, depth, g] of [[930, 0.25, 330, 0.34], [860, 0.5, 280, 0.2]]) {
        const cry = s.tone({ wave: 'triangle', f: s.fit(f), g, to: far });
        s.lfo(cry.frequency, hz, depth, 'triangle');
      }
      for (const [f, g] of [[52, 0.2], [104, 0.14], [155.5, 0.1]]) s.tone({ wave: 'triangle', f: s.fit(f), g, to: s.drive(3, 0.3) });
      radio(s, [[0.5, 0.7], [2.6, 0.9]], 0.3);
    },
  },
  // Out of bounds: one car right on top of you, yelping, and the radio is talking about you.
  'loop.nicked': {
    n: 1, loop: 1.6, db: -15.5, rate: 16000,
    make(s) {
      const horn = s.filter('peaking', 1300, 1, s.filter('lowpass', 4200, 0.8));
      horn.gain.value = 7;
      for (const [wave, g] of [['sawtooth', 0.22], ['square', 0.12]]) {
        const cry = s.tone({ wave, f: s.fit(1010), g, to: horn });
        s.lfo(cry.frequency, 2.5, 350, 'triangle');
      }
      s.tone({ f: s.fit(note(41)), g: 0.4, to: s.drive(3, 0.5, s.tremolo(2.5, 0.9)) });
      radio(s, [[0.15, 0.6], [0.95, 0.45]], 0.5);
    },
  },

  // Late at the kebab shop: two fridges, the grill, a tired fan, and a few people who are not going home yet.
  'air.shop': {
    n: 1, loop: 6, db: -33, rate: 11025,
    make(s) {
      for (const [f, g] of [[100, 0.09], [150, 0.04], [200, 0.09], [300, 0.07], [400, 0.045]]) s.tone({ f: s.fit(f), g });
      s.tone({ f: s.fit(101), g: 0.05 });
      const grill = s.bus(1);
      s.lfo(grill.gain, 0.3333, 0.3);
      s.lfo(grill.gain, 0.8333, 0.2);
      s.noise({ type: 'highpass', f: 2700, g: 0.17, to: grill });
      s.every((t0) => s.grains({ at: t0, len: s.loop - 0.03, n: 520, d: [0.0006, 0.003], fade: 0, g: 0.55, to: grill }));
      s.noise({ color: 'pink', f: 420, q: 0.7, g: 0.16, to: s.tremolo(11, 0.25) });
      murmur(s, 4, 0.55);
    },
  },
  // Dusk after rain: the city a long way off, wind between the blocks, a lamp that hums, and gutters still dripping.
  'air.estate': {
    n: 1, loop: 6, db: -34, rate: 11025,
    make(s) {
      s.noise({ color: 'pink', type: 'lowpass', f: 330, g: 0.5, to: s.tremolo(0.1667, 0.3) });
      const wind = s.noise({ color: 'pink', f: 560, q: 1.3, g: 0.36, to: s.tremolo(0.3333, 0.8) });
      s.lfo(wind.frequency, 0.1667, 200);
      s.noise({ type: 'highpass', f: 2900, g: 0.045, to: s.tremolo(0.5, 0.4) }); // tyres on a wet road
      for (const [f, g] of [[100, 0.05], [200, 0.045], [300, 0.02]]) s.tone({ f: s.fit(f), g });
      s.every((t0) => {
        for (let i = 0; i < 13; i++) {
          const f = s.r(900, 2300);
          s.tone({ at: t0 + ((i + s.r(0.05, 0.85)) / 13) * s.loop * 0.98, f: [[0, f], [0.03, f * 1.8]], a: 0.002, d: 0.045, g: s.r(0.05, 0.2) });
        }
      });
    },
  },
  'air.bridge': {
    n: 1, loop: 6, db: -33, rate: 11025,
    make(s) {
      const wind = s.noise({ color: 'pink', f: 460, q: 0.9, g: 0.7, to: s.tremolo(0.3333, 0.6) });
      s.lfo(wind.frequency, 0.5, 150);
      const reeds = s.noise({ f: 760, q: 7, g: 0.12, to: s.tremolo(0.1667, 0.9) });
      s.lfo(reeds.frequency, 0.3333, 130);
      s.noise({ type: 'lowpass', f: 190, g: 0.25 });
      // Water slapping at the piers.
      s.every((t0) => {
        for (let i = 0; i < 9; i++) {
          const at = t0 + ((i + s.r(0.1, 0.8)) / 9) * s.loop * 0.97;
          const f = s.r(420, 900);
          s.noise({ at, f: [[0, f], [0.16, f * 1.7]], q: 2.2, env: [[0, 0.02], [0.05, 1], [0.24, 0.004]], g: s.r(0.12, 0.3) });
        }
      });
    },
  },
  'air.tube': {
    n: 1, loop: 4, db: -34, rate: 8000,
    make(s) {
      for (const [f, g] of [[50, 0.12], [100, 0.3], [150, 0.14], [200, 0.22], [300, 0.14], [600, 0.05]]) s.tone({ f: s.fit(f), g });
      s.tone({ f: s.fit(100.5), g: 0.14 });
      s.noise({ color: 'pink', f: 480, q: 0.6, g: 0.6 });
      s.noise({ f: 2700, q: 1.2, g: 0.05, to: s.tremolo(0.5, 0.5) });
    },
  },
  'air.ben': {
    n: 1, loop: 6, db: -32, rate: 11025,
    make(s) {
      const wind = s.noise({ color: 'pink', f: 560, q: 1, g: 0.6, to: s.tremolo(0.3333, 0.7) });
      s.lfo(wind.frequency, 0.1667, 230);
      for (const [f, hz, g] of [[640, 0.3333, 0.26], [905, 0.5, 0.16]]) {
        const howl = s.noise({ f, q: 13, g, to: s.tremolo(hz, 0.95) });
        s.lfo(howl.frequency, hz * 0.5, f * 0.2);
      }
      s.noise({ type: 'lowpass', f: 160, g: 0.25 });
    },
  },
  'air.bus': {
    n: 1, loop: 3, db: -28, rate: 16000,
    make(s) {
      // Three diesels that never quite agree.
      for (const [f, g] of [[41, 0.42], [44.3, 0.32], [38.3, 0.3]]) {
        const o = s.tone({ wave: 'sawtooth', f: s.fit(f), g, to: s.filter('bandpass', 260, 0.7) });
        s.lfo(o.detune, 1, 12);
      }
      s.noise({ color: 'pink', f: 700, q: 0.6, g: 0.4 });
      s.noise({ type: 'highpass', f: 3600, g: 0.1 }); // rain and wet tyres
      s.noise({ f: 1500, q: 2, g: 0.06, to: s.tremolo(12.3333, 0.8) });
      s.every((t0) => s.grains({ at: t0, len: s.loop - 0.02, n: 260, d: [0.0008, 0.003], fade: 0, g: 0.3 }));
    },
  },
});

// ------------------------------------------------------------------------------------------------
// Turns used by more than one recipe

/** A blade stuck in a beam, quivering: the note trembles fast at first, then slower as it dies. */
function shiver(s, { at, f, len, g }) {
  const gate = s.bus(0.5);
  const beat = s.lfo(gate.gain, 1, 0.5, 'triangle');
  const rate = [[0, 27], [len, 13]];
  s.path(beat.frequency, rate, at);
  for (const [ratio, level, last] of [[1, 1, 1], [2.71, 0.55, 0.7], [5.2, 0.3, 0.45], [8.4, 0.14, 0.3]]) {
    const o = s.tone({ at, f: f * ratio, a: 0.002, d: len * 1.15 * last, g: g * level, to: gate });
    const bend = s.lfo(o.detune, 1, 38, 'triangle');
    s.path(bend.frequency, rate, at);
  }
}

/** One note of a trombone with a plunger over its bell, sagging from n to m. */
function womp(s, at, len, n, m, shake = 0) {
  const wah = s.filter('bandpass', [[0, 420], [len * 0.35, 1150], [len, 460]], 1.5, s.out, at);
  for (const cents of [-6, 6]) {
    const o = s.tone({ at, wave: 'sawtooth', f: [[0, note(n - 0.5)], [0.05, note(n)], [len, note(m)]], cents, env: [[0, 0.03], [0.04, 1], [len * 0.75, 0.75], [len, 0.004]], g: 0.4, to: wah });
    if (shake) s.lfo(o.detune, shake, 45);
  }
}

/** Air horns: three reeds a chord apart, forced through trumpets. */
function airHorn(s, blasts) {
  const bell = s.filter('peaking', 1250, 1.1, s.filter('lowpass', 4200, 0.8, s.room(0.5, 2400, 0.22)));
  bell.gain.value = 9;
  for (const [at, h] of blasts) {
    for (const [n, g] of [[56, 0.34], [60, 0.3], [63, 0.26]]) {
      const f = note(n);
      s.tone({ at, wave: 'sawtooth', f: [[0, f * 0.93], [0.05, f], [h, f], [h + 0.12, f * 0.95]], cents: s.r(-9, 9), a: 0.014, h, d: 0.13, g, to: bell });
    }
    s.noise({ at, f: 1900, q: 0.7, a: 0.01, h, d: 0.1, g: 0.05, to: bell });
  }
}

/** One voice in a crowd: a buzz shaped by the two hollows of a mouth that keeps moving. */
function talker(s, { t0, f0, vowels, times, g, to }) {
  const [f1, f2] = [0, 1].map((k) => s.filter('bandpass', vowels.map((v, i) => [times[i][0], v[k]]), k ? 7 : 5, s.bus(k ? 0.6 : 1, to), t0));
  const env = [[0, 0.002]];
  const pitch = [[0, f0]];
  times.forEach(([t, len], i) => {
    env.push([t, 0.004], [t + len * 0.3, 1], [t + len * 0.7, 0.7], [t + len, 0.004]);
    pitch.push([t + len * 0.5, f0 * (1.12 - 0.2 * ((i % 5) / 5)) * s.r(0.94, 1.08)]);
  });
  for (const f of [f1, f2]) s.tone({ at: t0, wave: 'sawtooth', f: pitch, env, g, to: f });
}

const VOWELS = [[640, 1190], [530, 1840], [390, 1990], [570, 840], [440, 1020], [490, 1350], [300, 870]];

/** The far end of a busy room: `people` talking at once, none of them making sense. */
function murmur(s, people, level) {
  const to = s.filter('lowpass', 1500, 0.7, s.room(0.5, 1700, 0.6, s.bus(level)));
  s.every((t0) => {
    for (let i = 0; i < people; i++) {
      const times = [];
      const vowels = [];
      let t = s.r(0.03, 0.5);
      while (t < s.loop - 0.4) {
        const len = s.r(0.11, 0.26);
        times.push([t, len]);
        vowels.push(VOWELS[Math.floor(s.rnd() * VOWELS.length)]);
        t += len + (s.rnd() < 0.16 ? s.r(0.25, 0.9) : s.r(0.01, 0.05));
      }
      talker(s, { t0, f0: i % 3 ? s.r(92, 145) : s.r(175, 235), vowels, times, g: s.r(0.25, 0.6), to });
    }
  });
}

/** A radio on somebody's shoulder: a click, a voice squeezed flat, a click. `calls` = [[when, how long], ...] in a loop. */
function radio(s, calls, g) {
  const to = s.filter('bandpass', 1900, 1.3, s.bus(g));
  s.every((t0) => {
    for (const [at, len] of calls) {
      const times = [];
      const vowels = [];
      for (let t = 0.06; t < len - 0.1; t += times[times.length - 1][1] + 0.02) {
        times.push([t, s.r(0.08, 0.16)]);
        vowels.push(VOWELS[Math.floor(s.rnd() * VOWELS.length)]);
      }
      talker(s, { t0: t0 + at, f0: s.r(120, 150), vowels, times, g: 1.6, to });
      s.noise({ at: t0 + at, f: 2300, q: 0.9, env: [[0, 0.1], [0.01, 1], [0.04, 0.25], [len - 0.05, 0.25], [len - 0.02, 1], [len, 0.004]], g: 0.4, to });
    }
  });
}

/** An 808: a sine too low for a phone, driven until its overtones carry it there. `f` is a path of pitches. */
function slide808(s, f, { at = 0, len, g }) {
  const to = s.drive(4, g, s.filter('lowpass', 1400, 0.7));
  s.tone({ at, f, a: 0.004, h: len * 0.45, d: len * 0.8, g: 0.9, to });
}

/** One blast of a dancehall air horn: three trumpets on nearly the same note, falling off its end. */
function hornBlast(s, at, h, to, g = 1) {
  const bell = s.filter('peaking', 1500, 1, s.filter('highpass', 350, 0.8, s.bus(g, to)));
  bell.gain.value = 9;
  for (const [n, cents, level] of [[72, 0, 0.3], [72, 28, 0.22], [77, -12, 0.2], [68, 9, 0.14]]) {
    const f = note(n);
    s.tone({ at, wave: 'sawtooth', f: [[0, f * 0.86], [0.03, f], [h + 0.02, f], [h + 0.09, f * 0.9]], cents, a: 0.008, h, d: 0.09, g: level, to: bell });
  }
}

/** A record pulled back by hand: the groove squeals upwards, stutters, and stops dead. */
function rewind(s, at, len) {
  const scrub = s.tremolo(19, 0.5);
  const env = [[0, 0.05], [0.04, 1], [len * 0.8, 0.8], [len, 0.004]];
  const path = [[0, 160], [len * 0.12, 700], [len * 0.2, 380], [len * 0.62, 2600], [len * 0.7, 1500], [len, 3600]];
  s.tone({ at, wave: 'sawtooth', f: path, env, g: 0.24, to: s.filter('bandpass', 1500, 0.8, scrub) });
  s.tone({ at, wave: 'square', f: path.map(([t, f]) => [t, f * 1.19]), env, g: 0.12, to: s.filter('bandpass', 2000, 0.8, scrub) });
  s.noise({ at, f: path.map(([t, f]) => [t, f * 1.8]), q: 1.6, env, g: 0.4, to: scrub });
  slap(s, { at: at + len, f: 900, d: 0.03, g: 0.7 });
}

/** "Ohhhh!" Everybody at once, sliding down from how high they started. */
function ohh(s, { at, len, g }) {
  const to = s.room(0.7, 2400, 0.35, s.bus(g));
  const env = [[0, 0.02], [len * 0.12, 1], [len * 0.5, 0.75], [len, 0.004]];
  for (let i = 0; i < 7; i++) {
    const f0 = i % 3 ? s.r(150, 225) : s.r(250, 330);
    const start = s.r(0, 0.06);
    for (const [f, q, level] of [[s.r(470, 560), 4, 1], [s.r(820, 960), 6, 0.6]]) {
      s.tone({ at: at + start, wave: 'sawtooth', f: [[0, f0 * 0.9], [len * 0.15, f0 * 1.2], [len * 0.9, f0 * 0.72]], env, g: 0.24 * level, to: s.filter('bandpass', f, q, to) });
    }
  }
}

/** "Wheeeey!" A lot of open mouths and a bit of clapping. */
function cheer(s, { at = 0, len, g, lp = 2600 }) {
  const to = s.filter('lowpass', lp, 0.7, s.room(0.8, 2600, 0.4, s.bus(g)));
  const env = [[0, 0.01], [len * 0.16, 0.9], [len * 0.45, 0.7], [len, 0.004]];
  for (let i = 0; i < 9; i++) {
    const f0 = i % 3 ? s.r(170, 260) : s.r(280, 390);
    const start = s.r(0, 0.14);
    const voice = [s.filter('bandpass', s.r(560, 720), 4, to), s.filter('bandpass', s.r(1350, 1900), 6, s.bus(0.7, to))];
    for (const f of voice) {
      const o = s.tone({ at: at + start, wave: 'sawtooth', f: [[0, f0 * 0.8], [len * 0.2, f0 * 1.18], [len * 0.9, f0 * 0.82]], env, g: 0.24, to: f });
      s.lfo(o.detune, s.r(4.5, 6.5), 28);
    }
  }
  s.noise({ at, f: 1300, q: 0.7, env, g: 0.35, to });
  s.grains({ at: at + 0.25, len: len * 0.7, n: 110, d: [0.004, 0.012], fade: 0.7, g: 0.45, to: s.filter('bandpass', 1500, 0.8, s.bus(g)) });
}

Object.assign(SOUNDS, townSounds({ murmur, ohh, cheer, footstep, slap, thump, slide808, WOOD, PLATE })); // Camlock, see town-sounds.js
