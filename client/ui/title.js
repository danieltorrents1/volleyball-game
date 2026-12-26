// The front of the block: One Life first, then everything else there is to do. The character stands beside it in the 3D
// scene, in what they really own.
import { COLORS, HATS, SKINS } from '../../shared/constants.js';
import { GEAR, SLOTS } from '../../shared/gear.js';
import { money, small } from '../../shared/blocks.js';
import { atHome } from '../../shared/indoors.js';
import { FIRST, isFresh } from '../../shared/life.js';
import { fitStreet } from '../../shared/trade.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { Armour } from './armour.js';
import { el, setClass, setText, show } from './dom.js';
import { glyph, nameplate } from './glyphs.js';
import { knife, plural } from './life-words.js';
import { cleanName, load, NAME_MAX, randomLook } from './store.js';

/** Look, colour, skin and armour: tabs beside the character, each opening a tray at their feet. Also used where a fight is set up. */
export class Wardrobe {
  constructor(ui) {
    this.ui = ui;
    this.open = 'hat';
    const tab = (key, name, icon) => el('button.tab', { title: name, 'aria-label': name, onclick: () => this.pick(key) }, icon);
    this.paint = el('span.dab', null, glyph('can'));
    this.face = el('span.dab.face');
    this.tabs = {
      hat: tab('hat', 'Look', glyph('puffer')),
      color: tab('color', 'Colour', this.paint),
      skin: tab('skin', 'Skin', this.face),
      armour: tab('armour', 'Armour', glyph('armour')),
    };
    const dice = el('button.tab.dice', { title: 'Random look', 'aria-label': 'Random look', onclick: () => ui.changeLook(randomLook(), 'ui.toggle') }, glyph('dice'));
    this.hatName = el('b');
    const step = (d) => () => ui.changeLook({ hat: (ui.look.hat + d + HATS.length) % HATS.length }, 'ui.toggle');
    const swatches = (key, list) => list.map((c, i) => {
      const b = el('button.swatch', { title: c.name || `Skin ${i + 1}`, 'aria-label': c.name || `Skin ${i + 1}`, onclick: () => ui.changeLook({ [key]: i }, 'ui.toggle') }, el('i'));
      b.style.setProperty('--c', c.hex || c);
      return b;
    });
    this.colors = swatches('color', COLORS);
    this.skins = swatches('skin', SKINS);
    this.armour = new Armour(ui);
    this.trays = {
      hat: el('div.tray.hats', null, el('button.arrow', { 'aria-label': 'Previous look', onclick: step(-1) }, glyph('back')), this.hatName, el('button.arrow', { 'aria-label': 'Next look', onclick: step(1) }, glyph('next'))),
      color: el('div.tray.colors', null, this.colors),
      skin: el('div.tray.skins', null, this.skins),
      armour: this.armour.node,
    };
    this.rail = el('div.rail', null, Object.values(this.tabs), dice);
    this.node = el('div.wardrobe', null, this.rail, Object.values(this.trays));
    this.update();
  }

  /** Tapping the open tab again puts the tray away. */
  pick(key) {
    this.open = this.open === key ? null : key;
    this.ui.sound('ui.tap');
    this.update();
    this.ui.moved();
  }

  update() {
    const { look, room, budget } = this.ui;
    // Armour is chosen here for matches that allow some. In One Life it is owned, and put on while getting ready.
    const armour = !!room && room.settings.mode !== 'life' && budget > 0;
    show(this.tabs.armour, armour);
    if (!armour && this.open === 'armour') this.open = null;
    for (const key of Object.keys(this.tabs)) {
      setClass(this.tabs[key], 'on', this.open === key);
      this.tabs[key].setAttribute('aria-expanded', String(this.open === key));
      show(this.trays[key], this.open === key);
    }
    setText(this.hatName, HATS[look.hat % HATS.length].name);
    this.paint.style.color = COLORS[look.color].hex;
    this.face.style.background = SKINS[look.skin];
    this.colors.forEach((b, i) => setClass(b, 'on', i === look.color));
    if (this.open === 'armour') this.armour.update();
    this.skins.forEach((b, i) => setClass(b, 'on', i === look.skin));
  }
}

export class Title {
  constructor(ui) {
    this.ui = ui;
    this.name = el('input', {
      type: 'text', maxLength: NAME_MAX, value: ui.look.name, spellcheck: false, autocomplete: 'off', enterKeyHint: 'done',
      autocapitalize: 'words', 'aria-label': 'Your name', placeholder: 'Your name',
      oninput: () => ui.changeLook({ name: cleanName(this.name.value) || 'No Name' }),
      onfocus: () => this.name.select(),
      onkeydown: (e) => e.key === 'Enter' && this.name.blur(),
      onblur: () => (this.name.value = ui.look.name),
    });
    const door = (label, go) => el('button.btn.plain', { onclick: () => { ui.sound('ui.join'); go(); } }, label);
    this.record = el('p.record');
    this.best = el('small');
    this.things = el('ul.carried');
    this.go = el('button.btn.plain', { onclick: () => { ui.sound('ui.join'); ui.show('ready'); } });
    this.life = el('div.onelife', null, el('header', null, el('h1', null, 'One Life'), this.best), this.record, this.things, this.go);
    // The first and biggest door of all: the open town.
    this.have = el('small');
    this.home = el('p.record');
    this.out = el('button.btn.main', { onclick: () => { ui.sound('ui.join'); ui.actions.town(); } });
    this.streets = el('div.onelife.thestreets', null, el('header', null, el('h1', null, 'The Streets'), this.have), this.home, this.out);
    this.node = el('section.screen.life.title', { 'aria-label': 'Title' },
      el('div.panel', null,
        el('div.body', null,
          nameplate(),
          this.streets,
          this.life,
          el('div.row', null, door('Fight against bots', () => ui.actions.setup()), door('Learn to fight', () => ui.actions.drill())),
          el('div.foot', null,
            el('div.namefield', null, el('label', null, el('span', null, 'Name'), this.name), ui.rep.badge),
            el('button.link', { title: 'Options', onclick: () => ui.openOptions() }, glyph('gear'), el('span', null, 'Options')),
            el('button.link', { title: 'How to fight', onclick: () => ui.openHelp() }, glyph('help'), el('span', null, 'How to fight'))))),
    );
  }

  enter() {
    this.refresh();
    if (!this.ui.touch) this.out.focus({ preventScroll: true });
  }

  update() {
    if (document.activeElement !== this.name) this.name.value = this.ui.look.name;
  }

  // What one has in the streets, in one line: on oneself, and at home.
  #streets() {
    const kept = load('street');
    const save = kept === null ? null : fitStreet(kept);
    const known = save !== null && (save.age > 1 || save.stats.earned > 0 || save.stats.lives > 0);
    setText(this.have, known ? `${money(save.cash)} on you` : '');
    setText(this.home, known ? `At home: ${small(atHome(save))}.` : 'A town to walk about in: work, trade, fight, find a crew, do up a place of your own.');
    setText(this.out, known ? 'Back to town' : 'Step out of the station');
  }

  /** The life as it stands. */
  refresh() {
    const { ui } = this;
    this.#streets();
    const { life, best, past } = ui.life;
    const fresh = isFresh(life);
    // Somebody who has never played gets the whole game in one breath.
    setText(this.record, !fresh ? `${plural(life.nights, 'night')}, ${plural(life.wins, 'win')}, ${life.kills} finished, ${life.spared} spared`
      : past.length ? 'A new life. A kitchen knife, and nothing to lose.'
        : 'Night after night against whoever waits out there, until somebody finishes you.');
    setText(this.best, best ? `Best: ${plural(best.wins, 'win')}` : '');
    const carried = [life.weapon === FIRST ? knife : { key: WEAPON_LIST[life.weapon].key, name: WEAPON_LIST[life.weapon].name },
      ...SLOTS.map((slot, i) => life.kit[i] > 0 && GEAR[slot][life.kit[i]]).filter(Boolean)];
    show(this.things, !fresh);
    this.things.replaceChildren(...carried.map((g) => el('li', { title: g.name }, ui.picture(g.key, 96), el('span', null, g.name))));
    setText(this.go, fresh ? 'Start a life' : `Go out, night ${life.nights + 1}`);
  }
}
