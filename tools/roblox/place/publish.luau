--!nonstrict
-- Publishes the packed people and weapons, once: every mesh and every picture becomes an asset of its own with a number. From then on the
-- place only holds the numbers, and Roblox brings the models to the players by itself, quickly and in sizes that fit their machine.
-- Cuts are left out: nothing that has to do with wounds is ever uploaded, the game makes that itself.
--
-- What to type, in the folder of the project, with Studio installed and signed in once (<Studio> is the folder of RobloxStudioBeta.exe,
-- on Windows somewhere in %LOCALAPPDATA%\Roblox\Versions):
--
--   node tools/roblox/place.mjs london.rbxlx
--   <Studio>\RobloxStudioBeta.exe --task RunScript --localPlaceFile london.rbxlx --runScriptFile tools\roblox\place\publish.luau --outputFile publish.log --quitAfterExecution
--   node tools/roblox/pack.mjs --numbers publish.log
--   node tools/roblox/place.mjs london.rbxlx
--
-- If it stops in the middle (no network, too many uploads for today), type the same four lines again later: whatever has a number by then
-- is no longer packed, so nothing is uploaded twice. The same goes for clothes that are changed or new: only they are uploaded again.
-- It also works without the command line: open the place, paste this text into Studio's command bar, and save the output as publish.log.

--- Does the game belong to a group? Then its number has to stand here, or the game may not use what is uploaded.
local GROUP: number? = nil
local TRIES = 6

-- One moment, so that the place is open before it is read.
task.wait()

local AssetService = game:GetService("AssetService")
local Pack = require(game:GetService("ReplicatedStorage").Place.pack)

local pack = Pack.here()
if pack == nil then
	error("There is nothing packed in this place. Was it made with tools/roblox/place.mjs, and is it the right file?")
end

local lines = {} -- model -> its numbers as text, for the last line
local sent, had, missing = 0, 0, {}
local halt = nil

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

--- Uploads one thing and says its number at once: then it is not lost if the next one ends everything.
local function one(model: string, from: string, piece: string, kind, make)
	if halt then
		return
	end
	local name = `London {model} {(string.gsub(piece, "_", " "))}`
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
			sent += 1
			lines[model] = lines[model] or { `"from":"{from}"` }
			table.insert(lines[model], `"{piece}":{id}`)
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

local names = table.clone(pack.index.people)
if pack.index.arms then
	table.insert(names, 1, "arms")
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
		one(model, about.from, piece, Enum.AssetType.Mesh, function()
			return Pack.mesh(about, bytes, pieces[piece], about.joints, rest)
		end)
	end
	for _, map in { "color", "rough", "metal" } do
		local lump = about[map]
		if lump and not lump.id then
			one(model, about.from, map, Enum.AssetType.Image, function()
				return Pack.picture(lump.px, Pack.read(pack, lump))
			end)
		end
	end
end

local all = {}
for _, model in names do
	if lines[model] then
		table.insert(all, `"{model}":\{{table.concat(lines[model], ",")}\}`)
	end
end
print(`NUMBERS \{{table.concat(all, ",")}\}`)
for _, m in missing do
	warn(`Not published: {m}`)
end
if halt then
	warn(`Roblox lets nobody publish here ({halt}). Is Studio signed in, is the place open for editing and not running, and does the game belong to a group (then GROUP at the top of publish.luau)?`)
end
print(`{sent} published now, {had} models had all their numbers before, {#missing} not published{if #missing > 0 or halt then ": type the same lines again" else ""}.`)
