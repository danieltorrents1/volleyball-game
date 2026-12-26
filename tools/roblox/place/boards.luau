--!nonstrict
-- The boards of the streets as Roblox draws them: shops, the bando, the phone, other people, the call to the Cage, the floor and the end of a life; and the few lines
-- beside the fight: Ps, whether it is safe here, what one is in the middle of, the bout, the one line at the top. What stands on them comes from shared/boards.js as plain
-- data. This file knows no words, prices or conditions, only how a row, a bar or a button looks. client/street/boards.js does the same for the page.
--
--   local boards = Boards.new(playerGui, { press = function(act) ... end, sound = function(name) ... end })
--   boards:draw(see)          ten times a second, after frame(see, ...) of shared/boards.js. It also notices when the window is another size
--   boards.busy               does one of them want the mouse? Then the pointer has to be free, and the fight gets nothing of what is pressed
--   boards:destroy()
--
-- Where everything lies is worked out here with plain sums and not by Roblox's own layouts: so it can be proven without Studio (test/boards-place.test.js), and nothing
-- moves about for a frame when something new comes in. Only how wide words are is asked of Roblox. What is the same as last time is not touched.
local GuiService = game:GetService("GuiService")
local TextService = game:GetService("TextService")
local UserInputService = game:GetService("UserInputService")

local Shared = script.Parent.Parent.Shared
local Blocks = require(Shared.blocks)
local Data = require(Shared.boards)
local JS = require(Shared.runtime)
local Phone = require(Shared.phone)
local Parts = require(script.Parent.parts)

local Boards = {}
Boards.__index = Boards

local hex = Parts.color
-- Narrow and easy to read when small. Whoever wants other letters changes them here.
local TITLE, BOLD, PLAIN = Enum.Font.BuilderSansExtraBold, Enum.Font.BuilderSansBold, Enum.Font.BuilderSansMedium
local GROUND, SIGN, INK, WHITE = hex("#0f1118"), hex("#f4f1e8"), hex("#15131d"), hex("#ffffff")
local FAINT, DULL = hex("#b0aeab"), hex("#7f7e80") -- a second line; what cannot be pressed
local PLATE, FLAT, BAR = hex("#2d2f34"), hex("#1a1c22"), hex("#1a1d27")
local VIS, GOLD, RED, SORRY = hex("#e4f222"), hex("#ffc928"), hex("#d8232a"), hex("#f0a08d")
--- What a tone looks like: as words or as a bar on the dark ground, and as a sign with words on it.
local TONE = { good = hex("#6fe39b"), bad = hex("#ff9a87"), gold = GOLD, dim = FAINT, safe = hex("#6fe39b"), road = hex("#ff9a87") } :: any
local PAINT = { good = hex("#17633f"), bad = hex("#a51f27"), gold = GOLD, safe = hex("#17633f"), road = hex("#a51f27") } :: any
local FACE = "face"
local CROSS = { kind = "sign", id = "shut", color = "" }

--- How big everything is: 1 in a window of 1366 by 768. How much bigger somebody has asked Roblox to write. No mouse, but thumbs?
local u, grown, touch = 1, 1, false

--- How high a line of letters is. Roblox counts from the top of one line to the top of the next, so the letters are a good deal smaller than their number.
local function px(n: number): number
	return math.max(if touch then 14 else 13, math.round(n * 1.14 * u))
end

-- ---------------------------------------------------------------- things that are only touched when something changes

local written = setmetatable({}, { __mode = "k" }) :: any
local placed = setmetatable({}, { __mode = "k" }) :: any
local fitted = setmetatable({}, { __mode = "k" }) :: any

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

--- Puts something in its place, in whole pixels.
local function put(o: any, x: number, y: number, w: number, h: number)
	x, y, w, h = math.round(x), math.round(y), math.round(w), math.round(h)
	local p = placed[o]
	if p == nil then
		p = {}
		placed[o] = p
	elseif p[1] == x and p[2] == y and p[3] == w and p[4] == h then
		return
	end
	p[1], p[2], p[3], p[4] = x, y, w, h
	o.Position, o.Size = UDim2.fromOffset(x, y), UDim2.fromOffset(w, h)
end

local function make(class: string, parent: any, props: { [string]: any }): any
	local o: any = Instance.new(class)
	for k, v in props do
		o[k] = v
	end
	o.Parent = parent
	return o
end

local function frame(parent: any, color: Color3?, round: number?): any
	local f = make("Frame", parent, { BackgroundColor3 = color or GROUND, BackgroundTransparency = if color then 0 else 1, BorderSizePixel = 0 })
	if round then
		make("UICorner", f, { CornerRadius = UDim.new(0, round) })
	end
	return f
end

--- lines: may it go on in a second line? What does not may stick out rather than be cut off.
local function label(parent: any, font: Enum.Font, color: Color3, lines: boolean?, across: string?): any
	return make("TextLabel", parent, {
		BackgroundTransparency = 1, BorderSizePixel = 0, Font = font, Text = "", TextColor3 = color, TextSize = 14, TextWrapped = lines == true,
		TextXAlignment = (Enum.TextXAlignment :: any)[across or "Left"], TextYAlignment = Enum.TextYAlignment.Center,
	})
end

local WIDE = 100000

--- Writes words into a label and says how much room they take when no line may be wider than `wide`. The same words are only measured once.
local function fit(o: any, text: string, size: number, wide: number?): (number, number)
	local room = math.max(8, math.floor((wide or WIDE) / grown))
	local f = fitted[o]
	if f == nil or f.text ~= text or f.size ~= size or f.room ~= room then
		local box = if text == "" then Vector2.zero else TextService:GetTextSize(text, size, o.Font, Vector2.new(room, WIDE))
		f = { text = text, size = size, room = room, w = if text == "" then 0 else math.ceil(box.X * grown) + 1, h = math.ceil(box.Y * grown) }
		fitted[o] = f
		set(o, "Text", text)
		set(o, "TextSize", size)
		set(o, "Visible", text ~= "")
	end
	return f.w, f.h
end

-- ---------------------------------------------------------------- small pictures

local Picture = {}
Picture.__index = Picture

function Picture.new(paper: any, parent: any): any
	return setmetatable({ paper = paper, parent = parent }, Picture)
end

--- icon: see shared/blocks.js, or nil. name: whose face it is. Says whether there is one: without the sheet of pictures (boardart) there are only faces, as a disc in
--- somebody's colour with their first letter.
function Picture:set(icon: any, name: string, ink: Color3?): boolean
	local sheet = self.paper.sheet
	local cell = if icon == nil or sheet == nil then nil elseif icon.kind == FACE then sheet.cells[`face/{icon.id}/{icon.color}/{icon.skin}`] else sheet.cells[`{icon.kind}/{icon.id}`]
	local face = icon ~= nil and icon.kind == FACE and cell == nil
	if face and self.disc == nil then
		self.disc = frame(self.parent, SIGN)
		make("UICorner", self.disc, { CornerRadius = UDim.new(0.5, 0) })
		self.letter = label(self.disc, TITLE, WHITE, false, "Center")
	end
	if self.disc then
		set(self.disc, "Visible", face)
	end
	if face then
		set(self.disc, "BackgroundColor3", hex(Blocks.PAINTED[icon.color]))
		self.first = string.upper(string.sub(name, 1, 1))
	end
	if cell and self.image == nil then
		self.image = make("ImageLabel", self.parent, { BackgroundTransparency = 1, BorderSizePixel = 0, ImageContent = sheet.image, ImageRectSize = Vector2.new(sheet.size, sheet.size) })
	end
	if self.image then
		set(self.image, "Visible", cell ~= nil)
	end
	if cell then
		-- Lines are white on the sheet and take whatever colour they get here; photographs stay as they are.
		if self.cell ~= cell then
			self.cell = cell
			self.image.ImageRectOffset = Vector2.new(cell[1], cell[2])
		end
		set(self.image, "ImageColor3", if not cell[3] then WHITE elseif icon.color and icon.color ~= "" then hex(icon.color) else ink or SIGN)
	end
	self.shown = face or cell ~= nil
	return self.shown
end

function Picture:place(x: number, y: number, size: number)
	if self.disc and self.shown and self.disc.Visible then
		put(self.disc, x, y, size, size)
		local _, h = fit(self.letter, self.first, math.max(11, math.round(size * 0.5)))
		put(self.letter, 0, (size - h) / 2, size, h)
	end
	if self.image and self.shown then
		put(self.image, x, y, size, size)
	end
end

-- ---------------------------------------------------------------- buttons

local Plate = {}
Plate.__index = Plate

function Plate.new(paper: any, parent: any): any
	local node = make("TextButton", parent, { Text = "", AutoButtonColor = true, BackgroundColor3 = PLATE, BorderSizePixel = 0 })
	local self = setmetatable({ paper = paper, node = node, side = 0, tw = 0, th = 0, nw = 0, nh = 0, cw = 0, size = 15 }, Plate) :: any
	self.corner = make("UICorner", node, { CornerRadius = UDim.new(0, 4) })
	self.round = 4
	self.edge = make("UIStroke", node, { ApplyStrokeMode = Enum.ApplyStrokeMode.Border, Color = VIS, Thickness = 2, Enabled = false })
	self.cap = frame(node, SIGN, 3)
	self.key = label(self.cap, BOLD, INK, false, "Center")
	self.pic = Picture.new(paper, node)
	self.text, self.note = label(node, BOLD, SIGN), label(node, PLAIN, FAINT)
	self.under = frame(node, VIS) -- the tab that is open
	node.Activated:Connect(function()
		paper:press(self.b)
	end)
	return self
end

--- Writes on it what it says, and tells how much room that takes at least. how: what sort of button it is, see Plates.
function Plate:want(b: any, how: string, size: number): (number, number)
	self.b, self.how, self.size = b, how, size
	local dot, off, foot, tab = b.color ~= "", b.why ~= "", how == "foot", how == "tabs"
	-- A place on the map has its number where others have their key.
	local key = if dot then "" elseif how == "places" then b.note else self.paper:cap(b.key)
	local note = if dot or how == "places" then "" elseif off then string.match(b.why, "^%s*(.-)%s*$") :: string else b.note
	local ground, ink
	if dot then
		ground, ink = hex(b.color), INK
	elseif off then
		ground, ink = FLAT, DULL
	elseif tab then
		ground, ink = BAR, if b.on then VIS else FAINT
	elseif b.main then
		ground, ink = if foot then RED else SIGN, if foot then WHITE else INK
	else
		ground, ink = PLATE, SIGN
	end
	set(self.node, "Visible", true)
	set(self.node, "BackgroundColor3", ground)
	set(self.node, "AutoButtonColor", not off)
	set(self.text, "TextColor3", ink)
	set(self.note, "TextColor3", if off then SORRY elseif b.main then ink else FAINT)
	set(self.edge, "Enabled", b.on and not tab)
	set(self.under, "Visible", b.on and tab)
	local round = if dot then 99 elseif tab then 0 else 4
	if self.round ~= round then
		self.round = round
		self.corner.CornerRadius = UDim.new(0, round)
	end
	self.tw, self.th = fit(self.text, if dot then "" else b.text, size)
	self.nw, self.nh = fit(self.note, note, px(12))
	set(self.cap, "Visible", key ~= "")
	self.side = 0
	if key ~= "" then
		local kw = fit(self.key, key, px(13))
		self.cw = math.max(20 * u, kw + 9 * u)
		self.side = self.cw + 7 * u
	end
	if self.pic:set(if b.sign == "" or dot then nil else { kind = "sign", id = b.sign }, "", ink) then
		self.side += 20 * u + 5 * u
	end
	if dot then
		local d = math.max(if touch then 36 else 26, 32 * u)
		return d, d
	end
	local least = if tab or not touch then 34 * u else math.max(40, 34 * u)
	return self.side + math.max(self.tw, self.nw) + (if tab then 12 else 20) * u, math.max(if foot then 38 * u else least, self.th + self.nh + 9 * u)
end

function Plate:place(x: number, y: number, w: number, h: number)
	put(self.node, x, y, w, h)
	put(self.under, 0, h - 3, w, 3)
	-- Too little room for the words: smaller, and only then cut off.
	local room = w - self.side - 6 * u
	local size = self.size
	while self.tw > room and size > 10 do
		size -= 1
		self.tw, self.th = fit(self.text, self.b.text, size)
	end
	set(self.text, "TextTruncate", if self.tw > room then Enum.TextTruncate.AtEnd else Enum.TextTruncate.None)
	set(self.note, "TextTruncate", if self.nw > room then Enum.TextTruncate.AtEnd else Enum.TextTruncate.None)
	local wide = math.min(room, math.max(self.tw, self.nw))
	local line = self.how == "places" or self.how == "lines" -- one under the other they start at the same place
	local left = if line then math.min(8 * u, (w - self.side - wide) / 2) else (w - self.side - wide) / 2
	local across = if line then Enum.TextXAlignment.Left else Enum.TextXAlignment.Center
	set(self.text, "TextXAlignment", across)
	set(self.note, "TextXAlignment", across)
	local at = left
	if self.cap.Visible then
		local high = 20 * u
		put(self.cap, at, (h - high) / 2, self.cw, high)
		put(self.key, 0, 0, self.cw, high)
		at += self.cw + 7 * u
	end
	if self.pic.shown then
		self.pic:place(at, (h - 20 * u) / 2, 20 * u)
	end
	local top = (h - self.th - self.nh) / 2
	put(self.text, left + self.side, top, wide, self.th)
	put(self.note, left + self.side, top + self.th, wide, self.nh)
end

--- So many buttons. how: "foot" = at the foot of a board, "grid" = in lines, "right" = at the right of a row, "tabs", "places" and "lines" = in columns.
local Plates = {}
Plates.__index = Plates

function Plates.new(paper: any, parent: any): any
	return setmetatable({ paper = paper, parent = parent, all = {} }, Plates)
end

local SMALL = { places = 13, right = 14, lines = 14 } :: any

--- How wide they are side by side, and how high the highest is. The widths of each stay in self.
function Plates:wants(list: any, how: string, size: number?): (number, number)
	local n = JS.len(list)
	self.n, self.how, self.size = n, how, size or px(SMALL[how] or 15)
	self.w = self.w or {}
	local gap = if how == "tabs" then 0 else 5 * u
	local sum, high = 0, 0
	for i = 1, math.max(n, #self.all) do
		if i > n then
			set(self.all[i].node, "Visible", false)
			continue
		end
		local plate = self.all[i]
		if plate == nil then
			plate = Plate.new(self.paper, self.parent)
			self.all[i] = plate
		end
		local w, h = plate:want(list[i - 1], how, self.size)
		self.w[i] = w
		sum += w + (if i > 1 then gap else 0)
		high = math.max(high, h)
	end
	return sum, high
end

--- Puts them there and says how much height they take.
function Plates:set(list: any, x: number, y: number, wide: number, how: string): number
	local sum, high = self:wants(list, how)
	local n, all, w = self.n, self.all, self.w
	if n == 0 then
		return 0
	end
	if how == "tabs" then
		while sum > wide and self.size > 10 do
			sum, high = self:wants(list, how, self.size - 1)
		end
		local at, more = x, (wide - sum) / n
		for i = 1, n do
			all[i]:place(at, y, w[i] + more, high)
			at += w[i] + more
		end
		return high
	end
	local gap = 5 * u
	if how == "places" or how == "lines" then
		-- In columns of the same width: as many as the longest words allow.
		local most = 0
		for i = 1, n do
			most = math.max(most, w[i])
		end
		local columns = math.clamp(math.floor((wide + gap) / (most * 0.86 + gap)), 1, if how == "places" then 2 else 5)
		local each = (wide - gap * (columns - 1)) / columns
		for i = 1, n do
			local c, r = (i - 1) % columns, (i - 1) // columns
			all[i]:place(x + c * (each + gap), y + r * (high + gap), each, high)
		end
		return math.ceil(n / columns) * (high + gap) - gap
	end
	-- Colours keep off the edge: the ring round the chosen one would be cut off there.
	local ring = if list[0].color ~= "" then 4 else 0
	x, wide, y = x + ring, wide - 2 * ring, y + ring
	local i, top = 1, y
	while i <= n do
		local j, line = i, w[i]
		while j < n and line + gap + w[j + 1] <= wide do
			j += 1
			line += gap + w[j]
		end
		-- What is left over in a line is shared out, except among colours and beside a row.
		local more = if how == "right" or list[i - 1].color ~= "" then 0 else math.max(0, (wide - line) / (j - i + 1))
		local at = if how == "right" then x + wide - line else x
		for k = i, j do
			local each = math.min(wide, w[k] + more)
			all[k]:place(at, top, each, if list[k - 1].color ~= "" then w[k] else high)
			at += each + gap
		end
		top += high + gap
		i = j + 1
	end
	return top - gap - y + 2 * ring
end

-- ---------------------------------------------------------------- what a board is made of. Each: { node, set(item, wide, first) -> height }

--- How full something is, below 0: nothing of the kind.
local function meter(parent: any): any
	local back = frame(parent, hex("#3a3b3e"), 2)
	local full = frame(back, SIGN, 2)
	return function(value: number, tone: string, x: number, y: number, w: number, h: number)
		set(back, "Visible", value >= 0)
		if value >= 0 then
			put(back, x, y, w, h)
			put(full, 0, 0, w * math.clamp(value, 0, 1), h)
			set(full, "BackgroundColor3", TONE[tone] or SIGN)
		end
	end
end

local MAKE = {} :: { [string]: (any, any) -> any }

function MAKE.head(_paper, parent)
	local node = frame(parent)
	local name, text = label(node, TITLE, GOLD, true), label(node, PLAIN, FAINT, false, "Right")
	return {
		node = node,
		set = function(_, i, wide, first)
			local tw = fit(text, i.text, px(12))
			local room = wide - (if tw > 0 then tw + 10 * u else 0)
			local _, h = fit(name, string.upper(i.name), px(14), room)
			local top = if first then 4 * u else 11 * u
			put(name, 2 * u, top, room, h)
			put(text, wide - tw, top, tw, h)
			return top + h + 4 * u
		end,
	}
end

function MAKE.text(_paper, parent)
	local node = frame(parent)
	local words = label(node, PLAIN, SIGN, true)
	return {
		node = node,
		set = function(_, i, wide)
			local _, h = fit(words, i.note, px(13), wide - 4 * u)
			set(words, "TextColor3", TONE[i.tone] or SIGN)
			put(words, 2 * u, 6 * u, wide - 4 * u, h)
			return h + 12 * u
		end,
	}
end

function MAKE.row(paper, parent)
	local node = frame(parent)
	local ground = frame(node, hex("#23261a"), 3) -- chosen, worn or in use
	local mark = frame(ground, VIS)
	local rule = frame(node, hex("#26282e"))
	-- A press on the row itself. It lies below everything else on it, and nothing on it takes the press away except its buttons.
	local go = make("TextButton", node, { Text = "", BackgroundTransparency = 1, BorderSizePixel = 0, AutoButtonColor = false, Visible = false })
	local pic = Picture.new(paper, node)
	local name, note, said = label(node, BOLD, SIGN, true), label(node, PLAIN, FAINT, true), label(node, BOLD, SIGN, true, "Right")
	local level = meter(node)
	local plates = Plates.new(paper, node)
	local facts = {}
	local view: any = { node = node }
	go.Activated:Connect(function()
		paper:press({ act = view.i.act, why = "" })
	end)
	function view:set(i, wide, first)
		self.i = i
		local gap = 8 * u
		local left = if i.on then 9 * u else 2 * u
		local size = 36 * u
		local x = left + (if pic:set(i.icon, i.name, TONE[i.tone]) then size + gap else 0)
		-- On the right: a price, and below it what one can do.
		local saidW, saidH = fit(said, i.text, px(14), wide * 0.42)
		local platesW, platesH = plates:wants(i.buttons, "right")
		local below = platesW > 0 and wide - x - math.max(saidW, platesW) - gap < 128 * u -- no room for the words beside them: a line of their own
		local right = if below then saidW else math.max(saidW, platesW)
		local mid = wide - x - (if right > 0 then right + gap else 0)
		local _, nameH = fit(name, i.name, px(15), mid)
		local _, noteH = fit(note, i.note, px(12), mid)
		set(name, "TextColor3", if i.tone == "gold" then GOLD else SIGN)
		set(said, "TextColor3", if i.tone == "bad" then TONE.bad else SIGN)
		local levelH = if i.value >= 0 then 8 * u else 0
		local midH = nameH + (if noteH > 0 then noteH + 1 else 0) + levelH
		local rightH = saidH + (if platesW > 0 and not below then platesH + (if saidH > 0 then 4 * u else 0) else 0)
		local high = math.max(midH, rightH, if pic.shown then size else 0)
		local top = 6 * u
		pic:place(left, top + (high - size) / 2, size)
		local y = top + (high - midH) / 2
		put(name, x, y, mid, nameH)
		put(note, x, y + nameH + 1, mid, noteH)
		level(i.value, i.tone, x, y + midH - 5 * u, mid, 4 * u)
		y = top + (high - rightH) / 2
		put(said, wide - math.max(saidW, 1), y, saidW, saidH)
		local bottom = top + high
		if platesW > 0 then
			if below then
				bottom += 5 * u + plates:set(i.buttons, x, bottom + 5 * u, wide - x, "right")
			else
				plates:set(i.buttons, wide - platesW, y + rightH - platesH, platesW, "right")
			end
		end
		-- What it does, in numbers: two and two.
		local n, most = JS.len(i.list), 0
		for k = 1, math.max(n, #facts) do
			local f = facts[k]
			if k > n then
				set(f.node, "Visible", false)
				continue
			end
			if f == nil then
				f = { node = frame(node) }
				f.name, f.text, f.than = label(f.node, PLAIN, FAINT), label(f.node, BOLD, SIGN, false, "Right"), label(f.node, PLAIN, DULL, false, "Right")
				f.rule = frame(f.node, hex("#33353a"))
				facts[k] = f
			end
			local fact = i.list[k - 1]
			f.nameW, f.thanW = fit(f.name, fact.name, px(12)), fit(f.than, if fact.than == "" then "" else `now {fact.than}`, px(12))
			f.textW, f.textH = fit(f.text, fact.text, px(13))
			most = math.max(most, f.nameW + f.textW + f.thanW + 14 * u)
		end
		local columns = if n > 1 and most <= (wide - left - 14 * u) / 2 then 2 else 1
		local each = (wide - left - (columns - 1) * 14 * u) / columns
		for k = 1, n do
			local f = facts[k]
			local thanW, textW, textH = f.thanW, f.textW, f.textH
			local h = textH + 3 * u
			local c, r = (k - 1) % columns, (k - 1) // columns
			set(f.node, "Visible", true)
			put(f.node, left + c * (each + 14 * u), bottom + 5 * u + r * h, each, h)
			put(f.name, 0, 0, f.nameW, textH)
			put(f.than, each - thanW, 0, thanW, textH)
			put(f.text, each - textW - (if thanW > 0 then thanW + 5 * u else 0), 0, textW, textH)
			put(f.rule, 0, h - 1, each, 1)
			if k == n then
				bottom += 5 * u + (r + 1) * h
			end
		end
		local whole = bottom + 6 * u
		set(rule, "Visible", not first)
		put(rule, 0, 0, wide, 1)
		set(ground, "Visible", i.on)
		put(ground, 0, 1, wide, whole - 1)
		put(mark, 0, 0, 3 * u, whole - 1)
		set(go, "Visible", i.act ~= nil)
		put(go, 0, 0, wide, whole)
		return whole
	end
	return view
end

function MAKE.bar(_paper, parent)
	local node = frame(parent)
	local name, text, note = label(node, BOLD, SIGN, true), label(node, BOLD, SIGN, false, "Right"), label(node, PLAIN, FAINT, true)
	local level = meter(node)
	return {
		node = node,
		set = function(_, i, wide)
			local tw = fit(text, i.text, px(14))
			local room = wide - (if tw > 0 then tw + 10 * u else 0)
			local _, h = fit(name, i.name, px(14), room)
			put(name, 2 * u, 7 * u, room, h)
			put(text, wide - tw, 7 * u, tw, h)
			local y = 7 * u + h + 4 * u
			level(i.value, i.tone, 2 * u, y, wide - 2 * u, 6 * u)
			local _, nh = fit(note, i.note, px(12), wide - 2 * u)
			put(note, 2 * u, y + 9 * u, wide - 2 * u, nh)
			return y + 6 * u + (if nh > 0 then nh + 3 * u else 0) + 7 * u
		end,
	}
end

function MAKE.grid(paper, parent)
	local node = frame(parent)
	local name, plates = label(node, PLAIN, FAINT, true), Plates.new(paper, node)
	return {
		node = node,
		set = function(_, i, wide)
			local _, h = fit(name, i.name, px(12), wide)
			put(name, 2 * u, 5 * u, wide, h)
			local top = 5 * u + (if h > 0 then h + 4 * u else 0)
			return top + plates:set(i.buttons, 0, top, wide, if i.key == "places" or i.key == "lines" then i.key else "grid") + 6 * u
		end,
	}
end

--- A price over the last minutes, in thin columns, and a line across where one has bought.
function MAKE.curve(_paper, parent)
	local node = frame(parent)
	local name, text, note = label(node, PLAIN, FAINT), label(node, TITLE, SIGN, false, "Right"), label(node, PLAIN, GOLD, true)
	local field = frame(node, hex("#15171f"))
	local columns = {}
	local paid = frame(field, GOLD)
	paid.ZIndex = 2
	return {
		node = node,
		set = function(_, i, wide)
			local tw, th = fit(text, i.text, px(18))
			fit(name, i.name, px(12))
			put(name, 2 * u, 6 * u, wide - tw - 10 * u, th)
			put(text, wide - tw, 6 * u, tw, th)
			local top, high = 6 * u + th + 3 * u, 70 * u
			put(field, 0, top, wide, high)
			local n, last = JS.len(i.list), nil
			for k = 1, math.max(n, #columns) do
				local c = columns[k]
				if k > n then
					set(c[1], "Visible", false)
					continue
				end
				if c == nil then
					local back = frame(field, hex("#2a2c33"))
					c = { back, frame(back, SIGN) }
					columns[k] = c
				end
				set(c[1], "Visible", true)
				local x0, x1 = math.round((k - 1) * wide / n), math.round(k * wide / n)
				local h = math.max(3, (0.06 + 0.88 * i.list[k - 1]) * high)
				put(c[1], x0, high - h, x1 - x0, h)
				-- From where the last one ended, so that it is one line and not many.
				put(c[2], 0, if last and last > h then h - last else 0, x1 - x0, math.max(2, if last then math.abs(last - h) + 2 else 2))
				last = h
			end
			set(paid, "Visible", i.value >= 0)
			if i.value >= 0 then
				put(paid, 0, high - (0.06 + 0.88 * i.value) * high, wide, 2)
			end
			local _, nh = fit(note, i.note, px(12), wide)
			put(note, 2 * u, top + high + 3 * u, wide, nh)
			return top + high + nh + 9 * u
		end,
	}
end

--- Oneself in what one is trying on. Whoever has a model to show gives Boards.new a `mirror`: mirror(frame) -> { show(outfit, near), turn(by), destroy() }.
function MAKE.mirror(paper, parent)
	local node = frame(parent, hex("#4a5361"), 4)
	local glass = paper.mirror and paper.mirror(node)
	local turns = {}
	if glass then
		for k, by in { -0.8, 0.8 } do
			local b = make("TextButton", node, { BackgroundColor3 = GROUND, BackgroundTransparency = 0.5, BorderSizePixel = 0, Font = BOLD, Text = if k == 1 then "<" else ">", TextColor3 = SIGN, TextSize = 20 })
			make("UICorner", b, { CornerRadius = UDim.new(0, 4) })
			b.Activated:Connect(function()
				glass:turn(by)
			end)
			turns[k] = b
		end
	end
	return {
		node = node,
		set = function(_, i, wide)
			if not glass or glass.broken then
				for _, b in turns do
					b.Visible = false
				end
				return 0
			end
			local high = (if touch then 138 else 226) * u
			glass:show(i.list, i.value)
			put(turns[1], 5 * u, high / 2 - 18 * u, 32 * u, 36 * u)
			put(turns[2], wide - 37 * u, high / 2 - 18 * u, 32 * u, 36 * u)
			return high
		end,
		gone = function()
			if glass then
				glass:destroy()
			end
		end,
	}
end

--- The map: green is safe, dark is road, gold is the Cage.
local GROUNDS = { road = "#2f3542", safe = "#1e6a47", water = "#27597c", bridge = "#59606d", cage = "#c4962c", house = "#10131a" } :: any
-- Arrows instead of one that is turned: what is turned is not cut off at the edge of a list that scrolls. North is up; yaw 0 looks south.
local ARROWS = { "\u{2193}", "\u{2198}", "\u{2192}", "\u{2197}", "\u{2191}", "\u{2196}", "\u{2190}", "\u{2199}" }

--- What there is a small picture for, and how many metres wide that is on the map.
local DRAWN = { home = { "home", 6 }, trolley = { "trolley", 4.4 }, wall = { "wall", 4.8 } } :: any

function MAKE.map(paper, parent)
	local node = frame(parent)
	node.Name = "Map"
	local field = frame(node, hex("#2b303b"), 4)
	field.ClipsDescendants = true
	local edges = Phone.EDGES
	local plan, marks = {}, {}
	for _, b in JS.each(Phone.PLAN) do
		table.insert(plan, { b, frame(field, hex(GROUNDS[b.what])) })
	end
	local function mark(k, m)
		local o = marks[k]
		if o == nil then
			o = { back = frame(field, SIGN, 3) }
			o.back.ZIndex = 3
			o.edge = make("UIStroke", o.back, { Color = hex("#10131a"), Thickness = 1 })
			o.text = label(o.back, BOLD, INK, false, "Center")
			o.pic = Picture.new(paper, o.back)
			marks[k] = o
		end
		set(o.back, "Visible", true)
		return o
	end
	return {
		node = node,
		set = function(_, i, wide)
			local k = wide / (edges.x1 - edges.x0)
			local high = (edges.z1 - edges.z0) * k
			put(field, 0, 3 * u, wide, high)
			for _, p in plan do
				local b = p[1]
				put(p[2], (b.x0 - edges.x0) * k, (b.z0 - edges.z0) * k, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k)
			end
			local n = JS.len(i.list)
			for j = 1, math.max(n, #marks) do
				if j > n then
					set(marks[j].back, "Visible", false)
					continue
				end
				local m = i.list[j - 1]
				local o = mark(j, m)
				local gold = m.tone == "gold"
				local text, w, h, color, ink = "", 5 * k, 3 * k, hex("#6b7382"), INK
				local clear, edge = 0, 0
				if m.sign == "part" then
					text, clear, edge, ink = string.upper(m.name), 1, 1, hex("#c9c8c4")
				elseif m.sign == "place" then
					text, w, h, color = m.name, 4.8 * k, 4.8 * k, if gold then GOLD else SIGN
				elseif m.sign == "home" then
					text, w, h, color = "H", 4.8 * k, 4.8 * k, GOLD
				elseif m.sign == "trolley" then
					w, h, color = 2.2 * k, 1.6 * k, hex("#d9ecf7") -- without pictures it is a small light spot in the water
				elseif m.sign == "goal" then
					text, w, h, clear, edge, ink = "\u{25CE}", 8 * k, 8 * k, 1, 1, GOLD
				elseif m.sign == "me" then
					text, w, h, color, ink = ARROWS[math.round(m.yaw / (math.pi / 4)) % 8 + 1], 5.4 * k, 5.4 * k, VIS, INK
				elseif m.tone ~= "" and not gold then
					color = hex(m.tone) -- a wall in the colour of its crew, or one of them
				end
				if m.sign == "mate" then
					w, h = 3 * k, 3 * k
				end
				local drawn = DRAWN[m.sign]
				if o.pic:set(if drawn then { kind = "sign", id = drawn[1] } else nil, "", if color == INK then SIGN else color) then
					text, clear, edge, w, h = "", 1, 1, drawn[2] * k, drawn[2] * k
					o.pic:place(0, 0, w)
				end
				set(o.back, "BackgroundColor3", color)
				set(o.back, "BackgroundTransparency", clear)
				set(o.edge, "Transparency", edge)
				set(o.back, "ZIndex", if m.sign == "me" then 5 elseif m.sign == "place" then 4 else 3)
				set(o.text, "TextColor3", ink)
				local tw, th = fit(o.text, text, math.max(8, math.round((if m.sign == "goal" then 6.6 elseif m.sign == "part" then 2.9 else 3.7) * k)))
				if m.sign == "part" then
					w, h = tw + 2, th
				end
				local x = math.clamp((m.x - edges.x0) * k - w / 2, 0, wide - w)
				put(o.back, x, math.clamp((m.z - edges.z0) * k - h / 2, 0, high - h), w, h)
				put(o.text, (w - tw) / 2, (h - th) / 2, tw, th)
			end
			return high + 6 * u
		end,
	}
end

-- ---------------------------------------------------------------- one board

local Board = {}
Board.__index = Board

local RIM = 3 -- so far the list goes out beyond what stands on it, or the ring round a chosen button would be cut off

function Board.new(paper: any, b: any): any
	local node = frame(paper.gui, GROUND, 6)
	node.Name, node.Active, node.ClipsDescendants = b.key, true, true
	local self = setmetatable({ paper = paper, node = node, rows = {}, round = 0 }, Board) :: any
	make("UIStroke", node, { Color = SIGN, Thickness = 1, Transparency = 0.75 })
	-- The sign over the door: painted in the colour of the shop, with a line round it as on enamel.
	self.head = frame(node, BAR)
	self.line = frame(self.head)
	make("UIStroke", self.line, { Color = SIGN, Thickness = 1.5, Transparency = 0.5 })
	self.face = Picture.new(paper, self.head)
	self.title, self.note = label(self.head, TITLE, SIGN, true), label(self.head, BOLD, SIGN, false, "Right")
	self.shut = make("TextButton", self.head, { Name = "Shut", BackgroundTransparency = 1, BorderSizePixel = 0, Font = TITLE, Text = "X", TextColor3 = SIGN, TextSize = 18, AutoButtonColor = false })
	self.shut.Activated:Connect(function()
		paper:press({ act = { close = true }, why = "" })
	end)
	self.cross = Picture.new(paper, self.shut)
	self.mouth = frame(node, SIGN)
	self.says = label(self.mouth, BOLD, INK, true)
	self.bar = frame(node, BAR)
	self.tabs = Plates.new(paper, self.bar)
	self.list = make("ScrollingFrame", node, {
		BackgroundTransparency = 1, BorderSizePixel = 0, ScrollBarThickness = 4, ScrollBarImageColor3 = SIGN, ScrollBarImageTransparency = 0.6, ScrollingDirection = Enum.ScrollingDirection.Y,
		ElasticBehavior = Enum.ElasticBehavior.WhenScrollable, CanvasSize = UDim2.fromOffset(0, 0), Selectable = false,
	})
	-- Where the list goes on it fades out instead of being cut off in the middle of a line.
	self.fade = {}
	for k = 1, 5 do
		local f = frame(node, GROUND)
		f.BackgroundTransparency, f.ZIndex = 1 - k * 0.18, 3
		self.fade[k] = f
	end
	self.list:GetPropertyChangedSignal("CanvasPosition"):Connect(function()
		self:ends()
	end)
	self.foot = frame(node)
	self.rule = frame(self.foot, hex("#33353a"))
	self.buttons = Plates.new(paper, self.foot)
	-- What one is told while it is open: in the place of the keeper's words, or over the name. Nothing moves for it.
	self.heard = frame(node, PLATE, 3)
	self.heard.ZIndex = 4
	self.told = label(self.heard, BOLD, SIGN, true)
	return self
end

function Board:ends()
	local more = self.list.CanvasPosition.Y + self.window < self.body - 6
	for _, f in self.fade do
		set(f, "Visible", more)
	end
end

function Board:set(b: any, line: any)
	self.b = b
	local wide, most = self.paper:room(b.where)
	local pad = 10 * u
	-- The sign: a face, the name, a sum, and a cross.
	set(self.head, "BackgroundColor3", hex(if b.color == "" then "#1f2633" else b.color))
	local side = b.where == "side" or b.key == "talk"
	local cross = if side then math.max(if touch then 40 else 32, 34 * u) else 0
	local x = pad
	if self.face:set(b.face and { kind = FACE, id = b.face.hat, color = b.face.color, skin = b.face.skin }, b.title) then
		x += 34 * u + 8 * u
	end
	local noteW = fit(self.note, b.note, px(16))
	local right = if side then wide - cross - 8 * u else wide - pad
	local room = right - x - (if noteW > 0 then noteW + 6 * u else 0)
	local _, titleH = fit(self.title, string.upper(b.title), px(19), room)
	local headH = math.max(44 * u, titleH + 16 * u, cross)
	put(self.head, 0, 0, wide, headH)
	put(self.line, 3, 3, wide - 6, headH - 6)
	self.face:place(pad, (headH - 34 * u) / 2, 34 * u)
	put(self.title, x, (headH - titleH) / 2, room, titleH)
	put(self.note, right - noteW, 0, noteW, headH)
	set(self.shut, "Visible", side)
	put(self.shut, wide - cross - 2, (headH - cross) / 2, cross, cross)
	set(self.shut, "Text", if self.cross:set(CROSS, "", SIGN) then "" else "X")
	self.cross:place((cross - 20 * u) / 2, (cross - 20 * u) / 2, 20 * u)
	local y = headH
	-- What the keeper says.
	local _, saysH = fit(self.says, if b.says == "" then "" else `\u{201C}{b.says}\u{201D}`, px(13), wide - 2 * pad)
	local mouthH = if saysH > 0 then saysH + 12 * u else 0
	set(self.mouth, "Visible", mouthH > 0)
	put(self.mouth, 0, y, wide, mouthH)
	put(self.says, pad, 6 * u, wide - 2 * pad, saysH)
	y += mouthH
	local tabsH = self.tabs:set(b.tabs, 0, 0, wide, "tabs")
	set(self.bar, "Visible", tabsH > 0)
	put(self.bar, 0, y, wide, tabsH)
	y += tabsH
	-- The foot before the list: the list gets what is left.
	local footH = self.buttons:set(b.foot, pad, 8 * u, wide - 2 * pad, "foot")
	footH = if footH > 0 then footH + 16 * u else 0
	set(self.foot, "Visible", footH > 0)
	put(self.rule, 0, 0, wide, 1)
	-- What stands on it. What is still there from last time is kept.
	self.round += 1
	local inner, at, first = wide - 2 * pad, 4 * u, true
	for _, i in JS.each(b.items) do
		local id = `{i.kind}/{i.key}`
		local view = self.rows[id]
		if view == nil then
			view = MAKE[i.kind](self.paper, self.list)
			self.rows[id] = view
		end
		local h = view:set(i, inner, first)
		put(view.node, RIM, at, inner, h)
		view.round = self.round
		at += h
		first = i.kind == "head"
	end
	for id, view in self.rows do
		if view.round ~= self.round then
			self.rows[id] = nil
			self:_drop(view)
		end
	end
	local body = if JS.len(b.items) == 0 then 0 else at + 6 * u
	local whole = math.min(most, y + body + footH)
	local window = math.max(0, whole - y - footH)
	put(self.list, pad - RIM, y, wide - pad + RIM, window)
	if self.body ~= body then
		self.body = body
		self.list.CanvasSize = UDim2.fromOffset(0, math.ceil(body))
	end
	self.window = window
	-- Another tab starts at the top.
	local tab = ""
	for _, t in JS.each(b.tabs) do
		tab = if t.on then t.text else tab
	end
	if tab ~= self.tab then
		self.tab = tab
		self.list.CanvasPosition = Vector2.zero
	end
	for k, f in self.fade do
		put(f, 1, y + window - (6 - k) * 6 * u, wide - 2, 6 * u)
	end
	self:ends()
	put(self.foot, 0, whole - footH, wide, footH)
	-- What one is told.
	set(self.heard, "Visible", line ~= nil)
	if line then
		local over = if mouthH > 0 then headH else 4
		local w = if mouthH > 0 then wide else right - 4 * u
		local _, h = fit(self.told, line.text, px(13), w - 2 * pad)
		local high = math.max(if mouthH > 0 then mouthH else headH - 8, h + 6 * u)
		put(self.heard, if mouthH > 0 then 0 else 4, over, w, high)
		put(self.told, pad, (high - h) / 2, w - 2 * pad, h)
		set(self.heard, "BackgroundColor3", PAINT[line.tone] or hex("#2a2e3a"))
		set(self.told, "TextColor3", if line.tone == "gold" then INK else SIGN)
	end
	put(self.node, self.paper:spot(b.where, wide, whole))
end

function Board:_drop(view: any)
	if view.gone then
		view:gone()
	end
	view.node:Destroy()
end

function Board:destroy()
	for _, view in self.rows do
		self:_drop(view)
	end
	self.node:Destroy()
end

-- ---------------------------------------------------------------- all of them

--- o: press(act) = a button has been pressed; sound(name) = "tap", "toggle" or "leave"; mirror = see MAKE.mirror.
function Boards.new(parent: any, o: any): any
	local gui = make("ScreenGui", parent, { Name = "Boards", ResetOnSpawn = false, ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 6 })
	local self = setmetatable({ gui = gui, act = o.press, sound = o.sound, mirror = o.mirror, views = {}, open = {}, busy = false, pad = false, tasks = {}, w = 0, h = 0, s = 1 }, Boards) :: any
	-- Whoever has asked Roblox for bigger letters gets them everywhere, and only a label that hangs somewhere knows how much bigger: this one hangs outside the picture.
	self.probe = make("TextLabel", gui, { Name = "Probe", BackgroundTransparency = 1, BorderSizePixel = 0, Font = PLAIN, Text = "London", TextSize = 50, Position = UDim2.fromOffset(-900, -900), Size = UDim2.fromOffset(800, 200) })
	self.sheet = self:_sheet()
	-- Beside one's own health: what one has on oneself, whether it is safe here, and what one is in the middle of.
	self.purse = frame(gui, hex("#15171f"), 3)
	self.coin = Picture.new(self, self.purse)
	self.ps, self.change = label(self.purse, TITLE, SIGN), label(self.purse, BOLD, SIGN)
	self.zone = frame(gui, SIGN, 3)
	self.here = label(self.zone, BOLD, SIGN, false, "Center")
	-- The bout, beside the bar of whoever one fights, and the one line at the top.
	self.bout = frame(gui, hex("#15171d"), 4)
	make("UIStroke", self.bout, { Color = GOLD, Thickness = 1.5 })
	self.who, self.clock = label(self.bout, TITLE, SIGN, false, "Center"), label(self.bout, BOLD, GOLD, false, "Center")
	self.top = frame(gui, INK, 5)
	self.topLine = make("UIStroke", frame(self.top), { Color = SIGN, Thickness = 1.5, Transparency = 0.35 })
	self.topText, self.topNote = label(self.top, BOLD, SIGN, true, "Center"), label(self.top, PLAIN, SIGN, true, "Center")
	for _, f in { self.purse, self.zone, self.bout, self.top } do
		f.Visible = false
	end
	self.wires = {
		UserInputService.InputBegan:Connect(function(input: InputObject, taken: boolean)
			local pad = string.sub(input.UserInputType.Name, 1, 7) == "Gamepad"
			self.pad = pad
			if pad or not taken and input.UserInputType == Enum.UserInputType.Keyboard then
				self:key(input.KeyCode.Name)
			end
		end),
	}
	return self
end

function Boards:destroy()
	for _, w in self.wires do
		w:Disconnect()
	end
	for _, view in self.views do
		view:destroy()
	end
	self.gui:Destroy()
end

--- The sheet of small pictures, if the place has one and Roblox lets us make it: { image, size, cells = { ["sign/purse"] = { x, y, white? } } }.
function Boards:_sheet(): any
	local art = script.Parent:FindFirstChild("boardart")
	return if art then require(art).sheet() else nil
end

--- How big the window is, and how big that makes everything.
function Boards:_window()
	local whole = self.gui.AbsoluteSize
	local w, h = whole.X, whole.Y
	touch = self.touch or UserInputService.TouchEnabled and not UserInputService.MouseEnabled
	u = if touch then math.clamp(math.min(w, h) / 420, 0.86, 1.4) else math.clamp(math.min(w / 1366, h / 768), 0.78, 2)
	self.w, self.h = w, h
	self.s = math.clamp(math.min(w / 1280, h / 720), 0.62, 1.8) -- how big screen.luau draws the bars of health
	self.plain = self.plain or TextService:GetTextSize("London", 50, PLAIN, Vector2.new(WIDE, WIDE)).X
	local drawn = self.probe.TextBounds.X
	grown = if drawn > 0 then math.clamp(drawn / self.plain, 1, 2) else 1
end

--- How wide a board at this side is, and how high it may become.
function Boards:room(where: string): (number, number)
	local w, h = self.w, self.h
	local gap = if touch then 6 else 14
	if where == "side" then
		return math.min(math.max(328 * u, 330) * math.min(1.25, grown), w * (if touch then 0.52 else 0.47)), h - 2 * gap
	elseif where == "low" then
		return math.min(528 * u, w * 0.94, if touch then w - 2 * 150 else w), (h - 84 * self.s) * 0.75
	end
	return math.min(448 * u, w * 0.94), h * 0.92
end

function Boards:spot(where: string, wide: number, high: number): (number, number, number, number)
	local w, h = self.w, self.h
	local gap = if touch then 6 else 14
	if where == "side" then
		return w - wide - gap, gap, wide, high
	elseif where == "low" then
		return (w - wide) / 2, h - 80 * self.s - high, wide, high -- over one's own health, in the place of what the fight would say there
	end
	return (w - wide) / 2, (h - high) / 2, wide, high
end

--- What stands on the key of a button, "" for thumbs. With a gamepad yes is up and no is down.
local PADS = { Y = "\u{2191}", N = "\u{2193}" } :: any
function Boards:cap(key: string): string
	return if touch then "" elseif self.pad then PADS[key] or "" else key
end

function Boards:draw(see: any)
	self.see = see
	self:show(Data.boardsOf(see), Data.linesOf(see))
end

--- list: the boards, lines: what else stands on the screen, both as shared/boards.js gives them.
function Boards:show(list: any, lines: any)
	self:_window()
	local side, seen = false, {}
	self.busy, self.open = false, list
	for _, b in JS.each(list) do
		self.busy = self.busy or b.where ~= "low"
		side = side or b.where == "side"
		seen[b.key] = true
	end
	for key, view in self.views do
		if not seen[key] then
			self.views[key] = nil
			view:destroy()
		end
	end
	local top, purse, zone, bout, tasks = nil, nil, nil, nil, {}
	self.coat = nil
	for _, l in JS.each(lines) do
		if l.where == "top" then
			top = l
		elseif l.where == "bout" then
			bout = l
		elseif l.where == "task" then
			table.insert(tasks, l)
		elseif l.key == "purse" then
			purse = l
		elseif l.key == "zone" then
			zone = l
		elseif l.key == "coat" then
			self.coat = l -- what one has in one's coat stands with one's own health: that is not ours
		end
	end
	for _, b in JS.each(list) do
		local view = self.views[b.key]
		if view == nil then
			view = Board.new(self, b)
			self.views[b.key] = view
		end
		view:set(b, if b.where == "side" then top else nil)
	end
	self:_own(purse, zone, tasks)
	self:_bout(if side then nil else bout) -- a board at the side would lie over it
	self:_top(if side then nil else top)
	self:_choose()
end

--- Left of one's own health and upwards; for thumbs at the left edge, below what Roblox has there, and downwards.
function Boards:_own(purse: any, zone: any, tasks: any)
	local y = if touch then 62 else self.h - 18 * self.s
	local edge = if touch then 12 else self.w / 2 - 180 * self.s - 14 * u
	local high = 26 * u
	set(self.purse, "Visible", purse ~= nil)
	set(self.zone, "Visible", zone ~= nil)
	local at = 8 * u
	if purse then
		if self.coin:set({ kind = "sign", id = "purse" }, "", GOLD) then
			self.coin:place(5 * u, (high - 18 * u) / 2, 18 * u)
			at = 27 * u
		end
		local w = fit(self.ps, purse.text, px(16))
		put(self.ps, at, 0, w, high)
		at += w + 6 * u
		w = fit(self.change, purse.note, px(14))
		set(self.change, "TextColor3", TONE[purse.tone] or SIGN)
		put(self.change, at, 0, w, high)
		at += if w > 0 then w + 8 * u else 2 * u
	end
	local zoneW = 0
	if zone then
		zoneW = fit(self.here, zone.text, px(13)) + 16 * u
		set(self.zone, "BackgroundColor3", PAINT[zone.tone] or PLATE)
		set(self.here, "TextColor3", if zone.tone == "gold" then INK else SIGN)
		put(self.here, 0, 0, zoneW, high)
	end
	local wide = (if purse then at else 0) + (if zone then zoneW + 5 * u else 0)
	local left = if touch then edge else math.max(12, edge - wide)
	self.right = left + wide
	if not touch then
		y -= high
	end
	put(self.purse, left, y, at, high)
	put(self.zone, left + (if purse then at + 5 * u else 0), y, zoneW, high)
	y = if touch then 94 + 76 * u else y - 5 * u -- on a phone one's own plate (Hud:layout) lies between the purse and what one is in the middle of
	for k = 1, math.max(#tasks, #self.tasks) do
		local t, l = self.tasks[k], tasks[k]
		if l == nil then
			set(t.node, "Visible", false)
			continue
		end
		if t == nil then
			local node = frame(self.gui, hex("#15171f"), 3)
			t = { node = node, mark = frame(node, SIGN), text = label(node, BOLD, SIGN, true), note = label(node, PLAIN, FAINT, true), level = meter(node) }
			self.tasks[k] = t
		end
		set(t.node, "Visible", true)
		local most = math.min(300 * u, if touch then self.w * 0.34 else edge - 12)
		local tw, th = fit(t.text, l.text, px(14), most - 22 * u)
		local nw, nh = fit(t.note, l.note, px(12), most - 22 * u)
		local w = math.max(150 * u, tw + 22 * u, nw + 22 * u)
		local h = th + nh + 10 * u + (if l.value >= 0 then 8 * u else 0)
		if not touch then
			y -= h
		end
		put(t.node, if touch then edge else math.max(12, edge - w), y, w, h)
		put(t.mark, 0, 0, 4 * u, h)
		set(t.mark, "BackgroundColor3", TONE[l.tone] or SIGN)
		put(t.text, 12 * u, 5 * u, w - 20 * u, th)
		put(t.note, 12 * u, 5 * u + th, w - 20 * u, nh)
		t.level(l.value, l.tone, 12 * u, h - 9 * u, w - 22 * u, 5 * u)
		y = if touch then y + h + 5 * u else y - 5 * u
	end
end

function Boards:_bout(l: any)
	set(self.bout, "Visible", l ~= nil)
	if l then
		local w, h = fit(self.who, l.text, px(16))
		local nw, nh = fit(self.clock, l.note, px(14))
		local wide, high = math.max(w, nw) + 22 * u, h + nh + 9 * u
		self.low = 14 * self.s + high
		put(self.bout, math.min(self.w / 2 + 165 * self.s + 12 * u, self.w - wide - 10 * u), 14 * self.s, wide, high)
		put(self.who, 0, 4 * u, wide, h)
		put(self.clock, 0, 4 * u + h, wide, nh)
	end
end

function Boards:_top(l: any)
	set(self.top, "Visible", l ~= nil)
	if l == nil then
		return
	end
	-- Under the plate of whoever one fights it hangs as low as the purse and one's own plate on a phone (hud.luau, layout): there it has the room between them.
	local beside = if not touch then 60 elseif self.bout.Visible or self.coat == nil then math.max(self.right, 12 + 360 * u) + 10 else 130
	local most = math.max(200, math.min(700 * u, self.w - 2 * beside) - 34 * u)
	local w, h = fit(self.topText, l.text, px(18), most)
	local nw, nh = fit(self.topNote, l.note, px(14), most)
	local wide, high = math.max(w, nw) + 34 * u, h + nh + 14 * u
	local ink = if l.tone == "gold" then INK else SIGN
	set(self.top, "BackgroundColor3", PAINT[l.tone] or hex("#1b1a24"))
	set(self.topText, "TextColor3", ink)
	set(self.topNote, "TextColor3", ink)
	set(self.topLine, "Color", ink)
	-- With a weapon out the bar of whoever one fights hangs up there, at the Cage a sign who fights whom.
	local y = if self.coat then (if touch then 10 else 16 * u) else 76 * self.s
	put(self.top, (self.w - wide) / 2, if self.bout.Visible then math.max(y, self.low + 8 * u) else y, wide, high)
	put(self.topLine.Parent, 3, 3, wide - 6, high - 6)
	put(self.topText, 0, 7 * u, wide, h)
	put(self.topNote, 0, 7 * u + h, wide, nh)
end

-- ---------------------------------------------------------------- what is pressed

function Boards:press(b: any)
	if b == nil or b.why ~= "" or b.act == nil then
		return
	end
	if self.sound then
		self.sound(if b.act.say then "tap" elseif b.act.close then "leave" else "toggle")
	end
	self.act(b.act)
	if self.see then
		self:draw(self.see) -- whoever presses something sees at once that it has been heard
	end
end

local FIGURES = { One = "1", Two = "2", Three = "3", Four = "4", Five = "5", Six = "6", Seven = "7", Eight = "8", Nine = "9", Zero = "0" } :: any
local ANSWERS = { DPadUp = 0, DPadDown = 1 } :: any -- a gamepad says yes and no to a strip at the bottom without letting go of the sticks

--- A key or a button of a gamepad: whatever is printed on a button, figures for the tabs, Backspace or B closes. Never what one walks with. Was it for us?
--- (Escape belongs to Roblox. Arrows and Enter choose by themselves as soon as Roblox walks through buttons with them.)
function Boards:key(code: string): boolean
	local key = FIGURES[string.gsub(code, "^Keypad", "")] or code
	local board = nil
	for _, b in JS.each(self.open) do
		if b.where ~= "low" then
			board = b
		elseif ANSWERS[code] and JS.len(b.foot) > ANSWERS[code] then
			self:press(b.foot[ANSWERS[code]])
			return true
		end
		local lists = { b.foot }
		for _, i in JS.each(b.items) do
			table.insert(lists, i.buttons)
		end
		for _, list in lists do
			for _, o in JS.each(list) do
				if o.key ~= "" and o.key == key then
					self:press(o)
					return true
				end
			end
		end
	end
	if board == nil then
		return false
	end
	local tabs = JS.len(board.tabs)
	if code == "Backspace" or code == "ButtonB" then
		self:press({ act = { close = true }, why = "" })
		return true
	elseif (code == "Return" or code == "KeypadEnter") and board.where == "middle" then
		self:press(board.foot[0]) -- a paper in the middle has one button, and Enter means that one
		return true
	elseif (code == "ButtonL1" or code == "ButtonR1") and tabs > 0 then
		local now = 0
		for k, t in JS.each(board.tabs) do
			now = if t.on then k else now
		end
		self:press(board.tabs[(now + (if code == "ButtonR1" then 1 else -1)) % tabs])
		return true
	end
	local n = tonumber(key)
	if n and n >= 1 and n <= tabs then
		self:press(board.tabs[n - 1])
		return true
	end
	return false
end

--- With a gamepad Roblox walks from button to button by itself, but somebody has to choose the first one, and to let go of it in the end.
function Boards:_choose()
	local now = GuiService.SelectedObject
	local here = now ~= nil and now:IsDescendantOf(self.gui)
	if not (self.pad and self.busy) then
		if now ~= nil and (here or now.Parent == nil) then
			GuiService.SelectedObject = nil -- it has gone with its board, or a mouse has taken over
		end
		return
	end
	if here and now.Visible then
		self:_follow(now)
		return
	end
	for _, view in self.views do
		if view.b.where == "low" then
			continue
		end
		for _, o in view.node:GetDescendants() do
			if o:IsA("GuiButton") and o.Visible and o.Name ~= "Shut" and not o:IsDescendantOf(view.bar) then
				GuiService.SelectedObject = o
				return
			end
		end
		GuiService.SelectedObject = view.shut
	end
end

--- The list goes along with whatever is chosen.
function Boards:_follow(o: any)
	for _, view in self.views do
		if o:IsDescendantOf(view.list) then
			local list = view.list
			local y, high = o.AbsolutePosition.Y - list.AbsolutePosition.Y, o.AbsoluteSize.Y
			local move = if y < 0 then y - 8 elseif y + high > view.window then y + high - view.window + 8 else 0
			if move ~= 0 then
				list.CanvasPosition = Vector2.new(0, math.clamp(list.CanvasPosition.Y + move, 0, math.max(0, view.body - view.window)))
			end
		end
	end
end

return Boards
