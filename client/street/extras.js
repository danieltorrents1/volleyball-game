// The people of Camlock whom nobody plays, as one player sees them, for the page and for Roblox alike: how many there are, who goes on with what in this picture, who of them is
// in it, and what one hears of them. Where they go and how they stand is worked out in shared/crowd.js, shared/onlookers.js and shared/fox.js. A body they get from crowd.js next door
// or, on Roblox, where this file comes along translated, from tools/roblox/place/passers.luau. No browser in here.
import { KEEPERS, PASSERS, REFEREE, inCage, moves, newFolk } from '../../shared/crowd.js';
import { lives, newFox } from '../../shared/fox.js';
import { gathers, hears, newShow, referees, thrills, watches } from '../../shared/onlookers.js';
import { HOUSE } from '../../shared/trade.js';

const FIRST = 900; // nobody who is played has a number that high
const SOFA = HOUSE.findIndex((h) => h.key === 'sofa');
const HITS = { hurts: 9, hard: 17 }; // from how much damage on the onlookers at the Cage go "ohh", and jump
const OFF = 1e6; // a place where nobody meets anybody
const LENS = 0.7; // metres: whoever is nearer to the camera than this is not drawn
const BEYOND = 12; // metres behind the last one who can be seen: from there on they stand still in time
const LONG = 0.07; // seconds: the longest step of time they are moved by
const UNSEEN = 8; // whoever is not in the picture goes on in every eighth one, if there are pictures to be saved
const STEPS = 9; // metres within which one hears feet
const TALKS = 17; // and talk
const ROUND = [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]];

export class Extras {
  /**
   * ground: of the map, see Ground in shared/maps.js; passers: so many out of PASSERS; far: nobody is seen beyond so many metres; lazy: metres from which on they go on only in
   * every second picture, in every fourth and so on: [] = everybody in every one.
   */
  constructor(ground, { passers, far, lazy }) {
    this.far = far;
    this.lazy = lazy;
    this.folk = [];
    for (let n = 0; n < passers; n++) this.folk.push(newFolk(PASSERS[n], n, FIRST + n));
    for (let i = 0; i < KEEPERS.length; i++) this.folk.push(newFolk(KEEPERS[i], -1, FIRST + 40 + i));
    this.folk.push(newFolk(REFEREE, -1, FIRST + 39));
    // i: their number here, d: metres from the camera, seen: in the picture, due: something about them is new in this one, late: seconds since the last time.
    this.slots = [];
    for (let i = 0; i < this.folk.length; i++) {
      const o = this.folk[i];
      this.slots.push({ o, i, d: OFF, seen: false, due: false, late: 0, down: [true, true], me: { id: o.id, x: OFF, z: 0, h: 0, vx: 0, vz: 0, armed: false, name: false } });
    }
    this.order = []; // the same, the nearest first
    for (const s of this.slots) this.order.push(s);
    this.turn = 0;
    this.clock = 0;
    this.eye = [0, 0];

    this.show = newShow(); // what goes on at the Cage
    this.cage = null;
    this.sight = { watch: false, act: '', x: 0, z: 0, h: 0, yaw: 0 };
    this.others = []; // whoever is played
    this.mates = []; // they, and all the folk: whoever has left the timetable has to mind everybody
    this.names = new Map(); // player id -> true for those whom the street has given a name
    this.clean = new Map(); // player id -> how clean their trainers are, as shared/word.js counts it

    this.fox = newFox();
    this.whose = -1; // the number of whoever it runs after
    this.foxSeen = false;

    /** For whoever listens, see client/audio/district.js. */
    this.told = { x: 0, z: 0, n: 0, at: 0, show: this.show, shut: false, fox: this.fox, steps: [] };

    const floor = (x, z) => {
      const hit = ground.floor(x, z, 2.2);
      return hit === null ? 0 : hit.y;
    };
    this.floor = floor; // whoever needs it in here calls it `floor`: written as a call on `this`, Luau would hand it `this` too
    this.free = (x, z, fromx, fromz) => {
      if (!ground.clear([fromx, 0.8, fromz], [x, 0.8, z])) return false; // from where they are: inside of something one sees no wall
      // Nor with one foot over the edge of the canal.
      const long = Math.hypot(x - fromx, z - fromz);
      const on = long > 0.01 ? 1 + 0.3 / long : 1;
      if (Math.abs(floor(fromx + (x - fromx) * on, fromz + (z - fromz) * on) - floor(fromx, fromz)) > 0.3) return false;
      if (!ground.clear([x, 1.1, z], [x + 0.01, 0.55, z])) return false;
      for (const r of ROUND) if (!ground.clear([x, 0.8, z], [x + r[0], 0.8, z + r[1]])) return false;
      return true;
    };
    this.under = (x, z, y) => {
      const hit = ground.floor(x, z, y);
      return hit === null ? 0 : hit.y;
    };
    this.gap = (x, z) => ground.clear([x, 0.55, z], [x + 0.12, 0.3, z]) && ground.clear([x, 0.55, z], [x - 0.12, 0.3, z]);
    this.line = (x, z, tx, tz) => {
      const { under } = this;
      const a = under(x, z, 3);
      const b = under(tx, tz, 3);
      return Math.abs(a - b) < 0.8 && ground.clear([x, a + 0.35, z], [tx, b + 0.35, tz]);
    };
  }

  /** What has changed in the town, see `changes` in outing.js: cage, people, fox, room. */
  tell(says) {
    if (says.cage) this.cage = says.cage;
    if (says.fox !== undefined) this.whose = says.fox;
    if (says.room) this.fox.soft = says.room.house[SOFA] > 0;
    if (says.people) {
      this.names.clear();
      this.clean.clear();
      for (const p of says.people) {
        if (p.nick) this.names.set(p.id, true);
        this.clean.set(p.id, p.clean);
      }
    }
  }

  /** Something has happened in a fight. What happens in the Cage, the onlookers have seen. */
  event(e) {
    if (!e.p || !inCage(e.p[0], e.p[2])) return;
    let what = '';
    if (e.k === 'sever' || e.k === 'splat') what = 'nasty';
    else if (e.k === 'die') what = 'cheer';
    else if (e.k === 'hit') what = e.dmg >= HITS.hard ? 'cheer' : e.dmg >= HITS.hurts ? 'ohh' : '';
    if (what !== '') thrills(this.show, what, this.clock);
  }

  /** One picture. ex, ey, ez: where one looks from; inside(x, y, z, r): is a ball of that size in the picture? Then `order` says who is seen and has moved. */
  look(view, ex, ey, ez, inside) {
    const dt = Math.min(view.dt, 0.25);
    const clock = view.clock ?? view.t;
    const { show, eye, far, lazy, order } = this;
    // Whoever has gone through a door or come back to life is somewhere else at once: then everybody has to be there at once too.
    const jumped = Math.abs(ex - eye[0]) + Math.abs(ez - eye[1]) > 4;
    this.clock = clock;
    this.turn++;
    eye[0] = ex;
    eye[1] = ez;
    this.#fighters(view);
    if (this.cage !== null) {
      hears(show, this.cage, clock);
      gathers(show, this.folk, clock);
    }
    const below = ey < -4; // in a room under the street
    for (const s of this.slots) {
      const { o, me } = s;
      const w = o.walker;
      const mine = (this.turn + s.i) % UNSEEN === 0;
      s.due = false;
      if (w.fresh) {
        if (lazy.length > 0 && !mine && !jumped) continue;
        this.#moves(o, 1, clock);
        s.due = true;
        s.late = 0;
      }
      s.d = Math.hypot(w.x - ex, w.z - ez);
      if (below || s.d > far + BEYOND) {
        w.fresh = true;
        s.seen = false;
        me.x = OFF;
        continue;
      }
      // With a little slack, so that nobody comes and goes at the edge of the picture.
      const lens = s.d < LENS && Math.abs(w.y + 1.3 - ey) < 0.9; // whoever walks right through the camera
      const seen = !lens && s.d < far && inside(w.x, w.y + 0.95, w.z, s.seen ? 2.6 : 1.7);
      s.late += dt;
      let every = 1;
      for (const metres of lazy) if (s.d > metres) every *= 2;
      if (!seen && lazy.length > 0) every = s.d < STEPS ? 2 : UNSEEN;
      if (s.late > 0 && ((seen && !s.seen) || (this.turn + s.i) % every === 0)) {
        const x = w.x;
        const z = w.z;
        // In one long step of time their feet would stay behind, and their hips drop to reach them.
        const n = Math.ceil(s.late / LONG);
        for (let k = n - 1; k >= 0; k--) this.#moves(o, s.late / n, clock - (s.late / n) * k);
        me.vx = (w.x - x) / s.late;
        me.vz = (w.z - z) / s.late;
        s.late = 0;
        s.due = true;
      }
      s.seen = seen;
      me.x = w.x;
      me.z = w.z;
      me.h = w.y + 1.62;
    }
    // Hardly anybody has changed places since the last picture.
    for (let i = 1; i < order.length; i++) {
      const s = order[i];
      let k = i - 1;
      while (k >= 0 && order[k].d > s.d) {
        order[k + 1] = order[k];
        k--;
      }
      order[k + 1] = s;
    }

    const { fox } = this;
    if (dt > 0 || !fox.there) lives(fox, dt, clock, this.whose, this.others, this.under, this.gap, this.line);
    this.foxSeen = fox.there && Math.abs(fox.y - ey) < 9 && Math.hypot(fox.x - ex, fox.z - ez) < far && inside(fox.x, fox.y + 0.35, fox.z, this.foxSeen ? 1.4 : 0.9);
    this.#says();
  }

  /** What one hears of them: who is near enough to be heard talking, who has come to the Cage, and every foot that comes down close by. */
  #says() {
    const { told } = this;
    told.shut = this.cage !== null && this.cage.shut === true;
    told.steps.length = 0;
    let x = 0;
    let z = 0;
    let n = 0;
    let there = 0;
    for (const s of this.slots) {
      const w = s.o.walker;
      if (s.me.x >= OFF) continue;
      const looks = s.o.goal !== null && !s.o.goal.home;
      if (looks && w.v < 0.2) there++;
      if (!looks && s.d < TALKS) {
        x += w.x;
        z += w.z;
        n++;
      }
      for (let k = 0; k < 2; k++) {
        const foot = w.feet[k];
        const down = foot.t >= 1;
        if (down && !s.down[k] && s.d < STEPS && w.v > 0.3) {
          told.steps.push(foot.x);
          told.steps.push(foot.y);
          told.steps.push(foot.z);
        }
        s.down[k] = down;
      }
    }
    told.n = n;
    told.at = there;
    if (n > 0) {
      told.x = x / n;
      told.z = z / n;
    }
  }

  #moves(o, dt, clock) {
    const { show, sight } = this;
    const away = o.goal !== null && !o.goal.home;
    let sees = null;
    if (o.who === REFEREE) sees = referees(show, clock, sight);
    else if (away) sees = watches(show, o, clock, sight);
    moves(o, dt, clock, o.goal !== null && !o.walker.fresh ? this.mates : this.others, sees, this.floor, this.free);
  }

  /** Everybody whom somebody plays, and where in the Cage the fight is. */
  #fighters(view) {
    const { others, mates, show } = this;
    let n = 0;
    let fights = 0;
    let x = 0;
    let z = 0;
    let h = 0;
    for (const f of view.fighters) {
      const id = f.pid ?? f.id;
      f.clean = this.clean.has(id) ? this.clean.get(id) : null; // for whoever draws their trainers, see client/render/shoes.js
      if (f.pos[7] < -4 && id !== this.whose) continue;
      if (n >= others.length) others.push({ id: 0, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, armed: false, down: false, name: false });
      const o = others[n];
      const lies = f.floor ? true : !f.alive;
      o.id = id;
      o.x = f.pos[6];
      o.z = f.pos[8];
      o.h = f.pos[1];
      o.y = f.pos[7] - (lies ? 0.15 : 0.95);
      o.down = lies;
      o.vx = f.vel ? f.vel[0] : 0;
      o.vz = f.vel ? f.vel[2] : 0;
      const cage = inCage(o.x, o.z);
      o.armed = f.alive && !f.away && !cage && f.pos[7] > -4;
      o.name = this.names.has(id);
      n++;
      if (!cage) continue;
      fights++;
      x += o.x;
      z += o.z;
      h += o.h;
    }
    others.length = n;
    if (fights > 0) {
      show.x = x / fights;
      show.z = z / fights;
      show.h = h / fights;
    }
    mates.length = 0;
    for (const o of others) mates.push(o);
    for (const s of this.slots) mates.push(s.me);
  }
}
