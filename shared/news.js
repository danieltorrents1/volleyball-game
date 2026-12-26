// What is said about what has just happened in a fight, worked out once: who beat whom, the word at a wound, the line across the screen, the countdown, the hospital chart, what the
// announcer calls out, the sound that goes with it and a buzz in the hand. Plain data like hud.js: the page shows it (client/news.js), Roblox with a ScreenGui, and neither knows a word.
//
//   const news = new News();
//   news.event(e, view, o)    one event of the fight
//   news.frame(view, o)       every frame: what a change of phase means
//
// o = { meId, players, winner, mode, target: of the room, whose(id): the player that a body belongs to, or null, streets: out in the streets, now: seconds on any clock }.
// Both answer with a list of what there is to do, in that order, and `to` says what it is:
//   'word'    { text, p, tone }               in the arena, at p. tone: 'good' or 'bad' for us, or 'plain'
//   'feed'    { killer, victim, icon, head, how, words }  killer (or null) and victim: { name, color }. icon: the picture between them. how: what it does not say, or ''.
//                                             words: how it ended, for whoever has no picture to show
//   'banner'  { text, sub, color, big, secs } color: a key of COLORS, '' = the red of the game
//   'count'   { left, text, secs }            3, 2, 1, and 0 = off we go
//   'chart'   { rows }                        [{ text, who }], the worst first. None: take the chart away
//   'voice'   { text }                        the announcer says it
//   'sound'   { name }                        one of ui() in the sounds
//   'buzz'    { ms }                          on for so long, off for so long, on again
import { COLORS, MODES, PART, PHASE, TEAMS } from './constants.js';
import { GEAR, SLOTS } from './gear.js';
import { ARTERY, INJURIES, REGION, placeName } from './injury.js';
import { stopsOf } from './match.js';
import { WEAPON_LIST } from './weapons.js';
import { BANNERS, BEHEADED, CALLS, ENDS, FIRST, GO, HOW, PLEAS, fill } from './words.js';

const BUZZ = { hit: [14], hurt: [34], parry: [18, 30, 18], clash: [12], guard: [60], die: [110], heave: [22], spot: [30, 20, 45] };
/** One part to name each region by, and what bleeds there. */
const PART_OF = [PART.HEAD, PART.CHEST, PART.PELVIS, PART.ARM_R, PART.ARM_L, PART.THIGH_R, PART.THIGH_L];
const NECK = 11;
const BLED = { [REGION.HEAD]: 'throat', [REGION.BELLY]: 'gut', [REGION.ARM_R]: 'arm', [REGION.ARM_L]: 'arm', [REGION.LEG_R]: 'leg', [REGION.LEG_L]: 'leg' };
const ROWS = 6; // lines on the hospital chart
const HUSH = 2.6; // s between two lines of the announcer that are not important
const NONE = [];

/** Whose body that is, or null for nobody's. */
const personOf = (o, id) => (id === undefined || id < 0 ? null : o.whose(id));
/** On a team everybody has its colour. */
const colored = (p) => COLORS[p.team >= 0 ? p.team : p.color].key;
const nameOf = (p) => (p === null ? null : { name: p.name, color: colored(p) });
const bodyOf = (view, id) => view.fighters.find((f) => f.id === id) ?? null;

/** The cause of an end in a word or two, or '' where the picture of the weapon says it all. */
function causeOf(e) {
  if (e.how === 'bled') {
    const where = BLED[e.r] ?? '';
    return where === '' ? HOW.bled : fill(HOW.from, { where });
  }
  if (e.how === 'heart' || e.how === 'brain' || e.how === 'cold') return HOW[e.how];
  if (e.head === 1) return e.how === 'blunt' ? HOW.park : HOW.head;
  return '';
}

function banner(out, key, words, { color, big, secs }) {
  const [text, sub] = BANNERS[key];
  out.push({ to: 'banner', text: fill(text, words), sub: fill(sub, words), color, big, secs });
}
const SMALL = { color: '', big: false, secs: 2.2 };

/** Who has won, as somebody with a name and a colour, or null. */
function winnerOf({ players, winner }) {
  const won = winner ?? null;
  const p = won === null ? null : players.find((o) => o.id === won.id) ?? null;
  if (p === null) return null;
  return { name: won.team >= 0 ? TEAMS[p.team].name : p.name, color: won.team >= 0 ? COLORS[p.team].key : COLORS[p.color].key, team: won.team >= 0 ? p.team : -1, id: p.id };
}
const isOurs = (w, o) => w.id === o.meId || (w.team >= 0 && o.players.some((p) => p.id === o.meId && p.team === w.team));

export class News {
  constructor() {
    this.rows = []; // what has happened to us this round
    this.end = null; // how it ended for us, or for the last one we had to decide about: { me: was it us, spared, name }
    this.spoke = -1e9;
    this.line = 0;
    this.reset();
  }

  /** Nobody fights any more: everything is told again next time. */
  reset() {
    this.phase = -1;
    this.counted = -1;
    this.deaths = 0;
    this.stop = -1;
  }

  /** Another round: where one is on the line is said again. */
  begin() {
    this.stop = -1;
  }

  #voice(out, text, now, important) {
    if (!important && now - this.spoke < HUSH) return;
    this.spoke = now;
    out.push({ to: 'voice', text });
  }

  event(e, view, o) {
    const out = [];
    const { k } = e;
    const { meId } = o;
    const [victim, doer] = [personOf(o, e.f), personOf(o, e.by)];
    const me = victim !== null && victim.id === meId; // it has happened to us
    const ours = doer !== null && doer.id === meId; // we have done it
    const [hurts, helps] = me ? ['bad', 'good'] : ['good', 'bad']; // for whom a blow, and a defence, is good
    const word = (text, up, tone) => out.push({ to: 'word', text, p: [e.p[0], e.p[1] + up, e.p[2]], tone });
    const buzz = (ms) => out.push({ to: 'buzz', ms });
    if (k === 'die') {
      if (e.how === 'left' || victim === null) return out;
      const killer = e.by === e.f ? null : doer;
      this.#ended(false, victim, killer, meId);
      const how = causeOf(e);
      const drawn = ENDS[e.how] ?? '';
      out.push({
        to: 'feed', killer: nameOf(killer), victim: nameOf(victim), icon: drawn !== '' ? e.how : WEAPON_LIST[e.w].key, head: e.head === 1, how,
        words: how !== '' ? how : drawn !== '' ? drawn : WEAPON_LIST[e.w].name,
      });
      if (me) this.#row(view, e.head === 1 ? NECK : e.part, how, killer, e.w);
      this.deaths++;
      if (e.head === 1) this.#voice(out, BEHEADED[this.line++ % BEHEADED.length], o.now, false);
      else if (this.deaths === 1 && killer !== null && o.players.length > 2) this.#voice(out, FIRST[this.line++ % FIRST.length], o.now, false);
      if (me) buzz(BUZZ.die);
    } else if (k === 'hit') {
      if (me) buzz(BUZZ.hurt);
      else if (ours) buzz(BUZZ.hit);
    } else if (k === 'parry') {
      if (me) buzz(e.s === 1 ? BUZZ.spot : BUZZ.parry);
      if (e.s === 1 && (me || ours)) word(CALLS.clean, 0, helps);
    } else if (k === 'clash' || k === 'guard') {
      if (me) buzz(k === 'guard' ? BUZZ.guard : BUZZ.clash);
      if (k === 'guard' && (me || ours)) word(CALLS.guard, 0, ours ? 'good' : 'bad');
    } else if (k === 'heave') {
      const foe = bodyOf(view, e.f);
      if (foe !== null && !foe.me && foe.target === meId) buzz(BUZZ.heave);
    } else if (k === 'injury') {
      const j = e.j === 0 ? ARTERY : INJURIES.find((i) => i.bit === e.j);
      if (me || ours) word(e.s === 1 ? CALLS.loose : j.call, 0, hurts);
      if (me && e.s !== 1) {
        const foe = bodyOf(view, e.by);
        this.#row(view, j.key === 'throat' ? NECK : PART_OF[e.r], j.name, doer, foe === null ? 0 : foe.w);
      }
    } else if (k === 'sever') {
      if (e.part === PART.HEAD) return out;
      if (me || ours) word(e.part <= PART.FORE_L ? CALLS.arm : CALLS.leg, 0, hurts);
      if (me) this.#row(view, e.part, HOW.gone, doer, e.w);
    } else if (k === 'counter' || k === 'shave') {
      if (me || ours) word(CALLS[k], 0, helps);
      if (me) buzz(BUZZ.parry);
    } else if (k === 'butt') {
      if (me || ours) buzz(BUZZ.hurt);
      if (e.s > 0 && (me || ours)) word(e.s === 2 ? CALLS.clonk : CALLS.through, 0, e.s === 2 ? 'plain' : ours ? 'good' : 'bad');
    } else if (k === 'beat') {
      // For the one who decides and the one who waits, the choice itself is on the screen: see `judge` in hud.js.
      if (me) {
        buzz(BUZZ.die);
        this.#row(view, e.head === 1 ? NECK : -1, causeOf(e), doer, e.w);
      } else if (!ours && victim !== null && doer !== null && !o.streets) banner(out, 'beaten', { loser: victim.name, winner: doer.name }, SMALL);
    } else if (k === 'spare') {
      if (victim === null) return out;
      this.#ended(true, victim, doer, meId);
      const how = doer === null ? HOW.away : HOW.spared;
      out.push({ to: 'feed', killer: nameOf(doer), victim: nameOf(victim), icon: 'spared', head: false, how, words: how });
      if (o.streets) return out; // out there the line at the top says it, and what it has cost
      if (me && doer !== null) banner(out, 'spared', { winner: doer.name }, { ...SMALL, secs: 2.6 });
      else if (me) banner(out, 'away', {}, { ...SMALL, secs: 2.6 });
      else if (ours) banner(out, 'home', { loser: victim.name }, SMALL);
    } else if (k === 'beg') {
      word(PLEAS[(e.n - 1) % PLEAS.length], 0.25, 'plain');
      const foe = bodyOf(view, e.f);
      if (foe !== null && !foe.me) buzz(BUZZ.hit);
    } else if (k === 'stoop') {
      // Somebody else bends down: that is the moment to go for their back. (Our own is in the prompt already.)
      const foe = bodyOf(view, e.f);
      if (!me && foe !== null && foe.target === meId) word(CALLS.stoop, 0.5, 'good');
    } else if (k === 'back') {
      if (me || ours) word(CALLS.back, 0, hurts);
      if (me) buzz(BUZZ.hurt);
    } else if (k === 'slip') {
      // No word for it: whether it was in time, 'shave' says a moment later.
      if (me) buzz(BUZZ.clash);
    } else if (k === 'disarm') {
      const foe = bodyOf(view, e.f);
      if (me || (foe !== null && foe.target === meId)) word(me ? CALLS.dropped : CALLS.disarmed, 0, hurts);
    } else if (k === 'gear') {
      if (me || ours) word(fill(CALLS.gear, { gear: GEAR[SLOTS[e.r]][e.w].name }), 0, hurts);
    } else if (k === 'winded') {
      if (me || ours) word(CALLS.winded, 0, hurts);
    } else if (k === 'hyped') {
      word(CALLS.hyped, 0.9, me ? 'good' : 'plain');
    } else if (k === 'aid') {
      if (me) word(CALLS.patched, 0.5, 'plain');
    } else if (k === 'feds') {
      banner(out, 'feds', {}, { ...SMALL, secs: 2.6 });
      this.#voice(out, GO.feds, o.now, false);
    } else if (k === 'cue' && view.phase === PHASE.FIGHT) {
      if ((BANNERS[e.key] ?? null) !== null) banner(out, e.key, {}, { ...SMALL, secs: 1.5 });
    }
    return out;
  }

  // How it ended for us, or for the last one we had to decide about: the banner after the night says so.
  #ended(spared, loser, winner, meId) {
    if (loser.id === meId) this.end = { me: true, spared, name: '' };
    else if (winner !== null && winner.id === meId) this.end = { me: false, spared, name: loser.name };
  }

  // A line on the chart of the hospital across the river: where and what, who and with what.
  #row(view, part, what, by, w) {
    const me = view.fighters.find((f) => f.me) ?? null;
    const place = part >= 0 ? placeName(part, me === null ? 1 : me.hand) : HOW.all;
    const weapon = w > 0 ? WEAPON_LIST[w].name : '';
    const name = by === null ? '' : by.name;
    this.rows.push({ text: `${place}: ${(what === '' ? HOW.last : what).toLowerCase()}`, who: name !== '' && weapon !== '' ? `${name}, ${weapon}` : name !== '' ? name : weapon !== '' ? weapon : HOW.own });
  }

  frame(view, o) {
    const counts = view.phase === PHASE.COUNTDOWN;
    if (!counts && view.phase === this.phase && o.mode !== 'ladder') return NONE;
    const out = [];
    if (counts) {
      const n = Math.min(4, Math.ceil(3.4 - view.clock));
      if (n !== this.counted && n >= 1 && n <= 3) out.push({ to: 'count', left: n, text: `${n}`, secs: 1.5 }, { to: 'sound', name: 'count' });
      this.counted = n;
    }
    if (view.phase !== this.phase) {
      const was = this.phase;
      this.phase = view.phase;
      if (counts) {
        this.deaths = 0;
        this.end = null;
        this.rows = [];
      }
      // Whoever has just lost can read what it was that did it.
      const lost = view.phase === PHASE.ROUND_OVER && !view.fighters.some((f) => f.me && f.alive);
      const rows = [];
      if (lost) for (let i = this.rows.length - 1; i >= 0 && rows.length < ROWS; i--) rows.push(this.rows[i]);
      out.push({ to: 'chart', rows });
      if (view.phase === PHASE.FIGHT && was === PHASE.COUNTDOWN) out.push({ to: 'count', left: 0, text: GO.fight, secs: 0.8 }, { to: 'sound', name: 'fight' });
      if (view.phase === PHASE.ROUND_OVER) {
        if (o.mode === 'life') this.#nightOver(out, o);
        else this.#roundOver(out, o);
      }
      if (view.phase === PHASE.MATCH_OVER) this.#matchOver(out, o);
    }
    if (o.mode === 'ladder' && view.phase === PHASE.FIGHT) this.#stops(out, o);
    return out;
  }

  #roundOver(out, o) {
    const w = winnerOf(o);
    if (w === null) {
      banner(out, 'none', {}, { color: '', big: true, secs: 2.6 });
      out.push({ to: 'sound', name: 'draw' });
      return;
    }
    const mine = isOurs(w, o);
    const last = MODES[o.mode].unit !== 'rounds';
    const [text, sub] = [BANNERS[mine ? 'mine' : 'theirs'][0], BANNERS[last ? 'match' : mine ? 'mine' : 'theirs'][1]];
    out.push({ to: 'banner', text: fill(text, { winner: w.name }), sub, color: w.color, big: true, secs: 2.6 }, { to: 'sound', name: mine ? 'round' : 'lose' });
  }

  // One Life: nobody takes a round, somebody comes through the night.
  #nightOver(out, o) {
    const w = winnerOf(o);
    const { end } = this;
    const mine = w !== null && w.id === o.meId;
    let key = w === null ? 'nobody' : 'night';
    if (mine) key = end === null ? 'bus' : end.spared ? 'let' : 'finished';
    else if (end !== null && end.me) key = end.spared ? 'lighter' : 'over';
    banner(out, key, { winner: w === null ? '' : w.name, loser: end === null ? '' : end.name }, { color: w === null ? '' : w.color, big: true, secs: 2.6 });
    out.push({ to: 'sound', name: mine ? 'round' : w === null ? 'draw' : 'lose' });
  }

  #matchOver(out, o) {
    const w = winnerOf(o);
    const mine = w !== null && isOurs(w, o);
    out.push({ to: 'sound', name: mine ? 'win' : 'beaten' });
    if (w !== null) this.#voice(out, mine ? GO.win : fill(GO.wins, { winner: w.name }), o.now, true);
  }

  // The next stop on the line, and what is waiting there.
  #stops(out, o) {
    const me = o.players.find((p) => p.id === o.meId) ?? null;
    if (me === null || me.score === this.stop) return;
    const back = me.score < this.stop;
    this.stop = me.score;
    const stop = stopsOf(o.target)[me.score] ?? null;
    if (stop === null) return;
    banner(out, back ? 'fell' : 'stop', { stop: stop.stop, weapon: WEAPON_LIST.find((w) => w.key === stop.weapon).name }, { ...SMALL, secs: 1.7 });
  }
}
