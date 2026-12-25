// Plays the music: one tune at a time, as a few layers that run in step, with cross-fades in between.
import { Dial } from './desk.js';
import { TUNES } from './tunes.js';

// What each track plays, and how loud next to the others. Sudden death is the fight tune with the feds on their way.
export const TRACKS = {
  title: { tune: 'tune.title', level: 1 },
  fight: { tune: 'tune.fight', level: 0.85 },
  sudden: { tune: 'tune.fight', level: 0.95, push: true },
};
// Pushed, the tune runs faster and with it higher: exactly two semitones, so that it lands in a proper key.
export const PUSH = 2 ** (2 / 12);
export const BLOCK = 4; // bars per letter of a layer's plan
const AHEAD = 0.3; // seconds before a block begins at which its changes are scheduled

/** One tune being played. */
class Deck {
  constructor(ctx, out, { tune, level, push }, layers, fade) {
    this.ctx = ctx;
    this.tune = tune;
    this.pushed = !!push;
    this.block = 0;
    const node = ctx.createGain();
    node.gain.value = 0;
    node.connect(out);
    this.gain = new Dial(node.gain);
    const at = ctx.currentTime + 0.05;
    this.length = TUNES[tune].bar * BLOCK;
    this.next = at + this.length;
    this.layers = layers.map((layer) => this.#layer(layer, node, at));
    this.gain.glide(level, at, fade / 3);
  }

  #layer({ buffer, pan, plan }, out, at) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    if (this.pushed) src.playbackRate.value = PUSH;
    // Layers are kept at low sample rates; this takes off the ghosts above half of them.
    const lp = ctx.createBiquadFilter();
    lp.frequency.value = Math.min(20000, buffer.sampleRate * 0.45);
    const gain = ctx.createGain();
    gain.gain.value = this.pushed || plan[0] === 'x' ? 1 : 0;
    src.connect(lp).connect(gain);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p).connect(out);
    } else gain.connect(out);
    src.start(at);
    return { src, plan, gain: new Dial(gain.gain) };
  }

  /** Lets parts come and go as their plan says. */
  frame(now) {
    if (this.pushed || now < this.next - AHEAD) return;
    // After a long pause (a locked phone) this catches up without fuss.
    while (now >= this.next - AHEAD) {
      this.block++;
      this.next += this.length;
    }
    const at = Math.max(now, this.next - this.length);
    for (const { plan, gain } of this.layers) gain.glide(plan[this.block % plan.length] === 'x' ? 1 : 0, at, 0.01);
  }

  /** Everybody in, and faster. All layers get the same instruction at the same moment, so they stay in step. */
  push(level) {
    const now = this.ctx.currentTime;
    this.pushed = true;
    this.gain.glide(level, now, 0.3);
    for (const { src, gain } of this.layers) {
      gain.glide(1, now, 0.12);
      src.playbackRate.setValueAtTime(1, now);
      src.playbackRate.linearRampToValueAtTime(PUSH, now + 1.4);
    }
  }

  stop(fade) {
    const now = this.ctx.currentTime;
    this.gain.glide(0, now, fade / 4);
    for (const { src } of this.layers) src.stop(now + fade * 1.5);
  }
}

export class Jukebox {
  constructor(bank) {
    this.bank = bank;
    this.track = null; // what should be playing
    this.deck = null; // what is
    this.ctx = null;
    this.out = null;
  }

  /** Moves to a new audio context and picks up the tune there. */
  attach(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.deck = null;
    this.#start(0.3);
  }

  play(track) {
    const next = TRACKS[track] ? track : null;
    if (next === this.track) return;
    this.track = next;
    if (this.deck) {
      if (next && this.deck.tune === TRACKS[next].tune && !this.deck.pushed) {
        if (TRACKS[next].push) this.deck.push(TRACKS[next].level);
        return;
      }
      this.deck.stop(next ? 0.7 : 1);
      this.deck = null;
    }
    this.#start(0.4);
  }

  /** Starts the wanted tune if it is not playing yet; if it has not been rendered yet, `ready` will be back. */
  #start(fade) {
    if (!this.ctx || !this.track) return;
    const track = TRACKS[this.track];
    const layers = this.bank.get(track.tune);
    if (!layers) this.bank.want([track.tune], true);
    else if (layers.length) this.deck = new Deck(this.ctx, this.out, track, layers, fade);
  }

  /** The bank has finished rendering something. */
  ready(key) {
    if (!this.deck && this.track && TRACKS[this.track].tune === key) this.#start(0.4);
  }

  frame() {
    if (this.deck) this.deck.frame(this.ctx.currentTime);
  }
}
