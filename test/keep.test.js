// Nobody ever loses their things on Roblox, and nothing is ever there twice: tools/roblox/place/keep.luau, in the real Luau, against stores that are slow, fail,
// lie and die in the middle of it (keep-mock.luau). The mean cases one by one, the same with the real rules and the real streets, and two thousand evenings by the
// dice. After every single writing everything there is gets counted: what stands in the stores then is what would be left if it all fell over right there.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const own = (name) => readFileSync(new URL(`../tools/roblox/place/${name}.luau`, import.meta.url), 'utf8');
const MADE = { keep: own('keep'), 'keep-mock': own('keep-mock'), forget: own('forget') };
let luau = null;
try {
  luau = (await import('../tools/roblox/check.mjs')).inLuau;
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !luau && 'needs npm install in tools/roblox';

/** What every case can use. `w` is a small town with its stores, see Lab in keep-mock.luau. */
const HEAD = `
local Keep, Mock = require("keep"), require("keep-mock")
local said = {}
local function say(text)
	table.insert(said, text)
end
local function expect(got, want, what)
	if got ~= want then
		error((what or "") .. " got " .. tostring(got) .. ", not " .. tostring(want), 2)
	end
end
local function lab(seed)
	return Mock.lab(Keep, seed)
end
--- Everybody goes home, and then everything has to be all right. gone: may something be missing, because a server fell?
local function sound(w, gone)
	local wrong = w:finish()
	if #wrong > 0 then
		error(#wrong .. " mistakes, the first one: " .. wrong[1], 2)
	end
	local ps, things = w:missing()
	if not gone then
		expect(ps .. " Ps, " .. things .. " things gone", "0 Ps, 0 things gone")
	end
	return ps, things
end
local function has(save)
	local ps, things = 0, 0
	for _, n in save.cash do
		ps += n
	end
	for _ in save.things do
		things += 1
	end
	return ps .. " Ps, " .. things .. " things"
end
--- Somebody has helped by hand and got something wrong. try(odd) gets a copy with something odd in one place, for each place and each kind of oddity.
local function spoilt(good, try, only)
	local function copy(t)
		local new = {}
		for k, v in t do
			new[k] = if type(v) == "table" then copy(v) else v
		end
		return new
	end
	local n = 0
	local function walk(part, path)
		for k, v in part do
			local where = path .. tostring(k)
			for i = 1, 10 do
				local odd = copy(good)
				local at = odd
				for step in string.gmatch(path, "[^.]+") do
					at = at[tonumber(step) or step]
				end
				if i == 10 and type(k) == "number" then
					table.remove(at, k)
				else
					at[k] = ({ 5, -1, 0.5, "abc", true, {}, { 1, 2 }, { a = 1 }, { { 5 } } })[i] -- the tenth: it is not there at all
				end
				n += 1
				local fine, why = pcall(try, odd, where, n)
				if not fine then
					error(where .. ", oddity " .. i .. ": " .. tostring(why), 0)
				end
			end
			if type(v) == "table" and not (only and string.find(where, only)) then
				walk(v, where .. ".")
			end
		end
	end
	walk(good, "")
	return n
end
`;
const run = (code, more = {}) => luau({ ...more, ...MADE }, `${HEAD}\n${code}\nreturn table.concat(said, "\\n")`);

// ---------------------------------------------------------------- two thousand evenings

const ROUGH = 'trouble = { fail = 0.1, mute = 0.1, twice = 0.1, snail = 0.03, stuck = 0.01, deaf = 0.2 }';
/** What goes wrong in them. Four people and two servers are enough: they meet all the time, and hop from one to the other. */
const KINDS = {
  'nothing goes wrong': '',
  'one request in five fails or seems to': ROUGH,
  'servers fall over': `${ROUGH}, falls = 30`,
  'servers are shut down': `${ROUGH}, closes = 30`,
  'one server is cut off from the stores and from everybody': 'trouble = { fail = 0.05, mute = 0.05, deaf = 1 }, cut = 120',
  'all of it, and no stores for a while': `${ROUGH}, falls = 50, closes = 50, cut = 60, down = 60`,
};
const EACH = 340;

const evenings = (kind, from, n) => run(`
	Keep.TIME.look = 1 -- quicker to play, and nothing here hangs on a second
	local sums = { evenings = ${n}, bad = 0, first = "", ps = 0, things = 0, fights = 0, undone = 0, requests = 0, hops = 0, slow = 0, slowest = 0 }
	local undo = Keep.undo
	function Keep.undo(...)
		sums.undone += 1
		undo(...)
	end
	for seed = ${from}, ${from + n - 1} do
		local w = Mock.evening(Keep, seed, { people = 4, minutes = 1.5, servers = 2, ${KINDS[kind]} })
		if #w.problems > 0 then
			sums.bad += 1
			sums.first = if sums.first == "" then "evening " .. seed .. ", " .. w.problems[1] else sums.first
		end
		local ps, things = w:missing()
		sums.ps += ps
		sums.things += things
		sums.fights += w.fights
		sums.requests += w.mock.requests
		sums.hops += #w.waits
		for _, seconds in w.waits do
			sums.slow += if seconds > 5 then 1 else 0
			sums.slowest = math.max(sums.slowest, seconds)
		end
	end
	local list = {}
	for k, v in sums do
		table.insert(list, string.format("%q:%s", k, if type(v) == "string" then string.format("%q", v) else tostring(v)))
	end
	say("{" .. table.concat(list, ",") .. "}")`);

if (!isMainThread && workerData?.evenings) {
  for (const [kind, from, n] of workerData.evenings) parentPort.postMessage([kind, JSON.parse(await evenings(kind, from, n))]);
  parentPort.close();
} else {
  // They run side by side, and while the cases further down are being played.
  const sums = {};
  const jobs = Object.keys(KINDS).flatMap((kind, i) => [[kind, 1 + i * 10000, EACH / 2], [kind, 5001 + i * 10000, EACH / 2]]);
  const played = skip ? null : Promise.all([0, 1].map((half) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { evenings: jobs.filter((_, i) => i % 2 === half) } });
    worker.on('error', reject).on('exit', resolve).on('message', ([kind, more]) => {
      const all = (sums[kind] ??= {});
      for (const [k, v] of Object.entries(more)) all[k] = typeof v === 'string' ? all[k] || v : k === 'slowest' ? Math.max(all[k] ?? 0, v) : (all[k] ?? 0) + v;
    });
  })));

  // ---------------------------------------------------------------- one by one

  const CASES = {
    'somebody comes, earns, buys and goes: the next day all of it is there': `
      local w = lab(1)
      local a = w:server("A")
      a:come(1)
      expect(a.seats[1].save.v, 1, "until then they are a guest")
      w.mock:run(2)
      a:does(1, "earn", 50)
      w.mock:run(30)
      a:does(1, "buy")
      a:go(1)
      w.mock:run(86400)
      local seat = w:server("B"):come(1)
      w.mock:run(3)
      expect(seat.guest, false)
      expect(has(seat.save), "20 Ps, 1 things")
      sound(w)`,

    'from one server to the next it takes seconds, whether they hear each other or not': `
      for _, deaf in { 0, 1 } do
        local worst = 0
        for seed = 1, 40 do
          local w = lab(seed)
          w.mock.trouble.deaf = deaf
          local a, b = w:server("A"), w:server("B")
          a:come(1)
          w.mock:run(2)
          a:does(1, "earn", 50)
          w.mock:run(10)
          a:does(1, "buy")
          a:go(1)
          b:come(1)
          w.mock:run(20)
          worst = math.max(worst, w.waits[2])
          expect(has(b.seats[1].save), "20 Ps, 1 things")
          sound(w)
        end
        say((if deaf == 0 then "they hear each other: " else "they do not: ") .. string.format("%.1f s at the most", worst))
        expect(worst < 4, true)
      end`,

    'pulled plug in a fight: the body stays for twenty seconds, and the life comes right after it': `
      for seed = 1, 20 do
        local w = lab(seed)
        local a, b = w:server("A"), w:server("B")
        a:come(1)
        a:come(2)
        w.mock:run(2)
        a:does(1, "earn", 50)
        a:does(2, "earn", 70)
        b:come(1)
        w.mock:run(12)
        expect(b.seats[1].guest, true)
        a:beats(2, 1, false)
        w.mock:run(8)
        a:go(1)
        w.mock:run(10)
        expect(w.waits[3] > 20 and w.waits[3] < 23, true, "after " .. w.waits[3])
        expect(has(b.seats[1].save) .. ", " .. has(a.seats[2].save), "0 Ps, 0 things, 120 Ps, 0 things")
        sound(w)
      end`,

    'a server that has fallen over is not waited for for long, and one that fell long ago hardly at all': `
      for _, later in { 1, 1000 } do
        local worst = 0
        for seed = 1, 20 do
          local w = lab(seed)
          local a = w:server("A")
          a:come(1)
          w.mock:run(2)
          a:does(1, "earn", 50)
          w.mock:run(10)
          a:falls()
          w.mock:run(later)
          local b = w:server("B")
          b:come(1)
          w.mock:run(60)
          worst = math.max(worst, w.waits[2])
          expect(has(b.seats[1].save), "50 Ps, 0 things")
          sound(w)
        end
        say(string.format("fallen %d s ago: %.0f s at the most", later, worst))
        expect(worst < (if later == 1 then 37 else 13), true)
      end`,

    'a server that everybody took for dead writes nothing any more when it is back': `
      local w = lab(5)
      local a, b = w:server("A"), w:server("B")
      a:come(1)
      w.mock:run(2)
      a:does(1, "earn", 50)
      w.mock:run(10)
      a.world.cut, w.mock.trouble.deaf = true, 1
      a:does(1, "earn", 1000)
      b:come(1)
      w.mock:run(60)
      expect(has(b.seats[1].save), "50 Ps, 0 things")
      b:does(1, "buy")
      a.world.cut = false
      w.mock:run(200)
      expect(w.lost, 1)
      expect(a.seats[1].guest, true)
      expect(has(w:life(1).save), "20 Ps, 1 things")
      sound(w, true)`,

    'an answer gets lost: the same thing is not written twice, and the fight is not booked twice': `
      local w = lab(6)
      local a, writings = w:server("A"), 0
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 50)
      w.mock:run(10)
      w.after = function()
        writings += 1
      end
      w.mock.trouble.mute = 1
      a:beats(2, 1, true)
      w.mock:run(20)
      expect(writings, 2)
      expect(#w:life(1).fights .. #w:life(2).fights, "11")
      expect(w:life(1).fights[1].no, w:life(2).fights[1].no)
      expect(tostring(w:life(1).fights[1].won) .. tostring(w:life(2).fights[1].won), "falsetrue")
      expect(has(w:life(2).save), "50 Ps, 0 things")
      sound(w)`,

    'the answer never comes, and by the time it is asked for again the life has long been somewhere else: it still counts as written': `
      local w = lab(14)
      local a, b = w:server("A"), w:server("B")
      for i = 1, 3 do
        a:come(i)
      end
      b:come(4)
      w.mock:run(3)
      a:does(1, "earn", 50)
      a:does(1, "buy")
      w.mock:run(10)
      -- The second writing from here on is the one: their last, with the fight in it.
      local writings = 0
      w.after = function()
        writings += 1
        w.mock:at(w.mock.t, nil, function()
          w.mock.trouble.stuck = if writings == 1 then 1 else 0
        end)
      end
      a:does(1, "earn", 10)
      a:beats(2, 1, true)
      a:go(1)
      w.mock:run(2)
      expect(writings, 2)
      b:come(1)
      w.mock:run(3)
      for _ = 1, 7 do
        b:does(1, "earn", 10)
        b:beats(4, 1, true)
        w.mock:run(3)
      end
      expect(w:life(1).by, "B-2")
      b:go(1)
      w.mock:run(30)
      expect(w.undone, 0)
      expect(has(w:life(2).save), "30 Ps, 1 things")
      sound(w)`,

    'two servers that wait for each other\'s people do not drive each other mad': `
      local w = lab(16)
      local a, b = w:server("A"), w:server("B")
      a:come(1)
      b:come(2)
      w.mock:run(3)
      -- Both have pulled the plug, and each of them is on the other server already while the body stays on the first.
      b:come(1)
      a:come(2)
      local before = w.mock.requests
      w.mock:run(20)
      say(w.mock.requests - before .. " requests in twenty seconds for the two of them")
      expect(w.mock.requests - before < 20, true)
      a:go(1)
      b:go(2)
      w.mock:run(5)
      expect(a.seats[2].guest or b.seats[1].guest, false)
      sound(w)`,

    'a request that never comes back holds nobody up for ever': `
      local w = lab(7)
      local a = w:server("A")
      w.mock.trouble.stuck = 1
      a:come(1)
      w.mock:run(1)
      w.mock.trouble.stuck = 0
      w.mock:run(45)
      expect(a.seats[1].guest, false)
      w.mock.trouble.stuck = 1
      a:does(1, "earn", 50)
      w.mock:run(7)
      w.mock.trouble.stuck = 0
      a:does(1, "buy")
      w.mock:run(60)
      expect(has(w:life(1).save), "20 Ps, 1 things")
      sound(w)`,

    'the last writing never comes back, and another server is waiting for it: not even then for long': `
      local held = 0
      for seed = 1, 12 do
        local w = lab(seed)
        local a, b = w:server("A"), w:server("B")
        a:come(1)
        w.mock:run(3)
        a:does(1, "earn", 50)
        w.mock:run(10)
        w.mock.trouble.gone = 1
        a:does(1, "buy")
        a:go(1)
        w.mock:run(1)
        w.mock.trouble.gone = 0
        held += if w:life(1).lock then 1 else 0
        b:come(1)
        w.mock:run(12)
        expect(b.seats[1].guest, false, "with the dice " .. seed .. ":")
        expect(has(b.seats[1].save), "20 Ps, 1 things")
        sound(w)
      end
      expect(held, 12, "not written yet when somebody else asked for them:")`,

    'the stores do not work for ten minutes: it is tried again, later and later, and nobody notices': `
      local w = lab(8)
      local a = w:server("A")
      a:come(1)
      w.mock:run(5)
      w.mock.trouble.down = true
      local before = w.mock.requests
      for _ = 1, 30 do
        w.mock:run(20)
        a:does(1, "earn", 40)
        a:does(1, "buy")
      end
      say(w.mock.requests - before .. " requests for one person in that time")
      expect(w.mock.requests - before < 20, true)
      w.mock.trouble.down = false
      w.mock:run(80)
      expect(has(w:life(1).save), "300 Ps, 30 things")
      expect(w.lost + w.undone, 0)
      sound(w)`,

    'the stores do not work when somebody comes: a guest who has nothing and loses nothing, until they get what is theirs': `
      local w = lab(9)
      local a, b = w:server("A"), w:server("B")
      a:come(1)
      w.mock:run(2)
      a:does(1, "earn", 50)
      a:go(1)
      w.mock:run(10)
      w.mock.trouble.down = true
      b:come(1)
      w.mock:run(200)
      expect(b.seats[1].guest, true)
      b.keep:wish(1)
      b.keep:moved({ { from = 1, ps = 0, things = {} } })
      w.mock:run(5)
      w.mock.trouble.down = false
      w.mock:run(80)
      expect(b.seats[1].guest, false)
      expect(has(b.seats[1].save), "50 Ps, 0 things")
      expect(#w:life(1).fights, 0)
      sound(w)`,

    'the server falls between the loser and the winner: something is gone, but nothing is there twice': `
      local w = lab(10)
      local a = w:server("A")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 50)
      a:does(2, "earn", 70)
      w.mock:run(10)
      a:does(1, "buy")
      w.mock:run(10)
      w.after = function(key, new)
        if key == "User_1" and next(new.save.log) then
          a:falls()
        end
      end
      a:beats(2, 1, true)
      w.mock:run(10)
      expect(a.world.dead, true)
      local b = w:server("B")
      b:come(1)
      b:come(2)
      w.mock:run(60)
      expect(has(b.seats[1].save) .. ", " .. has(b.seats[2].save), "0 Ps, 0 things, 70 Ps, 0 things")
      expect(sound(w, true), 20)`,

    'the server falls at every single moment of a night in which everything goes from hand to hand': `
      -- after so many writings, or after so many seconds; 0 = not at all
      local function night(writings, seconds)
        local w = lab(11)
        local a, n = w:server("A"), 0
        w.after = function()
          n += 1
          if n == writings then
            a:falls()
          end
        end
        if seconds > 0 then
          w.mock:at(seconds, nil, function()
            a:falls()
          end)
        end
        for i = 1, 4 do
          a:come(i)
        end
        w.mock:run(2)
        local function go(f, pause)
          if not a.world.dead then
            f()
            w.mock:run(pause)
          end
        end
        go(function()
          for i = 1, 4 do
            a:does(i, "earn", 40)
            a:does(i, "buy")
          end
        end, 0.4)
        for _, pair in { { 1, 2 }, { 3, 1 }, { 2, 3 }, { 4, 2 }, { 3, 4 }, { 1, 3 }, { 2, 1 } } do
          go(function()
            a:beats(pair[1], pair[2], true)
          end, 0.35)
        end
        w.mock:run(12)
        w.after = nil
        local b = w:server("B")
        for i = 1, 4 do
          b:come(i)
        end
        w.mock:run(50)
        return n, select(2, sound(w, a.world.dead))
      end
      local writings, worst = night(0, 0), 0
      for i = 1, writings do
        worst = math.max(worst, (select(2, night(i, 0))))
      end
      for i = 1, 120 do
        worst = math.max(worst, (select(2, night(0, i / 10))))
      end
      say("after each of its " .. writings .. " writings, and in each of 120 tenths of a second: up to " .. worst .. " of 4 things gone, none there twice")`,

    'the loser can never be written: the winner is put back, and so is whoever has had it from them since': `
      for _, deaf in { 0, 1 } do
        local w = lab(12)
        local a, b = w:server("A"), w:server("B")
        for i = 1, 3 do
          a:come(i)
        end
        w.mock:run(2)
        for i = 1, 3 do
          a:does(i, "earn", 40)
          a:does(i, "buy")
        end
        w.mock:run(10)
        -- A does not get through to the stores any more, and whoever has lost there goes to another server.
        a.world.cut, w.mock.trouble.deaf = true, deaf
        a:beats(2, 1, true)
        a:go(1)
        b:come(1)
        w.mock:run(5)
        a:beats(3, 2, true)
        expect(has(a.seats[3].save), "30 Ps, 3 things")
        w.mock:run(130)
        expect(has(b.seats[1].save), "10 Ps, 1 things", "still theirs, for the loss was never written:")
        a.world.cut = false
        w.mock:run(70)
        expect(w.undone, 2)
        expect(has(a.seats[2].save) .. ", " .. has(a.seats[3].save), "10 Ps, 1 things, 10 Ps, 1 things")
        a:does(3, "earn", 5)
        sound(w)
        expect(has(w:life(3).save), "15 Ps, 1 things")
      end`,

    'two take the same things from each other before anything is written: neither waits for the other for ever': `
      local w = lab(13)
      local a = w:server("A")
      for i = 1, 3 do
        a:come(i)
      end
      w.mock:run(2)
      a:does(1, "earn", 60)
      a:does(1, "buy")
      a:does(2, "earn", 60)
      for _ = 1, 4 do
        a:beats(2, 1, true)
        a:beats(1, 2, true)
        a:beats(3, 1, true)
        a:beats(2, 3, true)
      end
      w.mock:run(15)
      for i = 1, 3 do
        expect(#a.keep.lives[i].pages, 0, "still to be written of " .. i .. ":")
      end
      sound(w)`,

    'the server is shut down with sixteen people in the middle of their fights: everybody keeps everything': `
      local slowest = 0
      for seed = 1, 10 do
        local w = lab(seed)
        local a = w:server("A")
        for i = 1, 16 do
          a:come(i)
        end
        w.mock:run(3)
        for i = 1, 16 do
          a:does(i, "earn", 40)
          a:does(i, "buy")
        end
        w.mock:run(0.5)
        for i = 1, 15 do
          a:beats(i + 1, i, true) -- all of it to the next: nobody can be written before the one in front of them
        end
        local t, before = w.mock.t, w.mock.requests
        a:closes()
        w.mock:run(40)
        slowest = math.max(slowest, a.closed - t)
        expect(w.mock.requests - before <= 40, true, w.mock.requests - before .. " requests")
        for i = 1, 16 do
          expect(w:life(i).lock, nil)
        end
        sound(w)
      end
      say(string.format("%.1f s at the most, of the 30 there are", slowest))
      expect(slowest < 27, true)`,

    'the server is shut down while four requests in ten fail: still in time, and nothing is gone': `
      local slowest = 0
      for seed = 1, 40 do
        local w = lab(seed)
        local a = w:server("A")
        for i = 1, 16 do
          a:come(i)
        end
        w.mock:run(3)
        for i = 1, 16 do
          a:does(i, "earn", 40)
        end
        w.mock.trouble.fail, w.mock.trouble.mute, w.mock.trouble.snail = 0.3, 0.1, 0.05
        local t = w.mock.t
        a:closes()
        w.mock:run(31)
        slowest = math.max(slowest, a.closed - t)
        sound(w)
      end
      say(string.format("forty times, %.1f s at the most", slowest))`,

    'gone again before their life was read: whoever comes next does not wait for it': `
      for seed = 0, 60 do
        local w = lab(seed)
        local a, b = w:server("A"), w:server("B")
        w.mock.trouble.deaf = if seed == 0 then 1 else 0 -- nobody can ask, but nothing had been sent off yet
        a:come(1)
        w.mock:run(seed / 100)
        a:go(1)
        b:come(1)
        w.mock:run(20)
        expect(b.seats[1].guest, false, "gone after " .. seed .. " hundredths of a second:")
        expect(w.waits[#w.waits] < 5, true, "after " .. w.waits[#w.waits])
        sound(w)
      end`,

    'the stores let hardly anything through: everybody has to wait, and then all of it is there': `
      local w = lab(15)
      local a = w:server("A")
      for i = 1, 16 do
        a:come(i)
      end
      w.mock:run(3)
      w.mock.trouble.limit = 0.01 -- seven a minute, for sixteen people
      for s = 1, 60 do
        w.mock:run(10)
        a:does(1 + s % 16, "earn", 40)
        a:does(1 + s % 16, "buy")
        a:beats(1 + (s + 5) % 16, 1 + s % 16, true)
      end
      w.mock.trouble.limit = 1
      w.mock:run(130)
      for i = 1, 16 do
        expect(#a.keep.lives[i].pages, 0, "still to be written of " .. i .. ":")
      end
      say(w.mock.dropped .. " of " .. w.mock.requests .. " requests were turned away")
      sound(w)`,

    'back on the same server while the last writing is still on its way': `
      for seed = 1, 20 do
        local w = lab(seed)
        local a = w:server("A")
        a:come(1)
        w.mock:run(2)
        a:does(1, "earn", 50)
        a:go(1)
        a:come(1)
        w.mock:run(1)
        a:go(1)
        a:come(1)
        w.mock:run(12)
        expect(a.seats[1].guest, false)
        expect(has(a.seats[1].save), "50 Ps, 0 things")
        sound(w)
      end`,

    'two servers want the same person at the same moment: one gets them, and the other one waits': `
      for seed = 1, 20 do
        local w = lab(seed)
        local a, b = w:server("A"), w:server("B")
        a:come(1)
        b:come(1)
        w.mock:run(10)
        expect(a.seats[1].guest ~= b.seats[1].guest, true)
        -- An answer about some earlier visit has been a long time on its way: that does not count.
        for _, place in { a, b } do
          place.keep:heard({ m = "free", id = 1, by = "long ago" })
        end
        w.mock:run(50)
        expect(a.seats[1].guest ~= b.seats[1].guest, true)
        expect(w.lost, 0)
        sound(w)
      end`,

    'a life from a newer version of the game is not touched, and whoever it belongs to walks about as a guest': `
      for _, life in { { v = 1, n = 3, by = "x", fights = {}, save = { v = 2, gold = 5 } }, { v = 2, n = 3, by = "x", fights = {}, save = { v = 1 } } } do
        local w = lab(1)
        local a = w:server("A")
        w.mock.values.Lives.User_1 = { value = life, version = 7 }
        a:come(1)
        w.mock:run(200)
        expect(a.seats[1].guest, true)
        expect(#w.mock.warnings, 1)
        a:go(1)
        w.mock:run(20)
        expect(w.mock.values.Lives.User_1.version, 7)
        sound(w)
      end`,

    'a life that nobody can make sense of any more: they begin again, and it is put aside': `
      for _, odd in { "abc", 5, true, { 1, 2 }, { v = 1, n = 1, fights = {}, save = "x" }, { v = 1, n = 1, fights = {}, save = {} } } do
        local w = lab(1)
        local a = w:server("A")
        w.mock.values.Lives.User_1 = { value = odd, version = 7 }
        w.check = function() end -- the odd one cannot be counted
        a:come(1)
        w.mock:run(1)
        w.check = nil
        expect(a.seats[1].guest, false)
        a:does(1, "earn", 50)
        a:go(1)
        w.mock:run(10)
        expect(has(w:life(1).save), "50 Ps, 0 things")
        expect(type(w:life(1).odd), type(odd))
        sound(w)
      end`,

    'somebody has helped by hand and got something wrong around the save: nobody is locked out for good, and everything of theirs is there': `
      local w = lab(1)
      for _, name in { "A", "B" } do
        local place = w:server(name)
        place:come(1)
        place:come(2)
        w.mock:run(3)
        place:does(1, "earn", 50)
        place:does(2, "earn", 30)
        place:beats(1, 2, true)
        w.mock:run(10)
        place:go(2)
        if name == "A" then
          place:go(1)
          w.mock:run(10)
        end
      end
      local good = w:life(1)
      expect(has(good.save), "160 Ps, 0 things")
      expect(#good.past > 0 and #good.fights > 0 and good.lock ~= nil, true)
      local n = spoilt(good, function(odd, where, n)
        local w = lab(n)
        w.check = function() end -- what comes out of nowhere here cannot be counted
        local a = w:server("C")
        w.mock.values.Lives.User_1 = { value = odd, version = 7 }
        a:come(1)
        a:come(2)
        w.mock:run(40)
        if (where == "v" and odd.v == 5) or where == "save.v" and type(odd.save.v) == "number" then
          expect(a.seats[1].guest, true, "that is another version")
          return
        end
        expect(a.seats[1].guest, false)
        a:beats(1, 2, true)
        a:go(1)
        w.mock:run(10)
        expect(w:life(1).lock, nil)
        expect(w:life(1).fights[#w:life(1).fights].won, true)
        expect(has(w:life(1).save), if where == "save" or where == "save.v" then "0 Ps, 0 things" else "160 Ps, 0 things")
      end, "^save$")
      say(n .. " oddities")`,

    'a life that is deleted while somebody plays does not come back': `
      local w = lab(2)
      local a = w:server("A")
      a:come(1)
      w.mock:run(2)
      a:does(1, "earn", 50)
      w.mock:run(10)
      w.mock.values.Lives.User_1 = nil
      a:does(1, "earn", 50)
      w.mock:run(10)
      expect(w.lost, 1)
      expect(w:life(1), nil)`,

    'half a letter, a number that is none, a function: all the rest is written all the same': `
      local w = lab(3)
      local a = w:server("A")
      a:come(1)
      w.mock:run(2)
      local save = a.seats[1].save
      save.name, save.odd, save.far, save.how = string.sub("Zoë", 1, 3), 0 / 0, math.huge, print
      a:does(1, "earn", 50)
      w.mock:run(10)
      local kept = w:life(1).save
      expect(kept.name .. " " .. kept.odd .. " " .. kept.far .. " " .. tostring(kept.how), "Zo 0 0 nil")
      sound(w)`,

    'sixteen people who never stop doing things that matter: how many requests that is': `
      local w = lab(4)
      local a = w:server("A")
      for i = 1, 16 do
        a:come(i)
      end
      w.mock:run(3)
      local before = w.mock.requests
      for s = 1, 300 do
        w.mock:run(1)
        a:does(1 + s % 16, "earn", 5)
        for i = 1, 16 do
          a.keep:wish(i)
        end
        if s % 5 == 0 then
          a:beats(1 + s % 16, 1 + (s + 7) % 16, true)
        end
      end
      local minute = (w.mock.requests - before) / 5
      say(minute .. " a minute when all of them do something every second and there is a fight every five (this server may 700, and all servers together 20 more for each person: 320)")
      expect(minute < 200, true)
      expect(w.mock.dropped, 0)
      before = w.mock.requests
      for s = 1, 90 do
        w.mock:run(10)
        for i = s % 3 + 1, 16, 3 do
          a:does(i, "earn", 5)
        end
      end
      say(string.format("%.0f a minute when each of them does something twice a minute", (w.mock.requests - before) / 15))
      sound(w)`,
  };
  const says = (t, said) => said && said.split('\n').forEach((line) => t.diagnostic(line));
  for (const [name, code] of Object.entries(CASES)) test(name, { skip }, async (t) => says(t, await run(code)));

  // ---------------------------------------------------------------- attacks: each of them was made to lose or to double something, and most of them once did

  const ATTACKS = {
    'their life is on another server, and their body is still about: there is nothing left on it that anybody could take': `
      local w = lab(1)
      local a, b = w:server("A"), w:server("B")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 60)
      a:does(1, "buy")
      w.mock:run(10)
      -- The two servers cannot hear each other, and this one cannot reach the stores for a minute: the other one takes the life.
      a.world.lost = function() end -- the server script kicks them, and that is all: the body stays in the world, as after every pulled plug
      w.mock.trouble.deaf = 1
      b:come(1)
      w.mock:run(40)
      expect(b.seats[1].guest, false, "the other server has them:")
      a:does(1, "earn", 10) -- now A finds out
      w.mock:run(3)
      expect(a.keep.lives[1], nil, "A knows that they are not theirs any more:")
      a:beats(2, 1, true)
      a:go(1)
      w.mock:run(10)
      sound(w, true)`,

    'somebody who lives here has had it off one and loses it to another, and the server falls: it is there only once': `
      local w = lab(1)
      local a = w:server("A")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 60)
      a:does(1, "buy")
      w.mock:run(10)
      local bot = { save = w.rules.new() }
      a.seats[-1] = bot
      -- What the world says about it. The one who lives here is told nothing.
      local function took(winner, loser)
        local x, y = a.seats[winner].save, a.seats[loser].save
        w:change({ x, y }, "beat", true)
        local post, i = {}, 0
        if winner > 0 then
          post[i] = { to = winner, msg = { m = "tell", k = "took", who = "Sharon", cash = 30, got = {}, flogged = {} } }
          i += 1
        end
        if loser > 0 then
          post[i] = { to = loser, msg = { m = "tell", k = "over", who = "Sharon", lost = 30 } }
        end
        a.keep:hear(post, function(seat)
          return if seat > 0 then seat else nil
        end)
      end
      -- The key of the loser has a bad moment.
      local update = getmetatable(a.world.lives).__index.UpdateAsync
      local stores = setmetatable({ UpdateAsync = function(self, key, ...)
        if key == "User_1" then
          a.world.wait(1)
          error("502")
        end
        return update(a.world.lives, key, ...)
      end }, { __index = a.world.lives })
      a.keep.lives[1].store = stores
      took(-1, 1)
      w.mock:run(3)
      took(2, -1)
      w.mock:run(3)
      a:falls()
      w.mock:run(60)
      a.seats = {}
      sound(w, true)`,

    'a guest has had it off one and loses it to another, and the server falls: it is there only once': `
      local w = lab(1)
      local a = w:server("A")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 60)
      a:does(1, "buy")
      w.mock:run(10)
      local broken = setmetatable({ UpdateAsync = function()
        a.world.wait(1)
        error("502")
      end }, { __index = a.world.lives })
      local good = a.world.lives
      a.world.lives = broken
      a:come(3)
      a.world.lives = good
      a.keep.lives[1].store = broken
      w.mock:run(2)
      expect(a.seats[3].guest, true)
      a:beats(3, 1, true)
      w.mock:run(1)
      a:beats(2, 3, true)
      w.mock:run(3)
      a:falls()
      w.mock:run(3)
      sound(w, true)`,

    'one buys something and finishes somebody in the same breath: nothing is sent before all of it is known': `
      local w = lab(1)
      local a = w:server("A")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 60)
      a:does(1, "buy")
      w.mock:run(10)
      local bad = false
      a.keep.lives[1].store = setmetatable({ UpdateAsync = function()
        a.world.wait(1)
        error("502")
      end }, { __index = a.world.lives })
      w:change({ a.seats[2].save, a.seats[1].save }, "beat", true)
      local post = { [0] = { to = 2, msg = { m = "tell", k = "bought" } }, { to = 2, msg = { m = "tell", k = "took", who = "One", cash = 0, got = {}, flogged = {} } }, { to = 1, msg = { m = "tell", k = "over", who = "Two", lost = 0 } } }
      a.keep:hear(post, function(seat)
        return seat
      end)
      w.mock:run(5)
      a:falls()
      w.mock:run(5)
      sound(w, true)`,

    'the body goes in the same breath in which they are finished, and we are told of that first': `
      local w = lab(1)
      local a = w:server("A")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(1, "earn", 60)
      a:does(1, "buy")
      w.mock:run(10)
      a.keep.lives[1].store = setmetatable({ UpdateAsync = function()
        a.world.wait(1)
        error("502")
      end }, { __index = a.world.lives })
      w:change({ a.seats[2].save, a.seats[1].save }, "beat", true)
      a:go(1)
      a.keep:hear({ [0] = { to = 2, msg = { m = "tell", k = "took", who = "One", cash = 0, got = {}, flogged = {} } }, { to = 1, msg = { m = "tell", k = "over", who = "Two", lost = 0 } } }, function(seat)
        return seat
      end)
      w.mock:run(5)
      a:falls()
      w.mock:run(5)
      sound(w, true)`,

    'three in one breath, in every order and round in a circle, one key has a bad moment, and the server falls after every single writing': `
      local orders = {
        { { 2, 1 }, { 3, 2 } }, { { 3, 2 }, { 2, 1 } }, { { 2, 1 }, { 3, 1 } }, { { 3, 1 }, { 2, 1 } }, { { 3, 1 }, { 3, 2 } },
        { { 2, 1 }, { 3, 2 }, { 1, 3 } }, { { 1, 3 }, { 3, 2 }, { 2, 1 } }, { { 2, 1 }, { 1, 2 } }, { { 2, 1 }, { 1, 2 }, { 3, 1 } }, { { 2, 1 }, { 3, 2 }, { 2, 3 }, { 1, 2 } },
      }
      local runs = 0
      for o, order in orders do
        for bad = 0, 3 do
          for falls = 0, 5 do -- 0: it does not
            for _, goes in { 0, 1, 2 } do
              local w = lab(o * 1000 + bad * 100 + falls)
              local a = w:server("A")
              for i = 1, 3 do
                a:come(i)
              end
              w.mock:run(2)
              for i = 1, 3 do
                a:does(i, "earn", 60)
                a:does(i, "buy")
              end
              w.mock:run(10)
              local wrote = 0
              for i = 1, 3 do
                a.keep.lives[i].store = setmetatable({ UpdateAsync = function(_, ...)
                  if i == bad and wrote < 2 and w.mock.t < 40 then
                    a.world.wait(1)
                    error("502")
                  end
                  local value, info = a.world.lives:UpdateAsync(...)
                  wrote += 1
                  if wrote == falls and not a.world.dead then
                    a:falls()
                  end
                  return value, info
                end }, { __index = a.world.lives })
              end
              local list = {}
              for _, one in order do
                table.insert(list, { one[1], one[2], true })
              end
              a:breath(list, if goes > 0 then goes else nil)
              w.mock:run(1)
              if not a.world.dead and a.seats[1] and a.seats[3] then
                a:breath({ { 1, 3, true } })
              end
              w.mock:run(20)
              if falls > 0 and not a.world.dead then
                a:falls()
              end
              w.mock:run(5)
              sound(w, falls > 0)
              runs += 1
            end
          end
        end
      end
      say(runs .. " ways")`,

    'one who lives here, or a guest, has it off somebody whose life is on another server already: it is taken off them again': `
      for _, who in { -1, 3 } do
        local w = lab(1)
        local a, b = w:server("A"), w:server("B")
        a:come(1)
        a:come(2)
        if who == -1 then
          a:bot(-1)
        end
        w.mock:run(2)
        a:does(1, "earn", 60)
        a:does(1, "buy")
        w.mock:run(10)
        local good = a.world.lives
        if who == 3 then -- a guest, whose life cannot be read
          a.world.lives = setmetatable({ UpdateAsync = function()
            a.world.wait(1)
            error("502")
          end }, { __index = good })
          a:come(3)
          a.world.lives = good
        end
        w.mock.trouble.deaf = 1
        local cut = a.keep.lives[1]
        cut.store = setmetatable({ UpdateAsync = function()
          a.world.wait(1)
          error("502")
        end }, { __index = good })
        b:come(1)
        w.mock:run(45)
        expect(b.seats[1].guest, false, "the other server has them:")
        a:beats(who, 1, true)
        w.mock:run(1)
        cut.store = good
        cut.next = 0
        w.mock:run(3)
        expect(w.bared, 1, "it is taken off them again:")
        a:beats(2, who, true)
        a:go(1)
        w.mock:run(10)
        a:go(2)
        w.mock:run(10)
        sound(w, true)
        expect(w:life(2).lock, nil)
      end`,

    'an answer comes late, and a newer writing had got through without a word: that one counts as well': `
      local w = lab(1)
      local a, b = w:server("A"), w:server("B")
      a:come(1)
      a:come(2)
      w.mock:run(2)
      a:does(2, "earn", 60)
      a:does(2, "buy")
      w.mock:run(10)
      local calls = 0
      a.keep.lives[2].store = setmetatable({ UpdateAsync = function(_, ...)
        calls += 1
        if calls == 1 then
          a.world.wait(20) -- arrives late, when the life has long been somewhere else
          return a.world.lives:UpdateAsync(...)
        end
        a.world.lives:UpdateAsync(...)
        return coroutine.yield() -- gets through, and nobody is ever told
      end }, { __index = a.world.lives })
      a:beats(1, 2, true)
      w.mock:run(1)
      a:does(2, "earn", 10)
      a:beats(1, 2, true)
      a:go(2)
      w.mock:run(3)
      b:come(2)
      w.mock:run(40)
      expect(b.seats[2].guest, false)
      expect(w.undone, 0, "nobody is put back, because all of it was written:")
      sound(w)`,

    'every answer takes eleven seconds, and the server is shut down: nothing is gone': `
      local gone, all, late = 0, 0, 0
      for seed = 1, 5 do
        local w = lab(seed)
        local a = w:server("A")
        for i = 1, 16 do
          a:come(i)
        end
        w.mock:run(5)
        w.mock.trouble.quick, w.mock.trouble.slow = 5.1, 5.6
        for i = 1, 16 do
          a:does(i, "earn", 50)
          all += 50
        end
        a:closes()
        w.mock:run(31)
        local ps = w:missing()
        gone += ps
        late += if a.closed then 0 else 1
      end
      say("five shutdowns: " .. gone .. " of " .. all .. " Ps gone, " .. late .. " not done in time")
      expect(gone, 0)`,

    'the same in the middle of eight fights, with answers after six to nine seconds': `
      local worst, gone, late = 0, 0, 0
      for seed = 1, 10 do
        local w = lab(seed)
        local a = w:server("A")
        for i = 1, 16 do
          a:come(i)
        end
        w.mock:run(5)
        for i = 1, 16 do
          a:does(i, "earn", 50)
        end
        w.mock:run(20)
        w.mock.trouble.quick, w.mock.trouble.slow = 3, 4.5
        for i = 1, 16 do
          a:does(i, "earn", 70)
        end
        for i = 1, 8 do
          a:beats(i, 17 - i, true)
        end
        a:closes()
        w.mock:run(31)
        local ps, things = w:missing()
        gone += ps
        late += if a.closed then 0 else 1
      end
      say("ten shutdowns with slow stores: " .. gone .. " Ps gone, " .. late .. " not done in time")
      expect(gone, 0)`,

    'no stores for half an hour, and in the second in which they are back everybody goes to another server': `
      for _, minutes in { 5, 15, 30 } do
        local w = lab(1)
        local a, b = w:server("A"), w:server("B")
        for i = 1, 16 do
          a:come(i)
        end
        w.mock:run(5)
        w.mock.trouble.down = true
        for s = 1, minutes * 12 do
          w.mock:run(5)
          a:does(1 + s % 16, "earn", 50)
          a:beats(1 + s % 16, 1 + (s * 5 + 7) % 16 == 1 + s % 16 and 1 + (s + 1) % 16 or 1 + (s * 5 + 7) % 16, true)
        end
        local pages, deepest = 0, 0
        for _, life in a.keep.all do
          pages += #life.pages
          deepest = math.max(deepest, #life.pages)
        end
        w.mock.trouble.down = false
        local t0 = w.mock.t
        for i = 1, 16 do
          a:go(i)
          b:come(i)
        end
        w.mock:run(400)
        local worst = 0
        for i = 17, #w.waits do
          worst = math.max(worst, w.waits[i])
        end
        local ps, things = w:missing()
        local all = 0
        for _, n in w.truth do all += n end
        say(string.format("%d minutes without stores: %d pages waiting, %d for one person; in on the next server after %.0f s at worst, %d of %d Ps gone, put back %d times", minutes, pages, deepest, worst, ps, all, w.undone))
      end`,

    'no stores for ten minutes, half of the people go home, and in the second in which they are back the server is shut down': `
      for seed = 1, 5 do
        local w = lab(seed)
        local a = w:server("A")
        for i = 1, 16 do
          a:come(i)
        end
        w.mock:run(8)
        w.mock.trouble.down = true
        for s = 1, 60 do
          w.mock:run(10)
          a:does(1 + s % 16, "earn", 50)
          a:beats(1 + s % 16, 1 + (s + 5) % 16, true)
        end
        for i = 1, 8 do
          a:go(i)
        end
        w.mock:run(300)
        w.mock.trouble.down = false
        a:closes()
        w.mock:run(31)
        expect(a.closed ~= nil, true, "in time:")
        sound(w)
      end`,

    'nobody is left, so the server may send hardly anything, and it is then that it is shut down': `
      for _, fails in { 0, 0.4 } do
        local worst, late, gone = 0, 0, 0
        for seed = 1, 10 do
          local w = lab(seed)
          local a = w:server("A")
          for i = 1, 16 do
            a:come(i)
          end
          w.mock:run(5)
          for s = 1, 40 do
            w.mock:run(1)
            a:does(1 + s % 16, "earn", 50)
            a:beats(1 + s % 16, 1 + (s + 7) % 16, true)
          end
          w.mock.trouble.fail = fails
          for i = 1, 16 do
            a:does(i, "earn", 50)
          end
          for i = 1, 8 do
            a:beats(i, 17 - i, true)
            a:beats(17 - i, i, true)
          end
          a.world.players = 0
          local t0 = w.mock.t
          a:closes()
          w.mock:run(31)
          late += if a.closed then 0 else 1
          worst = math.max(worst, (a.closed or 1e9) - t0)
          gone += (w:missing())
        end
        say(string.format("%d requests in 100 fail: shut after %.1f s at worst, %d of 10 not in time, %d Ps gone", fails * 100, worst, late, gone))
        expect(gone, 0)
      end`,

    'one save that nobody can copy, a mile deep: all the others are written, soon and when the server is shut down': `
      local w = lab(1)
      local a = w:server("A")
      for i = 1, 6 do
        a:come(i)
      end
      w.mock:run(3)
      for i = 1, 6 do
        a:does(i, "earn", 50)
      end
      local deep = {}
      for _ = 1, 30000 do
        deep = { [0] = deep }
      end
      a.keep.lives[1].save.deep = { [0] = deep } -- a mile deep: whoever tries to copy it breaks off
      w.mock:run(20)
      local written = 0
      for i = 2, 6 do
        if has(w:life(i).save) == "50 Ps, 0 things" then
          written += 1
        end
      end
      say(written .. " of the other five are written while somebody has something odd")
      for i = 2, 6 do
        a:does(i, "earn", 20)
      end
      a:closes()
      w.mock:run(31)
      local left = 0
      for i = 2, 6 do
        if has(w:life(i).save) == "70 Ps, 0 things" then
          left += 1
        end
      end
      say(left .. " of the other five are written when the server is shut down")
      expect(written + left, 10)
      expect(w:life(1).save.deep, nil, "that one could not be:")`,

    'something in the middle of a list that no store takes, and a save that holds itself: the rest is written, and in its place': `
      local w = lab(1)
      local a = w:server("A")
      a:come(1)
      a:come(2)
      w.mock:run(3)
      a:does(1, "earn", 60)
      a:does(2, "earn", 60)
      local save = a.seats[1].save
      save.list = { [0] = 1, print, 3 }
      save.deep = { [0] = { a = { [0] = print, 0 / 0, 1 / 0, "\\xff\\xfe" } } }
      w.mock:run(10)
      expect(has(w:life(1).save), "60 Ps, 0 things")
      expect(#w:life(1).save.list, 3)
      local round = a.seats[2].save
      round.again = { [0] = { [0] = round } }
      a:does(2, "earn", 10)
      w.mock:run(10)
      expect(has(w:life(2).save), "70 Ps, 0 things")
      a:closes()
      w.mock:run(10)
      expect(#w.mock.errors, 0, w.mock.errors[1])
      sound(w)`,

    'clocks that are an hour apart, and half of what servers say to each other gets lost: nobody waits for long': `
      for _, ahead in { 600, -600, 3600, -3600 } do
        local slowest = 0
        for seed = 1, 12 do
          local w = lab(seed)
          local a, b = w:server("A"), w:server("B")
          local now = b.world.now
          b.world.now = function()
            return now() + ahead
          end
          w.mock.trouble.deaf = 0.5
          a:come(1)
          a:come(2)
          w.mock:run(5)
          a:does(1, "earn", 60)
          a:does(1, "buy")
          w.mock:run(seed * 5)
          b:come(1) -- their old server has not heard yet that they have gone
          w.mock:run(3)
          a:beats(2, 1, true)
          w.mock:run(1)
          a:go(1)
          w.mock:run(40)
          expect(b.seats[1].guest, false, ahead .. " s, evening " .. seed .. ": in at last:")
          slowest = math.max(slowest, w.waits[#w.waits])
          b:does(1, "earn", 10)
          b:go(1)
          a:come(1)
          w.mock:run(40)
          expect(a.seats[1].guest, false, ahead .. " s, evening " .. seed .. ": and back again:")
          sound(w)
        end
        say(ahead .. " s ahead: " .. math.ceil(slowest) .. " s at worst")
      end`,

    'clocks that differ, and the old server is alive although a word gets lost now and then: nobody is taken away from it before two minutes are over': `
      for i, ahead in { 0, 600, -600, 0, 600, -600 } do
        local w = lab(i)
        local a, b = w:server("A"), w:server("B")
        local now = b.world.now
        b.world.now = function()
          return now() + ahead
        end
        a:come(1)
        w.mock:run(20)
        a:does(1, "earn", 60)
        w.mock:run(8)
        w.mock.trouble.deaf = 0.1 -- and now and then a word gets lost
        local t0 = w.mock.t
        b:come(1)
        local took
        for _ = 1, 150 do
          w.mock:run(1)
          if not took and b.seats[1].guest == false then
            took = w.mock.t - t0
          end
        end
        expect(took ~= nil and took >= Keep.TIME.hold - 5 and took < Keep.TIME.hold + 20, true, ahead .. " s ahead: taken after " .. tostring(took))
        a:does(1, "earn", 10)
        w.mock:run(10)
        sound(w, true)
      end`,

    'half of the servers run the game of yesterday: what it has never heard of is safe from it': `
      local w = lab(1)
      local a, b = w:server("Old"), w:server("New")
      a.world.edition, b.world.edition = 7, 8
      local fit = a.world.fit
      a.world.fit = function(save)
        save = fit(save)
        if save then
          for thing in save.things do
            if type(thing) == "string" and string.find(thing, "new") then
              save.things[thing] = nil -- never heard of it
            end
          end
        end
        return save
      end
      b:come(1)
      b:come(2)
      w.mock:run(5)
      b:does(1, "earn", 60)
      b:does(2, "earn", 60)
      b:does(1, "buy")
      b.seats[1].save.things["a new one"] = true
      w.truth["a new one"], w.made["a new one"] = 1, 1
      b.keep:wish(1)
      w.mock:run(10)
      b:go(1)
      b:go(2)
      a:come(1)
      a:come(2)
      w.mock:run(20)
      expect(a.seats[1].guest, true, "the old game must not touch what it does not understand:")
      expect(a.seats[2].guest, false)
      a:does(2, "earn", 30)
      a:does(1, "earn", 10) -- as a guest: it does not count
      a:beats(2, 1, true)
      w.mock:run(10)
      a:go(1)
      a:go(2)
      w.mock:run(5)
      expect(w:life(1).lock, nil, "nobody is locked out:")
      b:come(1)
      b:come(2)
      w.mock:run(10)
      expect(b.seats[1].save.things["a new one"], true)
      expect(b.seats[2].guest, false)
      sound(w, true)`,

    'in and out again before anything could be read, and at that moment the server falls: nobody is locked out': `
      local slowest = 0
      for seed = 1, 40 do
        local w = lab(seed)
        local a, b = w:server("A"), w:server("B")
        a:come(1)
        w.mock:run(5)
        a:does(1, "earn", 60)
        a:go(1)
        w.mock:run(20)
        a:come(1)
        w.mock:run(seed / 50)
        a:go(1)
        w.mock:run(seed % 5 / 20)
        a:falls()
        b:come(1)
        w.mock:run(60)
        expect(b.seats[1].guest, false, "evening " .. seed .. ": in at last:")
        slowest = math.max(slowest, w.waits[#w.waits])
        expect(has(b.seats[1].save), "60 Ps, 0 things")
        sound(w)
      end
      say("in on the next server after " .. math.ceil(slowest) .. " s at worst")`,

    'requests that arrive a minute late, long after newer ones': `
      for seed = 1, 30 do
        local w = lab(seed)
        local a, b = w:server("A"), w:server("B")
        for i = 1, 4 do
          a:come(i)
        end
        w.mock:run(5)
        for i = 1, 4 do
          a:does(i, "earn", 60)
          a:does(i, "buy")
        end
        w.mock:run(10)
        w.mock.trouble.snail = 0.5
        for s = 1, 12 do
          local x, y = 1 + s % 4, 1 + (s + 1 + seed % 3) % 4
          if x ~= y and a.seats[x] and a.seats[y] then
            a:beats(x, y, s % 2 == 0)
          end
          w.mock:run(2 + seed % 5)
          if s % 4 == 0 and a.seats[x] then
            a:go(x)
            b:come(x)
          end
        end
        w.mock:run(120)
        w.mock.trouble.snail = 0
        sound(w)
      end`,

    'from one server to the next every few seconds, three of them, for five minutes': `
      for seed = 1, 20 do
        local w = lab(seed)
        local all = { w:server("A"), w:server("B"), w:server("C") }
        all[1]:come(2)
        w.mock:run(5)
        local at = 1
        all[1]:come(1)
        for _ = 1, 80 do
          w.mock:run(1 + 5 * w.mock:dice())
          local s = all[at]
          if not s.seats[1].guest then
            s:does(1, "earn", 10)
            s:does(1, "buy")
            if at == 1 and w.mock:dice() < 0.5 then
              s:beats(2, 1, true)
            end
          end
          s:go(1)
          at = 1 + (at + if w.mock:dice() < 0.5 then 0 else 1) % 3
          all[at]:come(1)
        end
        w.mock:run(40)
        expect(all[at].seats[1].guest, false, "in at last:")
        sound(w)
      end`,
  };
  for (const [name, code] of Object.entries(ATTACKS)) test(name, { skip }, async (t) => says(t, await run(code)));

  // ---------------------------------------------------------------- with the real rules

  /** The modules of shared/ that know about lives and about the town, in Luau, with everything they need. */
  const rules = async (roots) => {
    const { MODULES, everything } = await import('../tools/roblox/translate.mjs');
    const all = new Set();
    const go = (name) => {
      if (!MODULES.includes(name) || all.has(name)) return;
      all.add(name);
      for (const [, next] of readFileSync(new URL(`../shared/${name}.js`, import.meta.url), 'utf8').matchAll(/from '\.\/(\w+)\.js'/g)) go(next);
    };
    roots.forEach(go);
    return everything(MODULES.filter((m) => all.has(m)));
  };
  const RULES = skip ? {} : await rules(['trade', 'word', 'jobs']);
  const REAL = `
    local Trade, Life, Word, Jobs = require("trade"), require("life"), require("word"), require("jobs")
    local THINGS = {}
    for i = 0, #Life.THINGS do
      THINGS[i + 1] = Life.THINGS[i].id
    end
    local function has_at_home(save, id)
      return bit32.btest(save.stash, bit32.lshift(1, id))
    end
    --- The real save, with what people do in the streets.
    local rules = { new = Trade.newStreet, fit = Trade.fitStreet }
    function rules.count(save, add)
      add("Ps", save.cash + save.tin)
      for _, id in THINGS do
        add("thing " .. id, (if Life.owns(save.life, id) then 1 else 0) + (if has_at_home(save, id) then 1 else 0))
      end
      add("pairs of trainers", save.pairs + save.shelfPairs)
      for _, piece in save.wardrobe do
        add("piece " .. piece.id .. " " .. piece.color, 1)
      end
    end
    function rules.earn(save, n)
      save.cash = math.min(Trade.CARRY.cash, save.cash + 5 * n)
    end
    function rules.buy(save, roll)
      local id = THINGS[1 + math.floor(roll * 6)] -- what they can pay for soon
      if Trade.whyNotBuy(save, id) == "" then
        Trade.buy(save, id)
      elseif Trade.whyNotPut(save, id) == "" then
        Trade.put(save, id)
      elseif Trade.whyNotTake(save, id) == "" then
        Trade.take(save, id)
      elseif Trade.whyNotUp(save, "shelves") == "" then
        Trade.doUp(save, "shelves")
      end
    end
    function rules.sell(save, roll)
      for i = 1, #THINGS do
        if Trade.sell(save, THINGS[1 + (i + math.floor(roll * 97)) % #THINGS]) > 0 then
          break
        end
      end
    end
    function rules.strip(save)
      repeat
        local lost = Trade.strip(save, nil)
      until lost.garm == nil
    end
    function rules.beat(winner, loser, all)
      if all then
        Trade.strip(loser, winner, "Somebody")
        Trade.bury(loser)
      else
        Trade.empty(loser, winner)
      end
    end
    local function fitTown(v)
      local town = Word.fitTown(v, Jobs.newWalls())
      Jobs.countWalls(town.walls)
      return town
    end
    --- Always the same letters for the same thing.
    local function text(x)
      if type(x) ~= "table" then
        return tostring(x)
      end
      local keys, parts = {}, {}
      for k in x do
        table.insert(keys, k)
      end
      table.sort(keys, function(a, b)
        return tostring(a) < tostring(b)
      end)
      for _, k in keys do
        table.insert(parts, tostring(k) .. "=" .. text(x[k]))
      end
      return "{" .. table.concat(parts, ",") .. "}"
    end`;
  const real = (code) => run(`${REAL}\n${code}`, RULES);

  test('evenings with the real rules, buying, selling, shelves, fights, new lives: every thing and every Ps is where it was left', { skip }, async (t) => {
    says(t, await real(`
      Keep.TIME.look = 1
      for _, how in { {}, { falls = 60 } } do
        how.people, how.minutes, how.servers = 5, 3, 2
        how.trouble = { fail = 0.1, mute = 0.1, twice = 0.1, snail = 0.03, deaf = 0.2 }
        local ps, things, made, fights, live = 0, 0, 0, 0, 0
        for seed = 1, 20 do
          local w = Mock.evening(Keep, seed, how, rules)
          expect(#w.problems, 0, "evening " .. seed .. ": " .. (w.problems[1] or ""))
          local p, n = w:missing()
          ps += p
          things += n
          fights += w.fights
          for what, m in w.made do
            made += if what == "Ps" then 0 else m
          end
          live += w.truth.Ps
        end
        say(string.format("%s: 20 evenings, %d fights, %d things; gone: %d things and %d of %d Ps", if how.falls then "servers fall" else "bad stores", fights, made, things, ps, live))
        expect(fights > 200 and made > 100, true, fights .. " fights and " .. made .. " things:")
        if not how.falls then
          expect(ps .. " " .. things, "0 0")
        end
      end`));
  });

  test('a life with everything one can have comes back as it was, and what was going on when it was written is over', { skip }, async (t) => {
    says(t, await real(`
      local w = Mock.lab(Keep, 1, rules)
      local a = w:server("A")
      local save = Trade.newStreet()
      for i = 0, #save.house do
        save.house[i] = #Trade.HOUSE[i].prices + 1 -- they begin at 0
      end
      save.cash, save.tin, save.word, save.age, save.fox, save.out = 99999, 5000, 2999, 987654, 123456, 1
      for _, id in THINGS do
        save.stash = bit32.bor(save.stash, bit32.lshift(1, id))
        save.shelf[id] = 2
      end
      save.crew = { key = 1234567890123, name = { [0] = 11, 12 }, color = 9, own = true, with = { [0] = 2234567890, 3234567890, 4234567890, 5234567890 } }
      for i = 0, 11 do
        save.life.met[i] = 6234567890 + i
      end
      for i = 0, 59 do
        save.wardrobe[i] = { id = i, color = 3, from = "TwentyLettersInAName" }
      end
      save = Trade.fitStreet(save)
      local before = text(save)
      a:come(1)
      w.mock:run(2)
      a.seats[1].save = save
      a.keep.lives[1].save = save
      save.out = 2
      a:go(1)
      w.mock:run(5)
      a:come(1)
      w.mock:run(2)
      expect(text(a.seats[1].save), before)
      local size, clothes = Mock.size(w:life(1)), Mock.size(w:life(1).save.wardrobe)
      say(size .. " letters, " .. clothes .. " of them for 60 pieces of clothing that were all won off somebody")
      expect(size < 6000, true)`));
  });

  test('somebody has helped by hand inside a save and got something wrong: that is repaired, all the rest stays, and nobody is locked out', { skip }, async (t) => {
    says(t, await real(`
      local function town(n)
        local w = Mock.lab(Keep, n, rules)
        w.check = function() end -- nothing here has come about in an honest way
        return w, w:server("A")
      end
      local w, a = town(1)
      a:come(1)
      w.mock:run(2)
      local save = a.seats[1].save
      save.cash, save.tin, save.word, save.age, save.fox = 99, 50, 29, 9876, 1234
      save.crew = { key = 1234567890123, name = { [0] = 11, 12 }, color = 9, own = true, with = { [0] = 2234567890 } }
      save.life.met[0] = 6234567890
      save.wardrobe[0] = { id = 1, color = 3, from = "Zed" }
      a:go(1)
      w.mock:run(5)
      local n = spoilt(w:life(1).save, function(odd, where, n)
        local w, a = town(n)
        w.mock.values.Lives.User_1 = { value = { v = 1, n = 5, by = "", fights = {}, save = odd }, version = 7 }
        a:come(1)
        w.mock:run(3)
        expect(a.seats[1].guest, where == "v" and type(odd.v) == "number")
        a:go(1)
        w.mock:run(6)
        local now = w:life(1)
        expect(now.lock, nil)
        if where ~= "v" then
          expect(now.save.cash == 99 or where == "cash", true, "cash:")
          expect(now.save.tin == 50 or where == "tin", true, "tin:")
        end
        expect(#w.mock.errors, 0, w.mock.errors[1])
      end)
      say(n .. " oddities")`));
  });

  // ---------------------------------------------------------------- the town

  const TOWN = {
    'the town: somebody has helped by hand and got something wrong in it: it goes on being written, and nobody sees anything of it': `
      local function town_of_all()
        local town = fitTown(nil)
        town.records[1] = { who = "Zed", face = 9, n = 70 }
        town.statue = { who = "Zed", face = 9, secs = 60, color = 1, hat = 0, skin = 0, w = 1, kit = { [0] = 1 }, outfit = { [0] = 101 } }
        town.kept = { [0] = { face = 9, secs = 60 }, { face = 8, secs = 5 } }
        town.walls[0].by = { key = 9001, name = { [0] = 1, 2 }, color = 1, face = 9, who = "Zed", hat = 0, skin = 0 }
        town.cage = { v = 1, champ = { face = 9, name = "Zed", hat = 0, skin = 0, color = 0, run = 4 }, book = { [0] = { face = 9, name = "Zed", won = 4, lost = 0, row = 4, ps = 90 } } }
        return town
      end
      local w = lab(1)
      local first = w:server("A", { fitTown = fitTown })
      first.world.spawn(function()
        local town = fitTown(nil)
        first.keep:town("Camlock", town, 5)
        for k, v in town_of_all() do
          town[k] = v
        end
        first.keep:remember()
      end)
      w.mock:run(40)
      local good = w.mock.values.Towns.Camlock.value
      expect(good.statue.who .. good.records[2].who .. good.cage.champ.name .. #good.kept, "ZedZedZed2")
      expect(good.at.champ ~= nil, true)
      local n = spoilt(good, function(odd, where, n)
        local w = lab(n)
        local b = w:server("B", { fitTown = fitTown })
        w.mock.values.Towns.Camlock = { value = odd, version = 7 }
        local town = fitTown(nil)
        b.world.spawn(function()
          b.keep:town("Camlock", town, 5)
        end)
        w.mock:run(8)
        town.records[2] = { who = "Yes", face = 7, n = 999 }
        b.keep:remember()
        w.mock:run(20)
        local now = w.mock.values.Towns.Camlock
        if where == "v" and odd.v == 5 then
          expect(now.version, 7, "that one is of a newer game:")
          return
        end
        expect(now.value.records[3].who, "Yes")
        expect(#w.mock.errors + #w.mock.warnings, 0, w.mock.errors[1] or w.mock.warnings[1])
      end)
      say(n .. " oddities")`,

    'the town: two servers see different things, and in the end both know the best of both': `
      local w = lab(1)
      local function opens(name)
        local place = w:server(name, { fitTown = fitTown })
        place.town = fitTown(nil)
        place.world.spawn(function()
          place.keep:town("Camlock", place.town, 5)
          place.open = w.mock.t
        end)
        return place
      end
      local a, b = opens("A"), opens("B")
      w.mock:run(6)
      expect(a.open < 2 and b.open < 2, true)
      local function record(place, i, who, face, more)
        place.town.records[i] = { who = who, face = face, n = 1000 + more }
        place.keep:remember()
      end
      local wall = 0
      while a.town.walls[wall].how ~= "paint" do
        wall += 1
      end
      local function paints(place, who, face)
        place.town.walls[wall].by = { key = face * 1000, name = { [0] = 1, 2 }, color = 1, face = face, who = who, hat = 0, skin = 0 }
        place.keep:remember()
      end
      record(a, 2, "Ama", 1, 40)
      record(b, 2, "Bo", 2, 70)
      record(a, 3, "Ama", 1, 5)
      a.town.statue = { who = "Ama", face = 1, secs = 1500, color = 0, hat = 0, skin = 0, w = 0, kit = {}, outfit = {} }
      b.town.statue = { who = "Bo", face = 2, secs = 1400, color = 0, hat = 0, skin = 0, w = 0, kit = {}, outfit = {} }
      a.town.kept = { [0] = { face = 1, secs = 1500 }, { face = 3, secs = 50 } }
      b.town.kept = { [0] = { face = 2, secs = 1400 }, { face = 3, secs = 90 } }
      -- Ama paints first, but her server does not get through to the stores until long after Bo has painted over it.
      a.world.cut = true
      paints(a, "Ama", 1)
      w.mock:run(30)
      paints(b, "Bo", 2)
      w.mock:run(60)
      a.world.cut = false
      w.mock:run(700)
      local c = opens("C")
      w.mock:run(6)
      for _, place in { a, b, c } do
        local town = place.town
        expect(town.records[2].who .. town.records[3].who .. town.records[1].who, "BoAmaBig Harj", place.name)
        expect(town.statue.who .. town.walls[wall].by.who, "AmaBo", place.name)
        local kept = {}
        for i = 0, #town.kept do
          table.insert(kept, town.kept[i].face .. ":" .. town.kept[i].secs)
        end
        expect(table.concat(kept, " "), "3:90 2:1400 1:1500", place.name)
      end
      sound(w)`,

    'the town: in whatever order and however often memories meet, the outcome is the same': `
      local mock = Mock.new(3)
      local function dice(n)
        return math.floor(mock:dice() * n)
      end
      local function some(list)
        local all = {}
        for face = 1, 12 do
          if dice(2) == 0 then
            table.insert(all, list(face))
          end
        end
        return all
      end
      local function town()
        local it = { v = 1, fox = 0, records = {}, walls = {}, at = {} }
        for i = 1, 8 do
          local who = dice(9)
          it.records[i] = if who > 0 then { who = "P" .. who, face = who, n = dice(1e9) } else false
        end
        for i = 1, 5 do
          it.walls[i] = { key = "w" .. i, how = "paint", by = if dice(3) > 0 then { who = "P" .. dice(9), face = dice(1e9) } else nil }
          it.at["wall w" .. i] = if it.walls[i].by then 1 + dice(1e9) else nil
        end
        it.statue = if dice(3) > 0 then { who = "P" .. dice(9), secs = dice(1e9) } else nil
        it.kept = some(function(face)
          return { face = face, secs = dice(1e9) }
        end)
        it.cage = { v = 1, book = some(function(face)
          return { face = face, name = "P" .. face, won = dice(1e9), lost = dice(1e9), row = dice(1e9), ps = dice(1e9) }
        end), champ = if dice(2) == 0 then { face = dice(9), run = dice(9) } else nil }
        it.at.champ = if it.cage.champ then 1 + dice(1e9) else nil
        return it
      end
      local function join(first, ...)
        for _, one in { ... } do
          first = Keep.join(first, one, 0)
        end
        return first
      end
      for round = 1, 100 do
        local a, b, c = town(), town(), town()
        local all = text(join(a, b, c))
        for _, other in { join(a, c, b), join(b, a, c), join(b, c, a), join(c, a, b), join(c, b, a), join(a, b, c, a, a, b), join(join(a, b), join(b, c)) } do
          expect(text(other), all, "round " .. round)
        end
      end`,

    'the town: servers fall, answers get lost, and no record that was written is ever gone': `
      Keep.TIME.look = 1
      local writings, records = 0, 0
      for seed = 1, 20 do
        local w = lab(seed)
        local best = {}
        w.town = function(_, new, old)
          writings += 1
          for i, record in new.records do
            if record then
              if old and old.records[i] and old.records[i].n > record.n then
                w:problem("record " .. i .. " has gone down")
              end
              best[i] = math.max(best[i] or 0, record.n)
            end
          end
          if old and old.statue and (new.statue == nil or new.statue.secs < old.statue.secs) then
            w:problem("the statue is somebody else's again")
          end
        end
        local open = {}
        local function start(i)
          local place = w:server(string.char(64 + i) .. #w.places, { fitTown = fitTown })
          place.town = fitTown(nil)
          place.world.spawn(function()
            place.keep:town("Camlock", place.town, 5)
          end)
          open[i] = place
        end
        for i = 1, 3 do
          start(i)
        end
        for k, v in { fail = 0.15, mute = 0.15, twice = 0.2, snail = 0.05, stuck = 0.01 } do
          w.mock.trouble[k] = v
        end
        for _ = 1, 60 do
          w.mock:run(1 + 9 * w.mock:dice())
          local i = 1 + math.floor(3 * w.mock:dice())
          local town = open[i].town
          local roll, face = w.mock:dice(), 1 + math.floor(9 * w.mock:dice())
          if roll < 0.7 then
            local which = math.floor(8 * w.mock:dice())
            records += 1
            town.records[which] = { who = "P" .. face, face = face, n = town.records[which].n + 1 + math.floor(9 * w.mock:dice()) }
          elseif roll < 0.95 then
            town.statue = { who = "P" .. face, face = face, secs = (if town.statue then town.statue.secs else 1200) + 60, color = 0, hat = 0, skin = 0, w = 0, kit = {}, outfit = {} }
          else
            w.mock:kill(open[i].world)
            start(i)
          end
          open[i].keep:remember()
        end
        for _, place in open do
          for i = 0, 7 do
            best[i + 1] = math.max(best[i + 1] or 0, place.town.records[i].n)
          end
        end
        w.mock.trouble = Mock.calm()
        w.mock:run(1000)
        for i = 1, 8 do
          expect(w.mock.values.Towns.Camlock.value.records[i].n, best[i], "evening " .. seed .. ", record " .. i)
          for _, place in open do
            expect(place.town.records[i - 1].n, best[i], "on a server, evening " .. seed .. ", record " .. i)
          end
        end
        expect(#w:finish(), 0, w.problems[1])
      end
      say("20 evenings, " .. records .. " new records, " .. writings .. " writings")`,

    'the town opens although the stores do not work, and its memory is joined in later; one of a newer version is left alone': `
      for _, newer in { false, true } do
        local w = lab(2)
        local a = w:server("A", { fitTown = fitTown })
        local stored = { v = if newer then 2 else 1, records = { false, { who = "Ama", face = 1, n = 5000 } }, walls = {}, kept = {}, at = {} }
        w.mock.values.Towns.Camlock = { value = stored, version = 3 }
        a.town = fitTown(nil)
        w.mock.trouble.down = true
        a.world.spawn(function()
          a.keep:town("Camlock", a.town, 5)
          a.open = w.mock.t
        end)
        w.mock:run(60)
        expect(a.open > 4.9 and a.open < 5.5, true)
        a.town.records[1] = { who = "Bo", face = 2, n = 900 }
        a.town.records[2] = { who = "Bo", face = 2, n = 900 }
        a.keep:remember()
        w.mock.trouble.down = false
        w.mock:run(100)
        if newer then
          expect(w.mock.values.Towns.Camlock.version, 3)
          expect(a.town.records[1].who, "Bo")
        else
          expect(w.mock.values.Towns.Camlock.value.records[2].who .. w.mock.values.Towns.Camlock.value.records[3].who, "AmaBo")
          expect(a.town.records[1].who .. a.town.records[2].who, "AmaBo")
        end
        sound(w)
      end`,
  };
  for (const [name, code] of Object.entries(TOWN)) test(name, { skip }, async (t) => says(t, await real(code)));

  test('sixty evenings of nonsense in the store, four kilobytes at a time: nobody is locked out, nobody else notices, and what comes back is a life', { skip }, async (t) => {
    says(t, await real(`
      local words = { "v", "n", "by", "save", "lock", "past", "server", "seen", "fights", "life", "cash", "tin", "stash", "wardrobe", "stats", "marks", "crew", "id", "edition", "", "0", "\\0", "User_1", "é" }
      local begun, guests, tries = 0, 0, 0
      for seed = 1, 60 do
        local w = Mock.lab(Keep, seed, rules)
        local mock = w.mock
        local size
        local function odd(deep)
          size += 8
          local roll = mock:dice()
          if roll < 0.35 and deep < 6 and size < 4000 then
            local t, list = {}, mock:dice() < 0.4
            for i = 1, math.floor(mock:dice() * 8) do
              t[if list then i else words[1 + math.floor(mock:dice() * #words)]] = odd(deep + 1)
            end
            return t
          elseif roll < 0.6 then
            return ({ 0, -1, 0.5, 1e15, -1e300, 2 ^ 53, 1, 2, 7 })[1 + math.floor(mock:dice() * 9)]
          elseif roll < 0.9 then
            return if mock:dice() < 0.2 then string.rep(words[1 + math.floor(mock:dice() * #words)], 200) else words[1 + math.floor(mock:dice() * #words)]
          end
          return mock:dice() < 0.5
        end
        w.check = function() end -- what comes out of nowhere here cannot be counted
        local function put(change)
          local cell = mock.values.Lives.User_1
          mock.values.Lives.User_1 = { value = change(cell.value), version = cell.version + 1 }
        end
        local a = w:server("A")
        a:come(1)
        a:come(2)
        mock:run(5)
        a:does(1, "earn", 30)
        a:does(1, "buy", 0.1)
        a:does(2, "earn", 30)
        a:go(1)
        mock:run(10)
        for round = 1, 6 do
          tries += 1
          size = 0
          put(function(value)
            if round == 1 then
              return odd(0)
            elseif round == 2 then
              return { v = 1, n = 5, by = "x", save = odd(0) }
            elseif round == 3 then
              return { v = 1, n = odd(4), by = odd(4), save = value.save, lock = odd(3), past = odd(3), fights = odd(3), edition = odd(5), ids = odd(4) }
            end
            -- A real one with a few places in it that make no sense.
            for _ = 1, 3 do
              local at = value
              while true do
                local keys = {}
                for k in at do
                  table.insert(keys, k)
                end
                if #keys == 0 then
                  break
                end
                table.sort(keys, function(x, y) return tostring(x) < tostring(y) end)
                local k = keys[1 + math.floor(mock:dice() * #keys)]
                if type(at[k]) ~= "table" or mock:dice() < 0.3 then
                  at[k] = odd(3)
                  break
                end
                at = at[k]
              end
            end
            return value
          end)
          a:come(1)
          mock:run(150)
          local seat = a.seats[1]
          if seat.guest then
            guests += 1 -- a life of a newer game: \`v\` or \`edition\` says so
          else
            begun += 1
            a.keep:wish(1)
            mock:run(10)
            expect(type(w:life(1).save.life), "table", "evening " .. seed .. ", round " .. round .. ":")
          end
          a:go(1)
          mock:run(10)
          expect(a.keep:here(2) ~= nil, true)
          if seat.guest then
            mock.values.Lives.User_1 = nil
            a:come(1)
            mock:run(10)
            a:go(1)
            mock:run(10)
          end
        end
        expect(#mock.errors, 0, mock.errors[1])
        a:does(2, "earn", 30)
        a:go(2)
        mock:run(10)
        expect(w:life(2).lock, nil)
      end
      say(tries .. " times nonsense: " .. begun .. " play on, " .. guests .. " are guests until somebody has had a look")`));
  });

  // ---------------------------------------------------------------- hooked in

  /** A value as Luau writes it, with lists from 0 on, as our modules have them. */
  const inLua = (v) => {
    if (v === null || v === undefined) return 'nil';
    if (typeof v !== 'object') return JSON.stringify(v);
    return `{${Object.entries(v).map(([k, x]) => `[${Array.isArray(v) ? k : JSON.stringify(k)}] = ${inLua(x)}`).join(', ')}}`;
  };

  for (const mercy of [true, false]) {
    test(`a real fight in the real streets, and the loser is ${mercy ? 'let go' : 'finished'}: both are written, the loser first`, { skip }, async (t) => {
      const { Evening, OPEN, known } = await import('./evening.js');
      const [x, y, z] = OPEN[0];
      const town = new Evening({ crowd: 0, trouble: false });
      const a = town.join(1, { save: known(200, 'bat'), at: [x - 1.6, y, z] });
      const b = town.join(2, { save: known(120, 'machete', 'vest'), at: [x + 1.6, y, z] });
      // What the world has to say in every step, as the server script passes it on, and what both have at that moment.
      const steps = [];
      const post = town.post.bind(town);
      town.post = () => {
        const said = town.streets.post.filter(({ msg }) => msg.m === 'tell');
        if (said.length) steps.push(structuredClone({ post: said, saves: [a.seat.save, b.seat.save] }));
        post();
      };
      town.play([b.draws(), a.draws()]);
      town.play([(function* () {
        yield* a.fight(b);
        yield* a.judges(b, mercy);
      })()], 60);
      town.pass(1);
      says(t, await real(`
        local w = Mock.lab(Keep, 1, rules)
        local a, order = w:server("A"), {}
        a:come(1)
        a:come(2)
        w.mock:run(2)
        w.after = function(key, new)
          if #new.fights > 0 and not table.find(order, key) then
            table.insert(order, key)
          end
        end
        local steps = ${inLua(steps)}
        for i = 0, #steps do
          local all = {}
          for id = 1, 2 do
            local save = a.seats[id].save
            table.clear(save)
            for k, v in steps[i].saves[id - 1] do
              save[k] = v
            end
            rules.count(save, function(what, n)
              all[what] = (all[what] or 0) + n
            end)
          end
          for what, n in all do
            w.made[what] = math.max(w.made[what] or 0, n)
          end
          a.keep:hear(steps[i].post, function(seat)
            return if seat > 0 then seat else nil
          end)
          w.mock:run(0.1)
        end
        w.mock:run(20)
        expect(table.concat(order, " "), "User_2 User_1")
        local loser, winner = w:life(2), w:life(1)
        expect(#winner.fights .. " " .. #loser.fights, "1 1")
        expect(winner.fights[1].no, loser.fights[1].no)
        expect(winner.fights[1].ps, 120)
        expect(#winner.fights[1].things, ${mercy ? 0 : 2})
        expect(winner.save.cash .. " " .. loser.save.cash, "320 0")
        expect(Life.owns(loser.save.life, THINGS[1]), false)
        for id = 1, 2 do
          expect(text(a.keep:open(w:life(id).save)), text(rules.fit((function()
            local save = table.clone(a.seats[id].save)
            save.out = 0
            return save
          end)())), "somebody's life")
        end
        sound(w, true)`));
    });
  }

  test('forgotten: nothing of somebody who asked for it is left, and no server that still remembers them puts it back', { skip }, async (t) => {
    says(t, await real(`
      local ZED = 4242
      local w = Mock.lab(Keep, 1, rules)
      w.check = function() end -- the things below come out of nowhere
      local a = w:server("A", { fitTown = fitTown })
      local town = fitTown(nil)
      a.world.spawn(function()
        a.keep:town("Camlock", town, 5)
      end)
      for _, id in { ZED, 7, 8, 9 } do
        a:come(id)
      end
      w.mock:run(3)
      local seven, eight = a.seats[7].save, a.seats[8].save
      seven.life.met, seven.crew = { [0] = ZED, 8 }, { key = ZED * 1000 + 3, name = { [0] = 1, 2 }, color = 1, own = false, with = {} }
      seven.wardrobe = { [0] = { id = 5, color = 1, from = "Zed" }, { id = 6, color = 1, from = "Bo" } }
      eight.life.met, eight.crew = { [0] = ZED }, { key = 8001, name = { [0] = 1, 2 }, color = 1, own = true, with = { [0] = ZED, 7 } }
      town.records[2], town.fox = { who = "Zed", face = ZED, n = 9999 }, ZED
      town.statue = { who = "Zed", face = ZED, secs = 9999, color = 0, hat = 0, skin = 0, w = 0, kit = {}, outfit = {} }
      town.kept = { [0] = { face = ZED, secs = 9999 }, { face = 7, secs = 5 } }
      for i = 0, #town.walls do
        town.walls[i].by = { key = ZED * 1000 + 3, name = { [0] = 1, 2 }, color = 1, face = 7, who = "Seven", hat = 0, skin = 0 }
      end
      town.cage = { v = 1, champ = { face = ZED, name = "Zed", hat = 0, skin = 0, color = 0, run = 4 }, book = {
        [0] = { face = ZED, name = "Zed", won = 4, lost = 0, row = 4, ps = 90 }, { face = 7, name = "Seven", won = 0, lost = 4, row = 0, ps = 0 },
      } }
      a.keep:remember()
      a:go(ZED)
      a:go(7)
      a:go(9)
      w.mock:run(40)
      local studio, told = w.mock:server("Studio"), {}
      w.mock.trouble.fail = 0.2
      studio.spawn(function()
        require("forget")(ZED, { "Zed" }, { lives = studio.lives, towns = studio.towns, wait = studio.wait, now = studio.now, print = function(line)
          table.insert(told, line)
        end })
      end)
      w.mock:run(250)
      expect(told[#told], "forget: 1 are being played at this moment. Those once more in five minutes.")
      a:go(8)
      w.mock:run(700) -- this server still had them in its head all the while
      expect(told[#told], "forget: done. 2 other lives mentioned them.")
      expect(town.records[2].who .. town.fox, "Smiley" .. ZED)
      -- For two days the town knows whom it must not remember. After that not even their number is left.
      a:falls()
      w.mock:run(3 * 86400)
      local b = w:server("B", { fitTown = fitTown })
      local later = fitTown(nil)
      b.world.spawn(function()
        b.keep:town("Camlock", later, 5)
      end)
      w.mock:run(40)
      local left = text(w.mock.values)
      expect(string.find(left, "4242"), nil)
      expect(string.find(left, "Zed"), nil)
      expect(string.find(left, "Seven") ~= nil and string.find(left, "User_7") ~= nil and string.find(left, "Bo") ~= nil, true, "everybody else is still there:")
      expect(#w.mock.values.Lives.User_8.value.save.crew.with, 1)
      expect(w.mock.values.Lives.User_7.value.save.crew, nil)
      expect(#w:finish(), 0, w.problems[1])`));
  });

  /** Enough of Roblox for Keep.start, once for every server. studio: true = no stores at all. version: of the place. */
  const ROBLOX = `
      local w = Mock.lab(Keep, 1, rules)
      local lines, warned = {}, {}
      warn = function(...)
        local text = { ... }
        for i, part in text do
          text[i] = tostring(part)
        end
        table.insert(warned, table.concat(text, " "))
      end
      Enum = {
        DataStoreRequestType = { StandardRead = "StandardRead", StandardWrite = "StandardWrite" },
        CloseReason = { ServerEmpty = "ServerEmpty", DeveloperUpdate = "DeveloperUpdate" },
      }
      local function starts(name, studio, version)
        local server, closing = w.mock:server(name), nil
        local services = {
          DataStoreService = {
            GetDataStore = function(_, which)
              return if studio then { GetAsync = error } else w.mock:store(which, server)
            end,
            SetRateLimitForRequestType = function(_, kind, base, each)
              assert(Enum.DataStoreRequestType[kind] and base <= 10000 and each <= 200)
              server.base = base
            end,
          },
          MessagingService = {
            PublishAsync = function(_, topic, msg)
              server.wait(1)
              if lines[topic] then
                lines[topic]({ Data = msg, Sent = 0 })
              end
            end,
            SubscribeAsync = function(_, topic, listen)
              lines[topic] = listen
            end,
          },
          RunService = {
            IsStudio = function()
              return studio
            end,
          },
          HttpService = {
            GenerateGUID = function()
              return "0a1b2c3d-e4f5"
            end,
          },
          ReplicatedStorage = { Shared = setmetatable({}, { __index = function(_, module)
            return module
          end }) },
        }
        game = {
          JobId = if studio then "" else name,
          PlaceVersion = version or 1,
          GetService = function(_, service)
            return assert(services[service], service)
          end,
          BindToClose = function(_, f)
            closing = f
          end,
        }
        task = { wait = server.wait, spawn = server.spawn }
        DateTime = { now = function()
          return { UnixTimestampMillis = server.now() * 1000 }
        end }
        os = setmetatable({ clock = server.clock }, { __index = os })
        local here = { server = server, saves = {} }
        --- how: as for Keep.start. Without it people are nothing but a table of saves.
        function here.start(how)
          server.spawn(function()
            here.keep = Keep.start(how or {
              ready = function(id, save)
                here.saves[id] = save
              end,
              lost = function(id)
                error("lost: " .. id)
              end,
              bare = error,
              closing = function() end,
            })
          end)
        end
        here.closes = function(reason)
          server.spawn(closing, reason or Enum.CloseReason.DeveloperUpdate)
        end
        return here
      end`;
  /** And the real streets in it, hooked in to the letter as keep.luau says at its end. */
  const STREETS = `
      local Streets = require("streets").Streets
      local function place(name)
        local here = starts(name, false)
        local match, kept = nil, 0
        local seats, own, dead = {}, {}, {} -- by UserId: the number of the seat, whether it is their own life that they have there, and since when their line is dead
        local function joins(id, save)
          match:join({ id = seats[id], save = save, face = id, who = { name = "P" .. id, color = 1, hat = 0, skin = 0 } })
        end
        local function userOf(seat)
          for id, own in own do
            if own and seats[id] == seat then
              return id
            end
          end
          return nil
        end
        local function sweep()
          for id, seat in table.clone(seats) do
            if match:seat(seat) == nil then
              seats[id], own[id], dead[id] = nil, nil, nil
              here.keep:leave(id)
            end
          end
        end
        here.start({
          ready = function(id, save)
            match:leave(seats[id])
            own[id] = true
            if not dead[id] then
              joins(id, save)
            end
          end,
          lost = function(id)
            match:leave(seats[id])
            seats[id], own[id], dead[id] = nil, nil, nil
            here.kicked = id
          end,
          bare = function()
            local i = 0
            while match.seats[i] do
              if userOf(match.seats[i].id) == nil then
                here.keep.world.strip(match.seats[i].save)
              end
              i += 1
            end
          end,
          closing = function(reason)
            for id, since in dead do
              if reason == Enum.CloseReason.ServerEmpty or here.server.clock() - since > 2 then
                match:leave(seats[id])
              end
            end
          end,
        })
        here.opens = function()
          match = Streets.new({ town = here.town, crowd = 0, trouble = false })
          here.match, kept = match, match.kept
        end
        here.server.spawn(function()
          here.town = Word.fitTown(nil, Jobs.newWalls())
          here.keep:town("Camlock", here.town, 5)
          here.opens()
        end)
        --- PlayerAdded, PlayerRemoving, and one step of the loop.
        here.added = function(id)
          here.server.players += 1
          dead[id] = nil
          if seats[id] and match:seat(seats[id]) then
            match:comes(seats[id])
          else
            seats[id] = id % 100
            joins(id, here.keep:guest())
          end
          here.keep:arrive(id)
        end
        here.removing = function(id)
          here.server.players -= 1
          dead[id] = here.server.clock()
          match:goes(seats[id])
          sweep()
        end
        here.step = function()
          match:step()
          here.keep:hear(match.post, userOf)
          match.post = {}
          sweep()
          if match.kept ~= kept then
            kept = match.kept
            here.keep:remember()
          end
        end
        here.seat = function(id)
          return if seats[id] then match:seat(seats[id]) else nil
        end
        here.save = function(id)
          return here.seat(id).save
        end
        here.busy = function()
          return next(seats) ~= nil
        end
        return here
      end
      --- The streets run slower here than the stores do, or it would take too long.
      local function pass(seconds, ...)
        for _ = 1, seconds * 10 do
          for _, here in { ... } do
            if not here.server.dead then
              here.step()
            end
          end
          w.mock:run(0.1)
        end
      end`;

  test('the way it is started on Roblox: from one server to the next, one that is shut down, and Studio without stores', { skip }, async (t) => {
    says(t, await real(`${ROBLOX}
      local a = starts("aaaa", false)
      a.start()
      a.keep:arrive(5)
      w.mock:run(2)
      a.saves[5].cash = 777
      a.keep:wish(5)
      w.mock:run(0.5)
      local b = starts("bbbb", false)
      b.start()
      b.keep:arrive(5)
      w.mock:run(4)
      expect(b.saves[5], nil)
      a.keep:leave(5)
      w.mock:run(2)
      expect(b.saves[5].cash, 777)
      b.saves[5].cash = 888
      b.closes()
      w.mock:run(4)
      expect(w:life(5).save.cash, 888)
      expect(w:life(5).lock, nil)
      expect(#warned, 0)
      local studio = starts("Studio", true)
      studio.start()
      studio.keep:arrive(5)
      w.mock:run(1)
      expect(studio.saves[5].cash, Trade.START)
      studio.saves[5].cash = 1
      studio.keep:leave(5)
      studio.keep:arrive(5)
      w.mock:run(1)
      expect(studio.saves[5].cash, 1)
      expect(#warned, 2)
      expect(#w.mock.errors, 0, w.mock.errors[1])`));
  });

  test('the way it is started on Roblox, with the real streets in Luau: a guest first, then the plug is pulled in a fight, and on to the next server', { skip }, async (t) => {
    says(t, await run(`${REAL}\n${ROBLOX}\n${STREETS}
      local a, b = place("aaaa"), place("bbbb")
      w.mock:run(6)
      a.added(501)
      a.added(502)
      expect(a.save(501).cash, 0)
      pass(2, a, b)
      expect(a.save(501).cash, Trade.START)
      a.save(501).cash = 300
      a.keep:wish(501)
      pass(1, a, b)
      -- The plug is pulled in the middle of a fight, but this one is back in time: nothing has changed for them.
      local other = a.seat(502)
      other.struck, other.save.out = a.match.clock, 1
      a.removing(502)
      pass(0.5, a, b)
      a.added(502)
      pass(0.5, a, b)
      expect(a.seat(502), other)
      expect(a.keep.lives[502].save, other.save)
      -- That one is not. Their body stays, for a moment here and for twenty seconds out there.
      local seat = a.seat(501)
      seat.struck, seat.save.out = a.match.clock, 1
      a.removing(501)
      expect(a.seat(501), seat)
      seat.left = 0.2
      b.added(501)
      expect(b.save(501).cash, 0)
      pass(4, a, b)
      expect(a.seat(501), nil)
      expect(b.save(501).cash, 0, "somebody has been through their pockets:")
      expect(b.keep.lives[501].save, b.save(501), "and it is their own life:")
      other.save.out = 0 -- their fight is over, so they are gone at once
      a.removing(502)
      pass(2, a, b)
      expect(w:life(502).lock, nil)
      expect(#w.mock.errors, 0, w.mock.errors[1])`, await rules(['trade', 'word', 'jobs', 'streets'])));
  });

  const PLUGS = {
    'the last one on a server pulls the plug in a fight, and Roblox shuts the empty server down at once: they pay all the same': `
      local a = place("aaaa")
      w.mock:run(6)
      a.added(501)
      pass(2, a)
      a.save(501).cash = 300
      a.keep:wish(501)
      pass(8, a)
      local seat = a.seat(501)
      seat.struck, seat.save.out, seat.dirty = a.match.clock, 1, true
      pass(0.2, a)
      a.removing(501)
      expect(a.seat(501), seat, "the body stays:")
      expect(a.busy(), true)
      a.closes("ServerEmpty")
      w.mock:run(5)
      local b = place("bbbb")
      w.mock:run(6)
      b.added(501)
      pass(3, b)
      expect(b.keep:here(501) ~= nil, true)
      expect(b.save(501).cash, 0, "they were in the middle of a fight and have pulled the plug, so it costs what they had in their pockets:")
      expect(#w.mock.errors, 0, w.mock.errors[1])`,

    'shut down for an update: whoever had pulled the plug before pays, and whoever is sent away by it does not': `
      local a = place("aaaa")
      w.mock:run(6)
      for id = 501, 503 do a.added(id) end
      pass(2, a)
      for id = 501, 503 do
        a.save(id).cash = 300
        a.keep:wish(id)
      end
      pass(1, a)
      for id = 501, 503 do
        a.seat(id).struck, a.save(id).out = a.match.clock, 1
      end
      a.removing(501)
      pass(5, a)
      a.removing(502)
      pass(0.3, a)
      a.closes("DeveloperUpdate")
      w.mock:run(8)
      local b = place("bbbb")
      w.mock:run(6)
      for id = 501, 503 do b.added(id) end
      pass(4, b)
      say(b.save(501).cash, b.save(502).cash, b.save(503).cash)
      expect(b.save(501).cash, 0, "they have pulled the plug:")
      expect(b.save(502).cash, 300, "Roblox has sent them away:")
      expect(b.save(503).cash, 300)
      expect(#w.mock.errors, 0, w.mock.errors[1])`,

    'a guest pulls the plug while their life is being read: no body stays behind for ever, and nobody is locked out': `
      local a = place("aaaa")
      w.mock:run(6)
      w.mock.trouble.quick, w.mock.trouble.slow = 2, 2.2
      a.added(501)
      pass(1, a)
      local seat = a.seat(501)
      seat.struck, seat.save.out = a.match.clock, 1
      a.removing(501)
      w.mock.trouble.quick, w.mock.trouble.slow = 0.05, 0.3
      expect(a.seat(501), seat, "the body stays:")
      pass(10, a)
      expect(a.seat(501), nil, "and is gone at last:")
      expect(a.busy(), false)
      pass(3, a)
      local life = w:life(501)
      expect(life == nil or life.lock == nil, true, "nobody is locked out:")
      expect(#a.keep.all, 0, "nothing is left of them here:")
      -- And they come back while their body is still there.
      a.added(501)
      pass(3, a)
      a.save(501).cash = 200
      a.keep:wish(501)
      pass(1, a)
      local s2 = a.seat(501)
      s2.struck, s2.save.out = a.match.clock, 1
      a.removing(501)
      pass(1, a)
      a.added(501)
      pass(1, a)
      expect(a.seat(501), s2)
      expect(a.save(501).cash, 200)
      expect(s2.left == nil or s2.left == 0 or s2.left == false, true, "their line is alive again: " .. tostring(s2.left))
      expect(#w.mock.errors, 0, w.mock.errors[1])`,

    'a mistake half way through a robbery, when both of them have it: new streets, and everybody has what was last noted down': `
      local a = place("aaaa")
      w.mock:run(6)
      a.added(501)
      a.added(502)
      pass(2, a)
      a.save(501).cash = 300
      a.keep:wish(501)
      pass(8, a) -- noted down
      a.match.step = function()
        a.save(502).cash += 300
        error("a mistake")
      end
      expect(pcall(a.step), false)
      a.opens()
      a.keep:back()
      pass(1, a)
      expect(a.save(501).cash, 300)
      expect(a.save(502).cash, Trade.START)
      a.save(502).cash = 77
      a.keep:wish(502)
      pass(1, a)
      a.removing(501)
      a.removing(502)
      pass(3, a)
      expect(w:life(501).save.cash, 300)
      expect(w:life(502).save.cash, 77)
      expect(w:life(501).lock, nil)
      -- One who is a guest at that moment is one afterwards, and gets their life all the same.
      w.mock.trouble.down = true
      a.added(501)
      pass(1, a)
      a.keep:back()
      pass(1, a)
      expect(a.save(501).cash, 0)
      w.mock.trouble.down = false
      pass(20, a)
      expect(a.save(501).cash, 300)
      expect(#w.mock.errors, 0, w.mock.errors[1])`,
  };
  for (const [name, code] of Object.entries(PLUGS)) {
    test(name, { skip }, async (t) => says(t, await run(`${REAL}\n${ROBLOX}\n${STREETS}\n${code}`, await rules(['trade', 'word', 'jobs', 'streets']))));
  }

  test(`${Object.keys(KINDS).length * EACH} evenings by the dice: nothing is ever there twice, and nothing is gone unless a server fell`, { skip }, async (t) => {
    await played;
    for (const [kind, s] of Object.entries(sums)) {
      t.diagnostic(`${kind}: ${s.evenings} evenings, ${s.fights} fights, ${s.requests} requests, ${s.hops} times in, `
        + `${s.slow} of them after more than 5 s, ${Math.round(s.slowest)} s at worst; gone: ${s.things} things and ${s.ps} Ps; put back ${s.undone} times`);
    }
    assert.deepEqual(Object.keys(sums).sort(), Object.keys(KINDS).sort());
    for (const [kind, s] of Object.entries(sums)) {
      assert.equal(s.bad, 0, `${kind}: ${s.first}`);
      assert.ok(s.evenings === EACH && s.fights > EACH * 3 && s.hops > EACH * 4, `${kind}: hardly anything has happened`);
      if (!/fall|cut|all/.test(kind)) assert.deepEqual([s.ps, s.things], [0, 0], kind);
    }
  });
}
