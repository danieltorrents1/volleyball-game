// How long a heavy blow takes from the moment it is let go until it lands, so that its warning can be heard and
// seen to end exactly then. Shared by the sound and the effects.
import { WEAPON_LIST } from '../../shared/weapons.js';
import { CHARGE } from '../../shared/fighter.js';

const MIDDLE = 0.48; // share of the strike after which the blade reaches the middle of its arc

/** Seconds from `heave` to the blow landing, for weapon number w. */
export const landsIn = (w) => {
  const { windup = 0.12, strike = 0.15 } = WEAPON_LIST[w] || WEAPON_LIST[0];
  return windup + CHARGE.heave + strike * MIDDLE;
};
