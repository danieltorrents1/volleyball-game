// What the game says about what has just happened: feed, banners, the announcer and a buzz in the hand. The events
// themselves come from the host; this is only the commentary.
import { MODES, PHASE, TEAMS } from '../shared/constants.js';
import { stopsOf } from '../shared/match.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { colorOf } from './net/timeline.js';

/** Ways to go that have a picture of their own; everything else shows the weapon. */
const PICTURES = new Set(['thames', 'road', 'fall', 'fog', 'bled', 'train', 'hand', 'sign', 'kick']);
const WARNINGS = {
  'train-soon': ['Stand clear', 'A train is coming'],
  'bridge-soon': ['Mind the gap', 'The bridge is opening'],
  'sign-soon': ['Low bridge', 'Change buses or duck'],
  hands: ['Mind the hands', 'Jump them'],
};
const BEHEADED = ['Off with their head!', 'Heads up!', 'Short back and sides!', 'Mind your head!', 'Lost your head, love?'];
const FIRST = ['First blood!', 'And we are off!', 'Bit rude!'];
const BUZZ = { hit: 14, hurt: 34, parry: [18, 30, 18], clash: 12, guard: 60, die: 110 };
const HUSH = 2600; // ms between two lines of the announcer that are not important

const nameOf = (p) => (p ? { name: p.name, color: colorOf(p) } : null);

export class News {
  /** ui, sound: the real ones. options: live options of the player. */
  constructor({ ui, sound, options }) {
    Object.assign(this, { ui, sound, options });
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
      this.ui.feed({ killer: nameOf(killer), victim: nameOf(victim), icon: PICTURES.has(e.how) ? e.how : WEAPON_LIST[e.w].key, head: !!e.head });
      this.deaths++;
      if (e.head) this.#say(BEHEADED[this.line++ % BEHEADED.length]);
      else if (this.deaths === 1 && killer && room.players.length > 2) this.#say(FIRST[this.line++ % FIRST.length]);
      if (mine(e.f)) this.#buzz('die');
    } else if (e.k === 'hit') {
      if (mine(e.f)) this.#buzz('hurt');
      else if (mine(e.by)) this.#buzz('hit');
    } else if (e.k === 'parry') {
      if (mine(e.f)) this.#buzz('parry');
    } else if (e.k === 'clash' || e.k === 'guard') {
      if (mine(e.f)) this.#buzz(e.k);
    } else if (e.k === 'fog') {
      this.ui.banner('Fog', { sub: 'Get to the middle', tone: 'small', ms: 2600 });
      this.#say('Fog!');
    } else if (e.k === 'cue' && WARNINGS[e.key] && view.phase === PHASE.FIGHT) {
      const [text, sub] = WARNINGS[e.key];
      this.ui.banner(text, { sub, tone: 'small', ms: 1500 });
    }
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
      if (view.phase === PHASE.COUNTDOWN) this.deaths = 0;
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
