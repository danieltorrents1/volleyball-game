// After the match: who won, who did what to whom, and what they get for it.
import { COLORS, MODES, TEAMS } from '../../shared/constants.js';
import { BodyChart } from './anatomy.js';
import { el, List, setClass, setText, show } from './dom.js';
import { glyph } from './glyphs.js';

const DAMAGE = [
  ['kills', 'Kills'], ['deaths', 'Deaths'], ['heads', 'Heads'], ['limbs', 'Limbs'], ['injuries', 'Injuries'], ['lost', 'Limbs lost'], ['damage', 'Damage'],
];
const CRAFT = [
  ['parries', 'Parries'], ['spots', 'Spot on'], ['counters', 'Counter-cuts'], ['shaves', 'Close shaves'], ['butts', 'Head\u00adbutts'], ['aids', 'Ban\u00addages'],
];

/** One row per player: portrait, name, then these columns of their numbers. first: a column of its own, { head, of(player) }. */
function scoreboard(ui, title, columns, first = null) {
  const rows = el('tbody');
  const heads = columns.map(([key, name]) => el(`th.${key}`, { scope: 'col' }, name));
  const node = el('table', null, el('thead', null, el('tr', null, el('th', { scope: 'col' }, title), first?.head, heads)), rows);
  const list = new List(rows, () => {
    const r = { face: el('span.portrait'), name: el('b'), first: first && el('td.score'), cells: columns.map(([key]) => el(`td.${key}`)) };
    r.node = el('tr', null, el('th', { scope: 'row' }, el('span.who', null, r.face, r.name)), r.first, r.cells);
    return r;
  }, (r, p) => {
    ui.setFace(r.face, p, 32);
    setText(r.name, p.name);
    if (first) setText(r.first, first.of(p));
    r.node.style.setProperty('--c', ui.room.settings.mode === 'teams' && TEAMS[p.team] ? TEAMS[p.team].hex : COLORS[p.color].hex);
    setClass(r.node, 'me', p.id === ui.meId);
    columns.forEach(([key], i) => {
      const n = Math.round(ui.room.stats?.[p.id]?.[key] ?? p[key] ?? 0);
      setText(r.cells[i], n);
      setClass(r.cells[i], 'none', n === 0);
    });
  });
  return { node, list };
}

export class Results {
  constructor(ui) {
    this.ui = ui;
    this.face = el('span.portrait.big');
    this.kicker = el('p');
    this.winner = el('h2');
    this.plate = el('div.winner', null, this.face, el('div', null, this.winner, this.kicker));
    this.awards = el('ul.awards');
    this.chart = new BodyChart();
    this.score = el('th', { scope: 'col' });
    this.tables = [
      scoreboard(ui, 'Damage done', DAMAGE, { head: this.score, of: (p) => p.score || 0 }),
      scoreboard(ui, 'Finer points', CRAFT),
    ];
    this.again = el('button.btn.main', { onclick: () => { ui.sound('ui.ready'); ui.actions.start(); } }, 'Again');
    this.back = el('button.btn.plain', { onclick: () => { ui.sound('ui.back'); ui.actions.stop(); } }, 'Back to lobby');
    this.wait = el('p.wait');
    this.node = el('section.screen.results', { 'aria-label': 'Results' },
      el('div.panel', null,
        el('div.body', null, this.plate, ui.rep.card, this.awards, this.tables.map((t) => t.node), this.chart.node),
        el('footer', null, el('button.icon', { 'aria-label': 'Leave', title: 'Leave', onclick: () => ui.openLeave() }, glyph('back')), this.again, this.back, this.wait)));
  }

  enter() {
    this.plate.after(this.ui.rep.card); // after a night of One Life it hangs somewhere else
  }

  refresh() {
    const { ui } = this;
    const { room } = ui;
    if (!room) return;
    const win = room.players.find((p) => p.id === room.winner?.id);
    const team = room.settings.mode === 'teams' ? TEAMS[room.winner?.team] : null;
    const me = win?.id === ui.meId;
    setText(this.winner, team ? `${team.name} wins` : !win ? 'Nobody wins' : me ? 'You win!' : `${win.name} wins`);
    setText(this.kicker, team ? 'They run the ends tonight.' : !win ? 'Everybody go home.' : me ? 'You run the ends. Allow the rest of them.' : 'Peak for everybody else.');
    this.plate.style.setProperty('--c', team?.hex || (win ? COLORS[win.color].hex : '#f4f1e8'));
    show(this.face, !!win && !team);
    if (win && !team) ui.setFace(this.face, win, 72);
    setText(this.score, { rounds: 'Rounds', kills: 'Score', stops: 'Stops' }[MODES[room.settings.mode]?.unit] || 'Score');
    const best = [...room.players].sort((a, b) => (b.score || 0) - (a.score || 0) || (b.kills || 0) - (a.kills || 0));
    for (const t of this.tables) t.list.set(best);
    const awards = room.awards || [];
    const key = JSON.stringify(awards);
    if (key !== this.awardKey) {
      this.awardKey = key;
      this.awards.replaceChildren(...awards.map((a) => {
        const p = room.players.find((x) => x.id === a.id);
        const face = el('span.portrait');
        if (p) ui.setFace(face, p, 40);
        return el('li', null, face, el('div', null, el('strong', null, a.title), el('span', null, p ? `${p.name}. ${a.text}` : a.text)));
      }));
    }
    show(this.awards, awards.length > 0);
    this.chart.set(ui.harm.list);
    show(this.again, ui.isHost);
    show(this.back, ui.isHost);
    show(this.wait, !ui.isHost);
    const host = room.players.find((p) => p.id === room.hostId);
    setText(this.wait, `Waiting for ${host?.name || 'the host'}`);
  }
}
