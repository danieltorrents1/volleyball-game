--!nonstrict
-- The place where they fight, out of plain parts: every box of the map in the colour and material that its tag asks for, and round
-- it whatever makes the place look like somewhere. What can be stood on or bumped into is only what the map says; the rest is scenery.
local Lighting = game:GetService("Lighting")

local Shared = script.Parent.Parent.Shared
local JS = require(Shared.runtime)
local Parts = require(script.Parent.parts)
local Armoury = require(script.Parent.armoury)
local Scenery = require(script.Parent.scenery)
local Shows = require(script.Parent.shows)

local Arena = {}
Arena.__index = Arena

local STUDS = Parts.STUDS
local hex = Parts.color
local M = Enum.Material

-- ---------------------------------------------------------------- light and sky

--- evening = late on a wet day in December, for everything under the open sky. indoor = no sun: it would come in as soon as a wall is not drawn, see
--- Arena:open(). night = the open streets: the light of all their lamps is painted into the town already (tools/roblox/town.mjs), so what is the same
--- everywhere shows it as it is, and the moon high up only gives people their shape. A low sun would lie on every street as one long glare.
local WEATHER = {
	evening = {
		light = {
			ClockTime = 17.35, Brightness = 2.2, Ambient = hex("#5b5a68"), OutdoorAmbient = hex("#8f8b9c"), ColorShift_Top = hex("#3a2412"),
			EnvironmentDiffuseScale = 0.45, EnvironmentSpecularScale = 0.6, ExposureCompensation = 0.25,
		},
		air = { Density = 0.32, Offset = 0.1, Color = hex("#c7a89a"), Decay = hex("#4d4a68"), Glare = 0.2, Haze = 1.6 },
	},
	indoor = {
		light = {
			ClockTime = 17.35, Brightness = 0, Ambient = hex("#a39a90"), OutdoorAmbient = hex("#a39a90"), ColorShift_Top = hex("#3a2412"),
			EnvironmentDiffuseScale = 0.45, EnvironmentSpecularScale = 0.6, ExposureCompensation = 0.25,
		},
		air = { Density = 0, Offset = 0.1, Color = hex("#c7a89a"), Decay = hex("#4d4a68"), Glare = 0.2, Haze = 0 },
	},
	night = {
		light = {
			ClockTime = 0, Brightness = 1.6, Ambient = hex("#ece6ee"), OutdoorAmbient = hex("#ece6ee"), ColorShift_Top = hex("#000000"),
			EnvironmentDiffuseScale = 0, EnvironmentSpecularScale = 0, ExposureCompensation = 0,
		},
		air = { Density = 0.26, Offset = 0, Color = hex("#5d4a52"), Decay = hex("#2c2532"), Glare = 0, Haze = 2 },
	},
}

function Arena.weather(kind: string)
	local w = (WEATHER :: any)[kind]
	Lighting.GeographicLatitude = 51.5
	Lighting.GlobalShadows = true
	Lighting.ShadowSoftness = 0.3
	for name, value in w.light do
		(Lighting :: any)[name] = value
	end
	for _, old in Lighting:GetChildren() do
		if old:IsA("Atmosphere") or old:IsA("ColorCorrectionEffect") then
			old:Destroy()
		end
	end
	local air = Instance.new("Atmosphere")
	for name, value in w.air do
		(air :: any)[name] = value
	end
	air.Parent = Lighting
	local grade = Instance.new("ColorCorrectionEffect")
	grade.Contrast = 0.06
	grade.Saturation = 0.08
	grade.TintColor = hex("#fff6ea")
	grade.Parent = Lighting
end

-- ---------------------------------------------------------------- tools of the scene painter

--- kind, middle, size (metres), colour, o as in Parts.make and { turn, name }.
function Arena:put(kind: string, x: number, y: number, z: number, size: { number }, color: Color3, o: any?): BasePart
	local more = o or {}
	local part, turn = Parts.make(kind, size, color, more)
	part.CFrame = Parts.place(x, y, z, more.turn) * turn
	part.Parent = self.scenery
	return part
end

--- Words on one side of a part. lines = { { text, share of the height, colour }, ... }
function Arena:sign(part: BasePart, face: Enum.NormalId, lines, back: Color3?)
	local size = part.Size
	local wide = if face == Enum.NormalId.Left or face == Enum.NormalId.Right then size.Z else size.X
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
	gui.CanvasSize = Vector2.new(math.round(wide * 60), math.round(size.Y * 60))
	gui.LightInfluence = 0.6
	gui.MaxDistance = 260
	gui.Parent = part
	if back then
		local plate = Instance.new("Frame")
		plate.Size = UDim2.fromScale(1, 1)
		plate.BorderSizePixel = 0
		plate.BackgroundColor3 = back
		plate.Parent = gui
	end
	local at = 0.08
	for _, line in lines do
		local label = Instance.new("TextLabel")
		label.BackgroundTransparency = 1
		label.Position = UDim2.fromScale(0.05, at)
		label.Size = UDim2.fromScale(0.9, line[2])
		label.Font = Enum.Font.GothamBlack
		label.Text = line[1]
		label.TextScaled = true
		label.TextColor3 = line[3] or hex("#ffffff")
		label.ZIndex = 2
		label.Parent = gui
		at += line[2]
	end
end

--- A street lamp: its light falls on the fight, and its head glows.
function Arena:lamp(x: number, z: number, high: number, reach: number, inward: number?)
	local way = inward or 0
	self:put("rod", x, high / 2, z, { 0.12, high, 0.12 }, hex("#3b3f45"), { material = M.Metal, name = "lamp" })
	self:put("block", x, high, z + way * 0.6, { 0.1, 0.08, 1.3 }, hex("#3b3f45"), { material = M.Metal, name = "lamp" })
	local head = self:put("block", x, high - 0.06, z + way * 1.05, { 0.24, 0.07, 0.6 }, hex("#ffd9a0"), { material = M.Neon, shadow = false, name = "lamp" })
	local light = Instance.new("PointLight")
	light.Color = hex("#ffb870")
	light.Range = math.min(reach * STUDS, 60)
	light.Brightness = 1.7
	light.Shadows = false
	light.Parent = head
end

--- A block of flats or offices with some of its windows lit. Which ones is worked out from their number: the same every time.
--- faces: "n", "s", "e", "w" = the side with windows, seen from the court.
function Arena:house(x: number, z: number, wide: number, deep: number, floors: number, side: string, color: Color3, seed: number)
	local high = floors * 2.8 + 0.8
	self:put("block", x, high / 2, z, { wide, high, deep }, color, { material = M.Brick })
	self:put("block", x, high + 0.1, z, { wide + 0.3, 0.24, deep + 0.3 }, hex("#565059"), { material = M.Concrete })
	local along = if side == "n" or side == "s" then wide else deep
	local n = math.floor(along / 2.6)
	local lit, dark = { hex("#ffdf9a"), hex("#ffc36b"), hex("#e8f0d8") }, hex("#262c3b")
	for floor = 0, floors - 1 do
		local y = floor * 2.8 + 1.75
		for i = 0, n - 1 do
			local out = -along / 2 + (i + 0.5) * along / n
			local k = (floor * 7 + i * 5 + seed * 3) % 11
			local on = k < 4
			local size = if side == "n" or side == "s" then { 1.15, 1.2, 0.08 } else { 0.08, 1.2, 1.15 }
			local px = if side == "n" or side == "s" then x + out elseif side == "e" then x - wide / 2 else x + wide / 2
			local pz = if side == "e" or side == "w" then z + out elseif side == "n" then z + deep / 2 else z - deep / 2
			self:put("block", px, y, pz, size, if on then lit[k % 3 + 1] else dark, { material = if on then M.Neon else M.SmoothPlastic, shadow = false })
		end
		if floor > 0 then
			-- The strip of concrete under each row, as on every block of its age.
			local size = if side == "n" or side == "s" then { wide + 0.05, 0.3, deep + 0.05 } else { wide + 0.05, 0.3, deep + 0.05 }
			self:put("block", x, floor * 2.8 + 0.2, z, size, hex("#8d8780"), { material = M.Concrete, shadow = false })
		end
	end
end

--- Dark shapes far away with a few windows, all round.
function Arena:skyline(near: number, below: number)
	for i = 0, 15 do
		local a = i / 16 * math.pi * 2
		local far = near + (i * 7 % 5) * 7
		local wide, high = 11 + (i * 5 % 4) * 4, 12 + (i * 11 % 7) * 5
		local x, z = math.cos(a) * far, math.sin(a) * far
		local turn = { 0, 90 - math.deg(a), 0 }
		self:put("block", x, below + high / 2, z, { wide, high, 8 }, hex("#3a3a4c"), { turn = turn, shadow = false })
		for k = 0, 5 do
			-- Rows of light on the side that faces us.
			local up = below + high * (0.25 + 0.12 * k)
			local off = ((i * 3 + k * 5) % 7 - 3) / 7 * wide * 0.7
			local place = Parts.place(x, up, z, turn) * Parts.place(off, 0, -4.05)
			local part = Parts.make("block", { 1.4 + k % 3, 0.7, 0.08 }, if (i + k) % 3 == 0 then hex("#ffc36b") else hex("#cfd6e6"), { material = M.Neon, shadow = false })
			part.CFrame = place
			part.Parent = self.scenery
		end
	end
end

-- ---------------------------------------------------------------- what the boxes of the maps are made of

--- tag -> { colour, material } or false: not drawn, because the scenery shows something better.
local STYLE = {
	floor = { "#41434b", M.Asphalt },
	table = { "#7b5a3a", M.WoodPlanks },
	bench = { "#7b5a3a", M.WoodPlanks },
	cube = { "#8f8c88", M.Concrete },
	bins = false,
	bar = { "#b9433b", M.SmoothPlastic },
	booth = { "#a8322f", M.Fabric },
	barrel = { "#3f7a4d", M.Metal },
	pillar = { "#d9d4c8", M.CeramicTiles },
	machine = { "#2f6fb5", M.SmoothPlastic },
	pit = { "#2c2a2c", M.Slate },
	tunnel = { "#3a363a", M.Brick },
	gate = { "#1c1a1f", M.Slate },
	train = { "#d8dade", M.Metal },
	face = { "#efe6cf", M.Marble },
	hub = { "#c49a4c", M.Metal },
	kerb = { "#6fa7cf", M.Metal },
	water = { "#24403f", M.Glass },
}
local BY_START = {
	{ "road", { "#46474f", M.Asphalt } },
	{ "leaf", { "#4b4c55", M.Asphalt } },
	{ "rail", { "#6fa7cf", M.Metal } },
	{ "gate", { "#a89f8d", M.Limestone } },
	{ "platform", { "#8d8a86", M.Concrete } },
	{ "wall", { "#9c4a38", M.Brick } },
	{ "bus", { "#c8242b", M.SmoothPlastic } },
	{ "house", { "#8a4a38", M.Brick } },
	{ "station", { "#8a2f2c", M.CeramicTiles } },
	{ "pavement", { "#8b8987", M.Pavement } },
	{ "", { "#8f8c88", M.Concrete } },
}

local function styleOf(tag: string)
	if STYLE[tag] ~= nil then
		return STYLE[tag]
	end
	for _, s in BY_START do
		if string.sub(tag, 1, #s[1]) == s[1] then
			return s[2]
		end
	end
	return nil
end

-- ---------------------------------------------------------------- each place

local DRESS = {}

function DRESS.estate(self)
	local white, green = hex("#e9e6dc"), hex("#2f6b4a")
	-- Lines of the court, a hair above the ground.
	local function line(x, z, wide, deep, color)
		self:put("block", x, 0.004, z, { wide, 0.008, deep }, color or white, { shadow = false })
	end
	line(0, 0, 0.08, 12.4)
	line(0, 6.15, 18.4, 0.08)
	line(0, -6.15, 18.4, 0.08)
	for _, s in { -1, 1 } do
		line(s * 9.16, 0, 0.08, 12.4)
		self:put("block", s * 7.1, 0.003, 0, { 4.1, 0.006, 3.6 }, hex("#6d2f35"), { shadow = false })
		line(s * 5.05, 0, 0.08, 3.68)
		line(s * 7.1, 1.8, 4.1, 0.08)
		line(s * 7.1, -1.8, 4.1, 0.08)
		-- The hoop: post, board and ring.
		self:put("rod", s * 9.0, 1.75, 0, { 0.13, 3.5, 0.13 }, green, { material = M.Metal })
		self:put("block", s * 8.55, 3.35, 0, { 0.05, 1.05, 1.7 }, white)
		self:put("block", s * 8.51, 3.2, 0, { 0.05, 0.5, 0.66 }, hex("#c33a35"))
		self:put("rod", s * 8.26, 3.0, 0, { 0.48, 0.03, 0.48 }, hex("#d9622b"), { material = M.Metal })
	end
	self:put("rod", 0, 0.004, 0, { 3.2, 0.009, 3.2 }, white, { shadow = false })
	self:put("rod", 0, 0.005, 0, { 3.04, 0.01, 3.04 }, hex("#41434b"), { material = M.Asphalt, shadow = false })
	-- A low wall and a fence on it, all round.
	local wall, mesh = hex("#6f6c6d"), hex("#3f7d5a")
	local function side(x, z, long, across: boolean)
		local size = if across then { long, 0.95, 0.24 } else { 0.24, 0.95, long }
		self:put("block", x, 0.475, z, size, wall, { material = M.Concrete })
		local pane = if across then { long, 3.1, 0.02 } else { 0.02, 3.1, long }
		self:put("block", x, 2.5, z, pane, mesh, { clear = 0.82, shadow = false })
		for _, y in { 1.0, 2.5, 4.05 } do
			self:put("rod", x, y, z, if across then { long, 0.06, 0.06 } else { 0.06, 0.06, long }, green, { along = if across then "x" else "z", material = M.Metal, shadow = false })
		end
		local n = math.round(long / 2.6)
		for i = 0, n do
			local out = -long / 2 + i * long / n
			self:put("rod", if across then x + out else x, 2.1, if across then z else z + out, { 0.08, 4.2, 0.08 }, green, { material = M.Metal })
		end
	end
	side(0, -6.6, 18.6, true)
	side(0, 6.6, 18.6, true)
	side(-9.3, 0, 13.2, false)
	side(9.3, 0, 13.2, false)
	-- Tennis table, benches and concrete cubes are boxes of the map; the bins get lids and wheels.
	self:put("block", 0, 0.775, -4.25, { 2.8, 0.05, 1.56 }, hex("#2f5d7c"))
	self:put("block", 0, 0.803, -4.25, { 0.04, 0.012, 1.56 }, white, { shadow = false })
	self:put("block", 0, 0.88, -4.25, { 0.03, 0.15, 1.6 }, hex("#59616b"), { material = M.Metal })
	for _, s in { -1, 1 } do
		for i, color in { "#2f5a3c", "#3b4654" } do
			local x = s * 7.25 + (i - 1.5) * 0.64
			self:put("block", x, 0.52, -4.9, { 0.56, 0.86, 0.66 }, hex(color))
			self:put("block", x, 0.99, -4.88, { 0.6, 0.07, 0.74 }, Parts.shade(hex(color), -0.2), { turn = { 4, 0, 0 } })
			self:put("rod", x, 0.09, -5.14, { 0.5, 0.18, 0.18 }, hex("#1c1b20"), { along = "x" })
		end
	end
	-- Pavement and grass, the flats behind, towers left and right.
	self:put("block", 0, -0.54, 0, { 130, 1, 130 }, hex("#4f5247"), { material = M.Grass, shadow = false })
	self:put("block", 0, -0.52, -10.5, { 44, 1, 7.4 }, hex("#7d7a78"), { material = M.Pavement, shadow = false })
	self:house(0, -17.5, 40, 6, 4, "n", hex("#a8623f"), 1)
	self:house(-22, 4, 7, 26, 5, "w", hex("#7c4a3a"), 2)
	self:house(22, 2, 7, 26, 3, "e", hex("#8f5a40"), 5)
	self:house(-3, 24, 34, 6, 3, "s", hex("#6f5a55"), 3)
	self:skyline(62, -1)
	self:lamp(-9.9, -7.6, 6.2, 17, 1)
	self:lamp(9.9, -7.6, 6.2, 17, 1)
	self:lamp(-9.9, 7.6, 6.2, 17, -1)
	self:lamp(9.9, 7.6, 6.2, 17, -1)
	-- Signs of the council.
	local name = self:put("block", 0, 3.0, -6.85, { 5.4, 1.35, 0.08 }, hex("#233f7d"))
	self:sign(name, Enum.NormalId.Back, { { "NOWHERE ESTATE", 0.52 }, { "FLATS 1 TO 48. LIFT OUT OF ORDER SINCE 1994", 0.24, hex("#dfe6f5") } }, hex("#233f7d"))
	local rule = self:put("block", 5.6, 3.1, -6.85, { 2.1, 1.3, 0.06 }, white)
	self:sign(rule, Enum.NormalId.Back, { { "NO BALL GAMES", 0.3, hex("#1d1a24") }, { "OR KNIFE FIGHTS", 0.3, hex("#c2322d") }, { "SERIOUSLY, WE MEAN IT", 0.17, hex("#1d1a24") } }, white)
	-- The burnt-out car that has been there for years.
	self:put("block", -7.5, 0.6, -10.4, { 3.9, 0.62, 1.6 }, hex("#6a3a27"), { material = M.CorrodedMetal })
	self:put("block", -7.7, 1.12, -10.4, { 1.9, 0.5, 1.4 }, hex("#3c2620"), { material = M.CorrodedMetal })
	for _, s in { -1, 1 } do
		self:put("rod", -7.5 + s * 1.25, 0.3, -9.65, { 0.6, 0.6, 0.2 }, hex("#1c1b20"), { along = "z" })
	end
end

function DRESS.shop(self)
	self:put("block", 0, 0.003, 0, { 16, 0.006, 12 }, hex("#c9c2b4"), { material = M.CeramicTiles, shadow = false })
	self:put("block", 0, 1.12, -4.1, { 6.9, 0.06, 0.8 }, hex("#d9dde0"), { material = M.Metal })
	for i, x in { -2.2, 2.2 } do
		self:put("rod", x, 1.75, -4.6, { 0.4, 1.1, 0.4 }, hex("#8a4a26"), { name = `spit{i}` })
	end
	local board = self:put("block", 0, 2.9, -5.95, { 6.6, 1.1, 0.08 }, hex("#17141f"))
	self:sign(board, Enum.NormalId.Back, { { "ORGAN DONER", 0.56, hex("#ffcf4a") }, { "OPEN LATE. NO REFUNDS, NO LIMBS BACK", 0.24, hex("#f7f3ea") } }, hex("#17141f"))
	for _, x in { -5, 0, 5 } do
		local tube = self:put("block", x, 4.3, 0, { 0.2, 0.08, 2.4 }, hex("#f2f6ff"), { material = M.Neon, shadow = false })
		local light = Instance.new("PointLight")
		light.Color, light.Range, light.Brightness = hex("#ffe9cf"), 42, 1.3
		light.Parent = tube
	end
end

function DRESS.bridge(self)
	self:put("block", 0, -7.6, 0, { 260, 1, 260 }, hex("#24403f"), { material = M.Glass, shine = 0.15, shadow = false })
	for _, s in { -1, 1 } do
		self:put("block", s * 17.5, 10, 0, { 6, 22, 9.8 }, hex("#a89f8d"), { material = M.Limestone })
		self:put("wedge", s * 17.5, 23.5, 2.45, { 6, 5, 4.9 }, hex("#4f5c68"), { turn = { 0, 180, 0 } })
		self:put("wedge", s * 17.5, 23.5, -2.45, { 6, 5, 4.9 }, hex("#4f5c68"))
		self:lamp(s * 8.2, -4.9, 4.4, 17, 1)
		self:lamp(s * 8.2, 4.9, 4.4, 17, -1)
	end
	for _, z in { -3.4, 3.4 } do
		self:put("block", 0, 13, z, { 30, 1.2, 1.4 }, hex("#6fa7cf"), { material = M.Metal })
	end
	self:skyline(70, -8)
end

function DRESS.tube(self)
	for _, s in { -1, 1 } do
		self:put("block", 0, 0.005, s * 1.95, { 26, 0.01, 0.3 }, hex("#f2c53d"), { shadow = false })
		local board = self:put("block", s * -3, 2.3, s * 7.14, { 3.4, 0.7, 0.06 }, hex("#23408f"))
		self:sign(board, if s > 0 then Enum.NormalId.Front else Enum.NormalId.Back, { { "NOWHERE ROAD", 0.8 } }, hex("#23408f"))
		for _, x in { -8, 0, 8 } do
			local tube = self:put("block", x, 4.4, s * 4.4, { 3, 0.08, 0.2 }, hex("#f2f6ff"), { material = M.Neon, shadow = false })
			local light = Instance.new("PointLight")
			light.Color, light.Range, light.Brightness = hex("#fff1dc"), 40, 1.1
			light.Parent = tube
		end
	end
	for _, z in { -0.75, 0.75 } do
		self:put("block", 0, -1.02, z, { 27, 0.12, 0.08 }, hex("#9aa0a6"), { material = M.Metal, shadow = false })
	end
end

function DRESS.ben(self)
	self:put("rod", 0, -0.34, 0, { 17.2, 0.6, 17.2 }, hex("#efe6cf"), { material = M.Marble })
	self:put("rod", 0, -0.4, 0, { 18.6, 0.66, 18.6 }, hex("#c49a4c"), { material = M.Metal })
	for i = 0, 11 do
		local a = i / 12 * math.pi * 2
		self:put("block", math.sin(a) * 7.2, 0.004, math.cos(a) * 7.2, { 0.26, 0.012, if i % 3 == 0 then 1.4 else 0.8 }, hex("#1d1a24"), { turn = { 0, math.deg(a), 0 }, shadow = false })
	end
	self:put("block", 0, -40, 0, { 15, 78, 15 }, hex("#b59a6a"), { material = M.Limestone })
	self:skyline(80, -60)
	for i = 0, 3 do
		local a = (i + 0.5) / 4 * math.pi * 2
		self:lamp(math.sin(a) * 9.6, math.cos(a) * 9.6, 5, 17, 0)
	end
end

function DRESS.bus(self)
	self:put("block", 0, -4.1, 0, { 260, 1, 60 }, hex("#35363d"), { material = M.Asphalt, shadow = false })
	for i = -6, 6 do
		self:put("block", i * 8, -3.58, 0, { 3, 0.02, 0.16 }, hex("#e9e6dc"), { shadow = false })
	end
	self:skyline(56, -4)
	for i = -2, 2 do
		self:lamp(i * 13, -10, 5, 17, 1)
	end
end

--- The open district, as the boxes it is made of: only until the real town has come from the server, see Arena:_arrives().
function DRESS.town(self)
	self:skyline(150, 0)
	self.awaits = true
end

-- ---------------------------------------------------------------- the arena

-- ---------------------------------------------------------------- walls in the way

local function isWall(tag: string): boolean
	return string.sub(tag, 1, 4) == "wall" or string.sub(tag, 1, 4) == "gate" or string.sub(tag, 1, 6) == "tunnel"
end

--- The sides the camera gets behind when somebody has their back to them, and what goes with each: the wall and whatever hangs on it or stands
--- just behind it. A side is { x, z = the way out, far = metres to where it begins, glass = what turns to glass, and what Parts.show() needs }.
function Arena:_sides()
	local sides = {}
	for _, b in JS.each(self.map.boxes) do
		if isWall(b.tag) then
			local x, z = math.abs(b.c[0]) - b.h[0], math.abs(b.c[2]) - b.h[2]
			local wx, wz = if x > z then math.sign(b.c[0]) else 0, if x > z then 0 else math.sign(b.c[2])
			local side = nil
			for _, s in sides do
				if s.x == wx and s.z == wz then
					side = s
				end
			end
			if side == nil then
				side = { x = wx, z = wz, far = math.huge, glass = {}, model = Instance.new("Folder"), shown = true, parent = self.model }
				side.model.Name = "Side"
				table.insert(sides, side)
			end
			side.far = math.min(side.far, math.max(x, z))
		end
	end
	for _, side in sides do
		local out = Vector3.new(side.x, 0, side.z)
		--- Metres from the middle of the arena to where this part begins, and to its top.
		local function reach(part: BasePart): (number, number)
			local at, half = part.CFrame, part.Size / 2
			local function along(way: Vector3): number
				return math.abs(at.RightVector:Dot(way)) * half.X + math.abs(at.UpVector:Dot(way)) * half.Y + math.abs(at.LookVector:Dot(way)) * half.Z
			end
			return (at.Position:Dot(out) - along(out)) / STUDS, (at.Position.Y + along(Vector3.yAxis)) / STUDS
		end
		-- Of the boxes of the map only walls. Whatever else one can bump into is always there to be seen, but if it is tall and stands at the wall
		-- it turns to glass.
		for _, part in self.model:GetChildren() do
			if part:IsA("BasePart") then
				local begins, top = reach(part)
				if isWall(part.Name) then
					if begins > side.far - 0.1 and begins < side.far + 4 then
						part.Parent = side.model
					end
				elseif begins > side.far - 1.2 and begins < side.far and top > 1.2 then
					table.insert(side.glass, part)
				end
			end
		end
		for _, part in self.scenery:GetChildren() do
			-- Lamps stay, or the light would change whenever somebody backs into a corner. So does what lies flat on the ground.
			if part:IsA("BasePart") and part.Name ~= "lamp" then
				local begins, top = reach(part)
				if begins > side.far - 1 and begins < side.far + 4 and top > 0.3 then
					part.Parent = side.model
				end
			end
		end
		side.model.Parent = self.model
	end
	self.sides = sides
end

--- As on the page, nothing is drawn that stands between the camera and the fight. p = where the camera is, in metres.
function Arena:open(p)
	if self.shows then
		self.shows:look(p)
	end
	for _, side in self.sides do
		local closed = p[0] * side.x + p[2] * side.z < side.far
		if closed ~= side.shown then
			for _, part in side.glass do
				part.Transparency = if closed then 0 else 0.75
			end
		end
		Parts.show(side, closed)
	end
end

--- map: an entry of MAPS, as view.ground.map has it.
function Arena.new(map, parent)
	local model = Instance.new("Model")
	model.Name = map.key
	model.Parent = parent
	local scenery = Instance.new("Folder")
	scenery.Name = "Scenery"
	scenery.Parent = model
	local self = setmetatable({ key = map.key, map = map, model = model, scenery = scenery, riders = {}, pads = {}, doners = {}, dangers = {} }, Arena)
	for i, b in JS.each(map.boxes) do
		local style = styleOf(b.tag)
		-- What stands round an estate court is a low wall and a fence, not the seven metres that keep people in.
		if style and not (map.key == "estate" and string.sub(b.tag, 1, 4) == "wall") then
			local part = Parts.make("block", { b.h[0] * 2, b.h[1] * 2, b.h[2] * 2 }, hex(style[1]), { material = style[2], name = b.tag })
			part.CFrame = Parts.at(b.c, b.q)
			part.Parent = model
			if b.mover then
				table.insert(self.riders, { part = part, no = i })
			end
		end
	end
	if DRESS[map.key] then
		DRESS[map.key](self)
	end
	-- Out in the streets the camera finds its own way round houses, so there no wall ever has to go.
	if map.key == "town" then
		self.sides = {}
		self.shown = Instance.new("Folder")
		self.shown.Name = "Shows"
		self.shown.Parent = model
		self.shows = Shows.new(self.shown)
	else
		self:_sides()
	end
	Arena.weather(if map.key == "town" then "night" elseif map.indoor then "indoor" else "evening")
	return self
end

--- The real town is here: the boxes in its place go, all at once.
function Arena:_arrives()
	local pieces
	self.town, pieces = Scenery.here(workspace)
	if self.town then
		self.awaits = false
		for _, old in self.model:GetChildren() do
			if old ~= self.shown then
				old:Destroy()
			end
		end
		-- Everything that is there or will be put out: the town, what there is to choose from, and the copies of it.
		for _, root in { self.town, pieces, self.shown } do
			Scenery.wears(root)
		end
		Scenery.light(self.town)
		self.shows:take(self.town, pieces)
	end
end

--- Something new about the town: any fields of `town` in docs/STREETS.md.
function Arena:tell(state)
	if self.shows then
		self.shows:tell(state)
	end
end

--- Everything here that moves or comes and goes. view: from the timeline.
function Arena:update(view)
	if self.awaits then
		self:_arrives()
	end
	if self.shows then
		self.shows:update(view.time)
	end
	for _, r in self.riders do
		local b = view.ground.boxes[r.no]
		Parts.move(r.part, Parts.at(b.c, b.q))
	end
	-- Clock hands and low signs: the map says where they are at any time. (The train is a box of the map already.)
	local n = 0
	for _, h in JS.each(self.map.hazards(view.t)) do
		if h.kind ~= "train" then
			n += 1
			local d = self.dangers[n]
			if d == nil then
				d = Parts.make("block", { h.h[0] * 2, h.h[1] * 2, h.h[2] * 2 }, if h.kind == "sign" then hex("#f2c53d") else hex("#1d1a24"), { material = M.Metal, name = h.kind })
				d.Parent = self.model
				self.dangers[n] = d
			end
			Parts.move(d, Parts.at(h.c, h.q))
		end
	end
	for i = n + 1, #self.dangers do
		Parts.move(self.dangers[i], CFrame.new(0, -400, 0))
	end
	for i, v in JS.each(view.pads) do
		self:_pad(i, v, view)
	end
	for i, v in JS.each(view.doners) do
		self:_doner(i, v, view)
	end
end

--- A round plate in the ground that brings a weapon from time to time, and the weapon over it.
function Arena:_pad(i: number, v, view)
	local pad = self.pads[i]
	if pad == nil then
		local strong = v.set == "power"
		pad = { ring = Parts.group("pad", {
			{ "rod", { 0, 0.012, 0 }, { 1.0, 0.024, 1.0 }, if strong then hex("#ffb13d") else hex("#3fc6d6"), { material = M.Neon, shadow = false } },
			{ "rod", { 0, 0.016, 0 }, { 0.86, 0.03, 0.86 }, hex("#2b2d36"), { shadow = false } },
		}, self.model), id = -1 }
		self.pads[i] = pad
	end
	Parts.carry(pad.ring, Parts.at(v.p))
	if pad.id ~= v.w or pad.arm and Armoury.stale(pad.arm) then
		if pad.arm then
			pad.arm.model:Destroy()
			pad.arm = nil
		end
		pad.id = v.w
		pad.arm = if v.w > 0 then Armoury.new(v.w, self.model) else nil
	end
	if pad.arm then
		local up = 0.62 + math.sin(view.time * 2 + i) * 0.04
		Parts.carry(pad.arm, Parts.at(v.p) * CFrame.new(0, up * STUDS, 0) * CFrame.Angles(0, view.time * 1.1, 0) * CFrame.Angles(math.rad(-22), 0, 0))
	end
end

--- Doner on a stand: whoever walks over it gets blood back.
function Arena:_doner(i: number, v, view)
	local stand = self.doners[i]
	if stand == nil then
		stand = {
			plate = Parts.group("doner stand", {
				{ "rod", { 0, 0.02, 0 }, { 0.8, 0.04, 0.8 }, hex("#c9ced4"), { material = M.Metal, shadow = false } },
				{ "rod", { 0, 0.024, 0 }, { 0.66, 0.05, 0.66 }, hex("#b9433b"), { shadow = false } },
			}, self.model),
			wrap = Parts.group("doner", {
				{ "rod", { 0, 0.02, 0 }, { 0.12, 0.26, 0.12 }, hex("#f2ead8") },
				{ "ball", { 0, 0.15, 0 }, { 0.14, 0.1, 0.14 }, hex("#8a4a26") },
				{ "ball", { 0.02, 0.19, 0.02 }, { 0.12, 0.05, 0.1 }, hex("#6fae4a") },
				{ "rod", { 0, -0.03, 0 }, { 0.125, 0.09, 0.125 }, hex("#c33a35") },
			}, self.model),
		}
		self.doners[i] = stand
	end
	Parts.carry(stand.plate, Parts.at(v.p))
	Parts.show(stand.wrap, v.on)
	if v.on then
		Parts.carry(stand.wrap, Parts.at(v.p) * CFrame.new(0, (0.5 + math.sin(view.time * 2.4) * 0.03) * STUDS, 0) * CFrame.Angles(0, view.time * 0.9, 0.25))
	end
end

function Arena:destroy()
	for _, side in self.sides do
		side.model:Destroy() -- a wall that is not drawn just now does not belong to the model
	end
	self.model:Destroy()
end

return Arena
