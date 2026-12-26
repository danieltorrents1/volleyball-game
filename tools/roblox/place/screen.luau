--!nonstrict
-- What is written over the fight: the pointer and the name of the part it means, names over heads, who has won how many rounds, the buttons for thumbs, how to play, "Play again",
-- and the title before it all. Blood, breath, wounds, what the keys would do and everything about what has just happened is worked out in shared/hud.js and shared/news.js
-- and drawn by fightscreen.luau. Everything is made here from plain frames, and only written to when it changes.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local News = require(Shared.news).News
local Verdict = require(Shared.verdict).Verdict
local hudOf = require(Shared.hud).hudOf
local Fight = require(script.Parent.fightscreen)
local Parts = require(script.Parent.parts)
local Settings = require(script.Parent.settings)

local Screen = {}
Screen.__index = Screen

local PHASE = Constants.PHASE
local hex = Parts.color
local BOLD, PLAIN = Enum.Font.GothamBlack, Enum.Font.GothamBold
local WHITE, INK, FAINT = hex("#fffaf0"), hex("#17141f"), hex("#b9b3c2")
local BLOOD, BAD, GOLD = hex("#d8433b"), hex("#ff7a66"), hex("#ffcf4a")
local NAMES = 7
local EVERY = 0.09 -- s between two looks at what the screen has to say, as on the page
local NOTHING = { act = nil, w = 0, p = nil } -- what the Use key does when it does nothing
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

--- does = { ui = function(name), say = function(text) }: a sound of the menus, and a line of the announcer. See fightscreen.luau.
function Screen.new(gui: any, does: any?)
	local top = make("ScreenGui", gui, { Name = "Fight", ResetOnSpawn = false, ScreenInsets = Enum.ScreenInsets.None, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 5 })
	local self = setmetatable({ gui = top, w = 0, h = 0, u = 1, names = {}, score = {}, keys = {}, rows = {}, now = 0, hurt = 0, phase = -1, over = false, due = 0, said = nil :: any, facts = {} :: any, news = News.new(), verdict = Verdict.new(), again = nil :: any, play = nil :: any, helped = 0, waited = 0 }, Screen)
	-- Everything that belongs to one's own fight. Behind the title it is not there.
	local hud = frame(top, INK, 1)
	hud.Size = UDim2.fromScale(1, 1)
	self.hud = hud
	self.flash = frame(hud, hex("#b3141a"), 1)
	self.fight = Fight.new(hud, does)
	self.watching = label(hud, PLAIN, WHITE)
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
			o.TextSize = math.clamp(math.round(size * u), 9, 100) -- Roblox writes no larger than that
		end
	end
	put(self.flash, 0, 0, w, h)
	put(self.watching, w / 2 - 300 * u, h - 40 * u, 600 * u, 26 * u, 16)
	-- Both on the right: the left corner belongs to the chat of Roblox.
	for i, s in self.score do
		put(s, w - 276 * u, 62 + (i - 1) * 20 * u, 260 * u, 18 * u, 13)
	end
	self.told = nil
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

local function colorOf(p: any): Color3
	return Parts.color(Constants.COLORS[p.color].hex)
end

--- What News has to know about the room, always the same table.
function Screen:_about(room: any, meId: number, streets: boolean?): any
	local a = self.facts
	a.meId, a.players, a.winner, a.target, a.now = meId, room.players, room.winner, room.target, self.now
	a.mode, a.streets = room.mode or Settings.mode, streets == true
	return a
end

--- One event of the fight. timeline knows who is who.
function Screen:event(e: any, timeline: any, room: any)
	if room == nil then
		return
	end
	local a = self:_about(room, timeline.meId, self.streets)
	a.whose = a.whose or function(id)
		return timeline:who(id)
	end
	self.verdict:event(e, timeline, room)
	self.fight:tell(self.news:event(e, timeline.view, a))
	if e.k == "hit" then
		local victim = timeline:who(e.f)
		if victim and victim.id == timeline.meId then
			self.hurt = math.max(self.hurt, math.clamp(e.dmg / 40, 0.25, 0.7))
		end
	end
end

--- Another match begins: whoever lay there is forgotten, and where one is on the line is said again.
function Screen:clear()
	self.verdict:clear()
	self.news:begin()
end

-- ---------------------------------------------------------------- every frame

local function rounds(n: number): string
	return if n == 1 then "1 round" else `{n} rounds`
end

--- o = { view, me, target, room, meId, mark, near, grab: from Prompts.grabDoes, hands, onScreen: place -> pixels, dt, playing, cover: is the title still up?,
--- streets: out in the open streets, coat: there, the line of what is in one's coat (boards.luau), sign: something else to use is announced already }
function Screen:frame(o: any)
	self.now += o.dt
	local now, view, me, target, u = self.now, o.view, o.me, o.target, self.u
	local alive = me ~= nil and me.alive

	self.streets = o.streets == true
	self.due -= o.dt
	if self.due <= 0 then
		self.due = EVERY
		local touch = o.hands.touch
		self.said = hudOf(view, me, {
			target = if alive then target else nil, grab = o.grab or NOTHING, verdict = self.verdict:now(view, me), touch = touch, helps = not o.sign, brave = o.hands.brave,
			keys = if touch then { grab = "Use", strike = "Tap", hype = "Hype" } else { grab = "E", strike = "Left button", hype = "C" },
			players = if self.streets then JS.list() else o.room.players, streets = self.streets, coat = o.coat, watching = "", before = self.said,
		})
		self.fight:draw(self.said)
	end
	self.fight:tell(self.news:frame(view, self:_about(o.room, o.meId, self.streets)))
	self.fight:frame(o.dt, o.onScreen)
	self.hurt = math.max(0, self.hurt - o.dt * 1.8)
	set(self.flash, "BackgroundTransparency", 1 - math.round(self.hurt * 20) / 20 * 0.55)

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
	set(self.help, "Visible", (self.helped < 25 and alive and not self.over or o.cover) and not hands.touch and self.w > 900 and not self.fight.charted and not (self.said and self.said.judge))
	set(self.card, "Visible", self.over and not o.cover)
	set(self.hud, "Visible", not o.cover)
	set(self.cover, "Visible", o.cover)
	if o.cover then
		set(self.aim, "Text", `Everybody against everybody. First to {rounds(o.room.target)}.`)
		set(self.goes, "Text", if hands.touch then "TAP TO FIGHT" else "CLICK TO FIGHT")
	end
end

--- What a change of phase means for the card at the end, and why one only watches.
function Screen:_phase(o: any)
	local view, room = o.view, o.room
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
	self.phase = view.phase
	if view.phase == PHASE.MATCH_OVER then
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
	self.fight:layout(self.w, self.h, self.u, 62 + (#list * 20 + 8) * self.u)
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
