// What check.mjs plays through in JavaScript and in Luau. Written like everything in shared/, and translated like it.
import { PART_COUNT } from '../../shared/constants.js';
import { Match } from '../../shared/match.js';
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
