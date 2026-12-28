--!nonstrict
-- Who stands on the plinth in the market: whoever has kept the fox for longer than anybody before them, in bronze. The same body as on the streets
-- (body.luau), in one metal, and with their weapon. It is posed once, by client/render/arenas/town-statue-pose.js, and never touched again.
-- The slab, the plate and the small fox beside them belong to shows.luau.
--
--   local bronze = Bronze.new(parent)
--   bronze:tell(said)   said: `statue` of docs/STREETS.md, nil or false as long as nobody has earned it
--
-- In the page they are 1.14 times as large as life. Here they are as large as life: nobody has seen yet whether Roblox scales a mesh together with its bones.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Figure = require(Shared.figure)
local JS = require(Shared.runtime)
local Pose = require(Shared["town-statue-pose"])
local Armoury = require(script.Parent.armoury)
local Body = require(script.Parent.body)
local Parts = require(script.Parent.parts)
local People = require(script.Parent.people)
local Tailor = script.Parent:FindFirstChild("tailor") and require(script.Parent.tailor)

local STUDS = Parts.STUDS
local X, Y, Z = -31.94, 1.15, -14.02 -- where they stand, in metres: see `onPlinth` and #cast in client/render/arenas/town-statue.js
local PATIENCE = 60 -- seconds: whatever has not come from the server by then is cast from plain parts

-- From the folds to where hands and rain have rubbed it: `bronze` in client/render/arenas/town-statue-cast.js.
local DEEP, BROWN, GOLD = Color3.fromRGB(32, 33, 24), Color3.fromRGB(124, 86, 44), Color3.fromRGB(226, 174, 98)

local Bronze = {}
Bronze.__index = Bronze

function Bronze.new(parent)
	return setmetatable({ parent = parent, key = nil, turn = 0, cast = nil }, Bronze)
end

--- What a colour becomes in bronze: a little of how light it was stays, or neither eyes nor zips could be told from the rest.
local function bronze(was: Color3): Color3
	local t = 0.45 + 0.42 * math.sqrt(was.R * 0.3 + was.G * 0.59 + was.B * 0.11)
	return if t < 0.5 then DEEP:Lerp(BROWN, t * 2) else BROWN:Lerp(GOLD, t * 2 - 1)
end

local function metal(part: BasePart, color: Color3)
	local coat = part:FindFirstChildOfClass("SurfaceAppearance")
	if coat then
		coat:Destroy()
	end
	part.Material = Enum.Material.Metal
	part.Color = color
end

--- Up on the plinth and looking north, as town-statue-pose.js has them at the middle of the world looking south.
local function lifted(f)
	for i = 0, Constants.PART_COUNT - 1 do
		local p, q = i * 3, i * 4
		f.pos[p], f.pos[p + 1], f.pos[p + 2] = X - f.pos[p], Y + f.pos[p + 1], Z - f.pos[p + 2]
		f.rot[q], f.rot[q + 1], f.rot[q + 2], f.rot[q + 3] = f.rot[q + 2], f.rot[q + 3], -f.rot[q], -f.rot[q + 1]
	end
	f.wp = { [0] = X - f.wp[0], Y + f.wp[1], Z - f.wp[2] }
	f.wq = { [0] = f.wq[2], f.wq[3], -f.wq[0], -f.wq[1] }
	f.look = { [0] = X - f.look[0], Y + f.look[1], Z - f.look[2] }
	return f
end

--- Somebody as they stand there for good. real: is their body here? Everything goes to where it stays at once, not with Parts.flush().
local function cast(said, parent, real: boolean, key: string)
	local f = lifted(Pose.hero(said))
	f.name = said.name
	local holder = Instance.new("Model")
	holder.Name = "bronze"
	holder.Parent = parent -- before anything is put into place: a weld that is not in Workspace is asleep, and what hangs on it stays behind
	local ground = JS.assign({}, Pose.FLOOR) -- as flat as they need it; not the plinth, which their legs know nothing of
	local floor = ground.boxes[0]
	ground = { boxes = JS.list(JS.assign({}, floor, { c = JS.list(X, Y - 1, Z) })) }
	local out, state = JS.zeros(Figure.BONES * 12), Figure.newFigure()
	for _ = 1, 8 do -- until the springs of figure.js are at rest
		Figure.figure(f, out, state, 0.05, ground)
	end
	if real then
		local body = Body.calm(key, 1, holder)
		body:dress(Color3.fromHex(Constants.COLORS[f.color].hex), f.skin)
		for side, coat in body.paints do
			metal(coat.Parent, bronze(coat.Color))
		end
		body:pose(out, true)
	else
		local person = People.new(f, holder, "off")
		person:stand(out)
		for _, o in holder:GetDescendants() do
			if o:IsA("BasePart") and o.Transparency < 1 then
				metal(o, bronze(o.Color))
			end
		end
	end
	local arm = Armoury.new(f.w, holder)
	if arm then
		for _ = 1, 40 do -- until the umbrella is shut
			Armoury.put(arm, f.wp, f.wq, f, nil, 0.05)
		end
		for _, part in arm.parts do
			metal(part, bronze(part.Color))
		end
	end
	Parts.flush()
	return holder, arm == nil or not Armoury.stale(arm) and arm.pieces ~= nil
end

function Bronze:_melt()
	if self.cast then
		self.cast:Destroy()
		self.cast = nil
	end
end

function Bronze:tell(said)
	local key = if said then `{said.name}|{said.w}|{said.hat}|{said.color}|{said.skin}|{if Tailor then Tailor.name(said.hat, said.outfit) else ""}` else nil
	if key == self.key then
		return
	end
	self.key = key
	self.turn += 1
	local turn = self.turn
	if not said then
		self:_melt()
		return
	end
	-- Bodies and weapons come from the server one after the other. Until theirs is here the plinth waits, and a plain weapon is changed for the real one.
	task.spawn(function()
		local look
		local tries = 0
		repeat
			look = if Tailor then Tailor.wants({ hat = said.hat, wear = said.outfit }) else Constants.HATS[said.hat].key -- in their own clothes, see tailor.luau
			task.wait(if tries == 0 then 0 else 1)
			tries += 1
			if self.turn ~= turn then
				return
			end
			local real = Body.here(look)
			local late = tries >= PATIENCE or not real and Body.lost(look)
			local done = false
			if real or late then
				local ok, made, whole = pcall(cast, said, self.parent, real, look)
				if not ok then
					warn(`Nobody stands on the plinth: {made}`)
					return
				end
				self:_melt()
				self.cast = made
				done = whole or late
			end
		until done
	end)
end

function Bronze:destroy()
	self:tell(nil)
end

return Bronze
