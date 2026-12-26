--!nonstrict
-- What hud.luau and signs.luau are made of: frames and words that are only written to when something about them has changed, and only laid on whole pixels. Writing
-- to one makes Roblox lay out and draw its whole ScreenGui anew, so what stands still must cost nothing.
local TextService = game:GetService("TextService")

local Parts = require(script.Parent.parts)

local Paper = {}

local hex = Parts.color
Paper.TITLE, Paper.BOLD, Paper.PLAIN = Enum.Font.BuilderSansExtraBold, Enum.Font.BuilderSansBold, Enum.Font.BuilderSansMedium -- as on the boards
Paper.INK, Paper.WHITE, Paper.FAINT, Paper.GOLD = hex("#15131d"), hex("#f4f1e8"), hex("#b0aeab"), hex("#ffc928")
Paper.writes = 0 -- so many properties have been written since the game began: for test/street.test.js

local written = setmetatable({}, { __mode = "k" }) :: any
local placed = setmetatable({}, { __mode = "k" }) :: any

function Paper.set(o: any, k: string, v: any)
	local was = written[o]
	if was == nil then
		was = {}
		written[o] = was
	end
	if was[k] ~= v then
		was[k] = v
		o[k] = v
		Paper.writes += 1
	end
end

--- Only where it is.
function Paper.at(o: any, x: number, y: number)
	x, y = math.round(x), math.round(y)
	local p = placed[o]
	if p == nil then
		p = {}
		placed[o] = p
	end
	if p[1] ~= x or p[2] ~= y then
		p[1], p[2] = x, y
		o.Position = UDim2.fromOffset(x, y)
		Paper.writes += 1
	end
end

function Paper.put(o: any, x: number, y: number, w: number, h: number)
	Paper.at(o, x, y)
	w, h = math.round(w), math.round(h)
	local p = placed[o]
	if p[3] ~= w or p[4] ~= h then
		p[3], p[4] = w, h
		o.Size = UDim2.fromOffset(w, h)
		Paper.writes += 1
	end
end

--- How full a bar is, 0 to 1 of what it lies in.
function Paper.fill(o: any, share: number)
	local p = placed[o]
	if p == nil then
		p = {}
		placed[o] = p
	end
	if p[5] ~= share then
		p[5] = share
		o.Size = UDim2.fromScale(share, 1)
		Paper.writes += 1
	end
end

function Paper.make(class: string, parent: any, props: { [string]: any }): any
	local o: any = Instance.new(class)
	for k, v in props do
		o[k] = v
	end
	o.Parent = parent
	return o
end

--- clear: how much one sees through it, 1 = altogether. round: pixels, or half of it for something round.
function Paper.frame(parent: any, color: Color3, clear: number?, round: number?): any
	local f = Paper.make("Frame", parent, { BackgroundColor3 = color, BackgroundTransparency = clear or 0, BorderSizePixel = 0 })
	if round then
		Paper.make("UICorner", f, { CornerRadius = if round < 1 then UDim.new(round, 0) else UDim.new(0, round) })
	end
	return f
end

--- across: "Left", "Right" or nothing for the middle. halo: a dark line round every letter, for words that stand on nothing.
function Paper.label(parent: any, font: Enum.Font, color: Color3, across: string?, halo: boolean?): any
	return Paper.make("TextLabel", parent, {
		BackgroundTransparency = 1, BorderSizePixel = 0, Font = font, TextColor3 = color, Text = "", TextSize = 14, TextXAlignment = (Enum.TextXAlignment :: any)[across or "Center"],
		TextYAlignment = Enum.TextYAlignment.Center, TextStrokeColor3 = Paper.INK, TextStrokeTransparency = if halo then 0.35 else 1,
	})
end

--- Letters of about this many pixels: whole numbers, and never too small to read.
function Paper.px(n: number): number
	return math.max(12, math.round(n))
end

local known, count = {} :: { [string]: Vector2 }, 0

--- How wide and how high these words are in one line. Asked of Roblox once.
function Paper.wide(text: string, size: number, font: Enum.Font): (number, number)
	local key = `{size}{font.Name}{text}`
	local v = known[key]
	if v == nil then
		if count > 600 then
			known, count = {}, 0
		end
		v = TextService:GetTextSize(text, size, font, Vector2.new(4000, 200))
		known[key] = v
		count += 1
	end
	return v.X, v.Y
end

return Paper
