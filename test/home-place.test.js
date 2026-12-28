// What anybody tries on their first evening on Roblox, played on our stand-in with a mouse and with thumbs (place/street.mjs): one's own bando, a trolley out of the
// canal, and a bout for keeps in the Cage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { routeTo } from '../shared/fox.js';
import { payFor } from '../shared/jobs.js';
import { BANDOS, PLACES, ROOM, ROOMS, SUNK, houseOf } from '../shared/town.js';
import { WEAPONS } from '../shared/weapons.js';
import { known } from './evening.js';

let place = null;
try {
  place = await import('../tools/roblox/place/street.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';
const life = (cash, ...things) => ({ v: 1, n: 1, by: '', fights: [], save: known(cash, ...things) });
const said = (...list) => list.map((v) => `${v.name}: ${v.words().map((q) => q.text).join(' | ')}`).join('\n');
const quiet = (st) => assert.deepEqual([...st.errors(), ...st.get('return MOCK.warnings')], []);
const SHARED = 'local Shared = MOCK.server.game:GetService("ReplicatedStorage").Shared; local JS = MOCK.server.require(Shared.runtime); local save = MOCK.seat("WHO").save';
/** What the rules have noted down about somebody. */
const saveOf = (st, who) => st.get(`${SHARED.replace('WHO', who)}
  local house, things = {}, {}
  for _, n in JS.each(save.house) do table.insert(house, n) end
  for _, t in JS.each(MOCK.server.require(Shared.life).thingsOf(save.life)) do table.insert(things, t.name) end
  return { cash = save.cash, tin = save.tin, stash = save.stash, house = house, things = things, weapon = save.life.weapon, trolleys = save.stats.trolleys }`);

test('a home of one\'s own: in at the door, Ps into the tin, a bat onto the shelf, more shelves, a good sleep, and out', { skip }, async () => {
  const st = await place.streets({ crowd: 2, stores: { [place.LIVES]: { User_11: life(1000, 'bat') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  st.pass(1);
  ali.press('STEP OUT');
  ali.without('passers');
  st.pass(0.4);
  const room = st.run('return MOCK.seat("Ali").home');
  const door = PLACES.find((p) => p.kind === 'bando' && p.n === BANDOS[houseOf(room)].n);
  const [x0, , z0] = ROOMS[room];
  ali.put(door.p[0], door.p[2], door.yaw);
  st.pass(0.3);
  assert.ok(ali.says('Go in') && ali.says('Home'), said(ali));
  ali.key('E');
  st.until('in the room', () => ali.sees().me.y < -5, 4, () => said(ali));
  st.pass(0.3);
  assert.ok(ali.says('Safe') && ali.says('Out'), said(ali));

  ali.key('LeftShift', true); // no hurry: it is a small room
  /** Walks there and opens what stands there. */
  const open = (key, spot) => {
    const { me } = ali.sees();
    const to = [x0 + spot[0] * 0.92, z0 + spot[2]];
    st.walk([[ali, [[(me.x + to[0]) / 2, z0 - 0.3], to]]], 9, 0.35);
    st.pass(0.3);
    ali.key('E');
    st.pass(0.4);
    assert.equal(ali.sees().board, key, said(ali));
  };
  open('tin', ROOM.tin);
  assert.ok(ali.says('0 of 150 Ps'), said(ali));
  ali.press('120 Ps'); // a door of wood first: more is safe behind it
  st.pass(0.4);
  assert.ok(ali.says('0 of 600 Ps'), said(ali));
  ali.press('All 600');
  st.pass(0.4);
  assert.deepEqual([saveOf(st, 'Ali').cash, saveOf(st, 'Ali').tin], [280, 600]);
  assert.ok(ali.says('600 of 600 Ps') && ali.says('280 Ps'), said(ali));
  ali.key('E');
  st.pass(0.3);

  open('shelf', ROOM.shelf);
  ali.press('80 Ps'); // more of them
  st.pass(0.4);
  assert.ok(ali.says('0 of 4 places'), said(ali));
  ali.press('Put away');
  st.pass(0.4);
  assert.ok(ali.says('1 of 4 places') && ali.says('Take'), said(ali));
  assert.deepEqual(saveOf(st, 'Ali').things, [], 'what hangs at home is not on them any more');
  ali.key('E');
  st.pass(0.3);

  st.run('local b = MOCK.seat("Ali").body; b.blood = 45');
  st.pass(0.3);
  open('bed', ROOM.bed);
  assert.ok(ali.says('45 of 100') || ali.says('46 of 100') || ali.says('47 of 100'), said(ali));
  ali.press('100 Ps'); // a better bed
  st.pass(0.3);
  ali.press('Sleep');
  st.pass(1);
  assert.ok(ali.words().some((q) => /^Asleep\./.test(q.text)), said(ali));
  st.until('slept it all off', () => ali.sees().me.blood > 99, 27, () => said(ali) + JSON.stringify(ali.sees().me));
  if (ali.sees().board) ali.key('E');
  st.pass(0.3);
  assert.deepEqual([saveOf(st, 'Ali').cash, saveOf(st, 'Ali').house.slice(0, 3)], [100, [1, 1, 1]]);
  st.walk([[ali, [[x0, z0 - 0.4], [x0, z0 + ROOM.door[2] * 0.75]]]], 8, 0.8);
  st.pass(0.3);
  assert.ok(ali.says('Out'), said(ali));
  ali.key('E');
  st.until('out of the door', () => ali.sees().me.y > -1, 4, () => said(ali));
  quiet(st);
});

test('a trolley out of the canal: in with wet feet, pulled out, pushed home, paid', { skip }, async () => {
  const st = await place.streets({ crowd: 1, stores: { [place.LIVES]: { User_11: life(0, 'bat') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  st.pass(1);
  ali.press('STEP OUT');
  ali.without('passers');
  const [x, z] = SUNK[3];
  ali.put(x + 0.4, z, 0);
  st.pass(0.6);
  assert.ok(ali.says('Pull it out') && ali.words().some((q) => /Ps at Basko$/.test(q.text)), said(ali));
  ali.key('E');
  st.pass(0.6);
  const job = st.get('local j = MOCK.seat("Ali").job; return j and { key = j.key, n = j.n } or false');
  assert.deepEqual(job, { key: 'trolley', n: 3 }, said(ali));
  const pushed = () => ali.sees().me;
  const from = pushed();
  const rack = PLACES.find((p) => p.kind === 'rack');
  const way = routeTo(from.x, from.z, rack.p[0] + 1.2, rack.p[2]);
  const secs = st.walk([[ali, way]], 90, 0.9);
  st.pass(0.4);
  assert.ok(ali.says('Hand it in'), said(ali));
  ali.key('E');
  st.pass(0.5);
  const { cash, trolleys } = saveOf(st, 'Ali');
  const pay = payFor({ key: 'trolley', n: 3, heat: 1, secs: 0 });
  assert.deepEqual([cash, trolleys], [pay, 1], `${secs} s ${said(ali)}`);
  assert.ok(ali.says(`${pay} Ps`) && ali.says(`+${pay}`), said(ali));
  quiet(st);
});

test('a bout for keeps: the loser\'s life is over, and what they had on them is the winner\'s', { skip }, async () => {
  const st = await place.streets({ crowd: 2, stores: { [place.LIVES]: { User_11: life(100, 'bat'), User_12: life(500, 'machete', 'vest') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  const bo = st.visit('Bo', { id: 12, size: [844, 390], notch: 47, touch: true, fps: 30 });
  st.pass(1);
  for (const v of [ali, bo]) {
    v.press('STEP OUT');
    v.without('passers');
  }
  ali.put(-27, 7.6, -Math.PI / 2);
  bo.put(-28.6, 7.6, Math.PI / 2);
  st.pass(0.4);
  ali.key('E');
  st.pass(0.4);
  assert.ok(ali.says('For keeps'), said(ali));
  ali.press('Call out', 2);
  st.pass(0.4);
  assert.ok(bo.says('Yes, at the Cage'), said(bo));
  bo.press('Yes, at the Cage');
  st.until('both in the Cage', () => [ali, bo].every((v) => v.sees().zone === 'cage' && !v.sees().walking), 6, () => said(ali, bo));
  const phase = () => st.run('local b = MOCK.town().match.cage.bout; return if b then b.phase else "none"');
  st.until('the bout', () => phase() === 'fight', 8);
  assert.ok(ali.says('Baseball Bat') && bo.says(WEAPONS.machete.name), said(ali, bo));
  st.run('MOCK.seat("Bo").body.blood = 22');
  for (let i = 0; i < 40 && !bo.sees().over; i++) {
    const { me, people } = ali.sees();
    const him = people.find((p) => p.name === 'Bo');
    if (!him) break;
    const far = Math.hypot(him.x - me.x, him.z - me.z);
    if (far > 1.15) {
      ali.turn(Math.atan2(him.x - me.x, him.z - me.z));
      ali.key('W', true);
      st.pass(Math.min(0.6, (far - 1) / 3));
      ali.key('W', false);
    }
    ali.strike('Bo');
    st.pass(0.6);
  }
  assert.ok(bo.sees().over, said(ali, bo));
  st.pass(0.5);
  assert.ok(bo.says('Finished by Ali') && bo.says('Gone'), said(bo));
  st.until('Ali is out of the Cage', () => ali.sees().walking, 12, () => said(ali));
  st.pass(0.6);
  const got = saveOf(st, 'Ali');
  const { things } = got;
  assert.ok(got.cash > 100, `${got.cash}`);
  assert.ok(things.includes(WEAPONS.machete.name) && things.length >= 3, things.join(', '));
  bo.tap(...(({ x, y }) => [x, y])(bo.words().find((q) => q.text === 'Go home')));
  st.until('Bo is at home again', () => { const s = bo.sees(); return s.me?.alive && !s.over && s.me.y < -5; }, 9, () => said(bo));
  st.pass(0.3);
  assert.ok(bo.says('0 Ps') && bo.says('Kitchen Knife'), said(bo));
  quiet(st);
});
