--!nonstrict
-- The people, put together from balls, rods and blocks: big round heads, plain colours, street clothes. How they stand, walk,
-- strike and fall comes from ReplicatedStorage.Shared.figure, the same sums as on the page; here every bone gets its parts and
-- takes them along. A limb that comes off keeps its parts and lies where the rules say; both sides of the cut get a plain lid.
--
-- The real people are in body.luau. These stand in for them until they have come, and for whomever Roblox refuses.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Figure = require(Shared.figure)
local Skeleton = require(Shared.skeleton)
local JS = require(Shared.runtime)
local Wear = require(Shared.wear)
local Parts = require(script.Parent.parts)

local People = {}

local STUDS = Parts.STUDS
local hex = Parts.color
local shade = Parts.shade

--- Bones by name: { o = where its twelve numbers begin, part = which of the eleven parts of the body it belongs to, long }.
local BONE = {}
for i, b in JS.each(Skeleton.SKELETON) do
	BONE[b.name] = { o = i * 12, part = b.part, long = b.long, rest = b.rest }
end

local OUT = JS.zeros(Skeleton.BONE_COUNT * 12)
--- The long bones in the order in which figure.js tells of their lower halves.
local LONG = { "RightUpperArm", "RightLowerArm", "LeftUpperArm", "LeftLowerArm", "RightUpperLeg", "RightLowerLeg", "LeftUpperLeg", "LeftLowerLeg" }
local NEXT = { "RightLowerArm", "RightHand", "LeftLowerArm", "LeftHand", "RightLowerLeg", "RightFoot", "LeftLowerLeg", "LeftFoot" }
--- From the joint of each of them to the next one: `long` is that of the flesh, which may reach further.
local JOINTS = {}
for i, name in LONG do
	local a, b = BONE[name].rest, BONE[NEXT[i]].rest
	JOINTS[i] = math.sqrt((a[0] - b[0]) ^ 2 + (a[1] - b[1]) ^ 2 + (a[2] - b[2]) ^ 2)
end
local STAINS = 7 -- marks of blood on one person: beyond that the oldest one moves to the new place

-- ---------------------------------------------------------------- what they wear

local CHARCOAL, INK, WHITE, CREAM = hex("#3a3646"), hex("#1d1a24"), hex("#f7f3ea"), hex("#eee2cb")
local JOG, NAVY, MARL, SLATE = hex("#373546"), hex("#363d68"), hex("#8f8c99"), hex("#50547a")
local TAN, GOLD, GREY, BLACK = hex("#a9783f"), hex("#e0a92c"), hex("#a5a09e"), hex("#211815")
local BROWN, HENNA, TWEED, PELT = hex("#7d6a54"), hex("#a8481c"), hex("#a89175"), hex("#b9b0b8")
local FLESH, BONE_WHITE, STAIN = hex("#8c1a1c"), hex("#e9dcc0"), hex("#6d0f13")
local DUMMY = hex("#c9b49a") -- where a shop window dummy comes apart: no blood at all

--- coat: puffer, track, gilet (sleeves in the player's colour) or jacket. gown: how far down it goes, "knee" or "ankle".
--- "own" is the player's colour. Everything not said is as in PLAIN.
local PLAIN = { coat = "track", top = "own", yoke = nil, sleeves = "own", legs = JOG, gown = nil, cloth = nil, shoes = WHITE, sole = WHITE, hair = BLACK, brow = nil, ears = true }
local LOOKS = {
	bally = { coat = "puffer", yoke = CHARCOAL, ears = false },
	hood = { legs = "own", ears = false },
	cap = { legs = NAVY, hair = hex("#5b3a22") },
	beanie = { coat = "gilet", top = CHARCOAL, legs = MARL },
	bucket = { legs = "own" },
	parka = { coat = "jacket", shoes = TAN, ears = false },
	trim = { coat = "track" },
	hoops = { coat = "puffer", legs = INK },
	helmet = { coat = "jacket", shoes = CHARCOAL, ears = false },
	pigeon = { coat = "jacket", legs = SLATE, shoes = TAN, ears = false, hair = hex("#59627d") },
	nan = { coat = "puffer", gown = "knee", cloth = "own", legs = hex("#8a5c34"), shoes = hex("#e07fa3"), sole = hex("#f9b3c9"), hair = hex("#dcd6de"), ears = false },
	gaffer = { coat = "jacket", legs = CHARCOAL, shoes = CHARCOAL, hair = GREY },
	turban = { coat = "puffer", yoke = CHARCOAL, legs = MARL, shoes = INK },
	kurta = { coat = "gilet", top = CHARCOAL, gown = "knee", cloth = "own", legs = CREAM },
	thobe = { coat = "puffer", yoke = CHARCOAL, gown = "ankle", cloth = WHITE, legs = WHITE, shoes = INK },
	hijab = { coat = "puffer", top = CREAM, sleeves = CREAM, legs = CHARCOAL, ears = false },
	auntie = { coat = "gilet", top = CHARCOAL, gown = "knee", cloth = "own", legs = CREAM, hair = hex("#2c2422") },
	adeer = { coat = "jacket", top = BROWN, sleeves = BROWN, gown = "ankle", cloth = "own", legs = "own", shoes = WHITE, hair = hex("#8f8a88") },
}

--- What is on their heads and round their necks. add(bone, kind, { place }, { size }, color, o); c = the player's colour.
local HEADS = {
	bally = function(add, c, skin)
		add("Head", "ball", { 0, 0.18, -0.004 }, { 0.334, 0.386, 0.346 }, INK)
		add("Head", "ball", { 0, 0.202, 0.052 }, { 0.262, 0.112, 0.24 }, skin, { name = "face" })
		add("Head", "rod", { 0, -0.012, 0 }, { 0.196, 0.09, 0.196 }, INK)
	end,
	hood = function(add, c)
		add("Head", "ball", { 0, 0.185, -0.034 }, { 0.372, 0.42, 0.372 }, c)
		add("UpperTorso", "ball", { 0, 0.245, -0.03 }, { 0.29, 0.13, 0.25 }, shade(c, -0.12))
	end,
	cap = function(add, c)
		add("Head", "ball", { 0, 0.235, -0.03 }, { 0.316, 0.2, 0.3 }, hex("#5b3a22"))
		add("Head", "ball", { 0, 0.3, -0.006 }, { 0.326, 0.21, 0.334 }, c)
		add("Head", "block", { 0, 0.292, 0.185 }, { 0.19, 0.016, 0.13 }, shade(c, -0.1), { turn = { 8, 0, 0 } })
	end,
	beanie = function(add, c)
		add("Head", "ball", { 0, 0.3, -0.008 }, { 0.332, 0.25, 0.338 }, INK)
		add("Head", "rod", { 0, 0.284, -0.008 }, { 0.338, 0.062, 0.344 }, CHARCOAL)
	end,
	bucket = function(add, c)
		add("Head", "ball", { 0, 0.25, -0.02 }, { 0.312, 0.16, 0.31 }, BLACK)
		add("Head", "rod", { 0, 0.345, -0.004 }, { 0.286, 0.11, 0.296 }, c)
		add("Head", "rod", { 0, 0.29, 0 }, { 0.44, 0.022, 0.45 }, shade(c, -0.08))
	end,
	parka = function(add, c)
		add("Head", "ball", { 0, 0.192, -0.05 }, { 0.392, 0.43, 0.36 }, c)
		add("Head", "ball", { 0, 0.182, 0.066 }, { 0.414, 0.44, 0.115 }, PELT, { material = Enum.Material.Fabric })
	end,
	trim = function(add)
		add("Head", "ball", { 0, 0.284, -0.022 }, { 0.316, 0.204, 0.318 }, BLACK)
		add("UpperTorso", "rod", { 0, 0.215, 0.03 }, { 0.196, 0.014, 0.2 }, GOLD, { turn = { 24, 0, 0 }, shine = 0.2 })
	end,
	hoops = function(add)
		add("Head", "ball", { 0, 0.215, -0.024 }, { 0.316, 0.312, 0.312 }, BLACK)
		add("Head", "ball", { 0, 0.392, -0.07 }, { 0.12, 0.11, 0.12 }, BLACK)
		for _, side in { -1, 1 } do
			add("Head", "rod", { side * 0.156, 0.098, 0 }, { 0.007, 0.06, 0.06 }, GOLD, { along = "x", small = true, shine = 0.2 })
		end
	end,
	helmet = function(add, c)
		add("Head", "ball", { 0, 0.292, -0.026 }, { 0.392, 0.31, 0.4 }, hex("#f5f0e4"), { shine = 0.08 })
		add("Head", "ball", { 0, 0.19, -0.088 }, { 0.386, 0.36, 0.27 }, hex("#f5f0e4"), { shine = 0.08 })
		add("Head", "ball", { 0, 0.3, -0.03 }, { 0.11, 0.312, 0.412 }, c, { shine = 0.08 })
	end,
	pigeon = function(add)
		add("Head", "ball", { 0, 0.18, -0.002 }, { 0.336, 0.39, 0.348 }, hex("#8d97b0"))
		add("Head", "ball", { 0, 0.02, 0 }, { 0.24, 0.13, 0.24 }, hex("#4a8a72"))
		add("Head", "ball", { 0, 0.142, 0.2 }, { 0.052, 0.05, 0.13 }, hex("#e39a3a"))
	end,
	nan = function(add)
		add("Head", "ball", { 0, 0.25, -0.026 }, { 0.324, 0.24, 0.314 }, hex("#d0578c"))
		for i, at in { { 0, 0.372, 0.04 }, { 0, 0.392, -0.05 }, { 0, 0.336, -0.13 } } do
			add("Head", "rod", at, { if i == 2 then 0.24 else 0.2, 0.072, 0.072 }, hex("#ff94bd"), { along = "x" })
		end
		for _, side in { -1, 1 } do
			add("Head", "rod", { side * 0.158, 0.262, -0.02 }, { 0.066, 0.14, 0.066 }, hex("#ff94bd"))
		end
	end,
	gaffer = function(add)
		add("Head", "ball", { 0, 0.232, -0.03 }, { 0.316, 0.2, 0.3 }, GREY)
		add("Head", "ball", { 0, 0.33, 0.012 }, { 0.344, 0.13, 0.388 }, TWEED)
		add("Head", "ball", { 0, 0.112, 0.146 }, { 0.128, 0.036, 0.044 }, hex("#ece7e2"))
	end,
	turban = function(add, c)
		add("Head", "ball", { 0, 0.286, -0.008 }, { 0.372, 0.16, 0.378 }, c)
		add("Head", "ball", { 0, 0.342, -0.008 }, { 0.362, 0.16, 0.366 }, shade(c, 0.07))
		add("Head", "ball", { 0, 0.392, -0.012 }, { 0.3, 0.12, 0.3 }, c)
		add("Head", "ball", { 0, 0.07, 0.036 }, { 0.262, 0.19, 0.232 }, BLACK)
	end,
	kurta = function(add)
		add("Head", "ball", { 0, 0.284, -0.022 }, { 0.316, 0.204, 0.318 }, BLACK)
		add("Head", "ball", { 0, 0.058, 0.04 }, { 0.236, 0.15, 0.21 }, hex("#33231d"))
	end,
	thobe = function(add)
		add("Head", "ball", { 0, 0.235, -0.03 }, { 0.316, 0.2, 0.3 }, hex("#33231d"))
		add("Head", "rod", { 0, 0.325, -0.008 }, { 0.306, 0.1, 0.312 }, hex("#fbf7ee"))
		add("Head", "ball", { 0, 0.374, -0.008 }, { 0.306, 0.07, 0.312 }, hex("#e9e2d2"))
		add("Head", "ball", { 0, 0.058, 0.038 }, { 0.246, 0.16, 0.22 }, hex("#33231d"))
	end,
	hijab = function(add, c)
		add("Head", "ball", { 0, 0.182, -0.034 }, { 0.366, 0.412, 0.366 }, c)
		add("Head", "ball", { 0, 0.0, 0.012 }, { 0.262, 0.2, 0.262 }, c)
		add("UpperTorso", "ball", { 0, 0.2, 0.01 }, { 0.37, 0.19, 0.3 }, shade(c, -0.08))
	end,
	auntie = function(add)
		add("Head", "ball", { 0, 0.225, -0.028 }, { 0.32, 0.3, 0.308 }, hex("#2c2422"))
		add("Head", "ball", { 0, 0.14, -0.17 }, { 0.11, 0.12, 0.1 }, hex("#2c2422"))
	end,
	adeer = function(add, c)
		add("Head", "ball", { 0, 0.235, -0.03 }, { 0.316, 0.2, 0.3 }, GREY)
		add("Head", "rod", { 0, 0.335, -0.006 }, { 0.308, 0.105, 0.314 }, hex("#f4ead2"))
		add("Head", "rod", { 0, 0.3, -0.006 }, { 0.314, 0.026, 0.32 }, HENNA)
		add("Head", "ball", { 0, 0.062, 0.04 }, { 0.24, 0.16, 0.22 }, HENNA)
		add("UpperTorso", "ball", { 0, 0.24, 0.015 }, { 0.27, 0.1, 0.25 }, c)
	end,
}

--- Eyes, brows, nose and mouth: where they are at rest, on the head's own axes. s = -1 is the right side of the person.
local EYE = { x = 0.0545, y = 0.202, z = 0.116 }

local function face(add, look, skin, dark)
	local lip = if dark then hex("#4f2a26") else hex("#8a463d")
	for _, s in { -1, 1 } do
		add("Head", "ball", { s * EYE.x, EYE.y, EYE.z }, { 0.09, 0.098, 0.08 }, if look == "pigeon" then hex("#f2a03d") else hex("#fbfaf6"), { small = true, eye = "white" })
		add("Head", "ball", { s * EYE.x, EYE.y, EYE.z + 0.036 }, { 0.038, 0.042, 0.02 }, hex("#17141f"), { small = true, eye = "pupil" })
	end
	if look == "pigeon" then
		return
	end
	local brow = LOOKS[look].hair or PLAIN.hair
	for _, s in { -1, 1 } do
		add("Head", "block", { s * 0.057, 0.2635, 0.136 }, { 0.064, 0.0135, 0.022 }, if look == "gaffer" or look == "nan" or look == "adeer" then hex("#cfc9c4") else brow, { small = true, turn = { 0, s * 21, s * 5 }, eye = "brow", side = s })
	end
	if look ~= "bally" then
		add("Head", "ball", { 0, 0.146, 0.156 }, { 0.056, 0.05, 0.056 }, shade(skin, -0.07), { small = true })
		add("Head", "ball", { 0, 0.081, 0.134 }, { 0.078, 0.017, 0.026 }, lip, { small = true, eye = "mouth" })
	end
end

local SIDES = { { name = "Right", s = -1 }, { name = "Left", s = 1 } }

local function body(add, w, skin)
	local coat, top, sleeves = w.coat, w.top, w.sleeves
	local yoke = w.yoke or top
	local puffy = coat == "puffer" or coat == "gilet"
	add("Neck", "rod", { 0, 0.03, 0 }, { 0.112, 0.15, 0.112 }, skin, { shadow = false })
	if puffy then
		-- Rings of down, one on the other.
		add("Spine", "ball", { 0, -0.05, 0 }, { 0.35, 0.165, 0.272 }, top)
		add("Spine", "ball", { 0, 0.045, 0 }, { 0.376, 0.165, 0.29 }, shade(top, -0.05))
		add("UpperTorso", "ball", { 0, 0.02, 0 }, { 0.394, 0.17, 0.3 }, top)
		add("UpperTorso", "ball", { 0, 0.112, 0 }, { 0.4, 0.17, 0.296 }, shade(yoke, -0.05))
		add("UpperTorso", "ball", { 0, 0.188, 0 }, { 0.352, 0.16, 0.264 }, yoke)
		if w.collar ~= false then
			add("UpperTorso", "rod", { 0, 0.262, 0.004 }, { 0.2, 0.07, 0.196 }, yoke)
		end
	else
		add("Spine", "ball", { 0, -0.012, 0 }, { 0.342, 0.33, 0.252 }, top)
		add("UpperTorso", "ball", { 0, 0.062, 0 }, { 0.388, 0.4, 0.268 }, top)
		add("UpperTorso", "rod", { 0, 0.25, 0.004 }, { 0.18, 0.055, 0.176 }, shade(top, -0.12))
		if coat == "jacket" then
			add("LowerTorso", "ball", { 0, 0.024, 0 }, { 0.356, 0.19, 0.268 }, shade(top, -0.08))
		end
	end
	add("LowerTorso", "ball", { 0, -0.02, 0 }, { 0.322, 0.25, 0.236 }, if w.gown then w.cloth else w.legs)
	for _, side in SIDES do
		local n = side.name
		local upper, lower = BONE[`{n}UpperArm`].long, BONE[`{n}LowerArm`].long
		local thigh, shin = BONE[`{n}UpperLeg`].long, BONE[`{n}LowerLeg`].long
		local dim = shade(sleeves, -0.05)
		if coat == "puffer" then
			add(`{n}UpperArm`, "ball", { 0, -0.015, 0 }, { 0.156, 0.16, 0.158 }, if w.yoke then w.yoke else sleeves)
			add(`{n}UpperArm`, "ball", { 0, -0.115, 0 }, { 0.142, 0.158, 0.146 }, sleeves)
			add(`{n}UpperArm`, "ball", { 0, -0.21, 0 }, { 0.136, 0.156, 0.14 }, dim)
			add(`{n}LowerArm`, "ball", { 0, -0.05, 0 }, { 0.132, 0.156, 0.136 }, sleeves)
			add(`{n}LowerArm`, "ball", { 0, -0.145, 0 }, { 0.122, 0.156, 0.126 }, dim)
			add(`{n}LowerArm`, "rod", { 0, -lower + 0.045, 0 }, { 0.09, 0.06, 0.09 }, if w.yoke then w.yoke else shade(sleeves, -0.12))
		else
			add(`{n}UpperArm`, "ball", { 0, -0.008, 0 }, { 0.134, 0.14, 0.138 }, sleeves)
			add(`{n}UpperArm`, "rod", { 0, -upper / 2, 0 }, { 0.112, upper, 0.112 }, sleeves)
			add(`{n}LowerArm`, "ball", { 0, 0, 0 }, { 0.112, 0.112, 0.112 }, sleeves)
			add(`{n}LowerArm`, "rod", { 0, -lower / 2 + 0.012, 0 }, { 0.1, lower - 0.02, 0.1 }, sleeves)
			add(`{n}LowerArm`, "rod", { 0, -lower + 0.032, 0 }, { 0.086, 0.044, 0.086 }, shade(sleeves, -0.16), { small = true })
		end
		-- A hand: palm, two rows of fingers that close round what it holds, and a thumb.
		add(`{n}Hand`, "ball", { 0, -0.052, 0 }, { 0.056, 0.13, 0.1 }, skin)
		add(`{n}Middle1`, "block", { 0, -0.02, -0.008 }, { 0.03, 0.05, 0.092 }, skin, { small = true })
		add(`{n}Middle2`, "block", { 0, -0.026, -0.008 }, { 0.027, 0.062, 0.086 }, shade(skin, -0.05), { small = true })
		add(`{n}Thumb2`, "ball", { 0, -0.02, 0 }, { 0.036, 0.09, 0.036 }, skin, { small = true })
		if w.gown then
			local long = w.gown == "ankle"
			add(`{n}UpperLeg`, "ball", { -side.s * 0.02, -0.13, 0 }, { 0.262, 0.5, 0.272 }, w.cloth)
			if long then
				add(`{n}UpperLeg`, "rod", { -side.s * 0.012, -0.31, 0 }, { 0.226, 0.22, 0.24 }, shade(w.cloth, -0.05))
				add(`{n}LowerLeg`, "ball", { -side.s * 0.01, 0, 0 }, { 0.226, 0.2, 0.24 }, shade(w.cloth, -0.05))
				add(`{n}LowerLeg`, "rod", { -side.s * 0.01, -0.18, 0 }, { 0.232, 0.36, 0.246 }, w.cloth)
			else
				add(`{n}UpperLeg`, "rod", { -side.s * 0.014, -0.305, 0 }, { 0.232, 0.17, 0.246 }, shade(w.cloth, -0.07))
				add(`{n}LowerLeg`, "ball", { 0, 0, 0 }, { 0.128, 0.128, 0.128 }, w.legs)
				add(`{n}LowerLeg`, "rod", { 0, -shin / 2 + 0.03, 0 }, { 0.112, shin - 0.06, 0.112 }, w.legs)
			end
		else
			add(`{n}UpperLeg`, "ball", { 0, -0.02, 0 }, { 0.168, 0.2, 0.184 }, w.legs)
			add(`{n}UpperLeg`, "rod", { 0, -thigh / 2 - 0.01, 0 }, { 0.148, thigh - 0.02, 0.156 }, w.legs)
			add(`{n}LowerLeg`, "ball", { 0, 0, 0 }, { 0.146, 0.146, 0.152 }, w.legs)
			add(`{n}LowerLeg`, "rod", { 0, -shin / 2 + 0.03, 0 }, { 0.128, shin - 0.06, 0.134 }, w.legs)
		end
		add(`{n}Foot`, "ball", { 0, -0.008, 0.045 }, { 0.106, 0.116, 0.27 }, w.shoes)
		add(`{n}Foot`, "block", { 0, -0.054, 0.05 }, { 0.092, 0.03, 0.236 }, w.sole)
	end
end

-- ---------------------------------------------------------------- where a body comes apart

--- For each part that can come off: the bone it begins with and the bone it hung from, and where on each of them the lid goes. The
--- lids stand a little further out than the joint, or the round ends of sleeves and trousers would hide them.
local CUTS = {}
do
	local PART = Constants.PART
	CUTS[PART.HEAD] = { wide = 0.1, from = "Head", top = { 0, 0, 0 }, on = "Neck", at = { 0, 0.1, 0 }, along = "y" }
	for i, side in { "Right", "Left" } do
		local s = if i == 1 then -1 else 1
		local arm, thigh = if i == 1 then PART.ARM_R else PART.ARM_L, if i == 1 then PART.THIGH_R else PART.THIGH_L
		local upper, lower, leg, shin = `{side}UpperArm`, `{side}LowerArm`, `{side}UpperLeg`, `{side}LowerLeg`
		CUTS[arm] = { wide = 0.118, from = upper, top = { 0, 0.052, 0 }, on = "UpperTorso", at = { s * 0.168, 0.182, 0 }, along = "x" }
		CUTS[arm + 1] = { wide = 0.1, from = lower, top = { 0, 0.04, 0 }, on = upper, at = { 0, -BONE[upper].long - 0.022, 0 }, along = "y" }
		CUTS[thigh] = { wide = 0.15, from = leg, top = { 0, 0.068, 0 }, on = "LowerTorso", at = { s * 0.1, -0.112, 0 }, along = "y" }
		CUTS[thigh + 1] = { wide = 0.13, from = shin, top = { 0, 0.055, 0 }, on = leg, at = { 0, -BONE[leg].long - 0.008, 0 }, along = "y" }
	end
end

-- ---------------------------------------------------------------- one person

local Person = {}
Person.__index = Person

local function resolve(v, own: Color3)
	return if v == "own" then own else v
end

--- f: somebody in the view (color, hat, skin), gore: "off", "mild" or "real" (see settings).
function People.new(f, parent, gore: string)
	local own = hex(Constants.COLORS[f.color].hex)
	local skin = hex(Constants.SKINS[f.skin])
	local key = Constants.HATS[f.hat].key
	local w = {}
	for k, v in PLAIN do
		w[k] = resolve(v, own)
	end
	for k, v in LOOKS[key] or {} do
		w[k] = resolve(v, own)
	end
	local model = Instance.new("Model")
	model.Name = if f.name ~= "" then f.name else "Somebody"
	local self = setmetatable({
		model = model, parent = parent, here = true, state = Figure.newFigure(), gore = gore, hat = f.hat, pieces = {}, eyes = {}, bones = {}, off = 0, lids = {}, stains = {}, stained = 0, marked = -1,
	}, Person)
	local function add(bone, kind, at, size, color, o)
		local more = o or {}
		self:_piece(bone, kind, at, size, color, more)
	end
	body(add, w, skin)
	add("Head", "ball", { 0, 0.175, 0.002 }, { 0.304, 0.362, 0.315 }, skin, { name = "face" })
	if w.ears then
		for _, s in { -1, 1 } do
			add("Head", "ball", { s * 0.151, 0.172, -0.012 }, { 0.034, 0.078, 0.052 }, skin, { small = true })
		end
	end
	HEADS[key](add, own, skin)
	face(add, key, skin, f.skin >= 3)
	model.Parent = parent
	return self
end

function Person:_piece(bone, kind, at, size, color, o)
	local b = BONE[bone]
	local frame = self.bones[bone]
	if frame == nil then
		frame = { o = b.o, at = CFrame.new() }
		self.bones[bone] = frame
	end
	local part, turn = Parts.make(kind, size, color, { along = o.along, material = o.material, clear = o.clear, shine = o.shine, shadow = not o.small and o.shadow ~= false, name = o.name or bone })
	local piece = { part = part, frame = frame, at = Parts.place(at[1], at[2], at[3], o.turn) * turn, body = b.part, color = color }
	table.insert(self.pieces, piece)
	if o.eye then
		-- These move on the face: the place at rest, without the turn, is kept.
		table.insert(self.eyes, { kind = o.eye, piece = piece, at = at, turn = turn, side = o.side or 0, tilt = o.turn })
	end
	part.Parent = self.model
	return piece
end

--- Every bone to its place: out has twelve numbers for each.
function Person:_bones(out)
	for _, b in self.bones do
		local o = b.o
		b.at = CFrame.new(out[o + 9] * STUDS, out[o + 10] * STUDS, out[o + 11] * STUDS, out[o], out[o + 1], out[o + 2], out[o + 3], out[o + 4], out[o + 5], out[o + 6], out[o + 7], out[o + 8])
	end
end

--- For whoever nobody plays: how they stand is known already. out: as figure.js has it, twelve numbers a bone.
function Person:stand(out)
	self:_bones(out)
	for _, piece in self.pieces do
		Parts.move(piece.part, piece.frame.at * piece.at)
	end
end

--- The same pose once more, but all of it so far away from where stand() put it.
function Person:shift(way: Vector3)
	for _, piece in self.pieces do
		Parts.move(piece.part, piece.frame.at * piece.at + way)
	end
end

--- Where a bone is, by its name.
function Person:bone(name: string): CFrame
	return self.bones[name].at
end

--- Every frame. f: the person as the view has them, view: with dt and ground.
function Person:update(f, view)
	-- As with real people (body.luau, _due): whoever is far away, behind the camera or behind a house needs no new pose in every frame.
	local eye = workspace.CurrentCamera.CFrame
	local to = Vector3.new(f.pos[0], f.pos[1], f.pos[2]) * STUDS - eye.Position
	local every = if f.hidden or to.Magnitude > 4 * STUDS and to.Unit:Dot(eye.LookVector) < -0.2 then 12 elseif to.Magnitude > 30 * STUDS then 4 elseif to.Magnitude > 15 * STUDS then 2 else 1
	self.turn, self.late = (self.turn or 11) + 1, (self.late or 0) + view.dt
	self.posed = self.turn % every == 0
	if not self.posed then
		return
	end
	Figure.figure(f, OUT, self.state, math.min(self.late, 0.25), view.ground)
	self.late = 0
	if f.off ~= self.off then
		self:_cut(f.off)
	end
	self:_face()
	self:_bones(OUT)
	-- A broken bone does not bend here, but it points from joint to joint: a hand hangs on its arm.
	local bend = f.feel and f.feel.bend
	for i, name in if bend then LONG else {} do
		if bend[i - 1] >= 0.01 then
			local b, h, o = self.bones[name], self.state.halves, i * 12 - 12
			local long = JOINTS[i]
			local y = b.at.Position - Vector3.new(h[o + 9] - h[o + 1] * long, h[o + 10] - h[o + 4] * long, h[o + 11] - h[o + 7] * long) * STUDS
			local x = y:Cross(b.at.ZVector).Unit
			b.at = CFrame.fromMatrix(b.at.Position, x, y.Unit, x:Cross(y).Unit)
		end
	end
	local move = Parts.move
	for _, piece in self.pieces do
		move(piece.part, piece.frame.at * piece.at)
	end
	self:_glow(f)
end

--- Eyes look where the person looks and blink, brows go down for a blow and up in pain, the mouth opens: all of it by moving parts.
function Person:_face()
	local now = self.state.face
	local side, up, shut, open, frown, pain = now[0], now[1], math.max(now[2], now[3]), now[4], now[5], now[6]
	for _, e in self.eyes do
		local x, y, z = e.at[1], e.at[2], e.at[3]
		if e.kind == "white" then
			-- An eye closes by sinking into the head.
			z -= math.clamp(shut, 0, 1) * 0.03
			e.piece.at = Parts.place(x, y, z)
		elseif e.kind == "pupil" then
			z -= math.clamp(shut, 0, 1) * 0.034
			e.piece.at = Parts.place(x + math.clamp(side, -0.6, 0.6) * 0.036, y + math.clamp(up, -0.5, 0.5) * 0.04, z - math.abs(side) * 0.008)
		elseif e.kind == "brow" then
			local t = e.tilt
			e.piece.at = Parts.place(x, y - frown * 0.011 + pain * 0.008, z, { t[1], t[2], t[3] + e.side * (frown * 16 - pain * 20) })
		elseif e.kind == "mouth" then
			-- A mouth that opens comes forward and down a little, so more of it shows.
			e.piece.at = Parts.place(x, y - open * 0.008, z + open * 0.007, { open * 25, 0, 0 })
		end
	end
end

--- The coat of light of somebody who has just come back, and of somebody who is hyped.
function Person:_glow(f)
	local want = if f.protect and not f.away then "safe" elseif f.hyped > 0 then "hyped" else nil
	if want == self.glows then
		return
	end
	self.glows = want
	if want and self.light == nil then
		local light = Instance.new("Highlight")
		light.DepthMode = Enum.HighlightDepthMode.Occluded
		light.Adornee = self.model
		light.Parent = self.model
		self.light = light
	end
	if want then
		self.light.FillColor = if want == "safe" then hex("#ffffff") else hex("#ffcf4a")
		self.light.OutlineColor = self.light.FillColor
		self.light.FillTransparency = if want == "safe" then 0.7 else 0.88
		self.light.OutlineTransparency = 0.3
	end
	if self.light then
		self.light.Enabled = want ~= nil
	end
end

--- Something came off, or everything is back: both sides of a cut get a lid.
function Person:_cut(off: number)
	self.off = off
	for part, c in CUTS do
		local cut = bit32.band(off, bit32.lshift(1, part)) ~= 0
		local lids = self.lids[part]
		if cut and lids == nil then
			lids = {}
			self.lids[part] = lids
			local dummy = self.gore == "off"
			local w = c.wide
			local function lid(bone, at, along, reach)
				local function disc(size, color, thick)
					local d = if along == "x" then { thick, size, size } else { size, thick, size }
					table.insert(lids, self:_piece(bone, "rod", at, d, color, { along = along, name = "cut", small = true }))
				end
				disc(w, if dummy then DUMMY else FLESH, reach)
				-- What is inside only shows at the level for adults.
				if self.gore == "real" then
					disc(w * 0.36, BONE_WHITE, reach + 0.012)
				end
			end
			lid(c.on, c.at, c.along, 0.036)
			lid(c.from, c.top, "y", 0.03)
		elseif not cut and lids then
			for _, piece in lids do
				self:_drop(piece)
			end
			self.lids[part] = nil
		end
	end
	if off == 0 then
		for _, piece in self.stains do
			self:_drop(piece)
		end
		self.stains, self.stained = {}, 0
	end
end

function Person:_drop(piece)
	table.remove(self.pieces, table.find(self.pieces, piece))
	piece.part:Destroy()
end

--- Bones on which a stain of blood stays, by part of the body.
local WHERE = { [0] = "Head", "UpperTorso", "LowerTorso", "RightUpperArm", "RightLowerArm", "LeftUpperArm", "LeftLowerArm", "RightUpperLeg", "RightLowerLeg", "LeftUpperLeg", "LeftLowerLeg" }

--- Is what covers this part of the body worn for faith? Then no blood is ever to be seen on it. A gown reaches from the neck to the ankles.
local function spared(hat: number, part: number): boolean
	local outfit = Wear.outfitOf(hat)
	local function faith(slot: number): boolean
		return Wear.PIECES[outfit[slot].id].faith == true
	end
	return if part == 0 then faith(0) elseif part == 2 or part >= 7 then faith(1) or faith(2) else faith(1)
end

--- A blow that drew blood: where it went in, a mark stays on the clothes until the round is over. p: place in metres, list from 0.
function Person:stain(part: number, p, dmg: number?)
	if self.gore == "off" or WHERE[part] == nil or spared(self.hat, part) then
		return
	end
	local frame = self.bones[WHERE[part]]
	local at = frame.at:PointToObjectSpace(Vector3.new(p[0] * STUDS, p[1] * STUDS, p[2] * STUDS))
	-- Along the middle of the part as far as it was hit, but out on the skin: a blow is told where the bone is.
	local out = Vector3.new(at.X, 0, at.Z)
	local reach = (if part <= 2 then 0.13 else 0.055) * STUDS
	local way = if out.Magnitude > 0.02 then out.Unit else Vector3.new(0, 0, 1)
	local place = CFrame.new(way.X * reach, at.Y, way.Z * reach * (if part <= 2 then 0.85 else 1))
	if #self.stains < STAINS then
		table.insert(self.stains, self:_piece(WHERE[part], "ball", { 0, 0, 0 }, { 0.072, 0.085, 0.072 }, STAIN, { small = true, name = "blood" }))
		self.stained = #self.stains
	else
		self.stained = self.stained % STAINS + 1
	end
	local piece = self.stains[self.stained]
	piece.frame = frame
	piece.body = part
	piece.dmg = dmg
	piece.at = place
end

--- Where the blood is: { part, p, dmg }, p in metres, a list from 0. For the real body that takes over.
function Person:stained_at()
	local list = {}
	for i, piece in self.stains do
		local p = (piece.frame.at * piece.at).Position / STUDS
		list[i] = { part = piece.body, p = { [0] = p.X, p.Y, p.Z }, dmg = piece.dmg }
	end
	return list
end

--- Takes them out of the picture, or puts them back.
function Person:show(yes: boolean)
	if yes ~= self.here then
		self.here = yes
		self.model.Parent = if yes then self.parent else nil
	end
end

--- Lights up the part one is aiming at, or none (-1). Colours are only written when it changes.
function Person:mark(part: number)
	if part == self.marked then
		return
	end
	for _, piece in self.pieces do
		if piece.body == part then
			piece.part.Color = piece.color:Lerp(Color3.new(1, 1, 1), 0.3)
		elseif piece.body == self.marked then
			piece.part.Color = piece.color
		end
	end
	self.marked = part
end

function Person:destroy()
	self.model:Destroy()
end

People.BONE = BONE

return People
