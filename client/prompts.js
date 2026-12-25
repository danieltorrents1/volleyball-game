// What the Grab key would do at this moment, in the order in which the fight decides it: see #hands in shared/fighter.js
// and reachable in shared/sim.js. The overlay marks the thing itself, the HUD writes it next to the key.
import { PART, clamp } from '../shared/constants.js';
import { WEAPON_LIST } from '../shared/weapons.js';

export const REACH = 1.35; // metres: the same as in shared/sim.js
const HANDS = [1 << PART.FORE_R, 1 << PART.FORE_L];
const LOW = 0.15; // how far down a thing has to lie before we bend for it, as a share of the whole way

const got = { act: null, w: 0, p: null, low: false };
function does(act, w = 0, p = null) {
  got.act = act;
  got.w = w;
  got.p = p;
  return got;
}

/** { act: 'spare', 'butt', 'take', 'stoop', 'aid', 'throw' or null, w: weapon, p: where it is }. The same object every time. */
export function grabDoes(me, view) {
  if (!me?.alive || me.floor) return does(null);
  if (me.mercy) return does('spare');
  if (me.w > 0 && me.face) return does('butt');
  if (HANDS.some((bit) => !(me.off & bit)) && !me.stoop) {
    let near = REACH;
    let act = null;
    let w = 0;
    let p = null;
    const [x, y, z] = [me.pos[6], me.pos[7], me.pos[8]];
    for (const i of view.items) {
      const d = Math.hypot(i.p[0] - x, i.p[2] - z);
      if (i.flying || i.fuse || d >= near || Math.abs(i.p[1] + 0.6 - y) >= 1.3) continue;
      near = d;
      [w, p] = [i.w, i.p];
      act = clamp((y - 0.12 - i.p[1]) / 0.7, 0, 1) < LOW ? 'take' : 'stoop';
    }
    for (const pad of view.pads) {
      const d = pad.w < 0 ? near : Math.hypot(pad.p[0] - x, pad.p[2] - z);
      if (d >= near || Math.abs(pad.p[1] + 0.6 - y) >= 1.3) continue;
      near = d;
      [act, w, p] = ['take', pad.w, pad.p];
    }
    if (act) return does(act, w, p);
  }
  if (me.face) return does('butt');
  if (me.sore) return does('aid');
  return does(me.w > 0 ? 'throw' : null);
}

export const weaponName = (w) => WEAPON_LIST[w]?.name || '';
