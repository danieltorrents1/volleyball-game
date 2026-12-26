// Out in the streets, one player's side of it, for the page and for Roblox alike. What the rules say goes to what one knows of the town (`see`, shared/boards.js), to people's clothes
// and to whoever draws the town; what is pressed goes back to the rules. And once a frame it says what camera, lock and controls are to do: `Walk` in walk.js works that out.
// No browser in here: client/street/town.js adds what the page needs, tools/roblox/place/street.luau does the same for Roblox, where this file comes along translated.
import { flip, frame, hear, linesOf, meet, newSee, press, signsOf, use, useOf } from '../../shared/boards.js';
import { BTN, PARTS } from '../../shared/constants.js';
import { THINGS } from '../../shared/life.js';
import { sweep } from '../camera.js';
import { Walk, jogs, rivalOf } from './walk.js';

const LOOKS = 0.1; // seconds between two looks round: words need no more
const SEES = 40; // metres within which people count as near
const HIDES = { near: 4, side: 0.8, each: 2 }; // metres within which nobody counts as hidden; how far beside somebody has to be hidden as well; so many people are looked after in every frame
const TOLD = ['houses', 'walls', 'sunk', 'statue', 'cage', 'people', 'fox']; // what of the town can be seen in it
const FIGHTS = ['take', 'stoop', 'spare']; // what the Use key does before anything the town has to offer
const NOBODY = { id: -1, x: 0, y: 0, z: 0, yaw: 0, away: true, floor: 0, blood: 0, lost: 0, wounds: 0, alive: false };

export class Outing {
  /** say(message): to the rules. hands(device): what one moves with there, { walk, look, use, phone } in the words of the first signs. */
  constructor({ say, hands }) {
    this.say = say;
    this.hands = hands;
    this.see = newSee();
    this.walk = new Walk();
    this.paper = null; // the boards: { draw(see), busy: does one of them want the mouse? }
    this.id = -1;
    this.wait = 0; // seconds until the next look round
    this.passed = 0; // and since the last one
    this.news = new Set(); // what of the town has changed since whoever draws it was told
    this.wears = new Map(); // player id -> outfit, for whoever draws them
    this.signs = [];
    this.lines = [];
    this.usable = false; // is there something here that Use does?
    this.eaten = false; // the Use key is down and has already been used
    this.turn = 0; // whose turn it is in hides()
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
    if (msg.m === 'town') {
      for (const k of msg.has) this.news.add(k);
      if (msg.has.includes('people')) {
        for (const id of msg.gone ?? []) this.wears.set(id, null);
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
    const { say } = this;
    say(msg);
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
    else if (!this.eaten && (see.at !== null || (this.usable && !(grab.act !== null && FIGHTS.includes(grab.act))))) {
      this.eaten = true;
      this.use();
    }
    if (this.eaten) wish.buttons &= ~BTN.GRAB;
    const pid = rivalOf(see, this.id);
    const rival = pid < 0 ? null : view.fighters.find((f) => f.pid === pid) ?? null;
    return this.walk.threats(view, me, rival === null ? -1 : rival.id);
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
    const f = view.fighters.find((o) => o.pid === at.pick[0]) ?? null;
    return f === null ? -1 : f.id;
  }

  /** Where to look from. Between two lives the camera stays where it is. */
  films(camera, view, me, target, size, dt) {
    if (me === null) return;
    if (this.walk.fighting || !me.alive) camera.fight(view, { me, target, bird: null, winner: -1, size, dt, others: this.walk.others(view, target) });
    else camera.roam(view, { me, quick: jogs(me), size, dt });
    camera.near(me, dt);
    camera.fades(view, me, target, dt);
  }

  /** After the frame: a look round now and then. device: 'mouse', 'touch' or 'pad'. Returns whether we have just gone through a door. */
  looks(view, me, camera, device, dt) {
    this.wait -= dt;
    this.passed += dt;
    if (this.wait <= 0) {
      this.#frame(view, me, camera, device, this.passed);
      this.wait = LOOKS;
      this.passed = 0;
    }
    // Names stay over the heads they belong to in between.
    for (const s of this.signs) {
      if (s.kind !== 'name' && s.kind !== 'bubble') continue;
      const f = s.who < 0 ? me : view.fighters.find((o) => o.pid === s.who) ?? null;
      if (f === null) continue;
      const up = s.kind === 'name' ? 1.05 : 1.35;
      s.x = f.pos[6];
      s.y = f.pos[7] + up;
      s.z = f.pos[8];
    }
    const through = camera.cuts !== this.cuts;
    this.cuts = camera.cuts;
    return through;
  }

  #frame(view, me, camera, device, dt) {
    const { see, hands } = this;
    const near = [];
    if (me !== null) {
      for (const f of view.fighters) {
        if (f === me || Math.hypot(f.pos[6] - me.pos[6], f.pos[8] - me.pos[8]) > SEES) continue;
        near.push({ id: f.pid, x: f.pos[6], y: f.pos[7], z: f.pos[8], alive: f.alive, away: f.away, floor: f.floor ? 1 : 0 });
      }
    }
    see.keys = hands(device);
    const our = me === null ? { ...NOBODY, x: see.me.x, y: see.me.y, z: see.me.z, yaw: see.me.yaw, away: see.me.away, blood: see.me.blood } : {
      x: me.pos[6], y: me.pos[7], z: me.pos[8], yaw: me.yaw, away: me.away, floor: me.floor ? 1 : 0, blood: me.blood, lost: PARTS.filter((_, i) => (me.off & (1 << i)) !== 0).length, wounds: me.wounds, alive: me.alive,
    };
    frame(see, { me: our, near, t: view.clock }, dt);
    // Nobody reads a name through a wall.
    this.signs = signsOf(see).filter((s) => s.kind !== 'name' || this.#sees(view.ground, camera.p, [s.x, s.y - 0.35, s.z]));
    this.lines = linesOf(see);
    this.usable = see.at === null && see.over === null && useOf(see) !== null;
    if (this.paper !== null) this.paper.draw(see);
  }

  /**
   * Who is behind a house: sets `hidden` on everybody in the picture, for whoever draws them. Nobody needs a new pose in every frame there. A step to the left and right of them has to be
   * hidden too, so that somebody who comes round a corner is awake before one sees them. Two people in every frame: with sixteen about each is looked after seven times a second.
   */
  hides(view, camera) {
    const n = view.fighters.length;
    for (let i = 0; i < Math.min(HIDES.each, n); i++) {
      this.turn = (this.turn + 1) % n;
      const f = view.fighters[this.turn];
      const { p } = camera;
      const x = f.pos[0] - p[0];
      const z = f.pos[2] - p[2];
      const l = Math.hypot(x, z);
      const sees = (k) => this.#sees(view.ground, p, [f.pos[0] - (z / l) * k, f.pos[1], f.pos[2] + (x / l) * k]);
      f.hidden = l > HIDES.near && !sees(0) && !sees(HIDES.side) && !sees(-HIDES.side);
    }
  }

  // Is there nothing but air, a fence or a post between two points?
  #sees(ground, p, q) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(d[0], d[1], d[2]);
    return l < 0.5 || sweep(ground, p, [d[0] / l, d[1] / l, d[2] / l], l, 0.02) > l - 0.4;
  }

  /**
   * What has changed in the town since the last time, for whoever draws it, or null. all: they have only just been put up and know nothing yet. timeline: gets everybody's clothes.
   * color: which of COLORS we wear.
   */
  changes(all, timeline, color) {
    for (const [id, outfit] of this.wears) timeline.dress(id, outfit);
    this.wears.clear();
    const { mine, town } = this.see;
    if (!all && this.news.size === 0) return null;
    const says = {};
    for (const k of TOLD) if ((all || this.news.has(k)) && town[k] !== null) says[k] = town[k];
    if (town.statue === null && this.news.has('statue')) says.statue = false; // it can also be taken down
    if (mine !== null && (all || this.news.has('room')) && mine.at !== '') says.room = roomOf(mine, color);
    this.news.clear();
    return says;
  }
}

/** What stands in the room we are in. In somebody else's there is nothing of ours. */
function roomOf({ at, home, save }, color) {
  if (at !== `bando${home}`) return { house: [], stash: [], wardrobe: [], color };
  return { house: save.house, stash: THINGS.filter((t) => (save.stash & (1 << t.id)) !== 0).map((t) => t.key), wardrobe: save.wardrobe, color };
}
