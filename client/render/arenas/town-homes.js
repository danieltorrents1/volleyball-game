// The Flats, the Cage and Boarded Row: where the people of Camlock live, or are said to. What the parts are: town.js.
import { endLamps } from './town-homes-ends.js';
import { finish } from './town-homes-far.js';
import { buildFlats, flatLamps } from './town-homes-flats.js';
import { homesAtlas } from './town-homes-paint.js';
import { buildRow, rowFronts, rowLamps } from './town-homes-row.js';
import { hide } from './town-homes-sight.js';
import { lane, yard, yardLamps } from './town-homes-yard.js';
import { leafMesh } from './trees.js';

const KEYS = ['home', 'bando', 'blockA', 'blockB'];
const TAGS = ['fence', 'mast', 'steps', 'lockups', 'planter', 'seat', 'bins', 'skip'];
export const draws = (box) => (box.tag === 'house' ? KEYS.includes(box.key) : TAGS.includes(box.tag));
export const lamps = () => [...rowLamps(), ...flatLamps(), ...yardLamps(), ...endLamps()];

export const pieces = (town) => rowFronts(town, homesAtlas(town));

export function build(town) {
  const atlas = homesAtlas(town);
  const row = buildRow(town, atlas, lane);
  buildFlats(town, atlas, yard);
  const crowns = leafMesh(town.kit, finish(town, atlas), town.lamps.at);
  crowns.castShadow = false;
  town.add(crowns);
  hide(town);
  return {
    tell(state) {
      if (state.houses) row.tell(state.houses);
    },
  };
}
