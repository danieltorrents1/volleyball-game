--!nonstrict
-- What changes in Camlock when its people do something: the gates of the Cage, the board over them with who fights and who holds it, the traffic
-- lights, the walls that crews paint, who stands on the plinth, and (homes.luau) the houses of Boarded Row with their rooms. Everything else that stands
-- there never changes and comes from scenery.luau. What the board says is worked out in shared/scoreboard.js; the page draws the same in
-- client/render/arenas/town-cage-live.js, town-walls.js and town-statue.js.
--
--   local shows = Shows.new(model)       shows:take(folder, pieces)      the real town is here: its own gates are slid from now on
--   shows:tell({ cage = ..., walls = ..., statue = ..., houses = ..., room = ... })   see `changes` in client/street/outing.js; what is nil has not changed
--   shows:update(time)                                       every frame; costs nothing as long as nothing moves
--   shows:look(p)                                            where the camera is, in metres
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Crews = require(Shared.crews)
local JS = require(Shared.runtime)
local Scoreboard = require(Shared.scoreboard)
local Town = require(Shared.town)
local Bronze = require(script.Parent.bronze)
local Homes = require(script.Parent.homes)
local Parts = require(script.Parent.parts)

local Shows = {}
Shows.__index = Shows

local STUDS = Parts.STUDS
local hex = Parts.color
local M = Enum.Material
local CAGE = Town.CAGE

local INK, WHITE, GOLD, AMBER, FAINT = hex("#15131d"), hex("#ffffff"), hex("#ffd23f"), hex("#ffb400"), hex("#c9c3d2")
local TONE = { gold = GOLD, blue = hex("#8fe0ff"), red = hex("#ff6a58") } :: any
--- The traffic lights: colour, and which of the three it is from above.
local LIGHT = { stop = { hex("#ff3426"), 0 }, wait = { hex("#ffae24"), 1 }, go = { hex("#2fe67c"), 2 } } :: any
local FAR = 45 * STUDS -- from there on nobody can read a board, so it is not drawn either

local function colorOf(i: number): Color3
	return hex(Constants.COLORS[i % JS.len(Constants.COLORS)].hex)
end

-- ---------------------------------------------------------------- words on a part

local function frame(gui, x: number, y: number, w: number, h: number, color: Color3, round: number?): Frame
	local f = Instance.new("Frame")
	f.Position = UDim2.fromScale(x, y)
	f.Size = UDim2.fromScale(w, h)
	f.BackgroundColor3 = color
	f.BorderSizePixel = 0
	if round then
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(round, 0)
		corner.Parent = f
	end
	f.Parent = gui
	return f
end

--- side: where it is written in its box: "Left", "Center" or "Right".
local function words(gui, x: number, y: number, w: number, h: number, color: Color3, side: string?, font: Enum.Font?): TextLabel
	local t = Instance.new("TextLabel")
	t.Position = UDim2.fromScale(x, y)
	t.Size = UDim2.fromScale(w, h)
	t.BackgroundTransparency = 1
	t.Font = font or Enum.Font.GothamBlack
	t.TextColor3 = color
	t.TextScaled = true
	t.TextXAlignment = (Enum.TextXAlignment :: any)[side or "Center"]
	t.Text = ""
	t.ZIndex = 3
	t.Parent = gui
	return t
end

--- Only what is new is written: every change of a SurfaceGui is painted anew by the engine.
local function write(thing, name: string, value)
	if thing[name] ~= value then
		thing[name] = value
	end
end

local function paper(part: BasePart, face: Enum.NormalId, across: number, lit: number)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
	gui.CanvasSize = Vector2.new(across, math.round(across * part.Size.Y / part.Size.X))
	gui.LightInfluence = lit
	gui.MaxDistance = FAR
	gui.Parent = part
	return gui
end

-- ---------------------------------------------------------------- the board

--- Two of them, each seen from both sides: over the northern gate, and behind the goal. [middle, width, yaw], as in town-cage.js.
local BOARDS = {
	{ { CAGE.x1 - 1.95, 4.98, CAGE.z0 }, 3.7, math.pi },
	{ { CAGE.x0, 4.86, (CAGE.z0 + CAGE.z1) / 2 }, 6, math.pi / 2 },
}

--- One side of a board. Its two faces: `idle` while nobody fights, `bout` while two do.
local function face(gui)
	local b = {}
	frame(gui, 0, 0, 1, 1, hex("#121018"))
	b.title = words(gui, 0.14, 0.02, 0.72, 0.11, GOLD)
	b.idle = frame(gui, 0, 0.14, 1, 0.86, hex("#121018"))
	b.block = frame(b.idle, 0.02, 0.02, 0.36, 0.76, GOLD, 0.04)
	b.letter = words(b.block, 0.1, 0.06, 0.8, 0.88, WHITE)
	b.over = words(b.idle, 0.42, 0.04, 0.54, 0.12, FAINT)
	b.name = words(b.idle, 0.42, 0.18, 0.54, 0.3, WHITE)
	b.note = words(b.idle, 0.42, 0.54, 0.54, 0.16, GOLD)
	b.strip = frame(b.idle, 0.02, 0.83, 0.96, 0.15, AMBER, 0.12)
	b.foot = words(b.strip, 0.03, 0.12, 0.94, 0.76, INK)
	b.bout = frame(gui, 0, 0.14, 1, 0.86, hex("#121018"))
	b.sides = {}
	for i = 0, 1 do
		local plate = frame(b.bout, 0.02 + i * 0.63, 0.02, 0.33, 0.62, GOLD, 0.04)
		b.sides[i] = {
			plate = plate,
			letter = words(plate, 0.15, 0.04, 0.7, 0.56, WHITE),
			name = words(plate, 0.04, 0.6, 0.92, 0.22, WHITE),
			note = words(plate, 0.04, 0.83, 0.92, 0.13, WHITE),
		}
	end
	b.clock = words(b.bout, 0.36, 0.06, 0.28, 0.3, AMBER)
	b.small = words(b.bout, 0.36, 0.38, 0.28, 0.14, WHITE)
	b.under = words(b.bout, 0.36, 0.53, 0.28, 0.08, FAINT)
	b.held = frame(b.bout, 0.02, 0.68, 0.96, 0.18, GOLD, 0.12)
	b.keeper = words(b.held, 0.03, 0.16, 0.6, 0.68, WHITE, "Left")
	b.run = words(b.held, 0.64, 0.2, 0.33, 0.6, WHITE, "Right")
	b.next = words(b.bout, 0.03, 0.88, 0.94, 0.09, GOLD)
	-- Dark until somebody says who holds the Cage.
	b.idle.Visible, b.bout.Visible = false, false
	return b
end

local function letterOf(name: string): string
	return string.upper(utf8.char(utf8.codepoint(if name == "" then "?" else name, 1)))
end

--- says: what scoreboardOf() gives.
local function fill(b, says)
	local fight = JS.len(says.sides) > 0
	local holder = says.holder
	local color = colorOf(holder.color)
	write(b.title, "Text", string.upper(says.title))
	write(b.title, "TextColor3", TONE[says.tone])
	write(b.idle, "Visible", not fight)
	write(b.bout, "Visible", fight)
	if not fight then
		write(b.block, "BackgroundColor3", color)
		write(b.letter, "Text", letterOf(holder.name))
		write(b.over, "Text", string.upper(holder.over))
		write(b.name, "Text", string.upper(holder.name))
		write(b.note, "Text", holder.note)
		write(b.foot, "Text", string.upper(says.foot))
		return
	end
	for i, side in JS.each(says.sides) do
		local s = b.sides[i]
		local c = colorOf(side.color)
		write(s.plate, "BackgroundColor3", if side.won < 0 then Parts.shade(c, -0.65) else c)
		write(s.letter, "Text", letterOf(side.name))
		write(s.name, "Text", string.upper(side.name))
		write(s.note, "Text", side.note)
	end
	write(b.clock, "Text", if says.big ~= "" then string.upper(says.big) else says.clock)
	write(b.clock, "TextColor3", if says.late then hex("#ff4a38") elseif says.big ~= "" then GOLD else hex("#ffc23c"))
	write(b.small, "Text", says.small)
	write(b.under, "Text", says.under)
	write(b.held, "BackgroundColor3", Parts.shade(color, -0.35))
	write(b.keeper, "Text", `{holder.over}: {holder.name}`)
	write(b.run, "Text", holder.note)
	write(b.next, "Text", says.foot)
end

-- ---------------------------------------------------------------- the walls of the crews

--- Metres. Where the wall behind the paint is not bare it stands out by a little.
local WALL = { w = 4, h = 2.4, out = { bridge = 0.075 } :: any }

--- Long names stand in two lines, cut where they are most alike.
local function inLines(name: string): { string }
	local list = string.split(name, " ")
	if #list < 2 or #name < 9 then
		return { name }
	end
	local best, odds = 1, math.huge
	for i = 1, #list - 1 do
		local off = math.abs(#table.concat(list, " ", 1, i) - #table.concat(list, " ", i + 1))
		if off < odds then
			best, odds = i, off
		end
	end
	return { table.concat(list, " ", 1, best), table.concat(list, " ", best + 1) }
end

--- held: see `walls` in docs/STREETS.md. From the back to the front: a plain ground, a round sun, the words, and by whom.
local function mural(part: BasePart, by: string, held)
	local gui = paper(part, Enum.NormalId.Back, 800, 1)
	local color = colorOf(held.color)
	frame(gui, 0, 0, 1, 1, Parts.shade(color, -0.55))
	frame(gui, 0, 0.8, 1, 0.2, Parts.shade(color, -0.72))
	frame(gui, 0.27, 0.08, 0.48, 0.8, Parts.shade(color, 0.3), 0.5)
	local lines, small, sign = inLines(held.name), "Champion of the Cage", ""
	if by ~= "cage" and held.crew then
		lines = {}
		for i, n in JS.each(held.crew) do
			local list = Crews.CREW_WORDS[i]
			lines[i + 1] = list[n % JS.len(list)]
		end
		small, sign = "The", `by {held.name}`
	elseif by ~= "cage" then
		small = ""
	end
	local high = if #lines > 1 then 0.31 else 0.4
	for i, line in lines do
		local label = words(gui, 0.04, 0.5 - #lines * high / 2 + (i - 1) * high, 0.92, high, hex("#f6eedb"), "Center", Enum.Font.LuckiestGuy)
		label.Rotation = -3
		label.Text = line
		local edge = Instance.new("UIStroke")
		edge.Thickness = 9
		edge.Color = INK
		edge.Parent = label
	end
	words(gui, 0.05, 0.04, 0.5, 0.11, hex("#f6eedb"), "Left").Text = small
	words(gui, 0.5, 0.88, 0.45, 0.08, hex("#f6eedb"), "Right").Text = sign
end

-- ---------------------------------------------------------------- all of it

function Shows.new(parent: Instance)
	local self = setmetatable({ parent = parent, faces = {}, lamps = {}, gates = {}, walls = {}, held = {}, late = {}, at = 0, speed = 0, shut = false, light = "", time = 0, known = false }, Shows)
	for _, b in BOARDS do
		local at, wide, yaw = b[1], b[2], b[3]
		local part = Parts.make("block", { wide, wide / 2, 0.136 }, INK, { clear = 1, shadow = false, name = "board" })
		part.CFrame = CFrame.new(at[1] * STUDS, at[2] * STUDS, at[3] * STUDS) * CFrame.Angles(0, yaw, 0)
		for _, side in { Enum.NormalId.Front, Enum.NormalId.Back } do
			table.insert(self.faces, face(paper(part, side, 720, 0)))
		end
		part.Parent = parent
	end
	for _, at in { { CAGE.x1 - CAGE.gap - 0.3, CAGE.z0 }, { CAGE.x0 + CAGE.gap + 0.3, CAGE.z1 } } do
		local part = Parts.make("rod", { 0.17, 0.17, 0.42 }, WHITE, { along = "z", material = M.Neon, shadow = false, name = "signal" })
		table.insert(self.lamps, { part = part, at = Parts.place(at[1], 3.42, at[2]) * CFrame.Angles(0, -math.pi / 2, 0) })
		part.Parent = parent
	end
	-- Plain gates, until the real town brings its own.
	for i = 0, 1 do
		local part = Parts.make("block", { CAGE.gap, 2.9, 0.07 }, hex("#1f7a4d"), { clear = 0.45, name = "gate" })
		local x, z = if i == 0 then CAGE.x1 - CAGE.gap * 1.5 else CAGE.x0 + CAGE.gap * 1.5, if i == 0 then CAGE.z0 - 0.12 else CAGE.z1 + 0.12
		part.CFrame = Parts.place(x, 1.45, z)
		part.Parent = parent
		table.insert(self.gates, { part = part, open = part.CFrame, way = 1 - 2 * i })
	end
	return self
end

--- The gates of the real town, which stand open in it, take the place of the plain ones. pieces: what there is to choose from, see scenery.luau.
function Shows:take(folder: Instance, pieces: Instance)
	for _, g in self.gates do
		g.part:Destroy()
	end
	self.gates = {}
	for _, part in folder:GetChildren() do
		local way = if string.sub(part.Name, 1, 10) == "cage-gate0" then 1 elseif string.sub(part.Name, 1, 10) == "cage-gate1" then -1 else 0
		if way ~= 0 then
			table.insert(self.gates, { part = part, open = (part :: BasePart).CFrame, way = way })
		end
	end
	self:_slide()
	self.pieces = pieces
	self.homes = Homes.new(self.parent, pieces)
	self.bronze = Bronze.new(self.parent)
	self:_statue(false)
	-- What was told before there was anything to show it with.
	self:tell(self.late)
end

function Shows:look(p)
	if self.homes then
		self.homes:look(p)
	end
end

function Shows:_slide()
	for _, g in self.gates do
		Parts.move(g.part, g.open + Vector3.new(self.at * g.way * STUDS, 0, 0))
	end
end

function Shows:tell(state)
	if state.cage then
		local says = Scoreboard.scoreboardOf(state.cage)
		for _, b in self.faces do
			fill(b, says)
		end
		self.light = says.light
		self.shut = state.cage.shut == true
		if not self.known then
			self.known = true
			self.at = if self.shut then CAGE.gap else 0
			self:_slide()
		end
		self:_signal(true)
	end
	if state.walls then
		for _, part in JS.each(Town.PARTS_OF_TOWN) do
			self:_wall(part, state.walls[part.key])
		end
	end
	if self.homes == nil then
		for _, k in { "houses", "room", "statue" } do
			if state[k] ~= nil then
				self.late[k] = state[k]
			end
		end
		return
	end
	self.homes:tell(state)
	if state.statue ~= nil then
		self:_statue(state.statue)
	end
end

--- held: nil once nobody has the wall any more. It is painted anew only if somebody else has it now.
function Shows:_wall(part, held)
	local who = if held == nil then "" else `{held.name}|{held.color}|{if held.crew then held.crew[0] * 100 + held.crew[1] else ""}`
	if self.held[part.key] == who then
		return
	end
	self.held[part.key] = who
	if self.walls[part.key] then
		self.walls[part.key]:Destroy()
		self.walls[part.key] = nil
	end
	if who == "" then
		return
	end
	local p, yaw = part.wall.p, part.wall.yaw
	local out = (WALL.out[part.key] or 0) + 0.02
	local plate = Parts.make("block", { WALL.w, WALL.h, 0.02 }, INK, { shadow = false, name = `wall {part.key}` })
	plate.CFrame = CFrame.new((p[0] + math.sin(yaw) * out) * STUDS, p[1] * STUDS, (p[2] + math.cos(yaw) * out) * STUDS) * CFrame.Angles(0, yaw, 0)
	mural(plate, part.wall.by, held)
	plate.Parent = self.parent
	self.walls[part.key] = plate
end

--- The middle of the plinth, looking north, and the plate at the feet of whoever stands there: see `front` in town-statue.js.
local PLINTH = CFrame.new(-32 * STUDS, 1.1 * STUDS, -14.02 * STUDS) * CFrame.Angles(0, math.pi, 0)
local PLATE = PLINTH * CFrame.new(0, 0.02 * STUDS, 0.78 * STUDS) * CFrame.Angles(-0.98, 0, 0) * CFrame.new(0, 0.19 * STUDS, 0.012 * STUDS)

--- said: `statue` of the town, or false as long as nobody has earned it: then the fox stands there by itself.
function Shows:_statue(said)
	self.bronze:tell(said)
	local name = if said then "statue-base" else "statue-fox"
	if self.plinth == nil or self.plinth.Name ~= name then
		if self.plinth then
			self.plinth:Destroy()
		end
		self.plinth = self.pieces[name]:Clone()
		self.plinth.Parent = self.parent
	end
	if said then
		local part = Parts.make("block", { 0.72, 0.345, 0.02 }, INK, { clear = 1, shadow = false, name = "plate" })
		part.CFrame = PLATE
		local gui = paper(part, Enum.NormalId.Back, 740, 1)
		frame(gui, 0, 0, 1, 1, hex("#a87c3e"), 0.05)
		local ink = hex("#2c1d0b")
		words(gui, 0.07, 0.16, 0.86, 0.36, ink).Text = said.name
		words(gui, 0.07, 0.58, 0.86, 0.14, ink, nil, Enum.Font.GothamBold).Text = "Kept the fox longer than anybody."
		words(gui, 0.25, 0.77, 0.5, 0.14, ink, nil, Enum.Font.GothamBold).Text = "So far."
		part.Parent = self.plinth
	end
end

function Shows:_signal(on: boolean)
	local what = LIGHT[self.light]
	local key = `{self.light} {on}`
	if what == nil or self.lamp == key then
		return
	end
	self.lamp = key
	for _, l in self.lamps do
		l.part.Color = if on then what[1] else Parts.shade(what[1], -0.8)
		l.part.CFrame = l.at + Vector3.new(0, (1 - what[2]) * 0.21 * STUDS, 0)
	end
end

--- time: seconds, view.time. The gates are thrown shut, so that they bang against the post and come back a hand's breadth; pushed open again without
--- haste. The sums are those of Gates in town-cage-live.js.
function Shows:update(time: number)
	local dt = math.clamp(time - self.time, 0, 0.1)
	self.time = time
	if self.light == "wait" then
		self:_signal(time % 0.5 <= 0.3)
	end
	local gap = CAGE.gap
	if self.speed == 0 and self.at == (if self.shut then gap else 0) then
		return
	end
	local n = math.max(1, math.ceil(dt / 0.012))
	local s = dt / n
	for _ = 1, n do
		self.speed += if self.shut then 8.5 * s else (-1.7 - self.speed) * math.min(1, s * 6)
		self.at += self.speed * s
		if self.at >= gap then
			self.at = gap
			self.speed = if self.speed > 0.35 then self.speed * -0.24 else 0
			if self.speed == 0 then
				break
			end
		elseif self.at <= 0 then
			self.at, self.speed = 0, 0
			if not self.shut then
				break
			end
		end
	end
	self:_slide()
end

return Shows
