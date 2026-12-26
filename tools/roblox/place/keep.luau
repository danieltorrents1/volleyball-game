--!strict
-- Keeps lives safe. All that somebody owns is one value under one key in Roblox's data store. The world (shared/streets.js) changes the save of
-- whoever is there as it likes; this file decides when it is written, in which order, and which server may do it.
--
-- What it promises, and where each promise is kept:
--   one life is on one server          fetch puts a lock into the life itself, and write does nothing once the lock is somebody else's
--   nobody is locked out for good      mayTake: a server that is alive is asked and lets go, a dead one is not waited for for long
--   no thing exists twice              moved: first the loser is written, then the winner. If the loser cannot be, the winner is put back: undo
--   nothing is booked twice            every writing has a number, every fight as well: write sees what had got through although it seemed to fail
--   never half a trade                 page copies everything about somebody in one go, and it is written as one value
--   what matters is written soon       hear knows what cannot wait; request tries again, later and later, until it is through
--   nobody pays when our server falls  open wipes what was going on: only the world itself, still running, punishes somebody for a pulled plug
--   a newer game's save is left alone  fetch: they walk about as a guest here, like everybody whose life cannot be read. A guest has and saves nothing
--   no record of the town gets lost    join: however often two memories meet, and in whatever order, the best of both is left
--
-- How the server script hooks it in is at the very end. test/keep.test.js plays it against stores that are slow, fail, lie and die.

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
	oldest: number?, -- version of a save that `fit` still understands; nil = only the newest
	ready: (id: number, save: any) -> (), -- this is theirs from now on: at the beginning, and again if their last minutes did not count
	lost: (id: number) -> (), -- their life is on another server now
}
--- Whatever is written under one key: a life, or a town.
type Slot = { store: any, key: string, ids: { number }?, busy: number?, request: number, failed: number, next: number }
--- What somebody was like at one moment. needs: pages of others that have to be through first; needed: somebody waits for this one.
type Page = { n: number, save: any, fights: { any }, needs: { Page }, needed: boolean, sent: boolean, done: boolean, void: boolean, last: boolean }
--- One visit of one person.
type Life = {
	store: any, key: string, ids: { number }?, busy: number?, request: number, failed: number, next: number,
	id: number, stay: string, -- the name of this visit; it exists only once
	wanted: boolean, over: boolean, -- are they here? is there nothing left to do for them?
	save: any, -- the very table that the world changes; nil = not read yet
	fights: { any }, n: number, pages: { Page }, stored: Page?, -- what is still to be written, oldest first, and the last page that is through
	wished: boolean, last: number, at: string, -- is there something that matters? when we last wrote, and in whose bando they are
	holder: string, since: number, heard: number, asked: number, free: boolean, -- which visit has it if not this one, and what we know of it
	asker: string?, -- the server that wants it from us
}
type Place = {
	store: any, key: string, ids: { number }?, busy: number?, request: number, failed: number, next: number,
	live: any, -- the world's own memory of the town, changed in place
	at: { [string]: number }, seen: { [string]: any }, -- since when things have been in the hands they are in
	heard: boolean, begun: boolean, wished: boolean, last: number, -- have we read it once? is the world running?
}
type State = { world: World, version: number, lives: { [number]: Life }, all: { Life }, count: number, closing: boolean, place: Place? }
export type Keep = typeof(setmetatable({} :: State, Keep))

function Keep.keyOf(id: number): string
	return string.format("User_%d", id)
end

--- Something as a store takes it. Lists start at 1 there and at 0 in our modules, and one odd number or half a letter would make it refuse everything.
local function plain(x: any): any
	local t = type(x)
	if t == "table" then
		local copy: any, i = {}, 0
		while x[i] ~= nil do
			copy[i + 1] = plain(x[i])
			i += 1
		end
		for k, v in x do
			if type(k) == "string" and i == 0 then
				copy[k] = plain(v)
			end
		end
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
	local self: Keep = setmetatable({ world = world, version = world.new().v, lives = {}, all = {}, count = 0, closing = false, place = nil :: Place? }, Keep)
	world.hear(function(msg)
		self:heard(msg)
	end)
	world.spawn(function()
		while true do
			world.wait(Keep.TIME.look)
			local fine, why = pcall(self.look, self)
			if not fine then
				world.warn("keep:", why) -- a mistake about one person must not keep all the others from being written
			end
		end
	end)
	return self
end

-- ---------------------------------------------------------------- what the server script says

--- Somebody has come in. They are a guest until `ready` is called for them. If they still have their body from before, nothing has changed.
function Keep.arrive(self: Keep, id: number)
	local before = self.lives[id]
	if self.closing or (before and before.wanted) then
		return
	end
	self.count += 1
	local t = self.world.clock()
	local life: Life = {
		store = self.world.lives, key = Keep.keyOf(id), ids = { id }, busy = nil, request = 0, failed = 0, next = 0,
		id = id, stay = `{self.world.name}-{self.count}`, wanted = true, over = false,
		save = nil, fights = {}, n = 0, pages = {}, stored = nil, wished = false, last = t, at = "",
		holder = "", since = t, heard = t, asked = 0, free = false, asker = nil,
	}
	self.lives[id] = life
	table.insert(self.all, life)
	self:look()
end

--- They are out of the world, and so is their body if it had to stay for a while.
function Keep.leave(self: Keep, id: number)
	local life = self.lives[id]
	if life == nil or not life.wanted then
		return
	end
	life.wanted, life.next = false, 0
	if life.save == nil then
		self:finish(life) -- if we have got the lock all the same, whoever wants it is told that nobody needs it here
	else
		self:page(life).last = true
	end
	self:look()
end

--- Something has happened that should not wait for three minutes.
function Keep.wish(self: Keep, id: number?)
	local life = self:here(id)
	if life then
		life.wished = true
		self:look()
	end
end

--- Ps or things have gone from one to the other, and both saves already say so. nil: a bot or a guest. what: { ps, things }, for the list of fights.
function Keep.moved(self: Keep, from: number?, to: number?, what: any)
	self.count += 1
	local no, at = `{string.sub(self.world.name, 1, 8)}-{self.count}`, math.floor(self.world.now())
	local function book(life: Life, won: boolean, need: Page?): Page
		table.insert(life.fights, { no = no, at = at, won = won, ps = what.ps, things = what.things })
		if #life.fights > Keep.FIGHTS then
			table.remove(life.fights, 1)
		end
		return self:page(life, need)
	end
	local loser, winner = self:here(from), self:here(to)
	local need = if loser then book(loser, false) else nil
	if winner then
		book(winner, true, need)
	end
	self:look()
end

--- Words of the world after which somebody is written soon. The rest waits for the next three minutes.
Keep.REASONS = {
	bought = true, sold = true, mended = true, trained = true, done = true, paid = true, slept = true, broke = true, beaten = true, gone = true, learned = true, joined = true, nomore = true,
}

--- Listens to what the world says in every step (`post` of shared/streets.js), before it is sent. who: from the number of a seat to a UserId, nil for a bot.
--- Of a fight that moves things both are told, one right after the other: that is how we know who had them from whom.
function Keep.hear(self: Keep, post: any, who: (seat: number) -> number?)
	local i = 0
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
			self:moved(other, id, { ps = msg.cash or msg.ps, things = things })
		elseif k == "over" or k == "freed" then
			self:moved(id, other, { ps = msg.lost or msg.ps, things = {} })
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
	for _, life in table.clone(self.all) do
		self:leave(life.id)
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

--- Everything about somebody at this moment, to be written after `need`. Several wishes become one page, but not if it has been sent off already, for it may have
--- got through whatever we were told; and not if somebody waits for it and it would have to begin to wait itself: that is how two could wait for each other for ever.
function Keep.page(self: Keep, life: Life, need: Page?): Page
	local page = life.pages[#life.pages]
	if page == nil or page.sent or (need and page.needed) then
		life.n += 1
		page = { n = life.n, save = nil, fights = {}, needs = {}, needed = false, sent = false, done = false, void = false, last = false } :: Page
		table.insert(life.pages, page)
	end
	page.save, page.fights = plain(life.save), table.clone(life.fights)
	if need then
		need.needed = true
		table.insert(page.needs, need)
	end
	life.wished = false
	return page
end

--- What somebody had from another one does not count after all, because the loser can never be written. They go back to their last page that is through, and whoever
--- has had something from them since does the same when their turn comes.
function Keep.undo(self: Keep, life: Life)
	for _, page in life.pages do
		page.void = true
	end
	local stored = life.stored :: Page
	life.pages, life.save, life.fights, life.wished = {}, self:open(stored.save), table.clone(stored.fights), false
	if life.wanted then
		self.world.spawn(self.world.ready, life.id, life.save)
	else
		self:page(life).last = true
	end
end

--- Goes through everybody and sends off what can go. All of it is decided in here, a few times a second and whenever something has happened.
function Keep.look(self: Keep)
	local t, T = self.world.clock(), Keep.TIME
	local function idle(slot: Slot, hurry: boolean): boolean
		return t >= slot.next and (slot.busy == nil or t - slot.busy >= (if hurry or self.closing then T.hurry else T.hang))
	end
	for _, life in table.clone(self.all) do
		if life.over or not idle(life, life.asker ~= nil) then
			continue
		elseif life.save == nil then
			self:fetch(life)
			continue
		elseif #life.pages == 0 and (t - life.last >= T.every or (life.wished and t - life.last >= T.gap)) then
			self:page(life)
		end
		local page = life.pages[1]
		local go = page ~= nil
		for _, need in if page then page.needs else {} do
			if need.void then
				self:undo(life)
				go = false
				break
			end
			go = go and need.done
		end
		if go then
			self:write(life, page)
		end
	end
	local place = self.place
	if place and idle(place, false) then
		local news = place.wished or place.failed > 0
		if (news and self.closing) or t - place.last >= (if news then T.town else T.news) then
			self:share(place)
		end
	end
end

-- ---------------------------------------------------------------- requests, and what may become of them

--- One request at a time for each key, in a thread of its own. change: what UpdateAsync does with the value, as often as it likes to; nil = leave it alone.
--- When an answer comes after another request has been sent it counts for nothing, and neither does its change. ids: whose value it is, for Roblox's own deleting.
function Keep.request(self: Keep, slot: Slot, change: (old: any) -> any, answered: () -> ())
	local world = self.world
	slot.request += 1
	slot.busy = world.clock()
	local this = slot.request
	world.spawn(function()
		local fine, why = pcall(function()
			slot.store:UpdateAsync(slot.key, function(old)
				return if slot.request == this then change(old) else nil, slot.ids
			end)
		end)
		if slot.request ~= this then
			return
		end
		slot.busy = nil
		if fine then
			slot.failed = 0
			answered()
		else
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
function Keep.open(self: Keep, save: any): any
	local mine = ours(save)
	mine.out = 0
	return self.world.fit(mine)
end

--- May we have a life with somebody else's lock on it?
function Keep.mayTake(self: Keep, life: Life, old: any): boolean
	local lock, t, T = old.lock, self.world.clock(), Keep.TIME
	if type(lock) ~= "table" or (lock.server == self.world.name and self:visit(old.by) == nil) then
		return true
	elseif life.holder ~= old.by then
		life.holder, life.since, life.heard, life.asked, life.free = old.by, t, t, 0, false
	end
	local patience = if self.world.now() - (tonumber(lock.seen) or 0) > T.old then T.stale else T.silent
	return life.free or t - life.heard > patience or t - life.since > T.hold
end

--- Tries to get somebody's life, and the lock with it.
function Keep.fetch(self: Keep, life: Life)
	local world = self.world
	local how, record, save = "", nil :: any, nil :: any
	self:request(life, function(old)
		how, record = "unreadable", old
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
			if old.by ~= life.stay and not self:mayTake(life, old) then
				how = "held"
				return nil
			end
		end
		local fine, answer = pcall(self.open, self, record.save)
		if not fine then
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
		if how == "ours" then
			life.save, life.n, life.fights, life.last = save, record.n, table.clone(record.fights), t
			life.stored = { n = record.n, save = record.save, fights = record.fights, needs = {}, needed = false, sent = true, done = true, void = false, last = false }
			world.spawn(world.ready, life.id, save)
		elseif how == "held" then
			world.spawn(world.tell, record.lock.server, { m = "want", id = life.id, by = record.by, from = world.name })
			life.asked += 1
			life.next = t + Keep.TIME.ask[math.min(life.asked, #Keep.TIME.ask)]
		else
			world.warn("keep: nothing that this version can read, so they stay a guest:", life.key)
			self:finish(life)
		end
	end)
end

--- Writes the oldest page. Whether we may is decided by what is in the store at that very moment.
function Keep.write(self: Keep, life: Life, page: Page)
	local world = self.world
	local through, lost = false, false
	life.last, page.sent = world.clock(), true
	self:request(life, function(old)
		through, lost = false, true
		if type(old) ~= "table" then
			return nil -- somebody has had it deleted, and it must not come back
		elseif old.by ~= life.stay then
			-- Another server has it. But the page may have got through before that, without our having been told.
			for _, visit in listOf(old.past) do
				through = through or (visit.by == life.stay and visit.n >= page.n)
			end
			return nil
		end
		through, lost = true, false
		if (tonumber(old.n) or 0) >= page.n then
			return nil -- it had got through, and only the answer had got lost
		end
		old.n, old.save, old.fights = page.n, page.save, page.fights
		old.lock = if page.last then nil else { server = world.name, since = listOf(old.lock).since or world.now(), seen = world.now() }
		return old
	end, function()
		if through then
			page.done, page.needs, life.stored = true, {}, page
			table.remove(life.pages, 1)
		end
		if lost then
			for _, p in life.pages do
				p.void = true
			end
			if life.wanted then
				world.spawn(world.lost, life.id)
			end
		end
		if lost or page.last then
			self:finish(life)
		end
	end)
end

function Keep.finish(self: Keep, life: Life)
	life.over = true
	life.request += 1 -- nothing that is still under way may do anything any more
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
				o.next = if o.save then 0 else o.next -- whatever is to be written is tried now: what they want may hang on somebody else's page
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
		store = self.world.towns, key = name, ids = nil, busy = nil, request = 0, failed = 0, next = 0,
		live = live, at = {}, seen = hands(plain(live)), heard = false, begun = false, wished = true, last = -math.huge,
	}
	self.place = place
	self:look()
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
		self:look()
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

--- The real thing. how: `ready` and `lost`, see World. In the server script, with `match` a Streets and `g.id` the number of a seat:
---   local town = Word.fitTown(nil, Jobs.newWalls())   keep:town("Camlock", town, 5)   match = Streets.new({ town = town })
---   PlayerAdded: match:join({ id = g.id, save = keep:guest(), face = UserId, who = g }) or, if the seat is still there, match:comes(g.id); then keep:arrive(UserId)
---   ready: match:leave(g.id), match:join with this save.   lost: player:Kick: whoever comes back in a moment has everything again
---   PlayerRemoving: match:goes(g.id); once match:seat(g.id) is nil: keep:leave(UserId)
---   after every match:step(): keep:hear(match.post, who); if match.kept has gone up: keep:remember()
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
		fitTown = function(v)
			local town = Word.fitTown(v, Jobs.newWalls())
			Jobs.countWalls(town.walls)
			return town
		end,
		ready = how.ready, lost = how.lost,
	})
	game:BindToClose(function()
		keep:close()
	end)
	return keep
end

return Keep
