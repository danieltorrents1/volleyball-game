// What the screen of a fight says: page and Roblox draw it, neither works anything out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PART, PART_COUNT, PHASE } from '../shared/constants.js';
import { BLANK, hudOf } from '../shared/hud.js';
import { INJURIES } from '../shared/injury.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { odd } from '../tools/roblox/stroll.js';

const all = Object.fromEntries(odd().map(({ name, said }) => [name, said]));
const looks = (state) => state.body.parts.map((p) => p.look);
const plates = (state) => state.body.parts.map((p) => p.plate);

test('somebody well: full bars, no note, no hint, the clock runs', () => {
  const { own, foe, clock, feds, prompt, judge, others } = all.well;
  assert.deepEqual([own.blood, own.breath, own.pale, own.spent, own.brave, own.full, own.note, own.spend], [1, 1, false, false, false, false, null, '']);
  assert.deepEqual(own.bolts, [0, 0, 0]);
  assert.equal(own.weapon.name, WEAPON_LIST[1].name);
  assert.deepEqual([own.weapon.away, own.weapon.ammo, own.weapon.toss], [false, '', '']);
  assert.deepEqual(looks(own), [...Array(PART_COUNT).fill('fine'), 'collar']);
  assert.deepEqual([foe, clock, feds, prompt, judge], [null, '0:43', '', null, null]);
  assert.deepEqual(others, [{ id: 1, blood: 1, dead: false }, { id: 2, blood: 0.33, dead: false }, { id: 3, blood: 0, dead: true }]);
});

test('with an arm off the arm is gone and what is left bleeds; whom one aims at has a name and a colour', () => {
  const { own, foe } = all['arm off'];
  assert.deepEqual(looks(own).flatMap((l, i) => (l === 'gone' ? [i] : [])), [PART.ARM_R, PART.FORE_R]);
  assert.ok(own.body.signs.some((s) => s.kind === 'drop'));
  assert.deepEqual([own.pale, own.blood, own.note.text, own.weapon.name], [true, 0.22, 'Bleeding', WEAPON_LIST[0].name]);
  assert.deepEqual([foe.name, foe.color, foe.blood, foe.open], ['Two', 'green', 1, false]);
});

test('dead, or not in it at all: nothing of oneself, whom one watches, and the clock goes on', () => {
  for (const name of ['dead', 'not in it']) {
    const { own, prompt, watching, clock } = all[name];
    assert.deepEqual([own, prompt, watching, clock], [null, null, 'Watching Two', '0:43']);
  }
});

test('first aid: how far one has got, a bandage on what is mended, and which key it is', () => {
  const { own, prompt } = all['first aid'];
  assert.deepEqual([own.note.kind, own.note.text, own.note.done, own.spent], ['aid', 'Bandaging', 0.5, true]);
  const mended = INJURIES.find((j) => j.bit === 1);
  assert.ok(own.body.signs.some((s) => s.kind === 'wrap' && s.region === mended.region));
  assert.deepEqual([prompt.cap, prompt.what, prompt.more, prompt.risky], ['E', 'Hold: first aid', 'Stand still for it', false]);
});

test('out in the streets with the weapon in the coat: it says so, and there are no clock, feds or faces', () => {
  const { own, clock, feds, others } = all['in the coat'];
  assert.deepEqual([own.weapon.key, own.weapon.name, own.weapon.where, own.weapon.away], ['knife', 'Kitchen Knife', 'In the coat', true]);
  assert.deepEqual([clock, feds, others], [null, '', []]);
});

test('Hype goes out bolt by bolt, armour shows on both, and only we know our own wounds and what is worn out', () => {
  const { own, foe, feds } = all.hyped;
  assert.deepEqual([own.brave, own.full, own.note.text], [true, true, 'Hyped!']);
  assert.deepEqual(own.bolts, [1, 1, 0.125]);
  assert.ok(plates(own).includes('dented') && plates(own).includes('whole'));
  assert.ok(plates(foe).includes('whole') && !plates(foe).includes('dented'));
  assert.deepEqual([foe.open, foe.full, foe.body.signs], [true, true, []]);
  assert.equal(feds, 'Feds!');
});

test('hints: what a key does right now, and none where nobody wants them', () => {
  const { full } = all;
  assert.deepEqual([full.own.spend, full.own.weapon.toss, full.prompt, full.feds], ['C', 'E', null, 'Feds in 12']);
  assert.deepEqual([full.own.weapon.ammo, full.own.weapon.empty], ['0', true]);
  assert.deepEqual(all.bending.prompt, { cap: 'E', what: `Bend down for it: ${WEAPON_LIST[5].name}`, more: 'Your back is open', risky: true });
  assert.deepEqual([all['before it starts'].prompt, all['before it starts'].clock], [null, '']);
  assert.deepEqual([all['by the clock'].prompt, all['by the clock'].clock], [null, '0:00']);
});

test('finish or spare: what each would bring, and what whoever lies there reads', () => {
  const [floor, heard, decides, far] = ['on the floor', 'heard', 'decides', 'too far'].map((n) => all[n].judge);
  assert.deepEqual([floor.title, floor.text, floor.left], ['You are beaten', 'Press anything to beg. Two decides. Leave now and your life is over.', 0.3]);
  assert.deepEqual([heard.text, heard.left], ['They heard you. The winner decides. Leave now and your life is over.', -1]);
  assert.deepEqual([decides.title, decides.finish.brings, decides.mercy.what, decides.mercy.brings, decides.far], ['Two is beaten', 'Their life is over. You get Kitchen Knife.', 'Spare', 'They live. You get Kitchen Knife.', false]);
  assert.equal(all.decides.prompt, null, 'one thing at a time');
  assert.deepEqual([far.title, far.finish.brings, far.mercy.what, far.far, far.left], ['They are beaten', 'Their life is over. They own nothing you lack.', 'Spare: step closer', true, 0]);
});

test('a body about which nothing has changed is the same one, so that nobody draws it again', () => {
  const me = { id: 1, pid: 1, name: 'One', color: 0, alive: true, blood: 90, stamina: 50, w: 1, ammo: 0, off: 0, doll: [0, 0, 0, 0, 0, 0, 0], wounds: 0, mended: 0, gush: 0, hype: 0, hyped: 0, aid: 0, slack: false, stun: false, kit: [0, 0, 0, 0], worn: [false, false, false, false] };
  const view = { phase: PHASE.FIGHT, t: 1, clock: 1, fedsStart: 99, fighters: [me] };
  const o = { target: null, grab: { act: null, w: 0, p: null }, verdict: null, keys: { grab: 'E', strike: '', hype: '' }, touch: false, helps: true, brave: false, players: [], streets: false, coat: null, watching: '', before: null };
  const first = hudOf(view, me, o);
  const second = hudOf(view, { ...me, blood: 40 }, { ...o, before: first });
  assert.equal(second.own.body, first.own.body);
  assert.notEqual(hudOf(view, { ...me, gush: 1 }, { ...o, before: second }).own.body, first.own.body);
  assert.equal(hudOf(view, me, { ...o, before: BLANK }).own.blood, 0.9);
});
