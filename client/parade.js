// The people standing about on the estate behind the menus. They are real fighters in a real (if peaceful) simulation,
// so they breathe, sway and can be knocked over by poking them.
import { DT } from '../shared/constants.js';
import { NO_KIT } from '../shared/gear.js';
import { HOME } from '../shared/maps.js';
import { packSnapshot, readSnapshot } from '../shared/protocol.js';
import { Sim } from '../shared/sim.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { Timeline } from './net/timeline.js';
import { onScreen } from './input/aim.js';

const PROPS = ['umbrella', 'sword', 'bat', 'axe', 'knife', 'pike', 'sword'];
const ROW = { z: -1.9, x: 0.95, back: 0.95 }; // the first four in front, the others in the gaps behind them

export class Parade {
  constructor() {
    this.sim = new Sim({ map: HOME, arms: 'fists' });
    this.timeline = new Timeline();
    this.people = new Map(); // player id -> { f, home }
    this.tick = 0;
    this.owed = 0;
    this.serial = 0;
    this.room = null;
  }

  get view() {
    return this.timeline.view;
  }

  /**
   * Who should be there, in what they own if they play One Life. spot: where to stand and which way to face, [x, y, z, yaw], if there is only one.
   */
  show(players, spot = null) {
    for (const [id, p] of this.people) {
      if (players.some((o) => o.id === id)) continue;
      this.sim.drop(p.f);
      this.people.delete(id);
    }
    players.forEach((o, i) => {
      const home = spot || this.#place(i, players.length);
      let p = this.people.get(o.id);
      if (!p) {
        p = { f: this.sim.spawn({ pid: o.id, team: -1, p: home.slice(0, 3), yaw: home[3], weapon: PROPS[o.id % PROPS.length] }) };
        this.people.set(o.id, p);
      }
      p.home = home;
      this.#dress(p, o);
    });
    this.timeline.setRoom({ players, serial: 0, map: HOME, arms: 'fists', fedsStart: null }, spot ? players[0].id : -1);
  }

  // Only what is new, so that nobody drops their arms every time the room has news.
  #dress(p, { life, kit = NO_KIT }) {
    const want = life ? [...life.kit, WEAPON_LIST[life.weapon].key] : [...kit, null];
    if (p.has === want.join()) return;
    p.has = want.join();
    p.f.dress(want.slice(0, 4));
    if (want[4]) p.f.arm(want[4]);
  }

  #place(i, n) {
    const front = Math.min(n, n > 4 ? Math.ceil(n / 2) : n);
    const row = i < front ? 0 : 1;
    const count = row ? n - front : front;
    const k = row ? i - front : i;
    // As many behind as in front: the rows part by half a step, or those behind cannot be seen.
    const aside = n === 2 * front ? (row - 0.5) / 2 : 0;
    return [(k - (count - 1) / 2 + aside) * ROW.x, 0, ROW.z - row * ROW.back, 0];
  }

  frame(now, dt) {
    this.owed = Math.min(this.owed + dt, DT * 5);
    while (this.owed > DT / 2) {
      this.owed -= DT;
      for (const { f, home } of this.people.values()) {
        const [dx, dz] = [home[0] - f.pelvis.x, home[2] - f.pelvis.z];
        const d = Math.hypot(dx, dz);
        f.input.mx = d > 0.2 ? (dx / d) * 0.5 : 0;
        f.input.mz = d > 0.2 ? (dz / d) * 0.5 : 0;
        f.input.yaw = home[3];
      }
      this.sim.step(DT);
      this.tick++;
      const bytes = packSnapshot(this.sim, { tick: this.tick, round: 0, phase: 0, clock: 0, birds: [] });
      this.timeline.add(readSnapshot(bytes), now - this.owed * 1000);
      this.timeline.tell(this.tick, this.sim.events.splice(0));
    }
    const view = this.timeline.frame(now, dt);
    view.pads.length = view.doners.length = 0;
    return view;
  }

  /** Somebody taps on the screen: whoever stands there goes over. */
  poke(x, y, cam, size) {
    for (const { f } of this.people.values()) {
      const c = f.chest;
      const at = onScreen([c.x, c.y, c.z], cam, size);
      if (!at || Math.abs(x - at[0]) > at[2] * 0.4 || Math.abs(y - at[1]) > at[2] * 0.85 || f.limp > 0) continue;
      const side = Math.sign(at[0] - x) || 1;
      f.knockDown(0.7);
      for (const b of f.parts) {
        b.vx += cam.right[0] * side * 2.2 + cam.forward[0] * 2.4;
        b.vy += 2.2;
        b.vz += cam.right[2] * side * 2.2 + cam.forward[2] * 2.4;
      }
      this.sim.emit({ k: 'hit', p: [c.x, c.y, c.z], d: [...cam.forward], f: f.id, part: 1, by: -1, w: 0, kind: 'punch', dmg: 8, h: 1, neck: 0 });
      return true;
    }
    return false;
  }
}
