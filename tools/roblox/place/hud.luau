--!nonstrict
-- What is written over the streets and over a fight in them: one's own blood, breath and weapon, whoever one is fighting, the pointer, what a key would do now, finish
-- or spare, words at a wound, who has beaten whom, the buttons for thumbs, and the title before it all. What it says comes from shared/hud.js and shared/news.js,
-- worked out once for the page and for Roblox; this file knows no conditions, only how a bar or a plate looks. Ps, tasks and boards are in boards.luau, names and
-- signs in signs.luau. (screen.luau does the same for the fight without a town.)
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local Paper = require(script.Parent.paper)
local Parts = require(script.Parent.parts)

local Hud = {}
Hud.__index = Hud

local hex = Parts.color
local set, at, put, fill, make, frame, label, wide, px = Paper.set, Paper.at, Paper.put, Paper.fill, Paper.make, Paper.frame, Paper.label, Paper.wide, Paper.px
local TITLE, BOLD, PLAIN = Paper.TITLE, Paper.BOLD, Paper.PLAIN
local INK, WHITE, FAINT, GOLD = Paper.INK, Paper.WHITE, Paper.FAINT, Paper.GOLD
local BLOOD, PALE, BREATH, SPENT, GOOD, BAD = hex("#cf2a30"), hex("#ff7a70"), hex("#8ec7e8"), hex("#e8f4ff"), hex("#8fe388"), hex("#ff8a76")
local BACK = hex("#0f1118")
local FEED, WORDS, STAY = 4, 8, 7 -- lines, words at once, seconds a line stays
local FULL = UDim2.fromScale(1, 1)
local BLANK = {} :: any -- nothing to say: behind the title
--- The colours of shared/constants.js by their names.
local COLOR = {} :: any
for _, c in JS.each(Constants.COLORS) do
	COLOR[c.key] = hex(c.hex)
end

--- The little figure that shows what still works, in a box of 40 by 70, seen from behind: its right is the player's right. One piece for each of PARTS, then the collar.
local DOLL = {
	{ 13.8, 1.8, 12.4, 12.4 }, { 12.5, 16, 15, 14 }, { 13, 31, 14, 6.5 }, { 30, 16.5, 5, 12.5 }, { 31, 30.5, 5, 12 }, { 5, 16.5, 5, 12.5 }, { 4, 30.5, 5, 12 },
	{ 21, 39, 6.2, 13.5 }, { 22, 54, 5, 15 }, { 12.8, 39, 6.2, 13.5 }, { 13, 54, 5, 15 }, { 12.5, 13.5, 15, 3 },
}
local LOOKS = { fine = WHITE, hurt = hex("#f0a93a"), ruined = hex("#d8232a"), gone = hex("#3a3942"), collar = hex("#3a3942") }
local PLATES = { whole = hex("#8fb9de"), dented = hex("#5d7f9f") } :: any
--- Where the small signs of a region go, and what they look like: blood runs, a bone is broken, a tendon is cut, or it is bandaged.
local SIGNS = {
	{ drop = { 29, 14 }, wrap = { 20, 5 } }, { bone = { 16, 23 }, wrap = { 20, 24 } }, { drop = { 20, 33 }, wrap = { 20, 34 } },
	{ drop = { 38, 24 }, tendon = { 33, 23 }, bone = { 34, 36 }, wrap = { 33, 24 } }, { drop = { 2, 24 }, tendon = { 7, 23 }, bone = { 6, 36 }, wrap = { 7, 24 } },
	{ drop = { 32, 56 }, tendon = { 24, 45 }, bone = { 25, 60 }, wrap = { 24, 46 } }, { drop = { 8, 56 }, tendon = { 16, 45 }, bone = { 15, 60 }, wrap = { 16, 46 } },
} :: any
local MARKS = { drop = { hex("#ff3b41"), 7, 7 }, bone = { hex("#ffc928"), 8, 4 }, tendon = { hex("#ffffff"), 8, 3 }, wrap = { hex("#ffffff"), 9, 5 } } :: any

local CLEAR = 0.58 -- how much of the town one sees behind the title
local CHOICES = { hat = Constants.HATS, color = Constants.COLORS, skin = Constants.SKINS } :: any

--- What is on which key: about town, and in a fight.
local HELP = {
	mouse = {
		{ { "W A S D", "walk" }, { "Mouse", "look round" }, { "Shift", "no hurry" }, { "E", "what the sign in front of you says" }, { "M", "phone: map, work, crew, your things" }, { "T", "say something" }, { "X", "weapon out, or back in the coat" } },
		{ { "Left click", "stab where you point" }, { "Drag", "slash along the line you draw" }, { "Hold", "wind up for a heavy blow" }, { "Right button", "block; move the mouse to cover one side" }, { "Space", "dodge; hold to jump" }, { "Hold E", "first aid" }, { "C", "hype, when it is full" } },
	},
	pad = {
		{ { "Left stick", "walk" }, { "Right stick", "look round" }, { "X", "what the sign in front of you says" }, { "View", "phone: map, work, crew, your things" }, { "D-pad up", "say something" }, { "Y", "weapon out, or back in the coat" }, { "D-pad", "on this title: who you are" } },
		{ { "RT", "stab; hold for a heavy blow" }, { "Right stick", "flick it to slash that way" }, { "LT", "block; the right stick covers one side" }, { "A", "dodge; hold to jump" }, { "Hold X", "first aid" }, { "B", "hype, when it is full" } },
	},
} :: any

-- ---------------------------------------------------------------- what it is made of

local function doll(parent: any): any
	local node = frame(parent, INK, 1)
	local d = { node = node, parts = {}, signs = {}, body = nil :: any, k = 1 }
	for i, b in DOLL do
		d.parts[i] = frame(node, WHITE, 0, if i == 1 then 0.5 else 0.35)
		d.parts[i].Visible = i <= 11
	end
	return d
end

--- The same body as last time means that nothing has changed: hud.js sees to that.
local function shows(d: any, body: any)
	if body == d.body then
		return
	end
	d.body = body
	for i, o in d.parts do
		local p = body.parts[i - 1]
		local collar = i > 11
		if collar then
			set(o, "Visible", p.plate ~= "")
		end
		set(o, "BackgroundColor3", if p.plate ~= "" and (collar or p.look == "fine") then PLATES[p.plate] else LOOKS[p.look])
		set(o, "BackgroundTransparency", if p.look == "gone" then 0.55 else 0)
	end
	local n = 0
	for _, s in JS.each(body.signs) do
		n += 1
		local o = d.signs[n]
		if o == nil then
			o = frame(d.node, WHITE, 0, 2)
			make("UIStroke", o, { Color = INK, Thickness = 1 })
			d.signs[n] = o
		end
		local look, where = MARKS[s.kind], (SIGNS[s.region + 1] or SIGNS[1])[s.kind] or { 20, 33 }
		set(o, "Visible", true)
		set(o, "BackgroundColor3", look[1])
		put(o, (where[1] - look[2] / 2) * d.k, (where[2] - look[3] / 2) * d.k, math.max(3, look[2] * d.k), math.max(3, look[3] * d.k))
	end
	for i = n + 1, #d.signs do
		set(d.signs[i], "Visible", false)
	end
end

--- A plate with a figure, a name, something small beside it, blood, breath and three bolts.
local function plate(parent: any, name: string): any
	local node = frame(parent, BACK, 0.28, 5)
	node.Name = name
	local p: any = { node = node, doll = doll(node), name = label(node, BOLD, WHITE, "Left"), note = label(node, PLAIN, FAINT, "Right"), bolts = {}, blood = frame(node, hex("#33191d"), 0, 3), breath = frame(node, hex("#1d2a33"), 0, 2) }
	p.bloodBar, p.breathBar = frame(p.blood, BLOOD, 0, 3), frame(p.breath, BREATH, 0, 2)
	p.bloodBar.Size, p.breathBar.Size = FULL, FULL
	for i = 1, 3 do
		local back = frame(node, hex("#2b2a33"), 0, 2)
		p.bolts[i] = frame(back, GOLD, 0, 2)
		p.bolts[i].Size = UDim2.fromScale(0, 1)
	end
	node.Visible = false
	return p
end

--- A key and what it does.
local function hint(parent: any): any
	local node = frame(parent, BACK, 0.2, 4)
	local h = { node = node, key = frame(node, WHITE, 0, 4), what = label(node, BOLD, WHITE, "Left"), more = label(node, PLAIN, FAINT, "Left") }
	h.cap = label(h.key, BOLD, INK)
	h.cap.Size = FULL
	node.Visible = false
	return h
end

function Hud.new(parent: any)
	local top = make("ScreenGui", parent, { Name = "Street", ResetOnSpawn = false, ScreenInsets = Enum.ScreenInsets.None, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 5 })
	-- What moves in every frame has a gui of its own: moving the pointer must not make Roblox lay out all of the rest.
	local quick = make("ScreenGui", parent, { Name = "Pointer", ResetOnSpawn = false, ScreenInsets = Enum.ScreenInsets.None, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 7 })
	local self = setmetatable({
		gui = top, quick = quick, w = 0, h = 0, side = 0, touch = false, base = 0, u = 1, now = 0, hurt = 0, dark = 0, bannerTill = 0, feed = {}, words = {}, thumbs = {}, helps = {}, said = nil :: any, room = {},
		play = nil :: any, pressed = nil :: any,
	}, Hud)
	self.flash = frame(top, hex("#b3141a"), 1)
	self.flash.Size, self.flash.Visible = FULL, false
	self.me, self.foe = plate(top, "Me"), plate(top, "Foe")
	self.pill = frame(top, BACK, 0.2, 4)
	self.pillText, self.pill.Visible = label(self.pill, BOLD, WHITE), false
	self.pillText.Size = FULL
	self.prompt = hint(top)
	self.banner, self.sub = label(top, TITLE, WHITE, nil, true), label(top, BOLD, WHITE, nil, true)
	for i = 1, FEED do
		self.feed[i] = { node = label(top, BOLD, WHITE, "Right", true), till = 0, text = "", color = WHITE }
		self.feed[i].node.Visible = false
	end
	for i = 1, WORDS do
		self.words[i] = { node = label(quick, TITLE, WHITE, nil, true), born = -9, p = nil }
		self.words[i].node.Name, self.words[i].node.Visible = "Word", false
	end
	-- Finish or spare, or whoever is waited for.
	local judge = frame(top, BACK, 0.15, 6)
	judge.Visible = false
	self.judge = { node = judge, title = label(judge, TITLE, WHITE), text = label(judge, PLAIN, WHITE), finish = hint(judge), mercy = hint(judge), back = frame(judge, hex("#33191d"), 0, 2) }
	self.judge.fuse = frame(self.judge.back, GOLD, 0, 2)
	self.judge.text.TextWrapped = true
	-- For thumbs: a stick and the buttons. They only show where controls.luau listens.
	for _, name in { "block", "dodge", "grab", "hype", "draw", "talk", "phone", "stick" } do
		local ring = frame(top, BACK, 0.5, 0.5)
		make("UIStroke", ring, { Color = WHITE, Thickness = 2, Transparency = 0.35 })
		local t = label(ring, BOLD, WHITE)
		t.Size, t.Name = FULL, "Word"
		ring.Visible = false
		self.thumbs[name] = { node = ring, word = t }
	end
	self.knob = frame(quick, WHITE, 0.45, 0.5)
	self.knob.Visible = false
	-- The pointer: a ring that says whether a blow would reach, and the name of what it means.
	self.ring, self.dot = frame(quick, WHITE, 1, 0.5), frame(quick, WHITE, 0, 0.5)
	self.edge = make("UIStroke", self.ring, { Color = WHITE, Thickness = 2 })
	self.aimed = label(quick, BOLD, WHITE, "Left", true)
	self.aimed.Name = "Aimed"
	self.ring.Visible, self.dot.Visible, self.aimed.Visible = false, false, false
	-- Through a door it goes dark for a moment.
	self.night = frame(quick, hex("#000000"), 1)
	self.night.Size, self.night.Visible = FULL, false
	-- The title. One click anywhere joins in; in Studio that click is also what gives the window the keyboard.
	local cover = make("TextButton", top, { Name = "Cover", BackgroundColor3 = BACK, BackgroundTransparency = 0, BorderSizePixel = 0, Text = "", AutoButtonColor = false, Size = FULL })
	self.cover = { node = cover, title = label(cover, TITLE, WHITE, nil, true), about = label(cover, BOLD, WHITE, nil, true), go = frame(cover, GOLD, 0, 6), help = { frame(cover, BACK, 0.2, 6), frame(cover, BACK, 0.2, 6) }, rows = {} }
	self.cover.goes = label(self.cover.go, TITLE, INK)
	self.cover.goes.Size = FULL
	self.cover.title.Text = "LONDON SIMULATOR"
	self.cover.clear = 0 -- 0: dark, 1: the town behind it can be seen
	for side = 1, 2 do
		for i = 1, 7 do
			table.insert(self.cover.rows, { side = side, i = i, key = label(self.cover.help[side], BOLD, GOLD, "Left"), what = label(self.cover.help[side], PLAIN, WHITE, "Left") })
		end
	end
	cover.Activated:Connect(function()
		if self.play then
			self.play()
		end
	end)
	-- Who one is, to step through. One stands behind it oneself, and changes with it.
	-- A button that does nothing: a click between the arrows would fall through a frame, and one would step out by accident.
	local who = make("TextButton", cover, { Name = "Who", BackgroundColor3 = BACK, BackgroundTransparency = 0.2, BorderSizePixel = 0, AutoButtonColor = false, Text = "" })
	make("UICorner", who, { CornerRadius = UDim.new(0, 6) })
	self.cover.who, self.cover.choices = who, {}
	for i, what in { "hat", "color", "skin" } do
		local row = { what = what, text = label(who, BOLD, WHITE), spot = frame(who, WHITE, 0, 0.5), steps = {} }
		for side, sign in { "<", ">" } do
			local b = make("TextButton", who, { BackgroundColor3 = WHITE, BackgroundTransparency = 0.88, BorderSizePixel = 0, AutoButtonColor = true, Font = TITLE, TextColor3 = WHITE, Text = sign, TextSize = 20, TextXAlignment = Enum.TextXAlignment.Center, TextYAlignment = Enum.TextYAlignment.Center })
			make("UICorner", b, { CornerRadius = UDim.new(0, 4) })
			b.Activated:Connect(function()
				if self.choose then
					self.choose(what, side * 2 - 3)
				end
			end)
			row.steps[side] = b
		end
		self.cover.choices[i] = row
	end
	return self
end

--- Puts everything in its place for a window of this size. side: pixels to the left and right that belong to a notch. touch: for thumbs one's own plate is on the left
--- under the purse of boards.luau, because an open board needs the rest of a small screen and thumbs the bottom of it.
function Hud:layout(w: number, h: number, side: number, touch: boolean)
	if w == self.w and h == self.h and side == self.side and touch == self.touch then
		return
	end
	self.w, self.h, self.side, self.touch, self.said = w, h, side, touch, nil
	local u = math.clamp(math.min(w / 1280, h / 720), 0.62, 1.8) -- the same as in boards.luau, which hangs Ps and tasks beside our own plate
	self.u = u
	self.base = if touch then h - 12 else h - 88 * u -- what else is written at the bottom is stacked up from here
	local function bars(p: any, x: number, y: number, W: number, H: number)
		put(p.node, x - W * u / 2, y, W * u, H * u)
		local k = (H - 8) / 70 * u
		p.doll.k = k
		put(p.doll.node, 6 * u, 4 * u, 40 * k, 70 * k)
		for i, b in DOLL do
			put(p.doll.parts[i], b[1] * k, b[2] * k, b[3] * k, b[4] * k)
		end
		p.doll.body = nil
		local left = 12 * u + 40 * k
		local room = W * u - left - 8 * u
		p.room = room
		put(p.name, left, 4 * u, room, 22 * u)
		put(p.note, left, 4 * u, room - 54 * u, 22 * u)
		set(p.name, "TextSize", px(18 * u))
		set(p.note, "TextSize", px(14 * u))
		for i, b in p.bolts do
			put(b.Parent, left + room - (4 - i) * 16 * u, 9 * u, 13 * u, 11 * u)
		end
		put(p.blood, left, (H - 38) * u, room, 14 * u)
		put(p.breath, left, (H - 19) * u, room, 9 * u)
	end
	if touch then
		bars(self.me, side + 12 + 180 * u, 94, 360, 70)
	else
		bars(self.me, w / 2, h - 88 * u, 360, 70)
	end
	bars(self.foe, w / 2, 14 * u, 330, 62)
	put(self.banner, 0, h * 0.2, w, 70 * u)
	put(self.sub, 0, h * 0.2 + 66 * u, w, 30 * u)
	set(self.banner, "TextSize", px(math.min(58 * u, 100)))
	set(self.sub, "TextSize", px(23 * u))
	for i, f in self.feed do
		put(f.node, w - side - 436 * u, (66 + (i - 1) * 22) * u, 420 * u, 21 * u)
		set(f.node, "TextSize", px(16 * u))
	end
	for _, word in self.words do
		set(word.node, "TextSize", px(24 * u))
		put(word.node, 0, 0, 300 * u, 28 * u)
	end
	put(self.ring, 0, 0, 20 * u, 20 * u)
	put(self.dot, 0, 0, 5, 5)
	put(self.aimed, 0, 0, 200 * u, 20 * u)
	set(self.aimed, "TextSize", px(16 * u))
	-- What the keys do about town on the left, in a fight on the right: between them one sees oneself, where the camera of a walk puts us.
	local c, H = self.cover, 7 * 28 * u + 22 * u
	local sides = { { math.max(12, w * 0.345 - 440 * u), math.min(440 * u, w * 0.345 - 12) }, { w * 0.5, math.min(470 * u, w * 0.5 - 12) } }
	put(c.title, 0, h * 0.12, w, 84 * u)
	put(c.about, 0, h * 0.12 + 84 * u, w, 30 * u)
	put(c.go, w / 2 - 170 * u, h * 0.12 + 134 * u, 340 * u, 58 * u)
	set(c.title, "TextSize", px(math.min(80 * u, w * 0.1, 100))) -- Roblox has no larger letters
	set(c.about, "TextSize", px(math.min(20 * u, w * 0.026)))
	set(c.goes, "TextSize", px(25 * u))
	for side, s in sides do
		put(c.help[side], s[1], h * 0.12 + 216 * u, s[2], H)
	end
	for _, r in c.rows do
		local y = 11 * u + (r.i - 1) * 28 * u
		put(r.key, 16 * u, y, 112 * u, 28 * u)
		put(r.what, 128 * u, y, sides[r.side][2] - 140 * u, 28 * u)
		set(r.key, "TextSize", px(17 * u))
		set(r.what, "TextSize", px(17 * u))
	end
	c.device = nil
	-- Thumbs want more room, and there is nothing beside us then.
	local W, row = if touch then 236 else 300 * u, if touch then 40 else 34 * u
	put(c.who, if touch then w - side - W - 6 else w * 0.4225 - W / 2, if touch then h - 3 * row - 24 else h - 3 * row - 40 * u, W, 3 * row + 8)
	for i, r in c.choices do
		local y = 4 + (i - 1) * row
		put(r.steps[1], 5, y + 2, row, row - 4)
		put(r.steps[2], W - row - 5, y + 2, row, row - 4)
		put(r.text, row + 5, y, W - 2 * row - 10, row)
		put(r.spot, row + 14, y + row / 2 - 7, 14, 14)
		set(r.text, "TextSize", px(if touch then 14 else 16 * u))
	end
end

--- Where a sign must not hang: so many pixels at the bottom belong to what is written there.
function Hud:low(touch: boolean): number
	return if touch then 90 else 128 * self.u
end

-- ---------------------------------------------------------------- news: see shared/news.js

function Hud:tell(n: any)
	local t = self.now
	if n.to == "word" then
		self:_call(n.text, n.p, n.tone)
	elseif n.to == "banner" then
		set(self.banner, "Text", n.text)
		set(self.banner, "TextColor3", COLOR[n.color] or WHITE)
		set(self.sub, "Text", n.sub)
		self.bannerTill = t + n.secs
	elseif n.to == "feed" then
		-- The newest is at the bottom of the list.
		for i = 1, FEED - 1 do
			local a, b = self.feed[i], self.feed[i + 1]
			a.text, a.color, a.till = b.text, b.color, b.till
		end
		local last = self.feed[FEED]
		last.text = if n.killer then `{n.killer.name}  >  {n.victim.name}  ({n.words})` else `{n.victim.name}: {n.words}`
		last.color, last.till = COLOR[(n.killer or n.victim).color] or WHITE, t + STAY
	end
end

--- A word at a place in the fight. p: metres, list from 0.
function Hud:_call(text: string, p: any, tone: string)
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
			if math.abs(high - y) < 0.14 and math.abs(w.p[0] - p[0]) + math.abs(w.p[2] - p[2]) < 0.8 then
				y = high + 0.14
			end
		end
	end
	oldest.born, oldest.p = self.now, JS.list(p[0], y, p[2])
	set(oldest.node, "Text", text)
	set(oldest.node, "TextColor3", if tone == "good" then GOOD elseif tone == "bad" then BAD else WHITE)
end

--- A blow that cost us so much blood.
function Hud:hit(dmg: number)
	self.hurt = math.max(self.hurt, math.clamp(dmg / 40, 0.25, 0.7))
end

--- Black for a moment: we have gone through a door, or everything is new.
function Hud:blink()
	self.dark = 1.3
end

-- ---------------------------------------------------------------- every frame

local function meters(p: any, s: any)
	-- In whole hundredths, as hud.js gives them: most frames change nothing.
	fill(p.bloodBar, s.blood)
	fill(p.breathBar, s.breath)
	for i, b in p.bolts do
		fill(b, math.round(s.bolts[i - 1] * 8) / 8)
	end
	shows(p.doll, s.body)
end

--- Lays a key and its words out. Returns how wide and how high it has become.
local function lay(h: any, u: number, cap: string, what: string, more: string, risky: boolean): (number, number)
	local size, small = px(17 * u), px(14 * u)
	local tw, th = wide(what, size, BOLD)
	local mw, mh = 0, 0
	if more ~= "" then
		mw, mh = wide(more, small, PLAIN)
	end
	local key = if cap ~= "" then math.max(size * 1.5, (wide(cap, size, BOLD)) + size * 0.7) else 0
	local pad = math.round(size * 0.5)
	local W, H = math.max(tw, mw) + pad * 2 + (if key > 0 then key + pad else 0), th + mh + pad
	set(h.key, "Visible", key > 0)
	if key > 0 then
		put(h.key, pad, (H - size * 1.4) / 2, key, size * 1.4)
		set(h.cap, "Text", cap)
		set(h.cap, "TextSize", size)
	end
	local left = pad + (if key > 0 then key + pad else 0)
	set(h.what, "Text", what)
	set(h.what, "TextSize", size)
	set(h.what, "TextColor3", if risky then BAD else WHITE)
	put(h.what, left, pad / 2, tw + 2, th)
	set(h.more, "Text", more)
	set(h.more, "TextSize", small)
	put(h.more, left, pad / 2 + th, mw + 2, mh)
	return W, H
end

--- Everything hud.js has worked out anew.
function Hud:_state(said: any, touch: boolean)
	local u, own, foe = self.u, said.own, said.foe
	set(self.me.node, "Visible", own ~= nil)
	if own then
		meters(self.me, own)
		local w = own.weapon
		set(self.me.name, "Text", w.name)
		set(self.me.name, "TextColor3", if w.empty then BAD else WHITE)
		set(self.me.note, "Text", if w.away then w.where elseif w.ammo ~= "" then w.ammo elseif own.spend ~= "" then `Hype: {own.spend}` elseif w.toss ~= "" then `{w.toss}: throw` else "")
		set(self.me.note, "TextColor3", if own.spend ~= "" and not w.away then GOLD else FAINT)
	end
	set(self.foe.node, "Visible", own ~= nil and foe ~= nil)
	if foe then
		meters(self.foe, foe)
		set(self.foe.name, "Text", foe.name)
		set(self.foe.name, "TextColor3", COLOR[foe.color] or WHITE)
		set(self.foe.note, "Text", if foe.open then "Open!" else "")
		set(self.foe.note, "TextColor3", GOLD)
	end
	local note = own and own.note
	set(self.pill, "Visible", note ~= nil)
	local y = self.base
	if note then
		local size = px(16 * u)
		local text = if note.kind == "aid" then `{note.text} {math.round(note.done * 100)}%` else note.text
		local tw, th = wide(text, size, BOLD)
		y -= th + 12 * u
		set(self.pillText, "Text", text)
		set(self.pillText, "TextSize", size)
		set(self.pillText, "TextColor3", if note.kind == "bleeds" or note.kind == "slack" then BAD elseif note.kind == "hyped" then GOLD else WHITE)
		put(self.pill, (self.w - tw) / 2 - 10 * u, y, tw + 20 * u, th + 6 * u)
	end
	local p = said.prompt
	set(self.prompt.node, "Visible", p ~= nil)
	if p then
		local W, H = lay(self.prompt, u, if touch then "" else p.cap, p.what, p.more, p.risky)
		put(self.prompt.node, (self.w - W) / 2, y - H - 6 * u, W, H)
	end
	self:_judges(said.judge)
end

function Hud:_judges(v: any)
	local j, u = self.judge, self.u
	set(j.node, "Visible", v ~= nil)
	if v == nil then
		return
	end
	local W, y = 460 * u, 12 * u
	set(j.title, "Text", v.title)
	set(j.title, "TextSize", px(24 * u))
	put(j.title, 0, y, W, 28 * u)
	y += 32 * u
	set(j.text, "Visible", v.text ~= "")
	set(j.finish.node, "Visible", v.finish ~= nil)
	set(j.mercy.node, "Visible", v.mercy ~= nil)
	if v.text ~= "" then
		set(j.text, "Text", v.text)
		set(j.text, "TextSize", px(16 * u))
		put(j.text, 16 * u, y, W - 32 * u, 40 * u)
		y += 44 * u
	end
	if v.finish then
		local _, H = lay(j.finish, u, v.finish.cap, v.finish.what, v.finish.brings, true)
		put(j.finish.node, 12 * u, y, W - 24 * u, H)
		y += H + 6 * u
		_, H = lay(j.mercy, u, v.mercy.cap, v.mercy.what, v.mercy.brings, false)
		set(j.mercy.what, "TextTransparency", if v.far then 0.5 else 0)
		put(j.mercy.node, 12 * u, y, W - 24 * u, H)
		y += H + 6 * u
	end
	set(j.back, "Visible", v.left >= 0)
	if v.left >= 0 then
		put(j.back, 12 * u, y + 2 * u, W - 24 * u, 6 * u)
		fill(j.fuse, v.left)
		y += 14 * u
	end
	put(j.node, (self.w - W) / 2, self.base - 22 * u - y, W, y)
end

--- o = { said, mark, near, controls, onScreen: place -> pixels, dt, playing, cover: is the title still up?, waits: is there no town to see yet?, look: who we are, { hat, color, skin }, or nil, known: have we been here before? }
function Hud:frame(o: any)
	self.now += o.dt
	local t, u, controls = self.now, self.u, o.controls
	local touch = controls.device == "touch"
	local said = if o.cover then BLANK else o.said
	if said ~= self.said then
		self.said = said
		self:_state(said, touch)
	end
	-- What is nearly gone throbs, twice a second.
	local own = said.own
	if own then
		local beat = t * 2 % 1 < 0.5
		set(self.me.bloodBar, "BackgroundColor3", if own.pale and beat then PALE else BLOOD)
		set(self.me.breathBar, "BackgroundColor3", if own.spent and beat then SPENT else BREATH)
	end
	self.hurt = math.max(0, self.hurt - o.dt * 1.8)
	set(self.flash, "Visible", self.hurt > 0.02)
	set(self.flash, "BackgroundTransparency", 1 - math.round(self.hurt * 20) / 20 * 0.55)
	if self.dark > 0 then
		self.dark = math.max(0, self.dark - o.dt / 0.3)
		set(self.night, "BackgroundTransparency", 1 - math.min(1, self.dark))
	end
	set(self.night, "Visible", self.dark > 0)
	set(self.banner, "Visible", self.bannerTill > t)
	set(self.sub, "Visible", self.bannerTill > t)
	for _, f in self.feed do
		local shown = f.till > t and not o.cover
		set(f.node, "Visible", shown)
		if shown then
			set(f.node, "Text", f.text)
			set(f.node, "TextColor3", f.color)
		end
	end
	for _, w in self.words do
		local age = t - w.born
		local spot = if age < 1.1 and w.p then o.onScreen(JS.list(w.p[0], w.p[1] + age * 0.35, w.p[2])) else nil
		set(w.node, "Visible", spot ~= nil)
		if spot then
			at(w.node, spot[0] - 150 * u, spot[1] - 14 * u)
			local clear = math.clamp(math.round((age - 0.7) * 10) / 4, 0, 1)
			set(w.node, "TextTransparency", clear)
			set(w.node, "TextStrokeTransparency", 0.35 + clear * 0.65)
		end
	end
	self:_thumbs(controls, touch and o.playing and not controls.lent)
	self:_pointer(o, touch)
	self:_cover(o)
end

function Hud:_pointer(o: any, touch: boolean)
	local controls, u = o.controls, self.u
	local shows_ = o.playing and controls.device == "mouse" and not controls.lent and not controls.walking
	set(self.ring, "Visible", shows_)
	set(self.dot, "Visible", shows_)
	local named = o.mark ~= nil and (shows_ or o.mark.fresh > 0)
	set(self.aimed, "Visible", named)
	if shows_ then
		at(self.ring, controls.x - 10 * u, controls.y - 10 * u)
		at(self.dot, controls.x - 2, controls.y - 2)
		local color = if o.mark and o.mark.heart then BLOOD elseif o.near then WHITE else FAINT
		set(self.edge, "Color", color)
		set(self.edge, "Transparency", if o.near then 0 else 0.45)
		set(self.dot, "BackgroundColor3", color)
	end
	if named then
		set(self.aimed, "Text", o.mark.name)
		set(self.aimed, "TextColor3", if o.mark.heart then BAD elseif o.mark.fresh > 0 then GOLD else WHITE)
		if shows_ then
			-- To the right of the ring; at the edge of the screen to the left of it.
			local long = wide(o.mark.name, px(16 * u), BOLD)
			at(self.aimed, if controls.x + 20 * u + long > self.w then controls.x - 16 * u - long else controls.x + 16 * u, math.clamp(controls.y - 10 * u, 0, self.h - 22 * u))
		else
			at(self.aimed, self.w / 2 - 40 * u, self.h * 0.2)
		end
	end
end

function Hud:_thumbs(controls: any, shown: boolean)
	local buttons = controls:buttons()
	for name, t in self.thumbs do
		local b = if name == "stick" then controls.stick else buttons[name]
		local here = shown and b ~= nil and (name ~= "hype" or controls.brave)
		set(t.node, "Visible", here)
		if here then
			put(t.node, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2)
			set(t.word, "Text", if name == "stick" then "" elseif name == "draw" and controls.armed then "AWAY" elseif name == "block" then "BLOCK" elseif name == "dodge" then (if controls.armed then "DODGE" else "JUMP") else controls:cap(name))
			set(t.word, "TextSize", px(b.r * 0.46))
		end
	end
	set(self.knob, "Visible", shown)
	if shown then
		local stick = controls.stick
		local r, x, y = stick.r * 0.45, stick.x, stick.y
		for _, f in controls.fingers do
			if f.role == "move" then
				x, y = x + math.clamp(f.x - f.x0, -stick.r, stick.r), y + math.clamp(f.y - f.y0, -stick.r, stick.r)
			end
		end
		put(self.knob, x - r, y - r, r * 2, r * 2)
	end
end

function Hud:_cover(o: any)
	local c = self.cover
	set(c.node, "Visible", o.cover)
	if not o.cover then
		return
	end
	-- Until there is a town to see it is dark, and then it clears.
	c.clear = if o.waits then 0 else math.min(1, c.clear + o.dt / 0.6)
	set(c.node, "BackgroundTransparency", c.clear * CLEAR)
	set(c.go, "BackgroundTransparency", if o.waits then 1 else 0)
	set(c.goes, "TextColor3", if o.waits then WHITE else INK)
	local device, look = o.controls.device, if o.waits then nil else o.look
	set(c.who, "Visible", look ~= nil)
	if look then
		for _, r in c.choices do
			local one = CHOICES[r.what][look[r.what]]
			set(r.text, "Text", if r.what == "skin" then "Skin" else one.name)
			set(r.spot, "Visible", r.what ~= "hat")
			if r.what ~= "hat" then
				set(r.spot, "BackgroundColor3", hex(if r.what == "skin" then one else one.hex))
			end
		end
	end
	set(c.about, "Text", "Camlock. A town to walk about in: work, trade, fight, find a crew, do up a place of your own.")
	set(c.goes, "Text", if not o.waits then (if o.known then "BACK TO TOWN" else "STEP OUT") elseif self.now > 0.7 then "Putting the streets up ..." else "")
	if device ~= c.device then
		c.device = device
		local list = HELP[device]
		for _, p in c.help do
			set(p, "Visible", list ~= nil)
		end
		for _, r in c.rows do
			local line = list and list[r.side][r.i]
			set(r.key, "Text", if line then line[1] else "")
			set(r.what, "Text", if line then line[2] else "")
		end
	end
end

return Hud
