--!strict
-- What travels between the server and the players, in the shapes that remote events can carry.
--
--   Line.Input    player to server, may get lost: what they are doing, as packInput writes it
--   Line.Picture  server to player, may get lost: packets of at most MOST bytes, together one snapshot
--   Line.Say      both ways, never lost: "hello" and "again" from the player; { m = "welcome" | "room" | "ev", ... } from the server
--
-- The engine throws a packet of Picture away if it carries more than 1,000 bytes (docs: UnreliableRemoteEvent), so a snapshot is
-- cut into as many as it takes. Each of them is a snapshot of its own that holds some of the people and things. The two bytes at
-- its end say which one it is and how many there are; readSnapshot stops before them.
local Shared = script.Parent.Parent.Shared
local Protocol = require(Shared.protocol)

local Wire = {}

Wire.MOST = 900

type List = { [number]: any }

--- Every n-th of a list that starts at 0, from number `from` on.
local function share(list: List, from: number, n: number): List
	local t: List = {}
	local at = 0
	local i = from
	while list[i] ~= nil do
		t[at] = list[i]
		at += 1
		i += n
	end
	return t
end

--- The snapshot in as few packets as possible. more = what packSnapshot wants to know besides the simulation.
function Wire.pack(sim: any, more: any): { buffer }
	local whole = Protocol.packSnapshot(sim, more)
	local n = 1
	local packets = { whole }
	while true do
		local fits = true
		for _, p in packets do
			fits = fits and buffer.len(p) + 2 <= Wire.MOST
		end
		if fits or n > 24 then
			break
		end
		n += 1
		packets = {}
		for i = 0, n - 1 do
			local part = setmetatable({ fighters = share(sim.fighters, i, n), items = share(sim.items, i, n), shots = share(sim.shots, i, n) }, { __index = sim })
			local told = table.clone(more)
			told.birds = share(more.birds, i, n)
			table.insert(packets, Protocol.packSnapshot(part, told))
		end
	end
	return packets
end

--- One packet for one player: with what only they need to know, and its number.
function Wire.address(packet: buffer, own: any, i: number, n: number): buffer
	local told = Protocol.address(packet, own)
	local size = buffer.len(told)
	local b = buffer.create(size + 2)
	buffer.copy(b, 0, told, 0, size)
	buffer.writeu8(b, size, i)
	buffer.writeu8(b, size + 1, n)
	return b
end

type Open = { tick: number, left: number, parts: { [number]: any } }
type Joiner = { open: { Open }, add: (self: Joiner, b: buffer) -> any }

--- Puts the packets of a snapshot together again: add(packet) returns the snapshot as soon as it is complete. One of which a
--- packet got lost is never shown: half the people would vanish for a moment.
function Wire.joiner(): Joiner
	local open: { Open } = {}
	local function add(_: Joiner, b: buffer): any
		local size = buffer.len(b)
		if size < 27 then
			return nil
		end
		local i, n = buffer.readu8(b, size - 2), buffer.readu8(b, size - 1)
		local s = Protocol.readSnapshot(b)
		if n <= 1 then
			return s
		end
		local found: Open? = nil
		for _, o in open do
			if o.tick == s.tick then
				found = o
			end
		end
		local o = found or { tick = s.tick, left = n, parts = {} }
		if not found then
			table.insert(open, o)
			if #open > 4 then
				table.remove(open, 1)
			end
		end
		if o.parts[i] then
			return nil
		end
		o.parts[i] = s
		o.left -= 1
		if o.left > 0 then
			return nil
		end
		table.remove(open, table.find(open, o))
		local first = o.parts[0]
		for k = 1, n - 1 do
			for _, name in { "fighters", "items", "shots", "birds" } do
				local all, some = first[name], o.parts[k][name]
				local at = if all[0] == nil then 0 else #all + 1
				local from = 0
				while some[from] ~= nil do
					all[at] = some[from]
					at += 1
					from += 1
				end
			end
		end
		return first
	end
	return { open = open, add = add }
end

--- A table on its way out. Lists start at 0 in the translated modules, and remote events only know lists that start at 1.
function Wire.out(v: any): any
	if type(v) ~= "table" then
		return v
	end
	local t = {}
	if v[0] ~= nil then
		for i = 0, #v do
			t[i + 1] = Wire.out(v[i])
		end
		return t
	end
	for k, x in v do
		t[k] = Wire.out(x)
	end
	return t
end

--- And as the modules want it when it has arrived.
function Wire.back(v: any): any
	if type(v) ~= "table" then
		return v
	end
	local t = {}
	if v[1] ~= nil then
		for i, x in ipairs(v) do
			t[i - 1] = Wire.back(x)
		end
		return t
	end
	for k, x in v do
		t[k] = Wire.back(x)
	end
	return t
end

return Wire
