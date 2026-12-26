// Twenty seconds in the streets as one player's side of the game sees them: what the packets make of the bodies, whom one faces, when it is a fight, where one looks
// from, and where on the screen things are. Runs in JavaScript and, translated, in Luau (check.mjs): both have to say exactly the same.
import { Camera } from '../../client/camera.js';
import { onScreen } from '../../client/input/aim.js';
import { Lock } from '../../client/lock.js';
import { Timeline } from '../../client/net/timeline.js';
import { pilot } from '../../client/pilot.js';
import { Verdict } from '../../client/verdict.js';
import { grabDoes } from '../../client/prompts.js';
import { Walk, jogs } from '../../client/street/walk.js';
import { BTN, clamp, wrapAngle } from '../../shared/constants.js';
import { hudOf } from '../../shared/hud.js';
import { newLife } from '../../shared/life.js';
import { packSnapshot, readSnapshot } from '../../shared/protocol.js';
import { Streets } from '../../shared/streets.js';
import { newStreet } from '../../shared/trade.js';
import { mark } from './evening.js';

const SIZE = { w: 1280, h: 720 };
/** Where the player walks: from second t on towards x, z, with the stick so far out. Along Boarded Row, close by a house and round its corner. */
const WAY = [[0, 23, 17.4, 1], [3, 16.2, 17, 1], [5, 16.4, 25, 0.5], [7, 24, 22, 1], [9.5, 27, 22, 0.3], [15.5, 38, 18, 1]];

/** Somebody else out there with a blade: when they draw it, come nearer, put it away and leave. */
const OTHER = [[0, 0, 0, 0], [6, 0, 0, BTN.DRAW], [6.2, 0, 0, 0], [8, -0.5, 0, 0], [9.5, 0, 0, 0], [14, 0, 0, BTN.DRAW], [14.2, 1, 0, 0]];

/** Somebody well, a moment in a fight, and what the screen is told about it: see hudOf in shared/hud.js. */
const WELL = {
  id: 1, pid: 1, name: 'One', color: 1, alive: true, blood: 100, stamina: 100, w: 1, ammo: 0, off: 0, doll: [0, 0, 0, 0, 0, 0, 0], wounds: 0, mended: 0, gush: 0, hype: 0, hyped: 0, aid: 0,
  slack: false, stun: false, kit: [0, 0, 0, 0], worn: [false, false, false, false],
};
const MOMENT = { phase: 2, t: 43.2, clock: 43.2, fedsStart: 120, fighters: [{ pid: 1, alive: true, blood: 100 }, { pid: 2, alive: true, blood: 33.4 }, { pid: 3, alive: false, blood: 0 }] };
const PLAIN = {
  target: null, grab: { act: null, w: 0, p: null }, verdict: null, keys: { grab: 'E', strike: 'Left button', hype: 'C' }, touch: false, helps: true, brave: false,
  players: [{ id: 1 }, { id: 2 }, { id: 3 }], streets: false, coat: null, watching: '', before: null,
};
const TWO = { ...WELL, id: 2, pid: 2, name: 'Two', color: 3 };
const LOST = { lost: true, name: 'Two', left: 0.304, near: false, all: '', best: '', begs: 0 };
const WON = { lost: false, name: 'Two', left: 0.5, near: true, all: 'Kitchen Knife', best: 'Kitchen Knife', begs: 0 };
/** The odd things that happen: what is different about oneself, about the moment, and about what the screen is told. */
const ODD = [
  { name: 'well', me: {}, view: {}, o: {} },
  { name: 'arm off', me: { off: 24, w: 0, gush: 8, doll: [0, 1, 0, 3, 0, 0, 0], blood: 21.6, slack: true }, view: {}, o: { target: TWO } },
  { name: 'dead', me: { alive: false, blood: 0 }, view: {}, o: { watching: 'Two' } },
  { name: 'first aid', me: { aid: 0.52, wounds: 9, mended: 1, gush: 1, stamina: 12 }, view: {}, o: { grab: { act: 'aid', w: 0, p: null } } },
  { name: 'in the coat', me: { w: 0 }, view: { fedsStart: 1e300 }, o: { streets: true, players: [], coat: { key: 'coat', text: 'Kitchen Knife', note: 'In the coat', icon: { kind: 'thing', id: 'knife' } } } },
  { name: 'hyped', me: { hyped: 0.7, hype: 0, kit: [1, 1, 1, 1], worn: [false, true, false, false] }, view: { t: 130, clock: 130 }, o: { target: { ...TWO, stun: true, hype: 3, wounds: 9, kit: [1, 0, 0, 1], worn: [true, false, false, true] } } },
  { name: 'full', me: { hype: 3, w: 8, ammo: 0 }, view: { t: 108.5, clock: 108.5 }, o: { brave: true, grab: { act: 'throw', w: 0, p: null } } },
  { name: 'bending', me: { w: 0 }, view: {}, o: { grab: { act: 'stoop', w: 5, p: [0, 0, 0] } } },
  { name: 'before it starts', me: {}, view: { phase: 1 }, o: { grab: { act: 'butt', w: 0, p: null } } },
  { name: 'by the clock', me: {}, view: { fedsStart: 1e300, clock: 359.2 }, o: { touch: true, helps: false } },
  { name: 'on the floor', me: { blood: 4 }, view: {}, o: { verdict: LOST } },
  { name: 'heard', me: { blood: 4 }, view: {}, o: { touch: true, verdict: { lost: true, name: '', left: null, near: false, all: '', best: '', begs: 2 } } }, // (null in place of something does not come through `...` in Luau)
  { name: 'decides', me: {}, view: {}, o: { verdict: WON, grab: { act: 'spare', w: 0, p: null } } },
  { name: 'too far', me: {}, view: {}, o: { verdict: { ...WON, name: '', near: false, all: '', best: '', left: 0 } } },
];
/** What the screen says to each of them: [{ name, said }]. */
export const odd = () => [
  ...ODD.map(({ name, me, view, o }) => ({ name, said: hudOf({ ...MOMENT, ...view }, { ...WELL, ...me }, { ...PLAIN, ...o }) })),
  { name: 'not in it', said: hudOf(MOMENT, null, { ...PLAIN, watching: 'Two' }) },
];

const yes = (b) => (b ? 1 : 0);
function noteState(told, s) {
  told.push(s.blood, s.breath, yes(s.brave) + yes(s.full) * 2, s.body.signs.length);
  for (const b of s.bolts) told.push(b);
  for (const p of s.body.parts) told.push(mark(p.look) + mark(p.plate));
  for (const g of s.body.signs) told.push(mark(g.kind), g.region);
}
function noteCard(told, c) {
  told.push(mark(c.cap), mark(c.what), mark(c.brings));
}
/** The screen of a fight as numbers. */
function noteHud(told, { own, foe, clock, feds, watching, prompt, judge, others }) {
  told.push(own === null ? -1 : 1, foe === null ? -1 : mark(foe.name) + mark(foe.color) + yes(foe.open), clock === null ? -1 : mark(clock), mark(feds), mark(watching));
  if (own !== null) {
    noteState(told, own);
    const w = own.weapon;
    told.push(yes(own.pale) + yes(own.spent) * 2 + yes(w.away) * 4 + yes(w.empty) * 8, mark(own.spend), mark(w.key), mark(w.name), mark(w.where), mark(w.ammo), mark(w.toss));
    if (own.note !== null) told.push(mark(own.note.kind), mark(own.note.text), own.note.done);
  }
  if (foe !== null) noteState(told, foe);
  if (prompt !== null) told.push(mark(prompt.cap), mark(prompt.what), mark(prompt.more), yes(prompt.risky));
  if (judge !== null) {
    told.push(mark(judge.title), mark(judge.text), judge.left, yes(judge.lost) + yes(judge.far) * 2);
    if (!judge.lost) {
      noteCard(told, judge.finish);
      noteCard(told, judge.mercy);
    }
  }
  for (const p of others) told.push(p.id, p.blood, yes(p.dead));
}

/** Knows who is who, as a timeline does, and that is all the verdict asks of one. */
class Told {
  constructor(people) {
    this.people = people;
    this.meId = 1;
    this.view = { t: 40 };
  }

  who(id) {
    return this.people[id - 1] ?? null;
  }
}

const nowOf = (list, t) => list.findLast((o) => t >= o[0]);

export function stroll({ seconds }) {
  const town = new Streets({ crowd: 3 });
  const mine = town.join({ id: 1, save: newStreet(), face: 1, who: { name: 'One', color: 1, hat: 0, skin: 1 }, at: [26, 0.14, 18.6] });
  const other = town.join({ id: 2, save: newStreet(), face: 2, who: { name: 'Two', color: 2, hat: 1, skin: 2 }, at: [36, 0.14, 22] });
  const timeline = new Timeline();
  timeline.setRoom({ serial: 1, map: 'town', arms: 'all', fedsStart: null, settings: { mode: 'streets' }, players: [{ id: 1, name: 'One', color: 1, hat: 0, skin: 1, team: -1 }, { id: 2, name: 'Two', color: 2, hat: 1, skin: 2, team: -1 }] }, 1);
  const [camera, lock, walk] = [new Camera(), new Lock(), new Walk()];
  const told = [];
  for (const { said } of odd()) noteHud(told, said);
  let said = null;
  for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60;
    const o = nowOf(OTHER, t);
    Object.assign(other.hands, { mx: o[1], mz: o[2], yaw: -1.57, buttons: o[3], target: mine.body.id });
    town.step();
    town.post.length = 0;
    town.events.length = 0;
    const at = [mine.body.pelvis.x, mine.body.pelvis.z];
    if (i % 2 === 0) timeline.add(readSnapshot(packSnapshot(town.sim, { tick: i + 1, round: 1, phase: town.phase, clock: town.clock, birds: [], around: at, reach: 40 })), t * 1000);
    const view = timeline.frame(t * 1000, 1 / 60);
    const me = view.fighters.find((f) => f.pid === 1) ?? null;
    if (me === null) continue;
    // The player: turns towards where they are going, with a hand that is never quite still, and draws when somebody stands there with a blade.
    const [, x, z, push] = nowOf(WAY, t);
    const err = wrapAngle(Math.atan2(x - me.pos[6], z - me.pos[8]) - camera.gaze.yaw);
    const draws = (t > 7.5 && t < 7.7) || (t > 15 && t < 15.2);
    const wish = {
      move: [0, push], buttons: draws ? BTN.DRAW : 0, guard: null, at: [600, 330], strokes: [], picks: [], next: 0, drifts: false,
      look: [clamp(err * 0.14, -0.053, 0.053) + Math.sin(t * 7) * 0.004, Math.cos(t * 3) * 0.003],
    };
    const found = lock.update(view, me, wish, camera, SIZE, walk.threats(view, me, -1));
    const fighting = walk.decide(me, found, lock.picked, 1 / 60);
    if (!fighting) walk.turn(camera, me, wish.look, wish.drifts, 1 / 60);
    const target = fighting ? found : null;
    const input = pilot(wish, { me, target, cam: camera, size: SIZE });
    Object.assign(mine.hands, { mx: input.mx, mz: input.mz, buttons: input.buttons, yaw: input.yaw, target: input.target });
    if (fighting) camera.fight(view, { me, target, bird: null, winner: -1, size: SIZE, dt: 1 / 60, others: walk.others(view, target) });
    else camera.roam(view, { me, quick: jogs(me), size: SIZE, dt: 1 / 60 });
    camera.near(me, 1 / 60);
    if (i % 6 !== 0) continue;
    said = hudOf(view, me, { ...PLAIN, target, grab: grabDoes(me, view), brave: me.hype >= 1, before: said });
    noteHud(told, said);
    told.push(fighting ? 1 : 0, found === null ? -1 : found.id, camera.yaw, camera.pitch, camera.fov, camera.arm, camera.side, camera.ghost, camera.flank, camera.puts, camera.tip, camera.spot.turn, camera.cuts, input.mx, input.mz, input.ax, input.ay);
    for (let k = 0; k < 3; k++) told.push(camera.p[k], camera.forward[k], me.pos[k], me.pos[6 + k]);
    for (const f of view.fighters) {
      const p = onScreen([f.pos[0], f.pos[1], f.pos[2]], camera, SIZE);
      told.push(f.pid, f.away ? 1 : 0, p === null ? -1 : p[0], p === null ? -1 : p[1]);
    }
  }
  // One Life, the moment after: who lies there, who decides, and what either answer would bring.
  const verdict = new Verdict();
  const lives = [{ id: 1, name: 'One', life: { ...newLife(), owned: 1 } }, { id: 2, name: 'Two', life: { ...newLife(), owned: 22 } }];
  const heard = new Told(lives);
  for (const [f, by] of [[2, 1], [1, 2]]) {
    verdict.event({ k: 'beat', f, by, s: 8 }, heard, { players: lives });
    if (f === 1) verdict.event({ k: 'beg', f, n: 2 }, heard, { players: lives });
    for (const mercy of [false, true]) noteHud(told, hudOf(MOMENT, WELL, { ...PLAIN, verdict: verdict.now({ t: 43 }, { alive: true, floor: f === 1, mercy }) }));
    verdict.event({ k: 'spare', f, by }, heard, { players: lives });
    told.push(verdict.open.length);
  }
  return told;
}
