// What anybody tries on their first evening on Roblox, played on our stand-in with a mouse and with thumbs (place/street.mjs): one's own bando, a trolley out of the
// canal, and a bout for keeps in the Cage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { routeTo } from '../shared/fox.js';
import { payFor } from '../shared/jobs.js';
import { BANDOS, PLACES, ROOM, ROOMS, SUNK, houseOf } from '../shared/town.js';
import { WEAPONS } from '../shared/weapons.js';
import { PIECES } from '../shared/wear.js';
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
  local house, outfit, things = {}, {}, {}
  for _, n in JS.each(save.house) do table.insert(house, n) end
  for _, n in JS.each(save.outfit) do table.insert(outfit, n) end
  for _, t in JS.each(MOCK.server.require(Shared.life).thingsOf(save.life)) do table.insert(things, t.name) end
  return { outfit = outfit, cash = save.cash, tin = save.tin, stash = save.stash, house = house, things = things, weapon = save.life.weapon, trolleys = save.stats.trolleys }`);

/** In at one's own door, and out of the way of whoever wants to walk about in there. Gives back the middle of the room. */
function goHome(st, v, name) {
  const room = st.run(`return MOCK.seat("${name}").home`);
  const door = PLACES.find((p) => p.kind === 'bando' && p.n === BANDOS[houseOf(room)].n);
  v.put(door.p[0], door.p[2], door.yaw);
  st.pass(0.3);
  assert.ok(v.says('Go in') && v.says('Home'), said(v));
  v.key('E');
  st.until('in the room', () => v.sees().me.y < -5, 4, () => said(v));
  st.pass(0.3);
  assert.ok(v.says('Safe') && v.says('Out'), said(v));
  v.key('LeftShift', true); // no hurry: it is a small room
  return ROOMS[room];
}

/** Walks to what stands in a room and opens it. spot: metres from the middle. */
function open(st, v, [x0, , z0], key, spot) {
  const { me } = v.sees();
  const to = [x0 + spot[0] * 0.92, z0 + spot[2]];
  st.walk([[v, [[(me.x + to[0]) / 2, z0 - 0.3], to]]], 9, 0.35);
  st.pass(0.3);
  v.key('E');
  st.pass(0.4);
  assert.equal(v.sees().board, key, said(v));
}

test('a home of one\'s own: in at the door, Ps into the tin, a bat onto the shelf, more shelves, a good sleep, and out', { skip }, async () => {
  const st = await place.streets({ crowd: 2, stores: { [place.LIVES]: { User_11: life(1000, 'bat') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  st.pass(1);
  ali.press('STEP OUT');
  ali.without('passers');
  st.pass(0.4);
  const [x0, y0, z0] = goHome(st, ali, 'Ali');
  const at = (key, spot) => open(st, ali, [x0, y0, z0], key, spot);
  at('tin', ROOM.tin);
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

  at('shelf', ROOM.shelf);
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
  at('bed', ROOM.bed);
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

test('clothes: bought and worn at once, sent home, put on at home, in a place without the real models', { skip }, async () => {
  const st = await place.streets({ crowd: 1, stores: { [place.LIVES]: { User_11: life(200, 'bat') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  st.pass(1);
  ali.press('STEP OUT');
  ali.without('passers');
  st.pass(0.4);
  const head = () => PIECES[saveOf(st, 'Ali').outfit[0]].key;
  const shop = PLACES.find((p) => p.key === 'vintage');
  ali.put(shop.p[0] - Math.sin(shop.yaw) * 0.7, shop.p[2] - Math.cos(shop.yaw) * 0.7, shop.yaw);
  st.pass(0.4);
  ali.key('E');
  st.pass(0.4);
  assert.equal(ali.sees().board, 'vintage', said(ali));
  assert.ok(!ali.says('<'), 'nothing to turn round where there is no mirror');
  ali.press('Flat Cap');
  st.pass(0.3);
  ali.press('Buy and wear, 55 Ps');
  st.pass(0.4);
  assert.deepEqual([saveOf(st, 'Ali').cash, head()], [145, 'flatcap'], said(ali));
  ali.press('Rollers In');
  st.pass(0.3);
  ali.press('Send it home');
  st.pass(0.4);
  assert.deepEqual([saveOf(st, 'Ali').cash, head()], [125, 'flatcap'], said(ali));
  ali.key('E');
  st.pass(0.3);
  open(st, ali, goHome(st, ali, 'Ali'), 'rail', [1.6, 0, -1.7]);
  assert.ok(ali.says('2 pieces'), said(ali));
  ali.press('Head');
  st.pass(0.3);
  ali.press('Rollers In');
  st.pass(0.4);
  assert.equal(head(), 'rollers', said(ali));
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
