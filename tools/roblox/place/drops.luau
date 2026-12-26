--!nonstrict
-- What flies when a blow lands: blood that falls and stays on the ground, sparks where steel meets steel. A fixed number of small
-- parts that are used again and again, moved by a sum of their own; nothing here has any say in the fight.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local Parts = require(script.Parent.parts)

local Drops = {}
Drops.__index = Drops

local STUDS = Parts.STUDS
local hex = Parts.color
local MOST = { blood = 54, spark = 14 }
local STAYS = 26 -- seconds that blood stays on the ground
local FALL = 14
local LONG = 2.6 -- how much longer than wide a drop is in the air
local AWAY = CFrame.new(0, -500, 0)
local RED, DARK, HOT = hex("#8c1218"), hex("#5e0c11"), hex("#ffd873")

--- gore: "off" = no blood at all, "mild", "real" = more of it.
function Drops.new(parent, gore: string)
	local model = Instance.new("Model")
	model.Name = "Drops"
	model.Parent = parent
	local self = setmetatable({ model = model, gore = gore, pools = { blood = {}, spark = {} }, turn = { blood = 0, spark = 0 }, count = 0, drip = 0 }, Drops)
	for kind, most in MOST do
		for i = 1, if kind == "blood" and gore == "off" then 0 else most do
			-- As small as can still be seen from across the yard; what flies is drawn out along its way.
			local size = if kind == "blood" then 0.01 + (i % 4) * 0.003 else 0.02
			local part = Parts.make("ball", { size, size * 1.02, if kind == "blood" then size * LONG else size }, if kind == "blood" then RED else HOT, { shadow = false, name = kind, material = if kind == "spark" then Enum.Material.Neon else nil })
			part.CFrame = AWAY
			part.Parent = model
			self.pools[kind][i] = { part = part, size = size, busy = false, lies = false, left = 0, x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, floor = 0 }
		end
	end
	return self
end

--- Numbers that look like chance but are the same for everybody and every time.
function Drops:_next(): number
	self.count += 1
	local s = math.sin(self.count * 12.9898) * 43758.5453
	return s - math.floor(s)
end

--- n drops of a kind from p (metres, list from 0), most of them along d.
function Drops:burst(kind: string, p, d, n: number, speed: number, floor: number)
	local pool = self.pools[kind]
	if #pool == 0 then
		return
	end
	for _ = 1, n do
		self.turn[kind] = self.turn[kind] % #pool + 1
		local o = pool[self.turn[kind]]
		if o.lies then
			o.lies = false
			o.part.Size = Vector3.new(o.size, o.size * 1.02, o.size * LONG) * STUDS
			o.part.Color = RED
		end
		local a, up, k = self:_next() * math.pi * 2, self:_next(), (0.35 + self:_next() * 0.65) * speed
		o.busy = true
		o.x, o.y, o.z = p[0], p[1], p[2]
		o.vx = ((if d then d[0] else 0) + math.cos(a) * 0.45) * k
		o.vy = ((if d then d[1] else 0) * 0.5 + 0.25 + up * 0.55) * k
		o.vz = ((if d then d[2] else 0) + math.sin(a) * 0.45) * k
		o.floor = floor
		o.left = if kind == "spark" then 0.16 + self:_next() * 0.16 else 4
	end
end

local function floorOf(view, id): number
	for _, f in JS.each(view.fighters) do
		if f.id == id then
			-- Hips to ground when somebody stands; whoever lies is on it already.
			return if f.down or not f.alive then math.max(0, math.floor(f.pos[7] + 0.1)) else math.round((f.pos[7] - 0.97) * 50) / 50
		end
	end
	return 0
end

function Drops:event(e, view)
	if e.k == "hit" and e.p then
		local many, floor, d = if self.gore == "real" then 1 else 0.55, floorOf(view, e.f), e.d
		if e.kind == "blunt" or e.kind == "fall" or e.w == 0 then
			-- Skin only bursts over a bone, and a mouth bleeds: a few drops the way the head was thrown.
			if e.part == 0 and e.dmg >= 4 then
				self:burst("blood", e.p, { [0] = d[0], 0.25, d[2] }, math.round((3 + math.min(e.dmg / 5, 5)) * many), 1.7, floor)
			end
		else
			-- Out of a wound it comes towards whoever struck, never through the body; only a shot has a way out behind.
			self:burst("blood", e.p, { [0] = -d[0], -d[1], -d[2] }, math.round((4 + math.min(e.dmg / 2.5, 12)) * many), 1.5, floor)
			if e.kind == "shot" then
				self:burst("blood", { [0] = e.p[0] + d[0] * 0.3, e.p[1] + d[1] * 0.3, e.p[2] + d[2] * 0.3 }, d, math.round((5 + math.min(e.dmg / 4, 8)) * many), 3.4, floor)
			end
		end
	elseif e.k == "sever" then
		self:burst("blood", e.p, e.d, if self.gore == "real" then 24 else 14, 3.4, floorOf(view, e.f))
	elseif e.k == "block" or e.k == "parry" or e.k == "clash" or e.k == "spark" then
		self:burst("spark", e.p, e.n or nil, if e.k == "block" then 3 else 6, 3.2, -50)
	end
end

function Drops:update(view, dt: number)
	-- Whoever bleeds leaves a trail.
	self.drip += dt * view.slow
	if self.drip > 0.14 then
		self.drip = 0
		for _, f in JS.each(view.fighters) do
			if f.alive and f.gush ~= 0 then
				self:burst("blood", { [0] = f.pos[3], f.pos[4] - 0.1, f.pos[5] }, nil, 1, 0.9, floorOf(view, f.id))
			end
		end
	end
	local step = math.min(dt, 0.05) * view.slow
	for kind, pool in self.pools do
		for _, o in pool do
			if o.busy then
				o.left -= if o.lies then dt else step
				if o.left <= 0 then
					o.busy = false
					Parts.move(o.part, AWAY)
				elseif not o.lies then
					o.vy -= FALL * step
					o.x += o.vx * step
					o.y += o.vy * step
					o.z += o.vz * step
					if o.y <= o.floor + 0.004 and kind == "blood" then
						-- It has landed: a small dark puddle from here on.
						o.lies = true
						o.left = STAYS
						local wide = o.size * (3.8 + self:_next() * 4)
						o.part.Size = Vector3.new(wide, 0.008, wide * 0.8) * STUDS
						o.part.Color = DARK
						Parts.move(o.part, CFrame.new(o.x * STUDS, (o.floor + 0.006 + (self.count % 7) * 0.0006) * STUDS, o.z * STUDS) * CFrame.Angles(0, self:_next() * 6, 0))
					else
						local at = Vector3.new(o.x, o.y, o.z) * STUDS
						Parts.move(o.part, if kind == "blood" then CFrame.lookAt(at, at + Vector3.new(o.vx, o.vy + 0.001, o.vz)) else CFrame.new(at))
					end
				end
			end
		end
	end
end

--- A new round: the ground is clean again.
function Drops:clear()
	for _, pool in self.pools do
		for _, o in pool do
			if o.busy then
				o.busy = false
				Parts.move(o.part, AWAY)
			end
		end
	end
end

return Drops
