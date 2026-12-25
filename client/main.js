// The game in the browser: opens the right door (server, room code, practice), and once a frame carries the player's
// wishes to the room and the room's picture to the screen.
import { PHASE } from '../shared/constants.js';
import { BOTTLE } from '../shared/injury.js';
import { HOME } from '../shared/maps.js';
import { Room } from '../shared/room.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { Sound } from './audio.js';
import { Camera } from './camera.js';
import { Controls } from './input/controls.js';
import { Marks } from './input/mark.js';
import { Lock } from './lock.js';
import { hostLine, localLine, peerLine, socketLine } from './net/lines.js';
import { Session } from './net/session.js';
import { News } from './news.js';
import { Overlay } from './overlay.js';
import { Parade } from './parade.js';
import { pilot } from './pilot.js';
import { portrait } from './render/fighters.js';
import { Stage } from './render/stage.js';
import { weaponIcons } from './render/weapons.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches || params.has('touch');
const IDLE = { move: [0, 0], buttons: 0, guard: null, at: null, strokes: [], next: false };
const RESULTS_AFTER = 2.4; // seconds the winner is admired before the table comes up
const HUD_EVERY = 90; // ms
const REACH = 1.35; // how far Grab reaches: the same as in shared/sim.js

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
    this.pace = { bad: 0, good: 0, scale: 1 };

    this.ui = new UI({ root: $('ui'), touch, actions: this.#actions(), portrait: (look, px) => this.#portrait(look, px), icon: (key, px) => this.#icon(key, px) });
    const { options } = this.ui;
    this.options = options;
    this.sound = new Sound(options);
    this.quality = params.get('quality') || (options.quality === 'auto' ? (touch ? 'medium' : 'high') : options.quality);
    this.stage = new Stage($('game'), { quality: this.quality, gore: options.gore });
    this.camera = new Camera();
    this.controls = new Controls($('touch'), { place: (x, y) => this.#place(x, y), options });
    this.overlay = new Overlay($('touch'));
    this.lock = new Lock();
    this.marks = new Marks();
    this.parade = new Parade();
    this.news = new News({ ui: this.ui, sound: this.sound, options, call: (text, p, tone) => this.overlay.call(text, p, tone) });
    this.#layout();
    this.#listen();
  }

  async start() {
    const kind = await whichDoor();
    this.kind = kind;
    this.#title();
    this.stage.prepare(HOME);
    this.#draw(performance.now(), 0); // compiles everything while the sign is still up
    this.ui.boot({ kind });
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
    const c = this.icons[key];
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
      drill: () => this.#practise(this.ui.look, { level: 0, count: 1 }),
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
      stop: tell('stop'),
      leave: () => this.#leave(),
      options: (patch) => this.#options(patch),
      sound: (name) => this.sound.ui(name),
      busy: (on) => (this.busy = on),
      window: (rect) => (this.home = rect),
    };
  }

  #options(patch) {
    Object.assign(this.options, patch);
    this.sound.setVolumes(patch);
    if (patch.gore) this.stage.setGore(patch.gore);
    this.controls.layout(this.size, this.edges);
  }

  #enter(open, look, then = null) {
    this.#leave(false);
    this.#fullscreen();
    this.#stayAwake();
    this.session = new Session({
      open,
      look: { ...look },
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

  #leave(home = true) {
    this.session?.leave();
    this.session = null;
    if (home) {
      this.host?.close();
      this.host = this.room = null;
    }
    this.ui.connection('ok');
    if (!home) return;
    this.ui.setJoin(null);
    this.ui.show('title');
    this.#title();
    this.#layout();
    this.sound.music('title');
  }

  #refused(why) {
    this.#leave();
    this.ui.toast({ old: 'This page is out of date. Reload it.', full: 'It is rammed in there. No room for one more.', kicked: 'You have been kicked out.', moved: 'You are playing in another window.', closed: 'The host has closed the game.', code: 'No game with that code.', offline: 'No internet. It is needed for a moment, to find the host.', away: 'The host does not answer. Is their screen on?', apart: 'This Wi-Fi keeps phones apart. Try a hotspot.' }[why] || 'They would not let you in.');
  }

  // ---------------------------------------------------------------- the room has news

  #news(room, newRound) {
    const { ui } = this;
    ui.setRoom(room, this.session.id);
    if (room.phase === PHASE.LOBBY) {
      if (ui.screen !== 'lobby') {
        ui.show('lobby');
        this.news.reset();
        this.sound.music('title');
        this.#layout();
      }
      this.parade.show(room.players);
      this.soon = room.next;
      return;
    }
    if (newRound) {
      this.camera.cut();
      this.overlay.forget();
      this.lock = new Lock();
      this.news.stop = -1;
    }
    this.soon = room.phase === PHASE.ROUND_OVER || room.phase === PHASE.COUNTDOWN ? room.next : null;
    if (room.phase !== PHASE.MATCH_OVER && ui.screen !== 'game') {
      ui.show('game');
      this.#layout();
      this.controls.reset();
      this.sound.music('fight');
    }
  }

  #title() {
    this.parade.show([{ ...this.ui.look, id: 1, team: -1, name: '' }], this.#menuCamera().stand);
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
    this.#governor(dt);
    this.#draw(now, dt);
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
      const tan = Math.tan((21 * Math.PI) / 180);
      const away = Math.max((n * 0.95 + 0.9) / (2 * tan * (home.w / size.h)), 2.7 / (2 * tan * (home.h / size.h)), 3.4);
      camera.still({ p: [0, 1.45, away - 1.9], look: [0, 1.02, -1.9], fov: 42 }, size, home);
    } else {
      const m = this.#menuCamera();
      camera.shift = [0, 0];
      camera.still(m, size);
    }
    this.#happen(parade.timeline.news, view);
    stage.draw(view, camera);
    this.overlay.clear();
  }

  #fight(now, dt) {
    const { camera, controls, size, session, stage, ui } = this;
    const { timeline, room } = session;
    const view = (this.shown = timeline.frame(now, dt));
    if (!stage.has(view.map)) this.#curtain(view.map);
    const me = view.fighters.find((f) => f.id === view.me) || null;
    const playing = ui.screen === 'game';
    controls.active = playing && !ui.busy;
    const wish = controls.on ? controls.poll(now) : IDLE;
    const target = this.lock.update(view, me, wish, camera, size);
    const alive = me?.alive ? me : null;
    controls.brave = !!alive && alive.bottle >= BOTTLE.max && alive.nerve <= 0;
    const input = pilot(wish, { me: alive, target, cam: camera, size });
    session.steer(input);
    const mark = controls.on ? this.marks.update(input, input.hover, { me: alive, target, now }) : null;

    const bird = view.birds.find((b) => b.pid === session.id) || null;
    camera.fight(view, { me, target, bird, winner: room.winner?.id, size, dt });
    if (ui.screen === 'results') camera.frame(this.home, size);
    this.#happen(timeline.news, view);
    this.news.frame(view, room, session.id);
    if (view.phase === PHASE.MATCH_OVER && view.clock > RESULTS_AFTER && playing) {
      ui.rep.add(room, session.id);
      ui.show('results');
      this.#layout();
      this.sound.music('title');
    }
    stage.draw(view, camera);
    if (playing) {
      const near = alive && target && Math.hypot(target.pos[6] - me.pos[6], target.pos[8] - me.pos[8]);
      const w = WEAPON_LIST[me?.w || 0];
      this.overlay.draw({ view, cam: camera, me, target, controls, wish, mark, help: this.options.help, now, dt, hands: alive && this.#hands(alive, view), inReach: near !== null && near !== false && near <= (w.kind === 'gun' ? 12 : w.reach[1]) });
      if (now - this.hudAt > HUD_EVERY) {
        this.hudAt = now;
        this.#hud(view, me, target, room);
      }
      if (view.phase === PHASE.FIGHT) this.sound.music(view.t > view.fogStart ? 'sudden' : 'fight');
    } else this.overlay.clear();
  }

  // What Grab would do now, in the order in which the fight decides it.
  #hands(me, view) {
    if (view.items.some((i) => i.near) || view.pads.some((p) => p.w >= 0 && Math.hypot(p.p[0] - me.pos[6], p.p[2] - me.pos[8]) < REACH)) return 'grab';
    if (me.face) return 'butt';
    if (me.sore) return 'aid';
    return me.w > 0 ? 'throw' : null;
  }

  #happen(news, view) {
    for (const e of news) {
      this.stage.event(e, view);
      this.sound.event(e, view);
      if (this.scene === 'fight') this.news.event(e, this.session.timeline, this.session.room);
    }
    const { shake } = this.stage.fx;
    const k = this.options.shake;
    if (k < 1) for (const axis of ['x', 'y', 'z', 'roll']) shake[axis] *= k;
  }

  // The arena is not ready: better a sign than a frozen picture.
  #curtain(key) {
    this.stage.prepare(key);
  }

  #hud(view, me, target, room) {
    const w = WEAPON_LIST[me?.w || 0];
    const timed = view.fogStart === Infinity;
    this.ui.hud({
      clock: view.phase === PHASE.FIGHT ? (timed ? Math.max(0, 360 - view.clock) : view.t) : '',
      fogIn: timed || view.phase !== PHASE.FIGHT ? null : view.fogStart - view.t,
      me: me && { blood: me.blood, puff: me.puff, weapon: w.key, ammo: me.ammo, maxAmmo: w.ammo || 0, hurt: me.hurt, off: me.off, alive: me.alive, doll: me.doll, wounds: me.wounds, mended: me.mended, gush: me.gush, bottle: me.bottle, nerve: me.nerve, aid: me.aid, slack: me.slack, kit: me.kit, worn: me.worn },
      players: room.players.map((p) => {
        const f = view.fighters.find((o) => o.pid === p.id && o.alive);
        return { id: p.id, blood: f ? f.blood : 0, alive: !!f };
      }),
      watching: null,
      target: target && { name: target.name, color: target.color, blood: target.blood, puff: target.puff, guardless: target.stun, off: target.off, doll: target.doll, gush: target.gush, bottle: target.bottle, nerve: target.nerve, kit: target.kit },
    });
  }

  // Keeps the picture smooth by drawing fewer pixels where the phone cannot keep up.
  #governor(dt) {
    const { pace, stage } = this;
    if (dt > 0.09) return; // a hiccup, not a trend
    if (dt > 0.0195) pace.bad += dt;
    else pace.bad = Math.max(0, pace.bad - dt * 0.7);
    pace.good = dt < 0.0175 ? pace.good + dt : 0;
    if (pace.bad > 1.1 && pace.scale > 0.5) {
      pace.scale = Math.max(0.5, pace.scale * 0.86);
      pace.bad = pace.good = 0;
      pace.limit = pace.scale;
    } else if (pace.good > 14 && pace.scale < 1 && pace.scale < (pace.limit || 1) * 1.1) {
      pace.scale = Math.min(1, pace.scale * 1.08);
      pace.good = 0;
    } else return;
    stage.scale = pace.scale;
    stage.resize(this.size.w, this.size.h);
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

