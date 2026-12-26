// Camlock, NW12, an hour after the rain: the open district of the streets. This file only puts the parts together. What
// stands where, and everything one can bump into, is in shared/town.js; what it looks like is in the parts below.
//
// A part is a module with
//   draws(box)   does it draw this box of the map? Whatever nobody draws appears as a plain block
//   lamps()      the light it brings along, for everybody's walls: [{ p, c, k, reach }], see Lamplight
//   build(town)  adds its pieces (see Town in town-frame.js) and returns { update(t, dt, view), event(e, view), tell(state),
//                see(p, camera), ready: a promise }, each of them only if there is something to do
//   pieces(town) what can take the place of something else, each by itself: [{ name, f, light, fill }], f as from town.flat. The page has no use for
//                it: tools/roblox/town.mjs packs them one by one, and builds the town with `apart`, which leaves these places empty
import { LAMPS } from '../../../shared/town.js';
import { City } from './city.js';
import { LEVEL } from './estate-light.js';
import * as cage from './town-cage.js';
import { Town } from './town-frame.js';
import * as crowd from './town-crowd.js';
import * as ground from './town-ground.js';
import * as high from './town-high.js';
import { SHINES, lampState } from './town-high-street.js';
import * as homes from './town-homes.js';
import * as market from './town-market.js';
import * as rail from './town-rail.js';
import * as room from './town-room.js';
import * as statue from './town-statue.js';
import * as walls from './town-walls.js';
import * as water from './town-water.js';
import * as wharf from './town-wharf.js';

const PARTS = [ground, high, rail, water, market, wharf, homes, room, walls, statue, cage, crowd];
const SODIUM = [1, 0.62, 0.24];

export function build(kit, map, { quality = 'high', apart = false } = {}) {
  const town = new Town(kit, map, quality);
  town.apart = apart;
  LAMPS.forEach(([x, z], i) => {
    const shines = SHINES[lampState(i)]; // on the safe streets all of them burn, on the road some are tired and some are dead
    if (!shines) return;
    town.lamps.add({ p: [x, 4.7, z], c: SODIUM, k: shines.k, reach: 3 });
    town.halo([x, 4.85, z], shines.halo[1], shines.halo[0]);
  });
  for (const part of PARTS) for (const lamp of part.lamps()) town.lamps.add(lamp);
  const live = PARTS.map((part) => part.build(town) || {});
  town.rest(map.boxes.filter((b) => !PARTS.some((part) => part.draws(b))));

  // Beyond the last houses London goes on, up to the towers in the haze.
  const city = new City(1212);
  const [inner, outer] = quality === 'low' ? [24, 24] : [34, 40]; // fewer blocks are wider ones: no gaps
  city.ring(82, inner, 4, 9, ['terrace', 'london', 'slabs']).ring(112, outer, 6, 24, ['slabs', 'offices', 'slabs', 'terrace']);
  // The High Street does not stop at the roadworks: more of it on both sides, and something across its end.
  for (const s of [-1, 1]) {
    for (const [x, from, w, floors, kind] of [[-1, 43, 13, 3, 'terrace'], [-1, 56.4, 11, 4, 'london'], [-1, 67.8, 15, 3, 'terrace'], [1, 43, 10, 4, 'london'], [1, 53.4, 16, 3, 'terrace'], [1, 69.8, 13, 4, 'terrace']]) city.block(x * 11, s * (from + w / 2), w, 10, floors, kind, { yaw: (-x * Math.PI) / 2, roof: false });
    city.block(s * 4, s * 89, 34, 8, 5, 'slabs');
  }
  for (const [x, z, h, turn] of [[-70, -78, 36, 0.4], [76, 60, 40, 2.4]]) for (const p of city.crane(x, z, h, turn)) town.halo(p, 1.4, 'crane');
  town.above.add(city.mesh(kit), kit.sky({ top: '#0c1424', horizon: '#5a4a48', bottom: '#1a1a1c', bend: 0.4, clouds: 0.62, under: '#4a3c36', over: '#141b28', last: ['#a8643c', -2.2] }));
  town.finish();

  const updates = live.filter((l) => l.update);
  const events = live.filter((l) => l.event);
  const told = live.filter((l) => l.tell);
  const eyes = live.filter((l) => l.see);
  const level = town.glow.uniforms.level.value;
  return {
    group: town.group,
    light: {
      sun: { color: '#ffd2a0', power: 2.4, from: [4, 9, 5] },
      sky: { top: '#7f93b4', ground: '#4a4038', power: 1.1 },
      fog: { color: '#2e2b30', near: 20, far: 135 },
      background: '#1a1a1c',
      exposure: 1.9,
      shadowSpan: 9,
    },
    /** The people whom nobody plays, for the benches. */
    crowd: live.map((l) => l.crowd).find(Boolean),
    /** Resolves when everybody who lives here is there. */
    ready: Promise.all(live.map((l) => l.ready)),
    /** Before every picture: where the camera is, and the camera itself. */
    see(p, camera) {
      town.see(p);
      if (camera) for (const l of eyes) l.see(p, camera);
    },
    update(t, dt, view) {
      const { time } = view;
      const s = (time * 0.37) % 1;
      level[LEVEL.flicker] = s > 0.86 && Math.sin(time * 41) > 0 ? 0.25 : 1;
      level[LEVEL.neon] = 0.92 + 0.08 * Math.sin(time * 13) * Math.sin(time * 3.1);
      level[LEVEL.crane] = 0.25 + 0.75 * Math.max(0, Math.sin(time * 1.9)) ** 0.5;
      level[LEVEL.telly] = 0.75 + 0.25 * Math.sin(time * 5.1) * Math.sin(time * 2.3);
      for (const l of updates) l.update(t, dt, view);
    },
    event(e, view) {
      for (const l of events) l.event(e, view);
    },
    /** See `pieces` at the head of this file. */
    pieces: () => PARTS.flatMap((part) => (part.pieces ? part.pieces(town) : [])),
    /** What has changed in the town: { houses, walls, sunk, statue, room }, each only if it has. See docs/STREETS.md. */
    tell(state) {
      for (const l of told) l.tell(state);
    },
  };
}
