--!nonstrict
-- What stands in the world out in the streets: names over heads, what somebody says, what Use does right here, and the way to where one has to go. It is told all of
-- it by signsOf in shared/boards.js and knows no words of its own. The same as client/street/paint.js draws on the page, and as small and quiet.
--
-- Labels on the screen and no BillboardGuis: all of them together are one drawing, where every BillboardGui would be one or two of its own, and they can keep out of
-- each other's way. As many are made as have ever been wanted at once, and no more.
local Shared = script.Parent.Parent.Shared
local JS = require(Shared.runtime)
local onScreen = require(Shared.aim).onScreen
local Paper = require(script.Parent.paper)
local Parts = require(script.Parent.parts)

local Signs = {}
Signs.__index = Signs

local set, at, put, frame, label, wide, px = Paper.set, Paper.at, Paper.put, Paper.frame, Paper.label, Paper.wide, Paper.px
local INK, WHITE, FAINT, GOLD, BOLD, PLAIN = Paper.INK, Paper.WHITE, Paper.FAINT, Paper.GOLD, Paper.BOLD, Paper.PLAIN
local EDGE = 34 -- pixels that the arrow to somewhere out of sight stays away from the edge
local POST = 7 -- metres the light over a goal is high
local TONES = { safe = { Parts.color("#17633f"), WHITE }, road = { Parts.color("#a51f27"), WHITE }, gold = { GOLD, INK } } :: any

function Signs.new(parent: any)
	local gui = Paper.make("ScreenGui", parent, { Name = "Signs", ResetOnSpawn = false, ScreenInsets = Enum.ScreenInsets.None, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 3 })
	return setmetatable({ gui = gui, names = {}, bubbles = {}, used = nil :: any, goal = nil :: any, taken = {} }, Signs)
end

local MAKE = {} :: any

function MAKE.names(gui: any): any
	local node = frame(gui, INK, 1)
	return { node = node, text = label(node, BOLD, WHITE, nil, true), note = label(node, BOLD, GOLD, nil, true), dot = frame(node, WHITE, 0, 0.5) }
end

function MAKE.bubbles(gui: any): any
	local node = frame(gui, WHITE, 0, 5)
	local tip = frame(node, WHITE)
	tip.Rotation = 45
	return { node = node, tip = tip, text = label(node, PLAIN, INK) }
end

--- The n-th sign of one kind, made when it is wanted for the first time.
function Signs:_one(kind: string, n: number): any
	local list = self[kind]
	if list[n] == nil then
		list[n] = MAKE[kind](self.gui)
	end
	set(list[n].node, "Visible", true)
	return list[n]
end

function Signs:_name(n: number, s: any, p: any, big: number)
	local o = self:_one("names", n)
	-- The further off the smaller and the fainter, so that a crowd is not a wall of words: in a few steps, so that somebody who walks is not written anew all the time.
	local size = px(16 * big * math.clamp(math.round(p[2] / 95 * 8) / 8, 0.62, 1))
	local clear = 1 - math.clamp(math.ceil(p[2] / 62 * 8) / 8, 0.35, 1)
	local two = s.note ~= ""
	local w, h = wide(s.text, size, BOLD)
	local nw, nh = 0, 0
	if two then
		nw, nh = wide(s.note, size - 2, BOLD)
	end
	local high = h + (if two then nh - 3 else 0)
	local x, y = p[0], p[1] - high
	-- Two who stand close together do not write over each other.
	for _ = 1, 3 do
		local free = true
		for _, r in self.taken do
			if math.abs(r[1] - x) < (r[3] + math.max(w, nw)) / 2 + 8 and math.abs(r[2] - y) < high then
				free = false
			end
		end
		if free then
			break
		end
		y -= h
	end
	table.insert(self.taken, { x, y, math.max(w, nw) })
	local W = math.max(w, nw) + 24
	put(o.node, x - W / 2, y, W, high)
	set(o.text, "Text", s.text)
	set(o.text, "TextSize", size)
	set(o.text, "TextTransparency", clear)
	set(o.text, "TextStrokeTransparency", 0.35 + clear * 0.65)
	put(o.text, 0, 0, W, h)
	set(o.note, "Visible", two)
	if two then
		set(o.note, "Text", s.note)
		set(o.note, "TextSize", size - 2)
		set(o.note, "TextTransparency", clear)
		set(o.note, "TextStrokeTransparency", 0.35 + clear * 0.65)
		put(o.note, 0, h - 3, W, nh)
	end
	local d = math.max(5, math.round(size * 0.42))
	set(o.dot, "Visible", s.color ~= "")
	if s.color ~= "" then
		set(o.dot, "BackgroundColor3", Parts.color(s.color))
		set(o.dot, "BackgroundTransparency", clear)
		put(o.dot, (W - w) / 2 - d - 4, (h - d) / 2 + 1, d, d)
	end
end

function Signs:_bubble(n: number, s: any, p: any, big: number, w: number, side: number)
	local o = self:_one("bubbles", n)
	local size = px(17 * big * math.clamp(math.round(p[2] / 80 * 8) / 8, 0.7, 1))
	local long, high = wide(s.text, size, PLAIN)
	local W, H = long + size * 1.1, high + size * 0.55
	local x = math.clamp(p[0], W / 2 + 8 + side, w - W / 2 - 8 - side)
	local y = math.max(p[1] - H, 70)
	put(o.node, x - W / 2, y, W, H)
	set(o.text, "Text", s.text)
	set(o.text, "TextSize", size)
	put(o.text, 0, 0, W, H)
	local d = math.round(size * 0.55)
	set(o.tip, "Visible", math.abs(p[0] - x) < W / 2 - 12)
	put(o.tip, W / 2 + p[0] - x - d / 2, H - d * 0.6, d, d)
end

--- A small sign with the key on it and what that does. cap: what stands on the key, "" where there is a button for it. o: see draw.
function Signs:_use(s: any, p: any, cap: string, o: any)
	local u = self.used
	if u == nil then
		local node = frame(self.gui, INK, 0.12, 4)
		Paper.make("UIStroke", node, { Color = WHITE, Thickness = 1, Transparency = 0.5 })
		u = { node = node, key = frame(node, WHITE, 0, 4), text = label(node, BOLD, WHITE, "Left"), note = label(node, PLAIN, FAINT, "Left") }
		u.cap = label(u.key, BOLD, INK)
		self.used = u
	end
	set(u.node, "Visible", true)
	local size, small = px(17 * o.big), px(14 * o.big)
	local tw, th = wide(s.text, size, BOLD)
	local nw, nh = 0, 0
	if s.note ~= "" then
		nw, nh = wide(s.note, small, PLAIN)
	end
	local pad = math.round(size * 0.5)
	local key = if cap ~= "" then math.max(size * 1.4, (wide(cap, size, BOLD)) + size * 0.7) else 0
	local W, H = math.max(tw, nw) + pad * 2 + (if key > 0 then key + pad else 0), th + nh + pad
	local x = math.clamp(p[0], W / 2 + 10 + o.side, o.w - W / 2 - 10 - o.side)
	local y = math.clamp(p[1] - H, 78 * o.big, o.h - H - o.low)
	-- Not on one's own back: beside it.
	local me = o.own
	if me and y + H > me.top and x + W / 2 > me.left and x - W / 2 < me.right then
		x = math.min(me.right + W / 2, o.w - W / 2 - 10)
	end
	put(u.node, x - W / 2, y, W, H)
	set(u.key, "Visible", key > 0)
	if key > 0 then
		put(u.key, pad, (H - size * 1.4) / 2, key, size * 1.4)
		set(u.cap, "Text", cap)
		set(u.cap, "TextSize", size)
		put(u.cap, 0, 0, key, size * 1.4)
	end
	local left = pad + (if key > 0 then key + pad else 0)
	set(u.text, "Text", s.text)
	set(u.text, "TextSize", size)
	put(u.text, left, pad / 2, tw + 2, th)
	set(u.note, "Text", s.note)
	set(u.note, "TextSize", small)
	put(u.note, left, pad / 2 + th, nw + 2, nh)
end

--- Where one has to go: a post of light that stands there, what it is called, and an arrow at the edge of the screen as long as it is out of sight.
function Signs:_goal(s: any, camera: any, o: any)
	local g = self.goal
	if g == nil then
		local node = frame(self.gui, INK, 1)
		-- Brighter towards the ground, in three pieces that hang in one: only that one is ever moved.
		local post = frame(self.gui, GOLD, 1)
		local lights = {}
		for i = 1, 3 do
			lights[i] = frame(post, GOLD, 0.98 - i * 0.15)
			lights[i].Position, lights[i].Size = UDim2.fromScale(0, (i - 1) / 3), UDim2.fromScale(1, 1 / 3)
		end
		g = { node = node, post = post, lights = lights, plate = frame(node, GOLD, 0, 4), arrow = label(node, Paper.TITLE, GOLD, nil, true), way = label(node, BOLD, WHITE, nil, true) }
		g.text, g.note = label(g.plate, BOLD, INK, "Left"), label(g.plate, PLAIN, INK, "Right")
		self.goal = g
	end
	local tone = TONES[s.tone] or TONES.gold
	local low, high = onScreen(JS.list(s.x, 0, s.z), camera, o), onScreen(JS.list(s.x, POST, s.z), camera, o)
	local size, edge = px(16 * o.big), EDGE + o.side
	local inside = low ~= nil and low[0] > edge and low[0] < o.w - edge and low[1] > -o.h * 0.4 and low[1] < o.h * 1.6
	set(g.node, "Visible", true)
	set(g.post, "Visible", low ~= nil and high ~= nil and high[1] < o.h)
	if low and high then
		local w = math.clamp(low[2] * 0.16, 2, 22)
		put(g.post, (low[0] + high[0] - w) / 2, high[1], w, math.max(1, low[1] - high[1]))
		for _, l in g.lights do
			set(l, "BackgroundColor3", if s.tone == "gold" or s.tone == "" then GOLD else tone[1])
		end
	end
	set(g.plate, "Visible", inside)
	set(g.arrow, "Visible", not inside and s.far)
	set(g.way, "Visible", not inside and s.far)
	if inside then
		local p = onScreen(JS.list(s.x, s.y, s.z), camera, o) or low
		local tw, th = wide(s.text, size, BOLD)
		local nw = wide(s.note, size - 2, PLAIN)
		local W, H = tw + nw + size * 1.7, th + 8
		put(g.plate, math.clamp(p[0], W / 2 + 10 + o.side, o.w - W / 2 - 10 - o.side) - W / 2, math.clamp(p[1], 96 * o.big, o.h * 0.62) - H, W, H)
		set(g.plate, "BackgroundColor3", tone[1])
		for _, t in { g.text, g.note } do
			set(t, "TextColor3", tone[2])
		end
		set(g.text, "Text", s.text)
		set(g.note, "Text", s.note)
		set(g.text, "TextSize", size)
		set(g.note, "TextSize", size - 2)
		put(g.text, size * 0.55, 0, tw + 2, H)
		put(g.note, W - size * 0.55 - nw - 2, 0, nw + 2, H)
	elseif s.far then
		-- Out of sight: which way to turn. Behind us counts as left or right, whichever is nearer.
		local x, z = s.x - camera.p[0], s.z - camera.p[2]
		local right = x * camera.right[0] + z * camera.right[2]
		local ahead = x * math.sin(camera.yaw) + z * math.cos(camera.yaw)
		local left = right <= 0
		local ex, ey = if left then edge else o.w - edge, o.h * (0.42 + 0.16 * math.clamp(-ahead / math.max(1, math.sqrt(x * x + z * z)), 0, 1))
		set(g.arrow, "Text", if left then "<" else ">")
		set(g.arrow, "TextSize", size * 2)
		put(g.arrow, ex - size, ey - size, size * 2, size * 2)
		local nw, nh = wide(s.note, size, BOLD)
		set(g.way, "Text", s.note)
		set(g.way, "TextSize", size)
		put(g.way, if left then ex + size * 0.8 else ex - size * 0.8 - nw - 4, ey - nh / 2, nw + 4, nh)
	end
end

local function hide(list: { any }, from: number)
	for i = from, #list do
		set(list[i].node, "Visible", false)
	end
end

--- Every frame. signs: of Outing. o = { w, h, big: how large words are, side: pixels to the left and right that belong to a notch, cap: what stands on the key for Use, me: our own body or nil, low: pixels at the bottom that belong to others }
function Signs:draw(signs: any, camera: any, o: any)
	table.clear(self.taken)
	o.own = nil
	local names, bubbles, used, goal = 0, 0, false, false
	for _, s in JS.each(signs) do
		if s.kind == "goal" then
			goal = true
			self:_goal(s, camera, o)
			continue
		end
		local p = onScreen(JS.list(s.x, s.y, s.z), camera, o)
		if p == nil then
			continue
		elseif s.kind == "name" then
			if p[0] > 0 and p[0] < o.w and p[1] > 4 and p[1] < o.h then
				names += 1
				self:_name(names, s, p, o.big)
			end
		elseif s.kind == "bubble" then
			bubbles += 1
			self:_bubble(bubbles, s, p, o.big, o.w, o.side)
		elseif s.kind == "use" then
			used = true
			local head = if o.me then onScreen(JS.list(o.me.pos[0], o.me.pos[1], o.me.pos[2]), camera, o) else nil
			o.own = head and { left = head[0] - head[2] * 0.42, right = head[0] + head[2] * 0.42, top = head[1] - head[2] * 0.25 }
			self:_use(s, p, o.cap, o)
		end
	end
	hide(self.names, names + 1)
	hide(self.bubbles, bubbles + 1)
	if self.used and not used then
		set(self.used.node, "Visible", false)
	end
	if self.goal and not goal then
		set(self.goal.node, "Visible", false)
		set(self.goal.post, "Visible", false)
	end
end

return Signs
