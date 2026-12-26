// Walking about in Camlock on Roblox, seen by those who play: three with the real script of the place (tools/roblox/place/street.luau) on the real server of the streets, on the strict
// stand-in for Roblox. One has a mouse, one two thumbs and a phone with a notch, one a gamepad. They only read what is drawn on their screens and press it where it is drawn.
// The rules themselves are proved elsewhere (test/streets*.test.js, test/camlock.test.js), every board in test/boards-place.test.js.
//
// The server counts for most of the time this takes, about a tenth of a second for everybody who is there and each second they play: so few live here, but for the last test.
// CROWD=16 node --test test/street.test.js plays the evening with a full street.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HATS, SKINS } from '../shared/constants.js';
import { routeTo } from '../shared/fox.js';
import { known } from './evening.js';

let place = null;
try {
  place = await import('../tools/roblox/place/street.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';
const life = (cash, ...things) => ({ v: 1, n: 1, by: '', fights: [], save: known(cash, ...things) });

const meet = (a, b) => Math.min(Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));

/** Nothing on a screen lies on something else or outside. But for what moves with people: names and bubbles of a crowd may touch now and then, as on the page. */
function tidy(v, when) {
  const { signs, board, heard } = v.sees();
  const loose = new Set(signs.flatMap((s) => [s.text, s.note]));
  if (board) loose.add(heard); // comes in over the name of the board, on purpose
  const list = v.words().filter((q) => !loose.has(q.text) && q.text !== 'London' && !(q.within && meet(q.at, q.within) < q.at[3] - 3));
  list.forEach((a, i) => {
    const [x, y, w, h] = a.at;
    assert.ok(x > v.notch - 1 && y > -1 && x + w < v.w - v.notch + 1 && y + h < v.h + 1, `${when}: "${a.text}" of ${v.name} lies outside: ${a.at.map(Math.round)}`);
    for (const b of list.slice(i + 1)) assert.ok(meet(a.at, b.at) < 3, `${when}: "${a.text}" lies on "${b.text}" for ${v.name}: ${a.at.map(Math.round)} and ${b.at.map(Math.round)}`);
  });
}

const said = (...list) => list.map((v) => `${v.name}: ${v.words().map((q) => q.text).join(' | ')}`).join('\n');
const quiet = (st) => assert.deepEqual([...st.errors(), ...st.get('return MOCK.warnings')], []);

test('an evening in the streets: arrive, walk, shop, talk, fight, be floored, go on, leave', { skip }, async (t) => {
  const st = await place.streets({ crowd: Number(process.env.CROWD ?? 4), stores: { [place.LIVES]: { User_11: life(900, 'bat'), User_13: life(200, 'bat') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  let bo = null;
  let cy = null;
  let all = [ali];

  /** Everybody walks to a place of their own, and is there for the rules as well. */
  const walked = (to, seconds) => {
    const from = all.map((v) => v.sees().me);
    const ways = all.map((v, i) => [v, routeTo(from[i].x, from[i].z, ...to[v.name])]);
    st.walk(ways, seconds);
    st.pass(0.4); // what one sees is a moment ago
    all.forEach((v, i) => {
      const { me } = v.sees();
      const body = st.get(`local p = MOCK.seat("${v.name}").body.parts[0]; return { p.x, p.z }`);
      assert.ok(Math.hypot(me.x - to[v.name][0], me.z - to[v.name][1]) < 2.2, `${v.name} is at ${me.x}, ${me.z}: ${JSON.stringify(ways[i][1])}`);
      assert.ok(Math.hypot(me.x - body[0], me.z - body[1]) < 0.6, 'for the rules too');
      tidy(v, 'walked');
    });
    return ways.map(([, way], i) => way.reduce(([sum, x, z], [a, b]) => [sum + Math.hypot(a - x, b - z), a, b], [0, from[i].x, from[i].z])[0]);
  };

  await t.test('a title over the living town, and out of the station with whatever one has in one\'s hands', () => {
    st.pass(1);
    assert.ok(ali.says('LONDON SIMULATOR') && ali.says('STEP OUT') && ali.says('W A S D'), said(ali));
    assert.ok(!ali.words().some((q) => /Ps$|In the coat/.test(q.text)), 'nothing lies over the title');
    tidy(ali, 'title');
    // As long as the town is being put up the title is dark and lets nobody through.
    st.run('MOCK.plain(false)');
    const early = st.visit('Early', { id: 19, fps: 30 });
    st.pass(1);
    assert.ok(early.says('Putting the streets up ...') && !early.says('STEP OUT') && !early.says('<'), said(early));
    early.key('Return');
    early.tap(683, 266);
    st.pass(0.2);
    assert.equal(early.sees().inside, false);
    st.run('MOCK.plain(true)');
    st.pass(0.3);
    assert.ok(early.says('STEP OUT'), said(early));
    st.run('MOCK.leave(MOCK.at.Early)');
    // Who one is: chosen with the arrows, and there one stands with it, seen from the front.
    const us = () => st.get('for _, p in MOCK.at.Ali and MOCK.town().guests do if p.who.name == "Ali" then return p.who end end');
    const was = us();
    ali.press('>', 0);
    st.pass(0.1);
    ali.press('<', 2);
    st.pass(0.8);
    assert.deepEqual([us().hat, us().skin], [(was.hat + 1) % HATS.length, (was.skin + SKINS.length - 1) % SKINS.length]);
    assert.ok(ali.says(HATS[us().hat].name), said(ali));
    const name = ali.words().find((q) => q.text === HATS[us().hat].name);
    ali.tap(name.x, name.y);
    st.pass(0.1);
    assert.equal(ali.sees().inside, false, 'a click between the arrows does not step out');
    assert.ok(Math.cos(ali.sees().look - ali.sees().me.yaw) < -0.6, 'face to face');
    ali.press('STEP OUT');
    st.pass(0.5);
    // Their things, and only those: what one owns already is no gain, and only who is new is told how to walk.
    assert.ok(ali.says('900 Ps') && ali.says('Baseball Bat') && ali.says('In the coat') && ali.says('Safe'), said(ali));
    assert.ok(!ali.words().some((q) => /^\+|^Walk with/.test(q.text)), said(ali));
    assert.ok(Math.cos(ali.sees().look - ali.sees().me.yaw) > 0.95, 'and one looks where one goes');
    tidy(ali, 'arrived');
  });

  await t.test('forty metres on foot', () => {
    const [far] = walked({ Ali: [-4.6, 5.6] }, 26);
    assert.ok(far > 40, `${far}`);
  });

  await t.test('two more: a phone with a notch, and a gamepad', () => {
    bo = st.visit('Bo', { id: 12, size: [844, 390], notch: 47, touch: true, fps: 30 }); // has never been here
    cy = st.visit('Cy', { id: 13, size: [1920, 1080], pad: true, fps: 30 });
    st.pass(0.8);
    for (const v of [bo, cy]) {
      tidy(v, 'title');
      v.without('passers'); // who only walks by has a test of its own, and three machines full of them take long
    }
    bo.press('STEP OUT');
    cy.button('ButtonA');
    st.pass(0.5);
    all = [ali, bo, cy];
    assert.deepEqual(all.map((v) => [v.sees().inside, v.sees().device]), [[true, 'mouse'], [true, 'touch'], [true, 'pad']]);
    assert.ok(bo.says('40 Ps') && bo.says('Kitchen Knife') && bo.says('Walk with your left thumb. Look round with your right thumb.'), said(bo));
    all = [bo, cy];
    walked({ Bo: [4.9, 35], Cy: [4.9, 37.5] }, 9);
    all = [ali, bo, cy];
  });

  await t.test('a shop: the sign says what Use does, the board opens, and one buys with a mouse, with a thumb and with a gamepad', () => {
    for (const [v, x, z, yaw] of [[ali, -4.6, 20, -Math.PI / 2], [bo, 4.6, 6.8, Math.PI / 2], [cy, -4.6, 21.2, -Math.PI / 2]]) v.put(x, z, yaw);
    st.pass(0.3);
    assert.ok(ali.says('E') && ali.says('Buy') && ali.says("Nan's Hardware"));
    assert.ok(bo.says('Eat') && !bo.says('E'), 'a thumb needs no key');
    ali.key('E');
    bo.press('USE');
    cy.button('ButtonX');
    st.pass(0.5);
    assert.deepEqual(all.map((v) => v.sees().board), ['tools', 'doner', 'tools']);
    all.forEach((v) => tidy(v, 'shop'));
    assert.equal(st.run(`return MOCK.look(${ali.world}).mouse`), 'Default', 'the board has the mouse');
    ali.press('Buy'); // the first is Nan's own brolly
    bo.press('Take it'); // a doner for somebody
    // On a gamepad Roblox walks from button to button by itself; here somebody has to do it.
    st.run(`for _, o in ${cy.world}.gui:GetDescendants() do if o:IsA("TextButton") and o.Visible and o.Text == "" then
      for _, l in o:GetChildren() do if l:IsA("TextLabel") and l.Text == "Buy" and not MOCK.chosen then MOCK.chosen = o end end end end
      ${cy.world}.game:GetService("GuiService").SelectedObject = MOCK.chosen`);
    cy.button('ButtonA');
    st.pass(0.5);
    assert.ok(ali.says('810 Ps') && ali.says('-90'), said(ali));
    assert.ok(cy.says('110 Ps') && cy.says('-90'), said(cy));
    ali.key('E');
    cy.button('ButtonB');
    if (bo.sees().board) bo.tap(150, 200); // beside it
    st.pass(0.4);
    assert.deepEqual(all.map((v) => v.sees().board ?? null), [null, null, null]);
    assert.ok(ali.says("Nan's Brolly"), 'and has it on them');
    assert.equal(st.run(`return MOCK.look(${ali.world}).mouse`), 'LockCenter', 'the mouse looks round again');
    all.forEach((v) => tidy(v, 'bought'));
  });

  await t.test('a word to somebody: chosen from a list, read over the head by whoever is near', () => {
    bo.put(-3.4, 18.4, -Math.PI / 4);
    bo.press('SAY');
    st.pass(0.4);
    tidy(bo, 'say');
    bo.press('Nice trainers.');
    st.pass(0.5);
    ali.put(-4.8, 21, 2.6);
    st.pass(0.3);
    assert.ok(ali.sees().signs.some((s) => s.kind === 'bubble' && s.text === 'Nice trainers.'), JSON.stringify(ali.sees().signs));
    assert.ok(ali.says('Nice trainers.'), said(ali));
    assert.ok(bo.sees().board === undefined, 'and the list is gone');
  });

  await t.test('on the road: the weapon comes out, the mouse becomes a pointer, and it is a fight until one of them is on the floor', () => {
    ali.put(0, -20, 0);
    cy.put(0.3, -18.3, Math.PI);
    st.pass(0.3);
    assert.ok(ali.says('On road') && ali.sees().walking);
    ali.key('X');
    cy.button('ButtonY');
    st.pass(0.6);
    for (const v of [ali, cy]) {
      assert.deepEqual([v.sees().walking, v.sees().armed], [false, true], v.name);
      tidy(v, 'drawn');
    }
    assert.ok(ali.says('Cy') && cy.says('Ali'), 'whoever one fights has a plate of their own');
    // Cy covers up with the trigger and still gets it, because Ali goes for the head.
    cy.button('ButtonL2', true);
    st.run('MOCK.seat("Cy").body.blood = 30');
    for (let i = 0; i < 16 && !cy.sees().floored; i++) {
      if (i === 2) cy.button('ButtonL2', false);
      ali.strike('Cy');
      st.pass(0.6);
    }
    assert.ok(cy.sees().floored, 'Cy is on the floor');
    st.pass(0.2);
    assert.ok(cy.says('ALI HAS YOU ON THE FLOOR') && ali.says('Cy is beaten') && ali.says('Finish') && ali.words().some((q) => q.text.startsWith('Spare')), said(ali, cy));
    for (const v of [ali, cy]) tidy(v, 'floored');
  });

  await t.test('finished: a life is over, and the next one begins in one\'s own room under the street', () => {
    st.pass(0.6);
    for (let i = 0; i < 6 && !cy.sees().over; i++) {
      ali.strike('Cy');
      st.pass(0.7);
    }
    assert.ok(cy.sees().over, said(ali, cy));
    st.pass(0.4);
    tidy(cy, 'over');
    cy.button('ButtonA');
    st.until('Cy is back', () => { const s = cy.sees(); return s.me?.alive && !s.over && s.me.y < -5; }, 8, () => said(cy) + JSON.stringify(cy.sees().me));
    st.pass(0.3);
    tidy(cy, 'back');
    assert.ok(cy.says('Safe') && cy.says('0 Ps') && cy.says('Kitchen Knife') && cy.says('Out') && cy.sees().walking, said(cy));
    cy.button('ButtonX');
    st.until('Cy is out of the door', () => cy.sees().me.y > -1, 4, () => said(cy));
    tidy(cy, 'out');
  });

  await t.test('whoever leaves is gone from every screen and every street', () => {
    ali.key('X'); // names are for those who have their weapon in the coat
    ali.put(-3, 30, 0);
    bo.put(-3, 33, Math.PI);
    st.pass(0.6);
    const count = (v) => st.get(`local n = 0; for _, o in ${v.world}.workspace:FindFirstChild("Streets"):GetDescendants() do n += 1 end; return n`);
    assert.ok(ali.sees().people.some((p) => p.name === 'Bo') && ali.says('Bo'), `${said(ali)} ${JSON.stringify(ali.sees())}`);
    const before = count(ali);
    st.run('MOCK.leave(MOCK.at.Bo)');
    st.until('Bo is gone', () => !ali.sees().people.some((p) => p.name === 'Bo'), 5);
    st.pass(0.3);
    assert.ok(!ali.says('Bo') && !ali.sees().signs.some((s) => s.text === 'Bo'));
    assert.ok(count(ali) < before - 10, `${before} things, then ${count(ali)}`);
  });

  quiet(st);
});

test('two who have never met: called out, a bout in the Cage, then one crew', { skip }, async () => {
  const st = await place.streets({ crowd: 2, stores: { [place.LIVES]: { User_11: life(900, 'bat'), User_12: life(300, 'bat') } } });
  const ali = st.visit('Ali', { id: 11, fps: 30 });
  const bo = st.visit('Bo', { id: 12, size: [844, 390], notch: 47, touch: true, fps: 30 });
  const both = [ali, bo];
  const neat = (when) => both.forEach((v) => tidy(v, when));
  st.pass(1);
  for (const v of both) {
    v.press('STEP OUT');
    v.without('passers');
  }
  ali.put(-27, 7.6, -Math.PI / 2);
  bo.put(-28.6, 7.6, Math.PI / 2);
  st.pass(0.4);
  assert.ok(ali.says('Talk'), said(ali));
  ali.key('E');
  st.pass(0.4);
  neat('beside somebody');
  ali.press('Call out'); // the first of three: hands only
  st.pass(0.4);
  neat('called out');
  bo.press('Yes, at the Cage');
  st.until('both in the Cage', () => both.every((v) => v.sees().zone === 'cage' && !v.sees().walking), 6, () => said(ali, bo));
  st.pass(0.3);
  neat('in the Cage');
  for (const v of both) assert.ok(v.says('Bare Hands') && v.says('Hands only') && !v.sees().board, said(v));
  const phase = () => st.run('local b = MOCK.town().match.cage.bout; return if b then b.phase else "none"');
  st.until('the bout', () => phase() === 'fight', 8);
  st.run('MOCK.seat("Bo").body.blood = 22');
  for (let i = 0; i < 30 && phase() === 'fight'; i++) {
    const { me, people } = ali.sees();
    const him = people.find((p) => p.name === 'Bo');
    const far = Math.hypot(him.x - me.x, him.z - me.z);
    if (far > 0.95) {
      ali.key('W', true);
      st.pass(Math.min(0.6, (far - 0.8) / 3));
      ali.key('W', false);
    }
    ali.strike('Bo');
    st.pass(0.4);
  }
  st.until('somebody has won', () => ali.says('You win') && bo.says('Ali wins'), 4, () => said(ali, bo));
  st.pass(1.2); // the words of the last blow still hang in the air
  neat('won');
  st.until('both have their things back', () => both.every((v) => v.sees().walking && v.says('Baseball Bat')), 8, () => said(ali, bo));

  // No hard feelings: a crew is founded on the phone, and whoever stands beside one is asked in.
  ali.put(-24, 7.2, 0);
  bo.put(-24, 8.8, Math.PI);
  st.pass(0.4);
  ali.key('M');
  st.pass(0.3);
  ali.press('Crew');
  st.pass(0.3);
  ali.press('Found it');
  st.pass(0.4);
  neat('founded');
  ali.key('M');
  st.pass(0.3);
  ali.key('E');
  st.pass(0.4);
  ali.press('Into my crew');
  st.pass(0.4);
  neat('asked in');
  bo.press('I am in');
  st.pass(0.4);
  assert.equal(st.run('local a, b = MOCK.seat("Ali").save.crew, MOCK.seat("Bo").save.crew; return a ~= nil and b ~= nil and a.name[0] == b.name[0] and a.name[1] == b.name[1]'), true, said(ali, bo));
  bo.press('PHONE');
  st.pass(0.3);
  bo.press('Crew');
  st.pass(0.3);
  assert.ok(bo.says('2 of you'), said(bo));
  neat('the page of the crew');
  quiet(st);
});

test('a full street: sixteen people, and a frame writes only what has changed', { skip }, async (t) => {
  const st = await place.streets({ crowd: 16 });
  const ali = st.visit('Ali', { id: 11 });
  st.pass(1.2);
  ali.press('STEP OUT');
  st.pass(0.3);
  // Half of the others on the High Street in front of us, half in Boarded Row, behind the houses.
  st.run(`local n = 0
    for _, s in MOCK.town().match.seats do
      if s.body and s ~= MOCK.seat("Ali") then
        n += 1
        s.body:place(if n % 2 == 0 then { [0] = -4.9 + n % 4 * 4.4, 0.14, 21 - n } else { [0] = 21 + n, 0.14, 18 }, 0)
      end
    end`);
  ali.put(-4.6, 24, Math.PI);
  st.pass(1);
  st.run('for k in MOCK.writes do MOCK.writes[k] = nil end; MOCK.since = MOCK.at.Ali.frames');
  st.pass(0.6);
  const [frames, writes] = st.get('return { MOCK.at.Ali.frames - MOCK.since, MOCK.writes }');
  const each = Object.entries(writes).filter(([k]) => k.startsWith('client')).map(([k, n]) => [k.slice(7), n / frames]);
  const parts = each.find(([k]) => k === 'BulkMoveTo parts')?.[1] ?? 0;
  const rest = each.filter(([k]) => k !== 'BulkMoveTo parts').reduce((sum, [, n]) => sum + n, 0);
  const seen = st.get(`local n, hidden = 0, 0; for _, f in MOCK.view("Ali").fighters do n += 1; if f.hidden then hidden += 1 end end; return { n, hidden }`);
  t.diagnostic(`${seen[0]} people, ${seen[1]} of them behind houses; in a frame ${parts.toFixed(0)} parts are moved and ${rest.toFixed(1)} other properties written: ${each.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${n.toFixed(2)}`).join(', ')}`);
  assert.ok(seen[0] >= 14, `${seen[0]}`);
  assert.ok(seen[1] >= 5, 'whoever is behind the houses counts as hidden');
  assert.ok(rest < 12, 'hardly anything is written while one stands there');
  // Whoever is behind a house gets a new pose now and then, whoever is in front of us in every frame.
  st.run(`MOCK.posed = { near = { 0, 0 }, hidden = { 0, 0 } }
    for _ = 1, 24 do
      MOCK.pass(1 / 60)
      local people = MOCK.folk.Ali()
      for _, f in MOCK.view("Ali").fighters do
        local one = people[f.id]
        local n = if f.hidden then MOCK.posed.hidden elseif f.me then MOCK.posed.near else nil
        if n and one and one.plain then n[1] += 1; n[2] += if one.plain.posed then 1 else 0 end
      end
    end`);
  const { near, hidden } = st.get('return MOCK.posed');
  t.diagnostic(`posed anew: ${hidden[1]} of ${hidden[0]} times behind houses, ${near[1]} of ${near[0]} for oneself`);
  assert.ok(hidden[1] < hidden[0] / 6 && near[1] === near[0]);
  quiet(st);
});
