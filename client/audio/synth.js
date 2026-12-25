// A small kit for building sounds out of plain Web Audio nodes inside an OfflineAudioContext.
// Everything random comes from a seeded generator, so every phone renders exactly the same sound.

/** Seeded random numbers, 0 to 1. */
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Pitch of a MIDI note number: 69 is A above middle C. */
export const note = (n) => 440 * 2 ** ((n - 69) / 12);

/** Runs an OfflineAudioContext. Older Safari only answers through the event, not the promise. */
export function render(ctx) {
  return new Promise((resolve, reject) => {
    ctx.oncomplete = (e) => resolve(e.renderedBuffer);
    const p = ctx.startRendering();
    if (p) p.then(resolve, reject);
  });
}

const NOISE_SECONDS = 1.5;
const NOISE_RMS = 0.5;
const noises = new Map();
const rooms = new Map();
const curves = new Map();

/** Lets go of the shared noise once a round of rendering is over: it is cheap to make again. */
export function forget() {
  noises.clear();
  rooms.clear();
}

/** A stretch of noise that repeats without a seam. 'pink' has equal energy in every octave. */
function noiseBuffer(rate, color, seconds) {
  const length = Math.round(rate * seconds);
  const key = `${color}${rate}/${length}`;
  let buffer = noises.get(key);
  if (buffer) return buffer;
  buffer = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: rate });
  const x = buffer.getChannelData(0);
  const rnd = dice(seedOf(key));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let sum = 0;
  // Two passes over the same dice throws: the first only warms up the filters, so the ends meet.
  const throws = new Float32Array(length);
  for (let i = 0; i < length; i++) throws[i] = rnd() * 2 - 1;
  for (let pass = color === 'white' ? 1 : 0; pass < 2; pass++) {
    sum = 0;
    for (let i = 0; i < length; i++) {
      const w = throws[i];
      let v = w;
      if (color === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        v = b0 + b1 + b2 + w * 0.1848;
      }
      x[i] = v;
      sum += v * v;
    }
  }
  const k = NOISE_RMS / Math.sqrt(sum / length);
  for (let i = 0; i < length; i++) x[i] *= k;
  noises.set(key, buffer);
  return buffer;
}

/** The echo of a room: noise that dies away over `len` seconds and loses its treble on the way. */
function roomBuffer(rate, len, lp) {
  const key = `${rate}/${len}/${lp}`;
  let buffer = rooms.get(key);
  if (buffer) return buffer;
  const length = Math.round(rate * len);
  buffer = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: rate });
  const x = buffer.getChannelData(0);
  const rnd = dice(seedOf(key));
  let y = 0;
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const c = 1 - Math.exp((-2 * Math.PI * lp * (1 - 0.75 * t)) / rate);
    y += c * (rnd() * 2 - 1 - y);
    x[i] = y * Math.exp(-6.9 * t) * Math.min(1, i / (rate * 0.004));
  }
  rooms.set(key, buffer);
  return buffer;
}

function driveCurve(k) {
  let c = curves.get(k);
  if (!c) {
    c = new Float32Array(1025);
    for (let i = 0; i <= 1024; i++) c[i] = Math.tanh(k * (i / 512 - 1)) / Math.tanh(k);
    curves.set(k, c);
  }
  return c;
}

const FLOOR = 0.0001; // exponential ramps cannot reach zero

/**
 * One sound under construction. It starts at `t0` in an offline context and plays into `out`.
 *
 * With `loop` seconds given, the sound must repeat for ever without a seam. It is then rendered twice
 * over and only the second half is kept: by then filters and echoes have settled into their cycle.
 * Tones must fit the loop (see `fit`) and anything that happens at a moment goes inside `every`.
 */
export class Patch {
  constructor(ctx, out, { t0 = 0, seed = 1, loop = 0 } = {}) {
    this.ctx = ctx;
    this.out = out;
    this.t0 = t0;
    this.seed = seed;
    this.loop = loop;
    this.rnd = dice(seed);
  }

  /** A random number between a and b. */
  r(a, b) {
    return a + (b - a) * this.rnd();
  }

  /** The nearest pitch to f that completes whole cycles within the loop. */
  fit(f) {
    return this.loop ? Math.max(1, Math.round(f * this.loop)) / this.loop : f;
  }

  /** Calls fn(offset) once, or for a loop once per pass with the same dice each time. */
  every(fn) {
    for (let pass = 0; pass < (this.loop ? 2 : 1); pass++) {
      this.rnd = dice(this.seed ^ 0x5bd1e995);
      fn(pass * this.loop);
    }
  }

  /** Moves a parameter through [[seconds, value], ...] along straight lines in pitch or decibels. */
  path(param, points, at = 0, k = 1) {
    const t = this.t0 + at;
    param.setValueAtTime(Math.max(FLOOR, points[0][1] * k), t + points[0][0]);
    for (let i = 1; i < points.length; i++) {
      param.exponentialRampToValueAtTime(Math.max(FLOOR, points[i][1] * k), t + points[i][0]);
    }
    return points[points.length - 1][0];
  }

  /** Sets a parameter to a number or sends it along a path. */
  steer(param, v, at) {
    if (Array.isArray(v)) this.path(param, v, at);
    else param.value = v;
  }

  /**
   * A gain that opens and closes: attack `a`, hold `h`, then a natural decay that reaches -60 dB after
   * `d`; or follows the path `env`. Returns {node, end} with `end` the moment it falls silent.
   * With neither `d` nor `env` it stays open, which is what loops want.
   */
  amp({ at = 0, a = 0.001, h = 0, d = 0, env = null, g = 1, to = this.out }) {
    const node = this.ctx.createGain();
    const p = node.gain;
    node.connect(to);
    if (!env && !d) {
      p.value = g;
      return { node, end: Infinity };
    }
    const t = this.t0 + at;
    p.value = 0;
    let len;
    if (env) len = this.path(p, env, at, g);
    else {
      len = a + h + d;
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(g, t + a);
      if (h) p.setValueAtTime(g, t + a + h);
      p.exponentialRampToValueAtTime(Math.max(FLOOR, g * 0.001), t + len);
    }
    p.setValueAtTime(0, t + len);
    return { node, end: t + len };
  }

  /** Oscillator. `f` in Hz or a path; `wave` a type name or a PeriodicWave; envelope as in `amp`. */
  tone(o) {
    const osc = this.ctx.createOscillator();
    const { node, end } = this.amp(o);
    if (typeof o.wave === 'object') osc.setPeriodicWave(o.wave);
    else osc.type = o.wave || 'sine';
    this.steer(osc.frequency, o.f, o.at || 0);
    if (o.cents) osc.detune.value = o.cents;
    osc.connect(node);
    osc.start(end === Infinity ? 0 : this.t0 + (o.at || 0));
    if (end !== Infinity) osc.stop(end);
    return osc;
  }

  /**
   * Filtered noise. `type` 'bandpass' | 'lowpass' | 'highpass', `f` its frequency or a path, `q` its
   * sharpness. The level is corrected for how much of the noise gets through, so that g means the
   * same loudness whatever the filter does.
   */
  noise(o) {
    const { ctx } = this;
    const { type = 'bandpass', f = 1000, q = 0.8, color = 'white' } = o;
    const nyquist = ctx.sampleRate / 2;
    const mid = Array.isArray(f) ? Math.exp(f.reduce((sum, p) => sum + Math.log(p[1]), 0) / f.length) : f;
    let part;
    if (color === 'pink') {
      const span = Math.log(nyquist / 20);
      part = (type === 'bandpass' ? 1.57 / q : type === 'lowpass' ? Math.log(mid / 20) : Math.log(nyquist / mid)) / span;
    } else part = (type === 'bandpass' ? (1.57 * mid) / q : type === 'lowpass' ? 1.1 * mid : nyquist - mid) / nyquist;
    const g = (o.g ?? 1) / Math.sqrt(Math.min(1, Math.max(0.002, part)));
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx.sampleRate, color, this.loop || NOISE_SECONDS);
    src.loop = true;
    const bq = ctx.createBiquadFilter();
    bq.type = type;
    bq.Q.value = type === 'bandpass' ? q : 20 * Math.log10(q);
    this.steer(bq.frequency, f, o.at || 0);
    const { node, end } = this.amp({ ...o, g });
    src.connect(bq);
    bq.connect(node);
    const offset = this.rnd() * (src.buffer.duration - 0.01);
    if (end === Infinity) src.start(0, offset);
    else {
      src.start(this.t0 + (o.at || 0), offset);
      src.stop(end);
    }
    return bq;
  }

  /** A struck object: a family of decaying tones. `modes` = [[pitch ratio, level, decay ratio], ...]. */
  ring(f, modes, { at = 0, g = 1, d = 0.2, a = 0.0006, to = this.out, spread = 0 } = {}) {
    for (const [ratio, level, last] of modes) {
      const hz = f * ratio * (1 + spread * (this.rnd() * 2 - 1));
      if (hz < this.ctx.sampleRate * 0.46) this.tone({ at, f: hz, a, d: d * last, g: g * level, to });
    }
  }

  /**
   * A scatter of very short sounds: drops, sparks, crackle, grit. They are written straight into a
   * buffer, because hundreds of nodes for hundreds of ticks would be far slower.
   *   n over `len` seconds, crowding towards the start when `crowd` > 1
   *   f [lo, hi] pitch (null = plain noise ticks), d [lo, hi] length, chirp = how far each one slides up in pitch
   */
  grains({ at = 0, len = 0.2, n = 20, f = null, d = [0.004, 0.012], chirp = 1, crowd = 1, fade = 1, g = 1, to = this.out }) {
    const { sampleRate } = this.ctx;
    const buffer = this.ctx.createBuffer(1, Math.ceil((len + d[1] * 1.2) * sampleRate), sampleRate);
    const x = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const when = this.rnd() ** crowd;
      const life = this.r(d[0], d[1]);
      const size = Math.floor(life * sampleRate);
      const start = Math.floor(when * len * sampleRate);
      const level = (0.25 + 0.75 * this.rnd() ** 2) * (1 - when * fade * 0.85);
      const hz = f ? f[0] * (f[1] / f[0]) ** this.rnd() : 0;
      let phase = 0;
      let step = (2 * Math.PI * hz) / sampleRate;
      const slide = chirp ** (1 / size);
      const drop = Math.exp(-5 / size);
      let e = level;
      for (let j = 0; j < size && start + j < x.length; j++) {
        x[start + j] += e * (f ? Math.sin(phase) : this.rnd() * 2 - 1) * Math.min(1, j / 6);
        phase += step;
        step *= slide;
        e *= drop;
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const { node } = this.amp({ g, to });
    src.connect(node);
    src.start(this.t0 + at);
  }

  /** Plays a buffer that has already been rendered. */
  sample(buffer, { at = 0, g = 1, rate = 1, to = this.out }) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(this.bus(g, to));
    src.start(this.t0 + at);
  }

  /** The sound of a repeating wave with these overtones: [first, second, third, ...]. */
  wave(levels) {
    const imag = new Float32Array([0, ...levels]);
    return this.ctx.createPeriodicWave(new Float32Array(imag.length), imag);
  }

  /** A gain that everything can be sent through. */
  bus(g = 1, to = this.out) {
    const node = this.ctx.createGain();
    node.gain.value = g;
    node.connect(to);
    return node;
  }

  filter(type, f, q = 0.7, to = this.out, at = 0) {
    const node = this.ctx.createBiquadFilter();
    node.type = type;
    node.Q.value = type === 'bandpass' || type === 'peaking' ? q : 20 * Math.log10(q);
    this.steer(node.frequency, f, at);
    node.connect(to);
    return node;
  }

  /** Saturation: adds the overtones that let a small phone speaker suggest a low note. */
  drive(k, g = 1, to = this.out) {
    const node = this.ctx.createWaveShaper();
    node.curve = driveCurve(k);
    node.connect(this.bus(g, to));
    return node;
  }

  /** A slow wave added to a parameter: vibrato, wobble. */
  lfo(param, hz, depth, wave = 'sine') {
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = this.fit(hz);
    const amount = this.ctx.createGain();
    amount.gain.value = depth;
    osc.connect(amount);
    amount.connect(param);
    osc.start(this.loop ? 0 : this.t0);
    return osc;
  }

  /** A gain that flutters between 1 - depth and 1, `hz` times a second. */
  tremolo(hz, depth, to = this.out, wave = 'sine') {
    const node = this.bus(1 - depth / 2, to);
    this.lfo(node.gain, hz, depth / 2, wave);
    return node;
  }

  /** Separate echoes: [[seconds, level], ...], each a little duller. Returns the way in. */
  echoes(taps, lp = 2500, to = this.out) {
    const node = this.bus(1, to);
    for (const [seconds, level] of taps) {
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = seconds;
      node.connect(delay);
      delay.connect(this.filter('lowpass', lp, 0.7, this.bus(level, to)));
    }
    return node;
  }

  /** A place for sounds to ring in. Returns a bus that plays dry, plus `wet` of its reverberation. */
  room(len, lp, wet, to = this.out) {
    const node = this.bus(1, to);
    const verb = this.ctx.createConvolver();
    verb.buffer = roomBuffer(this.ctx.sampleRate, len, lp);
    node.connect(verb);
    verb.connect(this.bus(wet, to));
    return node;
  }
}
