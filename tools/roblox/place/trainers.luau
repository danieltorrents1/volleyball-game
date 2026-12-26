--!nonstrict
-- How clean somebody's trainers are, as anybody can see from across the street: 0 filthy, 1 scuffed, 2 clean, 3 spotless, 4 with gold tips on the laces, 5 with
-- gold soles as well (`clean` in shared/word.js; in the page: client/render/shoes.js). All shoes have the same outline (tools/people/street/limbs.mjs), so a few
-- small parts round the foot do it: a rim round the sole, a splash over toe and heel, the ends of the laces. Nobody needs a mesh or a picture of their own for
-- that, and whoever has theirs just clean, as nearly everybody has, costs nothing.
local Parts = require(script.Parent.parts)

local AWAY = CFrame.new(0, 6000, 0) -- where everything waits that is not to be seen
local MUD, CLAY = Color3.fromRGB(92, 74, 52), Color3.fromRGB(101, 82, 58) -- wet, and dry already
local DUST = Color3.fromRGB(138, 130, 118)
local GOLD = Color3.fromRGB(236, 172, 52)

-- Everything as the bone of the foot sees it, in metres: the ground is 7 cm below it, the toes point along +z. { kind, middle, size, colour, more }.
local function sole(color: Color3, high: number, more)
	local y = -0.068 + high / 2
	return {
		{ "rod", { 0, y, 0.137 }, { 0.144, high, 0.144 }, color, more },
		{ "rod", { 0, y, -0.037 }, { 0.126, high, 0.126 }, color, more },
		{ "block", { 0, y, 0.0845 }, { 0.144, high, 0.105 }, color, more },
		{ "block", { 0, y, -0.002 }, { 0.133, high, 0.07 }, color, more },
	}
end
local function join(...): { any }
	local all = {}
	for _, list in { ... } do
		table.move(list, 1, #list, #all + 1, all)
	end
	return all
end
local gilt = { material = Enum.Material.Metal, shine = 0.15 }
local TIPS = { { "ball", { -0.036, 0.038, 0.08 }, { 0.02, 0.02, 0.02 }, GOLD, gilt }, { "ball", { 0.036, 0.038, 0.08 }, { 0.02, 0.02, 0.02 }, GOLD, gilt } }
local STATES = {
	[0] = join(sole(MUD, 0.036), {
		{ "ball", { 0, -0.044, 0.13 }, { 0.148, 0.094, 0.166 }, MUD },
		{ "ball", { 0.024, -0.018, 0.138 }, { 0.078, 0.076, 0.116 }, CLAY },
		{ "ball", { 0, -0.048, -0.032 }, { 0.13, 0.1, 0.142 }, MUD },
	}),
	[1] = join(sole(DUST, 0.022), {
		{ "ball", { 0, -0.05, 0.132 }, { 0.144, 0.066, 0.158 }, DUST },
	}),
	[4] = TIPS,
	[5] = join(sole(GOLD, 0.024, gilt), TIPS),
}

local Trainers = {}
Trainers.__index = Trainers

--- Whether there is anything to show at all.
function Trainers.shows(clean: number?): boolean
	return clean ~= nil and STATES[clean] ~= nil
end

function Trainers.new(parent, clean: number)
	local self = setmetatable({ clean = clean, feet = { {}, {} }, here = false }, Trainers)
	for _, foot in self.feet do
		for i, p in STATES[clean] do
			local more = table.clone(p[5] or {})
			more.shadow, more.name = false, "trainers"
			local part, turn = Parts.make(p[1], p[3], p[4], more)
			part.CFrame = AWAY
			part.Parent = parent
			foot[i] = { part = part, at = Parts.place(p[2][1], p[2][2], p[2][3]) * turn }
		end
	end
	return self
end

--- right, left: where the bones of their feet are, in studs.
function Trainers:on(right: CFrame, left: CFrame)
	self.here = true
	for i, foot in self.feet do
		local at = if i == 1 then right else left
		for _, p in foot do
			Parts.move(p.part, at * p.at)
		end
	end
end

function Trainers:hide()
	if self.here then
		self.here = false
		self:on(AWAY, AWAY)
		self.here = false
	end
end

--- Never in a frame in which they have been moved: see Parts.move.
function Trainers:destroy()
	for _, foot in self.feet do
		for _, p in foot do
			p.part:Destroy()
		end
	end
end

return Trainers
