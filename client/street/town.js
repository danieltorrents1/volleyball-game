// Out in the streets, the page's side of it. What the rules say goes to what one knows of the town (`see`, shared/boards.js), to the drawing and to people's clothes;
// what is pressed goes back to the rules. And once a frame it says what camera, lock and controls are to do: `Walk` in walk.js works that out.
// client/main.js asks it; the boards of the streets hang themselves into `paper`.
import { flip, frame, hear, linesOf, meet, newSee, press, signsOf, use, useOf } from '../../shared/boards.js';
import { BTN, PARTS } from '../../shared/constants.js';
import { THINGS } from '../../shared/life.js';
import { sweep } from '../camera.js';
import { capOn, keys } from '../ui/keys.js';
import { load, save } from '../ui/store.js';
import { Walk, jogs, rivalOf } from './walk.js';

const LOOKS = 0.1; // seconds between two looks round: words need no more
const SEES = 40; // metres within which people count as near
const BARE = { house: [], stash: [], wardrobe: [] }; // a room that is somebody else's
/** What one moves with, in the words of the first signs. */
const HANDS = {
  touch: { walk: 'your left thumb', look: 'your right thumb', use: 'The hand', phone: 'The phone' },
  pad: { walk: 'the left stick', look: 'the right stick', use: 'X', phone: 'View' },
};

/** What the town remembers while the page is closed: see `keep` in shared/room.js. */
export const TOWN_KEEPS = { load: () => load('town'), save: (town) => save('town', town) };
/** And what we own there, for the greeting. */
export const ourStreet = () => load('street');

export class Town {
  /** say(m, more): to the rules. */
  constructor({ say }) {
    this.say = say;
    this.see = newSee();
    this.walk = new Walk();
    this.paper = null; // the boards: { draw(see), busy: does one of them want the mouse? }
    this.players = []; // see `room` in client/main.js
    this.id = -1;
    this.wait = 0; // seconds until the next look round
    this.drawn = null; // the arena that has been told everything
    this.news = new Set(); // what of the town has changed since it was told
    this.wears = new Map(); // player id -> outfit, for whoever draws them
    this.signs = [];
    this.lines = [];
    this.usable = false; // is there something here that Use does?
    this.eaten = false; // the Use key is down and has already been used
    this.cuts = 0;
  }

  // ---------------------------------------------------------------- what comes in

  /** The room has news: who is there. */
  room(room, id) {
    this.id = id;
    meet(this.see, id, room.players);
  }

  /** Whatever else the rules say. */
  hear(msg) {
    hear(this.see, msg);
    // Kept at every change, so that a closed page loses nothing. Whoever closes it in the middle of a fight pays when they come back: the save says so itself.
    if (msg.m === 'mine' || msg.m === 'saved') save('street', msg.save);
    if (msg.m === 'town') {
      for (const k of msg.has) this.news.add(k);
      if (msg.has.includes('people')) {
        for (const id of msg.gone || []) this.wears.set(id, null);
        for (const p of msg.people) this.wears.set(p.id, p.outfit);
      }
    } else if (msg.m === 'mine') {
      this.wears.set(this.id, msg.save.outfit);
      this.news.add('room');
    }
    this.wait = 0;
  }

  // ---------------------------------------------------------------- what goes out

  press(act) {
    this.#send(press(this.see, act));
  }

  flip(key) {
    this.#send(flip(this.see, key));
  }

  use() {
    this.#send(use(this.see));
  }

  #send(msg) {
    this.wait = 0; // one wants to see at once what a press has done
    if (msg === null) return;
    const { m, ...more } = msg;
    this.say(m, more);
  }

  // ---------------------------------------------------------------- once a frame

  /**
   * What the player asks for that is none of the fight's business; it is taken out of `wish`. Returns what the lock has to be told.
   * grab: what the Grab key would do in the fight, see prompts.js.
   */
  asks(view, me, wish, grab) {
    const { see } = this;
    for (const what of wish.asks) {
      if (what === 'shut') this.press({ close: true });
      else this.flip(what);
    }
    const down = (wish.buttons & BTN.GRAB) !== 0;
    if (!down) this.eaten = false;
    else if (!this.eaten && (see.at !== null || (this.usable && !['take', 'stoop', 'spare'].includes(grab.act)))) {
      this.eaten = true;
      this.use();
    }
    if (this.eaten) wish.buttons &= ~BTN.GRAB;
    const pid = rivalOf(see, this.id);
    const rival = pid < 0 ? undefined : view.fighters.find((f) => f.pid === pid);
    return this.walk.threats(view, me, rival === undefined ? -1 : rival.id);
  }

  /** A walk or a fight? Turns the camera if the player does. Returns whom to fight, or null. */
  leads(camera, view, me, wish, target, picked, dt) {
    const before = this.walk.fighting;
    const fighting = this.walk.decide(me, target, picked, dt);
    if (fighting && !before && this.see.at !== null) this.press({ close: true }); // nobody looks at their phone while somebody comes at them with a blade
    if (!fighting && me !== null && me.alive) this.walk.turn(camera, me, wish.look, wish.drifts, dt);
    return fighting ? target : null;
  }

  /** Whom we look at and turn to while we talk: the number of a body, or -1. */
  listens(view) {
    const { at } = this.see;
    if (at === null || at.key !== 'person') return -1;
    const f = view.fighters.find((o) => o.pid === at.pick[0]);
    return f === undefined ? -1 : f.id;
  }

  /** Where to look from. Between two lives the camera stays where it is. */
  films(camera, view, me, target, size, dt) {
    if (me === null) return;
    if (this.walk.fighting || !me.alive) camera.fight(view, { me, target, bird: null, winner: -1, size, dt, others: this.walk.others(view, target) });
    else camera.roam(view, { me, quick: jogs(me), size, dt });
    camera.near(me, dt);
  }

  /** After the frame: a look round now and then, and what has changed goes to whoever draws it. device: 'mouse', 'touch' or 'pad'. Returns whether we have just gone through a door. */
  looks(view, me, camera, device, dt) {
    this.wait -= dt;
    this.passed = (this.passed || 0) + dt;
    if (this.wait <= 0) {
      this.#frame(view, me, camera, device, this.passed);
      this.wait = LOOKS;
      this.passed = 0;
    }
    // Names stay over the heads they belong to in between.
    for (const s of this.signs) {
      if (s.kind !== 'name' && s.kind !== 'bubble') continue;
      const f = s.who === undefined ? me : view.fighters.find((o) => o.pid === s.who);
      if (!f) continue;
      const up = s.kind === 'name' ? 1.05 : 1.35;
      [s.x, s.y, s.z] = [f.pos[6], f.pos[7] + up, f.pos[8]];
    }
    const through = camera.cuts !== this.cuts;
    this.cuts = camera.cuts;
    return through;
  }

  #frame(view, me, camera, device, dt) {
    const { see } = this;
    const near = [];
    if (me !== null) {
      for (const f of view.fighters) {
        if (f === me || Math.hypot(f.pos[6] - me.pos[6], f.pos[8] - me.pos[8]) > SEES) continue;
        near.push({ id: f.pid, x: f.pos[6], y: f.pos[7], z: f.pos[8], alive: f.alive, away: f.away, floor: f.floor ? 1 : 0 });
      }
    }
    see.keys = HANDS[device] || {
      walk: ['up', 'left', 'down', 'right'].map((k) => keys.main(k)).join(' '), look: 'the mouse', use: capOn('mouse', 'grab'), phone: capOn('mouse', 'phone'),
    };
    const our = me === null ? { ...see.me, alive: false } : {
      x: me.pos[6], y: me.pos[7], z: me.pos[8], yaw: me.yaw, away: me.away, floor: me.floor ? 1 : 0, blood: me.blood, lost: PARTS.filter((_, i) => (me.off & (1 << i)) !== 0).length, wounds: me.wounds, alive: me.alive,
    };
    frame(see, { me: our, near, t: view.clock }, dt);
    // Nobody reads a name through a wall.
    this.signs = signsOf(see).filter((s) => s.kind !== 'name' || this.#sees(view.ground, camera.p, [s.x, s.y - 0.35, s.z]));
    for (const s of this.signs) {
      const n = Number(s.kind === 'name' ? s.key.slice(4) : s.kind === 'bubble' ? s.key.slice(6) : NaN);
      s.who = Number.isNaN(n) ? undefined : n;
    }
    this.lines = linesOf(see);
    this.usable = see.at === null && see.over === null && useOf(see) !== null;
    this.paper?.draw(see);
  }

  // Is there nothing but air, a fence or a post between two points?
  #sees(ground, p, q) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(d[0], d[1], d[2]);
    return l < 0.5 || sweep(ground, p, [d[0] / l, d[1] / l, d[2] / l], l, 0.02) > l - 0.4;
  }

  /** Tells the arena what has changed, or everything when it has only just been put up. people: for their clothes, see Timeline. color: which of COLORS we wear. */
  shows(arena, timeline, color) {
    for (const [id, outfit] of this.wears) timeline.dress(id, outfit);
    this.wears.clear();
    if (!arena?.tell) return;
    const { mine, town } = this.see;
    const all = arena !== this.drawn;
    this.drawn = arena;
    if (!all && this.news.size === 0) return;
    const says = {};
    for (const k of ['houses', 'walls', 'sunk', 'statue', 'cage', 'people', 'fox']) if ((all || this.news.has(k)) && town[k] !== null) says[k] = town[k];
    if (this.news.has('statue')) says.statue = town.statue; // it can also be taken down
    if (mine !== null && (all || this.news.has('room')) && mine.at !== '') says.room = { ...(mine.at === `bando${mine.home}` ? ownRoom(mine.save) : BARE), color };
    this.news.clear();
    arena.tell(says);
  }
}

const ownRoom = (own) => ({ house: own.house, stash: THINGS.filter((t) => (own.stash & (1 << t.id)) !== 0).map((t) => t.key), wardrobe: own.wardrobe });
