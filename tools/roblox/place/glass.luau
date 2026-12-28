--!native
--!nonstrict
-- Oneself in the mirror, for boards.luau: what one tries on, seen from all sides before a pound has been spent. The page does it in
-- client/render/people/mirror.js.
--
-- The server only makes what people really wear (tailor.luau), so this is put together here, on one's own machine, and thrown away as soon as something
-- else is tried on: one mesh that already stands as it is to be seen and moves no more, and one picture with all colours in it. A
-- ViewportFrame needs nothing else, and nothing is drawn anew until one turns.
local AssetService = game:GetService("AssetService")
local Place = script.Parent
local Shared = Place.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local Pack = require(Place.pack)
local Tailor = require(Place.tailor)

local STUDS = 1 / 0.28
local WIDE_OPEN = 24 -- degrees the eye of the mirror takes in, from top to bottom
-- How somebody stands who looks at their clothes: at rest their arms are held out, so these say where each half of an arm goes instead (to
-- the right, up, back), and which bone comes next on it.
local STAND = {
	RightUpperArm = { Vector3.new(0.2, -1, 0), "RightLowerArm" }, RightLowerArm = { Vector3.new(0.13, -1, -0.2), "RightHand" },
	LeftUpperArm = { Vector3.new(-0.2, -1, 0), "LeftLowerArm" }, LeftLowerArm = { Vector3.new(-0.13, -1, -0.2), "LeftHand" },
} :: any

local Glass = {}
Glass.__index = Glass

local function light(c: Color3, k: number): { number }
	local function one(v: number): number
		return (if v <= 0.04045 then v / 12.92 else ((v + 0.055) / 1.055) ^ 2.4) * k
	end
	return { one(c.R), one(c.G), one(c.B) }
end

--- One mesh and one picture of somebody in an outfit. Takes some frames. key: from Tailor.name, who: { hat, skin, color }.
local function make(pack, key: string, who)
	local index = pack.index
	local about = Pack.about(pack, key)
	local body, box, n = about.plain, about.box, about.n
	-- How every bone has moved since it was at rest. Who carries a bone comes before it in the index.
	local bones, moved, head = Pack.bones(index), {}, 1
	local named = {}
	for i, b in index.bones do
		named[b[1]] = bones[i].Position
	end
	for i, b in index.bones do
		local m = if b[2] > 0 then moved[b[2]] else CFrame.new()
		local how = STAND[b[1]]
		if how then
			-- The shortest turn from where it points to where it is to point.
			local at = m * bones[i].Position
			local from, to = (m * named[how[2]] - at).Unit, how[1].Unit
			local round, w = from:Cross(to), 1 + from:Dot(to)
			local k = 1 / math.sqrt(round:Dot(round) + w * w)
			m = CFrame.new(at) * CFrame.new(0, 0, 0, round.X * k, round.Y * k, round.Z * k, w * k) * CFrame.new(-at) * m
		end
		moved[i] = m
		if b[1] == "Head" then
			head = i
		end
	end
	local on = {}
	for j, o in about.joints do
		on[j] = moved[o.bone or head]
	end

	-- The corners of the finest size, where they are in that pose.
	local finest = about.levels[1]
	local first = finest.skin or finest.cloth
	local count = (if finest.skin then finest.skin.count else 0) + (if finest.cloth then finest.cloth.count else 0)
	local number, places, normals, uvs, faces = {}, {}, {}, {}, table.create(count // 3)
	local x0, y0, z0, x1, y1, z1 = math.huge, math.huge, math.huge, -math.huge, -math.huge, -math.huge
	for t = first.from, first.from + count - 3, 3 do
		local face = {}
		for k = 0, 2 do
			local v = buffer.readu16(body, 21 * n + (t + k) * 2)
			local nr = number[v]
			if nr == nil then
				local p = Vector3.new(
					box[1] + buffer.readu16(body, v * 2) / 65535 * box[4],
					box[2] + buffer.readu16(body, (n + v) * 2) / 65535 * box[5],
					box[3] + buffer.readu16(body, (2 * n + v) * 2) / 65535 * box[6]
				)
				local out = Vector3.new(buffer.readi8(body, 6 * n + v), buffer.readi8(body, 7 * n + v), buffer.readi8(body, 8 * n + v))
				local at, way, whole = Vector3.zero, Vector3.zero, 0
				for c = 0, 3 do
					local j = buffer.readu8(body, (13 + c) * n + v)
					if j > 0 then
						local w = buffer.readu8(body, (17 + c) * n + v)
						at += (on[j] * p) * w
						way += on[j]:VectorToWorldSpace(out) * w
						whole += w
					end
				end
				at /= whole
				x0, y0, z0 = math.min(x0, at.X), math.min(y0, at.Y), math.min(z0, at.Z)
				x1, y1, z1 = math.max(x1, at.X), math.max(y1, at.Y), math.max(z1, at.Z)
				table.insert(places, at)
				table.insert(normals, way.Unit)
				table.insert(uvs, Vector2.new(buffer.readu16(body, 9 * n + v * 2) / 65535, buffer.readu16(body, 11 * n + v * 2) / 65535))
				nr = #places
				number[v] = nr
			end
			face[k + 1] = nr
		end
		table.insert(faces, face)
		if t % 384 == 0 then
			Pack.breathe()
		end
	end
	local mid = Vector3.new(x0 + x1, y0 + y1, z0 + z1) / 2
	for i, p in places do
		places[i] = p - mid
	end

	local tone = index.tones[who.skin + 1]
	local own = light(Color3.fromHex(Constants.COLORS[who.color].hex), 0.86) -- clothes are a little darker than the button in the menu, as in body.luau
	local pixels = Tailor.picture(about.parts, about.high, own, light(Color3.new(tone[1], tone[2], tone[3]), 1))
	Pack.breathe()
	local mesh = AssetService:CreateEditableMesh()
	if mesh == nil then
		error("no room for a mesh")
	end
	local ok, message = pcall(function()
		local vertexIds = mesh:BatchAdd(Enum.MeshAttribute.Vertex, places)
		local normalIds = mesh:BatchAdd(Enum.MeshAttribute.Normal, normals)
		local uvIds = mesh:BatchAdd(Enum.MeshAttribute.UV, uvs)
		Pack.breathe()
		local function through(ids)
			local list = table.create(#faces)
			for i, f in faces do
				list[i] = { ids[f[1]], ids[f[2]], ids[f[3]] }
			end
			return list
		end
		local faceIds = mesh:BatchAdd(Enum.MeshAttribute.Face, through(vertexIds))
		mesh:BatchSetFaceAttributes(faceIds, through(normalIds))
		mesh:BatchSetFaceAttributes(faceIds, through(uvIds))
		Pack.breathe()
	end)
	if not ok then
		mesh:Destroy()
		error(message)
	end
	-- Baked, both of them: a mesh that can still be changed takes up a good part of what a player's machine has for such things, however small it is
	-- (Roblox staff: https://devforum.roblox.com/t/4779401, post 117). Where Roblox does not do that, they are shown as they are.
	local live = {}
	local function baked(what, name: string)
		local fine, content = pcall(Pack.bake, what, name)
		if fine then
			return content
		end
		table.insert(live, what)
		return Content.fromObject(what)
	end
	local part = AssetService:CreateMeshPartAsync(baked(mesh, "oneself"), { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise })
	part.Name = "Oneself"
	part.Anchored = true
	part.Color = Color3.new(1, 1, 1)
	part.Material = Enum.Material.SmoothPlastic
	part.DoubleSided = about.hem > 0
	part.TextureContent = baked(Pack.picture(about.color.px, pixels), "the picture of oneself")
	part.CFrame = CFrame.new(mid)
	return { part = part, live = live, soles = y0 }
end

local function away(made)
	if made then
		made.part:Destroy()
		for _, what in made.live do
			what:Destroy()
		end
	end
end

--- pane: the frame it fills. who(): whoever looks into it, { hat, skin, color } as numbers. nil if there are no pieces to put together in this place.
function Glass.new(pane, who): any
	local pack = Pack.here()
	if pack == nil or pack.scripts.wear_index == nil then
		return nil
	end
	local view = Instance.new("ViewportFrame")
	view.Name = "Glass"
	view.BackgroundTransparency = 1
	view.BorderSizePixel = 0
	view.Size = UDim2.fromScale(1, 1)
	view.Ambient = Color3.fromHex("#8e92a0")
	view.LightColor = Color3.fromHex("#fff1de")
	local camera = Instance.new("Camera")
	camera.FieldOfView = WIDE_OPEN
	camera.Parent = view
	view.CurrentCamera = camera
	view.Parent = pane
	local self = setmetatable({ pack = pack, who = who, view = view, camera = camera, yaw = 0.45, near = 0, turns = 0 }, Glass) :: any
	self:_look()
	return self
end

--- outfit: the ten numbers of what is tried on (from 0), near: 0 = from head to foot, 1 = the head.
function Glass:show(outfit, near: number)
	local who = self.who()
	if near ~= self.near then
		self.near = near
		self:_look()
	end
	local key = Tailor.name(who.hat, if outfit and outfit[0] ~= nil then outfit else nil)
	local all = `{key} {who.skin} {who.color}`
	if all == self.key or self.broken then
		return
	end
	self.key = all
	self.turns += 1
	local turn = self.turns
	task.spawn(function()
		local ok, made = pcall(make, self.pack, key, { hat = who.hat, skin = who.skin, color = who.color })
		if not ok then
			-- Without a mirror one still buys: the list takes its place, see MAKE.mirror in boards.luau.
			if not self.over then
				self.broken = true
				warn(`No mirror on this machine: {made}`)
			end
		elseif self.over or turn ~= self.turns then
			away(made) -- something else has been put on in the meantime
		else
			away(self.made)
			self.made = made
			self:_look()
			made.part.Parent = self.view
		end
	end)
end

--- Walks round oneself.
function Glass:turn(by: number)
	self.yaw += by
	self:_look()
end

--- The eye goes round, not the person: that costs nothing. The light comes along, from the left and above.
function Glass:_look()
	local middle = (1.03 + 0.69 * self.near) * STUDS + (if self.made then self.made.soles else -0.9 * STUDS)
	local round = CFrame.new(0, middle, 0) * CFrame.Angles(0, math.pi - self.yaw, 0)
	local eye = round * Vector3.new(0, 0.12 * STUDS, (5.6 - 3.7 * self.near) * STUDS)
	self.camera.CFrame = CFrame.lookAt(eye, Vector3.new(0, middle, 0))
	self.view.LightDirection = round:VectorToWorldSpace(Vector3.new(0.45, -0.75, -1).Unit)
end

function Glass:destroy()
	self.over = true
	self.turns += 1
	away(self.made)
	self.made = nil
	self.view:Destroy()
end

return Glass
