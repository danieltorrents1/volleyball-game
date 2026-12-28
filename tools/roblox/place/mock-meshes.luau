-- The rest of mock.luau: meshes with bones, pictures, sleeping Humanoids. stage.mjs puts its text into mock.luau, right before the server's
-- world is made (its scripts start there), so it sees everything in there. As strict as Roblox's own pages (EditableMesh, EditableImage, AssetService, Content, EncodingService): what
-- they do not know is an error, and so are a wrong type, an id of another kind, more than four bones on a corner, weights without bones,
-- too many triangles, a picture that is too big or has the wrong number of bytes, an asset made in a running game.
--
-- What it can do on top: Mock.skinned(part) says where every corner of a mesh is, as the engine works it out from the bones, and
-- Mock.travel() brings what the server made to the players, except for what does not travel.

-- Only what the place uses. A class that reference.json has too comes from there.
local EDIT = "rws"
local ID, IDS, NONE = "int64", "Array", "()"
local MORE = {
	classes = {
		Bone = { up = "Instance", make = true, props = { CFrame = { "CFrame", EDIT }, Transform = { "CFrame", "rw" } }, methods = {}, events = {} },
		WeldConstraint = { up = "Instance", make = true, props = { Part0 = { "BasePart", "rw" }, Part1 = { "BasePart", "rw" }, Enabled = { "boolean", "rw" } }, methods = {}, events = {} },
		Humanoid = {
			up = "Instance", make = true, methods = {}, events = {},
			props = {
				EvaluateStateMachine = { "boolean", EDIT }, RequiresNeck = { "boolean", EDIT }, BreakJointsOnDeath = { "boolean", EDIT }, AutomaticScalingEnabled = { "boolean", EDIT },
				DisplayDistanceType = { "HumanoidDisplayDistanceType", EDIT }, HealthDisplayType = { "HumanoidHealthDisplayType", EDIT },
			},
		},
		-- The maps can only be written by plugins: a script has to make a new one.
		SurfaceAppearance = {
			up = "Instance", make = true, methods = {}, events = {},
			props = { AlphaMode = { "AlphaMode", EDIT }, Color = { "Color3", EDIT }, ColorMapContent = { "Content", "rs" }, MetalnessMapContent = { "Content", "rs" }, NormalMapContent = { "Content", "rs" }, RoughnessMapContent = { "Content", "rs" } },
		},
		ServerStorage = { up = "Instance", make = false, service = true, props = {}, methods = {}, events = {} },
		EncodingService = {
			up = "Instance", make = false, service = true, props = {}, events = {},
			methods = { Base64Decode = { { { "input", "buffer" } }, "buffer" }, DecompressBuffer = { { { "input", "buffer" }, { "algorithm", "Enum.CompressionAlgorithm" } }, "buffer" } },
		},
		HttpService = { up = "Instance", make = false, service = true, props = {}, events = {}, methods = { JSONEncode = { { { "input", "Variant" } }, "string" } } },
		EditableMesh = {
			up = "Object", make = false, props = {}, events = {},
			methods = {
				AddBone = { {}, ID }, BatchAdd = { {}, IDS }, BatchSetFaceAttributes = { {}, NONE }, SetVertexBones = { {}, NONE }, SetVertexBoneWeights = { {}, NONE },
				Destroy = { {}, NONE }, GetSize = { {}, "Vector3" }, GetCenter = { {}, "Vector3" },
			},
		},
		EditableImage = { up = "Object", make = false, props = { Size = { "Vector2", "r" } }, events = {}, methods = { WritePixelsBuffer = { {}, NONE }, Destroy = { {}, NONE } } },
	},
	-- Methods of classes that are there already.
	methods = {
		Instance = { Clone = { {}, "Instance" } },
		AssetService = {
			CreateEditableMesh = { {}, "EditableMesh" }, CreateEditableImage = { {}, "EditableImage" }, CreateDataModelContentAsync = { {}, "Tuple" }, CreateMeshPartAsync = { {}, "MeshPart" },
			CreateSurfaceAppearanceAsync = { {}, "SurfaceAppearance" }, CreatePlatformContentAsync = { {}, "Content" },
		},
	},
	props = { MeshPart = { DoubleSided = { "boolean", EDIT }, MeshContent = { "Content", "rs" }, TextureContent = { "Content", EDIT } }, Model = { PrimaryPart = { "BasePart", EDIT } } },
	enums = {
		AlphaMode = { Overlay = 0, Transparency = 1, TintMask = 2, Opaque = 3 },
		MeshAttribute = { Vertex = 0, Normal = 1, Color = 2, UV = 3, Face = 4 },
		CreateContentResult = { Success = 1, PermissionDenied = 2, UploadFailed = 3, StorageLimitExceeded = 4, Unknown = 5 },
		CompressionAlgorithm = { Zstd = 0 },
		ContentSourceType = { None = 0, Uri = 1, Object = 2, Opaque = 3 },
		HumanoidDisplayDistanceType = { Viewer = 0, Subject = 1, None = 2 },
		HumanoidHealthDisplayType = { DisplayWhenDamaged = 0, AlwaysOn = 1, AlwaysOff = 2 },
		AssetType = { Image = 1, Mesh = 4, Model = 10 },
		AssetCreatorType = { User = 0, Group = 1 },
		CollisionFidelity = { Default = 0, Hull = 1, Box = 2, PreciseConvexDecomposition = 3 },
		RenderFidelity = { Automatic = 0, Precise = 1, Performance = 2 },
	},
}
for name, c in MORE.classes do
	REFERENCE.classes[name] = REFERENCE.classes[name] or c
end
for _, what in { "methods", "props" } do
	for class, list in MORE[what] do
		for name, v in list do
			REFERENCE.classes[class][what][name] = REFERENCE.classes[class][what][name] or v
		end
	end
end
for name, list in MORE.enums do
	if REFERENCE.enums[name] == nil then
		REFERENCE.enums[name] = list
		local e = { name }
		for item, value in list do
			e[item] = setmetatable({ Name = item, Value = value, EnumType = name }, ITEM)
		end
		Enum[name] = setmetatable(e, ENUM)
	end
end
table.clear(CLASS)
function CFM.VectorToWorldSpace(c, v)
	return CF.__index(c, "Rotation") * v
end
function CFM.VectorToObjectSpace(c, v)
	return CFM.Inverse(CF.__index(c, "Rotation")) * v
end

-- ---------------------------------------------------------------- content

local CONTENT = {}
CONTENT.__index = function(_, k)
	return if k == "Uri" or k == "Object" then nil else unknown("Content", k)
end
TAG[CONTENT] = "Content"
local function content(kind: string, value)
	return setmetatable({ SourceType = Enum.ContentSourceType[kind], Uri = if kind == "Uri" then value else nil, Object = if kind == "Object" then value else nil }, CONTENT)
end
local Content = {
	none = content("None"),
	fromUri = function(uri)
		check("Content.fromUri", "uri", "string", uri)
		return content("Uri", uri)
	end,
	fromAssetId = function(id)
		check("Content.fromAssetId", "assetId", "int64", id)
		return content("Uri", `rbxassetid://{id}`)
	end,
	fromObject = function(o)
		if typeof(o) ~= "Instance" or not (DATA[o].class.is.EditableMesh or DATA[o].class.is.EditableImage) then
			error(`Content.fromObject takes an EditableMesh or an EditableImage, not {typeof(o)}`, 2)
		end
		if DATA[o].dead then
			error("this object has been destroyed", 2)
		end
		return content("Object", o)
	end,
}
VALUES.Content = CONTENT
Mock.Content = Content

local function wants(what: string, name: string, v)
	local got = typeof(v)
	if got ~= what then
		error(`{name} has to be a {what}, not {got}`, 3)
	end
end
--- Only these keys, of these types; a name with ? may be missing.
local function options(where: string, o, allowed)
	if o == nil then
		return
	end
	wants("table", `the options of {where}`, o)
	for k, v in o do
		local kind = allowed[k]
		if kind == nil then
			error(`{where} knows no option {tostring(k)}`, 3)
		end
		if typeof(v) ~= kind and not (typeof(v) == "EnumItem" and v.EnumType == kind) then
			error(`{where}: {k} has to be a {kind}, not {typeof(v)}`, 3)
		end
	end
end

-- ---------------------------------------------------------------- meshes

local KINDS = { Vertex = 1, Normal = 2, Color = 3, UV = 4, Face = 5, Bone = 6 }
local TYPE = { Vertex = "Vector3", Normal = "Vector3", Color = "Color3", UV = "Vector2", Face = "table" }
--- An id says what it belongs to, as in Roblox: a number of a corner is not taken for one of a normal.
local function newId(m, kind: string, value): number
	local list = m[kind]
	table.insert(list, value)
	return KINDS[kind] * 2 ^ 32 + #list
end
local function byId(m, kind: string, id)
	if type(id) ~= "number" or id // 2 ^ 32 ~= KINDS[kind] or m[kind][id % 2 ^ 32] == nil then
		error(`{tostring(id)} is no id of a {kind} in this mesh`, 3)
	end
	return m[kind][id % 2 ^ 32]
end
local function meshOf(self)
	local d = DATA[self]
	if d.dead then
		error("this EditableMesh has been destroyed", 3)
	end
	return d.mesh
end
local function boxOf(m)
	local a, b = { math.huge, math.huge, math.huge }, { -math.huge, -math.huge, -math.huge }
	for _, v in m.Vertex do
		for k, x in { v.at.X, v.at.Y, v.at.Z } do
			a[k], b[k] = math.min(a[k], x), math.max(b[k], x)
		end
	end
	return a, b
end

local function idsOf(m, kind: string)
	local list = table.create(#m[kind])
	for i in m[kind] do
		list[i] = KINDS[kind] * 2 ^ 32 + i
	end
	return list
end
--- The colours, or the places in the picture, that one corner has in the triangles round it.
local function worn(m, kind: string, id)
	byId(m, "Vertex", id)
	local list = {}
	for _, f in m.Face do
		for k = 1, 3 do
			if f.corners[k] == id and f[kind] and not table.find(list, f[kind][k]) then
				table.insert(list, f[kind][k])
			end
		end
	end
	return list
end
--- What Roblox makes of a mesh that is published. Nobody knows, so nobody may count on it: here the corners come back in another order and all of it lies somewhere else.
--- lose: "Bone" or "Color", what does not come back at all.
local function published(m, lose: string?)
	local n = #m.Vertex
	local function turned(id)
		return if id // 2 ^ 32 == KINDS.Vertex then KINDS.Vertex * 2 ^ 32 + n + 1 - id % 2 ^ 32 else id
	end
	local new = { Vertex = table.create(n), Normal = m.Normal, Color = if lose == "Color" then {} else m.Color, UV = m.UV, Face = table.create(#m.Face), Bone = if lose == "Bone" then {} else m.Bone }
	for i, v in m.Vertex do
		new.Vertex[n + 1 - i] = { at = v.at + v3(0.3, -0.2, 0.1), bones = if lose == "Bone" then nil else v.bones, weights = if lose == "Bone" then nil else v.weights }
	end
	for i, f in m.Face do
		new.Face[i] = { corners = { turned(f.corners[1]), turned(f.corners[2]), turned(f.corners[3]) }, Normal = f.Normal, UV = f.UV, Color = if lose == "Color" then nil else f.Color }
	end
	return new
end

METHODS.EditableMesh = {
	AddBone = function(self, o)
		local m = meshOf(self)
		options("AddBone", o, { Name = "string", ParentId = "number", CFrame = "CFrame", Virtual = "boolean" })
		if o.Name == nil or o.CFrame == nil or #o.Name > 100 then
			error("a bone needs a Name of at most 100 characters and a CFrame", 2)
		end
		check("AddBone", "CFrame", "CFrame", o.CFrame)
		for _, b in m.Bone do
			if b.name == o.Name then
				error(`there is a bone called {o.Name} already`, 2)
			end
		end
		if o.ParentId then
			byId(m, "Bone", o.ParentId)
		end
		return newId(m, "Bone", { name = o.Name, at = o.CFrame })
	end,
	BatchAdd = function(self, attribute, data, more)
		local m = meshOf(self)
		check("BatchAdd", "attr", "MeshAttribute", attribute)
		local kind = attribute.Name
		if more ~= nil and kind ~= "Color" then
			error("only colours take alphas", 2)
		end
		local ids = table.create(#data)
		for i, v in data do
			if typeof(v) ~= TYPE[kind] then
				error(`BatchAdd {kind}: number {i} is a {typeof(v)}`, 2)
			end
			if kind == "Face" then
				if #v ~= 3 or v[1] == v[2] or v[2] == v[3] or v[1] == v[3] then
					error(`BatchAdd Face: number {i} is no triangle`, 2)
				end
				for _, id in v do
					byId(m, "Vertex", id)
				end
				ids[i] = newId(m, "Face", { corners = { v[1], v[2], v[3] } })
			elseif kind == "Vertex" then
				finite(v.X, v.Y, v.Z)
				ids[i] = newId(m, "Vertex", { at = v })
			elseif kind == "Color" then
				finite(v.R, v.G, v.B)
				if more == nil or #more ~= #data or type(more[i]) ~= "number" or more[i] < 0 or more[i] > 1 then
					error(`BatchAdd Color: as many alphas from 0 to 1 as colours, not {tostring(more and more[i])}`, 2)
				end
				ids[i] = newId(m, "Color", { value = v, alpha = more[i] })
			else
				finite(v.X, v.Y)
				ids[i] = newId(m, kind, { value = v })
			end
		end
		if #m.Vertex > 60000 or #m.Face > 20000 then
			error(`{#m.Vertex} corners and {#m.Face} triangles: at most 60,000 and 20,000`, 2)
		end
		return ids
	end,
	BatchSetFaceAttributes = function(self, faces, lists)
		local m = meshOf(self)
		if #faces ~= #lists then
			error("as many lists as faces", 2)
		end
		for i, id in faces do
			local f = byId(m, "Face", id)
			local kind = nil
			for name, k in KINDS do
				if type(lists[i][1]) == "number" and lists[i][1] // 2 ^ 32 == k then
					kind = name
				end
			end
			if #lists[i] ~= 3 or kind == nil or kind == "Face" or kind == "Bone" then
				error(`face {i}: three ids of one kind`, 2)
			end
			for _, a in lists[i] do
				byId(m, kind, a)
			end
			f[kind] = { lists[i][1], lists[i][2], lists[i][3] }
		end
	end,
	SetVertexBones = function(self, id, bones)
		local m = meshOf(self)
		local v = byId(m, "Vertex", id)
		if #bones > 4 then
			error(`{#bones} bones on one corner: at most 4`, 2)
		end
		local seen = {}
		for _, b in bones do
			byId(m, "Bone", b)
			if seen[b] then
				error("a bone twice on one corner", 2)
			end
			seen[b] = true
		end
		v.bones, v.weights = table.clone(bones), nil
	end,
	SetVertexBoneWeights = function(self, id, weights)
		local v = byId(meshOf(self), "Vertex", id)
		if v.bones == nil or #weights ~= #v.bones then
			error("SetVertexBones comes first, with as many bones as weights", 2)
		end
		local sum = 0
		for _, w in weights do
			finite(w)
			if w < 0 then
				error("a weight below 0", 2)
			end
			sum += w
		end
		if math.abs(sum - 1) > 1e-3 then
			error(`weights that add up to {sum}`, 2)
		end
		v.weights = table.clone(weights)
	end,
	GetVertices = function(self)
		return idsOf(meshOf(self), "Vertex")
	end,
	GetBones = function(self)
		return idsOf(meshOf(self), "Bone")
	end,
	GetColors = function(self)
		return idsOf(meshOf(self), "Color")
	end,
	GetPosition = function(self, id)
		return byId(meshOf(self), "Vertex", id).at
	end,
	GetBoneName = function(self, id)
		return byId(meshOf(self), "Bone", id).name
	end,
	GetColor = function(self, id)
		return byId(meshOf(self), "Color", id).value
	end,
	GetUV = function(self, id)
		return byId(meshOf(self), "UV", id).value
	end,
	GetVertexBones = function(self, id)
		return table.clone(byId(meshOf(self), "Vertex", id).bones or {})
	end,
	GetVertexColors = function(self, id)
		return worn(meshOf(self), "Color", id)
	end,
	GetVertexUVs = function(self, id)
		return worn(meshOf(self), "UV", id)
	end,
	FindClosestVertex = function(self, to)
		check("FindClosestVertex", "toThisPoint", "Vector3", to)
		local best, least = nil, math.huge
		for i, v in meshOf(self).Vertex do
			local d = (v.at - to).Magnitude
			if d < least then
				best, least = KINDS.Vertex * 2 ^ 32 + i, d
			end
		end
		return best
	end,
	GetSize = function(self)
		local a, b = boxOf(meshOf(self))
		return v3(b[1] - a[1], b[2] - a[2], b[3] - a[3])
	end,
	GetCenter = function(self)
		local a, b = boxOf(meshOf(self))
		return v3((a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (a[3] + b[3]) / 2)
	end,
	Destroy = function(self)
		DATA[self].dead = true
	end,
}

-- ---------------------------------------------------------------- pictures

--- Bytes of the pictures that can be changed, on a player's machine. OPTIONS.room: how many millions there may be; the server has no such limit.
local painted = 0

METHODS.EditableImage = {
	WritePixelsBuffer = function(self, at, size, bytes)
		wants("Vector2", "position", at)
		wants("Vector2", "size", size)
		wants("buffer", "buffer", bytes)
		local d = DATA[self]
		if d.dead then
			error("this EditableImage has been destroyed", 2)
		end
		if buffer.len(bytes) ~= size.X * size.Y * 4 then
			error(`{buffer.len(bytes)} bytes for {size.X} x {size.Y} pixels of four bytes`, 2)
		end
		local whole = d.values.Size
		if at.X < 0 or at.Y < 0 or at.X + size.X > whole.X or at.Y + size.Y > whole.Y or at.X % 1 ~= 0 or at.Y % 1 ~= 0 then
			error(`{size.X} x {size.Y} pixels at {at.X}, {at.Y} are not all in a picture of {whole.X} x {whole.Y}`, 2)
		end
		Mock.written = (Mock.written or 0) + buffer.len(bytes)
		if size == whole then
			d.pixels, d.shared = bytes, true
			return
		end
		-- What was written in one piece may belong to somebody else as well.
		if d.pixels == nil or d.shared then
			local mine = buffer.create(whole.X * whole.Y * 4)
			if d.pixels then
				buffer.copy(mine, 0, d.pixels)
			end
			d.pixels, d.shared = mine, nil
		end
		for row = 0, size.Y - 1 do
			buffer.copy(d.pixels, ((at.Y + row) * whole.X + at.X) * 4, bytes, row * size.X * 4, size.X * 4)
		end
	end,
	ReadPixelsBuffer = function(self, at, size)
		wants("Vector2", "position", at)
		wants("Vector2", "size", size)
		local d = DATA[self]
		if at.X ~= 0 or at.Y ~= 0 or size ~= d.values.Size then
			error("the stand-in only gives whole pictures", 2)
		end
		local copy = buffer.create(size.X * size.Y * 4)
		if d.pixels then
			buffer.copy(copy, 0, d.pixels)
		end
		return copy
	end,
	Destroy = function(self)
		local d = DATA[self]
		if not d.dead then
			painted -= d.bytes
		end
		d.dead = true
	end,
}

METHODS.EncodingService = {
	Base64Decode = function(_, bytes)
		wants("buffer", "input", bytes)
		return OPTIONS.decode64(bytes)
	end,
	DecompressBuffer = function(_, bytes, algorithm)
		wants("buffer", "input", bytes)
		check("DecompressBuffer", "algorithm", "CompressionAlgorithm", algorithm)
		return OPTIONS.unzstd(bytes)
	end,
}
METHODS.HttpService = {
	JSONEncode = function(_, v)
		return Mock.json(v)
	end,
}

-- ---------------------------------------------------------------- AssetService

--- What yields in Roblox yields here, or a caller that cannot bear it would only be found out in Studio. With OPTIONS.slow as long as others have measured there:
--- https://devforum.roblox.com/t/4541898, post 74.
local SLOW = { bake = 0.1, part = 0.06, look = 1 }
local function yields(what: string?)
	task.wait(if OPTIONS.slow and what then SLOW[what] else 0.02)
end
--- Tests make Roblox refuse things: Mock.refuse.CreateEditableMesh = true.
Mock.refuse = OPTIONS.refuse or {}
Mock.studio = OPTIONS.studio == true
Mock.CFrame, Mock.Vector3, Mock.Enum = CFrame, Vector3, Enum
local assets = {}
local nextAsset = OPTIONS.first or 100000000000000 -- real numbers have that many digits by now

local MAPS = { ColorMap = "Content", MetalnessMap = "Content", NormalMap = "Content", RoughnessMap = "Content", EmissiveMask = "Content" }
local ASSETS = METHODS.AssetService
ASSETS.CreateEditableMesh = function(self, o)
	options("CreateEditableMesh", o, { FixedSize = "boolean" })
	if Mock.refuse.CreateEditableMesh then
		return nil
	end
	local mesh = make("EditableMesh", DATA[self].world, "EditableMesh")
	DATA[mesh].mesh = { Vertex = {}, Normal = {}, Color = {}, UV = {}, Face = {}, Bone = {} }
	return mesh
end
ASSETS.CreateEditableImage = function(self, o)
	options("CreateEditableImage", o, { Size = "Vector2" })
	local size = if o and o.Size then o.Size else v2(512, 512)
	if size.X < 1 or size.Y < 1 or size.X > 1024 or size.Y > 1024 or size.X % 1 ~= 0 or size.Y % 1 ~= 0 then
		error(`a picture of {size.X} x {size.Y}: whole numbers from 1 to 1024`, 2)
	end
	local bytes = if DATA[self].world.side == "client" then size.X * size.Y * 4 else 0
	if Mock.refuse.CreateEditableImage or OPTIONS.room and bytes > 0 and painted + bytes > OPTIONS.room * 1e6 then
		return nil
	end
	painted += bytes
	local image = make("EditableImage", DATA[self].world, "EditableImage")
	DATA[image].values.Size, DATA[image].bytes = size, bytes
	return image
end
--- The mesh in a content, wherever it comes from, or nil.
local function meshIn(what)
	return rawget(what, "mesh") or what.Object and DATA[what.Object].mesh or what.Uri and assets[string.match(what.Uri, "^[^&]+")]
end
--- The picture in a content, wherever it comes from: { size, pixels }, or nil.
local function pictureIn(what)
	if rawget(what, "pixels") then
		return { size = rawget(what, "size"), pixels = rawget(what, "pixels") }
	end
	if what.Uri then
		return assets[string.match(what.Uri, "^[^&]+")] -- a published one
	end
	local d = what.Object and DATA[what.Object]
	return if d and d.pixels then { size = d.values.Size, pixels = d.pixels } else nil
end
ASSETS.CreateEditableMeshAsync = function(self, what, o)
	wants("Content", "content", what)
	options("CreateEditableMeshAsync", o, { FixedSize = "boolean" })
	yields()
	local m = meshIn(what)
	if m == nil or m.Vertex == nil then
		error(`no mesh in this content ({tostring(what.Uri)})`, 2)
	end
	local mesh = make("EditableMesh", DATA[self].world, "EditableMesh")
	DATA[mesh].mesh = m
	return mesh
end
--- A picture that can be changed out of any other: of a published one Roblox lets only its owner have it.
ASSETS.CreateEditableImageAsync = function(self, what, o)
	wants("Content", "content", what)
	options("CreateEditableImageAsync", o, {})
	yields()
	local found = pictureIn(what)
	local image = ASSETS.CreateEditableImage(self, { Size = found.size })
	if image then
		DATA[image].pixels, DATA[image].shared = found.pixels, true
	end
	return image
end
ASSETS.CreateDataModelContentAsync = function(_, what, o)
	wants("Content", "content", what)
	options("CreateDataModelContentAsync", o, {})
	yields("bake")
	if Mock.refuse.CreateDataModelContentAsync then
		return Enum.CreateContentResult.StorageLimitExceeded, nil
	end
	local d = DATA[what.Object]
	local kept = content("Opaque")
	-- A copy: the mesh or picture it was made of may go.
	kept.mesh, kept.travels = d.mesh, true
	if d.mesh == nil then
		if d.pixels == nil then
			error("a picture nobody painted", 2)
		end
		kept.size, kept.pixels = d.values.Size, d.pixels
	end
	return Enum.CreateContentResult.Success, kept
end
ASSETS.CreateMeshPartAsync = function(self, what, o)
	wants("Content", "meshContent", what)
	options("CreateMeshPartAsync", o, { CollisionFidelity = "CollisionFidelity", RenderFidelity = "RenderFidelity", FluidFidelity = "FluidFidelity" })
	yields("part")
	local m = meshIn(what)
	if m == nil or m.Vertex == nil then
		error(`no mesh in this content ({tostring(what.Uri)})`, 2)
	end
	if #m.Face == 0 then
		error("a mesh without triangles", 2)
	end
	local part = make("MeshPart", DATA[self].world, "MeshPart")
	local a, b = boxOf(m)
	local values = DATA[part].values
	values.Size = v3(b[1] - a[1], b[2] - a[2], b[3] - a[3])
	values.CFrame = CFrame.new()
	values.HasSkinnedMesh = #m.Bone > 0
	values.MeshContent = what
	-- The engine puts the origin of a part into the middle of its box. Whoever builds a mesh round another point is told here.
	DATA[part].off = math.max(math.abs(a[1] + b[1]), math.abs(a[2] + b[2]), math.abs(a[3] + b[3])) / 2
	return part
end
--- "Currently, the content parameter only supports EditableImage" (https://devforum.roblox.com/t/4541898, post 130). Pictures that travel need a beta feature of
--- Studio, https://devforum.roblox.com/t/4977713: OPTIONS.mixed = true stands for having ticked it.
ASSETS.CreateSurfaceAppearanceAsync = function(self, o)
	options("CreateSurfaceAppearanceAsync", o, MAPS)
	yields()
	for k, c in o do
		if not c.Object and not OPTIONS.mixed then
			error(`{k}: only a picture that can still be changed`, 2)
		end
	end
	if OPTIONS.mixed then
		yields("look")
	end
	local look = make("SurfaceAppearance", DATA[self].world, "SurfaceAppearance")
	DATA[look].values.Color = Color3.new(1, 1, 1)
	for k, c in o do
		if pictureIn(c) == nil then
			error(`{k}: only a picture that was made and painted here`, 2)
		end
		DATA[look].values[`{k}Content`] = c
	end
	return look
end
ASSETS.CreatePlatformContentAsync = function(_, object, kind, o)
	check("CreatePlatformContentAsync", "assetType", "AssetType", kind)
	options("CreatePlatformContentAsync", o, { Name = "string", Description = "string", CreatorId = "number", CreatorType = "AssetCreatorType", IsPackage = "boolean", UpdateTarget = "Content" })
	yields()
	if not Mock.studio then
		error({ Code = "UnsupportedContext", Message = "never in a running game" })
	end
	local d = DATA[object]
	if not (kind.Name == "Mesh" and d.mesh or kind.Name == "Image" and d.pixels) or o == nil or o.Name == nil or o.UpdateTarget then
		error({ Code = "InvalidArgument", Message = "a mesh, or a picture, and a name", Argument = "object" })
	end
	local trouble = Mock.refuse.CreatePlatformContentAsync and Mock.refuse.CreatePlatformContentAsync(o.Name)
	if trouble then
		error(trouble)
	end
	nextAsset += 1
	local uri = `rbxassetid://{nextAsset}`
	assets[uri] = if d.mesh then published(d.mesh, Mock.refuse.keep) else { pixels = d.pixels, size = d.values.Size }
	table.insert(Mock.published, o.Name)
	return content("Uri", `{uri}&version=1`)
end
Mock.published = {}
--- As if this mesh or picture had been published before, with this number.
function Mock.asset(id, object)
	assets[`rbxassetid://{id}`] = DATA[object].mesh or { pixels = DATA[object].pixels, size = DATA[object].values.Size }
end

-- ---------------------------------------------------------------- copies, and what travels

--- A copy of a thing and all below it. What pointed at something among them points at its copy.
local function copy(self, world, travels: boolean)
	local twins = {}
	local function one(o)
		local d = DATA[o]
		local n = make(d.class.name, world, d.values.Name)
		local e = DATA[n]
		for k, v in d.values do
			if travels and (k == "Transform" or typeof(v) == "Content" and v.Object) then
				error(`{d.class.name}.{k} does not travel from the server to the players`, 0)
			end
			-- An animated offset is not saved, so nobody should count on a copy having it.
			if k ~= "Transform" then
				e.values[k] = v
			end
		end
		e.attributes = table.clone(d.attributes)
		e.off = d.off
		twins[o] = n
		for _, k in d.kids do
			setParent(one(k), DATA[twins[k]], n)
		end
		return n
	end
	local n = one(self)
	for _, t in twins do
		for k, v in DATA[t].values do
			if twins[v] then
				DATA[t].values[k] = twins[v]
			end
		end
	end
	return n
end
METHODS.Instance.Clone = function(self)
	return copy(self, DATA[self].world, false)
end

--- What the server has put into these folders since the start comes to every player. Mock.pass() sees to it ten times a second.
local TRAVELS = { { "ReplicatedStorage", "Models" }, { "ReplicatedStorage", "CamlockPieces" }, { "ReplicatedStorage", "CamlockRest" }, { "ReplicatedStorage", "CamlockSheets" }, { "Workspace", "Camlock" } }
Mock.travelled = 0
function Mock.travel()
	local find = METHODS.ServiceProvider.GetService
	for _, w in worlds do
		if w ~= server then
			DATA[find(w.game, "Workspace")].attributes = table.clone(DATA[find(server.game, "Workspace")].attributes)
			for _, t in TRAVELS do
				local name = t[2]
				local from, to = find(server.game, t[1]), find(w.game, t[1])
				local there, here = childOf(DATA[from], name), childOf(DATA[to], name)
				if there and not here then
					here = make("Folder", w, name)
					setParent(here, DATA[here], to)
				end
				if there then
					DATA[here].attributes = table.clone(DATA[there].attributes)
				end
				for _, k in if there and #DATA[there].kids ~= #DATA[here].kids then DATA[there].kids else {} do
					if childOf(DATA[here], DATA[k].values.Name) == nil then
						local n = copy(k, w, true)
						setParent(n, DATA[n], here)
					end
				end
			end
		end
	end
end

-- ---------------------------------------------------------------- what one would see

--- The world of a bone as the engine has it: what it hangs on, then its CFrame, then its Transform.
local function boneAt(b)
	local d = DATA[b]
	local up = DATA[d.parent]
	local on = if up.class.is.Bone then boneAt(d.parent) else up.values.CFrame
	return on * (d.values.CFrame or CFrame.new()) * (d.values.Transform or CFrame.new())
end
Mock.bone = boneAt
GETTERS.TransformedWorldCFrame = boneAt

--- All parts that hang together with this one by welds inside the same model: a skeleton in one of them moves them all.
local function island(part)
	local model = DATA[part].parent
	local on = { [part] = true }
	local grew = true
	while grew do
		grew = false
		for _, w in METHODS.Instance.GetDescendants(model) do
			local v = DATA[w].values
			if DATA[w].class.name == "WeldConstraint" and v.Enabled ~= false and v.Part0 and v.Part1 and (on[v.Part0] ~= nil) ~= (on[v.Part1] ~= nil) then
				on[v.Part0], on[v.Part1] = true, true
				grew = true
			end
		end
	end
	return on
end

--- Where the corners of a mesh are now: { at, normal, uv: numbers in a row for each corner of each triangle, tint, look }.
function Mock.skinned(part)
	local d = DATA[part]
	local m = meshIn(d.values.MeshContent)
	assert(d.off < 2e-3, `{d.values.Name}: the mesh is {d.off} beside the middle of its box`)
	local bones = {}
	if #m.Bone > 0 then
		local found = {}
		for p in island(part) do
			assert(childOf(DATA[p], DATA[p].values.Name) == nil)
			for _, b in METHODS.Instance.GetDescendants(p) do
				if DATA[b].class.name == "Bone" then
					found[DATA[b].values.Name] = b
				end
			end
		end
		for i, b in m.Bone do
			assert(found[b.name], `{d.values.Name}: there is no bone called {b.name} in this model`)
			bones[i] = boneAt(found[b.name]) * b.at:Inverse()
		end
	end
	local size = d.values.Size
	local a, z = boxOf(m)
	local stretch = v3(size.X / math.max(1e-9, z[1] - a[1]), size.Y / math.max(1e-9, z[2] - a[2]), size.Z / math.max(1e-9, z[3] - a[3]))
	local places = table.create(#m.Vertex)
	for i, v in m.Vertex do
		if #m.Bone > 0 then
			assert(v.weights, `{d.values.Name}: corner {i} hangs on nothing`)
			local x, y, w = 0, 0, 0
			for k, id in v.bones do
				local p = bones[id % 2 ^ 32]:PointToWorldSpace(v.at)
				local s = v.weights[k]
				x, y, w = x + p.X * s, y + p.Y * s, w + p.Z * s
			end
			places[i] = { x, y, w }
		else
			local p = d.values.CFrame:PointToWorldSpace(v3(v.at.X * stretch.X, v.at.Y * stretch.Y, v.at.Z * stretch.Z))
			places[i] = { p.X, p.Y, p.Z }
		end
	end
	local out = { places = places, at = {}, normal = {}, uv = {}, name = d.values.Name }
	for _, f in m.Face do
		assert(f.Normal and f.UV, "a triangle without normals or places in the picture")
		for k = 1, 3 do
			local vi = f.corners[k] % 2 ^ 32
			local n = m.Normal[f.Normal[k] % 2 ^ 32].value
			local uv = m.UV[f.UV[k] % 2 ^ 32].value
			local world = Vector3.zero
			if #m.Bone > 0 then
				local v = m.Vertex[vi]
				for q, id in v.bones do
					world += (bones[id % 2 ^ 32].Rotation:PointToWorldSpace(n)) * v.weights[q]
				end
			else
				world = d.values.CFrame.Rotation:PointToWorldSpace(n)
			end
			local p = places[vi]
			table.insert(out.at, vi)
			for _, x in { world.X, world.Y, world.Z } do
				table.insert(out.normal, x)
			end
			table.insert(out.uv, uv.X)
			table.insert(out.uv, uv.Y)
			assert(p)
		end
	end
	return out
end

--- The same as bytes: per corner of each triangle eight floats (place, normal, picture), for tests and pictures.
function Mock.drawn(part): buffer
	local s = Mock.skinned(part)
	local b = buffer.create(#s.at * 32)
	for i, v in s.at do
		local o = (i - 1) * 32
		local p = s.places[v]
		for k = 1, 3 do
			buffer.writef32(b, o + (k - 1) * 4, p[k])
			buffer.writef32(b, o + (k + 2) * 4, s.normal[(i - 1) * 3 + k])
		end
		buffer.writef32(b, o + 24, s.uv[i * 2 - 1])
		buffer.writef32(b, o + 28, s.uv[i * 2])
	end
	return b
end

--- The colours of its corners, one byte each for red, green, blue and alpha, in the order of Mock.drawn; nil if nobody gave them any.
function Mock.tinted(part): buffer?
	local m = meshIn(DATA[part].values.MeshContent)
	if #m.Color == 0 then
		return nil
	end
	local b = buffer.create(#m.Face * 12)
	for i, f in m.Face do
		for k = 1, 3 do
			local c = m.Color[f.Color[k] % 2 ^ 32]
			for n, x in { c.value.R, c.value.G, c.value.B, c.alpha } do
				buffer.writeu8(b, (i - 1) * 12 + (k - 1) * 4 + n - 1, math.round(x * 255))
			end
		end
	end
	return b
end

--- The pictures and the tint of a mesh: { color, rough, metal, glow: { width, height, bytes }, tint: { r, g, b }, mode, shine }. A picture that hangs on
--- the part itself, without a SurfaceAppearance, has the mode "Corners": the colours of the corners tint it.
function Mock.painted(part)
	local look = METHODS.Instance.FindFirstChildOfClass(part, "SurfaceAppearance")
	local function picture(c)
		local own = c and pictureIn(c)
		return if own then { own.size.X, own.size.Y, own.pixels } else nil
	end
	if look == nil then
		local c, hung = DATA[part].values.Color, DATA[part].values.TextureContent
		return if hung then { color = picture(hung), tint = { c.R, c.G, c.B }, mode = "Corners" } else nil
	end
	local v = DATA[look].values
	local tint = v.Color or Color3.new(1, 1, 1) -- white, unless the file or a script says something else
	return { color = picture(v.ColorMapContent), rough = picture(v.RoughnessMapContent), metal = picture(v.MetalnessMapContent), glow = picture(v.EmissiveMaskContent), shine = v.EmissiveStrength, tint = { tint.R, tint.G, tint.B }, mode = if v.AlphaMode then v.AlphaMode.Name else "Overlay" }
end

