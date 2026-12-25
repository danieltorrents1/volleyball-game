// The canal of Camlock: lock, boats, bridges and the water itself. What the parts are: town.js.
import { westEnd } from './town-homes-ends.js';
import { both } from './town-homes-far.js';
import { homesAtlas } from './town-homes-paint.js';
import { BOATS, boat, boatLamps, coot, makeTrolleys } from './town-water-boats.js';
import { GATES, banks, bridge, footbridge, gate, ladder, reeds, tunnel } from './town-water-lock.js';
import { makeWater } from './town-water-surface.js';

const TAGS = ['bed', 'tunnel', 'parapet', 'lockgate', 'beam', 'boat', 'cabin', 'footbridge', 'rail'];
export const draws = (box) => TAGS.includes(box.tag);

const WARM = [1, 0.74, 0.44];
export const lamps = () => [...boatLamps(), ...[-1, 1].map((s) => ({ p: [s * 51, 2.4, -3], c: WARM, k: 1.4, reach: 1.7 }))];

export function build(town) {
  const atlas = homesAtlas(town);
  both(town, atlas, 'canal west', (f, to) => {
    banks(f, -52, -6);
    GATES.forEach((x, i) => gate(f, x, i === 1));
    for (const south of [false, true]) ladder(f, south ? -26.4 : -21.6, south);
    bridge(f, -1);
    tunnel(f, -1);
    boat(f, BOATS[1], to);
    reeds(f, [[-51.2, -6.3, 1, 0.3], [-50.4, -6.6, 0.8, 1.2], [-34.4, 0.5, 0.8, 0.5], [-33.6, 0.3, 1, 1.4], [-8, -6.5, 0.9, 0.8], [-9, -6.6, 0.7, 0.2]]);
    westEnd(f);
  });

  both(town, atlas, 'canal east', (f, to) => {
    banks(f, 6, 52);
    for (const south of [false, true]) ladder(f, south ? 24 : 34, south);
    bridge(f, 1);
    tunnel(f, 1);
    boat(f, BOATS[0], to);
    footbridge(f);
    reeds(f, [[41.6, 0.4, 1, 0.3], [42.7, 0.1, 1.15, 1.2], [43.9, 0.5, 0.9, 0.6], [51.2, 0.3, 1, 0.9], [51, -6.4, 1, 0.1], [8, 0.4, 0.9, 0.7]]);
    coot(f, 42.2, -1.1);
  });
  for (const s of [-1, 1]) town.halo([s * 51.6, 2.65, -3], 1.4, 'door');

  const trolleys = makeTrolleys(town, atlas);
  // They lie on the bed of the canal: only from close by does one look steeply enough into the water to see them.
  town.add(trolleys.mesh);
  town.pieces.push(...trolleys.near(town.quality === 'low' ? 10 : 22));
  const water = makeWater(town);
  town.add(water.mesh);
  return {
    update: (t, dt, view) => water.update(view.time, view),
    tell(state) {
      if (state.sunk) trolleys.show(state.sunk);
    },
  };
}
