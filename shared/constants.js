// Shared by the server, the browser client, the bots and the tests.
// Units: metres, seconds, kilograms, radians. Right-handed axes with y UP.
// In the bind pose a fighter stands at the origin facing +z, so their right hand is at -x.

export const PROTOCOL = 5;

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
export const SUBSTEPS = 4;
export const GRAVITY = 18;
export const MAX_PLAYERS = 8;

/** Bits of the `buttons` byte sent with every input packet. */
export const BTN = {
  HOLD: 1, // a finger (or the mouse button) is down on the fight: wind up, or keep firing
  BLOCK: 2,
  LEAP: 4, // Dodge: a tap steps or ducks, holding it leaps
  GRAB: 8, // picks up, headbutts, throws; holding it is first aid
  FLOP: 16,
  HYPE: 32, // spend a full meter of it
  DRAW: 64, // the weapon out of the coat, or back into it
};

/** Indexes into every `parts` array. */
export const PART = {
  HEAD: 0,
  CHEST: 1,
  PELVIS: 2,
  ARM_R: 3,
  FORE_R: 4,
  ARM_L: 5,
  FORE_L: 6,
  THIGH_R: 7,
  SHIN_R: 8,
  THIGH_L: 9,
  SHIN_L: 10,
};
export const PART_COUNT = 11;

/**
 * The skeleton. Every part is a rigid capsule along its own local y axis whose rotation is the
 * identity in the bind pose, so a part's quaternion says how far it has turned from standing still.
 *   pos    centre in the bind pose              joint  where it is pinned to its parent (bind pose)
 *   hl, r  half length of the capsule's core, and its radius
 *   hp     punishment the joint takes before the part comes off (0 = cannot be severed)
 *   shock  how much a hit here takes out of the fighter at once, compared with one on the chest
 *   soak   how much of a blade's cutting energy this part uses up
 */
export const PARTS = [
  { key: 'head', parent: 1, pos: [0, 1.7, 0.01], joint: [0, 1.53, 0], hl: 0, r: 0.175, mass: 5, hp: 40, shock: 1.35, soak: 0.6 },
  { key: 'chest', parent: 2, pos: [0, 1.3, 0], joint: [0, 1.1, 0], hl: 0.09, r: 0.17, mass: 20, hp: 0, shock: 1, soak: 1 },
  { key: 'pelvis', parent: -1, pos: [0, 0.99, 0], joint: [0, 0.99, 0], hl: 0.03, r: 0.15, mass: 13, hp: 0, shock: 0.9, soak: 1 },
  { key: 'armR', parent: 1, pos: [-0.235, 1.285, 0], joint: [-0.235, 1.43, 0], hl: 0.1, r: 0.066, mass: 2.4, hp: 34, shock: 0.5, soak: 0.35 },
  { key: 'foreR', parent: 3, pos: [-0.235, 1.005, 0], joint: [-0.235, 1.14, 0], hl: 0.1, r: 0.056, mass: 1.7, hp: 28, shock: 0.42, soak: 0.3 },
  { key: 'armL', parent: 1, pos: [0.235, 1.285, 0], joint: [0.235, 1.43, 0], hl: 0.1, r: 0.066, mass: 2.4, hp: 34, shock: 0.5, soak: 0.35 },
  { key: 'foreL', parent: 5, pos: [0.235, 1.005, 0], joint: [0.235, 1.14, 0], hl: 0.1, r: 0.056, mass: 1.7, hp: 28, shock: 0.42, soak: 0.3 },
  { key: 'thighR', parent: 2, pos: [-0.1, 0.715, 0], joint: [-0.1, 0.93, 0], hl: 0.145, r: 0.088, mass: 7, hp: 44, shock: 0.55, soak: 0.45 },
  { key: 'shinR', parent: 7, pos: [-0.1, 0.285, 0], joint: [-0.1, 0.5, 0], hl: 0.15, r: 0.068, mass: 4, hp: 34, shock: 0.42, soak: 0.35 },
  { key: 'thighL', parent: 2, pos: [0.1, 0.715, 0], joint: [0.1, 0.93, 0], hl: 0.145, r: 0.088, mass: 7, hp: 44, shock: 0.55, soak: 0.45 },
  { key: 'shinL', parent: 9, pos: [0.1, 0.285, 0], joint: [0.1, 0.5, 0], hl: 0.15, r: 0.068, mass: 4, hp: 34, shock: 0.42, soak: 0.35 },
];

/** Vector from a part's centre to the joint with its parent, and from the parent's centre to that same joint. */
for (const p of PARTS) {
  p.toJoint = p.joint.map((v, i) => v - p.pos[i]);
  const q = PARTS[p.parent];
  p.fromParent = q ? p.joint.map((v, i) => v - q.pos[i]) : [0, 0, 0];
}

/** Local offsets of the hand's grip on a forearm and of the ankle on a shin. */
export const HAND = [0, -0.17, 0];
export const ANKLE = [0, -0.215, 0];
/** The neck, a separate target: it belongs to the head but bleeds and parts far more easily. */
export const NECK = { y0: 1.49, y1: 1.585, r: 0.075 };
export const HEIGHT = 1.875;

/**
 * What a weapon has to touch: a capsule per part, [y0, y1, radius] along the part's own y axis.
 * Slimmer than the bodies that bump into scenery, so that the neck shows between chin and shoulders.
 * The last one is the neck, measured on the head.
 */
export const TARGETS = PARTS.map((p) => [-p.hl, p.hl, p.r]);
TARGETS[PART.HEAD] = [0.01, 0.03, 0.155];
TARGETS[PART.CHEST] = [-0.13, -0.01, 0.17];
TARGETS.push([NECK.y0 - PARTS[0].pos[1], NECK.y1 - PARTS[0].pos[1], NECK.r]);
export const BODY_MASS = PARTS.reduce((sum, p) => sum + p.mass, 0);

/** Player colours. Chosen to stay apart from each other in every arena. */
export const COLORS = [
  { key: 'red', name: 'Pillar Box', hex: '#e8363c' },
  { key: 'blue', name: 'Thames', hex: '#3a8bf0' },
  { key: 'yellow', name: 'Hi-Vis', hex: '#ffc928' },
  { key: 'green', name: 'Hyde Park', hex: '#35b364' },
  { key: 'purple', name: 'Lizzy Line', hex: '#9d62ea' },
  { key: 'orange', name: 'Overground', hex: '#ff8327' },
  { key: 'pink', name: 'Piccadilly', hex: '#ff74b1' },
  { key: 'teal', name: 'Camden Lock', hex: '#1fc3bb' },
  { key: 'white', name: 'Portland', hex: '#f3eee2' },
  { key: 'lime', name: 'Lime Bike', hex: '#b9e52f' },
];

export const HATS = [
  { key: 'bally', name: 'Puffer and bally' },
  { key: 'hood', name: 'Tracksuit, hood up' },
  { key: 'cap', name: 'Track top and cap' },
  { key: 'beanie', name: 'Gilet and beanie' },
  { key: 'bucket', name: 'Shell suit and bucket hat' },
  { key: 'parka', name: 'Fur-hood parka' },
  { key: 'trim', name: 'Fresh trim and chain' },
  { key: 'hoops', name: 'Slick bun and hoops' },
  { key: 'helmet', name: 'Moped helmet' },
  { key: 'pigeon', name: 'Pigeon mask' },
  { key: 'nan', name: 'Nan' },
  { key: 'gaffer', name: 'The Gaffer' },
  { key: 'turban', name: 'Turban and puffer' },
  { key: 'kurta', name: 'Kurta and gilet' },
  { key: 'thobe', name: 'Thobe and puffer' },
  { key: 'hijab', name: 'Hijab and tracksuit' },
  { key: 'auntie', name: 'Auntie' },
  { key: 'adeer', name: 'Adeer' }, // Somali for uncle, and what every older man is called
];

export const SKINS = ['#ffd9b8', '#f0bd92', '#d99c6c', '#b57648', '#87532f', '#5b3621'];

/** The two sides of Norf v Sarf. */
export const TEAMS = [
  { key: 'north', name: 'Norf Side', hex: '#e8363c' },
  { key: 'south', name: 'Sarf Side', hex: '#3a8bf0' },
];

/** Game phases, as sent in every snapshot. */
export const PHASE = {
  LOBBY: 0, // warm-up: everyone respawns, nothing counts
  COUNTDOWN: 1, // fighters are placed and frozen
  FIGHT: 2,
  ROUND_OVER: 3, // slow motion, then the round result
  MATCH_OVER: 4, // podium
};

export const MODES = {
  life: {
    name: 'One Life',
    blurb: 'Start with a knife. Beat people, then finish them or let them go. Get finished and you lose everything you own.',
    targets: [1],
    target: 1,
    unit: 'nights',
  },
  last: {
    name: 'Last One Standing',
    blurb: 'Everybody for themselves. Whoever is still up wins the round.',
    targets: [3, 5, 7, 10],
    target: 5,
    unit: 'rounds',
  },
  teams: {
    name: 'Norf v Sarf',
    blurb: 'Two sides of the river. The last side standing wins the round.',
    targets: [3, 5, 7, 10],
    target: 5,
    unit: 'rounds',
  },
  rush: {
    name: 'Rush Hour',
    blurb: 'You come straight back. First to the kill target wins.',
    targets: [10, 15, 20, 30],
    target: 15,
    unit: 'kills',
  },
  ladder: {
    name: 'Zone Dash',
    blurb: 'Every kill moves you one stop along the line and swaps your weapon. Reach the last stop first.',
    targets: [6, 9, 12],
    target: 9,
    unit: 'stops',
  },
  // No match at all: shared/streets.js plays this one.
  streets: {
    name: 'The Streets',
    blurb: 'An open district. Walk about, work, shop, paint a wall, fight on the road and get home with what you have on you.',
    targets: [1],
    target: 1,
    unit: 'days',
  },
};

export const BOT_LEVELS = [
  { key: 'tourist', name: 'Tourist' },
  { key: 'commuter', name: 'Local' },
  { key: 'local', name: 'Roadman' },
  { key: 'legend', name: 'Final Boss' },
];

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const TAU = Math.PI * 2;

/** Wraps an angle to [-PI, PI). */
export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
}
