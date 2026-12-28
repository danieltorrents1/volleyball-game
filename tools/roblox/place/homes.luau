--!nonstrict
-- What people have made of their homes. In Boarded Row eight fronts show how far each house has come; under the street there is one room, with what its
-- owner has bought, their own things on the rack and their own clothes on the rail. The pieces were drawn by the page and packed one by one
-- (`pieces` in client/render/arenas/town.js, tools/roblox/town.mjs); here one only chooses, each player for themselves.
--
--   local homes = Homes.new(parent, pieces)       pieces: the first of them, with the fronts as nobody has touched them; the others follow, see scenery.luau
--   homes:tell({ houses = ..., room = ... })      see `changes` in client/street/outing.js; what is nil has not changed
--   homes:look(p)                                 every frame: where the camera is, in metres; the room goes to whoever is under the street
local Shared = script.Parent.Parent.Shared
local Bando = require(Shared.bando)
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local Town = require(Shared.town)
local Trade = require(Shared.trade)
local Wear = require(Shared.wear)
local Weapons = require(Shared.weapons)
local Armoury = require(script.Parent.armoury)
local Parts = require(script.Parent.parts)
local Scenery = require(script.Parent.scenery)

local Homes = {}
Homes.__index = Homes

local STUDS = Parts.STUDS
local ROOMS, ROOM = Town.ROOMS, Town.ROOM
local WOOD = Parts.color("#d8b070")
--- The wall of the rack: x to the right along it, z out into the room.
local WALL = CFrame.new(-ROOM.half[0] * STUDS, 0, 0) * CFrame.Angles(0, math.pi / 2, 0)
local LEGS, HEAD = 3, 0 -- numbers of SLOTS in shared/gear.js

local PLACES = nil -- how many things fit on the rack, per level of the shelves
for _, h in JS.each(Trade.HOUSE) do
	if h.key == "shelves" then
		PLACES = h.does
	end
end

local function folder(name: string, parent: Instance): Folder
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent
	return f
end

local function metres(x: number, y: number, z: number): Vector3
	return Vector3.new(x * STUDS, y * STUDS, z * STUDS)
end

function Homes.new(parent: Instance, pieces: Instance)
	local self = setmetatable({
		pieces = pieces, rest = nil, fronts = {}, stages = {}, here = 0, middle = metres(ROOMS[0][0], ROOMS[0][1], ROOMS[0][2]),
		houses = nil, told = { house = {}, stash = {}, wardrobe = {}, color = 0 }, -- what has been said, for when the rest of the pieces is here
		sets = {}, -- what stands in the room: name -> { folder, parts = { { part, at } }, arms = { { group, at } } }
	}, Homes)
	self.row = folder("Fronts", parent)
	self.room = folder("Room", parent)
	for i = 0, JS.len(Town.BANDOS) - 1 do
		self:_front(i, 0)
	end
	return self
end

function Homes:_piece(name: string): Instance?
	return self.pieces:FindFirstChild(name) or self.rest and self.rest:FindFirstChild(name)
end

--- A piece is put out as it was drawn, or at `to`, `k` times as large and dyed.
function Homes:_put(set, name: string, to: CFrame?, k: number?, dye: Color3?): boolean
	local from = self:_piece(name)
	if from == nil then
		return false
	end
	for _, piece in from:GetChildren() do
		local part = piece:Clone()
		local at = part.CFrame
		if k then
			part.Size *= k
			at = CFrame.new(at.Position * k) * at.Rotation
		end
		if to then
			at = to * at
		end
		if dye then
			part.Color = dye
		end
		part.CFrame = at + set.middle
		part.Parent = set.folder
		table.insert(set.parts, { part = part, at = at })
	end
	return true
end

-- ---------------------------------------------------------------- the fronts

function Homes:_front(i: number, stage: number)
	if self.stages[i] == stage then
		return
	end
	self.stages[i] = stage
	local old = self.fronts[i]
	local set = { folder = folder(`front {i}`, self.row), parts = {}, middle = Vector3.zero }
	self:_put(set, `front-{i}-{stage}`)
	self.fronts[i] = set
	if old then
		old.folder:Destroy()
	end
end

-- ---------------------------------------------------------------- the room

--- One set of things in the room, or none any more if `draw` is nil. key: as long as it stays the same nothing is touched.
function Homes:_set(name: string, key: string, draw: ((any) -> ())?)
	local old = self.sets[name]
	if old and old.key == key then
		return
	end
	self.sets[name] = nil
	if draw then
		local set = { key = key, folder = folder(name, self.room), parts = {}, arms = {}, middle = self.middle }
		draw(set)
		self.sets[name] = set
	end
	if old then
		old.folder:Destroy()
	end
end

--- room: as in `roomOf` in client/street/outing.js. `house` is empty in the room of somebody else.
function Homes:_furnish(room)
	local house = {}
	local comfort = 0
	for i, h in JS.each(Trade.HOUSE) do
		house[h.key] = room.house[i] or 0
		comfort += house[h.key]
	end
	for name, k in house do
		self:_set(name, tostring(k), function(set)
			self:_put(set, `room-{name}-{k}`)
		end)
	end
	local finish = Bando.finishOf(comfort)
	self:_set("shell", tostring(finish), function(set)
		self:_put(set, `room-shell-{finish}`)
	end)
	self:_set("odds", tostring(comfort), function(set)
		for k = 0, comfort do
			self:_put(set, `room-odds-{k}`)
		end
	end)
	self.stash, self.shelves = room.stash, house.shelves
	self:_rack()
	self:_rail(room, comfort)
end

--- A rod between two places on the wall of the rack, in metres.
local function rod(set, thick: number, a: Vector3, b: Vector3)
	local long = (b - a).Magnitude
	local part, turn = Parts.make("rod", { thick, long, thick }, WOOD, { material = Enum.Material.Wood, shadow = false })
	local way = CFrame.new((a + b) / 2 * STUDS)
	if math.abs(b.X - a.X) > long / 2 then
		way *= CFrame.Angles(0, 0, math.pi / 2)
	end
	local at = WALL * way * turn
	part.CFrame = at + set.middle
	part.Parent = set.folder
	table.insert(set.parts, { part = part, at = at })
end

--- What everything of armour stands on that does not stand by itself.
local function stand(set, t, high: number, wide: number)
	local top = t.y + high * 0.6
	rod(set, 0.04, Vector3.new(t.x, Bando.SHELF, t.z), Vector3.new(t.x, top, t.z))
	rod(set, 0.19, Vector3.new(t.x, Bando.SHELF, t.z), Vector3.new(t.x, Bando.SHELF + 0.02, t.z))
	if t.slot ~= HEAD then
		rod(set, 0.04, Vector3.new(t.x - wide * 0.7, t.y + high * 0.55, t.z), Vector3.new(t.x + wide * 0.7, t.y + high * 0.55, t.z))
	end
end

--- Weapons and armour, each as it hangs in the page.
function Homes:_rack()
	self.real = Armoury.ready()
	local list = JS.list()
	for i, key in JS.each(self.stash) do
		local f = if i < PLACES[self.shelves] then self:_piece(`gear-{key}`) else nil
		if f then
			local half = f:GetAttribute("half")
			JS.push(list, { key = key, slot = f:GetAttribute("slot"), half = JS.list(half.X, half.Y, half.Z) })
		end
	end
	local names = {}
	for _, t in JS.each(list) do
		table.insert(names, t.key)
	end
	self:_set("rack", `{self.shelves} {table.concat(names, " ")} {self.real}`, function(set)
		local hung = Bando.hung(self.shelves, list, 0)
		for _, some in { hung.up, hung.down, hung.long } do
			for _, t in JS.each(some) do
				local f = self:_piece(`gear-{t.key}`)
				local to = WALL * CFrame.new(metres(t.x, t.y, t.z)) * CFrame.Angles(0, 0, t.lean) * CFrame.new(f:GetAttribute("grip") * t.k * STUDS) * f:GetAttribute("turn")
				if t.slot >= 0 then
					self:_put(set, f.Name, to, t.k)
					if t.slot ~= LEGS then
						stand(set, t, t.whole[1] * t.k, t.whole[0] * t.k)
					end
				else
					local id = 0
					for i, w in JS.each(Weapons.WEAPON_LIST) do
						id = if w.key == t.key then i else id
					end
					local group = Armoury.new(id, set.folder)
					for i, part in group.parts do
						part.Size *= t.k
						group.at[i] = CFrame.new(group.at[i].Position * t.k) * group.at[i].Rotation
					end
					Parts.carry(group, to + set.middle)
					table.insert(set.arms, { group = group, at = to })
				end
			end
		end
	end)
end

function Homes:_rail(room, comfort: number)
	local clothes = room.wardrobe
	if JS.len(clothes) == 0 and comfort < 3 then
		return self:_set("rail", "", nil)
	end
	local names = { tostring(room.color) }
	for _, o in JS.each(clothes) do
		table.insert(names, `{o.id}/{o.color}`)
	end
	self:_set("rail", table.concat(names, " "), function(set)
		self:_put(set, "room-rail")
		for _, t in JS.each(Bando.railOf(clothes)) do
			local cloth = Wear.CLOTH[t.color]
			local dye = Parts.color(if cloth then cloth.hex else Constants.COLORS[room.color % JS.len(Constants.COLORS)].hex)
			local to = CFrame.new(metres(t.x, t.y, t.z))
			self:_put(set, `hang-{t.what}`, to, nil, if t.how == "free" then nil else dye)
			self:_put(set, `hang-{t.what}-own`, to)
		end
	end)
end

-- ---------------------------------------------------------------- all of it

function Homes:tell(state)
	self.houses, self.told = state.houses or self.houses, state.room or self.told
	if self.rest == nil then
		return
	end
	if state.houses then
		for i, stage in JS.each(state.houses) do
			self:_front(i, stage)
		end
	end
	if state.room then
		self:_furnish(state.room)
	end
end

--- All sixteen rooms are alike and nobody ever sees two of them, so there is only one.
function Homes:look(p)
	if self.rest == nil then
		self.rest = Scenery.rest()
		if self.rest then
			Scenery.wears(self.rest)
			self:tell({ houses = self.houses, room = self.told })
		end
	end
	if self.rest == nil or p[1] > ROOM.y + 9 then
		return
	end
	local best, near = 0, math.huge
	for i, r in JS.each(ROOMS) do
		local off = math.abs(r[0] - p[0]) + math.abs(r[2] - p[2])
		if off < near then
			best, near = i, off
		end
	end
	if best ~= self.here then
		self.here = best
		self.middle = metres(ROOMS[best][0], ROOMS[best][1], ROOMS[best][2])
		for _, set in self.sets do
			set.middle = self.middle
			for _, r in set.parts do
				Parts.move(r.part, r.at + self.middle)
			end
			for _, a in set.arms do
				Parts.carry(a.group, a.at + self.middle)
			end
		end
	end
	if self.real ~= Armoury.ready() then
		self:_rack() -- the real weapons have come meanwhile
	end
end

return Homes
