-- Somebody who plays the open streets without a screen: test/camlock.test.js puts this where client.luau lies otherwise. What goes over the line is exactly what
-- the real player's side sends and gets, through the same functions (streetwire.luau, wire.luau, packInput), so it also shows how they are to be used.
--
--   local me = MOCK.robots.Ali     me.room, me.mine, me.ev ... = the last message of each kind, as the page gets it; me.told = every `tell`; me.word = the town, put together
--   me.view = the last picture     me:body(id) = somebody in it, by the number of their seat; without one: oneself
--   me.wants("buy", { thing = 3 }) me.say({ m = "look", hat = 2 })
--   me.blind = true                gets its pictures and does not look at them, which saves time
--   me.goal = { x, z }             walks there; me.foe = id: walks up to them and strikes
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared, Place, Line = ReplicatedStorage.Shared, ReplicatedStorage.Place, ReplicatedStorage.Line
local Protocol, Word, Wire, Street = require(Shared.protocol), require(Shared.word), require(Place.wire), require(Place.streetwire)
local name = game:GetService("Players").LocalPlayer.Name

local eyes, ears = Street.eyes(), Street.ears()
local me = { told = {}, word = Word.newTalk(), heard = {}, raw = {}, pictures = 0, bytes = {}, said = {}, stick = { 0, 0 }, yaw = 0, buttons = 0, still = false }
MOCK.robots = MOCK.robots or {}
MOCK.robots[name] = me

--- About as many bytes as the stand-in counts: what a value weighs on its way.
local function weigh(v)
	local t = type(v)
	if t == "table" then
		local n = 2
		for k, x in v do
			n += weigh(x) + (if type(k) == "string" then #k + 2 else 0)
		end
		return n
	end
	return if t == "number" then 9 elseif t == "string" then #v + 2 else 1
end
local function count(list, n)
	local s = math.floor(MOCK.time) + 1
	list[s] = (list[s] or 0) + n
end

Line.Picture.OnClientEvent:Connect(function(b)
	count(me.bytes, buffer.len(b) + 3)
	me.biggest = math.max(me.biggest or 0, buffer.len(b))
	local s = if me.blind then nil else eyes:add(b)
	if s then
		me.view = s
		me.pictures += 1
		if me.looks then
			me.looks(s)
		end
	end
end)
Line.Say.OnClientEvent:Connect(function(msg)
	count(me.said, weigh(msg))
	if MOCK.keeps then
		table.insert(me.raw, msg)
	end
	local m = ears:hear(msg)
	me[m.m] = m
	me.heard[m.m] = (me.heard[m.m] or 0) + 1
	if m.m == "tell" then
		table.insert(me.told, m)
	elseif m.m == "town" then
		Word.catchUp(me.word, m)
	end
end)

function me.say(m)
	Line.Say:FireServer(Wire.out(m))
end
function me.wants(a, more)
	local m = table.clone(more or {})
	m.m, m.a = "do", a
	me.say(m)
end
function me.body(_, id)
	id = id or (me.welcome and me.welcome.id)
	local i = 0
	while me.view and me.view.fighters[i] do
		local f = me.view.fighters[i]
		if f.pid == id and f.flags % 2 == 1 then
			return f -- the first flag: is alive
		end
		i += 1
	end
	return nil
end
function me.hears(k)
	for _, m in me.told do
		if m.k == k then
			return m
		end
	end
	return nil
end

local n, struck = 0, 0
game:GetService("RunService").Heartbeat:Connect(function()
	if me.still then
		return -- the line is dead, or somebody else does the talking
	end
	local mine, foe = me:body(), if me.foe then me:body(me.foe) else nil
	local to = if foe then { foe.root[0], foe.root[2] } else me.goal
	local gestures = {}
	if mine and to then
		local x, z = to[1] - mine.root[0], to[2] - mine.root[2]
		local far = math.sqrt(x * x + z * z)
		me.yaw = math.atan2(x, z)
		local near = if foe then 1.1 else 0.3
		me.stick = if far > near then { x / far, z / far } else { 0, 0 }
		if foe and far < 1.6 and os.clock() - struck > 0.7 then
			struck = os.clock()
			n = n % 255 + 1
			gestures[0] = { n = n, kind = "slash", ax = -0.5, ay = 0.35, bx = 0.5, by = 0.25, yaw = me.yaw }
		end
	end
	Line.Input:FireServer(Protocol.packInput({
		time = math.floor(os.clock() * 1000) % 65536, seen = 0, mx = me.stick[1], mz = me.stick[2], buttons = me.buttons, target = if foe then foe.id else -1,
		yaw = me.yaw, ax = 0, ay = 0, guard = nil, gestures = gestures,
	}))
end)
Line.Say:FireServer("hello")
