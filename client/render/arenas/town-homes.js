// The Flats, the Cage and Boarded Row: where the people of Camlock live, or are said to. What the parts are: town.js.
import { buildFlats, flatLamps } from './town-homes-flats.js';
import { homesAtlas } from './town-homes-paint.js';
import { buildRow, rowLamps } from './town-homes-row.js';
import { buildYard, yardLamps } from './town-homes-yard.js';

const KEYS = ['home', 'bando', 'blockA', 'blockB'];
const TAGS = ['fence', 'mast', 'steps', 'lockups', 'planter', 'seat', 'bins', 'skip'];
export const draws = (box) => (box.tag === 'house' ? KEYS.includes(box.key) : TAGS.includes(box.tag));
export const lamps = () => [...rowLamps(), ...flatLamps(), ...yardLamps()];

export function build(town) {
  const atlas = homesAtlas(town);
  const row = buildRow(town, atlas);
  buildFlats(town, atlas);
  buildYard(town, atlas);
  return {
    tell(state) {
      if (state.houses) row.tell(state.houses);
    },
  };
}
