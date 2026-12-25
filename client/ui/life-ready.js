// Getting ready for a night of One Life: one thing out of three to take, what to wear and carry out of what you own, and
// who waits tonight. The character beside it tries on whatever is looked at. Alone it leads out onto the street; in a
// room with others it is the wardrobe, and the host starts the night.
import { BOT_LEVELS, COLORS } from '../../shared/constants.js';
import { personOf } from '../../shared/cast.js';
import { GEAR, SLOTS, WEIGHT, weightOf } from '../../shared/gear.js';
import { FIRST, LIFE, UPGRADES, choiceName, due, knows, offerOf, streetOf, thingsOf } from '../../shared/life.js';
import { MAPS } from '../../shared/maps.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { el, setClass, setText, show } from './dom.js';
import { glyph } from './glyphs.js';
import { blurbOf, facts, factsOf, knife, plural, shot, sketch, sortOf, whatIs } from './life-words.js';

const PICTURE = 96; // pixels of the pictures, drawn once and shown at any size
const ROWS = [['Weapon', -1], ['Head', 0], ['Body', 1], ['Arms', 2], ['Legs', 3]];
const ROUND = ['', ' Second time round: everybody is harder.', ' Third time round: harder still.'];

/** One of the three. The first press looks at it, the second takes it: there is no way back. */
function card(ui, c, onlook) {
  const what = whatIs(c);
  const node = el('button.card', { onclick: () => onlook(c) },
    el('span.top', null, shot(ui, what, PICTURE), el('span.names', null, el('b', null, what.name), el('small', null, sortOf(what)))),
    !what.upgrade && facts(what), el('span.blurb', null, blurbOf(what)), el('span.take', null, 'Choose'));
  return { c, node, take: node.lastChild };
}

export class Ready {
  constructor(ui) {
    this.ui = ui;
    this.looked = null; // the choice that has been looked at, but not taken
    this.title = el('h1');
    this.record = el('p');
    this.offer = el('div.cards');
    this.next = el('p.next');
    this.offerBox = el('section.offer', null, el('h2', null, 'Pick one of three'), this.offer);
    this.rows = el('div.owned');
    this.hint = el('p.hint', { 'aria-live': 'polite' });
    this.load = el('small');
    this.known = el('ul.known');
    this.knownBox = el('section.learned', null, el('h2', null, 'Learned'), this.known);
    this.where = el('b');
    this.foes = el('ul.foes');
    this.warn = el('p');
    this.nightBox = el('section.tonight', null, el('h2', null, 'Tonight'), this.where, this.foes, this.warn);
    this.go = el('button.btn.main', { onclick: () => this.out() }, 'Go out');
    this.wait = el('p.wait');
    this.node = el('section.screen.life.ready', { 'aria-label': 'Getting ready' },
      el('div.panel', null,
        el('header', null, el('button.icon', { 'aria-label': 'Back', title: 'Back', onclick: () => this.back() }, glyph('back')), el('div.head', null, this.title, this.record)),
        el('div.body', null, this.offerBox, this.next,
          el('div.halves', null, el('section.yours', null, el('h2', null, 'What you take', this.load), this.rows, this.hint, this.knownBox), this.nightBox)),
        el('footer', null, this.go, this.wait)));
  }

  /** Alone, or with others in a room? */
  get alone() { return !this.ui.room; }

  enter() {
    this.looked = null;
    this.key = this.foesKey = '';
    this.refresh();
    this.node.querySelector('.body').scrollTo(0, 0);
    if (!this.ui.touch) (this.offerBox.hidden ? this.go : this.cards[0].node).focus({ preventScroll: true });
  }

  back() {
    this.ui.sound('ui.back');
    if (this.looked !== null) this.ui.actions.dress(); // back into their own things
    this.ui.show(this.alone ? 'title' : 'lobby');
  }

  out() {
    const { ui } = this;
    ui.sound('ui.ready');
    if (this.alone) ui.actions.street(ui.look);
    else ui.actions.start();
  }

  look(c) {
    const { ui } = this;
    if (this.looked === c) {
      this.looked = null;
      ui.sound('ui.join');
      ui.life.pick(c);
      const left = this.cards.find((o) => o.node.isConnected);
      (this.offerBox.hidden ? this.go : left.node).focus({ preventScroll: true });
      return;
    }
    ui.sound('ui.toggle');
    this.looked = c;
    this.#mark();
    ui.actions.dress(ui.life.with(c));
  }

  #mark() {
    for (const { c, node, take } of this.cards) {
      setClass(node, 'on', c === this.looked);
      node.setAttribute('aria-pressed', String(c === this.looked));
      setText(take, c === this.looked ? 'Take it' : 'Choose');
    }
  }

  refresh() {
    const { ui } = this;
    const { life } = ui.life;
    this.#tonight(life);
    this.#button(life);
    const key = JSON.stringify(life);
    if (key === this.key) return; // a rebuilt card would lose the finger that is on it
    this.key = key;
    setText(this.title, `Night ${life.nights + 1}`);
    setText(this.record, life.nights ? `${plural(life.wins, 'win')}, ${life.kills} finished, ${life.spared} spared` : 'A new life. A kitchen knife, and nothing to lose');
    this.#offer(life);
    this.#owned(life);
  }

  #button(life) {
    const { ui } = this;
    const host = ui.room?.players.find((p) => p.id === ui.room.hostId);
    const start = this.alone || ui.isHost;
    show(this.go, start);
    show(this.wait, !start);
    const few = !this.alone && ui.room.players.length < 2;
    this.go.disabled = (this.alone && due(life) > 0) || few;
    setText(this.go, this.alone && due(life) > 0 ? 'Pick one of the three first' : few ? 'Needs two to fight' : 'Go out');
    setText(this.wait, `Waiting for ${host?.name || 'the host'} to go out`);
  }

  #offer(life) {
    const open = due(life) > 0;
    show(this.offerBox, open);
    this.cards = open ? offerOf(life).map((c) => card(this.ui, c, (n) => this.look(n))) : [];
    this.offer.replaceChildren(...this.cards.map((c) => c.node));
    if (this.looked !== null && !this.cards.some((c) => c.c === this.looked)) this.looked = null;
    this.#mark();
    const then = offerOf(life, open ? 1 : 0);
    show(this.next, then.length > 0);
    this.next.replaceChildren(el('b', null, open ? 'Next time' : 'After tonight'), ` ${then.map(choiceName).join(', ')}`);
  }

  // What they own, by slot. The one that is worn or carried is marked; pressing another one swaps them.
  #owned(life) {
    const { ui } = this;
    const things = thingsOf(life);
    this.rows.replaceChildren(...ROWS.map(([name, slot]) => {
      const mine = things.filter((t) => t.slot === slot).map((t) => whatIs(t.id));
      if (slot < 0) mine.unshift(knife);
      else if (!mine.length) return null;
      const now = slot < 0 ? life.weapon : life.kit[slot];
      const put = (n) => {
        ui.sound('ui.toggle');
        const kit = [...life.kit];
        if (slot >= 0) kit[slot] = n;
        ui.life.wear(kit, slot < 0 ? n : life.weapon);
        this.rows.querySelector(`[data-key="${slot}/${n}"]`)?.focus({ preventScroll: true });
      };
      return el('div.slotrow', { role: 'group', 'aria-label': name }, el('span.slotname', null, name), el('div.things', null, mine.map((what) => {
        const on = what.n === now;
        // Armour comes off by pressing it again; hands are never empty.
        const b = el(`button.thing${on ? '.on' : ''}`, { 'aria-pressed': String(on), onclick: () => (!on ? put(what.n) : slot >= 0 && put(0)) }, shot(ui, what, PICTURE), el('span', null, what.name));
        b.dataset.key = `${slot}/${what.n}`;
        b.onpointerenter = b.onfocus = () => this.#tell(what);
        return b;
      })));
    }).filter(Boolean));
    const weight = weightOf(life.kit) * LIFE.ease * WEIGHT.run * 100;
    setText(this.load, weight ? `Armour slows you by ${+weight.toFixed(1)}%` : '');
    this.#tell(life.weapon === FIRST ? knife : { key: '', name: WEAPON_LIST[life.weapon].name, weapon: WEAPON_LIST[life.weapon] });
    const learned = UPGRADES.filter((_, i) => knows(life, i));
    show(this.knownBox, learned.length > 0);
    this.known.replaceChildren(...learned.map((u) => el('li', null, sketch(u.key), el('span', null, el('b', null, u.name), el('small', null, u.text)))));
  }

  #tell(what) {
    setText(this.hint, `${what.name}. ${factsOf(what).map(([name, n], i) => `${i ? name[0].toLowerCase() + name.slice(1) : name} ${n}`).join(', ')}.`);
  }

  // Who waits on the street, or who else is in the room, and with what: that decides what to carry.
  #tonight(life) {
    const { ui } = this;
    const { room } = ui;
    const night = this.alone && streetOf(life.wins);
    const colors = COLORS.map((_, i) => i).filter((i) => i !== ui.look.color);
    const foes = night
      ? night.who.map((f, i) => {
        const { hat = 0, skin = 0 } = personOf(f.name) || {};
        return { name: f.name, say: BOT_LEVELS[f.level].name, color: colors[i], hat, skin, life: f.life };
      })
      : room.players.filter((p) => p.id !== ui.meId && p.life).map((p) => ({ ...p, say: p.bot === null ? `${plural(p.life.nights, 'night')}, ${plural(p.life.wins, 'win')}` : BOT_LEVELS[p.bot].name }));
    const map = night ? night.map : room.next;
    const key = JSON.stringify([map, foes.map((f) => [f.name, f.color, f.hat, f.skin, f.life])]);
    if (key === this.foesKey) return;
    this.foesKey = key;
    if (night) ui.actions.expect(map);
    setText(this.where, MAPS[map]?.name || '');
    this.foes.replaceChildren(...foes.map((f) => {
      const face = el('span.portrait');
      face.style.setProperty('--c', COLORS[f.color].hex);
      ui.setFace(face, { ...f, kit: f.life.kit }, 64);
      const worn = SLOTS.map((slot, s) => f.life.kit[s] && GEAR[slot][f.life.kit[s]]).filter(Boolean);
      return el('li', null, face, el('div', null, el('b', null, f.name), el('small', null, f.say)),
        el('ul.carries', null, [WEAPON_LIST[f.life.weapon], ...worn].map((g) => el('li', { title: g.name }, ui.picture(g.key, PICTURE), el('span', null, g.name)))));
    }));
    const round = night ? Math.min(Math.floor(life.wins / 10), ROUND.length - 1) : 0;
    setText(this.warn, (!night ? '' : night.boss ? 'Nobody has got past here without a plan.' : foes.length > 1 ? 'Two of them, and not friends of each other.' : '') + ROUND[round]);
    show(this.warn, !!this.warn.textContent);
    setClass(this.foes, 'many', foes.length > 2);
  }
}

/** What the button that leads here says: is there something to choose? */
export const readyLabel = (life) => (due(life) > 0 ? 'Get ready: pick one of three' : 'What you wear and carry');
