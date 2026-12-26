// What you see while fighting. On a phone everything is small and along the top edge; on a PC our own state is at the lower
// left, the enemy at the top, and what a key would do right now below the fight. Only written to when it changes.
import { COLORS, MODES, PART_COUNT, TEAMS } from '../../shared/constants.js';
import { GEAR, SLOTS } from '../../shared/gear.js';
import { HYPE, FORCE, INJURIES, REGION_COUNT, REGION_OF } from '../../shared/injury.js';
import { WEAPONS } from '../../shared/weapons.js';
import { capOn } from './keys.js';
import { el, List, replay, setClass, setText, setVar, show } from './dom.js';
import { bolt, doll, glyph, HANGS } from './glyphs.js';

const LOW = 30; // blood at which the bar starts to throb
const FEDS_WARNING = 20; // seconds of notice before the feds close in
const FEW = 5; // with more players than this everything along the top gets a size smaller
const MAX_CONES = 5; // more than this many cones do not fit under a face
const ROOMY_ROW = { faces: 3, width: 800 }; // up to here the kill feed fits beside the faces
const FEED = { rows: 4, ms: 5000 };

const CHART_ROWS = 6;
const STATES = ['fine', 'hurt', 'ruined'];

const clockText = (s) => (typeof s === 'number' ? `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}` : s ?? '');
/** Bars move in steps of one percent: finer than anyone can see, and it saves most of the work. */
const part = (v) => Math.round(Math.max(0, Math.min(100, v || 0))) / 100;

const bar = (cls) => el(`div.bar.${cls}`, null, el('i'));

const NOTHING = [0, 0, 0, 0, 0, 0, 0];
const BARE = [0, 0, 0, 0];
const pack = (list, bits) => {
  let n = 0;
  for (let i = 0; i < list.length; i++) n = (n << bits) | list[i];
  return n;
};

/** The little figure: what is hurt, broken, cut, bleeding or bandaged, and what armour covers. */
class Body {
  constructor() {
    this.node = doll();
    this.limbs = [...this.node.querySelector('.limbs').children];
    this.plates = [...this.node.querySelector('.plates').children];
    this.signs = {};
    for (const s of this.node.querySelectorAll('.sign')) (this.signs[s.classList[1]] ??= [])[+s.dataset.r] = s;
    this.seen = [-1, -1, -1, -1, -1];
  }

  set({ doll: state = NOTHING, off = 0, gush = 0, wounds = 0, mended = 0, kit = BARE, worn = BARE }) {
    const { seen } = this;
    const how = pack(state, 2);
    const wears = pack(kit, 2) * 16 + pack(worn, 1);
    if (seen[0] === how && seen[1] === off && seen[2] === gush * 4096 + wounds && seen[3] === mended && seen[4] === wears) return;
    seen[0] = how; seen[1] = off; seen[2] = gush * 4096 + wounds; seen[3] = mended; seen[4] = wears;
    let gone = 0;
    for (let i = 0; i < PART_COUNT; i++) {
      // Without a list of parts a region that is gone is gone altogether; otherwise what is left of it stays.
      if (off & (1 << i)) for (const j of HANGS[i]) gone |= 1 << j;
      else if (!off && state[REGION_OF[i]] === 3) gone |= 1 << i;
    }
    // Armour is a coloured outline on the parts it covers; the collar is a piece of its own.
    for (let i = 0; i <= PART_COUNT; i++) {
      const lost = gone & (1 << (i === PART_COUNT ? 0 : i));
      const slot = lost ? -1 : SLOTS.findIndex((name, j) => GEAR[name][kit[j]]?.covers.includes(i));
      const node = this.limbs[i] || this.plates[i];
      const looks = i === PART_COUNT ? 'collar' : lost ? 'gone' : STATES[Math.min(2, state[REGION_OF[i]])];
      const cls = `${looks}${slot < 0 ? '' : worn[slot] ? ' plated dented' : ' plated'}`;
      if (node.getAttribute('class') !== cls) node.setAttribute('class', cls);
      if (i < PART_COUNT) setClass(this.plates[i], 'on', slot >= 0);
    }
    for (let r = 0; r < REGION_COUNT; r++) {
      let tendon = false;
      let bone = false;
      let wrap = false;
      for (const j of INJURIES) {
        if (j.region !== r || !(wounds & j.bit)) continue;
        if (mended & j.bit) wrap = true;
        else if (j.key === 'tendon') tendon = true;
        else if (j.force === FORCE.CRUSH) bone = true;
      }
      this.sign('tendon', r, tendon);
      this.sign('bone', r, bone);
      this.sign('wrap', r, wrap);
      this.sign('drop', r, gush & (1 << r));
    }
  }

  sign(kind, r, on) {
    const node = this.signs[kind][r];
    if (node) setClass(node, 'on', on);
  }
}

/** Three bolts of Hype. While it is being spent they go out together with the time that is left. */
class Hype {
  constructor() {
    this.all = Array.from({ length: HYPE.max }, bolt);
    this.node = el('div.bolts', null, this.all);
  }

  set(full = 0, hyped = 0) {
    const n = hyped > 0 ? Math.ceil(hyped * HYPE.max * 8) / 8 : full;
    this.all.forEach((b, i) => setVar(b, '--v', Math.max(0, Math.min(1, n - i))));
    setClass(this.node, 'full', full >= HYPE.max || hyped > 0);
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
    this.toss = el('span.toss', null, this.throwCap, el('span', null, 'Throw'));
    this.node = el('div.vitals', null,
      el('div.bars', null, this.blood, this.stamina, el('div.hype', null, this.hype.node, this.hypeCap, this.note)),
      this.body.node, el('div.arm', null, this.icon, el('div.what', null, this.name, this.where, this.toss), this.ammo));
  }

  update(me) {
    show(this.node, !!me && me.alive !== false);
    if (!me) return;
    setVar(this.blood, '--v', part(me.blood));
    setVar(this.stamina, '--v', part(me.stamina));
    setClass(this.blood, 'low', me.blood < LOW);
    setClass(this.stamina, 'low', me.stamina < LOW);
    setClass(this.node, 'brave', me.hyped > 0);
    this.hype.set(me.hype, me.hyped);
    show(this.hypeCap, !!me.spend);
    if (me.spend) setText(this.hypeCap, me.spend);
    const coat = me.weapon === 'fists' ? this.coat : null;
    const weapon = coat ? coat.icon.id : me.weapon;
    show(this.where, coat !== null);
    if (coat) setText(this.where, coat.note);
    setClass(this.icon, 'away', coat !== null);
    if (this.weapon !== weapon) {
      this.weapon = weapon;
      this.icon.replaceChildren(this.ui.picture(weapon, 44));
      this.icon.title = WEAPONS[weapon]?.name || '';
      setText(this.name, WEAPONS[weapon]?.name || '');
    }
    setClass(this.toss, 'on', !!me.toss);
    if (me.toss) setText(this.throwCap, me.toss);
    show(this.ammo, me.maxAmmo > 0);
    setText(this.ammo, me.ammo ?? 0);
    setClass(this.ammo, 'low', !me.ammo);
    const aid = me.aid > 0;
    const hyped = !aid && me.hyped > 0;
    const bleeds = !aid && !hyped && me.gush > 0;
    show(this.note, aid || hyped || bleeds || !!me.slack);
    setText(this.noteText, aid ? 'Bandaging' : hyped ? 'Hyped!' : bleeds ? 'Bleeding' : 'Weak grip');
    setClass(this.note, 'up', hyped);
    setClass(this.note, 'aid', aid);
    setClass(this.note, 'bad', bleeds);
    setVar(this.note, '--v', aid ? Math.round(me.aid * 20) / 20 : 0);
    this.body.set(me);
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
    for (const p of players || []) {
      const r = this.list.rows.get(p.id);
      if (!r) continue;
      setVar(r.blood, '--v', part(p.blood));
      setClass(r.node, 'dead', !p.alive);
    }
  }
}

/** What the Grab key would do, in words: [what, what it costs or how]. Throwing stands beside the weapon instead. */
const DOES = {
  spare: ['Spare them'],
  butt: ['Headbutt', 'Goes through a guard. Slow'],
  take: ['Pick up'],
  stoop: ['Bend down for it', 'Your back is open'],
  aid: ['Hold: first aid', 'Stand still for it'],
};

/** One line below the fight: a key and what it does right now. */
class Prompt {
  constructor() {
    this.cap = el('kbd');
    this.what = el('b');
    this.more = el('small');
    this.node = el('div.prompt', { hidden: true }, this.cap, el('div', null, this.what, this.more));
  }

  /** p: { act, name (of the weapon), cap (what stands on the key) } or null. */
  set(p) {
    const words = p && DOES[p.act];
    show(this.node, !!words);
    if (!words) return;
    setText(this.cap, p.cap);
    setText(this.what, p.name ? `${words[0]}: ${p.name}` : words[0]);
    setText(this.more, words[1] || '');
    setClass(this.node, 'risky', p.act === 'stoop');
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

  /** v: from client/verdict.js, or null. told: out in the streets a board says it to whoever is on the floor. */
  set(v, device) {
    show(this.node, !!v && !(v.lost && this.told));
    if (this.node.hidden) return;
    show(this.both, !v.lost);
    show(this.plea, v.lost);
    setClass(this.node, 'lost', v.lost);
    show(this.fuse.parentNode, v.left !== null);
    if (v.left !== null) setVar(this.fuse, '--v', Math.round(v.left * 100) / 100);
    if (v.lost) {
      setText(this.title, 'You are beaten');
      setText(this.plea, `${v.begs ? 'They heard you.' : device === 'touch' ? 'Tap anything to beg.' : 'Press anything to beg.'} ${v.name || 'The winner'} decides. Leave now and your life is over.`);
      return;
    }
    setText(this.title, v.name ? `${v.name} is beaten` : 'They are beaten');
    setText(this.finish.cap, capOn(device, 'strike'));
    setText(this.finish.what, 'Finish');
    setText(this.finish.brings, v.all ? `Their life is over. You get ${v.all}.` : 'Their life is over. They own nothing you lack.');
    setText(this.mercy.cap, capOn(device, 'grab'));
    setText(this.mercy.what, v.near ? 'Spare' : 'Spare: step closer');
    setText(this.mercy.brings, v.best ? `They live. You get ${v.best}.` : 'They live. People remember that.');
    setClass(this.mercy.node, 'far', !v.near);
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
    this.update({});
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

  update(h) {
    this.vitals.update(h.me);
    this.verdict.set(h.verdict || null, h.device);
    this.prompt.set(h.verdict ? null : h.prompt);
    show(this.fps, h.fps > 0);
    if (h.fps > 0) setText(this.fps, `${Math.round(h.fps)} fps`);
    this.chips.life(h.players);
    setText(this.clock, clockText(h.clock));
    show(this.clock, h.clock !== null && h.clock !== undefined);
    const feds = h.fedsIn !== null && h.fedsIn !== undefined && h.fedsIn <= FEDS_WARNING;
    show(this.feds, feds);
    if (feds) setText(this.feds, h.fedsIn > 0 ? `Feds in ${Math.ceil(h.fedsIn)}` : 'Feds!');
    const t = h.target;
    show(this.foe.node, !!t);
    if (t) {
      setText(this.foe.name, t.name);
      setVar(this.foe.node, '--c', COLORS[t.color]?.hex || '#f4f1e8');
      setVar(this.foe.blood, '--v', part(t.blood));
      setVar(this.foe.stamina, '--v', part(t.stamina));
      setClass(this.foe.node, 'open', t.guardless);
      setClass(this.foe.node, 'brave', t.hyped > 0);
      this.foe.hype.set(t.hype, t.hyped);
      this.foe.body.set(t);
    }
    show(this.watching, !!h.watching);
    if (h.watching) setText(this.watching, `Watching ${h.watching}`);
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
