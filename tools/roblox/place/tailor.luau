--!native
--!nonstrict
-- Puts any outfit together out of the pieces that tools/roblox/tailor.mjs packed one by one, as the page does it in
-- client/render/people/load.js. What comes out has the form of a whole person of pack.mjs, so that body.luau, wounds.luau and pack.luau
-- take it for one. A look is called by what it is made of, "hood 45.0 21.3 60.2 3.5 4.0": whose face, then a piece and its colour for
-- every slot. The server makes its meshes as soon as somebody wears it, the players' machines paint its picture.
local EncodingService = game:GetService("EncodingService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local Wear = require(Shared.wear)
local Pack = require(script.Parent.pack)

local Tailor = {}

local WIDE = 256 -- dots across the picture of a whole person, as the pieces say
local TOP, LEGS = 1, 2 -- slots, see SLOTS in Shared.wear
local NONE = { bare = true, nothing = true } -- pieces that nobody sees
local KEPT = 48 -- pieces that stay unpacked
local MOST = 40 -- outfits the server keeps; those nobody wears any more go first
local PATIENCE = 90 -- seconds a player's machine waits for one

-- ---------------------------------------------------------------- names

local KEYS = setmetatable({}, { __mode = "k" }) :: any -- outfit -> { hat, its name }

--- The name of an outfit, also when it is just what that look comes in. hat, wear: see Tailor.key.
function Tailor.name(hat: number, wear: any): string
	local words = { Constants.HATS[hat].key }
	for _, o in JS.each(Wear.seen(if wear == nil then Wear.outfitOf(hat) else Wear.readOutfit(wear))) do
		table.insert(words, `{o.id}.{o.color}`)
	end
	return table.concat(words, " ")
end

--- What the look is called that somebody has. hat: a number in HATS, wear: the ten numbers of an outfit (from 0), or nothing for what that look comes in.
function Tailor.key(hat: number, wear: any): string
	local own = Constants.HATS[hat].key
	if wear == nil or wear[0] == nil then
		return own
	end
	local known = KEYS[wear]
	if known and known[1] == hat then
		return known[2]
	end
	local key = Tailor.name(hat, wear)
	if key == Tailor.name(hat, nil) then
		key = own
	end
	KEYS[wear] = { hat, key }
	return key
end

--- So many passers-by there are in the streets, of PASSERS in Shared.crowd.
Tailor.WALKERS = 16

--- Which of them need clothes of their own: whoever would otherwise walk about as somebody else's double. { [number in PASSERS] = who }. Everybody else wears what
-- their look comes in, because every outfit is a mesh and a picture more.
function Tailor.doubles(): { [number]: any }
	local taken, own = {}, {}
	for _, dressed in { false, true } do -- first those who have nothing else
		for i, who in JS.each(require(Shared.crowd).PASSERS) do
			if i < Tailor.WALKERS and (who.wear ~= nil) == dressed then
				if dressed and taken[who.hat] then
					own[i] = who
				end
				taken[who.hat] = true
			end
		end
	end
	return own
end

--- Is this the name of an outfit, and not of one of the looks that pack.mjs packed whole?
local function sewn(key: string): boolean
	return string.find(key, " ", 1, true) ~= nil
end

-- ---------------------------------------------------------------- pieces

local open, order = {}, {}
--- One piece: { name, about, bytes }.
local function piece(pack, name: string)
	local p = open[name]
	if p == nil then
		local told = require(pack.scripts[`wear_{name}`])
		local text = { told.text }
		for i = 2, told.more + 1 do
			text[i] = require(pack.scripts[`wear_{name}_{i}`])
		end
		local bytes = EncodingService:DecompressBuffer(EncodingService:Base64Decode(buffer.fromstring(table.concat(text))), Enum.CompressionAlgorithm.Zstd)
		assert(buffer.len(bytes) == told.about.size, `wear_{name} is broken`)
		-- Of the pictures only the differences are written: from dot to dot, and from green.
		for _, part in told.about.parts do
			local w, all = part.w, part.w * part.h
			for plane = 0, 4 do
				for y = part.picture + plane * all, part.picture + (plane + 1) * all - 1, w do
					local v = buffer.readu8(bytes, y)
					for x = y + 1, y + w - 1 do
						v = (v + buffer.readu8(bytes, x)) % 256
						buffer.writeu8(bytes, x, v)
					end
				end
				Pack.breathe()
			end
			for i = part.picture, part.picture + all - 1 do
				local green = buffer.readu8(bytes, i + all)
				buffer.writeu8(bytes, i, (buffer.readu8(bytes, i) + green) % 256)
				buffer.writeu8(bytes, i + 2 * all, (buffer.readu8(bytes, i + 2 * all) + green) % 256)
			end
		end
		p = { name = name, about = told.about, bytes = bytes }
		open[name] = p
		table.insert(order, name)
		if #order > KEPT then
			open[table.remove(order, 1) :: string] = nil
		end
		Pack.breathe()
	end
	return p
end

--- Does this belong there, in this company? when = { { "hood", { "up" } }, ... }, see `company` in shared/wear.js.
local function holds(when, state): boolean
	for _, w in when or {} do
		if table.find(w[2], state[w[1]]) == nil then
			return false
		end
	end
	return true
end

--- Puts rectangles { w, h } on a strip as low as they go: each gets x and y. Returns how high it gets. Server and players must come to the same.
local function lay(boxes): number
	local todo = table.clone(boxes)
	for i, b in todo do
		b.nr = i
	end
	table.sort(todo, function(a, b)
		if a.h ~= b.h then
			return a.h > b.h
		elseif a.w ~= b.w then
			return a.w > b.w
		end
		return a.nr < b.nr
	end)
	local free, high = { { 0, 0, WIDE, 1e6 } }, 0
	for _, b in todo do
		local to
		for _, f in free do
			if f[3] >= b.w and f[4] >= b.h and (to == nil or f[2] < to[2] or f[2] == to[2] and f[3] < to[3]) then
				to = f
			end
		end
		local x, y = to[1], to[2]
		b.x, b.y = x, y
		high = math.max(high, y + b.h)
		local rest = {}
		for _, f in free do
			local fx, fy, fw, fh = f[1], f[2], f[3], f[4]
			if x >= fx + fw or x + b.w <= fx or y >= fy + fh or y + b.h <= fy then
				table.insert(rest, f)
				continue
			end
			if x > fx then
				table.insert(rest, { fx, fy, x - fx, fh })
			end
			if x + b.w < fx + fw then
				table.insert(rest, { x + b.w, fy, fx + fw - x - b.w, fh })
			end
			if y > fy then
				table.insert(rest, { fx, fy, fw, y - fy })
			end
			table.insert(rest, { fx, y + b.h, fw, fy + fh - y - b.h })
		end
		free = {}
		for i, f in rest do
			local inside = false
			for k, g in rest do
				if k ~= i and g[1] <= f[1] and g[2] <= f[2] and g[1] + g[3] >= f[1] + f[3] and g[2] + g[4] >= f[2] + f[4] and (k < i or g[3] * g[4] > f[3] * f[4]) then
					inside = true
					break
				end
			end
			if not inside then
				table.insert(free, f)
			end
		end
	end
	return math.ceil(high / 4) * 4
end

local function smooth(a: number, b: number, x: number): number
	local t = math.clamp((x - a) / (b - a), 0, 1)
	return t * t * (3 - 2 * t)
end

-- ---------------------------------------------------------------- an outfit

--- Where blood lies on somebody's clothes when nobody can paint it into their picture. Not known for outfits: then there is none, and never any on what is worn for faith.
local CLEAN = {}
for part = 1, 11 do
	CLEAN[part] = table.create(130, 0)
	CLEAN[part][2] = 1
end

--- All numbers of an outfit: { about, lumps } as pack.mjs has them for a whole person. key: from Tailor.key.
local function sew(pack, key: string)
	local index = require(pack.scripts.wear_index)
	WIDE = index.wide
	local box = index.box
	local words = string.split(key, " ")
	local outfit = {}
	for slot = 0, 4 do
		local id, color = string.match(words[slot + 2], "^(%d+)%.(%d+)$")
		outfit[slot] = { id = tonumber(id), color = tonumber(color) }
	end
	local state = Wear.company(outfit)
	local files = {}
	local function take(name: string, slot: number?, dye: string?, faith: boolean?)
		local p = piece(pack, name)
		local f = { name = name, about = p.about, bytes = p.bytes, slot = slot, faith = faith, map = {}, lids = {}, dye = nil :: any }
		if dye then
			local c = Color3.fromHex(dye)
			f.dye = { c.R ^ 2.2, c.G ^ 2.2, c.B ^ 2.2 }
		end
		table.insert(files, f)
		return f
	end
	take(`face-{words[1]}`)
	take("hands")
	local coat, skirt, ride = 0, false, 0 -- how far down a long one hangs over the legs; whether these hang round both legs themselves; what a jacket pushes outwards
	for slot = 0, 4 do
		local what = Wear.PIECES[outfit[slot].id]
		if not NONE[what.key] and not (slot == 0 and state.hat == "none") then
			local cloth = Wear.CLOTH[outfit[slot].color]
			local f = take(Wear.PIECES[what.way].key, slot, if cloth.key == "main" then nil else cloth.hex, what.faith)
			if slot == TOP then
				coat, ride = f.about.hem, f.about.ride
			elseif slot == LEGS then
				skirt = f.about.hem > 0
			end
		end
	end

	-- What is there of each, and where its picture goes.
	local parts, n, most, hem = {}, 0, 0, 0
	for _, f in files do
		if f.about.hem > 0 then
			hem = if hem > 0 then math.min(hem, f.about.hem) else f.about.hem
		end
		for _, p in f.about.parts do
			if holds(p.when, state) then
				table.insert(parts, { file = f, part = p, w = p.w, h = p.h, at = n, x = 0, y = 0 })
				n += p.count
				for _, level in p.levels do
					for _, what in level do
						most += what.count
					end
				end
			end
		end
	end
	local high = lay(parts)

	-- The joints of all of them in one list. Bones have the same name in every piece, whatever moves a face or a cut belongs to one.
	local joints, known, faces, lids = {}, {}, {}, {}
	for _, f in files do
		f.faces = #faces
		for _, by in f.about.face do
			table.insert(faces, by)
		end
	end
	local function joint(f, j: number): number
		local to = f.map[j]
		if to == nil then
			local o = f.about.joints[j]
			to = known[o.name]
			if to == nil then
				local new = table.clone(o)
				if o.face then
					new.face = o.face + f.faces
				elseif o.lid then
					new.lid, new.twin, new.as = f.lids[o.lid], joint(f, o.twin), o.as and joint(f, o.as)
				end
				table.insert(joints, new)
				to = #joints
				known[o.name] = to
			end
			f.map[j] = to
		end
		return to
	end

	--- What of a list of corners is copied as it is, and its joints. from, count: which of the N corners in bytes; to: where they go among n.
	local function copy(into: buffer, n: number, to: number, f, start: number, N: number, from: number, count: number)
		for k = 0, 2 do
			buffer.copy(into, (k * n + to) * 2, f.bytes, start + (k * N + from) * 2, count * 2)
			buffer.copy(into, (6 + k) * n + to, f.bytes, start + (6 + k) * N + from, count)
		end
		for k = 0, 3 do
			local a, b = start + (13 + k) * N + from, (13 + k) * n + to
			for i = 0, count - 1 do
				local j = buffer.readu8(f.bytes, a + i)
				if j > 0 then
					buffer.writeu8(into, b + i, joint(f, j))
				end
			end
			buffer.copy(into, (17 + k) * n + to, f.bytes, start + (17 + k) * N + from, count)
		end
	end

	-- Trousers below a long coat: from its hem upwards they go where the coat goes and are drawn in, so that nothing shows through it.
	local STUD, middle = index.stud, index.middle
	local function height(y: number): number
		return (box[2] + y / 65535 * box[5]) * STUD + middle[2]
	end
	local function drawn(x: number, y: number, z: number): (number, number)
		local s, mid
		if skirt then
			s, mid = 1 - 0.09 * smooth(coat - 0.06, coat + 0.05, y), 0
		else
			s, mid = 1 - 0.24 * smooth(coat + 0.02, coat + 0.13, y) - 0.26 * smooth(0.74, 0.9, y), 0.1 * math.sign(x)
		end
		return mid + (x - mid) * s, z * s
	end
	local function under(into: buffer, n: number, to: number, count: number)
		for i = to, to + count - 1 do
			local y = height(buffer.readu16(into, (n + i) * 2))
			local x = -(box[1] + buffer.readu16(into, i * 2) / 65535 * box[4]) * STUD + middle[1]
			local z = -(box[3] + buffer.readu16(into, (2 * n + i) * 2) / 65535 * box[6]) * STUD + middle[3]
			local nx, nz = drawn(x, y, z)
			buffer.writeu16(into, i * 2, math.clamp(math.round(((middle[1] - nx) / STUD - box[1]) / box[4] * 65535), 0, 65535))
			buffer.writeu16(into, (2 * n + i) * 2, math.clamp(math.round(((middle[3] - nz) / STUD - box[3]) / box[6] * 65535), 0, 65535))
		end
	end

	local body = buffer.create(21 * n + 2 * most)
	for _, u in parts do
		local f, p = u.file, u.part
		local N, bytes = f.about.n, f.bytes
		copy(body, n, u.at, f, 0, N, p.from, p.count)
		for k = 0, 1 do
			local by = if k == 0 then u.w / WIDE else u.h / high
			local plus = (if k == 0 then u.x / WIDE else u.y / high) * 65535 + 0.5
			local a, b = 9 * N + (k * N + p.from) * 2, 9 * n + (k * n + u.at) * 2
			for i = 0, (p.count - 1) * 2, 2 do
				buffer.writeu16(body, b + i, math.min(65535, math.floor(plus + buffer.readu16(bytes, a + i) * by)))
			end
		end
		if coat > 0 and f.slot == LEGS then
			if f.about.under and not skirt then
				for i = 0, p.count - 1 do
					local k = smooth(coat + 0.02, coat + 0.2, height(buffer.readu16(body, (n + u.at + i) * 2)))
					if k > 0 then
						-- As much of the coat's bones as k says, the rest of its own: the four that carry most.
						local share, list = {}, {}
						for c = 0, 3 do
							for _, o in { { 13, 1 - k }, { 21, k } } do
								local j = buffer.readu8(bytes, (o[1] + c) * N + p.from + i)
								local w = buffer.readu8(bytes, (o[1] + 4 + c) * N + p.from + i) * o[2]
								if j > 0 and w > 0 then
									local to = joint(f, j)
									if share[to] == nil then
										share[to] = 0
										table.insert(list, to)
									end
									share[to] += w
								end
							end
						end
						table.sort(list, function(a, b)
							return share[a] > share[b] or share[a] == share[b] and a < b
						end)
						local whole, left = 0, 255
						for c = 1, math.min(4, #list) do
							whole += share[list[c]]
						end
						for c = 4, 1, -1 do
							local w = if list[c] == nil then 0 elseif c == 1 then left else math.round(share[list[c]] / whole * 255)
							left -= w
							buffer.writeu8(body, (12 + c) * n + u.at + i, if w > 0 then list[c] else 0)
							buffer.writeu8(body, (16 + c) * n + u.at + i, w)
						end
					end
				end
			end
			under(body, n, u.at, p.count)
		end
		Pack.breathe()
	end

	-- What one piece does to another, for good: a nose under wool, a hood over a hat, a chain over a jacket.
	local push = { wool = if state.nose == "pressed" then 1 else 0, hat = if state.room == "wide" then 1 else 0, fat = ride }
	for _, u in parts do
		for name, m in u.file.about.push do
			local by = push[name] or 0
			if by ~= 0 then
				for i = 0, m.count - 1 do
					local v = buffer.readu16(u.file.bytes, m.from + i * 2) - u.part.from
					if v >= 0 and v < u.part.count then
						for k = 0, 2 do
							local o = (k * n + u.at + v) * 2
							buffer.writeu16(body, o, math.clamp(math.round(buffer.readu16(body, o) + buffer.readi16(u.file.bytes, m.from + ((k + 1) * m.count + i) * 2) * by), 0, 65535))
						end
					end
				end
			end
		end
	end

	--- A mesh out of triangles that lie in a lump: what pack.mjs says about one.
	local function mesh(from: number, count: number, lump: buffer, n: number, start: number, on)
		if count == 0 then
			return nil
		end
		local least, top = { 65535, 65535, 65535 }, { 0, 0, 0 }
		for i = from, from + count - 1 do
			local v = buffer.readu16(lump, start + i * 2)
			for k = 0, 2 do
				local c = buffer.readu16(lump, (k * n + v) * 2)
				if c < least[k + 1] then
					least[k + 1] = c
				end
				if c > top[k + 1] then
					top[k + 1] = c
				end
			end
		end
		local mid, size, list = {}, {}, {}
		for k = 1, 3 do
			mid[k] = box[k] + (least[k] + top[k]) / 2 / 65535 * box[k + 3]
			size[k] = (top[k] - least[k]) / 65535 * box[k + 3]
		end
		for j in on do
			table.insert(list, j)
		end
		table.sort(list)
		return { from = from, count = count, mid = mid, size = size, joints = list }
	end

	-- Three sizes, skin and clothes for themselves. Triangles that have both go with the skin as soon as the cloth has a colour of its own.
	local levels, at = {}, 0
	local bloody = {} -- where the triangles of the finest size lie that blood may be painted on
	local ceiling = if coat > 0 then ((((if skirt then coat + 0.06 else 0.9) - middle[2]) / STUD) - box[2]) / box[5] * 65535 else math.huge
	for l = 1, 3 do
		local level = { level = l - 1 } :: any
		for _, side in { "skin", "cloth" } do
			local from, on = at, {}
			for _, u in parts do
				local f, p = u.file, u.part
				local N, bytes = f.about.n, f.bytes
				local start, shift = N * (if f.about.under then 29 else 21), u.at - p.from
				local first = at
				for _, kind in if (f.dye ~= nil) == (side == "skin") then { side, "mixed" } else { side } do
					local what = p.levels[l][kind]
					if what then
						for _, j in what.joints do
							on[joint(f, j)] = true
						end
						local hides = f.slot == LEGS and coat > 0
						for t = what.from, what.from + what.count - 3, 3 do
							local a, b, c = buffer.readu16(bytes, start + t * 2), buffer.readu16(bytes, start + t * 2 + 2), buffer.readu16(bytes, start + t * 2 + 4)
							-- Higher up nobody sees them.
							if not (hides and buffer.readu16(bytes, (N + a) * 2) > ceiling and buffer.readu16(bytes, (N + b) * 2) > ceiling and buffer.readu16(bytes, (N + c) * 2) > ceiling) then
								buffer.writeu16(body, 21 * n + at * 2, a + shift)
								buffer.writeu16(body, 21 * n + at * 2 + 2, b + shift)
								buffer.writeu16(body, 21 * n + at * 2 + 4, c + shift)
								at += 3
							end
						end
					end
				end
				if l == 1 and at > first and not f.faith then
					table.insert(bloody, { first, at - first, side == "skin" })
				end
			end
			level[side] = mesh(from, at - from, body, n, 21 * n, on)
		end
		levels[l] = level
		Pack.breathe()
	end

	-- Both sides of every cut.
	local flat, flatTris, seen = 0, 0, {}
	for _, f in files do
		for i, l in f.about.lids do
			if holds(l.when, state) then
				local mid = l.mid
				if coat > 0 and f.slot == LEGS then
					local x, z = drawn(middle[1] - mid[1] * STUD, mid[2] * STUD + middle[2], middle[3] - mid[3] * STUD)
					mid = { (middle[1] - x) / STUD, mid[2], (middle[3] - z) / STUD }
				end
				table.insert(lids, { part = l.part, mid = mid, out = l.out })
				f.lids[i] = #lids
				table.insert(seen, { file = f, lid = l, at = flat, tris = flatTris })
				flat += l.corners
				flatTris += l.count
			end
		end
	end
	local cuts, on = buffer.create(21 * flat + 2 * flatTris), {}
	for _, u in seen do
		local f, l = u.file, u.lid
		local a = f.about
		local start = a.n * (if a.under then 29 else 21) + a.tris * 2
		copy(cuts, flat, u.at, f, start, a.flat, l.from, l.corners)
		for k = 0, 1 do
			buffer.copy(cuts, 9 * flat + (k * flat + u.at) * 2, f.bytes, start + 9 * a.flat + (k * a.flat + l.from) * 2, l.corners * 2)
		end
		if coat > 0 and f.slot == LEGS then
			under(cuts, flat, u.at, l.corners)
		end
		for t = 0, l.count - 1 do
			buffer.writeu16(cuts, 21 * flat + (u.tris + t) * 2, buffer.readu16(f.bytes, start + 21 * a.flat + (l.tris + t) * 2) - l.from + u.at)
		end
		for _, j in l.joints do
			on[joint(f, j)] = true
		end
	end
	local cut = mesh(0, flatTris, cuts, flat, 21 * flat, on) :: any
	if cut then
		cut.n, cut.box = flat, box
	end
	Pack.breathe()
	assert(#joints <= 255, `{key} hangs on {#joints} joints`)

	-- What place/wounds.luau has to know to paint blood: first the skin, then the clothes.
	local skin, cloth = 0, 0
	for _, b in bloody do
		if b[3] then
			skin += b[2]
		else
			cloth += b[2]
		end
	end
	return {
		key = key, n = n, box = box, joints = joints, levels = levels, cut = cut, lids = lids, hem = hem, clothes = CLEAN, face = faces, moods = index.moods,
		high = high, parts = parts, plain = body,
		body = {
			make = function()
				return body
			end,
		},
		cuts = {
			make = function()
				return cuts
			end,
		},
		paint = {
			n = n, box = box, skin = skin // 3, cloth = cloth // 3,
			make = function()
				local out = buffer.create(10 * n + 2 * (skin + cloth))
				buffer.copy(out, 0, body, 0, 6 * n)
				buffer.copy(out, 6 * n, body, 9 * n, 4 * n)
				local to = 10 * n
				for _, first in { true, false } do
					for _, b in bloody do
						if b[3] == first then
							buffer.copy(out, to, body, 21 * n + b[1] * 2, b[2] * 2)
							to += b[2] * 2
						end
					end
				end
				return out
			end,
		},
		color = {
			px = { WIDE, high },
			make = function()
				return Tailor.picture(parts, high)
			end,
		},
		rough = {
			px = { WIDE // 2, high // 2 },
			make = function()
				return Tailor.rough(parts, high)
			end,
		},
	}
end

-- ---------------------------------------------------------------- its picture

local LINEAR, STEPS = table.create(256), 4096
for v = 0, 255 do
	local c = v / 255
	LINEAR[v + 1] = if c <= 0.04045 then c / 12.92 else ((c + 0.055) / 1.055) ^ 2.4
end
local BACK = table.create(STEPS + 1) -- from light to the number in a picture
for i = 0, STEPS do
	local c = i / STEPS
	BACK[i + 1] = math.round(255 * (if c <= 0.0031308 then c * 12.92 else 1.055 * c ^ (1 / 2.4) - 0.055))
end

--- The picture of an outfit, four bytes a dot. Clothes in a colour of their own are painted in it, the alpha says how much of the tint shows on the rest.
--- own, tone: light of the player's colour and of their skin, if there is no tint: then everything is painted as it looks, for the mirror.
function Tailor.picture(parts, high: number, own: { number }?, tone: { number }?): buffer
	local out = buffer.create(WIDE * high * 4)
	for _, u in parts do
		local bytes, w, h = u.file.bytes, u.w, u.h
		local from, all = u.part.picture, u.w * u.h
		local dye = u.file.dye or own
		for y = 0, h - 1 do
			local a, to = from + y * w, ((u.y + y) * WIDE + u.x) * 4
			for x = 0, w - 1 do
				local r, g, b = buffer.readu8(bytes, a + x), buffer.readu8(bytes, a + all + x), buffer.readu8(bytes, a + 2 * all + x)
				local red, share = buffer.readu8(bytes, a + 3 * all + x), buffer.readu8(bytes, a + 4 * all + x)
				if dye and red > 0 then
					local s = red / 255
					r = BACK[LINEAR[r + 1] * (1 - s + s * dye[1]) * STEPS // 1 + 1]
					g = BACK[LINEAR[g + 1] * (1 - s + s * dye[2]) * STEPS // 1 + 1]
					b = BACK[LINEAR[b + 1] * (1 - s + s * dye[3]) * STEPS // 1 + 1]
					red = 0
				end
				if tone then
					if share > 0 then
						local s = share / 255
						r = BACK[LINEAR[r + 1] * (1 - s + s * tone[1]) * STEPS // 1 + 1]
						g = BACK[LINEAR[g + 1] * (1 - s + s * tone[2]) * STEPS // 1 + 1]
						b = BACK[LINEAR[b + 1] * (1 - s + s * tone[3]) * STEPS // 1 + 1]
					end
					share, red = 255, 255
				end
				buffer.writeu32(out, to + x * 4, r + g * 256 + b * 65536 + math.max(red, share) * 16777216)
			end
			if y % 16 == 15 then
				Pack.breathe()
			end
		end
	end
	return out
end

--- How rough it is, half as wide.
function Tailor.rough(parts, high: number): buffer
	local wide = WIDE // 2
	local out = buffer.create(wide * (high // 2) * 4)
	buffer.fill(out, 0, 255)
	for _, u in parts do
		local w, h = u.w // 2, u.h // 2
		local from = u.part.picture + 5 * u.w * u.h
		for y = 0, h - 1 do
			for x = 0, w - 1 do
				local v = buffer.readu8(u.file.bytes, from + y * w + x)
				buffer.writeu32(out, ((u.y // 2 + y) * wide + u.x // 2 + x) * 4, v * 65793 + 0xff000000)
			end
		end
		Pack.breathe()
	end
	return out
end

--- For Pack.about: an outfit by its name, or nil if this place has no pieces.
function Tailor.about(pack, key: string)
	return if sewn(key) and pack.scripts.wear_index then sew(pack, key) else nil
end
Pack.sew = Tailor.about

-- ---------------------------------------------------------------- the server

--- Makes the meshes of whatever is worn, as soon as somebody wears it, and lays them beside the looks. wanted(): everybody who is about, a list of { hat, outfit }.
--- It never ends, so call it with task.spawn.
function Tailor.serve(wanted)
	local pack = Pack.here()
	if pack == nil or pack.scripts.wear_index == nil then
		return
	end
	local models = ReplicatedStorage:WaitForChild("Models")
	local made, names = {}, {}
	while true do
		local worn = {}
		for _, who in wanted() do
			local key = Tailor.key(who[1], who[2])
			worn[key] = true
			if sewn(key) and made[key] == nil then
				local folder = Instance.new("Folder")
				folder.Name = key
				local ok, message = pcall(function()
					local about = Pack.about(pack, key)
					local rest = Pack.joints(pack.index, about)
					local list = {}
					for title, what in Pack.pieces(about) do
						table.insert(list, { title, what })
					end
					Pack.each(list, function(piece)
						local title, what = piece[1], piece[2]
						local cut = title == "cut"
						Pack.part(Pack.mesh(if cut then what else about, Pack.read(pack, if cut then about.cuts else about.body), what, about.joints, rest), title).Parent = folder
					end)
				end)
				if not ok then
					warn(`An outfit nobody will see ({key}): {message}`)
					folder:ClearAllChildren()
					folder:SetAttribute("refused", true)
				end
				folder:SetAttribute("parts", #folder:GetChildren())
				folder.Parent = models
				made[key] = folder
				table.insert(names, key)
			end
		end
		for i = 1, #names do
			if #names <= MOST then
				break
			elseif not worn[names[i]] then
				made[names[i]]:Destroy()
				made[names[i]] = nil
				table.remove(names, i)
				break
			end
		end
		task.wait(0.5)
	end
end

-- ---------------------------------------------------------------- the players

local asked, refused = {}, {}
local ours: boolean? = nil -- are there pieces in this place at all?

--- The name of the look in which somebody is to be drawn: their outfit, and what their look comes in if there is no hope of that. Whatever is asked for here comes.
function Tailor.wants(f): string
	local key = Tailor.key(f.hat, f.wear)
	if not sewn(key) then
		return key
	end
	if ours == nil then
		local pack = Pack.here()
		ours = pack ~= nil and pack.scripts.wear_index ~= nil
	end
	if not ours or refused[key] then
		return Constants.HATS[f.hat].key
	end
	if asked[key] == nil then
		asked[key] = os.clock()
	end
	return key
end

--- Gets the outfits ready that have been asked for. prepare(pack, key, folder): Body.prepare. Call it once.
function Tailor.follow(prepare)
	local pack = Pack.here()
	if pack == nil or pack.scripts.wear_index == nil then
		return
	end
	task.spawn(function()
		while true do
			for key, since in asked do
				local folder = if since then Pack.come(key) else nil
				if folder then
					local ok, message = folder:GetAttribute("refused") ~= true, "the server could not make it"
					if ok then
						ok, message = pcall(prepare, pack, key, folder)
					end
					asked[key] = false
					if not ok then
						refused[key] = true
						warn(`{key}: drawn in what this look comes in, because {message}`)
					end
				elseif since and os.clock() - since > PATIENCE then
					asked[key], refused[key] = false, true
				end
			end
			task.wait(0.2)
		end
	end)
end

return Tailor
