// Every weapon in the game. Nothing here is random: spread, recoil and damage are fixed numbers.
//
// Weapon-local axes: the origin is the main hand's grip, +z runs to the tip or muzzle, +y is the
// top (the back of a blade, the sights of a gun) and -y is the cutting edge.
//
// Common fields
//   key, name      identity
//   kind           'fists' | 'blade' | 'blunt' | 'gun' | 'saw'
//   style          one or two sentences for players: how to fight with it, and what it costs
//   butt, tip      z extent of the whole object (butt is negative)
//   mass           kg, felt when swinging it
//   grip           z where the main hand holds it (0 if left out)
//   grip2          z where the second hand holds it, or null for one-handed weapons
//   slide          [z, z] for a haft that runs through the hands: where the main hand is when a swing begins and when it has
//                  gone through. An axe is lifted close to its head, and falls with both hands at the bottom
//   feed           [z, z] the same for the second hand in a stab: a spear is pushed through the front hand
//   reach          [from, to] how far apart two people can stand for a quick cut to land (measured, and tested)
//   guard          how fast blocking with it drains stamina (lower is better)
//   throw          {dmg, speed, spin, stick}   spin 0 = flies point first
//
// Melee fields
//   edge           [z0, z1] the part of the weapon that hurts, w = half thickness of the hit area
//   dmg, stab      damage of a clean quick slash and of a stab
//   heavy          multiplier at full wind-up
//   windup, strike, recover   seconds for each phase of a quick attack
//   knock          speed (m/s) given to the victim
//   lunge          how far (m) the attacker steps in by themselves to reach the target
//   cut            cutting energy: how much body it can pass through (see PARTS[].soak)
//   hew            how well its cuts take things off, 1 = as well as a sword
//   swat           a swipe with it only bruises; the point still goes in
//   stamina        stamina (out of 100) used by a quick attack; by a saw every second that it runs
//   fuel, slow     a saw: seconds it runs, and how much of their pace whoever carries it keeps while it does
//
// Gun fields
//   ammo, cool     rounds carried, seconds between shots
//   dmg, speed, life   per bullet damage, muzzle speed (m/s), seconds before it fades
//   fan            fixed pellet pattern: [right, up] angles in radians around the aim
//   climb          [[right, up], ...] fixed, learnable recoil pattern per shot in a burst
//   recoil         speed (m/s) pushed back into the shooter
//   raise          seconds until a gun that hangs down is levelled at somebody
//   sure           seconds between the click and the shot. The line no longer changes: time enough to step out of it
//   sweep          how fast (m/s, where they stand) the rest of a burst can follow somebody
//   muzzle         [z, y] of the barrel end

const ring = (n, a, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const t = turn + (i / n) * Math.PI * 2;
    return [Math.cos(t) * a, Math.sin(t) * a];
  });

export const WEAPON_LIST = [
  {
    key: 'fists', name: 'Bare Hands', kind: 'fists', sharp: false,
    style: 'Quickest of all, and light on your feet. Nothing to lose, nothing to hide behind either.',
    butt: 0, tip: 0.1, mass: 0, grip2: null, reach: [0.6, 1.35], guard: 1.9,
    edge: [0, 0.06], w: 0.1, dmg: 13, stab: 12, heavy: 3.4, windup: 0.12, strike: 0.15, recover: 0.18,
    knock: 2.6, lunge: 0.5, cut: 1, stamina: 9, throw: null,
  },
  {
    key: 'knife', name: 'Kitchen Knife', kind: 'blade', sharp: true,
    style: 'Quick in, quick out. Get inside their reach, cut twice, be gone. From further away you are a spectator.',
    butt: -0.12, tip: 0.34, mass: 0.35, grip2: null, reach: [0.6, 1.65], guard: 1.4,
    edge: [0.04, 0.34], w: 0.045, dmg: 20, stab: 25, hew: 0.6, heavy: 3.6, windup: 0.26, strike: 0.18, recover: 0.19,
    knock: 1.2, lunge: 0.6, cut: 1, stamina: 10, throw: { dmg: 54, speed: 19, spin: 18, stick: true },
  },
  {
    key: 'sword', name: 'Samurai Sword', kind: 'blade', sharp: true,
    style: 'Slow, long and final. One clean cut can end it, and one miss leaves you wide open.',
    butt: -0.2, tip: 0.96, mass: 1.1, grip: 0.02, grip2: -0.127, reach: [0.8, 2.05], guard: 1,
    edge: [0.12, 0.96], w: 0.045, dmg: 31, stab: 27, heavy: 3.8, windup: 0.42, strike: 0.25, recover: 0.38,
    knock: 2, lunge: 0.4, cut: 1.25, stamina: 21, throw: { dmg: 60, speed: 16, spin: 13, stick: true },
  },
  {
    key: 'axe', name: 'Fire Axe', kind: 'blade', sharp: true,
    style: 'One enormous swing that nothing much stops. Everybody sees it coming, you included.',
    butt: -0.42, tip: 0.86, mass: 2.4, grip: 0.1, grip2: -0.3, slide: [0.24, -0.18], reach: [1.15, 2.2], guard: 1.1,
    edge: [0.58, 0.86], w: 0.12, dmg: 38, stab: 16, hew: 1.05, heavy: 3, windup: 0.56, strike: 0.29, recover: 0.5,
    knock: 3.8, lunge: 0.35, cut: 1.6, stamina: 30, throw: { dmg: 78, speed: 14, spin: 11, stick: true },
  },
  {
    key: 'pike', name: 'Park Railing', kind: 'blade', sharp: true,
    style: 'Keeps them at the end of a long pole. Let them past the point and it is only a pole.',
    butt: -0.72, tip: 1.55, mass: 1.7, grip: -0.15, grip2: 0.42, feed: [0.42, 0.02], reach: [1.5, 2.6], guard: 1.1,
    edge: [1.14, 1.55], w: 0.06, dmg: 28, stab: 36, hew: 0.8, heavy: 3, windup: 0.42, strike: 0.25, recover: 0.38,
    knock: 3, lunge: 0.35, cut: 1.2, stamina: 24, throw: { dmg: 76, speed: 21, spin: 0, stick: true },
  },
  {
    key: 'bat', name: 'Baseball Bat', kind: 'blunt', sharp: false,
    style: 'Breaks bones and sends people backwards. No edge, no point, and armour is no help against it.',
    butt: -0.3, tip: 0.54, mass: 1.3, grip: -0.125, grip2: -0.213, reach: [0.7, 1.75], guard: 0.85,
    edge: [0.06, 0.54], w: 0.08, dmg: 37, stab: 18, heavy: 2.8, windup: 0.39, strike: 0.24, recover: 0.34,
    knock: 6.5, lunge: 0.4, cut: 1, stamina: 20, throw: { dmg: 36, speed: 16, spin: 13, stick: false },
  },
  {
    key: 'umbrella', name: 'Nan\'s Brolly', kind: 'blade', sharp: true,
    style: 'Quick pokes from further away than they think, and the best guard of all. Little harm at a time, so take your time.',
    butt: -0.14, tip: 0.86, mass: 0.6, grip2: null, reach: [0.8, 2.1], guard: 0.34,
    edge: [0.5, 0.86], w: 0.05, dmg: 20, stab: 27, swat: true, heavy: 3.6, windup: 0.3, strike: 0.18, recover: 0.19,
    knock: 2.2, lunge: 0.5, cut: 1, stamina: 9, throw: { dmg: 46, speed: 19, spin: 0, stick: true },
  },
  {
    key: 'trimmer', name: 'Disc Cutter', kind: 'saw', sharp: true,
    style: 'Walk them down while your arms and the fuel last. One parry at the right moment throws it out of your hands.',
    butt: -0.2, tip: 0.86, mass: 2.6, grip2: 0.14, reach: [0.6, 1.3], guard: 1.5,
    edge: [0.28, 0.86], w: 0.08, dmg: 45, stab: 45, heavy: 1, windup: 0.3, strike: 0, recover: 0.2,
    knock: 0.4, lunge: 0, cut: 1, fuel: 6, slow: 0.62, stamina: 10, throw: { dmg: 48, speed: 12, spin: 8, stick: false },
  },
  {
    key: 'pistol', name: 'Dodgy Revolver', kind: 'gun', auto: false,
    style: 'Six shots from across the street. Each one clicks before it goes, and up close it is a paperweight.',
    butt: -0.08, tip: 0.26, mass: 0.9, grip2: null, reach: [0.6, 1.5], guard: 2,
    ammo: 6, cool: 0.36, raise: 0.2, sure: 0.28, dmg: 21, speed: 46, life: 0.9, fan: [[0, 0]], climb: [[0, 0]], recoil: 0.7, muzzle: [0.27, 0.05],
    knock: 1.5, cut: 0.5, throw: { dmg: 22, speed: 17, spin: 14, stick: false },
  },
  {
    key: 'shotgun', name: 'Sawn-Off', kind: 'gun', auto: false,
    style: 'Four shots for people who come too close. From across the street it only makes noise.',
    butt: -0.2, tip: 0.46, mass: 1.8, grip2: 0.26, reach: [0.6, 1.7], guard: 1.7,
    ammo: 4, cool: 1, raise: 0.26, sure: 0.28, dmg: 4.1, speed: 40, life: 0.2, fan: [[0, 0], ...ring(4, 0.065, 0.4), ...ring(5, 0.13)], climb: [[0, 0]],
    recoil: 5.5, muzzle: [0.48, 0.04],
    knock: 1, cut: 0.4, throw: { dmg: 26, speed: 14, spin: 11, stick: false },
  },
  {
    key: 'smg', name: 'Machine Pistol', kind: 'gun', auto: true,
    style: 'Bursts that always climb the same way: learn it. It empties fast, and then it is a club.',
    butt: -0.3, tip: 0.46, mass: 1.7, grip2: 0.24, reach: [0.6, 1.7], guard: 1.7,
    ammo: 22, cool: 0.085, raise: 0.24, sure: 0.24, sweep: 2.4, dmg: 4.7, speed: 42, life: 0.7, fan: [[0, 0]],
    climb: [[0, 0], [0.004, 0.012], [-0.004, 0.026], [-0.012, 0.04], [-0.02, 0.05], [-0.016, 0.058], [0, 0.062], [0.018, 0.064], [0.03, 0.062], [0.028, 0.06], [0.012, 0.058], [-0.01, 0.06]],
    recoil: 0.25, muzzle: [0.48, 0.03],
    knock: 0.4, cut: 0.35, throw: { dmg: 24, speed: 14, spin: 11, stick: false },
  },
  {
    key: 'musket', name: 'Crossbow', kind: 'gun', auto: false,
    style: 'Two bolts that go through nearly anything, and a long wait between them. Do not miss.',
    butt: -0.45, tip: 0.8, mass: 2.2, grip2: 0.36, reach: [0.7, 2], guard: 1.3,
    ammo: 2, cool: 1.6, raise: 0.3, sure: 0.3, dmg: 48, speed: 70, life: 0.8, fan: [[0, 0]], climb: [[0, 0]], recoil: 2.6, muzzle: [0.96, 0.02],
    knock: 4.5, cut: 1.5, throw: { dmg: 26, speed: 13, spin: 8, stick: false },
  },
  {
    key: 'machete', name: 'Zombie Knife', kind: 'blade', sharp: true,
    style: 'Takes arms and legs off at close quarters. Poor guard and a poor point.',
    butt: -0.14, tip: 0.56, mass: 0.6, grip2: null, reach: [0.6, 1.8], guard: 1.2,
    edge: [0.06, 0.56], w: 0.05, dmg: 27, stab: 19, hew: 1.05, heavy: 3.6, windup: 0.33, strike: 0.22, recover: 0.27,
    knock: 1.6, lunge: 0.5, cut: 1.1, stamina: 15, throw: { dmg: 58, speed: 17, spin: 15, stick: true },
  },
];

/** How far the end of a weapon is from the main hand when a swing lands. */
export const lever = (w) => w.tip - (w.slide ? w.slide[1] : w.grip || 0);

/**
 * What bare hands can do. The stroke says which punch it is: a tap is a straight, first the left and then the right
 * (one, two); a flick across is a hook with the hand it starts from; upwards is an uppercut, which goes through a high
 * guard; downwards is an overhand. Fields as above, and `reach`: how far from the shoulder what it is meant for may be (the
 * step in ends there, and a straight has to land with a straight arm, not with the bellies touching);
 * `speed`: of the fist (m/s) when it is thrown from the right distance.
 */
export const PUNCHES = {
  jab: { dmg: 6, stab: 6, heavy: 2.6, windup: 0.19, strike: 0.14, recover: 0.18, knock: 1.6, lunge: 0.6, cut: 1, stamina: 6, reach: 0.92, speed: 6.5 },
  cross: { dmg: 12, stab: 12, heavy: 2.8, windup: 0.28, strike: 0.16, recover: 0.26, knock: 3, lunge: 0.6, cut: 1, stamina: 11, reach: 0.92, speed: 8 },
  hook: { dmg: 13, stab: 13, heavy: 2.8, windup: 0.32, strike: 0.18, recover: 0.28, knock: 3.2, lunge: 0.42, cut: 1, stamina: 13, reach: 0.56, speed: 13.5 },
  uppercut: { dmg: 15, stab: 15, heavy: 2.8, windup: 0.36, strike: 0.18, recover: 0.34, knock: 3.4, lunge: 0.45, cut: 1, stamina: 15, reach: 0.44, speed: 5.8 },
  overhand: { dmg: 16, stab: 16, heavy: 2.8, windup: 0.42, strike: 0.19, recover: 0.38, knock: 3.8, lunge: 0.5, cut: 1, stamina: 16, reach: 0.58, speed: 14 },
};

/** What a gun is worth as a club, when somebody swipes with it. */
export const BASH = { dmg: 15, stab: 13, heavy: 3, windup: 0.35, strike: 0.23, recover: 0.34, knock: 4, lunge: 0.45, cut: 1, stamina: 18 };

WEAPON_LIST.forEach((w, i) => {
  w.id = i;
  w.hew ||= 1;
  if (!w.edge) {
    w.edge = [0.02, w.tip];
    w.w = 0.07;
  }
});

/** The numbers that count when weapon w is swung: its own, or those of a club for guns. */
export const blowOf = (w) => (w.kind === 'gun' ? BASH : w);

/** Weapons by key: WEAPONS.sword.dmg */
export const WEAPONS = Object.fromEntries(WEAPON_LIST.map((w) => [w.key, w]));

export const isMelee = (w) => w.kind === 'fists' || w.kind === 'blade' || w.kind === 'blunt' || w.kind === 'saw';

/**
 * Which weapons the pads hand out. Every list is a fixed cycle that all players can learn:
 * mirrored pads always offer the same weapon at the same moment.
 */
export const ARMOURY = {
  all: {
    name: 'Everything',
    start: 'knife',
    side: ['sword', 'machete', 'bat', 'pistol', 'umbrella', 'smg', 'pike'],
    power: ['axe', 'shotgun', 'trimmer', 'musket'],
  },
  blades: {
    name: 'Blades only',
    start: 'sword',
    side: ['machete', 'umbrella', 'pike', 'bat', 'sword'],
    power: ['axe', 'trimmer', 'pike'],
  },
  guns: {
    name: 'Guns only',
    start: 'pistol',
    side: ['pistol', 'smg', 'shotgun'],
    power: ['musket', 'shotgun'],
  },
  fists: {
    name: 'Bare hands',
    start: 'fists',
    side: [],
    power: [],
  },
};

/** Zone Dash: the weapon you hold at each stop, hardest to use near the end. */
export const LADDER = [
  { stop: 'Heathrow', weapon: 'smg' },
  { stop: 'Hammersmith', weapon: 'shotgun' },
  { stop: 'Earl\'s Court', weapon: 'axe' },
  { stop: 'Knightsbridge', weapon: 'pistol' },
  { stop: 'Green Park', weapon: 'sword' },
  { stop: 'Piccadilly', weapon: 'musket' },
  { stop: 'Covent Garden', weapon: 'pike' },
  { stop: 'Holborn', weapon: 'bat' },
  { stop: 'King\'s Cross', weapon: 'umbrella' },
  { stop: 'Arsenal', weapon: 'trimmer' },
  { stop: 'Finsbury Park', weapon: 'knife' },
  { stop: 'Cockfosters', weapon: 'fists' },
];
