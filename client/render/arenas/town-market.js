// The Old Stables: the market of Camlock. What the parts are: town.js.
import { STALLS } from '../../../shared/town.js';
import { flock, vapour } from './town-homes-live.js';
import { homesAtlas } from './town-homes-paint.js';
import { MADE_OF } from './town-homes-tools.js';
import { STALL_TOP, goods, stall, stallLamp } from './town-market-stalls.js';
import { END_LAMPS, GATE_LAMPS, endWall, gate, plinth, strings } from './town-market-yard.js';

const TAGS = ['stall', 'post', 'gatepost', 'fox'];
export const draws = (box) => TAGS.includes(box.tag);

const place = (s, [x, y, z]) => (s.face ? [s.x - x, y, s.z - z] : [s.x + x, y, s.z + z]);
const top = (x, z) => [x, STALL_TOP + 0.06, z + (z > -18 ? 0.25 : -0.25)];
/** From where to where, and how far the wire sags: its lowest point stays above two and a half metres. */
const STRINGS = [
  [top(-20, -14.2), top(-20, -21.8), 0.42], [top(-25.5, -14.2), top(-25.5, -21.8), 0.42], [top(-38.5, -14.2), top(-38.5, -21.8), 0.42], [top(-44, -14.2), top(-44, -21.8), 0.42],
  [[-12.4, 4, -20.7], top(-20, -21.8), 0.4], [[-12.4, 4, -15.3], top(-20, -14.2), 0.4], [top(-25.5, -14.2), top(-32, -21.8), 0.4], [top(-32, -21.8), top(-38.5, -14.2), 0.4],
];
const WARM = [1, 0.76, 0.46];
export const lamps = () => [
  ...STALLS.map((s) => ({ p: place(s, stallLamp), c: WARM, k: 2.2, reach: 1.5 })),
  ...STRINGS.map(([a, b]) => ({ p: [(a[0] + b[0]) / 2, 2.8, (a[2] + b[2]) / 2], c: WARM, k: 1.1, reach: 2.3 })),
  ...GATE_LAMPS, ...END_LAMPS,
];

export function build(town) {
  const atlas = homesAtlas(town);
  const big = town.flat(atlas, MADE_OF);
  for (const s of STALLS) {
    big.group([s.x, 0, s.z], [0, s.face, 0], () => stall(big, s.what));
    town.halo(place(s, [0, 2.36, 0.15]), 2.3, 'door');
  }
  gate(big, town);
  plinth(big);
  endWall(big, town);
  strings(big, town, STRINGS);
  town.piece(big);

  // What lies on the stalls, in two pieces that are left out from afar.
  for (const east of [true, false]) {
    const f = town.flat(atlas, MADE_OF);
    for (const s of STALLS) if (s.x > -30 === east) f.group([s.x, 0, s.z], [0, s.face, 0], () => goods(f, s.what));
    town.piece(f, { far: 30 });
  }

  const chai = STALLS.find((s) => s.what === 'chai');
  const steam = vapour(town, atlas, [
    { p: place(chai, [0.72, 1.6, -0.06]), n: 5, size: 0.42, high: 1.1, speed: 0.24, tint: '#ffffff', drift: [0.3, 0.1] },
    { p: place(chai, [0.2, 1.12, 0.14]), n: 3, size: 0.24, high: 0.5, speed: 0.33, tint: '#ffffff', drift: [0.1, 0.05] },
  ]);
  town.add(steam.mesh, { far: 26 });
  const birds = flock(town, [
    [-12.1, 5.12, -19.2, 1.4], [-12.1, 5.12, -16.9, 1.9], [-20.6, 3.16, -21.55, 0.4], [-25, 3.16, -21.55, 2.8], [-38.1, 3.16, -14.45, 3], [-32.9, 1.1, -13.4, 0.8], [-31.1, 1.1, -14.7, 2.6],
    [-52 + 0.1, 3.32, -13.4, 1.2], [-52 + 0.1, 3.32, -14, 1.9], [-52 + 0.1, 3.32, -21.6, 1.5],
  ]);
  town.add(birds.mesh, { far: 40 });
  return {
    update(t, dt, { time }) {
      steam.update(time);
      birds.update(time, dt);
    },
    event(e) {
      if (e.k === 'sever') birds.scare();
    },
  };
}
