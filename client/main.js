// The game in the browser: puts up a room in this very page, and once a frame carries the player's wishes to the room and
// the room's picture to the screen.
import { PHASE } from '../shared/constants.js';
import { personOf } from '../shared/cast.js';
import { Drill, WORDS } from '../shared/drill.js';
import { HYPE } from '../shared/injury.js';
import { HOME } from '../shared/maps.js';
import { Room } from '../shared/room.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { Sound } from './audio.js';
import { Camera } from './camera.js';
import { Governor, forgetLevel } from './governor.js';
import { Controls } from './input/controls.js';
import { Marks } from './input/mark.js';
import { Lock } from './lock.js';
import { Life } from './life.js';
import { armourShot } from './life-shots.js';
import { LINES, readLine } from './net/line.js';
import { Session } from './net/session.js';
import { News } from './news.js';
import { Overlay } from './overlay.js';
import { Parade } from './parade.js';
import { pilot } from './pilot.js';
import { grabDoes, weaponName } from './prompts.js';
import { portrait } from './render/fighters.js';
import { Stage } from './render/stage.js';
import { weaponIcons } from './render/weapons.js';
import { hang } from './street/boards.js';
import { TOWN_KEEPS, Town, ourStreet } from './street/town.js';
import { UI } from './ui.js';
import { Harm } from './ui/anatomy-words.js';
import { capOn, keys } from './ui/keys.js';
import { Verdict } from './verdict.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches || params.has('touch');
const IDLE = { move: [0, 0], buttons: 0, guard: null, at: null, strokes: [], next: 0, look: [0, 0], picks: [], asks: [], drifts: false };
const RESULTS_AFTER = 2.4; // seconds the winner is admired before the table comes up
const HUD_EVERY = 90; // ms
const TURN = Math.tan((21 * Math.PI) / 180); // half the height of the picture of the menus, a metre away

class Game {
  constructor() {
    this.size = { w: innerWidth, h: innerHeight };
    this.turned = false;
    this.session = null;
    this.room = null; // the room we are in
    this.town = null; // what we know of the streets while we are out there, see street/town.js
    this.home = { x: 0, y: 0, w: innerWidth, h: innerHeight }; // what the menu leaves free
    this.busy = false;
    this.hudAt = 0;
    this.last = performance.now();

    this.life = new Life();
    this.ui = new UI({ root: $('ui'), touch, life: this.life, actions: this.#actions(), portrait: (look, px) => this.#portrait(look, px), icon: (key, px) => this.#icon(key, px) });
    const { options } = this.ui;
    this.options = options;
    this.sound = new Sound(options);
    this.governor = new Governor({ options, touch, fixed: params.get('quality'), apply: () => this.#sharpen() });
    this.quality = this.governor.level;
    this.line = readLine(params.get('line')); // the delay of Roblox, to try it; what the address says comes before the options
    this.ui.picks = { started: options.quality, now: this.governor.auto };
    this.stage = new Stage($('game'), { quality: this.quality, gore: options.gore });
    this.stage.setXray(options.xray);
    this.camera = new Camera();
    this.controls = new Controls($('touch'), { place: (x, y) => this.#place(x, y), options, freed: () => !this.ui.busy && this.ui.openPause() });
    if (!touch) this.controls.device = 'mouse'; // so that nobody is told about thumbs before the mouse has moved
    this.overlay = new Overlay($('touch'));
    this.lock = new Lock();
    this.marks = new Marks();
    this.parade = new Parade();
    this.verdict = new Verdict();
    this.harm = new Harm(); // what happened to us in this match, for the chart of the body
    this.ui.harm = this.harm;
    this.news = new News({ ui: this.ui, sound: this.sound, options, call: (text, p, tone) => this.overlay.call(text, p, tone) });
    this.stage.scale = this.governor.share;
    this.#layout();
    this.#listen();
  }

  start() {
    this.#title();
    this.life.say = (m, more) => this.session?.say(m, more);
    this.life.changed = () => {
      this.ui.lifeChanged();
      if (!this.session) this.#title();
    };
    this.stage.prepare(HOME);
    this.#draw(performance.now(), 0); // compiles everything while the sign is still up
    this.ui.boot();
    this.ui.tellPrice();
    this.sound.music('title');
    requestAnimationFrame((t) => this.#frame(t));
  }

  // ---------------------------------------------------------------- the window

  #listen() {
    addEventListener('resize', () => this.#layout());
    globalThis.visualViewport?.addEventListener('resize', () => this.#layout());
    const wake = () => this.sound.unlock();
    for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, wake, { passive: true });
    $('touch').addEventListener('pointerdown', (e) => {
      if (this.ui.screen !== 'game' && this.scene === 'parade') this.parade.poke(...this.#place(e.clientX, e.clientY), this.camera, this.size);
    });
    document.addEventListener('visibilitychange', () => document.hidden || this.governor.restart());
    for (const type of ['gesturestart', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault());
  }

  /** An upright phone shows the fight lying on its side: turn the phone, not your neck. */
  #layout() {
    const [W, H] = [innerWidth, innerHeight];
    const turned = touch && H > W && this.ui.screen === 'game';
    const node = $('stage');
    node.classList.toggle('turned', turned);
    Object.assign(node.style, {
      inset: 'auto', left: 0, top: 0, width: `${turned ? H : W}px`, height: `${turned ? W : H}px`, transformOrigin: '0 0', transform: turned ? `translateX(${W}px) rotate(90deg)` : '',
    });
    this.turned = turned;
    this.size = turned ? { w: H, h: W } : { w: W, h: H };
    this.stage.resize(this.size.w, this.size.h);
    this.overlay.resize(this.size);
    this.ui.fit();
    const s = getComputedStyle(node);
    const edge = (name) => parseFloat(s.getPropertyValue(name)) || 0;
    this.edges = { left: edge('--sl'), right: edge('--sr'), top: edge('--st'), bottom: edge('--sb') };
    this.controls.layout(this.size, this.edges);
    this.vitals = null; // measured when it is wanted
  }

  /** From the browser's coordinates to those of the stage. */
  #place(x, y) {
    return this.turned ? [y, innerWidth - x] : [x, y];
  }

  // Phones that can: no address bar, and sideways.
  #fullscreen() {
    if (!touch || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }

  // ---------------------------------------------------------------- pictures for the menus

  #portrait(look, px) {
    return portrait(this.stage.kit, this.stage.renderer, look, Math.round(px * Math.min(devicePixelRatio || 1, 2)));
  }

  #icon(key, px) {
    this.icons ||= weaponIcons(this.stage.kit, this.stage.renderer, 96);
    const c = (this.icons[key] ??= armourShot(this.stage.kit, this.stage.renderer, key, 96));
    if (c) Object.assign(c.style, { width: `${px}px`, height: `${px}px` });
    return c;
  }

  // ---------------------------------------------------------------- what the menus ask for

  #actions() {
    const tell = (m) => (more) => this.session?.say(m, more);
    return {
      setup: () => this.#setUp(),
      drill: () => this.#learn(),
      street: () => this.#street(),
      town: () => this.#out(),
      lesson: () => !!this.room?.drill && !this.room.drill.over,
      skip: () => this.room?.drill?.skip(),
      look: (patch) => (this.session ? this.session.say('look', patch) : this.#title()),
      settings: tell('settings'),
      addBot: (level) => this.session?.say('bot', { level }),
      removeBot: (id) => this.session?.say('unbot', { id }),
      team: tell('team'),
      start: tell('start'),
      stop: tell('stop'),
      dress: (life) => this.#title(life),
      expect: (map) => (this.soon = map), // built while people dress, not when they step out
      leave: (to) => this.#leave(true, to),
      options: (patch) => this.#options(patch),
      restart: () => location.reload(),
      line: () => this.line, // what the address says about the delay, or null if the options decide
      sound: (name) => this.sound.ui(name),
      busy: (on) => (this.busy = on),
      window: (rect) => (this.home = rect),
    };
  }

  #options(patch) {
    Object.assign(this.options, patch);
    this.sound.setVolumes(patch);
    if (patch.gore) this.stage.setGore(patch.gore);
    if ('xray' in patch) this.stage.setXray(patch.xray);
    if (patch.quality === 'auto') forgetLevel(); // what was too much once may do now
    if ('sharp' in patch) this.#sharpen();
    if ('line' in patch) {
      this.line = null; // what is chosen now counts, and no longer what the address says
      if (this.session) this.session.line.how = LINES[patch.line];
    }
    this.controls.layout(this.size, this.edges);
  }

  /**
   * Into a room of our own. place: 'setup', 'lesson', 'street', where the bots are those who wait there that night, or 'town',
   * the open streets. The room hears at once what is said to it before the first frame, so that is the time to tell it what is wanted.
   */
  #enter(place) {
    this.#leave(false);
    this.#fullscreen();
    const out = place === 'town';
    this.room = new Room({ street: place === 'street', keep: out ? TOWN_KEEPS : null });
    this.town = out ? new Town({ say: (m, more) => this.session?.say(m, more) }) : null;
    if (out) hang(this.town, this.ui, this.stage);
    this.controls.set({ town: out, walking: out, armed: false });
    this.ui.place = place;
    this.session = new Session({
      room: this.room,
      look: { ...this.ui.look },
      life: this.life.life,
      street: out ? ourStreet() : null,
      how: this.line || LINES[this.options.line],
      hooks: { room: (news, newRound) => this.#news(news, newRound), other: (msg) => this.town?.hear(msg) },
    });
    return this.session;
  }

  /** Where one sets up a fight against bots: as it was left last time. */
  #setUp() {
    const { settings, team, bots } = this.ui.setUp;
    const s = this.#enter('setup');
    s.say('settings', settings);
    for (const { level } of bots) s.say('bot', { level });
    s.say('team', { team });
    this.room.players.slice(1).forEach((p, i) => s.say('team', { id: p.id, team: bots[i].team }));
  }

  /** Learning to fight: alone with Big Kev, see shared/drill.js. */
  #learn() {
    const s = this.#enter('lesson');
    const { room } = this;
    s.say('settings', { mode: 'last', target: 3, map: 'shop', arms: 'blades', kit: 'none' });
    s.say('bot', { level: 0 });
    s.say('start');
    const { name, hat, skin } = personOf('Big Kev');
    Object.assign(room.players.find((p) => p.bot !== null), { name, hat, skin });
    room.drill = new Drill(room.match, s.id);
    this.told = '';
  }

  // What he says goes on the sign, in the words of whatever the player holds in their hands.
  #teach(drill) {
    const { device } = this.controls;
    const told = drill ? `${drill.changed} ${device}` : '';
    if (told === this.told) return;
    this.told = told;
    const word = (k) => (device === 'mouse' && ['block', 'dodge', 'grab', 'hype'].includes(k) ? keys.say(k)
      : device === 'mouse' && k === 'walk' ? ['up', 'left', 'down', 'right'].map((d) => keys.main(d)).join(' ') : WORDS[device][k]);
    this.ui.lesson(drill && drill.say.text.replace(/\{(\w+)\}/g, (_, k) => word(k)), drill?.say);
  }

  /** One Life: out onto the street, where tonight's people wait. */
  #street() {
    const s = this.#enter('street');
    s.say('settings', { mode: 'life' });
    s.say('start');
  }

  /** The open streets: walk about, talk, buy, earn, and fight whoever wants it. */
  #out() {
    const s = this.#enter('town');
    s.say('settings', { mode: 'streets' });
    s.say('start');
  }

  /** home: back to our own front door, to the screen `to`. Otherwise straight on to somewhere else. */
  #leave(home = true, to = 'title') {
    const cost = home && this.life.walkOut();
    this.session?.leave();
    this.town?.paper?.dispose();
    this.session = this.room = this.town = null;
    this.controls.lend(false);
    this.controls.set({ town: false, walking: false, armed: false });
    this.camera.home();
    if (!home) return;
    this.ui.place = null;
    this.ui.setRoom(null, -1);
    this.ui.show(to);
    this.#title();
    this.#layout();
    this.sound.music('title');
    if (cost) this.ui.tellPrice();
  }

  // ---------------------------------------------------------------- the room has news

  #news(room, newRound) {
    const { ui } = this;
    this.life.room(room, this.session.id);
    this.town?.room(room, this.session.id);
    // In the streets names stand over heads, and not all of them along the top.
    ui.setRoom(this.town ? { ...room, players: room.players.filter((p) => p.id === this.session.id) } : room, this.session.id);
    ui.screens.game.chips.node.hidden = !!this.town;
    if (room.phase === PHASE.LOBBY) {
      if (ui.screen !== 'setup') {
        ui.show('setup');
        this.news.reset();
        this.sound.music('title');
        this.#layout();
      }
      this.parade.show(room.players);
      this.soon = room.next;
      return;
    }
    if (newRound) {
      this.ready = null;
      this.camera.cut();
      this.overlay.forget();
      this.lock = new Lock();
      this.news.stop = -1;
      this.verdict.clear();
      this.governor.restart();
    }
    this.soon = room.phase === PHASE.ROUND_OVER || room.phase === PHASE.COUNTDOWN ? room.next : null;
    if (room.phase !== PHASE.MATCH_OVER && ui.screen !== 'game') {
      ui.show('game');
      this.harm.clear();
      this.stage.xray.prepare();
      this.governor.match();
      this.#layout();
      this.controls.reset();
      this.sound.music(this.town ? null : 'fight');
    }
  }

  /** Alone in front of our own door. life: something else than what they own, to try it on. */
  #title(life = this.life.life) {
    this.parade.show([{ ...this.ui.look, id: 1, team: -1, name: '', life }], this.#menuCamera().stand);
  }

  #menuCamera() {
    const { menu } = this.stage.prepare(HOME);
    return this.size.h > this.size.w ? { ...menu, ...menu.portrait } : menu;
  }

  // ---------------------------------------------------------------- one frame

  #frame(t) {
    requestAnimationFrame((next) => this.#frame(next));
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (document.hidden) return;
    this.#draw(now, dt);
    this.governor.frame(dt * 1000, performance.now() - now);
  }

  #draw(now, dt) {
    const { ui, session, stage } = this;
    const fighting = session?.room && session.room.phase !== PHASE.LOBBY;
    this.scene = fighting ? 'fight' : 'parade';
    if (!fighting || !this.busy) session?.play(dt * 1000); // with the menu open the fight stands still
    if (fighting) this.#fight(now, dt);
    else this.#idle(now, dt);
    if (this.soon && !stage.has(this.soon) && this.#quiet()) {
      stage.prepare(this.soon);
      this.soon = null;
      this.governor.restart();
    }
    this.sound.frame(this.shown, { p: this.camera.p, right: this.camera.right }, dt);
    ui.lastFrame = now;
  }

  // A moment when nobody minds if the picture stands still for a second.
  #quiet() {
    if (this.scene === 'parade') return this.shown.time > 1.2 && !this.controls.on;
    const { view } = this.session.timeline;
    return view.phase === PHASE.ROUND_OVER && view.clock > 2.2;
  }

  /** Before and between matches: people stand about at home behind the menus. */
  #idle(now, dt) {
    const { camera, parade, size, stage } = this;
    this.controls.active = false;
    const view = (this.shown = parade.frame(now, dt));
    if (this.session?.room) {
      const n = Math.max(1, Math.ceil(this.session.room.players.length / (this.session.room.players.length > 4 ? 2 : 1)));
      const { home } = this;
      const away = Math.max((n * 0.95 + 0.9) / (2 * TURN * (home.w / size.h)), 2.7 / (2 * TURN * (home.h / size.h)), 3.4);
      camera.still({ p: [0, 1.45, away - 1.9], look: [0, 1.02, -1.9], fov: 42 }, size, home);
    } else {
      const m = this.#menuCamera();
      camera.shift = [0, 0];
      if (this.ui.screen === 'ready') {
        // Dressing: all of them, in the middle of what the board leaves free.
        const { home } = this;
        const [x, , z] = m.stand;
        const away = Math.max(1.35 / (2 * TURN * (home.w / size.h)), 2.3 / (2 * TURN * (home.h / size.h)));
        camera.still({ p: [x - 0.35, 1.35, z + away], look: [x, 0.98, z], fov: 42 }, size, home);
      } else camera.still(m, size);
    }
    this.#happen(parade.timeline.news, view);
    stage.draw(view, camera);
    this.overlay.clear();
  }

  #fight(now, dt) {
    const { camera, controls, size, session, stage, town, ui } = this;
    const { timeline, room } = session;
    const view = (this.shown = timeline.frame(session.now, dt));
    if (this.ready !== view.map) this.#curtain(view);
    const me = view.fighters.find((f) => f.id === view.me) || null;
    const playing = ui.screen === 'game';
    controls.active = playing && !ui.busy;
    const wish = controls.on ? controls.poll(now) : { ...IDLE };
    const alive = me?.alive ? me : null;
    const grab = grabDoes(alive, view);
    const found = this.lock.update(view, me, wish, camera, size, town && town.asks(view, me, wish, grab));
    const target = town ? town.leads(camera, view, me, wish, found, this.lock.picked, dt) : found;
    const walking = !!town && !town.walk.fighting;
    controls.brave = !!alive && alive.hype >= HYPE.max && alive.hyped <= 0;
    controls.boxing = !!alive && alive.w === 0;
    if (town) {
      controls.set({ town: true, walking, armed: !!alive && !alive.away, at: [size.w * 0.585, size.h * 0.47] });
      controls.lend(!!town.paper?.busy);
    }
    const input = pilot(wish, { me: alive, target, cam: camera, size });
    if (walking) input.target = town.listens(view);
    session.steer(input);
    const mark = controls.on && !me?.floor && !walking ? this.marks.update(input, input.hover, { me: alive, target, now }) : null;

    if (town) {
      town.films(camera, view, me, target, size, dt);
      if (!walking) controls.carry((camera.slid * size.w) / 2);
    } else {
      const bird = view.birds.find((b) => b.pid === session.id) || null;
      camera.fight(view, { me, target, bird, winner: room.winner?.id, size, dt });
    }
    if (ui.screen === 'results' || ui.screen === 'morning') camera.frame(this.home, size);
    this.life.watch(me);
    this.#happen(timeline.news, view);
    this.news.frame(view, room, session.id);
    if (view.phase === PHASE.MATCH_OVER && view.clock > RESULTS_AFTER && playing) {
      ui.rep.add(room, session.id);
      ui.show(room.settings.mode === 'life' && this.life.morning ? 'morning' : 'results');
      this.#layout();
      this.sound.music('title');
    }
    if (town && town.looks(view, me, camera, controls.device, dt)) this.overlay.dip = 1.3;
    town?.shows(stage.arena, timeline, ui.look.color);
    stage.draw(view, camera);
    if (playing) {
      this.#teach(this.room.drill);
      const near = alive && target && Math.hypot(target.pos[6] - me.pos[6], target.pos[8] - me.pos[8]);
      const w = WEAPON_LIST[me?.w || 0];
      const inReach = near !== null && near !== false && near <= (w.kind === 'gun' ? 12 : w.reach[1]);
      controls.aim(mark?.heart ? 'heart' : inReach ? 'near' : 'far');
      this.overlay.draw({ view, cam: camera, me, target, controls, wish, mark, wanted: this.room.drill?.button, help: this.options.help, now, dt, grab, inReach, town: town && this.#sees(town, walking) });
      if (now - this.hudAt > HUD_EVERY) {
        this.hudAt = now;
        this.#hud(view, me, target, room, grab);
      }
      if (town) this.sound.music(walking ? null : 'fight');
      else if (view.phase === PHASE.FIGHT) this.sound.music(view.t > view.fedsStart ? 'sudden' : 'fight');
    } else this.overlay.clear();
  }

  // What the overlay paints of the streets.
  #sees(town, walking) {
    const { device } = this.controls;
    this.vitals ||= this.#spot(this.ui.screens.game.vitals.node);
    return {
      walking, danger: town.walk.town.danger, signs: town.signs, lines: town.lines, use: town.usable, cap: capOn(device, 'grab'), edges: this.edges, vitals: this.vitals,
    };
  }

  /** Where something of the menus is, in the coordinates of the stage, or null if it is not there. */
  #spot(node) {
    const { offsetWidth: w, offsetHeight: h } = node;
    if (!w) return null;
    let [x, y] = [0, 0];
    for (let n = node; n && n !== $('stage'); n = n.offsetParent) [x, y] = [x + n.offsetLeft, y + n.offsetTop];
    return { x, y, w, h };
  }

  #happen(news, view) {
    for (const e of news) {
      this.stage.event(e, view);
      this.sound.event(e, view);
      if (this.scene !== 'fight') continue;
      const { timeline, room } = this.session;
      this.news.event(e, timeline, room);
      this.verdict.event(e, timeline, room);
      if (e.f >= 0 && timeline.who(e.f)?.id === timeline.meId) this.harm.event(e);
      this.life.event(e, this.session.timeline.owners, this.session.id);
    }
    const { shake } = this.stage.fx;
    const k = this.options.shake;
    if (k < 1) for (const axis of ['x', 'y', 'z', 'roll']) shake[axis] *= k;
  }

  // A round begins. Whatever it can bring is made now, during the countdown, and not when the first blow lands.
  #curtain(view) {
    this.ready = view.map;
    this.stage.warm(view, this.camera).catch((e) => console.warn('Not rehearsed:', e.message));
  }

  #hud(view, me, target, room, grab) {
    const w = WEAPON_LIST[me?.w || 0];
    const timed = view.fedsStart === Infinity;
    const { device } = this.controls;
    const { town } = this;
    const hints = this.options.help && !touch && view.phase === PHASE.FIGHT && !town?.usable;
    this.ui.hud({
      clock: town ? null : view.phase === PHASE.FIGHT ? (timed ? Math.max(0, 360 - view.clock) : view.t) : '',
      fedsIn: town || timed || view.phase !== PHASE.FIGHT ? null : view.fedsStart - view.t,
      me: me && { blood: me.blood, stamina: me.stamina, weapon: w.key, ammo: me.ammo, maxAmmo: w.ammo || 0, hurt: me.hurt, off: me.off, alive: me.alive, doll: me.doll, wounds: me.wounds, mended: me.mended, gush: me.gush, hype: me.hype, hyped: me.hyped, aid: me.aid, slack: me.slack, kit: me.kit, worn: me.worn, toss: hints && grab.act === 'throw' && capOn(device, 'grab'), spend: hints && this.controls.brave && capOn(device, 'hype') },
      device,
      fps: this.options.fps ? this.governor.fps : 0,
      prompt: hints && grab.act ? { act: grab.act, name: grab.p ? weaponName(grab.w) : '', cap: capOn(device, 'grab') } : null,
      verdict: view.phase === PHASE.FIGHT ? this.verdict.now(view, me) : null,
      players: town ? [] : room.players.map((p) => {
        const f = view.fighters.find((o) => o.pid === p.id && o.alive);
        return { id: p.id, blood: f ? f.blood : 0, alive: !!f };
      }),
      watching: null,
      target: target && { name: target.name, color: target.color, blood: target.blood, stamina: target.stamina, guardless: target.stun, off: target.off, doll: target.doll, gush: target.gush, hype: target.hype, hyped: target.hyped, kit: target.kit },
    });
  }

  /** Draws as many pixels as the player wants and the machine can. */
  #sharpen() {
    this.stage.scale = this.governor.share;
    this.stage.resize(this.size.w, this.size.h);
  }
}

const fonts = ['600 20px Cabin', '700 20px Cabin', "600 20px 'Archivo Narrow'", "700 20px 'Archivo Narrow'"];
Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))])
  .catch(() => {})
  .then(() => {
    const game = new Game();
    if (params.has('debug')) globalThis.game = game;
    game.start();
    if (params.has('town')) game.ui.actions.town(); // straight out into the streets
  })
  .catch((error) => {
    console.error(error);
    const text = $('loading-text');
    if (text) text.textContent = /webgl/i.test(error?.message || '') ? 'This browser cannot draw in 3D. Try Chrome or Safari.' : 'Something went wrong. Reload the page.';
  });

