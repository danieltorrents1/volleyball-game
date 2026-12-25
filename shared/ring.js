// What belongs to the Cage and not to its rules: every number, every word, the two gates, and what Pat does in the corners. The rules are in cage.js.
import { box } from './box.js';
import { clamp } from './constants.js';
import { STAMINA } from './fighter.js';
import { NO_KIT } from './gear.js';
import { CAGE } from './town.js';

/** The kinds of a bout: weapons and armour in Pat's bucket; with what one carries, until one is down; and as on the road. */
export const HANDS = 0;
export const STRAIGHT = 1;
export const KEEPS = 2;

/** Every number of the Cage, in seconds, metres and Ps. */
export const RING = {
  near: 6, ask: 15, thinks: 1.5, // calling out: from how near, how long to answer, and how long a bot thinks about it
  noes: 2, quiet: 300, // after so many times no one leaves somebody alone for so long
  walk: 60, grace: 10, most: 6, round: 4.2, // to get here, and to come back to the fence; so many fights may wait; here is no further than this from the fence
  count: 3, fight: 120, over: 4,
  alone: 6, asked: 2, stays: 10, waits: 60, // at the gate: until a regular climbs in, the same for one called by name, after a win, and how long one waits for somebody who wants it for keeps
  home: 12, // so long a regular has to get back to the fence
  down: 1.6, blood: 35, // so long the loser lies there, and gets up with so much
  again: 600, shares: [1, 0.6, 0], // what the first, second and third bout of the same two in so many seconds is worth
  below: 300, always: 1340, fades: 600, // a win counts against whoever is not further below than this, or at least that good; a row gets shorter by one after so long without a bout
  crowd: [3, 12], known: [800, 1500], more: 5, head: 5, fan: 6, fans: 8, least: 15, top: 120, loser: 1 / 3, // the purse, see crowdFor and purseOf
  idle: 40, sees: 40, // with nothing on for so long and somebody so near, two of the regulars show how it is done
  far: 400, close: 250, // a bot does not fight somebody whose word is so far below theirs, and for keeps only somebody who is about as good
  book: 60, // so many people Pat has in her book
};

/** Who holds the Cage when the town is new, and when somebody has not been seen here for too long: number in REGULARS, and wins in a row. */
export const FIRST = { n: 5, run: 3 };

/** Everything the Cage can say: `k` of what somebody is told, and how it goes in English. {kind} is one of KINDS. */
export const KINDS = ['hands only', 'a straight fight', 'for keeps'];
export const SAYS = {
  // why something did not work
  cageWhat: 'Pat did not get that.',
  cageNobody: 'There is nobody to call out.',
  cageFar: 'Too far away. Say it to their face.',
  cageHot: 'Not in the middle of another fight.',
  cageAlready: 'You have a fight already.',
  cageWait: 'Wait for the answer first.',
  cageTaken: '{who} has a fight already.',
  cageFresh: '{who} has only just arrived in town. Give them a minute.',
  cageAlone: '{who} wants to be left alone.',
  cageQuiet: '{who} has said no twice. Leave it for now.',
  cageFull: 'Six fights are waiting. Let Pat catch up.',
  cageNone: 'Nobody has asked you anything.',
  cageGate: 'Step up at the gate of the Cage.',
  cageKeeps: 'For keeps is for keeps. There is no way out.',
  cageRegular: 'The regulars do not fight for keeps.',
  cageSteps: '{who} fights whoever steps up at the gate.',
  cageAway: '{who} is not at the fence just now.',
  cageHeard: '{who}: "Come back when I have heard of you."',
  // for one person
  cageAsked: 'You have called out {who}: {kind}.',
  cageNo: '{who} said no.',
  cageBusy: '{who} has work to do.',
  cageNever: '{who} has never heard of you.',
  cageNotKeeps: '{who} would fight you, but not for keeps.',
  cageEnough: '{who} has had enough of you for today.',
  cageBack: 'You have taken it back.',
  cageOff: 'The fight with {who} is off.',
  cageHere: '{who} never came. Pat finds you somebody else.',
  cageUp: 'You have stepped up: {kind}. Stay near the gate.',
  cageDown: 'You are off the list.',
  cageNobodyKeeps: 'Nobody wants to fight for keeps tonight.',
  cageOut: 'Pat waves you out. The gates are shut.',
  cageWon: 'You beat {who}. {ps} Ps from the gate.',
  cageWonNothing: 'You beat {who}. Nobody pays to see that again.',
  cageLost: '{who} beat you. {ps} Ps for turning up.',
  cageLostNothing: '{who} beat you. Nothing for that.',
  cageDraw: 'Nobody won. Nobody gets anything.',
  cageStay: 'Winner stays on. Walk away if you have had enough.',
  cageRow: 'That is {n} in a row.',
  // what the whole town hears
  cageOn: '{who} and {by} settle it at the Cage: {kind}.',
  cageLate: '{who} bottled it. {by} was there.',
  cageNeither: '{who} and {by} both bottled it.',
  cageBeat: '{who} beat {by} at the Cage.',
  cageHolds: '{who} holds the Cage.',
  cageFree: '{who} has not been seen at the Cage for too long. {by} holds it now.',
};

export const MIDDLE = [(CAGE.x0 + CAGE.x1) / 2, 1.2, (CAGE.z0 + CAGE.z1) / 2];
export const YAWS = [Math.PI / 2, -Math.PI / 2]; // from their corners they look at each other
/** Outside the two gates, and which way is out: [x, z, away from the fence]. */
export const DOORS = [[CAGE.x1 - CAGE.gap / 2, CAGE.z0 - 1.5, -1], [CAGE.x0 + CAGE.gap / 2, CAGE.z1 + 1.5, 1]];

/**
 * Where those who live here stand when they have come to watch: the ends of the steps. The middle is no good for them, for the corner of WAYS that is nearest to
 * it lies inside the Cage.
 */
export const SEATS = [[CAGE.steps.x0 + 0.5, CAGE.steps.z1 - 1.8], [CAGE.steps.x0 + 0.4, CAGE.steps.z0 - 0.8], [CAGE.steps.x0 + 1.4, CAGE.steps.z1 - 0.8]];

/** No further than m from the fence, or inside. */
export const within = (x, z, m) => x > CAGE.x0 - m && x < CAGE.x1 + m && z > CAGE.z0 - m && z < CAGE.z1 + m;
/** Would a gate that shuts hit whoever stands there? */
const inTheGate = (x, z) => (x > CAGE.x1 - CAGE.gap - 0.4 && x < CAGE.x1 + 0.4 && Math.abs(z - CAGE.z0) < 0.7) || (x > CAGE.x0 - 0.4 && x < CAGE.x0 + CAGE.gap + 0.4 && Math.abs(z - CAGE.z1) < 0.7);

// ------------------------------------------------------------------------------------------------
// The gates

const GATES = [
  box('fence', CAGE.x1 - CAGE.gap, CAGE.x1, 0, CAGE.high, CAGE.z0 - 0.05, CAGE.z0 + 0.05),
  box('fence', CAGE.x0, CAGE.x0 + CAGE.gap, 0, CAGE.high, CAGE.z1 - 0.05, CAGE.z1 + 0.05),
];
const BELOW = 40; // an open gate is so far under the street that nobody ever meets it

/** Hangs both gates into the ground of a simulation, open. They only ever go up and down, so its grid, which asks for x and z alone, stays as it is. */
export function hangGates(ground) {
  const gates = GATES.map((src) => {
    const x = src.c[0];
    const z = src.c[2];
    const b = { src, no: ground.boxes.length, tag: src.tag, m: null, c: [...src.c], h: src.h, q: [...src.q], ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], r: Math.hypot(src.h[0], src.h[1], src.h[2]) };
    ground.boxes.push(b);
    for (let i = -4; i <= 4; i++) {
      for (let k = -4; k <= 4; k++) {
        const list = ground.near(x + i, z + k, 0);
        if (!list.includes(b)) list.push(b);
      }
    }
    return b;
  });
  swing(gates, false);
  return gates;
}

export function swing(gates, shut) {
  for (const b of gates) b.c[1] = b.src.c[1] - (shut ? 0 : BELOW);
}

/** Moves somebody over the ground as they are: whatever they are doing, they go on doing it over there. */
function carry(f, x, z) {
  const { pelvis: p } = f;
  f.shift(x - p.x, f.grounded ? -f.ground.y : 0, z - p.z);
}

/** Everybody but the two (body ids) is waved out of the gate that is nearer, side by side. shuts: and out of the way of the gates. Returns whose bodies that were. */
export function clearOut(sim, a, b, shuts) {
  const out = [];
  for (const f of sim.fighters) {
    const { x, y, z } = f.pelvis;
    if (f.id === a || f.id === b || !f.alive || y < -5 || !(within(x, z, -0.1) || (shuts && inTheGate(x, z)))) continue;
    const [dx, dz, way] = DOORS[z < MIDDLE[2] ? 0 : 1];
    carry(f, dx + ((out.length % 3) - 1) * 0.8, dz + way * 0.8 * Math.floor(out.length / 3));
    out.push(f);
  }
  return out;
}

/** The two have to stay in. Whoever has got onto the fence or through it stands inside again, and has gained nothing by it. */
export function keepIn(f) {
  const { x, z } = f.pelvis;
  if (f.alive && (!within(x, z, -0.1) || (f.grounded && f.ground.y > 0.6))) carry(f, clamp(x, CAGE.x0 + 0.7, CAGE.x1 - 0.7), clamp(z, CAGE.z0 + 0.7, CAGE.z1 - 0.7));
}

/**
 * Weapons on the ground go into Pat's bucket. theirs: the ids of two bodies whose bout is on: what they have dropped inside stays there, what has gone over the
 * fence is gone, and what somebody throws in to help them never arrives. null: whatever lies in there.
 */
export function sweep(sim, theirs) {
  for (const it of [...sim.items]) {
    const inside = within(it.body.x, it.body.z, 0);
    if (theirs === null ? !inside : it.flying || inside === theirs.includes(it.fist ? it.fist.f.id : it.owner)) continue;
    sim.unclutch(it);
    sim.discard(it);
  }
}

// ------------------------------------------------------------------------------------------------
// The purse: from the gate, never from the two

/** How many come from round about to see it: more for two who are known (word: how well, for both of them together), and to see a row of wins go on or end. */
export function crowdFor(word, row) {
  const [from, to] = RING.known;
  const [few, many] = RING.crowd;
  return Math.round(few + (many - few) * clamp((word - from) / (to - from), 0, 1)) + Math.min(RING.more, row);
}

/** What the gate brings. fans: how many of the town stand and watch; share: what is left of it because the two keep meeting. */
export const purseOf = (crowd, fans, share) => Math.round(clamp(crowd * RING.head + Math.min(RING.fans, fans) * RING.fan, RING.least, RING.top) * share);

// ------------------------------------------------------------------------------------------------
// What somebody brings along, and gets back if it was not for keeps

export function keep(f) {
  const { inj, carried } = f;
  const loose = [];
  f.parts.forEach((b, i) => {
    if (f.isOff(i)) loose.push({ i, p: [b.x, b.y, b.z], q: [b.qx, b.qy, b.qz, b.qw] });
  });
  return {
    blood: f.blood, stamina: f.stamina, bleed: f.bleed, hype: f.hype, foe: f.foe, backup: f.perks.backup,
    hurt: [...f.hurt], harm: inj.harm.map((h) => [...h]), wounds: inj.wounds, mended: inj.mended, gush: inj.gush,
    kit: [...f.kit], life: [...f.life], lost: [...f.lost], loose,
    own: carried === null ? null : { key: carried.w.key, ammo: carried.ammo, fuel: carried.fuel, care: carried.care },
  };
}

// In one piece again, and with nothing left of whatever they were doing. A weapon that is still in a lost fist stays on the ground.
function whole(sim, f) {
  for (const it of [...sim.items]) if (it.fist && it.fist.f === f) sim.unclutch(it);
  while (f.lost.length > 0) f.regrow();
  f.inj.heal();
  f.hurt.fill(0);
  f.numb.fill(0);
  f.bleed = 0;
  f.foe = null;
  f.act = null;
  f.next = null;
  f.step = null;
  f.job = null;
  f.guard = 0;
  f.charge = 0;
  f.duck = 0;
  f.aid = 0;
  f.stun = 0;
  f.flinch = 0;
  f.hyped = 0;
  f.protect = 0;
}

/** Into the corner: fit, rested, armour whole, and with what this kind of bout allows in their hands. */
export function fit(sim, f, kind, corner) {
  const { carried } = f;
  whole(sim, f);
  if (!f.controlled) stand(f, 0);
  f.blood = 100;
  f.stamina = STAMINA.max;
  f.hype = 0;
  f.team = -1; // friends may want to know as well
  if (kind === HANDS) f.perks.backup = 0;
  f.dress(kind === HANDS ? NO_KIT : f.kit);
  f.away = false;
  if (kind === HANDS || carried === null) f.arm('fists');
  else f.arm(carried.w.key, null, null, carried.care);
  f.refresh();
  f.place(CAGE.corners[corner], YAWS[corner]);
  f.frozen = true;
}

/** Everything as it was before the first blow, only that they stand where they stand now. */
export function restore(sim, f, was, team) {
  whole(sim, f);
  if (!f.alive || f.floor > 0) raise(f, 0.3);
  f.blood = was.blood;
  f.stamina = was.stamina;
  f.hype = was.hype;
  f.team = team;
  f.perks.backup = was.backup;
  f.dress(was.kit);
  f.life = [...was.life];
  // Whatever Pat had sewn on for the evening comes off again, and lies where it lay.
  for (const i of was.lost) f.sever(i);
  for (const { i, p, q } of was.loose) {
    const b = f.parts[i].setPose(p, q);
    b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
    b.asleep = true;
  }
  const { inj } = f;
  inj.wounds = was.wounds;
  inj.mended = was.mended;
  inj.gush = was.gush;
  was.harm.forEach((h, k) => h.forEach((v, r) => {
    inj.harm[k][r] = v;
  }));
  was.hurt.forEach((v, i) => {
    f.hurt[i] = v;
  });
  f.bleed = was.bleed;
  f.foe = was.foe;
  // Their own weapon is in the coat again. If it is in the hand this moment, it goes there by itself.
  const { own } = was;
  const held = own !== null && f.weapon !== null && f.weapon.w.key === own.key;
  f.away = own !== null && !held;
  if (own === null) f.arm('fists');
  else f.arm(own.key, own.ammo, own.fuel, own.care);
  f.away = false;
  f.refresh();
  f.tuck();
}

/** With the first aid box: nobody bleeds to death after the whistle. */
export function patch(f) {
  f.bleed = 0;
  for (let i = 0; i < 8 && f.inj.gush !== 0; i++) f.inj.bind(f.inj.next(0));
}

// On their feet again after `t` seconds.
function stand(f, t) {
  f.alive = true;
  f.dead = 0;
  f.spared = false;
  f.floor = 0;
  f.mercy = -1;
  f.begs = 0;
  f.rise = 0;
  f.limp = Math.max(t, 1e-6);
  for (const b of f.parts) {
    b.wake();
    if (!f.isOff(b.part)) b.ghost = false;
  }
}

/** Nobody dies in here for sport: up again after `t` seconds, however they went down. */
export function raise(f, t) {
  f.blood = Math.max(f.blood, RING.blood);
  stand(f, t);
}

/** Has anybody laid a hand on them since they were put into their corner? */
export const struck = (f) => f.blood < 100 || f.hurt.some((v) => v > 0);
