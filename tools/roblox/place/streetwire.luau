--!strict
-- What travels between the server of the open streets (camlock.luau) and its players, through the three remote events of wire.luau. The messages are those
-- of docs/STREETS.md and shared/room.js, word for word. This file makes them small on the one side and whole again on the other:
--
--   Line.Picture  one packet is one picture. Sixteen people in every one of 30 a second would be twice what we may send, so whoever matters most to a
--                 player is in each of them and the others take turns. On the player's side Street.eyes() makes whole pictures of that, for Timeline:add;
--                 those who take turns are shown a moment late, so that they walk as smoothly as everybody else.
--   Line.Say      down: what the page gets, with lists that start at 1. Of the room, the list of who is who, only those are sent of whom there is something
--                 new. Street.ears() puts it together again and gives back every message as the page knows it.
--                 up: { m = "hello", color, hat, skin }, { m = "look", color, hat, skin } and { m = "do", a, ... }, through Wire.out as well.
--   Line.Input    up, as in any fight.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Protocol = require(Shared.protocol)
local JS = require(Shared.runtime)
local Wire = require(script.Parent.wire)

local Street = {}

Street.EVERY = 2 -- steps between two pictures: 30 a second
Street.PICTURE = 900 -- bytes in one packet at the most: the engine throws away what is over 1,000
Street.LEAST = 500 -- and with so few it is still worth sending: four people, and one of the others
Street.PEOPLE = 8 -- in one picture. Each of them is 88 bytes, 2.6 kB a second, and 25 is all there is for everything (CLAUDE.md, "Budgets")
Street.ALWAYS = 4 -- so many of them are in every one: the player, and the three who matter most
local PELVIS = Constants.PART.PELVIS
local FLOORS = 9 -- metres of height between the street and what lies under it, as in shared/protocol.js

type List = { [number]: any }

-- ---------------------------------------------------------------- pictures, on the server

--- What one player has been shown lately: the number of their last picture, and in which one each body was the last time.
export type Viewer = { turn: number, shown: { [number]: number } }
type Seen = { f: any, far: number, last: number }

function Street.viewer(): Viewer
	return { turn = 0, shown = {} }
end

local function nearer(a: Seen, b: Seen): boolean
	if a.far ~= b.far then
		return a.far < b.far
	end
	return a.f.id < b.f.id
end

local function longest(a: Seen, b: Seen): boolean
	if a.last ~= b.last then
		return a.last < b.last
	end
	return nearer(a, b)
end

--- The next picture for one player, as one packet. me: their body, or nil. more: what packSnapshot wants to know, with `around` and `reach`. own: as for address.
--- At its end stands who is in sight if they are not all in it: a byte for each body, and how many. 0 = everybody there is.
function Street.picture(viewer: Viewer, sim: any, me: any, more: any, own: any, bytes: number?): buffer
	local limit = math.min(bytes or Street.PICTURE, Street.PICTURE)
	viewer.turn += 1
	local x, z, y = more.around[0], more.around[1], more.around[2]
	local list: { Seen } = {}
	local i = 0
	while sim.fighters[i] ~= nil do
		local f = sim.fighters[i]
		local p = f.parts[PELVIS]
		local far = math.sqrt((p.x - x) ^ 2 + (p.z - z) ^ 2)
		if far <= more.reach and math.abs(p.y - y) < FLOORS then
			if f == me then
				far = -1
			elseif f.dead > 2 then
				far += 60 -- whoever has been lying there for a while does not move any more
			elseif me and (f.target == me or me.target == f) then
				far /= 4 -- somebody who has an eye on you matters more than somebody who walks past
			end
			table.insert(list, { f = f, far = far, last = viewer.shown[f.id] or -1 })
		end
		i += 1
	end
	table.sort(list, nearer)

	local here = #list
	local ids = table.create(here, 0)
	for k, one in list do
		ids[k] = one.f.id % 256
	end
	local most = math.min(here, Street.PEOPLE)
	if limit < Street.PICTURE then
		most = math.clamp((limit - 27 - here - 1) // 88, 1, most) -- as many as fit, see shared/protocol.js
	end
	if here > most then
		-- The rest in the order in which they have waited.
		local rest = table.move(list, Street.ALWAYS + 1, here, 1, {})
		table.sort(rest, longest)
		for k = Street.ALWAYS + 1, most do
			list[k] = rest[k - Street.ALWAYS]
		end
	end

	local told: buffer
	local items, shots = sim.items, sim.shots
	while true do
		local some: List = {}
		for k = 1, most do
			some[k - 1] = list[k].f
		end
		told = Protocol.packSnapshot(setmetatable({ fighters = some, items = items, shots = shots }, { __index = sim }), more)
		if buffer.len(told) + here + 1 <= limit then
			break
		elseif most > 1 then
			most -= 1 -- somebody has lost so many limbs, or so much lies about, that one of the others has to wait for the next one
		elseif items[0] ~= nil or shots[0] ~= nil then
			items, shots = {}, {}
		else
			break
		end
	end
	for k = 1, most do
		viewer.shown[list[k].f.id] = viewer.turn
	end
	if viewer.turn % 128 == 0 then
		for id, turn in viewer.shown do
			if viewer.turn - turn > 128 then
				viewer.shown[id] = nil
			end
		end
	end

	told = Protocol.address(told, own)
	local size = buffer.len(told)
	local n = if most < here then here else 0
	local b = buffer.create(size + n + 1)
	buffer.copy(b, 0, told, 0, size)
	for k = 1, n do
		buffer.writeu8(b, size + k - 1, ids[k])
	end
	buffer.writeu8(b, size + n, n)
	return b
end

-- ---------------------------------------------------------------- pictures, for the player

--- Somebody in sight: how they were and when, the last time at the end; how many steps ago they are shown now, and how many it should be.
type One = { at: { number }, was: { any }, late: number, want: number }
export type Eyes = { add: (self: Eyes, b: buffer) -> any }

local LEAP = 3 -- metres: whoever is so much further on has gone through a door, see LEAPS in client/net/timeline.js
local AHEAD = 4 -- steps for which we guess how somebody goes on if the next picture with them is late

local function mixed(a: List, b: List, k: number, n: number): List
	local t: List = {}
	for i = 0, n - 1 do
		t[i] = a[i] + (b[i] - a[i]) * k
	end
	return t
end

--- The same for turns: four numbers each, the short way round, and as long as they have to be.
local function turned(a: List, b: List, k: number, n: number): List
	local t: List = {}
	for i = 0, n - 1, 4 do
		local bx, by, bz, bw = b[i], b[i + 1], b[i + 2], b[i + 3]
		local ax, ay, az, aw = a[i], a[i + 1], a[i + 2], a[i + 3]
		if ax * bx + ay * by + az * bz + aw * bw < 0 then
			bx, by, bz, bw = -bx, -by, -bz, -bw
		end
		local x, y, z, w = ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k, aw + (bw - aw) * k
		local l = math.sqrt(x * x + y * y + z * z + w * w)
		if l < 1e-6 then
			x, y, z, w, l = ax, ay, az, aw, 1
		end
		t[i], t[i + 1], t[i + 2], t[i + 3] = x / l, y / l, z / l, w / l
	end
	return t
end

--- Somebody between two moments. Only what moves is worked out, the same as the page does it; everything else is as it was at the earlier one.
local function between(a: any, b: any, k: number): any
	if k <= 0 or k == 1 then
		return if k == 1 then b else a
	end
	local dx, dy, dz = b.root[0] - a.root[0], b.root[1] - a.root[1], b.root[2] - a.root[2]
	if dx * dx + dy * dy + dz * dz > LEAP * LEAP or a.off ~= b.off then
		return if k < 1 then a else b
	end
	local f = table.clone(a)
	f.root = mixed(a.root, b.root, k, 3)
	f.rot = turned(a.rot, b.rot, k, Constants.PART_COUNT * 4)
	f.wq = turned(a.wq, b.wq, k, 4)
	f.yaw = a.yaw + ((b.yaw - a.yaw + math.pi) % (2 * math.pi) - math.pi) * k
	f.slide = a.slide + (b.slide - a.slide) * k
	if a.cut and b.cut then
		f.cut = mixed(a.cut, b.cut, k, Constants.PART_COUNT * 3)
	end
	return f
end

local function shown(one: One, tick: number): any
	local at, was = one.at, one.was
	if one.late == 0 and at[#at] == tick then
		return was[#at]
	end
	local t = tick - one.late
	while #at > 2 and at[2] <= t do
		table.remove(at, 1)
		table.remove(was, 1)
	end
	if #at == 1 then
		return was[1]
	end
	local span = at[2] - at[1]
	return between(was[1], was[2], math.min((t - at[1]) / span, 1 + AHEAD / span))
end

--- Packets go in, whole pictures come out, one for each: everybody in sight is in every one of them, as Timeline:add wants it.
function Street.eyes(): Eyes
	local people: { [number]: One } = {}
	local newest, round = -1, -1
	local function add(_: Eyes, b: buffer): any
		local size = buffer.len(b)
		if size < 28 then
			return nil
		end
		local s = Protocol.readSnapshot(b)
		if s.round ~= round then
			people, round, newest = {}, s.round, -1 -- the streets have been opened anew
		end
		if s.tick <= newest and newest - s.tick < 600 then
			return nil -- overtaken on the way
		end
		newest = s.tick
		local n = buffer.readu8(b, size - 1)
		local here: { [number]: boolean } = {}
		for i = 2, n + 1 do
			here[buffer.readu8(b, size - i)] = true
		end
		-- So many pictures until everybody has had their turn. With a lot to tell there are fewer people in each.
		local late = math.ceil((n - Street.ALWAYS) / math.max(1, JS.len(s.fighters) - Street.ALWAYS)) * Street.EVERY
		local i = 0
		while s.fighters[i] ~= nil do
			local f = s.fighters[i]
			local one: One = people[f.id] or { at = {}, was = {}, late = 0, want = 0 }
			people[f.id] = one
			table.insert(one.at, s.tick)
			table.insert(one.was, f)
			one.want = if n == 0 or i < Street.ALWAYS then 0 else late
			i += 1
		end
		local ids = {}
		for id, one in people do
			local last = one.at[#one.at]
			if last == s.tick or (here[id % 256] and s.tick - last < 60) then
				one.late += math.clamp(one.want - one.late, -0.5, 0.5)
				table.insert(ids, id)
			else
				people[id] = nil
			end
		end
		table.sort(ids)
		local all: List = {}
		for k, id in ids do
			all[k - 1] = shown(people[id], s.tick)
		end
		s.fighters = all
		return s
	end
	return { add = add }
end

-- ---------------------------------------------------------------- the room: who is who

local function alike(a: any, b: any): boolean
	if type(a) ~= "table" or type(b) ~= "table" then
		return a == b
	end
	for k, v in a do
		if not alike(v, b[k]) then
			return false
		end
	end
	for k in b do
		if a[k] == nil then
			return false
		end
	end
	return true
end

--- What a message weighs on its way, about: in doubt a little more than in truth.
function Street.weight(v: any): number
	local t = type(v)
	if t == "table" then
		local n = 2
		for k, x in v do
			n += Street.weight(x) + (if type(k) == "string" then #k + 2 else 0)
		end
		return n
	end
	return if t == "number" then 9 elseif t == "string" then #v + 2 else 1
end

--- On the server. said: what everybody knows, by id, and brought up to date in here. list: everybody, as they are now. Gives those of whom there is something
--- new, and the ids of those who have left; nothing at all if there is no news.
function Street.news(said: { [number]: any }, list: { any }): ({ any }?, { number }?)
	local new, gone, here = {}, {}, {}
	for _, p in list do
		here[p.id] = true
		if not alike(said[p.id], p) then
			said[p.id] = p
			table.insert(new, p)
		end
	end
	for id in said do
		if not here[id] then
			said[id] = nil
			table.insert(gone, id)
		end
	end
	if #new == 0 and #gone == 0 then
		return nil, nil
	end
	return new, gone
end

export type Ears = { hear: (self: Ears, msg: any) -> any }

--- For the player: every message as the page gets it, with lists that start at 0 and, if it is about the room, with everybody in it.
function Street.ears(): Ears
	local room: any = nil
	local function hear(_: Ears, msg: any): any
		local m = Wire.back(msg)
		if m.m ~= "room" then
			return m
		end
		if m.gone ~= nil and room ~= nil then
			local new, gone = {}, {}
			for _, p in msg.players do
				new[p.id] = Wire.back(p)
			end
			for _, id in msg.gone do
				gone[id] = true
			end
			local players: List, n = {}, 0
			local i = 0
			while room.players[i] ~= nil do
				local p = room.players[i]
				if new[p.id] or not gone[p.id] then
					players[n] = new[p.id] or p
					new[p.id] = nil
					n += 1
				end
				i += 1
			end
			for _, p in msg.players do
				if new[p.id] then
					players[n] = new[p.id]
					n += 1
				end
			end
			m = table.clone(room)
			m.players = players
		end
		m.gone = nil
		room = m
		return m
	end
	return { hear = hear }
end

-- ---------------------------------------------------------------- what somebody wants, on the server

--- Everything that can stand in a wish (docs/STREETS.md, "Messages"), and of which kind it is.
local FIELDS: { [string]: string } = {
	a = "string", place = "string", what = "string", key = "string",
	thing = "number", n = "number", weapon = "number", wear = "number", color = "number", id = "number", i = "number", kind = "number", who = "number",
	yes = "boolean", on = "boolean",
	name = "list", kit = "list", outfit = "list",
}
local LONGEST = 40 -- letters, and more than there are in any list

local function whole(v: any): boolean
	return type(v) == "number" and v == math.floor(v) and math.abs(v) <= 1e9 -- neither something that is no number nor one without an end gets through
end

--- A wish as the rules read it, or nil if it is none. Nothing a player sends is handed on as it came: only what we know, of the right kind, whole numbers, short
--- words. What is left can still be a lie, and that is for the rules to find out.
function Street.wish(word: any): any
	local msg: any = {}
	for k, kind in FIELDS do
		local v = word[k]
		if v ~= nil then
			if kind == "list" then
				if type(v) ~= "table" or #v > LONGEST then
					return nil
				end
				local list: List = {}
				for i = 1, #v do
					if not whole(v[i]) then
						return nil
					end
					list[i - 1] = v[i]
				end
				msg[k] = list
			elseif type(v) ~= kind or (kind == "number" and not whole(v)) or (kind == "string" and #v > LONGEST) then
				return nil
			else
				msg[k] = v
			end
		end
	end
	return if msg.a ~= nil then msg else nil
end

return Street
