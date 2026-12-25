// Boards that come down over whatever is on screen: options, help, practice, code entry, pause.
import { BOT_LEVELS, MAX_PLAYERS } from '../../shared/constants.js';
import { BUTT, COUNTER, DUCK, GUARD, KICK, PUFF, SHAVE, STEP } from '../../shared/fighter.js';
import { GEAR, KITS, SLOTS, STUFF, WEIGHT } from '../../shared/gear.js';
import { AID, BOTTLE } from '../../shared/injury.js';
import { stops } from './armour.js';
import { choice, el, setText, show } from './dom.js';
import { glyph, picture } from './glyphs.js';
import { Invite } from './lobby.js';
import { save } from './store.js';

const CODE_LENGTH = 4;

const GORE = [['red', 'Red'], ['confetti', 'Confetti'], ['off', 'None']];
const QUALITY = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
const SIZES = [[0.85, 'Small'], [1, 'Normal'], [1.15, 'Big'], [1.3, 'Huge']];
const ON_OFF = [[true, 'On'], [false, 'Off']];

function slider(ui, key, name) {
  const out = el('output');
  const input = el('input', {
    type: 'range', min: 0, max: 100, step: 5, 'aria-label': name,
    oninput: () => { ui.changeOptions({ [key]: input.value / 100 }); paint(); },
    onchange: () => ui.sound('ui.toggle'),
  });
  const paint = () => {
    setText(out, `${input.value}`);
    input.style.setProperty('--v', input.value / 100);
  };
  input.value = Math.round(ui.options[key] * 100);
  paint();
  return el('label.setting.slide', null, el('span', null, name), input, out);
}

const nearest = (list, v) => list.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[0];
const pick = (ui, key, name, choices) => el('div.setting', null, el('span', null, name), choice({
  label: name, choices, value: typeof choices[0][0] === 'number' ? nearest(choices, ui.options[key]) : ui.options[key],
  onpick: (v) => { ui.changeOptions({ [key]: v }); ui.sound('ui.toggle'); },
}).node);

export const optionsSheet = (ui) => ({
  title: 'Options',
  body: [
    slider(ui, 'master', 'Volume'), slider(ui, 'sfx', 'Fight sounds'), slider(ui, 'music', 'Music'), slider(ui, 'voice', 'Announcer'),
    pick(ui, 'gore', 'Blood', GORE),
    slider(ui, 'shake', 'Shaking'),
    pick(ui, 'quality', 'Picture', QUALITY),
    pick(ui, 'help', 'Control hints', ON_OFF),
    ui.touch && pick(ui, 'buttons', 'Button size', SIZES),
    ui.touch && pick(ui, 'leftHanded', 'Thumbs', [[false, 'Right-handed'], [true, 'Left-handed']]),
    ui.touch && 'vibrate' in navigator && pick(ui, 'vibrate', 'Buzzing', ON_OFF),
  ],
});

// ---- How to fight. Every number comes from the rules themselves, so this cannot go out of date.

const DEVICES = [['touch', 'Touch'], ['keys', 'Mouse and keys'], ['pad', 'Gamepad']];
/** What the buttons are called on each device, and the pictures that go with them. */
const CALLED = {
  touch: { block: 'Block', dodge: 'Dodge', grab: 'Grab', nerve: 'Hype' },
  keys: { block: 'the right button', dodge: 'Space', grab: 'E', nerve: 'C' },
  pad: { block: 'LT', dodge: 'A', grab: 'X', nerve: 'B' },
};
const DODGE = 'Tap while walking: a quick step. Tap standing still: a duck';
const GRAB = 'Picks up what is near. Nothing there? You throw what you hold';
const BASICS = {
  touch: (left) => [
    ['walkTouch', 'Walk', `${left ? 'Right' : 'Left'} thumb`],
    ['slashTouch', 'Slash', 'Swipe across the part you want off'],
    ['tapTouch', 'Stab or shoot', 'Tap the exact spot'],
    ['holdTouch', 'Heavy blow', 'Hold, then swipe or let go'],
    ['blockTouch', 'Block', 'Hold it. Drag to cover one side, down for the legs'],
    ['leapTouch', 'Dodge', DODGE],
    ['grabTouch', 'Grab', GRAB],
  ],
  keys: () => [
    ['walkKeys', 'Walk', 'W A S D'],
    ['slashMouse', 'Slash', 'Drag across the part you want off'],
    ['tapMouse', 'Stab or shoot', 'Click the exact spot'],
    ['holdMouse', 'Heavy blow', 'Hold, then drag or let go'],
    ['blockMouse', 'Block', 'Right button or Shift. Drag to cover one side, down for the legs'],
    ['leapKeys', 'Dodge', DODGE],
    ['grabKeys', 'Grab', GRAB],
    ['switchKeys', 'Next enemy', 'If you have a choice'],
  ],
  pad: () => [
    ['walkPad', 'Walk', 'Left stick'],
    ['slashPad', 'Slash', 'Flick the right stick the way you want to cut'],
    ['tapPad', 'Stab or shoot', 'Tap RT'],
    ['holdPad', 'Heavy blow', 'Hold RT, then let go'],
    ['blockPad', 'Block', 'Hold LT. The right stick covers one side, down for the legs'],
    ['leapPad', 'Dodge', DODGE],
    ['grabPad', 'Grab', `X or Y. ${GRAB}`],
    ['switchPad', 'Next enemy', 'If you have a choice'],
  ],
};
const share = (n) => (n === 0.5 ? 'half a bolt' : n === 1 ? 'a whole one' : `${n} bolts`);
const TRICKS = (b) => [
  ['parry', 'Parry', `Press ${b.block} at most ${GUARD.parry} s before the blow lands: they lose their balance. Within ${GUARD.spotOn} s it is spot on, and they reel for longer.`],
  ['counter', 'Counter-cut', `Slash quickly at most ${COUNTER.window} s before their blow lands, towards the side it comes from. Theirs is knocked aside, yours carries on.`],
  ['shave', 'Close shave', `Dodge late, so that the blow only just misses. For ${SHAVE.lasts} s your answer comes quicker.`],
  ['duck', 'Duck and hop', `Standing still, tap ${b.dodge} to duck high cuts for ${DUCK.time} s. Hold it longer than ${STEP.hold} s to hop over low ones.`],
  ['butt', 'Headbutt', `${b.grab} when you are nose to nose, about ${BUTT.range.toFixed(1)}\u00a0m. Beats any guard, but takes ${BUTT.windup} s: step back if you see it coming.`],
  ['kick', 'Dropkick', `Walk at them and hold ${b.dodge}, from within ${KICK.range}\u00a0m. It beats a guard. Miss, and you are on the floor.`],
  ['aid', 'First aid', `Hold ${b.grab} when nobody is near. Each wound takes ${AID.takes} s, the worst first. Any blow interrupts it.`],
  ['hype', 'Hype', `Lightning bolts, earned by skill: a parry, close shave or headbutt is ${share(BOTTLE.parry)}, spot on or a counter-cut ${share(BOTTLE.spotOn)}. With all ${BOTTLE.max}, press ${b.nerve} and you are hyped for ${BOTTLE.lasts} s: injuries do not slow you, nothing bleeds, and it ends a stagger.`],
];
const HARM = [
  ['cuts', 'Cuts', 'Sever tendons. Arm: weak grip, and a parry knocks the weapon away. Leg: slow feet. Keep at it and the limb comes off.'],
  ['stabs', 'Stabs', 'Open arteries, gut and lung. Arteries and gut bleed until somebody ties them off, so first aid or a quick win.'],
  ['crushes', 'Crushing blows', 'Bats, fists and boots break bones and ribs: weak blows, costly dodges, less stamina. The best answer to armour.'],
];
const DEADLY = [
  ['Neck.', 'Cut it through. The head is off, bruv.'],
  ['Heart.', 'One charged stab, a little to their left.'],
  ['Brain.', 'Stabs and shots to the head add up.'],
  ['Out cold.', 'So do knocks on the head, but those wear off.'],
];
const PER_CENT = (n) => `${+(n * 100).toFixed(1)}%`;
const PIECES = SLOTS.flatMap((slot) => GEAR[slot]).filter((g) => g.weight);
/** [name, what it lets through, which pieces]: the three stuffs, then the pieces that are a law unto themselves. */
const STUFFS = [
  ...[['padding', 'Padding'], ['mail', 'Mail'], ['plate', 'Plate']].map(([key, name]) => [name, STUFF[key].lets, PIECES.filter((g) => g.stuff === key && !g.lets).map((g) => g.name).join(', ')]),
  ...PIECES.filter((g) => g.lets).map((g) => [g.name, g.lets, g.blurb]),
];

const moves = (list, cls = '') => el(`ul.moves${cls}`, null, list.map(([pic, name, how]) => el('li', null, picture(pic), el('div', null, el('strong', null, name), el('span', null, how)))));

const PAGES = {
  basics: ['Basics', (ui, device) => [
    moves(BASICS[device](ui.options.leftHanded)),
    el('p.wise', null, `The blue bar is stamina. Blows, blocks and dodges cost some, and it comes back ${PUFF.wait} s after the last. Run out and it is peak for you.`),
  ]],
  tricks: ['Tricks', (ui, device) => [el('h3', null, 'Tricks that win fights'), moves(TRICKS(CALLED[device]), '.long')]],
  harm: ['What hurts', () => [
    el('h3', null, 'What hurts how'),
    moves(HARM, '.long'),
    el('h3', null, 'The four deadly places'),
    el('div.deadly', null, picture('deadly'), el('ol.tips', null, DEADLY.map(([a, b]) => el('li', null, el('strong', null, a), ` ${b}`)))),
    el('p.wise', null, 'Or you just bleed out. Eat a doner: it heals you and grows back a limb. Nobody asks how.'),
  ]],
  armour: ['Armour', () => [
    el('p', null, `The host sets the limit: ${KITS.filter((k) => k.budget).map((k) => `${k.name} ${k.budget}`).join(', ')} of weight. Pick your pieces in the wardrobe beside your character.`),
    el('h3', null, 'What it stops'),
    el('div.stuffs', null, STUFFS.map(([name, lets, worn]) => {
      const bars = stops();
      bars.set(lets);
      return el('div', null, el('strong', null, name), bars.node, el('small', null, worn));
    })),
    el('h3', null, 'What it costs'),
    el('ol.tips', null, [
      ['Weight.', `Each point: ${PER_CENT(WEIGHT.run)} slower, ${PER_CENT(WEIGHT.regen)} slower stamina, quick steps cost ${PER_CENT(WEIGHT.step)} more.`],
      ['Gaps.', 'Bare places stay bare. Some pieces only cover the front.'],
      ['Wear.', 'What it stops still costs you stamina, and battered pieces fall off.'],
    ].map(([a, b]) => el('li', null, el('strong', null, a), ` ${b}`))),
  ]],
};

export function helpSheet(ui) {
  let page = 'basics';
  let device = ui.touch ? 'touch' : 'keys';
  const box = el('div.chapter');
  const paint = () => {
    show(devices.node, page === 'basics' || page === 'tricks');
    box.replaceChildren(...PAGES[page][1](ui, device));
    box.parentNode?.scrollTo(0, 0);
  };
  const pages = choice({ label: 'Chapter', choices: Object.entries(PAGES).map(([key, [name]]) => [key, name]), value: page, onpick: (v) => { page = v; ui.sound('ui.tap'); paint(); }, cls: 'chapters' });
  const devices = choice({ label: 'Controls', choices: DEVICES, value: device, onpick: (v) => { device = v; ui.sound('ui.toggle'); paint(); }, cls: 'devices' });
  paint();
  return { title: 'How to fight', wide: true, tabs: pages.node, body: [devices.node, box] };
}

export function practiceSheet(ui) {
  const p = ui.practice;
  const counts = Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => [i + 1, String(i + 1)]);
  const set = (key) => (v) => { p[key] = v; ui.sound('ui.toggle'); };
  return {
    title: 'Practise with bots',
    body: [
      el('h3', null, 'How hard?'),
      choice({ label: 'How hard', choices: BOT_LEVELS.map((b, i) => [i, b.name]), value: p.level, onpick: set('level'), cls: 'four' }).node,
      el('h3', null, 'How many?'),
      choice({ label: 'How many', choices: counts, value: p.count, onpick: set('count'), cls: 'seven' }).node,
    ],
    foot: el('button.btn.main', { onclick: () => {
      save('practice', p);
      ui.sound('ui.join');
      ui.closeSheet();
      ui.actions.practise(ui.look, { level: p.level, count: p.count });
    } }, 'Fight'),
  };
}

export function codeSheet(ui, code = '') {
  const go = el('button.btn.main', { disabled: true, onclick: () => send() }, 'Join');
  const clean = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
  const input = el('input.codefield', {
    type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: CODE_LENGTH + 2, enterKeyHint: 'go',
    'aria-label': 'Game code', placeholder: 'KXQP', value: clean(code),
    oninput: () => {
      input.value = clean(input.value);
      go.disabled = input.value.length !== CODE_LENGTH;
    },
    onkeydown: (e) => e.key === 'Enter' && !go.disabled && send(),
  });
  go.disabled = input.value.length !== CODE_LENGTH;
  const send = () => {
    ui.sound('ui.join');
    ui.closeSheet();
    ui.actions.joinCode(input.value, ui.look);
  };
  return { title: 'Join with a code', body: [el('p', null, 'Type the four letters. The host has them on screen.'), input], foot: go, focus: input };
}

export function pauseSheet(ui) {
  const item = (cls, text, fn) => el(`button.btn.${cls}`, { onclick: () => { ui.sound('ui.tap'); fn(); } }, text);
  const invite = ui.join && new Invite(ui);
  invite?.set(ui.join);
  return {
    title: 'Hold tight',
    small: !invite,
    wide: !!invite,
    body: [el('div.pause', null,
      el('div.stack', null,
        item('main', 'Back to it', () => ui.closeSheet()),
        item('plain', 'How to fight', () => ui.openHelp()),
        item('plain', 'Options', () => ui.openOptions()),
        ui.isHost && ui.room && item('plain', 'End the match', () => { ui.closeSheet(); ui.actions.stop(); }),
        item('plain', 'Leave', () => ui.openLeave())),
      invite?.node)],
  };
}

export const leaveSheet = (ui) => ({
  title: 'Leaving?',
  small: true,
  body: [el('p', null, !ui.isHost || !ui.room?.players.some((p) => p.id !== ui.meId && (p.bot === null || p.bot === undefined))
    ? 'Say less. Your spot goes to somebody else.'
    : ui.join?.kind === 'code' ? 'This phone runs the game. If you go, it closes for everybody.'
      : 'You are the host. If you go, somebody else becomes the host.')],
  foot: el('div.row', null,
    el('button.btn.plain', { onclick: () => ui.closeSheet() }, 'Stay'),
    el('button.btn.main', { onclick: () => { ui.sound('ui.leave'); ui.closeSheet(true); ui.actions.leave(); } }, 'Leave')),
});

/** The frame every board hangs in. */
export function frame(ui, { title, tabs, body, foot, wide, small }) {
  return el(`div.sheet${wide ? '.wide' : ''}${small ? '.narrow' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabIndex: -1 },
    el('header', null, el('h2', null, title), el('button.icon', { 'aria-label': 'Close', title: 'Close', onclick: () => { ui.sound('ui.back'); ui.closeSheet(); } }, glyph('close'))),
    tabs,
    el('div.body', null, body),
    foot && el('footer', null, foot));
}
