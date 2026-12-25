// Where the kebab shop's lamps are, and how much of their light reaches a surface. The game has one real
// light (the "sun"); the cold tubes, the hot grills and the neon in this room are baked into the colours
// from this list instead, which costs nothing while playing.

export const ROOM = { x: 8, z: 6, top: 3.6 };

/** Strip lights under the ceiling, [x, z] of the middle, lying along x. The last one is on its way out. */
export const TUBES = [[-4.6, -1.6], [0, -1.6], [4.6, -1.6], [-4.6, 2.5], [0, 2.5], [4.6, 2.5]];
export const TUBE = { y: 3.46, length: 1.6 };
/** The two spits, in the middle of their glowing grills: x along the north wall. */
export const SPITS = [-1.05, 0.55];

const COLD = [0.86, 0.97, 1];
const GRILL = [1, 0.46, 0.16];
const PINK = [1, 0.28, 0.6];
const BLUE = [0.35, 0.6, 1];

const SOURCES = [
  ...TUBES.map(([x, z], i) => ({ p: [x, 3.1, z], c: COLD, k: i === 5 ? 0.34 : 0.72, reach: 2.4 })),
  ...[-2.7, 0, 2.7].map((x) => ({ p: [x, 2.7, -5.4], c: [1, 0.92, 0.72], k: 0.55, reach: 1.2 })), // the menu
  ...SPITS.map((x) => ({ p: [x, 1.6, -5.75], c: GRILL, k: 1.3, reach: 1 })),
  { p: [6.4, 1.3, -5.6], c: [0.7, 0.92, 1], k: 0.8, reach: 1.1 }, // the drinks fridge
  { p: [4.4, 2.2, 5.5], c: PINK, k: 0.6, reach: 1.3 }, // ORGAN DONER
  { p: [-2.3, 2.2, 5.5], c: [0.3, 1, 0.75], k: 0.45, reach: 1 }, // OPEN
  { p: [-7.4, 1.5, 5], c: PINK, k: 0.5, reach: 0.8 }, // the grabber
  { p: [-5.4, 1.7, 5.7], c: BLUE, k: 0.4, reach: 1.2 },
  { p: [7.5, 1.4, 0.2], c: [0.4, 0.8, 1], k: 0.6, reach: 0.8 }, // the cash machine
  { p: [-7.6, 2.8, -2.7], c: [0.45, 0.4, 1], k: 0.7, reach: 0.8 }, // the fly zapper
];

const AMBIENT = [0.72, 0.72, 0.76];

/** Gloom gathers where two surfaces meet: `d` is the distance to the other one, `n` how much we face it. */
const corner = (d, n) => 1 - (0.36 * (1 - Math.abs(n))) / (1 + (Math.max(d, 0) * Math.max(d, 0)) / 0.09);

/** The multiplier for a surface at (x, y, z) with normal (nx, ny, nz). */
export function lamplight(x, y, z, nx, ny, nz, out) {
  const shade = corner(ROOM.x - Math.abs(x), nx) * corner(ROOM.z - Math.abs(z), nz) * corner(y, ny) * corner(ROOM.top - y, ny);
  let r = AMBIENT[0];
  let g = AMBIENT[1];
  let b = AMBIENT[2];
  for (const s of SOURCES) {
    const dx = s.p[0] - x;
    const dy = s.p[1] - y;
    const dz = s.p[2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const fall = 1 / (1 + d2 / (s.reach * s.reach));
    if (fall < 0.03) continue;
    const facing = (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + 1e-6);
    const k = s.k * fall * fall * (0.45 + 0.55 * Math.max(0, facing));
    r += s.c[0] * k;
    g += s.c[1] * k;
    b += s.c[2] * k;
  }
  out[0] = Math.min(1.45, r * shade);
  out[1] = Math.min(1.35, g * shade);
  out[2] = Math.min(1.35, b * shade);
  return out;
}
