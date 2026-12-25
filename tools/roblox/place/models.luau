-- Asset ids of real models, for the day when they are uploaded: a list to be filled in, which nothing reads yet. Until then everybody
-- sees the plain parts of people.luau, arms.luau and arena.luau. Where a model has to plug in: docs/ROBLOX.md, "Real models instead of
-- plain parts".
--
--   people   what `node tools/people/build.mjs --roblox <folder>` writes: one skinned model for each look (a key of HATS)
--   weapons  what `node tools/roblox/scenery.mjs weapons <folder>` writes: one model for each key of WEAPONS
--   maps     what `node tools/roblox/scenery.mjs <map> <folder>` writes: one model for each key of MAPS
return {
	people = {
		-- turban = 1234567890,
	},
	weapons = {
		-- bat = 1234567890,
	},
	maps = {
		-- estate = 1234567890,
	},
}
