// Learning to fight, played by scripted pupils: a perfect one, slow ones, one who does nothing at all, and one who gets
// everything wrong first.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Bot } from '../shared/bots.js';
import { BTN, DT, PART, PHASE } from '../shared/constants.js';
import { Drill, WORDS } from '../shared/drill.js';
import { Match } from '../shared/match.js';
import { LINES, SIDE } from './duel.js';

const MIDDLE = 0.48; // share of a cut after which the blade arrives
const TO_RIGHT = { kind: 'slash', ax: -0.5, ay: 0.32, bx: 0.5, by: 0.32 };
const texts = new Set(); // everything Big Kev has said in here

/** A drill and somebody who takes it: play(pupil) is asked before every step what to press. */
class Lesson {
  constructor(play = () => {}) {
    this.match = new Match({ mode: 'last', target: 3, map: 'shop', arms: 'blades', seats: [{ id: 1 }, { id: 2, bot: 0 }] });
    this.drill = new Drill(this.match, 1);
    this.play = play;
    this.t = 0;
    this.least = 100; // the pupil's blood at its lowest
    this.deaths = 0; // of the pupil
    this.log = [];
    this.down = []; // buttons being held: [bits, until, extra]
    this.blow = null; // Kev's blow under way
    this.let = 0; // when he let go
    this.hear();
  }

  get key() { return this.drill.stage.key; }
  get input() { return this.match.seat(1).input; }
  get me() { return this.match.seat(1).body; }
  get kev() { return this.match.seat(2).body; }

  hear() {
    const { say, changed } = this.drill;
    if (this.heard === changed) return;
    this.heard = changed;
    texts.add(say.text);
    this.log.push(`${this.t.toFixed(2)} ${say.step} ${say.text}`);
  }

  step() {
    const { input, me, kev, match, drill } = this;
    const x = kev.pelvis.x - me.pelvis.x;
    const z = kev.pelvis.z - me.pelvis.z;
    this.gap = Math.hypot(x, z);
    this.ahead = [x / this.gap, z / this.gap];
    Object.assign(input, { mx: 0, mz: 0, buttons: 0, guard: null, target: kev.id, yaw: Math.atan2(x, z) });
    const { act } = kev;
    const coming = act?.kind === 'slash' && (act.phase === 'windup' || (act.phase === 'strike' && act.t < act.T.strike * MIDDLE));
    if (coming && act !== this.blow) {
      this.blow = act;
      this.let = this.t;
      this.answered = false;
    }
    this.left = coming ? (act.phase === 'windup' ? act.T.windup : 0) - act.t + act.T.strike * MIDDLE : 9; // until it lands
    this.down = this.down.filter((d) => d[1] > this.t + 1e-6);
    for (const [bits, , extra] of this.down) this.press(bits, extra);
    if (match.phase === PHASE.FIGHT && me.alive && kev.alive) this.play(this);
    match.step();
    drill.step();
    this.t += DT;
    this.hear();
    if (!drill.duel && !drill.over) {
      this.least = Math.min(this.least, this.me.blood);
      if (match.events.some((e) => e.k === 'die' && e.f === this.me.id)) this.deaths++;
    }
  }

  /** Plays on until `done` or for `secs` seconds; returns whether it was done. */
  until(done, secs) {
    for (let i = secs / DT; i > 0; i--) {
      if (done()) return true;
      this.step();
    }
    return done();
  }

  /** On to the lesson `key`, over those before it. Second halves have to be earned. */
  reach(key) {
    this.until(() => this.match.phase === PHASE.FIGHT, 5);
    const first = { cut: 'walk', leg: 'arm' }[key] || key;
    while (this.key !== first && !this.drill.over) this.drill.skip();
    const { play } = this;
    this.play = perfect;
    assert.ok(this.until(() => this.key === key, 9), `never got to ${key}`);
    this.play = play;
    this.down = [];
    return this;
  }

  press(bits, extra) {
    this.input.buttons |= bits;
    Object.assign(this.input, extra);
  }

  hold(bits, secs, extra) {
    this.down.push([bits, this.t + secs, extra]);
    this.press(bits, extra);
  }

  /** The button tapped again and again, `every` so many seconds. */
  tap(bit, every, extra) {
    if (!this.down.length && this.t % every < DT) this.hold(bit, 0.08, extra);
  }

  walk(k) {
    this.input.mx = this.ahead[0] * k;
    this.input.mz = this.ahead[1] * k;
  }

  /** The stick to the pupil's right. */
  get aside() {
    const { r } = this.me.fr;
    return { mx: r[0], mz: r[2] };
  }

  /** A tap on a part of him, as the finger sees it. */
  on(part) {
    const { pelvis, parts } = this.kev;
    const b = parts[part];
    return { kind: 'tap', ax: (b.z - pelvis.z) * this.ahead[0] - (b.x - pelvis.x) * this.ahead[1], ay: b.y - pelvis.y };
  }

  strike(line) {
    if (!this.me.act) this.input.gestures.push({ ...line, yaw: this.input.yaw });
  }

  /** Walks up to him and hits him, without weight or with it. */
  hit(line, heavy = false) {
    if (this.gap > 1.7) this.walk(0.8);
    else if (!heavy) this.strike(line);
    else if (this.me.charge < 1) this.press(BTN.HOLD, { ax: line.ax, ay: line.ay });
    else this.input.gestures.push({ ...line, yaw: this.input.yaw });
  }

  /** Once for every blow of his: is this the moment, `before` seconds before it lands? */
  now(before) {
    if (this.answered || this.kev.act !== this.blow || this.left > before) return false;
    this.answered = true;
    return true;
  }
}

/** The right answer to every lesson. The fight at the end is left to a good bot. */
const RIGHT = {
  walk: (p) => p.walk(1),
  cut: (p) => p.hit(LINES.chestR),
  arm: (p) => p.hit(p.on(PART.ARM_R)),
  leg: (p) => p.hit(p.on(PART.THIGH_L)),
  heavy: (p) => p.hit(LINES.neckR, true),
  block: (p) => p.press(p.kev.act ? BTN.BLOCK : 0),
  cover: (p) => p.press(p.kev.act ? BTN.BLOCK : 0, { guard: SIDE.right }),
  parry: (p) => p.now(0.12) && p.hold(BTN.BLOCK, 0.1),
  step: (p) => p.now(0.24) && p.hold(BTN.LEAP, 0.08, p.aside),
  duck: (p) => p.now(0.2) && p.hold(BTN.LEAP, 0.08),
  hop: (p) => p.now(0.36) && p.hold(BTN.LEAP, 0.5),
  counter: (p) => p.now(0.13) && p.strike(TO_RIGHT),
  butt: (p) => (p.gap > 0.95 ? p.walk(0.6) : p.tap(BTN.GRAB, 0.3)),
  aid: (p) => (p.gap > 1.4 ? p.press(BTN.GRAB) : p.walk(-1)),
  hype: (p) => p.tap(BTN.HYPE, 0.3),
  fight: (p) => {
    p.fighter ||= new Bot({ level: 3, seat: p.match.seat(1), seed: 5 });
    if (p.drill.duel) p.fighter.think(p.match);
  },
};
const perfect = (p) => p.drill.passed && !p.drill.duel || RIGHT[p.key](p);

test('a perfect pupil is through in a minute and a half, unharmed, and wins the fight at the end', () => {
  const p = new Lesson(perfect);
  const { drill, match } = p;
  assert.deepEqual([drill.say.step, drill.say.steps, drill.say.done], [0, 14, false]);
  let last = 0;
  assert.ok(p.until(() => {
    assert.ok(drill.say.step >= last && drill.say.step <= 14, 'the dots only ever go up');
    last = drill.say.step;
    return drill.over;
  }, 150), `stuck at ${p.key}`);
  // The lessons always take the same time, the fight at the end is one: anything from twenty seconds to fifty.
  const free = +p.log.find((l) => l.split(' ')[1] === '13').split(' ')[0];
  assert.ok(free < 75 && p.t < free + 60, `the lessons took ${free}, everything ${p.t}`);
  assert.ok(p.least > 90 && p.deaths === 0);
  assert.ok(drill.say.done && last === 14);
  // The match ends in the usual way, with the pupil on top.
  assert.ok(p.until(() => match.phase === PHASE.MATCH_OVER, 6));
  assert.equal(match.winner.id, 1);
});

test('the same pupil gets the same lesson, to the last step', () => {
  const [a, b] = [0, 1].map(() => {
    const p = new Lesson(perfect);
    p.until(() => p.drill.over, 150);
    return p.log;
  });
  assert.deepEqual(a, b);
});

test('people who take their time get through as well', () => {
  // They react to his letting go, a while later, with what would have been the right move.
  for (const late of [0.25, 0.5, 0.8]) {
    const p = new Lesson((o) => {
      if (!o.drill.stage.line) return perfect(o);
      const { now } = o;
      o.now = () => !o.answered && o.blow && o.t - o.let >= late && (o.answered = true);
      if (!o.drill.passed) RIGHT[o.key](o);
      o.now = now;
      return undefined;
    });
    assert.ok(p.until(() => p.drill.over, 240), `${late} s: stuck at ${p.key}`);
    assert.equal(p.deaths, 0);
  }
});

test('whoever does nothing is neither killed nor taken any further, and can skip everything', () => {
  const p = new Lesson();
  const { drill, match } = p;
  p.until(() => match.phase === PHASE.FIGHT, 5);
  const seen = [];
  while (!drill.over) {
    const { at } = drill;
    seen.push(p.key);
    if (p.key === 'fight') break;
    p.until(() => false, p.key === 'walk' ? 9 : 25);
    assert.equal(drill.at, at, `${p.key} was passed by doing nothing`);
    drill.skip();
  }
  assert.deepEqual(seen, ['walk', 'arm', 'heavy', 'block', 'cover', 'parry', 'step', 'duck', 'hop', 'counter', 'butt', 'aid', 'hype', 'fight']);
  assert.ok(p.deaths === 0 && p.least >= 40 && match.round === 1);
  // Losing the fight at the end is an end as well.
  assert.ok(p.until(() => drill.over, 90));
  assert.ok(drill.say.done && match.winner.id === 2);
  drill.skip();
  drill.step();
  assert.ok(drill.over);
  // And it can be skipped before it has begun, or halfway through: he is an ordinary bot then.
  for (const wait of [0, 8]) {
    const q = new Lesson().reach('fight');
    q.until(() => false, wait);
    q.drill.skip();
    assert.ok(q.drill.over && q.drill.say.text === '' && q.match.seat(2).bot instanceof Bot);
  }
});

test('the button each lesson is about can be pointed out', () => {
  const p = new Lesson();
  const { drill } = p;
  const buttons = {};
  while (!drill.over) {
    if (drill.button) buttons[p.key] = drill.button;
    drill.skip();
  }
  assert.deepEqual(buttons, { block: 'block', cover: 'block', parry: 'block', step: 'dodge', duck: 'dodge', hop: 'dodge', butt: 'grab', aid: 'grab', hype: 'hype' });
  assert.equal(drill.button, null);
});

test('he stops hitting whoever has put the phone down', () => {
  const p = new Lesson().reach('parry');
  p.until(() => false, 30);
  let hits = 0;
  p.until(() => {
    hits += p.match.events.some((e) => e.k === 'hit' && e.f === p.me.id);
    return false;
  }, 30);
  assert.equal(hits, 0);
});

/** What does not count, by lesson, and what he has to say about it. */
const guard = (p) => p.press(p.kev.act ? BTN.BLOCK : 0);
const duck = (p) => p.now(0.2) && p.hold(BTN.LEAP, 0.08);
const back = (p) => p.walk(-1);
const hopBack = (p) => p.now(0.3) && p.hold(BTN.LEAP, 0.08, { mx: -p.ahead[0], mz: -p.ahead[1] });
const WRONG = {
  cut: { 'a stab': [(p) => p.hit(LINES.chest), /a stab/], 'from too far away': [(p) => (p.gap < 2.7 ? back(p) : p.strike(LINES.chestR)), /Too far/] },
  arm: { 'the chest': [(p) => p.hit(LINES.chest), /his chest/], 'the legs': [(p) => p.hit(LINES.legs), /his leg/] },
  leg: { 'the chest': [(p) => p.hit(LINES.chest), /his chest/], 'the arm': [(p) => p.hit(LINES.arm), /his (weapon|off) arm/] },
  heavy: { 'a light cut': [(p) => p.hit(LINES.neckR), /Too light/], 'the legs': [(p) => p.hit(LINES.legs, true), /Higher up/] },
  block: { 'too late': [(p) => p.kev.act?.phase === 'recover' && p.press(BTN.BLOCK), /before he swings/], 'a step back': [hopBack, /dodged/], 'walking off': [(p) => p.kev.act?.kind === 'slash' && back(p), /cannot reach/] },
  cover: { 'the middle': [guard, /Straight through/], 'the left': [(p) => p.press(BTN.BLOCK, { guard: SIDE.left }), /Other side/], 'the middle, well timed': [(p) => p.now(0.12) && p.hold(BTN.BLOCK, 0.3), /Straight through/] },
  parry: { 'a guard held all along': [guard, /Too early/], 'a step back': [hopBack, /dodged/], 'nothing at all': [() => {}, /red ring/] },
  step: { 'a duck': [duck, /a duck/], 'a guard': [guard, /Not with the sword/], 'towards him': [(p) => p.now(0.24) && p.hold(BTN.LEAP, 0.08, { mx: p.ahead[0], mz: p.ahead[1] }), /not into his arms/] },
  duck: { 'a step': [(p) => p.now(0.24) && p.hold(BTN.LEAP, 0.08, p.aside), /a step/], 'a guard': [guard, /Not with the sword/] },
  hop: { 'a duck': [duck, /a duck/], 'a guard': [guard, /goes for your legs/] },
  counter: { 'the other way': [(p) => p.now(0.13) && p.strike(LINES.chestR), /Other way/], 'a parry': [(p) => p.now(0.12) && p.hold(BTN.BLOCK, 0.3), /No guard/] },
  butt: { 'cutting at his guard': [(p) => p.hit(LINES.chestR), /all day/], 'from too far away': [(p) => (p.gap < 1.4 ? back(p) : p.tap(BTN.GRAB, 1)), /Too far/] },
  aid: { 'a tap, which is a throw': [(p) => p.gap > 1.4 && p.tap(BTN.GRAB, 1), /a throw/], 'a headbutt': [(p) => (p.gap > 0.95 ? p.walk(1) : p.tap(BTN.GRAB, 1)), /Not his head/] },
};

test('every lesson turns down the wrong move, says why, and then takes the right one', () => {
  for (const [key, moves] of Object.entries(WRONG)) {
    for (const [name, [move, why]] of Object.entries(moves)) {
      const what = `${key}: ${name}`;
      const p = new Lesson((o) => o.drill.passed || move(o)).reach(key);
      const { drill } = p;
      const { at, stage } = drill;
      assert.ok(p.until(() => drill.say.text !== stage.say, 14), `${what}: nothing happened`);
      assert.ok(drill.at === at && !drill.passed, `${what} was good enough`);
      assert.match(drill.say.text, why, what);
      p.play = perfect;
      assert.ok(p.until(() => drill.at !== at || drill.passed, 14), `${what}: the right move did not count afterwards`);
      assert.equal(p.deaths, 0, what);
    }
  }
});

test('there is more than one right way', () => {
  const ways = {
    arm: (p) => p.hit(LINES.arm), // a cut
    leg: (p) => p.hit(LINES.legs), // the same
    heavy: (p) => p.hit(LINES.neckL, true), // from the other side
    block: (p) => p.now(0.12) && p.hold(BTN.BLOCK, 0.3), // a parry
    step: (p) => p.now(0.24) && p.hold(BTN.LEAP, 0.08, { mx: -p.aside.mx, mz: -p.aside.mz }), // to the left
  };
  for (const [key, play] of Object.entries(ways)) {
    const p = new Lesson(play).reach(key);
    const { drill } = p;
    assert.ok(p.until(() => drill.passed, 9), key);
    assert.equal(drill.fails, 0, key);
  }
});

test('whoever is hopeless at it needs no more than the right button in the end', () => {
  const mash = (bit, extra) => (p) => p.tap(bit, 0.5, extra?.(p));
  const forwards = (p) => ({ mx: p.ahead[0], mz: p.ahead[1] });
  const clumsy = {
    cut: (p) => p.hit(LINES.chest),
    arm: (p) => p.hit(LINES.chestR),
    leg: (p) => p.hit(LINES.chest),
    heavy: (p) => p.hit(LINES.chestR),
    block: mash(BTN.BLOCK),
    cover: mash(BTN.BLOCK),
    parry: mash(BTN.BLOCK),
    step: mash(BTN.LEAP),
    duck: mash(BTN.LEAP, forwards),
    hop: mash(BTN.LEAP, forwards),
    counter: (p) => p.t % 0.8 < DT && p.strike(LINES.neckR),
    butt: mash(BTN.GRAB),
    aid: mash(BTN.GRAB),
  };
  for (const [key, play] of Object.entries(clumsy)) {
    const p = new Lesson(play).reach(key);
    const { drill } = p;
    const { at } = drill;
    assert.ok(p.until(() => drill.at !== at || drill.passed, 90), `${key}: stuck after ${drill.fails} failures`);
    assert.equal(p.deaths, 0, key);
  }
});

test('a death is no end: a new round, and the same lesson again', () => {
  for (const key of ['cut', 'leg', 'block', 'parry', 'aid', 'hype']) {
    for (const victim of ['me', 'kev']) {
      const p = new Lesson().reach(key);
      const { drill, match } = p;
      const { at } = drill;
      p.until(() => false, 1);
      const { sim, round } = match;
      sim.kill(p[victim], 'cut', victim === 'me' ? p.kev.id : p.me.id, 2);
      p.step();
      assert.equal(match.phase, PHASE.ROUND_OVER);
      const said = drill.say.text;
      assert.notEqual(said, drill.stage.say);
      assert.ok(p.until(() => match.sim !== sim && match.phase === PHASE.FIGHT, 5), `${key}: no new round`);
      assert.ok(match.round === round + 1 && drill.at === at && !drill.passed);
      assert.ok(match.seats.every((s) => s.score === 0 && s.body.weapon.w.key === 'sword'));
      p.play = perfect;
      assert.ok(p.until(() => drill.at !== at, 14), `${key}: not to be done after a death`);
    }
  }
});

test('his straw head comes off once, and that counts', () => {
  const p = new Lesson(perfect).reach('heavy');
  const { drill, match } = p;
  assert.ok(p.until(() => match.phase === PHASE.ROUND_OVER, 9));
  assert.ok(drill.passed && drill.say.step === 3);
  assert.ok(p.until(() => match.phase === PHASE.FIGHT, 5));
  assert.equal(p.key, 'block');
  // Before that lesson the very same blow does him no lasting harm.
  const q = new Lesson((o) => o.hit(LINES.neckR, true)).reach('arm');
  q.until(() => false, 8);
  assert.ok(q.match.round === 1 && q.kev.alive);
});

test('nothing distracts from the lesson: no deliveries, no feds, a clear floor, and swords that come back', () => {
  const p = new Lesson((o) => o.gap > 1.4 && o.tap(BTN.GRAB, 2)).reach('arm');
  const { sim } = p.match;
  p.until(() => {
    assert.ok(sim.items.length < 3 && sim.pads.every((pad) => pad.w < 0) && !sim.raided);
    return false;
  }, 60);
  p.play = () => {};
  p.until(() => false, 3);
  assert.ok(p.me.weapon && p.kev.weapon && sim.items.length === 0);
});

after(() => {
  // Short enough for the sign, whatever the controls are called, and nothing in it that nobody can read.
  for (const text of texts) {
    if (!text) continue;
    for (const words of Object.values(WORDS)) {
      const line = text.replace(/\{(\w+)\}/g, (_, k) => {
        assert.ok(words[k], `unknown control in "${text}"`);
        return words[k];
      });
      assert.ok(line.length <= 62, `${line.length} characters: ${line}`);
      assert.match(line, /^[A-Z][\x20-\x7e]*[.]$/);
    }
  }
});
