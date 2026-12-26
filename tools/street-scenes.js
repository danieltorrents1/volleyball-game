// What the bench of screens (tools/ui.html?screen=street&scene=...) shows of the streets: the real rules with somebody in them who has a bit of everything, standing where
// the board in question is. Whatever is pressed there works.
import { boardsOf, flip, frame, hear, meet, newSee, press, use } from '../shared/boards.js';
import { THINGS, gain } from '../shared/life.js';
import { Streets } from '../shared/streets.js';
import { BANDOS, PLACES } from '../shared/town.js';
import { newStreet } from '../shared/trade.js';
import { PIECES, buyWear } from '../shared/wear.js';
import { SPOTS } from '../shared/indoors.js';

const idOf = (key) => THINGS.find((t) => t.key === key).id;
const PIECE = (key) => PIECES.find((p) => p.key === key);

function someone(cash, things) {
  const save = newStreet();
  Object.assign(save, { cash, age: 90, fair: 9, tin: 0 });
  for (const key of things) {
    const t = THINGS[idOf(key)];
    gain(save.life, t.id);
    if (t.slot >= 0) save.life.kit[t.slot] = t.n;
    else save.life.weapon = t.n;
  }
  return save;
}

export class Bench {
  constructor() {
    this.streets = new Streets({ crowd: 7 });
    this.streets.clock = 132;
    const save = someone(4260, ['vest', 'mitts', 'sword', 'bat']);
    for (const key of ['puffer', 'cap', 'tracktop', 'jeans', 'bubbles']) buyWear(save, PIECE(key).id, PIECE(key).colors[0]);
    save.wardrobe[0].from = 'Lamar';
    Object.assign(save, { cash: 486, tin: 340, pairs: 2, paid: 128, stash: 1 << idOf('axe'), shelfPairs: 3, house: [1, 1, 1, 0, 2, 1], word: 1190 });
    Object.assign(save.stats, { fights: 14, wins: 9, doners: 3, earned: 1900, lives: 2 });
    save.life.graft = 74;
    save.life.body = [3, 5, 2, 0, 1, 0, 4];
    save.life.skill = save.life.skill.map((_, w) => [120, 420, 0, 900, 60][w] || 0);
    save.life.care = save.life.care.map((_, i) => i % 4);
    this.seat = this.#join(1, 'Kemi', save, 3, [0, 0.14, 14]);
    this.other = this.#join(2, 'Yusuf', someone(90, ['machete']), 6, [1.2, 0.14, 14]);
    this.see = newSee();
    this.pass(25); // until the rules have told everything about the town
  }

  #join(id, name, save, color, at) {
    const seat = this.streets.join({ id, save, face: 700 + id, who: { name, color, hat: id, skin: id + 1 }, at });
    return seat;
  }

  /** So many tenths of a second go by. */
  pass(tenths) {
    const { streets, see, seat } = this;
    for (let i = 0; i < tenths; i++) {
      for (let k = 0; k < 6; k++) streets.step();
      for (const { to, msg } of streets.post.splice(0)) if (to < 0 || to === seat.id) hear(see, JSON.parse(JSON.stringify(msg)));
      meet(see, seat.id, streets.seats.map((s) => ({ id: s.id, name: s.who.name, color: s.who.color, hat: s.who.hat, skin: s.who.skin, team: s.team })));
      const where = (f) => ({ x: f.pelvis.x, y: f.pelvis.y, z: f.pelvis.z, yaw: f.yaw, away: f.away, floor: f.floor, alive: f.alive });
      const near = streets.seats.filter((s) => s !== seat && s.body !== null).map((s) => ({ id: s.id, ...where(s.body) }));
      if (seat.body !== null) frame(see, { me: { ...where(seat.body), blood: seat.body.blood, lost: 0, wounds: 0 }, near, t: streets.clock }, 0.1);
    }
  }

  press(act) {
    this.#send(press(this.see, act));
  }

  #send(msg) {
    if (msg !== null) this.streets.ask(this.seat.id, msg);
    this.pass(1);
  }

  stand([x, y, z], tenths = 1) {
    this.seat.body.place([x, y + 0.14, z], 0);
    this.pass(tenths);
  }

  home() {
    const b = BANDOS.find((o) => o.n === this.see.mine.home);
    this.stand(b.door);
    this.#send(use(this.see));
    return b;
  }

  /** The scene of that name: the key of a place or of something in the bando, with '-<tab>' behind it, or one of those below. */
  show(name) {
    const { see, seat, streets } = this;
    const [key, tab = ''] = name.split('-');
    const place = PLACES.find((p) => p.key === key);
    if (place) {
      if (key === 'doner' || key === 'cafe') seat.body.blood = 58;
      this.stand(place.p);
      this.#send(use(see));
      if (tab === 'picked') {
        const rows = boardsOf(see)[0].items.filter((i) => i.kind === 'row' && i.act !== null);
        this.press(rows[Math.min(1, rows.length - 1)].act);
      } else if (tab !== '') this.press({ open: { key, tab, pick: [] } });
    } else if (SPOTS.some(([k]) => k === key)) {
      const b = this.home();
      const [, p] = SPOTS.find(([k]) => k === key);
      if (key === 'bed') seat.body.blood = 41;
      this.stand([b.room[0] + p[0], b.room[1], b.room[2] + p[2]]);
      this.#send(use(see));
      if (tab !== '') this.press({ open: { key, tab, pick: [] } });
    } else if (key === 'phone') {
      if (tab === 'crewed') {
        streets.ask(seat.id, { m: 'do', a: 'crew', name: [1, 0], color: 5 });
        streets.ask(seat.id, { m: 'do', a: 'ask', id: 2 });
        this.pass(2);
        streets.ask(2, { m: 'do', a: 'join', id: 1 });
        this.pass(30);
      }
      if (tab === 'work') streets.ask(seat.id, { m: 'do', a: 'line', i: 0 });
      flip(see, 'phone');
      this.press({ open: { key: 'phone', tab: tab === 'crewed' ? 'crew' : tab, pick: [] } });
    } else if (key === 'person') this.press({ open: { key: 'person', tab: '', pick: [2] } });
    else if (key === 'call') streets.ask(2, { m: 'do', a: 'call', id: 1, kind: Number(tab || 1) });
    else if (key === 'asked') {
      streets.ask(2, { m: 'do', a: 'crew', name: [3, 9], color: 8 });
      streets.ask(2, { m: 'do', a: 'ask', id: 1 });
    } else if (key === 'talk') flip(see, 'talk');
    else if (key === 'job') {
      this.stand(PLACES.find((p) => p.key === 'doner').p);
      this.press({ say: { m: 'do', a: 'job', key: 'doner' } });
      this.stand([0, 0, 14], 60);
    } else if (key === 'floored') {
      see.me.floor = 3;
      see.beaten = { who: 'Yusuf', id: 2 };
      return;
    } else if (key === 'over') {
      see.over = { who: 'Yusuf', w: 4, nights: 11, wins: 9, kills: 1, spared: 6, lost: 486 };
      return;
    }
    this.pass(1);
  }
}
