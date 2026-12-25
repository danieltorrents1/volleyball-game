// Every picture the effects use, drawn once by hand-written brush strokes: nothing is loaded from files.
//
// SPRITES (unlit, camera-facing) come in two kinds:
//   painted   ordinary pictures with their own colours: impact stars, muzzle flashes, lettering
//   depth     red = how deep a pixel lies inside the shape, green = how much light it gets, blue = when it burns
//             away. The shader finds the outline itself, so smoke can dissolve and keep a crisp ink line.
// STAINS (lit, flat on the floor) hold red = tone (0 ink, 0.5 the stain's own colour, 1 white) and
// green = cover, so one splat can be blood, water or whitewash.
import { INK, seeded } from '../kit.js';

export const SIZE = 1024;
const GAP = 8; // keeps neighbours from bleeding into each other in the small mipmaps
const LINE = '#fffdf4';
const YELLOW = '#ffd935';
const ORANGE = '#ff8a1c';
const RED = '#e2202c';

// ------------------------------------------------------------------------------------------------
// Brushes

const TAU = Math.PI * 2;

/** An uneven star with n points, for bangs and flashes. */
function star(c, x, y, outer, inner, n, rnd, squash = 1) {
  const turn = rnd() * TAU;
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const long = i % 2 === 0;
    const r = long ? outer * (i % 4 === 0 ? 1 : 0.62 + rnd() * 0.24) : inner * (0.86 + rnd() * 0.28);
    const a = turn + ((i + (rnd() - 0.5) * 0.44) / (n * 2)) * TAU;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * squash);
  }
  c.closePath();
}

/** The same path filled in shrinking layers, darkest outside: ink, colour, light, white. */
function layered(c, x, y, path, layers) {
  c.lineJoin = 'miter';
  c.miterLimit = 3;
  for (const [scale, fill, ink] of layers) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.translate(-x, -y);
    path();
    if (ink) {
      c.lineWidth = ink / scale;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }
}

/** A comic impact star with printed dots where the two colours meet. */
function burst(points, seed, mid = YELLOW, rim = ORANGE) {
  return (c, w, h) => {
    const at = seed;
    const path = (s) => star(c, w / 2, h / 2, w * 0.47, w * 0.235, points, seeded(s));
    layered(c, w / 2, h / 2, () => path(at), [[1, rim, w * 0.045], [0.8, mid]]);
    c.save();
    path(at);
    c.clip();
    c.fillStyle = mid;
    const step = w * 0.042;
    for (let i = -12; i <= 12; i++) {
      for (let j = -12; j <= 12; j++) {
        const x = (i + (j % 2) * 0.5) * step;
        const y = j * step * 0.87;
        const d = Math.hypot(x, y) / w;
        if (d > 0.42) continue;
        c.beginPath();
        c.arc(w / 2 + x, h / 2 + y, step * Math.max(0, 0.62 - d * 1.2), 0, TAU);
        c.fill();
      }
    }
    c.restore();
    layered(c, w / 2, h / 2, () => path(at), [[0.5, LINE]]);
  };
}

/** A long blade of light, pointed at both ends, with a couple of loose brush hairs. */
function slashLine(c, w, h) {
  const lens = (y, half, x0, x1) => {
    c.beginPath();
    c.moveTo(x0, y);
    c.quadraticCurveTo(w * 0.62, y - half * 2, x1, y);
    c.quadraticCurveTo(w * 0.62, y + half * 2, x0, y);
    c.closePath();
  };
  lens(h * 0.5, h * 0.36, w * 0.01, w * 0.99);
  c.fillStyle = INK;
  c.fill();
  lens(h * 0.5, h * 0.27, w * 0.04, w * 0.97);
  c.fillStyle = '#ffe98a';
  c.fill();
  lens(h * 0.48, h * 0.18, w * 0.07, w * 0.95);
  c.fillStyle = '#ffffff';
  c.fill();
}

/** A moon-shaped slash. */
function crescent(c, w, h) {
  const moon = (grow) => {
    c.beginPath();
    c.moveTo(w * 0.03 - grow, h * 0.96 + grow * 0.4);
    c.bezierCurveTo(w * 0.12, h * 0.05 - grow, w * 0.8, h * 0.02 - grow, w * 0.97 + grow, h * 0.72 + grow);
    c.bezierCurveTo(w * 0.76, h * 0.34 + grow, w * 0.26, h * 0.4 + grow, w * 0.03 - grow, h * 0.96 + grow * 0.4);
    c.closePath();
  };
  c.fillStyle = INK;
  moon(h * 0.03);
  c.fill();
  c.fillStyle = '#ffdf70';
  moon(-h * 0.01);
  c.fill();
  c.save();
  c.clip();
  c.translate(w * 0.03, h * 0.045);
  c.scale(0.94, 0.93);
  c.fillStyle = '#ffffff';
  moon(-h * 0.05);
  c.fill();
  c.restore();
}

/** Four-pointed glint with hollow sides. */
function glint(c, w, h, half = w * 0.48, ink = 0) {
  const path = (r) => {
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      const b = a + TAU / 8;
      c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
      c.quadraticCurveTo(w / 2 + Math.cos(b) * r * 0.1, h / 2 + Math.sin(b) * r * 0.1, w / 2 + Math.cos(a + TAU / 4) * r, h / 2 + Math.sin(a + TAU / 4) * r);
    }
    c.closePath();
  };
  path(half * 0.94);
  if (ink) {
    c.lineJoin = 'round';
    c.lineWidth = ink;
    c.strokeStyle = INK;
    c.stroke();
  }
  c.fillStyle = '#ffffff';
  c.fill();
}

/** The small five-pointed star that circles a dizzy head. White, so it can take any colour. */
function littleStar(c, w, h) {
  const r = w * 0.4;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -TAU / 4 + (i / 10) * TAU;
    const k = i % 2 ? r * 0.5 : r;
    c.lineTo(w / 2 + Math.cos(a) * k, h * 0.52 + Math.sin(a) * k);
  }
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = w * 0.15;
  c.strokeStyle = INK;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fill();
}

/** A spark: white-hot head on the right, colour trailing off to the left. */
function streak(c, w, h) {
  const tail = (half, x0) => {
    c.beginPath();
    c.moveTo(x0, h / 2);
    c.lineTo(w - h * 0.5, h / 2 - half);
    c.arc(w - h * 0.5, h / 2, half, -TAU / 4, TAU / 4);
    c.closePath();
  };
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,1)');
  c.fillStyle = g;
  tail(h * 0.42, 0);
  c.fill();
}

function glow(c, w, h) {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

/** Flame leaving a barrel on the left. Each tongue is [angle, length, half width]. */
function muzzle(tongues) {
  return (c, w, h) => {
    const x = w * 0.16;
    const y = h / 2;
    const flame = (k, grow) => {
      c.beginPath();
      c.arc(x, y, w * 0.075 * k + grow, 0, TAU);
      for (const [a, l, b] of tongues) {
        const r = l * w * 0.8 * k + grow * 2.4;
        const s = b * w * k + grow;
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        const at = (along, side) => [x + ux * along - uy * side, y + uy * along + ux * side];
        c.moveTo(...at(0, -s * 0.5));
        c.quadraticCurveTo(...at(r * 0.35, -s * 1.5), ...at(r, 0));
        c.quadraticCurveTo(...at(r * 0.35, s * 1.5), ...at(0, s * 0.5));
        c.closePath();
      }
      c.fill('nonzero');
    };
    for (const [k, grow, fill] of [[1, w * 0.024, INK], [1, 0, ORANGE], [0.8, -w * 0.004, YELLOW], [0.58, -w * 0.006, LINE]]) {
      c.fillStyle = fill;
      flame(k, grow);
    }
  };
}

function feather(c, w, h) {
  const vane = () => {
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.03);
    c.bezierCurveTo(w * 1.02, h * 0.2, w * 0.98, h * 0.62, w * 0.56, h * 0.82);
    c.lineTo(w * 0.62, h * 0.66);
    c.lineTo(w * 0.42, h * 0.8);
    c.bezierCurveTo(w * -0.04, h * 0.6, w * 0.04, h * 0.2, w * 0.5, h * 0.03);
    c.closePath();
  };
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = w * 0.16;
  vane();
  c.stroke();
  c.beginPath();
  c.moveTo(w * 0.5, h * 0.7);
  c.lineTo(w * 0.47, h * 0.96);
  c.stroke();
  c.fillStyle = '#ffffff';
  vane();
  c.fill();
  c.save();
  vane();
  c.clip();
  c.fillStyle = '#a9b2c6';
  c.fillRect(0, 0, w, h * 0.27);
  c.fillStyle = '#d5dbe8';
  c.fillRect(0, h * 0.27, w * 0.5, h);
  c.restore();
  c.lineWidth = w * 0.06;
  c.beginPath();
  c.moveTo(w * 0.5, h * 0.2);
  c.lineTo(w * 0.48, h * 0.94);
  c.stroke();
}

/** What is left of whoever fell off the bus: one chunky trainer, box fresh until now. */
function trainer(c, w, h) {
  const X = (v) => v * w;
  const Y = (v) => v * h;
  const upper = () => {
    c.beginPath();
    c.moveTo(X(0.12), Y(0.7));
    c.lineTo(X(0.13), Y(0.14));
    c.quadraticCurveTo(X(0.27), Y(0.24), X(0.42), Y(0.12));
    c.quadraticCurveTo(X(0.55), Y(0.42), X(0.76), Y(0.46));
    c.quadraticCurveTo(X(0.93), Y(0.5), X(0.92), Y(0.72));
    c.closePath();
  };
  const sole = () => {
    c.beginPath();
    c.moveTo(X(0.08), Y(0.66));
    c.lineTo(X(0.93), Y(0.66));
    c.quadraticCurveTo(X(0.98), Y(0.92), X(0.84), Y(0.92));
    for (const x of [0.66, 0.46, 0.26, 0.1]) c.quadraticCurveTo(X(x + 0.1), Y(0.8), X(x), Y(0.92));
    c.quadraticCurveTo(X(0.03), Y(0.8), X(0.08), Y(0.66));
    c.closePath();
  };
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = X(0.08);
  upper();
  c.stroke();
  sole();
  c.stroke();
  upper();
  c.fillStyle = '#ffffff';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#38e0b0';
  c.fillRect(0, 0, X(0.24), h);
  c.fillStyle = '#ff4f9a';
  c.beginPath();
  c.ellipse(X(0.9), Y(0.62), X(0.17), Y(0.22), 0, 0, TAU);
  c.fill();
  c.restore();
  sole();
  c.fillStyle = '#e4f222';
  c.fill();
  c.lineWidth = X(0.035);
  c.beginPath();
  for (const x of [0.4, 0.5, 0.6]) {
    c.moveTo(X(x - 0.05), Y(0.5 + (x - 0.4) * 0.3));
    c.lineTo(X(x + 0.05), Y(0.32 + (x - 0.4) * 0.7));
  }
  c.stroke();
}

/** A small bolt of lightning. */
function zap(c, w, h) {
  c.lineJoin = 'round';
  c.beginPath();
  [[0.62, 0.06], [0.16, 0.56], [0.46, 0.56], [0.34, 0.94], [0.86, 0.38], [0.54, 0.38], [0.78, 0.06]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * w, y * h));
  c.closePath();
  c.strokeStyle = INK;
  c.lineWidth = w * 0.2;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fill();
}

/** A crossbow bolt flying to the right: steel point, black shaft, loud plastic feathers. */
function quarrel(c, w, h) {
  const m = h * 0.5;
  const shape = (points, color) => {
    c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * w, m + y * h));
    c.closePath();
    c.stroke();
    c.fillStyle = color;
    c.fill();
  };
  c.lineJoin = 'round';
  c.strokeStyle = LINE;
  c.lineWidth = h * 0.16;
  shape([[0.04, -0.09], [0.84, -0.09], [0.84, 0.09], [0.04, 0.09]], INK);
  c.strokeStyle = INK;
  shape([[0.8, -0.27], [0.97, 0], [0.8, 0.27]], '#dfeaf5');
  shape([[0.04, -0.36], [0.22, -0.36], [0.31, -0.06], [0.1, -0.06]], '#e4f222');
  shape([[0.04, 0.36], [0.22, 0.36], [0.31, 0.06], [0.1, 0.06]], '#e4f222');
}

/** A tongue of water: broad foot at the bottom, curling tip at the top. */
function jet(c, w, h) {
  const body = () => {
    c.beginPath();
    c.moveTo(w * 0.16, h * 0.97);
    c.bezierCurveTo(w * 0.1, h * 0.5, w * 0.36, h * 0.3, w * 0.46, h * 0.05);
    c.bezierCurveTo(w * 0.6, h * 0.02, w * 0.72, h * 0.08, w * 0.66, h * 0.17);
    c.bezierCurveTo(w * 0.7, h * 0.4, w * 0.94, h * 0.55, w * 0.86, h * 0.97);
    c.closePath();
  };
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = w * 0.13;
  body();
  c.stroke();
  c.fillStyle = '#9fc6dc';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.ellipse(w * 0.56, h * 0.08, w * 0.3, h * 0.14, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(w * 0.32, h);
  c.quadraticCurveTo(w * 0.34, h * 0.5, w * 0.54, h * 0.18);
  c.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.56, h);
  c.fill();
  c.restore();
}

function heart(c, w, h) {
  const path = () => {
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.86);
    c.bezierCurveTo(w * -0.12, h * 0.42, w * 0.2, h * 0.02, w * 0.5, h * 0.3);
    c.bezierCurveTo(w * 0.8, h * 0.02, w * 1.12, h * 0.42, w * 0.5, h * 0.86);
    c.closePath();
  };
  c.lineJoin = 'round';
  c.lineWidth = w * 0.13;
  c.strokeStyle = INK;
  path();
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fill();
}

// ------------------------------------------------------------------------------------------------
// Depth pictures. Every pixel answers three questions, in F: how deep it lies inside the shape, how much light it
// gets (under a half is shadow, nothing at all is a line of ink), and when it burns away (0 = first, 1 = last).

const F = [0, 0, 0];

/** A picture worked out pixel by pixel: `at(x, y)` fills F. */
function field(at) {
  return (c, w, h, X, Y, k) => {
    const W = Math.round(w * k);
    const H = Math.round(h * k);
    const img = c.createImageData(W, H);
    for (let j = 0, o = 0; j < H; j++) {
      for (let i = 0; i < W; i++, o += 4) {
        at((i + 0.5) / k, (j + 0.5) / k);
        img.data[o] = F[0] * 255;
        img.data[o + 1] = F[1] * 255;
        img.data[o + 2] = F[2] * 255;
        img.data[o + 3] = 255;
      }
    }
    c.putImageData(img, X * k, Y * k);
  };
}

/** Math.hypot is several times slower, and this runs a million times. */
const far = (x, y) => Math.sqrt(x * x + y * y);

/** The larger of two depths, with the crease between them filled in over `soft` pixels. */
const melt = (a, b, soft) => {
  const h = Math.max(0, soft - Math.abs(a - b)) / soft;
  return Math.max(a, b) + (h * h * h * soft) / 6;
};

/** A comic cloud: bumps run together round a middle, a scalloped shadow, a couple of curls drawn in. */
function puff(seed) {
  const rnd = seeded(seed);
  const lobes = [[64, 64, 37]];
  const curls = [];
  const n = 7 + Math.floor(rnd() * 2);
  const turn = rnd() * TAU;
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + (rnd() - 0.5) * 0.5) / n) * TAU;
    const r = 16 + rnd() * 11;
    const x = 64 + Math.cos(a) * (61 - r);
    const y = 64 + Math.sin(a) * (61 - r);
    lobes.push([x, y, r]);
    if (i % 3 === 1) curls.push([x, y, r * 0.94, a + 1.7 + rnd() * 0.4, 1.5 + rnd() * 0.5]);
  }
  // Bites are taken out of its rim, underneath and to either side, until only a wisp near the top is left.
  const bites = [[1.05, 0], [2.4, 0.2], [0, 0.34]].map(([a, late]) => [64 + Math.cos(a + rnd() * 0.5) * 60, 64 + Math.sin(a + rnd() * 0.5) * 60, late]);
  return field((x, y) => {
    let inside = -1e9;
    let lit = -1e9;
    for (const [cx, cy, r] of lobes) {
      inside = melt(inside, r - far(x - cx, y - cy), 9);
      lit = Math.max(lit, r * 0.86 - far(x - cx + 4.5, y - cy + 8.5));
    }
    let tone = Math.max(0.3, 0.5 + lit / 26);
    for (const [cx, cy, r, from, long] of curls) {
      const off = Math.abs(far(x - cx, y - cy) - r);
      if (off > 3) continue;
      const t = ((((Math.atan2(y - cy, x - cx) - from) % TAU) + TAU) % TAU) / long;
      if (t < 1) tone *= Math.min(1, Math.max(0, off - 2.1 * (1 - t) + 0.5));
    }
    let burn = 1;
    for (const [bx, by, late] of bites) burn = Math.min(burn, late + far(x - bx, y - by) / 112);
    F[0] = inside / 42;
    F[1] = tone;
    F[2] = burn * (0.62 + 0.38 * Math.min(1, inside / 26));
  });
}

// Splashes and stains are made of round-ended strokes: [x0, y0, r0, x1, y1, r1].
const dot = (x, y, r) => [x, y, r, x, y, r];

/** A splash thrown to the right: a clot, fingers with fat tips, and drops that have broken away. The clot goes first. */
function splash(seed) {
  const rnd = seeded(seed);
  const strokes = [dot(30, 64, 19), dot(48, 62, 16)];
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6 - 0.5) * 1.5 + (rnd() - 0.5) * 0.16;
    const l = (i % 2 ? 92 : 66) + rnd() * 34;
    const x = 30 + Math.cos(a) * l;
    const y = 64 + Math.sin(a) * l * 0.72;
    strokes.push([34, 64, 13, x, y, 2.4]);
    strokes.push(dot(x, y, 5 + rnd() * 4));
    if (rnd() < 0.75) strokes.push(dot(30 + Math.cos(a) * (l + 22 + rnd() * 14), 64 + Math.sin(a) * (l + 20) * 0.72, 3 + rnd() * 3));
  }
  return field((x, y) => {
    let inside = -1e9;
    for (const [x0, y0, r0, x1, y1, r1] of strokes) {
      const ex = x1 - x0;
      const ey = y1 - y0;
      const t = ex || ey ? Math.max(0, Math.min(1, ((x - x0) * ex + (y - y0) * ey) / (ex * ex + ey * ey))) : 0;
      const dx = x - x0 - ex * t;
      const dy = y - y0 - ey * t;
      const r = r0 + (r1 - r0) * t;
      const d = r - far(dx, dy);
      if (d <= inside) continue;
      inside = d;
      F[1] = Math.max(0.3, 0.77 - ((dx * 0.42 + dy * 0.9) / r) * 0.9);
    }
    F[0] = inside / 20;
    F[2] = 0.06 + (0.94 * x) / 192;
  });
}

// ------------------------------------------------------------------------------------------------
// Lettering: each letter is a few straight strokes of a broad brush, so it looks cut out by hand

const LETTERS = {
  A: [[[0, 1], [0.42, 0], [0.62, 0], [1, 1]], [[0.2, 0.68], [0.82, 0.68]]],
  B: [[[0.08, 0], [0.08, 1], [0.78, 0.98], [0.95, 0.74], [0.72, 0.5], [0.12, 0.5]], [[0.08, 0.02], [0.7, 0.02], [0.86, 0.25], [0.7, 0.5]]],
  C: [[[0.95, 0.2], [0.68, 0.02], [0.28, 0.04], [0.04, 0.34], [0.06, 0.72], [0.34, 0.98], [0.7, 0.98], [0.95, 0.78]]],
  D: [[[0.08, 0.02], [0.08, 0.98], [0.6, 0.98], [0.95, 0.66], [0.93, 0.3], [0.58, 0.02], [0.08, 0.02]]],
  E: [[[0.9, 0.02], [0.08, 0.02], [0.08, 0.98], [0.92, 0.98]], [[0.1, 0.5], [0.74, 0.48]]],
  G: [[[0.93, 0.18], [0.66, 0.02], [0.28, 0.04], [0.04, 0.34], [0.06, 0.72], [0.34, 0.98], [0.72, 0.96], [0.92, 0.76], [0.92, 0.54], [0.56, 0.54]]],
  H: [[[0.06, 0], [0.1, 1]], [[0.92, 0], [0.92, 1]], [[0.1, 0.5], [0.92, 0.48]]],
  I: [[[0.5, 0], [0.5, 1]]],
  K: [[[0.08, 0], [0.08, 1]], [[0.92, 0], [0.16, 0.56]], [[0.42, 0.42], [0.96, 1]]],
  L: [[[0.1, 0], [0.1, 0.98], [0.92, 0.96]]],
  M: [[[0.02, 1], [0.12, 0.02], [0.5, 0.62], [0.88, 0.02], [0.98, 1]]],
  N: [[[0.06, 1], [0.08, 0.02], [0.9, 0.98], [0.94, 0]]],
  O: [[[0.34, 0.03], [0.05, 0.32], [0.06, 0.7], [0.34, 0.98], [0.68, 0.97], [0.95, 0.68], [0.94, 0.3], [0.66, 0.02], [0.34, 0.03]]],
  P: [[[0.08, 1], [0.08, 0.02], [0.72, 0.02], [0.94, 0.28], [0.72, 0.56], [0.12, 0.56]]],
  S: [[[0.92, 0.16], [0.62, 0.02], [0.2, 0.06], [0.08, 0.28], [0.26, 0.47], [0.74, 0.54], [0.94, 0.74], [0.72, 0.97], [0.3, 0.98], [0.04, 0.8]]],
  T: [[[0, 0.03], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0.06, 0], [0.08, 0.68], [0.32, 0.98], [0.68, 0.98], [0.92, 0.68], [0.94, 0]]],
  W: [[[0, 0], [0.24, 1], [0.5, 0.3], [0.76, 1], [1, 0]]],
  X: [[[0.02, 0], [0.98, 1]], [[0.98, 0], [0.02, 1]]],
  Z: [[[0.04, 0.03], [0.94, 0.02], [0.04, 0.98], [0.96, 0.96]]],
  '!': [[[0.5, 0], [0.5, 0.62]], [[0.5, 0.9], [0.5, 1.02]]],
};
const NARROW = { I: 0.34, '!': 0.36, M: 1.2, W: 1.24, ' ': 0.34 };

function word(text, top, bottom, seed) {
  return (c, w, h) => {
    const rnd = seeded(seed);
    const size = h * 0.5;
    const pen = size * 0.27;
    const gap = pen * 1.12;
    const wide = [...text].map((k) => size * 0.72 * (NARROW[k] ?? 1));
    const total = wide.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
    const fit = Math.min(1, (w - pen * 3.4) / total);
    const letters = [];
    let x = -total / 2;
    [...text].forEach((k, i) => {
      const u = (x + wide[i] / 2) / (total / 2);
      if (k !== ' ') {
        letters.push({ strokes: LETTERS[k], x: x + wide[i] / 2, y: u * u * size * 0.13, w: wide[i], h: size * (1.06 + (rnd() - 0.5) * 0.2 + u * u * 0.14), turn: u * 0.09 + (rnd() - 0.5) * 0.13 });
      }
      x += wide[i] + gap;
    });
    const each = (dx, dy, width, paint) => {
      c.lineWidth = width;
      c.strokeStyle = paint;
      for (const l of letters) {
        c.save();
        c.translate(w / 2 + dx, h * 0.47 + dy);
        c.scale(fit, fit);
        c.translate(l.x, l.y);
        c.rotate(l.turn);
        for (const s of l.strokes) {
          c.beginPath();
          s.forEach(([px, py]) => c.lineTo((px - 0.5) * l.w, (py - 0.5) * l.h));
          c.stroke();
        }
        c.restore();
      }
    };
    const ink = pen * 0.62;
    c.lineCap = 'square';
    c.lineJoin = 'miter';
    c.miterLimit = 2.2;
    for (let i = 5; i >= 0; i--) each(i * pen * 0.09, i * pen * 0.12, pen + ink, INK);
    const g = c.createLinearGradient(0, -size * 0.6, 0, size * 0.6);
    g.addColorStop(0.42, top);
    g.addColorStop(0.44, bottom);
    each(0, 0, pen, g);
    // A thin shine along the top left of every stroke.
    c.lineCap = 'butt';
    each(-pen * 0.2, -pen * 0.22, pen * 0.2, 'rgba(255,255,255,0.9)');
  };
}

// ------------------------------------------------------------------------------------------------
// Stains

const tone = (t, cover = 1) => `rgb(${Math.round(t * 255)},${Math.round(cover * 255)},0)`;

/** Draws round-ended strokes in one go, all grown by `grow` pixels. */
function blobs(c, strokes, fill, grow) {
  c.fillStyle = fill;
  for (const [x0, y0, a, x1, y1, b] of strokes) {
    const r0 = Math.max(0, a + grow);
    const r1 = Math.max(0, b + grow);
    c.beginPath();
    c.arc(x0, y0, r0, 0, TAU);
    c.fill();
    if (x0 === x1 && y0 === y1) continue;
    c.beginPath();
    c.arc(x1, y1, r1, 0, TAU);
    c.fill();
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / l;
    const ny = (x1 - x0) / l;
    c.beginPath();
    c.moveTo(x0 + nx * r0, y0 + ny * r0);
    c.lineTo(x1 + nx * r1, y1 + ny * r1);
    c.lineTo(x1 - nx * r1, y1 - ny * r1);
    c.lineTo(x0 - nx * r0, y0 - ny * r0);
    c.fill();
  }
}

/** Wet paint: a dark rim, a flat middle, and a few shines. */
function wet(strokes, shines, rim = 7) {
  return (c) => {
    blobs(c, strokes, tone(0.27), 0);
    blobs(c, strokes, tone(0.5), -rim);
    c.lineCap = 'round';
    for (const [x, y, r, a0, a1, width] of shines) {
      c.beginPath();
      c.arc(x, y, r, a0, a1);
      c.lineWidth = width;
      c.strokeStyle = tone(0.82);
      c.stroke();
    }
  };
}

function splat(seed, fingers) {
  const rnd = seeded(seed);
  const s = [dot(128, 128, 56)];
  for (let i = 0; i < 5; i++) {
    const a = rnd() * TAU;
    s.push(dot(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34, 32 + rnd() * 14));
  }
  const turn = rnd() * TAU;
  for (let i = 0; i < fingers; i++) {
    const a = turn + ((i + (rnd() - 0.5) * 0.7) / fingers) * TAU;
    const l = 78 + rnd() * 30;
    const x = 128 + Math.cos(a) * l;
    const y = 128 + Math.sin(a) * l;
    s.push([128 + Math.cos(a) * 44, 128 + Math.sin(a) * 44, 19, x, y, 6]);
    if (i % 3) s.push(dot(x, y, 8 + rnd() * 7));
    if (rnd() < 0.5) s.push(dot(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116, 4 + rnd() * 4));
  }
  return wet(s, [[128, 128, 46, 3.5, 4.5, 11], [128, 128, 46, 4.75, 4.95, 11]]);
}

/** A drop that landed at speed: round at the back, long spatters in front (to the right). */
function skid(seed) {
  const rnd = seeded(seed);
  const s = [dot(56, 64, 30), [56, 64, 30, 118, 64, 15], dot(38, 58, 18)];
  for (let i = 0; i < 5; i++) {
    const y = 64 + (i - 2) * 15 + (rnd() - 0.5) * 6;
    const x = 150 + rnd() * 62 - Math.abs(i - 2) * 22;
    s.push([96, 64 + (i - 2) * 7, 10, x, y, 3.5]);
    s.push(dot(x, y, 6 + rnd() * 3));
  }
  s.push(dot(232, 60, 5), dot(214, 84, 4));
  return wet(s, [[58, 64, 18, 3.4, 4.6, 7]], 6);
}

function spots(seed) {
  const rnd = seeded(seed);
  const s = [];
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TAU;
    const d = i < 2 ? 14 : 20 + rnd() * 34;
    s.push(dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, i < 2 ? 13 : 4 + rnd() * 7));
  }
  return wet(s, [], 3.5);
}

/** A slow, round-edged puddle. */
function puddle(seed) {
  const rnd = seeded(seed);
  const s = [dot(128, 128, 78)];
  for (let i = 0; i < 9; i++) {
    const a = ((i + rnd() * 0.6) / 9) * TAU;
    const d = 52 + rnd() * 26;
    s.push(dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 30 + rnd() * 16));
  }
  return wet(s, [[128, 128, 74, 3.45, 4.35, 12], [128, 128, 74, 4.6, 4.8, 12], [128, 128, 52, 3.7, 4.1, 7]], 8);
}

/** Paper dots and squares, scattered. All one colour: the ones on top of each other keep an ink edge. */
function papers(seed) {
  const rnd = seeded(seed);
  return (c) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + rnd();
      const d = i ? 26 + rnd() * 44 : 0;
      c.save();
      c.translate(96 + Math.cos(a) * d, 96 + Math.sin(a) * d);
      c.rotate(rnd() * TAU);
      const x = 12 + rnd() * 5;
      const y = i % 3 === 0 ? x : 8 + rnd() * 3;
      c.fillStyle = tone(0.06);
      c.fillRect(-x - 3, -y - 3, x * 2 + 6, y * 2 + 6);
      c.fillStyle = tone(i % 3 === 1 ? 0.4 : 0.5);
      c.fillRect(-x, -y, x * 2, y * 2);
      c.restore();
    }
  };
}

/** A bullet hole: a black middle, a chipped pale ring and three cracks. */
function bullet(seed) {
  const rnd = seeded(seed);
  return (c, w) => {
    const m = w / 2;
    c.strokeStyle = tone(0.03);
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      let a = (i / 6) * TAU + rnd() * 0.7;
      let x = m;
      let y = m;
      for (let j = 0; j < 3; j++) {
        c.lineWidth = 5 - j * 1.5;
        c.beginPath();
        c.moveTo(x, y);
        a += (rnd() - 0.5) * 0.9;
        x += Math.cos(a) * m * 0.3;
        y += Math.sin(a) * m * 0.3;
        c.lineTo(x, y);
        c.stroke();
      }
    }
    star(c, m, m, m * 0.6, m * 0.44, 7, rnd);
    c.fillStyle = tone(0.03);
    c.fill();
    star(c, m, m, m * 0.5, m * 0.36, 7, rnd);
    c.fillStyle = tone(0.78);
    c.fill();
    c.beginPath();
    c.arc(m, m, m * 0.25, 0, TAU);
    c.fillStyle = tone(0.02);
    c.fill();
  };
}

/** A cut in the scenery. */
function gouge(c, w, h) {
  const lens = (half, x0, x1) => {
    c.beginPath();
    c.moveTo(x0, h * 0.55);
    c.quadraticCurveTo(w * 0.4, h * 0.5 - half * 2, x1, h * 0.42);
    c.quadraticCurveTo(w * 0.4, h * 0.5 + half * 2, x0, h * 0.55);
    c.fill();
  };
  c.fillStyle = tone(0.03);
  lens(h * 0.4, 0, w);
  c.fillStyle = tone(0.8);
  lens(h * 0.24, w * 0.08, w * 0.9);
  c.fillStyle = tone(0.06);
  lens(h * 0.1, w * 0.14, w * 0.8);
}

/** Soot: a ragged star that fades out. */
function scorch(c, w) {
  const rnd = seeded(77);
  for (let k = 0; k < 5; k++) {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.49);
    g.addColorStop(0, tone(0.1, 0.8));
    g.addColorStop(0.45, tone(0.12, 0.55));
    g.addColorStop(1, tone(0.2, 0));
    c.fillStyle = g;
    if (k < 4) c.globalCompositeOperation = 'lighter';
    star(c, w / 2, w / 2, w * (0.49 - k * 0.03), w * (0.3 - k * 0.03), 17, rnd);
    c.globalCompositeOperation = 'source-over';
    if (k === 0) c.fill();
  }
}

/** The pigeon's opinion. */
function dropping(seed) {
  const rnd = seeded(seed);
  const s = [dot(64, 66, 27), dot(50, 56, 17), dot(82, 74, 15)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd() * 0.5;
    const l = 40 + rnd() * 14;
    s.push([64, 64, 11, 64 + Math.cos(a) * l, 64 + Math.sin(a) * l, 5]);
  }
  return (c) => {
    blobs(c, s, tone(0.04), 4);
    blobs(c, s, tone(0.98), 0);
    blobs(c, [dot(62, 66, 13), dot(76, 72, 7)], tone(0.3), 0);
  };
}

/** A knight's shield, for guards that hold. */
function shield(c, w, h) {
  const path = (k) => {
    const x = (v) => w * (0.5 + v * k);
    const y = (v) => h * (0.47 + v * k);
    c.beginPath();
    c.moveTo(x(-0.42), y(-0.36));
    c.quadraticCurveTo(x(-0.2), y(-0.32), x(0), y(-0.43));
    c.quadraticCurveTo(x(0.2), y(-0.32), x(0.42), y(-0.36));
    c.bezierCurveTo(x(0.46), y(0.08), x(0.3), y(0.36), x(0), y(0.49));
    c.bezierCurveTo(x(-0.3), y(0.36), x(-0.46), y(0.08), x(-0.42), y(-0.36));
    c.closePath();
  };
  for (const [k, fill] of [[1, INK], [0.88, '#ffffff'], [0.72, '#3f8ff0']]) {
    path(k);
    c.fillStyle = fill;
    c.fill();
  }
  c.save();
  c.clip();
  c.fillStyle = '#7fc0ff';
  c.fillRect(0, 0, w / 2, h);
  c.fillStyle = '#ffffff';
  c.fillRect(w * 0.43, 0, w * 0.14, h);
  c.fillRect(0, h * 0.34, w, h * 0.13);
  c.restore();
}

/** What is left of it on one side of a zigzag crack, for guards that do not. */
function halfShield(side) {
  return (c, w, h) => {
    const crack = [[0.5, -0.1], [0.42, 0.2], [0.6, 0.36], [0.4, 0.56], [0.57, 0.72], [0.48, 1.1]];
    c.save();
    c.beginPath();
    c.moveTo(side < 0 ? 0 : w, -h * 0.1);
    for (const [x, y] of crack) c.lineTo(x * w, y * h);
    c.lineTo(side < 0 ? 0 : w, h * 1.1);
    c.closePath();
    c.clip();
    shield(c, w, h);
    c.beginPath();
    for (const [x, y] of crack) c.lineTo(x * w, y * h);
    c.lineWidth = w * 0.1;
    c.strokeStyle = INK;
    c.globalCompositeOperation = 'source-atop';
    c.stroke();
    c.restore();
  };
}

// ------------------------------------------------------------------------------------------------
// Laying the pictures out

const spriteList = {
  puffA: [128, 128, puff(3), 1],
  puffB: [128, 128, puff(12), 1],
  puffC: [128, 128, puff(29), 1],
  puffD: [128, 128, puff(41), 1],
  splashA: [192, 128, splash(5), 1],
  splashB: [192, 128, splash(23), 1],
  burstA: [208, 208, burst(11, 4)],
  burstB: [208, 208, burst(9, 15)],
  burstC: [176, 176, burst(7, 31, '#e8f6ff', '#6fb4ff')],
  crescent: [256, 128, crescent],
  slash: [256, 40, slashLine],
  glint: [128, 128, (c, w, h) => glint(c, w, h)],
  twinkle: [64, 64, (c, w, h) => glint(c, w, h, w * 0.4, w * 0.13)],
  star: [64, 64, littleStar],
  heart: [64, 64, heart],
  streak: [128, 24, streak],
  glow: [64, 64, glow],
  muzzleA: [176, 112, muzzle([[-0.8, 0.42, 0.055], [0.8, 0.42, 0.055], [-0.36, 0.62, 0.05], [0.36, 0.62, 0.05], [0, 1, 0.085]])],
  muzzleB: [192, 176, muzzle([[-1.05, 0.46, 0.055], [1.05, 0.46, 0.055], [-0.62, 0.78, 0.06], [0.62, 0.78, 0.06], [-0.27, 0.92, 0.06], [0.27, 0.92, 0.06], [0, 1, 0.07]])],
  feather: [48, 112, feather],
  trainer: [128, 88, trainer],
  zap: [48, 72, zap],
  quarrel: [176, 40, quarrel],
  jet: [176, 72, (c, w, h) => {
    // Drawn standing up, stored lying down: things that fly along a direction point to the right.
    c.translate(w, 0);
    c.rotate(Math.PI / 2);
    jet(c, h, w);
  }],
  shield: [96, 112, shield],
  shieldL: [96, 112, halfShield(-1)],
  shieldR: [96, 112, halfShield(1)],
  clang: [280, 112, word('CLANG!', '#ffffff', '#8fe0ff', 5)],
  nah: [208, 112, word('NAH!', '#ffffff', '#ffd935', 9)],
  bonce: [280, 112, word('BONCE!', '#fff3b0', '#ff9a2e', 3)],
  headsup: [368, 112, word('HEADS UP!', '#fff3b0', '#ff9a2e', 8)],
  ping: [240, 112, word('PING!', '#ffffff', '#ffd935', 2)],
  gap: [448, 100, word('MIND THE GAP!', '#ffffff', '#ff5a4a', 7)],
  bong: [240, 112, word('BONG!', '#fff3b0', '#e8b53a', 12)],
  duck: [240, 112, word('DUCK!', '#ffffff', '#ff5a4a', 4)],
  peak: [248, 112, word('PEAK!', '#ffffff', '#ffd935', 6)],
};

const stainList = {
  splatA: [256, 256, splat(2, 9)],
  splatB: [256, 256, splat(19, 7)],
  splatC: [256, 256, splat(33, 11)],
  puddle: [256, 256, puddle(7)],
  skidA: [256, 128, skid(3)],
  skidB: [256, 128, skid(14)],
  spotsA: [128, 128, spots(5)],
  spotsB: [128, 128, spots(16)],
  papersA: [192, 192, papers(4)],
  papersB: [192, 192, papers(21)],
  bulletA: [96, 96, bullet(6)],
  bulletB: [96, 96, bullet(17)],
  gouge: [192, 40, gouge],
  scorch: [256, 256, scorch],
  dropping: [128, 128, dropping(8)],
};

/** Shelf packing, tallest first, each picture on the first shelf with room. Returns {name: index} and the rectangles. */
function layOut(list) {
  const index = {};
  const cells = [];
  const shelves = [];
  let bottom = 0;
  for (const [name, [w, h, paint, isDepth]] of Object.entries(list).sort((a, b) => b[1][1] - a[1][1])) {
    let shelf = shelves.find((s) => s.x + w + GAP * 2 <= SIZE && h <= s.h);
    if (!shelf) {
      shelf = { x: 0, y: bottom, h };
      bottom += h + GAP * 2;
      shelves.push(shelf);
    }
    index[name] = cells.length;
    cells.push({ name, x: shelf.x + GAP, y: shelf.y + GAP, w, h, paint, isDepth: !!isDepth });
    shelf.x += w + GAP * 2;
  }
  if (bottom > SIZE) throw new Error(`The effects sheet is too tall: ${bottom}`);
  return { index, cells };
}

const sprites = layOut(spriteList);
const stains = layOut(stainList);

/** Picture numbers by name. */
export const SPRITE = sprites.index;
export const STAIN = stains.index;
/** Width over height of every picture. */
export const SPRITE_SHAPE = sprites.cells.map((c) => c.w / c.h);
export const STAIN_SHAPE = stains.cells.map((c) => c.w / c.h);
export const IS_DEPTH = sprites.cells.map((c) => c.isDepth);

/** Corners of every picture as [u0, v0, u1, v1], ready for a uniform array. */
const corners = (cells) => {
  const out = new Float32Array(cells.length * 4);
  cells.forEach((c, i) => out.set([c.x / SIZE, 1 - (c.y + c.h) / SIZE, (c.x + c.w) / SIZE, 1 - c.y / SIZE], i * 4));
  return out;
};
export const SPRITE_UV = corners(sprites.cells);
export const STAIN_UV = corners(stains.cells);

/** Draws a whole sheet at `k` times full size. */
function paintSheet(cells, k, background) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(SIZE * k);
  const c = canvas.getContext('2d');
  if (background) {
    c.fillStyle = background;
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  for (const cell of cells) {
    if (cell.isDepth) {
      // Black all round, or the gap would be read as solid.
      c.fillStyle = '#000';
      c.fillRect((cell.x - GAP) * k, (cell.y - GAP) * k, (cell.w + GAP * 2) * k, (cell.h + GAP * 2) * k);
      cell.paint(c, cell.w, cell.h, cell.x, cell.y, k);
      continue;
    }
    c.save();
    c.scale(k, k);
    c.translate(cell.x, cell.y);
    c.beginPath();
    c.rect(-1, -1, cell.w + 2, cell.h + 2);
    c.clip();
    cell.paint(c, cell.w, cell.h);
    c.restore();
  }
  return canvas;
}

export const paintSprites = (k) => paintSheet(sprites.cells, k, null);
export const paintStains = (k) => paintSheet(stains.cells, k, tone(0.2, 0));
