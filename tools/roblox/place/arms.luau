--!nonstrict
-- The weapons, out of a few plain parts each. The origin is the grip of the main hand, z runs to the tip or muzzle, +y is the back of
-- a blade and -y its edge: the same axes as in ReplicatedStorage.Shared.weapons, so a weapon lies in the hand where the rules have it.
local Shared = script.Parent.Parent.Shared
local Weapons = require(Shared.weapons)
local Parts = require(script.Parent.parts)

local Arms = {}

local hex = Parts.color
local STEEL, BRIGHT, IRON, BLUED = hex("#b3b7bc"), hex("#d6d9dd"), hex("#54575c"), hex("#2e3137")
local BRASS, WOOD, PALE, RED, GRIP = hex("#c49a4c"), hex("#7b4a2a"), hex("#b98a55"), hex("#a8282d"), hex("#26242b")
local METAL = Enum.Material.Metal

local function shiny(o)
	local t = o or {}
	t.material = METAL
	t.shine = t.shine or 0.12
	return t
end
local function rod(o)
	local t = o or {}
	t.along = "z"
	return t
end
-- A wedge rises towards its back. Turned over it is the point of a blade: straight along the back, the edge coming up to it.
local POINT = { 180, 0, 0 }

local MADE = {
	knife = {
		{ "block", { 0, 0, -0.056 }, { 0.026, 0.036, 0.13 }, GRIP },
		{ "block", { 0, 0, 0.014 }, { 0.024, 0.044, 0.016 }, STEEL, shiny() },
		{ "block", { 0, 0, 0.12 }, { 0.006, 0.05, 0.2 }, BRIGHT, shiny() },
		{ "wedge", { 0, 0, 0.28 }, { 0.006, 0.05, 0.12 }, BRIGHT, shiny({ turn = POINT }) },
	},
	sword = {
		{ "rod", { 0, 0, -0.066 }, { 0.034, 0.034, 0.268 }, GRIP, rod() },
		{ "rod", { 0, 0, 0.072 }, { 0.078, 0.078, 0.012 }, BRASS, rod(shiny()) },
		{ "block", { 0, 0, 0.476 }, { 0.007, 0.034, 0.8 }, BRIGHT, shiny({ shine = 0.2 }) },
		{ "wedge", { 0, 0, 0.918 }, { 0.007, 0.034, 0.084 }, BRIGHT, shiny({ turn = POINT, shine = 0.2 }) },
	},
	axe = {
		{ "rod", { 0, 0, 0.18 }, { 0.039, 0.039, 1.2 }, hex("#d9a62e"), rod() },
		{ "block", { 0, -0.03, 0.772 }, { 0.038, 0.13, 0.082 }, RED },
		{ "wedge", { 0, -0.128, 0.772 }, { 0.022, 0.09, 0.15 }, RED },
		{ "block", { 0, -0.182, 0.772 }, { 0.01, 0.024, 0.172 }, BRIGHT, shiny() },
		{ "wedge", { 0, 0.07, 0.772 }, { 0.026, 0.09, 0.05 }, RED },
	},
	pike = {
		{ "rod", { 0, 0, 0.3 }, { 0.028, 0.028, 2.04 }, hex("#23332c"), rod({ material = METAL }) },
		{ "ball", { 0, 0, 1.31 }, { 0.056, 0.056, 0.05 }, BRASS, shiny() },
		{ "block", { 0, 0.02, 1.4 }, { 0.016, 0.034, 0.15 }, hex("#23332c"), { material = METAL, turn = { -8, 0, 0 } } },
		{ "wedge", { 0, 0, 1.48 }, { 0.016, 0.05, 0.14 }, STEEL, shiny({ turn = POINT }) },
	},
	bat = {
		{ "ball", { 0, 0, -0.292 }, { 0.05, 0.05, 0.026 }, GRIP },
		{ "rod", { 0, 0, -0.13 }, { 0.03, 0.03, 0.32 }, GRIP, rod() },
		{ "rod", { 0, 0, 0.1 }, { 0.042, 0.042, 0.16 }, STEEL, rod(shiny()) },
		{ "rod", { 0, 0, 0.345 }, { 0.064, 0.064, 0.35 }, STEEL, rod(shiny()) },
		{ "ball", { 0, 0, 0.518 }, { 0.064, 0.064, 0.044 }, BLUED },
	},
	umbrella = {
		{ "rod", { 0, 0, -0.05 }, { 0.026, 0.026, 0.17 }, WOOD, rod() },
		{ "ball", { 0, -0.024, -0.138 }, { 0.03, 0.074, 0.03 }, WOOD },
		{ "ball", { 0, 0, 0.36 }, { 0.078, 0.078, 0.64 }, hex("#8c2f55") },
		{ "rod", { 0, 0, 0.2 }, { 0.074, 0.074, 0.05 }, hex("#5f1f3a"), rod() },
		{ "rod", { 0, 0, 0.77 }, { 0.014, 0.014, 0.18 }, STEEL, rod(shiny()) },
	},
	trimmer = {
		{ "block", { 0, -0.05, 0.18 }, { 0.15, 0.17, 0.25 }, hex("#e2701f") },
		{ "rod", { 0, 0.02, 0 }, { 0.034, 0.034, 0.2 }, GRIP, rod() },
		{ "block", { 0, 0.055, 0.14 }, { 0.19, 0.03, 0.03 }, GRIP },
		{ "block", { 0.03, -0.02, 0.46 }, { 0.03, 0.07, 0.36 }, IRON },
		{ "rod", { 0, -0.02, 0.69 }, { 0.012, 0.34, 0.34 }, STEEL, { along = "x", material = METAL } },
		{ "rod", { 0, -0.02, 0.69 }, { 0.03, 0.08, 0.08 }, BLUED, { along = "x" } },
	},
	pistol = {
		{ "block", { 0, -0.046, -0.018 }, { 0.03, 0.11, 0.046 }, WOOD, { turn = { 14, 0, 0 } } },
		{ "block", { 0, 0.024, 0.045 }, { 0.026, 0.05, 0.12 }, BLUED, shiny() },
		{ "rod", { 0, 0.018, 0.05 }, { 0.05, 0.05, 0.054 }, IRON, rod(shiny()) },
		{ "rod", { 0, 0.034, 0.18 }, { 0.024, 0.024, 0.16 }, BLUED, rod(shiny()) },
	},
	shotgun = {
		{ "block", { 0, -0.03, -0.1 }, { 0.036, 0.074, 0.2 }, WOOD, { turn = { -10, 0, 0 } } },
		{ "block", { 0, 0.012, 0.05 }, { 0.044, 0.062, 0.14 }, IRON, shiny() },
		{ "rod", { 0.015, 0.024, 0.29 }, { 0.031, 0.031, 0.34 }, BLUED, rod(shiny()) },
		{ "rod", { -0.015, 0.024, 0.29 }, { 0.031, 0.031, 0.34 }, BLUED, rod(shiny()) },
		{ "block", { 0, -0.006, 0.25 }, { 0.056, 0.036, 0.18 }, WOOD },
	},
	smg = {
		{ "block", { 0, 0.02, 0.1 }, { 0.044, 0.062, 0.34 }, BLUED, shiny() },
		{ "block", { 0, -0.05, -0.01 }, { 0.032, 0.11, 0.044 }, GRIP, { turn = { 14, 0, 0 } } },
		{ "block", { 0, -0.09, 0.13 }, { 0.026, 0.17, 0.044 }, IRON, { turn = { -8, 0, 0 } } },
		{ "rod", { 0, 0.024, 0.36 }, { 0.026, 0.026, 0.2 }, BLUED, rod(shiny()) },
		{ "block", { 0, 0.01, -0.2 }, { 0.02, 0.022, 0.2 }, IRON, shiny() },
	},
	musket = {
		{ "block", { 0, -0.012, 0.1 }, { 0.04, 0.056, 0.86 }, WOOD },
		{ "block", { 0, -0.046, -0.36 }, { 0.042, 0.11, 0.16 }, WOOD },
		{ "block", { 0.16, 0.012, 0.62 }, { 0.34, 0.024, 0.026 }, BLUED, shiny({ turn = { 0, 18, 0 } }) },
		{ "block", { -0.16, 0.012, 0.62 }, { 0.34, 0.024, 0.026 }, BLUED, shiny({ turn = { 0, -18, 0 } }) },
		{ "rod", { 0, 0.026, 0.36 }, { 0.01, 0.01, 0.46 }, PALE, rod() },
	},
	machete = {
		{ "block", { 0, 0, -0.056 }, { 0.03, 0.04, 0.16 }, hex("#3f8f3a") },
		{ "block", { 0, 0.004, 0.18 }, { 0.007, 0.074, 0.32 }, IRON, shiny() },
		{ "block", { 0, -0.026, 0.18 }, { 0.008, 0.016, 0.32 }, BRIGHT, shiny() },
		{ "wedge", { 0, 0.004, 0.45 }, { 0.007, 0.074, 0.22 }, IRON, shiny({ turn = POINT }) },
		{ "block", { 0, 0.024, 0.2 }, { 0.009, 0.012, 0.26 }, hex("#5fd24e") },
	},
}

--- A weapon by its number in WEAPON_LIST, or nil for bare hands. It has to be put somewhere with Arms.put().
function Arms.new(id: number, parent)
	local w = Weapons.WEAPON_LIST[id]
	local list = w and MADE[w.key]
	if list == nil then
		return nil
	end
	local group = Parts.group(w.key, list, parent)
	group.id = id
	return group
end

--- p, q: where it is, in metres and as a rotation, both lists from 0.
function Arms.put(group, p, q)
	Parts.carry(group, Parts.at(p, q))
end

Arms.MADE = MADE

return Arms
