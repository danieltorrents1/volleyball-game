// Drawn on top of the fight: thumb controls, the trail of a swipe, whom we are locked on to, names, and arrows to
// whoever is out of sight. Purely a picture: it is told everything and decides nothing.
import { COLORS } from '../shared/constants.js';
import { qRot } from '../shared/math3.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { onScreen } from './input/aim.js';

const INK = '#15131d';
const ENAMEL = '#f4f1e8';
const RED = '#e8363c';
const BRASS = '#ffc83d';
const FONT = "'Cabin', sans-serif";
const TRAIL = 150; // ms a swipe stays visible

const PATHS = {
  // Drawn in a box from -1 to 1.
  block: 'M0 -.82 C.28 -.62 .5 -.56 .74 -.54 C.76 .1 .52 .58 0 .86 C-.52 .58 -.76 .1 -.74 -.54 C-.5 -.56 -.28 -.62 0 -.82Z M0 -.56 L0 .58 M-.5 -.1 L.5 -.1',
  leap: 'M-.62 .62 C-.3 .1 .02 -.2 .5 -.42 M.5 -.42 L.12 -.58 M.5 -.42 L.36 -.02 M-.7 .86 L.7 .86',
  grab: 'M-.42 .1 L-.42 -.42 M-.14 0 L-.14 -.66 M.14 0 L.14 -.62 M.42 .12 L.42 -.4 M-.42 .1 C-.44 .66 -.2 .82 .06 .82 C.4 .82 .44 .5 .42 .12 M-.42 .3 C-.7 .1 -.78 .02 -.7 -.12',
};

export class Overlay {
  constructor(node) {
    this.canvas = document.createElement('canvas');
    Object.assign(this.canvas.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' });
    node.append(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.icons = Object.fromEntries(Object.entries(PATHS).map(([k, d]) => [k, new Path2D(d)]));
    this.trail = [];
    this.pulse = 0;
  }

  resize({ w, h }) {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.size = { w, h };
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  clear() {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** o = { view, cam, me, target, controls, wish, help, inReach, useful (something to grab), now } */
  draw(o) {
    const { g } = this;
    this.clear();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    this.pulse = o.now / 1000;
    this.#people(o);
    if (o.help && o.me?.alive) this.#threats(o);
    if (o.controls.on) {
      this.#swipe(o);
      if (o.controls.device === 'touch') this.#thumbs(o);
      else if (o.wish.guard !== null) this.#side(o);
    }
  }

  // ---------------------------------------------------------------- people

  #people({ view, cam, me, target, inReach }) {
    const { g, size } = this;
    const crowd = view.fighters.filter((f) => f.alive).length > 2;
    for (const f of view.fighters) {
      if (!f.alive || f.me) continue;
      const color = COLORS[f.color].hex;
      const head = [f.pos[0], f.pos[1] + 0.36, f.pos[2]];
      const at = onScreen(head, cam, size);
      if (!at || at[0] < 6 || at[0] > size.w - 6) {
        if (f !== target || !at) this.#arrow(f, cam, color);
        continue;
      }
      const [x, y] = [at[0], Math.max(at[1], 84)];
      const foe = !me || me.team < 0 || f.team !== me.team;
      if (f === target) this.#lock(x, y - 7, inReach);
      if (crowd || !foe) this.#name(f.name, x, y - (f === target ? 21 : 6), foe ? ENAMEL : '#bfe8c5', color);
    }
    // Where am I? Only asked in the first seconds.
    if (me && me.alive && me.frozen) {
      const at = onScreen([me.pos[0], me.pos[1] + 0.42, me.pos[2]], cam, size);
      if (at) this.#name('You', at[0], at[1] - 8 - Math.abs(Math.sin(this.pulse * 5)) * 5, BRASS, COLORS[me.color].hex);
    }
    g.globalAlpha = 1;
  }

  #lock(x, y, inReach) {
    const { g } = this;
    const s = inReach ? 9 : 7;
    const bob = inReach ? Math.sin(this.pulse * 12) * 1.5 : 0;
    g.beginPath();
    g.moveTo(x - s, y - s * 0.9 + bob);
    g.lineTo(x + s, y - s * 0.9 + bob);
    g.lineTo(x, y + s * 0.55 + bob);
    g.closePath();
    g.lineWidth = 4.5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = inReach ? RED : ENAMEL;
    g.fill();
  }

  #name(text, x, y, color, dot) {
    const { g } = this;
    g.font = `700 13px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineWidth = 3.5;
    g.strokeStyle = INK;
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
    const w = g.measureText(text).width;
    g.beginPath();
    g.arc(x - w / 2 - 8, y - 4.5, 4, 0, 7);
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = dot;
    g.fill();
  }

  #arrow(f, cam, color) {
    const { g, size } = this;
    const v = [f.pos[6] - cam.p[0], 0, f.pos[8] - cam.p[2]];
    const right = v[0] * cam.right[0] + v[2] * cam.right[2] > 0;
    const x = right ? size.w - 20 : 20;
    const y = size.h * 0.42;
    const s = right ? 1 : -1;
    g.beginPath();
    g.moveTo(x + 11 * s, y);
    g.lineTo(x - 5 * s, y - 11);
    g.lineTo(x - 1 * s, y);
    g.lineTo(x - 5 * s, y + 11);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = color;
    g.fill();
  }

  // A wedge beside the player on the side from which a blow is coming: help for beginners.
  #threats({ view, cam, me }) {
    const { g, size } = this;
    const at = onScreen([me.pos[3], me.pos[4], me.pos[5]], cam, size);
    if (!at) return;
    for (const f of view.fighters) {
      if (!f.alive || f.me || f.target !== me.pid || !(f.windup || f.strike)) continue;
      const w = WEAPON_LIST[f.w];
      const d = Math.hypot(f.pos[6] - me.pos[6], f.pos[8] - me.pos[8]);
      if (d > (w.kind === 'gun' ? 12 : w.reach[1] + 0.9)) continue;
      const tip = qRot(f.wq, [0, 0, Math.max(w.tip, 0.12)]);
      const p = onScreen([f.wp[0] + tip[0], f.wp[1] + tip[1], f.wp[2] + tip[2]], cam, size);
      if (!p) continue;
      const a = Math.atan2(p[1] - at[1], p[0] - at[0]);
      const r = at[2] * 0.62;
      g.save();
      g.translate(at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r);
      g.rotate(a);
      const s = (f.heavy || f.charge > 0.3 ? 1.35 : 1) * (f.strike ? 1.2 : 1);
      g.beginPath();
      g.moveTo(-9 * s, 0);
      g.lineTo(6 * s, -11 * s);
      g.lineTo(2 * s, 0);
      g.lineTo(6 * s, 11 * s);
      g.closePath();
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = f.strike ? ENAMEL : RED;
      g.fill();
      g.restore();
    }
  }

  // ---------------------------------------------------------------- the player's own hands

  #swipe({ controls, now }) {
    const { g, trail } = this;
    const s = controls.strokes;
    if (s?.down && s.at) {
      const last = trail[trail.length - 1];
      if (!last || last[0] !== s.at[0] || last[1] !== s.at[1] || last.id !== s) trail.push(Object.assign([s.at[0], s.at[1], now], { id: s, cut: !!s.cut }));
    }
    while (trail.length && now - trail[0][2] > TRAIL) trail.shift();
    for (const [extra, color] of [[4, INK], [0, null]]) {
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        if (a.id !== b.id) continue;
        const k = 1 - (now - b[2]) / TRAIL;
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.lineWidth = Math.max(0.5, k * 9) + extra;
        g.strokeStyle = color || (b.cut ? BRASS : ENAMEL);
        g.stroke();
      }
    }
  }

  #thumbs(o) {
    const { g } = this;
    const { controls, me, useful, wish } = o;
    const { stick, buttons } = controls;
    const walk = [...controls.fingers.values()].find((f) => f.role === 'move');
    const [x, y] = walk ? [walk.x0, walk.y0] : [stick.x, stick.y];
    g.globalAlpha = walk ? 0.55 : 0.3;
    this.#disc(x, y, stick.r, 'rgba(21,19,29,.28)', ENAMEL, 2.5);
    g.globalAlpha = walk ? 0.9 : 0.42;
    let [kx, ky] = [x, y];
    if (walk) {
      const l = Math.hypot(walk.x - x, walk.y - y) || 1;
      const m = Math.min(l, stick.r);
      kx = x + ((walk.x - x) / l) * m;
      ky = y + ((walk.y - y) / l) * m;
    }
    this.#disc(kx, ky, stick.r * 0.44, ENAMEL, INK, 2.5);
    const bird = !me || !me.alive;
    const pressed = new Set([...controls.fingers.values()].map((f) => f.role));
    for (const [name, b] of Object.entries(buttons)) {
      if (bird && name !== 'leap') continue;
      const down = pressed.has(name);
      const ready = name !== 'leap' || bird || me.puff >= 20;
      g.globalAlpha = down ? 0.95 : ready ? (name === 'grab' && useful ? 0.92 : 0.62) : 0.28;
      this.#disc(b.x, b.y, b.r * (down ? 0.94 : 1), down || (name === 'grab' && useful) ? BRASS : ENAMEL, INK, 3);
      g.save();
      g.translate(b.x, b.y);
      g.scale(b.r * 0.55, b.r * 0.55);
      g.lineWidth = 0.17;
      g.strokeStyle = INK;
      g.stroke(this.icons[name]);
      g.restore();
    }
    g.globalAlpha = 1;
    if (wish.guard !== null) this.#arc(buttons.block.x, buttons.block.y, buttons.block.r + 9, wish.guard);
  }

  // With a mouse the side of the guard shows at the player's own body.
  #side({ me, cam, wish }) {
    const at = me && onScreen([me.pos[3], me.pos[4], me.pos[5]], cam, this.size);
    if (at) this.#arc(at[0], at[1], at[2] * 0.5, wish.guard);
  }

  #arc(x, y, r, side) {
    const { g } = this;
    for (const [w, c] of [[11, INK], [6, BRASS]]) {
      g.beginPath();
      g.arc(x, y, r, -side - 0.6, -side + 0.6);
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
  }

  #disc(x, y, r, fill, line, width) {
    const { g } = this;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = width;
    g.strokeStyle = line;
    g.stroke();
  }
}
