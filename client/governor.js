// Keeps the frame rate. `auto` first goes by the name of the graphics chip; after that the picture gets coarser where the
// machine cannot keep up, and if that does not do it, the next start uses a lower level. It never swings between
// two pictures: within a match it only goes down, and a new match may try one step up, once.
import { load, save } from './ui/store.js';

const LADDER = ['low', 'medium', 'high', 'ultra'];
const STEPS = [1, 0.85, 0.72, 0.6, 0.5]; // share of the pixels' side lengths
const GOAL = 1000 / 60;
const SLOW = 1.12; // so much over the goal is too slow: a screen shows whole frames, one just missed costs twice the time
const BAD = 1.5; // this much is more than a nuisance
const HELPED = 0.9; // fewer pixels must bring the time down to this share, or it was not the pixels
const BUSY = 11; // ms of our own work per frame from which on the page itself is what is slow
const WINDOW = { first: 500, later: 1200 }; // ms over which the mean is taken
const SETTLE = 14; // frames after a change that do not count

/** The name of the chip, or nothing where the browser does not tell. */
export function chipName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return String(name);
  } catch {
    return '';
  }
}

/** Which level suits a chip of this name. */
export function levelFor(chip, touch = false) {
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip)) return 'low';
  if (touch || /intel(?!.*\barc\b)|mali|adreno|powervr|videocore|apple a\d/i.test(chip)) return 'medium';
  // Radeon without a model number is the one inside the processor.
  if (/radeon(\(tm\))? (graphics|vega \d+ graphics)/i.test(chip)) return 'medium';
  return chip ? 'high' : 'medium';
}

export class Governor {
  /** apply(share): draws that share of the pixels from now on. fixed: a level from the address of the page, for tests. */
  constructor({ options, touch, apply, fixed = null }) {
    Object.assign(this, { options, apply, fixed });
    this.chip = chipName();
    const kept = load('level'); // what turned out to be too much for this very chip
    /** What `auto` means on this machine. */
    this.auto = kept?.chip === this.chip && LADDER.includes(kept.level) ? kept.level : levelFor(this.chip, touch);
    this.level = fixed || (LADDER.includes(options.quality) ? options.quality : this.auto);
    this.step = 0;
    this.fps = 0;
    this.tried = false;
    this.restart();
  }

  /** The share of the pixels that is drawn: the player's own choice times what the machine can do. */
  get share() {
    return (this.options.sharp || 1) * STEPS[this.step];
  }

  /** After a change of place, or when the page was hidden. */
  restart() {
    this.sum = this.work = this.n = this.time = this.slow = 0;
    this.skip = SETTLE;
  }

  /** A new match: whatever slowed the machine down last time may be gone. */
  match() {
    if (this.step > 0 && !this.tried && !this.settled) {
      this.tried = true;
      this.#go(this.step - 1);
    }
    this.restart();
  }

  /** ms: from the last frame to this one. work: how much of that the page itself needed. */
  frame(ms, work) {
    if (ms > 250) return; // the page was asleep, or something has just been built
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    this.sum += ms;
    this.work += work;
    this.n++;
    this.time += ms;
    if (this.sum < (this.time < 3000 ? WINDOW.first : WINDOW.later)) return;
    const mean = this.sum / this.n;
    const busy = this.work / this.n;
    this.fps = 1000 / mean;
    this.sum = this.work = this.n = 0;
    if (mean < GOAL * SLOW) {
      this.slow = 0;
      return;
    }
    // One bad second can be anything. Two in a row are a trend, and one very bad one at the beginning is too.
    this.slow++;
    if (this.settled || (this.slow < 2 && mean < GOAL * 2)) return;
    if (this.step === 0) this.before = mean;
    if (this.step < STEPS.length - 1) {
      this.#go(this.step + 1);
      return;
    }
    this.settled = true;
    if (mean > this.before * HELPED) {
      // Not the pixels: a slow processor, or a screen that shows no more. Then at least the picture may be sharp.
      this.#go(0);
      if (busy > BUSY) this.#lower();
    } else if (mean > GOAL * BAD) this.#lower();
  }

  #go(step) {
    this.step = step;
    this.sum = this.work = this.n = this.slow = 0;
    this.skip = SETTLE;
    this.apply(this.share);
  }

  // From the next start on. Only `auto` is ours to change.
  #lower() {
    const at = LADDER.indexOf(this.level);
    if (this.fixed || this.options.quality !== 'auto' || at < 1) return;
    save('level', { chip: this.chip, level: LADDER[at - 1] });
    this.lowered = true;
  }
}

/** Auto was chosen anew: forget what was too much before. */
export const forgetLevel = () => save('level', null);
