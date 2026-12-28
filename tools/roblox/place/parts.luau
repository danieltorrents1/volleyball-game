--!nonstrict
-- What everything here is put together from: balls, rods, blocks and wedges, and the way from the metres of the game to the studs of
-- Roblox. The game brings its own physics, so no part ever falls, collides or is touched: they are put where the rules say.
local Parts = {}

--- One metre in studs: https://create.roblox.com/docs/physics/units
Parts.STUDS = 1 / 0.28
local STUDS = Parts.STUDS

-- The engine's cylinder lies along its x axis. A rod of ours says along which axis it lies: "y" if nothing is said.
local ALONG = { x = CFrame.new(), y = CFrame.Angles(0, 0, math.pi / 2), z = CFrame.Angles(0, -math.pi / 2, 0) }

local colors: { [string]: Color3 } = {}

--- "#rrggbb" as a colour. The same text always gives the same one, and is only read once.
function Parts.color(hex: string): Color3
	local c = colors[hex]
	if c == nil then
		c = Color3.fromHex(hex)
		colors[hex] = c
	end
	return c
end

--- Towards white (k above 0) or black (k below 0).
function Parts.shade(c: Color3, k: number): Color3
	return c:Lerp(if k > 0 then Color3.new(1, 1, 1) else Color3.new(), math.abs(k))
end

--- A place from the game's lists, which start at 0: p in metres, q a rotation x, y, z, w (none = upright).
function Parts.at(p, q): CFrame
	if q == nil then
		return CFrame.new(p[0] * STUDS, p[1] * STUDS, p[2] * STUDS)
	end
	return CFrame.new(p[0] * STUDS, p[1] * STUDS, p[2] * STUDS, q[0], q[1], q[2], q[3])
end

--- A place inside of something else, in metres and degrees.
function Parts.place(x: number, y: number, z: number, turn: { number }?): CFrame
	local at = CFrame.new(x * STUDS, y * STUDS, z * STUDS)
	if turn == nil then
		return at
	end
	return at * CFrame.Angles(math.rad(turn[1]), math.rad(turn[2]), math.rad(turn[3]))
end

--- Makes a part and says how it has to be turned so that it lies as asked.
--- kind: "ball" (any three sizes), "rod" (lies along o.along; always round, as thick as the mean of its two widths, because the engine
--- draws no other), "block" or "wedge" (rises towards its back, +z).
--- size: how far it reaches along x, y and z, in metres. o = { along, material, clear, shine, shadow, name }.
function Parts.make(kind: string, size: { number }, color: Color3, o: any?): (BasePart, CFrame)
	local more = o or {}
	local x, y, z = math.max(size[1], 0.001) * STUDS, math.max(size[2], 0.001) * STUDS, math.max(size[3], 0.001) * STUDS
	local turn = ALONG.x
	local part = Instance.new("Part")
	local flat = false
	if kind == "rod" then
		local along = more.along or "y"
		turn = ALONG[along]
		if along == "y" then
			x, y = y, x
		elseif along == "z" then
			x, z = z, x
		end
		y = (y + z) / 2
		z = y
		part.Shape = Enum.PartType.Cylinder
	elseif kind == "ball" then
		if math.abs(x - y) < 1e-6 and math.abs(y - z) < 1e-6 then
			part.Shape = Enum.PartType.Ball
		else
			flat = true
		end
	elseif kind == "wedge" then
		part.Shape = Enum.PartType.Wedge
	end
	part.Size = Vector3.new(x, y, z)
	part.Color = color
	part.Material = more.material or Enum.Material.SmoothPlastic
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	part.Anchored = true
	part.CanCollide = false
	part.CanTouch = false
	part.CanQuery = false
	part.CastShadow = more.shadow ~= false
	if more.clear then
		part.Transparency = more.clear
	end
	if more.shine then
		part.Reflectance = more.shine
	end
	if more.name then
		part.Name = more.name
	end
	if flat then
		-- A ball that is flatter one way than the other: a part cannot be that by itself, its mesh can.
		local special = Instance.new("SpecialMesh")
		special.MeshType = Enum.MeshType.Sphere
		special.Parent = part
	end
	return part, turn
end

-- Everything that moves in a frame is moved in one go, which is by far the cheapest way to do it.
local moved: { BasePart } = {}
local places: { CFrame } = {}
local count = 0

function Parts.move(part: BasePart, to: CFrame)
	count += 1
	moved[count] = part
	places[count] = to
end

function Parts.flush(): number
	for i = #moved, count + 1, -1 do
		moved[i] = nil
		places[i] = nil
	end
	local n = count
	count = 0
	if n > 0 then
		workspace:BulkMoveTo(moved, places, Enum.BulkMoveMode.FireCFrameChanged)
	end
	return n
end

--- Several parts that move as one, for weapons and other small things: list = { { kind, { x, y, z }, { sizes }, color, o? }, ... }.
--- Returns { model, parts, at }, to be put somewhere with Parts.carry().
function Parts.group(name: string, list, parent)
	local model = Instance.new("Model")
	model.Name = name
	local group = { model = model, parts = {}, at = {}, shown = true, parent = parent }
	for i, what in list do
		local part, turn = Parts.make(what[1], what[3], what[4], what[5])
		group.parts[i] = part
		group.at[i] = Parts.place(what[2][1], what[2][2], what[2][3], what[5] and what[5].turn) * turn
		part.Parent = model
	end
	model.Parent = parent
	return group
end

--- The parts of a crossbow bolt, from its nock forward, `long` metres of it: the same in the air as in somebody's leg.
function Parts.bolt(long: number)
	local list: any = { { "rod", { 0, 0, long / 2 }, { 0.015, 0.015, long }, Parts.color("#ffd21f"), { along = "z", shadow = false } } }
	for i, turn in { 0, -120, 120 } do
		local a = math.rad(turn)
		list[i + 1] = { "block", { -math.sin(a) * 0.017, math.cos(a) * 0.017, 0.07 }, { 0.004, 0.028, 0.09 }, Parts.color("#ff4f9a"), { shadow = false, turn = { 0, 0, turn } } }
	end
	return list
end

function Parts.carry(group, to: CFrame)
	for i, part in group.parts do
		Parts.move(part, to * group.at[i])
	end
end

--- Takes a group out of the picture, or puts it back. Nothing happens if it is so already.
function Parts.show(group, yes: boolean)
	if group.shown ~= yes then
		group.shown = yes
		group.model.Parent = if yes then group.parent else nil
	end
end

-- ---------------------------------------------------------------- when something goes wrong

local wrong: { [string]: boolean } = {}
local wrongs = 0

--- Calls something that is only there to be seen or heard. What Roblox refuses in it stands in the Output once, and everything else goes on: camera, keys and screen
--- do not stand still because a lamp is missing. Gives back whether it went well, and its answer.
function Parts.try(f: any, ...: any): (boolean, any)
	local ok, answer = xpcall(f, function(why)
		return debug.traceback(tostring(why))
	end, ...)
	if not ok and not wrong[answer] and wrongs < 50 then
		wrongs += 1
		wrong[answer] = true
		warn(`Something went wrong, and the game goes on without it: {answer}`)
	end
	return ok, answer
end

--- The same for a thing with methods, from its making on: Parts.guard(Sounds.new, world) instead of Sounds.new(world). What has failed is tried again a second later and
--- not in every frame, for it may leave something behind each time. nil if there is no such thing in this place: a mirror without clothes, say.
function Parts.guard(new: any, ...: any): any
	local made, thing = Parts.try(new, ...)
	if made and thing == nil then
		return nil
	end
	local calls: { [any]: any } = {}
	return setmetatable({}, { __index = function(_, key)
		local f = if made then thing[key] else nil
		if made and type(f) ~= "function" then
			return f
		end
		if calls[key] == nil then
			local rest = 0
			calls[key] = function(_, ...)
				if not made or os.clock() < rest then
					return nil
				end
				local fine, answer = Parts.try(thing[key], thing, ...)
				if not fine then
					rest = os.clock() + 1
				end
				return if fine then answer else nil
			end
		end
		return calls[key]
	end })
end

--- What stands under the title until the server has answered. since: seconds that has taken.
function Parts.waiting(since: number): string
	if since < 12 then
		return if since > 3 then "Waiting for the server ..." else ""
	end
	return if game:GetService("RunService"):IsStudio() then "No word from the server. In Studio: Window, Output. The first red line there says why." else "No word from the server. Leave and join once more."
end

return Parts
