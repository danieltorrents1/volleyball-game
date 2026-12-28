--!nonstrict
-- Publishes what is packed in the place, once: every mesh and every picture of the people, the weapons, the fox, the town and the boards becomes an asset of its own
-- with a number. From then on the place only holds the numbers, and Roblox brings the models to the players by itself, quickly and in sizes that fit their machine.
-- Two things are left out. Cuts: nothing that has to do with wounds is ever uploaded, the game makes that itself. And the clothes from the shops, which are sewn
-- together while people play: docs/ROBLOX-BUILD.md, "Publishing", says what is open there.
--
-- What to type, in the folder of the project, with Studio installed and signed in once:      node tools/roblox/evening.mjs --publish
--
-- It writes the place, lets Studio run this script over it, takes the numbers over into tools/roblox/assets.json and writes the place anew. If it stops in the middle
-- (no network, too many uploads for today), type the same line again later: whatever has a number by then is no longer packed, so nothing is uploaded twice. The same
-- goes for clothes and streets that are changed or new: only they are uploaded again.
-- By hand: write the place (place.mjs London.rbxlx --town), open it, paste this text into Studio's command bar, save the Output as publish.log, then
-- "node tools/roblox/pack.mjs --numbers publish.log" and "node tools/roblox/place.mjs London.rbxlx --town --wear none".
--
-- No page says whether Roblox keeps everything that is in a mesh. So the first one with bones, the first with colours in its corners and the first pictures are fetched
-- back and compared before the rest goes up. If something is missing it stops there.

--- Does the game belong to a group? Then its number has to stand here, or the game may not use what is uploaded.
local GROUP: number? = nil
local TRIES = 6

-- One moment, so that the place is open before it is read.
task.wait()

local AssetService = game:GetService("AssetService")
local Place = game:GetService("ReplicatedStorage").Place
local Pack = require(Place.pack)

local pack = Pack.here()
local folder = game:GetService("ServerStorage"):FindFirstChild("Town")
local town = folder and Pack.open(folder)
if pack == nil and town == nil then
	error("There is nothing packed in this place. Was it made with tools/roblox/place.mjs, and is it the right file?")
end

local sent, had, missing = 0, 0, {}
local halt, spoilt = nil, nil -- why nothing goes up any more; what Roblox did not keep

--- What went wrong, in words, and how long to wait before the next try: nil = no use trying again.
local function trouble(e, try: number): (string, number?)
	if type(e) ~= "table" then
		return tostring(e), nil
	end
	local text = `{e.Code}: {e.Message or e.Reason or e.Argument or "no reason given"}`
	if e.Code == "RateLimited" then
		return text, math.max(1, tonumber(e.RetryAfter) or 60)
	elseif e.Code == "UploadFailed" and e.Retryable ~= false then
		return text, 2 ^ try
	elseif e.Code == "UnsupportedContext" or e.Code == "NotAllowed" or e.Code == "PermissionDenied" then
		-- The next one would be refused as well.
		halt = text
	end
	return text, nil
end

--- What a corner of a mesh has, and how to see whether it still has it.
local OF_CORNERS = {
	bones = { "GetVertexBones", "GetBoneName", function(a, b)
		return a == b
	end },
	colours = { "GetVertexColors", "GetColor", function(a, b)
		return math.max(math.abs(a.R - b.R), math.abs(a.G - b.G), math.abs(a.B - b.B)) < 0.03
	end },
	["places in the picture"] = { "GetVertexUVs", "GetUV", function(a, b)
		return (a - b).Magnitude < 0.003
	end },
}

--- Which corners of mesh a are not the same in b, in words, or nil. Roblox may have moved it and put its corners in another order, so it goes by where they are.
local function differs(a, b): string?
	local shift, size = b:GetCenter() - a:GetCenter(), a:GetSize()
	if (b:GetSize() - size).Magnitude > 0.01 * size.Magnitude then
		return `{b:GetSize()} studs big instead of {size}`
	end
	local corners = a:GetVertices()
	for what, how in OF_CORNERS do
		local had, has = 0, 0
		for i = 1, #corners, math.max(1, #corners // 100) do
			local mine = a[how[1]](a, corners[i])
			if #mine > 0 then
				had += 1
				for _, id in b[how[1]](b, b:FindClosestVertex(a:GetPosition(corners[i]) + shift)) do
					if how[3](a[how[2]](a, mine[1]), b[how[2]](b, id)) then
						has += 1
						break
					end
				end
			end
		end
		if has < had / 2 then
			return `{what}: {has} of {had} corners still have theirs`
		end
	end
	return nil
end

--- The same for two pictures. The fourth number of a dot says how much of the colour of the clothes it takes.
local function faded(a, b): string?
	if a.Size ~= b.Size then
		return `{b.Size} dots instead of {a.Size}`
	end
	local was, is = a:ReadPixelsBuffer(Vector2.zero, a.Size), b:ReadPixelsBuffer(Vector2.zero, a.Size)
	local off, n, step = { 0, 0 }, 0, math.max(1, buffer.len(was) // 4 // 5000)
	for i = 0, buffer.len(was) - 4, 4 * step do
		n += 1
		for k = 0, 3 do
			local o = if k < 3 then 1 else 2
			off[o] += math.abs(buffer.readu8(was, i + k) - buffer.readu8(is, i + k)) / (if k < 3 then 3 else 1)
		end
	end
	return if off[1] > 20 * n then "colours" elseif off[2] > 20 * n then "how much of the colour of the clothes each dot takes (alpha)" else nil
end

--- Is a published thing still what it was? Looks at the first of each kind only. Gives back what is missing, or nil.
local proven = {}
local function missed(object, there: Content, name: string): string?
	local kinds, new = {}, false
	if object:IsA("EditableMesh") then
		kinds = { bones = #object:GetBones() > 0, colours = #object:GetColors() > 0 }
	else
		kinds = { picture = true, clothes = string.find(name, " color$") ~= nil and string.find(name, "arms") == nil }
	end
	for kind, has in kinds do
		new = new or has and not proven[kind]
		proven[kind] = proven[kind] or has
	end
	if not new then
		return nil
	end
	local back, why = nil, nil
	for try = 1, 4 do -- it may take some seconds until it is there
		local ok, got = pcall(function()
			return if object:IsA("EditableMesh") then AssetService:CreateEditableMeshAsync(there) else AssetService:CreateEditableImageAsync(there)
		end)
		if ok and got then
			back = got
			break
		end
		why = got
		task.wait(3 * try)
	end
	if back == nil then
		warn(`{name} is published but cannot be fetched back ({why}): nobody has checked whether Roblox keeps its bones and colours. Look at it in Studio.`)
		return nil
	end
	local lost = if object:IsA("EditableMesh") then differs(object, back) else faded(object, back)
	back:Destroy()
	if lost == nil then
		print(`{name} fetched back: it is the same.`)
	end
	return lost
end

--- Uploads one thing and says its number at once: then it is not lost if the next one ends everything. from: what the model was made of when it had these pieces,
--- called: what people read in their list of assets.
local function one(model: string, from: string, piece: string, called: string, kind, make)
	if halt then
		return
	end
	local name = `London {called}`
	local options = { Name = name, Description = "Made by a script of the game" }
	if GROUP then
		options.CreatorId = GROUP
		options.CreatorType = Enum.AssetCreatorType.Group
	end
	local ok, object = pcall(make)
	if not ok then
		table.insert(missing, `{name}: {object}`)
		return
	end
	for try = 1, TRIES do
		local done, answer = pcall(AssetService.CreatePlatformContentAsync, AssetService, object, kind, options)
		-- The number stays text: it can have more digits than print would show.
		local id = done and string.match(answer.Uri or "", "^rbxassetid://(%d+)")
		if id then
			local fine, lost = pcall(missed, object, answer, name)
			if not fine then
				warn(`{name}: not compared with what Roblox has: {lost}`)
			elseif lost then
				table.insert(missing, `{name}: Roblox has it, but not as it was, {lost}`)
				spoilt = lost
				halt = lost
				break
			end
			sent += 1
			print(`PUBLISHED \{"model":"{model}","from":"{from}","piece":"{piece}","id":{id}\}`)
			break
		end
		local text, wait = trouble(if done then "an answer without a number" else answer, try)
		if wait == nil or try == TRIES then
			table.insert(missing, `{name}: {text}`)
			break
		end
		print(`{name}: {text}. Next try in {math.ceil(wait)} s.`)
		task.wait(wait)
	end
	object:Destroy()
end

-- Whoever and whatever has bones, and the weapons.
local names = if pack then table.clone(pack.index.people) else {}
for _, more in { "arms", "fox" } do -- the fox first: it has bones and colours, so a single upload tells whether Roblox keeps both
	if pack and pack.index[more] then
		table.insert(names, 1, more)
	end
end
for _, model in names do
	local about = Pack.about(pack, model)
	if about.done then
		had += 1
		continue
	end
	local pieces = Pack.pieces(about)
	local order = {}
	for piece, what in pieces do
		if piece ~= "cut" and not what.id then
			table.insert(order, piece)
		end
	end
	table.sort(order)
	local rest = about.joints and Pack.joints(pack.index, about)
	local bytes = #order > 0 and Pack.read(pack, about.body)
	for _, piece in order do
		one(model, about.from, piece, `{model} {(string.gsub(piece, "_", " "))}`, Enum.AssetType.Mesh, function()
			return Pack.mesh(about, bytes, pieces[piece], about.joints, rest)
		end)
	end
	for _, map in { "color", "rough", "metal" } do
		local lump = about[map]
		if lump and not lump.id then
			one(model, about.from, map, `{model} {map}`, Enum.AssetType.Image, function()
				return Pack.picture(lump.px, Pack.read(pack, lump))
			end)
		end
	end
end

-- The town. Each of its things goes by what is in it (`key`, see packTown in town.mjs), so that what has not changed keeps its number: "each".
if town then
	local Scenery = require(Place.scenery)
	local before, seen = sent + #missing, {}
	local function piece(what, called: string, kind, make)
		if what.key and not seen[what.key] then
			seen[what.key] = true
			one("town", "each", what.key, `town {called}`, kind, make)
		end
	end
	for name, sheet in town.index.sheets do
		for which, lump in { [""] = sheet, [" glow"] = sheet.glow } do
			piece(lump, `picture {name}{which}`, Enum.AssetType.Image, function()
				return Pack.picture(lump.px, Pack.read(town, lump))
			end)
		end
	end
	for _, what in town.index.meshes do
		piece(what, what.name, Enum.AssetType.Mesh, function()
			return Scenery.mesh(town, what)
		end)
	end
	if sent + #missing == before and not halt then
		had += 1
	end
end

-- The small pictures of the boards: signs, food, faces, clothes on their hangers.
local art = Place:FindFirstChild("boardart")
local Art = art and require(art)
if Art and Art.id ~= "" then
	had += 1
elseif Art then
	one("boards", "each", Art.key, "small pictures", Enum.AssetType.Image, function()
		return Art.sheet().image.Object
	end)
end

for _, m in missing do
	warn(`Not published: {m}`)
end
if spoilt then
	warn(`Stopped: Roblox does not keep everything ({spoilt}). What to do about it: docs/ROBLOX-BUILD.md, "Publishing".`)
elseif halt then
	warn(`Roblox lets nobody publish here ({halt}). Is Studio signed in, is the place open for editing and not running, and does the game belong to a group (then GROUP at the top of publish.luau)?`)
end
print(`{sent} published now, {had} models had all their numbers before, {#missing} not published{if #missing > 0 or halt then ": type the same line again" else ""}.`)
