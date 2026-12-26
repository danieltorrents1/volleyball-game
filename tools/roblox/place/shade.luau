--!nonstrict
-- The soft dark spot on the ground under somebody. Whoever has none seems to float: the lamps of the town throw no shadows, and in the shade of a house nobody has
-- one either. Two flat round parts, the wider one paler, so that the edge is not that of a coin. In a frame nothing is written but where they are, and how dark
-- they are only when that changes: whoever jumps leaves theirs behind.
local Parts = require(script.Parent.parts)

local STUDS = Parts.STUDS
local AWAY = CFrame.new(0, 6000, 0) -- where everything waits that is not to be seen
local BLACK = Color3.fromRGB(5, 5, 8)
local DISCS = { { wide = 0.88, clear = 0.8 }, { wide = 0.54, clear = 0.66 } }
local OVER = 0.012 -- metres above the ground
local HIGH = 1.1 -- metres off the ground at which it has gone
local STEPS = 6 -- so many shades of it there are

local Shade = {}
Shade.__index = Shade

--- parent: where it goes, size: 1 for somebody who stands.
function Shade.new(parent, size: number?)
	local self = setmetatable({ discs = {}, here = false, dark = STEPS }, Shade)
	for i, d in DISCS do
		local wide = d.wide * (size or 1)
		local part, turn = Parts.make("rod", { wide, 0.008 + 0.002 * i, wide }, BLACK, { clear = d.clear, shadow = false, name = "shade" })
		part.CFrame = AWAY * turn
		part.Parent = parent
		self.discs[i] = { part = part, turn = turn, clear = d.clear }
	end
	return self
end

--- On the ground under a place of a body, all in metres. y: how high that is, stands: how high it is as long as they stand on the ground; x2, z2: where the other end
--- of them is, if they lie. ground: see Ground in Shared.maps.
function Shade:under(ground, x: number, y: number, z: number, stands: number, x2: number?, z2: number?)
	local hit = ground:floor(x, z, y + 0.1)
	local dark = if hit then math.round(STEPS * math.clamp(1 - (y - hit.y - stands) / HIGH, 0, 1)) else 0
	if dark == 0 then
		self:hide()
		return
	end
	self:put(x, hit.y, z, hit.n, x2, z2)
	if dark ~= self.dark then
		self.dark = dark
		for _, d in self.discs do
			d.part.Transparency = 1 - (1 - d.clear) * dark / STEPS
		end
	end
end

--- Where the ground is known already: x, y, z on it, n: which way it looks, a list from 0, or nil if that is up.
function Shade:put(x: number, y: number, z: number, n, x2: number?, z2: number?)
	self.here = true
	local lies = CFrame.new()
	if n and n[1] < 0.999 and n[1] > 0.5 then
		lies = CFrame.fromAxisAngle(Vector3.new(n[2], 0, -n[0]).Unit, math.acos(n[1]))
	end
	for i, d in self.discs do
		local dx, dz = 0, 0
		if x2 and z2 then
			-- Somebody who lies there is longer than wide: one of the two at either end.
			local k = if i == 1 then 0.2 else 0.95
			dx, dz = (x2 - x) * k, (z2 - z) * k
		end
		Parts.move(d.part, CFrame.new((x + dx) * STUDS, (y + OVER) * STUDS, (z + dz) * STUDS) * lies * d.turn)
	end
end

function Shade:hide()
	if self.here then
		self.here = false
		for _, d in self.discs do
			Parts.move(d.part, AWAY * d.turn)
		end
	end
end

--- Never in a frame in which it has been moved: see Parts.move.
function Shade:destroy()
	for _, d in self.discs do
		d.part:Destroy()
	end
end

return Shade
