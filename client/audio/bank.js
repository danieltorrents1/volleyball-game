// Keeps every rendered sound, and a list of those still to be made. They are made a few at a time in the
// background, the ones that are wanted most first.
import { forget, seedOf } from './synth.js';
import { loop, pause, rateOf, shots } from './studio.js';
import { SOUNDS } from './sounds.js';
import { TUNES, makeTune } from './tunes.js';

const BATCH_SECONDS = 4.5; // one-shots rendered together in one go
const BREATHER_MS = 20; // between jobs, so that a busy phone is never kept busy

export class Bank {
  constructor() {
    this.ready = new Map(); // key -> AudioBuffer[] for a sound, layers for a tune
    this.queue = []; // keys still to be made, next one first
    this.making = []; // keys being made right now
    this.busy = false;
    this.onready = null; // told the key of everything that becomes ready
  }

  get(key) {
    return this.ready.get(key) || null;
  }

  /** Puts sounds on the list to be made. With `first` they jump the queue. */
  want(keys, first = false) {
    const fresh = keys.filter((key) => !this.ready.has(key) && !this.making.includes(key) && (SOUNDS[key] || TUNES[key]) && (first || !this.queue.includes(key)));
    if (first) this.queue = [...fresh, ...this.queue.filter((key) => !fresh.includes(key))];
    else this.queue.push(...fresh);
    if (!this.busy && this.queue.length) this.#work();
  }

  /** Lets go of sounds that will not be needed for a while. */
  drop(keys) {
    for (const key of keys) this.ready.delete(key);
    this.queue = this.queue.filter((key) => !keys.includes(key));
  }

  /** Bytes held. */
  get size() {
    let sum = 0;
    for (const list of this.ready.values()) for (const b of list) sum += (b.buffer || b).length * 4;
    return sum;
  }

  async #work() {
    this.busy = true;
    await pause(); // whoever is ordering may have something more urgent to add
    while (this.queue.length) {
      const batch = this.#take();
      this.making = batch;
      let made = [];
      try {
        made = await this.#make(batch);
      } catch {
        // A browser that cannot render something simply goes without it: the game does not depend on sound.
      }
      batch.forEach((key, i) => {
        this.ready.set(key, made[i] || []);
        this.onready?.(key);
      });
      this.making = [];
      await pause(BREATHER_MS);
    }
    this.busy = false;
    forget();
  }

  /** The next job, plus whatever else on the list can be rendered along with it. */
  #take() {
    const batch = [this.queue.shift()];
    const spec = SOUNDS[batch[0]];
    if (!spec || spec.loop) return batch;
    let seconds = spec.len * spec.n;
    this.queue = this.queue.filter((key) => {
      const s = SOUNDS[key];
      if (!s || s.loop || rateOf(s) !== rateOf(spec) || seconds + s.len * s.n > BATCH_SECONDS) return true;
      seconds += s.len * s.n;
      batch.push(key);
      return false;
    });
    return batch;
  }

  async #make(batch) {
    const key = batch[0];
    if (TUNES[key]) return [await makeTune(TUNES[key])];
    if (SOUNDS[key].loop) return [[await loop(SOUNDS[key], seedOf(key))]];
    const list = batch.flatMap((k) => Array.from({ length: SOUNDS[k].n }, (_, v) => ({ key: k, spec: SOUNDS[k], v, seed: seedOf(k + v) })));
    const made = await shots(list);
    return batch.map((k) => made.filter((_, i) => list[i].key === k));
  }
}
