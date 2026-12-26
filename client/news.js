// What the game says about what has just happened: feed, banners, words at the wound, the hospital chart, the announcer
// and a buzz in the hand. The events themselves come from the host; this is only the commentary.
import { MODES, PART, PHASE, TEAMS } from '../shared/constants.js';
import { GEAR, SLOTS } from '../shared/gear.js';
import { ARTERY, INJURIES, REGION, placeName } from '../shared/injury.js';
import { stopsOf } from '../shared/match.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { colorOf } from './net/timeline.js';

/** Ways to go that have a picture of their own; everything else shows the weapon. */
const PICTURES = new Set(['thames', 'road', 'fall', 'nicked', 'bled', 'train', 'hand', 'sign', 'kick']);
const WARNINGS = {
  'train-soon': ['Stand clear', 'A train is coming'],
  'bridge-soon': ['Mind the gap', 'The bridge is opening'],
  'sign-soon': ['Low bridge', 'Change buses or duck'],
  hands: ['Mind the hands', 'Jump them'],
};
const BEHEADED = ['Lost your head, bruv?', 'Heads up!', 'Fresh trim!', 'Little bit off the top!', 'Head gone!'];
const FIRST = ['First blood!', 'It is kicking off!', 'Bit rude!'];
const BUZZ = { hit: 14, hurt: 34, parry: [18, 30, 18], clash: 12, guard: 60, die: 110, heave: 22, spot: [30, 20, 45] };
/** One part to name each region by, and what bleeds there. */
const PART_OF = [PART.HEAD, PART.CHEST, PART.PELVIS, PART.ARM_R, PART.ARM_L, PART.THIGH_R, PART.THIGH_L];
const NECK = 11;
const BLED = { [REGION.HEAD]: 'throat', [REGION.BELLY]: 'gut', [REGION.ARM_R]: 'arm', [REGION.ARM_L]: 'arm', [REGION.LEG_R]: 'leg', [REGION.LEG_L]: 'leg' };
const PLEAS = ['Please!', 'Allow it!', 'I have work tomorrow!', 'You win, you win!', 'My mum is waiting!'];
const CHART = 6; // lines on the hospital chart
const HUSH = 2600; // ms between two lines of the announcer that are not important

const nameOf = (p) => (p ? { name: p.name, color: colorOf(p) } : null);

/** The cause of death in a word or two, where the picture of the weapon does not say it. */
function causeOf(e) {
  if (e.how === 'bled') return BLED[e.r] ? `Bled out: ${BLED[e.r]}` : 'Bled out';
  if (e.how === 'heart') return 'Through the heart';
  if (e.how === 'brain') return 'Through the head';
  if (e.how === 'cold') return 'Out cold';
  if (e.head) return e.how === 'blunt' ? 'Home run' : 'Head gone';
  return undefined;
}

export class News {
  /** ui, sound: the real ones. options: live options of the player. call(text, place, tone): words in the arena. */
  constructor({ ui, sound, options, call }) {
    Object.assign(this, { ui, sound, options, call });
    this.chart = []; // what has happened to the player this round
    this.spoke = -1e9;
    this.line = 0;
    this.reset();
  }

  reset() {
    this.phase = -1;
    this.counted = -1;
    this.deaths = 0;
    this.stop = -1;
    this.serial = -1;
  }

  #say(text, important = false) {
    const now = performance.now();
    if (!important && now - this.spoke < HUSH) return;
    this.spoke = now;
    this.sound.say(text);
  }

  #buzz(what) {
    if (this.options.vibrate) navigator.vibrate?.(BUZZ[what]);
  }

  /** One event. timeline knows who is who. */
  event(e, timeline, room) {
    const { view } = timeline;
    const mine = (id) => id >= 0 && timeline.who(id)?.id === timeline.meId;
    if (e.k === 'die') {
      const victim = timeline.who(e.f);
      const killer = e.by >= 0 && e.by !== e.f ? timeline.who(e.by) : null;
      if (e.how === 'left' || !victim) return;
      this.#ended(e, victim, killer, timeline);
      this.ui.feed({ killer: nameOf(killer), victim: nameOf(victim), icon: PICTURES.has(e.how) ? e.how : WEAPON_LIST[e.w].key, head: !!e.head, how: causeOf(e) });
      if (mine(e.f)) this.#chart(view, e.head ? NECK : e.part, causeOf(e) || 'the last straw', killer, e.w);
      this.deaths++;
      if (e.head) this.#say(BEHEADED[this.line++ % BEHEADED.length]);
      else if (this.deaths === 1 && killer && room.players.length > 2) this.#say(FIRST[this.line++ % FIRST.length]);
      if (mine(e.f)) this.#buzz('die');
    } else if (e.k === 'hit') {
      if (mine(e.f)) this.#buzz('hurt');
      else if (mine(e.by)) this.#buzz('hit');
    } else if (e.k === 'parry') {
      if (mine(e.f)) this.#buzz(e.s ? 'spot' : 'parry');
      if (e.s && (mine(e.f) || mine(e.by))) this.call('Clean!', e.p, mine(e.f) ? 'good' : 'bad');
    } else if (e.k === 'clash' || e.k === 'guard') {
      if (mine(e.f)) this.#buzz(e.k);
      if (e.k === 'guard' && (mine(e.f) || mine(e.by))) this.call('Guard broken!', e.p, mine(e.by) ? 'good' : 'bad');
    } else if (e.k === 'heave') {
      const foe = view.fighters.find((f) => f.id === e.f);
      if (foe && !foe.me && foe.target === timeline.meId) this.#buzz('heave');
    } else if (e.k === 'injury') {
      const j = e.j ? INJURIES.find((o) => o.bit === e.j) : ARTERY;
      if (mine(e.f) || mine(e.by)) this.call(e.s ? 'Bandage off!' : j.call, e.p, mine(e.f) ? 'bad' : 'good');
      if (mine(e.f) && !e.s) this.#chart(view, j.key === 'throat' ? NECK : PART_OF[e.r], j.name.toLowerCase(), timeline.who(e.by), view.fighters.find((f) => f.id === e.by)?.w);
    } else if (e.k === 'sever') {
      if (e.part === PART.HEAD) return;
      const arm = e.part <= PART.FORE_L;
      if (mine(e.f) || mine(e.by)) this.call(arm ? 'Armless!' : 'Legless!', e.p, mine(e.f) ? 'bad' : 'good');
      if (mine(e.f)) this.#chart(view, e.part, 'gone', timeline.who(e.by), e.w);
    } else if (e.k === 'counter' || e.k === 'shave') {
      if (mine(e.f) || mine(e.by)) this.call(e.k === 'counter' ? 'Counter!' : 'Close shave!', e.p, mine(e.f) ? 'good' : 'bad');
      if (mine(e.f)) this.#buzz('parry');
    } else if (e.k === 'butt') {
      if (mine(e.f) || mine(e.by)) this.#buzz('hurt');
      if (e.s && (mine(e.f) || mine(e.by))) this.call(e.s === 2 ? 'Clonk!' : 'Straight through!', e.p, e.s === 2 ? 'plain' : mine(e.by) ? 'good' : 'bad');
    } else if (e.k === 'beat') {
      // For the one who decides and the one who waits, the choice itself is on the screen: see client/verdict.js.
      const [loser, winner] = [timeline.who(e.f), timeline.who(e.by)];
      if (mine(e.f)) {
        this.#buzz('die');
        this.#chart(view, e.head ? NECK : -1, causeOf(e) || 'the last straw', winner, e.w);
      } else if (!mine(e.by) && loser && winner && this.ui.place !== 'town') this.ui.banner(`${loser.name} is beaten`, { sub: `${winner.name} decides`, tone: 'small', ms: 2200 });
    } else if (e.k === 'spare') {
      const [loser, winner] = [timeline.who(e.f), e.by >= 0 ? timeline.who(e.by) : null];
      if (!loser) return;
      this.#ended(e, loser, winner, timeline);
      this.ui.feed({ killer: nameOf(winner), victim: nameOf(loser), icon: 'spared', how: winner ? 'Spared' : 'Got away' });
      if (this.ui.place === 'town') return; // out there the line at the top says it, and what it has cost
      if (mine(e.f)) this.ui.banner(winner ? 'Spared' : 'You got away', { sub: winner ? `${winner.name} let you live` : 'Nobody made up their mind', tone: 'small', ms: 2600 });
      else if (mine(e.by)) this.ui.banner('Spared', { sub: `${loser.name} walks home`, tone: 'small', ms: 2200 });
    } else if (e.k === 'beg') {
      this.call(PLEAS[(e.n - 1) % PLEAS.length], [e.p[0], e.p[1] + 0.25, e.p[2]], 'plain');
      const foe = view.fighters.find((f) => f.id === e.f);
      if (foe && !foe.me) this.#buzz('hit');
    } else if (e.k === 'stoop') {
      // Somebody else bends down: that is the moment to go for their back. (Our own is in the prompt already.)
      if (!mine(e.f) && view.fighters.find((f) => f.id === e.f)?.target === timeline.meId) this.call('Bending down!', [e.p[0], e.p[1] + 0.5, e.p[2]], 'good');
    } else if (e.k === 'back') {
      if (mine(e.f) || mine(e.by)) this.call('In the back!', e.p, mine(e.f) ? 'bad' : 'good');
      if (mine(e.f)) this.#buzz('hurt');
    } else if (e.k === 'slip') {
      // No word for it: whether it was in time, 'shave' says a moment later.
      if (mine(e.f)) this.#buzz('clash');
    } else if (e.k === 'disarm') {
      const hot = mine(e.f) || view.fighters.find((f) => f.id === e.f)?.target === timeline.meId;
      if (hot) this.call(mine(e.f) ? 'Dropped it!' : 'Disarmed!', e.p, mine(e.f) ? 'bad' : 'good');
    } else if (e.k === 'gear') {
      if (mine(e.f) || mine(e.by)) this.call(`${GEAR[SLOTS[e.r]][e.w].name} gone!`, e.p, mine(e.f) ? 'bad' : 'good');
    } else if (e.k === 'winded') {
      if (mine(e.f) || mine(e.by)) this.call('Winded!', e.p, mine(e.f) ? 'bad' : 'good');
    } else if (e.k === 'hyped') {
      this.call('Hyped!', [e.p[0], e.p[1] + 0.9, e.p[2]], mine(e.f) ? 'good' : 'plain');
    } else if (e.k === 'aid') {
      if (mine(e.f)) this.call('Patched up', [e.p[0], e.p[1] + 0.5, e.p[2]], 'plain');
    } else if (e.k === 'feds') {
      this.ui.banner('Feds!', { sub: 'Get to the middle', tone: 'small', ms: 2600 });
      this.#say('Feds!');
    } else if (e.k === 'cue' && WARNINGS[e.key] && view.phase === PHASE.FIGHT) {
      const [text, sub] = WARNINGS[e.key];
      this.ui.banner(text, { sub, tone: 'small', ms: 1500 });
    }
  }

  // How it ended for us, or for the last one we had to decide about: the banner after the night says so.
  #ended(e, loser, winner, { meId }) {
    if (loser.id === meId) this.end = { me: true, spared: e.k === 'spare' };
    else if (winner?.id === meId) this.end = { me: false, spared: e.k === 'spare', name: loser.name };
  }

  // A line on the chart of the hospital across the river: where, what, who and with what.
  #chart(view, part, name, by, w) {
    const hand = view.fighters.find((f) => f.me)?.hand || 1;
    this.chart.push({ place: part >= 0 ? placeName(part, hand) : 'All over', name, by: by ? by.name : null, weapon: w > 0 ? WEAPON_LIST[w].name : null });
  }

  /** Every frame: counting down, and what a change of phase means. */
  frame(view, room, meId) {
    const { ui, sound } = this;
    if (view.phase === PHASE.COUNTDOWN) {
      const n = Math.min(4, Math.ceil(3.4 - view.clock));
      if (n !== this.counted && n >= 1 && n <= 3) {
        ui.countdown(n);
        sound.ui('count');
      }
      this.counted = n;
    }
    if (view.phase !== this.phase) {
      const was = this.phase;
      this.phase = view.phase;
      if (view.phase === PHASE.COUNTDOWN) {
        this.deaths = 0;
        this.end = null;
        this.chart.length = 0;
      }
      // Whoever has just lost can read what it was that did it.
      const lost = view.phase === PHASE.ROUND_OVER && !view.fighters.some((f) => f.me && f.alive);
      ui.chart(lost && this.chart.length ? this.chart.slice(-CHART).reverse() : null);
      if (view.phase === PHASE.FIGHT && was === PHASE.COUNTDOWN) {
        ui.countdown(0);
        sound.ui('fight');
      }
      if (view.phase === PHASE.ROUND_OVER) this.#roundOver(room, meId);
      if (view.phase === PHASE.MATCH_OVER) this.#matchOver(room, meId);
    }
    if (room.settings.mode === 'ladder' && view.phase === PHASE.FIGHT) this.#stops(room, meId);
  }

  #winner(room) {
    const p = room.winner && room.players.find((o) => o.id === room.winner.id);
    if (!p) return null;
    return room.winner.team >= 0 ? { ...TEAMS[p.team], color: p.team, team: p.team, id: p.id } : { name: p.name, color: p.color, team: -1, id: p.id };
  }

  #roundOver(room, meId) {
    const { ui, sound } = this;
    const w = this.#winner(room);
    const me = room.players.find((p) => p.id === meId);
    if (room.settings.mode === 'life') return this.#nightOver(w, meId);
    if (!w) {
      ui.banner('Nobody left', { sub: 'No point for that one', ms: 2600 });
      sound.ui('draw');
      return;
    }
    const mine = w.id === meId || (w.team >= 0 && w.team === me?.team);
    const last = MODES[room.settings.mode].unit !== 'rounds';
    ui.banner(mine ? 'Yours' : w.name, { sub: last ? 'takes the match' : mine ? 'That is your round' : 'takes the round', color: w.color, ms: 2600 });
    sound.ui(mine ? 'round' : 'lose');
  }

  // One Life: nobody takes a round, somebody comes through the night.
  #nightOver(w, meId) {
    const { ui, sound, end } = this;
    const mine = w?.id === meId;
    const [text, sub] = mine ? ['You made it', end ? (end.spared ? `You let ${end.name} go` : `${end.name} is finished`) : 'Home before the night bus']
      : end?.me ? (end.spared ? ['Spared', 'You live, one thing lighter'] : ['Finished', 'This life is over'])
        : w ? [w.name, 'comes through the night'] : ['Nobody left', 'Everybody goes home'];
    ui.banner(text, { sub, color: w?.color ?? null, ms: 2600 });
    sound.ui(mine ? 'round' : w ? 'lose' : 'draw');
  }

  #matchOver(room, meId) {
    const w = this.#winner(room);
    const me = room.players.find((p) => p.id === meId);
    const mine = w && (w.id === meId || (w.team >= 0 && w.team === me?.team));
    this.sound.ui(mine ? 'win' : 'beaten');
    if (w) this.#say(mine ? 'You win!' : `${w.name} wins!`, true);
  }

  // The next stop on the line, and what is waiting there.
  #stops(room, meId) {
    const me = room.players.find((p) => p.id === meId);
    if (!me || me.score === this.stop) return;
    const back = me.score < this.stop;
    this.stop = me.score;
    const stop = stopsOf(room.settings.target)[me.score];
    if (stop) this.ui.banner(stop.stop, { sub: `${back ? 'Back a stop' : 'This stop'}: ${WEAPON_LIST.find((w) => w.key === stop.weapon).name}`, tone: 'small', ms: 1700 });
  }
}
