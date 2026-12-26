// What is said about what has just happened in a fight: page and Roblox show it, neither works anything out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLORS, PHASE } from '../shared/constants.js';
import { MAPS } from '../shared/maps.js';
import { News } from '../shared/news.js';
import { BANNERS, BEHEADED, CALLS, ENDS, PLEAS } from '../shared/words.js';
import { gossip } from '../tools/roblox/stroll.js';

const all = gossip();
const told = (name) => all.filter((o) => o.name === name).map((o) => o.list);
const kinds = (list) => list.map((n) => n.to);

test('a word stands where it happened, good or bad for us, and what has nothing to do with us gets none', () => {
  const [ours, theirs] = told('last 3 parry');
  assert.deepEqual(ours.find((n) => n.to === 'word'), { to: 'word', text: CALLS.clean, p: [1, 1, 1], tone: 'good' });
  assert.deepEqual(theirs, [], 'an ordinary parry of somebody else');
  assert.deepEqual(told('last 3 injury').map((l) => [l[0].text, l[0].tone]), [['Tendon!', 'bad'], ['Artery!', 'good'], [CALLS.loose, 'bad']]);
  assert.deepEqual(told('last 3 butt').map((l) => l.filter((n) => n.to === 'word').map((n) => `${n.text} ${n.tone}`)), [['Clonk! plain'], ['Straight through! bad'], []]);
  assert.deepEqual(told('last 3 sever').map((l) => l.map((n) => n.text)), [[CALLS.arm], [CALLS.leg], []], 'a head is news of its own');
  assert.equal(told('last 3 beg')[0][0].text, PLEAS[0], 'after the fifth it starts again');
});

test('the feed: who, whom, a picture, and the same in words for whoever has none', () => {
  const [left, head, river] = told('last 3 die');
  assert.deepEqual(left, [], 'whoever has left was not beaten by anybody');
  assert.deepEqual(head[0], { to: 'feed', killer: { name: 'Two', color: COLORS[3].key }, victim: { name: 'Three', color: COLORS[5].key }, icon: 'sword', head: true, how: 'Head gone', words: 'Head gone' });
  assert.deepEqual([river[0].killer, river[0].icon, river[0].how, river[0].words], [null, 'thames', '', ENDS.thames]);
  assert.deepEqual(told('last 3 spare').map(([n]) => [n.icon, n.how, n.killer === null]), [['spared', 'Spared', false], ['spared', 'Got away', true], ['spared', 'Spared', false]]);
});

test('counting down once for every number, then off we go; a banner, a sound and the chart when it is over', () => {
  assert.deepEqual([kinds(told('last 0')[0]), kinds(told('last 4')[0])], [['chart'], []], 'nothing twice');
  assert.deepEqual(told('last 1')[0].map((n) => n.text ?? n.name), ['3', 'count']);
  assert.deepEqual(told('last 3')[0].slice(1).map((n) => n.text ?? n.name), ['FIGHT', 'fight']);
  const [chart, banner, sound] = told('last 8')[0];
  assert.deepEqual(chart.rows[0], { text: 'Off arm: bled out: leg', who: 'Two, Baseball Bat' }, 'the last straw first');
  assert.deepEqual([banner.text, banner.sub, banner.color, banner.big, sound.name], ['Two', 'takes the round', COLORS[3].key, true, 'lose']);
  assert.ok(told('last 10')[0][0].rows.length <= 6);
  assert.deepEqual(told('last 11')[0].map((n) => n.name ?? n.text ?? n.rows.length), [0, 'beaten', 'Two wins!']);
  assert.deepEqual(told('teams 8')[0][1].text, 'Norf Side');
  assert.deepEqual([told('ladder 3')[0].at(-1).sub, told('ladder 4')[0].at(-1).sub, told('ladder 7')[0].at(-1).sub].map((s) => s.split(':')[0]), ['This stop', 'This stop', 'Back a stop']);
});

test('out in the streets nobody is told across the screen what stands at the top anyway', () => {
  for (const what of ['beat', 'spare']) for (const list of told(`streets 3 ${what}`)) assert.ok(list.every((n) => n.to !== 'banner'));
  assert.ok(told('last 3 beat')[0].some((n) => n.to === 'banner'));
});

test('One Life: the banner after the night says how it ended for us, or what we have decided', () => {
  const people = [{ id: 1, name: 'One', color: 1, team: -1, score: 0 }, { id: 2, name: 'Two', color: 3, team: -1, score: 0 }];
  const view = { fighters: [{ id: 1, me: true, alive: true, hand: 1, w: 1 }], phase: PHASE.FIGHT, clock: 9 };
  const night = (events, won) => {
    const news = new News();
    const o = { meId: 1, whose: (id) => people[id - 1] ?? null, players: people, winner: won === 0 ? null : { id: won, team: -1 }, mode: 'life', target: 1, streets: false, now: 1 };
    for (const e of events) news.event(e, view, o);
    const { text, sub } = news.frame({ ...view, phase: PHASE.ROUND_OVER, clock: 0 }, o).find((n) => n.to === 'banner');
    return `${text}. ${sub}`;
  };
  const end = (k, f, by) => ({ k, f, by, p: [0, 1, 0], w: 1, how: 'cut', head: 0, part: 1, r: -1, n: 0 });
  assert.equal(night([end('die', 2, 1)], 1), 'You made it. Two is finished');
  assert.equal(night([end('spare', 2, 1)], 1), 'You made it. You let Two go');
  assert.equal(night([], 1), 'You made it. Home before the night bus');
  assert.equal(night([end('spare', 1, 2)], 2), 'Spared. You live, one thing lighter');
  assert.equal(night([end('die', 1, 2)], 2), 'Finished. This life is over');
  assert.equal(night([], 2), 'Two. comes through the night');
  assert.equal(night([], 0), 'Nobody left. Everybody goes home');
});

test('the announcer does not talk all the time, but who has won is always said', () => {
  const people = [1, 2, 3].map((id) => ({ id, name: `P${id}`, color: id, team: -1, score: 0 }));
  const whose = (id) => people[id - 1] ?? null;
  const news = new News();
  const said = (now, head) => news.event({ k: 'die', f: 2, by: 3, p: [0, 0, 0], w: 2, how: 'cut', head, part: 0, r: -1 }, { fighters: [], phase: PHASE.FIGHT }, { meId: 1, whose, players: people, winner: null, mode: 'last', target: 3, streets: false, now })
    .filter((n) => n.to === 'voice').map((n) => n.text);
  assert.deepEqual([said(0, 1), said(1, 1), said(3, 1)], [[BEHEADED[0]], [], [BEHEADED[2]]]);
  const o = { meId: 1, whose, players: people, winner: { id: 1, team: -1 }, mode: 'last', target: 3, streets: false, now: 3.1 };
  assert.deepEqual(news.frame({ phase: PHASE.MATCH_OVER, clock: 0, fighters: [] }, o).filter((n) => n.to === 'voice').map((n) => n.text), ['You win!']);
});

test('of what an arena announces four things are said in words, the others are only heard', () => {
  const warnings = ['train-soon', 'bridge-soon', 'sign-soon', 'hands'];
  const keys = new Set(Object.values(MAPS).flatMap((map) => (map.cues ? map.cues(0, 600) : []).map((c) => c.key)));
  assert.ok(keys.size > 3);
  for (const key of keys) assert.equal(key in BANNERS, warnings.includes(key), key);
});
