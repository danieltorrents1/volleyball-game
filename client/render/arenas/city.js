// The town in the distance: blocks of flats, offices and brick terraces with people at home in them. All arenas take
// their background from here. A few painted fronts on one picture, boxes to put them on, one mesh: the haze of the
// arena (scene.fog) does the rest.
import { THREE, seeded } from '../kit.js';
import { Atlas, Flat } from './estate-flat.js';

const TAU = Math.PI * 2;
const FLOOR = 2.9; // metres
// Light from windows: lamps, ceiling light, a television, somebody's cold white strip.
const LIT = ['#ffb765', '#ffc987', '#ffd9a6', '#f2a552', '#ffe7c8', '#a9c4e6', '#e9efff'];

/** One tile of a front, `nx` x `ny` windows. o: colours of wall and glass, size of a window, share of lit ones, `band` for offices. */
const front = (o, seed) => (c, w, h) => {
  const rnd = seeded(seed);
  c.fillStyle = o.wall;
  c.fillRect(0, 0, w, h);
  const [cw, ch] = [w / o.nx, h / o.ny];
  for (let j = 0; j < o.ny; j++) {
    c.fillStyle = `rgba(0,0,0,${0.12 + 0.1 * rnd()})`; // the shadow under each floor
    c.fillRect(0, j * ch, w, ch * 0.1);
    if (o.slab) {
      c.fillStyle = o.slab;
      c.fillRect(0, j * ch + ch * 0.86, w, ch * 0.14);
    }
    const busy = o.band ? rnd() < o.lit : false;
    for (let i = 0; i < o.nx; i++) {
      const on = o.band ? busy && rnd() < 0.86 : rnd() < o.lit;
      const [x, y, ww, wh] = [i * cw + (cw * (1 - o.w)) / 2, j * ch + ch * (0.92 - o.h) * 0.75, cw * o.w, ch * o.h];
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(x - 4, y - 4, ww + 8, wh + 8);
      const g = c.createLinearGradient(0, y, 0, y + wh);
      if (on) {
        const lamp = o.band ? '#dfe9f2' : LIT[Math.floor(rnd() ** 1.6 * LIT.length)];
        const k = 0.35 + 0.65 * rnd();
        c.globalAlpha = 1;
        g.addColorStop(0, lamp);
        g.addColorStop(1, '#6a4a2a');
        c.fillStyle = '#17181c';
        c.fillRect(x, y, ww, wh);
        c.globalAlpha = k;
        c.fillStyle = g;
        c.fillRect(x, y, ww, wh);
        c.globalAlpha = 1;
        if (!o.band && rnd() < 0.6) {
          const part = 0.18 + 0.25 * rnd(); // curtains, half drawn
          c.fillStyle = `rgba(${rnd() < 0.5 ? '70,38,24' : '40,36,44'},0.7)`;
          c.fillRect(x, y, ww * part, wh);
          c.fillRect(x + ww * (1 - part), y, ww * part, wh);
        }
      } else {
        g.addColorStop(0, o.glass[0]);
        g.addColorStop(1, o.glass[1]);
        c.fillStyle = g;
        c.fillRect(x, y, ww, wh);
      }
      c.fillStyle = o.frame;
      if (!o.band) c.fillRect(x + ww * 0.5 - 2, y, 4, wh);
      c.fillRect(x - 3, y + wh, ww + 6, 4);
    }
  }
  for (let i = 0; i < 40; i++) { // rain has run down the walls
    c.fillStyle = `rgba(0,0,0,${0.03 + 0.05 * rnd()})`;
    c.fillRect(rnd() * w, rnd() * h * 0.6, 3 + rnd() * 14, h * 0.4 * rnd());
  }
};
const DARK = ['#1f2732', '#0c0f13'];
const FRONTS = {
  slabs: [4 * 3.2, front({ wall: '#33322f', slab: '#3e3c38', glass: DARK, frame: '#2a2a29', nx: 4, ny: 4, w: 0.72, h: 0.5, lit: 0.4 }, 3)],
  terrace: [5 * 2.4, front({ wall: '#33241d', glass: DARK, frame: '#4e4b45', nx: 5, ny: 4, w: 0.42, h: 0.55, lit: 0.42 }, 8)],
  london: [5 * 2.4, front({ wall: '#373024', glass: DARK, frame: '#4e4b45', nx: 5, ny: 4, w: 0.42, h: 0.55, lit: 0.38 }, 21)],
  offices: [6 * 1.6, front({ wall: '#1b1f24', glass: ['#2a3543', '#12171d'], frame: '#1c2126', nx: 6, ny: 4, w: 0.9, h: 0.74, lit: 0.34, band: true }, 5)],
};

let atlas = null;
function fronts() {
  if (atlas) return atlas;
  atlas = new Atlas(1024, 1024);
  for (const [key, [w, draw]] of Object.entries(FRONTS)) atlas.define(key, w, FLOOR * 4, 38, draw, true);
  return atlas.paint();
}

export class City {
  constructor(seed = 1) {
    this.f = new Flat(fronts());
    this.rnd = seeded(seed);
  }

  /** A building whose front (w wide) looks at the origin when yaw is left out. */
  block(x, z, w, d, floors, kind, { yaw = Math.atan2(-x, -z), y = 0, tint = '#ffffff', roof = true, glow = 0.92, sides = true } = {}) {
    const { f } = this;
    const h = floors * FLOOR;
    f.group([x, y, z], [0, yaw, 0], () => {
      const face = (width, p, turn) => f.group(p, [0, turn, 0], () => f.tiled(kind, width, h, { cell: 99, glow, tint }));
      face(w, [-w / 2, 0, d / 2], 0);
      if (sides) {
        face(d, [w / 2, 0, d / 2], Math.PI / 2);
        face(d, [-w / 2, 0, -d / 2], -Math.PI / 2);
      }
      const cap = '#161617';
      f.box(w + 0.3, 0.5, d + 0.3, cap, { p: [0, h + 0.2, 0], bevel: 0, glow, mat: 'concrete' });
      if (roof) f.box(w * 0.3, 2.4, d * 0.4, cap, { p: [w * 0.18, h + 1.4, 0], bevel: 0, glow, mat: 'concrete' });
    });
    return this;
  }

  /** Rows of buildings all round, `gap` = [from, to] angles that stay open. */
  ring(r, n, low, high, kinds, { gap = null, y = 0, tint } = {}) {
    const { rnd } = this;
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd() * 0.5) / n) * TAU;
      const w = ((TAU * r) / n) * (0.7 + rnd() * 0.5);
      const floors = Math.round(low + (high - low) * rnd() ** 2.2);
      const kind = kinds[Math.floor(rnd() * kinds.length)];
      if (gap && a > gap[0] && a < gap[1]) continue;
      const k = r * (0.94 + rnd() * 0.16);
      this.block(Math.sin(a) * k, Math.cos(a) * k, w, 9, floors, kind, { y, tint, sides: rnd() < 0.7 });
    }
    return this;
  }

  /** A tower crane; returns where its red lamps are. */
  crane(x, z, h, turn, y = 0) {
    const { f } = this;
    const steel = '#4b4a46';
    f.group([x, y, z], [0, turn, 0], () => {
      const o = { bevel: 0, glow: 0.75 };
      for (const s of [-1, 1]) f.box(0.22, h, 0.22, steel, { p: [s * 0.6, h / 2, 0], ...o });
      for (let i = 0; i < h / 2.4; i++) f.box(0.12, 2.7, 0.12, steel, { p: [0, 1.2 + i * 2.4, 0], r: [0, 0, i % 2 ? 0.46 : -0.46], ...o });
      f.box(24, 0.24, 0.3, steel, { p: [7, h, 0], ...o });
      f.box(24, 0.14, 0.2, steel, { p: [7, h + 1.1, 0], ...o });
      for (let i = 0; i < 16; i++) f.box(0.1, 1.5, 0.1, steel, { p: [-4 + i * 1.5, h + 0.55, 0], r: [0, 0, i % 2 ? 0.8 : -0.8], ...o });
      f.box(0.3, 4.4, 0.3, steel, { p: [0, h + 2.2, 0], ...o });
      f.box(15, 0.07, 0.07, steel, { p: [7.4, h + 2.7, 0], r: [0, 0, -0.21], ...o });
      f.box(2.6, 1.8, 1.2, '#5d5c59', { p: [-4, h - 0.8, 0], ...o });
    });
    const at = (dx, dy) => [x + Math.cos(turn) * dx, y + dy, z - Math.sin(turn) * dx];
    return [at(0, h + 4.6), at(18.8, h + 0.5)];
  }

  mesh(kit) {
    const m = this.f.mesh(kit, { cast: false, receive: false, fixed: true });
    m.name = 'city';
    m.renderOrder = 9;
    return m;
  }
}
