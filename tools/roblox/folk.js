// The people of Camlock whom nobody plays, for check.mjs: do they stand and walk alike in both languages? Written like everything in shared/, and translated like it.
import { KEEPERS, PASSERS, REFEREE, moves, newFolk, poses } from '../../shared/crowd.js';
import { foxPose, lives, newFox, routeTo } from '../../shared/fox.js';
import { MAPS, Ground } from '../../shared/maps.js';
import { gathers, hears, newShow, referees, thrills, watches } from '../../shared/onlookers.js';

const DT = 1 / 30;

/** An evening in short: people go their ways, a bout is called out and fought, somebody walks through the middle of them with a blade out, and they go home. */
export function folk({ seconds }) {
  const ground = new Ground(MAPS.town);
  const floor = (x, z) => {
    const hit = ground.floor(x, z, 2.2);
    return hit === null ? 0 : hit.y;
  };
  const free = (x, z) => ground.clear([x, 1.1, z], [x + 0.2, 0.8, z]);
  const all = PASSERS.map((who, n) => newFolk(who, n, 900 + n));
  KEEPERS.forEach((who, i) => all.push(newFolk(who, -1, 940 + i)));
  all.push(newFolk(REFEREE, -1, 939));
  const show = newShow();
  const sight = { watch: false, act: '', x: 0, z: 0, h: 0, yaw: 0 };
  const loud = { id: 1, x: -8, z: -18, h: 1.6, vx: 0, vz: 0, armed: false, name: true };
  const others = [loud];
  const out = new Float64Array(49 * 12);
  const told = [];
  const steps = Math.round(seconds / DT);
  for (let k = 0; k < steps; k++) {
    const u = k / steps;
    const clock = 40 + k * DT;
    const phase = u < 0.04 ? '' : u < 0.45 ? 'called' : u < 0.5 ? 'count' : u < 0.66 ? 'fight' : u < 0.72 ? 'over' : '';
    const on = phase === '' || phase === 'called' ? null : { phase, crowd: 9, won: phase === 'over' ? 1 : -1 };
    hears(show, { on, list: phase === 'called' ? [0] : [] }, clock);
    gathers(show, all, clock);
    if (k % 97 === 0) thrills(show, ['ohh', 'cheer', 'nasty'][(k / 97) % 3], clock);
    // Down the market with empty hands, and back with something in them.
    loud.armed = u > 0.3 && u < 0.45;
    loud.vx = u < 0.3 ? -1.5 : loud.armed ? 2.5 : 0;
    loud.x += loud.vx * DT;
    for (const o of all) {
      const sees = o.who === REFEREE ? referees(show, clock, sight) : o.goal !== null && !o.goal.home ? watches(show, o, clock, sight) : null;
      moves(o, DT, clock, others, sees, floor, free);
      if ((k + o.id * 7) % 240 !== 0) continue;
      poses(o, out, k % 2 === 0);
      for (let i = 0; i < 49 * 12; i++) told.push(out[i]);
    }
  }
  // And the fox: along the High Street behind somebody, a fight, and the moment when it has to choose.
  const line = (x, z, tx, tz) => ground.clear([x, 0.5, z], [tx, 0.5, tz]);
  const under = (x, z, y) => {
    const hit = ground.floor(x, z, y);
    return hit === null ? 0 : hit.y;
  };
  const near = (x, z) => ground.clear([x, 0.55, z], [x + 0.12, 0.3, z]);
  const fox = newFox();
  const one = { id: 1, x: 0, y: 0, z: 34, h: 1.6, vx: 0, vz: -3, armed: false, down: false, name: false };
  const two = { id: 2, x: 0, y: 0, z: 9, h: 1.6, vx: 0, vz: 0, armed: false, down: false, name: false };
  const both = [one, two];
  const bones = new Float64Array(14 * 12);
  for (let k = 0; k < 1500; k++) {
    const u = k * DT;
    if (one.z > 12) one.z += one.vz * DT;
    else one.vz = 0;
    one.armed = u > 9 && u < 16;
    two.armed = one.armed;
    one.down = u >= 16;
    lives(fox, DT, 100 + u, one.down ? 2 : 1, both, under, near, line);
    if (k % 25 !== 0) continue;
    foxPose(fox, bones, 100 + u, under);
    for (let i = 0; i < 14 * 12; i++) told.push(bones[i]);
  }
  const route = routeTo(-40, 18, 30, 24);
  for (const p of route) told.push(p[0], p[1]);
  return told;
}
