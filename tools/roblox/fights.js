// What check.mjs plays through in JavaScript and in Luau. Written like everything in shared/, and translated like it.
import { Reader } from '../../shared/bytes.js';
import { PART_COUNT } from '../../shared/constants.js';
import { BONES, figure, newFigure } from '../../shared/figure.js';
import { BODY, STEPS, bestKnown, bodySum, countsFor, craftOf, doesAt, again, knowing, meeting, standing, train, whyNotTrain } from '../../shared/grind.js';
import { KNIFE, THINGS, choose, due, fitLife, goalsOf, newLife, offerOf, perksOf, polish, settle, streetOf, worthOf } from '../../shared/life.js';
import { Match } from '../../shared/match.js';
import { address, packInput, packSnapshot, readInput, readSnapshot } from '../../shared/protocol.js';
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
