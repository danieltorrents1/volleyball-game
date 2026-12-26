--!nonstrict
-- Camlock as it looks on the page: makes meshes and pictures again out of what tools/roblox/town.mjs wrote, and puts them into Workspace.Camlock.
--
-- The server does it, once, a little in every frame, and from there the town comes to the players by itself. It stands there all at once, when the
-- last piece is done: then the attribute "whole" is set. Until then, and for good if Roblox refuses a piece, arena.luau shows plain boxes in its place.
-- Nothing in here can be touched: what one stands on or bumps into only the rules know (shared/town.js).
--
-- What people change by what they do (the fronts of their houses, what is in their rooms, the bronze) lies in ReplicatedStorage.CamlockPieces, one folder for
-- each piece: homes.luau on the player's side puts those out that are to be seen now.
--
-- How it looks as it does: the lamplight is painted into the colours of the corners, so there is not one lamp in it that costs anything. What wears a
-- SurfaceAppearance shows no colours of corners; for those the light is in the picture already. Lit windows and signs glow by a mask.
local AssetService = game:GetService("AssetService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Pack = require(script.Parent.pack)

local Scenery = {}

local STUDS = 1 / 0.28 -- in a metre, as in parts.luau
local M = Enum.Material

--- What each kind of town.mjs is made of here. Those with a picture: `corners` = the light is in the corners and tints it, or else it is in the picture.
local KINDS = {
	flat = { material = M.SmoothPlastic },
	brick = { material = M.Brick },
	stone = { material = M.Concrete },
	road = { material = M.Asphalt },
	water = { material = M.SmoothPlastic },
	lamp = { material = M.Neon },
	picture = { material = M.SmoothPlastic, corners = true },
	shine = { material = M.SmoothPlastic, alpha = Enum.AlphaMode.Opaque },
	holes = { material = M.SmoothPlastic, alpha = Enum.AlphaMode.Transparency },
}
--- How bright what shines is by itself, on top of the light that falls on it. Try it first in Studio: 0.8 is what the page has.
local GLOW = 0.8

--- Numbers in a row that stay the same are one element of the mesh: fewer of them, and no crack where Roblox leaves out triangles from far away.
local function gather()
	local seen, list = {}, {}
	return list, function(key: number, make): number
		local at = seen[key]
		if at == nil then
			table.insert(list, make())
			at = #list
			seen[key] = at
		end
		return at
	end
end

--- One mesh of the index, measured from the middle of its own box. bytes: see lumpOf in town.mjs.
local function meshOf(about, bytes: buffer)
	local mesh = AssetService:CreateEditableMesh()
	if mesh == nil then
		error("no room for another mesh")
	end
	local n, grid, high = about.n, about.grid, about.high
	local places, place = gather()
	local normals, normal = gather()
	local colors, color = gather()
	local uvs, uv = gather()
	local at, up, tint, spot = table.create(n), table.create(n), table.create(n), table.create(n)
	local u8, i8, u16 = buffer.readu8, buffer.readi8, buffer.readu16
	for i = 0, n - 1 do
		local x, y, z = u16(bytes, i * 2), u16(bytes, (n + i) * 2), u16(bytes, (2 * n + i) * 2)
		at[i] = place(x + y * 65536 + z * 4294967296, function()
			return Vector3.new((x - high[1] / 2) * grid, (y - high[2] / 2) * grid, (z - high[3] / 2) * grid)
		end)
		local a, b, c = i8(bytes, 6 * n + i), i8(bytes, 7 * n + i), i8(bytes, 8 * n + i)
		up[i] = normal((a + 128) * 65536 + (b + 128) * 256 + c + 128, function()
			return Vector3.new(a, b, c).Unit
		end)
		local r, g, l = u8(bytes, 9 * n + i), u8(bytes, 10 * n + i), u8(bytes, 11 * n + i)
		tint[i] = color(r * 65536 + g * 256 + l, function()
			return Color3.fromRGB(r, g, l)
		end)
		local u, v = u16(bytes, 12 * n + i * 2), u16(bytes, 14 * n + i * 2)
		spot[i] = uv(u * 65536 + v, function()
			return Vector2.new(u / 65535, v / 65535)
		end)
		if i % 512 == 0 then
			Pack.breathe()
		end
	end
	local clear = table.create(#colors, 1)
	local ids = {
		mesh:BatchAdd(Enum.MeshAttribute.Vertex, places),
		mesh:BatchAdd(Enum.MeshAttribute.Normal, normals),
		mesh:BatchAdd(Enum.MeshAttribute.Color, colors, clear),
		mesh:BatchAdd(Enum.MeshAttribute.UV, uvs),
	}
	Pack.breathe()
	local faces = { table.create(about.t), table.create(about.t), table.create(about.t), table.create(about.t) }
	for t = 0, about.t - 1 do
		local o = 16 * n + t * 6
		local a, b, c = u16(bytes, o), u16(bytes, o + 2), u16(bytes, o + 4)
		for k, of in { at, up, tint, spot } do
			local id = ids[k]
			faces[k][t + 1] = { id[of[a]], id[of[b]], id[of[c]] }
		end
		if t % 512 == 0 then
			Pack.breathe()
		end
	end
	local faceIds = mesh:BatchAdd(Enum.MeshAttribute.Face, faces[1])
	for k = 2, 4 do
		mesh:BatchSetFaceAttributes(faceIds, faces[k])
	end
	Pack.breathe()
	return mesh
end

--- Turns what a script has painted into something that travels to the players.
local function baked(pack, lump)
	local image = Pack.picture(lump.px, Pack.read(pack, lump))
	local result, content = AssetService:CreateDataModelContentAsync(Content.fromObject(image))
	image:Destroy()
	if result ~= Enum.CreateContentResult.Success then
		error(`a picture of {lump.px[1]} pixels: {result.Name}`)
	end
	return content
end

--- The pictures of one sheet: { color, glow }, both ready to be worn.
local function sheetOf(pack, about)
	local sheet = { color = baked(pack, about) }
	if about.glow then
		sheet.glow = baked(pack, about.glow)
	end
	return sheet
end

local function dress(part: MeshPart, what, sheet)
	local kind = KINDS[what.kind]
	part.Material = kind.material
	part.Color = Color3.new(1, 1, 1)
	part.Anchored = true
	-- The shadows of houses would lie over everything at this hour, and drawing them costs as much as the houses themselves. Only a room under
	-- the street needs one, or the moon would shine into it through the ground.
	part.CastShadow = string.sub(what.name, 1, 10) == "room-shell"
	if kind.corners then
		part.TextureContent = sheet.color
	elseif kind.alpha then
		local look = AssetService:CreateSurfaceAppearanceAsync({ ColorMap = sheet.color, EmissiveMask = sheet.glow })
		look.AlphaMode = kind.alpha
		look.EmissiveStrength = GLOW
		look.Parent = part
		part.DoubleSided = what.kind == "holes" -- leaves, nets and wire are seen from both sides
	end
end

local function folderOf(name: string, parent: Instance?): Folder
	local folder = Instance.new("Folder")
	folder.Name = name
	folder.Parent = parent
	return folder
end

--- What there is to choose from, and with every thing one can put away how it hangs on the rack (`things` in town-room-rack.js).
local function choice(things): (Folder, (string) -> Folder)
	local pieces = folderOf("CamlockPieces")
	local list = {}
	local function of(name: string): Folder
		list[name] = list[name] or folderOf(name, pieces)
		return list[name]
	end
	for key, t in things do
		local f = of(`gear-{key}`)
		f:SetAttribute("slot", t.slot)
		f:SetAttribute("half", Vector3.new(t.half[1], t.half[2], t.half[3]))
		f:SetAttribute("grip", Vector3.new(t.grip[1], t.grip[2], t.grip[3]))
		f:SetAttribute("turn", CFrame.new(0, 0, 0, t.turn[1], t.turn[2], t.turn[3], t.turn[4]))
	end
	return pieces, of
end

--- Builds the town into `parent` and returns its folder, or nil and what went wrong: half a town would be worse than none. Takes a few seconds, so call
--- it with task.spawn. from: the folder with the scripts of town.mjs, which is thrown away in the end: nobody needs those seven megabytes twice.
function Scenery.build(from: Instance, parent: Instance): (Folder?, string?)
	local pack = Pack.open(from)
	if pack == nil then
		return nil, "the town is not in this place"
	end
	local folder = folderOf("Camlock")
	local pieces, of = choice(pack.index.things)
	local ok, message = pcall(function()
		local sheets = {}
		for name, about in pack.index.sheets do
			sheets[name] = sheetOf(pack, about)
			Pack.breathe()
		end
		for _, what in pack.index.meshes do
			local part = Pack.part(meshOf(what, Pack.read(pack, what)), what.name)
			part.CFrame = CFrame.new(
				(what.low[1] + what.high[1] / 2) * what.grid,
				(what.low[2] + what.high[2] / 2) * what.grid,
				(what.low[3] + what.high[3] / 2) * what.grid
			)
			dress(part, what, what.sheet and sheets[what.sheet])
			part.Parent = if what.of then of(what.of) else folder
			Pack.breathe()
		end
	end)
	if not ok then
		folder:Destroy()
		pieces:Destroy()
		return nil, tostring(message)
	end
	for _, f in { pieces, folder } do
		f:SetAttribute("whole", #f:GetDescendants())
	end
	pieces.Parent = ReplicatedStorage
	folder.Parent = parent
	from:Destroy()
	return folder, nil
end

--- The town and the pieces to choose from, as soon as all of both has come to this side of the game; until then nil.
function Scenery.here(parent: Instance): (Folder?, Folder?)
	local list = { parent:FindFirstChild("Camlock"), ReplicatedStorage:FindFirstChild("CamlockPieces") }
	if #list < 2 then
		return nil, nil
	end
	for _, folder in list do
		local whole = folder:GetAttribute("whole")
		if whole == nil or #folder:GetDescendants() < whole then
			return nil, nil
		end
	end
	return table.unpack(list :: any)
end

return Scenery
