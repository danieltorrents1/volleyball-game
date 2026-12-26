// The server of the open streets on Roblox (tools/roblox/place/camlock.luau) with everything round it as it will run there: the rules in Luau, the keeper of everybody's
// things, remote events that take their time, and players who send and hear exactly what the real ones will. On the strict stand-in for Roblox (mock.luau, mock-keep.luau).
// What the streets themselves do is proved elsewhere (street*.test.js, cage.test.js), and so is what the keeper does when stores fail and lie (keep.test.js).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DOORS } from '../shared/ring.js';
import { PLACES } from '../shared/town.js';
import { goodsAt, newStreet, priceOf } from '../shared/trade.js';
import { THINGS } from '../shared/life.js';
import { OPEN, known } from './evening.js';

let stage = null;
let place = null;
try {
  ({ stage } = await import('../tools/roblox/place/stage.mjs'));
  place = await import('../tools/roblox/place.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';
const PLAYER = readFileSync(new URL('../tools/roblox/place/mock-player.luau', import.meta.url), 'utf8');
/** In Studio, and the stand-in is one, people's things are kept apart from those of the real game. */
const LIVES = 'Lives in Studio';
/** The server tells the test what it knows, and lets it put people somewhere: walking there would take minutes. */
const PROBE = `
MOCK.town = function() return { match = match, guests = guests, keep = keep, tick = tick } end
game:GetService("RunService").Heartbeat:Connect(function() if MOCK.each then MOCK.each() end end) -- after the server has worked out its steps
MOCK.seat = function(name) for _, g in guests do if g.who.name == name then return match:seat(g.id), g end end return nil end
MOCK.put = function(name, x, z, yaw) local s = MOCK.seat(name); s.body:place({ [0] = x, 0.14, z }, yaw or 0) end`;

/** A life as the keeper writes it down. Every one of them has a number in it that nothing else in the town has: whoever is sent it has seen what is none of their business. */
const life = (cash, tin, ...things) => {
  const save = Object.assign(known(cash, ...things), { tin });
  save.house[0] = 3; // a door behind which that much is safe
  return { v: 1, n: 1, by: '', fights: [], save };
};

const nodes = (roots) => roots.flatMap((r) => [r, ...nodes(r.kids)]);

/** Opens a server of the streets. crowd: people and those who live there together. more: options of stage(). */
async function town({ crowd = 4, ...more } = {}) {
  const roots = place.tree({ ...place.DEFAULTS, town: true, crowd }, null);
  for (const t of nodes(roots)) {
    if (t.name === 'Client') t.props.Source = `${PLAYER}\nif name == "Cy" then ${NONSENSE} end`;
    if (t.name === 'Server') t.props.Source += PROBE;
  }
  const st = await stage(roots, more);
  st.pass = (seconds) => st.run(`MOCK.pass(${seconds})`);
  /** Lets time pass until something is true, or says what it was that never was. */
  st.until = (what, seconds = 10) => {
    for (let t = 0; t < seconds; t += 0.25) {
      if (st.run(`return (${what}) and true or false`)) return;
      st.pass(0.25);
    }
    assert.fail(`after ${seconds} s still not: ${what}\n${st.errors().concat(st.get('return MOCK.warnings')).slice(0, 5).join('\n')}`);
  };
  st.join = (name, id) => st.run(`MOCK[${JSON.stringify(name)}] = MOCK.join({ name = ${JSON.stringify(name)}, id = ${id} })`);
  st.put = (name, [x, z], yaw = 0) => st.run(`MOCK.put(${JSON.stringify(name)}, ${x}, ${z}, ${yaw})`);
  st.stored = (id) => st.get(`return MOCK.stores["${LIVES}"].User_${id} or false`);
  return st;
}
const at = (key) => PLACES.find((p) => p.key === key).p;
/** Nothing has gone wrong but what is meant to. */
const quiet = (st, but = /nobody listens yet/) => assert.deepEqual([...st.errors(), ...st.get('return MOCK.warnings')].filter((w) => !but.test(w)), []);

test('with --town the streets take the place of the fight, and what keeps lives safe never leaves the server', { skip }, () => {
  const { settings } = place.asked(['a.rbxlx', '--town']);
  const names = (roots) => nodes(roots).filter((t) => t.props.Source !== undefined).map((t) => t.name);
  const roots = place.tree(settings);
  const plain = names(place.tree());
  for (const n of ['forget', 'keep', 'streetwire']) assert.ok(names(roots).includes(n) && !plain.includes(n), n);
  const server = roots.find((r) => r.class === 'ServerScriptService');
  for (const n of ['Server', 'forget', 'keep']) assert.equal(names([server]).filter((x) => x === n).length, 1, n);
  assert.ok(!names(roots.filter((r) => r !== server)).some((n) => n === 'keep' || n === 'forget'));
  assert.match(server.kids[0].props.Source, /^--!strict\n-- The server of the open streets/);
  // Nothing that players' machines get asks for a store, and nothing of the server's comes along by another way.
  for (const t of nodes(roots.filter((r) => r !== server))) assert.doesNotMatch(t.props.Source || '', /DataStoreService|MessagingService/, t.name);
});

/** Everything that can come out of somebody who means harm, and out of a machine that has gone mad. Some of it is a wish that nearly makes sense. */
const NONSENSE = `
local me = MOCK.robots.Cy
me.still = true
local Line, seed = game:GetService("ReplicatedStorage").Line, 3
local function dice(n) seed = seed * 48271 % 2147483647; return seed % n + 1 end
local deep = {}
for i = 1, 60 do deep = { deep } end
local A = { "use", "buy", "sell", "eat", "mend", "train", "trade", "wear", "dress", "put", "take", "tin", "up", "job", "crew", "ask", "join", "quit", "line", "call", "answer", "step", "leave", "alone", "give", "", "constructor" }
local K = { "place", "what", "key", "thing", "n", "weapon", "wear", "color", "id", "i", "kind", "who", "yes", "on", "name", "kit", "outfit" }
local function odd()
	return ({ 0 / 0, 1 / 0, -1 / 0, 1e300, -1, 0, 1, 2, 3, 7, 11, 12, 0.5, 255, 2 ^ 53, "5", "1", "bat", "door", "bed", "bank", "house", string.rep("x", 5000), "\\255\\254", true, false, {}, { 1, 2, 3 }, { 0 / 0 }, { "a" }, { a = 1 }, deep,
		{ 5, 1, 9, 2, 14, 3, 22, 0, 30, 1 }, MOCK.robots.Ali.welcome.id, MOCK.robots.Bo.welcome.id, buffer.create(9) })[dice(36)]
end
game:GetService("RunService").Heartbeat:Connect(function()
	if not me.mad then return end
	for _ = 1, 6 do
		local m = { m = ({ "do", "do", "do", "do", "do", "do", "hello", "look", "kick", "settings", "bye" })[dice(11)], a = A[dice(#A)] }
		for _ = 1, dice(4) do m[K[dice(#K)]] = odd() end
		if m.m == "look" then m.hat, m.skin, m.color = odd(), odd(), odd() end
		Line.Say:FireServer(m)
		Line.Say:FireServer(odd())
		local b = buffer.create(dice(70))
		for i = 0, buffer.len(b) - 1 do buffer.writeu8(b, i, dice(256) - 1) end
		if dice(2) == 1 then buffer.writeu8(b, 0, 1) end
		Line.Input:FireServer(b)
		Line.Input:FireServer(odd())
	end
end)`;

test('an evening: three arrive, one shops, two meet in the Cage, one drops out and comes back, one lies; then the lights go out', { skip }, async (t) => {
  const st = await town({ crowd: 4, stores: { [LIVES]: { User_11: life(7301, 8641, 'bat'), User_12: life(4207, 9532, 'bat'), User_13: life(1503, 7771) } } });
  const ps = (name) => st.get(`local s, g = MOCK.seat("${name}"); return { cash = s.save.cash, tin = s.save.tin, id = s.id, guest = g.save == nil, blood = s.body and s.body.blood, left = s.left, out = s.save.out }`);
  const says = (name, a, more = '{}') => st.run(`MOCK.robots.${name}.wants("${a}", ${more})`);
  const spot = (key) => [at(key)[0], at(key)[2]];
  st.run('MOCK.keeps = true');
  st.pass(1);

  // The stores do not answer: whoever comes in is a guest. They walk about and talk, nobody touches them, and nothing is theirs.
  st.run('MOCK.down = true');
  st.join('Ali', 11);
  st.until('MOCK.robots.Ali.view and MOCK.robots.Ali.mine and MOCK.robots.Ali:body()', 12);
  assert.deepEqual([ps('Ali').cash, ps('Ali').guest], [0, true]);
  st.until('MOCK.robots.Ali.hears("guest")', 5); // he need not ask to be told
  st.put('Ali', spot('doner'));
  says('Ali', 'job', '{ key = "doner" }');
  says('Ali', 'line', '{ i = 0 }');
  st.until('MOCK.robots.Ali.hears("guest") and MOCK.robots.Ali.heard.talk');
  assert.equal(st.run('return MOCK.seat("Ali").job == nil and MOCK.seat("Ali").body.protect > 0'), true);

  // Then they do, and Ali goes on from where he stands with everything that is his.
  st.run('MOCK.down = false');
  st.until('MOCK.robots.Ali.mine.save.cash == 7301', 20);
  const doner = st.run('local p = MOCK.seat("Ali").body.parts[2]; return math.sqrt((p.x - ' + at('doner')[0] + ') ^ 2 + (p.z - ' + at('doner')[2] + ') ^ 2)');
  assert.ok(doner < 1, `put somewhere else when his life came: ${doner} m`);
  st.join('Bo', 12);
  st.join('Cy', 13);
  st.until('MOCK.robots.Bo.mine and MOCK.robots.Bo.mine.save.cash == 4207 and MOCK.robots.Cy.mine and MOCK.robots.Cy.mine.save.cash == 1503');
  assert.equal(st.run('local r = MOCK.robots.Bo.room.players; local n = 0; for i = 0, #r do if r[i].user then n += 1 end end; return n'), 3, 'everybody knows who is here');

  // Walking, with real packets, and what one sees is what is true.
  st.run('MOCK.robots.Ali.goal = { 0, 14 }');
  st.pass(2.5);
  st.run('MOCK.robots.Ali.goal, MOCK.robots.Ali.stick = nil, { 0, 0 }');
  st.pass(0.5);
  const [far, wrong] = st.run('local p, q = MOCK.seat("Ali").body.parts[2], MOCK.robots.Ali:body().root; return math.sqrt(p.x ^ 2 + (p.z - 14) ^ 2), math.sqrt((p.x - q[0]) ^ 2 + (p.z - q[2]) ^ 2)');
  assert.ok(far < 2, `did not get there: ${far} m`);
  assert.ok(wrong < 0.2, `sees himself ${wrong} m away from where he is`);
  const stand = st.run('local a = MOCK.server.players.Ali.Character.PrimaryPart.Position * 0.28; local p = MOCK.seat("Ali").body.parts[2]; return math.sqrt((p.x - a.X) ^ 2 + (p.z - a.Z) ^ 2)');
  assert.ok(stand < 1.5, `his character, and with it his voice, is ${stand} m away`);

  // Bo buys himself something better, and it is written down before he could lose it.
  const thing = goodsAt('tools', 0).find((i) => THINGS[i].key === 'umbrella');
  st.put('Bo', spot('tools'));
  st.pass(0.3);
  says('Bo', 'buy', `{ thing = ${thing} }`);
  st.until('MOCK.robots.Bo.hears("bought")', 3);
  const left = 4207 - priceOf(thing);
  assert.equal(st.run('return MOCK.robots.Bo.mine.save.cash'), left);
  st.until(`MOCK.stores["${LIVES}"].User_12.save.cash == ${left}`, 12);

  // Cy goes mad on the other side of town, and nobody else notices.
  st.put('Cy', [21.5, -31.6]);
  st.run(`MOCK.robots.Cy.mad = true`);

  st.pass(5);
  st.run('MOCK.robots.Cy.mad, MOCK.robots.Cy.blind = false, true'); // nobody looks at what he sees any more, and that saves a third of the time

  // The Cage: called out, agreed, for keeps, and they really fight. In the middle of it Bo is gone, and back before it is too late.
  const [gx, gz] = DOORS[0];
  st.put('Ali', [gx - 1, gz - 0.5]);
  st.put('Bo', [gx + 1, gz - 0.5]);
  st.pass(0.3);
  const [ali, bo] = [ps('Ali').id, ps('Bo').id];
  says('Ali', 'call', `{ id = ${bo}, kind = 2 }`);
  st.until(`MOCK.robots.Bo.mine.call and MOCK.robots.Bo.mine.call.by == ${ali}`, 3);
  says('Bo', 'answer', '{ yes = true }');
  st.until('MOCK.robots.Ali.word.cage.on and MOCK.robots.Ali.word.cage.on.phase == "fight"', 15);
  st.run(`MOCK.robots.Ali.foe, MOCK.robots.Bo.foe = ${bo}, ${ali}`);
  st.until('MOCK.seat("Bo").body.blood < 99 or MOCK.seat("Ali").body.blood < 99', 12);
  assert.ok(st.run('return MOCK.robots.Ali.heard.ev') > 0);
  st.run('MOCK.leave(MOCK.Bo)');
  st.pass(1.5);
  const gone = ps('Bo');
  assert.equal(gone.id, bo);
  assert.ok(gone.left > 0 && gone.out > 0, 'his body stays, for he is in a fight');
  const line = 'local r = MOCK.robots.Ali.room.players; for i = 0, #r do if r[i].name == "Bo" then return r[i].connected end end';
  assert.equal(st.run(line), false, 'everybody sees that his line is dead');
  st.join('Bo', 12);
  st.until('MOCK.robots.Bo.mine and MOCK.robots.Bo.room and MOCK.robots.Bo.view and MOCK.robots.Bo.word.people[0]');
  st.run('MOCK.seat("Bo").body.blood = 20'); // or it takes for ever
  assert.equal(st.run('return MOCK.robots.Bo.welcome.id'), bo, 'he has another seat');
  assert.equal(st.run(`local n = 0; for _, g in MOCK.town().guests do if g.user == 12 then n += 1 end end; return n`), 1);
  assert.equal(st.run(line), true);
  assert.equal(ps('Bo').left, 0);
  // He stands there and does not know what is going on, and that is the end of it: what he had on him is Ali's now, and what is at home is still his.
  st.until('MOCK.robots.Ali.hears("took") and MOCK.robots.Bo.hears("over")', 60);
  const took = st.run('return MOCK.robots.Ali.hears("took").cash');
  assert.ok(took > 0 && took <= left, `${took} of ${left} Ps`);
  st.until('MOCK.seat("Bo").body.alive and MOCK.seat("Ali").save.out == 0', 25);
  assert.deepEqual([ps('Bo').cash, ps('Bo').tin], [0, 9532]);
  // The loser was written before the winner, or a server that fell just then would have doubled it all.
  st.until(`MOCK.stores["${LIVES}"].User_11.save.cash >= 7301 + ${took} and MOCK.stores["${LIVES}"].User_12.save.cash == 0`, 15);

  // The books: whatever Ps there are have been made, and whatever is missing has been spent. Cy has got nowhere with it.
  const [there, booked] = st.run(`local m = MOCK.town().match
    local there, booked, i = 0, 0, 0
    while m.seats[i] do there += m.seats[i].save.cash + m.seats[i].save.tin; i += 1 end
    for _, n in m.books.made do booked += n end
    for _, n in m.books.used do booked -= n end
    return there, booked`);
  assert.equal(there, booked, 'more or fewer Ps in town than the books say');
  assert.deepEqual([ps('Ali').tin, ps('Bo').tin, ps('Cy').tin, ps('Cy').cash], [8641, 9532, 7771, 1503]);
  const heard = st.run('return MOCK.town().tick / MOCK.time');
  assert.ok(heard > 57, `a flood from one of them slows everybody down: ${heard} steps a second`);

  // Nobody has been sent what is somebody else's business.
  for (const [who, own] of [['Ali', '8641'], ['Bo', '9532'], ['Cy', '7771']]) {
    const raw = st.run(`return MOCK.json(MOCK.robots.${who}.raw)`);
    for (const secret of ['8641', '9532', '7771']) assert.equal(raw.includes(secret), secret === own, `${who} and ${secret}`);
  }

  // The lights go out. What is stored is what they had, and nobody holds on to it any more.
  const last = ['Ali', 'Bo', 'Cy'].map(ps);
  st.run('MOCK.close()');
  st.pass(8);
  [11, 12, 13].forEach((id, i) => {
    const { save, lock } = st.stored(id);
    assert.deepEqual([save.cash, save.tin, lock ?? null], [last[i].cash, last[i].tin, null], `User_${id}`);
  });
  quiet(st, /nobody listens yet|the engine drops everything above/); // the flood
  const n = st.get('return { MOCK.traffic, MOCK.time }');
  t.diagnostic(`${Math.round(n[1])} s; ${Object.entries(n[0]).map(([k, v]) => `${k}: ${v.packets} of ${Math.round(v.bytes / v.packets)} bytes, biggest ${v.biggest}`).join('; ')}`);
}, { timeout: 200_000 });

test('a mistake in the rules costs nobody anything: the streets shut and open again, and everybody has what was last noted down', { skip }, async () => {
  const st = await town({ crowd: 3, stores: { [LIVES]: { User_11: life(7301, 8641, 'bat'), User_12: life(4207, 9532, 'bat') } } });
  st.pass(1);
  st.join('Ali', 11);
  st.join('Bo', 12);
  const has = (name, ps) => `MOCK.robots.${name}.mine and MOCK.robots.${name}.mine.save.cash == ${ps}`;
  st.until(`${has('Ali', 7301)} and ${has('Bo', 4207)}`);

  // Somebody wants something and the rules trip over it: that is nobody else's business, and it is noted once.
  st.run('MOCK.town().match.ask = function() error("a wish too many") end');
  for (let i = 0; i < 3; i++) st.run('MOCK.robots.Ali.wants("line", { i = 1 })');
  st.pass(0.5);
  st.run('MOCK.town().match.ask = nil');
  assert.equal(st.run('return MOCK.robots.Ali.room.serial == MOCK.robots.Ali.view.round and MOCK.robots.Ali.room.serial'), 1, 'the streets have stayed open');

  // A step stops half way through a robbery: Ali has it already, Bo still has it too. In that very moment Bo leaves the game.
  st.run(`local m, a, b = MOCK.town().match, MOCK.seat("Ali"), MOCK.seat("Bo")
    m.step = function() a.save.cash += b.save.cash; error("half a robbery") end`);
  st.pass(0.1);
  assert.equal(st.run('return MOCK.town().match == nil'), true);
  st.run('MOCK.leave(MOCK.Bo)');
  st.until(`${has('Ali', 7301)} and MOCK.robots.Ali.room.serial == 2 and MOCK.robots.Ali.view.round == 2 and MOCK.robots.Ali:body()`);
  st.until(`MOCK.stores["${LIVES}"].User_12.lock == nil`);
  assert.equal(st.stored(12).save.cash, 4207);
  st.join('Bo', 12);
  st.until(has('Bo', 4207));

  // Somebody else's server has Ali's life now, whatever the reason: he is sent there, and what he does here is not written over it.
  st.run(`local v = MOCK.stores["${LIVES}"].User_11; v.by, v.lock.server, v.save.cash = "elsewhere-1", "elsewhere", 5; MOCK.town().keep:wish(11)`);
  st.until('MOCK.kicked.Ali', 15);
  assert.equal(st.run('return MOCK.seat("Ali") == nil'), true);
  assert.equal(st.stored(11).save.cash, 5);

  // Bo pulls the plug in the middle of a fight, and because nobody is left the server goes before his body does. That is no way out: he pays as if it had stood there.
  st.run('local s = MOCK.seat("Bo"); s.save.out, s.struck = 1, MOCK.town().match.clock; MOCK.leave(MOCK.Bo)');
  st.pass(3);
  assert.equal(st.run('return MOCK.seat("Bo") ~= nil and MOCK.seat("Bo").left > 0'), true);
  st.run('MOCK.close()');
  st.pass(8);
  assert.ok(st.stored(12).save.cash < 4207, 'got away with it');
  assert.deepEqual([st.stored(12).save.tin, st.stored(12).lock ?? null], [9532, null]);
  const wrong = st.errors().concat(st.get('return MOCK.warnings')).filter((w) => /a wish too many|half a robbery/.test(w));
  assert.equal(wrong.length, 2, `every mistake is noted once: ${wrong.join('\n')}`);
  quiet(st, /nobody listens yet|a wish too many|half a robbery/);
}, { timeout: 60_000 });

test('sixteen in one street: every picture fits, everybody is in sight, and those who take turns in the pictures walk as smoothly as the others', { skip }, async (t) => {
  const st = await town({ crowd: 16 });
  st.pass(1);
  st.join('Ali', 11);
  st.until('MOCK.robots.Ali.mine and MOCK.robots.Ali:body()');
  // Everybody round Ali, and a note of where everybody really is after every step.
  st.run(`local town, n = MOCK.town(), 0
    for i = 0, #town.match.seats do
      local s = town.match.seats[i]
      if s.id ~= 1 and s.body then s.body:place({ [0] = -6 + 3 * (n % 5), 0.14, 10 + 3.5 * (n // 5) }, n) n += 1 end
    end
    MOCK.put("Ali", 0, 8.5)
    MOCK.truth, MOCK.shown = {}, {}
    MOCK.each = function()
      local now = MOCK.town()
      local row = {}
      for i = 0, #now.match.seats do
        local s = now.match.seats[i]
        if s.body and s.body.alive then row[s.body.id] = { s.body.parts[2].x, s.body.parts[2].z } end
      end
      MOCK.truth[now.tick] = row
    end
    MOCK.robots.Ali.looks = function(s)
      local row, i = { tick = s.tick }, 0
      while s.fighters[i] do row[s.fighters[i].id] = { s.fighters[i].root[0], s.fighters[i].root[2] } i += 1 end
      table.insert(MOCK.shown, row)
    end`);
  st.pass(4);
  const r = st.get(`local missing, off, jump, all, most, before = 0, 0, 0, 0, 0, nil
    for i, row in MOCK.shown do
      local true_ = MOCK.truth[row.tick]
      local n = 0
      if true_ and i > 15 then
        local ali = true_[MOCK.seat("Ali").body.id]
        for id, p in true_ do
          local near = (p[1] - ali[1]) ^ 2 + (p[2] - ali[2]) ^ 2 < 40 ^ 2
          local seen = row[id]
          n += if near then 1 else 0
          if near and not seen then missing += 1 end
          if seen then
            local best = 99
            for k = 0, 20 do
              local then_ = MOCK.truth[row.tick - k] and MOCK.truth[row.tick - k][id]
              if then_ then best = math.min(best, math.sqrt((then_[1] - seen[1]) ^ 2 + (then_[2] - seen[2]) ^ 2)) end
            end
            all += 1
            off = math.max(off, best)
            local last = before and before[id]
            if last then jump = math.max(jump, math.sqrt((last[1] - seen[1]) ^ 2 + (last[2] - seen[2]) ^ 2) / (row.tick - before.tick)) end
          end
        end
      end
      most = math.max(most, n)
      before = row
    end
    return { missing = missing, off = off, jump = jump, all = all, most = most, biggest = MOCK.robots.Ali.biggest, bytes = MOCK.robots.Ali.bytes }`);
  t.diagnostic(`${r.most} in sight, ${r.all} looks at somebody, at the most ${r.off.toFixed(3)} m beside the way they went and ${(r.jump * 60).toFixed(1)} m/s; biggest picture ${r.biggest} bytes`);
  assert.ok(r.most >= 12, `only ${r.most} in sight`);
  assert.equal(r.missing, 0, 'somebody who is there is not to be seen');
  assert.ok(r.off < 0.25, `${r.off} m beside the way they went`);
  assert.ok(r.jump * 60 < 9, `somebody jumps: ${r.jump * 60} m/s`);
  assert.ok(r.biggest <= 900, `${r.biggest} bytes: the engine throws away what is over 1,000`);
  quiet(st);
}, { timeout: 60_000 });

test('the first evening in Studio, where a new place may not use the stores: everybody has a life for as long as Studio plays, a name of their own and the look they choose', { skip }, async () => {
  const st = await town({ crowd: 3, down: true });
  st.pass(1);
  for (const [name, id] of [['Ali', -1], ['Bo', -2]]) st.run(`MOCK.${name} = MOCK.join({ name = "${name}", id = ${id}, display = "Somebody With A Name Like A Street" })`);
  st.until('MOCK.robots.Ali.mine and MOCK.robots.Bo.mine and MOCK.robots.Ali.room and MOCK.robots.Bo.room');
  assert.deepEqual(st.get('return { MOCK.robots.Ali.mine.save.cash, MOCK.robots.Bo.mine.save.cash }'), [newStreet().cash, newStreet().cash]);
  assert.deepEqual(st.get('local t = {}; for _, g in MOCK.town().guests do table.insert(t, g.who.name) end; return t').sort(), ['Somebody Wi 2', 'Somebody With']);

  // A look is one of those there are, whatever is asked for; colours are never the same twice, and everybody sees it.
  const seen = (who, by = 'Ali') => st.get(`local id, r = MOCK.robots.${who}.welcome.id, MOCK.robots.${by}.room.players; for i = 0, #r do if r[i].id == id then return { r[i].hat, r[i].skin, r[i].color } end end`);
  const before = seen('Bo');
  st.run('MOCK.robots.Bo.say({ m = "look", hat = 999, skin = -1, color = 0 / 0 })');
  st.pass(0.5);
  assert.deepEqual(seen('Bo'), before);
  st.run(`MOCK.robots.Bo.say({ m = "look", hat = 2, skin = 1, color = ${seen('Ali')[2]} })`);
  st.pass(0.5);
  assert.deepEqual(seen('Bo').slice(0, 2), [2, 1]);
  assert.notEqual(seen('Bo')[2], seen('Ali')[2]);

  // Out and in again in one breath, with nothing going on: what was theirs a moment ago still is, once.
  st.run('MOCK.seat("Somebody With").save.cash = 77');
  const first = st.run('return MOCK.seat("Somebody With").id == MOCK.robots.Ali.welcome.id and "Ali" or "Bo"');
  st.run(`MOCK.leave(MOCK.${first})`);
  st.run(`MOCK.${first} = MOCK.join({ name = "${first}", id = ${first === 'Ali' ? -1 : -2}, display = "Back" })`);
  st.until(`MOCK.robots.${first}.mine and MOCK.robots.${first}.mine.save.cash == 77`, 15);
  assert.equal(st.run('return #MOCK.town().guests'), 2);

  // The look they asked for is kept with their things: Bo comes back in it, and in his favourite colour as soon as nobody else is wearing that.
  const wish = [seen('Ali')[2], 2, 1];
  assert.deepEqual(st.get('for _, g in MOCK.town().guests do if g.user == -2 then return { g.save.look[0], g.save.look[1], g.save.look[2] } end end'), wish);
  st.run('MOCK.leave(MOCK.Ali); MOCK.leave(MOCK.Bo)');
  st.pass(1);
  st.run('MOCK.Bo = MOCK.join({ name = "Bo", id = -2, display = "Back" }); MOCK.robots.Bo.mine = nil');
  st.until('MOCK.robots.Bo.mine and MOCK.robots.Bo.room and #MOCK.town().guests == 1', 15);
  st.pass(1);
  assert.deepEqual(seen('Bo', 'Bo'), [2, 1, wish[0]]);
  quiet(st, /nobody listens yet|Studio has no access to the data stores/);
}, { timeout: 60_000 });
