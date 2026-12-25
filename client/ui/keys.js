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
  ['bottle', 'Hype', 'when all three bolts are full'],
  ['next', 'Next enemy', ''],
  ['prev', 'Enemy before', ''],
  ['flop', 'Drop down', 'fall over on purpose'],
];
const FIRST = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  strike: ['Mouse0', null], block: ['Mouse2', 'ShiftLeft'], dodge: ['Space', 'Mouse3'], grab: ['KeyE', 'KeyF'], bottle: ['KeyC', 'Mouse1'],
  next: ['KeyQ', 'WheelDown'], prev: ['Tab', 'WheelUp'], flop: ['KeyR', null],
};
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
    if (kept) {
      const seen = new Set();
      for (const [what] of ACTIONS) {
        const two = Array.isArray(kept[what]) ? kept[what].slice(0, 2).map((c) => (typeof c === 'string' && allowed(c) && !seen.has(c) && seen.add(c) ? c : null)) : null;
        if (two) this.map[what] = [two[0] ?? null, two[1] ?? null];
      }
      if (ACTIONS.some(([what]) => !this.map[what].some(Boolean))) this.map = structuredClone(FIRST);
    }
    this.#index();
    globalThis.navigator?.keyboard?.getLayoutMap?.().then((map) => {
      this.layout = map;
      this.#tell();
    }).catch(() => {}); // not allowed here: the names of an English keyboard have to do
  }

  /** What this key does, or undefined. */
  of(code) {
    return this.index.get(code);
  }

  /** Puts a key on an action. If it did something else before, that gets the key which is free now. */
  set(what, slot, code) {
    if (!allowed(code)) return false;
    const old = this.map[what][slot];
    if (old === code) return true;
    const other = this.of(code);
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
    this.index = new Map(Object.entries(this.map).flatMap(([what, codes]) => codes.filter(Boolean).map((c) => [c, what])));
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

/** What the four buttons of the fight are called on each device. */
export const PAD = { strike: 'RT', block: 'LT', dodge: 'A', grab: 'X', bottle: 'B', next: 'RB' };
const THUMB = { strike: 'Tap', block: 'Block', dodge: 'Dodge', grab: 'Grab', bottle: 'Hype', next: '' };
export const capOn = (device, what) => (device === 'pad' ? PAD[what] : device === 'touch' ? THUMB[what] : keys.main(what));
