--!strict
-- What the lamps of Camlock do for people. The town has its lamplight painted on (client/render/arenas/town-frame.js); whoever walks about in it would look
-- the same under a lamp and far from one. So a few lights without shadows hang in the street lamps nearest to the camera, and one hangs over the Cage while
-- there is a bout. They are weak on purpose, because the ground has its light already. The page does it in its shader: LIT in client/street/crowd.js.
--
--   local lamps = Lamps.new(model)
--   lamps:look(p)        every frame: where the camera is, in metres
--   lamps:flood(lit)     how bright the floodlights are, 0 to 1: `lit` in shared/scoreboard.js
--   lamps:update(dt)     every frame; writes nothing unless a light is just coming or going
local Shared = script.Parent.Parent.Shared
local JS = require(Shared.runtime)
local Town = require(Shared.town)
local Parts = require(script.Parent.parts)

local Lamps = {}
Lamps.__index = Lamps

-- Metres; power: Brightness of a PointLight. Brighter or darker: here and nowhere else.
local STREET = { high = 4.6, reach = 10, power = 0.9, color = "#ffb46a" }
local FLOOD = { high = 7, reach = 16.5, power = 1.6, color = "#fff1dc" }
local MOST = 6 -- so many street lamps shine at the same time
local OFTEN = 0.25 -- seconds after which it is looked at again which are the nearest
local STAY = 3 -- metres by which another one has to be nearer, or a light would hop to and fro
local FADE = 2.5 -- a second, so that nobody sees one come or go

--- On the safe streets every lamp burns; out on the road most are dim and these have been put out with a brick: TIRED in
--- client/render/arenas/town-high-street.js. test/lamps.test.js compares the two.
local DEAD = { [1] = true, [14] = true, [24] = true, [26] = true }
local DIM = 0.55

type Light = { part: BasePart, light: PointLight, lamp: number, now: number, to: number, power: number }

local function make(parent: Instance, like, name: string): Light
	local part = Parts.make("block", { 0.1, 0.1, 0.1 }, Parts.color(like.color), { clear = 1, shadow = false, name = name })
	part.Anchored, part.CanCollide, part.CanTouch, part.CanQuery = true, false, false, false
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Parts.color(like.color), math.min(60, like.reach * Parts.STUDS), 0
	light.Shadows = false
	light.Enabled = false
	light.Parent = part
	part.Parent = parent
	return { part = part, light = light, lamp = -1, now = 0, to = 0, power = like.power }
end

--- What lamp i is worth, 0 to 1.
function Lamps.worth(i: number): number
	local at = Town.LAMPS[i]
	return if Town.zoneAt(at[0], 0, at[1]) ~= "road" then 1 elseif DEAD[i] then 0 else DIM
end

function Lamps.new(parent: Instance)
	local good: { number } = {}
	for i = 0, JS.len(Town.LAMPS) - 1 do
		if Lamps.worth(i) > 0 then
			table.insert(good, i)
		end
	end
	local lights: { Light } = {}
	for _ = 1, MOST do
		table.insert(lights, make(parent, STREET, "lamplight"))
	end
	local cage = Town.CAGE
	local over = make(parent, FLOOD, "floodlight")
	over.part.CFrame = Parts.place((cage.x0 + cage.x1) / 2, FLOOD.high, (cage.z0 + cage.z1) / 2)
	return setmetatable({ lights = lights, over = over, good = good, late = 0, p = { 0, 0 } }, Lamps)
end

--- Which lamps are the nearest: whoever shines stays where it is, unless another one is a good deal nearer.
function Lamps._nearest(self): { [number]: boolean }
	local on: { [number]: boolean } = {}
	for _, l in self.lights do
		if l.to > 0 then
			on[l.lamp] = true
		end
	end
	local list = {}
	for _, i in self.good do
		local at = Town.LAMPS[i]
		local dx, dz = at[0] - self.p[1], at[1] - self.p[2]
		table.insert(list, { i, math.sqrt(dx * dx + dz * dz) - (if on[i] then STAY else 0) })
	end
	table.sort(list, function(a, b)
		return a[2] < b[2]
	end)
	local wanted: { [number]: boolean } = {}
	for n = 1, math.min(MOST, #list) do
		wanted[list[n][1]] = true
	end
	return wanted
end

function Lamps.look(self, p)
	self.p[1], self.p[2] = p[0], p[2]
end

function Lamps.flood(self, lit: number)
	self.over.to = lit
end

local function fade(l: Light, dt: number)
	if l.now == l.to then
		return
	end
	l.now = if l.now < l.to then math.min(l.to, l.now + dt * FADE) else math.max(l.to, l.now - dt * FADE)
	l.light.Brightness = l.power * l.now
	l.light.Enabled = l.now > 0
end

function Lamps.update(self, dt: number)
	self.late -= dt
	if self.late <= 0 then
		self.late = OFTEN
		local wanted = self:_nearest()
		for _, l in self.lights do
			if wanted[l.lamp] then
				wanted[l.lamp] = nil :: any -- somebody shines there already
				l.to = 1
			else
				l.to = 0
			end
		end
		for i in wanted do
			for _, l in self.lights do
				if l.to == 0 and l.now == 0 then
					local at = Town.LAMPS[i]
					l.lamp, l.to, l.power = i, 1, STREET.power * Lamps.worth(i)
					l.part.CFrame = Parts.place(at[0], STREET.high, at[1])
					break
				end
			end
		end
	end
	for _, l in self.lights do
		fade(l, dt)
	end
	fade(self.over, dt)
end

return Lamps
