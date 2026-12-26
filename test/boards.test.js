// What the screens of the streets say: every board of every place in every state somebody can be in. Nothing is ever missing, every button that can be pressed works, and
// every reason why one cannot is the one the rules would give.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANDOS, DOORS, PARTS_OF_TOWN, PLACES, ROOM } from '../shared/town.js';
import { THINGS, gain } from '../shared/life.js';
import { SAYS } from '../shared/ring.js';
import { TOLD } from '../shared/streets.js';
import { boardsOf, flip, frame, hear, linesOf, meet, newSee, press, signsOf, use, useOf } from '../shared/boards.js';
import { HELLO, NOTICED, RUMOURS, SET_LINES, WHY, obituary, said } from '../shared/words.js';
import { SPOTS } from '../shared/indoors.js';
import { hasBoard } from '../shared/counters.js';
import { NUMBERED, PLAN } from '../shared/phone.js';
import { PAINTED } from '../shared/blocks.js';
import { COLORS } from '../shared/constants.js';
import { packSnapshot, readSnapshot } from '../shared/protocol.js';
import { PIECES, buyWear } from '../shared/wear.js';
import { Evening, known, thing } from './evening.js';

const ICONS = ['thing', 'body', 'wear', 'food', 'sign', 'face'];
const KINDS_OF_ITEM = ['head', 'text', 'row', 'bar', 'curve', 'mirror', 'map', 'grid'];
const TONES = ['', 'good', 'bad', 'gold', 'dim', 'safe', 'road'];
const text = (v, where) => assert.ok(typeof v === 'string' && !/undefined|null|NaN|\{|\}|\[object/.test(v), `${where}: ${v}`);

/** How far apart two colours are for the eye: 1 is the same, 21 is black on white. Words want 4.5. */
const lightness = (hex) => [0.2126, 0.7152, 0.0722].reduce((sum, share, i) => {
  const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return sum + share * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
}, 0);
const apart = (a, b) => (Math.max(lightness(a), lightness(b)) + 0.05) / (Math.min(lightness(a), lightness(b)) + 0.05);
const LETTERS = '#f4f1e8'; // on every sign, in both drawers

/** Has it the shape both drawers count on? */
function whole(board) {
  const { key } = board;
  if (board.color !== '') assert.ok(apart(board.color, LETTERS) >= 4.5, `${key}: nobody can read light letters on ${board.color}`);
  const buttons = [];
  const button = (b, where) => {
    assert.deepEqual(Object.keys(b).sort(), ['act', 'color', 'key', 'main', 'note', 'on', 'sign', 'text', 'why'], where);
    for (const k of ['text', 'note', 'sign', 'key', 'color', 'why']) text(b[k], `${where}.${k}`);
    assert.ok(b.text !== '' || b.color !== '' || b.sign !== '', `${where}: a button that says nothing`);
    if (b.act !== null) assert.equal(Object.keys(b.act).length, 1, where);
    buttons.push(b);
  };
  assert.deepEqual(Object.keys(board).sort(), ['color', 'face', 'foot', 'items', 'key', 'note', 'says', 'tabs', 'title', 'where']);
  for (const k of ['title', 'note', 'says', 'color']) text(board[k], `${key}.${k}`);
  assert.ok(board.title !== '' && ['side', 'low', 'middle'].includes(board.where), key);
  for (const b of [...board.tabs, ...board.foot]) button(b, key);
  if (board.tabs.length > 0) assert.equal(board.tabs.filter((b) => b.on).length, 1, `${key}: one tab is open`);
  const keys = board.items.map((i) => i.key);
  assert.equal(new Set(keys).size, keys.length, `${key}: two items of the same name among ${keys}`);
  for (const i of board.items) {
    const where = `${key}/${i.kind}/${i.key}`;
    assert.deepEqual(Object.keys(i).sort(), ['act', 'buttons', 'icon', 'key', 'kind', 'list', 'name', 'note', 'on', 'text', 'tone', 'value'], where);
    assert.ok(KINDS_OF_ITEM.includes(i.kind), where);
    assert.ok(TONES.includes(i.tone), `${where}: ${i.tone}`);
    for (const k of ['name', 'note', 'text']) text(i[k], `${where}.${k}`);
    assert.ok(i.value === -1 || (i.value >= 0 && i.value <= 1), `${where}: ${i.value}`);
    if (i.icon !== null) assert.ok(ICONS.includes(i.icon.kind), where);
    if (i.kind === 'curve') assert.ok(i.list.length > 9 && i.list.every((n) => n >= 0 && n <= 1), where);
    if (i.kind === 'mirror') assert.ok(i.list.length === 10 && i.list.every(Number.isInteger), where);
    if (i.kind === 'map') for (const m of i.list) assert.ok([m.x, m.z, m.yaw].every(Number.isFinite), where);
    if (i.kind === 'row') for (const f of i.list) for (const k of ['name', 'text', 'than']) text(f[k], where);
    for (const b of i.buttons) button(b, where);
  }
  return buttons;
}

/** Somebody at a page: a player of the streets and what their screen knows. */
function player(town, id, options) {
  const local = town.join(id, options);
  const see = newSee();
  const seen = { heard: 0, lines: 0 };
  const look = (dt = 0.1) => {
    meet(see, id, town.streets.seats.map((s) => ({ id: s.id, name: s.who.name, color: s.who.color, hat: s.who.hat, skin: s.who.skin, team: s.team })));
    if (local.mine !== null && local.mine !== look.mine) hear(see, { ...local.mine, m: 'mine' });
    look.mine = local.mine;
    see.town = local.town;
    for (; seen.heard < local.heard.length; seen.heard++) hear(see, { ...local.heard[seen.heard], m: 'tell' });
    for (; seen.lines < local.lines.length; seen.lines++) hear(see, { ...local.lines[seen.lines], m: 'talk' });
    const where = (f) => ({ x: f.pelvis.x, y: f.ground.y, z: f.pelvis.z, yaw: f.yaw, away: f.away, floor: f.floor, alive: f.alive });
    const f = local.body;
    const me = f === null ? { ...see.me, alive: false } : { ...where(f), blood: f.blood, lost: f.gone ?? 0, wounds: 0 };
    frame(see, { me, near: town.streets.seats.filter((s) => s.id !== id && s.body !== null).map((s) => ({ id: s.id, ...where(s.body) })), t: town.streets.clock }, dt);
    for (const b of boardsOf(see)) whole(b);
    for (const l of linesOf(see)) for (const k of ['text', 'note', 'tone']) text(l[k], `${l.key}.${k}`);
    for (const s of signsOf(see)) assert.ok([s.x, s.y, s.z].every(Number.isFinite) && s.text !== '', JSON.stringify(s));
    return see;
  };
  look.mine = null;
  const go = (p) => {
    local.body.place([p[0], p[1] + 0.14, p[2]], 0);
    town.pass(0.1);
    look();
  };
  /** Presses a button of the open board, and lets the rules answer. */
  const push = (find) => {
    const all = boardsOf(see).flatMap((b) => [...b.tabs, ...b.foot, ...b.items.flatMap((i) => i.buttons)]);
    const b = typeof find === 'function' ? all.find(find) : all.find((o) => o.text === find || o.note === find);
    assert.ok(b, `no button "${find}" among ${all.map((o) => o.text).join(', ')}`);
    assert.equal(b.why, '', `"${b.text}" is greyed out: ${b.why}`);
    const msg = press(see, b.act);
    if (msg !== null && msg.m === 'do') town.streets.ask(id, JSON.parse(JSON.stringify(msg)));
    town.pass(0.1);
    look();
    return b;
  };
  const press_ = () => {
    const msg = use(see);
    if (msg !== null) town.streets.ask(id, msg);
    town.pass(0.1);
    look();
  };
  return { local, see, look, go, push, use: press_, board: () => boardsOf(see)[0] ?? null };
}
const placeOf = (key) => PLACES.find((p) => p.key === key).p;

test('everything the rules can answer has words', () => {
  assert.deepEqual(Object.keys(WHY).sort(), [...TOLD.no].sort());
  const msg = { thing: 3, ps: 40, what: 'door', why: 'doners', who: 'Priya', id: 2, i: 1, by: 'Kemi', kind: 1, n: 3, name: [1, 2], crew: [1, 2], part: 'flats', pay: 60, door: 2, got: [3], flogged: [], pairs: 0, garm: null, cash: 9, graft: 4, skill: [{ w: 2, from: 0, to: 1 }], w: 2, nights: 2, wins: 3, kills: 0, spared: 1, lost: 20 };
  for (const k of [...TOLD.no, ...TOLD.one, ...TOLD.all, ...Object.keys(SAYS)]) {
    const s = said({ ...msg, m: 'tell', k, what: k === 'trained' ? 'legs' : 'door' });
    text(s.text, k);
    assert.ok(s.text.length > 3 || k === 'over', k);
    assert.equal(s.all, TOLD.all.includes(k) || s.all, k);
  }
  assert.equal(said({ m: 'tell', k: 'xyz' }).text, '');
});

test('enough to read, short and never the same twice', () => {
  const lines = [...Object.values(HELLO).flat(2), ...Object.values(NOTICED).flat(), ...RUMOURS];
  assert.ok(lines.length > 120);
  assert.equal(new Set(lines).size, lines.length);
  for (const l of lines) assert.ok(l.length < 120 && !/[^\x20-\x7e]/.test(l), l);
  assert.equal(SET_LINES.length, 14);
  for (const wins of [0, 1, 9]) for (const kills of [0, 2]) for (const spared of [0, 1, 7]) text(obituary({ name: 'Kemi', nights: 3, wins, kills, spared }), 'obituary');
  for (const p of PLACES) if (hasBoard(p.kind) && p.kind !== 'board') assert.equal(HELLO[p.key].length, 4, p.key);
});

test('every place in town has something to say, to anybody', () => {
  const town = new Evening({ crowd: 0 });
  const rich = known(9000, 'bat', 'vest', 'sword');
  rich.pairs = 4;
  rich.paid = 270;
  rich.life.graft = 400;
  rich.life.skill = rich.life.skill.map((_, w) => w * 40);
  rich.house = [2, 2, 2, 2, 2, 2];
  rich.stash = 1 << thing('axe');
  buyWear(rich, PIECES.find((p) => p.price > 0 && p.slot === 1).id, 0);
  const poor = known(3);
  poor.word = 1500;
  poor.life.graft = 1;
  const people = [player(town, 1, { save: rich, name: 'Kemi' }), player(town, 2, { save: poor, name: 'Yusuf' }), player(town, 3, { name: 'Bogdan' })];
  town.pass(0.5);
  for (const o of people) {
    for (const p of PLACES) {
      if (!hasBoard(p.kind)) continue;
      o.go(p.p);
      assert.equal(useOf(o.see)?.key, p.key, p.key);
      o.use();
      const first = o.board();
      assert.ok(first !== null, p.key);
      // Every tab, and every row that can be picked.
      for (let i = 0; i < Math.max(1, first.tabs.length); i++) {
        if (first.tabs.length > 0) press(o.see, o.board().tabs[i].act);
        const n = o.board().items.length;
        for (let k = 0; k < n; k++) {
          const row = o.board().items[k];
          if (!row || row.act === null || !row.act.open) continue;
          press(o.see, row.act);
          o.look();
          const swatch = o.board().items.find((it) => it.key === 'colors');
          if (swatch) press(o.see, swatch.buttons.at(-1).act);
          o.look();
        }
      }
      o.use(); // Use closes it
      assert.equal(o.board(), null, p.key);
    }
    for (const tab of ['map', 'work', 'crew', 'things', 'news']) {
      press(o.see, { open: { key: 'phone', tab, pick: [] } });
      o.look();
      assert.equal(o.board().key, 'phone');
    }
    flip(o.see, 'phone');
    assert.equal(o.board(), null);
  }
});

test('whatever can be pressed at a counter works, and whatever is greyed out the rules refuse as well', () => {
  const town = new Evening({ crowd: 0 });
  const o = player(town, 1, { save: known(700, 'bat', 'vest') });
  o.local.seat.save.life.graft = 60;
  o.local.seat.save.pairs = 1;
  town.pass(0.2);
  let pressed = 0;
  let refused = 0;
  const open = (key, tab) => {
    press(o.see, { open: { key, tab: '', pick: [] } });
    o.look();
    if (o.board().tabs.length > 0) press(o.see, o.board().tabs[tab].act);
    return o.board();
  };
  /** Presses one button: [number of the item, number of its button, or -1: the row itself and then the first button at the foot]. */
  const tries = (p, tab, [k, n]) => {
    // The same purse at every counter, and hungry. The same answer twice is an answer.
    Object.assign(o.local.seat.save, { cash: 700 });
    Object.assign(o.local.seat, { dirty: true, told: '', heard: [], job: null });
    o.local.body.blood = 50;
    o.go(p.p);
    let b = open(p.key, tab).items[k];
    if (!b) return;
    if (n < 0) {
      press(o.see, b.act);
      [b] = o.board().foot;
    } else b = b.buttons[n];
    // Putting on what one has on already changes nothing, and nobody needs to be told.
    if (!b || b.act === null || !b.act.say || b.why === 'You have it on') return;
    const before = o.local.heard.length;
    town.streets.ask(1, press(o.see, b.act));
    town.pass(0.1);
    const answers = o.local.heard.slice(before).filter((h) => TOLD.no.includes(h.k));
    const what = `${p.key}: "${b.text}" ${b.note} ${JSON.stringify(b.act)}`;
    if (b.why === '') assert.deepEqual(answers, [], what);
    else assert.equal(answers.length, 1, `${what} is greyed out ("${b.why}") but the rules did it`);
    if (b.why === '') pressed++;
    else refused++;
  };
  for (const p of PLACES) {
    if (!hasBoard(p.kind) || p.kind === 'cage' || p.kind === 'board') continue;
    o.go(p.p);
    const tabs = open(p.key, 0).tabs.length;
    for (let tab = 0; tab < Math.max(1, tabs); tab++) {
      const list = [];
      open(p.key, tab).items.forEach((it, k) => {
        it.buttons.forEach((b, n) => list.push([k, n]));
        if (it.act !== null) list.push([k, -1]);
      });
      for (const one of list) tries(p, tab, one);
    }
  }
  assert.ok(pressed > 60 && refused > 20, `${pressed} pressed, ${refused} refused`);
  console.log(`# ${pressed} pressed, ${refused} refused`);
});

test('a first evening on the screen: signs, a doner, a bat, home, tin and shelf', () => {
  const town = new Evening({ crowd: 0 });
  const o = player(town, 1, { name: 'Kemi' });
  town.pass(0.2);
  o.look();
  const top = () => linesOf(o.see).find((l) => l.where === 'top');
  assert.match(top().text, /^Walk with W A S D/);
  // Whoever lies on the floor has other things to think about.
  const signs = () => linesOf(o.see).filter((l) => l.key.startsWith('first')).length;
  assert.equal(signs(), 1);
  o.see.me.floor = 3;
  assert.equal(signs(), 0);
  o.see.me.floor = 0;
  o.see.lesson.walked = 9;
  o.look(8);
  assert.match(top().text, /^E does/);
  o.look(8);
  assert.match(top().text, /What is at home is safe/);
  o.look(8);
  assert.ok(o.see.lesson.n === 3);

  o.go(placeOf('doner'));
  o.use();
  o.push('Take it');
  assert.equal(o.board(), null, 'one walks off with the bag');
  const task = linesOf(o.see).find((l) => l.where === 'task');
  assert.equal(task.text, DOORS[0].name);
  const goal = signsOf(o.see).find((s) => s.kind === 'goal');
  assert.ok(goal.far && Math.hypot(goal.x - DOORS[0].p[0], goal.z - DOORS[0].p[2]) < 0.01);
  o.go(DOORS[0].p);
  assert.equal(useOf(o.see).text, 'Hand it over');
  o.local.seat.save.cash = 700;
  o.use();
  assert.ok(o.see.mine.save.cash > 720 && linesOf(o.see).find((l) => l.key === 'purse').note.startsWith('+'));

  o.go(placeOf('tools'));
  o.use();
  o.push((b) => b.act?.say?.thing === thing('bat'));
  assert.ok(o.see.mine.save.life.owned & (1 << thing('bat')));
  const home = BANDOS.find((b) => b.n === o.see.mine.home);
  o.go(home.door);
  assert.deepEqual([useOf(o.see).text, useOf(o.see).note], ['Go in', 'Home']);
  o.use();
  assert.equal(o.see.mine.at, `bando${home.n}`);
  const inside = (key) => {
    const [, s] = SPOTS.find((a) => a[0] === key);
    o.go([home.room[0] + s[0], home.room[1], home.room[2] + s[2]]);
    assert.equal(useOf(o.see).key, key);
  };
  inside('tin');
  o.use();
  o.push('Do it up');
  o.push((b) => b.note === 'Put in' && b.main);
  assert.ok(o.see.mine.save.tin > 100);
  o.use();
  inside('shelf');
  o.use();
  o.push('Put away');
  assert.equal(o.see.mine.save.stash, 1 << thing('bat'));
  o.push((b) => b.act?.say?.a === 'take');
  assert.equal(o.see.mine.save.stash, 0);
  o.use();
  for (const [key] of SPOTS) {
    inside(key);
    if (key === 'out') continue;
    o.use();
    assert.equal(o.board().key, key);
    o.use();
  }
  inside('out');
  o.use();
  assert.equal(o.see.mine.at, '');
});

test('shops do not stop the world: a step away, a blow or a weapon in the hand closes the board', () => {
  const town = new Evening({ crowd: 0 });
  const o = player(town, 1, { save: known(100, 'bat') });
  town.pass(0.2);
  const p = placeOf('tools');
  const opened = () => {
    o.go(p);
    o.use();
    assert.ok(o.board() !== null);
  };
  opened();
  o.go([p[0] + 3.5, p[1], p[2]]);
  assert.equal(o.board(), null, 'walked away');
  opened();
  o.local.body.blood -= 9;
  o.look();
  assert.equal(o.board(), null, 'hit');
  opened();
  o.local.body.away = false;
  o.look();
  assert.equal(o.board(), null, 'weapon out');
});

test('two people: named, called out, asked into a crew, talked to', () => {
  const town = new Evening({ crowd: 0 });
  const a = player(town, 1, { save: known(400, 'bat'), name: 'Kemi' });
  const b = player(town, 2, { save: known(90, 'sword'), name: 'Yusuf' });
  town.pass(0.2);
  a.go([0, 0, 14]);
  b.go([1, 0, 14]);
  a.look();
  assert.ok(signsOf(a.see).some((s) => s.kind === 'name' && s.text === 'Yusuf'));
  assert.equal(useOf(a.see).key, 'person');
  a.use();
  assert.equal(a.board().title, 'Yusuf');
  assert.equal(a.board().items.length, 3);
  a.push('Call out');
  b.look();
  assert.equal(b.board().key, 'call');
  b.push('No');
  assert.equal(b.board(), null);

  flip(a.see, 'talk');
  a.push('Nice trainers.');
  b.look();
  assert.ok(signsOf(b.see).some((s) => s.kind === 'bubble' && s.text === 'Nice trainers.'));
  for (let i = 0; i < 60; i++) b.look();
  assert.ok(!signsOf(b.see).some((s) => s.kind === 'bubble'), 'five seconds are enough');

  press(a.see, { open: { key: 'phone', tab: 'crew', pick: [4, 5, 2] } });
  a.push('Found it');
  assert.deepEqual(a.see.mine.save.crew.name, [4, 5]);
  flip(a.see, 'phone');
  a.go([0, 0, 14]);
  a.use();
  a.push('Into my crew');
  b.look();
  assert.equal(b.board().key, 'crewAsk');
  b.push('I am in');
  a.look();
  assert.deepEqual(b.see.mine.save.crew.name, [4, 5]);
  town.pass(3); // the list of everybody goes round every few seconds
  a.look();
  a.use();
  assert.equal(a.board().items.filter((i) => i.key.startsWith('call')).length, 0, 'no fight among friends');
});

test('on the floor, and the end of a life', () => {
  const town = new Evening({ crowd: 0 });
  const o = player(town, 1, { save: known(400, 'bat', 'vest') });
  town.pass(0.2);
  o.look();
  o.see.me.floor = 3;
  hear(o.see, { m: 'tell', k: 'beaten', who: 'Yusuf', id: 2 });
  const [down] = boardsOf(o.see);
  whole(down);
  assert.equal(down.key, 'floored');
  assert.match(down.title, /Yusuf/);
  assert.match(down.items[0].name, /let you go, or finish you/);
  assert.match(down.items[1].note, /400 Ps/);
  hear(o.see, { m: 'tell', k: 'over', who: 'Yusuf', w: 2, nights: 3, wins: 9, kills: 0, spared: 4, lost: 400 });
  const [over] = boardsOf(o.see);
  whole(over);
  assert.equal(over.key, 'over');
  press(o.see, over.foot[0].act);
  o.see.me.floor = 0;
  assert.deepEqual(boardsOf(o.see), []);
});

test('the clock of the town reaches every screen, however long the evening', () => {
  const town = new Evening({ crowd: 0 });
  player(town, 1);
  town.pass(0.2);
  for (const clock of [3, 65.5, 66, 4000, 86400]) {
    const s = readSnapshot(packSnapshot(town.streets.sim, { tick: 1, round: 1, phase: town.streets.phase, clock, birds: [] }));
    assert.ok(Math.abs(s.clock - clock) < 0.01, `${clock} s arrives as ${s.clock}`);
  }
});

test('the map shows everything there is, inside its edges', () => {
  assert.ok(PLAN.length > 30 && PLAN.every((b) => b.x0 < b.x1 && b.z0 < b.z1));
  assert.equal(NUMBERED.length, PLACES.filter((p) => hasBoard(p.kind)).length);
  assert.ok(PARTS_OF_TOWN.every((a) => a.wall.p.length === 3));
  assert.equal(typeof ROOM.shelf[0], 'number');
  assert.ok(THINGS.every((t) => t.name !== '') && typeof gain === 'function');
});

test('a crew of any colour has a sign one can read', () => {
  assert.equal(PAINTED.length, COLORS.length);
  PAINTED.forEach((hex, i) => assert.ok(apart(hex, LETTERS) >= 4.5, `${COLORS[i].key}: ${apart(hex, LETTERS).toFixed(1)}`));
});
