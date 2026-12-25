// The morning after a night of One Life: how it ended, what it brought and what it cost. When the life itself is over
// there is a certificate instead, with what that life came to, the best one so far and the ones before.
import { COLORS } from '../../shared/constants.js';
import { el, setText, show } from './dom.js';
import { glyph } from './glyphs.js';
import { accident, causeOf, knife, plural, shot, whatIs } from './life-words.js';

const PICTURE = 96;

/** [headline, what is said below it] */
function told(m) {
  const by = m.by || 'somebody';
  if (m.how === 'won') return ['You made it home', m.others.length === 1 ? sayOf(m.others[0], true) : `The last one standing out of ${m.others.length + 1}.`];
  if (m.how === 'spared') return ['Spared', `${by} had you on the floor and let you go.`];
  if (m.how === 'lost') return ['Off to hospital', `You ${accident(m.end?.how) || 'came to grief'}. You live, but it costs your best thing.`];
  return ['Nobody won', 'You all went home. Nothing gained, nothing lost.'];
}

/** What has become of somebody else. short: said to us, about the one we met. */
function sayOf(o, short = false) {
  const by = o.mine ? 'you' : o.by;
  if (o.how === 'dead') return short ? `${o.name} did not.` : `Finished by ${by}`;
  if (o.how === 'spared') return short ? `So did ${o.name}, thanks to you.` : `Spared by ${by}`;
  if (o.how === 'lost') return short ? `${o.name} went to hospital by themselves.` : 'Off to hospital';
  if (o.how === 'won') return 'Won the night';
  return short ? `${o.name} got away.` : 'Got away';
}

const haul = (ui, title, cls, ids, none) => el(`section.haul.${cls}`, null, el('h2', null, title),
  ids.length ? el('ul', null, ids.map((id) => {
    const what = whatIs(id);
    return el('li', null, shot(ui, what, PICTURE), el('b', null, what.name));
  })) : el('p', null, none));

const count = (name, n) => el('div', null, el('dt', null, name), el('dd', null, n));

/** A life that is over, on paper. */
function certificate(ui, line) {
  const { best, past } = ui.life;
  const before = past.slice(1, 6);
  const record = best && best.nights === line.nights && best.wins === line.wins && best.worth === line.worth;
  return el('article.paper', null,
    el('header', null, el('span', null, 'Certificate of a life'), el('h1', null, ui.look.name)),
    el('p.cause', null, `${causeOf(line.how)}${line.by ? `, by ${line.by}` : ''}`),
    el('dl.counts', null, count('Nights', line.nights), count('Won', line.wins), count('Finished', line.kills), count('Spared', line.spared), count('Worth', line.worth)),
    el('p.best', null, record ? 'The best life you have had so far.' : `Best life so far: ${plural(best.wins, 'win')} in ${plural(best.nights, 'night')}, worth ${best.worth}.`),
    before.length > 0 && el('div.before', null, el('h2', null, 'Before that'), el('ul', null, before.map((l) => el('li', null,
      el('span', null, `${plural(l.wins, 'win')} in ${plural(l.nights, 'night')}`), el('span', null, `${causeOf(l.how)}${l.by ? `, by ${l.by}` : ''}`))))));
}

export class Morning {
  constructor(ui) {
    this.ui = ui;
    this.story = el('div.story');
    this.next = el('button.btn.main', { onclick: () => { ui.sound('ui.ready'); this.on(); } });
    this.home = el('button.btn.plain', { onclick: () => { ui.sound('ui.back'); this.leave(); } });
    this.wait = el('p.wait');
    this.node = el('section.screen.life.morning', { 'aria-label': 'The morning after' },
      el('div.panel', null, el('div.body', null, this.story, this.rep = el('div.repbox')), el('footer', null, this.next, this.home, this.wait)));
  }

  enter() {
    this.rep.append(this.ui.rep.card);
    this.shown = null;
    this.refresh();
    if (!this.ui.touch) this.next.focus({ preventScroll: true });
  }

  /** On to the next night: alone the street is left behind, with others the room stays. */
  on() {
    if (this.ui.life.street) this.ui.actions.leave('ready');
    else this.ui.show('ready');
  }

  leave() {
    const { ui } = this;
    if (ui.life.street) ui.actions.leave();
    else if (ui.isHost) ui.actions.stop();
    else ui.openLeave();
  }

  refresh() {
    const { ui } = this;
    const m = ui.life.morning;
    if (!m) return;
    setText(this.next, m.over ? 'Start again' : m.street ? 'Next night' : 'Get ready');
    setText(this.home, m.street ? 'Home' : ui.isHost ? 'Back to lobby' : 'Leave');
    show(this.wait, false);
    show(this.rep, !m.over); // a certificate is a quiet page
    if (this.shown === m) return;
    this.shown = m;
    if (m.over) return this.story.replaceChildren(certificate(ui, m.over));
    const [head, say] = told(m);
    const list = m.others.length > 1 && el('ul.fates', null, m.others.map((o) => {
      const face = el('span.portrait');
      face.style.setProperty('--c', COLORS[o.color].hex);
      ui.setFace(face, o, 40);
      return el('li', null, face, el('b', null, o.name), el('span', null, sayOf(o)));
    }));
    const { life } = ui.life;
    this.story.replaceChildren(...[
      el(`div.ending.${m.how}`, null, m.how === 'won' ? glyph('tick') : null, el('div', null, el('h1', null, head), el('p', null, say))),
      (m.how === 'won' || m.got.length > 0) && haul(ui, 'Yours now', 'got', m.got, 'They had nothing that you lack.'),
      m.how !== 'won' && m.how !== 'away' && haul(ui, 'Gone', 'lost', m.lost, `You had nothing worth taking. The ${knife.name.toLowerCase()} is still yours.`),
      list,
      el('p.sofar', null, `This life: ${plural(life.nights, 'night')}, ${plural(life.wins, 'win')}, ${life.kills} finished, ${life.spared} spared.`),
    ].filter(Boolean));
  }
}
