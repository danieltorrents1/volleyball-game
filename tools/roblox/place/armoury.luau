--!nonstrict
-- Whoever needs a weapon gets it here: the real one out of the meshes that pack.luau made, with its moving parts (the string of the
-- crossbow, the disc of the trimmer, the umbrella that opens), and the one of plain parts from arms.luau until that is ready or if Roblox
-- refuses it. Both are the same groups ({ model, parts, at, shown, parent }), so nobody need know which it is; `stale` says when there
-- is something better now. The axes are those of Shared.weapons: the grip at the origin, z to the tip or muzzle, +y the back of a blade.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = script.Parent.Parent.Shared
local Weapons = require(Shared.weapons)
local Arms = require(script.Parent.arms)
local Pack = require(script.Parent.pack)
local Parts = require(script.Parent.parts)

local STUDS = Parts.STUDS
local GONE = CFrame.new(0, 6000, 0) -- where a piece is that is not wanted
local TAU = math.pi * 2

local Armoury = {}
local ready = nil -- { list, look, folder }

--- Gets all weapons ready in the background. Call it once.
function Armoury.start()
	local pack = Pack.here()
	local arms = pack and Pack.about(pack, "arms")
	if arms == nil then
		return
	end
	task.spawn(function()
		local ok, message = pcall(function()
			local folder, may = Pack.come("arms")
			while folder == nil do
				if not may then
					error("no meshes came from the server")
				end
				task.wait(0.2)
				folder, may = Pack.come("arms")
			end
			local looks = ReplicatedStorage:FindFirstChild("Looks")
			local look = looks and looks:FindFirstChild("arms")
			if look == nil then
				look = game:GetService("AssetService"):CreateSurfaceAppearanceAsync({
					ColorMap = Pack.image(pack, arms.color), MetalnessMap = Pack.image(pack, arms.metal), RoughnessMap = Pack.image(pack, arms.rough),
				})
			end
			ready = { list = arms.list, look = look, folder = folder }
		end)
		if not ok then
			warn(`The weapons stay plain ones: {message}`)
		end
	end)
end

function Armoury.ready(): boolean
	return ready ~= nil
end

--- What there is to say about the real model of a weapon, if it is here.
local function known(id: number)
	local w = Weapons.WEAPON_LIST[id]
	return if ready and w then ready.list[w.key] else nil
end

--- The real weapon by its number in WEAPON_LIST, or nil if there is none: for bare hands, or because it has not come.
local function real(id: number, parent)
	local about = known(id)
	if about == nil then
		return nil
	end
	local w = Weapons.WEAPON_LIST[id]
	local model = Instance.new("Model")
	model.Name = w.key
	local group = {
		model = model, parts = {}, at = {}, shown = true, parent = parent, id = id, key = w.key, about = about, pieces = {}, body = CFrame.new(),
		ammo = -1, since = 9, rev = 0, phase = 0, turn = 0, open = 0, roll = 0,
	}
	for i, what in about.meshes do
		local part = ready.folder:FindFirstChild(`{w.key}_{i}`):Clone()
		part.Anchored = true
		ready.look:Clone().Parent = part
		part.Parent = model
		local joint = about.joints[i]
		table.insert(group.parts, part)
		group.pieces[i] = { n = #group.parts, part = part, joint = CFrame.new(joint[1], joint[2], joint[3]), mid = Vector3.new(what.mid[1], what.mid[2], what.mid[3]), size = part.Size, scale = Vector3.one, rest = CFrame.new() }
	end
	Armoury.work(group, nil, nil, 0)
	model.Parent = parent
	return group
end

--- A weapon by its number in WEAPON_LIST, as good as it can be had now. nil for bare hands.
function Armoury.new(id: number, parent)
	local ok, group = pcall(real, id, parent)
	if not ok then
		warn(`The weapons stay plain ones: {group}`)
		ready, group = nil, nil
	end
	return group or Arms.new(id, parent)
end

--- Is this a plain one although the real one is here by now?
function Armoury.stale(group): boolean
	return group.pieces == nil and known(group.id) ~= nil
end

-- ---------------------------------------------------------------- moving parts, as in client/render/weapons.js

--- Turns or shifts a piece about its own joint, and makes it bigger or smaller; scale 0 = it is not there.
local function set(group, i: number, move: CFrame?, scale: Vector3?)
	local p = group.pieces[i]
	if p == nil then
		return
	end
	p.rest = move or CFrame.new()
	p.gone = scale ~= nil and scale.X == 0
	if scale and not p.gone and scale ~= p.scale then
		p.scale = scale
		p.part.Size = p.size * scale
	end
end
local HERE, NONE = Vector3.one, Vector3.zero

local function snap(k: number): number
	return if k <= 0 then 0 elseif k >= 1 then 1 else 1 - (1 - k) ^ 3
end
local function smooth(k: number): number
	return if k <= 0 then 0 elseif k >= 1 then 1 else k * k * (3 - 2 * k)
end
--- How a hammer falls and comes back within a shot.
local function hammer(since: number, from: number, long: number, far: number): CFrame
	return CFrame.Angles(-far * math.max(0, math.sin(math.clamp((since - from) / long, 0, 1) * math.pi)), 0, 0)
end

--- How a shot shoves the gun back into the hand: metres back, radians up, seconds until it is over.
local RECOIL = { pistol = { 0.03, 0.2, 0.22 }, shotgun = { 0.07, 0.16, 0.34 }, smg = { 0.018, 0.02, 0.09 }, musket = { 0.03, 0.035, 0.22 } }

local MOVES = {
	-- Up in a tenth of a second, because the window for a parry is no longer than that.
	umbrella = function(g, f, dt)
		g.open = math.clamp(g.open + (if f and f.guard > 0 then dt / 0.11 else -dt / 0.16), 0, 1)
		local k = g.open
		if k < 0.22 then
			set(g, 2, nil, Vector3.new(1 + k * 2.5, 1 + k * 2.5, 1 - k * 0.6))
			set(g, 3, nil, NONE)
			set(g, 4, nil, NONE)
			return
		end
		local wide = 0.16 + 0.84 * snap((k - 0.22) / 0.78) + 0.09 * math.sin(k * math.pi)
		local size = Vector3.new(wide, wide, 1 + (1 - k) * 1.5)
		set(g, 2, nil, NONE)
		set(g, 3, nil, size)
		set(g, 4, nil, size)
	end,
	trimmer = function(g, f, dt)
		g.rev += math.clamp((if f and f.running then 1 else 0) - g.rev, -dt * 3, dt * 9)
		g.phase += dt * g.rev * 62
		set(g, 2, CFrame.Angles(g.phase * 0.55, 0, 0))
		set(g, 3, nil, Vector3.new(1, if f then math.max(0.02, f.fuel) else 1, 1))
		g.body *= CFrame.new(math.sin(g.phase * 3.4) * 0.0025 * g.rev * STUDS, math.sin(g.phase * 2.8) * 0.003 * g.rev * STUDS, 0)
	end,
	pistol = function(g, _, dt)
		g.turn += (math.max(0, g.ammo) * (TAU / 6) - g.turn) * math.min(1, dt * 20)
		set(g, 2, CFrame.Angles(0, 0, g.turn))
		set(g, 3, hammer(g.since, 0.04, 0.24, 0.75))
	end,
	shotgun = function(g)
		set(g, 2, nil, if g.ammo < 0 or g.ammo > 2 then HERE else NONE)
		set(g, 3, nil, if g.ammo < 0 or g.ammo > 3 then HERE else NONE)
		set(g, 4, hammer(g.since, 0.25, 0.3, 0.6))
	end,
	smg = function(g)
		set(g, 2, CFrame.new(0, 0, -0.055 * math.max(0, 1 - g.since / 0.075) * STUDS))
	end,
	-- The string snaps forward, quivers, is drawn back by hand, and the next bolt drops into the groove.
	musket = function(g)
		local j = g.about.joints
		local x, z, nut = j[2][1], j[2][3], j[4][3]
		local full = g.ammo ~= 0
		local drawn = if full then smooth((g.since - 0.45) / 0.65) else 0
		local quiver = if g.since < 0.45 then 0.03 * STUDS * math.sin(g.since * 90) * (1 - g.since / 0.45) else 0
		local back = (nut - z) * drawn + quiver
		local k = math.sqrt(x * x + back * back) / math.sqrt(x * x + (nut - z) ^ 2)
		local turn = math.atan2(x, back) - math.atan2(x, nut - z)
		set(g, 2, CFrame.Angles(0, -turn, 0), Vector3.new(k, k, k))
		set(g, 3, CFrame.Angles(0, turn, 0), Vector3.new(k, k, k))
		local on = full and g.since > 1.12
		set(g, 4, CFrame.new(0, (0.004 + (if on then 0.06 * math.max(0, 1 - (g.since - 1.12) / 0.12) else 0)) * STUDS, 0), if on then HERE else NONE)
	end,
}

--- Moves the working parts for this frame. f: the fighter who holds it, or nil. item, up: for one that lies about, see Armoury.put.
function Armoury.work(group, f, item, dt: number, up: Vector3?)
	group.body = CFrame.new()
	if f then
		group.since = if f.ammo < group.ammo then 0 else group.since + dt
		group.ammo = f.ammo
		local kick = RECOIL[group.key]
		if kick then
			local k = math.max(0, 1 - group.since / kick[3]) ^ 2
			group.body = CFrame.new(0, 0, -kick[1] * k * STUDS) * CFrame.Angles(-kick[2] * k, 0, 0)
		end
	elseif item and up then
		-- What lies on the floor lies on its side, not on its blade or trigger: either side will do, the nearer one.
		local flat, goal = not item.flying and not item.stuck and math.abs(up.Z) < 0.7, 0
		if flat then
			goal = math.atan2(up.Y, up.X) - (if group.key == "musket" then math.pi / 2 else 0)
			goal += math.round((group.roll - goal) / math.pi) * math.pi
		end
		group.roll += (goal - group.roll) * math.min(1, dt * 12)
		group.body = (if flat then CFrame.new(up * math.max(0, group.about.half - 0.045 * STUDS)) else CFrame.new()) * CFrame.Angles(0, 0, group.roll)
	end
	local move = MOVES[group.key]
	if move then
		move(group, f, dt)
	end
	for _, p in group.pieces do
		group.at[p.n] = if p.gone then GONE else group.body * p.joint * p.rest * CFrame.new(p.mid * p.scale)
	end
end

--- p, q: where it is, in metres and as a rotation, both lists from 0 as the rules have them. f: who holds it, item: what lies there; with
--- neither its parts stay as they are.
function Armoury.put(group, p, q, f, item, dt: number?)
	local to = Parts.at(p, q)
	if group.pieces and (f or item) then
		Armoury.work(group, f, item, dt or 0, to:VectorToObjectSpace(Vector3.yAxis))
	end
	Parts.carry(group, to)
end

return Armoury
