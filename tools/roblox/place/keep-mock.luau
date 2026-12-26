-- A stand-in for Roblox's data stores, for the messages between its servers and for time itself, so that keep.luau can be tried here: an evening is
-- over in a blink, and everything that can go wrong does so, as often as asked for. What the real thing refuses is refused here as well (official
-- pages: data-stores/error-codes-and-limits, classes/GlobalDataStore). Only for test/keep.test.js: nothing of it goes into the place file.
--
--   local mock = Mock.new(7)          the same number: the same troubles at the same moments
--   local a = mock:server("A")        a server: all that Keep.new wants from its world, except the rules and ready, lost
--   mock:run(60)                      a minute goes by
--   mock:kill(a)                      it falls over, whatever it was doing. What it had sent off already may still arrive
--   a.cut = true                      nothing it asks of a store gets there any more, while everybody else can go on
--   mock.trouble.mute = 0.2           see CALM
--
-- And below it Lab: a very small town in there, with people who earn, buy, sell, fight and go, and somebody who counts everything.

local Mock = {}
Mock.__index = Mock

--- Chances from 0 to 1, and seconds. A request goes there and back, and each way takes its time.
local CALM = {
	quick = 0.03, slow = 0.25, -- one way takes between so many seconds
	snail = 0, -- it takes up to fifteen
	fail = 0, -- it never got there, and the server is told so
	gone = 0, -- it never got there, and nobody is ever told
	mute = 0, -- it was written, but the answer got lost: to the server it looks like a failure
	stuck = 0, -- there is no answer at all, ever, whether it was written or not
	twice = 0, -- the change is worked out once more, as if somebody else had been quicker
	deaf = 0, -- a message between servers gets lost
	down = false, -- nothing works at all
	limit = 1, -- so much of the usual number of requests is let through in a minute
}

function Mock.calm()
	return table.clone(CALM)
end

function Mock.new(seed)
	math.randomseed(seed) -- keep.luau has a die of its own, for how long to wait after a failure
	return setmetatable({
		t = 0,
		seed = seed % 2147483646 + 1,
		heap = {}, -- what is going to happen: { t, n, server, run }, the next one first
		n = 0,
		values = {}, -- store -> key -> { value, version, ids }
		servers = {},
		trouble = Mock.calm(),
		errors = {}, -- what would stand in red in the output
		warnings = {},
		written = nil, -- (store, key, new, old) -> (), after every writing
		requests = 0, dropped = 0,
		busiest = 0, -- requests of one server in one minute, at the most
	}, Mock)
end

--- From 0 to 1.
function Mock:dice()
	self.seed = self.seed * 48271 % 2147483647
	return self.seed / 2147483647
end

function Mock:chance(p)
	return p > 0 and self:dice() < p
end

function Mock:way()
	local how = self.trouble
	return if self:chance(how.snail) then 2 + 13 * self:dice() else how.quick + (how.slow - how.quick) * self:dice()
end

-- ---------------------------------------------------------------- time

local function before(a, b)
	return a.t < b.t or (a.t == b.t and a.n < b.n)
end

--- run: a function, or a thread that is waiting. server: nil = it happens in any case; otherwise only if that one is still running then.
function Mock:at(t, server, run)
	local heap = self.heap
	self.n += 1
	local one = { t = t, n = self.n, server = server, run = run }
	local i = #heap + 1
	while i > 1 and before(one, heap[i // 2]) do
		heap[i] = heap[i // 2]
		i //= 2
	end
	heap[i] = one
end

function Mock:next()
	local heap = self.heap
	local first, last = heap[1], heap[#heap]
	heap[#heap] = nil
	local n = #heap
	if n > 0 then
		local i = 1
		while true do
			local k = i * 2
			if k < n and before(heap[k + 1], heap[k]) then
				k += 1
			end
			if k > n or before(last, heap[k]) then
				break
			end
			heap[i] = heap[k]
			i = k
		end
		heap[i] = last
	end
	return first
end

function Mock:resume(co, ...)
	local ok, why = coroutine.resume(co, ...)
	if not ok then
		table.insert(self.errors, `{why}\n{debug.traceback(co)}`)
	end
end

function Mock:run(seconds)
	local till = self.t + seconds
	while self.heap[1] and self.heap[1].t <= till do
		local one = self:next()
		self.t = one.t
		if one.server == nil or not one.server.dead then
			if type(one.run) == "function" then
				one.run()
			else
				self:resume(one.run)
			end
		end
	end
	self.t = till
end

-- ---------------------------------------------------------------- what a store takes

--- A copy, as it comes out of JSON at the other end, or an error for whatever Roblox does not take.
local function copied(x)
	local t = type(x)
	if t == "table" then
		local copy, places, names = {}, 0, 0
		for k, v in x do
			if type(k) == "string" and utf8.len(k) then
				names += 1
			elseif type(k) == "number" and k >= 1 and k % 1 == 0 then
				places += 1
			else
				error(`104: Cannot store Dictionary in data store. Data stores can only accept valid UTF-8 characters and lists from 1 on (key {k})`, 0)
			end
			copy[k] = copied(v)
		end
		if places > 0 and (names > 0 or places ~= #x) then
			error("104: Cannot store a list with gaps or with names in it", 0)
		end
		return copy
	elseif t == "number" then
		if x ~= x or math.abs(x) == math.huge then
			error("104: Cannot store nan or inf in data store", 0)
		end
		return x
	elseif t == "string" then
		if not utf8.len(x) then
			error("104: Cannot store string in data store. Data stores can only accept valid UTF-8 characters.", 0)
		end
		return x
	elseif t == "boolean" then
		return x
	end
	error(`104: Cannot store {t} in data store. Data stores can only accept valid UTF-8 characters.`, 0)
end

--- How many letters that is as JSON, more or less. A value may have 4,194,304, and a message 1,000.
function Mock.size(x)
	if type(x) ~= "table" then
		return #tostring(x) + (if type(x) == "string" then 2 else 0)
	end
	local n = 1
	for k, v in x do
		n += Mock.size(v) + 1 + (if type(k) == "string" then #k + 3 else 0)
	end
	return n
end

--- The change is worked out on the server that asked, and must not wait for anything.
local function change(server, how, old)
	server.changing = true
	local fine, new, ids = pcall(how, old)
	server.changing = false
	if not fine then
		error(new, 0)
	end
	return new, ids
end

--- Is there room for one more request? If not it waits in the queue for the next minute, and if that is full it is dropped.
function Mock:pay(server)
	self.requests += 1
	while true do
		local minute = self.t // 60
		if server.minute ~= minute then
			server.minute, server.used = minute, 0
		end
		if server.used < (server.base + 40 * server.players) * self.trouble.limit then
			server.used += 1
			self.busiest = math.max(self.busiest, server.used)
			return
		elseif server.queue >= 30 then
			self.dropped += 1
			error("304: UpdateAsync request dropped. Request was throttled, but throttled request queue was full.", 0)
		end
		server.queue += 1
		server.wait((minute + 1) * 60 - self.t)
		server.queue -= 1
	end
end

function Mock:write(store, key, value, ids)
	local all = self.values[store]
	local old = all[key]
	all[key] = { value = value, version = (if old then old.version else 0) + 1, ids = ids }
	if self.written then
		self.written(store, key, value, if old then old.value else nil)
	end
end

local Store = {}
Store.__index = Store

function Store:UpdateAsync(key, how)
	local mock, server = self.mock, self.server
	local all = mock.values[self.name]
	assert(type(key) == "string" and #key > 0 and #key <= 50, "102: Key name exceeds the 50 character limit.")
	mock:pay(server)
	server.wait(mock:way())
	if mock.trouble.down or server.cut or mock:chance(mock.trouble.fail) then
		error("502: API Services rejected request with error. HTTP 500 (Internal Server Error)", 0)
	end
	if mock:chance(mock.trouble.gone) then
		coroutine.yield()
	end
	while true do
		local version = if all[key] then all[key].version else 0
		if mock:chance(mock.trouble.twice) then
			change(server, how, if all[key] then copied(all[key].value) else nil)
		end
		local new, ids = change(server, how, if all[key] then copied(all[key].value) else nil)
		if new == nil then
			return nil
		end
		local value = copied(new)
		-- From here on it is on its way, whatever happens to the server.
		local co, answer = coroutine.running(), ""
		mock:at(mock.t + mock:way(), nil, function()
			if (if all[key] then all[key].version else 0) ~= version then
				answer = "too late"
			elseif mock.trouble.down or server.cut or mock:chance(mock.trouble.fail) then
				answer = "failed"
			else
				mock:write(self.name, key, value, ids)
				answer = if mock:chance(mock.trouble.mute) then "failed" else "written"
			end
			if not mock:chance(mock.trouble.stuck) then
				mock:at(mock.t + mock:way(), server, co)
			end
		end)
		coroutine.yield()
		if answer == "written" then
			return value
		elseif answer == "failed" then
			error("HTTP error: Timeout was reached", 0)
		end
	end
end

function Store:GetAsync(key)
	self.mock:pay(self.server)
	self.server.wait(self.mock:way())
	local one = self.mock.values[self.name][key]
	return if one then copied(one.value) else nil
end

function Store:RemoveAsync(key)
	self.mock:pay(self.server)
	self.server.wait(self.mock:way())
	self.mock.values[self.name][key] = nil
end

--- Three at a time.
function Store:ListKeysAsync(prefix)
	self.mock:pay(self.server)
	local list, from = {}, 1
	for key in self.mock.values[self.name] do
		if string.sub(key, 1, #(prefix or "")) == (prefix or "") then
			table.insert(list, { KeyName = key })
		end
	end
	return {
		IsFinished = #list <= 3,
		GetCurrentPage = function()
			return table.move(list, from, math.min(#list, from + 2), 1, {})
		end,
		AdvanceToNextPageAsync = function(pages)
			from += 3
			pages.IsFinished = from + 3 > #list
		end,
	}
end

-- ---------------------------------------------------------------- servers

function Mock:store(name, server)
	self.values[name] = self.values[name] or {}
	return setmetatable({ mock = self, name = name, server = server }, Store)
end

function Mock:server(name)
	local server = { name = name, dead = false, cut = false, players = 0, base = 60, queue = 0, used = 0, minute = -1, listen = nil }
	self.servers[name] = server
	server.lives, server.towns = self:store("Lives", server), self:store("Towns", server)
	server.clock = function()
		return self.t
	end
	server.now = function()
		return 1766690000 + self.t
	end
	server.wait = function(seconds)
		assert(not server.changing, "103: Cannot allow the callback function to yield")
		self:at(self.t + math.max(seconds, 0.001), server, coroutine.running())
		coroutine.yield()
	end
	server.spawn = function(f, ...)
		self:resume(coroutine.create(f), ...)
	end
	server.warn = function(...)
		local text = {}
		for i = 1, select("#", ...) do
			text[i] = tostring((select(i, ...)))
		end
		table.insert(self.warnings, table.concat(text, " "))
	end
	server.hear = function(listen)
		server.listen = listen
	end
	server.tell = function(to, msg)
		assert(Mock.size(msg) <= 1000, "a message may be 1 kB at the most")
		local copy = copied(msg)
		local other = self.servers[to]
		if other and not self:chance(self.trouble.deaf) then
			self:at(self.t + 0.1 + 1.4 * self:dice(), other, function()
				other.spawn(other.listen, copy)
			end)
		end
	end
	return server
end

function Mock:kill(server)
	server.dead = true
end

-- ---------------------------------------------------------------- a very small town

--- What people can do here, on a save that is as light as it can be. Every Ps and every thing has a number of its own that says where it was made: so nothing can
--- be in two places without being seen. keep.test.js has another such table with the real rules. name: gives a new number.
local LIGHT = {}

function LIGHT.new()
	return { v = 1, out = 0, step = 0, cash = {}, things = {}, log = {} }
end

function LIGHT.fit(save)
	return save
end

--- A guest of keep.luau has 0 Ps, and here that is an empty list.
local function lots(save)
	save.cash = if type(save.cash) == "table" then save.cash else {}
	return save.cash
end

function LIGHT.count(save, add)
	for lot, n in lots(save) do
		add(lot, n)
	end
	for thing in save.things do
		add(thing, 1)
	end
end

function LIGHT.earn(save, n, name)
	lots(save)[name("Ps ")] = n
end

--- A thing for 30 Ps, if they have as many.
function LIGHT.buy(save, _, name)
	local has, left = 0, 30
	for _, n in lots(save) do
		has += n
	end
	if has < left then
		return
	end
	for lot, n in table.clone(save.cash) do
		local paid = math.min(n, left)
		left -= paid
		save.cash[lot] = if n > paid then n - paid else nil
	end
	save.things[name("thing ")] = true
end

function LIGHT.sell(save, _, name)
	local thing = next(save.things)
	if thing then
		save.things[thing] = nil
		lots(save)[name("Ps ")] = 15
	end
end

function LIGHT.strip(save)
	save.cash, save.things = {}, {}
end

--- all: takes everything, and not only the Ps.
function LIGHT.beat(winner, loser, all)
	for lot, n in lots(loser) do
		lots(winner)[lot] = n
	end
	loser.cash = {}
	if all then
		for thing in loser.things do
			winner.things[thing] = true
		end
		loser.things = {}
	end
end

local Lab, Place = {}, {}
Lab.__index, Place.__index = Lab, Place

--- Keep: what is to be tried. The store is counted again after every single writing, for what stands in it at that moment is what would be left if everything
--- fell over right then.
function Mock.lab(Keep, seed, rules)
	local mock = Mock.new(seed)
	local lab = setmetatable({
		Keep = Keep, mock = mock, rules = rules or LIGHT, places = {}, count = 0,
		problems = {}, waits = {}, undone = 0, lost = 0, bared = 0, fights = 0,
		made = {}, -- of everything there is: how much of it has ever been made
		truth = {}, -- how much of it there should be now, if nothing had ever gone wrong
		stored = {}, -- how much of it there is in the store
		losers = {}, -- of every fight
		after = nil, town = nil, -- (key, new, old) -> (), after each writing of a life, or of what a town remembers: so that a story can go on right there
	}, Lab)
	mock.written = function(store, key, new, old)
		if store == "Lives" then
			lab:check(key, new.save, if type(old) == "table" then old.save else nil)
		end
		local more = if store == "Lives" then lab.after else lab.town
		if more then
			more(key, new, old)
		end
	end
	return lab
end

function Lab:problem(text)
	table.insert(self.problems, string.format("%.1f s: %s", self.mock.t, text))
end

function Lab:check(key, new, old)
	local stored = self.stored
	if old == nil then
		self.rules.count(self.rules.new(), function(what, n) -- what everybody brings along
			self.made[what] = (self.made[what] or 0) + n
			self.truth[what] = (self.truth[what] or 0) + n
		end)
	else
		self.rules.count(old, function(what, n)
			stored[what] -= n
		end)
	end
	self.rules.count(new, function(what, n)
		stored[what] = (stored[what] or 0) + n
		if stored[what] > (self.made[what] or 0) then
			self:problem(`there is more of {what} than was ever made, with {key}`)
		end
	end)
	if new.log == nil then
		return
	elseif old and new.step < old.step then
		self:problem(`something that was written has been taken back, of {key}`)
	end
	for fight, how in new.log do
		if how == "won" and self.losers[fight] and not (old and old.log[fight]) then
			local loser = self:life(self.losers[fight])
			if loser == nil or loser.save.log[fight] ~= "lost" then
				self:problem(`the winner was written before the loser, in {fight}`)
			end
		end
	end
end

--- Somebody's life as it stands in the store, or nil.
function Lab:life(id)
	local one = self.mock.values.Lives and self.mock.values.Lives[self.Keep.keyOf(id)]
	return if one then one.value else nil
end

--- Lets the rules do something with these saves, and books what has come out of nowhere and what has gone.
function Lab:change(saves, what, ...)
	local difference = {}
	local function name(kind)
		self.count += 1
		return kind .. self.count
	end
	for sign = -1, 1, 2 do
		for _, save in saves do
			self.rules.count(save, function(one, n)
				difference[one] = (difference[one] or 0) + sign * n
			end)
		end
		if sign < 0 then
			if #saves == 2 then
				self.rules[what](saves[1], saves[2], ...)
			else
				self.rules[what](saves[1], ..., name)
			end
		end
	end
	for one, n in difference do
		self.made[one] = (self.made[one] or 0) + math.max(0, n)
		self.truth[one] = (self.truth[one] or 0) + n
	end
	for _, save in saves do
		save.step = if save.step then save.step + 1 else nil
	end
end

--- What a guest had, or somebody who lives here, is gone with them, and that is how it should be: nobody writes it.
function Lab:gone(save)
	self.rules.count(save, function(one, n)
		self.truth[one] = (self.truth[one] or 0) - n
	end)
end

--- Everybody goes home and the stores work again. Returns everything that is wrong: with what was written, with what is still not, and in red.
function Lab:finish()
	local mock = self.mock
	mock.trouble = Mock.calm()
	for _, place in self.places do
		place:empty()
		for id in table.clone(place.seats) do
			place:go(id)
		end
	end
	for i = 1, 41 do
		local left = 0
		for _, place in self.places do
			if not place.world.dead and #place.keep.all > 0 then
				left += #place.keep.all
				if i == 41 then
					self:problem(`still not written on {place.name}: {place.keep.all[1].key}`)
				end
			end
		end
		if left == 0 then
			break
		end
		mock:run(10)
	end
	for _, why in mock.errors do
		self:problem("in red: " .. why)
	end
	return self.problems
end

--- How much of what there should be is not in the store: Ps, and things.
function Lab:missing()
	local ps, things = 0, 0
	for what, n in self.truth do
		local gone = n - (self.stored[what] or 0)
		if string.sub(what, 1, 2) == "Ps" then
			ps += gone
		else
			things += gone
		end
	end
	return ps, things
end

--- A new server, with nobody on it. more: what is different about its world.
function Lab:server(name, more)
	local world = self.mock:server(name)
	local place = setmetatable({ lab = self, name = name, world = world, seats = {}, closed = false }, Place)
	world.new, world.fit, world.strip = self.rules.new, self.rules.fit, self.rules.strip
	world.fitTown = function(town)
		return town
	end
	world.base = self.Keep.ROOM or 60 -- Keep.start asks Roblox for so many
	world.ready = function(id, save)
		local seat = place.seats[id]
		if seat == nil then
			self:problem("a save for somebody who is not here")
		elseif seat.guest then
			table.insert(self.waits, self.mock.t - seat.came)
			self:gone(seat.save)
			seat.save, seat.guest = save, false
		else
			self.undone += 1
			seat.save = save
		end
	end
	world.lost = function(id)
		self.lost += 1
		if place.seats[id] then
			place.seats[id].save, place.seats[id].guest = place.keep:guest(), true
		end
	end
	world.bare = function()
		self.bared += 1
		for id, seat in place.seats do
			if seat.guest or id < 0 then
				self:gone(seat.save)
				seat.save = place.keep:guest()
			end
		end
	end
	for k, v in more or {} do
		world[k] = v
	end
	place.keep = self.Keep.new(world)
	table.insert(self.places, place)
	return place
end

function Place:come(id)
	self.seats[id] = { id = id, save = self.keep:guest(), guest = true, came = self.lab.mock.t }
	self.world.players += 1
	self.keep:arrive(id)
	return self.seats[id]
end

--- Somebody who lives here, with a number below 0. Nobody writes them.
function Place:bot(id)
	self.seats[id] = { id = id, save = self.keep:guest(), guest = false, came = self.lab.mock.t }
end

function Place:go(id)
	if self.seats[id] and not self.world.dead then
		if self.seats[id].guest then
			self.lab:gone(self.seats[id].save)
		end
		self.seats[id] = nil
		self.world.players -= 1
		self.keep:leave(id)
	end
end

--- Who lives here goes, and what a guest has never counts.
function Place:empty()
	for id, seat in table.clone(self.seats) do
		if id < 0 or seat.guest then
			self.lab:gone(seat.save)
			seat.save = self.keep:guest()
			self.seats[id] = if id < 0 then nil else seat
		end
	end
end

--- earn, buy, sell: whatever the rules can do for one person.
function Place:does(id, what, how)
	self.lab:change({ self.seats[id].save }, what, how)
	self.keep:wish(id)
end

function Place:beats(winner, loser, all)
	self:breath({ { winner, loser, all } })
end

--- Does it go round in a circle? Then somebody has to be written before the one they have had something from, and nothing is there twice all the same: what went
--- round is back where it began, and whoever is written too early has none of it.
local function round(list)
	local left = table.clone(list)
	while true do
		local before = #left
		for i = before, 1, -1 do
			local won = false
			for _, other in left do
				won = won or other[1] == left[i][2]
			end
			if not won then
				table.remove(left, i)
			end
		end
		if #left == before then
			return before > 0
		end
	end
end

--- Several such things in one and the same step of the world: { winner, loser, all }, the first thing first. Both saves know all of it before keep hears a word.
--- goes: whoever is out of the world in the same step, and the server says so before it passes on what has happened.
function Place:breath(list, goes)
	local lab, moves = self.lab, {}
	for _, one in list do
		local winner, loser = self.seats[one[1]], self.seats[one[2]]
		lab.fights += 1
		lab:change({ winner.save, loser.save }, "beat", one[3])
		if winner.save.log then
			local fight = `fight {lab.fights}`
			winner.save.log[fight], loser.save.log[fight] = "won", "lost"
			lab.losers[fight] = if self.keep:here(one[1]) and self.keep:here(one[2]) and not round(list) then one[2] else nil
		end
		table.insert(moves, { from = if one[2] > 0 then one[2] else nil, to = if one[1] > 0 then one[1] else nil, ps = 0, things = {} })
	end
	if goes then
		self:go(goes)
	end
	self.keep:moved(moves)
end

--- Two who live here among themselves: nobody is told of that.
function Place:quietly(winner, loser)
	self.lab:change({ self.seats[winner].save, self.seats[loser].save }, "beat", true)
end

function Place:falls()
	self:empty()
	self.lab.mock:kill(self.world)
	self.seats = {}
end

--- What Roblox does when it shuts a server down: it waits until keep is done, but no longer than thirty seconds, and then the server is gone.
function Place:closes()
	local mock = self.lab.mock
	self:empty()
	self.world.spawn(function()
		self.keep:close()
		self.closed = mock.t
		mock:kill(self.world)
	end)
	self.seats = {}
	mock:at(mock.t + 30, nil, function()
		mock:kill(self.world)
	end)
end

--- A whole evening by the dice, until everybody has gone home. how: people, minutes, servers, trouble; falls, closes: so many seconds between two such things, on
--- average; cut, down: for so long one server cannot reach the stores, or nobody can. Whoever leaves may be somewhere else in a second, and now and then somebody
--- pulls the plug: then their body has to stay for twenty seconds, while the next server wants them already.
function Mock.evening(Keep, seed, how, rules)
	local lab = Mock.lab(Keep, seed, rules)
	local mock, open, till, born = lab.mock, {}, how.minutes * 60, 0
	for k, v in how.trouble or {} do
		mock.trouble[k] = v
	end
	local function dice(n)
		return 1 + math.floor(mock:dice() * n)
	end
	local function start(i)
		born += 1
		open[i] = lab:server(string.char(64 + i) .. born)
		open[i]:bot(-1)
		open[i]:bot(-2)
	end
	for i = 1, how.servers do
		start(i)
	end
	local act
	local function again(p, seconds)
		if mock.t + seconds < till then
			mock:at(mock.t + seconds, nil, function()
				act(p)
			end)
		end
	end
	local function leaves(p, s)
		p.server = nil
		if mock:dice() < 0.3 then
			mock:at(mock.t + 20, nil, function()
				if p.server ~= s then
					s:go(p.id)
				end
			end)
		else
			s:go(p.id)
		end
		again(p, if mock:dice() < 0.6 then 0.2 + 2 * mock:dice() else 40 * mock:dice())
	end
	act = function(p)
		local s = p.server
		if s == nil or s.world.dead or s.seats[p.id] == nil then
			s = open[dice(#open)]
			p.server = s
			if s.seats[p.id] == nil then
				s:come(p.id)
			end
			return again(p, 1 + 4 * mock:dice())
		end
		local roll = mock:dice()
		if roll < 0.08 then
			return leaves(p, s)
		elseif roll < 0.35 then
			s:does(p.id, "earn", 10 * dice(9))
		elseif roll < 0.48 then
			s:does(p.id, "buy", mock:dice())
		elseif roll < 0.53 then
			s:does(p.id, "sell", mock:dice())
		elseif roll < 0.8 then
			local others = {}
			for id in s.seats do
				table.insert(others, id)
			end
			table.sort(others)
			for i = #others, 2, -1 do
				local j = dice(i)
				others[i], others[j] = others[j], others[i]
			end
			-- Mostly it is two of them. Now and then somebody beats one who has just beaten another, all in one breath; or the words come the other way round.
			local all, list = mock:dice() < 0.5, {}
			for i = 2, if mock:dice() < 0.8 then 2 else math.min(3, #others) do
				table.insert(list, if all then { others[i], others[i - 1], true } else { others[i - 1], others[i], mock:dice() < 0.5 })
			end
			-- 1 goes with what they have, or without it, before a word has been said about it.
			local goes = list[1][1 + dice(2) - 1]
			s:breath(list, if mock:dice() < 0.1 and goes > 0 then goes else nil)
			if mock:dice() < 0.1 and s.seats[-1] and s.seats[-2] then
				s:quietly(-1, -2)
			end
		end
		again(p, 1 + 7 * mock:dice())
	end
	for i = 1, how.people do
		again({ id = 100 + i, server = nil }, 10 * mock:dice())
	end
	local function now_and_then(every, what)
		local function once()
			local i = dice(#open)
			if mock.t < till then
				what(open[i])
				start(i)
				mock:at(mock.t + every * 2 * mock:dice(), nil, once)
			end
		end
		mock:at(every * 2 * mock:dice(), nil, once)
	end
	if how.falls then
		now_and_then(how.falls, Place.falls)
	end
	if how.closes then
		now_and_then(how.closes, Place.closes)
	end
	local function a_while(what, name, seconds)
		mock:at(till * mock:dice(), nil, function()
			what[name] = true
			mock:at(mock.t + seconds * 2 * mock:dice(), nil, function()
				what[name] = false
			end)
		end)
	end
	if how.cut then
		a_while(open[1].world, "cut", how.cut)
	end
	if how.down then
		a_while(mock.trouble, "down", how.down)
	end
	mock:run(till)
	lab:finish()
	return lab
end

return Mock
