// What Camlock sounds like from where one stands: water at the lock, voices where people are, music behind the doors of the gym and
// the studio, the train overhead, what is under one's feet, the fox, and the Cage. Loops asks for it every frame while one is there.
//
// `view.crowd` is what the drawing of the people says of them (client/street/crowd.js; on Roblox the same there): { x, z, n: where
// those who talk are and how many, at: how many are at the Cage by now, show: see newShow in shared/onlookers.js, shut: are the gates,
// fox, steps: x, y, z of every foot that came down near by since the last picture }. Without it one still hears the town itself.
// Goes to Roblox as it is, like loops.js.
import { trainOver } from '../../shared/crowd.js';
import { CANAL } from '../../shared/town.js';

const GATES = [-30, -18]; // x of the gates of the lock
const DOORS = [['loop.gym', -13, -29, 1], ['loop.studio', -38.5, -28.6, 0.9]]; // whose music, where it comes out, how loud
const SEATS = [-22.3, 1.7, 15.5]; // the steps at the Cage
const SHUT = [[-26, 1.2, 10.5], [-38, 1.2, 20.5]]; // its two gates
const MASTS = [[-24.5, 5, 10], [-24.5, 5, 21], [-39.5, 5, 21], [-39.5, 5, 10]];
const NEXT_MAST = 0.26; // seconds, as they are drawn
const HOLDS_BREATH = 0.2; // so much is left of the town while the fox makes up its mind

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const at = (x, y, z) => [x, y, z];
const within = (v, a, b) => v > a && v < b;

/** What one treads on there. */
export function soleOf(p) {
  const [x, y, z] = p;
  if (y < -5) return 'step.wood'; // floorboards, in the houses
  if (within(x, 48.5, 51.5) && within(z, CANAL.z0 - 6, CANAL.z1 + 6)) return 'step.wood'; // the footbridge
  if (within(z, CANAL.z0, CANAL.z1) && y < 1 && (Math.abs(x) > 7)) return 'step.wood'; // boats, and the planks on the gates
  if (within(z, CANAL.z0 - 2.6, CANAL.z1 + 2) && Math.abs(x) > 7) return 'step.wet'; // the towpath
  return within(z, -36, -29) && Math.abs(x) < 6 ? 'step.wet' : 'step.town'; // under the railway it drips
}

export class District {
  constructor() {
    this.phase = null; // what was going on at the Cage a moment ago; null: nobody has listened yet
    this.since = 0;
    this.thrills = 0;
    this.shut = false;
    this.masts = 0;
    this.beats = 0;
    this.does = '';
    this.gx = -1;
    this.sniffs = 0;
    this.hush = 1;
  }

  /** Every frame. dt in seconds. */
  frame(s, view, dt) {
    const t = view.clock ?? view.t;
    const crowd = view.crowd || null;
    const below = s.ear[1] < -5; // home, or in somebody's
    const moment = crowd !== null && crowd.fox.does === 'moment' && Math.hypot(crowd.fox.x - s.ear[0], crowd.fox.z - s.ear[2]) < 14;
    this.hush += ((moment ? HOLDS_BREATH : 1) - this.hush) * Math.min(1, dt * 1.6);
    if (!below) {
      this.#water(s);
      this.#music(s);
      this.#train(s, view.t); // as it is drawn
    }
    if (crowd === null) return;
    if (!below && crowd.n > 0) s.hold('loop.market', 0, at(crowd.x, 1.6, crowd.z), this.hush * Math.min(1, 0.25 + crowd.n * 0.11), 1, 1);
    for (let i = 0; i + 2 < crowd.steps.length; i += 3) {
      const p = at(crowd.steps[i], crowd.steps[i + 1], crowd.steps[i + 2]);
      s.play(soleOf(p), p, 0.5 * this.hush, 0.93 + s.luck() * 0.14, 1);
    }
    this.#cage(s, crowd, t);
    this.#fox(s, crowd.fox, t);
  }

  #water(s) {
    const x = s.ear[0];
    const z = s.ear[2];
    const [nx, nz] = [clamp(x, -52, 52), clamp(z, CANAL.z0, CANAL.z1)];
    if (Math.abs(z - nz) < 14) s.hold('loop.canal', 0, at(nx, CANAL.water, nz), 0.9 * this.hush, 1, 1);
    for (const gate of GATES) if (Math.hypot(x - gate, z - nz) < 26) s.hold('loop.lock', gate, at(gate, 0, nz), 0.8 * this.hush, gate === GATES[0] ? 1 : 0.92, 1.2);
  }

  #music(s) {
    for (const [key, x, z, gain] of DOORS) {
      const inside = s.ear[2] < z && Math.abs(s.ear[0] - x) < 3.6;
      if (Math.hypot(s.ear[0] - x, s.ear[2] - z) < 30) s.hold(key, 0, at(x, 1.6, inside ? s.ear[2] - 2 : z), gain * this.hush * (inside ? 1.6 : 1), 1, 1);
    }
  }

  #train(s, t) {
    const train = trainOver(t);
    if (train === null) return;
    const [from, to] = train.way > 0 ? [train.back, train.front] : [train.front, train.back];
    const x = clamp(s.ear[0], from, to);
    // It comes higher than it goes, as everything does that is in a hurry.
    const ahead = (train.front - s.ear[0]) * -train.way;
    s.hold('loop.rail', 0, at(x, train.y, train.z), 1, 1 + 0.05 * clamp(ahead / 20, -1, 1), 2.2);
  }

  #cage(s, crowd, t) {
    const { show } = crowd;
    const full = Math.min(1, crowd.at / 8);
    // Whoever arrives in the middle of a bout hears it from there on, not everything that was.
    if (this.phase === null) {
      this.phase = show.phase;
      this.shut = crowd.shut;
      this.thrills = show.n;
      this.since = -99;
      this.masts = MASTS.length;
      this.beats = 1e9;
    }
    if (crowd.shut !== this.shut) {
      this.shut = crowd.shut;
      if (this.shut) SHUT.forEach((p, i) => s.play('town.gate', p, 1, i ? 0.94 : 1, 1.6));
    }
    if (show.phase !== this.phase) {
      const was = this.phase;
      this.phase = show.phase;
      this.since = t;
      this.beats = 0;
      if (this.phase === 'count') this.masts = 0;
      if (this.phase === 'fight') s.play('town.whistle', at(-24.4, 1.6, 9.4), 1, 1, 1.5);
      if (this.phase === 'over' && was === 'fight') {
        s.play('town.whistle', at(-24.4, 1.6, 9.4), 1, 0.94, 1.5);
        if (full > 0) s.play('crowd.cheer', SEATS, full, 1, 1.4);
      }
    }
    while (this.masts < MASTS.length && t - this.since >= this.masts * NEXT_MAST) {
      s.play('town.mast', MASTS[this.masts], 1, 0.96 + this.masts * 0.03, 1.6);
      this.masts++;
    }
    const heat = Math.exp(-Math.max(0, t - show.at) / 5);
    if (show.n !== this.thrills) {
      this.thrills = show.n;
      const loud = full * (0.7 + 0.5 * s.luck() * 0.3);
      if (full > 0 && show.thrill === 'cheer') s.play('crowd.cheer', SEATS, loud, 0.98 + s.luck() * 0.08, 1.3);
      else if (full > 0) s.play('crowd.ohh', SEATS, loud, show.thrill === 'nasty' ? 0.88 : 0.98 + s.luck() * 0.06, 1.3);
    }
    if (full > 0) s.hold('loop.crowd', 0, SEATS, full * (this.phase === 'fight' ? 0.7 + 0.5 * heat : 0.55), 1 + 0.1 * heat, 1.2);
    // The drum: every half second while they count, and as long as it is a good fight.
    const beats = Math.floor((t - this.since) / 0.5);
    if (beats <= this.beats) return;
    this.beats = beats;
    if (full < 0.4) return;
    const drum = at(-22.3, 1.2, 19);
    if (this.phase === 'count') s.play('town.drum', drum, Math.min(1, 0.4 + beats * 0.08), 1, 1.3);
    else if (this.phase === 'fight' && heat > 0.3 && beats % 4 !== 3) s.play('town.drum', drum, 0.4 + 0.4 * heat, beats % 4 === 2 ? 1.3 : 1, 1.2);
  }

  #fox(s, fox, t) {
    const { does, gx } = fox;
    if (does !== this.does) {
      const waited = this.does === 'waits' || this.does === 'sofa' || this.does === 'away' || this.does === 'watches';
      this.does = does;
      this.gx = -1;
      if (does === 'heel' && waited && fox.there) s.play('fox.yip', at(fox.x, fox.y + 0.4, fox.z), 0.8, 0.97 + s.luck() * 0.08, 1);
    }
    // It has looked at the one on the ground for the second time: now it goes.
    if (does === 'moment' && gx !== this.gx) {
      this.gx = gx;
      if (gx === 4) s.play('fox.whine', at(fox.x, fox.y + 0.4, fox.z), 1, 1, 1.3);
    }
    if (does !== 'rests' || fox.curl > 0.3 || t < this.sniffs) return;
    if (this.sniffs > 0) s.play('fox.sniff', at(fox.x, fox.y + 0.3, fox.z), 0.8, 0.95 + s.luck() * 0.1, 1);
    this.sniffs = t + 7 + s.luck() * 14;
  }
}
