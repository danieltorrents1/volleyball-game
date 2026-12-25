// All the sound of the game. Nothing is loaded: every sound is made in code (see audio/sounds.js, the
// recipes, and audio/tunes.js, the music) and kept as a buffer. This file is the front door; it only listens
// to what the game says is happening and never decides anything about the fight.
//
//   bank      makes the sounds in the background and keeps them     studio, synth   how they are made
//   desk      mixes what is playing                                 reactions       event -> sound
//   loops     engines, trains, sirens                              jukebox, announcer, commentary
import { PART } from '../shared/constants.js';
import { Announcer } from './audio/announcer.js';
import { Bank } from './audio/bank.js';
import { Commentary } from './audio/commentary.js';
import { Desk } from './audio/desk.js';
import { Jukebox } from './audio/jukebox.js';
import { Loops } from './audio/loops.js';
import { react } from './audio/reactions.js';
import { SOUNDS } from './audio/sounds.js';

const VOLUMES = { master: 1, sfx: 1, music: 0.7, voice: 1 };

// Made first, in this order: menus, then whatever a fight needs from its first second.
const FIRST = [
  'ui.tap', 'ui.back', 'ui.toggle', 'ui.count', 'ui.fight', /^swing/, /^block/, 'parry', 'clash', 'hit.cut', 'hit.stab', 'hit.thwack',
  'hit.punch', 'hit.deep', 'hit.fall', 'heave', 'dodge', 'duck', 'lean', 'counter', /^butt/, /^sever/, 'guard.break', 'loop.wind', 'glint', 'leap', 'land', 'down',
  /^injury/, 'shave', 'winded', /^armour/, 'hit.neck', 'hit.ping', 'hit.tink', 'hit.kick', 'die',
  /^gun/, 'hit.shot', /^grab/, 'dry',
];
// Only heard in one arena, and only kept while that is where the game is.
const ARENAS = {
  estate: ['step.estate', 'air.estate', 'far.dog', 'far.moped', 'far.siren', 'far.ball', 'far.shout'],
  shop: ['step.shop', 'air.shop', 'far.bell', 'far.knife', 'far.moped'],
  bridge: ['step.bridge', 'air.bridge', 'far.siren', 'far.gull', 'cue.siren', 'cue.clunk', 'loop.machine', 'splash.thames'],
  tube: ['step.tube', 'air.tube', 'far.drip', 'cue.chime', 'loop.rumble', 'loop.train', 'hit.train'],
  ben: ['step.ben', 'air.ben', 'far.tick', 'cue.hands', 'cue.bong', 'loop.sweep', 'hit.hand', 'chip.glass', 'spark.glass', 'splash.fall'],
  bus: ['step.bus', 'air.bus', 'far.car', 'far.toot', 'cue.horn1', 'cue.horn2', 'loop.sign', 'hit.sign', 'splash.road'],
};
const LOCAL = new Set(Object.values(ARENAS).flat());
const COMMON = Object.keys(SOUNDS).filter((key) => !LOCAL.has(key));
const CORE = FIRST.flatMap((want) => COMMON.filter((key) => (want.test ? want.test(key) : want === key)));

const NEAR = 3.5; // metres from the camera within which a sound is at full level
const FALL = 0.85; // how fast it fades beyond: 1 = halved with every doubling, as in the open air
const WIDTH = 0.8; // how far to the side the panning goes
const BRIGHT = 18000; // Hz a sound nearby may reach
const DULL = 13; // metres over which air and corners take away two thirds of that
const OWN = 1.15; // what you do and what is done to you is louder
const STREAK = 5; // seconds within which another parry counts as the next in a row
const REMARK = 0.35; // seconds the announcer waits before a remark, so that real news can go first
const STALLED_MS = 700; // an audio clock that stands still for this long after a tap is dead

const TAPS = ['touchend', 'pointerup', 'click', 'keydown'];

/** Reads a point given as [x, y, z] or {x, y, z}. */
function copy(out, p) {
  out[0] = p[0] ?? p.x;
  out[1] = p[1] ?? p.y;
  out[2] = p[2] ?? p.z;
}

export class Sound {
  constructor(volumes = {}) {
    this.volumes = { ...VOLUMES, ...volumes };
    this.bank = new Bank();
    this.jukebox = new Jukebox(this.bank);
    this.loops = new Loops();
    this.commentary = new Commentary();
    this.remark = { text: '', at: 0, better: false }; // about to be said
    this.announcer = new Announcer((on) => this.desk?.talk(on));
    this.bank.onready = (key) => this.jukebox.ready(key);
    this.ctx = null;
    this.desk = null;
    this.dead = false; // the audio context no longer recovers: the next tap makes a new one
    this.checking = 0;
    this.unlocked = false;
    this.map = '';
    this.step = 'step.shop'; // the footstep of this arena
    this.ear = [0, 2, 0];
    this.right = [1, 0, 0];
    this.level = 1; // of the event being handled
    this.place = { gain: 0, pan: 0, cut: 0 };
    this.chest = [0, 0, 0];
    this.parries = new Map(); // fighter -> [when the last one was, how many in a row]
  }

  // ---------------------------------------------------------------------------------------- on and off

  /** Turns the sound on. Browsers only allow it from inside a tap, click or key press. Harmless to repeat. */
  unlock() {
    if (!this.unlocked) {
      this.unlocked = true;
      this.announcer.prime();
      this.#watch();
    }
    if (!globalThis.AudioContext || !globalThis.OfflineAudioContext) return;
    if (!this.ctx || this.dead) this.#open();
    if (this.ctx) this.#wake();
  }

  /** Phones silence a page when they are locked or called, and need another tap to let it speak again. */
  #watch() {
    const doc = globalThis.document;
    if (!doc) return;
    for (const type of TAPS) doc.addEventListener(type, () => this.unlock(), { capture: true, passive: true });
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) {
        this.announcer.hush();
        this.ctx?.suspend().catch(() => {});
      } else if (this.ctx) this.#resume();
    });
  }

  #open() {
    const old = this.ctx;
    this.dead = false;
    try {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.desk = new Desk(ctx, this.volumes);
      this.ctx = ctx;
    } catch {
      return; // no sound card, or too many contexts: carry on in silence
    }
    old?.close().catch(() => {});
    if (this.map) this.desk.room(this.map);
    this.jukebox.attach(this.ctx, this.desk.tunes);
    this.#order();
  }

  #resume() {
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  /** Resumes, then makes sure that the clock really runs: after a phone call an iPhone may only pretend. */
  #wake() {
    this.#resume();
    if (this.checking) return;
    const { ctx } = this;
    const before = ctx.currentTime;
    this.checking = setTimeout(() => {
      this.checking = 0;
      if (this.ctx === ctx && !globalThis.document?.hidden && ctx.currentTime === before) this.dead = true;
    }, STALLED_MS);
  }

  /** What to make, most urgent first. */
  #order() {
    if (!this.ctx) return;
    this.bank.want(COMMON);
    this.bank.want(['tune.fight']);
    if (this.map) this.bank.want(ARENAS[this.map], true);
    this.bank.want(CORE, true);
    this.bank.want([this.step], true);
  }

  #enter(map) {
    this.map = map;
    this.step = `step.${map}`;
    this.parries.clear();
    this.commentary.reset();
    this.bank.drop([...LOCAL].filter((key) => !ARENAS[map]?.includes(key)));
    this.desk?.room(map);
    this.#order();
  }

  get #on() {
    return this.desk !== null && this.ctx.state === 'running';
  }

  setVolumes(patch) {
    Object.assign(this.volumes, patch);
    this.desk?.setVolumes(this.volumes);
  }

  // ------------------------------------------------------------------------------------ what the game says

  event(e, view) {
    if (!this.#on || !view) return;
    this.level = view.me >= 0 && (e.f === view.me || e.by === view.me) ? OWN : 1;
    react(this, e, view);
    this.level = 1;
    this.#comment(e);
  }

  /** Every frame. `ears` = where the camera is and which way its right hand points; `dt` in real seconds. */
  frame(view, ears, dt) {
    if (ears) {
      copy(this.ear, ears.p);
      copy(this.right, ears.right);
    }
    if (view.map !== this.map && ARENAS[view.map]) this.#enter(view.map);
    if (!this.#on) return;
    this.desk.haste(view.slow ?? 1, this.loops.faint);
    this.#speakUp();
    this.loops.frame(this, view, dt);
    this.desk.settle();
    this.jukebox.frame();
  }

  /**
   * Menus and scores: tap, back, toggle, error, join, leave, ready, count, fight, round, lose, draw, win, beaten.
   * 'ui.tap' and 'tap' are the same thing.
   */
  ui(name) {
    const key = name.startsWith('ui.') ? name : `ui.${name}`;
    if (this.#on) this.flat(SOUNDS[key] ? key : 'ui.tap', 1);
  }

  /** 'title', 'fight', 'sudden' or null. Harmless to repeat every frame. */
  music(track) {
    if (track === this.jukebox.track) return;
    this.jukebox.play(track);
    // The title tune is big and not needed in a fight. It is made again when everybody is back in the menu.
    if (track === 'fight' || track === 'sudden') this.bank.drop(['tune.title']);
    if (this.ctx) this.bank.want(CORE, true);
  }

  /** The announcer says a line at once. A remark that was waiting is dropped, or takes its place if it fits better. */
  say(text) {
    const { remark } = this;
    const line = remark.better && remark.text ? remark.text : text;
    remark.text = '';
    if (!globalThis.document?.hidden) this.announcer.say(line, this.volumes.voice * this.volumes.master);
  }

  #comment(e) {
    if (this.jukebox.track === 'title' || (e.k !== 'parry' && e.k !== 'counter' && e.k !== 'butt' && e.k !== 'die')) return;
    const { ear, remark } = this;
    const now = this.ctx.currentTime;
    const text = this.commentary.pick(e, now, Math.hypot(e.p[0] - ear[0], e.p[1] - ear[1], e.p[2] - ear[2]));
    if (!text) return;
    remark.text = text;
    remark.at = now + REMARK;
    remark.better = e.k === 'die'; // knows more about this death than the usual line for a lost head
  }

  #speakUp() {
    const { remark } = this;
    if (!remark.text || this.ctx.currentTime < remark.at) return;
    if (this.announcer.line) remark.text = '';
    else this.say(remark.text);
  }

  // --------------------------------------------------------------------- for reactions.js and loops.js

  /** Works out how something at p is heard. `reach` > 1 carries further. */
  #hear(p, gain, reach) {
    const { ear, right, place } = this;
    const x = p[0] - ear[0];
    const y = p[1] - ear[1];
    const z = p[2] - ear[2];
    const d = Math.sqrt(x * x + y * y + z * z);
    const beyond = Math.max(0, d - NEAR) / reach;
    place.gain = gain * this.level * (NEAR / (NEAR + beyond)) ** FALL;
    place.pan = (WIDTH * (x * right[0] + y * right[1] + z * right[2])) / Math.max(d, 1.5);
    place.cut = BRIGHT * Math.exp(-beyond / DULL);
    return place;
  }

  /** Plays a sound at a place. Without a place it comes from right in front of you. */
  at(key, p, gain, rate = 1, reach = 1) {
    if (!p) {
      this.flat(key, gain, rate);
      return;
    }
    const takes = this.bank.get(key);
    if (!takes?.length) return;
    const h = this.#hear(p, gain, reach);
    this.desk.play(key, takes, h.gain, rate, h.pan, h.cut);
  }

  flat(key, gain, rate = 1, pan = 0) {
    const takes = this.bank.get(key);
    if (takes?.length) this.desk.play(key, takes, gain, rate, pan);
  }

  hold(key, id, p, gain, rate = 1, reach = 1) {
    const takes = this.bank.get(key);
    if (!takes?.length) return;
    const h = this.#hear(p, gain, reach);
    this.desk.sustain(key, id, takes, h.gain, rate, h.pan, h.cut);
  }

  holdFlat(key, gain, rate = 1) {
    const takes = this.bank.get(key);
    if (takes?.length) this.desk.sustain(key, 0, takes, gain, rate);
  }

  dip(level, seconds) {
    this.desk.dip(level, seconds);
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
    const now = this.ctx.currentTime;
    const last = this.parries.get(id);
    const n = last && now - last[0] < STREAK ? Math.min(4, last[1] + 1) : 0;
    this.parries.set(id, [now, n]);
    return n;
  }
}
