--!nonstrict
-- How the game really runs, for whoever goes on with it and cannot see it, as a rule an AI: a block of lines in the Output of Roblox Studio, one from the server and
-- one from the player's machine, half a minute after they have walked out and once more some minutes later. Whoever wants another one types into Studio's command
-- bar while the game runs:
--
--   workspace:SetAttribute("Report", os.clock())
--
-- Only in Studio. In a game Report.on is false, and nothing here measures, remembers or writes anything. No other script asks this one for anything either: it looks
-- on, and what it cannot find it says so.
local LogService = game:GetService("LogService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Stats = game:GetService("Stats")
local Settings = require(script.Parent.settings) :: any

local STUDS = 1 / 0.28 -- in a metre, as in parts.luau
local LOOKS = 0.25 -- seconds between two looks at whether something has come
local LASTS = 20 -- seconds that are measured before the first block is written: neither the loading nor the title
local LATER = 180 -- seconds until the second one
local STUCK = 90 -- seconds on the title after which there is a block anyway: perhaps something is wrong there
local SLOW = 1 / 30 -- seconds: a frame that took longer than this is seen by everybody
local QUOTES = 8 -- yellow and red lines that are repeated here, and how many letters of each
local LETTERS = 260

local Report = { on = RunService:IsStudio() }

local began = os.clock()
local lines: { { name: string, say: () -> string } } = {}
local meters: { any } = {}
local awaited: { any } = {}
local due: { number } = { began + STUCK } -- when to write
local fresh: number? = nil -- when to forget what has been measured so far

--- A line of the report. say(): how it stands at the moment in which the report is written.
function Report.line(name: string, say: () -> string)
	if Report.on then
		table.insert(lines, { name = name, say = say })
	end
end

--- Something that comes some time after the start: after how many seconds. is(): is it here? more(): what else there is to say about it then.
function Report.when(name: string, is: () -> any, more: (() -> string)?)
	if not Report.on then
		return
	end
	local one: any = { is = is, at = nil }
	table.insert(awaited, one)
	Report.line(name, function()
		return if one.at then string.format("after %.1f s", one.at) .. (if more then `, {more()}` else "") else "NOT YET"
	end)
end

local function meter(): any
	local m = { n = 0, sum = 0, most = 0 }
	table.insert(meters, m)
	return m
end

local function add(m: any, v: number)
	m.n += 1
	m.sum += v
	m.most = math.max(m.most, v)
end

local function mean(m: any): number
	return if m.n > 0 then m.sum / m.n else 0
end

--- The same function, and the report says how long it takes.
function Report.timed(name: string, f: any): any
	if not Report.on then
		return f
	end
	local m = meter()
	Report.line(name, function()
		return if m.n > 0 then string.format("%.2f ms on average, the longest %.1f", mean(m) * 1000, m.most * 1000) else "never"
	end)
	return function(...)
		local t = os.clock()
		f(...)
		add(m, os.clock() - t)
	end
end

--- Roblox says nowhere whether its frame times are seconds or thousandths. No machine that plays this draws a frame in half a thousandth, or needs half a second.
local function ms(v: number): string
	return string.format("%.1f ms", if v < 0.5 then v * 1000 else v)
end

local function thousands(v: number): string
	return `{math.round(v / 1000)}k`
end

--- What there should be none of, said only if there is some.
local function but(n: number, what: string): string
	return if n > 0 then `, BUT {n} {what}` else ""
end

--- What stands in the Output in yellow and red, each only once.
local function quotes(): string
	local seen, list, n = {}, {}, 0
	for _, m in LogService:GetLogHistory() do
		if (m.messageType == Enum.MessageType.MessageWarning or m.messageType == Enum.MessageType.MessageError) and not seen[m.message] then
			seen[m.message] = true
			n += 1
			if n <= QUOTES then
				local text = string.gsub(m.message, "%s+", " ")
				table.insert(list, `\n    {if m.messageType == Enum.MessageType.MessageError then "RED" else "yellow"}: {string.sub(text, 1, LETTERS)}`)
			end
		end
	end
	return `{n}{table.concat(list)}`
end

local function write()
	local out = { `LONDON SIMULATOR, how it runs on {if RunService:IsServer() then "the server" else "this player's machine"}, {math.round(os.clock() - began)} s after the start, version {Settings.made or "unknown"}. Copy all of this for whoever goes on with it:` }
	for _, l in lines do
		local ok, text = pcall(l.say)
		table.insert(out, `  {l.name}: {if ok then text else `CANNOT SAY, {text}`}`)
	end
	print(table.concat(out, "\n"))
	for _, m in meters do
		m.n, m.sum, m.most = 0, 0, 0
	end
end

--- Both sides end with the same lines, and from here on somebody looks at the clock. walking(): are they out in the streets?
local function watch(walking: () -> boolean)
	Report.line("network", function()
		return string.format("%.1f kB/s come in, %.1f go out", Stats.DataReceiveKbps, Stats.DataSendKbps)
	end)
	Report.line("memory of Studio", function()
		return `{math.round(Stats:GetTotalMemoryUsageMb())} MB`
	end)
	Report.line("yellow and red lines so far", quotes)
	task.spawn(function()
		local asked = workspace:GetAttribute("Report")
		local out = false
		while true do
			task.wait(LOOKS)
			local t = os.clock()
			for i = #awaited, 1, -1 do
				if awaited[i].is() then
					awaited[i].at = t - began
					table.remove(awaited, i)
				end
			end
			if not out and walking() then
				out = true
				fresh, due = t + 10, { t + 10 + LASTS, t + 10 + LASTS + LATER }
			end
			if fresh and t > fresh then
				fresh = nil
				for _, m in meters do
					m.n, m.sum, m.most = 0, 0, 0
				end
			end
			if due[1] and t > due[1] then
				table.remove(due, 1)
				write()
			end
			if workspace:GetAttribute("Report") ~= asked then
				asked = workspace:GetAttribute("Report")
				write()
			end
		end
	end)
end

--- On the server, once. town: are these the open streets? about(): who is here.
function Report.server(town: boolean, about: () -> string)
	if not Report.on then
		return
	end
	Report.line("people", about)
	if ReplicatedStorage:FindFirstChild("Pack") then
		Report.when("real people and weapons made", function()
			local models = ReplicatedStorage:FindFirstChild("Models")
			return models and models:GetAttribute("whole")
		end, function()
			local ours, sewn = 0, 0
			for _, m in ReplicatedStorage.Models:GetChildren() do
				if string.find(m.Name, " ") then
					sewn += 1 -- clothes of one's own, see tailor.luau
				else
					ours += 1
				end
			end
			return `{ours} of them, and {sewn} sets of clothes since`
		end)
	end
	if town then
		Report.when("the town stands", function()
			return workspace:GetAttribute("Plain") ~= nil
		end, function()
			return if workspace:GetAttribute("Plain") then "BUT ONLY AS PLAIN BOXES" else `{#workspace.Camlock:GetChildren()} pieces`
		end)
		Report.when("every room and every house done up", function()
			return ReplicatedStorage:FindFirstChild("CamlockRest")
		end)
	end
	Report.line("one frame of the server, as Roblox measures it", function()
		return ms(Stats.HeartbeatTime)
	end)
	watch(function()
		return true
	end)
end

--- On a player's machine, once. about = { town, folk, sounds, pictures(): is there little room for them?, here(), stands(), inside() }.
function Report.player(about: any)
	if not Report.on then
		return
	end
	local frames, slow = meter(), meter()
	local calls, triangles, shadows, words, cpu, gpu = meter(), meter(), meter(), meter(), meter(), meter()
	local function count()
		add(calls, Stats.SceneDrawcallCount)
		add(triangles, Stats.SceneTriangleCount)
		add(shadows, Stats.ShadowsDrawcallCount)
		add(words, Stats.UI2DDrawcallCount)
		add(cpu, Stats.RenderCPUFrameTime)
		add(gpu, Stats.RenderGPUFrameTime)
	end
	local counts, why = true, nil -- should Roblox call one of these something else one day, that is one line in the report and not one in every frame
	RunService.PreRender:Connect(function(dt: number)
		add(frames, dt)
		if dt > SLOW then
			add(slow, dt)
		end
		if counts then
			counts, why = pcall(count)
		end
	end)
	Report.line("frames", function()
		return string.format("%.0f a second, the longest %.0f ms, %d of %d longer than %.0f ms", 1 / math.max(1e-6, mean(frames)), frames.most * 1000, slow.n, frames.n, SLOW * 1000)
	end)
	Report.line("Roblox draws", function()
		return if not counts then `it does not tell: {why}` else `{math.round(mean(calls))} draw calls (at most {calls.most}), {thousands(mean(triangles))} triangles (at most {thousands(triangles.most)}), {math.round(mean(shadows))} calls for shadows, {math.round(mean(words))} for the screen`
	end)
	Report.line("and needs for it", function()
		return `processor {ms(mean(cpu))} (at most {ms(cpu.most)}), graphics card {ms(mean(gpu))} (at most {ms(gpu.most)})`
	end)
	Report.line("screen", function()
		local size, has = workspace.CurrentCamera.ViewportSize, game:GetService("UserInputService")
		return `{size.X} x {size.Y}{if has.MouseEnabled then ", mouse" else ""}{if has.TouchEnabled then ", touch" else ""}{if has.GamepadEnabled then ", gamepad" else ""}`
	end)
	Report.when("the server has answered", about.here)
	Report.when("has clicked the title away", about.inside)
	if about.town then
		Report.when("the town stands", about.stands)
		Report.line("lights, leaves, wire and soft shadows", function()
			local all, bare = 0, 0
			for _, part in workspace:GetDescendants() do
				if part:GetAttribute("sheet") then
					all += 1
					if part:FindFirstChildOfClass("SurfaceAppearance") == nil then
						bare += 1
					end
				end
			end
			return if all == 0 then "came with the town" else `{all - bare} of {all} pieces have them, made on this machine`
		end)
	end
	Report.line("people in sight", function()
		local real, plain, own, wear = 0, 0, 0, 0
		for _, one in about.folk.people or {} do
			if one.real then
				real += 1
				own += if one.real.wounds and one.real.wounds.ready then 1 else 0
				wear += if string.find(one.real.body.look.key, " ") then 1 else 0
			else
				plain += 1
			end
		end
		return `{real} real{but(plain, "of plain parts")}; {wear} in clothes of their own, {own} with a picture of their own for wounds`
	end)
	Report.line("weapons in hands", function()
		local real, plain = 0, 0
		for _, slot in about.folk.held or {} do
			if slot.group and slot.group.pieces then
				real += 1
			elseif slot.group then
				plain += 1
			end
		end
		return `{real} real{but(plain, "of plain parts")}`
	end)
	-- Asked of Roblox's own skeleton, not of our sums: it says whether the bones go where we tell them.
	Report.line("from hand to weapon", function()
		local apart, skins, meshes = meter(), 0, 0
		for id, slot in about.folk.held or {} do
			local one = (about.folk.people or {})[id]
			if slot.group and slot.group.pieces and slot.group.shown and one and one.real and one.real.here then
				local near = math.huge
				for _, b in one.real.body.shown.model:GetDescendants() do
					if b:IsA("Bone") and (b.Name == "RightHand" or b.Name == "LeftHand") then
						local grip = slot.group.pieces[1].part.CFrame * slot.group.at[1]:Inverse()
						near = math.min(near, (b.TransformedWorldCFrame.Position - grip.Position).Magnitude / STUDS * 100)
					elseif b:IsA("MeshPart") then
						meshes += 1
						skins += if b.HasSkinnedMesh then 1 else 0
					end
				end
				add(apart, near)
			end
		end
		return if apart.n == 0 then "nobody here holds one" else string.format("%.0f cm on average, at most %.0f (up to 25 is right); %d of %d meshes follow the bones", mean(apart), apart.most, skins, meshes)
	end)
	Report.line("room for pictures", function()
		local little = about.pictures()
		return if little == nil then "nobody has asked yet" elseif little then "LITTLE, so all of them are half as wide and high" else "enough"
	end)
	Report.line("sounds", function()
		local has, lacks = {}, {}
		local Table = require(script.Parent.soundtable)
		for file in Table.files do
			local is = about.sounds.shots and about.sounds.shots[file] ~= nil
			for track, piece in Table.tracks do
				is = is or piece.file == file and about.sounds.decks and about.sounds.decks[track] ~= nil
			end
			table.insert(if is then has else lacks, file)
		end
		return `{#has} of {#has + #lacks} recordings{if lacks[1] then `, NOT THERE: {table.concat(lacks, ", ")}` else ""}`
	end)
	watch(about.inside)
end

return Report
