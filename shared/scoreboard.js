// What the board over the gates of the Cage says, how bright the floodlights are, and what Pat's traffic light shows: worked out once, as
// plain data, and drawn twice: by client/render/arenas/town-cage-live.js and on Roblox by SurfaceGuis, beams and spot lights. Whoever
// draws it knows no words and no conditions. The rules of the Cage are in cage.js.
import { KINDS } from './ring.js';

/** The colour of each kind of bout: friendly, serious, deadly. */
const TONES = ['blue', 'gold', 'red'];
/** From so many seconds before the end the clock is red. */
const LATE = 15;

const clockOf = (s) => `${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`;
const inARow = (n) => (n < 1 ? '' : n === 1 ? 'won one' : `${n} in a row`);

/** Who comes next, in one line, or ''. */
function nextOf(cage) {
  if (cage.list.length > 0) {
    const it = cage.list[0];
    return `Next: ${it.a} v ${it.b}, ${KINDS[it.kind]}`;
  }
  if (cage.open.length > 0) return `${cage.open[0].name} waits at the gate`;
  return '';
}

/**
 * cage: `town.cage`, see docs/STREETS.md. Returns
 *   title, tone    the line at the top and its colour: 'gold', 'blue' or 'red'
 *   sides          [] while nobody fights, or both: { id, name, color, note, won: 1 = they did, -1 = they did not, 0 = not over }
 *   big            what stands between the two instead of the clock once it is over
 *   small, under   and below it, in two lines: what is in it for the winner, or how many watch
 *   winner         -1 or 0 or 1: which way the arrow points, once it is over
 *   clock, late    'm:ss' or ''; late: it is nearly over
 *   holder         { name, color, look, skin, run, over, note }: whoever holds the Cage; over: the words above their name
 *   foot           the line at the bottom
 *   lit            0 to 1: how bright the floodlights are, in the colour of the holder
 *   light          'go' (step up), 'wait' (the gates are closing) or 'stop' (a bout is on)
 */
export function scoreboardOf(cage) {
  const { on, champ } = cage;
  const next = nextOf(cage);
  const holder = { name: champ.name, color: champ.color, look: champ.look, skin: champ.skin, run: champ.run, over: 'Holds the Cage', note: inARow(champ.run) };
  if (on === null) {
    return {
      title: 'Winner stays on', tone: 'gold', sides: [], big: '', small: '', under: '', winner: -1, clock: '', late: false, holder,
      foot: next !== '' ? next : 'Who wants it? Step up at the gate', lit: 0.12, light: 'go',
    };
  }
  const done = on.phase === 'over';
  const side = (s, i) => ({ id: s.id, name: s.name, color: s.color, note: inARow(s.run), won: !done || on.won < 0 ? 0 : on.won === i ? 1 : -1 });
  let big = '';
  let small = `${on.crowd}`;
  let under = 'watching';
  if (done) big = on.won < 0 ? 'Nobody' : 'wins';
  if (on.purse > 0) {
    small = `${on.purse} Ps`;
    under = 'to the winner';
  } else if (on.show) {
    small = 'for nothing';
    under = 'just to show you';
  }
  return {
    title: KINDS[on.kind], tone: TONES[on.kind], sides: [side(on.a, 0), side(on.b, 1)], big, small, under, winner: done ? on.won : -1,
    clock: done ? '' : clockOf(on.left), late: on.phase === 'fight' && on.left <= LATE, holder,
    foot: next, lit: 1, light: on.phase === 'count' ? 'wait' : 'stop',
  };
}
