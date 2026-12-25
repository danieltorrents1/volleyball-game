// What check.mjs plays through in JavaScript and in Luau. Written like everything in shared/, and translated like it.
import { PART_COUNT } from '../../shared/constants.js';
import { BODY, STEPS, bestKnown, bodySum, countsFor, craftOf, doesAt, again, knowing, meeting, standing, train, whyNotTrain } from '../../shared/grind.js';
import { KNIFE, THINGS, choose, due, fitLife, goalsOf, newLife, offerOf, perksOf, polish, settle, streetOf, worthOf } from '../../shared/life.js';
import { Match } from '../../shared/match.js';
import { DEEDS, earn, fitProfile, newProfile, RANKS, stepOf } from '../../shared/progress.js';

/** Bots against bots. Returns what happened as one long list of numbers, so that both sides can be compared. */
export function fight({ map, arms, mode, level, count, kit, seconds }) {
  const seats = [];
  for (let i = 0; i < count; i++) seats.push({ id: i + 1, team: mode === 'teams' ? i % 2 : -1, bot: level, kit: [1 + (i % 3), 1 + ((i + 1) % 3), 1, 1 + (i % 2)] });
  return watch(new Match({ mode, map, arms, kit, seats }), seconds);
}

/** One Life: somebody who has won so many nights against the street of that night, all of them trained. What they do to each other is noted. */
export function night({ wins, level, seconds }) {
  const { map, who } = streetOf(wins);
  const seats = [{ id: 1, bot: level, life: streetOf(wins + 9).who[0].life }];
  who.forEach((w, i) => seats.push({ id: 2 + i, bot: w.level, life: w.life }));
  const match = new Match({ mode: 'life', map, seats });
  const told = watch(match, seconds);
  for (const s of match.seats) {
    told.push(bodySum(s.life), standing(s.life, s.level), worthOf(s.life));
    for (const t of s.tally) {
      told.push(t.id, t.counts);
      for (const n of t.craft) told.push(n);
      for (const d of DEEDS) told.push(t.did[d.by] || 0);
    }
  }
  return told;
}

function watch(match, seconds) {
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

/** Many made-up nights in One Life: what somebody learns, spends, wins, looks after and loses. */
export function years({ nights }) {
  const told = [];
  let life = newLife();
  let n = 5;
  const next = (below) => {
    n = (n * 131 + 17) % 1009;
    return n % below;
  };
  for (let i = 0; i < nights; i++) {
    while (due(life) > 0) {
      const offer = offerOf(life);
      for (const c of offer) told.push(c);
      for (const c of offerOf(life, 1)) told.push(c);
      choose(life, offer[next(offer.length)]);
    }
    for (let k = 0; k < 3; k++) {
      const what = next(BODY.length);
      told.push(whyNotTrain(life, what).length, train(life, BODY[what].key) ? 1 : 0, polish(life, next(KNIFE + 2)) ? 1 : 0);
    }
    const { who } = streetOf(life.wins);
    const tally = [];
    who.forEach((w, k) => {
      const face = next(4);
      const t = meeting(2 + k, face, countsFor(life, w.life, w.level) * again(life, face));
      for (const d of DEEDS) if (next(3) > 0) t.did[d.by] = next(5);
      t.craft[life.weapon] = next(20);
      t.craft[next(13)] += next(6);
      tally.push(t);
      told.push(t.counts);
    });
    const how = ['won', 'won', 'won', 'spared', 'away', 'lost', 'won', 'spared'][next(8)];
    const over = i % 40 === 39 ? 'dead' : how;
    const [mine] = settle([{ id: 1, life, how: over, by: over === 'dead' || over === 'spared' ? 2 : -1, tally }, { id: 2, life: who[0].life, how: 'won', by: -1 }]);
    told.push(mine.earned.graft, mine.earned.counts, mine.got.length, mine.lost.length, mine.over === null ? 0 : 1);
    for (const l of mine.earned.lines) told.push(l.by.length, l.n, l.graft);
    for (const s of mine.earned.skill) told.push(s.w, s.from, s.to);
    if (i % 7 === 6) life = fitLife(life);
    told.push(life.graft, life.career, life.owned, life.upgrades, life.at, worthOf(life), standing(life));
    for (const list of [life.body, life.skill, life.care, life.met, life.kit]) for (const v of list) told.push(v);
    for (const g of goalsOf(life)) told.push(g.kind.length, g.what, g.step, g.nights);
    const best = bestKnown(life);
    if (best !== null) told.push(best.w, best.step, best.name.length);
    const now = knowing(life, life.weapon);
    told.push(now.step, now.points, now.at, now.next === null ? -1 : now.next, now.text.length);
    const perks = perksOf(life);
    for (const k of ['regen', 'run', 'step', 'blow', 'block', 'clear', 'bones', 'bleed', 'aid', 'hype', 'backup', 'tool', 'knife']) told.push(perks[k]);
    const craft = craftOf(perks, life.weapon, perks.tool);
    told.push(craft.blow, craft.guard, craft.recover, craft.raise, craft.climb, craft.grip);
  }
  for (let i = 0; i < BODY.length; i++) for (let k = 0; k <= STEPS; k++) for (const [before, by, after] of doesAt(i, k)) told.push(before.length, by, after.length);
  // An old life, from before there was anything to train.
  const old = fitLife({ v: 1, nights: 9, wins: 5, kills: 1, spared: 2, picks: 8, owned: 21, upgrades: 171, kit: [1, 0, 0, 0], weapon: 2 });
  told.push(old.graft, old.at, old.upgrades, old.owned, THINGS.length);
  for (const v of old.body) told.push(v);
  return told;
}
