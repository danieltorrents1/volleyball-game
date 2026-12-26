--!nonstrict
-- Makes real models out of what tools/roblox/pack.mjs wrote: meshes with bones, and their pictures. body.luau and armoury.luau use them.
--
-- The server makes the meshes, once, a little in every frame, and lays them into ReplicatedStorage.Models, from where they reach the
-- players by themselves. The pictures are painted on every player's own machine, in the colours of whoever is there: made lasting like
-- those of the town (scenery.luau) they would travel too, but there are far more mixtures than anybody meets. If Roblox refuses
-- anything, that one model is missing and the plain parts of people.luau and arms.luau stay: nothing here ever stops the game.
--
-- What goes where: ServerStorage.Pack has the numbers of the meshes, ReplicatedStorage.Pack the index and the pictures. Models that have
-- been published (publish.luau) come by their number instead, and their pictures stand ready in ReplicatedStorage.Looks.
local AssetService = game:GetService("AssetService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Pack = {}

--- Seconds of a frame that may go into this. While it loads nobody fights yet; a player's machine has the title screen up.
local SHARE = 0.006
--- Whatever has not come after so many seconds does not come any more.
Pack.PATIENCE = 90

local BYTES = 21 -- of a corner with joints, 13 of one without: see Pool in pack.mjs

local since = 0
--- Goes on with it in the next frame if this one has done enough.
local function breathe()
	if os.clock() - since > SHARE then
		task.wait()
		since = os.clock()
	end
end
Pack.breathe = breathe

-- ---------------------------------------------------------------- reading

--- The scripts of pack.mjs that lie in these folders, or nil if there is no index among them.
function Pack.open(...)
	local pack = { scripts = {} }
	for _, folder in { ... } do
		for _, s in folder:GetChildren() do
			pack.scripts[s.Name] = s
		end
	end
	if pack.scripts.index == nil then
		return nil
	end
	pack.index = require(pack.scripts.index)
	return pack
end

--- What there is to say about a model: a person by the key of their look, or "arms" for all weapons. nil if it is not here.
function Pack.about(pack, name: string)
	local s = pack.scripts[`{name}_about`]
	-- An outfit somebody has put together: tailor.luau knows it by its name.
	return if s then require(s) elseif Pack.sew then Pack.sew(pack, name) else nil
end

--- What lies packed here, on this side of the game.
function Pack.here()
	local folders = {}
	local shared = ReplicatedStorage:FindFirstChild("Pack")
	if shared then
		table.insert(folders, shared)
	end
	-- For players there is nothing in here.
	local own = game:GetService("ServerStorage"):FindFirstChild("Pack")
	if own then
		table.insert(folders, own)
	end
	return Pack.open(table.unpack(folders))
end

--- One lump of bytes: lump = { size, pieces } from the index.
function Pack.read(pack, lump): buffer
	if lump.make then
		return lump.make()
	end
	local text = {}
	for i, name in lump.pieces do
		text[i] = require(pack.scripts[name])
	end
	local Encoding = game:GetService("EncodingService")
	local bytes = Encoding:DecompressBuffer(Encoding:Base64Decode(buffer.fromstring(table.concat(text))), Enum.CompressionAlgorithm.Zstd)
	assert(buffer.len(bytes) == lump.size, `{lump.pieces[1]} is broken: {buffer.len(bytes)} bytes instead of {lump.size}`)
	return bytes
end

-- ---------------------------------------------------------------- how a body hangs together

--- Every bone at rest, in studs, measured from the root part, which looks where the person looks.
function Pack.bones(index): { CFrame }
	local rest = {}
	for i, b in index.bones do
		rest[i] = CFrame.new(b[3], b[4], b[5], b[6], b[7], b[8], b[9])
	end
	return rest
end

local function boneCalled(index, name: string): number
	for i, b in index.bones do
		if b[1] == name then
			return i
		end
	end
	error(`no bone called {name}`)
end

--- The joints of one person at rest, in the same measure. See packPerson in pack.mjs for what kinds there are.
function Pack.joints(index, about): { CFrame }
	local bones = Pack.bones(index)
	local head = bones[boneCalled(index, "Head")]
	local rest = {}
	for j, joint in about.joints do
		if joint.at then
			-- The fox: not a person's bone.
			rest[j] = CFrame.new(joint.at[1], joint.at[2], joint.at[3])
		elseif joint.bone then
			rest[j] = bones[joint.bone]
		elseif joint.face then
			-- Without a turn of its own, so that the moves of a face can be written into it as they are.
			rest[j] = CFrame.new(head.Position)
		else
			-- In the middle of the cut, with z along the axis round which it folds.
			local lid = about.lids[joint.lid]
			local z = Vector3.new(lid.out[1], lid.out[2], lid.out[3]).Unit
			local x = (if math.abs(z.Y) > 0.7 then Vector3.xAxis else Vector3.yAxis):Cross(z).Unit
			rest[j] = CFrame.fromMatrix(Vector3.new(lid.mid[1], lid.mid[2], lid.mid[3]), x, z:Cross(x), z)
		end
	end
	return rest
end

-- ---------------------------------------------------------------- meshes

--- The corners of a lump as functions of their number (from 0), and where its triangles begin.
local function corners(about, bytes: buffer, skinned: boolean)
	local n, box = about.n, about.box
	local function sixteen(from: number, i: number): number
		return buffer.readu16(bytes, from + i * 2) / 65535
	end
	return {
		place = function(i: number): Vector3
			return Vector3.new(box[1] + sixteen(0, i) * box[4], box[2] + sixteen(2 * n, i) * box[5], box[3] + sixteen(4 * n, i) * box[6])
		end,
		normal = function(i: number): Vector3
			return Vector3.new(buffer.readi8(bytes, 6 * n + i), buffer.readi8(bytes, 7 * n + i), buffer.readi8(bytes, 8 * n + i)).Unit
		end,
		uv = function(i: number): Vector2
			return Vector2.new(sixteen(9 * n, i), sixteen(11 * n, i))
		end,
		triangles = (if skinned then BYTES else 13) * n,
	}
end

--- One mesh of a lump. what = { from, count, mid } from the index; rest, joints: of Pack.joints and the index, for people only.
--- Its corners are measured from the middle of its own box, and so are its bones: then it is all the same where Roblox puts its origin.
function Pack.mesh(about, bytes: buffer, what, joints, rest)
	local mesh = AssetService:CreateEditableMesh()
	if mesh == nil then
		error("no room for another mesh")
	end
	local n = about.n
	local read = corners(about, bytes, joints ~= nil)
	local mid = Vector3.new(what.mid[1], what.mid[2], what.mid[3])
	local number, order = {}, {}
	local faces = table.create(what.count // 3)
	for t = 0, what.count - 1, 3 do
		local face = {}
		for k = 0, 2 do
			local v = buffer.readu16(bytes, read.triangles + (what.from + t + k) * 2)
			if number[v] == nil then
				table.insert(order, v)
				number[v] = #order
			end
			face[k + 1] = number[v]
		end
		table.insert(faces, face)
	end
	breathe()
	local places, normals, uvs = table.create(#order), table.create(#order), table.create(#order)
	for i, v in order do
		places[i], normals[i], uvs[i] = read.place(v) - mid, read.normal(v), read.uv(v)
	end
	local vertexIds = mesh:BatchAdd(Enum.MeshAttribute.Vertex, places)
	local normalIds = mesh:BatchAdd(Enum.MeshAttribute.Normal, normals)
	local uvIds = mesh:BatchAdd(Enum.MeshAttribute.UV, uvs)
	breathe()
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
	if about.dyes then
		-- No picture: every corner has its colour.
		local colours, clear = table.create(#about.colours), table.create(#about.colours, 1)
		for i, c in about.colours do
			colours[i] = Color3.fromHex(c)
		end
		local ids, dyes = mesh:BatchAdd(Enum.MeshAttribute.Color, colours, clear), table.create(#order)
		for i, v in order do
			dyes[i] = ids[tonumber(string.sub(about.dyes, v + 1, v + 1)) :: number + 1]
		end
		mesh:BatchSetFaceAttributes(faceIds, through(dyes))
	end
	breathe()
	if joints then
		local bones = {}
		for i, v in order do
			local ids, shares, sum = {}, {}, 0
			for k = 0, 3 do
				local j = buffer.readu8(bytes, (13 + k) * n + v)
				if j > 0 then
					if bones[j] == nil then
						bones[j] = mesh:AddBone({ Name = joints[j].name, CFrame = rest[j] - mid })
					end
					local w = buffer.readu8(bytes, (17 + k) * n + v)
					table.insert(ids, bones[j])
					table.insert(shares, w)
					sum += w
				end
			end
			for k, w in shares do
				shares[k] = w / sum
			end
			mesh:SetVertexBones(vertexIds[i], ids)
			mesh:SetVertexBoneWeights(vertexIds[i], shares)
			if i % 64 == 0 then
				breathe()
			end
		end
	end
	return mesh
end

--- A part for a mesh, or for the number of a published one. It weighs nothing and nobody can touch it: the rules know where a body is.
function Pack.part(mesh, name: string, id: number?): MeshPart
	local content
	if id then
		content = Content.fromAssetId(id)
	else
		local result
		result, content = AssetService:CreateDataModelContentAsync(Content.fromObject(mesh))
		mesh:Destroy()
		if result ~= Enum.CreateContentResult.Success then
			error(`{name}: {result.Name}`)
		end
	end
	local part = AssetService:CreateMeshPartAsync(content, { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise })
	part.Name = name
	part.Massless = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	return part
end

--- The names of the meshes of a model and what is said about each: near_skin, near_cloth, ..., cut for a person, bat_1 for a weapon.
Pack.SIZES = { "near", "mid", "far" }
function Pack.pieces(about)
	local list = {}
	for _, l in about.levels or {} do
		for _, side in { "skin", "cloth" } do
			if l[side] then
				list[`{Pack.SIZES[l.level + 1]}_{side}`] = l[side]
			end
		end
	end
	list.cut = about.cut
	for key, w in about.list or {} do
		for i, what in w.meshes do
			list[`{key}_{i}`] = what
		end
	end
	return list
end

-- ---------------------------------------------------------------- the server

--- Lays every model into ReplicatedStorage.Models as soon as it is done: one folder each, with the number of its parts as an attribute.
--- At the end that folder says itself that nothing more will come. wanted: a function that says which people are needed now (a list of
--- keys): they come first. It takes its time, so call it with task.spawn. Returns what went wrong, for the log.
function Pack.serve(wanted)
	local pack = Pack.here()
	local wrong = {}
	if pack == nil then
		return wrong
	end
	local index = pack.index
	local models = Instance.new("Folder")
	models.Name = "Models"
	models.Parent = ReplicatedStorage
	local began = os.clock()
	local function lay(name: string, make)
		if os.clock() - began > Pack.PATIENCE then
			table.insert(wrong, `{name}: too late`)
			return
		end
		since = os.clock()
		local folder = Instance.new("Folder")
		folder.Name = name
		local ok, message = pcall(make, folder)
		if ok then
			folder:SetAttribute("parts", #folder:GetChildren())
			folder.Parent = models
		else
			table.insert(wrong, `{name}: {message}`)
			folder:Destroy()
		end
		task.wait()
	end
	local function fill(name: string, folder)
		local about = Pack.about(pack, name)
		local bytes = if about.done then nil else Pack.read(pack, about.body)
		local rest = about.joints and Pack.joints(index, about)
		for title, what in Pack.pieces(about) do
			-- Cuts lie in a lump of their own: they are always made here, also when all the rest has been published.
			local whole = if title == "cut" then what else about
			local from = if title == "cut" then Pack.read(pack, about.cuts) else bytes
			Pack.part(if what.id then nil else Pack.mesh(whole, from, what, about.joints, rest), title, what.id).Parent = folder
		end
	end
	-- The weapons first: everybody sees them, and there are few. Then whoever is there, or has come in the meantime.
	local todo = table.clone(index.people)
	if index.fox then
		table.insert(todo, 1, "fox")
	end
	if index.arms then
		table.insert(todo, 1, "arms")
	end
	while todo[1] do
		local pick = 1
		if todo[1] ~= "arms" and todo[1] ~= "fox" then
			for _, key in if wanted then wanted() else {} do
				local at = table.find(todo, key)
				if at then
					pick = at
					break
				end
			end
		end
		local name = table.remove(todo, pick) :: string
		lay(name, function(folder)
			fill(name, folder)
		end)
	end
	models:SetAttribute("whole", true)
	for _, w in wrong do
		warn(`A model stays a plain one: {w}`)
	end
	return wrong
end

-- ---------------------------------------------------------------- the players

--- A picture out of bytes, four to a pixel.
function Pack.picture(px, bytes: buffer)
	local size = Vector2.new(px[1], px[2])
	local image = AssetService:CreateEditableImage({ Size = size })
	if image == nil then
		error("no room for another picture")
	end
	image:WritePixelsBuffer(Vector2.zero, size, bytes)
	return image
end

--- One of the lumps of pixels as something a SurfaceAppearance takes.
function Pack.image(pack, lump)
	return Content.fromObject(Pack.picture(lump.px, Pack.read(pack, lump)))
end

local asked = os.clock()
--- Has this model come from the server, with all that belongs to it? Returns its folder; or nil, and whether it may still come.
function Pack.come(name: string): (Folder?, boolean)
	local models = ReplicatedStorage:FindFirstChild("Models")
	local folder = models and models:FindFirstChild(name)
	local parts = folder and folder:GetAttribute("parts")
	if parts and #folder:GetChildren() >= parts then
		return folder, true
	end
	local over = models and models:GetAttribute("whole") and folder == nil
	return nil, not over and os.clock() - asked < Pack.PATIENCE
end

return Pack
