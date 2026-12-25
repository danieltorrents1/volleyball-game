// Where one sets up a fight against bots: who is in it, by which rules, with what and where. It only says what is wanted;
// the room answers with how things stand now, and that is what gets drawn.
import { BOT_LEVELS, COLORS, MAX_PLAYERS, MODES, TEAMS } from '../../shared/constants.js';
import { KITS } from '../../shared/gear.js';
import { MAP_LIST } from '../../shared/maps.js';
import { RANKS } from '../../shared/progress.js';
import { ARMOURY } from '../../shared/weapons.js';
import { choice, el, List, setClass, setText, show } from './dom.js';
import { glyph } from './glyphs.js';

/** Ourselves and the bots, with buttons to let more of them in and to send them home. */
class Fighters {
  constructor(ui) {
    this.ui = ui;
    this.box = el('ul.people');
    this.list = new List(this.box, (p) => this.make(p), (row, p) => this.update(row, p));
    this.bots = el('div.addbots', null, el('span', null, 'Add a bot'),
      el('div.fours', null, BOT_LEVELS.map((b, i) => el('button.btn.plain.slim', { onclick: () => { ui.sound('ui.tap'); ui.actions.addBot(i); } }, b.name))));
    this.full = el('p.fine', null, 'Full. Eight is bare people already.');
    this.node = el('div', null, this.bots, this.full, this.box);
  }

  make(p) {
    const { ui } = this;
    const r = { id: p.id, face: el('span.portrait'), name: el('b'), info: el('small') };
    r.swap = el('button.swap', { onclick: () => { ui.sound('ui.toggle'); ui.actions.team({ id: r.id, team: r.other }); } }, glyph('swap'));
    r.out = el('button.out', { title: 'Send home', 'aria-label': `Send ${p.name} home`, onclick: () => { ui.sound('ui.leave'); ui.actions.removeBot(r.id); } }, glyph('close'));
    r.node = el('li.person', null, r.face, el('span.who', null, r.name, r.info), r.swap, r.out);
    return r;
  }

  update(r, p) {
    const { ui } = this;
    const me = p.id === ui.meId;
    const team = ui.room.settings.mode === 'teams' ? TEAMS[p.team] : null;
    const what = me ? `You. ${RANKS[p.rank || 0].name}` : BOT_LEVELS[p.bot].name;
    ui.setFace(r.face, p, 40);
    setText(r.name, p.name);
    setText(r.info, team ? `${team.name}. ${what}` : what);
    r.node.style.setProperty('--c', (team || COLORS[p.color]).hex);
    show(r.out, !me);
    show(r.swap, !!team);
    if (!team || r.other === 1 - p.team) return;
    r.other = 1 - p.team;
    const { hex, name } = TEAMS[r.other];
    r.swap.style.setProperty('--c', hex);
    r.swap.title = `Move to ${name}`;
    r.swap.setAttribute('aria-label', `Move ${p.name} to ${name}`);
  }

  refresh() {
    const { players } = this.ui.room;
    this.list.set(players);
    show(this.bots, players.length < MAX_PLAYERS);
    show(this.full, players.length >= MAX_PLAYERS);
  }
}

/** The council sign with the rules. */
class Rules {
  constructor(ui) {
    const change = (key) => (v) => {
      ui.sound('ui.toggle');
      ui.actions.settings(key === 'mode' ? { mode: v, target: MODES[v].target } : { [key]: v });
    };
    Object.assign(this, { ui, change });
    const pairs = (o) => Object.entries(o).map(([k, v]) => [k, v.name]);
    // One Life and the streets have doors of their own: with foes of one's own choosing they would be no risk at all.
    this.mode = choice({ label: 'Game', choices: pairs(MODES).filter(([k]) => k !== 'life' && k !== 'streets'), onpick: change('mode'), cls: 'two' });
    this.blurb = el('p.blurb');
    this.targetHead = el('h3');
    this.targetBox = el('div');
    this.arms = choice({ label: 'Weapons', choices: pairs(ARMOURY), onpick: change('arms'), cls: 'two' });
    this.armsBox = el('div', null, el('h3', null, 'Weapons'), this.arms.node);
    this.kit = choice({ label: 'Armour', choices: KITS.map((k) => [k.key, k.name]), onpick: change('kit'), cls: 'three' });
    this.kitBlurb = el('p.blurb');
    this.own = el('button.btn.plain.slim.own', { onclick: () => ui.openWardrobe('armour') }, glyph('armour'), 'Choose your armour');
    this.map = choice({ label: 'Where', choices: [['rotate', 'Tour of London'], ...MAP_LIST.map((m) => [m.key, m.name])], onpick: change('map'), cls: 'two' });
    this.node = el('div.board', null, el('h3', null, 'Game'), this.mode.node, this.blurb, this.targetHead, this.targetBox, this.armsBox,
      el('h3', null, 'Armour'), this.kit.node, this.kitBlurb, this.own, el('h3', null, 'Where'), this.map.node);
  }

  refresh() {
    const { settings: s } = this.ui.room;
    const mode = MODES[s.mode];
    const { budget } = KITS.find((k) => k.key === s.kit) || KITS[0];
    this.mode.set(s.mode);
    setText(this.blurb, mode.blurb);
    setText(this.targetHead, { rounds: 'Rounds to win', kills: 'Kills to win' }[mode.unit] || 'Stops on the line');
    if (this.targetOf !== s.mode) {
      this.targetOf = s.mode;
      this.target = choice({ label: 'Target', choices: mode.targets.map((n) => [n, String(n)]), onpick: this.change('target'), cls: 'four' });
      this.targetBox.replaceChildren(this.target.node);
    }
    this.target.set(s.target);
    show(this.armsBox, s.mode !== 'ladder'); // there the line hands out the weapons
    this.arms.set(s.arms);
    this.kit.set(s.kit);
    setText(this.kitBlurb, budget ? `Everybody may wear up to ${budget} of weight.` : 'No armour. Just your own clothes.');
    show(this.own, budget > 0);
    this.map.set(s.map);
  }
}

export class SetUp {
  constructor(ui) {
    this.ui = ui;
    this.fighters = new Fighters(ui);
    this.rules = new Rules(ui);
    this.tabs = {}; // on a small screen only one of the two fits
    this.pages = {};
    for (const [key, name] of [['fighters', 'Fighters'], ['rules', 'Rules']]) {
      const count = key === 'fighters' ? (this.count = el('span.count')) : null;
      this.tabs[key] = el('button.tab', { role: 'tab', onclick: () => { ui.sound('ui.tap'); this.pick(key); } }, name, count);
      this.pages[key] = el(`div.page.${key}`, { role: 'tabpanel' }, el('h2', null, name), this[key].node);
    }
    this.start = el('button.btn.main', { onclick: () => { ui.sound('ui.ready'); ui.actions.start(); } });
    this.node = el('section.screen.setup', { 'aria-label': 'Fight against bots' },
      el('div.panel', null,
        el('header', null,
          el('button.icon', { 'aria-label': 'Back', title: 'Back', onclick: () => ui.openLeave() }, glyph('back')),
          el('h1', null, 'Fight against bots'),
          el('div.tabs', { role: 'tablist' }, Object.values(this.tabs)),
          el('button.icon', { 'aria-label': 'Options', title: 'Options', onclick: () => ui.openOptions() }, glyph('gear')),
          el('button.icon.wide', { 'aria-label': 'How to fight', title: 'How to fight', onclick: () => ui.openHelp() }, glyph('help'))),
        el('div.body', null, Object.values(this.pages)),
        el('footer', null, this.start)),
    );
    this.pick('fighters');
  }

  pick(key) {
    for (const k of Object.keys(this.tabs)) {
      setClass(this.tabs[k], 'on', k === key);
      this.tabs[k].setAttribute('aria-selected', String(k === key));
      setClass(this.pages[k], 'on', k === key);
    }
  }

  refresh() {
    const { room } = this.ui;
    if (!room) return;
    this.fighters.refresh();
    this.rules.refresh();
    setText(this.count, room.players.length);
    const alone = room.players.length < 2;
    setText(this.start, alone ? 'Add a bot first' : 'Start the fight');
    this.start.disabled = alone;
  }
}
