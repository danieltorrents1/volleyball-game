// The armour tray of the wardrobe: a piece for each of the four slots, what it is good for, and the scales.
import { PART_COUNT } from '../../shared/constants.js';
import { fitKit, GEAR, KITS, letsThrough, SLOTS, weightOf } from '../../shared/gear.js';
import { el, setClass, setText, setVar, show } from './dom.js';
import { doll, glyph } from './glyphs.js';

const NAMES = { head: 'Head', body: 'Body', arms: 'Arms', legs: 'Legs' };
const FORCES = ['Cut', 'Stab', 'Crush'];
const [, LIGHT, FULL] = KITS;
const HEAVIEST = SLOTS.reduce((sum, slot) => sum + Math.max(...GEAR[slot].map((g) => g.weight)), 0);

/** Three small bars: how much of a cut, a stab and a crushing blow is stopped. */
export function stops() {
  const bars = FORCES.map((name) => {
    const bar = el('span.stop', { role: 'img' }, el('i'));
    return { name, bar, row: el('span.force', null, el('small', null, name), bar) };
  });
  const node = el('div.stops', null, bars.map((b) => b.row));
  return {
    node,
    set: (lets) => bars.forEach(({ name, bar }, i) => {
      const kept = Math.round((1 - lets[i]) * 100);
      setVar(bar, '--v', kept / 100);
      setClass(bar, 'poor', kept < 40);
      bar.setAttribute('aria-label', `${name}: stops ${kept} per cent`);
    }),
  };
}

export class Armour {
  constructor(ui) {
    this.ui = ui;
    this.slot = 1;
    this.tabs = SLOTS.map((slot, i) => el('button.slot', { onclick: () => { ui.sound('ui.tap'); this.slot = i; this.update(); } }, NAMES[slot]));
    const step = (d) => () => {
      const kit = [...ui.look.kit];
      const n = GEAR[SLOTS[this.slot]].length;
      kit[this.slot] = (kit[this.slot] + d + n) % n;
      ui.changeLook({ kit }, 'ui.toggle');
    };
    this.name = el('b');
    this.weight = el('small');
    this.blurb = el('p');
    this.stops = stops();
    this.doll = doll();
    this.parts = [...this.doll.querySelector('.limbs').children];
    this.parts.push(this.doll.querySelector('.plates').lastChild); // the collar stands for the neck
    this.total = el('b');
    this.say = el('small');
    this.beam = el('div.beam', null, el('i'), [LIGHT, FULL].map((k) => {
      const tick = el('span.tick', null, el('small', null, k.name.split(' ')[0]));
      tick.style.left = `${(k.budget / HEAVIEST) * 100}%`;
      return tick;
    }));
    this.node = el('div.tray.armour', null,
      el('div.slots', null, this.tabs),
      el('div.piece', null,
        el('button.arrow', { 'aria-label': 'Previous piece', onclick: step(-1) }, glyph('back')),
        el('div', null, this.name, this.weight),
        el('button.arrow', { 'aria-label': 'Next piece', onclick: step(1) }, glyph('next'))),
      el('div.about', null, this.doll, el('div', null, this.blurb, this.stops.node)),
      el('div.scales', null, el('div', null, this.total, this.say), this.beam));
  }

  update() {
    const { look: { kit }, room, screen, budget } = this.ui;
    const piece = GEAR[SLOTS[this.slot]][kit[this.slot]];
    this.tabs.forEach((b, i) => {
      setClass(b, 'on', i === this.slot);
      setClass(b, 'worn', kit[i] > 0);
      b.setAttribute('aria-pressed', String(i === this.slot));
    });
    setText(this.name, piece.name);
    setText(this.weight, `Weight ${piece.weight}${piece.front ? ', front only' : ''}`);
    setText(this.blurb, piece.blurb);
    this.stops.set(piece.weight ? letsThrough(piece) : [1, 1, 1]); // bare skin stops nothing
    for (let i = 0; i <= PART_COUNT; i++) {
      const worn = SLOTS.some((slot, j) => GEAR[slot][kit[j]].covers.includes(i));
      setClass(this.parts[i], 'here', piece.covers.includes(i));
      setClass(this.parts[i], 'worn', worn);
    }
    const sum = weightOf(kit);
    setText(this.total, `Weight ${sum}`);
    setVar(this.beam, '--v', sum / HEAVIEST);
    // Where a fight is set up its rules decide; on the title screen only the two limits are known.
    const here = screen === 'setup' && room;
    let say = sum <= LIGHT.budget ? 'fits any kit' : sum <= FULL.budget ? 'Full kit only' : 'too much for anybody';
    if (here && budget === 0) say = 'No armour in this match';
    else if (here) {
      const fits = fitKit(kit, budget);
      const left = SLOTS.filter((slot, i) => kit[i] > 0 && fits[i] === 0);
      say = left.length ? `Over ${budget}: no ${left.join(', ')}` : `${budget} allowed: all fine`;
    }
    setText(this.say, say);
    setClass(this.beam, 'over', sum > (here ? budget : FULL.budget));
    show(this.say, sum > 0 || !!here);
  }
}
