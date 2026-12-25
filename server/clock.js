// Keeps the room's time: calls beat(now) 60 times a second, as evenly as this computer can manage.
//
// Timers are never quite on time. On Linux and macOS they are up to a millisecond late, which nobody can feel. On
// Windows they only go off 64 times a second, so up to 15.6 ms late, and a game that relied on them would stutter.
// Where timers turn out to be that coarse, we sleep only while that is sure to end in time and go round and round the
// event loop for the rest. That costs about a third of one core, and only while somebody is connected.

/** A hair over a 60th of a second: rounding must never leave a step undone until the next beat. */
const STEP = 1000 / 60 + 1e-5;
/** Time between beats while nobody is connected. */
const REST = 250;
/** Timers this late on average are coarse ones. Good ones are late by half a millisecond, those of Windows by 8. */
const COARSE = 4;
/** The longest a coarse timer can be late, and how late a beat may be before it is worth staying awake for. */
const LATEST = 15.7;
const TOLERANCE = 4;

const realTime = { now: () => performance.now(), setTimeout, clearTimeout, setImmediate, clearImmediate };

export class Metronome {
  #beat;
  #time;
  #due = 0;
  #late = 0; // how late timers are on average
  #playing = false;
  #over = false;
  #timer = null;
  #soon = null;

  /**
   * beat(now) gets the time at which it should have happened, not the slightly later time at which it did, so whoever
   * counts steps of 1/60 s in it finds exactly one due each time. After a hold-up it may find several.
   */
  constructor(beat, time = realTime) {
    this.#beat = beat;
    this.#time = time;
    this.#restart();
  }

  /** True for 60 beats a second, false for a few. */
  set playing(on) {
    if (on === this.#playing || this.#over) return;
    this.#playing = on;
    this.#restart();
  }

  /** For good: the last players to be thrown out must not set it going again. */
  stop() {
    this.#over = true;
    this.#silence();
  }

  #silence() {
    this.#time.clearTimeout(this.#timer);
    this.#time.clearImmediate(this.#soon);
  }

  #restart() {
    this.#silence();
    this.#due = this.#time.now();
    this.#wait();
  }

  #wait() {
    const from = this.#time.now();
    const left = this.#due - from;
    const careful = this.#playing && this.#late > COARSE;
    const nap = careful ? Math.floor(left + TOLERANCE - LATEST) : Math.ceil(left);
    if (nap < 1) {
      this.#soon = this.#time.setImmediate(this.#wake);
      return;
    }
    this.#timer = this.#time.setTimeout(() => {
      this.#late += (this.#time.now() - from - nap - this.#late) * 0.03;
      this.#wake();
    }, nap);
  }

  #wake = () => {
    const now = this.#time.now();
    if (now < this.#due) return this.#wait();
    let at = now;
    if (this.#playing) {
      // Beats that were missed altogether are skipped. After a very long gap (a laptop that slept) start afresh.
      const behind = Math.floor((now - this.#due) / STEP);
      if (behind < 60) at = this.#due + behind * STEP;
    }
    this.#due = at + (this.#playing ? STEP : REST);
    // Book the next one first: then a beat that fails or takes its time does not matter.
    this.#wait();
    this.#beat(at);
  };
}
