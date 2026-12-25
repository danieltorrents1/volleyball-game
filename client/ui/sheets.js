// Boards that come down over whatever is on screen: the pause, and the frame they all hang in. The others have files of
// their own: settings.js, help.js, rep.js, life-leave.js.
import { el } from './dom.js';
import { glyph } from './glyphs.js';

export function pauseSheet(ui) {
  const item = (cls, text, fn) => el(`button.btn.${cls}`, { onclick: () => { ui.sound('ui.tap'); fn(); } }, text);
  return {
    title: 'Hold tight',
    small: true,
    body: [el('div.stack', null,
      item('main', 'Back to it', () => ui.closeSheet()),
      item('plain', 'How to fight', () => ui.openHelp()),
      item('plain', 'Options', () => ui.openOptions()),
      ui.actions.lesson() && item('plain', 'Skip this lesson', () => { ui.closeSheet(); ui.actions.skip(); }),
      ui.place === 'setup' && item('plain', 'Change the rules', () => { ui.closeSheet(); ui.actions.stop(); }),
      item('plain', 'Leave', () => ui.openLeave()))],
  };
}

/** The frame every board hangs in. */
export function frame(ui, { title, tabs, body, foot, wide, small, cls }) {
  return el(`div.sheet${wide ? '.wide' : ''}${small ? '.narrow' : ''}${cls ? `.${cls}` : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabIndex: -1 },
    el('header', null, el('h2', null, title), el('button.icon', { 'aria-label': 'Close', title: 'Close', onclick: () => { ui.sound('ui.back'); ui.closeSheet(); } }, glyph('close'))),
    tabs,
    el('div.body', null, body),
    foot && el('footer', null, foot));
}
