// Turns recipes into finished AudioBuffers. The heavy work happens on the browser's own audio threads;
// what is left for the main thread (wiring nodes together, setting levels) is cut into slices too short
// to be felt in the game.
import { Patch, render } from './synth.js';

const RATE = 24000;
const GAP = 0.012; // silence between sounds that are rendered in one go
const SLICE_MS = 3; // longest stretch of work before letting the game draw
const MAX_PEAK = 2.2; // how far a sound may be pushed into `bend` for the sake of loudness

export const pause = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
export const rateOf = (spec) => spec.rate || RATE;

/** Returns a function that gives the rest of the page a turn whenever this job has been busy for too long. */
function pacer() {
  let began = performance.now();
  return async () => {
    if (performance.now() - began < SLICE_MS) return;
    await pause();
    began = performance.now();
  };
}

/** Loudest tenth of a second in dB, as heard from a phone: bass below about 300 Hz counts for less. */
export function loudness(x, rate) {
  const hop = Math.round(rate / 40);
  const k = Math.exp((-2 * Math.PI * 300) / rate);
  const last = [0, 0, 0, 0];
  let best = 0;
  let low = 0;
  for (let i = 0, n = 0; i < x.length; i += hop, n++) {
    let sum = 0;
    const end = Math.min(x.length, i + hop);
    for (let j = i; j < end; j++) {
      low += (1 - k) * (x[j] - low);
      const v = x[j] - low;
      sum += v * v;
    }
    last[n & 3] = sum;
    best = Math.max(best, last[0] + last[1] + last[2] + last[3]);
  }
  return 10 * Math.log10(best / (hop * 4) + 1e-12);
}

/** Bends anything above 0.6 so that it never passes 0.98: a peak turns into punch instead of clipping. */
const bend = (v) => {
  const a = Math.abs(v);
  return a <= 0.6 ? v : Math.sign(v) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
};

/** Copies a rendering into a buffer of its own at the loudness asked for. One-shots lose their silent end. */
function finish(x, { db }, rate, keepLength) {
  let peak = 1e-6;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const gain = Math.min(10 ** ((db - loudness(x, rate)) / 20), MAX_PEAK / peak);
  let length = x.length;
  if (!keepLength) while (length > 64 && Math.abs(x[length - 1] * gain) < 0.0006) length--;
  const buffer = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: rate });
  const y = buffer.getChannelData(0);
  const fade = keepLength ? 0 : Math.min(length / 4, rate * 0.012);
  for (let i = 0; i < length; i++) {
    const left = length - 1 - i;
    y[i] = bend(x[i] * gain) * (left < fade ? left / fade : 1);
  }
  return buffer;
}

/** The way out of a rendering: keeps back rumble nobody can hear, and any DC. */
function output(ctx, to = ctx.destination) {
  const clean = ctx.createBiquadFilter();
  clean.type = 'highpass';
  clean.frequency.value = 26;
  clean.connect(to);
  return clean;
}

/** Renders one-shots side by side: `list` = [{spec, v, seed}], all with the same sample rate. */
export async function shots(list) {
  const rate = rateOf(list[0].spec);
  const rest = pacer();
  let t = GAP;
  const at = list.map(({ spec }) => {
    const t0 = t;
    t += spec.len + GAP;
    return t0;
  });
  const ctx = new OfflineAudioContext(1, Math.ceil(t * rate), rate);
  for (let i = 0; i < list.length; i++) {
    const { spec, v, seed } = list[i];
    const out = ctx.createGain(); // closes when this sound's time is up, so that it cannot run into the next
    out.connect(output(ctx));
    out.gain.setValueAtTime(1, at[i] + spec.len - 0.01);
    out.gain.linearRampToValueAtTime(0, at[i] + spec.len);
    spec.make(new Patch(ctx, out, { t0: at[i], seed }), v);
    await rest();
  }
  const x = (await render(ctx)).getChannelData(0);
  await pause();
  const made = [];
  for (let i = 0; i < list.length; i++) {
    const from = Math.floor(at[i] * rate);
    made.push(finish(x.subarray(from, from + Math.ceil(list[i].spec.len * rate)), list[i].spec, rate, false));
    await rest();
  }
  return made;
}

/** Renders a sound that repeats for ever: see `loop` in Patch. */
export async function loop(spec, seed) {
  const rate = rateOf(spec);
  const length = Math.round(spec.loop * rate);
  const ctx = new OfflineAudioContext(1, length * 2, rate);
  spec.make(new Patch(ctx, output(ctx), { seed, loop: length / rate }), 0);
  await pause();
  const x = (await render(ctx)).getChannelData(0);
  await pause();
  return finish(x.subarray(length), spec, rate, true);
}

/**
 * Renders one layer of a tune, `bars` long. `play(s)` sets up the instruments and returns a function that is
 * then called with each bar's number and starting time. The last bar is also played once before the first,
 * and that lead-in cut off again, so that its echoes ring into the start of the loop.
 */
export async function layer({ rate, bar, bars, db, play }, seed) {
  const rest = pacer();
  const lead = Math.round(bar * rate);
  const ctx = new OfflineAudioContext(1, lead * (bars + 1), rate);
  const each = play(new Patch(ctx, output(ctx), { t0: bar, seed }));
  for (let b = -1; b < bars; b++) {
    each((b + bars) % bars, b * bar);
    await rest();
  }
  const x = (await render(ctx)).getChannelData(0);
  await pause();
  return finish(x.subarray(lead), { db }, rate, true);
}
