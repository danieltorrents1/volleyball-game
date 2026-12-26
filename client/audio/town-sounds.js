// The sounds of Camlock, made with the same tools as all the others (synth.js); sounds.js puts them with the rest and hands over the
// helpers they share. Quiet, all of them: a town one can listen to for an hour. Where and when each is heard is in district.js.
const WALL = 300; // Hz that come through a door or a brick wall: of music only the bass is left

export const townSounds = ({ murmur, ohh, cheer, footstep, slap, thump, slide808, WOOD, PLATE }) => ({
  // Evening over the roofs: the city far off, tyres on the high road, the hum of lamps.
  'air.town': {
    n: 1, loop: 6, db: -36, rate: 11025,
    make(s) {
      s.noise({ color: 'pink', type: 'lowpass', f: 260, g: 0.6, to: s.tremolo(0.1667, 0.35) });
      const wind = s.noise({ color: 'pink', f: 480, q: 1.1, g: 0.3, to: s.tremolo(0.3333, 0.8) });
      s.lfo(wind.frequency, 0.1667, 150);
      s.noise({ f: 1900, q: 0.8, g: 0.05, to: s.tremolo(0.1667, 0.9) });
      for (const [f, g] of [[100, 0.035], [200, 0.03], [300, 0.012]]) s.tone({ f: s.fit(f), g });
    },
  },
  // Water that falls through the gaps of old gates, into a deep brick chamber.
  'loop.lock': {
    n: 1, loop: 5, db: -30, rate: 16000,
    make(s) {
      s.noise({ f: 950, q: 0.5, g: 0.5, to: s.tremolo(0.6, 0.25) });
      s.noise({ type: 'highpass', f: 2600, g: 0.2, to: s.tremolo(1.4, 0.35) });
      s.noise({ color: 'pink', type: 'lowpass', f: 210, g: 0.5 });
      s.every((t0) => {
        for (let i = 0; i < 26; i++) {
          const f = s.r(500, 1500);
          s.tone({ at: t0 + ((i + s.r(0.05, 0.85)) / 26) * s.loop * 0.98, f: [[0, f], [0.035, f * 1.7]], a: 0.002, d: 0.05, g: s.r(0.05, 0.2) });
        }
      });
    },
  },
  // The canal itself hardly moves: now and then it licks at a boat.
  'loop.canal': {
    n: 1, loop: 6, db: -37, rate: 11025,
    make(s) {
      s.noise({ type: 'lowpass', f: 240, g: 0.12, to: s.tremolo(0.3333, 0.6) });
      s.every((t0) => {
        for (let i = 0; i < 7; i++) {
          const at = t0 + ((i + s.r(0.1, 0.75)) / 7) * s.loop * 0.96;
          const f = s.r(300, 640);
          s.noise({ at, f: [[0, f], [0.2, f * 1.6]], q: 2.6, env: [[0, 0.02], [0.07, 1], [0.32, 0.004]], g: s.r(0.14, 0.34) });
        }
      });
    },
  },
  // People who stand about and talk.
  'loop.market': { n: 1, loop: 7, db: -33, rate: 11025, make: (s) => murmur(s, 7, 0.5) },
  // Those round the Cage talk louder, and all at once.
  'loop.crowd': {
    n: 1, loop: 6, db: -31, rate: 11025,
    make(s) {
      murmur(s, 13, 0.5);
      s.noise({ f: 900, q: 0.7, g: 0.05, to: s.tremolo(0.5, 0.6) });
    },
  },
  // Through the door of the gym: four to the floor, and somebody who works the heavy bag against the beat.
  'loop.gym': {
    n: 1, loop: 4, db: -33, rate: 8000,
    make(s) {
      const wall = s.filter('lowpass', WALL, 0.8, s.room(0.5, 500, 0.5));
      s.every((t0) => {
        for (let i = 0; i < 8; i++) {
          s.tone({ at: t0 + i * 0.5, f: [[0, 118], [0.05, 52]], a: 0.003, h: 0.03, d: 0.16, g: 0.8, to: wall });
          s.tone({ at: t0 + i * 0.5 + 0.25, wave: 'sawtooth', f: [55, 55, 65.4, 49][i >> 1], a: 0.01, h: 0.1, d: 0.1, g: 0.22, to: wall });
        }
        for (const [at, g] of [[0.62, 0.7], [0.86, 0.5], [2.14, 0.8], [2.4, 0.45], [2.58, 0.9]]) {
          s.noise({ at: t0 + at, f: 240, q: 0.9, a: 0.002, d: 0.09, g: g * 0.6 });
          s.tone({ at: t0 + at, f: [[0, 130], [0.06, 70]], a: 0.002, d: 0.1, g: g * 0.35 });
        }
      });
    },
  },
  // Behind the red lamp of the studio: a low line that slides, and three sad notes over it.
  'loop.studio': {
    n: 1, loop: 7, db: -34, rate: 8000,
    make(s) {
      const step = 0.4375;
      const wall = s.filter('lowpass', WALL * 1.5, 0.8, s.room(0.4, 600, 0.4));
      s.every((t0) => {
        for (const [i, a, b] of [[0, 46, 46], [3, 46, 55], [6, 41, 41], [8, 37, 37], [11, 37, 44], [14, 41, 34]]) slide808(s, [[0, a], [0.3, a], [0.42, b]], { at: t0 + i * step, len: 0.62, g: 0.4 });
        for (const i of [2, 6, 10, 13]) s.noise({ at: t0 + i * step, f: 420, q: 0.8, a: 0.002, d: 0.08, g: 0.4, to: wall });
        for (const [i, f] of [[0, 370], [1.5, 440], [3, 349], [8, 294], [9.5, 370], [11, 277]]) s.tone({ at: t0 + i * step, wave: 'triangle', f, a: 0.006, h: 0.05, d: 0.7, g: 0.2, to: wall });
      });
    },
  },
  // Four coaches over old brick: the arches hum, and at every joint of the rails two bogies say their name.
  'loop.rail': {
    n: 1, loop: 3.48, db: -28, rate: 11025,
    make(s) {
      s.noise({ color: 'pink', type: 'lowpass', f: 130, g: 0.3, to: s.tremolo(1.15, 0.3) });
      s.noise({ f: 520, q: 0.8, g: 0.16, to: s.tremolo(2.3, 0.5) });
      s.tone({ wave: 'sawtooth', f: s.fit(92), g: 0.05 });
      s.every((t0) => {
        for (let i = 0; i < 3; i++) {
          for (const [at, g] of [[0.05, 1], [0.21, 0.85], [0.78, 0.55], [0.94, 0.45]]) {
            thump(s, { at: t0 + i * 1.16 + at, from: 230, to: 84, fall: 0.03, d: 0.12, g: 0.9 * g });
            s.ring(780 * s.r(0.97, 1.03), PLATE, { at: t0 + i * 1.16 + at, g: 0.4 * g, d: 0.06 });
          }
        }
      });
    },
  },

  // Under one's feet: flags and asphalt, planks, and wherever the canal has been.
  'step.town': {
    n: 4, len: 0.14, db: -29.5,
    make: footstep((s, k) => {
      slap(s, { f: 780 * k, q: 0.7, a: 0.0015, d: 0.035, g: 0.8 });
      thump(s, { from: 200 * k, to: 96, fall: 0.018, d: 0.045, g: 0.26 });
      s.grains({ at: 0.005, len: 0.07, n: 9, d: [0.001, 0.003], g: 0.55 });
    }),
  },
  'step.wood': {
    n: 4, len: 0.24, db: -31,
    make: footstep((s, k) => {
      s.ring(176 * k, WOOD, { g: 0.6, d: 0.07 });
      thump(s, { from: 150 * k, to: 84, fall: 0.03, d: 0.09, g: 0.4 });
      slap(s, { f: 520 * k, d: 0.03, g: 0.5 });
      s.noise({ at: 0.06, f: 1300, q: 3, env: [[0, 0.02], [0.03, 1], [0.1, 0.004]], g: 0.07 }); // it gives a little
    }),
  },
  'step.wet': {
    n: 4, len: 0.2, db: -28.5,
    make: footstep((s, k) => {
      slap(s, { f: 610 * k, q: 0.6, a: 0.002, d: 0.045, g: 0.8 });
      thump(s, { from: 200 * k, to: 92, fall: 0.02, d: 0.045, g: 0.22 });
      s.noise({ at: 0.02, type: 'highpass', f: 3000, env: [[0, 0.04], [0.025, 1], [0.15, 0.004]], g: 0.34 });
      s.grains({ at: 0.03, len: 0.13, n: 8, f: [1300, 4200], d: [0.005, 0.015], chirp: 1.6, g: 0.4 });
    }),
  },

  // The Cage.
  'crowd.ohh': { n: 2, len: 1.35, db: -22, rate: 16000, make: (s) => ohh(s, { at: 0, len: 1.2, g: 0.6 }) },
  'crowd.cheer': { n: 2, len: 2.2, db: -21, rate: 16000, make: (s) => cheer(s, { at: 0, len: 2, g: 0.6 }) },
  // Pat has had it since she stopped traffic for a living: a pea in it, one short and one long.
  'town.whistle': {
    n: 1, len: 0.95, db: -19, rate: 22050,
    make(s) {
      const pea = s.tremolo(41, 0.75);
      for (const [at, h] of [[0, 0.07], [0.2, 0.5]]) {
        for (const [f, g] of [[2790, 0.4], [2960, 0.25], [5650, 0.05]]) s.tone({ at, f: [[0, f * 0.93], [0.03, f], [h + 0.06, f * 0.97]], a: 0.008, h, d: 0.07, g, to: pea });
        s.noise({ at, f: 3000, q: 2, a: 0.006, h, d: 0.06, g: 0.12, to: pea });
      }
    },
  },
  // A gate of steel mesh falls shut, and the whole fence hears of it.
  'town.gate': {
    n: 1, len: 1.5, db: -21.5,
    make(s) {
      const to = s.room(0.6, 2600, 0.3);
      slap(s, { f: 700, d: 0.05, g: 1, to });
      thump(s, { from: 190, to: 58, fall: 0.05, d: 0.16, g: 0.5 });
      s.ring(148, PLATE, { g: 0.5, d: 0.42, to });
      s.ring(415, PLATE, { at: 0.012, g: 0.25, d: 0.25, to });
      for (let i = 0; i < 9; i++) s.ring(s.r(1500, 3300), PLATE, { at: 0.05 + i * 0.07 + s.r(0, 0.05), g: 0.09 * (1 - i / 10), d: 0.05, to });
    },
  },
  // A switch as big as a fist: one more mast of floodlights is on.
  'town.mast': {
    n: 1, len: 0.8, db: -23,
    make(s) {
      const to = s.room(0.8, 1800, 0.35);
      slap(s, { f: 1300, d: 0.012, g: 0.8, to });
      thump(s, { from: 170, to: 70, fall: 0.03, d: 0.1, g: 0.5, into: to });
      s.ring(330, PLATE, { g: 0.22, d: 0.12, to });
      for (const [f, g] of [[100, 0.12], [200, 0.09], [300, 0.05]]) s.tone({ at: 0.03, f, a: 0.02, h: 0.18, d: 0.4, g });
    },
  },
  // Somebody has always brought a drum.
  'town.drum': {
    n: 2, len: 0.5, db: -24,
    make(s, v) {
      const to = s.room(0.5, 1500, 0.25);
      thump(s, { from: v ? 190 : 140, to: v ? 96 : 60, fall: 0.05, d: v ? 0.14 : 0.24, g: 0.7, into: to });
      slap(s, { f: v ? 900 : 420, d: v ? 0.04 : 0.02, g: v ? 0.7 : 0.35, to });
    },
  },

  // The fox: two notes for somebody it has missed, one for somebody it is about to leave, and its nose.
  'fox.yip': {
    n: 2, len: 0.6, db: -27, rate: 22050,
    make(s, v) {
      for (const [at, k] of [[0, 1], [v ? 0.24 : 0.19, 1.1]]) {
        const mouth = s.filter('bandpass', 1500 * k, 1.6);
        s.tone({ at, wave: 'sawtooth', f: [[0, 640 * k], [0.035, 1180 * k], [0.12, 720 * k]], a: 0.006, h: 0.03, d: 0.08, g: 0.6, to: mouth });
        s.noise({ at, f: 2100 * k, q: 1.4, a: 0.008, h: 0.02, d: 0.06, g: 0.25 });
      }
    },
  },
  'fox.whine': {
    n: 1, len: 1.2, db: -31, rate: 22050,
    make(s) {
      const o = s.tone({ wave: 'triangle', f: [[0, 760], [0.28, 1160], [0.7, 980], [1.1, 610]], env: [[0, 0.01], [0.16, 0.8], [0.6, 1], [1.1, 0.004]], g: 0.5 });
      s.lfo(o.detune, 11, 26);
      s.noise({ f: 1900, q: 1.2, env: [[0, 0.01], [0.2, 1], [1, 0.004]], g: 0.06 });
    },
  },
  'fox.sniff': {
    n: 2, len: 0.75, db: -36, rate: 22050,
    make(s, v) {
      for (let i = 0; i < 4 + v; i++) s.noise({ at: i * 0.13 + s.r(0, 0.02), f: i % 2 ? 1500 : 2500, q: 1.3, a: 0.012, h: 0.02, d: 0.04, g: 0.6 });
    },
  },
});
