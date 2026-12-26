// The boards of the streets as the page draws them: shops, the bando, the phone, other people, and the few lines beside one's own health. What stands on them comes from
// shared/boards.js as plain data; this file knows no words, prices or conditions, only how a row, a bar or a button looks. Roblox has a drawer of its own for the same data.
// It is asked ten times a second and must not cost anything then: what is the same as last time is not touched, and nothing here makes the browser lay out the whole page.
//
//   const boards = new Boards({ ui, press, mirror });   press(act): a button has been pressed. mirror(canvas, size): a Mirror, or left out
//   place.append(boards.node); own.append(boards.own);  every now and then boards.draw(see);  boards.busy: does one of them want the mouse?
import { NO_KIT } from '../../shared/gear.js';
import { boardsOf, linesOf } from '../../shared/boards.js';
import { EDGES, PLAN } from '../../shared/phone.js';
import { PIECES } from '../../shared/wear.js';
import { Mirror } from '../render/people/mirror.js';
import { List, drawing, el, setClass, setText, setVar, show } from '../ui/dom.js';
import { pictureOf, sign } from './pictures.js';

const cutOf = (key) => PIECES.find((p) => p.key === key)?.cut;
const TONES = ['good', 'bad', 'gold', 'dim', 'safe', 'road'];
const tone = (node, now) => {
  if (node.tone === now) return;
  node.tone = now;
  for (const t of TONES) setClass(node, `is-${t}`, t === now);
};

/** A place for a picture that is only drawn again when it is another one. */
class Picture {
  constructor(paper) {
    this.paper = paper;
    this.node = el('span.pic', { hidden: true });
    this.last = '';
  }

  set(icon) {
    const now = icon === null ? '' : JSON.stringify(icon);
    if (now === this.last) return;
    this.last = now;
    show(this.node, icon !== null);
    if (icon !== null) this.node.replaceChildren(pictureOf(this.paper.ui, icon, cutOf));
  }
}

// ------------------------------------------------------------------------------------------------
// Buttons

class Plate {
  constructor(paper) {
    this.cap = el('kbd', { hidden: true });
    this.pic = el('span.mini', { hidden: true });
    this.text = el('b');
    this.note = el('small');
    this.node = el('button.plate', { onclick: () => paper.press(this.b) }, this.cap, this.pic, this.text, this.note);
    this.sign = '';
  }

  set(b) {
    this.b = b;
    const off = b.why !== '';
    const { node } = this;
    setText(this.text, b.text);
    const note = off ? b.why.trim() : b.note;
    setText(this.note, note);
    show(this.note, note !== '');
    setText(this.cap, b.key);
    show(this.cap, b.key !== '');
    if (b.sign !== this.sign) {
      this.sign = b.sign;
      this.pic.replaceChildren(...(b.sign === '' ? [] : [sign(b.sign)]));
      show(this.pic, b.sign !== '');
    }
    setClass(node, 'off', off);
    setClass(node, 'main', b.main);
    setClass(node, 'on', b.on);
    setClass(node, 'dot', b.color !== '');
    if (b.color !== '') setVar(node, '--c', b.color);
    if (node.lastOff !== off) node.setAttribute('aria-disabled', String((node.lastOff = off)));
    if (node.lastOn !== b.on) node.setAttribute('aria-pressed', String((node.lastOn = b.on)));
  }
}

/** So many buttons side by side. The first one stays the first one, whatever it says now. */
class Plates {
  constructor(paper, box) {
    Object.assign(this, { paper, box, all: [] });
  }

  set(list) {
    const { all, box, paper } = this;
    while (all.length > list.length) all.pop().node.remove();
    list.forEach((b, i) => {
      if (!all[i]) box.append((all[i] = new Plate(paper)).node);
      all[i].set(b);
    });
    show(box, list.length > 0);
  }
}

// ------------------------------------------------------------------------------------------------
// What a board is made of. Each of them: { node, set(item) }

const bar = () => el('span.meter', null, el('i'));
const level = (node, value) => {
  show(node, value >= 0);
  if (value >= 0) setVar(node, '--v', value.toFixed(3));
};

class Head {
  constructor() {
    this.name = el('b');
    this.note = el('small');
    this.node = el('li.head', null, this.name, this.note);
  }

  set(i) {
    setText(this.name, i.name);
    setText(this.note, i.text);
  }
}

class Words {
  constructor() {
    this.node = el('li.words');
  }

  set(i) {
    setText(this.node, i.note);
    tone(this.node, i.tone);
  }
}

class Line {
  constructor(paper) {
    this.paper = paper;
    this.pic = new Picture(paper);
    this.name = el('b');
    this.note = el('small');
    this.text = el('span.said');
    this.meter = bar();
    this.facts = el('dl', { hidden: true });
    this.plates = new Plates(paper, el('span.keys'));
    this.node = el('li.entry', { onclick: (e) => !e.target.closest('button') && this.i.act !== null && paper.press({ act: this.i.act, why: '' }) },
      this.pic.node, el('div', null, this.name, this.note, this.meter), el('span.right', null, this.text, this.plates.box), this.facts);
  }

  set(i) {
    this.i = i;
    this.pic.set(i.icon);
    setText(this.name, i.name);
    setText(this.note, i.note);
    show(this.note, i.note !== '');
    setText(this.text, i.text);
    show(this.text, i.text !== '');
    level(this.meter, i.value);
    this.plates.set(i.buttons);
    const facts = JSON.stringify(i.list);
    if (facts !== this.last) {
      this.last = facts;
      this.facts.replaceChildren(...i.list.map((f) => el('div', null, el('dt', null, f.name), el('dd', null, el('b', null, f.text), f.than === '' ? null : el('small', null, `now ${f.than}`)))));
      show(this.facts, i.list.length > 0);
    }
    setClass(this.node, 'on', i.on);
    setClass(this.node, 'go', i.act !== null);
    if (this.node.lastGo !== (i.act !== null)) this.node.tabIndex = (this.node.lastGo = i.act !== null) ? 0 : -1;
    tone(this.node, i.tone);
  }
}

class Bar {
  constructor() {
    this.name = el('b');
    this.text = el('span.said');
    this.note = el('small');
    this.meter = bar();
    this.node = el('li.gauge', null, this.name, this.text, this.meter, this.note);
  }

  set(i) {
    setText(this.name, i.name);
    setText(this.text, i.text);
    setText(this.note, i.note);
    show(this.note, i.note !== '');
    level(this.meter, i.value);
    tone(this.node, i.tone);
  }
}

class Grid {
  constructor(paper) {
    this.name = el('small');
    this.plates = new Plates(paper, el('span.keys'));
    this.node = el('li.grid', null, this.name, this.plates.box);
  }

  set(i) {
    setText(this.name, i.name);
    show(this.name, i.name !== '');
    this.node.dataset.what = i.key;
    this.plates.set(i.buttons);
  }
}

/** A price over the last minutes: one line, and a dashed one where one has bought. */
class Curve {
  constructor() {
    this.name = el('small');
    this.text = el('b');
    this.note = el('small.paid');
    this.svg = drawing('<svg viewBox="0 0 100 34" preserveAspectRatio="none"><path class="ground"/><path class="rise"/><path class="paid" d="M0 0H100"/></svg>');
    [this.ground, this.rise, this.paid] = this.svg.children;
    this.node = el('li.curve', null, el('header', null, this.name, this.text), this.svg, this.note);
  }

  set(i) {
    setText(this.name, i.name);
    setText(this.text, i.text);
    setText(this.note, i.note);
    const y = (v) => (32 - v * 30).toFixed(1);
    const d = i.list.map((v, k) => `${k === 0 ? 'M' : 'L'}${((k * 100) / (i.list.length - 1)).toFixed(1)} ${y(v)}`).join('');
    if (d !== this.last) {
      this.last = d;
      this.rise.setAttribute('d', d);
      this.ground.setAttribute('d', `${d}L100 34L0 34Z`);
    }
    if (i.value !== this.value) {
      this.value = i.value;
      this.paid.setAttribute('transform', `translate(0 ${y(Math.max(0, i.value))})`);
      this.paid.style.display = i.value < 0 ? 'none' : '';
    }
  }
}

// ------------------------------------------------------------------------------------------------
// The mirror

const AWAKE = 2.4; // seconds in which it is drawn again now and then: clothes come out of files, and those take a moment
const EVERY = 0.24;

/** Oneself in what one is trying on. A picture that costs one person drawn, so it is only taken when something is different or somebody turns round. */
class Glass {
  constructor(paper) {
    this.paper = paper;
    this.canvas = el('canvas');
    const turn = (by, key, label) => el('button.turn', { 'aria-label': label, onclick: () => this.turn(by) }, sign(key));
    this.node = el('li.glass', null, this.canvas, turn(-0.8, 'left', 'Turn left'), turn(0.8, 'right', 'Turn right'));
    this.yaw = 0.45;
    let from = null;
    this.canvas.onpointerdown = (e) => {
      from = e.clientX;
      this.canvas.setPointerCapture(e.pointerId);
    };
    this.canvas.onpointermove = (e) => {
      if (from === null) return;
      this.turn((e.clientX - from) * 0.012);
      from = e.clientX;
    };
    this.canvas.onpointerup = this.canvas.onpointercancel = () => (from = null);
  }

  turn(by) {
    this.yaw += by;
    this.wake(0.3);
  }

  set(i) {
    const { ui: { look }, clean } = this.paper;
    const now = JSON.stringify([i.list, i.value, look.hat, look.skin, look.color, clean]);
    if (now === this.last) return;
    this.last = now;
    this.who = { hat: look.hat, skin: look.skin, color: look.color, team: -1, wear: i.list, kit: NO_KIT, clean };
    this.near = i.value;
    this.wake(AWAKE);
  }

  wake(secs) {
    this.until = Math.max(this.until || 0, performance.now() + secs * 1000);
    this.next = 0;
    if (!this.busy) this.#run();
  }

  #run() {
    this.busy = true;
    requestAnimationFrame((t) => {
      this.busy = false;
      if (!this.node.isConnected || !this.who) return;
      if (t >= this.next) {
        this.next = t + EVERY * 1000;
        this.mirror ??= this.paper.mirror?.(this.canvas, { width: 300, height: 380, quality: 'medium' }) || null;
        if (this.mirror) {
          this.mirror.near = this.near > 0 ? this.near : -0.07; // a little air over whatever somebody wears on their head
          this.mirror.show(this.who);
          this.mirror.turn(this.yaw);
          this.mirror.draw(EVERY);
        } else this.#stand();
      }
      if (performance.now() < this.until) this.#run();
    });
  }

  // Without a graphics card there is at least the portrait.
  #stand() {
    const box = el('span.portrait');
    this.paper.ui.setFace(box, this.who, 220);
    if (!this.box) this.node.append((this.box = el('span.stand')));
    this.box.replaceChildren(box);
  }

  gone() {
    this.mirror?.dispose();
    this.mirror = null;
  }
}

// ------------------------------------------------------------------------------------------------
// The map

const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, more, ...kids) => {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(more)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
};
const MARKS = {
  part: (m) => [svg('text', { y: 1 }, m.name)],
  place: (m) => [svg('rect', { x: -2.4, y: -2.4, width: 4.8, height: 4.8, rx: 0.8, class: 'plate' }), svg('text', { y: 1.25 }, m.name)],
  wall: (m) => [svg('path', { d: 'M-2.2 -1.4h4.4v2.8h-4.4zM-2.2 0h4.4M0 -1.4v1.4M-1 0v1.4M1.1 0v1.4', style: m.tone ? `fill:${m.tone}` : '' })],
  home: () => [svg('path', { d: 'M-3 .3L0 -2.6L3 .3H2V3H-2V.3z' })],
  trolley: () => [svg('path', { d: 'M-1.8 -1.2h.8l.6 2h2l.5 -1.4h-2.9M-.2 1.9v.1M1.2 1.9v.1' })],
  mate: (m) => [svg('circle', { r: 1.5, style: `fill:${m.tone}` })],
  goal: () => [svg('circle', { r: 3.6 }), svg('circle', { r: 1.1, class: 'dot' })],
  me: () => [svg('path', { d: 'M0 -3.2L2.3 2.4L0 1.2L-2.3 2.4Z' })],
};

class Plan {
  constructor() {
    const { x0, x1, z0, z1 } = EDGES;
    this.marks = svg('g', {});
    this.all = [];
    this.node = el('li.map', null, svg('svg', { viewBox: `${x0} ${z0} ${x1 - x0} ${z1 - z0}`, role: 'img', 'aria-label': 'Map of the district' },
      ...PLAN.map((b) => svg('rect', { x: b.x0, y: b.z0, width: b.x1 - b.x0, height: b.z1 - b.z0, class: b.what })), this.marks));
  }

  set(i) {
    const { all } = this;
    while (all.length > i.list.length) all.pop().node.remove();
    i.list.forEach((m, k) => {
      const what = `${m.sign}/${m.name}/${m.tone}`;
      const at = `translate(${m.x.toFixed(1)} ${m.z.toFixed(1)})${m.sign === 'me' ? ` rotate(${Math.round(180 - (m.yaw * 180) / Math.PI)})` : ''}`;
      let one = all[k];
      if (!one || one.what !== what) {
        const node = svg('g', { class: `mark ${m.sign}${m.tone === 'gold' ? ' gold' : ''}` }, ...MARKS[m.sign](m));
        if (one) one.node.replaceWith(node);
        else this.marks.append(node);
        one = all[k] = { what, node, at: '' };
      }
      if (one.at !== at) one.node.setAttribute('transform', (one.at = at));
    });
  }
}

const MAKE = { head: Head, text: Words, row: Line, bar: Bar, grid: Grid, curve: Curve, mirror: Glass, map: Plan };

// ------------------------------------------------------------------------------------------------
// One board

class Board {
  constructor(paper, { key, where }) {
    this.paper = paper;
    this.face = el('span.portrait');
    this.title = el('h2');
    this.note = el('b.sum');
    this.says = el('p.says');
    this.heard = el('p.heard', { role: 'status', hidden: true });
    this.tabs = new Plates(paper, el('nav'));
    this.box = el('ul.items');
    this.foot = new Plates(paper, el('footer'));
    this.shut = el('button.shut', { 'aria-label': 'Close', title: 'Close', onclick: () => paper.press({ act: { close: true }, why: '' }) }, sign('shut'));
    this.list = new List(this.box, (i) => new MAKE[i.kind](paper), (view, i) => view.set(i));
    // What one is told goes where the keeper speaks, or over the name where nobody does: whatever one is about to press stays where it is.
    this.mouth = el('div.mouth', null, this.says);
    this.name = el('div.name', null, this.title, this.heard);
    this.node = el(`section.placard.at-${where}`, { 'aria-label': key }, el('header', null, this.face, this.name, this.note, this.shut), this.mouth, this.tabs.box, this.box, this.foot.box);
    this.node.dataset.key = key;
    this.box.addEventListener('scroll', () => this.#ends(), { passive: true });
  }

  /** Is there more further down? Then the list fades out instead of being cut off in the middle of a line. */
  #ends() {
    const { box } = this;
    setClass(box, 'more', box.scrollTop + box.clientHeight < box.scrollHeight - 6);
  }

  /** The one line at the top of the screen, or undefined. */
  tell(line) {
    show(this.heard, line !== undefined);
    if (line === undefined) return;
    const place = this.b.says !== '' ? this.mouth : this.name;
    if (this.heard.parentNode !== place) place.append(this.heard);
    setText(this.heard, line.text);
    tone(this.heard, line.tone);
  }

  set(b) {
    this.b = b;
    const now = JSON.stringify(b);
    if (now === this.last) return;
    this.last = now;
    setVar(this.node, '--paint', b.color);
    show(this.face, b.face !== null);
    if (b.face !== null) this.paper.ui.setFace(this.face, { ...b.face, kit: null, wear: null }, 96);
    setText(this.title, b.title);
    setText(this.note, b.note);
    show(this.note, b.note !== '');
    setText(this.says, b.says);
    show(this.says, b.says !== '');
    show(this.shut, b.where === 'side' || b.key === 'talk');
    this.tabs.set(b.tabs);
    // Another tab starts at the top.
    const tab = b.tabs.find((t) => t.on)?.text;
    if (tab !== this.tab) this.box.scrollTop = 0;
    this.tab = tab;
    this.list.set(b.items.map((i) => ({ ...i, id: `${i.kind}/${i.key}` })));
    this.foot.set(b.foot);
    // Measuring makes the browser lay out the board, so only when there is more or less on it than before.
    const long = `${tab}/${b.items.length}/${b.foot.length}/${b.items.map((i) => i.list.length > 0)}`;
    if (long !== this.long) {
      this.long = long;
      requestAnimationFrame(() => this.#ends());
    }
  }

  gone() {
    for (const view of this.list.rows.values()) view.gone?.();
    this.node.remove();
  }

  /** Everything one can go to with the arrows. */
  stops() {
    return [...this.node.querySelectorAll('button, li[tabindex="0"]')].filter((n) => n.offsetParent !== null && !n.classList.contains('shut') && !n.classList.contains('turn'));
  }
}

// ------------------------------------------------------------------------------------------------

export class Boards {
  constructor({ ui, press, mirror = null }) {
    Object.assign(this, { ui, mirror, act: press, open: [], busy: false });
    this.views = new Map();
    this.node = el('div.streets');
    this.bout = el('div.bout', { hidden: true }, el('b'), el('small')); // who fights whom in the Cage: hangs at the top, see hang()
    // Beside one's own health: what one has on oneself, and what one is in the middle of.
    this.ps = el('b');
    this.change = el('small', { hidden: true });
    this.purse = el('div.purse', { hidden: true }, sign('purse'), this.ps, this.change);
    this.tasks = el('ul');
    this.taskList = new List(this.tasks, () => new Task(), (view, l) => view.set(l));
    this.own = el('div.own', null, this.purse, this.tasks);
    this.onkey = (e) => this.key(e);
    addEventListener('keydown', this.onkey, true);
  }

  dispose() {
    removeEventListener('keydown', this.onkey, true);
    for (const view of this.views.values()) view.gone();
    this.views.clear();
    const { game } = this.ui.screens;
    game.vitals.coat = null;
    game.verdict.told = false;
    setClass(game.node, 'strip', false);
    this.node.remove();
    this.own.remove();
    this.bout.remove();
  }

  draw(see) {
    this.clean = see.mine?.save?.clean ?? null; // one's own trainers, for the mirror
    const lines = linesOf(see);
    this.open = boardsOf(see);
    this.busy = this.open.some((b) => b.where !== 'low');
    // A strip at the bottom takes the place of what the fight would say there.
    const { game } = this.ui.screens;
    setClass(game.node, 'strip', this.open.some((b) => b.where === 'low'));
    game.verdict.told = this.open.some((b) => b.key === 'floored');
    for (const [key, view] of this.views) {
      if (this.open.some((b) => b.key === key)) continue;
      view.gone();
      this.views.delete(key);
    }
    for (const b of this.open) {
      let view = this.views.get(b.key);
      if (!view) {
        this.views.set(b.key, (view = new Board(this, b)));
        this.node.append(view.node);
      }
      view.set(b);
      view.tell(this.tells ? lines.find((l) => l.where === 'top') : undefined);
    }
    this.#lines(lines);
  }

  /** Is there a board that says what would stand at the top of the screen? */
  get tells() { return this.busy && this.open.some((b) => b.where === 'side') && !this.ui.portraitWay; }

  #lines(lines) {
    const purse = lines.find((l) => l.key === 'purse');
    show(this.purse, purse !== undefined);
    if (purse) {
      setText(this.ps, purse.text);
      setText(this.change, purse.note);
      show(this.change, purse.note !== '');
      tone(this.change, purse.tone);
    }
    this.taskList.set(lines.filter((l) => l.where === 'task').map((l) => ({ ...l, id: l.key })));
    this.ui.screens.game.vitals.coat = lines.find((l) => l.key === 'coat') || null;
    const bout = lines.find((l) => l.where === 'bout');
    show(this.bout, bout !== undefined);
    if (bout) {
      setText(this.bout.children[0], bout.text);
      setText(this.bout.children[1], bout.note);
    }
  }

  press(b) {
    if (b.why !== '' || b.act === null) return;
    this.ui.sound(b.act.say ? 'ui.tap' : b.act.close ? 'ui.leave' : 'ui.toggle');
    // How one looks belongs to the page: it remembers it, and tells the room.
    if (b.act.look) this.ui.changeLook(b.act.look);
    else this.act(b.act);
  }

  /** Keys: whatever is printed on a button, figures for the tabs, arrows and Enter for everything else, Esc closes. Never what one walks with. */
  key(e) {
    if (this.open.length === 0 || this.ui.busy || !this.node.isConnected || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    if (!this.#does(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  #does(e) {
    const pressed = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    for (const b of this.open) {
      const it = [...b.foot, ...b.items.flatMap((i) => i.buttons)].find((o) => o.key !== '' && o.key === pressed);
      if (!it) continue;
      if (!e.repeat) this.press(it);
      return true;
    }
    if (!this.busy) return false;
    const board = this.open.find((b) => b.where !== 'low');
    const view = this.views.get(board.key);
    if (pressed === 'Escape') {
      this.press({ act: { close: true }, why: '' });
      return true;
    }
    const n = Number(pressed);
    if (n >= 1 && n <= board.tabs.length) {
      this.press(board.tabs[n - 1]);
      return true;
    }
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[pressed];
    if (step === undefined) {
      if (pressed !== 'Enter') return false;
      if (!view.node.contains(document.activeElement)) {
        // A paper in the middle has one button, and Enter means that one.
        if (board.where !== 'middle') return false;
        if (!e.repeat) this.press(board.foot[0]);
        return true;
      }
      if (!e.repeat) document.activeElement.click();
      return true;
    }
    const stops = view.stops();
    const at = stops.indexOf(document.activeElement);
    // Up and down go from line to line, left and right to whatever is next.
    let to = at < 0 ? 0 : at + step;
    if (at >= 0 && (pressed === 'ArrowDown' || pressed === 'ArrowUp')) {
      const y = stops[at].getBoundingClientRect().top;
      while (stops[to] && Math.abs(stops[to].getBoundingClientRect().top - y) < 6) to += step;
    }
    stops[Math.max(0, Math.min(stops.length - 1, to))]?.focus();
    return true;
  }
}

/** What one is in the middle of: { text, note, tone, value }. */
class Task {
  constructor() {
    this.text = el('b');
    this.note = el('small');
    this.meter = bar();
    this.node = el('li', null, this.text, this.note, this.meter);
  }

  set(l) {
    setText(this.text, l.text);
    setText(this.note, l.note);
    show(this.note, l.note !== '');
    level(this.meter, l.value);
    tone(this.node, l.tone);
  }
}

/** Hangs the boards into a Town (town.js) and into the screen of the fight. stage: for the mirror, or null. */
export function hang(town, ui, stage) {
  const { game } = ui.screens;
  const boards = new Boards({ ui, press: (act) => town.press(act), mirror: stage && ((canvas, size) => new Mirror(stage, canvas, size)) });
  game.node.append(boards.node);
  game.vitals.node.append(boards.own);
  game.foe.node.after(boards.bout); // beside the plate of whoever one fights, so that neither covers the other
  town.paper = {
    get busy() { return boards.busy; },
    draw(see) {
      boards.draw(see);
      if (boards.tells) town.lines = town.lines.filter((l) => l.where !== 'top');
    },
    dispose: () => boards.dispose(),
    boards,
  };
  return boards;
}
