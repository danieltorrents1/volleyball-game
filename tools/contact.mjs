// Films the moment of contact: knife meets flesh, bat breaks arm, hundredth of a second by hundredth.
//
//   node tools/contact.mjs <folder> [names] [--slow] [--side front|side|close|back]
//
// Writes for every scene a strip of twelve pictures from the side and one close up (<name>-side.jpg, <name>-close.jpg) and
// the numbers beside them (<name>.json). The fight is the real one: two fighters in the simulation, inputs as from two
// players, everything through the packets that travel over the network. Nobody is told how it ends; if a blow does not do
// what its scene is called, the picture and the table say so.
//
//   names           some of the scenes, separated by commas; `node tools/contact.mjs --list` says which there are
//   --side <view>   only this view: side, close, front (over the attacker's shoulder), back (from behind whoever is hit)
//   --slow          also a film at a tenth of the speed, <name>-<view>-slow.mp4
//   --film          also a film at full speed, 60 pictures a second, <name>-<view>.mp4
//   --at <ms,...>   other moments than the usual twelve: --at -16,0,16,33,50,66
//   --from, --to    what the films show, ms since contact (-250 to 900, slow: -100 to 500)
//   --gore <level>  real (usual), mild or off
//   --look <key>    dresses whoever is hit differently, a key of HATS in shared/constants.js: bally (feathers!), cap, parka ...
//   --size <w>x<h>  size of the films (1280x720), and of each picture of a strip if there are no films
//   --scale <px>    pixels per metre (somebody is 1.88 m tall): --scale 1200 looks at a wound
//   --eye <x,y,z>   moves the close camera: so much towards the attacker, up, out of the picture (minus: the other side)
//   --quality <q>   low, medium (usual), high or ultra: as in the game
//   --bare          only the numbers, no pictures
//   --check         plays the scenes without drawing them and says whether each does what its name says: takes a second
//
// The scenes stand in this file so that they can be played without a browser; tools/contact.html draws them and measures.
import { BTN, DT, PART, wrapAngle } from '../shared/constants.js';
import { INJURIES } from '../shared/injury.js';
import { packInput, readInput } from '../shared/protocol.js';
import { Sim } from '../shared/sim.js';
import { WEAPON_LIST } from '../shared/weapons.js';

// ------------------------------------------------------------------------------------------------
// The scenes

/** What can be aimed at. Right and left are those of whoever is hit. */
const SPOT = { head: 0, chest: 1, belly: 2, armR: 3, foreR: 4, armL: 5, foreL: 6, thighR: 7, shinR: 8, thighL: 9, shinL: 10, neck: 11 };
export const PLACES = ['head', 'chest', 'belly', 'right upper arm', 'right forearm', 'left upper arm', 'left forearm', 'right thigh', 'right shin', 'left thigh', 'left shin', 'neck'];

/** The slant of a cut as the attacker sees it: where it comes from, and how long it is drawn (m). */
const FROM = { right: [-1, 0], left: [1, 0], above: [0, -1], below: [0, 1], 'above right': [-0.74, -0.67], 'above left': [0.74, -0.67] };

/**
 * One scene:
 *   key, name    what it is called, and what it says it shows
 *   arms         weapons of the attacker and of whoever is hit
 *   gap          how far apart they stand, middle to middle (m)
 *   away         true: whoever is hit has their back turned
 *   does         what the attacker does: [{ after: seconds, do: 'stab' | 'cut' | 'shoot' | 'saw' | 'butt' | 'kick' | 'walk',
 *                at: a key of SPOT, off: [x, y, z] metres from the middle of that part, in its own space (x their left, y up it),
 *                from: a key of FROM, charge: 0..1 how far it is drawn back, lasts: seconds (saw), near: how close (walk, m) }]
 *   answers      the same for the other one: 'block' with guard (radians, 0 = their right, PI/2 = above, null = straight),
 *                'parry' so many seconds before the blow would have landed, or 'hold': weapon drawn back, arms out of the way
 *   blood        how much they have left, 100 = unhurt     mercy    One Life: seconds that a beaten one waits for the answer
 *   zero         which event is the contact (usually the first hit): { k, n }
 *   wants        what has to come of it: { part: [keys], kind, also: [events as [k, { fields }]], not: [the same] }
 *   eye          where the close camera stands, seen from the place that is hit: [towards the attacker, up, out of the picture];
 *                minus: from the other side. `shift`: how far (m) the place is moved out of the middle, away from the attacker
 *   look         what whoever is hit wears, a key of HATS: a pale hooded tracksuit, on which every drop shows, or a bare head
 */
export const SCENES = [
  { key: 'knife-belly', name: 'Knife into the belly', arms: ['knife', 'bat'], gap: 1.2, does: [{ do: 'stab', at: 'belly', off: [0, 0.05, 0], charge: 0.35 }], eye: [0.95, 0.15, 0.85], wants: { part: ['belly'], kind: 'stab', also: [['injury', { key: 'gut' }]] } },
  { key: 'knife-chest', name: 'Knife into the chest', arms: ['knife', 'bat'], gap: 1.2, does: [{ do: 'stab', at: 'chest', off: [-0.06, 0, 0], charge: 0.5 }], eye: [0.95, 0.35, 0.8], wants: { part: ['chest'], kind: 'stab', also: [['injury', { key: 'lung' }]] } },
  { key: 'knife-back', name: 'Knife into the back', arms: ['knife', 'bat'], gap: 1.2, away: true, does: [{ do: 'stab', at: 'chest', off: [-0.07, 0, 0], charge: 0.5 }], wants: { part: ['chest'], kind: 'stab', also: [['injury', { key: 'lung' }]] } },
  { key: 'knife-thigh', name: 'Knife stab into the thigh', arms: ['knife', 'bat'], gap: 1.2, does: [{ do: 'stab', at: 'thighL', off: [0, 0, 0], charge: 0.35 }], wants: { part: ['thighL', 'thighR'], kind: 'stab' } },
  { key: 'sword-forearm', name: 'Sword across the forearm', arms: ['sword', 'umbrella'], gap: 1.6, does: [{ do: 'cut', at: 'foreR', from: 'above' }], eye: [0.55, 0.4, -1], wants: { part: ['foreL', 'foreR'], kind: 'cut' } },
  { key: 'sword-chest', name: 'Sword across the chest', arms: ['sword', 'bat'], gap: 1.7, does: [{ do: 'cut', at: 'chest', off: [0, -0.05, 0], from: 'right' }], answers: [{ after: 0.05, do: 'hold', at: 'head', from: 'above' }], eye: [1, 0.3, 0.55], wants: { part: ['chest'], kind: 'cut' } },
  { key: 'sword-thrust', name: 'Sword thrust into the chest', arms: ['sword', 'bat'], gap: 1.7, does: [{ do: 'stab', at: 'chest', off: [-0.05, -0.04, 0], charge: 0.3 }], eye: [1, 0.3, 0.7], wants: { part: ['chest'], kind: 'stab' } },
  { key: 'axe-shoulder', name: 'Axe into the shoulder', arms: ['axe', 'bat'], gap: 2, does: [{ do: 'cut', at: 'armL', off: [0, 0.1, 0], from: 'above right' }], wants: { part: ['armL', 'armR', 'chest'], kind: 'cut', not: [['sever', {}]] } },
  { key: 'axe-arm', name: 'Axe takes the arm off', arms: ['axe', 'bat'], gap: 2, does: [{ do: 'cut', at: 'armL', from: 'above right', charge: 0.7 }], wants: { part: ['armL', 'armR'], kind: 'cut', also: [['sever', { part: [3, 5] }]] } },
  { key: 'zombie-thigh', name: 'Zombie knife on the thigh', arms: ['machete', 'bat'], gap: 1.35, does: [{ do: 'cut', at: 'thighL', from: 'right', charge: 0.2 }], wants: { part: ['thighL', 'thighR'], kind: 'cut' } },
  { key: 'bat-forearm', name: 'Bat breaks the forearm', arms: ['bat', 'sword'], gap: 1.3, does: [{ do: 'cut', at: 'foreL', from: 'right', charge: 0.45 }], wants: { part: ['foreL', 'foreR'], kind: 'blunt', also: [['injury', { key: 'bone' }]] } },
  { key: 'bat-ribs', name: 'Bat on the ribs', arms: ['bat', 'bat'], gap: 1.35, does: [{ do: 'cut', at: 'chest', off: [0, -0.05, 0], from: 'right', charge: 0.4 }], answers: [{ after: 0.3, do: 'hold', at: 'head', from: 'above' }], wants: { part: ['chest'], kind: 'blunt', also: [['injury', { key: 'ribs' }]] } },
  { key: 'bat-knee', name: 'Bat on the knee', arms: ['bat', 'knife'], gap: 1.35, does: [{ do: 'cut', at: 'thighL', off: [0, -0.17, 0], from: 'right', charge: 0.4 }], wants: { part: ['thighL', 'thighR', 'shinL', 'shinR'], kind: 'blunt', also: [['injury', { key: 'bone' }]] } },
  { key: 'bat-head', name: 'Bat on the head', arms: ['bat', 'knife'], gap: 1.35, does: [{ do: 'cut', at: 'head', from: 'right' }], look: 'trim', wants: { part: ['head'], kind: 'blunt' } },
  { key: 'railing-belly', name: 'Railing thrust into the belly', arms: ['pike', 'bat'], gap: 2.1, does: [{ do: 'stab', at: 'belly', off: [0, 0.05, 0] }], wants: { part: ['belly'], kind: 'stab', also: [['injury', { key: 'gut' }]] } },
  { key: 'brolly-wrist', name: 'Brolly on the wrist', arms: ['umbrella', 'knife'], gap: 1.5, does: [{ do: 'cut', at: 'foreR', off: [0, -0.1, 0], from: 'left' }], eye: [0.35, 0.6, -1], wants: { part: ['foreR', 'foreL'], kind: 'blunt' } },
  { key: 'trimmer-arm', name: 'Disc cutter on the arm', arms: ['trimmer', 'bat'], gap: 1.15, does: [{ do: 'saw', at: 'armL', lasts: 1.5 }], wants: { part: ['armL', 'foreL', 'armR', 'foreR'], kind: 'saw' } },
  { key: 'jab', name: 'Jab on the head, the cross behind it', arms: ['fists', 'fists'], gap: 1.05, does: [{ do: 'stab', at: 'head' }, { after: 0.35, do: 'stab', at: 'head' }], eye: [0.05, 0.1, -1], shift: 0.16, look: 'trim', wants: { part: ['head'], kind: 'punch' } },
  { key: 'cross', name: 'Cross on the head', arms: ['fists', 'fists'], gap: 1.05, does: [{ do: 'stab', at: 'head' }, { after: 0.35, do: 'stab', at: 'head' }], zero: { k: 'hit', n: 2 }, eye: [0.05, 0.1, 1], shift: 0.16, look: 'trim', wants: { part: ['head'], kind: 'punch' } },
  { key: 'hook-ribs', name: 'Hook on the ribs', arms: ['fists', 'fists'], gap: 0.95, does: [{ do: 'cut', at: 'chest', off: [0, -0.1, 0], from: 'right' }], eye: [-0.35, 0.05, 1], wants: { part: ['chest'], kind: 'punch' } },
  { key: 'uppercut', name: 'Uppercut under the chin', arms: ['fists', 'fists'], gap: 0.9, does: [{ do: 'cut', at: 'head', from: 'below' }], eye: [0.15, 0, 1], shift: 0.16, look: 'trim', wants: { part: ['head', 'neck'], kind: 'punch' } },
  { key: 'block', name: 'Bat blocks the sword', arms: ['sword', 'bat'], gap: 1.6, does: [{ do: 'cut', at: 'chest', from: 'above right' }], answers: [{ do: 'block', guard: Math.PI * 0.75 }], zero: { k: 'block' }, wants: { also: [['block', { s: 1 }]], not: [['hit', {}]] } },
  { key: 'parry', name: 'Bat parries the sword', arms: ['sword', 'bat'], gap: 1.6, does: [{ do: 'cut', at: 'chest', from: 'above right' }], answers: [{ do: 'parry', before: 0.07 }], zero: { k: 'parry' }, wants: { also: [['parry', {}]], not: [['hit', {}]] } },
  { key: 'pistol-shoulder', name: 'Pistol into the shoulder', arms: ['pistol', 'bat'], gap: 3, does: [{ do: 'shoot', at: 'armL', off: [0, 0.09, 0] }], wants: { part: ['armL', 'armR', 'chest'], kind: 'shot' } },
  { key: 'shotgun-belly', name: 'Sawn-off into the belly', arms: ['shotgun', 'bat'], gap: 1.2, does: [{ do: 'shoot', at: 'belly', off: [0, 0.05, 0] }], wants: { part: ['belly'], kind: 'shot', also: [['injury', { key: 'gut' }]] } },
  { key: 'crossbow-thigh', name: 'Crossbow bolt into the thigh', arms: ['musket', 'bat'], gap: 3, does: [{ do: 'shoot', at: 'thighL' }], wants: { part: ['thighL', 'thighR'], kind: 'shot', also: [['injury', { key: 'artery' }]] } },
  { key: 'headbutt', name: 'Headbutt', arms: ['fists', 'fists'], gap: 0.85, does: [{ do: 'butt' }], eye: [0, 0.12, 1], shift: -0.1, look: 'trim', wants: { part: ['head'], kind: 'butt' } },
  { key: 'dropkick', name: 'Dropkick into the chest', arms: ['fists', 'bat'], gap: 2.3, does: [{ do: 'kick' }], eye: [0.1, 0.15, 1], shift: 0.2, look: 'trim', wants: { part: ['chest', 'belly'], kind: 'kick' } },
  { key: 'finished', name: 'Somebody beaten is finished', arms: ['knife', 'bat'], gap: 1.2, blood: 3, mercy: 6, does: [{ do: 'cut', at: 'chest', from: 'above right' }, { after: 1.2, do: 'walk', near: 0.75 }, { after: 2.6, do: 'stab', at: 'chest' }], zero: { k: 'die' }, eye: [0.5, 0.5, 1], look: 'trim', wants: { part: ['chest', 'head', 'belly'], kind: 'stab', also: [['beat', {}]] } },
  { key: 'dies-standing', name: 'Somebody dies on their feet', arms: ['knife', 'bat'], gap: 1.2, does: [{ do: 'stab', at: 'chest', off: [0.08, 0.01, 0], charge: 0.7 }], look: 'trim', wants: { part: ['chest'], kind: 'stab', also: [['die', { how: 'heart' }]] } },
];

export const sceneOf = (key) => SCENES.find((s) => s.key === key);

// ------------------------------------------------------------------------------------------------
// Playing them

const SETTLE = 45; // steps in which both take up their stance before anything happens
const AFTER = 84; // steps that are played on after the contact
const HOLD = { start: 0.14, full: 0.62 }; // seconds a finger is down until a blow begins to be drawn back, and until it is as far as it goes
const V = [0, 0, 0];
const W = [0, 0, 0];

/** Through a packet and out of it again, so that a player's aim is as coarse here as it is in the game. */
function send(f, keys, n) {
  const packet = readInput(packInput({ time: 0, seen: 0, ...keys, gestures: keys.gestures.map((g) => ({ n, bx: 0, by: 0, ...g })) }));
  Object.assign(f.input, { mx: packet.mx, mz: packet.mz, buttons: packet.buttons, target: packet.target, yaw: packet.yaw, ax: packet.ax, ay: packet.ay, guard: packet.guard });
  f.input.gestures.push(...packet.gestures);
}

/** Where on the other one the mouse is, as f sees it: metres right of and above their middle. */
function aim(f, foe, move, yaw) {
  const part = SPOT[move.at];
  const mid = foe.middle(V);
  const [mx, my, mz] = mid;
  foe.capsule(part, V, W);
  let p = [(V[0] + W[0]) / 2, (V[1] + W[1]) / 2, (V[2] + W[2]) / 2];
  if (move.off && part < 11) p = foe.parts[part].point(move.off, [0, 0, 0]);
  return [-(p[0] - mx) * Math.cos(yaw) + (p[2] - mz) * Math.sin(yaw), p[1] - my];
}

/** One player: what they mean to do, turned into what their hands do at step i. */
class Player {
  constructor(f, foe, moves, away) {
    Object.assign(this, { f, foe, away, n: 0, moves: moves.map((m) => ({ after: 0, ...m })) });
    this.yaw = f.yaw;
  }

  step(t) {
    const { f, foe } = this;
    const keys = { mx: 0, mz: 0, buttons: 0, target: this.away ? -1 : foe.id, yaw: this.yaw, ax: 0, ay: 0, guard: null, gestures: [] };
    for (const m of this.moves) {
      const since = t - m.after;
      if (since < -1e-6) continue;
      const held = m.charge ? HOLD.start + m.charge * (HOLD.full - HOLD.start) : 0;
      switch (m.do) {
        case 'stab':
        case 'cut': {
          if (m.over) break;
          const [x, y] = aim(f, foe, m, this.yaw);
          const d = FROM[m.from || 'right'];
          const long = 0.5;
          const cut = m.do === 'cut';
          const g = cut ? { kind: 'slash', ax: x - d[0] * long, ay: y - d[1] * long, bx: x + d[0] * long, by: y + d[1] * long } : { kind: 'tap', ax: x, ay: y };
          if (since < held) Object.assign(keys, { buttons: keys.buttons | BTN.HOLD, ax: g.ax, ay: g.ay });
          else {
            keys.gestures.push({ ...g, yaw: this.yaw });
            m.over = true;
          }
          break;
        }
        case 'shoot': {
          if (m.over) break;
          const [x, y] = aim(f, foe, m, this.yaw);
          keys.gestures.push({ kind: 'tap', ax: x, ay: y, yaw: this.yaw });
          m.over = true;
          break;
        }
        case 'saw': {
          if (since > m.lasts) break;
          const [x, y] = aim(f, foe, m, this.yaw);
          Object.assign(keys, { buttons: keys.buttons | BTN.HOLD, ax: x, ay: y });
          break;
        }
        case 'hold': {
          this.whole ??= f.blood;
          if (f.blood < this.whole) break; // whoever has been hit thinks of something else
          const [x, y] = aim(f, foe, m, this.yaw);
          Object.assign(keys, { buttons: keys.buttons | BTN.HOLD, ax: x - FROM[m.from][0] * 0.5, ay: y - FROM[m.from][1] * 0.5 });
          break;
        }
        case 'walk': {
          const [x, , z] = foe.middle(V);
          const d = Math.hypot(x - f.pelvis.x, z - f.pelvis.z);
          this.yaw = Math.atan2(x - f.pelvis.x, z - f.pelvis.z);
          keys.yaw = this.yaw;
          if (d > m.near) Object.assign(keys, { mx: ((x - f.pelvis.x) / d) * 0.6, mz: ((z - f.pelvis.z) / d) * 0.6 });
          break;
        }
        case 'butt':
          if (since < 0.05) keys.buttons |= BTN.GRAB;
          break;
        case 'kick':
          if (since < 0.3) Object.assign(keys, { buttons: keys.buttons | BTN.LEAP, mx: Math.sin(this.yaw), mz: Math.cos(this.yaw) });
          break;
        default: // block or parry
          Object.assign(keys, { buttons: keys.buttons | BTN.BLOCK, guard: m.guard ?? null });
      }
    }
    if (keys.gestures.length) this.n++;
    send(f, keys, this.n);
  }
}

/** Plays a scene from the beginning, always the same way. each({ i, sim, A, B, events }) comes after every step; true ends it. */
export function perform(scene, each) {
  const { gap } = scene;
  const sim = new Sim({ map: 'shop', arms: 'fists', mercy: scene.mercy || 0 });
  const A = sim.spawn({ pid: 1, p: [-gap / 2, 0, 0], yaw: Math.PI / 2, weapon: scene.arms[0] });
  const B = sim.spawn({ pid: 2, p: [gap / 2, 0, 0], yaw: scene.away ? Math.PI / 2 : -Math.PI / 2, weapon: scene.arms[1] });
  if (scene.blood) B.blood = scene.blood;
  let { answers = [] } = scene;
  if (answers.some((m) => m.do === 'parry')) {
    const { zero } = rehearse({ ...scene, answers: [], zero: null });
    answers = answers.map((m) => (m.do === 'parry' ? { ...m, after: (zero - SETTLE) * DT - m.before } : m));
  }
  const players = [new Player(A, B, scene.does, false), new Player(B, A, answers, scene.away)];
  for (let i = 0; i < 1200; i++) {
    for (const p of players) p.step((i - SETTLE) * DT);
    sim.step(DT);
    if (each({ i, sim, A, B, events: sim.events.splice(0) })) break;
  }
  return { sim, A, B };
}

const fits = (e, k, fields) => e.k === k && Object.entries(fields).every(([key, v]) => (Array.isArray(v) ? v.includes(e[key]) : e[key] === v));

/**
 * Plays it once without looking: which step is the contact, what comes of it, and is that what the scene is called?
 * Returns { zero: that step (-1 = never), hit: the event, events: [{ i, e }], wrong: ['...'] }.
 */
export function rehearse(scene) {
  const { k = 'hit', n = 1 } = scene.zero || {};
  const events = [];
  let zero = -1;
  let hit = null;
  let count = 0;
  let lastI = -1; // pellets that arrive together are one blow
  const end = perform(scene, ({ i, A, B, events: news }) => {
    for (const e of news) {
      if (e.k === 'injury') e.key = e.j ? INJURIES.find((o) => o.bit === e.j).key : 'artery';
      events.push({ i, e });
      if (zero < 0 && e.k === k && (e.k !== 'hit' || (e.by === A.id && e.f === B.id)) && i !== lastI) {
        lastI = i;
        if (++count === n) {
          zero = i;
          hit = e;
        }
      }
    }
    return zero >= 0 && i >= zero + AFTER;
  });
  const wrong = [];
  const { part, kind, also = [], not = [] } = scene.wants;
  if (hit?.k === 'die') hit = events.find(({ i, e }) => i === zero && e.k === 'hit')?.e || hit;
  if (zero < 0) wrong.push('it never lands');
  else {
    const where = hit.neck ? 11 : hit.part;
    if (part && !part.some((p) => SPOT[p] === where)) wrong.push(`it lands on the ${PLACES[where]}`);
    if (kind && hit.kind !== kind) wrong.push(`it is a ${hit.kind}`);
    for (const [ek, fields] of also) if (!events.some(({ e }) => fits(e, ek, fields))) wrong.push(`no ${fields.key || fields.how || ek}`);
    for (const [ek, fields] of not) if (events.some(({ i, e }) => i <= zero + AFTER && fits(e, ek, fields))) wrong.push(`${ek === 'hit' ? 'a hit' : ek} that should not be`);
  }
  return { zero, hit, events, wrong, a: end.A.id, b: end.B.id };
}

const SAID = { winded: 'winded', beat: 'beaten', spare: 'spared', disarm: 'disarmed', guard: 'guard broken', clash: 'the blades meet', counter: 'countered', down: 'falls' };

/** What came of it for whoever is hit, in a few words. */
export function outcome({ zero, events, b }) {
  const words = [];
  let last = ''; // a disc cutter says the same thing again and again
  let times = 1;
  for (const { i, e } of events) {
    if (e.f !== b && e.k !== 'clash') continue;
    const ms = Math.round((i - zero) * DT * 1000);
    if (ms < -20) {
      if (e.k === 'beat') words.push('beaten before');
      continue;
    }
    let s = SAID[e.k];
    if (e.k === 'hit') s = `${PLACES[e.neck ? 11 : e.part]} ${e.kind} ${e.dmg}${e.h ? ' heavy' : ''}`;
    else if (e.k === 'injury') s = (INJURIES.find((o) => o.bit === e.j)?.name || 'Open artery').toLowerCase();
    else if (e.k === 'sever') s = `${PLACES[e.part]} off`;
    else if (e.k === 'die') s = `dies (${e.how})`;
    else if (e.k === 'block') s = e.s ? 'blocked well' : 'blocked';
    else if (e.k === 'parry') s = e.s ? 'parried, spot on' : 'parried';
    else if (e.k === 'butt') s = 'skulls meet';
    if (!s) continue;
    if (s === last) {
      if (ms > 20) words[words.length - 1] = `${s} x${++times} until +${ms}`;
      continue;
    }
    [last, times] = [s, 1];
    words.push(`${s}${ms > 20 ? ` +${ms}` : ''}`);
  }
  return words;
}

export { DT, PART, WEAPON_LIST, wrapAngle };

// ------------------------------------------------------------------------------------------------
// The command line

const FILMS = { slow: { from: -100, to: 500, fps: 25, speed: 0.1 }, film: { from: -250, to: 900, fps: 60, speed: 1 } };

function readArgs(argv) {
  const o = { folder: null, names: null, side: ['side', 'close'], gore: 'real', look: null, quality: 'medium', scale: null, eye: null, size: null, at: null, from: null, to: null };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) rest.push(a);
    else if (['--slow', '--film', '--bare', '--check', '--list'].includes(a)) o[a.slice(2)] = true;
    else if (a.slice(2) in o) o[a.slice(2)] = argv[++i];
    else throw new Error(`${a}? See the top of tools/contact.mjs`);
  }
  [o.folder, o.names] = rest;
  if (typeof o.side === 'string') o.side = o.side.split(',');
  if (o.eye) o.eye = o.eye.split(',').map(Number);
  if (o.size) o.size = o.size.split('x').map(Number);
  // 0..200 = every step between.
  if (o.at) o.at = o.at.split(',').flatMap((s) => {
    const [a, b] = s.split('..').map(Number);
    if (b === undefined) return [a];
    const n = Math.round((b - a) / (DT * 1000));
    return Array.from({ length: n + 1 }, (_, i) => Math.round(a + i * DT * 1000));
  });
  const keys = (o.names || SCENES.map((s) => s.key).join()).split(',');
  o.scenes = keys.flatMap((k) => {
    const found = SCENES.filter((s) => s.key === k || (k.endsWith('*') && s.key.startsWith(k.slice(0, -1))));
    if (!found.length) throw new Error(`No scene is called ${k}: ${SCENES.map((s) => s.key).join(', ')}`);
    return found;
  });
  return o;
}

const line = (scene, r) => `${r.wrong.length ? 'NO ' : 'yes'} ${scene.key.padEnd(16)} ${outcome(r).slice(0, 8).join(', ')}${r.wrong.length ? `  << ${r.wrong.join('; ')}` : ''}`;

async function main() {
  const o = readArgs(process.argv.slice(2));
  if (o.list) return console.log(SCENES.map((s) => `${s.key.padEnd(16)} ${s.name}`).join('\n'));
  if (o.check || !o.folder) {
    if (!o.check) console.log('node tools/contact.mjs <folder> [names] [--slow] [--side front|side|close|back]: see the top of the file\n');
    for (const s of o.scenes) console.log(line(s, rehearse(s)));
    return;
  }

  const [{ createServer }, { readFile, mkdir, writeFile }, { createRequire }, path, { fileURLToPath }, { spawn }] = await Promise.all(
    ['node:http', 'node:fs/promises', 'node:module', 'node:path', 'node:url', 'node:child_process'].map((m) => import(m)),
  );
  const require = createRequire(import.meta.url);
  let playwright;
  try { playwright = require('playwright'); } catch { playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright'); }
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };
  const folder = path.resolve(o.folder);
  await mkdir(folder, { recursive: true });

  // Pictures of films arrive one by one and go straight on into ffmpeg.
  const films = new Map();
  const camera = (name, fps) => {
    const out = path.join(folder, name);
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    return { p, done: new Promise((r) => p.on('close', r)) };
  };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (req.method === 'POST') {
        const parts = [];
        for await (const b of req) parts.push(b);
        const name = path.basename(url.searchParams.get('film'));
        if (!films.has(name)) films.set(name, camera(name, +url.searchParams.get('fps')));
        films.get(name).p.stdin.write(Buffer.concat(parts));
        res.writeHead(204).end();
        return;
      }
      const file = path.join(root, decodeURIComponent(url.pathname));
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
    page.on('console', (m) => m.type() === 'error' && console.log('[error]', m.text()));
    page.on('pageerror', (e) => console.log('[page]', e.stack || e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/contact.html?quiet`);
    await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
    for (const scene of o.scenes) {
      const t = Date.now();
      const movies = Object.keys(FILMS).filter((k) => o[k]).flatMap((k) => o.side.map((view) => ({
        ...FILMS[k], view, size: o.size || [1280, 720], scale: o.scale ? +o.scale : null, name: `${scene.key}-${view}${k === 'slow' ? '-slow' : ''}.mp4`,
        ...(o.from ? { from: +o.from } : {}), ...(o.to ? { to: +o.to } : {}),
      })));
      const r = await page.evaluate(async ([key, opts]) => {
        let sending = Promise.resolve();
        const frame = async (m, c) => {
          const blob = await new Promise((done) => { c.toBlob(done, 'image/jpeg', 0.9); });
          await sending; // in order, one ahead
          sending = fetch(`/film?film=${m.name}&fps=${m.fps}`, { method: 'POST', body: blob });
        };
        const out = await window.film(window.sceneOf(key), { ...opts, frame });
        await sending;
        return { ...out, strips: out.strips.map((s) => ({ view: s.view, jpg: s.canvas.toDataURL('image/jpeg', 0.92).split(',')[1] })) };
      }, [scene.key, {
        views: o.bare ? [] : o.side, gore: o.gore, look: o.look, eye: o.eye, quality: o.quality, scale: o.scale ? +o.scale : null, movies,
        ...(o.at ? { moments: o.at } : {}), ...(o.size && !movies.length ? { size: o.size } : {}),
      }]);
      for (const s of r.strips) await writeFile(path.join(folder, `${scene.key}-${s.view}.jpg`), Buffer.from(s.jpg, 'base64'));
      for (const f of films.values()) f.p.stdin.end();
      await Promise.all([...films.values()].map((f) => f.done));
      films.clear();
      if (r.numbers) await writeFile(path.join(folder, `${scene.key}.json`), table(r.numbers));
      console.log(`${r.wrong.length ? 'NO ' : 'yes'} ${scene.key.padEnd(16)} ${((Date.now() - t) / 1000).toFixed(1)} s  ${r.says.slice(0, 6).join(', ')}${r.wrong.length ? `  << ${r.wrong.join('; ')}` : ''}`);
    }
    if (process.env.TIMES) console.log(await page.evaluate(() => window.spent));
  } finally {
    await browser.close();
    server.close();
    for (const f of films.values()) f.p.kill();
  }
}

/** One step to a line, so that people can read it too. */
const table = ({ columns, rows, ...rest }) => {
  const wide = columns.map((c, i) => Math.max(c.length + 2, ...rows.map((r) => String(r[i]).length)) + 1);
  const row = (r) => `[${r.map((v, i) => JSON.stringify(v).padStart(wide[i])).join(',')}]`;
  return `${JSON.stringify(rest, null, 2).slice(0, -2)},\n  "columns":\n   ${row(columns)},\n  "rows": [\n   ${rows.map(row).join(',\n   ')}\n  ]\n}\n`;
};

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('contact.mjs')) await main().catch((e) => { console.error(e.message); process.exitCode = 1; });
