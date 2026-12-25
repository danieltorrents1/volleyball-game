// Boards that come down over whatever is on screen: options, help, practice, code entry, pause.
import { BOT_LEVELS, MAX_PLAYERS } from '../../shared/constants.js';
import { choice, el, setText } from './dom.js';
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
    slider(ui, 'master', 'Volume'), slider(ui, 'sfx', 'Clanging'), slider(ui, 'music', 'Music'), slider(ui, 'voice', 'Announcer'),
    pick(ui, 'gore', 'Blood', GORE),
    slider(ui, 'shake', 'Shaking'),
    pick(ui, 'quality', 'Picture', QUALITY),
    pick(ui, 'help', 'Control hints', ON_OFF),
    ui.touch && pick(ui, 'buttons', 'Button size', SIZES),
    ui.touch && pick(ui, 'leftHanded', 'Thumbs', [[false, 'Right-handed'], [true, 'Left-handed']]),
    ui.touch && 'vibrate' in navigator && pick(ui, 'vibrate', 'Buzzing', ON_OFF),
  ],
});

const TOUCH = (left) => [
  ['walkTouch', 'Walk', `${left ? 'Right' : 'Left'} thumb`],
  ['slashTouch', 'Slash', 'Swipe across the bit you want off'],
  ['tapTouch', 'Stab or shoot', 'Tap the exact spot'],
  ['holdTouch', 'Heavy blow', 'Hold, then swipe or let go'],
  ['blockTouch', 'Block', 'Just before a blow lands: a parry. Drag it to guard one side'],
  ['leapTouch', 'Dodge', 'Leap into someone: a dropkick'],
  ['grabTouch', 'Pick up', 'Nothing near? You throw what you hold'],
];
const KEYS = [
  ['walkKeys', 'Walk', 'W A S D'],
  ['slashMouse', 'Slash', 'Drag across the bit you want off'],
  ['tapMouse', 'Stab or shoot', 'Click the exact spot'],
  ['holdMouse', 'Heavy blow', 'Hold, then drag or let go'],
  ['blockMouse', 'Block', 'Right button. Just before a blow lands: a parry'],
  ['leapKeys', 'Dodge', 'Leap into someone: a dropkick'],
  ['grabKeys', 'Pick up', 'Nothing near? You throw what you hold'],
  ['switchKeys', 'Next enemy', 'A gamepad works too'],
];
const TIPS = [
  ['Use the tip.', 'The end of the blade hits hardest.'],
  ['Go for the neck.', 'Heads and arms come off. Bad legs are slow legs.'],
  ['Block late.', 'A block in the last instant is a parry, and they are wide open.'],
  ['Kick a blocker.', 'A dropkick goes straight through a guard.'],
  ['Know the timetable.', 'Pads deliver the same weapons at the same times. Tea heals, and grows back a limb.'],
];

export const helpSheet = (ui) => ({
  title: 'How to fight',
  wide: true,
  body: [
    el('ul.moves', null, (ui.touch ? TOUCH(ui.options.leftHanded) : KEYS).map(([pic, name, how]) => el('li', null, picture(pic), el('strong', null, name), el('span', null, how)))),
    el('h3', null, 'Free advice'),
    el('ol.tips', null, TIPS.map(([a, b]) => el('li', null, el('strong', null, a), ` ${b}`))),
  ],
});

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
  return { title: 'Join with a code', body: [el('p', null, 'Four letters, from whoever is hosting.'), input], foot: go, focus: input };
}

export function pauseSheet(ui) {
  const item = (cls, text, fn) => el(`button.btn.${cls}`, { onclick: () => { ui.sound('ui.tap'); fn(); } }, text);
  const invite = ui.join && new Invite(ui);
  invite?.set(ui.join);
  return {
    title: 'Hold on',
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
  body: [el('p', null, ui.isHost && ui.room?.players.some((p) => p.id !== ui.meId && (p.bot === null || p.bot === undefined))
    ? 'You are the host. If you go, somebody else has to run the place.' : 'Your pint will be cleared away.')],
  foot: el('div.row', null,
    el('button.btn.plain', { onclick: () => ui.closeSheet() }, 'Stay'),
    el('button.btn.main', { onclick: () => { ui.sound('ui.leave'); ui.closeSheet(true); ui.actions.leave(); } }, 'Leave')),
});

/** The frame every board hangs in. */
export function frame(ui, { title, body, foot, wide, small }) {
  return el(`div.sheet${wide ? '.wide' : ''}${small ? '.narrow' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabIndex: -1 },
    el('header', null, el('h2', null, title), el('button.icon', { 'aria-label': 'Close', title: 'Close', onclick: () => { ui.sound('ui.back'); ui.closeSheet(); } }, glyph('close'))),
    el('div.body', null, body),
    foot && el('footer', null, foot));
}
