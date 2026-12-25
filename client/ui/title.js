// The front of the block: the nameplate, your name, and one big button. The character stands beside it in the 3D scene.
import { COLORS, HATS, SKINS } from '../../shared/constants.js';
import { Armour } from './armour.js';
import { el, setClass, setText, show } from './dom.js';
import { glyph, nameplate, tag } from './glyphs.js';
import { cleanName, NAME_MAX, randomLook } from './store.js';

/** Look, colour, skin and armour: tabs beside the character, each opening a tray at their feet. Also used in the lobby. */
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
    const { look } = this.ui;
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

const MAIN = {
  server: ['Join the fight', (ui) => ui.actions.join(ui.look)],
  static: ['Host a game', (ui) => ui.actions.host(ui.look)],
  demo: ['Fight the bots', (ui) => ui.openPractice()],
};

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
    const kind = MAIN[ui.kind] ? ui.kind : 'server';
    const [label, go] = MAIN[kind];
    this.main = el('button.btn.main', { onclick: () => { ui.sound('ui.join'); go(ui); } }, label);
    this.code = kind === 'static' && el('button.btn.plain', { onclick: () => ui.openCode() }, 'Join with a code');
    this.bots = kind !== 'demo' && el('button.btn.plain', { onclick: () => ui.openPractice() }, 'Practise with bots');
    // Somebody new should learn to fight before anything else, so then this comes first and stands out.
    this.drill = el(`button.btn.${ui.fresh ? 'vis' : 'plain'}`, { onclick: () => { ui.sound('ui.join'); ui.actions.drill(); } }, 'Learn to fight', ui.fresh && el('em.new', null, 'New? Start here'));
    this.node = el('section.screen.title', { 'aria-label': 'Title' },
      el('div.panel', null,
        el('div.body', null,
          nameplate(),
          el('div.namefield', null, el('label', null, el('span', null, 'Name'), this.name), ui.rep.badge),
          ui.fresh && el('div.row.pair', null, this.drill, this.bots),
          el('div.row.pair', null, this.main, this.code),
          !ui.fresh && el('div.row', null, this.bots, this.drill),
          el('div.row.small', null,
            el('button.link', { onclick: () => ui.openOptions() }, glyph('gear'), 'Options'),
            el('button.link', { onclick: () => ui.openHelp() }, glyph('help'), 'How to fight'), tag()))),
    );
  }

  update() {
    if (document.activeElement !== this.name) this.name.value = this.ui.look.name;
  }
}

