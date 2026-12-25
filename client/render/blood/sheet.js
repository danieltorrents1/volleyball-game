// The shapes that marks have: drops, tails, fine spray, pools, runs, smears, footprints, holes and scorches. Worked out
// in code once at the start, so there is nothing to download, and small enough to become Decals on Roblox.
//
// Two numbers per pixel. For liquids r is a distance: 0.5 on the outline, 1 in the middle, 0 well outside, so that a mark
// can grow out of its middle without being stretched and stays sharp close up; g says how thick it lies there.
// For dry marks (holes, scratches, soot) r is how much they cover and g how light they are.

export const SIZE = 1024;
const GAP = 4;
const TAU = Math.PI * 2;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(0, 1, x - i);
  const v = smooth(0, 1, y - j);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + hash(i + 1, j + 1)) * u * v;
}
const cloud = (x, y) => noise(x, y) * 0.58 + noise(x * 2.3 + 7, y * 2.3) * 0.28 + noise(x * 5.1, y * 5.1 + 3) * 0.14;

/** A handful of numbers that is the same every time. */
function dice(seed) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Every recipe gets a function `ink(x, y, r, g)` that keeps the larger r of what is there, and works in pixels.

/** One bead of liquid, `long` times as long as wide along direction a, its tail thinner than its head. */
function bead(ink, x, y, r, a = 0, long = 1, thick = 0.7) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const reach = r * (long + 1) + 2;
  for (let j = Math.floor(y - reach); j <= y + reach; j++) {
    for (let i = Math.floor(x - reach); i <= x + reach; i++) {
      const dx = i - x;
      const dy = j - y;
      let u = dx * c + dy * s;
      const v = -dx * s + dy * c;
      // Behind the head the outline draws out to a point.
      let wide = 1;
      if (u < 0) {
        const t = Math.min(1, -u / (r * long));
        wide = Math.max(0.06, (1 - t) ** 0.8);
        u = -u > r * long ? -u - r * long : 0;
        if (long <= 1.01) {
          u = dx * c + dy * s;
          wide = 1;
        }
      }
      const d = Math.sqrt(u * u + (v / wide) ** 2) / r;
      if (d < 2) ink(i, j, 1 - d * 0.5, thick);
    }
  }
}

/** A drop that fell from above: nearly round, a scalloped edge, a few short spines, tiny ones thrown out round it. */
const drop = (seed, spines) => (w, h, ink) => {
  const rnd = dice(seed);
  const m = w / 2;
  const R = w * 0.27;
  const at = Array.from({ length: spines }, (_, i) => [((i + rnd() * 0.8) / spines) * TAU, 0.05 + rnd() * 0.2, 0.05 + rnd() * 0.06]);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const dx = i - m;
      const dy = j - m;
      const a = Math.atan2(dy, dx);
      let edge = 1 + (noise(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2) - 0.5) * 0.16;
      for (const [b, tall, wide] of at) {
        let e = Math.abs(a - b);
        e = Math.min(e, TAU - e);
        edge += tall * Math.exp(-((e / wide) ** 2));
      }
      const d = Math.hypot(dx, dy) / (R * edge);
      if (d < 2) ink(i, j, 1 - d * 0.5, 0.55 + 0.45 * smooth(0.45, 0.95, d));
    }
  }
  for (let i = 0; i < 9 + spines; i++) {
    const a = rnd() * TAU;
    const d = R * (1.25 + rnd() * 0.5);
    bead(ink, m + Math.cos(a) * d, m + Math.sin(a) * d, w * (0.008 + rnd() * rnd() * 0.022), a, 1 + rnd() * 1.4, 0.4);
  }
};

/** A drop that came in at an angle: it slid towards +x, long behind, and threw a finger and a few beads ahead. */
const tail = (seed, long) => (w, h, ink) => {
  const rnd = dice(seed);
  const m = h / 2;
  const r = h * 0.21;
  const x = w * 0.62;
  bead(ink, x, m, r, 0, long, 0.8);
  bead(ink, x + r * 1.25, m + r * (rnd() - 0.5) * 0.3, r * 0.34, Math.PI, 3, 0.7);
  for (let i = 0; i < 9; i++) {
    const a = (rnd() - 0.5) * 0.8;
    const d = r * (1.7 + rnd() * 2.6);
    bead(ink, x + Math.cos(a) * d, m + Math.sin(a) * d, h * (0.015 + rnd() * 0.035), a, 1 + rnd() * 3, 0.45);
  }
  for (let i = 0; i < 4; i++) bead(ink, x - r * rnd() * long, m + (rnd() - 0.5) * r * 3.4, h * (0.012 + rnd() * 0.02), 0, 1 + rnd() * 2, 0.4);
};

/** What a burst leaves: hundreds of little drops, big ones rare, denser in the middle, all flying outwards along +x. */
const spray = (seed, count, lean) => (w, h, ink) => {
  const rnd = dice(seed);
  for (let i = 0; i < count; i++) {
    const a = rnd() * TAU;
    const d = rnd() ** 0.75 * 0.43;
    const x = 0.5 + Math.cos(a) * d;
    const y = 0.5 + Math.sin(a) * d * (0.55 + 0.45 * (1 - lean));
    const big = rnd() ** 7;
    const r = w * (0.0035 + 0.021 * big) * (1 - d * 0.7);
    const away = Math.atan2(y - 0.5, x - 0.5 + lean * 0.55);
    bead(ink, x * w, y * h, r, away + (rnd() - 0.5) * 0.3, 1 + lean * 3.5 * rnd() + d * 2, 0.35 + big * 0.4);
  }
};

/** A pool: a smooth body with lobes, no spikes. Growing it follows its own little valleys. */
const pool = (seed) => (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i / w) * 2 - 1;
      const y = (j / h) * 2 - 1;
      const d = Math.hypot(x, y);
      const lumps = (cloud(x * 1.7 + seed, y * 1.7) - 0.5) * 0.62 + (noise(x * 6 + seed, y * 6) - 0.5) * 0.045;
      const r = 1 - (d * 0.68 + lumps * Math.min(1, d * 2.4)) - smooth(0.86, 1, d) * 0.6;
      ink(i, j, Math.min(1, Math.max(0, r)), 1);
    }
  }
};

/** Runs down a wall: +x is down. A few threads that start together and end in beads at different lengths. */
const runs = (seed, threads) => (w, h, ink) => {
  const rnd = dice(seed);
  for (let k = 0; k < threads; k++) {
    let y = h * (0.5 + ((k + 0.5) / threads - 0.5) * 0.62 + (rnd() - 0.5) * 0.08);
    const end = w * (0.35 + rnd() * 0.58);
    const r = h * (0.012 + rnd() * 0.02);
    for (let x = w * (0.04 + rnd() * 0.06); x < end; x += 1.5) {
      y += (noise(x * 0.06, k * 7 + seed) - 0.5) * 0.7;
      bead(ink, x, y, r * (0.8 + 0.4 * noise(x * 0.1, k)), 0, 1, 0.45);
    }
    bead(ink, end, y, r * 1.9, 0, 2, 1);
  }
};

/** Something wet dragged along +x: streaks that run dry one after the other. */
const smear = (seed) => (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    const v = (j / h) * 2 - 1;
    const hair = noise(j * 0.11 + seed, 2) * 0.6 + noise(j * 0.37 + seed, 5) * 0.4;
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const wide = 0.8 - 0.22 * u + 0.12 * (noise(u * 5 + seed, 9) - 0.5);
      const side = 1 - Math.abs(v) / wide;
      const dry = hair + 0.45 - u * (1.05 + 0.3 * noise(u * 9, j * 0.2 + seed));
      const grain = (noise(i * 0.12, j * 0.55 + seed) - 0.5) * 0.35;
      const r = 0.5 + Math.min(side * 1.4, (dry + grain) * 0.9, (u - 0.02 - 0.09 * v * v - 0.05 * noise(v * 4 + seed, 3)) * 5, (1 - u) * 2);
      ink(i, j, Math.min(1, Math.max(0, r)), 0.12 + 0.4 * Math.max(0, dry));
    }
  }
};

/** The sole of a trainer, toes towards +x: bars across, a gap under the arch. */
const print = (seed) => (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i / w) * 2 - 1;
      const v = (j / h) * 2 - 1;
      const half = u > 0.1 ? 0.72 - Math.max(0, u - 0.45) * 0.55 : 0.52 + Math.min(0, u + 0.55) * -0.1;
      const ends = 0.93 - Math.abs(v) ** 2 * 0.16;
      let body = Math.min((half - Math.abs(v - 0.06 * u)) * 1.6, (ends - Math.abs(u)) * 3);
      body = Math.min(body, Math.abs(u + 0.12) * 5 - 0.55);
      const bars = Math.sin(u * 34 + Math.abs(v) * 2.4) * 0.5 + 0.2;
      const worn = (cloud(u * 4 + seed, v * 4) - 0.42) * 1.6;
      ink(i, j, Math.min(1, Math.max(0, 0.5 + Math.min(body, bars * 0.5, worn))), 0.25);
    }
  }
};

/** A film on the flat of a blade: beads and streaks that run along it towards the tip (+x). */
const film = (seed) => (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const v = j / h;
      const k = cloud(u * 7 + seed, v * 2.4) * 0.7 + noise(u * 30, v * 9 + seed) * 0.3;
      const ends = Math.min(smooth(0, 0.35, u), smooth(1, 0.9, u), smooth(0, 0.12, v), smooth(1, 0.88, v));
      ink(i, j, Math.min(1, Math.max(0, 0.5 + (k - 0.47) * 1.5 - (1 - ends) * 0.8)), 0.3 + 0.5 * smooth(0.5, 0.8, k));
    }
  }
};

// Dry marks ---------------------------------------------------------------------------------------

const bullet = (seed) => (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i / w) * 2 - 1;
      const y = (j / h) * 2 - 1;
      const a = Math.atan2(y, x);
      const d = Math.hypot(x, y);
      const chip = 0.5 + 0.36 * noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2);
      const hole = smooth(0.24, 0.17, d);
      const crater = smooth(chip, chip - 0.1, d);
      const dust = smooth(1, 0.3, d) * 0.35 * cloud(x * 4 + seed, y * 4);
      const tone = 0.34 + 0.4 * cloud(x * 5, y * 5 + seed) + 0.2 * (x + y) * crater;
      ink(i, j, Math.max(hole, crater, dust), Math.max(0, (crater > 0.5 ? tone : 0.75) * (1 - hole)));
    }
  }
};
const gouge = (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const v = (j / h) * 2 - 1 + (noise(u * 6, 3) - 0.5) * 0.3;
      const wide = 0.02 + 0.5 * Math.sin(u * Math.PI) ** 0.6 * (0.6 + 0.6 * noise(u * 14, 1));
      ink(i, j, smooth(wide, wide * 0.55, Math.abs(v)) * smooth(0, 0.08, u) * smooth(1, 0.92, u) * 0.95, v < 0 ? 0.12 : 0.62);
    }
  }
};
const scorch = (w, h, ink) => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i / w) * 2 - 1;
      const y = (j / h) * 2 - 1;
      const d = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const rays = 0.72 + 0.28 * noise(Math.cos(a) * 7 + 5, Math.sin(a) * 7) + 0.12 * cloud(x * 6, y * 6);
      ink(i, j, smooth(rays, 0.1, d) * 0.88, 0.05 + 0.16 * smooth(0.2, 0.7, d));
    }
  }
};

/** name: [width, height, recipe, liquid]. Pictures of one row must have the same height. */
const LIST = {
  poolA: [256, 256, pool(3), 1], poolB: [256, 256, pool(17), 1], sprayA: [256, 256, spray(4, 150, 0.2), 1], sprayB: [240, 256, spray(9, 120, 1), 1],
  scorch: [192, 192, scorch, 0], dropA: [128, 128, drop(2, 7), 1], dropB: [128, 128, drop(5, 11), 1], dropC: [128, 128, drop(8, 4), 1], dropD: [128, 128, drop(13, 15), 1],
  smearA: [256, 128, smear(3), 1], smearB: [256, 128, smear(11), 1], print: [256, 96, print(5), 1], runA: [256, 128, runs(3, 4), 1], runB: [256, 128, runs(8, 2), 1],
  tailA: [256, 96, tail(3, 4.2), 1], tailB: [256, 96, tail(7, 6), 1], tailC: [256, 96, tail(12, 2.6), 1],
  film: [512, 64, film(6), 1], gouge: [192, 40, gouge, 0], bulletA: [96, 96, bullet(6), 0], bulletB: [96, 96, bullet(17), 0],
};
/** Names other effects use. */
const ALSO = { puddle: 'poolB', dropping: 'dropB' };

export const PIC = {};
export const CELLS = [];
{
  let x = 0;
  let y = 0;
  let row = 0;
  for (const [name, [w, h, , wet]] of Object.entries(LIST).sort((a, b) => b[1][1] - a[1][1])) {
    if (x + w + GAP * 2 > SIZE) {
      x = 0;
      y += row;
      row = 0;
    }
    PIC[name] = CELLS.length;
    CELLS.push({ name, x: x + GAP, y: y + GAP, w, h, wet });
    x += w + GAP * 2;
    row = Math.max(row, h + GAP * 2);
  }
  if (y + row > SIZE) throw new Error(`The sheet of marks is too tall: ${y + row}`);
  for (const name in ALSO) PIC[name] = PIC[ALSO[name]];
}

/** Two bytes per pixel, SIZE x SIZE. */
export function paintSheet() {
  const out = new Uint8Array(SIZE * SIZE * 2);
  for (const c of CELLS) {
    LIST[c.name][2](c.w, c.h, (i, j, r, g) => {
      if (i < 0 || j < 0 || i >= c.w || j >= c.h) return;
      const at = ((c.y + j) * SIZE + c.x + i) * 2;
      const v = Math.max(0, Math.min(255, r * 255));
      if (v <= out[at]) return;
      out[at] = v;
      out[at + 1] = Math.max(0, Math.min(255, g * 255));
    });
  }
  return out;
}
