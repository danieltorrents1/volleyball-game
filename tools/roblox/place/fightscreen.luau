--!nonstrict
-- The screen of a fight as shared/hud.js and shared/news.js say it: blood, breath, the little figure with its wounds, Hype, the weapon, whom one is fighting, the clock,
-- what the Use key would do, finish or spare, who beat whom, words at a wound, the line across the screen, counting down and the hospital chart. The page draws the same
-- (client/ui/hud.js). Nothing is worked out in here and no word is written in here: whatever is missing belongs into shared/, where both of them get it from.
-- For the fight without a town (screen.luau); out in the streets hud.luau does the same in its own way.
--
--   local fight = Fight.new(parent, { ui = function(name) end, say = function(text) end })
--   fight:layout(w, h, u, top)     u: how large everything is, top: where the news begin on the right
--   fight:draw(said)               what hudOf said; ten times a second is enough
--   fight:tell(list)               what News said, whenever it says something
--   fight:frame(dt, onScreen)      every frame: what moves and fades by itself. onScreen: a place in the world (list from 0) to pixels, or nil
--
-- Everything is made once, from plain frames, and only written to when it changes.
local TextService = game:GetService("TextService")

local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local Words = require(Shared.words)
local Parts = require(script.Parent.parts)

local Fight = {}
Fight.__index = Fight

local hex = Parts.color
local BOLD, PLAIN = Enum.Font.GothamBlack, Enum.Font.GothamBold
local WHITE, INK, FAINT, GREY = hex("#fffaf0"), hex("#15131d"), hex("#b9b3c2"), hex("#3a3540")
local SIGN, RED, DEEP, GOLD, BRIGHT, POLICE = hex("#f4f1e8"), hex("#d8232a"), hex("#9c1219"), hex("#ffc928"), hex("#fff27a"), hex("#1f4fa3")
local BREATH, PALE, SPENT = hex("#7fd0f0"), hex("#ff8d86"), hex("#d4f1fc")
local GOOD, BAD, MINT = hex("#8fe388"), hex("#ff7a66"), hex("#38b27c")
local FEED, WORDS, ROWS = 5, 8, 6
local NOTE = { aid = GREY, hyped = hex("#6a3f8f"), bleeds = DEEP, slack = hex("#6b5a2a") }
local LOOK = { fine = SIGN, hurt = hex("#ffb04a"), ruined = RED, gone = INK, collar = hex("#69b4da") }
local PLATE = { whole = hex("#69b4da"), dented = hex("#e08a2e") }

local COLOR: { [string]: Color3 } = {}
for _, c in JS.each(Constants.COLORS) do
	COLOR[c.key] = hex(c.hex)
end

--- The little figure, seen from behind: one shape for each part of the body, in the order of PART, and the collar last. Middle, width, height, how round, how far it leans.
--- The same as DOLL in client/ui/glyphs.js, on a sheet of 52 by 77.
local DOLL = {
	[0] = { 26, 12, 12.4, 12.4, 0.5, 0 }, { 26, 27, 15, 14, 0.14, 0 }, { 26, 38.2, 13.4, 6.5, 0.14, 0 },
	{ 38.3, 26.8, 5.2, 12.4, 0.2, -7 }, { 39.8, 40.5, 5.1, 12, 0.2, -6 }, { 13.7, 26.8, 5.2, 12.4, 0.2, 7 }, { 12.2, 40.5, 5.1, 12, 0.2, 6 },
	{ 30.2, 49.8, 6.1, 13.5, 0.2, 0 }, { 30.8, 65.5, 5, 15, 0.2, 0 }, { 21.8, 49.8, 6.1, 13.5, 0.2, 0 }, { 21.2, 65.5, 5, 15, 0.2, 0 },
	{ 26, 19, 15, 3, 0, 0 },
}
local TALL, BROAD = 77, 52
--- Where the small signs of each region go, and what they look like: width, height, colour, lean, round.
local SIGNS = {
	[0] = { drop = { 35, 18 }, wrap = { 26, 9 } }, { bone = { 22, 27 }, wrap = { 26, 28 } }, { drop = { 26, 37 }, wrap = { 26, 38 } },
	{ drop = { 46, 28 }, tendon = { 39, 27 }, bone = { 40, 40 }, wrap = { 39, 28 } }, { drop = { 6, 28 }, tendon = { 13, 27 }, bone = { 12, 40 }, wrap = { 13, 28 } },
	{ drop = { 39, 60 }, tendon = { 30, 49 }, bone = { 31, 64 }, wrap = { 30, 50 } }, { drop = { 13, 60 }, tendon = { 22, 49 }, bone = { 21, 64 }, wrap = { 22, 50 } },
} :: any
local KIND = { drop = { 10, 12, hex("#ff3b41"), 0, 0.5 }, tendon = { 15, 3.6, WHITE, -28, 0.3 }, bone = { 14, 3.8, GOLD, 58, 0.3 }, wrap = { 12, 5.4, WHITE, 0, 0.2 } } :: any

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

local function frame(parent: any, color: Color3, clear: number?, round: number?): any
	local f = make("Frame", parent, { BackgroundColor3 = color, BackgroundTransparency = clear or 0, BorderSizePixel = 0 })
	if round then
		make("UICorner", f, { CornerRadius = if round < 1 then UDim.new(round, 0) else UDim.new(0, round) })
	end
	return f
end

local function edge(f: any, color: Color3, thick: number): any
	return make("UIStroke", f, { Color = color, Thickness = thick })
end

--- lines: may it go on in a second line? edged: with a dark rim, for whatever stands on the picture itself.
local function label(parent: any, font: Enum.Font, color: Color3, across: string?, edged: boolean?, lines: boolean?): any
	return make("TextLabel", parent, {
		BackgroundTransparency = 1, BorderSizePixel = 0, Font = font, TextColor3 = color, Text = "", TextSize = 14, TextWrapped = lines == true, TextXAlignment = (Enum.TextXAlignment :: any)[across or "Left"],
		TextYAlignment = Enum.TextYAlignment.Center, TextStrokeColor3 = INK, TextStrokeTransparency = if edged then 0.45 else 1,
	})
end

--- In whole pixels, and only if that changes anything.
local function put(o: any, x: number, y: number, w: number, h: number)
	x, y, w, h = math.round(x), math.round(y), math.round(w), math.round(h)
	local was = written[o]
	if was == nil then
		was = {}
		written[o] = was
	end
	if was.x ~= x or was.y ~= y or was.w ~= w or was.h ~= h then
		was.x, was.y, was.w, was.h = x, y, w, h
		o.Position, o.Size = UDim2.fromOffset(x, y), UDim2.fromOffset(w, h)
	end
end

--- How much room words take, no line wider than `room`.
local function measure(o: any, text: string, room: number?): (number, number)
	if text == "" then
		return 0, 0
	end
	local box = TextService:GetTextSize(text, o.TextSize, o.Font, Vector2.new(room or 4000, 4000))
	return math.ceil(box.X) + 2, math.ceil(box.Y)
end

-- ---------------------------------------------------------------- small pieces

--- What is written on a key.
local function newCap(parent: any): any
	local back = frame(parent, SIGN, 0, 4)
	edge(back, INK, 1.5)
	back.Visible = false
	local text = label(back, BOLD, INK, "Center")
	text.Size = UDim2.fromScale(1, 1)
	return { back = back, text = text }
end

--- Puts a key at x (its left side), round about the height y, and says how wide it is. "" = no key.
local function putCap(cap: any, text: string, x: number, y: number, size: number): number
	set(cap.back, "Visible", text ~= "")
	if text == "" then
		return 0
	end
	set(cap.text, "TextSize", size)
	set(cap.text, "Text", text)
	local w = math.max(size * 1.6, measure(cap.text, text) + size * 0.8)
	put(cap.back, x, y - size * 0.8, w, size * 1.6)
	return w
end

local function newBar(parent: any, color: Color3): any
	local back = frame(parent, GREY, 0, 4)
	edge(back, INK, 1.5)
	return { back = back, fill = frame(back, color, 0, 4), color = color }
end

local function newDoll(parent: any): any
	local sheet = frame(parent, INK, 1)
	local doll = { sheet = sheet, parts = {}, signs = {}, seen = nil :: any, k = 0 }
	for i = 0, #DOLL do
		local s = DOLL[i]
		local part = frame(sheet, SIGN, 0, if s[5] > 0 then s[5] else nil)
		part.AnchorPoint, part.Rotation = Vector2.new(0.5, 0.5), s[6]
		doll.parts[i] = { part = part, edge = edge(part, INK, 1) }
	end
	return doll
end

--- high: in pixels. body: the same table as last time if nothing about it has changed.
local function putDoll(doll: any, body: any, x: number, y: number, high: number)
	local k = high / TALL
	put(doll.sheet, x, y, BROAD * k, high)
	if doll.seen == body and doll.k == k then
		return
	end
	local moved = doll.k ~= k
	doll.seen, doll.k = body, k
	for i, p in doll.parts do
		local now, s = body.parts[i], DOLL[i]
		if moved then
			p.part.Position, p.part.Size = UDim2.fromOffset(s[1] * k, s[2] * k), UDim2.fromOffset(s[3] * k, s[4] * k)
		end
		local gone = now.look == "gone"
		set(p.part, "Visible", i < #DOLL or now.plate ~= "")
		set(p.part, "BackgroundColor3", (LOOK :: any)[now.look])
		set(p.part, "BackgroundTransparency", if gone then 1 else 0)
		set(p.edge, "Color", (PLATE :: any)[now.plate] or INK)
		set(p.edge, "Thickness", math.max(1, (if now.plate == "" then 1.6 else 2.6) * k))
		set(p.edge, "Transparency", if gone then 0.55 else 0)
	end
	local shown = {}
	for _, s in JS.each(body.signs) do
		local at = SIGNS[s.region][s.kind]
		if at then
			local name = `{s.kind}{s.region}`
			local look, sign = KIND[s.kind], doll.signs[name]
			if sign == nil then
				sign = frame(doll.sheet, look[3], 0, look[5])
				sign.AnchorPoint, sign.Rotation, sign.ZIndex = Vector2.new(0.5, 0.5), look[4], 2
				edge(sign, INK, 1)
				doll.signs[name] = sign
				moved = true
			end
			shown[sign] = true
			sign.Position, sign.Size = UDim2.fromOffset(at[1] * k, at[2] * k), UDim2.fromOffset(look[1] * k, look[2] * k)
		end
	end
	for _, sign in doll.signs do
		set(sign, "Visible", shown[sign] == true)
	end
end

--- Three bolts of Hype, which fill from below.
local function newBolts(parent: any): any
	local strip = frame(parent, INK, 0.25, 4)
	local list = { strip = strip, glow = edge(strip, GOLD, 2) }
	list.glow.Enabled = false
	for i = 1, 3 do
		local back = frame(strip, hex("#5a5466"), 0, 0.3)
		back.AnchorPoint, back.Rotation = Vector2.new(0.5, 0.5), 14
		local fill = frame(back, GOLD, 0, 0.3)
		fill.AnchorPoint, fill.Position = Vector2.new(0, 1), UDim2.fromScale(0, 1)
		list[i] = { back = back, fill = fill }
	end
	return list
end

local function putBolts(bolts: any, state: any, x: number, y: number, high: number): number
	local step = high * 0.62
	put(bolts.strip, x, y, step * 3 + high * 0.2, high)
	for i = 1, 3 do
		local b = bolts[i]
		put(b.back, high * 0.1 + step * (i - 0.5), high / 2, high * 0.36, high * 0.74)
		set(b.fill, "Size", UDim2.fromScale(1, state.bolts[i - 1]))
		set(b.fill, "BackgroundColor3", if state.full then BRIGHT else GOLD)
	end
	set(bolts.glow, "Enabled", state.full)
	return step * 3 + high * 0.2
end

-- ---------------------------------------------------------------- the whole of it

local function newState(parent: any): any
	local back = frame(parent, INK, 0.4, 8)
	back.Visible = false
	return { back = back, doll = newDoll(back), blood = newBar(back, RED), breath = newBar(back, BREATH), bolts = newBolts(back), edge = nil :: any }
end

function Fight.new(parent: any, does: any): any
	local self = setmetatable({ does = does or {}, parent = parent, now = 0, w = 0, h = 0, u = 1, top = 0, said = nil :: any, feed = {}, words = {}, chart = {}, bannerTill = 0, countTill = 0, charted = false }, Fight) :: any

	local own = newState(parent)
	own.back.Name = "Own"
	own.spend, own.throw = newCap(own.back), newCap(own.back)
	own.note = frame(own.back, GREY, 0, 4)
	own.done = frame(own.note, MINT, 0, 4)
	own.says = label(own.note, BOLD, WHITE, "Center")
	own.says.Size, own.says.ZIndex = UDim2.fromScale(1, 1), 2
	own.name, own.ammo, own.toss = label(own.back, PLAIN, WHITE, "Right"), label(own.back, BOLD, WHITE, "Right"), label(own.back, PLAIN, WHITE, "Right")
	self.own = own

	local foe = newState(parent)
	foe.back.Name = "Foe"
	foe.name = label(foe.back, BOLD, WHITE)
	foe.edge = edge(foe.back, GOLD, 2)
	foe.edge.Enabled = false
	self.foe = foe

	self.clock = label(parent, BOLD, WHITE, "Right", true)
	self.feds = frame(parent, POLICE, 0, 5)
	edge(self.feds, WHITE, 2)
	self.feds.Visible = false
	self.fedsText = label(self.feds, BOLD, WHITE, "Center")
	self.fedsText.Size = UDim2.fromScale(1, 1)

	self.prompt = frame(parent, INK, 0.3, 6)
	self.prompt.Visible = false
	self.promptCap, self.promptWhat, self.promptMore = newCap(self.prompt), label(self.prompt, BOLD, WHITE), label(self.prompt, PLAIN, FAINT)

	-- Finish or spare; and for the other one, how to beg.
	local judge: any = { back = frame(parent, INK, 0.15, 8) }
	judge.back.Visible = false
	judge.back.Name = "Judge"
	judge.title, judge.text = label(judge.back, BOLD, WHITE, "Center"), label(judge.back, PLAIN, WHITE, "Center", false, true)
	judge.fuse = frame(judge.back, WHITE, 0, 2)
	for _, side in { "finish", "mercy" } do
		local color = if side == "finish" then RED else GOOD
		local card: any = { back = frame(judge.back, INK, 0.35, 6) }
		card.strip = frame(card.back, color)
		card.cap = newCap(card.back)
		card.what, card.brings = label(card.back, BOLD, WHITE), label(card.back, PLAIN, WHITE, "Left", false, true)
		card.brings.TextYAlignment = Enum.TextYAlignment.Top
		judge[side] = card
	end
	self.judge = judge

	for i = 1, FEED do
		local back = frame(parent, INK, 0.25, 5)
		back.Visible = false
		self.feed[i] = { back = back, killer = label(back, BOLD, WHITE), how = label(back, PLAIN, WHITE), victim = label(back, BOLD, WHITE), till = 0, n = nil :: any }
	end
	for i = 1, WORDS do
		self.words[i] = { label = label(parent, BOLD, WHITE, "Center", true), born = -9, p = nil :: any }
		self.words[i].label.Name = "Word"
		self.words[i].label.Visible = false
	end

	-- The line across the screen is a street sign: white, with a rim inside in somebody's colour.
	local banner: any = { back = frame(parent, SIGN, 0, 8) }
	banner.back.Visible, banner.back.AnchorPoint, banner.back.Name = false, Vector2.new(0.5, 0), "Banner"
	edge(banner.back, INK, 3)
	banner.rim = frame(banner.back, SIGN, 1, 5)
	banner.edge = edge(banner.rim, RED, 3)
	banner.text, banner.sub = label(banner.back, BOLD, INK, "Center"), label(banner.back, PLAIN, INK, "Center")
	self.banner = banner

	local count: any = { back = frame(parent, hex("#211f29"), 0, 12) }
	count.back.Visible, count.back.AnchorPoint, count.back.Name = false, Vector2.new(0.5, 0), "Count"
	count.edge = edge(count.back, INK, 4)
	count.text = label(count.back, BOLD, GOLD, "Center")
	count.text.Size = UDim2.fromScale(1, 1)
	self.count = count

	local card = frame(parent, WHITE, 0, 6)
	card.Visible, card.Name = false, "Chart"
	edge(card, INK, 2)
	self.card = card
	self.cardTitle, self.cardSub, self.cardEnd = label(card, BOLD, RED), label(card, PLAIN, GREY), label(card, PLAIN, GREY, "Left", false, true)
	self.cardTitle.Text, self.cardSub.Text, self.cardEnd.Text = Words.CHART.title, Words.CHART.sub, Words.CHART["end"]
	for i = 1, ROWS do
		self.chart[i] = { text = label(card, BOLD, INK), who = label(card, PLAIN, GREY) }
	end
	return self
end

local function letters(u: number, n: number): number
	return math.clamp(math.round(n * u), 10, 100) -- Roblox writes no larger than that
end

--- For a window of this size. Whatever hangs on what is said is put in its place by draw().
function Fight:layout(w: number, h: number, u: number, top: number?)
	if w == self.w and h == self.h and u == self.u and (top or 0) == self.top then
		return
	end
	self.w, self.h, self.u, self.top = w, h, u, top or 0
	local own, foe, judge = self.own, self.foe, self.judge
	put(own.back, w / 2 - 190 * u, h - 80 * u, 380 * u, 68 * u)
	put(own.blood.back, 54 * u, 9 * u, 316 * u, 13 * u)
	put(own.breath.back, 54 * u, 26 * u, 316 * u, 7 * u)
	for o, size in { [own.says] = 12, [own.name] = 14, [own.ammo] = 20, [own.toss] = 12 } do
		set(o, "TextSize", letters(u, size))
	end
	put(foe.back, w / 2 - 170 * u, 14 * u, 340 * u, 58 * u)
	put(foe.name, 44 * u, 4 * u, 220 * u, 20 * u)
	put(foe.blood.back, 44 * u, 27 * u, 286 * u, 11 * u)
	put(foe.breath.back, 44 * u, 42 * u, 286 * u, 7 * u)
	set(foe.name, "TextSize", letters(u, 15))
	put(self.clock, w / 2 - 270 * u, 16 * u, 90 * u, 26 * u)
	set(self.clock, "TextSize", letters(u, 22))
	set(self.fedsText, "TextSize", letters(u, 14))
	set(self.promptWhat, "TextSize", letters(u, 17))
	set(self.promptMore, "TextSize", letters(u, 13))
	set(judge.title, "TextSize", letters(u, 18))
	set(judge.text, "TextSize", letters(u, 14))
	put(judge.back, w / 2 - 270 * u, h - 222 * u, 540 * u, 132 * u)
	put(judge.title, 0, 6 * u, 540 * u, 24 * u)
	put(judge.text, 16 * u, 32 * u, 508 * u, 70 * u)
	for i, side in { "finish", "mercy" } do
		local card = judge[side]
		put(card.back, (10 + (i - 1) * 264) * u, 34 * u, 256 * u, 86 * u)
		put(card.strip, 0, 0, 4 * u, 86 * u)
		put(card.what, 14 * u, 5 * u, 200 * u, 22 * u)
		put(card.brings, 14 * u, 29 * u, 234 * u, 56 * u)
		set(card.what, "TextSize", letters(u, 17))
		set(card.brings, "TextSize", letters(u, 13))
	end
	for _, f in self.feed do
		set(f.killer, "TextSize", letters(u, 14))
		set(f.how, "TextSize", letters(u, 12))
		set(f.victim, "TextSize", letters(u, 14))
	end
	for _, word in self.words do
		set(word.label, "TextSize", letters(u, 20))
		set(word.label, "Size", UDim2.fromOffset(math.round(300 * u), math.round(26 * u)))
	end
	set(self.cardTitle, "TextSize", letters(u, 17))
	set(self.cardSub, "TextSize", letters(u, 12))
	set(self.cardEnd, "TextSize", letters(u, 12))
	for _, r in self.chart do
		set(r.text, "TextSize", letters(u, 14))
		set(r.who, "TextSize", letters(u, 12))
	end
	self:_feeds()
	self:_rows()
	self.promptKey, self.weaponKey, self.fedsKey = nil, nil, nil
	if self.said then
		self:draw(self.said)
	end
end

local function fillBar(bar: any, share: number)
	set(bar.fill, "Size", UDim2.fromScale(share, 1))
end

function Fight:_own(own: any)
	local u, o = self.u, self.own
	putDoll(o.doll, own.body, 8 * u, 5 * u, 58 * u)
	fillBar(o.blood, own.blood)
	fillBar(o.breath, own.breath)
	local x = 54 * u + putBolts(o.bolts, own, 54 * u, 39 * u, 22 * u) + 6 * u
	x += putCap(o.spend, own.spend, x, 50 * u, letters(u, 12)) + (if own.spend == "" then 0 else 6 * u)
	local note = own.note
	set(o.note, "Visible", note ~= nil)
	if note then
		set(o.says, "Text", note.text)
		put(o.note, x, 40 * u, measure(o.says, note.text) + 16 * u, 20 * u)
		set(o.note, "BackgroundColor3", (NOTE :: any)[note.kind])
		set(o.done, "Size", UDim2.fromScale(note.done, 1))
	end
	-- The weapon on the right: its name, how much is in it, and that one could throw it.
	local weapon = own.weapon
	local key = `{weapon.name}/{weapon.ammo}/{weapon.where}/{weapon.toss}/{weapon.empty}`
	if key == self.weaponKey then
		return
	end
	self.weaponKey = key
	local right = 370 * u
	set(o.ammo, "Visible", weapon.ammo ~= "")
	if weapon.ammo ~= "" then
		set(o.ammo, "Text", weapon.ammo)
		set(o.ammo, "TextColor3", if weapon.empty then BAD else WHITE)
		local w = measure(o.ammo, weapon.ammo)
		put(o.ammo, right - w, 38 * u, w, 24 * u)
		right -= w + 7 * u
	end
	local name = if weapon.where ~= "" then `{weapon.name}  {weapon.where}` else weapon.name
	set(o.name, "Text", name)
	set(o.name, "TextColor3", if weapon.away then FAINT else WHITE)
	local w = measure(o.name, name)
	put(o.name, right - w, 39 * u, w, 22 * u)
	right -= w * 1.04 + 16 * u
	local toss = weapon.toss ~= ""
	set(o.toss, "Visible", toss)
	if toss then
		set(o.toss, "Text", Words.HUD.toss)
		local wide = measure(o.toss, Words.HUD.toss)
		put(o.toss, right - wide, 39 * u, wide, 22 * u)
		right -= wide + 5 * u
		-- The key stands in front of the word: how wide it is one only knows once it is there.
		local cap = putCap(o.throw, weapon.toss, 0, 50 * u, letters(u, 12))
		putCap(o.throw, weapon.toss, right - cap, 50 * u, letters(u, 12))
	else
		putCap(o.throw, "", 0, 0, 12)
	end
end

function Fight:_foe(foe: any)
	local u, o = self.u, self.foe
	putDoll(o.doll, foe.body, 6 * u, 5 * u, 48 * u)
	set(o.name, "Text", foe.name)
	set(o.name, "TextColor3", COLOR[foe.color] or WHITE)
	fillBar(o.blood, foe.blood)
	fillBar(o.breath, foe.breath)
	putBolts(o.bolts, foe, 294 * u, 6 * u, 17 * u)
	set(o.edge, "Enabled", foe.open) -- cannot guard right now
end

function Fight:_prompt(prompt: any)
	set(self.prompt, "Visible", prompt ~= nil)
	if prompt == nil then
		self.promptKey = nil
		return
	end
	local key = `{prompt.cap}/{prompt.what}/{prompt.more}`
	if key == self.promptKey then
		return
	end
	self.promptKey = key
	local u = self.u
	local high, gap = 32 * u, 9 * u
	local x = gap + putCap(self.promptCap, prompt.cap, gap, high / 2, letters(u, 14)) + gap
	set(self.promptWhat, "Text", prompt.what)
	set(self.promptWhat, "TextColor3", if prompt.risky then BAD else WHITE)
	local w = measure(self.promptWhat, prompt.what)
	put(self.promptWhat, x, 0, w, high)
	x += w + gap
	set(self.promptMore, "Visible", prompt.more ~= "")
	if prompt.more ~= "" then
		set(self.promptMore, "Text", prompt.more)
		w = measure(self.promptMore, prompt.more)
		put(self.promptMore, x, 0, w, high)
		x += w + gap
	end
	put(self.prompt, (self.w - x) / 2, self.h - 122 * u, x, high)
end

function Fight:_judge(judge: any)
	local o, u = self.judge, self.u
	set(o.back, "Visible", judge ~= nil)
	if judge == nil then
		return
	end
	set(o.title, "Text", judge.title)
	set(o.text, "Visible", judge.lost)
	set(o.finish.back, "Visible", not judge.lost)
	set(o.mercy.back, "Visible", not judge.lost)
	if judge.lost then
		set(o.text, "Text", judge.text)
	else
		for _, side in { "finish", "mercy" } do
			local card, now = o[side], judge[side]
			set(card.what, "Text", now.what)
			set(card.brings, "Text", now.brings)
			local size = letters(u, 12)
			local w = putCap(card.cap, now.cap, 0, 17 * u, size)
			putCap(card.cap, now.cap, 248 * u - w, 17 * u, size)
		end
		local dim = if judge.far then 0.55 else 0
		set(o.mercy.what, "TextTransparency", dim)
		set(o.mercy.brings, "TextTransparency", dim)
	end
	set(o.fuse, "Visible", judge.left >= 0)
	if judge.left >= 0 then
		set(o.fuse, "BackgroundColor3", if judge.lost then RED else WHITE)
		put(o.fuse, 8 * u, 126 * u, 524 * u * judge.left, 3 * u)
	end
end

--- said: from hudOf in shared/hud.js.
function Fight:draw(said: any)
	self.said = said
	local own, foe = said.own, said.foe
	set(self.own.back, "Visible", own ~= nil)
	if own then
		self:_own(own)
	end
	set(self.foe.back, "Visible", foe ~= nil)
	if foe then
		self:_foe(foe)
	end
	set(self.clock, "Text", said.clock or "")
	set(self.feds, "Visible", said.feds ~= "")
	if said.feds ~= "" and said.feds ~= self.fedsKey then
		self.fedsKey = said.feds
		set(self.fedsText, "Text", said.feds)
		local w = measure(self.fedsText, said.feds) + 14 * self.u
		put(self.feds, self.w / 2 - 182 * self.u - w, 46 * self.u, w, 22 * self.u)
	end
	self:_prompt(said.prompt)
	self:_judge(said.judge)
end

-- ---------------------------------------------------------------- news

--- Who beat whom: the newest at the bottom.
function Fight:_feeds()
	local u, y = self.u, self.top
	for _, f in self.feed do
		local n = if f.till > self.now then f.n else nil
		set(f.back, "Visible", n ~= nil)
		if n then
			local x = 8 * u
			for _, piece in { { f.killer, if n.killer then n.killer.name else "", n.killer }, { f.how, n.words, nil }, { f.victim, n.victim.name, n.victim } } :: any do
				local o, text, who = piece[1], piece[2], piece[3]
				set(o, "Text", text)
				if who then
					set(o, "TextColor3", COLOR[who.color] or WHITE)
				end
				local w = measure(o, text) * 1.04
				put(o, x, 0, w, 22 * u)
				x += if w > 0 then w + 7 * u else 0
			end
			set(f.back, "BackgroundColor3", if n.head then DEEP else INK)
			put(f.back, self.w - 16 * u - x, y, x, 22 * u)
			y += 25 * u
		end
	end
end

--- A word at a place in the fight.
function Fight:_word(n: any)
	local oldest = self.words[1]
	for _, w in self.words do
		if w.born < oldest.born then
			oldest = w
		end
	end
	-- Two words in one place cannot be read: the later one goes above the other, which rises by itself.
	local x, y, z = n.p[0], n.p[1] + 0.25, n.p[2]
	for _ = 1, 3 do
		for _, w in self.words do
			local age = self.now - w.born
			local high = if w.p and age < 1.1 then w.p[1] + age * 0.35 else -9
			if math.abs(high - y) < 0.12 and math.abs(w.p[0] - x) + math.abs(w.p[2] - z) < 0.8 then
				y = high + 0.12
			end
		end
	end
	oldest.born, oldest.p = self.now, { [0] = x, y, z }
	set(oldest.label, "Text", n.text)
	set(oldest.label, "TextColor3", if n.tone == "good" then GOOD elseif n.tone == "bad" then BAD else WHITE)
end

function Fight:_banner(n: any)
	local u, b = self.u, self.banner
	set(b.text, "TextSize", letters(u, if not n.big then 23 elseif #n.text > 16 then 34 else 46))
	set(b.sub, "TextSize", letters(u, if n.big then 17 else 14))
	set(b.text, "Text", n.text)
	set(b.sub, "Text", n.sub)
	set(b.sub, "Visible", n.sub ~= "")
	set(b.edge, "Color", COLOR[n.color] or RED)
	local wide, high = measure(b.text, n.text)
	local under, low = measure(b.sub, n.sub)
	local rim = if n.big then 6 * u else 4 * u
	local w, h = math.max(wide, under) + 8 * rim, high + low + 2.6 * rim
	put(b.back, self.w / 2, self.h * 0.2, w, h)
	put(b.rim, rim, rim, w - 2 * rim, h - 2 * rim)
	put(b.text, 0, rim * 1.3, w, high)
	put(b.sub, 0, rim * 1.3 + high, w, low)
	set(b.back, "Visible", true)
	self.bannerTill = self.now + n.secs
end

function Fight:_count(n: any)
	local u, c = self.u, self.count
	local go = n.left == 0
	set(c.text, "TextSize", letters(u, 70))
	set(c.text, "Text", n.text)
	set(c.text, "TextColor3", if go then WHITE else GOLD)
	set(c.back, "BackgroundColor3", if go then RED else hex("#211f29"))
	local w = math.max(84 * u, measure(c.text, n.text) + 36 * u)
	put(c.back, self.w / 2, self.h * 0.2, w, 88 * u) -- over the heads, so that one sees whoever is coming
	set(c.back, "Visible", true)
	self.countTill = self.now + n.secs
end

--- The hospital chart of whoever has lost, in the corner where the help for beginners was.
function Fight:_rows(rows: any?)
	if rows then
		self.rows = rows
	end
	rows = self.rows
	local n = if rows then JS.len(rows) else 0
	self.charted = n > 0
	set(self.card, "Visible", n > 0)
	if n == 0 then
		return
	end
	local u = self.u
	local w, high = 300 * u, (84 + n * 38) * u
	put(self.card, 18 * u, self.h - high - 30 * u, w, high)
	put(self.cardTitle, 12 * u, 7 * u, w - 24 * u, 20 * u)
	put(self.cardSub, 12 * u, 27 * u, w - 24 * u, 16 * u)
	for i, r in self.chart do
		local row = rows[i - 1]
		set(r.text, "Visible", row ~= nil)
		set(r.who, "Visible", row ~= nil)
		if row then
			set(r.text, "Text", row.text)
			set(r.who, "Text", row.who)
			put(r.text, 12 * u, (48 + (i - 1) * 38) * u, w - 24 * u, 19 * u)
			put(r.who, 12 * u, (66 + (i - 1) * 38) * u, w - 24 * u, 16 * u)
		end
	end
	put(self.cardEnd, 12 * u, high - 34 * u, w - 24 * u, 30 * u)
end

--- list: from News in shared/news.js.
function Fight:tell(list: any)
	local does = self.does
	for _, n in JS.each(list) do
		local to = n.to
		if to == "word" then
			self:_word(n)
		elseif to == "feed" then
			for i = 1, FEED - 1 do
				self.feed[i].n, self.feed[i].till = self.feed[i + 1].n, self.feed[i + 1].till
			end
			self.feed[FEED].n, self.feed[FEED].till = n, self.now + 6
			self:_feeds()
		elseif to == "banner" then
			self:_banner(n)
		elseif to == "count" then
			self:_count(n)
		elseif to == "chart" then
			self:_rows(n.rows)
		elseif to == "voice" and does.say then
			does.say(n.text)
		elseif to == "sound" and does.ui then
			does.ui(n.name)
		elseif to == "buzz" and does.buzz then
			does.buzz(n.ms)
		end
	end
end

--- What moves and fades by itself.
function Fight:frame(dt: number, onScreen: (any) -> any)
	self.now += dt
	local now, u, said = self.now, self.u, self.said
	if self.banner.back.Visible and now > self.bannerTill then
		set(self.banner.back, "Visible", false)
	end
	if self.count.back.Visible and now > self.countTill then
		set(self.count.back, "Visible", false)
	end
	for _, f in self.feed do
		if f.n and f.till <= now then
			f.n = nil
			self:_feeds()
			break
		end
	end
	for _, w in self.words do
		local age = now - w.born
		local at = if w.p and age < 1.1 then onScreen({ [0] = w.p[0], w.p[1] + age * 0.35, w.p[2] }) else nil
		set(w.label, "Visible", at ~= nil)
		if at then
			w.label.Position = UDim2.fromOffset(at[0] - 150 * u, at[1] - 13 * u)
			set(w.label, "TextTransparency", math.clamp(math.round((age - 0.7) * 10) / 4, 0, 1))
			set(w.label, "TextStrokeTransparency", math.clamp(0.45 + math.round((age - 0.7) * 10) / 4, 0.45, 1))
		end
	end
	-- Little blood and little breath throb.
	local own = said and said.own
	if own then
		local beat = now % 1 < 0.5
		set(self.own.blood.fill, "BackgroundColor3", if own.pale and beat then PALE else RED)
		set(self.own.breath.fill, "BackgroundColor3", if own.spent and beat then SPENT else BREATH)
	end
end

return Fight
