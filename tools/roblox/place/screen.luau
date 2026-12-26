--!nonstrict
-- What is written over the fight: stamina and blood, whom one is fighting, the pointer and the name of the part it means, who has
-- just done what to whom, who won, "Play again", and the title before it all. Everything is made here from plain frames, and only written to
-- when it changes.
-- The words for events are those of client/news.js.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Injury = require(Shared.injury)
local Weapons = require(Shared.weapons)
local Gear = require(Shared.gear)
local JS = require(Shared.runtime)
local Parts = require(script.Parent.parts)

local Screen = {}
Screen.__index = Screen

local PHASE, PART = Constants.PHASE, Constants.PART
local hex = Parts.color
local BOLD, PLAIN = Enum.Font.GothamBlack, Enum.Font.GothamBold
local WHITE, INK, FAINT = hex("#fffaf0"), hex("#17141f"), hex("#b9b3c2")
local BLOOD, STAMINA, GOOD, BAD, GOLD = hex("#d8433b"), hex("#f2c53d"), hex("#8fe388"), hex("#ff7a66"), hex("#ffcf4a")
local FEED, WORDS, NAMES = 5, 8, 7
local WARNINGS = {
	["train-soon"] = { "STAND CLEAR", "A train is coming" },
	["bridge-soon"] = { "MIND THE GAP", "The bridge is opening" },
	["sign-soon"] = { "LOW BRIDGE", "Change buses or duck" },
	hands = { "MIND THE HANDS", "Jump them" },
}
local PLEAS = { "Please!", "Allow it!", "I have work tomorrow!", "You win, you win!", "My mum is waiting!" }
local HELP = {
	{ "W A S D", "walk" }, { "Left click", "stab where you point" }, { "Drag", "slash along the line you draw" }, { "Hold", "wind up for a heavy blow" },
	{ "Right button", "block; move the mouse to cover one side" }, { "Space", "dodge; hold to jump" }, { "E", "pick up, headbutt, spare, throw" }, { "Hold E", "first aid" },
	{ "C", "hype, when it is full" }, { "Q or wheel", "next enemy" },
}

-- ---------------------------------------------------------------- frames that are only touched when something changes

local written = setmetatable({}, { __mode = "k" }) :: any

local function set(o: any, k: string, v: any)
	local was = written[o]
	if was == nil then
		was = {}
		written[o] = was
	end
	if was[k] ~= v then
		was[k] = v
		o[k] = v
	end
end

local function make(class: string, parent: any, props: { [string]: any }): any
	local o: any = Instance.new(class)
	for k, v in props do
		o[k] = v
	end
	o.Parent = parent
	return o
end

local function frame(parent, color: Color3, clear: number?, round: number?)
	local f = make("Frame", parent, { BackgroundColor3 = color, BackgroundTransparency = clear or 0, BorderSizePixel = 0 })
	if round then
		make("UICorner", f, { CornerRadius = UDim.new(0, round) })
	end
	return f
end

local function label(parent, font: Enum.Font, color: Color3, across: Enum.TextXAlignment?)
	return make("TextLabel", parent, {
		BackgroundTransparency = 1, Font = font, TextColor3 = color, Text = "", TextSize = 14, TextXAlignment = across or Enum.TextXAlignment.Center, TextYAlignment = Enum.TextYAlignment.Center,
		TextStrokeColor3 = INK, TextStrokeTransparency = 0.45, BorderSizePixel = 0,
	})
end

function Screen.new(gui: any)
	local top = make("ScreenGui", gui, { Name = "Fight", ResetOnSpawn = false, ScreenInsets = Enum.ScreenInsets.None, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 5 })
	local self = setmetatable({ gui = top, w = 0, h = 0, u = 1, feed = {}, words = {}, names = {}, score = {}, keys = {}, rows = {}, now = 0, hurt = 0, phase = -1, counted = -1, bannerUntil = 0, over = false, again = nil :: any, play = nil :: any, helped = 0, waited = 0 }, Screen)
	-- Everything that belongs to one's own fight. Behind the title it is not there.
	local hud = frame(top, INK, 1)
	hud.Size = UDim2.fromScale(1, 1)
	self.hud = hud
	self.flash = frame(hud, hex("#b3141a"), 1)
	-- Whoever one is fighting, at the top, and oneself at the bottom.
	local function bars(name)
		local b: any = { back = frame(hud, INK, 0.45, 8) }
		b.name = label(b.back, BOLD, WHITE, Enum.TextXAlignment.Left)
		b.note = label(b.back, PLAIN, FAINT, Enum.TextXAlignment.Right)
		b.bloodBack = frame(b.back, hex("#3b2a33"), 0, 4)
		b.blood = frame(b.bloodBack, BLOOD, 0, 4)
		b.staminaBack = frame(b.back, hex("#3b372a"), 0, 3)
		b.stamina = frame(b.staminaBack, STAMINA, 0, 3)
		b.back.Name = name
		return b
	end
	self.foe, self.me = bars("Foe"), bars("Me")
	self.prompt = label(hud, PLAIN, WHITE)
	self.banner, self.sub = label(hud, BOLD, WHITE), label(hud, PLAIN, WHITE)
	self.watching = label(hud, PLAIN, WHITE)
	for i = 1, FEED do
		self.feed[i] = { label = label(hud, PLAIN, WHITE, Enum.TextXAlignment.Right), till = 0, text = "", color = WHITE }
	end
	for i = 1, WORDS do
		self.words[i] = { label = label(hud, BOLD, WHITE), born = -9, p = nil }
	end
	for i = 1, NAMES do
		local n: any = { name = label(hud, PLAIN, WHITE), back = frame(hud, INK, 0.4, 2) }
		n.bar = frame(n.back, BLOOD, 0, 2)
		self.names[i] = n
	end
	for i = 1, Constants.MAX_PLAYERS do
		self.score[i] = label(hud, PLAIN, WHITE, Enum.TextXAlignment.Right)
	end
	self.help = frame(top, INK, 0.35, 10)
	self.help.ZIndex = 2 -- also over the title: that is where there is time to read it
	for i, line in HELP do
		local k, what = label(self.help, BOLD, GOLD, Enum.TextXAlignment.Left), label(self.help, PLAIN, WHITE, Enum.TextXAlignment.Left)
		k.Text, what.Text = line[1], line[2]
		self.keys[i] = { k, what }
	end
	-- For thumbs: a stick and four buttons. They only show where hands.luau listens.
	self.thumbs = {}
	for name, text in { block = "BLOCK", dodge = "DODGE", grab = "USE", hype = "HYPE", stick = "" } do
		local ring = frame(hud, WHITE, 0.82, 0)
		ring.UICorner.CornerRadius = UDim.new(0.5, 0)
		make("UIStroke", ring, { Color = WHITE, Thickness = 2, Transparency = 0.45 })
		local t = label(ring, BOLD, WHITE)
		t.Size, t.Text = UDim2.fromScale(1, 1), text
		ring.Visible = false
		self.thumbs[name] = ring
	end
	self.knob = frame(hud, WHITE, 0.5, 0)
	self.knob.UICorner.CornerRadius = UDim.new(0.5, 0)
	self.knob.Visible = false
	-- The pointer: a ring that says whether a blow would reach, and the name of what it means.
	self.ring = frame(hud, WHITE, 1, 0)
	self.ring.UICorner.CornerRadius = UDim.new(0.5, 0)
	self.ringEdge = make("UIStroke", self.ring, { Color = WHITE, Thickness = 2 })
	self.dot = frame(hud, WHITE, 0, 0)
	self.dot.UICorner.CornerRadius = UDim.new(0.5, 0)
	self.aimed = label(hud, PLAIN, WHITE, Enum.TextXAlignment.Left)
	-- When it is all over.
	self.card = frame(top, INK, 0.12, 14)
	self.card.Visible = false
	self.title, self.about = label(self.card, BOLD, WHITE), label(self.card, PLAIN, FAINT)
	for i = 1, Constants.MAX_PLAYERS do
		self.rows[i] = { label(self.card, PLAIN, WHITE, Enum.TextXAlignment.Left), label(self.card, PLAIN, WHITE, Enum.TextXAlignment.Right) }
	end
	self.button = make("TextButton", self.card, { BackgroundColor3 = GOLD, BorderSizePixel = 0, Font = BOLD, Text = "PLAY AGAIN", TextColor3 = INK, TextSize = 20, AutoButtonColor = true, TextXAlignment = Enum.TextXAlignment.Center, TextYAlignment = Enum.TextYAlignment.Center })
	make("UICorner", self.button, { CornerRadius = UDim.new(0, 10) })
	self.button.Activated:Connect(function()
		if self.again then
			self.again()
		end
	end)
	-- The title. One click anywhere joins in; in Studio that click is also what gives the window the keyboard.
	self.cover = make("TextButton", top, { Name = "Cover", BackgroundColor3 = INK, BackgroundTransparency = 0.45, BorderSizePixel = 0, Text = "", AutoButtonColor = false, Size = UDim2.fromScale(1, 1) })
	self.name, self.aim = label(self.cover, BOLD, WHITE), label(self.cover, PLAIN, WHITE)
	self.name.Text = "LONDON SIMULATOR"
	self.go = frame(self.cover, GOLD, 0, 10)
	self.goes = label(self.go, BOLD, INK)
	self.goes.Size, self.goes.TextStrokeTransparency = UDim2.fromScale(1, 1), 1
	self.cover.Activated:Connect(function()
		if self.play then
			self.play()
		end
	end)
	return self
end

--- Puts everything in its place for a window of this size.
function Screen:layout(w: number, h: number)
	if w == self.w and h == self.h then
		return
	end
	self.w, self.h = w, h
	local u = math.clamp(math.min(w / 1280, h / 720), 0.62, 1.8)
	self.u = u
	local function put(o, x, y, wide, high, size: number?)
		o.Position, o.Size = UDim2.fromOffset(math.round(x), math.round(y)), UDim2.fromOffset(math.round(wide), math.round(high))
		if size then
			o.TextSize = math.max(9, math.round(size * u))
		end
	end
	put(self.flash, 0, 0, w, h)
	local function bars(b, x, y, wide)
		put(b.back, x - wide * u / 2, y, wide * u, 54 * u)
		put(b.name, 10 * u, 4 * u, wide * u * 0.62, 20 * u, 16)
		put(b.note, wide * u * 0.4, 4 * u, wide * u * 0.6 - 10 * u, 20 * u, 13)
		put(b.bloodBack, 10 * u, 27 * u, wide * u - 20 * u, 11 * u)
		put(b.staminaBack, 10 * u, 42 * u, wide * u - 20 * u, 6 * u)
	end
	bars(self.foe, w / 2, 14 * u, 330)
	bars(self.me, w / 2, h - 72 * u, 360)
	put(self.prompt, w / 2 - 250 * u, h - 104 * u, 500 * u, 24 * u, 16)
	put(self.banner, w / 2 - 480 * u, h * 0.2, 960 * u, 74 * u, 62)
	put(self.sub, w / 2 - 480 * u, h * 0.2 + 72 * u, 960 * u, 30 * u, 21)
	put(self.watching, w / 2 - 300 * u, h - 40 * u, 600 * u, 26 * u, 16)
	-- Both on the right: the left corner belongs to the chat of Roblox.
	for i, s in self.score do
		put(s, w - 276 * u, 62 + (i - 1) * 20 * u, 260 * u, 18 * u, 13)
	end
	self.told = nil
	for _, word in self.words do
		word.label.TextSize = math.round(20 * u)
		word.label.Size = UDim2.fromOffset(300 * u, 26 * u)
	end
	for _, n in self.names do
		n.name.TextSize = math.max(10, math.round(12 * u))
		n.name.Size, n.back.Size = UDim2.fromOffset(160 * u, 16 * u), UDim2.fromOffset(54 * u, 4 * u)
	end
	put(self.help, 18 * u, h - (30 + #HELP * 23) * u, 430 * u, (16 + #HELP * 23) * u)
	for i, k in self.keys do
		put(k[1], 12 * u, (8 + (i - 1) * 23) * u, 110 * u, 23 * u, 13)
		put(k[2], 124 * u, (8 + (i - 1) * 23) * u, 300 * u, 23 * u, 13)
	end
	self.ring.Size, self.dot.Size = UDim2.fromOffset(20 * u, 20 * u), UDim2.fromOffset(5, 5)
	self.aimed.TextSize, self.aimed.Size = math.round(14 * u), UDim2.fromOffset(200 * u, 20 * u)
	put(self.card, w / 2 - 230 * u, h * 0.17, 460 * u, 430 * u)
	put(self.title, 0, 18 * u, 460 * u, 40 * u, 28)
	put(self.about, 0, 58 * u, 460 * u, 22 * u, 14)
	for i, r in self.rows do
		put(r[1], 40 * u, (94 + (i - 1) * 27) * u, 250 * u, 24 * u, 16)
		put(r[2], 260 * u, (94 + (i - 1) * 27) * u, 160 * u, 24 * u, 14)
	end
	put(self.button, 110 * u, 356 * u, 240 * u, 50 * u, 20)
	put(self.name, 0, h * 0.2, w, 84 * u, 76)
	put(self.aim, 0, h * 0.2 + 86 * u, w, 28 * u, 20)
	put(self.go, w / 2 - 150 * u, h * 0.2 + 146 * u, 300 * u, 56 * u)
	self.goes.TextSize = math.round(22 * u)
end

-- ---------------------------------------------------------------- news

function Screen:tell(text: string, color: Color3?)
	-- The newest is at the bottom of the list.
	for i = 1, FEED - 1 do
		local a, b = self.feed[i], self.feed[i + 1]
		a.text, a.color, a.till = b.text, b.color, b.till
	end
	local last = self.feed[FEED]
	last.text, last.color, last.till = text, color or WHITE, self.now + 7
end

function Screen:shout(text: string, sub: string?, seconds: number?, color: Color3?)
	set(self.banner, "Text", text)
	set(self.banner, "TextColor3", color or WHITE)
	set(self.sub, "Text", sub or "")
	self.bannerUntil = self.now + (seconds or 2)
end

--- A word at a place in the fight. p: metres, list from 0.
function Screen:call(text: string, p: any, tone: string?)
	local oldest = self.words[1]
	for _, w in self.words do
		if w.born < oldest.born then
			oldest = w
		end
	end
	-- Two words in one place cannot be read: the later one goes above the other, which rises by itself.
	local y = p[1] + 0.25
	for _ = 1, 3 do
		for _, w in self.words do
			local age = self.now - w.born
			local high = if w.p and age < 1.1 then w.p[1] + age * 0.35 else -9
			if math.abs(high - y) < 0.12 and math.abs(w.p[0] - p[0]) + math.abs(w.p[2] - p[2]) < 0.8 then
				y = high + 0.12
			end
		end
	end
	oldest.born, oldest.p = self.now, { [0] = p[0], y, p[2] }
	oldest.label.Text = text
	oldest.label.TextColor3 = if tone == "good" then GOOD elseif tone == "bad" then BAD else WHITE
end

local BLED = { [Injury.REGION.HEAD] = "throat", [Injury.REGION.BELLY] = "gut", [Injury.REGION.ARM_R] = "arm", [Injury.REGION.ARM_L] = "arm", [Injury.REGION.LEG_R] = "leg", [Injury.REGION.LEG_L] = "leg" }
local PLACES = { thames = "the river", road = "the road", fall = "a long way down", nicked = "the feds", train = "the train", hand = "the clock", sign = "the low bridge", kick = "a boot" }

local function colorOf(p: any): Color3
	return Parts.color(Constants.COLORS[p.color].hex)
end

--- One event of the fight. timeline knows who is who.
function Screen:event(e: any, timeline: any)
	local view = timeline.view
	local function mine(id: number?): boolean
		local p = if id and id >= 0 then timeline:who(id) else nil
		return p ~= nil and p.id == timeline.meId
	end
	local function ours(): boolean
		return mine(e.f) or mine(e.by)
	end
	local tone = if mine(e.f) then "bad" else "good"
	local other = if mine(e.f) then "good" else "bad"
	if e.k == "die" or e.k == "spare" then
		local loser = timeline:who(e.f)
		local winner = if e.by and e.by >= 0 and e.by ~= e.f then timeline:who(e.by) else nil
		if loser == nil or e.how == "left" then
			return
		end
		local how
		if e.k == "spare" then
			how = if winner then "spared by " .. winner.name else "got away"
		elseif e.how == "bled" then
			how = if BLED[e.r] then "bled out: " .. BLED[e.r] else "bled out"
		elseif PLACES[e.how] then
			how = PLACES[e.how]
		elseif e.head == 1 and e.how ~= "blunt" then
			how = "head gone"
		else
			how = string.lower(Weapons.WEAPON_LIST[e.w].name)
		end
		self:tell(if winner and e.k == "die" then `{winner.name}  >  {loser.name}  ({how})` else `{loser.name}: {how}`, colorOf(winner or loser))
	elseif e.k == "hit" then
		if mine(e.f) then
			self.hurt = math.max(self.hurt, math.clamp(e.dmg / 40, 0.25, 0.7))
		end
	elseif e.k == "parry" and e.s and e.s ~= 0 and ours() then
		self:call("Clean!", e.p, other)
	elseif e.k == "guard" and ours() then
		self:call("Guard broken!", e.p, tone)
	elseif e.k == "injury" and ours() then
		local name = Injury.ARTERY
		for _, j in JS.each(Injury.INJURIES) do
			if e.j ~= 0 and j.bit == e.j then
				name = j
			end
		end
		self:call(if e.s == 1 then "Bandage off!" else name.call, e.p, tone)
	elseif e.k == "sever" and e.part ~= PART.HEAD and ours() then
		self:call(if e.part <= PART.FORE_L then "Armless!" else "Legless!", e.p, tone)
	elseif (e.k == "counter" or e.k == "shave") and ours() then
		self:call(if e.k == "counter" then "Counter!" else "Close shave!", e.p, other)
	elseif e.k == "back" and ours() then
		self:call("In the back!", e.p, tone)
	elseif e.k == "winded" and ours() then
		self:call("Winded!", e.p, tone)
	elseif e.k == "disarm" and mine(e.f) then
		self:call("Dropped it!", e.p, "bad")
	elseif e.k == "gear" and ours() then
		self:call(`{Gear.GEAR[Gear.SLOTS[e.r]][e.w].name} gone!`, e.p, tone)
	elseif e.k == "hyped" then
		self:call("Hyped!", e.p, if mine(e.f) then "good" else nil)
	elseif e.k == "aid" and mine(e.f) then
		self:call("Patched up", e.p, "good")
	elseif e.k == "beg" then
		self:call(PLEAS[(e.n - 1) % #PLEAS + 1], e.p)
	elseif e.k == "beat" then
		local loser, winner = timeline:who(e.f), if e.by and e.by >= 0 then timeline:who(e.by) else nil
		if mine(e.by) and loser then
			self:shout(`{loser.name} IS BEATEN`, "Strike to finish it, E to let them go", 3)
		elseif mine(e.f) then
			self:shout("BEATEN", if winner then `{winner.name} decides` else nil, 3, BAD)
		end
	elseif e.k == "feds" then
		self:shout("FEDS!", "Get to the middle", 2.6)
	elseif e.k == "cue" and WARNINGS[e.key] and view.phase == PHASE.FIGHT then
		self:shout(WARNINGS[e.key][1], WARNINGS[e.key][2], 1.5)
	end
end

-- ---------------------------------------------------------------- every frame

local function bar(b: any, name: string, color: Color3, blood: number, stamina: number, note: string)
	set(b.name, "Text", name)
	set(b.name, "TextColor3", color)
	set(b.note, "Text", note)
	-- In steps of half a hundredth: nobody sees less, and most frames then change nothing.
	set(b.blood, "Size", UDim2.fromScale(math.clamp(math.round(blood * 2) / 200, 0, 1), 1))
	set(b.stamina, "Size", UDim2.fromScale(math.clamp(math.round(stamina * 2) / 200, 0, 1), 1))
end

local function rounds(n: number): string
	return if n == 1 then "1 round" else `{n} rounds`
end

--- o = { view, me, target, room, meId, mark, near, grab, hands, onScreen: place -> pixels, dt, playing, cover: is the title still up? }
function Screen:frame(o: any)
	self.now += o.dt
	local now, view, me, target, u = self.now, o.view, o.me, o.target, self.u
	local alive = me ~= nil and me.alive

	set(self.me.back, "Visible", alive)
	if alive then
		local w = Weapons.WEAPON_LIST[me.w]
		local note = if w.ammo then `{w.name}  {me.ammo}` else w.name
		bar(self.me, if me.hype >= Injury.HYPE.max then "HYPE IS FULL" else me.name, if me.hype >= Injury.HYPE.max then GOLD else WHITE, me.blood, me.stamina, if me.gush ~= 0 then "BLEEDING  " .. note else note)
	end
	set(self.foe.back, "Visible", alive and target ~= nil)
	if alive and target then
		bar(self.foe, target.name, colorOf(target), target.blood, target.stamina, Weapons.WEAPON_LIST[target.w].name)
	end
	set(self.prompt, "Text", if alive and o.grab then o.grab else "")
	self.hurt = math.max(0, self.hurt - o.dt * 1.8)
	set(self.flash, "BackgroundTransparency", 1 - math.round(self.hurt * 20) / 20 * 0.55)

	-- Banner, feed and words fade by themselves.
	local left = self.bannerUntil - now
	set(self.banner, "Visible", left > 0)
	set(self.sub, "Visible", left > 0)
	for _, f in self.feed do
		local shown = f.till > now
		set(f.label, "Visible", shown)
		if shown then
			set(f.label, "Text", f.text)
			set(f.label, "TextColor3", f.color)
		end
	end
	for _, w in self.words do
		local age = now - w.born
		local at = if age < 1.1 and w.p then o.onScreen({ [0] = w.p[0], w.p[1] + age * 0.35, w.p[2] }) else nil
		set(w.label, "Visible", at ~= nil)
		if at then
			w.label.Position = UDim2.fromOffset(at[0] - 150 * u, at[1] - 13 * u)
			set(w.label, "TextTransparency", math.clamp(math.round((age - 0.7) * 10) / 4, 0, 1))
		end
	end

	-- Names over the heads of the others.
	local n = 0
	for _, f in JS.each(view.fighters) do
		if f ~= me and f.alive and n < NAMES then
			local at = o.onScreen({ [0] = f.pos[0], f.pos[1] + 0.42, f.pos[2] })
			if at and at[0] > -80 and at[0] < self.w + 80 then
				n += 1
				local tag = self.names[n]
				set(tag.name, "Visible", true)
				set(tag.back, "Visible", true)
				set(tag.name, "Text", f.name)
				set(tag.name, "TextColor3", if f == target then colorOf(f) else FAINT)
				tag.name.Position = UDim2.fromOffset(at[0] - 80 * u, at[1] - 20 * u)
				tag.back.Position = UDim2.fromOffset(at[0] - 27 * u, at[1] - 3 * u)
				set(tag.bar, "Size", UDim2.fromScale(math.clamp(math.round(f.blood) / 100, 0, 1), 1))
			end
		end
	end
	for i = n + 1, NAMES do
		set(self.names[i].name, "Visible", false)
		set(self.names[i].back, "Visible", false)
	end

	self:_phase(o)
	self:_scores(o)
	self:_thumbs(o)

	-- The pointer.
	local hands = o.hands
	local shows = o.playing and not hands.touch
	set(self.ring, "Visible", shows)
	set(self.dot, "Visible", shows)
	local named = o.mark ~= nil and (shows or o.mark.fresh > 0)
	set(self.aimed, "Visible", named)
	if shows then
		local r = 10 * u
		self.ring.Position, self.dot.Position = UDim2.fromOffset(hands.x - r, hands.y - r), UDim2.fromOffset(hands.x - 2, hands.y - 2)
		local color = if o.mark and o.mark.heart then BLOOD elseif o.near then WHITE else FAINT
		set(self.ringEdge, "Color", color)
		set(self.ringEdge, "Transparency", if o.near then 0 else 0.45)
		set(self.dot, "BackgroundColor3", color)
	end
	if named then
		set(self.aimed, "Text", o.mark.name)
		set(self.aimed, "TextColor3", if o.mark.heart then BAD elseif o.mark.fresh > 0 then GOLD else WHITE)
		if hands.touch then
			self.aimed.Position = UDim2.fromOffset(self.w / 2 - 40 * u, self.h * 0.16)
		else
			self.aimed.Position = UDim2.fromOffset(hands.x + 16 * u, hands.y - 10 * u)
		end
	end
	-- How to do it, until the first blows have been struck.
	if view.phase == PHASE.FIGHT and alive then
		self.helped += o.dt
	end
	set(self.help, "Visible", (self.helped < 25 and alive and not self.over or o.cover) and not hands.touch and self.w > 900)
	set(self.card, "Visible", self.over and not o.cover)
	set(self.hud, "Visible", not o.cover)
	set(self.cover, "Visible", o.cover)
	if o.cover then
		set(self.aim, "Text", `Everybody against everybody. First to {rounds(o.room.target)}.`)
		set(self.goes, "Text", if hands.touch then "TAP TO FIGHT" else "CLICK TO FIGHT")
	end
end

--- Counting down, and what a change of phase means.
function Screen:_phase(o: any)
	local view, room = o.view, o.room
	if view.phase == PHASE.COUNTDOWN then
		local n = math.min(4, math.ceil(3.4 - view.clock))
		if n ~= self.counted and n >= 1 and n <= 3 then
			self:shout(tostring(n), `Round {room.round}`, 1)
		end
		self.counted = n
	end
	local winner = nil
	if room.winner then
		for _, p in JS.each(room.players) do
			if p.id == room.winner.id then
				winner = p
			end
		end
	end
	local waits = true -- all places are taken, or the server has only just heard that one wants one
	for _, p in JS.each(room.players) do
		waits = waits and p.id ~= o.meId
	end
	self.waited = if waits and not o.cover then self.waited + o.dt else 0
	waits = self.waited > 1.5
	local out = view.phase == PHASE.FIGHT and (o.me == nil or not o.me.alive)
	set(self.watching, "Text", if waits then "All places are taken. You are in as soon as somebody leaves." elseif out then `{if o.me == nil then "You are in" else "You are out. Back"} from the next round; until then you are a pigeon. Hold {if o.hands.touch then "DODGE" else "Space"} to fly.` else "")
	if view.phase == self.phase then
		return
	end
	local was = self.phase
	self.phase = view.phase
	if view.phase == PHASE.FIGHT and was == PHASE.COUNTDOWN then
		self:shout("FIGHT", nil, 0.9)
	elseif view.phase == PHASE.ROUND_OVER then
		if winner == nil then
			self:shout("NOBODY WINS", "Everybody is out", 3)
		elseif winner.id == o.meId then
			self:shout("YOUR ROUND", `{winner.score} of {room.target}`, 3, GOLD)
		else
			self:shout(`{string.upper(winner.name)} WINS`, `{winner.score} of {room.target}`, 3, colorOf(winner))
		end
	elseif view.phase == PHASE.MATCH_OVER then
		self.bannerUntil = 0
		set(self.title, "Text", if winner == nil then "ALL OVER" elseif winner.id == o.meId then "YOU WIN" else `{string.upper(winner.name)} WINS`)
		set(self.title, "TextColor3", if winner then colorOf(winner) else WHITE)
		set(self.about, "Text", `first to {rounds(room.target)}`)
	end
	self.over = view.phase == PHASE.MATCH_OVER
end

--- Who has won how many rounds; and the same again, larger, when it is over.
function Screen:_scores(o: any)
	if self.told == o.room then
		return
	end
	self.told = o.room
	local list = {}
	for _, p in JS.each(o.room.players) do
		table.insert(list, p)
	end
	table.sort(list, function(a, b)
		if a.score ~= b.score then
			return a.score > b.score
		elseif a.kills ~= b.kills then
			return a.kills > b.kills
		end
		return a.id < b.id
	end)
	-- The news come right below whoever plays.
	for i, f in self.feed do
		f.label.Position = UDim2.fromOffset(math.round(self.w - 420 * self.u), math.round(62 + (#list * 20 + 8 + (i - 1) * 21) * self.u))
		f.label.Size = UDim2.fromOffset(math.round(404 * self.u), math.round(20 * self.u))
		f.label.TextSize = math.max(9, math.round(14 * self.u))
	end
	for i = 1, Constants.MAX_PLAYERS do
		local p, line, row = list[i], self.score[i], self.rows[i]
		set(line, "Visible", p ~= nil)
		set(row[1], "Visible", p ~= nil)
		set(row[2], "Visible", p ~= nil)
		if p then
			set(line, "Text", `{if p.id == o.meId then "(you)  " else ""}{p.name}   {p.score}`)
			set(line, "TextColor3", colorOf(p))
			set(line, "TextTransparency", if p.alive then 0 else 0.5)
			set(row[1], "Text", p.name)
			set(row[1], "TextColor3", colorOf(p))
			set(row[2], "Text", `{rounds(p.score)}, {p.kills} out`)
		end
	end
end

function Screen:_thumbs(o: any)
	local hands = o.hands
	local shown = hands.touch and o.playing
	for name, ring in self.thumbs do
		local b = if name == "stick" then hands.stick else hands.buttons[name]
		set(ring, "Visible", shown and (name ~= "hype" or hands.brave))
		if shown then
			set(ring, "Position", UDim2.fromOffset(math.round(b.x - b.r), math.round(b.y - b.r)))
			set(ring, "Size", UDim2.fromOffset(math.round(b.r * 2), math.round(b.r * 2)))
		end
	end
	set(self.knob, "Visible", shown)
	if shown then
		local r = hands.stick.r * 0.45
		local x, y = hands.stick.x, hands.stick.y
		for _, f in hands.fingers do
			if f.role == "move" then
				x, y = x + math.clamp(f.x - f.x0, -hands.stick.r, hands.stick.r), y + math.clamp(f.y - f.y0, -hands.stick.r, hands.stick.r)
			end
		end
		set(self.knob, "Size", UDim2.fromOffset(math.round(r * 2), math.round(r * 2)))
		self.knob.Position = UDim2.fromOffset(x - r, y - r)
	end
end

return Screen
