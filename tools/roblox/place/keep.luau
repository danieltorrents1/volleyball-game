--!strict
-- Keeps lives safe. All that somebody owns is one value under one key in Roblox's data store. The world (shared/streets.js) changes the save of
-- whoever is there as it likes; this file decides when it is written, in which order, and which server may do it.
--
-- What it promises, and where each promise is kept:
--   one life is on one server          fetch puts a lock into the life itself, and write does nothing once the lock is somebody else's
--   nobody is locked out for good      mayTake: a server that is alive is asked and lets go, a dead one is not waited for for long
--   no thing exists twice              moved: first the loser is written, then the winner, through however many hands it goes. If the loser cannot be, undo puts the
--                                      winner back. And nothing is sent off before all that has happened in a step of the world is known: only look sends
--   nothing is booked twice            every writing has a number, every fight as well: write sees what had got through although it seemed to fail
--   never half a trade                 page copies everything about somebody in one go, and it is written as one value
--   what matters is written soon       hear knows what cannot wait; request tries again, later and later, until it is through, and always with the newest that may go
--   nobody pays when our server falls  open wipes what was going on: only the world itself, still running, punishes somebody for a pulled plug
--   one mistake harms one person       look: whoever cannot be written holds up nobody but those who have had something from them
--   a newer game's save is left alone  fetch: they walk about as a guest here, like everybody whose life cannot be read. A guest has and saves nothing
--   no record of the town gets lost    join: however often two memories meet, and in whatever order, the best of both is left
--
-- How the server script hooks it in is at the very end: Door. test/keep.test.js plays it against stores that are slow, fail, lie and die.

local Keep = {}
Keep.__index = Keep

--- Seconds.
Keep.TIME = {
	look = 0.25, -- how often we look whether something can be sent
	gap = 6, -- between two writings of one life: whatever is wished for meanwhile goes out together
	every = 180, -- so often everybody is written anyway: it is also the sign that this server is alive
	ask = { 1, 2, 3, 5 }, -- a life is still held elsewhere: when to look again, the last one over and over
	silent = 30, -- a server that says nothing for so long is gone
	old = 420, stale = 6, -- and so long is enough if it has not written anything for seven minutes either
	hold = 120, -- whoever does answer, but has still not let go by then, loses it
	again = { 1, 2, 4, 8, 16, 32, 60 }, -- after a request that failed
	hang = 40, hurry = 5, -- a request that has not come back by then gets another one beside it; sooner if somebody is waiting for it
	town = 15, news = 300, -- between two writings of what the town remembers; and so often at least, to hear what other servers have seen.
	-- All servers write this one value, of 8 kB at the most, and Roblox takes 4 MB a minute for one key. The fox alone is good for two writings a minute: that is
	-- enough for some 250 servers. After that `town` has to go up.
	close = 27, -- of the 30 that Roblox gives a server that is being shut down
}
Keep.ROOM = 600 -- requests a minute that a server may send, and 40 more for everybody on it. Without asking for it it gets 60: when it is shut down that is not enough for all at once
Keep.FIGHTS = 5 -- so many of the last ones stay in a life, for whoever has to help by hand: Roblox keeps only one copy an hour
Keep.VISITS = 3 -- so many of the last ones as well: how far each of them had got with writing
Keep.STORES = { lives = "Lives", towns = "Towns" }
local VERSION = 1 -- of what is written around the save
local FOXES, BOOK = 24, 60 -- so many people the town remembers for the fox (word.js), and Pat in her book (ring.js)

export type World = {
	name: string, -- of this server
	lives: any, towns: any, -- two data stores
	now: () -> number, clock: () -> number, -- the time all servers share, and our own, which never jumps
	wait: (number) -> any, spawn: (...any) -> any, warn: (...any) -> (),
	tell: (server: string, msg: any) -> (), hear: (listen: (msg: any) -> ()) -> (), -- between servers; may get lost
	new: () -> any, fit: (save: any) -> any, fitTown: (town: any) -> any, -- the rules in shared/
	strip: (save: any) -> (), -- takes away all that somebody could lose in a fight
	oldest: number?, -- version of a save that `fit` still understands; nil = only the newest
	edition: number?, -- of the whole game, one more every time it is published
	ready: (id: number, save: any) -> (), -- this is theirs from now on: at the beginning, and again if their last minutes did not count
	lost: (id: number) -> (), -- their life is on another server now
	bare: () -> (), -- everybody for whom `here` is nil (whoever lives here, guests) has to be left with nothing on them: some of it belongs to somebody else after all
}
--- Whatever is written under one key: a life, or a town.
type Slot = { store: any, key: string, ids: { number }?, busy: number?, request: number, failed: number, next: number, over: boolean }
--- What somebody was like at one moment. needs: pages of others that have to be through first. last: they are gone, and the lock goes with it.
type Page = { n: number, save: any, fights: { any }, needs: { Page }, sent: boolean, done: boolean, void: boolean, last: boolean }
--- One visit of one person.
type Life = {
	store: any, key: string, ids: { number }?, busy: number?, request: number, failed: number, next: number,
	id: number, stay: string, -- the name of this visit; it exists only once
	over: boolean, wanted: boolean, -- is there nothing left to do for them? are they here?
	save: any, -- the very table that the world changes; nil = not read yet
	fights: { any }, n: number, pages: { Page }, -- what is still to be written, oldest first
	sent: Page?, stored: Page?, -- the last page that is on its way, and the last one that is through
	wished: boolean, last: number, at: string, -- is there something that matters? when we last wrote, and in whose bando they are
	holder: string, since: number, heard: number, asked: number, free: boolean, -- which visit has it if not this one, and what we know of it
	asker: string?, -- the server that wants it from us
}
type Place = {
	store: any, key: string, ids: { number }?, busy: number?, request: number, failed: number, next: number, over: boolean,
	live: any, -- the world's own memory of the town, changed in place
	at: { [string]: number }, seen: { [string]: any }, -- since when things have been in the hands they are in
	heard: boolean, begun: boolean, wished: boolean, last: number, -- have we read it once? is the world running?
}
--- Ps or things have gone from one to the other. from, to: a UserId, or nil for somebody who lives here.
type Move = { from: number?, to: number?, ps: number, things: { any } }
type State = {
	world: World, version: number, lives: { [number]: Life }, all: { Life }, count: number, closing: boolean, place: Place?,
	pocket: { Page }, -- what bots and guests have on them may come from any of these people
}
export type Keep = typeof(setmetatable({} :: State, Keep))

function Keep.keyOf(id: number): string
	return string.format("User_%d", id)
end

--- Something as a store takes it. Lists start at 1 there and at 0 in our modules, and one odd number or half a letter would make it refuse everything.
--- above: the tables that this one is in. Whatever holds itself would never come to an end.
local function plain(x: any, above: { [any]: boolean }?): any
	local t = type(x)
	if t == "table" then
		local over = above or {}
		if over[x] then
			return nil
		end
		over[x] = true
		local copy: any, i = {}, 0
		while x[i] ~= nil do
			local one = plain(x[i], over)
			copy[i + 1] = if one == nil then 0 else one -- a list with a gap in it would be refused, and the others have to keep their places
			i += 1
		end
		for k, v in x do
			if type(k) == "string" and i == 0 then
				copy[k] = plain(v, over)
			end
		end
		over[x] = nil
		return copy
	elseif t == "number" then
		return if math.abs(x) < math.huge then x else 0
	elseif t == "string" then
		local whole, bad = utf8.len(x)
		return if whole then x else string.sub(x, 1, (bad :: any) - 1)
	end
	return if t == "boolean" then x else nil
end

--- And back again.
local function ours(x: any): any
	if type(x) ~= "table" then
		return x
	end
	local copy: any, down = {}, if x[1] ~= nil then 1 else 0
	for k, v in x do
		copy[if down == 1 then k - 1 else k] = ours(v)
	end
	return copy
end

local function same(a: any, b: any): boolean
	if type(a) ~= "table" or type(b) ~= "table" then
		return a == b
	end
	for k in b do
		if a[k] == nil then
			return false
		end
	end
	for k, v in a do
		if not same(v, b[k]) then
			return false
		end
	end
	return true
end

local function listOf(x: any): any
	return if type(x) == "table" then x else {}
end

--- Only what may stand in such a list.
local function tables(x: any): any
	local list = {}
	for _, one in listOf(x) do
		if type(one) == "table" then
			table.insert(list, one)
		end
	end
	return list
end

function Keep.new(world: World): Keep
	local self: Keep = setmetatable({ world = world, version = world.new().v, lives = {}, all = {}, count = 0, closing = false, place = nil :: Place?, pocket = {} }, Keep)
	world.hear(function(msg)
		self:heard(msg)
	end)
	world.spawn(function()
		while true do
			world.wait(Keep.TIME.look)
			self:look()
		end
	end)
	return self
end

-- ---------------------------------------------------------------- what the server script says
-- Nothing of this sends anything off: whoever calls it may be in the middle of telling what has happened in one step of the world, and what one of them has
-- won and what the other one has lost must be known before either is written. It is sent when `look` comes round, a quarter of a second later at the most.

--- Somebody has come in. They are a guest until `ready` is called for them. If they still have their body from before, nothing has changed.
function Keep.arrive(self: Keep, id: number)
	local before = self.lives[id]
	if self.closing or (before and before.wanted) then
		return
	end
	self.count += 1
	local t = self.world.clock()
	local life: Life = {
		store = self.world.lives, key = Keep.keyOf(id), ids = { id }, busy = nil, request = 0, failed = 0, next = 0, over = false,
		id = id, stay = `{self.world.name}-{self.count}`, wanted = true,
		save = nil, fights = {}, n = 0, pages = {}, sent = nil, stored = nil, wished = false, last = t, at = "",
		holder = "", since = t, heard = t, asked = 0, free = false, asker = nil,
	}
	self.lives[id] = life
	table.insert(self.all, life)
	self:fetch(life)
end

--- They are out of the world, and so is their body if it had to stay for a while.
function Keep.leave(self: Keep, id: number)
	local life = self.lives[id]
	if life and life.wanted then
		life.wanted, life.next = false, 0
		if life.save ~= nil then
			self:page(life, true).last = true
		end
	end
end

--- Something has happened that should not wait for three minutes.
function Keep.wish(self: Keep, id: number?)
	local life = self:here(id)
	if life then
		life.wished = true
	end
end

--- Ps or things have gone from one to the other, and the saves already say so. It takes all that has happened in one breath at once, the first thing first:
--- if one has had it off another and lost it to a third, all three saves know the end of it already.
function Keep.moved(self: Keep, moves: { Move })
	local at = math.floor(self.world.now())
	local wins, now = {} :: { [Life]: boolean }, {} :: { [Life]: Page }
	local whose, from = {} :: { [Page]: Life }, {} :: { [Page]: { Page } } -- from: whose things may be among those of this page? Whoever has had one keeps it or passes it on
	for _, move in moves do
		self.count += 1
		local no = `{string.sub(self.world.name, 1, 8)}-{self.count}`
		local function book(life: Life?, won: boolean)
			if life then
				wins[life] = wins[life] or won
				table.insert(life.fights, { no = no, at = at, won = won, ps = move.ps, things = move.things })
				if #life.fights > Keep.FIGHTS then
					table.remove(life.fights, 1)
				end
			end
		end
		book(self:here(move.from), false)
		book(self:here(move.to), true)
	end
	--- One page for each of them, with all of it. For whoever has won something it is a new one: nobody can be waiting for that yet, or two could wait for each other
	--- for ever; and the one before it is what they go back to if it does not count after all. nil: they are not written.
	local function pageOf(id: number?): Page?
		local life = if id then self.lives[id] else nil
		if life == nil or life.save == nil then
			return nil
		end
		local page = now[life] or (if life.wanted then self:page(life, wins[life]) else life.pages[#life.pages]) -- the last page of somebody who has just gone knows of it
		if page then
			now[life], whose[page], from[page] = page, life, from[page] or { page }
		end
		return page
	end
	--- Does the one have to wait for the other already, because of something in this same breath?
	local function waits(page: Page, other: Page): boolean
		if page == other then
			return true
		end
		for _, need in page.needs do
			if whose[need] and waits(need, other) then
				return true
			end
		end
		return false
	end
	--- They have had something from each other, so neither can be written before the other one. Then one of them is first written without anything on them: if the server
	--- falls at that very moment it is gone, but nobody has it twice.
	local bares = {} :: { [Page]: Page }
	local function bare(page: Page): Page
		local life, before = whose[page], bares[page]
		if before == nil then
			before = table.clone(page)
			before.save, before.needs, before.last = plain(page.save), {}, false
			self.world.strip(before.save)
			life.n += 1
			page.n, bares[page] = life.n, before
			table.insert(life.pages, (#life.pages), before)
		end
		return before
	end
	local winners = {} :: { Page }
	for _, move in moves do
		local winner, loser = pageOf(move.to), pageOf(move.from)
		local has, had = if winner then from[winner] else self.pocket, if loser then from[loser] else self.pocket
		for _, page in if has == had then {} else had do
			if table.find(has, page) == nil then
				table.insert(has, page)
			end
		end
		if winner and table.find(winners, winner) == nil then
			table.insert(winners, winner)
		end
	end
	for _, winner in winners do
		for _, need in from[winner] do
			if need ~= winner and not need.done then
				table.insert(winner.needs, if waits(need, winner) then bare(need) else need)
			end
		end
	end
end

--- Words of the world after which somebody is written soon. The rest waits for the next three minutes.
Keep.REASONS = {
	bought = true, sold = true, mended = true, trained = true, done = true, paid = true, slept = true, broke = true, beaten = true, gone = true, learned = true, joined = true, nomore = true,
}

--- Listens to what the world says in every step (`post` of shared/streets.js), before it is sent. who: from the number of a seat to a UserId, nil for a bot.
--- Of a fight that moves things both are told, one right after the other: that is how we know who had them from whom.
function Keep.hear(self: Keep, post: any, who: (seat: number) -> number?)
	local moves: { Move }, i = {}, 0
	while post[i] ~= nil do
		local id, msg, after = who(post[i].to), post[i].msg, post[i + 1]
		local k = if msg.m == "tell" then msg.k else ""
		local pair = after ~= nil and after.msg.m == "tell" and ((k == "took" and after.msg.k == "over") or (k == "freed" and after.msg.k == "mercy"))
		local other = if pair then who(after.to) else nil
		if k == "took" or k == "mercy" then
			local things = plain(listOf(msg.got))
			for _, thing in plain(listOf(msg.flogged)) do
				table.insert(things, thing)
			end
			table.insert(moves, { from = other, to = id, ps = msg.cash or msg.ps, things = things })
		elseif k == "over" or k == "freed" then
			table.insert(moves, { from = id, to = other, ps = msg.lost or msg.ps, things = {} })
		elseif Keep.REASONS[k] then
			self:wish(id)
		elseif msg.m == "mine" then
			local life = self:here(id)
			if life and life.at ~= msg.at then
				life.at = msg.at -- through the door of a bando: whatever has gone onto the shelf or into the tin
				self:wish(id)
			end
		end
		i += if pair then 2 else 1
	end
	if #moves > 0 then
		self:moved(moves)
	end
end

--- What somebody has as long as their life cannot be read: nothing that anybody could take.
function Keep.guest(self: Keep): any
	local save = self.world.new()
	save.cash = 0
	return save
end

--- The server is being shut down, for everybody at once. Nobody is taken out of the world for it, so a fight that was going on costs nobody anything.
function Keep.close(self: Keep)
	self.closing = true
	for _, life in self.all do
		life.next = 0 -- whoever has gone while the stores did not work may be waiting for the next try
		local fine, why = pcall(self.leave, self, life.id)
		if not fine then
			self.world.warn("keep: something is wrong with", life.key, why)
		end
	end
	local place, till = self.place, self.world.clock() + Keep.TIME.close
	if place then
		place.wished, place.next = true, 0
	end
	while self.world.clock() < till and (#self.all > 0 or (place and (place.wished or place.busy or place.failed > 0))) do
		self:look()
		self.world.wait(0.1)
	end
end

-- ---------------------------------------------------------------- who is written, and after whom

--- Somebody whose life we have in our hands.
function Keep.here(self: Keep, id: number?): Life?
	local life = if id then self.lives[id] else nil
	return if life and life.wanted and life.save ~= nil then life else nil
end

--- Everything about somebody at this moment. Several wishes become one page, but not if that has been sent off already, for it may have got through whatever we were
--- told. new: begin another one in any case, because it will have to wait for somebody.
function Keep.page(self: Keep, life: Life, new: boolean?): Page
	local page = life.pages[#life.pages]
	if page == nil or page.sent or new then
		life.n += 1
		page = { n = life.n, save = nil, fights = {}, needs = {}, sent = false, done = false, void = false, last = false } :: Page
		table.insert(life.pages, page)
	end
	page.save, page.fights = plain(life.save), table.clone(life.fights)
	life.wished = false
	return page
end

--- From the page `i` on nothing counts, because the loser of it can never be written. They go back to the page before it, and whoever has had something from them
--- since does the same when their turn comes.
function Keep.undo(self: Keep, life: Life, i: number)
	local back = life.pages[i - 1] or life.stored :: Page
	while life.pages[i] do
		(table.remove(life.pages) :: Page).void = true
	end
	life.save, life.fights, life.wished = self:open(back.save), table.clone(back.fights), false
	if life.wanted then
		self.world.spawn(self.world.ready, life.id, life.save)
	else
		self:page(life, true).last = true
	end
end

--- The world has made a mistake in the middle of something, and nobody knows how far it had got: everybody is what they were like when it was last noted down.
function Keep.back(self: Keep)
	for _, life in table.clone(self.all) do
		if self:here(life.id) == life then
			self:undo(life, #life.pages + 1)
		end
	end
end

--- One person: can anything be sent off for them?
function Keep.tend(self: Keep, life: Life)
	local t, T = self.world.clock(), Keep.TIME
	local hurry = self.closing or life.asker ~= nil or not life.wanted
	local quiet = life.busy == nil or t - life.busy >= (if hurry then T.hurry else T.hang)
	if life.over or t < life.next then
		return
	elseif life.save == nil then
		if quiet and life.wanted then
			self:fetch(life)
		elseif quiet then
			self:finish(life) -- gone before anything could be read
		end
		return
	end
	if (life.wished and t - life.last >= T.gap) or (#life.pages == 0 and t - life.last >= T.every) then
		self:page(life)
	end
	-- The newest page whose turn has come. All that stands in the ones before it stands in that one too, so they need not be sent any more.
	local newest: Page? = nil
	for i, page in life.pages do
		local go = true
		for _, need in page.needs do
			if need.void then
				return self:undo(life, i)
			end
			go = go and need.done
		end
		if not go then
			break
		end
		newest = page
	end
	if newest and (quiet or (hurry and newest ~= life.sent)) then
		self:write(life, newest)
	end
end

--- Goes through everybody and sends off what can go: a few times a second, and whenever an answer has come.
function Keep.look(self: Keep)
	local world, T = self.world, Keep.TIME
	for _, life in table.clone(self.all) do
		local fine, why = pcall(self.tend, self, life)
		if not fine then
			life.next = world.clock() + 10 -- a mistake about one person must not keep all the others from being written
			world.warn("keep: something is wrong with", life.key, why)
		end
	end
	for i = #self.pocket, 1, -1 do
		if self.pocket[i].void then
			world.spawn(world.bare) -- somebody in the streets has something on them that belongs to somebody on another server
			self.pocket = {}
			break
		elseif self.pocket[i].done then
			table.remove(self.pocket, i)
		end
	end
	local place, t = self.place, world.clock()
	if place and t >= place.next and (place.busy == nil or t - place.busy >= (if self.closing then T.hurry else T.hang)) then
		local news = place.wished or place.failed > 0
		if (news and self.closing) or t - place.last >= (if news then T.town else T.news) then
			self:share(place)
		end
	end
end

-- ---------------------------------------------------------------- requests, and what may become of them

--- Sends off a request, in a thread of its own. change: what UpdateAsync does with the value, as often as it likes to; nil = leave it alone. An answer may take long or
--- never come, and then we ask again without waiting for it. So both may get through, in any order: whatever `change` and `answered` do must do no harm when it
--- comes twice, or late. ids: whose value it is, for Roblox's own deleting.
function Keep.request(self: Keep, slot: Slot, change: (old: any) -> any, answered: () -> ())
	local world = self.world
	slot.request += 1
	slot.busy = world.clock()
	local this = slot.request
	world.spawn(function()
		local fine, why = pcall(function()
			slot.store:UpdateAsync(slot.key, function(old)
				return if slot.over then nil else change(old), slot.ids
			end)
		end)
		if slot.over then
			return
		end
		if slot.request == this then
			slot.busy = nil
		end
		if fine then
			slot.failed = 0
			answered()
		elseif slot.request == this then
			slot.failed += 1
			local wait = if self.closing then 0.5 else Keep.TIME.again[math.min(slot.failed, #Keep.TIME.again)]
			slot.next = world.clock() + wait * (0.75 + math.random() / 2) -- not all servers at the same moment
			if slot.failed % 5 == 0 then
				world.warn("keep: still not through:", slot.key, why)
			end
		end
		self:look()
	end)
end

--- A save as the world wants it. What was going on when it was written is over: if a server has gone, that is not their fault.
--- newer: it comes from a later edition of the game. nil = that knows of something which would get lost here.
function Keep.open(self: Keep, save: any, newer: boolean?): any
	local mine = ours(save)
	mine.out = 0
	local before = if newer then plain(mine) else nil
	local fits = self.world.fit(mine)
	return if newer and not same(before, plain(fits)) then nil else fits
end

--- May we have a life with somebody else's lock on it?
function Keep.mayTake(self: Keep, life: Life, old: any): boolean
	local lock, t, T = old.lock, self.world.clock(), Keep.TIME
	if type(lock) ~= "table" or (lock.server == self.world.name and self:visit(old.by) == nil) then
		return true
	elseif life.holder ~= old.by then
		life.holder, life.since, life.heard, life.asked, life.free = old.by, t, t, 0, false
	end
	-- By the clock of the lock it may have been silent for long. But not all clocks go alike, and whoever has answered us is alive.
	local patience = if life.heard == life.since and self.world.now() - (tonumber(lock.seen) or 0) > T.old then T.stale else T.silent
	return life.free or t - life.heard > patience or t - life.since > T.hold
end

--- Tries to get somebody's life, and the lock with it.
function Keep.fetch(self: Keep, life: Life)
	local world = self.world
	local how, record, save = "", nil :: any, nil :: any
	self:request(life, function(old)
		how, record, save = "unreadable", old, nil
		local version = listOf(listOf(old).save).v
		if type(version) ~= "number" then
			-- Somebody new. Or it is so odd that nobody can read it: then they begin again, and what was there stays beside it for somebody to look at.
			record = { v = VERSION, n = 0, by = "", fights = {}, save = plain(world.new()), odd = old }
		elseif (tonumber(old.v) or 0) > VERSION or version > self.version or version < (world.oldest or self.version) then
			return nil
		else
			-- The frame around the save is ours, but somebody may have helped by hand, and a slip of theirs must not lock anybody out.
			old.n, old.by = tonumber(old.n) or 0, if type(old.by) == "string" then old.by else ""
			old.fights, old.past = tables(old.fights), tables(old.past)
			if old.by ~= life.stay and life.wanted and not self:mayTake(life, old) then
				how = "held"
				return nil
			end
		end
		if not life.wanted and record.by ~= life.stay then
			how = "gone" -- before it was their turn: then it is not touched
			return nil
		end
		local fine, answer = pcall(self.open, self, record.save, (tonumber(record.edition) or 0) > (world.edition or 0))
		if not fine or answer == nil then
			return nil
		end
		how, save = "ours", answer
		if record.by == life.stay then
			return nil -- it was ours already, and only the answer had got lost
		end
		local t, past = world.now(), listOf(record.past)
		table.insert(past, 1, { by = record.by, n = record.n }) -- how far the last ones got who had it: see write
		past[Keep.VISITS + 1] = nil
		record.n += 1
		record.by, record.past, record.lock = life.stay, past, { server = world.name, since = t, seen = t }
		return record
	end, function()
		local t = world.clock()
		if life.save ~= nil then
			return -- asked for twice, and this is the second answer
		elseif how == "ours" then
			life.save, life.n, life.fights, life.last, life.busy = save, record.n, table.clone(record.fights), t, nil
			life.stored = { n = record.n, save = record.save, fights = record.fights, needs = {}, sent = true, done = true, void = false, last = false }
			if life.wanted then
				world.spawn(world.ready, life.id, save)
			else
				self:page(life).last = true -- they are gone again, so the lock goes back at once, before anybody has to ask for it
			end
		elseif how == "held" then
			world.spawn(world.tell, record.lock.server, { m = "want", id = life.id, by = record.by, from = world.name })
			life.asked += 1
			life.next = t + Keep.TIME.ask[math.min(life.asked, #Keep.TIME.ask)]
		else
			if how == "unreadable" then
				world.warn("keep: nothing that this version can read, so they stay a guest:", life.key)
			end
			self:finish(life)
		end
	end)
end

--- Writes a page. Whether we may is decided by what is in the store at that very moment.
function Keep.write(self: Keep, life: Life, page: Page)
	local world = self.world
	local far, lost = 0, false -- up to which page this visit is written; and has another server got the life now?
	life.last, life.sent, page.sent = world.clock(), page, true
	self:request(life, function(old)
		far, lost = 0, true
		if type(old) ~= "table" then
			return nil -- somebody has had it deleted, and it must not come back
		elseif old.by ~= life.stay then
			-- Another server has it. But this page, and even newer ones, may have got through before that without our having been told.
			for _, visit in tables(old.past) do
				far = if visit.by == life.stay then tonumber(visit.n) or 0 else far
			end
			return nil
		end
		far, lost = math.max(page.n, tonumber(old.n) or 0), false
		if old.n and far == tonumber(old.n) then
			return nil -- it had got through, and only the answer had got lost. Or a newer one was quicker
		end
		old.n, old.save, old.fights, old.edition = page.n, page.save, page.fights, world.edition
		old.lock = if page.last then nil else { server = world.name, since = listOf(old.lock).since or world.now(), seen = world.now() }
		return old
	end, function()
		while life.pages[1] and life.pages[1].n <= far do
			local one = table.remove(life.pages, 1) :: Page
			one.done, one.needs, life.stored = true, {}, one
		end
		local sent = life.sent :: Page
		life.busy = if sent.done then nil else life.busy
		if lost then
			for _, p in life.pages do
				p.void = true
			end
			if life.wanted then
				-- What their body still has on it here is not real any more, so nobody may have it off them.
				local none = self:guest()
				table.clear(life.save)
				for k, v in none do
					life.save[k] = v
				end
				world.spawn(world.lost, life.id)
			end
		end
		if lost or (sent.done and sent.last) then
			self:finish(life)
		end
	end)
end

function Keep.finish(self: Keep, life: Life)
	life.over = true -- nothing that is still under way may do anything any more
	table.remove(self.all, table.find(self.all, life) :: number)
	if self.lives[life.id] == life then
		self.lives[life.id] = nil
	end
	if life.asker then
		self.world.spawn(self.world.tell, life.asker, { m = "free", id = life.id, by = life.stay })
	end
end

-- ---------------------------------------------------------------- between servers

function Keep.visit(self: Keep, stay: string): Life?
	for _, life in self.all do
		if life.stay == stay then
			return life
		end
	end
	return nil
end

--- want: somebody we may still have something to write for has come to another server. busy, free: the answers. If they get lost it only takes longer.
function Keep.heard(self: Keep, msg: any)
	if type(msg) ~= "table" then
		return
	elseif msg.m == "want" then
		local life = self:visit(msg.by)
		self.world.spawn(self.world.tell, msg.from, { m = if life then "busy" else "free", id = msg.id, by = msg.by })
		if life then
			life.asker = msg.from
			for _, o in self.all do
				o.next = if o.save ~= nil then 0 else o.next -- whatever is to be written is tried now: what they want may hang on somebody else's page
			end
		end
	else
		local life = self.lives[msg.id]
		if life and life.holder == msg.by then
			life.heard = self.world.clock()
			if msg.m == "free" then
				life.free, life.next = true, 0
			end
		end
	end
	self:look()
end

-- ---------------------------------------------------------------- what the town remembers

--- A town that has never heard of somebody (forget.luau). A crew has the number of whoever founded it in its own.
function Keep.without(town: any, id: number): any
	local function known(one: any): any
		return if type(one) == "table" and (one.face == id or (tonumber(one.key) or 0) // 1000 == id) then nil else one
	end
	local function others(list: any): any
		local rest = {}
		for _, one in listOf(list) do
			table.insert(rest, known(one))
		end
		return rest
	end
	local copy, cage = table.clone(town), listOf(town.cage)
	copy.records, copy.walls, copy.statue, copy.kept = {}, {}, known(town.statue), others(town.kept)
	copy.fox = if town.fox == id then 0 else town.fox
	copy.cage = { v = cage.v, champ = known(cage.champ), book = others(cage.book) }
	for i, record in listOf(town.records) do
		copy.records[i] = known(record) or false -- word.js puts the first one back, which is made up
	end
	for i, wall in tables(town.walls) do
		copy.walls[i] = { key = wall.key, how = wall.how, by = known(wall.by) }
	end
	return copy
end

--- Two lists of people become one, and whoever is in both gets the higher of each number. If they are too many, those with the lowest first number go.
local function people(a: any, b: any, numbers: { string }, most: number): { any }
	local list, line = {}, {}
	for _, half in { tables(a), tables(b) } do
		for _, one in half do
			local face = tonumber(one.face)
			if face == nil then
				continue
			end
			local has = line[face]
			if has == nil then
				has = table.clone(one)
				has.face, line[face] = face, has
				table.insert(list, has)
			end
			for _, k in numbers do
				has[k] = math.max(tonumber(has[k]) or 0, tonumber(one[k]) or 0)
			end
		end
	end
	table.sort(list, function(x: any, y: any)
		local p, q = x[numbers[1]], y[numbers[1]]
		return p < q or (p == q and x.face < y.face)
	end)
	while #list > most do
		table.remove(list, 1)
	end
	return list
end

--- What is stored of a town and what one server has seen of it become one memory. A street name and the statue go to whoever has more, and of two alike to the one
--- that is stored: first come. A wall and the Cage go to whoever had them last (`at`). Doing it twice changes nothing, so a lost answer does no harm.
--- Whoever had themselves deleted a moment ago (`gone`) is not put back by a server that still remembers them.
--- What is stored may have been changed by hand. Whatever is odd in it is passed over, or no server could write anything any more.
function Keep.join(theirs: any, mine: any, now: number): any
	if type(theirs) ~= "table" then
		return mine
	end
	local gone = {}
	for _, one in tables(theirs.gone) do
		if (tonumber(one.till) or 0) > now then
			table.insert(gone, one)
			theirs, mine = Keep.without(theirs, one.id), Keep.without(mine, one.id)
		end
	end
	local at: any = {}
	for name, t in listOf(theirs.at) do
		if type(name) == "string" then
			at[name] = tonumber(t)
		end
	end
	local function more(a: any, b: any, what: string): any
		local has = type(a) == "table"
		return if type(b) == "table" and (not has or (tonumber(b[what]) or 0) > (tonumber(a[what]) or 0)) then b elseif has then a else nil
	end
	local function later(name: string, a: any, b: any): any
		if type(a) == "table" and (mine.at[name] or 0) <= (at[name] or 0) then
			return a
		end
		at[name] = mine.at[name]
		return b
	end
	local cage, ring = listOf(theirs.cage), listOf(mine.cage)
	local out: any = {
		v = VERSION, at = at, gone = if #gone > 0 then gone else nil, fox = mine.fox, records = {}, walls = {},
		statue = more(theirs.statue, mine.statue, "secs"),
		kept = people(theirs.kept, mine.kept, { "secs" }, FOXES),
		cage = { v = 1, champ = later("champ", cage.champ, ring.champ), book = people(cage.book, ring.book, { "won", "lost", "row", "ps" }, BOOK) },
	}
	for i, record in mine.records do
		out.records[i] = more(listOf(theirs.records)[i], record, "n") or false
	end
	for i, wall in mine.walls do
		local a = nil
		for _, o in tables(theirs.walls) do
			a = if o.key == wall.key then o.by else a
		end
		out.walls[i] = { key = wall.key, how = wall.how, by = later(`wall {wall.key}`, a, wall.by) }
	end
	return out
end

--- Who has what in a town that can change hands.
local function hands(town: any): { [string]: any }
	local list = { champ = listOf(town.cage).champ }
	for _, wall in town.walls do
		list[`wall {wall.key}`] = wall.by
	end
	return list
end

--- What this server has to say about its town. The world does not tell when something has changed hands, so we compare every time it has something new.
function Keep.mine(self: Keep, place: Place): any
	local town = plain(place.live)
	for name, value in hands(town) do
		if not same(value, place.seen[name]) then
			place.seen[name], place.at[name] = value, self.world.now()
		end
	end
	town.v, town.at = VERSION, table.clone(place.at)
	return town
end

--- The town this server is in. live: the world's own table (newTown in word.js); from now on it also gets what other servers have seen. Waits for what is stored,
--- because the Cage looks only once who holds it, but not for long: if need be the town opens without it, and it is joined in later.
function Keep.town(self: Keep, name: string, live: any, seconds: number)
	local place: Place = {
		store = self.world.towns, key = name, ids = nil, busy = nil, request = 0, failed = 0, next = 0, over = false,
		live = live, at = {}, seen = hands(plain(live)), heard = false, begun = false, wished = true, last = -math.huge,
	}
	self.place = place
	self:share(place)
	local till = self.world.clock() + seconds
	while not place.heard and self.world.clock() < till do
		self.world.wait(0.1)
	end
	place.begun = true
end

--- The town has something new to remember (`kept` of the world has gone up).
function Keep.remember(self: Keep)
	local place = self.place
	if place then
		place.wished = true
		self:mine(place)
	end
end

function Keep.share(self: Keep, place: Place)
	local joined: any = nil
	place.last, place.wished = self.world.clock(), false
	self:request(place, function(old)
		joined = nil
		if type(old) == "table" and (tonumber(old.v) or 0) > VERSION then
			return nil
		end
		joined = Keep.join(old, self:mine(place), self.world.now())
		return if same(old, joined) then nil else joined
	end, function()
		if joined == nil then
			return
		end
		local all = Keep.join(joined, self:mine(place), self.world.now()) -- once more, for the town has not stood still meanwhile
		local live, town = place.live, self.world.fitTown(ours(all))
		live.records, live.statue, live.kept = town.records, town.statue, town.kept
		local i = 0
		while live.walls[i] ~= nil do
			if not place.begun or live.walls[i].how ~= "cage" then
				live.walls[i].by = town.walls[i].by
			end
			i += 1
		end
		if not place.begun then
			live.fox, live.cage = town.fox, town.cage -- a town that is open has a fox and a champion of its own
		end
		place.at, place.seen, place.heard = all.at, hands(plain(live)), true
	end)
end

-- ---------------------------------------------------------------- on Roblox

--- A store that forgets everything when the server stops: for trying things out in Studio, where a place that was never published has no other.
function Keep.memory(): any
	local values = {}
	return {
		UpdateAsync = function(_, key: string, change: (old: any) -> any)
			values[key] = change(values[key]) or values[key]
		end,
	}
end

--- The real thing. how: `ready`, `lost` and `bare`, see World, and closing(reason), which comes before everybody is written for the last time.
function Keep.start(how: any): Keep
	local Stores, Messages = game:GetService("DataStoreService"), game:GetService("MessagingService")
	local Shared = game:GetService("ReplicatedStorage").Shared
	local Trade, Word, Jobs = require(Shared.trade) :: any, require(Shared.word) :: any, require(Shared.jobs) :: any
	local studio = game:GetService("RunService"):IsStudio()
	local name = if game.JobId ~= "" then game.JobId else game:GetService("HttpService"):GenerateGUID(false)
	local function store(which: string): any
		local fine, real = pcall(function()
			local s = Stores:GetDataStore(if studio then `{which} in Studio` else which) -- trying things out must not touch what people own
			if studio then
				s:GetAsync("?") -- if Studio may not use them, this is where it is told
			end
			return s
		end)
		if not fine then
			assert(studio, real) -- better no town at all than one that forgets what people own
			warn("keep: Studio has no access to the data stores, so everything is forgotten when you press Stop")
		end
		return if fine then real else Keep.memory()
	end
	for _, kind in { "StandardRead", "StandardWrite" } do -- one UpdateAsync counts as both
		local fine, why = pcall(function()
			Stores:SetRateLimitForRequestType(Enum.DataStoreRequestType[kind], Keep.ROOM, 40)
		end)
		if not fine then
			warn("keep: this server may not send more requests than others:", why)
		end
	end
	local keep = Keep.new({
		name = name, lives = store(Keep.STORES.lives), towns = store(Keep.STORES.towns),
		clock = os.clock, wait = task.wait, spawn = task.spawn, warn = warn,
		now = function()
			return DateTime.now().UnixTimestampMillis / 1000
		end,
		tell = function(server, msg)
			pcall(Messages.PublishAsync, Messages, `Keep_{server}`, msg)
		end,
		hear = function(listen)
			local function hearing(message: any)
				listen(message.Data)
			end
			task.spawn(function()
				while not pcall(Messages.SubscribeAsync, Messages, `Keep_{name}`, hearing) do
					task.wait(30)
				end
			end)
		end,
		new = Trade.newStreet, fit = Trade.fitStreet,
		strip = function(save)
			repeat
				local lost = Trade.strip(save, nil) -- of their clothes only one piece at a time
			until lost.garm == nil
		end,
		fitTown = function(v)
			local town = Word.fitTown(v, Jobs.newWalls())
			Jobs.countWalls(town.walls)
			return town
		end,
		edition = game.PlaceVersion, ready = how.ready, lost = how.lost, bare = how.bare or function() end,
	})
	local closing: (reason: any) -> () = how.closing or (function() end :: any)
	game:BindToClose(function(reason)
		closing(reason)
		keep:close()
	end)
	return keep
end

--- And all that the server script does with it in the streets. It is here to the letter, so that test/keep.test.js can play just what runs on Roblox:
---   local door = Keep.door(function(id) the player with this UserId: Kick("You are playing on another server.") end)
---   door:open("Camlock", function(town) return Streets.new({ town = town }) end)     waits for what the town remembers, but no longer than five seconds
---   then, and not before: PlayerAdded, and everybody in Players:GetPlayers():     g.id = door:comes(player.UserId, who)     who = { name, color, hat, skin }
---   PlayerRemoving:     door:goes(player.UserId)
---   door.match:step() and right after it, before door.match.post is sent and emptied:     door:hears()
---   as long as door:busy(), even if nobody is watching any more: somebody may have pulled the plug, and their body is still there
---   a step ends in an error (server.luau, `safely`):     door:open again. The town stays, everybody has a seat with the same number, and nobody has anything twice
local Door = {}
Door.__index = Door
type Seat = { number: number, who: any, gone: number? } -- gone: since when has their line been dead?
type Hall = { keep: Keep, match: any, town: any, kept: number, seats: { [number]: Seat }, ids: { [number]: number } } -- by UserId, and by the number of the seat
export type Door = typeof(setmetatable({} :: Hall, Door))

function Keep.door(kick: (id: number) -> ()): Door
	local door: Door = setmetatable({ keep = nil :: any, match = nil :: any, town = nil :: any, kept = 0, seats = {}, ids = {} }, Door)
	door.keep = Keep.start({
		ready = function(id: number, save: any)
			local at = door.seats[id]
			if at then
				door.match:leave(at.number)
				door:sit(id, at, save)
			end
		end,
		lost = function(id: number)
			local at = door.seats[id]
			if at then
				door.match:leave(at.number)
				door.seats[id], door.ids[at.number] = nil, nil
				kick(id) -- whoever comes back in a moment has everything again
			end
		end,
		bare = function()
			local i = 0
			while door.match.seats[i] do
				local seat = door.match.seats[i]
				if door.keep:here(door.ids[seat.id]) == nil then
					door.keep.world.strip(seat.save)
				end
				i += 1
			end
		end,
		-- Whoever was gone before the server is shut down has pulled the plug, and pays as if nobody had made up their mind: all of them if it is shut down because nobody
		-- is left. Those whom the shutting down itself has sent away a moment ago do not.
		closing = function(reason: any)
			for _, at in door.seats do
				if reason == Enum.CloseReason.ServerEmpty or (at.gone and door.keep.world.clock() - at.gone > 2) then
					door.match:leave(at.number)
				end
			end
		end,
	})
	return door
end

function Door.open(self: Door, name: string, begin: (town: any) -> any)
	if self.town == nil then
		local Shared = game:GetService("ReplicatedStorage").Shared
		self.town = (require(Shared.word) :: any).fitTown(nil, (require(Shared.jobs) :: any).newWalls())
		self.keep:town(name, self.town, 5)
	end
	self.match = begin(self.town)
	self.kept = self.match.kept
	for id, at in self.seats do
		self:sit(id, at, self.keep:guest())
	end
	self.keep:back()
end

function Door.sit(self: Door, id: number, at: Seat, save: any)
	self.match:join({ id = at.number, save = save, face = id, who = at.who })
	if at.gone then
		self.match:goes(at.number) -- their life has been read, but they are not there any more
	end
end

--- Returns the number of their seat: `to` in what the streets have to say.
function Door.comes(self: Door, id: number, who: any): number
	self:sweep()
	local before = self.seats[id]
	if before then
		-- Their body is still here, and it is theirs again.
		before.gone, before.who, self.match:seat(before.number).who = nil, who, who
		self.match:comes(before.number)
		return before.number
	end
	local n = 1
	while self.match:seat(n) or self.ids[n] do
		n += 1
	end
	local at: Seat = { number = n, who = who, gone = nil }
	self.seats[id], self.ids[n] = at, id
	self:sit(id, at, self.keep:guest())
	self.keep:arrive(id)
	return n
end

function Door.goes(self: Door, id: number)
	local at = self.seats[id]
	if at then
		at.gone = at.gone or self.keep.world.clock()
		self.match:goes(at.number)
		self:sweep()
	end
end

function Door.busy(self: Door): boolean
	return next(self.seats) ~= nil
end

function Door.hears(self: Door)
	self.keep:hear(self.match.post, function(number)
		return self.ids[number]
	end)
	if self.match.kept ~= self.kept then
		self.kept = self.match.kept
		self.keep:remember()
	end
	self:sweep()
end

--- Whoever has no body in the streets any more has left.
function Door.sweep(self: Door)
	for id, at in self.seats do
		if self.match:seat(at.number) == nil then
			self.seats[id], self.ids[at.number] = nil, nil
			self.keep:leave(id)
		end
	end
end

return Keep
