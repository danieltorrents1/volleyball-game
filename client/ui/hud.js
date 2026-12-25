// What you see while fighting. Everything is small, along the top edge, and only written to when it changes.
import { COLORS, MODES, PART_COUNT, TEAMS } from '../../shared/constants.js';
import { WEAPONS } from '../../shared/weapons.js';
import { el, List, replay, setClass, setText, setVar, show } from './dom.js';
import { doll, glyph, HANGS } from './glyphs.js';

const LOW = 30; // blood at which the bar starts to throb
const FOG_WARNING = 20; // seconds of notice before the fog
const FEW = 5; // with more players than this everything along the top gets a size smaller
const MAX_PINTS = 5; // more than this many glasses do not fit under a face
const ROOMY_ROW = { faces: 3, width: 800 }; // up to here the kill feed fits beside the faces
const FEED = { rows: 4, ms: 5000 };

const HURT = ['#f4f1e8', '#f6c9a8', '#ef8f62', '#e0503c', '#b3151f'];
const clockText = (s) => (typeof s === 'number' ? `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}` : s ?? '');
/** Bars move in steps of one percent: finer than anyone can see, and it saves most of the work. */
const part = (v) => Math.round(Math.max(0, Math.min(100, v || 0))) / 100;

const bar = (cls) => el(`div.bar.${cls}`, null, el('i'));

class Vitals {
  constructor(ui) {
    this.ui = ui;
    this.blood = bar('blood');
    this.puff = bar('puff');
    this.doll = doll();
    this.limbs = [...this.doll.children];
    this.icon = el('span.weapon');
    this.ammo = el('b.ammo');
    this.node = el('div.vitals', null, el('div.bars', null, this.blood, this.puff), this.doll, el('div.arm', null, this.icon, this.ammo));
  }

  update(me) {
    show(this.node, !!me && me.alive !== false);
    if (!me) return;
    setVar(this.blood, '--v', part(me.blood));
    setVar(this.puff, '--v', part(me.puff));
    setClass(this.blood, 'low', me.blood < LOW);
    setClass(this.puff, 'low', me.puff < LOW);
    if (this.weapon !== me.weapon) {
      this.weapon = me.weapon;
      this.icon.replaceChildren(this.ui.picture(me.weapon, 44));
      this.icon.title = WEAPONS[me.weapon]?.name || '';
    }
    show(this.ammo, me.maxAmmo > 0);
    setText(this.ammo, me.ammo ?? 0);
    setClass(this.ammo, 'low', !me.ammo);
    let gone = 0;
    for (let i = 0; i < PART_COUNT; i++) if (me.off & (1 << i)) for (const j of HANGS[i]) gone |= 1 << j;
    for (let i = 0; i < PART_COUNT; i++) {
      const step = gone & (1 << i) ? -1 : Math.min(HURT.length - 1, Math.floor((me.hurt?.[i] || 0) * HURT.length));
      if (this.limbs[i].step === step) continue;
      this.limbs[i].step = step;
      this.limbs[i].style.fill = step < 0 ? 'transparent' : HURT[step];
      this.limbs[i].classList.toggle('gone', step < 0);
    }
  }
}

/** One small portrait per player with their blood under it and their score. */
class Chips {
  constructor(ui) {
    this.ui = ui;
    this.node = el('div.chips');
    this.list = new List(this.node, (p) => {
      const r = { face: el('span.portrait'), blood: bar('blood'), score: el('span.score') };
      r.node = el('div.chip', null, r.face, r.blood, r.score);
      return r;
    }, (r, p) => this.update(r, p));
  }

  refresh(room, meId) {
    const teams = room.settings.mode === 'teams';
    const rounds = MODES[room.settings.mode]?.unit === 'rounds';
    const own = room.players.find((p) => p.id === meId);
    // You come first, then your own side, so that you never have to look for yourself.
    const rank = (p) => (p.id === meId ? 0 : teams && own && p.team === own.team ? 1 : 2);
    const many = room.players.length > FEW;
    this.want = { teams, rounds, many, target: room.settings.target, meId };
    this.list.set([...room.players].sort((a, b) => rank(a) - rank(b)));
    setClass(this.node, 'many', many);
  }

  update(r, p) {
    const { teams, rounds, many, target, meId } = this.want;
    this.ui.setFace(r.face, p, 32);
    r.node.style.setProperty('--c', teams && TEAMS[p.team] ? TEAMS[p.team].hex : COLORS[p.color].hex);
    setClass(r.node, 'me', p.id === meId);
    setClass(r.node, 'gone', p.connected === false);
    const n = Math.max(0, p.score || 0);
    const key = `${rounds}/${many}/${target}/${n}`;
    if (r.key === key) return;
    r.key = key;
    if (!rounds || many || target > MAX_PINTS) r.score.replaceChildren(rounds ? glyph('pint') : '', el('b', null, String(n)));
    else r.score.replaceChildren(...Array.from({ length: target }, (_, i) => glyph('pint', i < n ? 'pip' : 'pip dry')));
  }

  life(players) {
    for (const p of players || []) {
      const r = this.list.rows.get(p.id);
      if (!r) continue;
      setVar(r.blood, '--v', part(p.blood));
      setClass(r.node, 'dead', !p.alive);
    }
  }
}

export class Hud {
  constructor(ui) {
    this.ui = ui;
    this.menu = el('button.icon.menu', { 'aria-label': 'Menu', title: 'Menu', onclick: () => ui.openPause() }, glyph('menu'));
    this.vitals = new Vitals(ui);
    this.chips = new Chips(ui);
    this.clock = el('b.clock');
    this.fog = el('b.fog');
    this.foe = { name: el('b'), blood: bar('blood'), puff: bar('puff') };
    this.foe.node = el('div.foe', null, this.foe.name, el('div.bars', null, this.foe.blood, this.foe.puff));
    this.watching = el('p.watching');
    this.feedBox = el('ul.feed', { 'aria-live': 'off' });
    this.bannerText = el('b');
    this.bannerSub = el('span');
    this.bannerNode = el('div.banner', { role: 'status', hidden: true }, this.bannerText, this.bannerSub);
    this.count = el('div.tally', { hidden: true }, el('b'));
    this.lessonText = el('p');
    this.lessonSteps = el('div.steps');
    this.lessonNode = el('div.lesson', { role: 'status', hidden: true }, this.lessonText, this.lessonSteps);
    this.node = el('section.screen.hud', { 'aria-label': 'Fight' },
      el('div.top', null,
        el('div.left', null, this.menu, this.vitals.node, this.watching),
        (this.middle = el('div.middle', null, el('div.line', null, this.clock, this.chips.node), el('div.line', null, this.fog, this.foe.node))),
        this.feedBox),
      el('div.upper', null, this.lessonNode, this.bannerNode, this.count));
    this.update({});
  }

  refresh() {
    const { room, meId } = this.ui;
    if (!room) return;
    this.chips.refresh(room, meId);
    // With a crowd along the top edge the kill feed moves down a row.
    setClass(this.middle, 'tight', room.players.length > FEW);
    setClass(this.node, 'crowd', room.players.length > ROOMY_ROW.faces || this.ui.w < ROOMY_ROW.width);
  }

  update(h) {
    this.vitals.update(h.me);
    this.chips.life(h.players);
    setText(this.clock, clockText(h.clock));
    show(this.clock, h.clock !== null && h.clock !== undefined);
    const fog = h.fogIn !== null && h.fogIn !== undefined && h.fogIn <= FOG_WARNING;
    show(this.fog, fog);
    if (fog) setText(this.fog, h.fogIn > 0 ? `Fog in ${Math.ceil(h.fogIn)}` : 'Fog!');
    const t = h.target;
    show(this.foe.node, !!t);
    if (t) {
      setText(this.foe.name, t.name);
      setVar(this.foe.node, '--c', COLORS[t.color]?.hex || '#f4f1e8');
      setVar(this.foe.blood, '--v', part(t.blood));
      setVar(this.foe.puff, '--v', part(t.puff));
      setClass(this.foe.node, 'open', t.guardless);
    }
    show(this.watching, !!h.watching);
    if (h.watching) setText(this.watching, `Watching ${h.watching}`);
  }

  feed({ killer, victim, icon, head }) {
    const who = (p) => {
      const b = el('b', null, p.name);
      b.style.color = typeof p.color === 'number' ? COLORS[p.color]?.hex : p.color;
      return b;
    };
    const row = el('li', null, killer && who(killer), el('span.how', null, this.ui.picture(icon, 26)), who(victim));
    setClass(row, 'head', head);
    this.feedBox.append(row);
    while (this.feedBox.children.length > FEED.rows) this.feedBox.firstChild.remove();
    setTimeout(() => row.remove(), FEED.ms);
  }

  banner(text, { sub = '', color = null, ms = 1800, tone = 'big' } = {}) {
    clearTimeout(this.bannerTimer);
    show(this.bannerNode, !!text);
    if (!text) return;
    setText(this.bannerText, text);
    setText(this.bannerSub, sub);
    show(this.bannerSub, !!sub);
    setVar(this.bannerNode, '--c', (typeof color === 'number' ? COLORS[color]?.hex : color) || '#d8232a');
    setClass(this.bannerNode, 'small', tone === 'small');
    setClass(this.bannerNode, 'long', text.length > 16);
    replay(this.bannerNode, 'in');
    this.bannerTimer = setTimeout(() => show(this.bannerNode, false), ms);
  }

  countdown(n) {
    clearTimeout(this.countTimer);
    const on = n !== null && n !== undefined;
    show(this.count, on);
    if (!on) return;
    setText(this.count.firstChild, n > 0 ? Math.ceil(n) : 'FIGHT');
    setClass(this.count, 'go', !(n > 0));
    replay(this.count, 'in');
    this.countTimer = setTimeout(() => show(this.count, false), n > 0 ? 1500 : 800);
  }

  lesson(text, { step = 0, steps = 0, done = false } = {}) {
    show(this.lessonNode, !!text);
    if (!text) return;
    if (this.lessonText.lastText !== text) replay(this.lessonNode, 'in');
    setText(this.lessonText, text);
    setClass(this.lessonNode, 'done', done);
    if (this.lessonSteps.children.length !== steps) this.lessonSteps.replaceChildren(...Array.from({ length: steps }, () => el('i')));
    [...this.lessonSteps.children].forEach((d, i) => setClass(d, 'on', done || i < step));
  }

  clear() {
    clearTimeout(this.bannerTimer);
    clearTimeout(this.countTimer);
    show(this.bannerNode, false);
    show(this.count, false);
    this.lesson(null);
    this.feedBox.replaceChildren();
  }
}
