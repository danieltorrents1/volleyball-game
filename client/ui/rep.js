// Rep: what this phone remembers about its player. A badge beside the name, a board with the tasks of the day, and a
// card after every match. The rules are in shared/progress.js; nothing here makes anybody stronger.
import { earn, MASTERY, RANKS, stepOf, todayOf } from '../../shared/progress.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { el, setText, setVar } from './dom.js';
import { glyph } from './glyphs.js';
import { loadLast, loadRep, save } from './store.js';

/** Days since 1970 on this phone's own calendar: new tasks come at its midnight. */
const today = () => Math.floor(Date.now() / 86400000 - new Date().getTimezoneOffset() / 1440);

const people = (p) => p.bot === null || p.bot === undefined;

/** How far it is to the next title: a bar, and the part that has just been added in another colour. */
function road(rep, was = rep) {
  const { at, next } = stepOf(RANKS, rep);
  const part = (n) => (next === null ? 1 : Math.max(0, Math.min(1, (n - at) / (next - at))));
  const bar = el('div.road', { role: 'img', 'aria-label': next === null ? 'As high as it gets' : `${rep} of ${next} Rep` }, el('i'), el('i.fresh'));
  setVar(bar, '--v', part(rep));
  setVar(bar, '--was', part(was));
  return bar;
}

const lines = (tasks) => el('ul.tasks', null, tasks.map((t) => el(`li${t.done ? '.done' : ''}${t.fresh ? '.fresh' : ''}`, null,
  t.done ? glyph('tick') : el('i.box'), el('span', null, t.text), el('b', null, t.fresh ? `+${t.rep}` : `${t.n}/${t.need}`))));

export class Rep {
  constructor(ui) {
    this.ui = ui;
    this.profile = loadRep();
    this.last = loadLast(); // the match that was counted last, in case the page is opened again on its results
    this.name = el('b');
    this.badge = el('button.badge', { title: 'Your Rep', onclick: (e) => { e.preventDefault(); ui.open('rep'); } }, glyph('star'), this.name);
    this.card = el('div.rep', { hidden: true });
    this.update();
  }

  get rank() { return stepOf(RANKS, this.profile.rep); }

  update() {
    const { index, name } = this.rank;
    setText(this.name, name);
    this.ui.look.rank = index; // the others see it in the lobby
  }

  /** The match in `room` is over: adds what this player did in it, once, and fills the card. */
  add(room, id) {
    const stats = room?.stats?.[id];
    const me = room?.players.find((p) => p.id === id);
    this.card.hidden = !stats || !me;
    if (this.card.hidden) return;
    const mark = JSON.stringify([stats, room.winner, room.players.length]);
    if (mark === this.last) return;
    this.last = mark;
    const teams = room.settings.mode === 'teams';
    const others = room.players.filter((p) => p.id !== id && !(teams && p.team === me.team));
    const before = this.rank;
    const got = earn(this.profile, {
      stats, day: today(),
      won: !!room.winner && (teams ? room.winner.team === me.team : room.winner.id === id),
      against: others.some(people) ? -1 : Math.max(0, ...others.map((p) => p.bot || 0)),
    });
    save('rep', this.profile);
    save('last', { mark });
    const up = this.rank.index > before.index;
    const best = got.deeds.sort((a, b) => b.rep - a.rep).slice(0, 3).map((d) => `${d.name} ${d.n}`).join(', ');
    this.card.replaceChildren(
      el('div', null, el('strong', null, `+${got.rep} Rep`), el('b', null, up ? `Now: ${this.rank.name}` : this.rank.name)),
      road(this.profile.rep, up ? this.rank.at : got.was),
      best && el('p', null, best),
      lines(got.tasks),
    );
    this.card.classList.toggle('up', up);
    this.update();
    if (up) this.ui.actions.look({ rank: this.rank.index });
  }
}

export const repSheet = (ui) => {
  const { profile, rank } = ui.rep;
  const known = WEAPON_LIST.map((w) => ({ w, n: profile.arms[w.key] || 0 })).sort((a, b) => b.n - a.n || a.w.id - b.w.id);
  return {
    title: rank.name,
    body: [
      el('div.rep.board', null,
        el('div', null, el('strong', null, `${profile.rep} Rep`), el('b', null, rank.next === null ? 'As high as it gets' : `Next: ${RANKS[rank.index + 1].name} at ${rank.next}`)),
        road(profile.rep),
        el('p', null, `${profile.matches} ${profile.matches === 1 ? 'match' : 'matches'}, ${profile.wins} won. Rep comes from skill: counter-cuts and late parries pay best. It never makes anybody stronger.`)),
      el('h3', null, 'Today'),
      el('div.rep', null, lines(todayOf(profile, today()))),
      el('h3', null, 'How well you know your weapons'),
      el('ul.arms', null, known.map(({ w, n }) => {
        const step = stepOf(MASTERY, n);
        return el(`li${n ? '' : '.none'}`, null, el('span.pic', null, ui.picture(w.key, 40)), el('div', null, el('b', null, w.name), el('small', null, step.next === null ? `${step.name}, ${n} kills` : `${step.name}, ${n}/${step.next} kills`)));
      })),
    ],
  };
};
