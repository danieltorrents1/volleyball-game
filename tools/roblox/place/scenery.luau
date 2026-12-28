--!nonstrict
-- Camlock as it looks on the page: makes meshes and pictures again out of what tools/roblox/town.mjs wrote, and puts them into Workspace.Camlock.
--
-- The server does it, once, a little in every frame, and from there the town comes to the players by itself. It stands there all at once, when the
-- last piece is done: then the attribute "whole" is set. Until then, and for good if Roblox refuses a piece, arena.luau shows plain boxes in its place.
-- Nothing in here can be touched: what one stands on or bumps into only the rules know (shared/town.js).
--
-- What people change by what they do lies in ReplicatedStorage, one folder for each piece: homes.luau on the player's side puts those out that are to be
-- seen now. CamlockPieces has what the first look at the town needs (the plinth, the fronts of the houses as nobody has touched them) and comes with it.
-- CamlockRest has all the others (houses done up, rooms, racks) and follows while people already walk about: every mesh costs Roblox a tenth of a second or
-- more, and there are three hundred of them.
--
-- How it looks as it does: the lamplight is painted into the colours of the corners, so there is not one lamp in it that costs anything. What shines, has holes
-- or fades has its light in the picture instead and wears a SurfaceAppearance, which shows no colours of corners. Lit windows and signs glow by a mask.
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
	-- Shadows and stains that fade out. A part that is not clear at all lets one see through by a grid of dots, which is right for leaves and wire and turns a soft
	-- edge into hard bands; from 0.011 on it is mixed as it should be (Roblox staff: https://devforum.roblox.com/t/3468961, post 7).
	soft = { material = M.SmoothPlastic, alpha = Enum.AlphaMode.Transparency, clear = 0.02 },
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

--- The same for publish.luau, out of the pack that Pack.open gives.
function Scenery.mesh(pack, what)
	return meshOf(what, Pack.read(pack, what))
end

local function tuned(look: SurfaceAppearance, kind: string): SurfaceAppearance
	look.AlphaMode = KINDS[kind].alpha
	look.EmissiveStrength = GLOW
	return look
end

--- What everything of one sheet wears that shines or that one can see through. color, glow: its pictures, `kind`: one of KINDS. nil if Roblox does not take them.
local function lookOf(color, glow, kind: string): SurfaceAppearance?
	local ok, look = pcall(function()
		return AssetService:CreateSurfaceAppearanceAsync({ ColorMap = color, EmissiveMask = glow })
	end)
	return if ok then tuned(look, kind) else nil
end

--- Puts it on.
local function put(part: MeshPart, kind: string, look: SurfaceAppearance)
	look:Clone().Parent = part
	part.Transparency = KINDS[kind].clear or 0
end

--- The pictures of one sheet, made to travel, and the looks that are made out of them. Such pictures go into a SurfaceAppearance only since November 2026, and only in
--- Studio with the beta feature "Mixed Content for CreateSurfaceAppearanceAsync" (https://devforum.roblox.com/t/4977713). Without it every player's machine makes the
--- looks for itself, see Scenery.wears(); once Roblox has opened it to all games, that falls asleep by itself.
--- Pictures that have been published (publish.luau) are only a number each, and their looks stand ready in the file, beside the index ("west shine").
local function sheetOf(pack, name: string, kinds)
	local about = pack.index.sheets[name]
	local function picture(lump)
		if lump.id then
			return Content.fromAssetId(lump.id)
		end
		return Pack.bake(Pack.picture(lump.px, Pack.read(pack, lump)), `a picture of {lump.px[1]} dots`)
	end
	local sheet = { name = name, color = picture(about), glow = nil, looks = {} }
	if about.glow then
		sheet.glow = picture(about.glow)
	end
	for kind in kinds do
		local ready = pack.scripts[`{name} {kind}`]
		sheet.looks[kind] = if ready then tuned(ready, kind) else lookOf(sheet.color, sheet.glow, kind)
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
		local clear = kind.alpha == Enum.AlphaMode.Transparency
		part.DoubleSided = clear -- leaves, nets and wire are seen from both sides
		if sheet.looks[what.kind] then
			put(part, what.kind, sheet.looks[what.kind])
			return
		end
		-- Until there is a look for it: windows without light, and rather no leaves and no wire than cards that nobody can see through.
		part:SetAttribute("sheet", sheet.name)
		part:SetAttribute("kind", what.kind)
		if clear then
			part.Transparency = 1
		else
			part.TextureContent = sheet.color
		end
	end
end

local function folderOf(name: string, parent: Instance?): Folder
	local folder = Instance.new("Folder")
	folder.Name = name
	folder.Parent = parent
	return folder
end

--- What there is to choose from: two folders and a function that gives the folder of a piece in one of them. With every thing one can put away stands how it hangs on
--- the rack (`things` in town-room-rack.js).
local function choice(things)
	local first, rest = folderOf("CamlockPieces"), folderOf("CamlockRest")
	local list = {}
	local function of(name: string, early: boolean): Folder
		list[name] = list[name] or folderOf(name, if early then first else rest)
		return list[name]
	end
	for key, t in things do
		local f = of(`gear-{key}`, false)
		f:SetAttribute("slot", t.slot)
		f:SetAttribute("half", Vector3.new(t.half[1], t.half[2], t.half[3]))
		f:SetAttribute("grip", Vector3.new(t.grip[1], t.grip[2], t.grip[3]))
		f:SetAttribute("turn", CFrame.new(0, 0, 0, t.turn[1], t.turn[2], t.turn[3], t.turn[4]))
	end
	return first, rest, of
end

--- Does the first look at the town need this piece? Those with the name of no folder are the town itself.
local function early(what): boolean
	return what.of == nil or string.find(what.of, "^statue%-") ~= nil or string.find(what.of, "^front%-%d+%-0$") ~= nil
end

--- Gives it to the players, with the number of what belongs to it.
local function hand(folder: Folder, parent: Instance)
	folder:SetAttribute("whole", #folder:GetDescendants())
	folder.Parent = parent
end

--- Builds the town into `parent` and returns its folder, or nil and what went wrong: half a town would be worse than none. Takes a few seconds, so call
--- it with task.spawn; the rest of the pieces goes on by itself after that. from: the folder with the scripts of town.mjs, which is thrown away in the end:
--- nobody needs those seven megabytes twice.
function Scenery.build(from: Instance, parent: Instance): (Folder?, string?)
	local pack = Pack.open(from)
	if pack == nil then
		return nil, "the town is not in this place"
	end
	local folder = folderOf("Camlock")
	local first, rest, of = choice(pack.index.things)
	local sheets, bare = {}, {}
	local function make(what)
		local part = Pack.part(if what.id then nil else Scenery.mesh(pack, what), what.name, what.id)
		part.CFrame = CFrame.new(
			(what.low[1] + what.high[1] / 2) * what.grid,
			(what.low[2] + what.high[2] / 2) * what.grid,
			(what.low[3] + what.high[3] / 2) * what.grid
		)
		dress(part, what, what.sheet and sheets[what.sheet])
		part.Parent = if what.of then of(what.of, early(what)) else folder
		Pack.breathe()
	end
	local now, later = {}, {}
	for _, what in pack.index.meshes do
		table.insert(if early(what) then now else later, what)
	end
	local ok, message = pcall(function()
		local wanted, names = {}, {}
		for name in pack.index.sheets do
			wanted[name] = {}
			table.insert(names, name)
		end
		for _, what in pack.index.meshes do
			if what.sheet and KINDS[what.kind].alpha then
				wanted[what.sheet][what.kind] = true
			end
		end
		Pack.each(names, function(name)
			local sheet = sheetOf(pack, name, wanted[name])
			sheets[name] = sheet
			for kind in wanted[name] do
				if sheet.looks[kind] == nil then
					bare[`{name} {kind}`] = sheet
				end
			end
		end)
		Pack.each(now, make)
	end)
	if not ok then
		for _, f in { folder, first, rest } do
			f:Destroy()
		end
		return nil, tostring(message)
	end
	-- What the players' machines need to make the looks themselves: one part that nobody ever sees for each picture, because the picture of a part is sure to travel.
	if next(bare) then
		local sheetsOut = folderOf("CamlockSheets")
		for key, sheet in bare do
			for _, k in { "color", "glow" } do
				if sheet[k] and sheetsOut:FindFirstChild(`{sheet.name} {k}`) == nil then
					local bearer = folder:GetChildren()[1]:Clone()
					bearer:ClearAllChildren()
					bearer.Name = `{sheet.name} {k}`
					bearer.TextureContent = sheet[k]
					bearer.Parent = sheetsOut
				end
			end
			sheetsOut:SetAttribute(key, true)
		end
		hand(sheetsOut, ReplicatedStorage)
		folder:SetAttribute("bare", true)
	end
	hand(first, ReplicatedStorage)
	hand(folder, parent)
	task.spawn(function()
		local missing, why = 0, nil
		Pack.each(later, function(what)
			-- One piece less is one piece less: nobody is kept from walking about by a missing hat on a rail.
			local fine, said = pcall(make, what)
			if not fine then
				missing, why = missing + 1, why or said
			end
		end)
		if missing > 0 then
			warn(`Camlock without {missing} pieces for houses and rooms: {why}`)
		end
		hand(rest, ReplicatedStorage)
		from:Destroy()
	end)
	return folder, nil
end

local function whole(folder: Instance?): Folder?
	local count = folder and folder:GetAttribute("whole")
	return if count and #(folder :: Instance):GetDescendants() >= count then folder :: Folder else nil
end

--- The town and the first of the pieces to choose from, as soon as all of both has come to this side of the game; until then nil.
function Scenery.here(parent: Instance): (Folder?, Folder?)
	local town, pieces = whole(parent:FindFirstChild("Camlock")), whole(ReplicatedStorage:FindFirstChild("CamlockPieces"))
	if town and pieces then
		return town, pieces
	end
	return nil, nil
end

-- ---------------------------------------------------------------- the players

local roots, looks = {}, {}

--- Everything below `root` that waits for this look gets it.
local function wear(root: Instance, sheet: string, kind: string, look: SurfaceAppearance)
	for _, part in root:GetDescendants() do
		if part:GetAttribute("sheet") == sheet and part:GetAttribute("kind") == kind and part:FindFirstChildOfClass("SurfaceAppearance") == nil then
			put(part :: MeshPart, kind, look)
		end
	end
end

--- Whatever is below `root`, now or later, gets the looks of Scenery.light. Copies of something that has got one have it as well.
function Scenery.wears(root: Instance)
	table.insert(roots, root)
	for _, l in looks do
		wear(root, l.sheet, l.kind, l.look)
	end
end

--- On a player's machine, once: makes the looks that the server could not make for this town. Then windows light up, and leaves, wire and soft shadows come. The way
--- is Roblox's own advice (https://devforum.roblox.com/t/4541898, post 130): a copy of the picture that can be changed, which costs this machine four bytes a dot.
function Scenery.light(town: Instance)
	if not town:GetAttribute("bare") then
		return -- there are none missing
	end
	task.spawn(function()
		local sheets = nil
		while sheets == nil do
			task.wait(0.1)
			sheets = whole(ReplicatedStorage:FindFirstChild("CamlockSheets"))
		end
		local pictures, todo = {}, {}
		for key in sheets:GetAttributes() do
			if key ~= "whole" then
				table.insert(todo, key)
			end
		end
		table.sort(todo) -- the same order everywhere
		for _, key in todo do
			local sheet, kind = string.match(key, "^(%S+) (%S+)$")
			local ok, message = pcall(function()
				for _, k in { "color", "glow" } do
					local name = `{sheet} {k}`
					local bearer = sheets:FindFirstChild(name)
					if bearer and pictures[name] == nil then
						pictures[name] = Pack.loosened((bearer :: MeshPart).TextureContent)
					end
				end
				local look = lookOf(pictures[`{sheet} color`], pictures[`{sheet} glow`], kind :: string)
				if look == nil then
					error("Roblox takes no look out of a picture")
				end
				table.insert(looks, { sheet = sheet, kind = kind, look = look })
				for _, r in roots do
					wear(r, sheet :: string, kind :: string, look)
				end
			end)
			if not ok then
				warn(`Camlock without its {if kind == "shine" then "lights" elseif kind == "soft" then "soft shadows" else "leaves and wire"} in the {sheet}: {message}`)
			end
		end
	end)
end

--- The rest of the pieces, as soon as all of them have come; until then nil.
function Scenery.rest(): Folder?
	return whole(ReplicatedStorage:FindFirstChild("CamlockRest"))
end

return Scenery
