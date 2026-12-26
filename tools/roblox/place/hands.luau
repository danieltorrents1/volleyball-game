--!nonstrict
-- Mouse, keys and fingers, boiled down to the same few wishes as on the page (client/input/controls.js): where to walk, which buttons
-- are down, which way to guard, and the strokes over the fight. What a stroke means is worked out by the translated modules.
--
-- With a mouse the fight has it to itself: it cannot leave the window, and screen.luau draws the pointer. All places are pixels of
-- the whole screen from its top left corner. (Camera.ViewportSize leaves out what lies beside a phone's notch, though the picture goes there.)
local UserInputService = game:GetService("UserInputService")

local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Strokes = require(Shared.strokes).Strokes
local JS = require(Shared.runtime)

local Hands = {}
Hands.__index = Hands

local BTN = Constants.BTN
local BIT = { dodge = BTN.LEAP, grab = BTN.GRAB, block = BTN.BLOCK, hype = BTN.HYPE, flop = BTN.FLOP }
--- The same keys as in client/ui/keys.js, except that Tab stays with Roblox (its list of players): X is the enemy before.
local KEYS = {
	W = "up", Up = "up", S = "down", Down = "down", A = "left", Left = "left", D = "right", Right = "right",
	MouseButton1 = "strike", MouseButton2 = "block", LeftShift = "block", Space = "dodge", E = "grab", F = "grab",
	C = "hype", MouseButton3 = "hype", Q = "next", X = "prev", R = "flop",
}
local STICK = { reach = 54, dead = 0.16, full = 0.86 } -- pixels, and parts of that
local GUARD_DRAG = 15 -- pixels from where Block was pressed before it means a side
local LEASH = 44 -- pixels a mouse may drag its guard away: then the centre follows
local HEAD_REST = 240 -- ms after which a head that was moved counts as in the middle again
local WHEEL = 160 -- ms: one turn of the wheel is one notch

local function now(): number
	return os.clock() * 1000
end

function Hands.new()
	local self = setmetatable({
		on = false,
		brave = false, -- is the Hype button there? Only when it is full
		boxing = false, -- bare hands: Block and a direction moves the head
		touch = UserInputService.TouchEnabled and not UserInputService.MouseEnabled,
		w = 1280, h = 720,
		corner = Vector2.zero, -- where the whole screen begins in the places the engine gives: AbsolutePosition of a gui that fills it
		fingers = {} :: { [any]: any }, -- finger or "strike" / "block" -> what it is doing
		held = {} :: { [string]: string }, -- key or mouse button that is down -> what it does
		x = 640, y = 360, -- the pointer
		beat = 16, polled = 0, taps = 0, next = 0, wheeled = 0,
		done = {} :: { any },
		buttons = {} :: { [string]: { x: number, y: number, r: number } },
		stick = { x = 0, y = 0, r = STICK.reach },
	}, Hands)
	UserInputService.InputBegan:Connect(function(input: InputObject, taken: boolean)
		self:_began(input, taken)
	end)
	UserInputService.InputChanged:Connect(function(input: InputObject)
		self:_changed(input)
	end)
	UserInputService.InputEnded:Connect(function(input: InputObject)
		self:_ended(input)
	end)
	UserInputService.WindowFocusReleased:Connect(function()
		self:reset()
	end)
	self:layout(1280, 720, Vector2.zero)
	return self
end

--- Where the buttons for thumbs are, for a window of this size.
function Hands:layout(w: number, h: number, corner: Vector2)
	self.corner = corner
	if w == self.w and h == self.h and self.buttons.block then
		return
	end
	-- The pointer keeps its place when the window changes: in the middle at first.
	self.x, self.y = self.x / self.w * w, self.y / self.h * h
	self.w, self.h = w, h
	local u = math.clamp(math.min(w, h) / 390, 0.86, 1.3)
	local function at(dx, dy, r)
		return { x = w - 24 - dx * u, y = h - 12 - dy * u, r = r * u }
	end
	self.buttons = { block = at(66, 66, 45), dodge = at(160, 50, 35), grab = at(56, 165, 31), hype = at(148, 134, 28) }
	self.stick = { x = 24 + 108 * u, y = h - 12 - 96 * u, r = STICK.reach * u }
end

function Hands:active(on: boolean)
	-- Said again every frame, because a menu of Roblox or a lost window can have changed it.
	local want = if on and not self.touch then Enum.MouseBehavior.LockCenter else Enum.MouseBehavior.Default
	if UserInputService.MouseBehavior ~= want then
		UserInputService.MouseBehavior = want
	end
	local icon = not (on and not self.touch)
	if UserInputService.MouseIconEnabled ~= icon then
		UserInputService.MouseIconEnabled = icon
	end
	if self.on ~= on then
		self.on = on
		self:reset()
	end
end

function Hands:reset()
	table.clear(self.fingers)
	table.clear(self.held)
	table.clear(self.done)
	self.taps, self.next = 0, 0
end

-- ---------------------------------------------------------------- what the engine tells us

local function nameOf(input: InputObject): string?
	local kind = input.UserInputType
	if kind == Enum.UserInputType.Keyboard then
		return input.KeyCode.Name
	elseif kind == Enum.UserInputType.MouseButton1 or kind == Enum.UserInputType.MouseButton2 or kind == Enum.UserInputType.MouseButton3 then
		return kind.Name
	end
	return nil
end

--- A place as the engine gives it, below its own top bar and beside the notch, as a place on the whole screen.
function Hands:_whole(input: InputObject): (number, number)
	return input.Position.X - self.corner.X, input.Position.Y - self.corner.Y
end

function Hands:_began(input: InputObject, taken: boolean)
	if not self.on then
		return
	end
	if input.UserInputType == Enum.UserInputType.Touch then
		if not taken then
			self.touch = true
			self:_finger(input)
		end
		return
	end
	local name = nameOf(input)
	-- Whoever is writing to somebody, or presses a button of the screen, does not mean the fight.
	if name == nil or taken or UserInputService:GetFocusedTextBox() ~= nil then
		return
	end
	self.touch = false
	self:_code(name, true)
end

function Hands:_changed(input: InputObject)
	local kind = input.UserInputType
	if kind == Enum.UserInputType.MouseMovement then
		if UserInputService.MouseBehavior == Enum.MouseBehavior.LockCenter then
			self.x = math.clamp(self.x + input.Delta.X, 0, self.w)
			self.y = math.clamp(self.y + input.Delta.Y, 0, self.h)
		else
			self.x, self.y = self:_whole(input)
		end
		for _, f in self.fingers do
			if f.key then
				self:_to(f, self.x, self.y)
			end
		end
	elseif kind == Enum.UserInputType.MouseWheel then
		local t = now()
		if self.on and input.Position.Z ~= 0 and t - self.wheeled > WHEEL then
			self.wheeled = t
			self.next = if input.Position.Z < 0 then 1 else -1
		end
	elseif kind == Enum.UserInputType.Touch then
		local f = self.fingers[input]
		if f then
			self:_to(f, self:_whole(input))
		end
	end
end

function Hands:_ended(input: InputObject)
	if input.UserInputType == Enum.UserInputType.Touch then
		self:_release(input)
		return
	end
	local name = nameOf(input)
	if name then
		self:_code(name, false) -- always: a key must never hang
	end
end

--- A new finger: what it is for depends on where it comes down.
function Hands:_finger(input: InputObject)
	local x, y = self:_whole(input)
	local role: string? = nil
	for name, b in self.buttons do
		if (name ~= "hype" or self.brave) and math.sqrt((x - b.x) ^ 2 + (y - b.y) ^ 2) < b.r + 7 then
			role = name
		end
	end
	if role == nil then
		local walking = false
		for _, f in self.fingers do
			walking = walking or f.role == "move"
		end
		role = if x < self.w * 0.4 and not walking then "move" else "fight"
	end
	self:_press(input, role :: string, x, y)
end

function Hands:_press(id: any, role: string, x: number, y: number)
	local t = now()
	local f = { role = role, x = x, y = y, x0 = x, y0 = y, t = t, strokes = nil :: any, key = false }
	self.fingers[id] = f
	if BIT[role] then
		self.taps = bit32.bor(self.taps, BIT[role])
	end
	if role == "fight" then
		f.strokes = Strokes.new({ scale = if self.touch then 1 else 0.8, beat = self.beat })
		f.strokes:start(x, y, t)
		self.taps = bit32.bor(self.taps, BTN.HOLD)
	end
end

function Hands:_to(f: any, x: number, y: number)
	if f.x == x and f.y == y then
		return
	end
	local t = now()
	f.x, f.y, f.t = x, y, t
	if f.strokes then
		f.strokes:move(x, y, t)
	end
	-- The stick follows a thumb that wanders off, and the guard a mouse.
	if f.role ~= "move" and not (f.role == "block" and not self.touch) then
		return
	end
	local dx, dy = x - f.x0, y - f.y0
	local l = math.sqrt(dx * dx + dy * dy)
	local most = if f.role == "move" then self.stick.r * 1.25 else LEASH
	if l > most then
		f.x0 += dx * (l - most) / l
		f.y0 += dy * (l - most) / l
	end
end

function Hands:_release(id: any)
	local f = self.fingers[id]
	if f == nil then
		return
	end
	self.fingers[id] = nil
	if f.strokes then
		f.strokes:end_(f.x, f.y, now())
		self:_fetch(f)
	end
end

function Hands:_fetch(f: any)
	for _, stroke in JS.each(f.strokes:take()) do
		table.insert(self.done, stroke)
	end
end

--- A key or button goes down or up.
function Hands:_code(name: string, down: boolean)
	if not down then
		local what = self.held[name]
		self.held[name] = nil
		if what == "strike" or what == "block" then
			for _, other in self.held do
				if other == what then
					return
				end
			end
			self:_release(what)
		end
		return
	end
	local what = KEYS[name]
	if what == nil or self.held[name] then
		return
	end
	self.held[name] = what
	if what == "next" then
		self.next = 1
	elseif what == "prev" then
		self.next = -1
	elseif what == "strike" or what == "block" then
		if self.fingers[what] == nil then
			self:_press(what, if what == "strike" then "fight" else "block", self.x, self.y)
			self.fingers[what].key = true
		end
	elseif BIT[what] then
		self.taps = bit32.bor(self.taps, BIT[what])
	end
end

-- ---------------------------------------------------------------- once a frame

--- What the player wants now, in the form that pilot, lock and marks of the page know. Lists in it start at 0.
function Hands:poll()
	local t = now()
	self.beat += (math.clamp(t - self.polled, 4, 200) - self.beat) * 0.1
	self.polled = t
	local wish = { move = JS.list(0, 0), buttons = self.taps, guard = nil :: number?, at = nil :: any, strokes = {} :: any, next = self.next }
	self.taps, self.next = 0, 0
	if not self.on then
		wish.buttons, wish.next = 0, 0
		return wish
	end
	for _, f in self.fingers do
		if BIT[f.role] then
			wish.buttons = bit32.bor(wish.buttons, BIT[f.role])
		end
		if f.role == "move" then
			wish.move = self:_lean(f)
		elseif f.role == "block" then
			if self.boxing and t - f.t > HEAD_REST then
				f.x0, f.y0 = f.x, f.y
			end
			if math.sqrt((f.x - f.x0) ^ 2 + (f.y - f.y0) ^ 2) > GUARD_DRAG then
				wish.guard = math.atan2(f.y0 - f.y, f.x - f.x0)
			end
		end
		if f.strokes then
			f.strokes:tick(t)
			self:_fetch(f)
			wish.buttons = if f.strokes.holding then bit32.bor(wish.buttons, BTN.HOLD) else bit32.band(wish.buttons, bit32.bnot(BTN.HOLD))
			wish.at = JS.list(f.x, f.y)
		end
	end
	for _, stroke in self.done do
		JS.push(wish.strokes, stroke)
	end
	table.clear(self.done)
	if wish.strokes[0] ~= nil then
		wish.buttons = bit32.band(wish.buttons, bit32.bnot(BTN.HOLD))
	end
	if wish.at == nil and not self.touch then
		wish.at = JS.list(self.x, self.y)
	end
	local x, y = 0, 0
	for _, what in self.held do
		if BIT[what] then
			wish.buttons = bit32.bor(wish.buttons, BIT[what])
		end
		x += if what == "right" then 1 elseif what == "left" then -1 else 0
		y += if what == "up" then 1 elseif what == "down" then -1 else 0
	end
	x, y = math.sign(x), math.sign(y)
	if x ~= 0 or y ~= 0 then
		local l = math.sqrt(x * x + y * y)
		wish.move = JS.list(x / l, y / l)
	end
	return wish
end

function Hands:_lean(f: any)
	local dx, dy = (f.x - f.x0) / self.stick.r, (f.y0 - f.y) / self.stick.r
	local l = math.sqrt(dx * dx + dy * dy)
	if l < STICK.dead then
		return JS.list(0, 0)
	end
	local k = math.clamp((l - STICK.dead) / (STICK.full - STICK.dead), 0, 1) / l
	return JS.list(dx * k, dy * k)
end

return Hands
