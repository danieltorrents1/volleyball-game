// The open streets on the stand-in for Roblox (stage.mjs), with players who have eyes and hands: they read what is drawn on their screen and press it where it is
// drawn, with a mouse, thumbs or a gamepad. test/street.test.js plays an evening with them, and from the command line this file takes pictures of one:
//
//   node tools/roblox/place/street.mjs <folder> [start,shop ...] [--size 1366x768] [--touch] [--plain] [--gore mild]
//
// Without names it takes all of SCENES below. --plain: everybody out of plain parts and the town out of boxes, as it looks in the first seconds. Needs Playwright.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACES } from '../../../shared/town.js';
import { DEFAULTS, MODELS, tree } from '../place.mjs';
import { stage } from './stage.mjs';

export const LIVES = 'Lives in Studio'; // the store of keep.luau while it is played there
const TURN = 0.0022; // radians for a pixel of the mouse, and for a finger that goes once down the screen: LOOK in controls.luau
const SWIPE = 3.2;

/** What the player's script knows, for whoever plays it: added to its end. */
const EYES = `
MOCK.eyes = MOCK.eyes or {}
MOCK.eyes[player.Name] = function()
	local see, walk, mine = outing.see, outing.walk, nil
	local people, signs = {}, {}
	for _, f in JS.each(timeline.view.fighters) do
		local at = spot(JS.list(f.pos[3], f.pos[4], f.pos[5])) -- the chest
		local one = { id = f.id, name = f.name, x = f.pos[6], y = f.pos[7], z = f.pos[8], yaw = f.yaw, alive = f.alive, floor = f.floor and true or false, blood = f.blood, away = f.away, w = f.w, px = at and at[0], py = at and at[1] }
		if f.id == timeline.view.me then mine = one else table.insert(people, one) end
	end
	for _, s in JS.each(outing.signs) do table.insert(signs, { kind = s.kind, text = s.text, note = s.note }) end
	return { me = mine, inside = inside, look = camera.yaw, walking = not walk.fighting, armed = controls.armed, board = see.at and see.at.key, busy = boards.busy, usable = outing.usable, device = controls.device,
		x = controls.x, y = controls.y, people = people, signs = signs, zone = see.zone, floored = see.beaten and true or false, over = see.over and true or false }
end
MOCK.view = function(name) return MOCK.views[name]() end
MOCK.views = MOCK.views or {}
MOCK.views[player.Name] = function() return timeline.view end
MOCK.looks = MOCK.looks or {}
MOCK.looks[player.Name] = function(yaw) camera.gaze.yaw = yaw end
MOCK.scene = MOCK.scene or {}
MOCK.scene[player.Name] = function(name) -- takes one thing out of the scene, to see what it costs
	local o = ({ folk = folk, drops = drops, passers = passers, sounds = sounds } :: any)[name]
	table.remove(scene, table.find(scene, o))
end
MOCK.folk = MOCK.folk or {}
MOCK.folk[player.Name] = function() return folk.people end`;

/** The same for the server: who sits where, and a hand that puts people somewhere. */
const HAND = `
MOCK.town = function() return { match = match, guests = guests, keep = keep, tick = tick } end
MOCK.seat = function(name) for _, g in guests do if g.who.name == name then return match:seat(g.id), g end end return nil end
MOCK.put = function(name, x, z, yaw) MOCK.seat(name).body:place({ [0] = x, 0.14, z }, yaw or 0) end`;

const nodes = (roots) => roots.flatMap((r) => [r, ...nodes(r.kids)]);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Visitor {
  constructor(st, name, { size = [1366, 768], notch = 0, touch = false, pad = false }) {
    Object.assign(this, { st, name, size, notch, touch, pad, world: `MOCK.at["${name}"]`, walks: false });
    [this.w, this.h] = size;
  }

  sees() {
    return this.st.get(`return MOCK.eyes["${this.name}"]()`);
  }

  /** Every word on the screen, in pixels of the whole screen: { text, x, y: the middle of what it stands in, at: [x, y, width, height] of the letters themselves, rect, font }. */
  words() {
    const { inset } = this.st.get(`return { inset = MOCK.look(${this.world}).inset }`);
    const whole = ([x, y, w, h]) => [x + this.notch, y + inset, w, h];
    const list = this.st.get(`local list = {}; for _, e in MOCK.screens(${this.world}) do if e.text and e.text ~= "" and e.faint < 0.95 then table.insert(list, { text = e.text, rect = e.rect, bounds = e.bounds, within = e.within, font = e.font, high = e.high, across = e.across, ink = e.ink }) end end; return list`);
    return list.map((q) => {
      const rect = whole(q.rect);
      const [w, h] = q.bounds;
      const at = [rect[0] + (rect[2] - w) * { Left: 0, Center: 0.5, Right: 1 }[q.across], rect[1] + (rect[3] - h) / 2, w, h];
      return { ...q, at, rect, within: q.within && whole(q.within), x: rect[0] + rect[2] / 2, y: rect[1] + rect[3] / 2 };
    });
  }

  says(text) {
    return this.words().some((q) => q.text === text);
  }

  // ---------------------------------------------------------------- hands

  #do(code) {
    this.st.run(code.replaceAll('WORLD', this.world));
  }

  key(name, down) {
    this.#do(down === undefined ? `MOCK.press(WORLD, "${name}", true); MOCK.pass(0.03); MOCK.press(WORLD, "${name}", false)` : `MOCK.press(WORLD, "${name}", ${down})`);
  }

  button(name, down) {
    this.#do(`MOCK.pad(WORLD, "${name}"${down === undefined ? '' : `, ${down}`})`);
  }

  /** A click or a tap at a place of the screen. */
  tap(x, y) {
    if (this.touch) this.#do(`MOCK.touch(WORLD, 9, "Begin", ${x}, ${y}); MOCK.pass(0.04); MOCK.touch(WORLD, 9, "End", ${x}, ${y})`);
    else this.#do(`MOCK.point(WORLD, ${x}, ${y}); MOCK.press(WORLD, "MouseButton1", true); MOCK.pass(0.04); MOCK.press(WORLD, "MouseButton1", false)`);
  }

  /** Presses what says this, where it is drawn. Of several the n-th. */
  press(text, n = 0) {
    const all = this.words().filter((q) => q.text === text);
    if (!all[n]) throw new Error(`${this.name} sees no "${text}" but: ${this.words().map((q) => q.text).join(' | ')}`);
    this.tap(all[n].x, all[n].y);
  }

  /** Turns to a direction, as far as one goes in one movement. */
  turn(yaw) {
    const { look } = this.sees();
    const off = wrap(yaw - look);
    if (this.pad) this.#do(`MOCK.stick(WORLD, "Thumbstick2", ${Math.abs(off) < 0.06 ? 0 : Math.max(-1, Math.min(1, -off * 1.6))}, 0)`);
    else if (Math.abs(off) > 0.02 && this.touch) {
      const far = Math.max(-0.4 * this.w, Math.min(0.4 * this.w, (-off * this.h) / SWIPE));
      const x = this.w * (far < 0 ? 0.88 : 0.48); // above the buttons
      this.#do(`MOCK.touch(WORLD, 2, "Begin", ${x}, ${this.h * 0.15}); MOCK.touch(WORLD, 2, "Change", ${x + far}, ${this.h * 0.15}); MOCK.touch(WORLD, 2, "End", ${x + far}, ${this.h * 0.15})`);
    } else if (Math.abs(off) > 0.02) this.#do(`MOCK.mouse(WORLD, ${-off / TURN}, 0)`);
    return Math.abs(off);
  }

  /** Walks ahead or stands still. */
  go(on) {
    if (on === this.walks) return;
    this.walks = on;
    if (this.pad) this.#do(`MOCK.stick(WORLD, "Thumbstick1", 0, ${on ? 1 : 0})`);
    else if (!this.touch) this.key('W', on);
    else if (on) this.#do(`MOCK.touch(WORLD, 1, "Begin", ${this.w * 0.17}, ${this.h * 0.7}); MOCK.touch(WORLD, 1, "Change", ${this.w * 0.17}, ${this.h * 0.7 - 70})`);
    else this.#do(`MOCK.touch(WORLD, 1, "End", ${this.w * 0.17}, ${this.h * 0.7 - 70})`);
  }

  // ---------------------------------------------------------------- help from outside

  /** Takes something out of the picture on this machine: 'passers', 'drops', 'sounds' or 'folk'. For whoever has not much time. */
  without(what) {
    this.st.run(`MOCK.scene["${this.name}"]("${what}")`);
  }

  put(x, z, yaw) {
    this.st.run(`MOCK.put("${this.name}", ${x}, ${z}, ${yaw})`);
    this.st.pass(0.3);
    this.st.run(`MOCK.looks["${this.name}"](${yaw})`);
  }
}

/** Opens the streets. crowd: players and those who live there together. real: the real people and the real town, or boxes as in the first seconds. more: options of stage(). */
export async function streets({ crowd = 16, real = false, gore = 'mild', ...more } = {}) {
  let packed = null;
  let town = null;
  if (real) {
    packed = await (await import('../pack.mjs')).pack({ people: null, px: MODELS.px });
    town = (await import('../town.mjs')).packTown();
  }
  const roots = tree({ ...DEFAULTS, town: true, crowd, gore }, packed, town);
  for (const t of nodes(roots)) {
    if (t.name === 'Client') t.props.Source += EYES;
    if (t.name === 'Server') t.props.Source += HAND;
  }
  const st = await stage(roots, more);
  st.run('MOCK.at = {}');
  st.pass = (seconds) => {
    for (let left = seconds; left > 1e-9; left -= 1) st.run(`MOCK.pass(${Math.min(1, left)})`);
  };
  /** Lets time pass until something is so, or says what never was. */
  st.until = (what, is, seconds = 10, more = () => '') => {
    for (let t = 0; t < seconds; t += 0.2) {
      if (is()) return t;
      st.pass(0.2);
    }
    throw new Error(`after ${seconds} s still not: ${what}\n${more()}\n${st.errors().concat(st.get('return MOCK.warnings')).slice(0, 5).join('\n')}`);
  };
  /** o: { id, size, notch, touch, pad, fps }. The title is still up. */
  st.visit = (name, o = {}) => {
    const v = new Visitor(st, name, o);
    st.run(`MOCK.at["${name}"] = MOCK.join({ name = "${name}", id = ${o.id}, size = { ${v.w}, ${v.h} }, notch = ${v.notch}, touch = ${v.touch}, title = true, fps = ${o.fps ?? 60} })`);
    return v;
  };
  /** Several walk at once, each along a way of corners [[x, z], ...]. Returns the seconds it took, or throws where somebody got stuck. */
  st.walk = (ways, seconds = 25, near = 0.7) => {
    const todo = ways.map(([who, way]) => ({ who, way: way.slice() }));
    for (let t = 0; t < seconds; t += 0.15) {
      let left = 0;
      for (const one of todo) {
        const { me } = one.who.sees();
        while (one.way.length > 0 && Math.hypot(one.way[0][0] - me.x, one.way[0][1] - me.z) < near) one.way.shift();
        if (one.way.length === 0) {
          one.who.go(false);
          if (one.who.pad) one.who.turn(one.who.sees().look); // and lets go of the other one
          continue;
        }
        left++;
        const off = one.who.turn(Math.atan2(one.way[0][0] - me.x, one.way[0][1] - me.z));
        one.who.go(!one.who.pad || off < 0.5); // a stick takes a moment to turn: first round, then on
      }
      if (left === 0) return t;
      st.pass(0.15);
    }
    throw new Error(`stuck: ${todo.filter((o) => o.way.length > 0).map((o) => `${o.who.name} at ${JSON.stringify(o.who.sees().me)} on the way to ${o.way[0]}`).join(', ')}`);
  };
  return st;
}

export const doorOf = (key) => PLACES.find((p) => p.key === key).p;
