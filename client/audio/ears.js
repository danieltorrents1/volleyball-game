// What one person hears: which sound belongs to what happens, how loud, at which pitch and from where. Playing it
// is the business of `out`. Goes to Roblox as it is (tools/roblox/translate.mjs): there `out` is place/sounds.luau,
// here it is audio.js.
//
//   out.play(key, p, gain, rate, reach, pan)   once. Without a p it is right in front of you
//   out.hold(key, id, p, gain, rate, reach)    keeps going for as long as it is asked for, frame after frame
//   out.dip(level, seconds)                    everything else steps back for a moment
//   out.now()                                  seconds, on a clock that never goes back
//   out.luck()                                 0 to 1, for pitches that are never quite the same twice. Only for the ear
import { PART } from '../../shared/constants.js';
import { Loops } from './loops.js';
import { react } from './reactions.js';
import { soleOf } from './district.js';

const OWN = 1.15; // what you do and what is done to you is louder
const STREAK = 5; // seconds within which another parry counts as the next in a row

export class Ears {
  constructor(out) {
    this.out = out;
    this.loops = new Loops();
    this.ear = [0, 2, 0]; // where the listener is
    this.level = 1; // of the event being handled
    this.sole = 'step.shop'; // the footstep of this place
    this.chest = [0, 0, 0];
    this.parries = new Map(); // fighter -> [when the last one was, how many in a row]
  }

  /** Somewhere else now. */
  enter(map) {
    this.sole = `step.${map}`;
    this.parries.clear();
  }

  /** The footstep there: a town has more than one kind of ground. */
  soleAt(p) {
    return this.sole === 'step.town' && p ? soleOf(p) : this.sole;
  }

  /** Something has happened: `e` is an event of the fight, `view` what the player sees of it. */
  hear(e, view) {
    this.level = view.me >= 0 && (e.f === view.me || e.by === view.me) ? OWN : 1;
    react(this, e, view);
    this.level = 1;
  }

  /** Every frame, `dt` in real seconds. */
  listen(view, dt) {
    this.loops.frame(this, view, dt);
  }

  // --------------------------------------------------------------------- for reactions.js and loops.js

  /** Plays a sound at a place. `reach` above 1 carries further. */
  play(key, p, gain, rate = 1, reach = 1) {
    if (p) this.out.play(key, p, gain * this.level, rate, reach, 0);
    else this.flat(key, gain, rate);
  }

  /** Plays a sound right in front of you, or to one side: `pan` from -1, left, to 1. */
  flat(key, gain, rate = 1, pan = 0) {
    this.out.play(key, null, gain, rate, 1, pan);
  }

  /** Keeps a sound going at a place. `id` tells apart several of the same. */
  hold(key, id, p, gain, rate = 1, reach = 1) {
    this.out.hold(key, id, p, gain, rate, reach);
  }

  /** Keeps a sound going that is all around you. */
  holdFlat(key, gain, rate = 1) {
    this.out.hold(key, 0, null, gain, rate, 1);
  }

  dip(level, seconds) {
    this.out.dip(level, seconds);
  }

  luck() {
    return this.out.luck();
  }

  fighter(view, id) {
    for (const f of view.fighters) if (f.id === id) return f;
    return null;
  }

  /** How much an event matters to the player: less when it is about neither them nor their enemy. */
  weight(e, view) {
    if (view.me < 0 || e.f === view.me || e.by === view.me) return 1;
    const me = this.fighter(view, view.me);
    return me?.target && this.fighter(view, e.f)?.pid === me.target ? 0.85 : 0.5;
  }

  /** Where a fighter's chest is, or null. The same array every time. */
  body(view, id) {
    const f = this.fighter(view, id);
    if (!f) return null;
    for (let i = 0; i < 3; i++) this.chest[i] = f.pos[PART.CHEST * 3 + i];
    return this.chest;
  }

  /** How many parries this fighter has just made in a row, 0 for the first, up to 4. */
  streak(id) {
    const now = this.out.now();
    const last = this.parries.get(id);
    const n = last && now - last[0] < STREAK ? Math.min(4, last[1] + 1) : 0;
    this.parries.set(id, [now, n]);
    return n;
  }
}
