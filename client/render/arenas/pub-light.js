// Where the pub's lamps are, and how much of their light reaches a surface. The game has one real light
// (the "sun"); every pool of amber in this room is baked into the colours from this list instead, which
// costs nothing while playing.

export const ROOM = { x: 8, z: 6, top: 3.6 };

/** Opal globes hanging in the room. They stay above 2.6 m so that they never hide a fight. */
export const PENDANTS = [[-4.7, 0.2], [0, 0.5], [4.7, 0.2], [-5.6, 4], [5.6, 4]];
/** Green enamel shades over the staff side of the bar. */
export const BAR_LAMPS = [[-2.3, -5.05], [0, -5.05], [2.3, -5.05]];
/** Brass wall lamps: [x, z] on the wall itself. */
export const SCONCES = [
  [-8, -1.62], [-8, 1.62], [8, -1.42], [8, 1.82], [-1.5, 6], [1.5, 6], [-3.86, -6], [3.86, -6],
];
export const SCONCE_Y = 2.02;

const AMBER = [1, 0.74, 0.4];
const FIRE = [1, 0.5, 0.18];
const BLUE = [0.35, 0.6, 1];
const inward = (v, wall, by) => (Math.abs(v) >= wall ? v - Math.sign(v) * by : v);

const SOURCES = [
  ...PENDANTS.map(([x, z]) => ({ p: [x, 2.75, z], c: AMBER, k: 0.72, reach: 2.1 })),
  ...BAR_LAMPS.map(([x, z]) => ({ p: [x, 2.94, z], c: AMBER, k: 0.66, reach: 1.3 })),
  ...SCONCES.map(([x, z]) => ({ p: [inward(x, ROOM.x, 0.3), SCONCE_Y + 0.1, inward(z, ROOM.z, 0.3)], c: AMBER, k: 0.95, reach: 0.85 })),
  ...[-2.3, 0, 2.3].map((x) => ({ p: [x, 2.2, -5.85], c: AMBER, k: 0.7, reach: 0.9 })), // under the canopy of the back bar
  { p: [-7.6, 0.5, 0], c: FIRE, k: 1.5, reach: 1.25 },
  { p: [-7.5, 1.3, 5], c: [1, 0.35, 0.6], k: 0.5, reach: 0.8 }, // the fruit machine
  { p: [-5.6, 2.2, 5.6], c: BLUE, k: 0.34, reach: 1.1 },
  { p: [5.6, 2.2, 5.6], c: BLUE, k: 0.34, reach: 1.1 },
  { p: [-7.6, 2.1, -4.25], c: BLUE, k: 0.34, reach: 0.9 },
  { p: [7.6, 2.1, -4.25], c: BLUE, k: 0.34, reach: 0.9 },
];

const AMBIENT = [0.6, 0.55, 0.56];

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
  out[0] = Math.min(1.5, r * shade);
  out[1] = Math.min(1.35, g * shade);
  out[2] = Math.min(1.25, b * shade);
  return out;
}
