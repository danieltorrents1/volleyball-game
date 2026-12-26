--!nonstrict
-- Mouse, keys, thumbs and gamepad out in the streets, boiled down to the same few wishes as on the page (client/input/controls.js): where to walk, where to look,
-- which buttons are down, which way to guard, the strokes over a fight, and what one asks for: phone, talk, or to shut an open board.
--
-- On a walk the mouse turns the head. In a fight it moves the pointer (hud.luau draws it), and a board gets it for itself: see set() and lend(). All places are
-- pixels of the whole screen from its top left corner. hands.luau is the same for the fight without a town; what a stroke means both ask strokes.js.
local UserInputService = game:GetService("UserInputService")

local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Strokes = require(Shared.strokes).Strokes
local JS = require(Shared.runtime)

local Controls = {}
Controls.__index = Controls

local BTN = Constants.BTN
local BIT = { dodge = BTN.LEAP, grab = BTN.GRAB, block = BTN.BLOCK, hype = BTN.HYPE, flop = BTN.FLOP, draw = BTN.DRAW }
local ASKS = { phone = true, talk = true } -- what is not for the fight but for the boards
--- The keys of client/ui/keys.js.
local KEYS = {
	W = "up", Up = "up", S = "down", Down = "down", A = "left", Left = "left", D = "right", Right = "right",
	MouseButton1 = "strike", MouseButton2 = "block", LeftShift = "block", Space = "dodge", E = "grab", F = "grab",
	C = "hype", MouseButton3 = "hype", Q = "next", Tab = "prev", R = "flop", X = "draw", M = "phone", T = "talk",
}
--- These come before the others as long as one walks about.
local WALKING = { LeftShift = "stroll", Left = "turnL", Right = "turnR" }
--- What stands on them, for hints and boards.
local CAPS = {
	mouse = { grab = "E", strike = "Left button", hype = "C", draw = "X", phone = "M", talk = "T" },
	pad = { grab = "X", strike = "RT", hype = "B", draw = "Y", phone = "View", talk = "D-pad up" },
	touch = { grab = "USE", strike = "Tap", hype = "HYPE", draw = "DRAW", phone = "PHONE", talk = "SAY" },
}
--- What one moves with, in the words of the first signs: see `keys` in shared/boards.js.
local MOVES = {
	mouse = { walk = "W A S D", look = "the mouse", use = "E", phone = "M" },
	pad = { walk = "the left stick", look = "the right stick", use = "X", phone = "View" },
	touch = { walk = "your left thumb", look = "your right thumb", use = "USE", phone = "PHONE" },
}
local STICK = { reach = 54, dead = 0.16, full = 0.86 } -- pixels, and parts of that
local GUARD_DRAG = 15 -- pixels from where Block was pressed before it means a side
local LEASH = 44 -- pixels a mouse may drag its guard away: then the centre follows
local HEAD_REST = 240 -- ms after which a head that was moved counts as in the middle again
local WHEEL = 160 -- ms: one turn of the wheel is one notch
local STROLL = 0.5 -- how far the stick goes with Shift held down
--- Looking round, in radians: for a pixel of the mouse, for a finger that goes once down the screen, and per second for a stick or a key held down. tap: ms and
--- pixels within which a finger only meant to point at somebody.
local LOOK = { mouse = 0.0022, finger = 3.2, stick = 3.4, key = 2.3, ms = 260, px = 12 }
--- Flicks of a gamepad's right stick, as lines on the enemy (see aim.js), by eighths of a turn from "right" upwards.
local FLICKS = {
	{ -0.5, 0.3, 0.5, 0.3 }, { -0.5, 0.56, 0.5, 0.56 }, { 0, -0.4, 0, 0.6 }, { 0.5, 0.56, -0.5, 0.56 },
	{ 0.5, 0.3, -0.5, 0.3 }, { 0.5, -0.35, -0.5, -0.35 }, { 0, 0.95, 0, 0 }, { -0.5, -0.35, 0.5, -0.35 },
}
local PADS = { [Enum.UserInputType.Gamepad1] = true, [Enum.UserInputType.Gamepad2] = true, [Enum.UserInputType.Gamepad3] = true, [Enum.UserInputType.Gamepad4] = true }

local function now(): number
	return os.clock() * 1000
end

function Controls.new()
	local self = setmetatable({
		on = false,
		brave = false, -- is the Hype button there? Only when it is full
		boxing = false, -- bare hands: Block and a direction moves the head
		walking = true, -- no fight: the mouse turns the camera
		armed = false, -- with the weapon in hand all the same: whoever strikes steers the stroke as ever
		lent = false, -- a board has the mouse
		device = if UserInputService.TouchEnabled and not UserInputService.MouseEnabled then "touch" else "mouse",
		w = 1280, h = 720,
		corner = Vector2.zero, -- where the whole screen begins in the places the engine gives: AbsolutePosition of a gui that fills it
		fingers = {} :: { [any]: any }, -- finger or "strike" / "block" -> what it is doing
		held = {} :: { [string]: string }, -- key or mouse button that is down -> what it does
		x = 640, y = 360, -- the pointer
		beat = 16, polled = 0, taps = 0, next = 0, wheeled = 0,
		left = 0, up = 0, -- how far the player has looked round since the last picture, in radians
		done = {} :: { any }, asks = {} :: { string }, picks = {} :: { any },
		sets = {} :: any, -- the buttons for thumbs: on a walk, in a fight, and in the streets with the weapon out
		stick = { x = 0, y = 0, r = STICK.reach },
		pad = {} :: { [string]: boolean }, tapped = {} :: { [string]: boolean }, -- what is down on a gamepad, and what has gone down since the last frame, held or not
		winding = false, flicked = false, lx = 0, ly = 0, rx = 0, ry = 0,
	}, Controls)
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

--- Where the buttons for thumbs are, for a window of this size. side: pixels to the left and right that belong to a notch.
function Controls:layout(w: number, h: number, corner: Vector2, side: number?)
	local edge = math.max(24, (side or 0) + 4)
	self.corner = corner
	if w == self.w and h == self.h and edge == self.edge then
		return
	end
	self.edge = edge
	-- The pointer keeps its place when the window changes: in the middle at first.
	self.x, self.y = self.x / self.w * w, self.y / self.h * h
	self.w, self.h = w, h
	local u = math.clamp(math.min(w, h) / 390, 0.86, 1.3)
	local function at(dx, dy, r)
		return { x = w - edge - dx * u, y = h - 12 - dy * u, r = r * u }
	end
	self.sets = {
		walk = { grab = at(66, 66, 45), dodge = at(160, 50, 35), draw = at(56, 165, 31), talk = at(134, 134, 25), phone = at(50, 236, 25) },
		armed = { block = at(66, 66, 45), dodge = at(160, 50, 35), grab = at(56, 165, 31), hype = at(148, 134, 28), draw = at(50, 236, 25) }, -- one can also put it away again
	}
	self.stick = { x = edge + 108 * u, y = h - 12 - 96 * u, r = STICK.reach * u }
end

--- The buttons for thumbs that are there now.
function Controls:buttons(): any
	return if self.walking and not self.armed then self.sets.walk else self.sets.armed
end

function Controls:cap(what: string): string
	return CAPS[self.device][what]
end

function Controls.moves(device: string): any
	return MOVES[device]
end

--- What is going on: a walk or a fight, and is the weapon in one's hand? x, y: where the pointer is to be when a fight begins.
function Controls:set(walking: boolean, armed: boolean, x: number, y: number)
	if self.walking and not walking then
		self.x, self.y = x, y
	end
	if walking ~= self.walking then
		self.left, self.up = 0, 0
	end
	self.walking, self.armed = walking, armed
end

--- A board wants the pointer, or has done with it.
function Controls:lend(on: boolean)
	if on == self.lent then
		return
	end
	self.lent = on
	if on then
		self:reset()
	end
end

function Controls:active(on: boolean)
	-- Said again every frame, because a menu of Roblox or a lost window can have changed it.
	local caught = on and not self.lent and self.device ~= "touch"
	local want = if caught then Enum.MouseBehavior.LockCenter else Enum.MouseBehavior.Default
	if UserInputService.MouseBehavior ~= want then
		UserInputService.MouseBehavior = want
	end
	if UserInputService.MouseIconEnabled == caught then
		UserInputService.MouseIconEnabled = not caught
	end
	if self.on ~= on then
		self.on = on
		self:reset()
	end
end

--- The camera has moved the enemy to another place in the picture, so many pixels to the right: the pointer stays on them.
function Controls:carry(x: number)
	if x ~= 0 and self.device == "mouse" and not self.walking then
		self.x = math.clamp(self.x + x, 0, self.w)
	end
end

function Controls:reset()
	table.clear(self.fingers)
	table.clear(self.held)
	table.clear(self.done)
	table.clear(self.asks)
	table.clear(self.picks)
	table.clear(self.pad)
	table.clear(self.tapped)
	self.taps, self.next, self.left, self.up, self.winding = 0, 0, 0, 0, false
	self.lx, self.ly, self.rx, self.ry = 0, 0, 0, 0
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
function Controls:_whole(input: InputObject): (number, number)
	return input.Position.X - self.corner.X, input.Position.Y - self.corner.Y
end

function Controls:_began(input: InputObject, taken: boolean)
	local name = nameOf(input)
	-- What one plays with is known from the first touch, also of the title: it says which key does what.
	self.device = if input.UserInputType == Enum.UserInputType.Touch then "touch" elseif PADS[input.UserInputType] then "pad" elseif name then "mouse" else self.device
	if not self.on then
		return
	end
	if input.UserInputType == Enum.UserInputType.Touch then
		if not taken then
			self:_finger(input)
		end
		return
	elseif PADS[input.UserInputType] then
		if not taken then
			self.pad[input.KeyCode.Name], self.tapped[input.KeyCode.Name] = true, true
		end
		return
	end
	-- Whoever is writing to somebody, or presses a button of the screen, does not mean the streets.
	if name == nil or taken or UserInputService:GetFocusedTextBox() ~= nil then
		return
	end
	if self.lent and string.sub(name, 1, 11) == "MouseButton" then
		if name == "MouseButton1" then
			table.insert(self.asks, "shut") -- a click beside the open board shuts it
		end
		return
	end
	self:_code(name, true)
end

function Controls:_look(x: number, y: number, k: number)
	self.left -= x * k
	self.up -= y * k
end

function Controls:_changed(input: InputObject)
	local kind = input.UserInputType
	if kind == Enum.UserInputType.MouseMovement then
		if UserInputService.MouseBehavior ~= Enum.MouseBehavior.LockCenter then
			self.x, self.y = self:_whole(input)
			return
		end
		-- On a walk the mouse turns the view, unless a stroke is being drawn with it.
		local steers = false
		for _, f in self.fingers do
			steers = steers or (f.key and self.armed)
		end
		if self.walking and not steers then
			self:_look(input.Delta.X, input.Delta.Y, LOOK.mouse)
			self.x, self.y = self.w / 2, self.h / 2
		else
			self.x = math.clamp(self.x + input.Delta.X, 0, self.w)
			self.y = math.clamp(self.y + input.Delta.Y, 0, self.h)
		end
		for _, f in self.fingers do
			if f.key then
				self:_to(f, self.x, self.y)
			end
		end
	elseif kind == Enum.UserInputType.MouseWheel then
		local t = now()
		if self.on and not self.lent and input.Position.Z ~= 0 and t - self.wheeled > WHEEL then
			self.wheeled = t
			self.next = if input.Position.Z < 0 then 1 else -1
		end
	elseif kind == Enum.UserInputType.Touch then
		local f = self.fingers[input]
		if f then
			self:_to(f, self:_whole(input))
		end
	elseif PADS[kind] then
		local x, y = input.Position.X, input.Position.Y
		if x * x + y * y > 0.06 then
			self.device = "pad"
		end
		if input.KeyCode == Enum.KeyCode.Thumbstick1 then
			self.lx, self.ly = x, y
		elseif input.KeyCode == Enum.KeyCode.Thumbstick2 then
			self.rx, self.ry = x, y
		end
	end
end

function Controls:_ended(input: InputObject)
	if input.UserInputType == Enum.UserInputType.Touch then
		self:_release(input)
	elseif PADS[input.UserInputType] then
		self.pad[input.KeyCode.Name] = nil
	else
		local name = nameOf(input)
		if name then
			self:_code(name, false) -- always: a key must never hang
		end
	end
end

--- A new finger: what it is for depends on where it comes down.
function Controls:_finger(input: InputObject)
	local x, y = self:_whole(input)
	local role: string? = nil
	for name, b in if self.lent then {} else self:buttons() do -- beside an open board there is nothing to press: a tap there shuts it
		if (name ~= "hype" or self.brave) and math.sqrt((x - b.x) ^ 2 + (y - b.y) ^ 2) < b.r + 7 then
			role = name
		end
	end
	if role == nil then
		local walks = false
		for _, f in self.fingers do
			walks = walks or f.role == "move"
		end
		role = if self.lent then "look" elseif x < self.w * 0.4 and not walks then "move" elseif self.walking and not self.armed then "look" else "fight"
	end
	if ASKS[role :: string] then
		table.insert(self.asks, role :: string)
	end
	self:_press(input, role :: string, x, y)
end

function Controls:_press(id: any, role: string, x: number, y: number)
	local t = now()
	local f = { role = role, x = x, y = y, x0 = x, y0 = y, t = t, t0 = t, strokes = nil :: any, key = false }
	self.fingers[id] = f
	if BIT[role] then
		self.taps = bit32.bor(self.taps, BIT[role])
	end
	if role == "fight" then
		f.strokes = Strokes.new({ scale = if self.device == "mouse" then 0.8 else 1, beat = self.beat })
		f.strokes:start(x, y, t)
		self.taps = bit32.bor(self.taps, BTN.HOLD)
	end
end

function Controls:_to(f: any, x: number, y: number)
	if f.x == x and f.y == y then
		return
	end
	local t = now()
	if f.role == "look" then
		self:_look(x - f.x, y - f.y, LOOK.finger / self.h)
	end
	f.x, f.y, f.t = x, y, t
	if f.strokes then
		f.strokes:move(x, y, t)
	end
	-- The stick follows a thumb that wanders off, and the guard a mouse.
	if f.role ~= "move" and not (f.role == "block" and self.device == "mouse") then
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

function Controls:_release(id: any)
	local f = self.fingers[id]
	if f == nil then
		return
	end
	self.fingers[id] = nil
	local t = now()
	-- A finger that only touches beside an open board shuts it; otherwise it points at somebody.
	if f.role == "look" and t - f.t0 < LOOK.ms and math.sqrt((f.x - f.x0) ^ 2 + (f.y - f.y0) ^ 2) < LOOK.px then
		if self.lent then
			table.insert(self.asks, "shut")
		else
			table.insert(self.picks, { kind = "tap", a = JS.list(f.x, f.y) })
		end
	end
	if f.strokes then
		f.strokes:end_(f.x, f.y, t)
		self:_fetch(f)
	end
end

function Controls:_fetch(f: any)
	for _, stroke in JS.each(f.strokes:take()) do
		table.insert(self.done, stroke)
	end
end

--- A key or button goes down or up.
function Controls:_code(name: string, down: boolean)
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
	local what = if self.walking and WALKING[name] then WALKING[name] else KEYS[name]
	if what == nil or self.held[name] then
		return
	end
	self.held[name] = what
	if ASKS[what] then
		table.insert(self.asks, what)
	elseif what == "next" then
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

-- ---------------------------------------------------------------- gamepad

--- The left stick walks, the right one looks round or, in a fight, strikes the way it is flicked. The same buttons as on the page.
function Controls:_gamepad(wish: any, dt: number)
	if self.device ~= "pad" then
		return
	end
	local pad, tapped = self.pad, self.tapped
	-- A quick press can be over before the next frame: it counts all the same.
	local function down(name: string): boolean
		return pad[name] == true or tapped[name] == true
	end
	local function also(name: string, bit: number)
		if down(name) then
			wish.buttons = bit32.bor(wish.buttons, bit)
		end
	end
	local function tap()
		JS.push(wish.strokes, { kind = "tap", line = JS.list(0, 0.3, 0, 0) })
	end
	if tapped.ButtonSelect then
		JS.push(wish.asks, "phone")
	end
	if self.lent then -- both sticks and all other buttons choose on the board
		self.winding = false
	else
		local push, flick = math.sqrt(self.lx ^ 2 + self.ly ^ 2), math.sqrt(self.rx ^ 2 + self.ry ^ 2)
		if push > 0.2 then
			local k = 1 / math.max(1, push)
			wish.move = JS.list(self.lx * k, self.ly * k)
		end
		if tapped.DPadUp then
			JS.push(wish.asks, "talk")
		end
		if tapped.ButtonR1 then
			wish.next = 1
		end
		also("ButtonY", BTN.DRAW)
		also("ButtonA", BTN.LEAP)
		also("ButtonX", BTN.GRAB)
		if self.walking and flick > 0.14 then
			-- The further it is pushed the quicker it goes, and more than in proportion: small movements are for aiming.
			self:_look(self.rx * flick * dt, -self.ry * flick * dt * 0.7, LOOK.stick)
		end
		if self.walking and not self.armed then
			if tapped.ButtonR2 then
				tap()
			end
		else
			local guarding = down("ButtonL2") or down("ButtonL1")
			also("ButtonL2", BTN.BLOCK)
			also("ButtonL1", BTN.BLOCK)
			also("ButtonB", BTN.HYPE)
			if not self.walking then
				if guarding and flick > 0.5 then
					wish.guard = math.atan2(self.ry, self.rx)
				end
				if not guarding and flick > 0.75 and not self.flicked then
					self.flicked, self.winding = true, false
					local line = FLICKS[math.round(math.atan2(self.ry, self.rx) / math.pi * 4) % 8 + 1]
					JS.push(wish.strokes, { kind = "slash", line = JS.list(line[1], line[2], line[3], line[4]) })
				elseif flick < 0.4 then
					self.flicked = false
				end
			end
			-- The trigger winds up as long as it is held and strikes when it is let go, unless a flick has already used it.
			self.winding = self.winding or tapped.ButtonR2 == true
			if self.winding and pad.ButtonR2 then
				wish.buttons = bit32.bor(wish.buttons, BTN.HOLD)
			elseif self.winding then
				self.winding = false
				tap()
			end
		end
	end
	table.clear(tapped)
end

-- ---------------------------------------------------------------- once a frame

local function moved(list: { any }): any
	local to = {}
	for _, v in list do
		JS.push(to, v)
	end
	table.clear(list)
	return to
end

--- What the player wants now, in the form that outing, pilot, lock and marks of the page know. Lists in it start at 0.
function Controls:poll()
	local t = now()
	local dt = math.clamp((t - self.polled) / 1000, 0, 0.1)
	self.beat += (math.clamp(t - self.polled, 4, 200) - self.beat) * 0.1
	self.polled = t
	local wish = {
		move = JS.list(0, 0), buttons = self.taps, guard = nil :: number?, at = nil :: any, strokes = {} :: any, next = self.next,
		look = JS.list(0, 0), picks = moved(self.picks), asks = moved(self.asks), drifts = self.device ~= "mouse",
	}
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
	wish.strokes = moved(self.done)
	if wish.strokes[0] ~= nil then
		wish.buttons = bit32.band(wish.buttons, bit32.bnot(BTN.HOLD))
	end
	if wish.at == nil and self.device == "mouse" then
		wish.at = JS.list(self.x, self.y)
	end
	local x, y, turns, pace = 0, 0, 0, 1
	for _, what in self.held do
		if BIT[what] then
			wish.buttons = bit32.bor(wish.buttons, BIT[what])
		end
		x += if what == "right" then 1 elseif what == "left" then -1 else 0
		y += if what == "up" then 1 elseif what == "down" then -1 else 0
		turns += if what == "turnR" then 1 elseif what == "turnL" then -1 else 0
		pace = if what == "stroll" then STROLL else pace
	end
	x, y = math.sign(x), math.sign(y)
	if x ~= 0 or y ~= 0 then
		local l = math.sqrt(x * x + y * y)
		wish.move = JS.list(x / l * pace, y / l * pace)
	end
	if turns ~= 0 and self.walking then
		self.left -= turns * LOOK.key * dt
	end
	self:_gamepad(wish, dt)
	if self.walking then
		wish.look = JS.list(self.left, self.up)
	end
	self.left, self.up = 0, 0
	return wish
end

function Controls:_lean(f: any)
	local dx, dy = (f.x - f.x0) / self.stick.r, (f.y0 - f.y) / self.stick.r
	local l = math.sqrt(dx * dx + dy * dy)
	if l < STICK.dead then
		return JS.list(0, 0)
	end
	local k = math.clamp((l - STICK.dead) / (STICK.full - STICK.dead), 0, 1) / l
	return JS.list(dx * k, dy * k)
end

return Controls
