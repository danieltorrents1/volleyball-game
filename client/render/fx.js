// The juice: turns what happened into flashes, sparks, smoke, blood, stains and a shaking camera.
// This file decides what goes with which event. The recipes are in ./fx/, their numbers in ./fx/looks.js.
import { GEAR, SLOTS, STUFF } from '../../shared/gear.js';
import { INJURIES } from '../../shared/injury.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import * as bangs from './fx/bangs.js';
import { Fog } from './fx/fog.js';
import { Gore } from './fx/gore.js';
import * as moves from './fx/moves.js';
import { Shake } from './fx/shake.js';
import { Tells } from './fx/tells.js';
import { Toolbox } from './fx/toolbox.js';
import { Trails } from './fx/trails.js';

const HEALING = 1.1; // seconds that a doner sparkles
/** Light of each gun going off: power, seconds. */
const GUN_LIGHT = { pistol: [5, 0.06], smg: [3.5, 0.045], shotgun: [8, 0.08], rocket: [8, 0.12] };
/** What a piece of armour is made of, by its sound. */
const soundOf = (slot, piece) => STUFF[GEAR[SLOTS[slot]]?.[piece]?.stuff || 'padding'].sound;
const STILL = [0, 0, 0];

export class Fx {
  constructor({ kit, scene, stage, gore = 'red' }) {
    this.stage = stage;
    const box = new Toolbox({ kit, scene, quality: stage?.quality });
    this.box = box;
    this.gore = new Gore(box, gore);
    this.trails = new Trails({ box, kit, scene });
    this.tells = new Tells(box);
    this.fog = new Fog({ scene, size: stage?.quality === 'low' ? 128 : 256 });
    /** Where the camera has been knocked to, in metres and radians. The stage adds it to the camera. */
    this.shake = new Shake();
    this.healing = new Map(); // fighter id -> seconds left
    this.air = new Map(); // player id -> whether their pigeon was flying
    this.clock = 0;
    this.blow = STILL;
  }

  /** Clears everything away. Called for a new arena; a new round on the same one is noticed by its clock. */
  reset() {
    const { box } = this;
    box.paint();
    this.fog.paint();
    box.clear();
    box.quiet = 0;
    box.sprites.light = this.#arenaLight();
    this.fog.reset(box.sprites.light);
    this.gore.reset();
    this.trails.reset();
    this.tells.reset();
    this.shake.clear();
    this.healing.clear();
    this.air.clear();
  }

  /** How bright a white puff of smoke looks here, as a colour. Daylight is white; midnight is blue and dim. */
  #arenaLight() {
    const { sun, hemi } = this.stage;
    return ['r', 'g', 'b'].map((k) => {
      const light = (sun.color[k] * sun.intensity * 0.6 + hemi.color[k] * hemi.intensity) / Math.PI;
      return Math.max(0.35, Math.min(1, light ** (1 / 2.2) * 1.06));
    });
  }

  #sync(view) {
    if (view.t < this.clock - 1) this.reset();
    this.clock = view.t;
    this.box.ground = view.ground;
    this.box.map = view.map;
    this.box.time = view.time;
  }

  /** Lights the scene for a moment, unless something brighter is still doing so. */
  #flash(p, color, power, seconds) {
    const s = this.stage;
    if (s.flashLeft > 0 && (s.flashPower * s.flashLeft) / s.flashTime > power) return;
    s.flash(p, color, power, seconds);
  }

  /** Knocks the camera: all of `size` if it happened to the player, less with distance if it did not. */
  #knock(size, p, d, mine, lean = 0) {
    const k = mine ? 1 : 0.55 / (1 + (this.box.away(p) / 3.5) ** 2);
    this.shake.kick(size * k, d, lean * k);
  }

  event(e, view) {
    this.#sync(view);
    const { box } = this;
    const f = e.f === undefined ? null : view.fighters.find((o) => o.id === e.f);
    const mine = view.me >= 0 && (e.f === view.me || e.by === view.me);
    switch (e.k) {
      case 'hit':
        this.#hit(e, f, view, mine);
        break;
      case 'sever':
        bangs.sever(box, e);
        this.gore.sever(e.p, e.d, f, e.part);
        this.#knock(e.part === 0 ? 0.06 : 0.045, e.p, e.d, mine, 0.012);
        break;
      case 'block':
        bangs.block(box, e);
        this.#knock(e.h ? 0.03 : 0.014, e.p, e.d, mine);
        break;
      case 'parry':
        bangs.parry(box, e);
        this.#flash(e.p, e.s ? '#fff0c0' : '#cfe8ff', e.s ? 7 : 4, e.s ? 0.18 : 0.12);
        this.#knock(e.s ? 0.055 : 0.045, e.p, e.d, mine, 0.01);
        break;
      case 'counter':
        bangs.counter(box, e);
        this.#flash(e.p, '#ffd98a', 5, 0.12);
        this.#knock(0.035, e.p, e.d, mine, 0.01);
        break;
      case 'butt':
        bangs.butt(box, e);
        this.#knock(e.s === 2 ? 0.05 : 0.035, e.p, e.d, mine, 0.02);
        break;
      case 'injury':
        this.#injury(e, f);
        break;
      case 'armour':
        bangs.armour(box, e, soundOf(e.r, e.w));
        break;
      case 'gear':
        bangs.gear(box, e, soundOf(e.r, e.w));
        break;
      case 'heave':
        this.tells.heave(e.f, e.w);
        break;
      case 'shave':
        bangs.shave(box, e, view.fighters.find((o) => o.id === e.by));
        break;
      case 'clash':
        bangs.clash(box, e.p);
        this.#flash(e.p, '#ffc46a', 3.5, 0.08);
        this.#knock(0.02, e.p, box.eye.f, mine, 0.006);
        break;
      case 'guard':
        bangs.guardBreak(box, e.p);
        this.#knock(0.05, e.p, box.eye.f, mine, 0.02);
        break;
      case 'disarm':
        bangs.disarm(box, e.p);
        break;
      case 'shot':
        this.#shot(e, f, mine);
        break;
      case 'spark':
        bangs.spark(box, e);
        break;
      case 'boom':
        this.#boom(e);
        break;
      case 'tea':
        moves.tea(box, e.p);
        this.healing.set(e.f, HEALING);
        break;
      case 'charged':
        if (f) moves.charged(box, bangs.tipOf(f));
        break;
      case 'poop':
        moves.poop(box, e.p, this.#birdNear(e.p, view));
        break;
      case 'land':
        moves.land(box, e.p, e.v ?? 5);
        if (mine && e.v > 6) this.shake.kick(Math.min(0.03, e.v * 0.0026), DOWN);
        break;
      case 'splash':
        moves.splash(box, e);
        break;
      case 'die':
        moves.die(box, e);
        break;
      case 'throw':
        moves.whoosh(box, e.p, e.d);
        break;
      default:
        this.#small(e, f);
    }
  }

  #small(e, f) {
    const { box } = this;
    if (e.k === 'leap') moves.leap(box, e.p, f);
    else if (e.k === 'dodge') moves.dodge(box, e.p, e.d);
    else if (e.k === 'duck') moves.duck(box, e.p);
    else if (e.k === 'lean') {
      if (f) moves.lean(box, f);
    } else if (e.k === 'winded') moves.winded(box, e.p);
    else if (e.k === 'nerve') moves.nerve(box, e.p);
    else if (e.k === 'aid') moves.aid(box, e.p);
    else if (e.k === 'step') moves.step(box, e.p, e.v ?? 0);
    else if (e.k === 'down') moves.down(box, e.p);
    else if (e.k === 'spawn') moves.spawn(box, e.p, f);
    else if (e.k === 'pad') moves.pad(box, e);
    else if (e.k === 'grab') moves.grab(box, e.p);
    else if (e.k === 'stick') moves.stick(box, e.p);
    else if (e.k === 'dry') moves.dry(box, e.p);
    else if (e.k === 'splat') moves.splat(box, e.p);
  }

  #injury(e, f) {
    const key = INJURIES.find((o) => o.bit === e.j)?.key || 'artery';
    if (key === 'tendon' || key === 'bone' || key === 'ribs') bangs.injury(this.box, e.p, key);
    else this.gore.squirt(e.p, this.blow, f);
  }

  #hit(e, f, view, mine) {
    this.blow = e.d; // an injury follows its blow and has no direction of its own
    bangs.blow(this.box, e);
    this.gore.wound(e.p, e.d, e.dmg, e.kind, f, e.neck);
    const weight = Math.min(1, e.dmg / 70);
    const hurt = (e.f === view.me ? 1.25 : 1) * (e.kind === 'kick' ? 1.6 : 1); // taking one is worse than giving one
    this.#knock((0.008 + 0.04 * weight + (e.h ? 0.012 : 0)) * hurt * (e.kind === 'saw' ? 0.3 : 1), e.p, e.d, mine, 0.012 * weight * hurt);
  }

  #shot(e, f, mine) {
    bangs.muzzle(this.box, e, f);
    const key = WEAPON_LIST[e.w]?.key;
    // A crossbow gives no light.
    if (key !== 'musket') this.#flash(e.p, '#ffc879', ...(GUN_LIGHT[key] || GUN_LIGHT.pistol));
    if (!mine) return;
    BACK[0] = -e.d[0];
    BACK[1] = -e.d[1];
    BACK[2] = -e.d[2];
    this.shake.kick({ smg: 0.007, pistol: 0.014, shotgun: 0.04, musket: 0.022, rocket: 0.03 }[key] ?? 0.012, BACK);
  }

  #boom(e) {
    const kettle = WEAPON_LIST[e.w]?.key === 'kettle';
    bangs.boom(this.box, e);
    this.#flash(e.p, kettle ? '#eaf6ff' : '#ffb35c', kettle ? 12 : 26, kettle ? 0.14 : 0.24);
    const near = 1 / (1 + (this.box.away(e.p) / 5) ** 2);
    this.shake.kick(0.13 * near, null, 0.03 * near);
    this.shake.roar(0.12 * near);
  }

  /** The speed of the pigeon that has just been rude. */
  #birdNear(p, view) {
    let best = null;
    let least = 1.5;
    for (const b of view.birds) {
      const d = Math.hypot(b.p[0] - p[0], b.p[1] - p[1], b.p[2] - p[2]);
      if (d < least) {
        least = d;
        best = b;
      }
    }
    return best?.vel || STILL;
  }

  update(view, camera) {
    this.#sync(view);
    const { box } = this;
    const { dt } = view;
    box.look(camera);
    this.trails.update(view);
    this.tells.update(view);
    this.gore.update(view);
    for (const [id, left] of this.healing) {
      const f = view.fighters.find((o) => o.id === id);
      if (f) moves.heal(box, f, dt);
      if (left > dt) this.healing.set(id, left - dt);
      else this.healing.delete(id);
    }
    for (const b of view.birds) {
      if (b.air && this.air.get(b.pid) === false) moves.takeOff(box, b.p);
      this.air.set(b.pid, b.air);
    }
    const me = view.me >= 0 ? view.fighters.find((f) => f.id === view.me) : null;
    const lamp = this.fog.update(view, me ? Math.hypot(me.pos[3] - box.eye.p[0], me.pos[4] - box.eye.p[1], me.pos[5] - box.eye.p[2]) : 2.5, box, me);
    if (lamp) this.#flash(lamp.p, '#2f7dff', lamp.power, lamp.seconds);
    box.update(dt, this.stage.h * this.stage.renderer.getPixelRatio());
    this.shake.update(dt);
  }
}

const DOWN = [0, -1, 0];
const BACK = [0, 0, 0];
