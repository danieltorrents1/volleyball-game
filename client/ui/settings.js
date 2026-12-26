// The options, as a game on a PC has them: picture, sound, controls with every key, and the fight itself.
import { choice, el, setClass, setText } from './dom.js';
import { ACTIONS, WALKING, allowed, keys } from './keys.js';

const ON_OFF = [[true, 'On'], [false, 'Off']];
const QUALITY = [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];
const GORE = [['real', 'Real'], ['mild', 'Mild'], ['off', 'Off']];
const LINE = [['off', 'Off'], ['near', 'Near'], ['far', 'Far']];
const SIZES = [[0.85, 'Small'], [1, 'Normal'], [1.15, 'Big'], [1.3, 'Huge']];
const LEVEL = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' };

const cent = (v) => `${Math.round(v * 100)}%`;

function slider(ui, key, name, { min = 0, max = 100, step = 5, say = (v) => String(Math.round(v * 100)), note } = {}) {
  const out = el('output');
  const input = el('input', {
    type: 'range', min, max, step, 'aria-label': name,
    oninput: () => { ui.changeOptions({ [key]: input.value / 100 }); paint(); },
    onchange: () => ui.sound('ui.toggle'),
  });
  const paint = () => {
    setText(out, say(input.value / 100));
    input.style.setProperty('--v', (input.value - min) / (max - min));
  };
  input.value = Math.round(ui.options[key] * 100);
  paint();
  return el('label.setting.slide', null, el('span', null, name, note && el('small', null, note)), input, out);
}

const nearest = (list, v) => list.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[0];

function pick(ui, key, name, choices, { note, then, value = ui.options[key] } = {}) {
  const small = note !== undefined && el('small', null, note);
  const row = el('div.setting', null, el('span', null, name, small), choice({
    label: name, choices, value: typeof choices[0][0] === 'number' ? nearest(choices, value) : value,
    onpick: (v) => { ui.changeOptions({ [key]: v }); ui.sound('ui.toggle'); then?.(v, small); },
  }).node);
  return row;
}

// ---------------------------------------------------------------- the four pages

function picture(ui) {
  const { now } = ui.picks || {};
  // What is built for one level cannot be drawn at another, so a new level needs a new start, and never in a fight.
  const word = (v) => (v === 'auto' ? `Goes by your graphics chip. Here: ${LEVEL[now] || 'Medium'}.` : 'Better costs frames. Auto is a good start.');
  const again = el('button.btn.slim.main', { hidden: true, onclick: () => ui.actions.restart() }, 'Use it now');
  const later = el('p.fine', { hidden: true }, 'Used from the next time the page is opened.');
  const quality = pick(ui, 'quality', 'Quality', QUALITY, {
    note: word(ui.options.quality),
    then: (v, small) => {
      setText(small, word(v));
      const same = v === ui.picks?.started;
      again.hidden = same || !!ui.room;
      later.hidden = same || !ui.room;
    },
  });
  return [
    quality, el('div.apply', null, again, later),
    slider(ui, 'sharp', 'Sharpness', { min: 50, step: 5, say: cent, note: 'Fewer pixels, more frames.' }),
    pick(ui, 'fps', 'Frame rate', [[true, 'Show'], [false, 'Hide']]),
    slider(ui, 'shake', 'Shaking', { say: cent }),
  ];
}

const sound = (ui) => [slider(ui, 'master', 'Volume'), slider(ui, 'sfx', 'Fight sounds'), slider(ui, 'music', 'Music'), slider(ui, 'voice', 'Announcer')];

/** The delay of Roblox, to try it. What the address of the page says comes first, until something is chosen here. */
function line(ui) {
  const said = ui.actions.line();
  const word = 'There the server is a way off: 60 ms near, 150 ms far.';
  return pick(ui, 'line', 'Try it with the delay of Roblox', LINE, {
    note: said ? `The address of this page asks for ${said.ms} ms.` : word, value: said ? null : ui.options.line, then: (_, small) => setText(small, word),
  });
}

const game = (ui) => [
  pick(ui, 'gore', 'Blood', GORE, { note: 'Off still tells you who hit whom.' }),
  pick(ui, 'xray', 'X-ray', ON_OFF, { note: 'A short look at what a bad blow has broken.' }),
  pick(ui, 'help', 'Hints', ON_OFF, { note: 'What a key does right now, and where a blow comes from.' }),
  line(ui),
];

const thumbs = (ui) => [
  pick(ui, 'buttons', 'Button size', SIZES),
  pick(ui, 'leftHanded', 'Thumbs', [[false, 'Right-handed'], [true, 'Left-handed']]),
  'vibrate' in navigator && pick(ui, 'vibrate', 'Buzzing', ON_OFF),
];

/** One row per action, two keys each: click one, then press what it should be. */
function keyList(ui) {
  const all = [...ACTIONS, ...WALKING];
  const nameOf = (what) => all.find(([k]) => k === what)[1];
  const rows = all.map(([what, name, use]) => ({ what, caps: [0, 1].map((slot) => el('button.cap', { onclick: () => listen(what, slot) })), name, use }));
  const hint = el('p.fine', { role: 'status' }, 'Click a key, then press the one you want. Esc cancels.');
  let waits = null; // { what, slot }

  const paint = () => {
    for (const r of rows) r.caps.forEach((b, slot) => {
      const on = waits?.what === r.what && waits.slot === slot;
      const code = keys.map[r.what][slot];
      setText(b, on ? 'Press...' : keys.cap(code) || '+');
      setClass(b, 'on', on);
      setClass(b, 'none', !code && !on);
      b.setAttribute('aria-label', `${r.name}, ${slot ? 'second' : 'first'} key: ${keys.cap(code) || 'none'}`);
    });
  };
  const stop = () => {
    waits = null;
    for (const [type, fn] of heard) removeEventListener(type, fn, true);
    paint();
  };
  const take = (e, code) => {
    // Whoever has closed the board meanwhile does not want a key any more.
    if (!waits || !list.isConnected) return stop();
    e.preventDefault();
    e.stopImmediatePropagation();
    if (code === 'Escape') return stop();
    if (!allowed(code)) return setText(hint, 'The browser keeps that one for itself. Try another.');
    const { what, slot } = waits;
    const had = keys.taken(what, code);
    keys.set(what, slot, code);
    setText(hint, had && had !== what ? `${keys.cap(code)} was ${nameOf(had)}. Now it is ${nameOf(what)}.` : 'Done. Click another, or get back to it.');
    ui.sound('ui.toggle');
    stop();
  };
  const quiet = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const heard = [
    ['keydown', (e) => take(e, e.code)], ['wheel', (e) => take(e, e.deltaY > 0 ? 'WheelDown' : 'WheelUp')],
    ['pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return stop();
      // The click that belongs to this press must not press what lies under it.
      addEventListener('click', quiet, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', quiet, true), 500);
      return take(e, `Mouse${e.button}`);
    }],
  ];
  const listen = (what, slot) => {
    if (waits) return;
    waits = { what, slot };
    setText(hint, 'Press a key or a mouse button. Esc cancels.');
    for (const [type, fn] of heard) addEventListener(type, fn, { capture: true, passive: false });
    paint();
  };
  const lines = rows.map((r) => el('div.keyrow', null, el('span', null, r.name, r.use && el('small', null, r.use)), r.caps));
  lines.splice(ACTIONS.length, 0, el('h3', null, 'While you walk about in the streets'));
  const list = el('div.keylist', { oncontextmenu: quiet }, lines);
  keys.listen(() => list.isConnected && !waits && paint());
  paint();
  return [list, hint, el('button.btn.slim.plain', { onclick: () => { keys.reset(); ui.sound('ui.toggle'); paint(); } }, 'Back to how it was')];
}

const controls = (ui) => [
  ui.touch && el('div', null, thumbs(ui)),
  'requestPointerLock' in Element.prototype && !ui.touch && pick(ui, 'capture', 'Mouse in a fight', [[false, 'Free'], [true, 'Captured']], { note: 'Captured, it cannot leave the window. Esc lets go. In the streets it always is.' }),
  slider(ui, 'mouse', ui.touch ? 'Looking round' : 'Mouse speed', { min: 30, max: 250, step: 5, say: (v) => v.toFixed(2), note: ui.touch ? 'How far a finger turns you in the streets.' : 'For the captured mouse, and for looking round in the streets.' }),
  pick(ui, 'invert', 'Look up and down', [[false, 'As it is'], [true, 'The other way']]),
  el('h3', null, 'Keys and buttons'),
  keyList(ui),
  !ui.touch && el('p.fine', null, 'A gamepad works too: plug it in and press something.'),
];

const PAGES = { picture: ['Picture', picture], sound: ['Sound', sound], controls: ['Controls', controls], game: ['The fight', game] };
let last = 'picture'; // whoever comes back wants to go on where they were

export function optionsSheet(ui, page = last) {
  const box = el('div.chapter');
  const paint = () => {
    last = page;
    box.replaceChildren(...PAGES[page][1](ui).flat(2).filter(Boolean));
    box.parentNode?.scrollTo(0, 0);
  };
  const tabs = choice({ label: 'Options', choices: Object.entries(PAGES).map(([key, [name]]) => [key, name]), value: page, onpick: (v) => { page = v; ui.sound('ui.tap'); paint(); }, cls: 'chapters' });
  paint();
  return { title: 'Options', wide: true, cls: 'options', tabs: tabs.node, body: [box] };
}
