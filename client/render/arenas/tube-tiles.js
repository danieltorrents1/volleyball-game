// Tiles, paving, brick and ballast of the Underground station: two painted strips that repeat every bay, and the
// surfaces they are laid on.
import { INK, THREE, blend, seeded, shade } from '../kit.js';
import { canvasOf, geometryOf, pill, shape, textureOf, words } from './tube-tools.js';

/** Length of one bay of the station: the ribs of the vault, the tiles and the paving all repeat with it. */
export const BAY = 4.2;
const WIDE = 1024;

const CREAM = '#ebe0c6';
const OXBLOOD = '#6f2d35';
const GREEN = '#285147';
const STONE = '#b3aa9e';

// Every band of a strip: metres it covers and pixels it gets. They are stacked with a gutter between them.
const layOut = (tall, list) => {
  let y = 2;
  const bands = {};
  for (const [key, metres, px] of list) {
    bands[key] = { y, px, metres, v0: 1 - (y + px) / tall, v1: 1 - y / tall };
    y += px + 4;
  }
  return bands;
};

const WALL_TALL = 600;
const GROUND_TALL = 512;
export const WALL = layOut(WALL_TALL, [['cream', 1.2, 224], ['oxblood', 0.9, 168], ['border', 0.34, 64], ['cornice', 0.2, 38], ['rib', 0.44, 82]]);
export const GROUND = layOut(GROUND_TALL, [['paving', 1.0875, 144], ['edge', 1.15, 164], ['brick', 1.1, 90], ['ballast', 0.85, 98]]);

/** Runs `draw` for one band, clipped, with the origin in its top left corner; then smears its rims into the gutter. */
function band(c, b, draw) {
  c.save();
  c.beginPath();
  c.rect(0, b.y, WIDE, b.px);
  c.clip();
  c.translate(0, b.y);
  draw(WIDE, b.px);
  c.restore();
  c.drawImage(c.canvas, 0, b.y, WIDE, 1, 0, b.y - 2, WIDE, 2);
  c.drawImage(c.canvas, 0, b.y + b.px - 1, WIDE, 1, 0, b.y + b.px, WIDE, 2);
}

/** Glazed tiles laid like bricks, in tones between `color` and `light`. Each is cut a little crooked, and some catch the lamps. */
function tiles(c, w, h, rows, across, color, light, joint, rnd, { round = 3, glint = 0.3 } = {}) {
  c.fillStyle = joint;
  c.fillRect(0, 0, w, h);
  const tw = w / across;
  const th = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let i = r % 2 ? -1 : 0; i < across; i++) {
      const x = (i + (r % 2) / 2) * tw;
      const y = r * th;
      const k = rnd() * 0.6;
      const shiny = rnd() < glint;
      const wob = () => (rnd() - 0.5) * 1.6;
      const box = [x + 1.6 + wob(), y + 1.5 + wob() * 0.5, tw - 3.2, th - 3];
      // A tile that runs off one end of the strip comes back in at the other.
      for (const dx of i < 0 ? [0, w] : [0]) {
        shape(c, blend(color, light, k), (p) => pill(p, box[0] + dx, box[1], box[2], box[3], round));
        c.fillStyle = blend(light, '#e8e8e8', 0.25);
        c.fillRect(box[0] + dx + 4, box[1] + 1.4, box[2] - 9, 2.2);
        c.fillStyle = shade(color, 0.8);
        c.fillRect(box[0] + dx + 3, box[1] + box[3] - 2.4, box[2] - 6, 2.4);
        if (shiny) {
          c.fillStyle = blend(light, '#e8e8e8', 0.6);
          c.beginPath();
          c.moveTo(box[0] + dx + 9, box[1] + 6);
          c.lineTo(box[0] + dx + 21, box[1] + 6);
          c.lineTo(box[0] + dx + 14, box[1] + box[3] - 7);
          c.lineTo(box[0] + dx + 6, box[1] + box[3] - 7);
          c.fill();
        }
      }
    }
  }
}

/** The frieze at shoulder height: lozenges and bars, as if someone in 1906 had been paid by the shape. */
function frieze(c, w, h) {
  c.fillStyle = GREEN;
  c.fillRect(0, 0, w, h);
  c.fillStyle = CREAM;
  c.fillRect(0, 7, w, h - 14);
  c.fillStyle = blend(CREAM, INK, 0.35);
  c.fillRect(0, 6, w, 2);
  c.fillRect(0, h - 8, w, 2);
  const step = w / 14;
  for (let i = 0; i < 14; i++) {
    const x = (i + 0.5) * step;
    const m = h / 2;
    const r = m - 11;
    shape(c, i % 2 ? OXBLOOD : GREEN, (p) => {
      p.moveTo(x - r * 1.25, m);
      p.lineTo(x, m - r);
      p.lineTo(x + r * 1.25, m);
      p.lineTo(x, m + r);
      p.closePath();
    }, blend(INK, OXBLOOD, 0.3), 2.5);
    shape(c, CREAM, (p) => p.arc(x, m, 4.2, 0, 7));
    c.fillStyle = OXBLOOD;
    c.fillRect(i * step - 3, 11, 6, h - 22);
  }
}

function cornice(c, w, h) {
  c.fillStyle = OXBLOOD;
  c.fillRect(0, 0, w, h);
  c.fillStyle = blend(OXBLOOD, '#e8e8e8', 0.35);
  c.fillRect(0, 3, w, 3);
  c.fillStyle = CREAM;
  const step = w / 28;
  for (let i = 0; i < 28; i++) c.fillRect(i * step + 6, h * 0.42, step - 12, h * 0.3);
  c.fillStyle = blend(OXBLOOD, INK, 0.5);
  c.fillRect(0, h - 4, w, 4);
}

/** Big worn flagstones, three to a bay. Kept faint: people have to read their feet on this. */
function paving(c, w, h, rnd) {
  c.fillStyle = blend(STONE, INK, 0.22);
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i++) {
    const x = (i * w) / 3;
    c.fillStyle = shade(STONE, 0.97 + rnd() * 0.06);
    c.fillRect(x + 1.5, 1.5, w / 3 - 3, h - 3);
    c.fillStyle = shade(STONE, 1.09);
    c.fillRect(x + 3, 2, w / 3 - 6, 2.5);
    for (let k = 0; k < 9; k++) {
      c.fillStyle = shade(STONE, rnd() < 0.5 ? 0.91 : 1.06);
      c.beginPath();
      c.ellipse(x + 16 + rnd() * (w / 3 - 32), 12 + rnd() * (h - 24), 2 + rnd() * 5, 1.5 + rnd() * 2, 0, 0, 7);
      c.fill();
    }
  }
}

/** From the wall side (bottom) to the drop (top): paving, the famous words, the yellow line, the coping stones. */
function edge(c, w, h, rnd) {
  const m = h / GROUND.edge.metres;
  c.fillStyle = shade(STONE, 0.98);
  c.fillRect(0, 0, w, h);
  c.fillStyle = blend(STONE, INK, 0.62);
  c.fillRect(0, 0.56 * m, w, 0.5 * m);
  for (let i = 0; i < 4; i++) {
    const x = (i * w) / 4;
    c.fillStyle = shade('#e4ddcf', 0.96 + rnd() * 0.06);
    c.fillRect(x + 1.5, 0, w / 4 - 3, 0.36 * m);
    c.fillStyle = blend(STONE, INK, 0.4);
    c.fillRect(x - 1, 0, 2.5, 0.36 * m);
  }
  c.fillStyle = blend(STONE, INK, 0.45);
  c.fillRect(0, 0.36 * m, w, 3);
  c.fillStyle = '#d5aa3f';
  c.fillRect(0, 0.4 * m, w, 0.13 * m);
  words(c, 'MIND THE GAP', w / 2, 0.81 * m, w * 0.74, 0.34 * m, '#eee6d3', { weight: 700 });
  for (const x of [0.05, 0.95]) {
    shape(c, '#eee6d3', (p) => {
      p.moveTo(x * w - 14, 0.94 * m);
      p.lineTo(x * w, 0.68 * m);
      p.lineTo(x * w + 14, 0.94 * m);
      p.closePath();
    });
  }
}

/** Sooty engineering brick below the platforms. */
function brick(c, w, h, rnd) {
  tiles(c, w, h, 6, 20, '#5b5053', '#72676b', '#363739', rnd, { round: 1, glint: 0 });
  const soot = c.createLinearGradient(0, 0, 0, h);
  soot.addColorStop(0, 'rgba(30,20,30,0)');
  soot.addColorStop(1, 'rgba(26,18,28,0.75)');
  c.fillStyle = soot;
  c.fillRect(0, 0, w, h);
}

function ballast(c, w, h, rnd) {
  c.fillStyle = '#574d4b';
  c.fillRect(0, 0, w, h);
  const tones = ['#7b706c', '#877c76', '#716762', '#948b84', '#6a605e'];
  for (let i = 0; i < 560; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 5 + rnd() * 5;
    const a = rnd() * 3;
    // Stones over a rim are drawn again at the other side, so the strip repeats both ways.
    for (const dx of x < 12 ? [0, w] : x > w - 12 ? [0, -w] : [0]) {
      for (const dy of y < 12 ? [0, h] : y > h - 12 ? [0, -h] : [0]) {
        shape(c, tones[i % 5], (p) => p.ellipse(x + dx, y + dy, r, r * 0.62, a, 0, 7), '#484041', 1.4);
      }
    }
  }
}

/** The ribs of the vault: oxblood blocks between cream beads. Runs along the arch. */
function rib(c, w, h, rnd) {
  c.fillStyle = INK;
  c.fillRect(0, 0, w, h);
  c.fillStyle = CREAM;
  c.fillRect(0, 4, w, h - 8);
  c.fillStyle = blend(CREAM, INK, 0.3);
  c.fillRect(0, h - 13, w, 2);
  c.save();
  c.translate(0, 13);
  tiles(c, w, h - 26, 2, 14, OXBLOOD, '#873f46', '#421c24', rnd, { glint: 0.5 });
  c.restore();
}

function strip(tall, draw) {
  const canvas = canvasOf(WIDE, tall);
  draw(canvas.getContext('2d'));
  return textureOf(canvas, { repeat: true, anisotropy: 8 });
}

export const wallTiles = () => strip(WALL_TALL, (c) => {
  const rnd = seeded(19);
  band(c, WALL.cream, (w, h) => tiles(c, w, h, 8, 14, '#e2d6bb', '#efe5cc', '#c4b598', rnd));
  band(c, WALL.oxblood, (w, h) => tiles(c, w, h, 6, 14, '#672d34', '#843f46', '#421c24', rnd, { glint: 0.45 }));
  band(c, WALL.border, (w, h) => frieze(c, w, h));
  band(c, WALL.cornice, (w, h) => cornice(c, w, h));
  band(c, WALL.rib, (w, h) => rib(c, w, h, rnd));
});

export const groundTiles = () => strip(GROUND_TALL, (c) => {
  const rnd = seeded(23);
  band(c, GROUND.paving, (w, h) => paving(c, w, h, rnd));
  band(c, GROUND.edge, (w, h) => edge(c, w, h, rnd));
  band(c, GROUND.brick, (w, h) => brick(c, w, h, rnd));
  band(c, GROUND.ballast, (w, h) => ballast(c, w, h, rnd));
});

/** Cuts a convex polygon [[u, v], ...] along the line a u + b v = c, keeping the side where a u + b v < c. */
export function cut(poly, [a, b, c]) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] - c;
    const dq = a * q[0] + b * q[1] - c;
    if (dp <= 0) out.push(p);
    if (dp < 0 !== dq < 0 && dp !== dq) {
      const k = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
    }
  });
  return out;
}

/** Tiled surfaces. `light(x, y, z, n)` returns the brightness of the lamps there, baked into the corners. */
export class Cladding {
  constructor(light) {
    this.light = light;
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.glow = [];
    this.idx = [];
  }

  /** A flat convex polygon with its normal and [u, v] at each corner. */
  poly(points, n, uvs) {
    if (points.length < 3) return;
    const base = this.pos.length / 3;
    points.forEach((p, i) => {
      const l = this.light(p[0], p[1], p[2], n);
      this.pos.push(...p);
      this.nor.push(...n);
      this.uv.push(...uvs[i]);
      this.col.push(l[0], l[1], l[2]);
      this.glow.push(0);
    });
    const [a, b, c] = points;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    for (let i = 1; i < points.length - 1; i++) {
      if (facing > 0) this.idx.push(base, base + i, base + i + 1);
      else this.idx.push(base, base + i + 1, base + i);
    }
  }

  /**
   * A strip along the station from [y, z] = `a` (foot of the band) to `b` (its top), with normals there.
   * `way` is the direction in x that reads left to right, `shift` moves the pattern along, in bays.
   */
  run(a, b, na, nb, band, { way = 1, shift = 0, from = -13, to = 13, step = 1.05 } = {}) {
    const n = Math.max(1, Math.round((to - from) / step));
    for (let i = 0; i < n; i++) {
      const x0 = from + ((to - from) * i) / n;
      const x1 = from + ((to - from) * (i + 1)) / n;
      const u0 = (x0 * way) / BAY + shift;
      const u1 = (x1 * way) / BAY + shift;
      this.#patch(
        [[x0, ...a], [x1, ...a], [x1, ...b], [x0, ...b]],
        [na, na, nb, nb],
        [[u0, band.v0], [u1, band.v0], [u1, band.v1], [u0, band.v1]],
      );
    }
  }

  #patch(p, n, uvs) {
    const base = this.pos.length / 3;
    p.forEach((q, i) => {
      const l = this.light(q[0], q[1], q[2], n[i]);
      this.pos.push(...q);
      this.nor.push(...n[i]);
      this.uv.push(...uvs[i]);
      this.col.push(l[0], l[1], l[2]);
      this.glow.push(0);
    });
    const e = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
    const f = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]];
    const facing = (e[1] * f[2] - e[2] * f[1]) * n[0][0] + (e[2] * f[0] - e[0] * f[2]) * n[0][1] + (e[0] * f[1] - e[1] * f[0]) * n[0][2];
    if (facing > 0) this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  mesh(kit, map) {
    const m = new THREE.Mesh(geometryOf(this), kit.surface({ map }));
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}
