--!strict
-- Deletes everything about one person who has asked for it. Roblox passes such wishes on by message, and they have to be met within thirty days.
-- In Studio, in the place itself, with "Enable Studio Access to API Services" on (Game Settings, Security), type into the command bar:
--
--   require(game.ServerScriptService.forget)(123456789, { "TheirName" })
--
-- That is their UserId, and the names they went by here: a jacket somebody has won off them still has their name in it. It says when it is done, and until then
-- Studio has to stay open; if it cannot, simply do the same again another time. Old copies of what goes here Roblox throws away by itself thirty days later.
--
-- The life itself Roblox deletes without us, once it has been told where it is. Do that once, before strangers play: Creator Dashboard, the game, Configurations,
-- Data stores manager, tab "RTBF Deletion", Create Template: type Standard Key, data store Lives, key pattern User_{UserId}, scope global. This file is needed all the same: what a town
-- remembers of somebody, and their face and name in the lives of others, no template finds. A life that is deleted while they play does not come back (keep.luau).

local Keep = require(script.Parent.keep) :: any

--- So many seconds a server that is still running, and still remembers them, is kept from putting them back.
local GONE = 2 * 86400

--- Takes somebody out of the life of somebody else. Returns whether they were in it.
local function clean(save: any, id: number, names: { string }): boolean
	local found = false
	local function without(list: any): any
		local rest = {}
		for _, face in if type(list) == "table" then list else {} do
			if face == id then
				found = true
			else
				table.insert(rest, face)
			end
		end
		return rest
	end
	if type(save.life) == "table" then
		save.life.met = without(save.life.met)
	end
	if type(save.crew) == "table" then
		save.crew.with = without(save.crew.with)
		if (tonumber(save.crew.key) or 0) // 1000 == id then
			save.crew, found = nil, true -- the crew was theirs, and nobody can join it any more
		end
	end
	for _, piece in if type(save.wardrobe) == "table" then save.wardrobe else {} do
		if table.find(names, piece.from) then
			piece.from, found = "", true
		end
	end
	return found
end

--- world: only for test/keep.test.js.
return function(id: number, names: { string }?, world: any?)
	assert(type(id) == "number" and id >= 1 and id % 1 == 0, "Whose? Give me the UserId, as a number.")
	local w = world
	if w == nil then
		local stores = game:GetService("DataStoreService")
		w = { lives = stores:GetDataStore(Keep.STORES.lives), towns = stores:GetDataStore(Keep.STORES.towns), wait = task.wait, now = os.time, print = print }
	end
	--- The stores fail now and then, so everything is tried a few times. If there are too many requests they simply come back later.
	local function try(store: any, what: string, ...): any
		for i = 1, 6 do
			local fine, answer = pcall(store[what], store, ...)
			if fine then
				return answer
			end
			w.print(`forget: {what} failed, once more: {answer}`)
			w.wait(2 ^ i)
		end
		error("forget: that did not work. Nothing is half done, so simply run it again later.", 0)
	end
	local function each(pages: any, f: (one: any) -> ())
		while true do
			for _, one in pages:GetCurrentPage() do
				f(one)
			end
			if pages.IsFinished then
				return
			end
			try(pages, "AdvanceToNextPageAsync")
		end
	end

	-- Their own life. If they are playing at this moment their server writes nothing any more.
	try(w.lives, "RemoveAsync", Keep.keyOf(id))

	-- What the towns remember.
	each(try(w.towns, "ListKeysAsync"), function(town)
		try(w.towns, "UpdateAsync", town.KeyName, function(old)
			if type(old) ~= "table" then
				return nil
			end
			local new = Keep.without(old, id)
			new.gone = table.clone(if type(old.gone) == "table" then old.gone else {})
			table.insert(new.gone, { id = id, till = w.now() + GONE })
			return new
		end)
	end)

	w.print(`forget: the life of {id} is gone, and so is what the towns knew of them. Now whoever has met them, some sixty lives a minute.`)

	-- Other people's lives, one after the other. What somebody has who is playing at this moment only their server knows, so those have to wait.
	local function played(record: any): boolean
		return type(record) == "table" and type(record.lock) == "table" and w.now() - (tonumber(record.lock.seen) or 0) < 600
	end
	local left: { string }, cleaned = {}, 0
	each(try(w.lives, "ListKeysAsync", "User_"), function(life)
		table.insert(left, life.KeyName)
	end)
	while #left > 0 do
		local later = {}
		for i, key in left do
			local record = try(w.lives, "GetAsync", key)
			local busy = played(record)
			if not busy and type(record) == "table" and type(record.save) == "table" and clean(record.save, id, names or {}) then
				try(w.lives, "UpdateAsync", key, function(old: any): (any, any)
					busy = played(old)
					if busy or type(old) ~= "table" then
						return nil, nil
					end
					clean(old.save, id, names or {})
					return old, { tonumber(string.match(key, "%d+")) :: number }
				end)
				cleaned += if busy then 0 else 1
			end
			if busy then
				table.insert(later, key)
			end
			if i % 100 == 0 then
				w.print(`forget: {i} of {#left} looked through`)
			end
		end
		left = later
		if #left > 0 then
			w.print(`forget: {#left} are being played at this moment. Those once more in five minutes.`)
			w.wait(300)
		end
	end
	w.print(`forget: done. {cleaned} other lives mentioned them.`)
end
