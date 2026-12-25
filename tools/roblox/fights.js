// What check.mjs plays through in JavaScript and in Luau. Written like everything in shared/, and translated like it.
import { Reader } from '../../shared/bytes.js';
import { PART_COUNT } from '../../shared/constants.js';
import { BONES, figure, newFigure } from '../../shared/figure.js';
import { Match } from '../../shared/match.js';
import { address, packInput, packSnapshot, readInput, readSnapshot } from '../../shared/protocol.js';
import { DEEDS, earn, fitProfile, newProfile, RANKS, stepOf } from '../../shared/progress.js';

/** Bots against bots. Returns what happened as one long list of numbers, so that both sides can be compared. */
export function fight({ map, arms, mode, level, count, kit, seconds }) {
  const seats = [];
  for (let i = 0; i < count; i++) seats.push({ id: i + 1, team: mode === 'teams' ? i % 2 : -1, bot: level, kit: [1 + (i % 3), 1 + ((i + 1) % 3), 1, 1 + (i % 2)] });
  const match = new Match({ mode, map, arms, kit, seats });
  const told = [];
  for (let t = 0; t < seconds * 60; t++) {
    match.step();
    for (const e of match.events) told.push(e.k.length, e.f ?? -1, e.by ?? -1, e.part ?? -1);
    if (t % 20 !== 0) continue;
    told.push(match.phase, match.clock, match.sim.items.length, match.sim.shots.length);
    for (const f of match.sim.fighters) {
      told.push(f.id, f.blood, f.stamina, f.off, f.w.dmg);
      for (let i = 0; i < PART_COUNT; i++) {
        const b = f.parts[i];
        told.push(b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw);
      }
    }
  }
  return told;
}

/** What would travel between server and players during such a fight: every byte of the packets, and what is read back from them. */
export function packets({ map, arms, level, count, seconds }) {
  const seats = [];
  for (let i = 0; i < count; i++) seats.push({ id: i + 1, team: -1, bot: level, kit: [1, 1, 1, 1] });
  const match = new Match({ mode: 'last', map, arms, kit: 'full', seats });
  const told = [];
  const spell = (bytes) => {
    const r = new Reader(bytes);
    while (r.left > 0) told.push(r.u8());
  };
  for (let t = 0; t < seconds * 60; t++) {
    match.step();
    if (t % 12 !== 0) continue;
    const { sim } = match;
    const all = packSnapshot(sim, { tick: t, round: match.round, phase: match.phase, clock: match.clock, birds: match.birds });
    const mine = address(all, { gesture: t % 256, time: (t * 7) % 65536, held: 11, body: sim.fighters.length ? sim.fighters[0].id : -1 });
    spell(mine);
    const s = readSnapshot(mine);
    told.push(s.tick, s.t, s.clock, s.body, s.items.length, s.shots.length);
    for (const f of s.fighters) {
      told.push(f.id, f.flags, f.also, f.blood, f.stamina, f.yaw, f.hype, f.slide);
      for (let i = 0; i < 3; i++) told.push(f.root[i]);
      for (let i = 0; i < PART_COUNT * 4; i++) told.push(f.rot[i]);
    }
    const { input } = match.seats[0];
    const sent = packInput({
      time: t * 16, seen: t, mx: input.mx, mz: input.mz, buttons: input.buttons, target: input.target, yaw: input.yaw, ax: input.ax, ay: input.ay, guard: input.guard,
      gestures: [{ n: 1 + (t % 255), kind: 'slash', ax: 0.4, ay: 0.3, bx: -0.5, by: 0.1, yaw: input.yaw }, { n: 2 + (t % 254), kind: 'tap', ax: 0.1, ay: -0.2, yaw: 1 }],
    });
    spell(sent);
    const got = readInput(sent);
    told.push(got.seen, got.mx, got.mz, got.target, got.yaw, got.guard === null ? 9 : got.guard, got.gestures.length, got.gestures[0].bx, got.gestures[1].yaw);
  }
  return told;
}

/** How everybody in a fight stands, down to the fingers: what the page draws, and what Roblox has to. */
export function poses({ map, arms, count, seconds }) {
  const seats = [];
  for (let i = 0; i < count; i++) seats.push({ id: i + 1, team: -1, bot: 3, kit: [1, 1, 1, 1] });
  const match = new Match({ mode: 'last', map, arms, kit: 'none', seats });
  const states = seats.map(() => newFigure());
  const out = new Float64Array(BONES * 12);
  const told = [];
  for (let t = 0; t < seconds * 60; t++) {
    match.step();
    match.sim.fighters.forEach((f, n) => {
      const pos = [];
      const rot = [];
      for (let i = 0; i < PART_COUNT; i++) {
        const b = f.parts[i];
        pos.push(b.x, b.y, b.z);
        rot.push(b.qx, b.qy, b.qz, b.qw);
      }
      const phase = f.act ? f.act.phase : '';
      const seen = {
        id: f.id, pos, rot, off: f.off, blood: f.blood, stamina: f.stamina, w: f.w.id, wp: f.wp, wq: f.wq, slide: f.slide, hand: f.hand, alive: f.alive, down: f.limp > 0, stun: f.stun > 0,
        guard: f.guard, strike: phase === 'strike', windup: phase === 'windup', butt: false, kick: f.kicking, aiding: f.job !== null, gush: f.inj.gush, look: f.look,
      };
      figure(seen, out, states[n], 1 / 60, match.sim.ground);
      if (t % 20 !== 0) return;
      for (let i = 0; i < BONES * 12; i++) told.push(out[i]);
      for (let i = 0; i < 10; i++) told.push(states[n].face[i]);
    });
  }
  return told;
}

/** Many made-up matches over many days, and what a player earns with them. */
export function career({ matches }) {
  const told = [];
  let profile = newProfile();
  let n = 7;
  const next = (below) => {
    n = (n * 131 + 17) % 1009;
    return n % below;
  };
  for (let i = 0; i < matches; i++) {
    const stats = { limbs: next(5), kicks: next(3), aids: next(4), arms: { sword: next(3), bat: next(2), knife: next(2) } };
    for (const d of DEEDS) stats[d.by] = next(9);
    const got = earn(profile, { stats, won: next(3) === 0, day: 20000 + Math.floor(i / 4), against: next(5) - 1 });
    told.push(got.rep, got.deeds.length, profile.rep, profile.wins, stepOf(RANKS, profile.rep).index);
    for (const t of got.tasks) told.push(t.n, t.need, t.done ? 1 : 0, t.fresh ? 1 : 0, t.text.length);
    if (i % 7 === 6) profile = fitProfile(profile);
  }
  return told;
}
