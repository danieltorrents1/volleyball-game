// The lobby: invite people, see who is here, agree on the rules, start.
import { BOT_LEVELS, COLORS, MAX_PLAYERS, MODES, TEAMS } from '../../shared/constants.js';
import { KITS } from '../../shared/gear.js';
import { due } from '../../shared/life.js';
import { MAPS, MAP_LIST } from '../../shared/maps.js';
import { RANKS } from '../../shared/progress.js';
import { encodeQR } from '../../shared/qr.js';
import { ARMOURY } from '../../shared/weapons.js';
import { choice, el, List, setClass, setText, show } from './dom.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { glyph, signal } from './glyphs.js';
import { plural } from './life-words.js';
import { readyLabel } from './life-ready.js';

const QUIET = 4; // modules of white a scanner needs around the code

/** Draws a QR code as sharp as the screen allows. */
export function drawQR(canvas, text) {
  if (canvas.dataset.text === text) return;
  canvas.dataset.text = text;
  const qr = encodeQR(text);
  const n = qr.size + QUIET * 2;
  const s = Math.max(4, Math.ceil(600 / n));
  canvas.width = canvas.height = n * s;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, n * s, n * s);
  c.fillStyle = '#15131d';
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) c.fillRect((x + QUIET) * s, (y + QUIET) * s, s, s);
}

const bare = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** The notice that tells the people around you how to get in. */
export class Invite {
  constructor(ui) {
    this.ui = ui;
    this.qr = el('canvas.qr', { role: 'img', 'aria-label': 'QR code with the address of this game' });
    this.head = el('p.say');
    this.address = el('strong.address');
    this.more = el('p.fine');
    this.share = el('button.btn.plain.slim', { onclick: () => this.send() }, glyph('share'), el('span', null, 'Send link'));
    this.card = el('div.notice', null, this.qr, el('div.how', null, this.head, this.address, this.more, this.share));
    this.none = el('p.empty', null, 'Nobody can join this one. Just you and the bots.');
    this.node = el('div', null, this.card, this.none);
  }

  set(join) {
    this.join = join;
    show(this.card, !!join);
    show(this.none, !join);
    if (!join) return;
    const code = join.kind === 'code';
    const url = code ? join.url : join.best;
    drawQR(this.qr, url);
    setText(this.head, code ? 'Scan this, or type in the code:' : 'Same Wi-Fi or hotspot? Scan this, or open:');
    setText(this.address, code ? join.code : bare(url));
    setClass(this.address, 'code', code);
    const others = (join.urls || []).filter((u) => u !== join.best).map(bare);
    setText(this.more, code ? bare(url).split('#')[0] : others.length ? `No luck? Try ${others.slice(0, 2).join(' or ')}` : '');
    show(this.share, !!(navigator.share || navigator.clipboard));
  }

  async send() {
    const url = this.join.kind === 'code' ? this.join.url : this.join.best;
    this.ui.sound('ui.tap');
    try {
      if (navigator.share) await navigator.share({ title: 'London Simulator', text: 'Got a game going. Get in here.', url });
      else {
        await navigator.clipboard.writeText(url);
        this.ui.toast('Link copied');
      }
    } catch {
      // They closed the share sheet.
    }
  }
}

const pingBars = (ms) => (ms < 45 ? 4 : ms < 90 ? 3 : ms < 160 ? 2 : 1);

/** Everyone who is in, and buttons to let bots in or throw people out. */
class Players {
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
    const r = { id: p.id, face: el('span.portrait'), name: el('b'), info: el('small'), arms: el('span.brings'), bars: signal() };
    r.star = glyph('star', 'star');
    r.swap = el('button.swap', { onclick: () => { this.ui.sound('ui.toggle'); this.ui.actions.team({ id: r.id, team: r.other }); } }, glyph('swap'));
    r.out = el('button.out', { 'aria-label': 'Remove', onclick: () => this.remove(r) }, glyph('close'), el('span', null, 'Sure?'));
    r.node = el('li.person', null, r.face, el('span.who', null, r.name, r.info), r.arms, r.star, r.bars, r.swap, r.out);
    return r;
  }

  /** Bots go at once; for a person the first tap only asks. */
  remove(r) {
    if (r.bot) {
      this.ui.sound('ui.leave');
      this.ui.actions.removeBot(r.id);
    } else if (r.sure) {
      this.ui.sound('ui.leave');
      this.ui.actions.kick(r.id);
    } else {
      r.sure = true;
      setClass(r.out, 'sure', true);
      setTimeout(() => {
        r.sure = false;
        setClass(r.out, 'sure', false);
      }, 2500);
    }
  }

  update(r, p) {
    const { ui } = this;
    const { room } = ui;
    r.bot = p.bot !== null && p.bot !== undefined;
    ui.setFace(r.face, p, 40);
    setText(r.name, p.name);
    const me = p.id === ui.meId;
    const host = p.id === room.hostId;
    const team = room.settings.mode === 'teams' ? TEAMS[p.team]?.name : null;
    const what = r.bot ? `Bot, ${BOT_LEVELS[p.bot]?.name || 'odd'}` : p.connected === false ? 'Lost signal' : me ? (host ? 'You, the host' : 'You') : host ? 'Host' : 'Ready';
    // In One Life it matters more how long somebody has lasted than how much they have played.
    const title = r.bot || p.connected === false ? '' : `. ${RANKS[p.rank || 0].name}`;
    show(r.arms, !!p.life);
    if (p.life && r.holds !== p.life.weapon) {
      r.holds = p.life.weapon;
      const w = WEAPON_LIST[r.holds];
      r.arms.title = w.name;
      r.arms.replaceChildren(ui.picture(w.key, 96));
    }
    const lasted = p.life && !r.bot && p.connected !== false && `${me ? 'You. ' : ''}${plural(p.life.nights, 'night')}, ${plural(p.life.wins, 'win')}`;
    setText(r.info, lasted || (team ? `${team}. ${what}` : what) + title);
    r.node.style.setProperty('--c', team ? TEAMS[p.team].hex : COLORS[p.color].hex);
    setClass(r.node, 'gone', p.connected === false);
    r.star.toggleAttribute('hidden', !host);
    r.bars.toggleAttribute('hidden', r.bot || host || !(p.ping >= 0));
    r.bars.dataset.n = pingBars(p.ping);
    show(r.out, ui.isHost && !me);
    const moves = !!team && (me || ui.isHost) && 'team' in ui.actions;
    show(r.swap, moves);
    if (moves && r.other !== 1 - p.team) {
      r.other = 1 - p.team;
      r.swap.style.setProperty('--c', TEAMS[r.other].hex);
      r.swap.title = `Move to ${TEAMS[r.other].name}`;
    }
    if (moves) r.swap.setAttribute('aria-label', `Move ${p.name} to ${TEAMS[r.other].name}`);
  }

  refresh() {
    const { room, isHost } = this.ui;
    this.list.set(room.players);
    const full = room.players.length >= MAX_PLAYERS;
    show(this.bots, isHost && !full);
    show(this.full, isHost && full);
  }
}

export const mapName = (key) => (key === 'rotate' ? 'All of them, in turn' : MAPS[key]?.name || key);

/** The council sign with the rules: choices for the host, a plain summary for everybody else. */
class Rules {
  constructor(ui) {
    this.ui = ui;
    const change = (key) => (v) => {
      ui.sound('ui.toggle');
      const patch = { [key]: v };
      if (key === 'mode') patch.target = MODES[v].target;
      ui.actions.settings(patch);
    };
    this.change = change;
    const pairs = (o) => Object.entries(o).map(([k, v]) => [k, v.name]);
    this.mode = choice({ label: 'Game', choices: pairs(MODES), onpick: change('mode'), cls: 'two' });
    this.blurb = el('p.blurb');
    this.targetBox = el('div');
    this.targetHead = el('h3');
    this.map = choice({ label: 'Where', choices: [['rotate', 'Tour of London'], ...MAP_LIST.map((m) => [m.key, m.name])], onpick: change('map'), cls: 'two' });
    this.armsBox = el('div');
    this.arms = choice({ label: 'Weapons', choices: pairs(ARMOURY), onpick: change('arms'), cls: 'two' });
    this.armsBox.append(el('h3', null, 'Weapons'), this.arms.node);
    this.kit = choice({ label: 'Armour', choices: KITS.map((k) => [k.key, k.name]), onpick: change('kit'), cls: 'three' });
    this.kitBlurb = el('p.blurb');
    const wardrobe = () => el('button.btn.plain.slim.own', { onclick: () => ui.openWardrobe('armour') }, glyph('armour'), 'Choose your armour');
    this.own = [wardrobe(), wardrobe()]; // one for the host's board and one for the guests'
    this.stake = el('p.stake', null, 'At stake: if they finish you, everything. If they spare you, your best thing. Walking out costs that too.');
    this.kitBox = el('div', null, el('h3', null, 'Armour'), this.kit.node, this.kitBlurb, this.own[0]);
    this.host = el('div.board', null, el('h3', null, 'Game'), this.mode.node, this.blurb, this.stake, this.targetHead, this.targetBox, this.armsBox,
      this.kitBox, el('h3', null, 'Where'), this.map.node);
    this.gMode = el('strong');
    this.gBlurb = el('p.blurb');
    this.gList = el('ul');
    this.guest = el('div.board.read', null, el('h3', null, 'Tonight'), this.gMode, this.gBlurb, this.gList, this.own[1]);
    this.node = el('div', null, this.host, this.guest);
  }

  refresh() {
    const { isHost, room: { settings: s } } = this.ui;
    const mode = MODES[s.mode] || MODES.last;
    show(this.host, isHost);
    show(this.guest, !isHost);
    const life = s.mode === 'life'; // everybody brings what they own, and one round is one night
    const kit = life ? KITS[0] : KITS.find((k) => k.key === s.kit) || KITS[0];
    for (const b of this.own) show(b, kit.budget > 0);
    if (isHost) {
      this.mode.set(s.mode);
      setText(this.blurb, mode.blurb);
      setText(this.targetHead, mode.unit === 'rounds' ? 'Rounds to win' : mode.unit === 'kills' ? 'Kills to win' : 'Stops on the line');
      if (this.targetOf !== s.mode) {
        this.targetOf = s.mode;
        this.target = choice({ label: 'Target', choices: mode.targets.map((n) => [n, String(n)]), onpick: this.change('target'), cls: 'four' });
        this.targetBox.replaceChildren(this.target.node);
      }
      this.target.set(s.target);
      this.map.set(s.map);
      this.arms.set(s.arms);
      this.kit.set(s.kit);
      setText(this.kitBlurb, kit.budget ? `Everybody may wear up to ${kit.budget} of weight.` : 'No armour. Just your own clothes.');
      show(this.armsBox, s.mode !== 'ladder' && !life);
      for (const node of [this.targetHead, this.targetBox, this.kitBox]) show(node, !life);
      show(this.stake, life);
      return;
    }
    setText(this.gMode, mode.name);
    setText(this.gBlurb, mode.blurb);
    const lines = (life ? [`Where: ${mapName(s.map)}`, this.stake.textContent] : [`First to ${s.target} ${mode.unit}`, `Where: ${mapName(s.map)}`, s.mode !== 'ladder' && `Weapons: ${ARMOURY[s.arms]?.name || s.arms}`, kit.budget ? `Armour: ${kit.name}, up to ${kit.budget} of weight` : 'Armour: none']).filter(Boolean);
    if (this.lines !== lines.join()) {
      this.lines = lines.join();
      this.gList.replaceChildren(...lines.map((t) => el('li', null, t)));
    }
  }
}

export class Lobby {
  constructor(ui) {
    this.ui = ui;
    this.invite = new Invite(ui);
    this.players = new Players(ui);
    this.rules = new Rules(ui);
    const parts = { invite: ['Invite', this.invite], players: ['Players', this.players], rules: ['Rules', this.rules] };
    this.tabs = {};
    this.pages = {};
    for (const [key, [name, part]] of Object.entries(parts)) {
      const count = key === 'players' ? (this.count = el('span.count')) : null;
      this.tabs[key] = el('button.tab', { role: 'tab', onclick: () => { ui.sound('ui.tap'); this.pick(key); } }, name, count);
      this.pages[key] = el(`div.page.${key}`, { role: 'tabpanel' }, el('h2', null, name), part.node);
    }
    this.start = el('button.btn.main', { onclick: () => { ui.sound('ui.ready'); ui.actions.start(); } }, 'Start');
    this.wait = el('p.wait');
    this.ready = el('button.btn.plain', { onclick: () => { ui.sound('ui.tap'); ui.show('ready'); } });
    this.node = el('section.screen.lobby', { 'aria-label': 'Lobby' },
      el('div.panel', null,
        el('header', null,
          el('button.icon', { 'aria-label': 'Leave', title: 'Leave', onclick: () => ui.openLeave() }, glyph('back')),
          el('div.tabs', { role: 'tablist' }, Object.values(this.tabs)),
          el('button.icon', { 'aria-label': 'Options', title: 'Options', onclick: () => ui.openOptions() }, glyph('gear')),
          el('button.icon.wide', { 'aria-label': 'How to fight', title: 'How to fight', onclick: () => ui.openHelp() }, glyph('help'))),
        el('div.body', null, Object.values(this.pages)),
        el('footer', null, this.ready, this.start, this.wait)),
    );
  }

  pick(key) {
    this.page = key;
    for (const k of Object.keys(this.tabs)) {
      setClass(this.tabs[k], 'on', k === key);
      this.tabs[k].setAttribute('aria-selected', String(k === key));
      setClass(this.pages[k], 'on', k === key);
    }
  }

  /** Hosts who are alone need the QR code first; everybody else wants to see who is here. */
  enter() {
    const { ui } = this;
    this.pick(ui.isHost && ui.join && (ui.room?.players.length || 0) < 2 ? 'invite' : 'players');
  }

  refresh() {
    const { ui } = this;
    const { room, isHost } = ui;
    if (!room) return;
    this.players.refresh();
    this.rules.refresh();
    setText(this.count, room.players.length);
    const alone = room.players.length < 2;
    show(this.start, isHost);
    const life = room.settings.mode === 'life';
    show(this.ready, life);
    if (life) setText(this.ready, readyLabel(ui.life.life));
    setClass(this.ready, 'vis', life && due(ui.life.life) > 0);
    setText(this.start, alone ? 'Needs two to fight' : life ? 'Go out' : 'Start the fight');
    this.start.disabled = alone;
    show(this.wait, !isHost);
    const host = room.players.find((p) => p.id === room.hostId);
    setText(this.wait, `Waiting for ${host?.name || 'the host'} to start`);
  }
}
