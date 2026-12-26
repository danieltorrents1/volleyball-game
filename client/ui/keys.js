// Which key does what: the player's own choice, kept on this device, and what every key is called on their keyboard.
// Controls ask it what a key means; prompts, help and options ask it what to write on the key they draw.
import { load, save } from './store.js';

/** What can be put on a key or a mouse button: [action, its name, what it is for]. */
export const ACTIONS = [
  ['up', 'Forwards', 'towards whoever you face'],
  ['down', 'Back', ''],
  ['left', 'Left', ''],
  ['right', 'Right', ''],
  ['strike', 'Strike', 'click to stab, drag to slash, hold for a heavy blow'],
  ['block', 'Block', 'move the mouse to cover one side; with bare hands, to move your head'],
  ['dodge', 'Dodge', 'tap to step or duck, hold to jump'],
  ['grab', 'Use', 'pick up, headbutt, spare, throw; hold for first aid'],
  ['hype', 'Hype', 'when all three bolts are full'],
  ['next', 'Next enemy', ''],
  ['prev', 'Enemy before', ''],
  ['flop', 'Drop down', 'fall over on purpose'],
  ['draw', 'Draw', 'in the streets: takes the weapon out of the coat, or puts it away'],
  ['phone', 'Phone', 'in the streets: map, jobs, crew, your things'],
  ['talk', 'Say something', 'in the streets'],
];
/** These come before the others as long as one walks about in the streets, so the same key can do one thing there and another in a fight. */
export const WALKING = [
  ['stroll', 'Stroll', 'held down: no hurry'],
  ['turnL', 'Look left', 'without the mouse'],
  ['turnR', 'Look right', ''],
];
const FIRST = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  strike: ['Mouse0', null], block: ['Mouse2', 'ShiftLeft'], dodge: ['Space', 'Mouse3'], grab: ['KeyE', 'KeyF'], hype: ['KeyC', 'Mouse1'],
  next: ['KeyQ', 'WheelDown'], prev: ['Tab', 'WheelUp'], flop: ['KeyR', null], draw: ['KeyX', null], phone: ['KeyM', null], talk: ['KeyT', null],
  stroll: ['ShiftLeft', null], turnL: ['ArrowLeft', null], turnR: ['ArrowRight', null],
};
/** Where something new goes if somebody has long since put something else on its usual key. */
const SPARE = ['KeyV', 'KeyG', 'KeyB', 'KeyN', 'KeyH', 'KeyJ', 'KeyZ'];
/** The browser or the system keeps these for itself (Ctrl and W closes the page), and Esc is always the menu. */
const TAKEN = /^(Escape|Meta.*|OS.*|Control.*|Alt.*|F\d+|ContextMenu|PrintScreen|Unidentified|)$/;
const CAPS = {
  Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', WheelUp: 'Wheel up', WheelDown: 'Wheel down',
  ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', ShiftLeft: 'Shift', ShiftRight: 'Right Shift',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\',
  Enter: 'Enter', Backspace: 'Back', CapsLock: 'Caps', PageUp: 'Pg up', PageDown: 'Pg dn', Delete: 'Del', Insert: 'Ins',
};
const LONG = { Mouse0: 'Left button', Mouse1: 'Middle button', Mouse2: 'Right button' };

export const allowed = (code) => !TAKEN.test(code || '');

class Keys {
  constructor() {
    this.map = structuredClone(FIRST);
    this.layout = null; // what is printed on the keys here: a W is a Z in France
    this.heard = new Set();
    const kept = load('keys');
    if (kept) for (const group of [ACTIONS, WALKING]) this.#restore(kept, group);
    this.#index();
    globalThis.navigator?.keyboard?.getLayoutMap?.().then((map) => {
      this.layout = map;
      this.#tell();
    }).catch(() => {}); // not allowed here: the names of an English keyboard have to do
  }

  // What somebody has chosen, as far as it makes sense. What the game has learned since then gets its usual key, if that is free.
  #restore(kept, group) {
    const seen = new Set();
    const two = (codes) => [0, 1].map((i) => {
      const c = codes[i];
      if (typeof c !== 'string' || !allowed(c) || seen.has(c)) return null;
      seen.add(c);
      return c;
    });
    const chosen = group.filter(([what]) => Array.isArray(kept[what]));
    for (const [what] of chosen) this.map[what] = two(kept[what]);
    if (chosen.some(([what]) => !this.map[what].some(Boolean))) {
      for (const [what] of group) this.map[what] = [...FIRST[what]];
      return;
    }
    for (const [what] of group) {
      if (chosen.some(([k]) => k === what)) continue;
      this.map[what] = two(FIRST[what]);
      if (!this.map[what].some(Boolean)) this.map[what] = two([SPARE.find((c) => !seen.has(c))]);
    }
  }

  /** What this key does, or undefined. walking: about in the streets, and not in a fight? */
  of(code, walking = false) {
    return (walking && this.walk.get(code)) || this.index.get(code);
  }

  /** What this key does already, among those that would get in each other's way. */
  taken(what, code) {
    return (WALKING.some(([k]) => k === what) ? this.walk : this.index).get(code);
  }

  /** Puts a key on an action. If it did something else before, that gets the key which is free now. */
  set(what, slot, code) {
    if (!allowed(code)) return false;
    const old = this.map[what][slot];
    if (old === code) return true;
    const other = this.taken(what, code);
    if (other) this.map[other][this.map[other].indexOf(code)] = other === what || !this.map[other].some((c) => c && c !== code) ? old : null;
    this.map[what][slot] = code;
    this.#changed();
    return true;
  }

  reset() {
    this.map = structuredClone(FIRST);
    this.#changed();
  }

  /** fn is called whenever something may be called differently from now on. Returns a way to stop that. */
  listen(fn) {
    this.heard.add(fn);
    return () => this.heard.delete(fn);
  }

  /** What stands on the key: short, for a drawing of it. */
  cap(code) {
    if (!code) return '';
    if (CAPS[code]) return CAPS[code];
    const printed = this.layout?.get(code);
    if (printed) return printed.toUpperCase();
    return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  }

  /** The main key of an action, short or as one would say it. */
  main(what) {
    return this.cap(this.map[what].find(Boolean));
  }

  say(what) {
    const code = this.map[what].find(Boolean);
    return LONG[code] ? `the ${LONG[code].toLowerCase()}` : this.cap(code);
  }

  #index() {
    const by = (group) => new Map(group.flatMap(([what]) => this.map[what].filter(Boolean).map((c) => [c, what])));
    this.index = by(ACTIONS);
    this.walk = by(WALKING);
  }

  #changed() {
    this.#index();
    save('keys', this.map);
    this.#tell();
  }

  #tell() {
    for (const fn of this.heard) fn();
  }
}

export const keys = new Keys();

/** What the buttons are called on each device. */
export const PAD = { strike: 'RT', block: 'LT', dodge: 'A', grab: 'X', hype: 'B', next: 'RB', draw: 'Y', phone: 'View', talk: 'D-pad up' };
const THUMB = { strike: 'Tap', block: 'Block', dodge: 'Dodge', grab: 'Grab', hype: 'Hype', next: '', draw: 'Draw', phone: 'Phone', talk: 'Talk' };
export const capOn = (device, what) => (device === 'pad' ? PAD[what] : device === 'touch' ? THUMB[what] : keys.main(what));
