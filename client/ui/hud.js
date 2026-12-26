// What you see while fighting. On a phone everything is small and along the top edge; on a PC our own state is at the lower
// left, the enemy at the top, and what a key would do right now below the fight. What it says is worked out in shared/hud.js;
// here it is only drawn, and only written to when it changes.
import { COLORS, MODES, PART_COUNT, TEAMS } from '../../shared/constants.js';
import { BLANK } from '../../shared/hud.js';
import { HYPE } from '../../shared/injury.js';
import { HUD } from '../../shared/words.js';
import { el, List, replay, setClass, setText, setVar, show } from './dom.js';
import { bolt, doll, glyph } from './glyphs.js';

const FEW = 5; // with more players than this everything along the top gets a size smaller
const MAX_CONES = 5; // more than this many cones do not fit under a face
const ROOMY_ROW = { faces: 3, width: 800 }; // up to here the kill feed fits beside the faces
const FEED = { rows: 4, ms: 5000 };

const CHART_ROWS = 6;

const PLATES = { '': '', whole: ' plated', dented: ' plated dented' };
const HEX = Object.fromEntries(COLORS.map((c) => [c.key, c.hex]));

const bar = (cls) => el(`div.bar.${cls}`, null, el('i'));

/** The little figure: what is hurt, broken, cut, bleeding or bandaged, and what armour covers. */
class Body {
  constructor() {
    this.node = doll();
    this.limbs = [...this.node.querySelector('.limbs').children];
    this.plates = [...this.node.querySelector('.plates').children];
    this.signs = {};
    for (const s of this.node.querySelectorAll('.sign')) (this.signs[s.classList[1]] ??= [])[+s.dataset.r] = s;
    this.seen = null;
  }

  /** body: from shared/hud.js, the same one again as long as nothing about it changes. */
  set(body) {
    if (this.seen === body) return;
    this.seen = body;
    // Armour is a coloured outline on the parts it covers; the collar is a piece of its own.
    body.parts.forEach(({ look, plate }, i) => {
      const node = this.limbs[i] || this.plates[i];
      const cls = look + PLATES[plate];
      if (node.getAttribute('class') !== cls) node.setAttribute('class', cls);
      if (i < PART_COUNT) setClass(this.plates[i], 'on', plate !== '');
    });
    for (const [kind, nodes] of Object.entries(this.signs)) nodes.forEach((node, r) => setClass(node, 'on', body.signs.some((o) => o.kind === kind && o.region === r)));
  }
}

/** Three bolts of Hype. */
class Hype {
  constructor() {
    this.all = Array.from({ length: HYPE.max }, bolt);
    this.node = el('div.bolts', null, this.all);
  }

  set({ bolts, full }) {
    this.all.forEach((b, i) => setVar(b, '--v', bolts[i]));
    setClass(this.node, 'full', full);
  }
}

class Vitals {
  constructor(ui) {
    this.ui = ui;
    this.blood = bar('blood');
    this.stamina = bar('stamina');
    this.hype = new Hype();
    this.hypeCap = el('kbd', { hidden: true }); // all bolts full: which key spends them
    this.noteText = el('b');
    this.note = el('div.note', null, el('i'), this.noteText);
    this.body = new Body();
    this.icon = el('span.weapon');
    this.ammo = el('b.ammo');
    this.name = el('b.name');
    this.coat = null; // out in the streets: the line that says what is in the coat, see linesOf in shared/boards.js
    this.where = el('small.where', { hidden: true });
    this.throwCap = el('kbd');
    this.toss = el('span.toss', null, this.throwCap, el('span', null, HUD.toss));
    this.node = el('div.vitals', null,
      el('div.bars', null, this.blood, this.stamina, el('div.hype', null, this.hype.node, this.hypeCap, this.note)),
      this.body.node, el('div.arm', null, this.icon, el('div.what', null, this.name, this.where, this.toss), this.ammo));
  }

  /** own: see hudOf in shared/hud.js. */
  update(own) {
    show(this.node, own !== null);
    if (own === null) return;
    const { weapon, note } = own;
    setVar(this.blood, '--v', own.blood);
    setVar(this.stamina, '--v', own.breath);
    setClass(this.blood, 'low', own.pale);
    setClass(this.stamina, 'low', own.spent);
    setClass(this.node, 'brave', own.brave);
    this.hype.set(own);
    show(this.hypeCap, own.spend !== '');
    setText(this.hypeCap, own.spend);
    show(this.where, weapon.away);
    setText(this.where, weapon.where);
    setClass(this.icon, 'away', weapon.away);
    if (this.weapon !== weapon.key) {
      this.weapon = weapon.key;
      this.icon.replaceChildren(this.ui.picture(weapon.key, 44));
      this.icon.title = weapon.name;
      setText(this.name, weapon.name);
    }
    setClass(this.toss, 'on', weapon.toss !== '');
    if (weapon.toss !== '') setText(this.throwCap, weapon.toss);
    show(this.ammo, weapon.ammo !== '');
    setText(this.ammo, weapon.ammo);
    setClass(this.ammo, 'low', weapon.empty);
    show(this.note, note !== null);
    if (note !== null) {
      setText(this.noteText, note.text);
      setClass(this.note, 'up', note.kind === 'hyped');
      setClass(this.note, 'aid', note.kind === 'aid');
      setClass(this.note, 'bad', note.kind === 'bleeds');
      setVar(this.note, '--v', note.done);
    }
    this.body.set(own.body);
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
    setClass(this.node, 'nights', MODES[room.settings.mode]?.unit === 'nights'); // one round, no score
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
    if (!rounds || many || target > MAX_CONES) r.score.replaceChildren(rounds ? glyph('cone') : '', el('b', null, String(n)));
    else r.score.replaceChildren(...Array.from({ length: target }, (_, i) => glyph('cone', i < n ? 'pip' : 'pip dry')));
  }

  life(players) {
    for (const p of players) {
      const r = this.list.rows.get(p.id);
      if (!r) continue;
      setVar(r.blood, '--v', p.blood);
      setClass(r.node, 'dead', p.dead);
    }
  }
}

/** One line below the fight: a key and what it does right now. */
class Prompt {
  constructor() {
    this.cap = el('kbd');
    this.what = el('b');
    this.more = el('small');
    this.node = el('div.prompt', { hidden: true }, this.cap, el('div', null, this.what, this.more));
  }

  set(p) {
    show(this.node, p !== null);
    if (p === null) return;
    setText(this.cap, p.cap);
    setText(this.what, p.what);
    setText(this.more, p.more);
    setClass(this.node, 'risky', p.risky);
  }
}

/** Finish or spare, and for the other one: beg. */
class Judgement {
  constructor() {
    this.title = el('b');
    this.fuse = el('i');
    const card = (cls) => {
      const c = { cap: el('kbd'), what: el('strong'), brings: el('span') };
      c.node = el(`div.${cls}`, null, c.cap, el('div', null, c.what, c.brings));
      return c;
    };
    this.finish = card('finish');
    this.mercy = card('mercy');
    this.plea = el('p');
    this.both = el('div.both', null, this.finish.node, this.mercy.node);
    this.node = el('div.judge', { role: 'status', hidden: true }, this.title, this.both, this.plea, el('div.fuse', null, this.fuse));
  }

  /** told: out in the streets a board says it to whoever is on the floor. */
  set(j) {
    show(this.node, j !== null && !(j.lost && this.told));
    if (this.node.hidden) return;
    show(this.both, !j.lost);
    show(this.plea, j.lost);
    setClass(this.node, 'lost', j.lost);
    show(this.fuse.parentNode, j.left >= 0);
    if (j.left >= 0) setVar(this.fuse, '--v', j.left);
    setText(this.title, j.title);
    setText(this.plea, j.text);
    if (j.lost) return;
    for (const [card, words] of [[this.finish, j.finish], [this.mercy, j.mercy]]) for (const k of ['cap', 'what', 'brings']) setText(card[k], words[k]);
    setClass(this.mercy.node, 'far', j.far);
  }
}

export class Hud {
  constructor(ui) {
    this.ui = ui;
    this.menu = el('button.icon.menu', { 'aria-label': 'Menu', title: 'Menu (Esc)', onclick: () => ui.openPause() }, glyph('menu'));
    this.fps = el('b.fps', { hidden: true });
    this.prompt = new Prompt();
    this.verdict = new Judgement();
    const desk = !ui.touch;
    this.vitals = new Vitals(ui);
    this.chips = new Chips(ui);
    this.clock = el('b.clock');
    this.feds = el('b.feds');
    this.foe = { name: el('b'), blood: bar('blood'), stamina: bar('stamina'), body: new Body(), hype: new Hype() };
    this.foe.node = el('div.foe', null, this.foe.body.node, el('div', null,
      el('div.title', null, this.foe.name, this.foe.hype.node), el('div.bars', null, this.foe.blood, this.foe.stamina)));
    this.watching = el('p.watching');
    this.feedBox = el('ul.feed', { 'aria-live': 'off' });
    this.bannerText = el('b');
    this.bannerSub = el('span');
    this.bannerNode = el('div.banner', { role: 'status', hidden: true }, this.bannerText, this.bannerSub);
    this.count = el('div.tally', { hidden: true }, el('b'));
    this.lessonText = el('p');
    this.lessonSteps = el('div.steps');
    this.lessonNode = el('div.lesson', { role: 'status', hidden: true }, this.lessonText, this.lessonSteps);
    this.chartRows = el('ul');
    this.chartNode = el('aside.chart', { hidden: true, 'aria-label': 'What went wrong' },
      el('header', null, el('strong', null, 'A&E, E21 General'), el('span', null, 'Worst first. Take a seat.')),
      this.chartRows,
      el('p', null, 'Good as new by the next round. The NHS works wonders.'));
    this.node = el(`section.screen.hud${desk ? '.desk' : ''}`, { 'aria-label': 'Fight' },
      el('div.top', null,
        el('div.left', null, this.menu, !desk && this.vitals.node, this.fps, this.watching),
        (this.middle = el('div.middle', null, el('div.line', null, this.clock, this.chips.node), el('div.line', null, this.feds, this.foe.node))),
        this.feedBox),
      el('div.upper', null, this.bannerNode, this.count),
      desk && this.vitals.node, this.lessonNode, this.prompt.node, this.verdict.node,
      this.chartNode);
    this.update(BLANK);
  }

  refresh() {
    const { room, meId } = this.ui;
    if (!room) return;
    this.chips.refresh(room, meId);
    // With a crowd along the top edge the kill feed moves down a row.
    setClass(this.middle, 'tight', room.players.length > FEW);
    setClass(this.node, 'crowd', room.players.length > ROOMY_ROW.faces || this.ui.w < ROOMY_ROW.width);
    // Two fighters leave enough room for the enemy's plate beside the faces, which keeps the middle free.
    setClass(this.node, 'duel', room.players.length < 3 && this.ui.w >= ROOMY_ROW.width);
  }

  /** h: from hudOf in shared/hud.js. fps: pictures a second, 0 if nobody wants to know. */
  update(h, fps = 0) {
    this.vitals.update(h.own);
    this.verdict.set(h.judge);
    this.prompt.set(h.prompt);
    show(this.fps, fps > 0);
    if (fps > 0) setText(this.fps, `${Math.round(fps)} fps`);
    this.chips.life(h.others);
    show(this.clock, h.clock !== null);
    setText(this.clock, h.clock ?? '');
    show(this.feds, h.feds !== '');
    if (h.feds !== '') setText(this.feds, h.feds);
    const { foe } = h;
    show(this.foe.node, foe !== null);
    if (foe !== null) {
      setText(this.foe.name, foe.name);
      setVar(this.foe.node, '--c', HEX[foe.color]);
      setVar(this.foe.blood, '--v', foe.blood);
      setVar(this.foe.stamina, '--v', foe.breath);
      setClass(this.foe.node, 'open', foe.open);
      setClass(this.foe.node, 'brave', foe.brave);
      this.foe.hype.set(foe);
      this.foe.body.set(foe.body);
    }
    show(this.watching, h.watching !== '');
    if (h.watching !== '') setText(this.watching, h.watching);
  }

  /** how: a short cause such as 'Heart', for what the picture does not say. */
  feed({ killer, victim, icon, head, how }) {
    const who = (p) => {
      const b = el('b', null, p.name);
      b.style.color = typeof p.color === 'number' ? COLORS[p.color]?.hex : p.color;
      return b;
    };
    const row = el('li', null, killer && who(killer), el('span.how', null, this.ui.picture(icon, 26)), who(victim), how && el('small', null, how));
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

  /** rows: [{ place, name, by, weapon }], worst first; null takes the card away. */
  chart(rows) {
    const on = !!rows?.length;
    show(this.chartNode, on);
    setClass(this.node, 'charted', on);
    setClass(this.node, 'mirrored', this.ui.touch && this.ui.options.leftHanded); // the buttons are on the other side
    if (!on) return;
    this.chartRows.replaceChildren(...rows.slice(0, CHART_ROWS).map(({ place, name, by, weapon }) => el('li', null,
      el('b', null, place ? `${place}: ` : '', place ? name.toLowerCase() : name), el('span', null, [by, weapon].filter(Boolean).join(', ') || 'Own work'))));
    replay(this.chartNode, 'in');
  }

  clear() {
    clearTimeout(this.bannerTimer);
    clearTimeout(this.countTimer);
    show(this.bannerNode, false);
    show(this.count, false);
    this.lesson(null);
    this.chart(null);
    this.feedBox.replaceChildren();
  }
}
