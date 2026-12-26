// Camlock, whoever lives there: passers-by, keepers and onlookers (client/street/crowd.js). Being a part of the town like any other, they are there wherever
// the town is drawn, in the game, on every bench and in every picture.
import { Crowd } from '../../street/crowd.js';
import { Ground } from '../../../shared/maps.js';

export const draws = () => false;
export const lamps = () => [];

export function build(town) {
  const crowd = new Crowd(town.kit, { quality: town.quality, ground: new Ground(town.map), lamps: town.lamps });
  town.group.add(crowd.group); // not only over the street: the fox goes home with its person
  return {
    crowd,
    ready: crowd.ready,
    update: (t, dt, view) => crowd.update(view),
    tell: (state) => crowd.tell(state),
    event: (e) => crowd.event(e),
    see: (p, camera) => crowd.see(camera),
  };
}
