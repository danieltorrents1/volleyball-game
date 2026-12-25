// Thumbs, mouse, keys and gamepad, all boiled down to the same few wishes: where to walk, which buttons are down,
// which way to guard, and the strokes of the finger on the fight.
import { BTN, clamp } from '../../shared/constants.js';
import { keys } from '../ui/keys.js';
import { Strokes } from './strokes.js';

const STICK = { reach: 54, dead: 0.16, full: 0.86 }; // px, and parts of that
const GUARD_DRAG = 15; // px from where Block was pressed before it means a side
const LEASH = 44; // px a mouse may drag its guard away: after that the centre follows, and a flick back changes sides at once
const HEAD_REST = 240; // ms after which a head that was moved comes back to the middle, so that the same way counts again
const BUTTONS = [[1, 'Mouse0'], [4, 'Mouse1'], [2, 'Mouse2'], [8, 'Mouse3'], [16, 'Mouse4']]; // bits of e.buttons
const BIT = { dodge: BTN.LEAP, grab: BTN.GRAB, block: BTN.BLOCK, bottle: BTN.NERVE, flop: BTN.FLOP };
/** Flicks of a gamepad's right stick, as lines on the enemy (see aim.js), by eighths of a turn from "right" upwards. */
const FLICKS = [
  [-0.5, 0.3, 0.5, 0.3], [-0.5, 0.56, 0.5, 0.56], [0, -0.4, 0, 0.6], [0.5, 0.56, -0.5, 0.56],
  [0.5, 0.3, -0.5, 0.3], [0.5, -0.35, -0.5, -0.35], [0, 0.95, 0, 0], [-0.5, -0.35, 0.5, -0.35],
];

export class Controls {
  /**
   * node: gets the fingers. place(clientX, clientY) -> [x, y] on the stage. options: see client/ui/store.js.
   * freed(): the browser has taken a captured mouse away from us, which is what Esc does.
   */
  constructor(node, { place, options, freed = () => {} }) {
    Object.assign(this, { node, place, options, freed });
    this.on = false;
    this.brave = false; // is the Bottle button there? Only when it is full
    this.boxing = false; // bare hands: Block and a direction moves the head
    this.device = 'touch';
    this.size = { w: 844, h: 390 };
    this.fingers = new Map(); // pointer id -> what it is doing
    this.held = new Map(); // key or mouse button that is down -> what it does
    this.strokes = null; // of the newest finger on the fight
    this.hover = null; // where the mouse is
    this.pad = { flick: false, trigger: false, next: false };
    this.polled = 0;
    this.beat = 16; // ms from one frame to the next, about
    this.taps = 0; // buttons pressed and let go between two frames
    this.next = 0;
    this.done = [];
    this.layout(this.size, {});
    const listen = (type, f) => node.addEventListener(type, f, { passive: false });
    listen('pointerdown', (e) => this.#down(e));
    listen('pointermove', (e) => this.#move(e));
    listen('pointerup', (e) => this.#up(e, false));
    listen('pointercancel', (e) => this.#up(e, true));
    listen('contextmenu', (e) => e.preventDefault());
    listen('mousedown', (e) => e.button > 0 && e.preventDefault()); // no scrolling with the wheel button
    listen('mouseup', (e) => e.button > 2 && e.preventDefault()); // nor back a page
    listen('wheel', (e) => this.#wheel(e));
    listen('touchstart', (e) => this.on && e.cancelable && e.preventDefault()); // no magnifier, no scrolling
    addEventListener('keydown', (e) => this.#key(e, true));
    addEventListener('keyup', (e) => this.#key(e, false));
    addEventListener('blur', () => this.reset());
    document.addEventListener('pointerlockchange', () => {
      if (this.captured || !this.on || !this.caught) return;
      this.caught = false;
      this.freed();
    });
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

  /** Does the fight have the mouse to itself, so that it cannot leave the window? */
  get captured() {
    return document.pointerLockElement === this.node;
  }

  set active(on) {
    if (this.on === on) return;
    this.on = on;
    this.reset();
    this.node.classList.toggle('playing', on);
    if (!on && this.captured) {
      this.caught = false;
      document.exitPointerLock();
    }
  }

  /** What the mouse is over: 'far', 'near' (in reach) or 'heart'. The style sheet has a cursor for each. */
  aim(state) {
    if (this.state === state) return;
    this.state = state;
    this.node.dataset.aim = state;
  }

  reset() {
    this.fingers.clear();
    this.held.clear();
    this.strokes = null;
    this.taps = 0;
    this.next = 0;
    this.done.length = 0;
  }

  // ---------------------------------------------------------------- fingers and mouse

  #down(e) {
    if (!this.on) return;
    e.preventDefault();
    const [x, y] = this.place(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') return this.#mouse(e);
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
    const f = { role, x, y, x0: x, y0: y, t };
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
      if (this.on) this.#mouse(e);
      return;
    }
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.#drag(f, e);
  }

  // Browsers bundle the movements between two frames; a quick swipe needs every one of them.
  #drag(f, e) {
    const parts = f.strokes ? e.getCoalescedEvents?.() || [] : [];
    for (const c of parts.length ? parts : [e]) this.#to(f, ...this.place(c.clientX, c.clientY), c.timeStamp);
  }

  #to(f, x, y, t) {
    if (f.x === x && f.y === y) return;
    f.x = x;
    f.y = y;
    f.t = t;
    f.strokes?.move(x, y, t);
    // The stick follows a thumb that wanders off, and the guard a mouse.
    if (f.role !== 'move' && !(f.role === 'block' && this.device === 'mouse')) return;
    const l = Math.hypot(x - f.x0, y - f.y0);
    const most = f.role === 'move' ? this.stick.r * 1.25 : LEASH;
    if (l > most) {
      f.x0 += ((x - f.x0) * (l - most)) / l;
      f.y0 += ((y - f.y0) * (l - most)) / l;
    }
  }

  #up(e, lost) {
    if (e.pointerType === 'mouse') return this.on && this.#mouse(e);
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

  // One pointer, several buttons. Whatever strikes or blocks, a button or a key, is steered by the mouse.
  #mouse(e) {
    this.device = 'mouse';
    const parts = this.held.size && e.type === 'pointermove' ? e.getCoalescedEvents?.() || [] : [];
    for (const c of parts.length ? parts : [e]) {
      if (this.captured) {
        const [x, y] = this.hover || [this.size.w / 2, this.size.h / 2];
        const k = this.options.mouse || 1;
        this.hover = [clamp(x + c.movementX * k, 0, this.size.w), clamp(y + c.movementY * k, 0, this.size.h)];
      } else this.hover = this.place(c.clientX, c.clientY);
      for (const f of this.fingers.values()) if (f.key) this.#to(f, ...this.hover, c.timeStamp);
    }
    for (const [bit, code] of BUTTONS) {
      const down = (e.buttons & bit) !== 0;
      if (down === this.held.has(code)) continue;
      // A button that went down over a menu does not belong to us.
      if (down && e.type !== 'pointerdown' && !(e.type === 'pointermove' && e.button >= 0)) continue;
      this.#code(code, down, e.timeStamp);
    }
    if (e.type !== 'pointerdown') return;
    if (this.options.capture && !this.captured) this.#catch();
    try {
      this.node.setPointerCapture(e.pointerId);
    } catch {
      // Gone already.
    }
  }

  async #catch() {
    try {
      await this.node.requestPointerLock();
      this.caught = true;
    } catch {
      // Not in this browser, or not just now: a free mouse does as well.
    }
  }

  #wheel(e) {
    if (!this.on) return;
    e.preventDefault();
    // One turn of the wheel is one notch, however many events a touchpad makes of it.
    if (!e.deltaY || e.timeStamp - (this.wheeled || 0) < 160) return;
    this.wheeled = e.timeStamp;
    const code = e.deltaY > 0 ? 'WheelDown' : 'WheelUp';
    this.#code(code, true, e.timeStamp);
    this.#code(code, false, e.timeStamp);
  }

  // ---------------------------------------------------------------- keys and gamepad

  #key(e, down) {
    if (!down) {
      this.#code(e.code, false, e.timeStamp); // always: a key must never hang
      return;
    }
    if (!keys.of(e.code) || !this.on || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    e.preventDefault();
    if (e.repeat) return;
    this.device = 'mouse';
    this.#code(e.code, true, e.timeStamp);
  }

  /** A key or button goes down or up. */
  #code(code, down, t) {
    if (!down) {
      const what = this.held.get(code);
      if (!what) return;
      this.held.delete(code);
      if ((what === 'strike' || what === 'block') && ![...this.held.values()].includes(what)) this.#release(what, t);
      return;
    }
    const what = keys.of(code);
    if (!what || this.held.has(code)) return;
    this.held.set(code, what);
    if (what === 'next') this.next = 1;
    else if (what === 'prev') this.next = -1;
    else if ((what === 'strike' || what === 'block') && !this.fingers.has(what)) {
      this.#press(what, what === 'strike' ? 'fight' : 'block', ...(this.hover || [this.size.w / 2, this.size.h * 0.4]), t);
      this.fingers.get(what).key = true;
    } else if (BIT[what]) this.taps |= BIT[what];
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
    if (on(5) && !this.pad.next) wish.next = 1;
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
   * turn = above), at: [x, y] of the finger or mouse, strokes: [{ kind, a, b } or { kind, line }], next: 1 or -1 to change enemy }
   */
  poll(now) {
    this.beat += (clamp(now - this.polled, 4, 200) - this.beat) * 0.1;
    this.polled = now;
    const wish = { move: [0, 0], buttons: this.taps, guard: null, at: null, strokes: [], next: this.next };
    this.taps = 0;
    this.next = 0;
    if (!this.on) return wish;
    for (const f of this.fingers.values()) {
      if (BIT[f.role]) wish.buttons |= BIT[f.role];
      if (f.role === 'move') wish.move = this.#lean(f);
      if (f.role === 'block' && this.boxing && now - f.t > HEAD_REST) {
        f.x0 = f.x;
        f.y0 = f.y;
      }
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
    const down = new Set(this.held.values());
    for (const k of down) if (BIT[k]) wish.buttons |= BIT[k];
    const x = down.has('right') - down.has('left');
    const y = down.has('up') - down.has('down');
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
