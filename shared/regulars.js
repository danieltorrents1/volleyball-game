// The regulars of the Cage: eight people who are at its fence most evenings, so that whoever plays alone has a ladder to climb. Each
// has a weapon and a way of fighting of their own, and an opinion on whom it is worth fighting. Who is there when is a timetable, not luck.
import { LEVELS } from './bots.js';
import { HATS } from './constants.js';

const regular = (name, look, skin, color, weapon, kit, rank, word, wants, manner) => ({ name, look, hat: HATS.findIndex((h) => h.key === look), skin, color, weapon, kit, rank, word, wants, manner });

/**
 * rank: 0 to 3, a level of LEVELS in bots.js; manner: what of it is different with them. word: what the town thinks of them, see word.js; the ladder goes by
 * it. wants: they only fight somebody with a word like that. kit: see gear.js.
 */
export const REGULARS = [
  // Always a step back, and always sorry.
  regular('Sorry Simon', 'cap', 0, 8, 'umbrella', [0, 0, 0, 0], 0, 780, 0, { away: 0.45, block: 0.12, dodge: 0.03, kick: 0, butt: 0, pause: [1.3, 2.4] }),
  // Great big swings that one can see coming from Bridge End.
  regular('Late Lola', 'hoops', 4, 6, 'bat', [0, 0, 0, 1], 0, 860, 0, { heavy: 0.8, away: 0.04, block: 0.34, dodge: 0.1, side: 0.4, slip: 0.12, pause: [0.9, 1.6] }),
  // Never stops, until there is no breath left.
  regular('Quick Nish', 'kurta', 3, 5, 'knife', [0, 0, 0, 0], 1, 950, 0, { heavy: 0.02, chain: 0.7, rush: 0.4, block: 0.22, dodge: 0.24, stamina: 6, pause: [0.15, 0.55] }),
  // Forty years of it, and most of them with the forehead.
  regular('Old Frank', 'gaffer', 1, 3, 'machete', [0, 0, 1, 1], 1, 1030, 0, { butt: 0.95, kick: 0.4, parry: 0.2, side: 0.6, slip: 0.08, pause: [0.4, 1] }),
  // Feet and head are never where they were.
  regular('Ifrah', 'hijab', 5, 7, 'fists', [0, 2, 2, 1], 2, 1130, 0, { weave: 0.65, dodge: 0.42, block: 0.18, chain: 0.6, pause: [0.15, 0.6] }),
  // Nothing gets past him. Then it is his turn.
  regular('Gurpreet', 'turban', 2, 1, 'umbrella', [0, 2, 1, 1], 2, 1220, 0, { parry: 0.55, block: 0.3, dodge: 0.08, counter: 0.06, side: 0.9, slip: 0.035, rush: 0.05, feint: 0.05, pause: [0.4, 1] }),
  // Shows one thing and does another.
  regular('Flat Nine', 'bally', 3, 4, 'sword', [1, 2, 0, 1], 3, 1350, 1050, { feint: 0.5, heavy: 0.4, weave: 0.6 }),
  // Does nothing special. Does everything right.
  regular('Mr Okafor', 'parka', 5, 9, 'pike', [1, 2, 1, 2], 3, 1480, 1200, { react: 0.16, slip: 0.02, side: 0.97 }),
];

/** What makes a regular fight the way they do: a level for a Bot. */
export const mannerOf = (n) => ({ ...LEVELS[REGULARS[n].rank], ...REGULARS[n].manner });

/** So many seconds the same three are there. In every set there is somebody for a beginner, and nobody has to wait long for anybody. */
export const SHIFT = 240;
const SHIFTS = [[0, 2, 4], [1, 3, 6], [0, 3, 5], [1, 4, 7], [0, 2, 5], [1, 2, 6], [0, 3, 4], [1, 5, 7]];

/** Who stands at the fence at second t: numbers in REGULARS. holds: the regular who holds the Cage, or -1; they are always about. */
export function onShift(t, holds) {
  const three = [...SHIFTS[Math.floor(t / SHIFT) % SHIFTS.length]];
  if (holds >= 0 && !three.includes(holds)) three[2] = holds;
  return three;
}

/** Where they lean on the fence, outside, beside the northern gate: [x, y, z], all of them looking south into the Cage. */
export const FENCE = [[-28.3, 0, 9.95], [-29.9, 0, 9.95], [-31.5, 0, 9.95]];
