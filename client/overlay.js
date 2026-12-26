// Drawn on top of the fight: thumb controls, the trail of a swipe, the part of the enemy it is meant for, whom we are
// locked on to, names, short words where something happens, and arrows to whoever is out of sight. Purely a picture: it is
// told everything and decides nothing.
import { COLORS, PART, clamp } from '../shared/constants.js';
import { FATAL } from '../shared/injury.js';
import { qRot } from '../shared/math3.js';
import { onPart } from '../shared/rig.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { onScreen } from './input/aim.js';
import { capsuleOf } from './input/mark.js';
import { weaponName } from './prompts.js';
import { Paint } from './street/paint.js';

const INK = '#15131d';
const HALO = 'rgba(10,10,14,.72)'; // behind words and thin lines, so that they can be read on any ground
const ENAMEL = '#f4f1e8';
const RED = '#e8363c';
const BRASS = '#ffc83d';
const FONT = "'Cabin', sans-serif";
const TRAIL = 150; // ms a swipe stays visible
const CALL = { ms: 950, most: 5, rise: 30, gap: 21 }; // words at a wound: how long, how many, how far they rise, px apart
const TONES = { good: BRASS, bad: '#ff6a5c', plain: ENAMEL };

const PATHS = {
  // Drawn in a box from -1 to 1.
  block: 'M0 -.82 C.28 -.62 .5 -.56 .74 -.54 C.76 .1 .52 .58 0 .86 C-.52 .58 -.76 .1 -.74 -.54 C-.5 -.56 -.28 -.62 0 -.82Z M0 -.56 L0 .58 M-.5 -.1 L.5 -.1',
  dodge: 'M.2 -.78 A.17 .17 0 1 1 .19 -.78 M.02 -.36 L-.14 .14 L.22 .4 L.1 .86 M-.14 .14 L-.42 .5 L-.8 .5 M.02 -.36 L.34 -.1 L.66 -.22 M.02 -.36 L-.36 -.2 L-.46 .06 M-.9 -.5 L-.5 -.5 M-1 -.14 L-.7 -.14',
  spare: 'M-.34 .9 L-.34 .42 L-.74 0 A.14 .14 0 0 1 -.5 -.2 L-.3 0 L-.3 -.62 A.12 .12 0 0 1 -.06 -.62 L-.06 -.1 L-.06 -.78 A.12 .12 0 0 1 .18 -.78 L.18 -.1 L.18 -.64 A.12 .12 0 0 1 .42 -.64 L.42 -.02 L.42 -.4 A.11 .11 0 0 1 .64 -.4 L.64 .4 L.44 .9 Z',
  butt: 'M-.36 -.62 A.4 .42 0 1 0 -.35 -.62 M.36 -.62 A.4 .42 0 1 1 .35 -.62 M0 -.5 L0 -.9 M-.24 -.62 L-.46 -.94 M.24 -.62 L.46 -.94 M-.62 .62 C-.6 .44 -.5 .34 -.36 .3 M.62 .62 C.6 .44 .5 .34 .36 .3',
  throw: 'M-.7 .7 L.32 -.32 M.62 -.62 L.1 -.52 L.52 -.1 Z M-.86 .3 L-.56 .56 M-.3 .86 L-.56 .56 M-.1 .66 C.3 .7 .7 .5 .84 .16',
  aid: 'M-.3 -.8 L.3 -.8 L.3 -.3 L.8 -.3 L.8 .3 L.3 .3 L.3 .8 L-.3 .8 L-.3 .3 L-.8 .3 L-.8 -.3 L-.3 -.3 Z',
  hype: 'M.1 -.95 L-.5 .1 L-.1 .1 L-.32 .95 L.5 -.22 L.08 -.22 L.34 -.95 Z',
  draw: 'M-.78 .78 L-.3 .3 M-.5 -.06 L.06 .5 M-.36 .1 L.3 -.62 Q.52 -.84 .88 -.88 Q.84 -.52 .62 -.3 L-.1 .36',
  phone: 'M-.4 -.9 L.4 -.9 Q.54 -.9 .54 -.76 L.54 .76 Q.54 .9 .4 .9 L-.4 .9 Q-.54 .9 -.54 .76 L-.54 -.76 Q-.54 -.9 -.4 -.9 Z M-.54 -.6 L.54 -.6 M-.54 .5 L.54 .5 M-.1 .7 L.1 .7',
  talk: 'M-.84 -.7 L.84 -.7 L.84 .34 L-.06 .34 L-.5 .84 L-.44 .34 L-.84 .34 Z M-.44 -.34 L.44 -.34 M-.44 0 L.16 0',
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
    this.calls = [];
    this.pulse = 0;
    this.paint = new Paint(); // what stands in the world out in the streets
    this.dip = 0; // how dark it is: through a door it goes black for a moment
  }

  /** A word or two at a place in the arena, rising and gone within a second. tone: 'good', 'bad' or 'plain'. */
  call(text, p, tone = 'plain') {
    const old = this.calls.find((c) => c.text === text && c.age < CALL.ms * 0.4);
    if (old) return;
    this.calls.push({ text, p: [p[0], p[1], p[2]], tone, age: 0 });
    if (this.calls.length > CALL.most) this.calls.shift();
  }

  /** Another round, another place: nothing of the old one stays on the screen. */
  forget() {
    this.calls.length = this.trail.length = 0;
  }

  resize({ w, h }) {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.size = { w, h };
    this.big = clamp(h / 760, 1, 1.6); // words grow with the screen, as the HUD does
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  clear() {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * o = { view, cam, me, target, controls, wish, help, inReach, mark (what the finger is on, see input/mark.js), grab (what
   * Grab would do, see prompts.js), now, dt, town }
   * town: null, or in the streets { walking, danger: [bodies that are one], signs, lines: see shared/boards.js, cap: the key for Use, edges, vitals }
   */
  draw(o) {
    const { g } = this;
    this.clear();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    this.pulse = o.now / 1000;
    if (o.town) this.#town(o);
    else this.#people(o);
    if (o.grab.p && o.controls.on) this.#thing(o);
    if (o.mark) this.#mark(o);
    if (o.help && o.me?.alive) this.#threats(o);
    this.#words(o);
    if (o.controls.on) {
      this.#swipe(o);
      if (o.me?.charge > 0) this.#drawn(o);
      if (o.controls.device === 'touch') this.#thumbs(o);
      else {
        if (o.wish.guard !== null) this.#side(o);
        // On a walk the middle of the picture is where one looks: a point there only when that means something.
        if (o.controls.captured && o.wish.at && (!o.town?.walking || !o.me?.away)) this.#aim(o);
      }
    }
    if (this.dip > 0) {
      g.globalAlpha = Math.min(1, this.dip);
      g.fillStyle = '#0b0a10';
      g.fillRect(0, 0, this.size.w, this.size.h);
      g.globalAlpha = 1;
      this.dip = Math.max(0, this.dip - o.dt / 0.3);
    }
  }

  // ---------------------------------------------------------------- the streets

  // Most people out there are nobody's enemy: marked are only the one we are locked on to, and those who are a danger behind our back.
  #town(o) {
    const { cam, target, town, view, inReach, controls } = o;
    const { g, size, paint } = this;
    paint.begin({ g, size, cam, me: o.me, big: this.big, edges: town.edges, vitals: town.vitals, touch: controls.device === 'touch', fight: !town.walking });
    paint.signs(town.signs, controls.device === 'touch' ? '' : town.cap, this.pulse);
    for (const f of view.fighters) {
      if (f !== target && !town.danger.includes(f.id)) continue;
      const at = f.alive && onScreen([f.pos[0], f.pos[1] + 0.36, f.pos[2]], cam, size);
      if (!f.alive) continue;
      if (!at || at[0] < 6 || at[0] > size.w - 6) this.#arrow(f, cam, COLORS[f.color].hex);
      else if (f === target) this.#lock(at[0], Math.max(at[1], 84) - (town.walking && o.me?.away ? 28 : 7), inReach);
    }
    paint.lines(town.lines);
  }

  // ---------------------------------------------------------------- people

  #people({ view, cam, me, target, inReach, mark }) {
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
      // The name of what the finger is on goes there instead.
      if ((crowd || !foe) && !(mark && f === target)) this.#name(f.name, x, y - (f === target ? 21 : 6), foe ? ENAMEL : '#bfe8c5', color);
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
    const s = inReach ? 7 : 6;
    g.beginPath();
    g.moveTo(x - s, y - s * 0.8);
    g.lineTo(x + s, y - s * 0.8);
    g.lineTo(x, y + s * 0.5);
    g.closePath();
    g.lineWidth = 3;
    g.strokeStyle = HALO;
    g.stroke();
    g.fillStyle = inReach ? RED : ENAMEL;
    g.fill();
  }

  #name(text, x, y, color, dot) {
    const { g } = this;
    g.font = `700 ${(13 * this.big).toFixed(1)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineWidth = 3;
    g.strokeStyle = HALO;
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

  // ---------------------------------------------------------------- what the finger is on

  // The outline of a part of the enemy, and its name next to the finger.
  #mark({ mark, target, cam, wish, controls }) {
    const { g, size } = this;
    const r = capsuleOf(target, mark.part, P, Q);
    const a = onScreen(P, cam, size);
    const b = onScreen(Q, cam, size);
    if (!a || !b) return;
    const made = mark.fresh > 0;
    const fat = (r * (made ? 1.12 : 1.02)) * a[2];
    g.globalAlpha = made ? Math.min(1, mark.fresh * 1.8) : 0.8;
    this.#pill(a[0], a[1], b[0], b[1], fat);
    g.fillStyle = mark.heart ? 'rgba(232,54,60,.22)' : 'rgba(244,241,232,.07)';
    g.fill();
    for (const [w, c] of [[made ? 4.5 : 3, HALO], [made ? 2.4 : 1.3, mark.heart ? RED : made ? BRASS : ENAMEL]]) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
    if (mark.heart) {
      onPart(target.pos, target.rot, PART.CHEST, [FATAL.heart.x, FATAL.heart.y, 0], P);
      const h = onScreen(P, cam, size);
      if (h) this.#heart(h[0], h[1], 7 + Math.sin(this.pulse * 14) * 1.6);
    }
    // Beside a mouse, above a thumb.
    const free = controls.device === 'touch' ? 64 : 20;
    const x = wish.at && !made ? wish.at[0] : (a[0] + b[0]) / 2;
    let y = wish.at && !made ? wish.at[1] - free : Math.min(a[1], b[1]) - fat - 9;
    // Not across the arrow over the enemy's head.
    const top = onScreen([target.pos[0], target.pos[1] + 0.36, target.pos[2]], cam, size);
    if (top && Math.abs(top[0] - x) < 44 && y > top[1] - 26 && y < top[1] + 16) y = top[1] - 24;
    this.#word(mark.name, clamp(x, 44, size.w - 44), Math.max(y, 62), mark.heart ? '#ff6a5c' : made ? BRASS : ENAMEL, 14);
    g.globalAlpha = 1;
  }

  // The weapon that Grab would take, with its name, and what bending down for it means.
  #thing({ grab, cam, help, controls }) {
    const { g, size } = this;
    const at = onScreen(grab.p, cam, size);
    if (!at) return;
    const [x, y] = [clamp(at[0], 70, size.w - 70), clamp(at[1], 90, size.h - 40)];
    const [wide, high, leg] = [20, 13, 7];
    g.beginPath();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.moveTo(x + i * wide, y + j * (high - leg));
      g.lineTo(x + i * wide, y + j * high);
      g.lineTo(x + i * (wide - leg), y + j * high);
    }
    for (const [w, c] of [[4, HALO], [1.8, BRASS]]) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
    if (controls.device !== 'touch' && help) return; // the prompt beside it has the words
    this.#word(weaponName(grab.w), x, y - 21, ENAMEL, 15);
    if (grab.act === 'stoop') this.#word('Your back is open', x, y + 31, '#ff9a5c', 13);
  }

  // A captured mouse has no arrow of its own: the same sign as the cursors in client/play.css.
  #aim({ wish: { at: [x, y] }, mark, inReach }) {
    const { g } = this;
    g.beginPath();
    g.arc(x, y, 8, 0, 7);
    g.moveTo(x + 0.6, y);
    g.arc(x, y, 0.6, 0, 7);
    for (const [w, c] of [[3.5, HALO], [1.6, mark?.heart ? RED : inReach ? BRASS : ENAMEL]]) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
  }

  /** The outline of a capsule. */
  #pill(x0, y0, x1, y1, r) {
    const { g } = this;
    const a = Math.hypot(x1 - x0, y1 - y0) < 0.5 ? 0 : Math.atan2(y1 - y0, x1 - x0);
    g.beginPath();
    g.arc(x0, y0, r, a + Math.PI / 2, a + Math.PI * 1.5);
    g.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2);
    g.closePath();
  }

  #heart(x, y, s) {
    const { g } = this;
    g.beginPath();
    g.moveTo(x, y + s);
    g.bezierCurveTo(x - s * 1.7, y - s * 0.1, x - s * 0.8, y - s * 1.3, x, y - s * 0.45);
    g.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.7, y - s * 0.1, x, y + s);
    g.closePath();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = RED;
    g.fill();
  }

  // How far a heavy blow is drawn back: a ring round the finger, or at the player's own weapon with a mouse.
  #drawn({ me, wish, controls, cam }) {
    const { g } = this;
    let [x, y, r] = [0, 0, 30];
    if (controls.device === 'touch' && wish.at) [x, y, r] = [wish.at[0], wish.at[1], 38];
    else {
      const at = onScreen(me.wp, cam, this.size);
      if (!at) return;
      [x, y, r] = [at[0], at[1], 17];
    }
    const k = Math.min(1, me.charge);
    const ready = k >= 1;
    for (const [w, c] of [[ready ? 6.5 : 5, HALO], [ready ? 3.8 : 2.4, ready ? BRASS : ENAMEL]]) {
      g.beginPath();
      g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
  }

  // ---------------------------------------------------------------- words where something happens

  #words({ cam, dt }) {
    const { g, size, calls } = this;
    for (const c of calls) c.age += dt * 1000;
    while (calls.length && calls[0].age > CALL.ms) calls.shift();
    const taken = [];
    for (let i = calls.length - 1; i >= 0; i--) {
      const c = calls[i];
      const at = c.age < CALL.ms && onScreen(c.p, cam, size);
      if (!at) continue;
      const k = c.age / CALL.ms;
      const x = clamp(at[0], 60, size.w - 60);
      let y = clamp(at[1] - 14 - CALL.rise * Math.sqrt(k), 66, size.h - 60);
      while (taken.some((t) => Math.abs(t[0] - x) < 90 && Math.abs(t[1] - y) < CALL.gap)) y -= CALL.gap;
      taken.push([x, y]);
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      this.#word(c.text, x, y, TONES[c.tone], 17 + 3 * Math.max(0, 1 - c.age / 110));
    }
    g.globalAlpha = 1;
  }

  #word(text, x, y, color, small) {
    const { g } = this;
    const px = small * this.big;
    g.font = `700 ${px.toFixed(1)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineWidth = px * 0.24;
    g.strokeStyle = HALO;
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }

  // Help for beginners: a wedge beside the player on the side from which a blow is coming, and a warning over somebody who
  // is about to use their head or their boots.
  #threats({ view, cam, me }) {
    const { g, size } = this;
    const at = onScreen([me.pos[3], me.pos[4], me.pos[5]], cam, size);
    if (!at) return;
    for (const f of view.fighters) {
      if (!f.alive || f.me || f.target !== me.pid) continue;
      if (f.butt || f.kick) {
        const p = onScreen([f.pos[0], f.pos[1] + 0.3, f.pos[2]], cam, size);
        if (p) this.#word(f.butt ? 'Head!' : 'Boots!', p[0], Math.max(p[1] - 22, 84), '#ff6a5c', 18);
        continue;
      }
      if (!(f.windup || f.strike)) continue;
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
      g.lineWidth = 2.5;
      g.strokeStyle = HALO;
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
    for (const [extra, color] of [[2.5, HALO], [0, null]]) {
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        if (a.id !== b.id) continue;
        const k = 1 - (now - b[2]) / TRAIL;
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.lineWidth = Math.max(0.5, k * 6) + extra;
        g.strokeStyle = color || (b.cut ? BRASS : ENAMEL);
        g.stroke();
      }
    }
  }

  #thumbs(o) {
    const { g } = this;
    const { controls, me, wanted, wish } = o;
    const { act } = o.grab;
    const hands = act === 'take' || act === 'stoop' ? 'grab' : act;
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
      if (bird ? name !== 'dodge' : name === 'hype' && !controls.brave) continue;
      const down = pressed.has(name);
      const ready = name === 'dodge' ? bird || me.stamina >= 10 : name !== 'grab' || hands !== null || o.town?.use;
      const calls = name === wanted || name === 'hype' || (name === 'grab' && ((hands !== null && hands !== 'throw') || o.town?.use));
      g.globalAlpha = down ? 0.95 : ready ? (calls ? 0.92 : 0.62) : 0.28;
      const beat = name === 'hype' || name === wanted ? 1 + Math.sin(this.pulse * 7) * 0.05 : 1;
      this.#disc(b.x, b.y, b.r * (down ? 0.94 : beat), down || calls ? BRASS : ENAMEL, INK, 3);
      g.save();
      g.translate(b.x, b.y);
      g.scale(b.r * 0.55, b.r * 0.55);
      g.lineWidth = 0.17;
      g.strokeStyle = INK;
      g.stroke(this.icons[name === 'grab' ? hands || 'grab' : name]);
      g.restore();
      if (name === 'grab' && me?.aid > 0) {
        for (const [w, c] of [[8, INK], [4.5, ENAMEL]]) {
          g.beginPath();
          g.arc(b.x, b.y, b.r + 7, -Math.PI / 2, -Math.PI / 2 + me.aid * Math.PI * 2);
          g.lineWidth = w;
          g.strokeStyle = c;
          g.stroke();
        }
      }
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
    for (const [w, c] of [[7, HALO], [3.6, BRASS]]) {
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

const P = [0, 0, 0];
const Q = [0, 0, 0];
