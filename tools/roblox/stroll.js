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
import { News } from '../../shared/news.js';
import { packSnapshot, readSnapshot } from '../../shared/protocol.js';
import { Streets } from '../../shared/streets.js';
import { CAGE } from '../../shared/town.js';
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

/** What has just happened, one thing after the other, as the host tells it. 1: we, by: who has done it. */
const HAPPENED = [
  { k: 'hit', f: 2, by: 1, p: [1, 1, 1], part: 1, w: 1, kind: 'thrust', dmg: 9 }, { k: 'hit', f: 1, by: 2, p: [1, 1, 1], part: 1, w: 1, kind: 'thrust', dmg: 9 }, { k: 'hit', f: 1, by: -1, p: [1, 1, 1], part: 1, w: 0, kind: 'train', dmg: 9 },
  { k: 'parry', f: 1, by: 2, p: [1, 1, 1], s: 1 }, { k: 'parry', f: 2, by: 1, p: [1, 1, 1], s: 0 }, { k: 'clash', f: 1, by: 2, p: [1, 1, 1] }, { k: 'guard', f: 2, by: 1, p: [1, 1, 1] }, { k: 'heave', f: 2, p: [1, 1, 1], w: 1 },
  { k: 'injury', f: 1, by: 2, p: [1, 1, 1], j: 1, r: 3, s: 0, o: -1 }, { k: 'injury', f: 2, by: 1, p: [1, 1, 1], j: 0, r: 0, s: 0, o: -1 }, { k: 'injury', f: 1, by: -1, p: [1, 1, 1], j: 1, r: 3, s: 1, o: -1 },
  { k: 'counter', f: 1, by: 2, p: [1, 1, 1] }, { k: 'shave', f: 2, by: 1, p: [1, 1, 1] }, { k: 'butt', f: 2, by: 1, p: [1, 1, 1], s: 2 }, { k: 'butt', f: 1, by: 2, p: [1, 1, 1], s: 1 }, { k: 'butt', f: 1, by: 2, p: [1, 1, 1], s: 0 },
  { k: 'back', f: 1, by: 2, p: [1, 1, 1] }, { k: 'slip', f: 1, p: [1, 1, 1] }, { k: 'stoop', f: 2, p: [1, 1, 1], w: 2 }, { k: 'disarm', f: 2, p: [1, 1, 1], w: 2 }, { k: 'disarm', f: 1, p: [1, 1, 1], w: 2 },
  { k: 'gear', f: 2, by: 1, p: [1, 1, 1], r: 1, w: 1 }, { k: 'winded', f: 1, by: 2, p: [1, 1, 1] }, { k: 'hyped', f: 2, p: [1, 1, 1] }, { k: 'aid', f: 1, p: [1, 1, 1], j: 1, r: 3 }, { k: 'feds' }, { k: 'cue', key: 'train-soon' }, { k: 'cue', key: 'horn' },
  { k: 'sever', f: 1, by: 2, p: [1, 1, 1], part: 4, w: 2 }, { k: 'sever', f: 2, by: 1, p: [1, 1, 1], part: 9, w: 2 }, { k: 'sever', f: 2, by: 1, p: [1, 1, 1], part: 0, w: 2 },
  { k: 'beat', f: 3, by: 2, p: [1, 1, 1], w: 2, how: 'cut', s: 8 }, { k: 'beg', f: 3, p: [1, 1, 1], n: 6 }, { k: 'spare', f: 3, by: 2, p: [1, 1, 1], n: 0 }, { k: 'spare', f: 3, by: -1, p: [1, 1, 1], n: 0 }, { k: 'spare', f: 2, by: 1, p: [1, 1, 1], n: 0 },
  { k: 'die', f: 3, by: 2, p: [1, 1, 1], w: 2, how: 'left', head: 0, part: 1, r: -1 }, { k: 'die', f: 3, by: 2, p: [1, 1, 1], w: 2, how: 'cut', head: 1, part: 0, r: -1 }, { k: 'die', f: 2, by: 2, p: [1, 1, 1], w: 0, how: 'thames', head: 0, part: 1, r: -1 },
  { k: 'beat', f: 1, by: 2, p: [1, 1, 1], w: 2, how: 'cold', s: 8 }, { k: 'die', f: 1, by: 2, p: [1, 1, 1], w: 5, how: 'bled', head: 0, part: 3, r: 5 },
];
/** How it goes on: [phase, seconds in it, who has won, how many rounds we have]. */
const ROUNDS = [[1, 0, -1, 0], [1, 0.5, -1, 0], [1, 2.5, -1, 0], [2, 0, -1, 0], [2, 1, -1, 1], [3, 0, 1, 1], [1, 0, -1, 1], [2, 0, -1, 0], [3, 0, 2, 0], [2, 0, -1, 0], [3, 0, -1, 0], [4, 0, 2, 0], [4, 1, 2, 0]];
const PEOPLE = [{ id: 1, name: 'One', color: 1, team: -1, score: 0 }, { id: 2, name: 'Two', color: 3, team: -1, score: 0 }, { id: 3, name: 'Three', color: 5, team: -1, score: 0 }];

/** Everything the news say: [{ name, list }]. */
export function gossip() {
  const said = [];
  const bodies = [{ id: 1, me: true, alive: false, target: 2, w: 1, hand: -1 }, { id: 2, me: false, alive: true, target: 1, w: 2, hand: 1 }, { id: 3, me: false, alive: true, target: 2, w: 0, hand: 1 }];
  for (const mode of ['last', 'teams', 'ladder', 'life', 'streets']) {
    const news = new News();
    const players = PEOPLE.map((p) => ({ ...p, team: mode === 'teams' ? p.id % 2 : -1 }));
    let now = 0;
    const tell = (winner) => ({ meId: 1, whose: (id) => PEOPLE[id - 1] ?? null, players, winner, mode, target: 3, streets: mode === 'streets', now });
    ROUNDS.forEach(([phase, clock, winner, score], i) => {
      now += 1.5;
      players[0].score = score;
      const view = { phase, clock, fighters: bodies };
      const last = players.find((p) => p.id === winner) ?? null;
      said.push({ name: `${mode} ${i}`, list: news.frame(view, tell(last === null ? null : { id: winner, team: last.team })) });
      if (phase === 2 && clock === 0) for (const e of HAPPENED) {
        now += 0.4;
        said.push({ name: `${mode} ${i} ${e.k}`, list: news.event(e, view, tell(null)) });
      }
    });
    news.begin();
    news.reset();
  }
  return said;
}

const yes = (b) => (b ? 1 : 0);
/** What there is to do, as numbers. */
function noteNews(told, list) {
  told.push(list.length);
  for (const n of list) {
    told.push(mark(n.to));
    if (n.to === 'word') told.push(mark(n.text), mark(n.tone), n.p[0], n.p[1], n.p[2]);
    else if (n.to === 'feed') told.push(n.killer === null ? -1 : mark(n.killer.name) + mark(n.killer.color), mark(n.victim.name) + mark(n.victim.color), mark(n.icon), mark(n.how), mark(n.words), yes(n.head));
    else if (n.to === 'banner') told.push(mark(n.text), mark(n.sub), mark(n.color), yes(n.big), n.secs);
    else if (n.to === 'count') told.push(n.left, mark(n.text), n.secs);
    else if (n.to === 'chart') for (const r of n.rows) told.push(mark(r.text), mark(r.who));
    else if (n.to === 'voice') told.push(mark(n.text));
    else if (n.to === 'sound') told.push(mark(n.name));
    else for (const ms of n.ms) told.push(ms);
  }
}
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

/** Six seconds in the Cage: two who go round one another right along the wire, and where one looks from meanwhile. */
function caged(told, ground) {
  const cam = new Camera();
  cam.walls = ground;
  const body = (id, x, z, yaw, vel) => ({ id, pid: id, team: -1, alive: true, down: false, air: false, floor: false, away: false, w: 1, strike: false, windup: false, target: 0, yaw, vel, pos: [x, 1.63, z, x, 1.3, z, x, 0.92, z] });
  let before = null;
  for (let i = 0; i < 360; i++) {
    const t = 11 + i / 60;
    const [x, z] = [(CAGE.x0 + CAGE.x1) / 2 + Math.sin(t * 0.31 + 2) * 7, (CAGE.z0 + CAGE.z1) / 2 + Math.sin(t * 0.43 + 4.2) * 5];
    const a = 1.4 - t * 0.6 + Math.sin(t * 0.9 + 2) * 0.9;
    const spot = (k) => [clamp(x + Math.sin(a) * k, CAGE.x0 + 0.45, CAGE.x1 - 0.45), clamp(z + Math.cos(a) * k, CAGE.z0 + 0.45, CAGE.z1 - 0.45)];
    const [p, q] = [spot(-0.9), spot(0.9)];
    const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const me = body(1, p[0], p[1], yaw, before === null ? [0, 0, 0] : [(p[0] - before[0]) * 60, 0, (p[1] - before[1]) * 60]);
    const target = body(2, q[0], q[1], yaw + Math.PI, [0, 0, 0]);
    before = p;
    cam.fight({ phase: 'streets', clock: t, fighters: [me, target], ground }, { me, target, bird: null, winner: -1, size: SIZE, dt: 1 / 60, others: [] });
    // Somebody else who goes in and out between the camera and the player.
    const by = body(3, cam.p[0] + (p[0] - cam.p[0]) * (0.5 + 0.5 * Math.sin(t * 3)) + 0.3 * Math.sin(t * 5), cam.p[2] + (p[1] - cam.p[2]) * (0.5 + 0.5 * Math.sin(t * 3)), 0, [0, 0, 0]);
    cam.fades({ fighters: [me, target, by] }, me, target, 1 / 60);
    if (i % 6 === 0) told.push(cam.p[0], cam.p[1], cam.p[2], cam.yaw, cam.pitch, cam.arm, cam.stand, cam.spot.side, cam.spot.turn, by.solid, me.solid);
  }
  // And a walk: in through the gate, about in there, and out again. Whoever is beaten is still the one we face until somebody else comes near.
  const [lock, walk] = [new Lock(), new Walk()];
  const gate = CAGE.x1 - CAGE.gap / 2;
  cam.cut();
  for (let i = 0; i < 360; i++) {
    const t = i / 60;
    const z = CAGE.z0 - 2 + 6 * Math.sin(t * 0.52);
    const me = body(1, gate - Math.max(0, z - CAGE.z0) * 1.6, z, 0, [0, 0, 3 * Math.cos(t * 0.52)]);
    const view = { phase: 'streets', time: t * 1000, clock: t, fighters: [me], ground };
    if (i === 0) cam.fresh = true;
    cam.turn(Math.sin(t * 0.9) * 0.03, 0);
    cam.roam(view, { me, quick: 0.5, size: SIZE, dt: 1 / 60 });
    if (i % 6 !== 0) continue;
    told.push(cam.p[0], cam.p[1], cam.p[2], cam.arm, cam.side, cam.ring ? 1 : 0);
    const lies = body(2, me.pos[6], z + 1.4, 0, [0, 0, 0]);
    lies.floor = i > 60 && i < 300;
    lies.w = lies.floor ? 0 : 1;
    const comes = body(3, me.pos[6] + 1, z + 9 - t * 1.5, 0, [0, 0, 0]);
    comes.w = 1;
    const seen = { ...view, fighters: [me, lies, comes] };
    const found = lock.update(seen, me, { next: 0, strokes: [], picks: [] }, cam, SIZE, walk.threats(seen, me, -1));
    told.push(found === null ? -1 : found.id, walk.decide(me, found, lock.picked, 0.1) ? 1 : 0);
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
  for (const { list } of gossip()) noteNews(told, list);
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
    camera.fades(view, me, target, 1 / 60);
    if (i % 6 !== 0) continue;
    said = hudOf(view, me, { ...PLAIN, target, grab: grabDoes(me, view), brave: me.hype >= 1, before: said });
    noteHud(told, said);
    told.push(fighting ? 1 : 0, found === null ? -1 : found.id, camera.yaw, camera.pitch, camera.fov, camera.arm, camera.side, camera.ghost, camera.flank, camera.puts, camera.tip, camera.spot.turn, camera.cuts, input.mx, input.mz, input.ax, input.ay);
    for (let k = 0; k < 3; k++) told.push(camera.p[k], camera.forward[k], me.pos[k], me.pos[6 + k]);
    for (const f of view.fighters) {
      const p = onScreen([f.pos[0], f.pos[1], f.pos[2]], camera, SIZE);
      told.push(f.pid, f.away ? 1 : 0, p === null ? -1 : p[0], p === null ? -1 : p[1], f.solid);
    }
  }
  caged(told, timeline.view.ground);
  // One Life, the moment after: who lies there, who decides, and what either answer would bring.
  const verdict = new Verdict();
  const lives = [{ id: 1, name: 'One', life: { ...newLife(), owned: 1 } }, { id: 2, name: 'Two', life: { ...newLife(), owned: 22 } }];
  const heard = new Told(lives);
  for (const [f, by] of [[2, 1], [1, 2]]) {
    verdict.event({ k: 'beat', f, by, s: 8 }, heard, { players: lives });
    if (f === 1) verdict.event({ k: 'beg', f, n: 2 }, heard, { players: lives });
    for (const mercy of [false, true]) noteHud(told, hudOf(MOMENT, WELL, { ...PLAIN, verdict: verdict.now({ t: 43, fighters: [{ id: 1, floor: f === 1 }, { id: 2, floor: f === 2 }] }, { alive: true, floor: f === 1, mercy }) }));
    verdict.event({ k: 'spare', f, by }, heard, { players: lives });
    told.push(verdict.open.length);
  }
  return told;
}
