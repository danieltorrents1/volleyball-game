// Everything around the fight: title, setting up a fight, HUD, results, options and help. It draws what it is told and reports
// what is pressed through `actions`; it never decides anything about the game. See the methods marked "public".
import { KITS, fitKit } from '../shared/gear.js';
import { drawing, el, setClass, show } from './ui/dom.js';
import { handcuffs, openHand } from './ui/glyphs.js';
import { helpSheet } from './ui/help.js';
import { Hud } from './ui/hud.js';
import { leaveNight, noticeSheet } from './ui/life-leave.js';
import { Morning } from './ui/life-morning.js';
import { Ready } from './ui/life-ready.js';
import { Rep, repSheet } from './ui/rep.js';
import { Results } from './ui/results.js';
import { optionsSheet } from './ui/settings.js';
import { SetUp } from './ui/setup.js';
import { frame, pauseSheet } from './ui/sheets.js';
import { loadLook, loadOptions, loadSetUp, save } from './ui/store.js';
import { Title, Wardrobe } from './ui/title.js';

const SHEETS = { options: optionsSheet, help: helpSheet, pause: pauseSheet, leave: leaveNight, notice: noticeSheet, rep: repSheet };
const TRIM = 14; // the police tape beside a panel, in style.css
const TOAST_MS = 2600;
const OWN = { nicked: handcuffs, spared: openHand }; // pictures drawn here, the others come from the game
const FOCUSABLE = 'button:not([disabled]), input, a[href], [tabindex="0"]';

export class UI {
  constructor({ root, actions = {}, options = {}, touch = false, life, portrait, icon }) {
    // A missing handler is not worth crashing a menu over.
    this.actions = new Proxy(actions, { get: (o, k) => o[k] || (() => {}) });
    Object.assign(this, { root, touch, life, portrait, icon }); // life: the book of One Life, see life.js
    this.look = loadLook();
    this.options = loadOptions(options);
    this.setUp = loadSetUp(); // the last fight against bots, as in store.js
    this.place = null; // null at home, 'setup' in a fight of our own making, 'lesson', or 'street' in One Life
    this.room = null;
    this.meId = -1;
    this.screen = null;
    this.stack = [];
    this.faces = new Map();

    this.root.classList.add('ui');
    setClass(this.root, 'touch', touch);
    this.wardrobe = new Wardrobe(this);
    this.rep = new Rep(this);
    this.screens = { title: null, setup: new SetUp(this), game: new Hud(this), results: new Results(this), ready: new Ready(this), morning: new Morning(this) };
    this.viewBox = el('div.view');
    this.scrim = el('div.scrim', { hidden: true, onclick: (e) => e.target === this.scrim && this.closeSheet() });
    this.toasts = el('div.toasts', { role: 'status' });
    this.root.append(this.viewBox, this.scrim, this.toasts);

    this.fit();
    if (globalThis.ResizeObserver) new ResizeObserver(() => this.fit()).observe(this.root);
    else addEventListener('resize', () => this.fit());
    this.root.addEventListener('keydown', (e) => this.key(e));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && !e.defaultPrevented && this.escape(e));
  }

  // ---- public: called by the game ------------------------------------------------------------------------------

  /** Everything is ready: away with the sign, and in through the front door. */
  boot() {
    this.screens.title = new Title(this);
    document.getElementById('loading')?.remove();
    this.show('title');
  }

  show(name) {
    if (!this.screens[name] || this.screen === name) return;
    this.screen = name;
    this.root.dataset.screen = name;
    this.closeSheet(true);
    const view = this.screens[name];
    this.viewBox.replaceChildren(view.node);
    if (name === 'title' || name === 'setup') view.node.append(this.wardrobe.node);
    this.wardrobe.open = name === 'title' ? 'hat' : null;
    this.wardrobe.update();
    if (name === 'game') view.clear();
    view.enter?.();
    this.refresh();
    this.moved();
  }

  /** The part of the stage the current menu leaves free, in CSS pixels inside the stage. */
  window() {
    const { w, h } = this;
    const panel = this.screens[this.screen]?.node.querySelector(':scope > .panel');
    if (!panel || this.screen === 'game') return { x: 0, y: 0, w, h };
    if (this.portraitWay) return { x: 0, y: this.inset.top, w: w - this.railWidth(), h: Math.max(80, panel.offsetTop - this.inset.top) };
    const x = panel.offsetLeft + panel.offsetWidth + TRIM;
    return { x, y: 0, w: Math.max(80, w - x - this.railWidth()), h };
  }

  /** Called with every room message. Cheap: only what differs is written. */
  setRoom(room, meId) {
    this.room = room;
    this.meId = meId;
    if (room && this.place === 'setup') this.#keep(room);
    this.refresh();
  }

  /** The fight as it is set up now, for the next time. */
  #keep({ settings, players }) {
    const { team } = players.find((p) => p.id === this.meId);
    const now = { settings, team, bots: players.filter((p) => p.bot !== null).map((p) => ({ level: p.bot, team: p.team })) };
    if (JSON.stringify(now) !== JSON.stringify(this.setUp)) save('setup', (this.setUp = now));
  }

  hud(h, fps) { this.screens.game.update(h, fps); }
  banner(text, o) { this.screens.game.banner(text, o); }
  feed(o) { this.screens.game.feed(o); }
  countdown(n) { this.screens.game.countdown(n); }
  /** Picture quality chosen when the page was opened, and what the graphics chip is good for: { started, now }. */
  picks = null;

  /** The hospital card for whoever has just lost: [{ place, name, by, weapon }], worst first, or null to take it away. */
  chart(rows) { this.screens.game.chart(rows); }
  lesson(text, o) { this.screens.game.lesson(text, o); }

  toast(text) {
    const node = el('p', null, text);
    this.toasts.append(node);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => node.remove(), Math.max(TOAST_MS, text.length * 70)); // long enough to read
  }

  /** True while a board covers the fight: the game should stop listening to thumbs and mouse. */
  get busy() { return this.stack.length > 0; }

  /** Throws away cached portraits and icons, for when better ones have become available. */
  refreshArt() {
    this.faces.clear();
    for (const box of this.root.querySelectorAll('.portrait')) box.look = null;
    this.screens.game.vitals.weapon = null;
    this.screens.results.awardKey = null;
    this.refresh();
  }

  // ---- used by the screens ----------------------------------------------------------------------------------------

  /** How much armour the present match allows. In One Life, and at home, people wear what they own. */
  get budget() { return !this.room || this.room.settings.mode === 'life' ? Infinity : KITS.find((k) => k.key === this.room?.settings.kit)?.budget ?? 0; }

  sound(name) { this.actions.sound(name); }

  changeLook(patch, sound) {
    Object.assign(this.look, patch);
    save('look', this.look);
    if (sound) this.sound(sound);
    this.wardrobe.update();
    this.screens.title?.update();
    this.actions.look(patch);
  }

  changeOptions(patch) {
    Object.assign(this.options, patch);
    save('options', this.options);
    this.actions.options(patch);
  }

  refresh() {
    if (!this.room) return;
    this.screens.setup.refresh();
    this.wardrobe.update();
    if (this.screen === 'game') this.screens.game.refresh();
    if (['results', 'ready', 'morning'].includes(this.screen)) this.screens[this.screen].refresh();
  }

  /** The life has changed: something won, lost, put on or chosen. */
  lifeChanged() {
    if (['title', 'ready', 'morning'].includes(this.screen)) this.screens[this.screen].refresh();
  }

  /** Tells somebody who has walked out of a night, once, what that has cost them. */
  tellPrice() {
    const { notice } = this.life;
    if (!notice) return;
    this.life.told();
    this.open('notice', notice);
  }

  /** Puts somebody's portrait in a box, unless it already shows them. */
  setFace(box, { color, hat, skin, kit: owned, wear = null }, px) {
    const kit = fitKit(owned, this.budget);
    const key = `${color}/${hat}/${skin}/${kit}/${wear ?? ''}/${px}`;
    if (box.look === key) return;
    box.look = key;
    let art = this.faces.get(key);
    if (!art) this.faces.set(key, (art = this.portrait({ color, hat, skin, kit, wear }, px)));
    const hang = () => box.look === key && box.replaceChildren(copyOf(art));
    hang();
    art.pending?.then(hang); // their clothes may still be on the way
  }

  /** The picture for a weapon or a way to go. */
  picture(key, px) {
    const id = `${key}/${px}`;
    let art = this.faces.get(id);
    if (!art) this.faces.set(id, (art = OWN[key]?.() || this.icon(key, px) || drawing('<svg viewBox="0 0 1 1"></svg>')));
    return copyOf(art);
  }

  openWardrobe(tray) {
    this.wardrobe.open = null;
    this.wardrobe.pick(tray);
  }

  openOptions() { this.open('options'); }
  openHelp() { this.open('help'); }
  openPause() { this.open('pause'); }

  /** Home. Out at night that has its price, and is asked first. */
  openLeave() {
    if (this.life.out) return this.open('leave');
    this.sound('ui.leave');
    this.closeSheet(true);
    this.actions.leave();
  }

  open(name, arg) {
    this.sound('ui.tap');
    const spec = SHEETS[name](this, arg);
    if (!this.stack.length) this.cameFrom = document.activeElement;
    this.stack.push({ name, node: frame(this, spec), focus: spec.focus });
    this.top();
    this.actions.busy(true);
  }

  /** Closes the top board, or all of them. */
  closeSheet(all = false) {
    if (!this.stack.length) return;
    if (all) this.stack.length = 0;
    else this.stack.pop();
    this.top();
    if (this.stack.length) return;
    this.cameFrom?.focus?.({ preventScroll: true });
    this.actions.busy(false);
  }

  top() {
    const sheet = this.stack.at(-1);
    show(this.scrim, !!sheet);
    this.scrim.replaceChildren(...(sheet ? [sheet.node] : []));
    this.viewBox.toggleAttribute('inert', !!sheet);
    if (sheet) (sheet.focus || sheet.node).focus({ preventScroll: true });
  }

  escape() {
    if (this.stack.length) this.closeSheet();
    else if (this.screen === 'game') this.openPause();
    else if (this.screen === 'ready') this.screens.ready.back();
    else if (this.screen === 'morning') this.screens.morning.leave();
    else if (this.screen === 'setup' || this.screen === 'results') this.openLeave();
  }

  /** Keeps Tab inside an open board, for browsers that do not know `inert`. */
  key(e) {
    const sheet = this.stack.at(-1)?.node;
    if (e.key !== 'Tab' || !sheet) return;
    const all = [...sheet.querySelectorAll(FOCUSABLE)];
    const at = all.indexOf(document.activeElement);
    const next = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : at === all.length - 1 ? 0 : at + 1;
    e.preventDefault();
    all[next]?.focus();
  }

  railWidth() {
    const rail = this.wardrobe.rail;
    return rail.isConnected ? rail.offsetWidth + this.inset.right + 8 : 0;
  }

  /** Something that changes the free window has moved. */
  moved() { this.actions.window(this.window()); }

  /** Sizes follow the stage, not the browser window: the stage may be lying on its side. */
  fit() {
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.portraitWay = h > w;
    const rem = Math.max(16, Math.min(26, this.portraitWay ? Math.min(w / 40, h / 58) : Math.min(w / 62, h / 36)));
    document.documentElement.style.fontSize = `${rem.toFixed(2)}px`;
    setClass(this.root, 'port', this.portraitWay);
    setClass(this.root, 'land', !this.portraitWay);
    setClass(this.root, 'roomy', !this.portraitWay && w >= 900 && h >= 560);
    setClass(this.root, 'slim', this.portraitWay ? h < 700 : h < 350);
    const s = getComputedStyle(this.root);
    this.inset = { top: parseFloat(s.getPropertyValue('--st')) || 0, right: parseFloat(s.getPropertyValue('--sr')) || 0 };
    this.moved();
  }
}

/** A canvas can only be in one place at a time, so every use gets its own. */
function copyOf(art) {
  if (!(art instanceof HTMLCanvasElement)) return art.cloneNode(true);
  const c = document.createElement('canvas');
  c.width = art.width;
  c.height = art.height;
  if (art.width && art.height) c.getContext('2d').drawImage(art, 0, 0);
  return c;
}
