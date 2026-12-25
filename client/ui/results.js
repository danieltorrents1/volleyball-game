// After the match: who won, who did what to whom, and what they get for it.
import { COLORS, MODES, TEAMS } from '../../shared/constants.js';
import { el, List, setClass, setText, show } from './dom.js';
import { glyph } from './glyphs.js';

const COLUMNS = [
  ['kills', 'Kills'], ['deaths', 'Deaths'], ['limbs', 'Limbs taken'], ['lost', 'Limbs lost'], ['parries', 'Parries'], ['damage', 'Damage'],
];

export class Results {
  constructor(ui) {
    this.ui = ui;
    this.face = el('span.portrait.big');
    this.kicker = el('p');
    this.winner = el('h2');
    this.plate = el('div.winner', null, this.face, el('div', null, this.winner, this.kicker));
    this.awards = el('ul.awards');
    this.score = el('th', { scope: 'col' });
    this.rows = el('tbody');
    this.table = el('table', null, el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Player'), this.score, COLUMNS.map(([key, name]) => el(`th.${key}`, { scope: 'col' }, name)))), this.rows);
    this.list = new List(this.rows, () => {
      const r = { face: el('span.portrait'), name: el('b'), score: el('td.score'), cells: COLUMNS.map(([key]) => el(`td.${key}`)) };
      r.node = el('tr', null, el('th', { scope: 'row' }, el('span.who', null, r.face, r.name)), r.score, r.cells);
      return r;
    }, (r, p) => {
      ui.setFace(r.face, p, 32);
      setText(r.name, p.name);
      setText(r.score, p.score || 0);
      r.node.style.setProperty('--c', ui.room.settings.mode === 'teams' && TEAMS[p.team] ? TEAMS[p.team].hex : COLORS[p.color].hex);
      setClass(r.node, 'me', p.id === ui.meId);
      COLUMNS.forEach(([key], i) => setText(r.cells[i], Math.round(ui.room.stats?.[p.id]?.[key] ?? p[key] ?? 0)));
    });
    this.again = el('button.btn.main', { onclick: () => { ui.sound('ui.ready'); ui.actions.start(); } }, 'Again');
    this.back = el('button.btn.plain', { onclick: () => { ui.sound('ui.back'); ui.actions.stop(); } }, 'Back to lobby');
    this.wait = el('p.wait');
    this.node = el('section.screen.results', { 'aria-label': 'Results' },
      el('div.panel', null,
        el('div.body', null, this.plate, this.awards, this.table),
        el('footer', null, el('button.icon', { 'aria-label': 'Leave', title: 'Leave', onclick: () => ui.openLeave() }, glyph('back')), this.again, this.back, this.wait)));
  }

  refresh() {
    const { ui } = this;
    const { room } = ui;
    if (!room) return;
    const win = room.players.find((p) => p.id === room.winner?.id);
    const team = room.settings.mode === 'teams' ? TEAMS[room.winner?.team] : null;
    const me = win?.id === ui.meId;
    setText(this.winner, team ? `${team.name} wins` : !win ? 'Nobody wins' : me ? 'You win!' : `${win.name} wins`);
    setText(this.kicker, team ? 'The river is theirs tonight.' : !win ? 'The pub is a mess, though.' : me ? 'Drinks are on everybody else.' : 'Get the winner a pint.');
    this.plate.style.setProperty('--c', team?.hex || (win ? COLORS[win.color].hex : '#f4f1e8'));
    show(this.face, !!win && !team);
    if (win && !team) ui.setFace(this.face, win, 72);
    setText(this.score, { rounds: 'Rounds', kills: 'Score', stops: 'Stops' }[MODES[room.settings.mode]?.unit] || 'Score');
    this.list.set([...room.players].sort((a, b) => (b.score || 0) - (a.score || 0) || (b.kills || 0) - (a.kills || 0)));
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
    show(this.again, ui.isHost);
    show(this.back, ui.isHost);
    show(this.wait, !ui.isHost);
    const host = room.players.find((p) => p.id === room.hostId);
    setText(this.wait, `Waiting for ${host?.name || 'the host'}`);
  }
}
