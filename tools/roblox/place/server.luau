--!strict
-- The server of the place: whoever wants to play gets a place in the fight, bots fill up, and one match after another is played.
-- All the rules are in ReplicatedStorage.Shared, made from shared/*.js; this script only does what shared/room.js does for the page:
-- it knows who is there, takes in what they press, plays 60 steps a second and shows everybody the result 30 times a second.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage.Shared
local Settings = require(ReplicatedStorage.Place.settings)
local Wire = require(ReplicatedStorage.Place.wire)
local Constants = require(Shared.constants)
local Cast = require(Shared.cast)
local Gear = require(Shared.gear)
local MatchModule = require(Shared.match)
local Protocol = require(Shared.protocol)
local JS = require(Shared.runtime)
local Pack = require(ReplicatedStorage.Place.pack)
local Report = require(ReplicatedStorage.Place.report)

local Line = ReplicatedStorage.Line
local Input: UnreliableRemoteEvent = Line.Input
local Picture: UnreliableRemoteEvent = Line.Picture
local Say: RemoteEvent = Line.Say

local PHASE = Constants.PHASE
local STEP = Constants.DT * 1000
local MOST_STEPS = 6 -- after a hiccup, catch up on no more than this: a slow server gets slower, but never stuck
local QUIET = 500 -- ms without a word before a fighter stops doing what they were last told
local EVERY = 2 -- steps between two pictures: 30 a second
local NAME_LENGTH = 14
-- What one player may send and gets sent. A client that says more is not heard; nothing it says costs more than looking at it once.
local INPUTS = { burst = 40, second = 90 } -- the client sends 60 a second and one more for every new press
local WORDS = { burst = 6, second = 1 }
local BYTES = { burst = 5000, second = 25000 } -- the budget in CLAUDE.md
-- Seconds after the end of a match: everybody gets to see who has won before anybody can go on, and it goes on by itself if nobody asks.
local AGAIN = { least = 3, most = 30 }

type Bucket = { left: number, at: number }
type Guest = {
	id: number,
	player: Player?, -- nil = a bot
	bot: number?,
	name: string,
	color: number,
	hat: number,
	skin: number,
	ready: boolean, -- has said hello, so somebody is listening: they see the fight from now on
	keen: boolean, -- has clicked the title away and wants to be in it
	packet: any, -- the last input
	heard: number,
	pressed: number,
	gesture: number,
	queue: { any },
	inputs: Bucket,
	words: Bucket,
	bytes: Bucket,
	seat: boolean, -- false = watches, because they are not keen yet or because all places are taken
	stand: Model?, -- see standIn()
}

local guests: { Guest } = {} -- people and bots, in the order in which they came
local match: any = nil
local tick = 0
local serial = 0 -- counts rounds across all matches, so that old pictures can be told from new ones
local played = 0
local lastId = 0
local owed = 0 -- ms of play still to be worked out
local dirty = false
local wanted = false -- somebody wants to play again
local broken = 0 -- after a mistake in the rules: when to try a new match

local function now(): number
	return os.clock() * 1000
end

--- Takes `cost` out of a bucket that fills up steadily, or says no.
local function pay(b: Bucket, rate: { burst: number, second: number }, cost: number): boolean
	local t = now()
	b.left = math.min(rate.burst, b.left + (t - b.at) / 1000 * rate.second)
	b.at = t
	if b.left < cost then
		return false
	end
	b.left -= cost
	return true
end

-- ---------------------------------------------------------------- who is here

local function guestOf(player: Player): Guest?
	for _, g in guests do
		if g.player == player then
			return g
		end
	end
	return nil
end

local function people(): number
	local n = 0
	for _, g in guests do
		if g.player and g.ready then
			n += 1
		end
	end
	return n
end

local function seated(): number
	local n = 0
	for _, g in guests do
		if g.seat then
			n += 1
		end
	end
	return n
end

--- The colour asked for, or the next one that nobody else has.
local function freeColor(want: number): number
	local n = JS.len(Constants.COLORS)
	for i = 0, n - 1 do
		local c = (want + i) % n
		local taken = false
		for _, g in guests do
			taken = taken or g.color == c
		end
		if not taken then
			return c
		end
	end
	return want % n
end

--- Fourteen letters at the most, whole ones, and nobody is called like somebody else.
local function freeName(wanted: string): string
	local stop = utf8.len(wanted) and utf8.offset(wanted, NAME_LENGTH + 1)
	local plain = if stop then string.sub(wanted, 1, stop - 1) else wanted
	if plain == "" then
		plain = "Londoner"
	end
	local best = plain
	local n = 1
	while true do
		local taken = false
		for _, g in guests do
			taken = taken or string.lower(g.name) == string.lower(best)
		end
		if not taken then
			return best
		end
		n += 1
		best = `{plain} {n}`
	end
end

local function enrol(player: Player?, bot: number?): Guest
	repeat
		lastId = lastId % 250 + 1
		local used = false
		for _, g in guests do
			used = used or g.id == lastId
		end
	until not used
	local t = now()
	local g: Guest = {
		id = lastId,
		player = player,
		bot = bot,
		name = "",
		color = freeColor(if player then player.UserId else lastId),
		hat = 0,
		skin = 0,
		ready = bot ~= nil,
		keen = bot ~= nil,
		packet = nil,
		heard = 0,
		pressed = 0,
		gesture = 0,
		queue = {},
		inputs = { left = INPUTS.burst, at = t },
		words = { left = WORDS.burst, at = t },
		bytes = { left = BYTES.burst, at = t },
		seat = false,
		stand = nil,
	}
	if player then
		-- Whoever comes back looks the same as last time.
		local hats, skins = JS.len(Constants.HATS), JS.len(Constants.SKINS)
		g.name = freeName(player.DisplayName)
		g.hat = player.UserId % hats
		g.skin = (player.UserId // hats) % skins
	else
		local n = JS.len(Cast.CAST)
		for i = 0, n - 1 do
			local who = Cast.CAST[(played * 3 + lastId * 5 + i) % n]
			local taken = false
			for _, o in guests do
				taken = taken or o.name == who.name
			end
			if not taken then
				g.name, g.hat, g.skin = who.name, who.hat, who.skin
				break
			end
		end
		if g.name == "" then
			g.name = freeName("Londoner")
		end
	end
	table.insert(guests, g)
	return g
end

local function sit(g: Guest)
	g.seat = true
	if match then
		match:join({ id = g.id, team = -1, bot = g.bot, kit = Gear.NO_KIT })
	end
	dirty = true
end

local function remove(g: Guest)
	local at = table.find(guests, g)
	if not at then
		return
	end
	table.remove(guests, at)
	if match and g.seat then
		match:leave(g.id)
	end
	dirty = true
end

--- Whoever wants to play and has no place gets one, first come, first served. A bot goes home when somebody real needs its place.
local function places()
	for _, g in table.clone(guests) do
		if g.player and g.keen and not g.seat then
			for i = #guests, 1, -1 do
				if seated() >= Constants.MAX_PLAYERS and guests[i].bot then
					remove(guests[i])
				end
			end
			if seated() >= Constants.MAX_PLAYERS then
				return
			end
			sit(g)
		end
	end
end

--- How many people are in the fight, not counting those who watch.
local function fighting(): number
	local n = 0
	for _, g in guests do
		if g.player and g.seat then
			n += 1
		end
	end
	return n
end

--- The bots for a new match: as many as asked for beside one person, and one less for everybody who comes along. With nobody in it yet they
--- fight behind the title, and there are always two at least to have a fight.
local function fill()
	local persons = fighting()
	local bots = seated() - persons
	local want = math.clamp(Settings.bots + 1 - persons, math.max(0, 2 - persons), Constants.MAX_PLAYERS - persons)
	for _ = bots + 1, want do
		sit(enrol(nil, Settings.level))
	end
	for i = #guests, 1, -1 do
		if bots > want and guests[i].bot then
			remove(guests[i])
			bots -= 1
		end
	end
end

-- ---------------------------------------------------------------- what everybody is told

--- The room as the page knows it: to everybody, or to one who has asked.
local function tell(only: Guest?)
	if only == nil then
		dirty = false
	end
	if match == nil then
		return
	end
	local list = {}
	for _, g in guests do
		if g.seat then
			local seat = match:seat(g.id)
			table.insert(list, {
				id = g.id,
				user = if g.player then g.player.UserId else nil,
				name = g.name,
				color = g.color,
				hat = g.hat,
				skin = g.skin,
				team = -1,
				bot = g.bot,
				score = if seat then seat.score else 0,
				kills = if seat then seat.stats.kills else 0,
				alive = seat ~= nil and seat.body ~= nil and seat.body.alive == true,
			})
		end
	end
	local room = {
		m = "room",
		phase = match.phase,
		players = list,
		serial = serial % 256,
		round = match.round,
		map = match.map,
		arms = match.sim.arms,
		target = Settings.target,
		fedsStart = if match.sim.fedsStart < 1e6 then match.sim.fedsStart else nil,
		winner = if match.winner then { id = match.winner.id, team = match.winner.team, kind = match.winner.kind } else nil,
	}
	for _, g in guests do
		if g.player and g.ready and (only == nil or only == g) then
			Say:FireClient(g.player, room)
		end
	end
end

local function show()
	local packets = Wire.pack(match.sim, { tick = tick, round = serial % 256, phase = match.phase, clock = match.clock, birds = match:get_birds() })
	local size = 0
	for _, p in packets do
		size += buffer.len(p) + 2
	end
	local t = now()
	for _, g in guests do
		-- A picture that would cost too much is left out: the next one says it all again.
		if g.player and g.ready and pay(g.bytes, BYTES, size) then
			local seat = match:seat(g.id)
			local body = if seat then seat.body else nil
			local own = {
				gesture = g.gesture,
				time = if g.packet then g.packet.time else 0,
				held = t - g.heard,
				body = if body then body.id else -1,
			}
			for i, p in packets do
				Picture:FireClient(g.player, Wire.address(p, own, i - 1, #packets))
			end
		end
	end
end

-- ---------------------------------------------------------------- the fight

local function start()
	fill()
	local seats: { [number]: any } = {}
	local n = 0
	for _, g in guests do
		if g.seat then
			seats[n] = { id = g.id, team = -1, bot = g.bot, kit = Gear.NO_KIT }
			n += 1
		end
	end
	match = MatchModule.Match.new({ mode = Settings.mode, target = Settings.target, map = Settings.map, arms = Settings.arms, kit = Settings.kit, seats = seats, first = played })
	if fighting() > 0 then
		played += 1
	end
	serial += 1
	owed = 0
	wanted = false
	dirty = true
end

local function steer(g: Guest, input: any)
	local i = g.packet
	if i == nil or now() - g.heard > QUIET then
		input.mx, input.mz, input.buttons, input.guard = 0, 0, 0, nil
	else
		local l = math.max(1, math.sqrt(i.mx * i.mx + i.mz * i.mz))
		input.mx, input.mz = i.mx / l, i.mz / l
		input.buttons = bit32.bor(i.buttons, g.pressed)
		input.target, input.yaw, input.ax, input.ay, input.guard = i.target, i.yaw, i.ax, i.ay, i.guard
	end
	g.pressed = 0
	for _, gesture in g.queue do
		JS.push(input.gestures, gesture)
	end
	table.clear(g.queue)
end

local function step()
	for _, g in guests do
		local seat = if g.player and g.seat then match:seat(g.id) else nil
		if seat then
			steer(g, seat.input)
		end
	end
	local sim, version = match.sim, match.version
	match:step()
	tick += 1
	if match.sim ~= sim then
		serial += 1
	end
	if match.version ~= version then
		dirty = true
	end
	if dirty then
		tell() -- before anything that refers to it
	end
	if match.events[0] ~= nil then
		local news = { m = "ev", n = tick, e = Wire.out(match.events) }
		for _, g in guests do
			if g.player and g.ready then
				Say:FireClient(g.player, news)
			end
		end
	end
	if tick % EVERY == 0 then
		show()
	end
	if match.phase == PHASE.MATCH_OVER and match.clock >= (if wanted or fighting() == 0 then AGAIN.least else AGAIN.most) then
		start()
	end
end

--- A mistake in the rules must not freeze the game for good: it is written into the Output, and soon there is a new match.
local function safely(f: () -> ()): boolean
	local ok, trouble = xpcall(f, function(message)
		return debug.traceback(tostring(message))
	end)
	if not ok then
		warn(`This match had to be broken off: {trouble}`)
		match, broken = nil, now() + AGAIN.least * 1000
	end
	return ok
end

RunService.Heartbeat:Connect(Report.timed("our rules in a frame", function(dt: number)
	if people() == 0 then
		owed = 0 -- the fight waits until somebody is watching
	elseif match == nil then
		if now() > broken then
			safely(start)
		end
	else
		owed = math.min(owed + dt * 1000, MOST_STEPS * STEP)
		-- Rounding to the nearest step rather than down hides small wobbles of the clock.
		while owed > STEP / 2 and match do
			owed -= STEP
			safely(step)
		end
	end
	if dirty then
		tell()
	end
end))

-- ---------------------------------------------------------------- what players send. Nothing of it is believed.

Input.OnServerEvent:Connect(function(player: Player, bytes: any)
	local g = guestOf(player)
	if g == nil or match == nil or not g.seat or not pay(g.inputs, INPUTS, 1) or typeof(bytes) ~= "buffer" then
		return
	end
	local size = buffer.len(bytes)
	if size < 18 or size > 66 then
		return
	end
	local ok, i = pcall(Protocol.readInput, bytes)
	if not ok or i == nil then
		return
	end
	-- One that was overtaken on the way has nothing to add: the newer one repeats all that matters. After a silence nothing can have been
	-- overtaken, but the sender's clock may have gone round: it starts again every 65 seconds.
	if g.packet and now() - g.heard < QUIET and bit32.band(i.time - g.packet.time, 0xffff) > 0x8000 then
		return
	end
	g.packet = i
	g.heard = now()
	g.pressed = bit32.bor(g.pressed, i.buttons) -- a tap can be shorter than a step
	for _, gesture in JS.each(i.gestures) do
		if Protocol.newer(gesture.n, g.gesture) then
			g.gesture = gesture.n
			if #g.queue < 6 then
				table.insert(g.queue, gesture)
			end
		end
	end
end)

Say.OnServerEvent:Connect(function(player: Player, word: any)
	local g = guestOf(player)
	if g == nil or not pay(g.words, WORDS, 1) then
		return
	end
	if word == "hello" then
		Say:FireClient(player, { m = "welcome", id = g.id })
		if g.ready then
			tell(g) -- once more, but nobody else has to hear of it
			return
		end
		g.ready = true
		dirty = true
	elseif word == "play" and g.ready and not g.keen then
		g.keen = true
		-- As long as only bots fight, nobody has to wait for them: it begins anew.
		if fighting() == 0 then
			match = nil
		end
		places()
	elseif word == "again" and g.ready and match and match.phase == PHASE.MATCH_OVER then
		wanted = true
	end
end)

--- What Roblox hangs on a player's character, speech bubbles and voices above all, needs one. Ours are drawn by client.luau alone, so this
--- is a single part as big as a person, which nobody sees. Every client moves it to where it draws that player's fighter.
local function standIn(player: Player): Model
	local model = Instance.new("Model")
	model.Name = player.Name
	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(1.6, 6, 1.2)
	root.CFrame = CFrame.new(0, -200, 0) -- whoever only watches is nowhere to be heard
	root.Transparency = 1
	root.Anchored = true
	root.CanCollide = false
	root.CanTouch = false
	root.CanQuery = false
	root.CastShadow = false
	root.Parent = model
	model.PrimaryPart = root
	model.Parent = workspace
	player.Character = model
	return model
end

local function arrive(player: Player)
	if guestOf(player) == nil then
		local g = enrol(player, nil)
		local fine, stand = pcall(standIn, player) -- only speech bubbles and voices hang on it
		if fine then
			g.stand = stand
		else
			warn(`No speech bubbles and no voices for {player.Name}: {stand}`)
		end
	end
end

Players.PlayerAdded:Connect(arrive)
Players.PlayerRemoving:Connect(function(player: Player)
	local g = guestOf(player)
	if g then
		remove(g)
		if g.stand then
			g.stand:Destroy()
		end
		places() -- for whoever has waited longest
	end
	if people() == 0 then
		-- The last one has gone home: lights out.
		match = nil
		for i = #guests, 1, -1 do
			if guests[i].bot then
				table.remove(guests, i)
			end
		end
	end
end)
-- Whoever was quicker than this script.
for _, player in Players:GetPlayers() do
	arrive(player)
end

-- The real people and weapons, a little in every frame, and first of all those who are here. Until then everybody sees plain ones.
task.spawn(Pack.serve, function()
	local keys = {}
	for i, g in guests do
		keys[i] = Constants.HATS[g.hat].key
	end
	return keys
end)

Report.server(false, function()
	return `{people()} played by somebody, {#guests} in the fight`
end)
