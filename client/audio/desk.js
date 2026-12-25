// The mixing desk: everything you hear passes through here.
//
//   strips (one per sound) -> sfx --+--> echo of the arena --+
//                                   +------------------------+-> master -> limiter -> soft clip -> speaker
//   layers of the tune ----> music --------------------------+
//
// The channel strips are made once and used again and again, so playing a sound creates a single new node.

const VOICES = 24; // one-shots heard at the same time
const SPARES = 6; // more strips, for sounds that are being faded out to make room
const LOOPS = 14;
const TWIN = 0.045; // the same sound again within this many seconds only makes the first one louder
const OPEN = 20000; // a low-pass set this high does nothing

// Levels before the limiter. A single sound passes through it untouched; only a crowd of them is held back.
const SFX = 0.5;
const MUSIC = 0.27;
const SPEECH_DUCK = 0.4; // what is left of the music while the announcer talks

/** Volume sliders feel even when the level goes with the square of their position. */
export const taper = (v) => v * v;

/** An AudioParam that remembers where it is heading, so that it is only touched when something changes. */
export class Dial {
  constructor(param) {
    this.param = param;
    this.v = param.value;
    this.gliding = false;
  }

  jump(v) {
    if (this.gliding) this.param.cancelScheduledValues(0);
    this.gliding = false;
    this.param.value = v;
    this.v = v;
  }

  /** Heads smoothly for v, starting at `at`. `tau` is the time to get two thirds of the way. */
  glide(v, at, tau) {
    if (Math.abs(v - this.v) <= 0.015 * Math.max(Math.abs(v), Math.abs(this.v))) return;
    this.param.setTargetAtTime(v, at, tau);
    this.gliding = true;
    this.v = v;
  }
}

/** One channel: low-pass for distance, gain, left-right. */
class Strip {
  constructor(ctx, out) {
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    // Very old browsers have no panner: there the sound simply stays in the middle.
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    filter.Q.value = -3; // no resonance
    gain.gain.value = 0;
    filter.connect(gain);
    if (pan) gain.connect(pan).connect(out);
    else gain.connect(out);
    this.ctx = ctx;
    this.input = filter;
    this.cut = new Dial(filter.frequency);
    this.gain = new Dial(gain.gain);
    this.pan = pan && new Dial(pan.pan);
    this.src = null;
    this.speed = null;
    this.key = '';
    this.id = 0;
    this.since = -1;
    this.until = -1;
    this.power = 0; // of all the sounds that were merged into this one
    this.loudest = 0; // gain of the loudest of them
    this.leaving = false;
    this.kept = false;
  }

  start(buffer, key, id, gain, rate, pan, cut, loop) {
    const { ctx } = this;
    if (this.src) this.src.disconnect();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    src.playbackRate.value = rate;
    src.connect(this.input);
    this.src = src;
    this.key = key;
    this.id = id;
    this.since = ctx.currentTime;
    this.until = loop ? Infinity : this.since + buffer.duration / rate + 0.03;
    this.power = gain * gain;
    this.loudest = gain;
    this.leaving = false;
    // Sounds made at a low sample rate have nothing above half of it but ghosts of what lies below.
    this.top = Math.min(OPEN, buffer.sampleRate * 0.45);
    this.gain.jump(loop ? 0 : gain);
    this.cut.jump(Math.min(this.top, cut));
    if (this.pan) this.pan.jump(pan);
    src.start();
  }

  /** Fades out and frees the strip. */
  leave(seconds) {
    const now = this.ctx.currentTime;
    this.gain.glide(0, now, seconds / 5);
    this.src.stop(now + seconds);
    this.until = now + seconds + 0.02;
    this.leaving = true;
  }
}

/** Bends peaks above 0.75 so that nothing ever leaves louder than 0.97. The input is expected at half level. */
function clipCurve() {
  const n = 4096;
  const curve = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const v = (i / n) * 4 - 2;
    const a = Math.abs(v);
    curve[i] = a <= 0.75 ? v : Math.sign(v) * (0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22));
  }
  return curve;
}

// How each arena answers: [seconds to the left ear, to the right, how much goes round again, level, brightness]
const ECHOES = {
  estate: [0.083, 0.127, 0.34, 0.13, 2100], // brick on two sides, concrete on the others
  shop: [0.015, 0.023, 0.36, 0.15, 3600], // tiles to the ceiling
  bridge: [0.17, 0.23, 0.18, 0.1, 1500],
  tube: [0.053, 0.071, 0.52, 0.24, 2600],
  ben: [0.29, 0.37, 0.2, 0.09, 1200],
  bus: [0.09, 0.12, 0.05, 0.05, 1200],
};

export class Desk {
  /** Builds the whole desk in an audio context. */
  constructor(ctx, volumes) {
    this.ctx = ctx;
    const gain = (v, to) => {
      const node = ctx.createGain();
      node.gain.value = v;
      node.connect(to);
      return node;
    };
    const clip = ctx.createWaveShaper();
    clip.curve = clipCurve();
    clip.connect(ctx.destination);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 4;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    limiter.connect(gain(0.5, clip)); // half level: see clipCurve
    const master = gain(0, limiter);
    const sfx = gain(0, master);
    const duck = gain(1, master);
    const haze = ctx.createBiquadFilter(); // closes during slow motion
    haze.frequency.value = OPEN;
    haze.Q.value = -3;
    haze.connect(duck);
    this.tunes = gain(0, haze); // music plays into this
    this.master = new Dial(master.gain);
    this.sfx = new Dial(sfx.gain);
    this.music = new Dial(this.tunes.gain);
    this.duck = duck.gain;
    this.haze = new Dial(haze.frequency);
    this.duckUntil = 0;
    this.duckLevel = 1;
    this.talking = false;
    this.#echo(sfx, master);
    this.strips = Array.from({ length: VOICES + SPARES }, () => new Strip(ctx, sfx));
    this.loops = Array.from({ length: LOOPS }, () => new Strip(ctx, sfx));
    this.last = new Map(); // which take of each sound was played last
    this.setVolumes(volumes);
  }

  setVolumes(volumes) {
    const { master, sfx, music } = volumes;
    const now = this.ctx.currentTime;
    this.volumes = volumes;
    this.master.glide(taper(master), now, 0.03);
    this.sfx.glide(taper(sfx) * SFX, now, 0.03);
    this.music.glide(taper(music) * MUSIC * (this.talking ? SPEECH_DUCK : 1), now, 0.08);
  }

  // Two echoes that feed each other from side to side.
  #echo(from, to) {
    const { ctx } = this;
    const tone = ctx.createBiquadFilter();
    tone.Q.value = -3;
    const delays = [ctx.createDelay(1), ctx.createDelay(1)];
    const back = delays.map(() => ctx.createGain());
    const send = ctx.createGain();
    send.gain.value = 0;
    from.connect(send).connect(tone);
    delays.forEach((delay, i) => {
      tone.connect(delay);
      delay.connect(back[i]).connect(delays[1 - i]);
      back[i].gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (pan.pan) pan.pan.value = i ? 0.8 : -0.8;
      delay.connect(pan).connect(to);
    });
    this.echo = { send: send.gain, back: back.map((g) => g.gain), delays: delays.map((d) => d.delayTime), tone: tone.frequency };
  }

  /** Changes the room that everything is heard in. */
  room(map) {
    const [left, right, back, level, tone] = ECHOES[map] || ECHOES.shop;
    this.echo.delays[0].value = left;
    this.echo.delays[1].value = right;
    for (const g of this.echo.back) g.value = back;
    this.echo.tone.value = tone;
    this.echo.send.value = level;
  }

  /** Any take of a sound but the one that was heard last. */
  #take(key, takes) {
    const n = takes.length;
    if (n === 1) return takes[0];
    const was = this.last.get(key) ?? 0;
    const i = (was + 1 + Math.floor(Math.random() * (n - 1))) % n;
    this.last.set(key, i);
    return takes[i];
  }

  /** Plays a one-shot. `takes` are the variations of sound `key`. */
  play(key, takes, gain, rate = 1, pan = 0, cut = OPEN) {
    if (!(gain > 0 && rate > 0)) return; // also catches a number that is none, which an AudioParam refuses
    const now = this.ctx.currentTime;
    let strip = null;
    let weakest = null;
    let least = gain;
    let busy = 0;
    for (const s of this.strips) {
      if (s.until <= now) {
        strip = strip || s;
        continue;
      }
      if (s.leaving) continue;
      if (s.key === key && now - s.since < TWIN && gain < s.gain.v * 2) {
        // Ten pellets hitting at once are one louder thud, not ten.
        s.power += gain * gain;
        s.loudest = Math.max(s.loudest, gain);
        s.gain.glide(Math.min(Math.sqrt(s.power), s.loudest * 1.5), now, 0.004);
        return;
      }
      busy++;
      const worth = (s.gain.v * (s.until - now)) / (s.until - s.since); // quiet or nearly over: missed least
      if (worth < least) {
        least = worth;
        weakest = s;
      }
    }
    if (busy >= VOICES) {
      if (!weakest) return; // the new sound would be the quietest thing in the room
      if (weakest.since === now) strip = weakest; // not heard yet, so it can go without a fade
      else if (strip) weakest.leave(0.012);
    }
    if (strip) strip.start(this.#take(key, takes), key, 0, gain, rate, pan, cut, false);
  }

  /**
   * Keeps a loop going. Call it every frame for as long as the loop should be heard, then `settle` once.
   * `id` tells apart several loops of the same sound.
   */
  sustain(key, id, takes, gain, rate = 1, pan = 0, cut = OPEN) {
    if (!(gain > 0 && rate > 0)) return;
    const now = this.ctx.currentTime;
    let strip = null;
    let free = null;
    for (const s of this.loops) {
      if (s.until <= now) free = free || s;
      else if (s.key === key && s.id === id && !s.leaving) strip = s;
    }
    if (!strip) {
      if (!free || gain < 0.004) return;
      strip = free;
      strip.start(takes[0], key, id, gain, rate, pan, cut, true);
      strip.speed = new Dial(strip.src.playbackRate);
    }
    strip.kept = true;
    strip.gain.glide(gain, now, 0.05);
    strip.speed.glide(rate, now, 0.05);
    strip.cut.glide(Math.min(strip.top, cut), now, 0.05);
    if (strip.pan && Math.abs(strip.pan.v - pan) > 0.02) strip.pan.glide(pan, now, 0.05);
  }

  /** Fades out the loops that nobody asked for since the last time. */
  settle() {
    for (const s of this.loops) {
      if (s.until === Infinity && !s.kept && !s.leaving) s.leave(0.35);
      s.kept = false;
    }
  }

  /** Lowers the music for a moment, so that something important stands out. It comes back up by itself. */
  dip(level, seconds) {
    const now = this.ctx.currentTime;
    if (now < this.duckUntil && level > this.duckLevel) return;
    this.duckLevel = level;
    this.duckUntil = now + seconds;
    this.duck.cancelScheduledValues(now);
    this.duck.setTargetAtTime(level, now, 0.02);
    this.duck.setTargetAtTime(1, now + seconds, 0.25);
  }

  /** Holds the music back for as long as somebody is speaking. Dips come on top of this. */
  talk(on) {
    this.talking = on;
    this.setVolumes(this.volumes);
  }

  /** Muffles the music while time runs slowly or the player is `faint` (0..1). The fight itself stays clear. */
  haste(slow, faint = 0) {
    const cut = faint > 0 ? 2600 - 1900 * faint : OPEN;
    this.haze.glide(slow < 0.95 ? Math.min(cut, 500 + 2500 * slow) : cut, this.ctx.currentTime, 0.08);
  }
}
