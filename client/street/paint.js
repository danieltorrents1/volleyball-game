// What stands in the world out in the streets, painted over the picture: names over heads, what Use does right here, what somebody says, and the way to where one has to go.
// It is told all of it by signsOf and linesOf in shared/boards.js and knows no words of its own. Small and quiet: the picture belongs to the town.
import { clamp } from '../../shared/constants.js';
import { onScreen } from '../input/aim.js';

const INK = '#15131d';
const HALO = 'rgba(10,10,14,.72)';
const ENAMEL = '#f4f1e8';
const FONT = "'Cabin', sans-serif";
const PLATE = "'Archivo Narrow', 'Cabin', sans-serif";
/** What a tone looks like: the ground of a street sign, and the words on it. */
const TONES = { safe: ['#17633f', ENAMEL], road: ['#a51f27', ENAMEL], gold: ['#ffc83d', INK], good: ['#17633f', ENAMEL], bad: ['#a51f27', ENAMEL] };
const PLAIN = ['rgba(21,19,29,.86)', ENAMEL];
const BRASS = '#ffc83d';
const EDGE = 34; // px that the arrow to somewhere out of sight stays away from the edge
const POST = 7; // metres the light over a goal is high

const box = (d) => new Path2D(d); // in a box from -1 to 1
const ICONS = {
  safe: box('M-.86 -.42 L.44 -.7 L.6 -.12 L-.7 .16 Z M.62 -.5 L.9 -.42 L.84 -.12 L.7 -.14 M-.36 .1 L-.36 .52 L-.8 .52 M-.8 .2 L-.8 .86'),
  road: box('M0 -.86 L.94 .74 L-.94 .74 Z M0 -.32 L0 .26 M0 .47 L0 .49'),
  cage: box('M-.78 -.78 L.78 -.78 L.78 .78 L-.78 .78 Z M-.26 -.78 L-.26 .78 M.26 -.78 L.26 .78 M-.78 -.26 L.78 -.26 M-.78 .26 L.78 .26'),
};

export class Paint {
  /** o = { g, size, cam, me, big: how large words are, edges: { left, right, top, bottom } of the screen, vitals: { x, y, w, h } of one's own health, touch, fight: is it one? } */
  begin(o) {
    Object.assign(this, o);
    this.taken = [];
    // Where our own figure stands in the picture: no sign is hung on its back.
    const at = o.me && onScreen([o.me.pos[0], o.me.pos[1], o.me.pos[2]], o.cam, o.size);
    this.own = at && at[2] < o.size.h ? { left: at[0] - 0.36 * at[2], right: at[0] + 0.36 * at[2], top: at[1] - 0.25 * at[2] } : null;
  }

  /** signs: see signsOf. cap: what stands on the key for Use, '' where there is a button for it. t: seconds, for what moves. */
  signs(list, cap, t) {
    for (const kind of ['goal', 'name', 'bubble', 'use']) for (const s of list) if (s.kind === kind) this[`_${kind}`](s, cap, t);
    this.g.globalAlpha = 1;
  }

  /** The one line at the top, and the small sign beside one's own health that says what counts here. */
  lines(list) {
    this.bout = list.some((l) => l.where === 'bout');
    for (const l of list) {
      if (l.where === 'top') this.#top(l);
      else if (l.key === 'zone') this.#zone(l);
    }
  }

  // ---------------------------------------------------------------- one kind after the other

  _name({ x, y, z, text, note, color, key }) {
    const at = onScreen([x, y, z], this.cam, this.size);
    if (!at || at[0] < 0 || at[0] > this.size.w || at[1] < 4 || at[1] > this.size.h) return;
    const { g } = this;
    // The further off the smaller and the fainter, so that a crowd is not a wall of words.
    const k = clamp(at[2] / 95, 0.62, 1);
    g.globalAlpha = clamp(at[2] / 62, 0.35, 1);
    const px = 13.5 * this.big * k;
    const lines = note ? [[text, px, ENAMEL], [note, px * 0.86, BRASS]] : [[text, px, ENAMEL]];
    let top = at[1] - (note ? px * 1.05 : 0);
    // Two who stand close together do not write over each other.
    const free = (v) => !this.taken.some((r) => r.key !== key && Math.abs(r.x - at[0]) < 54 * this.big * k && Math.abs(r.y - v) < px * (note ? 2.1 : 1.15));
    for (let i = 0; i < 3 && !free(top); i++) top -= px * 1.15;
    this.taken.push({ key, x: at[0], y: top });
    for (const [say, size, ink] of lines) {
      this.#text(say, at[0], top, size, ink, 'center', true);
      if (say === text && color) {
        g.beginPath();
        g.arc(at[0] - g.measureText(text).width / 2 - px * 0.6, top - px * 0.33, px * 0.28, 0, 7);
        g.lineWidth = 2;
        g.strokeStyle = HALO;
        g.stroke();
        g.fillStyle = color;
        g.fill();
      }
      top += size * 1.1;
    }
    g.globalAlpha = 1;
  }

  _bubble({ x, y, z, text }) {
    const at = onScreen([x, y, z], this.cam, this.size);
    if (!at) return;
    const { g, size, big } = this;
    const k = clamp(at[2] / 80, 0.7, 1);
    const px = 15 * big * k;
    g.font = `600 ${px.toFixed(1)}px ${FONT}`;
    const w = g.measureText(text).width + px * 1.1;
    const h = px * 1.7;
    const mx = clamp(at[0], w / 2 + 8, size.w - w / 2 - 8);
    const my = Math.max(at[1] - h, 70);
    g.beginPath();
    g.roundRect(mx - w / 2, my, w, h, 5);
    g.fillStyle = ENAMEL;
    g.fill();
    if (Math.abs(at[0] - mx) < w / 2 - 12) {
      g.beginPath();
      g.moveTo(at[0] - 5 * k, my + h - 0.5);
      g.lineTo(at[0], my + h + 7 * k);
      g.lineTo(at[0] + 5 * k, my + h - 0.5);
      g.fill();
    }
    this.#text(text, mx, my + h / 2 + px * 0.34, px, INK, 'center');
  }

  // A small sign with the key on it and what that does.
  _use({ x, y, z, text, note }, cap) {
    const at = onScreen([x, y, z], this.cam, this.size);
    if (!at) return;
    const { g, size, big } = this;
    const px = 15 * big;
    const small = px * 0.8;
    g.font = `700 ${px.toFixed(1)}px ${FONT}`;
    let wide = g.measureText(text).width;
    g.font = `600 ${small.toFixed(1)}px ${FONT}`;
    if (note) wide = Math.max(wide, g.measureText(note).width);
    g.font = `700 ${px.toFixed(1)}px ${PLATE}`;
    const key = cap ? Math.max(px * 1.5, g.measureText(cap).width + px * 0.7) : 0;
    const pad = px * 0.55;
    const w = wide + key + pad * (cap ? 3 : 2);
    const h = note ? px * 2.6 : px * 1.9;
    const my = clamp(at[1] - h, 78, size.h - h - (this.touch ? 150 : 120));
    let mx = clamp(at[0], w / 2 + 10, size.w - w / 2 - 10);
    const { own } = this;
    if (own && my + h > own.top && mx + w / 2 > own.left && mx - w / 2 < own.right) mx = Math.min(own.right + w / 2, size.w - w / 2 - 10);
    const v = this.vitals; // nor behind one's own health
    if (v && my + h > v.y - 36 && my < v.y + v.h && mx - w / 2 < v.x + v.w) mx = v.x + v.w + w / 2 + 10;
    g.beginPath();
    g.roundRect(mx - w / 2, my, w, h, 4);
    g.fillStyle = PLAIN[0];
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(244,241,232,.5)';
    g.stroke();
    let left = mx - w / 2 + pad;
    if (cap) {
      g.beginPath();
      g.roundRect(left, my + h / 2 - px * 0.75, key, px * 1.5, 4);
      g.fillStyle = ENAMEL;
      g.fill();
      this.#text(cap, left + key / 2, my + h / 2 + px * 0.35, px, INK, 'center', false, PLATE);
      left += key + pad;
    }
    this.#text(text, left, my + (note ? px * 1.12 : h / 2 + px * 0.35), px, ENAMEL, 'left');
    if (note) this.#text(note, left, my + px * 1.12 + small * 1.25, small, 'rgba(244,241,232,.72)', 'left', false, FONT, 600);
  }

  // Where one has to go: a post of light that stands there, and an arrow at the edge of the screen as long as it is out of sight.
  _goal({ x, y, z, text, note, tone, far }, cap, t) {
    const { g, size, cam, big } = this;
    const [ground, ink] = TONES[tone] || PLAIN;
    const light = tone === 'gold' || !tone ? BRASS : ground;
    const low = onScreen([x, 0, z], cam, size);
    const high = onScreen([x, POST, z], cam, size);
    const px = 14 * big;
    const inside = low && low[0] > EDGE && low[0] < size.w - EDGE && low[1] > -size.h * 0.4 && low[1] < size.h * 1.6;
    if (low && high) {
      const w = clamp(low[2] * 0.16, 2, 22);
      const shine = g.createLinearGradient(low[0], low[1], high[0], high[1]);
      shine.addColorStop(0, light);
      shine.addColorStop(1, 'rgba(255,200,61,0)');
      g.globalAlpha = 0.34 + 0.1 * Math.sin(t * 2.4);
      g.lineCap = 'butt';
      g.lineWidth = w;
      g.strokeStyle = shine;
      g.beginPath();
      g.moveTo(low[0], low[1]);
      g.lineTo(high[0], high[1]);
      g.stroke();
      g.beginPath();
      g.ellipse(low[0], low[1], low[2] * 0.42, low[2] * 0.42 * clamp((cam.p[1] - 0) / Math.max(4, Math.hypot(x - cam.p[0], z - cam.p[2])), 0.08, 0.8), 0, 0, 7);
      g.lineWidth = clamp(low[2] * 0.035, 1.2, 4);
      g.strokeStyle = light;
      g.stroke();
      g.globalAlpha = 1;
    }
    if (inside) {
      const at = onScreen([x, y, z], cam, size) || low;
      const my = clamp(at[1], 96, size.h * 0.62);
      this.#plate(text, note, clamp(at[0], 90, size.w - 90), my, px, [ground, ink]);
      return;
    }
    if (!far) return;
    // Out of sight: which way to turn. Behind us counts as left or right, whichever is nearer.
    const v = [x - cam.p[0], z - cam.p[2]];
    const right = v[0] * cam.right[0] + v[1] * cam.right[2];
    const ahead = v[0] * Math.sin(cam.yaw) + v[1] * Math.cos(cam.yaw);
    const side = right > 0 ? 1 : -1;
    const ex = side > 0 ? size.w - EDGE : EDGE;
    const ey = size.h * (0.42 + 0.16 * clamp(-ahead / (Math.hypot(v[0], v[1]) || 1), 0, 1));
    const nod = Math.sin(t * 3) * 2;
    g.beginPath();
    g.moveTo(ex + (13 + nod) * side, ey);
    g.lineTo(ex - (4 - nod) * side, ey - 12);
    g.lineTo(ex + nod * side, ey);
    g.lineTo(ex - (4 - nod) * side, ey + 12);
    g.closePath();
    g.lineWidth = 4;
    g.strokeStyle = HALO;
    g.stroke();
    g.fillStyle = light;
    g.fill();
    this.#text(note, ex - 14 * side, ey + 4.5, px, ENAMEL, side > 0 ? 'right' : 'left', true);
  }

  // ---------------------------------------------------------------- lines

  #top({ text, note, tone }) {
    const { g, size, big, edges, vitals } = this;
    const [ground, ink] = TONES[tone] || PLAIN;
    // On a phone one's own health hangs at the top as well: held across, the line goes beside it, held upright, below it.
    const beside = this.touch && vitals && size.w > size.h ? vitals.x + vitals.w : edges.left;
    const most = Math.min(size.w - beside - edges.right - 40, 760 * big);
    let px = 19 * big;
    g.font = `700 ${px}px ${FONT}`;
    const long = g.measureText(text).width;
    if (long > most) px *= most / long;
    const small = px * 0.76;
    g.font = `700 ${px.toFixed(1)}px ${FONT}`;
    let w = g.measureText(text).width;
    g.font = `600 ${small.toFixed(1)}px ${FONT}`;
    if (note) w = Math.max(w, g.measureText(note).width);
    w += px * 1.7;
    const h = note ? px * 2.75 : px * 1.85;
    const x = beside > edges.left ? (beside + size.w - edges.right) / 2 : size.w / 2;
    const y = edges.top + (!this.touch ? 62 * big : vitals && size.w < size.h ? vitals.y + vitals.h + 44 : 12) + (this.fight || this.bout ? 42 * big : 0); // in a fight the plate of the enemy hangs above it, at the Cage a sign who fights whom
    g.beginPath();
    g.roundRect(x - w / 2, y, w, h, 5);
    g.fillStyle = ground;
    g.fill();
    g.beginPath();
    g.roundRect(x - w / 2 + 3, y + 3, w - 6, h - 6, 3);
    g.lineWidth = 1.5;
    g.strokeStyle = ink === INK ? 'rgba(21,19,29,.55)' : 'rgba(244,241,232,.7)';
    g.stroke();
    this.#text(text, x, y + (note ? px * 1.32 : h / 2 + px * 0.35), px, ink, 'center');
    if (note) this.#text(note, x, y + px * 1.32 + small * 1.24, small, ink, 'center', false, FONT, 600);
  }

  // Beside one's own health: a camera on green where one is safe, a road sign on red where one is not.
  #zone({ tone }) {
    const { g, vitals, big } = this;
    if (!vitals) return;
    const r = 13 * big;
    const zone = tone === 'gold' ? 'cage' : tone;
    const [ground, ink] = TONES[tone] || PLAIN;
    const x = vitals.x + r;
    const y = this.touch ? vitals.y + vitals.h + r + 6 : vitals.y - r - 8;
    g.beginPath();
    g.roundRect(x - r, y - r, r * 2, r * 2, 4);
    g.fillStyle = ground;
    g.fill();
    g.save();
    g.translate(x, y);
    g.scale(r * 0.68, r * 0.68);
    g.lineWidth = 0.17;
    g.strokeStyle = ink;
    g.stroke(ICONS[zone]);
    g.restore();
  }

  // ---------------------------------------------------------------- what all of them are made of

  #plate(text, note, x, y, px, [ground, ink]) {
    const { g } = this;
    const small = px * 0.86;
    g.font = `700 ${px.toFixed(1)}px ${FONT}`;
    const a = g.measureText(text).width;
    g.font = `600 ${small.toFixed(1)}px ${FONT}`;
    const b = note ? g.measureText(note).width + px * 0.6 : 0;
    const w = a + b + px * 1.1;
    const h = px * 1.7;
    g.beginPath();
    g.roundRect(x - w / 2, y - h, w, h, 4);
    g.fillStyle = ground;
    g.fill();
    this.#text(text, x - w / 2 + px * 0.55, y - h / 2 + px * 0.35, px, ink, 'left');
    if (note) this.#text(note, x + w / 2 - px * 0.55, y - h / 2 + px * 0.33, small, ink, 'right', false, FONT, 600);
  }

  #text(text, x, y, px, ink, align, halo = false, font = FONT, weight = 700) {
    const { g } = this;
    g.font = `${weight} ${px.toFixed(1)}px ${font}`;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    if (halo) {
      g.lineWidth = px * 0.24;
      g.strokeStyle = HALO;
      g.strokeText(text, x, y);
    }
    g.fillStyle = ink;
    g.fillText(text, x, y);
  }
}
