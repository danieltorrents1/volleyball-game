// Thumbs, mouse, keys and gamepad, all boiled down to the same few wishes: where to walk, which buttons are down,
// which way to guard, and the strokes of the finger on the fight.
import { BTN, clamp } from '../../shared/constants.js';
import { Strokes } from './strokes.js';

const STICK = { reach: 54, dead: 0.16, full: 0.86 }; // px, and parts of that
const GUARD_DRAG = 15; // px from where Block was pressed before it means a side
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'dodge', KeyE: 'grab', KeyF: 'grab', ShiftLeft: 'block', ShiftRight: 'block', KeyC: 'bottle', KeyQ: 'next', Tab: 'next', KeyR: 'flop',
};
const BIT = { dodge: BTN.LEAP, grab: BTN.GRAB, block: BTN.BLOCK, bottle: BTN.NERVE, flop: BTN.FLOP };
/** Flicks of a gamepad's right stick, as lines on the enemy (see aim.js), by eighths of a turn from "right" upwards. */
const FLICKS = [
  [-0.5, 0.3, 0.5, 0.3], [-0.5, 0.56, 0.5, 0.56], [0, -0.4, 0, 0.6], [0.5, 0.56, -0.5, 0.56],
  [0.5, 0.3, -0.5, 0.3], [0.5, -0.35, -0.5, -0.35], [0, 0.95, 0, 0], [-0.5, -0.35, 0.5, -0.35],
];

export class Controls {
  /** node: gets the fingers. place(clientX, clientY) -> [x, y] on the stage. options: see client/ui/store.js. */
  constructor(node, { place, options }) {
    Object.assign(this, { node, place, options });
    this.on = false;
    this.brave = false; // is the Bottle button there? Only when it is full
    this.device = 'touch';
    this.size = { w: 844, h: 390 };
    this.fingers = new Map(); // pointer id -> what it is doing
    this.keys = new Set();
    this.strokes = null; // of the newest finger on the fight
    this.hover = null; // where the mouse is
    this.pad = { flick: false, trigger: false, next: false };
    this.polled = 0;
    this.beat = 16; // ms from one frame to the next, about
    this.taps = 0; // buttons pressed and let go between two frames
    this.next = false;
    this.done = [];
    this.layout(this.size, {});
    const listen = (type, f) => node.addEventListener(type, f, { passive: false });
    listen('pointerdown', (e) => this.#down(e));
    listen('pointermove', (e) => this.#move(e));
    listen('pointerup', (e) => this.#up(e, false));
    listen('pointercancel', (e) => this.#up(e, true));
    listen('contextmenu', (e) => e.preventDefault());
    listen('touchstart', (e) => this.on && e.cancelable && e.preventDefault()); // no magnifier, no scrolling
    addEventListener('keydown', (e) => this.#key(e, true));
    addEventListener('keyup', (e) => this.#key(e, false));
    addEventListener('blur', () => this.reset());
  }

  /** Where everything is, for a stage of this size with these margins { left, right, top, bottom }. */
  layout(size, { left = 0, right = 0, top = 0, bottom = 0 }) {
    this.size = size;
    const { w, h } = size;
    const u = clamp(Math.min(w, h) / 390, 0.86, 1.3) * (this.options.buttons || 1);
    const mirror = this.options.leftHanded;
    const side = mirror ? left : right;
    const at = (dx, dy, r) => ({ x: mirror ? side + dx * u : w - side - dx * u, y: h - bottom - dy * u, r: r * u });
    this.buttons = { block: at(66, 66, 45), dodge: at(160, 50, 35), grab: at(56, 165, 31), bottle: at(148, 134, 28) };
    this.split = mirror ? w * 0.6 : w * 0.4;
    const far = mirror ? w - right - 108 * u : left + 108 * u;
    this.stick = { x: far, y: h - bottom - 96 * u, r: STICK.reach * u };
    this.top = top;
  }

  set active(on) {
    if (this.on === on) return;
    this.on = on;
    this.reset();
  }

  reset() {
    this.fingers.clear();
    this.keys.clear();
    this.strokes = null;
    this.taps = 0;
    this.next = false;
    this.done.length = 0;
  }

  // ---------------------------------------------------------------- fingers and mouse

  #down(e) {
    if (!this.on) return;
    e.preventDefault();
    const [x, y] = this.place(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') return this.#mouse(e, x, y);
    this.device = 'touch';
    try {
      this.node.setPointerCapture(e.pointerId);
    } catch {
      // It has already been lifted.
    }
    let role = null;
    for (const [name, b] of Object.entries(this.buttons)) if ((name !== 'bottle' || this.brave) && Math.hypot(x - b.x, y - b.y) < b.r + 7) role = name;
    const walks = this.options.leftHanded ? x > this.split : x < this.split;
    role ||= walks && ![...this.fingers.values()].some((f) => f.role === 'move') ? 'move' : 'fight';
    this.#press(e.pointerId, role, x, y, e.timeStamp);
  }

  #press(id, role, x, y, t) {
    const f = { role, x, y, x0: x, y0: y };
    this.fingers.set(id, f);
    if (BIT[role]) this.taps |= BIT[role];
    if (role === 'fight') {
      f.strokes = this.strokes = new Strokes({ scale: this.device === 'mouse' ? 0.8 : 1, beat: this.beat });
      f.strokes.start(x, y, t);
      this.taps |= BTN.HOLD;
    }
  }

  #move(e) {
    if (e.pointerType === 'mouse') {
      if (this.on) this.#mouse(e, ...this.place(e.clientX, e.clientY));
      return;
    }
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.#drag(f, e);
  }

  // Browsers bundle the movements between two frames; a quick swipe needs every one of them.
  #drag(f, e) {
    const parts = f.strokes ? e.getCoalescedEvents?.() || [] : [];
    for (const c of parts.length ? parts : [e]) {
      [f.x, f.y] = this.place(c.clientX, c.clientY);
      f.strokes?.move(f.x, f.y, c.timeStamp);
    }
    if (f.role !== 'move') return;
    // The stick follows a thumb that wanders off.
    const l = Math.hypot(f.x - f.x0, f.y - f.y0);
    const most = this.stick.r * 1.25;
    if (l > most) {
      f.x0 += ((f.x - f.x0) * (l - most)) / l;
      f.y0 += ((f.y - f.y0) * (l - most)) / l;
    }
  }

  #up(e, lost) {
    if (e.pointerType === 'mouse') return this.#mouse(e, ...this.place(e.clientX, e.clientY));
    this.#release(e.pointerId, e.timeStamp, lost);
  }

  #release(id, t, lost = false) {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    if (!f.strokes) return;
    if (lost) f.strokes.cancel();
    else f.strokes.end(f.x, f.y, t);
    this.done.push(...f.strokes.take());
  }

  // One pointer, several buttons.
  #mouse(e, x, y) {
    this.device = 'mouse';
    this.hover = [x, y];
    for (const [bit, id, role] of [[1, 'mouse', 'fight'], [2, 'mouse2', 'block']]) {
      const down = (e.buttons & bit) !== 0;
      const f = this.fingers.get(id);
      if (down && !f && e.type === 'pointerdown' || (down && !f && e.type === 'pointermove' && e.button >= 0)) {
        this.#press(id, role, x, y, e.timeStamp);
        try {
          this.node.setPointerCapture(e.pointerId);
        } catch {
          // Gone already.
        }
      } else if (down && f) this.#drag(f, e);
      else if (!down && f) this.#release(id, e.timeStamp);
    }
  }

  // ---------------------------------------------------------------- keys and gamepad

  #key(e, down) {
    const what = KEYS[e.code];
    if (!what || !this.on || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!down) {
      this.keys.delete(what);
      return;
    }
    this.device = 'mouse';
    this.keys.add(what);
    if (what === 'next') this.next = true;
    if (BIT[what]) this.taps |= BIT[what];
  }

  #gamepad(wish) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const g = [...pads].find((p) => p && p.connected && p.mapping === 'standard');
    if (!g) return;
    const [lx, ly, rx, ry] = g.axes;
    const on = (i) => g.buttons[i]?.pressed;
    const push = Math.hypot(lx, ly);
    const flick = Math.hypot(rx, ry);
    if (push > 0.2 || flick > 0.4 || g.buttons.some((b) => b.pressed)) this.device = 'pad';
    if (this.device !== 'pad') return;
    if (push > 0.2) wish.move = [lx, -ly];
    const guarding = on(6) || on(4);
    if (guarding) wish.buttons |= BTN.BLOCK;
    if (on(0)) wish.buttons |= BTN.LEAP;
    if (on(1)) wish.buttons |= BTN.NERVE;
    if (on(2) || on(3)) wish.buttons |= BTN.GRAB;
    if (on(5) && !this.pad.next) wish.next = true;
    this.pad.next = on(5);
    if (guarding && flick > 0.5) wish.guard = Math.atan2(-ry, rx);
    if (!guarding && flick > 0.75 && !this.pad.flick) {
      this.pad.flick = true;
      this.pad.trigger = false;
      wish.strokes.push({ kind: 'slash', line: FLICKS[((Math.round((Math.atan2(-ry, rx) / Math.PI) * 4) % 8) + 8) % 8] });
    } else if (flick < 0.4) this.pad.flick = false;
    if (on(7) && !this.pad.flick) {
      wish.buttons |= BTN.HOLD;
      this.pad.trigger = true;
    } else if (!on(7)) {
      if (this.pad.trigger) wish.strokes.push({ kind: 'tap', line: [0, 0.3, 0, 0] });
      this.pad.trigger = false;
    }
  }

  // ---------------------------------------------------------------- once a frame

  /**
   * What the player wants now: { move: [right, up] up to 1 long, buttons, guard: angle or null (0 = right, a quarter
   * turn = above), at: [x, y] of the finger or mouse, strokes: [{ kind, a, b } or { kind, line }], next: change enemy }
   */
  poll(now) {
    this.beat += (clamp(now - this.polled, 4, 200) - this.beat) * 0.1;
    this.polled = now;
    const wish = { move: [0, 0], buttons: this.taps, guard: null, at: null, strokes: [], next: this.next };
    this.taps = 0;
    this.next = false;
    if (!this.on) return wish;
    for (const f of this.fingers.values()) {
      if (BIT[f.role]) wish.buttons |= BIT[f.role];
      if (f.role === 'move') wish.move = this.#lean(f);
      if (f.role === 'block' && Math.hypot(f.x - f.x0, f.y - f.y0) > GUARD_DRAG) wish.guard = Math.atan2(f.y0 - f.y, f.x - f.x0);
      if (!f.strokes) continue;
      f.strokes.tick(now);
      this.done.push(...f.strokes.take());
      if (f.strokes.holding) wish.buttons |= BTN.HOLD;
      else wish.buttons &= ~BTN.HOLD;
      wish.at = [f.x, f.y];
    }
    wish.strokes = this.done.splice(0);
    if (wish.strokes.length) wish.buttons &= ~BTN.HOLD;
    if (!wish.at && this.device === 'mouse') wish.at = this.hover;
    for (const k of this.keys) if (BIT[k]) wish.buttons |= BIT[k];
    const x = this.keys.has('right') - this.keys.has('left');
    const y = this.keys.has('up') - this.keys.has('down');
    if (x || y) wish.move = [x / Math.hypot(x, y), y / Math.hypot(x, y)];
    this.#gamepad(wish);
    return wish;
  }

  #lean(f) {
    const dx = (f.x - f.x0) / this.stick.r;
    const dy = (f.y0 - f.y) / this.stick.r;
    const l = Math.hypot(dx, dy);
    if (l < STICK.dead) return [0, 0];
    const k = clamp((l - STICK.dead) / (STICK.full - STICK.dead), 0, 1) / l;
    return [dx * k, dy * k];
  }
}
