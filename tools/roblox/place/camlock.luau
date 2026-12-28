--!strict
-- The server of the open streets. place.mjs puts it where server.luau lies otherwise, when it is asked for --town: one town for everybody on this server, for
-- as long as the server runs. All the rules are in ReplicatedStorage.Shared (streets.js and what it uses), and what everybody owns is looked after by keep.luau
-- beside this script. What is left is what shared/room.js does for the page: who is here, what they press and what they want, 60 steps a second, and telling
-- everybody what they can see, hear or own. Nobody is ever sent anything else.
--
-- Four things to know before changing anything:
--   whoever has no save yet is a guest   they walk about and talk, and that is all: nobody can touch them, they touch nobody, and nothing is theirs. See steer and wish
--   lives come and go between two steps  keep.luau calls `ready` and `lost` whenever it likes, so both wait in a list until the world stands still: see settle
--   keep.luau hears it first             whatever has happened in a step, before anybody is told or lets go of anything: see deliver
--   a mistake in the rules may have      so nothing of that step is passed on. Everybody has what was last noted down, and the streets open again: see mend and open
--   stopped half way through a robbery
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage.Shared
local Place = ReplicatedStorage.Place
local Settings = require(Place.settings)
local Wire = require(Place.wire)
local Street = require(Place.streetwire)
local Pack = require(Place.pack)
local Tailor = require(Place.tailor)
local Scenery = require(Place.scenery)
local Report = require(Place.report)
local Constants = require(Shared.constants)
local Jobs = require(Shared.jobs)
local Protocol = require(Shared.protocol)
local StreetsModule = require(Shared.streets)
local Trade = require(Shared.trade)
local Word = require(Shared.word)
local JS = require(Shared.runtime)
local Keep = require(script.Parent.keep) :: any

local Line = ReplicatedStorage.Line
local Input: UnreliableRemoteEvent = Line.Input
local Picture: UnreliableRemoteEvent = Line.Picture
local Say: RemoteEvent = Line.Say

local STEP = Constants.DT * 1000
local MOST_STEPS = 6 -- after a hiccup, catch up on no more than this: a slow server gets slower, but never stuck
local QUIET = 500 -- ms without a word before a fighter stops doing what they were last told
local NAME_LENGTH = 14
local PATIENCE = 4000 -- ms: somebody whose things have still not come by then is told so
local SIGHT = StreetsModule.TOWN.sight -- metres
local FLOORS = 9 -- metres of height between the street and the rooms under it, as in shared/protocol.js
local STUDS = 1 / 0.28 -- in a metre, as in parts.luau
local FOLLOWS = 30 -- steps between two looks at where the characters of Roblox belong: enough for streaming, and every player's machine moves them smoothly
-- What one player may send and gets sent. Whoever says more is not heard; nothing they say costs more than looking at it once.
local INPUTS = { burst = 40, second = 90 } -- their machine sends 60 a second and one more for every new press
local WORDS = { burst = 40, second = 12 } -- as in shared/room.js. How often somebody may speak, ask or call others out is counted by the rules
local LOOKS = { burst = 5, second = 0.5 } -- everybody is told of every one
local HELLOS = { burst = 3, second = 0.1 } -- the answer to one is everything there is to know about the town
local BYTES = { burst = 5000, second = 24000 } -- CLAUDE.md allows 25,000 for everything together, and the engine wraps something round it. With a lot to tell, pictures get smaller
--- Seconds until the streets are open again after a mistake in the rules, and longer each time if it happens again soon.
local MENDS = { least = 0.5, most = 60, soon = 120 }

type Bucket = { left: number, at: number }
type Guest = {
	id: number, -- of their seat, 1 to 199. From 200 on they are those who live in the streets
	user: number, -- UserId: that is how keep.luau knows them
	player: Player?, -- nil = gone, but their body is still in a fight
	who: any, -- { name, color, hat, skin }, which the rules look at whenever they need it
	save: any, -- what is theirs: the very table that the rules change and keep.luau writes down. nil = they are a guest
	likes: any, -- the look a guest has chosen: it goes into their save as soon as that is here
	ready: boolean, -- has said hello, so somebody is listening
	told: boolean, -- knows who is who, so from now on it is enough to say what has changed
	packet: any, -- the last input
	heard: number,
	pressed: number,
	gesture: number,
	queue: { any },
	inputs: Bucket,
	words: Bucket,
	hellos: Bucket,
	looks: Bucket,
	since: number?, -- when they said hello as a guest; nil = they know that their things are still on their way
	bytes: Bucket,
	eyes: Street.Viewer, -- what they have been shown lately
	stand: Model?, -- see standIn()
}

local guests: { Guest } = {} -- everybody who is here or has a body here, in the order in which they came
local match: any = nil
local town: any = nil -- what it remembers; the table stays the same for as long as the server runs, because keep.luau knows it
local kept = 0 -- how often it had something new to remember
local keep: any
local tick = 0
local serial = 0 -- goes up when the streets are opened anew, so that old pictures can be told from new ones
local lastId = 0
local owed = 0 -- ms still to be worked out
local dirty = false -- there may be something new about who is who
local said: { [number]: any } = {} -- what everybody has been told about who is who
local came: { [number]: any } = {} -- UserId -> the save that keep.luau has found for them
local went: { [number]: boolean } = {} -- UserId -> their life is on another server now
local mends = { at = 0, pause = MENDS.least, last = -math.huge }

local function now(): number
	return os.clock() * 1000
end

--- Takes `cost` out of a bucket that fills up steadily, or says no.
local function pay(b: Bucket, rate: { burst: number, second: number }, cost: number): boolean
	local t = now()
	b.left = math.min(rate.burst, b.left + (t - b.at) / 1000 * rate.second)
	b.at = t
	if cost > 0 and b.left < cost then
		return false
	end
	b.left -= cost
	return true
end

local told: { [string]: boolean } = {}
local mistakes = 0

--- Runs something that may go wrong. The same mistake is written into the Output only once, however often it happens, and after fifty different ones it is enough.
local function try(f: (...any) -> ...any, ...: any): (boolean, any)
	local ok, answer = xpcall(f, function(message)
		return debug.traceback(tostring(message))
	end, ...)
	if not ok and not told[answer] and mistakes < 50 then
		told[answer] = true
		mistakes += 1
		warn(`camlock: {answer}`)
	end
	return ok, answer
end

-- ---------------------------------------------------------------- who is here

local function find(key: string, value: any): Guest?
	for _, g in guests do
		if (g :: any)[key] == value then
			return g
		end
	end
	return nil
end

--- The colour asked for, or the next one that nobody else has.
local function freeColor(want: number, me: Guest?): number
	local n = JS.len(Constants.COLORS)
	for i = 0, n - 1 do
		local c = (want + i) % n
		local taken = false
		for _, g in guests do
			taken = taken or (g ~= me and g.who.color == c)
		end
		if not taken then
			return c
		end
	end
	return want % n
end

local function cut(text: string, letters: number): string
	local stop = utf8.len(text) and utf8.offset(text, letters + 1)
	return if stop then string.sub(text, 1, stop - 1) else text
end

--- Fourteen letters at the most, whole ones, and nobody is called like somebody else.
local function freeName(wanted: string): string
	local plain = string.match(cut(wanted, NAME_LENGTH), "^%s*(.-)%s*$") or ""
	if plain == "" or not utf8.len(plain) then
		plain = "Londoner"
	end
	local best = plain
	local n = 1
	while true do
		local taken = false
		for _, g in guests do
			taken = taken or string.lower(g.who.name) == string.lower(best)
		end
		if not taken then
			return best
		end
		n += 1
		best = `{cut(plain, NAME_LENGTH - 3)} {n}`
	end
end

--- Looks that are nothing but street clothes. Whoever has not chosen gets one of them. What somebody wears for their faith, or because they are somebody's nan,
--- is chosen and never handed out.
local PLAIN = { "hood", "cap", "beanie", "bucket", "parka", "trim", "hoops" }

local function plainHat(n: number): number
	local key, i = PLAIN[n % #PLAIN + 1], 0
	while Constants.HATS[i] ~= nil do
		if Constants.HATS[i].key == key then
			return i
		end
		i += 1
	end
	return 0
end

local function enrol(player: Player): Guest
	repeat
		lastId = lastId % 199 + 1
	until find("id", lastId) == nil
	local t, user = now(), math.abs(player.UserId) -- Studio's test players have numbers below nought
	local g: Guest = {
		id = lastId,
		user = player.UserId,
		player = player,
		-- Whoever comes back without having chosen anything looks the same as last time.
		who = { name = freeName(player.DisplayName), color = freeColor(user), hat = plainHat(user), skin = user // 7 % JS.len(Constants.SKINS) },
		save = nil,
		likes = nil,
		since = nil,
		ready = false,
		told = false,
		packet = nil,
		heard = 0,
		pressed = 0,
		gesture = 0,
		queue = {},
		inputs = { left = INPUTS.burst, at = t },
		words = { left = WORDS.burst, at = t },
		hellos = { left = HELLOS.burst, at = t },
		looks = { left = LOOKS.burst, at = t },
		bytes = { left = BYTES.burst, at = t },
		eyes = Street.viewer(),
		stand = nil,
	}
	table.insert(guests, g)
	return g
end

--- What somebody chooses to look like. Their name is Roblox's business.
local function dress(g: Guest, look: any)
	local function choose(k: string, list: any): number?
		local n = look[k]
		return if type(n) == "number" and n == math.floor(n) and n >= 0 and n < JS.len(list) then n else nil
	end
	local who = g.who
	local color, hat, skin = choose("color", Constants.COLORS), choose("hat", Constants.HATS), choose("skin", Constants.SKINS)
	if not (color or hat or skin) then
		return
	end
	-- Kept is what they asked for, even if somebody else is wearing that colour today.
	local old = if g.save then g.save.look else g.likes
	if old == nil or JS.len(old) < 3 then
		old = JS.list(who.color, who.hat, who.skin)
	end
	local new = JS.list(color or old[0], hat or old[1], skin or old[2])
	if g.save then
		g.save.look = new
	else
		g.likes = new
	end
	who.color = if color then freeColor(color, g) else who.color
	who.hat, who.skin = hat or who.hat, skin or who.skin
	dirty = true
end

--- Their things have come. What they have chosen since they arrived goes in with them; if that was nothing, they look as they did last time.
local function own(g: Guest, save: any)
	g.save = save
	if g.likes then
		save.look, g.likes = g.likes, nil
	elseif JS.len(save.look) == 3 then
		g.who.color, g.who.hat, g.who.skin = freeColor(save.look[0], g), save.look[1], save.look[2]
		dirty = true
	end
end

--- A place in the streets for somebody who is here and listening. at, yaw: where they stood a moment ago, or nil: they come out of the station.
local function sit(g: Guest, at: any, yaw: number?)
	local seat = match:join({ id = g.id, save = g.save or keep:guest(), face = math.abs(g.user), who = g.who, at = at })
	if at and seat.body then
		seat.body:place(at, yaw)
	end
	dirty = true
end

--- The same, but nobody's save can keep the whole town from opening: if theirs does not go in, they are a guest and it stays as it is.
local function seat(g: Guest, at: any, yaw: number?)
	if not try(sit, g, at, yaw) then
		g.save = nil
		try(match.leave, match, g.id)
		try(sit, g)
	end
end

--- Whoever is gone and has no body here any more: what is theirs is written for the last time, and let go of.
local function farewell()
	for i = #guests, 1, -1 do
		local g = guests[i]
		if g.player == nil and (match == nil or match:seat(g.id) == nil) then
			table.remove(guests, i)
			keep:leave(g.user)
			dirty = true
		end
	end
end

--- Lives that have come, and such as are somewhere else now. Before every step, for what is done to the old table after that is done to nobody.
local function settle()
	for user, save in came do
		came[user] = nil
		local g = find("user", user)
		if g then
			local first = g.save == nil
			own(g, save)
			local old = if match then match:seat(g.id) else nil
			if old then
				-- They have been walking about as a guest, and go on from there.
				local body, at, yaw = old.body, nil :: any, nil :: number?
				if first and body and body.alive and old.room < 0 then
					local p = body.parts[Constants.PART.PELVIS]
					at, yaw = { [0] = p.x, math.max(0, p.y - 0.9), p.z }, body.yaw
				end
				match:leave(g.id)
				if g.player then
					seat(g, at, yaw)
				end
			end
		end
	end
	for user in went do
		went[user] = nil
		local g = find("user", user)
		if g then
			-- Nothing of what they have here counts any more, so nobody may take it off them either: their body goes at once.
			if match then
				match:leave(g.id)
			end
			table.remove(guests, table.find(guests, g))
			dirty = true
			if g.player then
				g.player:Kick("You are in Camlock on another server. Everything that is yours is there.")
			end
		end
	end
end

-- ---------------------------------------------------------------- what everybody is told

local function tell(g: Guest, msg: any)
	if g.player and g.ready then
		Say:FireClient(g.player, msg)
		g.bytes.left = math.max(-BYTES.burst / 2, g.bytes.left - Street.weight(msg)) -- it has to go in any case, but the next pictures make room for it
	end
end

--- Somebody in the streets as everybody sees them: people and those who live there alike. The same as #aboutTown in shared/room.js.
local function about(s: any): any
	local g = find("id", s.id)
	local color = match:colorOf(s.id)
	return {
		id = s.id, user = if g then g.user else nil, name = s.who.name, color = if color ~= nil then color else s.who.color, hat = s.who.hat, skin = s.who.skin,
		kit = Wire.out(if s.gear then s.gear.kit else Trade.kitOf(s.save)), rank = 0, team = s.team, bot = if s.bot then s.level else nil, ping = 0,
		connected = g == nil or g.player ~= nil, score = s.score, kills = s.stats.kills, deaths = s.stats.deaths, alive = s.body ~= nil and s.body.alive == true,
	}
end

--- Everything about the room, for somebody who has just come or because the streets are new.
local function whole(): any
	local players = {}
	for _, p in said do
		table.insert(players, p)
	end
	table.sort(players, function(a, b)
		return a.id < b.id
	end)
	return {
		m = "room", phase = match.phase, hostId = -1, settings = { mode = "streets" }, players = players, serial = serial % 256, round = match.round, map = match.map,
		next = match.next, arms = match.sim.arms,
	}
end

--- Who has come, gone, or looks different: only those, and only if there are any.
local function news()
	dirty = false
	local list = {}
	for _, s in JS.each(match.seats) do
		table.insert(list, about(s))
	end
	local new, gone = Street.news(said, list)
	for _, g in guests do
		if not g.ready then
			g.told = false
		elseif not g.told then
			g.told = true
			tell(g, whole())
		elseif new then
			tell(g, { m = "room", players = new, gone = gone })
		end
	end
end

local function userOf(id: number): number?
	local g = if id >= 0 then find("id", id) else nil
	return if g and g.save then g.user else nil
end

--- What the streets have to say. keep.luau goes first: it has to know who has what from whom before anything can be written, and before anybody is let go of.
local function deliver()
	if match.post[0] ~= nil then
		local post = JS.splice(match.post, 0)
		keep:hear(post, userOf)
		local plain: { [any]: any } = {} -- the same letter often goes to several people
		for _, letter in JS.each(post) do
			local msg = plain[letter.msg]
			if msg == nil then
				msg = Wire.out(letter.msg)
				plain[letter.msg] = msg
			end
			for _, g in guests do
				if letter.to < 0 or g.id == letter.to then
					tell(g, msg)
				end
			end
		end
	end
	farewell()
	if match.kept ~= kept then
		kept = match.kept
		keep:remember()
	end
end

--- Where somebody is: x, z and y in metres. nil = they have no body.
local function placeOf(g: Guest): (any, any)
	local s = match:seat(g.id)
	local body = if s then s.body else nil
	if body == nil then
		return nil, nil
	end
	local p = body.parts[Constants.PART.PELVIS]
	return { [0] = p.x, p.z, p.y }, body
end

--- What has happened, to whoever was near.
local function happened()
	if match.events[0] == nil then
		return
	end
	local plain: { [any]: any } = {}
	for _, g in guests do
		local at = if g.player and g.ready then placeOf(g) else nil
		if at then
			local near = {}
			for _, e in JS.each(match.events) do
				local p = e.p
				if p == nil or ((p[0] - at[0]) ^ 2 + (p[2] - at[1]) ^ 2 < SIGHT ^ 2 and math.abs(p[1] - at[2]) < FLOORS) then
					plain[e] = plain[e] or Wire.out(e)
					table.insert(near, plain[e])
				end
			end
			if #near > 0 then
				tell(g, { m = "ev", n = tick, e = near })
			end
		end
	end
end

--- Everybody gets a picture of their own, half of them in this step and half in the next, so that no step costs more than another.
local function show()
	local t = now()
	for i, g in guests do
		if g.player and g.ready and (tick + i) % Street.EVERY == 0 then
			local at, body = placeOf(g)
			local more = { tick = tick, round = serial % 256, phase = match.phase, clock = match.clock, birds = match.birds, around = at or { [0] = 0, 0, 0 }, reach = SIGHT }
			local own = { gesture = g.gesture, time = if g.packet then g.packet.time else 0, held = t - g.heard, body = if body then body.id else -1 }
			-- As big as there is room for. If that is next to nothing it is left out: the next one says it all again.
			if pay(g.bytes, BYTES, 0) and g.bytes.left >= Street.LEAST then
				local b = Street.picture(g.eyes, match.sim, body, more, own, g.bytes.left)
				g.bytes.left -= buffer.len(b)
				Picture:FireClient(g.player, b)
			end
		end
	end
end

-- ---------------------------------------------------------------- the streets

local function open()
	said, serial, owed, kept = {}, serial + 1, 0, 0
	for user, save in came do
		came[user] = nil
		local g = find("user", user)
		if g then
			own(g, save)
		end
	end
	farewell()
	-- Whoever is here takes the place of somebody who lives here, or the town would be twice as full until those have gone home.
	match = StreetsModule.Streets.new({ town = town, crowd = math.max(0, Settings.crowd - #guests) })
	match.crowd = Settings.crowd
	for _, g in guests do
		g.told = false
		if g.ready then
			seat(g)
		end
	end
	news()
end

--- What somebody presses. A guest walks about and looks round, and that is all.
local function steer(g: Guest, s: any)
	local i, input = g.packet, s.input
	if i == nil or now() - g.heard > QUIET then
		input.mx, input.mz, input.buttons, input.guard = 0, 0, 0, nil
	else
		local l = math.max(1, math.sqrt(i.mx * i.mx + i.mz * i.mz))
		input.mx, input.mz = i.mx / l, i.mz / l
		input.buttons = bit32.bor(i.buttons, g.pressed)
		input.target, input.yaw, input.ax, input.ay, input.guard = i.target, i.yaw, i.ax, i.ay, i.guard
	end
	if g.save == nil then
		input.buttons, input.guard, input.target = 0, nil, -1
		if g.since and now() - g.since > PATIENCE then
			g.since = nil
			tell(g, { m = "tell", k = "guest" })
		end
		s.save.age = 0 -- for the rules they have only just arrived, however long it takes: nobody lays a hand on them
		if s.body then
			s.body.protect = math.max(s.body.protect, 0.5)
		end
	else
		for _, gesture in g.queue do
			JS.push(input.gestures, gesture)
		end
	end
	g.pressed = 0
	table.clear(g.queue)
end

--- Bubbles, voices and what is loaded of the town hang on the character that Roblox knows. It goes where the body is, in big steps: see standIn().
local function follow()
	for _, g in guests do
		local at = if g.stand and g.ready then placeOf(g) else nil
		if at then
			local root = (g.stand :: Model).PrimaryPart :: BasePart
			local to = Vector3.new(at[0], at[2], at[1]) * STUDS
			if (root.Position - to).Magnitude > 2 then
				root.CFrame = CFrame.new(to)
			end
		end
	end
end

--- The rules go one step on. Whatever goes wrong in here is a mistake in them.
local function step()
	for _, g in guests do
		local s = match:seat(g.id)
		if s then
			steer(g, s)
		end
	end
	local version = match.version
	match:step()
	tick += 1
	dirty = dirty or match.version ~= version
end

--- A mistake in the rules costs nobody their things and nobody their evening. It may have happened in the middle of a robbery, when one of them has it already and
--- the other one still has it too, so nothing of this step counts: keep.luau goes back to what it has last noted down, and with that the streets open again.
local function mend()
	match = nil
	try(keep.back, keep)
	local t = now() / 1000
	mends.pause = if t - mends.last < MENDS.soon then math.min(mends.pause * 2, MENDS.most) else MENDS.least
	mends.last, mends.at = t, t + mends.pause
end

local function forward()
	if not try(settle) or not try(step) then
		return mend()
	end
	if dirty then
		try(news) -- before anything that refers to it
	end
	if not try(deliver) then
		return mend()
	end
	try(happened)
	try(show)
	if tick % FOLLOWS == 0 then
		try(follow)
	end
end

local function beat(dt: number)
	if town == nil or keep.closing then
		return -- not open yet, or being shut down: what everybody has is being written, and stays as it is
	end
	if match == nil then
		if #guests > 0 and now() / 1000 > mends.at and not try(open) then
			mend()
		end
	elseif #guests == 0 then
		owed = 0 -- nobody is here, so nothing happens
	else
		owed = math.min(owed + dt * 1000, MOST_STEPS * STEP)
		-- Rounding to the nearest step rather than down hides small wobbles of the clock.
		while owed > STEP / 2 and match do
			owed -= STEP
			forward()
		end
	end
end

-- ---------------------------------------------------------------- what players send. Nothing of it is believed.

local function pressed(player: Player, bytes: any)
	local g = find("player", player)
	if g == nil or not g.ready or not pay(g.inputs, INPUTS, 1) or typeof(bytes) ~= "buffer" then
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
end
Input.OnServerEvent:Connect(pressed)

--- Somebody's machine is there and listens. They get a body, or their old one if it is still about, and everything there is to know.
local function hello(g: Guest)
	g.ready, g.since = true, if g.save then nil else now()
	g.eyes = Street.viewer()
	tell(g, { m = "welcome", id = g.id })
	if match == nil then
		return -- as soon as the streets are open
	end
	if match:seat(g.id) == nil then
		seat(g)
	else
		match:comes(g.id)
	end
	g.told = false
	news()
end

local function wish(g: Guest, word: any)
	local msg = Street.wish(word)
	if msg == nil or not g.ready or match == nil then
		return
	end
	if g.save == nil and msg.a ~= "line" then
		return tell(g, { m = "tell", k = "guest" })
	end
	match:ask(g.id, msg) -- the answer is in the post after the next step
end

local function spoken(player: Player, word: any)
	local g = find("player", player)
	if g == nil or keep.closing or not pay(g.words, WORDS, 1) then
		return
	end
	local more = if type(word) == "table" then word else { m = word }
	if more.m == "hello" then
		if pay(g.hellos, HELLOS, 1) then
			dress(g, more)
			try(hello, g)
		end
	elseif more.m == "look" then
		if pay(g.looks, LOOKS, 1) then
			dress(g, more)
		end
	elseif more.m == "do" then
		try(wish, g, more)
	end
end

--- What Roblox hangs on a player's character, speech bubbles and voices above all, needs one. Ours are drawn by each player's own machine, so this is a single
--- part as big as a person, which nobody sees. (The same as in server.luau.)
local function standIn(player: Player): Model
	local model = Instance.new("Model")
	model.Name = player.Name
	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(1.6, 6, 1.2)
	root.CFrame = CFrame.new(0, -200, 0) -- whoever has not come out of the station yet is nowhere to be heard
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
	local g = find("user", player.UserId)
	if g and g.player == player then
		return
	end
	if g then
		-- Back while their body is still about: it is theirs again. If they have come on a new line before the old one was dead, there is still only one of them.
		if g.stand then
			g.stand:Destroy()
		end
		g.player, g.ready, g.packet, g.heard = player, false, nil, 0
		if match then
			match:comes(g.id)
		end
	else
		g = enrol(player)
	end
	local fine, stand = try(standIn, player) -- only speech bubbles and voices hang on it
	;(g :: Guest).stand = if fine then stand else nil
	dirty = true
	keep:arrive(player.UserId)
end

local function leave(player: Player)
	local g = find("player", player)
	if g == nil then
		return
	end
	if g.stand then
		g.stand:Destroy()
	end
	g.player, g.ready, g.stand = nil, false, nil
	dirty = true
	if keep.closing then
		return -- it is all being written as it is
	end
	if match then
		if not try(match.goes, match, g.id) then
			mend()
		end
	end
	farewell()
end

-- ---------------------------------------------------------------- the beginning

keep = Keep.start({
	ready = function(user: number, save: any)
		came[user] = save
	end,
	lost = function(user: number)
		went[user] = true
	end,
	bare = function()
		for _, s in JS.each(if match then match.seats else {}) do
			if userOf(s.id) == nil then
				keep.world.strip(s.save) -- guests, and whoever lives here: some of what is on them belongs to somebody else after all
			end
		end
	end,
	closing = function(reason: Enum.CloseReason)
		-- Whoever has pulled the plug pays for it, even if the server goes before their body does. Those whom the shutting down has sent away a moment ago do not.
		-- Whatever goes wrong here, everybody is written afterwards.
		try(function()
			for _, g in guests do
				if match and g.player == nil and (reason == Enum.CloseReason.ServerEmpty or now() - g.heard > 2000) then
					match:leave(g.id)
				end
			end
		end)
	end,

})
Players.PlayerAdded:Connect(arrive)
Players.PlayerRemoving:Connect(leave)
-- Whoever was quicker than this script. What they have said meanwhile waits until somebody listens.
for _, player in Players:GetPlayers() do
	arrive(player)
end
Say.OnServerEvent:Connect(spoken)
RunService.Heartbeat:Connect(Report.timed("our rules in a frame", beat))

-- The real people and weapons, a little in every frame, and first of all those who are about. Until then everybody sees plain ones.
task.spawn(Pack.serve, function()
	local keys = {}
	if match then
		for i, s in JS.each(match.seats) do
			keys[i + 1] = Constants.HATS[s.who.hat].key
		end
	end
	return keys
end)

-- What people wear that is not what their look comes in, as soon as they have it on.
task.spawn(Tailor.serve, function()
	local worn = {}
	if match then
		for _, s in JS.each(match.seats) do
			table.insert(worn, { s.who.hat, s.looks })
		end
		local bronze = match.town.statue -- whoever stands on the plinth need not be here
		if bronze then
			table.insert(worn, { bronze.hat, bronze.outfit })
		end
	end
	for _, who in Tailor.doubles() do -- and those whom nobody plays, last of all
		table.insert(worn, { who.hat, who.wear })
	end
	return worn
end)

-- And the town as it looks. Until it stands, and for good if Roblox refuses a piece of it, everybody walks among the plain boxes of the map.
task.spawn(function()
	local packed = game:GetService("ServerStorage"):FindFirstChild("Town")
	local wrong: any = "there is none"
	if packed then
		local _, said = Scenery.build(packed, workspace)
		wrong = said
		if wrong then
			warn(`Camlock stays plain: {wrong}`)
		end
	end
	workspace:SetAttribute("Plain", wrong ~= nil) -- true: nobody has to wait on the title for a town that never comes, see street.luau
end)

-- What the town remembers takes a moment to come, and it must be there before the streets open: the Cage looks only once who holds it.
local memory = Word.fitTown(nil, Jobs.newWalls())
keep:town("Camlock", memory, 5)
town = memory

Report.server(true, function()
	return `{#Players:GetPlayers()} played by somebody, {if match then JS.len(match.seats) else 0} in the streets altogether`
end)
