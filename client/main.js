// The game in the browser: opens the right door (server, room code, practice), and once a frame carries the player's
// wishes to the room and the room's picture to the screen.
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
import { hostLine, localLine, peerLine, socketLine } from './net/lines.js';
import { Session } from './net/session.js';
import { News } from './news.js';
import { Overlay } from './overlay.js';
import { Parade } from './parade.js';
import { pilot } from './pilot.js';
import { grabDoes, weaponName } from './prompts.js';
import { portrait } from './render/fighters.js';
import { Stage } from './render/stage.js';
import { weaponIcons } from './render/weapons.js';
import { UI } from './ui.js';
import { Harm } from './ui/anatomy-words.js';
import { capOn, keys } from './ui/keys.js';
import { Verdict } from './verdict.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches || params.has('touch');
const IDLE = { move: [0, 0], buttons: 0, guard: null, at: null, strokes: [], next: 0 };
const RESULTS_AFTER = 2.4; // seconds the winner is admired before the table comes up
const HUD_EVERY = 90; // ms
const TURN = Math.tan((21 * Math.PI) / 180); // half the height of the picture of the menus, a metre away

/** Remembers for this visit who we are, so that a reload brings us back to our place. */
function token() {
  const fresh = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    const kept = sessionStorage.getItem('london-simulator.token') || fresh();
    sessionStorage.setItem('london-simulator.token', kept);
    return kept;
  } catch {
    return fresh();
  }
}

class Game {
  constructor() {
    this.size = { w: innerWidth, h: innerHeight };
    this.turned = false;
    this.session = null;
    this.room = null; // the room in this very page, if there is one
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

  async start() {
    const kind = await whichDoor();
    this.kind = kind;
    this.#title();
    this.life.say = (m, more) => this.session?.say(m, more);
    this.life.changed = () => {
      this.ui.lifeChanged();
      if (!this.session) this.#title();
    };
    this.stage.prepare(HOME);
    this.#draw(performance.now(), 0); // compiles everything while the sign is still up
    this.ui.boot({ kind });
    // Reloaded in the middle of a night with others: our place there is kept for a while.
    if (kind === 'server' && this.life.before && !this.life.street) this.#actions().join(this.ui.look);
    else this.ui.tellPrice();
    if (kind === 'static' && location.hash.length > 1) this.ui.openCode(location.hash.slice(1));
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
    // The browser takes the lock away whenever nobody looks at the page.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      this.governor.restart();
      this.awake = null;
      if (this.session) this.#stayAwake();
    });
    // An invitation opened while the page is already there only changes the end of the address.
    addEventListener('hashchange', () => !this.session && location.hash.length > 1 && this.ui.openCode(location.hash.slice(1)));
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

  async #stayAwake() {
    try {
      this.awake ||= await navigator.wakeLock?.request('screen');
    } catch {
      // Not on this device, or not without https.
    }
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
      join: (look) => this.#enter(socketLine(new URL('ws', location.href.replace(/^http/, 'ws')).href), look),
      host: (look) => this.#host(look),
      joinCode: (code, look) => {
        this.ui.toast('Looking for the host...');
        this.#enter(peerLine(code), look);
      },
      practise: (look, { level, count }) => this.#practise(look, { level, count }),
      drill: () => this.#learn(),
      lesson: () => !!this.room?.drill && !this.room.drill.over,
      skip: () => this.room?.drill?.skip(),
      look: (patch) => {
        this.session?.say('look', patch);
        if (this.session) Object.assign(this.session.look, patch);
        else this.#title();
      },
      settings: tell('settings'),
      addBot: (level) => this.session?.say('bot', { level }),
      removeBot: (id) => this.session?.say('unbot', { id }),
      kick: (id) => this.session?.say('kick', { id }),
      team: tell('team'),
      start: tell('start'),
      // A night cannot be called off once it has begun: whoever wants to go pays for it.
      stop: () => (this.life.out ? this.ui.openLeave() : this.session?.say('stop')),
      street: (look) => this.#street(look),
      dress: (life) => this.#title(life),
      expect: (map) => (this.soon = map), // built while people dress, not when they step out
      leave: (to) => this.#leave(true, to),
      options: (patch) => this.#options(patch),
      restart: () => location.reload(),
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
    this.controls.layout(this.size, this.edges);
  }

  #enter(open, look, then = null) {
    this.#leave(false);
    this.#fullscreen();
    this.#stayAwake();
    this.session = new Session({
      open,
      look: { ...look },
      life: () => this.life.bring(),
      token: token(),
      hooks: {
        welcome: () => {
          then?.(this.session);
          then = null;
        },
        room: (room, newRound) => this.#news(room, newRound),
        join: (join) => this.ui.setJoin(join),
        state: (state) => {
          this.ui.connection(state);
          if (state === 'lost') this.dropped = true;
        },
        refused: (why) => this.#refused(why),
        other: (msg) => msg.m === 'away' && this.ui.connection(msg.away ? 'away' : 'ok'),
      },
    });
  }

  /** This phone hosts: the room is in this page, and the others come in by a code. */
  #host(look) {
    this.room = new Room();
    this.#enter(localLine(this.room), look);
    this.host = hostLine({ room: this.room, onState: (state) => state === 'offline' && this.ui.toast('No internet. New people cannot find you just now.') });
  }

  #practise(look, { level, count }) {
    this.room = new Room();
    this.#enter(localLine(this.room), look, (s) => {
      for (let i = 0; i < count; i++) s.say('bot', { level });
      s.say('start');
    });
  }

  /** Learning to fight: alone with Big Kev, see shared/drill.js. */
  #learn() {
    this.room = new Room();
    this.#enter(localLine(this.room), this.ui.look, (s) => {
      s.say('settings', { mode: 'last', target: 3, map: 'shop', arms: 'blades', kit: 'none' });
      s.say('bot', { level: 0 });
      s.say('start');
      const { room } = this;
      const { name, hat, skin } = personOf('Big Kev');
      Object.assign(room.players.find((p) => p.bot !== null), { name, hat, skin });
      room.drill = new Drill(room.match, s.id);
      room.dirty = true;
      this.told = '';
    });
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

  /** One Life, alone: out onto the street, where tonight's people wait. */
  #street(look) {
    this.room = new Room({ street: true });
    this.#enter(localLine(this.room), look, (s) => {
      s.say('settings', { mode: 'life' });
      s.say('start');
    });
  }

  /** home: back to our own front door, to the screen `to`. Otherwise straight on to somewhere else. */
  #leave(home = true, to = 'title') {
    const cost = home && this.life.walkOut(true);
    this.session?.leave();
    this.session = null;
    if (home) {
      this.host?.close();
      this.host = this.room = null;
    }
    this.ui.connection('ok');
    if (!home) return;
    this.ui.setJoin(null);
    this.ui.setRoom(null, -1);
    this.ui.show(to);
    this.#title();
    this.#layout();
    this.sound.music('title');
    if (cost) this.ui.tellPrice();
  }

  #refused(why) {
    this.#leave();
    this.ui.toast({ old: 'This page is out of date. Reload it.', full: 'It is rammed in there. No room for one more.', kicked: 'You have been kicked out.', moved: 'You are playing in another window.', closed: 'The host has closed the game.', code: 'No game with that code.', offline: 'No internet. It is needed for a moment, to find the host.', away: 'The host does not answer. Is their screen on?', apart: 'This Wi-Fi keeps phones apart. Try a hotspot.' }[why] || 'They would not let you in.');
  }

  // ---------------------------------------------------------------- the room has news

  #news(room, newRound) {
    const { ui } = this;
    this.life.room(room, this.session.id, !!this.room?.street);
    ui.setRoom(room, this.session.id);
    if (room.phase === PHASE.LOBBY) {
      const dressing = ui.screen === 'ready' && this.waiting; // in the wardrobe, and may stay there
      this.waiting = true;
      if (ui.screen !== 'lobby' && !dressing) {
        ui.show('lobby');
        this.news.reset();
        this.sound.music('title');
        this.#layout();
      }
      this.parade.show(room.players);
      this.soon = room.next;
      ui.tellPrice();
      return;
    }
    this.waiting = false;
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
    if (room.phase === PHASE.MATCH_OVER && ui.screen === 'title') ui.show('lobby'); // came in when it was all over
    if (room.phase !== PHASE.MATCH_OVER && ui.screen !== 'game') {
      ui.show('game');
      this.harm.clear();
      this.stage.xray.prepare();
      this.governor.match();
      this.#layout();
      this.controls.reset();
      this.sound.music('fight');
    }
    ui.tellPrice();
  }

  /** life: something else than what they own, to try it on. */
  #title(life = this.life.life) {
    if (this.session) return this.parade.show(this.session.room.players.map((p) => (p.id === this.session.id ? { ...p, life } : p)));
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
    if (this.room && fighting && !(this.busy && this.room.playerCount === 1)) this.room.tick(now);
    else if (this.room) {
      this.room.now = null; // the menu is open: time stands still
      if (session?.room?.phase === PHASE.LOBBY || !session?.room) this.room.tick(now);
      else if (session) session.timeline.offset = null;
    }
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
    const { camera, controls, size, session, stage, ui } = this;
    const { timeline, room } = session;
    const view = (this.shown = timeline.frame(now, dt));
    if (this.ready !== view.map) this.#curtain(view);
    const me = view.fighters.find((f) => f.id === view.me) || null;
    const playing = ui.screen === 'game';
    controls.active = playing && !ui.busy;
    const wish = controls.on ? controls.poll(now) : IDLE;
    const target = this.lock.update(view, me, wish, camera, size);
    const alive = me?.alive ? me : null;
    controls.brave = !!alive && alive.hype >= HYPE.max && alive.hyped <= 0;
    controls.boxing = !!alive && alive.w === 0;
    const input = pilot(wish, { me: alive, target, cam: camera, size });
    session.steer(input);
    const mark = controls.on && !me?.floor ? this.marks.update(input, input.hover, { me: alive, target, now }) : null;

    const bird = view.birds.find((b) => b.pid === session.id) || null;
    camera.fight(view, { me, target, bird, winner: room.winner?.id, size, dt });
    if (ui.screen === 'results' || ui.screen === 'morning' || ui.screen === 'ready') camera.frame(this.home, size);
    this.life.watch(me);
    this.#happen(timeline.news, view);
    this.news.frame(view, room, session.id);
    if (view.phase === PHASE.MATCH_OVER && view.clock > RESULTS_AFTER && playing) {
      ui.rep.add(room, session.id);
      ui.show(room.settings.mode === 'life' && this.life.morning ? 'morning' : 'results');
      this.#layout();
      this.sound.music('title');
    }
    stage.draw(view, camera);
    if (playing) {
      this.#teach(this.room?.drill);
      const near = alive && target && Math.hypot(target.pos[6] - me.pos[6], target.pos[8] - me.pos[8]);
      const w = WEAPON_LIST[me?.w || 0];
      const inReach = near !== null && near !== false && near <= (w.kind === 'gun' ? 12 : w.reach[1]);
      const grab = grabDoes(alive, view);
      controls.aim(mark?.heart ? 'heart' : inReach ? 'near' : 'far');
      this.overlay.draw({ view, cam: camera, me, target, controls, wish, mark, wanted: this.room?.drill?.button, help: this.options.help, now, dt, grab, inReach });
      if (now - this.hudAt > HUD_EVERY) {
        this.hudAt = now;
        this.#hud(view, me, target, room, grab);
      }
      if (view.phase === PHASE.FIGHT) this.sound.music(view.t > view.fedsStart ? 'sudden' : 'fight');
    } else this.overlay.clear();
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
    const hints = this.options.help && !touch && view.phase === PHASE.FIGHT;
    this.ui.hud({
      clock: view.phase === PHASE.FIGHT ? (timed ? Math.max(0, 360 - view.clock) : view.t) : '',
      fedsIn: timed || view.phase !== PHASE.FIGHT ? null : view.fedsStart - view.t,
      me: me && { blood: me.blood, stamina: me.stamina, weapon: w.key, ammo: me.ammo, maxAmmo: w.ammo || 0, hurt: me.hurt, off: me.off, alive: me.alive, doll: me.doll, wounds: me.wounds, mended: me.mended, gush: me.gush, hype: me.hype, hyped: me.hyped, aid: me.aid, slack: me.slack, kit: me.kit, worn: me.worn, toss: hints && grab.act === 'throw' && capOn(device, 'grab'), spend: hints && this.controls.brave && capOn(device, 'hype') },
      device,
      fps: this.options.fps ? this.governor.fps : 0,
      prompt: hints && grab.act ? { act: grab.act, name: grab.p ? weaponName(grab.w) : '', cap: capOn(device, 'grab') } : null,
      verdict: view.phase === PHASE.FIGHT ? this.verdict.now(view, me) : null,
      players: room.players.map((p) => {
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

/** Was this page sent by a game server, by a website, or is it only a demo? */
async function whichDoor() {
  const said = document.querySelector('meta[name="london-door"]')?.content || params.get('door');
  if (said) return said;
  try {
    const answer = await fetch(new URL('api/info', location.href), { signal: AbortSignal.timeout?.(2500) });
    if ((await answer.json()).app === 'london-simulator') return 'server';
  } catch {
    // No game server here.
  }
  return 'static';
}

const fonts = ['600 20px Cabin', '700 20px Cabin', "600 20px 'Archivo Narrow'", "700 20px 'Archivo Narrow'"];
Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))])
  .catch(() => {})
  .then(() => {
    const game = new Game();
    if (params.has('debug')) globalThis.game = game;
    return game.start();
  })
  .catch((error) => {
    console.error(error);
    const text = $('loading-text');
    if (text) text.textContent = /webgl/i.test(error?.message || '') ? 'This browser cannot draw in 3D. Try Chrome or Safari.' : 'Something went wrong. Reload the page.';
  });

