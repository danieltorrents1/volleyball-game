// Turns a running Sim straight into the `view` the renderer draws, for the dev tools. The game itself
// goes through snapshots and interpolation instead.
import { PART_COUNT, PHASE } from '../shared/constants.js';
import { GEAR, SLOTS } from '../shared/gear.js';
import { BOTTLE, REGION_COUNT } from '../shared/injury.js';

export function simView(sim, { me = 0, map = sim.map.key } = {}) {
  return {
    t: sim.t, time: sim.time, dt: 1 / 60, slow: sim.slow, map, phase: PHASE.FIGHT, arms: sim.arms, fogStart: sim.fogStart, ground: sim.ground,
    me: sim.fighters[me]?.id ?? -1,
    fighters: sim.fighters.map((f, i) => {
      const pos = new Float32Array(33);
      const rot = new Float32Array(44);
      for (let k = 0; k < PART_COUNT; k++) {
        const b = f.parts[k];
        pos.set([b.x, b.y, b.z], k * 3);
        rot.set([b.qx, b.qy, b.qz, b.qw], k * 4);
      }
      const { act } = f;
      return {
        id: f.id, pid: f.pid, name: `P${i + 1}`, color: i, hat: i, skin: i % 6, team: f.team, me: i === me, pos, rot, off: f.off, hurt: f.hurt,
        blood: f.blood, puff: f.puff, w: f.w.id, wp: [...f.wp], wq: [...f.wq], slide: f.slide, hand: f.hand, ammo: f.weapon?.ammo || 0, fuel: 1,
        alive: f.alive, down: f.limp > 0, stun: f.stun > 0, frozen: f.frozen, protect: f.protect > 0, guard: f.guard, charge: f.charge,
        strike: act?.phase === 'strike', heavy: !!act?.heavy, dash: f.dash > 0, running: act?.kind === 'saw' && act.phase === 'strike',
        vel: [...f.vel], yaw: f.yaw, look: [...f.look], dead: f.dead, air: !f.grounded, windup: act?.phase === 'windup' || act?.kind === 'cock',
        stepping: !!f.step, duck: f.duck > 0, butt: act?.kind === 'butt', kick: f.kicking, low: f.aimsLow, slack: f.cond.slack, riposte: f.riposte > 0,
        aiding: !!f.job, aid: f.aid, nerve: f.nerve / BOTTLE.lasts, bottle: f.bottle, wounds: f.inj.wounds, mended: f.inj.mended, gush: f.inj.gush,
        doll: Array.from({ length: REGION_COUNT }, (_, r) => f.inj.state(r, f.off, f.hurt)), kit: [...f.kit], worn: f.kit.map((n, k) => n > 0 && f.life[k] < GEAR[SLOTS[k]][n].life * 0.5),
      };
    }),
    items: sim.items.map((it) => ({ id: it.id, w: it.w.id, p: [it.body.x, it.body.y, it.body.z], q: [it.body.qx, it.body.qy, it.body.qz, it.body.qw], flying: it.flying, stuck: !!it.stuck || !!it.host, fuse: it.fuse, near: false })),
    shots: sim.shots.map((s) => ({ id: s.id, w: s.w.id, p: [...s.p], d: [...s.d], v: s.v, age: s.age })),
    birds: [], pads: [], tea: [],
  };
}
