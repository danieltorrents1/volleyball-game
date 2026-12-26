// Twenty seconds in the streets as one player's side of the game sees them: what the packets make of the bodies, whom one faces, when it is a fight, where one looks
// from, and where on the screen things are. Runs in JavaScript and, translated, in Luau (check.mjs): both have to say exactly the same.
import { Camera } from '../../client/camera.js';
import { onScreen } from '../../client/input/aim.js';
import { Lock } from '../../client/lock.js';
import { Timeline } from '../../client/net/timeline.js';
import { pilot } from '../../client/pilot.js';
import { Walk, jogs } from '../../client/street/walk.js';
import { BTN, clamp, wrapAngle } from '../../shared/constants.js';
import { packSnapshot, readSnapshot } from '../../shared/protocol.js';
import { Streets } from '../../shared/streets.js';
import { newStreet } from '../../shared/trade.js';

const SIZE = { w: 1280, h: 720 };
/** Where the player walks: from second t on towards x, z, with the stick so far out. Along Boarded Row, close by a house and round its corner. */
const WAY = [[0, 23, 17.4, 1], [3, 16.2, 17, 1], [5, 16.4, 25, 0.5], [7, 24, 22, 1], [9.5, 27, 22, 0.3], [15.5, 38, 18, 1]];

/** Somebody else out there with a blade: when they draw it, come nearer, put it away and leave. */
const OTHER = [[0, 0, 0, 0], [6, 0, 0, BTN.DRAW], [6.2, 0, 0, 0], [8, -0.5, 0, 0], [9.5, 0, 0, 0], [14, 0, 0, BTN.DRAW], [14.2, 1, 0, 0]];

const nowOf = (list, t) => list.findLast((o) => t >= o[0]);

export function stroll({ seconds }) {
  const town = new Streets({ crowd: 3 });
  const mine = town.join({ id: 1, save: newStreet(), face: 1, who: { name: 'One', color: 1, hat: 0, skin: 1 }, at: [26, 0.14, 18.6] });
  const other = town.join({ id: 2, save: newStreet(), face: 2, who: { name: 'Two', color: 2, hat: 1, skin: 2 }, at: [36, 0.14, 22] });
  const timeline = new Timeline();
  timeline.setRoom({ serial: 1, map: 'town', arms: 'all', fedsStart: null, settings: { mode: 'streets' }, players: [{ id: 1, name: 'One', color: 1, hat: 0, skin: 1, team: -1 }, { id: 2, name: 'Two', color: 2, hat: 1, skin: 2, team: -1 }] }, 1);
  const [camera, lock, walk] = [new Camera(), new Lock(), new Walk()];
  const told = [];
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
    told.push(fighting ? 1 : 0, found === null ? -1 : found.id, camera.yaw, camera.pitch, camera.fov, camera.arm, camera.side, camera.ghost, camera.flank, camera.puts, camera.tip, camera.spot.turn, camera.cuts, input.mx, input.mz, input.ax, input.ay);
    for (let k = 0; k < 3; k++) told.push(camera.p[k], camera.forward[k], me.pos[k], me.pos[6 + k]);
    for (const f of view.fighters) {
      const p = onScreen([f.pos[0], f.pos[1], f.pos[2]], camera, SIZE);
      told.push(f.pid, f.away ? 1 : 0, p === null ? -1 : p[0], p === null ? -1 : p[1]);
    }
  }
  return told;
}
