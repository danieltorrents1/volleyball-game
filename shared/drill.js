// Learning to fight: a practice match against Big Kev, who gives the pupil exactly the situation each move is for, and goes on
// as soon as they have made it. He is a patient man. He shows every blow for a while before he lets go, time runs slower
// while it comes, and it hurries or waits a little to meet the right answer. Every failure makes the next try easier, until
// in the end he stands there with his sword drawn until the right button is pressed. His blows are soft, and whatever comes
// off him grows back.
//
// Whoever runs the match calls step() right after every match.step(), and shows `say` whenever `changed` has gone up.
// Big Kev himself is steered like any bot, by filling in the input of his seat.
import { BTN, DT, PART, PART_COUNT, PHASE, wrapAngle } from './constants.js';
import { CHARGE, COUNTER, DUCK, GUARD, STEP } from './fighter.js';
import { BLEED, HYPE, FORCE, INJURIES, REGION, WOUND, placeName } from './injury.js';
import { TIMES } from './match.js';

/**
 * What the controls are called on a touch screen, with mouse and keyboard, and on a gamepad: for the tokens in the texts. Keys can
 * be changed: whoever shows the text knows which they are now.
 */
export const WORDS = {
  touch: { walk: 'left thumb', slash: 'swipe', stab: 'tap', heavy: 'hold, then swipe', cover: 'drag right', block: 'Block', dodge: 'Dodge', grab: 'Grab', hype: 'Hype' },
  mouse: { walk: 'WASD', slash: 'drag', stab: 'click', heavy: 'hold, then drag', cover: 'move the mouse right', block: 'the right button', dodge: 'Space', grab: 'E', hype: 'C' },
  pad: { walk: 'left stick', slash: 'right stick', stab: 'press RT', heavy: 'hold RT, then right stick', cover: 'right stick to the right', block: 'LT', dodge: 'A', grab: 'X', hype: 'B' },
};

const NEAR = 1.9; // metres at which a sword reaches
const STAND = { from: 1.15, to: 1.8 }; // how far away Kev likes to be when he is about to strike
const AWAY = 3.2; // and before the fight at the end
const PACE = 0.5; // how far he pushes his stick: a stroll
const MIDDLE = 0.48; // share of a cut after which the blade arrives
const SOFT = 0.3; // share of the damage of a quick cut that his blows do, however heavy they look
const READ = 2; // seconds to read a new line before he draws his sword
const AGAIN = 1.8; // the same after a failure, and how long he explains it
const DRAWN = Math.max(0.9, CHARGE.full + 0.15); // how long he shows the drawn sword
const WELL = 1.4; // seconds of praise at the end of a lesson; between two halves of one it is shorter
const PATIENT = 3; // failures after which he waits for the right move
const WAITS = { drawn: 4, awake: 12 }; // seconds he waits for it, as long as the pupil has done anything at all lately
const IDLE = 10; // seconds without a try that count as a failure
const EASIER = 0.75; // time runs slower by this for every failure
const SLOWEST = 0.3; // but never slower than this
const NEVER = 1e5; // when the feds come

const RIGHT = 0; // the pupil's right, as a guard sees it
const ARMS = (1 << PART.ARM_R) | (1 << PART.FORE_R) | (1 << PART.ARM_L) | (1 << PART.FORE_L);
const LEGS = (1 << PART.THIGH_R) | (1 << PART.SHIN_R) | (1 << PART.THIGH_L) | (1 << PART.SHIN_L);
const BROKEN = INJURIES.find((j) => j.bit === WOUND.BONE_ARM_R);

/** Kev's cuts as he sees them. What starts on his left comes from the pupil's right. */
const CUT = {
  fromLeft: { ax: 0.5, ay: 0.32, bx: -0.5, by: 0.32 },
  fromRight: { ax: -0.5, ay: 0.32, bx: 0.5, by: 0.32 },
  high: { ax: 0.5, ay: 0.55, bx: -0.5, by: 0.55 },
  low: { ax: 0.5, ay: -0.35, bx: -0.5, by: -0.35 },
  chop: { ax: 0, ay: 0.95, bx: 0, by: 0 },
};

const HELLO = 'This is Big Kev. He has agreed to be hit.';
const MISSED = 'Too far away. One step closer, then again.';
const EARLY = 'Too early. Wait until the red ring closes.';
const LATE = 'Too late. Go as soon as you see the red ring.';
const WHEN = 'Watch the red ring: it closes as the blow lands.';
const SHORT = 'He cannot reach you over there. Stay close.';
const DODGED = 'Nicely dodged, but this time use your sword.';
const NOT_NOW = 'Leave him be for a moment. This is about his blow.';
const HE_WAITS = 'No hurry. This time he waits for you.';
const COME = 'Come closer. He only wants to help.';
const BORED = 'Take your time. Big Kev is paid by the hour.';
const HE_DIED = 'You have killed Big Kev. Luckily there is another.';
const YOU_DIED = 'Dead. It happens. Once more, from where we were.';
const WON = 'You will do. Big Kev is buying the chips.';
const LOST = 'Big Kev is as surprised as you are. You will do.';

const badlyTimed = ({ moved, lands, stage }) => (moved < 0 ? WHEN : lands - moved > stage.window ? EARLY : LATE);

const still = (input) => {
  input.mx = 0;
  input.mz = 0;
};

const nameOf = (blow, kev) => placeName(blow.place, kev.hand).toLowerCase();

/** Hit the part he names. `limbs`: bits of the parts that will do. */
const aim = (limbs, again) => ({ blow, fails, kev }) => {
  if (!blow) return null;
  if (!blow.parts) return MISSED;
  if (blow.parts & limbs && (limbs & (1 << blow.place) || fails > 1)) return true;
  return fails > 3 || `That was his ${nameOf(blow, kev)}. ${again}`;
};

/** Three parries, each quicker than the one before. */
const parry = (say, well, more) => ({
  key: 'parry', lesson: 5, say, well, fit: 0.12, window: GUARD.parry, ...more,
  begun: ({ pupil, sim }) => pupil.guard === 2 && pupil.pressed === sim.time,
  lend: ({ pupil, fails, mood }, input) => {
    if (mood === 'swing' && pupil.guard === 2) input.buttons |= BTN.BLOCK; // a short tap will do
    if (fails > 1) pupil.lastGuard = -9; // and so will hammering the button
  },
  judge: (d) => d.seen.has('parry') || (d.seen.has('stopped') ? EARLY : badlyTimed(d)),
});

/**
 * The course. lesson: which dot it belongs to; say: what is asked for; well: praise. judge(drill): true = done, a text = no,
 * because of this; anything else = nothing has happened yet. keep: sees to it that things are as the lesson needs them.
 * lend: a hand on the pupil's elbow, before every step. steer: what Kev does while he waits.
 *
 * With `line` it is Kev who strikes, and the pupil has to answer. heavy: a blow with all his weight; pace: how fast time runs
 * while it comes; begun: is the pupil making the right move? fit: how many seconds after it began the blow then lands; help:
 * how long before the blow it may come for that; window: how long before the blow it would have been right anyway; later: how
 * much longer the blow has to wait for a move that is slow to begin, or -1.
 */
const STAGES = [
  {
    key: 'walk', lesson: 0,
    say: 'Walk up to him: {walk}.',
    well: 'Close enough to smell the aftershave.',
    judge: ({ gap }) => gap < NEAR,
  },
  {
    key: 'cut', lesson: 0,
    say: 'Now hit him: {slash} across him.',
    well: 'That was his good tracksuit.',
    judge: ({ blow, fails }) => {
      if (!blow) return null;
      if (!blow.parts) return MISSED;
      return blow.act.kind === 'slash' || fails > 1 || 'That was a stab. To cut, {slash} across him.';
    },
  },
  {
    key: 'arm', lesson: 1,
    say: 'Now his arm: {stab} on it. The label says what you hit.',
    well: 'He has another one.',
    judge: aim(ARMS, 'The arm, please.'),
  },
  {
    key: 'leg', lesson: 1,
    say: 'Now his leg: {slash} low, or {stab} on it.',
    well: 'You hit what you aim at. Remember that.',
    judge: aim(LEGS, 'The leg, please.'),
  },
  {
    key: 'heavy', lesson: 2,
    say: 'His head is straw: {heavy} across the neck.',
    well: 'Off it comes. He keeps spares.',
    judge: (d) => {
      const { news, blow, fails, kev } = d;
      if (news.has('head')) return true;
      if (!blow) return null;
      if (!blow.parts) return MISSED;
      if (fails >= PATIENT && (blow.act.charge > 0 || fails > PATIENT + 1)) return d.behead();
      return blow.act.heavy ? `That was his ${nameOf(blow, kev)}. Higher up: the neck.` : 'Too light. Hold until the blade glints.';
    },
  },
  {
    key: 'block', lesson: 3, line: CUT.fromLeft, pace: 0.7, fit: 0.3,
    say: 'Now he hits back. Hold {block} until he has swung.',
    well: 'Not a scratch. A heavy one breaks that, though.',
    begun: ({ pupil }) => pupil.guard > 0,
    lend: (d, input) => {
      input.guard = null; // which side it covers comes next
      d.steady(input);
    },
    judge: ({ seen }) => seen.has('block') || seen.has('parry') || 'Hold {block} before he swings, and stay on it.',
  },
  {
    key: 'cover', lesson: 4, line: CUT.fromRight, heavy: true, pace: 0.7, fit: 0.3,
    say: 'Heavy one: hold {block} and {cover}.',
    well: 'Solid as the Bank of England.',
    begun: ({ pupil }) => pupil.guard > 0 && pupil.guardAngle !== null && Math.abs(wrapAngle(pupil.guardAngle - RIGHT)) < GUARD.side,
    lend: (d, input) => {
      if (d.pupil.guard === 2) d.pupil.guard = 1; // no parrying by accident: this is about the side
      if (d.fails >= PATIENT) input.guard = RIGHT;
      d.steady(input);
    },
    judge: ({ seen }) => seen.has('strong') || seen.has('parry') || (seen.has('broken') ? 'Straight through. Cover the side he comes from.' : 'Other side. Hold {block} and {cover}.'),
  },
  parry('Parry: press {block} as the red ring closes.', 'Parried. Now a bit quicker.', { line: CUT.fromLeft, pace: 0.5, help: 0.45 }),
  parry('Again. Press {block} just before it closes.', 'Lovely. Now a real one.', { line: CUT.fromRight, pace: 0.7, help: 0.33 }),
  parry('At full speed, with all he has. Press {block}.', 'And there goes his sword.', { line: CUT.fromLeft, pace: 1, help: 0.26, heavy: true }),
  {
    key: 'step', lesson: 6, line: CUT.chop, pace: 0.55, help: 0.45, fit: 0.2, window: 0.36,
    say: 'Step aside: go left or right and tap {dodge}.',
    well: 'Mind the gap.',
    begun: ({ news }) => news.has('dodge'),
    lend: ({ pupil, fails, gap }, input) => {
      if (fails < 2 || !(input.buttons & ~pupil.last & BTN.LEAP)) return;
      // Whichever way they push, sideways is what they mean; a little backwards too, when he is very close.
      const { r, f } = pupil.fr;
      const side = input.mx * r[0] + input.mz * r[2] < 0 ? -1 : 1;
      const back = gap < STAND.from ? 0.4 : 0;
      input.mx = r[0] * side - f[0] * back;
      input.mz = r[2] * side - f[2] * back;
    },
    judge: (d) => {
      const { seen } = d;
      if (seen.has('stopped')) return 'Not with the sword. Out of the way with you.';
      if (!seen.has('hurt')) return seen.has('dodge') || 'Stay where he can reach you, until the last moment.';
      if (seen.has('duck')) return 'That was a duck. Go sideways as you tap {dodge}.';
      return seen.has('closer') ? 'Sideways, not into his arms.' : badlyTimed(d);
    },
  },
  {
    key: 'duck', lesson: 7, line: CUT.high, pace: 0.55, help: 0.45, fit: 0.2, window: DUCK.time,
    say: 'High cut: stand still and tap {dodge} to duck.',
    well: 'Not a hair out of place.',
    begun: ({ news }) => news.has('duck'),
    lend: ({ fails }, input) => {
      if (fails > 1 && input.buttons & BTN.LEAP) still(input);
    },
    judge: (d) => {
      const { seen } = d;
      if (seen.has('stopped')) return 'Not with the sword. Let it pass overhead.';
      if (seen.has('leap')) return 'That was a hop. Only a tap on {dodge}.';
      if (seen.has('dodge')) return 'That was a step. Do not walk, only tap {dodge}.';
      if (seen.has('hurt')) return badlyTimed(d);
      return seen.has('duck') || 'Stay where he can reach you, and duck.';
    },
  },
  {
    key: 'hop', lesson: 8, line: CUT.low, pace: 0.45, help: 0.45, fit: 0.2, window: 0.45,
    say: 'Low cut: stand still and hold {dodge} to hop.',
    well: 'Every kangaroo would be proud.',
    begun: ({ news }) => news.has('leap'),
    later: ({ pupil }) => (pupil.dodgeT < 0 ? -1 : STEP.hold - pupil.dodgeT),
    lend: ({ pupil, fails }, input) => {
      if (fails > 1 && input.buttons & BTN.LEAP) still(input);
      if (fails >= PATIENT && pupil.dodgeT >= 0) input.buttons |= BTN.LEAP; // a tap will do
    },
    judge: (d) => {
      const { seen } = d;
      if (seen.has('stopped')) return 'Not with the sword. Over it.';
      if (!seen.has('hurt')) return seen.has('leap') || 'Stay where he can reach you, and hop.';
      if (seen.has('leap')) return badlyTimed(d);
      if (!seen.has('duck')) return 'Hold {dodge} as soon as he goes for your legs.';
      return d.pupil.last & BTN.LEAP ? LATE : 'That was a duck. Hold {dodge} a bit longer.';
    },
  },
  {
    key: 'counter', lesson: 9, line: CUT.fromRight, pace: 0.5, help: 0.45, fit: 0.13, window: COUNTER.window,
    say: 'Counter: {slash} to the right as the ring closes.',
    well: 'His blow gone, yours not. Nothing beats that.',
    begun: (d) => {
      const { act } = d.pupil;
      if (!d.news.has('cut')) return false;
      const across = act.g.bx - act.g.ax;
      if (Math.abs(across) < Math.abs(act.g.by - act.g.ay)) return false;
      // Once he waits for them, he comes from wherever their cut goes.
      if (d.fails >= PATIENT && d.mood === 'draw') d.line = across > 0 ? CUT.fromRight : CUT.fromLeft;
      return across > 0 === (d.line === CUT.fromRight);
    },
    judge: (d) => {
      const { seen } = d;
      if (seen.has('counter')) return true;
      if (seen.has('clash')) return 'The blades met: that was a touch too early.';
      if (seen.has('stopped')) return 'No guard this time: {slash} to the right.';
      return seen.has('cut') && d.moved < 0 ? 'Other way: to your right, where he comes from.' : badlyTimed(d);
    },
  },
  {
    key: 'butt', lesson: 10,
    say: 'He hides behind his sword. Go close and tap {grab}.',
    well: 'A Glasgow kiss. No guard stops that.',
    steer: (d, input) => {
      if (d.fails > 1) d.stroll(input, 0, 0.85);
      d.shield(input);
    },
    judge: ({ news, blow }) => {
      if (news.has('butt')) return true;
      if (news.has('threw')) return 'Too far away: that threw your sword. Closer.';
      if (!blow) return null;
      return blow.parts ? 'Fair enough. Now go close and tap {grab}.' : 'He can do that all day. Go close and tap {grab}.';
    },
  },
  {
    key: 'aid', lesson: 11,
    say: 'Your leg is pouring. Hold {grab} to tie it off.',
    well: 'Good as new. Nearly.',
    steer: (d, input) => d.stroll(input, 2.6, 9),
    lend: ({ pupil, fails }, input) => {
      if (fails >= PATIENT && pupil.grabT >= 0) input.buttons |= BTN.GRAB; // a tap will do
      if (pupil.grabT < 0 && !pupil.act) pupil.last &= ~BTN.GRAB; // held since before it could begin: that counts
    },
    keep: (d) => {
      if ((d.pupil.inj.gush & (1 << REGION.LEG_L)) === 0) d.injure(REGION.LEG_L, FORCE.DEEP, BLEED.artery);
    },
    judge: ({ news }) => {
      if (news.has('aid')) return true;
      if (news.has('threw')) return 'That was a throw. Keep {grab} held down.';
      return news.has('lean') ? 'Not his head: your leg. Step back first.' : null;
    },
  },
  {
    key: 'hype', lesson: 12,
    say: 'Your arm is broken, but your bolts are full: press {hype}.',
    well: `Hyped! For ${HYPE.lasts} seconds nothing hurts.`,
    lend: ({ pupil }) => {
      pupil.last &= ~BTN.HYPE; // the same here
    },
    keep: (d) => {
      const { pupil } = d;
      pupil.hype = HYPE.max;
      if ((pupil.inj.wounds & BROKEN.bit) === 0) d.injure(BROKEN.region, BROKEN.force, BROKEN.need);
    },
    judge: ({ news }) => news.has('hyped'),
  },
  {
    key: 'fight', lesson: 13,
    say: 'For real now, best of one. No hard feelings.',
    steer: (d, input) => d.stroll(input, AWAY, 99),
    judge: (d) => d.gap >= AWAY || d.idle > 2.5,
  },
];
const LESSONS = STAGES[STAGES.length - 1].lesson + 1;
const BUTTONS = ['block', 'dodge', 'grab', 'hype'];
// The button each of them asks for, if it is about one.
for (const s of STAGES) s.button = BUTTONS.find((b) => s.say.includes(`{${b}}`)) ?? null;

export class Drill {
  /** match: a running match with the pupil in seat `id` and one bot. */
  constructor(match, id) {
    this.match = match;
    this.me = match.seat(id);
    this.him = match.seats.find((s) => s.bot !== null);
    this.rival = this.him.bot; // he fights for real once, at the end
    this.him.bot = this; // Kev does what the drill wants of him, see think()
    this.over = false; // all done
    this.changed = 0; // goes up with every new `say`
    this.say = { text: HELLO, step: 0, steps: LESSONS, done: false };
    this.phase = match.phase;
    this.rounds = 0;
    this.duel = false; // is this the fight at the end?
    this.news = new Set(); // what happened in this step
    this.seen = new Set(); // and since Kev drew his sword
    this.way = [0, 0, 1]; // from him to the pupil
    this.gap = 9;
    this.awake = 0; // seconds since the pupil last did anything
    this.at = 0;
    this.passed = false;
    this.noted = 0;
    this.#enter();
  }

  /** What is being practised. */
  get stage() {
    return STAGES[this.at];
  }

  /** The button it takes now: 'block', 'dodge', 'grab', 'hype' or null. On a touch screen it had better stand out. */
  get button() {
    return this.passed || this.over ? null : this.stage.button;
  }

  get pupil() {
    return this.me.body;
  }

  get kev() {
    return this.him.body;
  }

  /** On to the next lesson, whether they can do this one or not. */
  skip() {
    if (this.over) return;
    const next = STAGES.findIndex((s) => s.lesson > this.stage.lesson);
    if (next < 0) this.#finish('');
    else this.#set(next);
    this.#show();
  }

  step() {
    const { match } = this;
    if (this.over) return;
    if (match.sim !== this.sim) this.#enter();
    const live = this.phase === PHASE.FIGHT || match.phase === PHASE.FIGHT;
    this.phase = match.phase;
    if (this.duel) this.#referee();
    else if (live) this.#teach();
    this.#show();
  }

  // ---------------------------------------------------------------- the course

  #set(at) {
    this.at = at;
    this.fails = 0;
    this.passed = false;
    this.left = 0; // seconds of praise
    this.note = ''; // what was wrong
    this.noted = 0; // and for how much longer it is shown
    this.idle = 0;
    this.own = null; // the pupil's blow under way
    this.blow = null; // and the one that is over since this step
    this.sore = 0; // seconds since something was wrong with Kev
    this.line = this.stage.line; // where Kev's blow comes from
    this.#rest(READ);
    this.#mend(this.pupil);
    this.#mend(this.kev);
  }

  // A new round: a sword each, no deliveries, no feds, and on with the lesson where it was.
  #enter() {
    const { match, note, noted } = this;
    const { sim } = match;
    this.sim = sim;
    sim.arms = 'fists';
    for (const pad of sim.pads) pad.w = -1;
    sim.fedsStart = NEVER;
    for (const seat of match.seats) {
      seat.score = 0;
      seat.body.arm('sword');
    }
    if (this.rounds++ && match.phase === PHASE.COUNTDOWN) match.clock = TIMES.countdown - 1; // once was enough
    match.version++;
    this.#set(this.passed ? this.at + 1 : this.at);
    if (noted > 0) this.#explain(note);
  }

  #teach() {
    const { match, stage } = this;
    this.#measure();
    this.#read();
    this.#follow();
    if (!this.passed) {
      if (stage.line) this.#watch();
      else this.#look();
    }
    if (match.phase !== PHASE.FIGHT) return this.#mourn();
    this.#tend();
    this.noted = Math.max(0, this.noted - DT);
    if (!this.passed) return stage.keep?.(this);
    this.left -= DT;
    if (this.left > 0) return undefined;
    return this.at + 1 < STAGES.length ? this.#set(this.at + 1) : this.#begin();
  }

  // Somebody has died, which was the point only once. The next round comes by itself, and need not take that long.
  #mourn() {
    const { match } = this;
    if (!this.passed) this.#explain(this.pupil.alive ? HE_DIED : YOU_DIED);
    for (const seat of match.seats) seat.score = 0;
    match.clock = Math.max(match.clock, TIMES.over - 2.2);
    match.version++;
  }

  #pass() {
    this.passed = true;
    this.noted = 0;
    this.left = !this.stage.well ? 0 : this.#last() ? WELL : WELL * 0.7;
  }

  #fail(why) {
    this.fails++;
    this.idle = 0;
    this.#explain(this.stage.line && this.fails === PATIENT ? HE_WAITS : why);
  }

  #explain(why) {
    this.note = why;
    this.noted = AGAIN;
  }

  /** Is this the last part of its lesson? */
  #last() {
    return STAGES[this.at + 1]?.lesson !== this.stage.lesson;
  }

  #show() {
    const { match, passed, stage } = this;
    let text = stage.say;
    if (this.over || this.noted > 0) text = this.note;
    else if (this.duel) text = match.phase === PHASE.FIGHT && match.clock > AGAIN ? '' : stage.say; // nothing in the way of the fight
    else if (passed && stage.well) text = stage.well;
    else if (this.rounds === 1 && this.at === 0 && match.phase === PHASE.COUNTDOWN) text = HELLO;
    const step = this.over ? LESSONS : stage.lesson + (passed && !this.duel && this.#last() ? 1 : 0);
    if (text === this.say.text && step === this.say.step && this.over === this.say.done) return;
    this.say = { text, step, steps: LESSONS, done: this.over };
    this.changed++;
  }

  // ---------------------------------------------------------------- what the pupil does

  #measure() {
    const { pupil, kev, way } = this;
    const x = pupil.pelvis.x - kev.pelvis.x;
    const z = pupil.pelvis.z - kev.pelvis.z;
    this.gap = Math.hypot(x, z);
    if (this.gap < 1e-3) return;
    way[0] = x / this.gap;
    way[2] = z / this.gap;
  }

  // The events of this step in the words of the lessons.
  #read() {
    const { news, seen, pupil, kev, own, way } = this;
    const { input } = this.me;
    this.awake = input.buttons || input.mx || input.mz || pupil.act ? 0 : this.awake + DT;
    news.clear();
    for (const e of this.match.events) {
      if (e.f === pupil.id) {
        if (e.k === 'hit') news.add('hurt');
        else if (e.k === 'guard') news.add('broken');
        else if (e.k === 'throw') news.add('threw');
        else if (e.k !== 'butt') news.add(e.k); // block, parry, counter, clash, dodge, duck, leap, lean, aid, hyped
        if (e.k === 'block' && e.s) news.add('strong');
        if (e.k === 'dodge' && e.d[0] * way[0] + e.d[2] * way[2] < -0.6) news.add('closer');
        if (e.k === 'block' || e.k === 'parry' || e.k === 'guard') news.add('stopped');
      } else if (e.f === kev.id && e.by === pupil.id) {
        if (e.k === 'butt' || e.k === 'clash') news.add(e.k);
        else if (e.k === 'sever' && e.part === PART.HEAD) news.add('head');
        else if (e.k === 'hit' && own) {
          const place = e.neck ? PART_COUNT : e.part;
          own.parts |= 1 << place;
          if (own.place < 0) own.place = place;
        }
      }
    }
    if (pupil.act?.kind === 'slash' && pupil.act.born === this.sim.time) news.add('cut');
    // Of several ways to dodge only the last one counts.
    if (news.has('dodge') || news.has('duck')) for (const k of ['dodge', 'closer', 'duck', 'leap']) seen.delete(k);
    for (const k of news) seen.add(k);
  }

  // Follows the pupil's own blow until it is over. place: what it was meant for, or else what it hit first.
  #follow() {
    const { act } = this.pupil;
    const { own } = this;
    this.blow = null;
    if (own && (act !== own.act || act.phase === 'recover')) {
      this.own = null;
      if (own.act.aimed >= 0) own.place = own.act.aimed;
      if (own.act.phase !== 'windup') this.blow = own; // a feint is not a blow
    }
    if (act && act !== own?.act && act.phase !== 'recover' && (act.kind === 'slash' || act.kind === 'stab')) this.own = { act, parts: 0, place: -1 };
  }

  // A lesson in which Kev does nothing in particular.
  #look() {
    const verdict = this.stage.judge(this);
    this.idle += DT;
    if (verdict === true) this.#pass();
    else if (verdict) this.#fail(verdict);
    else if (this.idle > IDLE) this.#fail(BORED);
  }

  // ---------------------------------------------------------------- Big Kev

  /** Called by the match before every step of the fight, like that of any bot. */
  think() {
    const { him, me, match, pupil, kev, stage } = this;
    const { input } = him;
    still(input);
    input.buttons = 0;
    input.guard = null;
    if (match.phase !== PHASE.FIGHT || !pupil.alive || !kev.alive) return;
    this.#measure();
    input.target = pupil.id;
    input.yaw = Math.atan2(this.way[0], this.way[2]);
    me.input.target = kev.id;
    if (this.passed) return;
    stage.lend?.(this, me.input);
    if (stage.line) this.#spar(input);
    else if (stage.steer) stage.steer(this, input);
    else if (this.fails > 1) this.stroll(input, 0, STAND.to); // whoever cannot find him will be found
  }

  /** Walks, without hurry, until the pupil is between `from` and `to` metres away. */
  stroll(input, from, to) {
    const k = this.gap > to ? PACE : this.gap < from ? -PACE : 0;
    input.mx = this.way[0] * k;
    input.mz = this.way[2] * k;
  }

  /** He holds his sword in front of himself, and never parries with it. */
  shield(input) {
    input.buttons = BTN.BLOCK;
    this.kev.lastGuard = this.sim.time;
  }

  /** Keeps a guard up for whoever lets go of the button too soon, after a few failures. */
  steady(input) {
    if (this.fails >= PATIENT && this.mood === 'swing' && this.pupil.guard > 0) input.buttons |= BTN.BLOCK;
  }

  // He strikes. He comes within reach, draws his sword, shows it for a while, and lets go.
  #spar(input) {
    const { kev, pupil, stage, sim, gap } = this;
    const fit = (f) => f.controlled && f.rise >= 1 && f.stun <= 0 && f.weapon !== null;
    this.wait -= DT;
    if (this.mood !== 'rest' && !fit(kev)) this.#rest(1);
    if (this.mood === 'swing') return;
    this.stroll(input, STAND.from, STAND.to);
    if (gap > STAND.to && this.wait < -5) {
      this.wait = 0;
      this.#explain(COME);
    }
    if (this.mood === 'rest') {
      if (this.wait > 0 || gap > STAND.to || !fit(kev) || !fit(pupil)) {
        if (pupil.act) this.shield(input); // no hitting him in the meantime
        return;
      }
      this.#rest(DRAWN);
      this.#mend(pupil);
      this.mood = 'draw';
      this.line = stage.line;
      this.seen.clear();
    }
    if (kev.act?.kind === 'cock') kev.act.sure = true;
    const patient = this.fails >= PATIENT;
    const go = patient ? this.right || (this.wait < -WAITS.drawn && this.awake < WAITS.awake) : this.wait <= 0;
    input.ax = this.line.ax;
    input.ay = this.line.ay;
    if (go && kev.charge >= 1 && gap < NEAR + 0.2) {
      still(input);
      input.gestures.push({ kind: 'slash', ...this.line, yaw: input.yaw });
      this.mood = 'swing';
      this.wait = 0.4;
    } else {
      input.buttons = BTN.HOLD;
      if (!patient && this.wait < 0.1) sim.slow = this.#pace(); // time slows down just before he lets go
    }
  }

  /** How fast time runs while his blow comes. */
  #pace() {
    return Math.max(SLOWEST, this.stage.pace * EASIER ** this.fails);
  }

  // Follows his blow from the moment he lets go until it is over.
  #watch() {
    const { sim, stage, news } = this;
    const { act } = this.kev;
    const right = stage.begun(this);
    if (right && !this.right) this.moved = sim.time;
    this.right = right;
    if (this.mood !== 'swing') return;
    if (!this.swing) {
      if (act?.kind === 'slash') this.#soften(act);
      else if (this.wait <= 0) this.#rest(1);
    }
    if (!this.swing) return;
    if (act === this.swing && act.phase !== 'recover') {
      if (news.has('hurt')) this.lands = sim.time;
      if (act.phase === 'windup') this.#meet(act);
      sim.slow = this.#pace();
      return;
    }
    const verdict = this.seen.has('clash') && stage.key !== 'counter' ? NOT_NOW : stage.judge(this);
    if (verdict === true) this.#pass();
    else this.#fail((stage.button !== 'dodge' && this.#whiff()) || verdict);
    this.#rest(AGAIN);
  }

  // Why his blow has met nothing at all, in a lesson that is not about getting out of the way.
  #whiff() {
    const { seen } = this;
    if (seen.has('hurt') || seen.has('stopped') || seen.has('clash')) return null;
    return seen.has('dodge') || seen.has('duck') || seen.has('leap') ? DODGED : SHORT;
  }

  // All of the show and little of the harm.
  #soften(act) {
    this.swing = act;
    act.sure = true;
    act.heavy = this.stage.heavy === true;
    act.charge = act.heavy ? 1 : 0;
    act.m = { ...act.m, dmg: act.m.dmg * SOFT, heavy: 1 };
  }

  // The blow comes down when the right answer is under way: sooner for whoever is early, later for whoever needs longer.
  #meet(act) {
    const { sim, stage, moved, fails } = this;
    const { T } = act;
    const arrives = T.strike * MIDDLE;
    const planned = sim.time + T.windup - act.t + arrives;
    const more = stage.later ? stage.later(this) : -1;
    this.lands = planned;
    if (moved > this.met && planned - moved <= (fails < PATIENT ? (stage.help ?? 0) + 0.1 * fails : 9)) {
      this.met = moved;
      this.lands = moved + stage.fit;
      if (stage.key === 'counter') act.born = Math.min(act.born, moved - DT); // or it would not be an answer
    } else if (more >= 0) this.lands = Math.max(planned, sim.time + more + stage.fit);
    if (this.lands !== planned) T.windup = act.t + Math.max(0, this.lands - sim.time - arrives);
  }

  #rest(wait) {
    this.mood = 'rest'; // then 'draw' and 'swing'
    this.wait = wait; // seconds left of it
    this.swing = null; // his blow under way
    this.right = false; // is the pupil making the right move?
    this.moved = -1; // when they began to
    this.met = -1; // the last such moment the blow has been fitted to
    this.lands = 0; // when the blow lands
  }

  // ---------------------------------------------------------------- nobody dies in here

  // As good as new.
  #mend(f) {
    if (!f.alive) return;
    const short = f.lost.length > 0;
    while (f.lost.length) f.regrow();
    f.blood = 100;
    f.bleed = 0;
    f.inj.heal();
    f.hurt.fill(0);
    f.refresh();
    if (short) this.sim.emit({ k: 'doner', p: f.middle(), f: f.id });
  }

  // Keeps both going, with their swords in their hands and the floor clear.
  #tend() {
    const { pupil, kev, sim, stage } = this;
    if (!pupil.alive || !kev.alive) return;
    pupil.blood = Math.max(pupil.blood, 40);
    pupil.stamina = Math.max(pupil.stamina, 60);
    kev.blood = Math.min(100, Math.max(kev.blood, 60) + 15 * DT);
    kev.stamina = 100;
    // Nothing comes off him while he has something to show, and his head only when it is meant to.
    if (stage.line) kev.hurt.fill(-2);
    kev.hurt[PART.HEAD] = stage.key === 'heavy' && pupil.act?.heavy ? 0.97 : -3;
    kev.inj.harm[FORCE.DEEP][REGION.HEAD] = 0;
    this.sore = kev.lost.length || kev.bleed > 0 || kev.inj.wounds || kev.inj.gush ? this.sore + DT : 0;
    if (this.sore > 1.5) this.#mend(kev);
    for (const { body: f } of this.match.seats) if (f.controlled && !f.weapon && !f.act && f.hand && sim.time - (f.empty ?? -9) > 0.9) f.arm('sword');
    if (sim.items.length) for (const it of [...sim.items]) if (!it.flying && sim.time - it.born > 1.2) sim.discard(it);
  }

  /** Gives the pupil something to mend: `points` of one kind of force, all at once. */
  injure(region, force, points) {
    const { pupil, kev, sim } = this;
    const [cut, deep, crush] = [0, 1, 2].map((k) => (k === force ? points : 0));
    for (const n of pupil.inj.add(region, false, cut, deep, crush)) sim.emit({ k: 'injury', p: pupil.middle(), f: pupil.id, by: kev.id, j: n.bit, r: n.region, s: 0, o: -1 });
    pupil.refresh();
  }

  /** It was only straw. */
  behead() {
    const { pupil, kev, sim } = this;
    sim.sever(kev, PART.HEAD, kev.middle(), [...pupil.fr.f], pupil.id, pupil.w.id);
    sim.kill(kev, 'cut', pupil.id, pupil.w.id, true);
    return true;
  }

  // ---------------------------------------------------------------- and a real fight to end with

  #begin() {
    const { match, sim } = this;
    for (const { body: f } of match.seats) {
      this.#mend(f);
      f.stamina = 100;
      f.hype = 0;
      f.act = null;
      f.next = null;
      f.guard = 0;
      f.charge = 0;
      f.frozen = true;
      if (!f.weapon) f.arm('sword');
    }
    this.him.bot = this.rival;
    this.duel = true;
    sim.held = true;
    sim.fedsStart = sim.t + 60; // in case nobody can make up their mind
    match.phase = PHASE.COUNTDOWN;
    match.clock = TIMES.countdown - 3;
    match.version++;
  }

  // Best of one: whoever wins it wins the match, which then ends in the usual way.
  #referee() {
    const { match, me, him } = this;
    if (match.phase !== PHASE.ROUND_OVER) return;
    const winner = match.winner?.id === him.id ? him : me;
    winner.score = match.target;
    match.version++;
    this.#finish(winner === me ? WON : LOST);
  }

  #finish(text) {
    if (!this.duel) this.#mend(this.kev); // skipped: from now on he can be hurt like anybody else
    this.him.bot = this.rival;
    this.over = true;
    this.note = text;
  }
}
