// The boards that say what walking out of a night costs: before it is done, and afterwards to somebody who pulled the plug.
import { THINGS, bestOf, isFresh } from '../../shared/life.js';
import { el } from './dom.js';
import { priceOf } from './life-words.js';

export function leaveNight(ui) {
  const { life, out } = ui.life;
  const best = bestOf(life);
  const price = out === 2
    ? isFresh(life) ? 'You are beaten. If you go now, this life is over.' : 'You are beaten. If you go now, this life is over, with everything you own.'
    : best >= 0 ? `Walking out of a fight costs your best thing: the ${THINGS[best].name}.` : 'Walking out of a fight costs your best thing. You own nothing yet, so this one is free.';
  const others = ui.room?.players.some((p) => p.id !== ui.meId && (p.bot === null || p.bot === undefined));
  return {
    title: 'Walk out?',
    small: true,
    body: [el('p', null, price), ui.isHost && others && ui.join?.kind === 'code' && el('p', null, 'This device runs the game. If you go, it closes for everybody.')],
    foot: el('div.row', null,
      el('button.btn.plain', { onclick: () => { ui.sound('ui.leave'); ui.closeSheet(true); ui.actions.leave(); } }, 'Walk out'),
      el('button.btn.main', { onclick: () => ui.closeSheet() }, 'Stay and fight')),
  };
}

export function noticeSheet(ui, cost) {
  const ok = el('button.btn.main', { onclick: () => { ui.sound('ui.tap'); ui.closeSheet(); } }, 'Fair enough');
  return { title: cost.over ? 'That was that' : 'Last night', small: true, body: [el('p', null, priceOf(cost))], foot: ok, focus: ok };
}
