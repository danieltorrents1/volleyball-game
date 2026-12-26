-- The part of mock.luau that has to do with what outlives a server: the data stores, messages between servers, who is thrown out, and the end of a server. stage.mjs
-- puts its text into it. What goes wrong with stores in a hundred ways is tried in keep-mock.luau; here it is only slow and strict, so that keep.luau and the
-- server of the streets run together as they will run on Roblox.
--
--   Mock.stores      what is stored: name of the store -> key -> value. OPTIONS.stores: what another server left behind
--   Mock.down = true no store answers any more but with an error, until it is false again. OPTIONS.down: from the very beginning, as in Studio with a place that
--                    has never been published
--   Mock.close()     the server is being shut down: everybody is put out, and what was bound to the end begins. Let time pass afterwards. With nobody left on it that
--                    is because it is empty, otherwise somebody has shut it down
Mock.stores = OPTIONS.stores or {}
Mock.down = OPTIONS.down or false
Mock.requests = 0
Mock.kicked = {} -- name of a player -> what they were told
local ending = {} -- what is bound to the end of the server
local topics = {} -- topic -> who listens

--- There and back takes its time, and nobody knows how long.
local function under()
	task.wait(0.03 + 0.2 * Mock.random())
	if Mock.down then
		error("502: API Services rejected request with error. HTTP 500 (Internal Server Error)", 0)
	end
end

local function keyed(key)
	if type(key) ~= "string" or key == "" or #key > 50 then
		error(`101: {tostring(key)} is no key for a data store`, 3)
	end
end

local function valueOf(self)
	local name = DATA[self].values.Name
	Mock.stores[name] = Mock.stores[name] or {}
	return Mock.stores[name]
end

--- As Roblox writes it down: plain, whole, and of one piece.
local function storable(v, where)
	if type(v) == "number" and (v ~= v or math.abs(v) == math.huge) then
		error(`104: {where} is no number that can be stored`, 0)
	elseif type(v) == "string" and not utf8.len(v) then
		error(`104: {where} is no text that can be stored`, 0)
	elseif type(v) == "table" then
		for k, x in v do
			storable(x, `{where}.{tostring(k)}`)
		end
	end
	return v
end

METHODS.GlobalDataStore = {
	GetAsync = function(self, key)
		keyed(key)
		Mock.requests += 1
		under()
		return copied(valueOf(self)[key], key)
	end,
	UpdateAsync = function(self, key, change)
		keyed(key)
		Mock.requests += 1
		under()
		local all = valueOf(self)
		local co = coroutine.create(change)
		local ok, new = coroutine.resume(co, copied(all[key], key))
		if coroutine.status(co) ~= "dead" then
			error("103: Cannot allow the callback function to yield", 0)
		elseif not ok then
			error(new, 0)
		elseif new ~= nil then
			all[key] = storable(copied(new, key), key)
		end
		under()
		return copied(all[key], key)
	end,
	RemoveAsync = function(self, key)
		keyed(key)
		Mock.requests += 1
		under()
		local all = valueOf(self)
		local old = all[key]
		all[key] = nil
		return old
	end,
}
METHODS.DataStoreService = {
	GetDataStore = function(self, name)
		check("GetDataStore", "name", "string", name)
		local store = make("DataStore", DATA[self].world, name)
		return store
	end,
	SetRateLimitForRequestType = function(_, kind, base, each)
		check("SetRateLimitForRequestType", "requestType", "DataStoreRequestType", kind)
		check("SetRateLimitForRequestType", "baseLimit", "int", base)
		check("SetRateLimitForRequestType", "perPlayerLimit", "int", each)
	end,
}
METHODS.MessagingService = {
	PublishAsync = function(_, topic, message)
		check("PublishAsync", "topic", "string", topic)
		task.wait(0.1)
		local copy = copied(message, topic)
		for _, listen in topics[topic] or {} do
			task.spawn(listen, { Data = copy, Sent = Mock.DateTime.now().UnixTimestamp })
		end
	end,
	SubscribeAsync = function(_, topic, listen)
		check("SubscribeAsync", "topic", "string", topic)
		task.wait(0.1)
		topics[topic] = topics[topic] or {}
		table.insert(topics[topic], listen)
	end,
}
METHODS.HttpService.GenerateGUID = function(_, braces)
	local guid = string.format("%08x-stand-in", math.floor(Mock.random() * 2 ^ 32))
	return if braces == false then guid else `\{{guid}\}`
end
METHODS.DataModel.BindToClose = function(_, f)
	table.insert(ending, f)
end
METHODS.Player = {
	Kick = function(self, message)
		local d = DATA[self]
		if d.world.side ~= "server" then
			error("only the server throws somebody else out", 2)
		end
		local name = d.values.Name
		Mock.kicked[name] = message or ""
		if worlds[name] then
			Mock.leave(worlds[name])
		end
	end,
}
--- An evening late in December. The clock of the stand-in begins at nought.
Mock.DateTime = {
	now = function()
		local t = 1766700000 + Mock.time
		return { UnixTimestamp = math.floor(t), UnixTimestampMillis = math.floor(t * 1000) }
	end,
}

function Mock.close()
	local reason = Enum.CloseReason.ServerEmpty
	for _, world in table.clone(worlds) do
		if world.side == "client" then
			reason = Enum.CloseReason.DeveloperShutdown
			Mock.leave(world)
		end
	end
	for _, f in ending do
		task.spawn(f, reason)
	end
end
