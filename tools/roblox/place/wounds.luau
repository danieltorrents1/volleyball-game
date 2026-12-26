--!nonstrict
-- Wounds and blood on the real people (body.luau): cuts that run where the blade went, holes, blood that soaks into the cloth and runs down,
-- bruises on bare skin. What there is to see says shared/wounds.js, the same list that the page paints; what a dot of it looks like says
-- client/render/blood/brush.js. Here it gets into the picture of whoever was hit. Runs on every player's machine.
--
-- Everybody of one look shares one picture. Whoever is near gets one of their own, an EditableImage, before the first blow: changing it later
-- costs nothing, changing what hangs on a person would make Roblox put them together anew. A card paints a wound again each time it has
-- grown; a script cannot afford that. So every dot is reckoned once, when the blow lands, with the second in which the blood will reach it,
-- and waits for that in a list. After the first moments somebody who bleeds costs next to nothing.
--
-- Where Roblox has no room for one more picture, or allows none, the flat stains of body.luau stay.
local AssetService = game:GetService("AssetService")
local Shared = script.Parent.Parent.Shared
local Brush = Shared:FindFirstChild("brush") and require(Shared.brush)
local Marks = Shared:FindFirstChild("wounds") and require(Shared.wounds)
local JS = require(Shared.runtime)
local Pack = require(script.Parent.pack)
local Parts = require(script.Parent.parts)
local Weapons = require(Shared.weapons)

local Wounds = {}
Wounds.__index = Wounds

local STUDS = Parts.STUDS
local MOST = 8 -- pictures of one's own at a time: each takes a megabyte or two, and a player's machine has little room for pictures that change
local SPARE = 2 -- so many of them are kept for those who are hurt and have none yet
-- Seconds of a frame for painting, everybody together: in the moment after a blow, when the opening has to be there at once; in the two seconds
-- in which the blood spreads quickly; and afterwards.
local FRESH, SOON, SHARE = 0.0016, 0.0006, 0.0002
local DOTS = 120 -- so many dots turn red in one frame at the most, everybody together: a tenth of a millisecond
local TILE = 32 -- dots: a picture is sent on in squares of that size, and only those that have changed
local BUCKET = 0.1 -- seconds: dots that turn red within the same tenth lie in the same list
local ROW = 0.05 -- metres: triangles are sorted by their height
local SIZE = 80 -- bytes of a triangle: three places, three places in the picture, middle, reach, side
local SKIN, CLOTH = 1, 2
local NONE = {}
local WET = Parts.color("#5e0a0c")
--- The bone in the middle of each part of the body, as in body.luau.
local WHERE = { [0] = "Head", "UpperTorso", "LowerTorso", "RightUpperArm", "RightLowerArm", "LeftUpperArm", "LeftLowerArm", "RightUpperLeg", "RightLowerLeg", "LeftUpperLeg", "LeftLowerLeg" }

local living = 0

-- ---------------------------------------------------------------- light

local LINEAR = table.create(255, 0)
for i = 0, 255 do
	local v = i / 255
	LINEAR[i] = if v <= 0.04045 then v / 12.92 else ((v + 0.055) / 1.055) ^ 2.4
end
local function byte(v: number): number
	v = if v <= 0.0031308 then v * 12.92 else 1.055 * v ^ (1 / 2.4) - 0.055
	return math.clamp(v * 255 + 0.5, 0, 255) // 1
end
local function byte8(v: number): number
	return math.clamp(v * 255 + 0.5, 0, 255) // 1
end
--- The noise of the engine: much quicker than the one that brush.js brings along, and as good for a torn edge.
local function noise(x: number, y: number, z: number): number
	return math.clamp(0.5 + 0.72 * math.noise(x, y, z), 0, 1)
end

-- ---------------------------------------------------------------- what everybody of one look shares

--- Where every dot of their picture lies on the resting body: { wide, high, tris, rows, base, side }. Yields. nil if there is no table for this look.
local function atlas(look)
	while look.paint == "coming" do
		task.wait()
	end
	if look.paint ~= nil then
		return look.paint or nil
	end
	look.paint = "coming"
	local ok, made = pcall(function()
		local about = look.about.paint
		if about == nil or look.pack == nil then
			return false
		end
		-- The picture itself, as it is without a wound.
		local shown = look.skin.ColorMapContent
		local picture = shown.Object
		local mine = picture == nil
		if mine then
			picture = AssetService:CreateEditableImageAsync(shown)
		end
		local size = picture.Size
		local wide, high = size.X, size.Y
		local base = picture:ReadPixelsBuffer(Vector2.zero, size)
		if mine then
			picture:Destroy()
		end
		local bytes = Pack.read(look.pack, about)
		local n, box = about.n, about.box
		local function sixteen(from: number, i: number): number
			return buffer.readu16(bytes, from + i * 2) / 65535
		end
		local place, spot = table.create(n), table.create(n)
		for i = 0, n - 1 do
			place[i + 1] = Vector3.new(box[1] + sixteen(0, i) * box[4], box[2] + sixteen(2 * n, i) * box[5], box[3] + sixteen(4 * n, i) * box[6]) / STUDS
			spot[i + 1] = Vector2.new(sixteen(6 * n, i) * wide, sixteen(8 * n, i) * high)
			if i % 256 == 0 then
				Pack.breathe()
			end
		end
		local many = about.skin + about.cloth
		local tris, rows = buffer.create(many * SIZE), {}
		for t = 0, many - 1 do
			local o = t * SIZE
			local mid = Vector3.zero
			local corner = {}
			for k = 0, 2 do
				local v = buffer.readu16(bytes, 10 * n + (t * 3 + k) * 2) + 1
				local p, s = place[v], spot[v]
				corner[k + 1] = p
				mid += p / 3
				buffer.writef32(tris, o + k * 12, p.X)
				buffer.writef32(tris, o + k * 12 + 4, p.Y)
				buffer.writef32(tris, o + k * 12 + 8, p.Z)
				buffer.writef32(tris, o + 36 + k * 8, s.X)
				buffer.writef32(tris, o + 40 + k * 8, s.Y)
			end
			buffer.writef32(tris, o + 60, mid.X)
			buffer.writef32(tris, o + 64, mid.Y)
			buffer.writef32(tris, o + 68, mid.Z)
			buffer.writef32(tris, o + 72, math.max((corner[1] - mid).Magnitude, (corner[2] - mid).Magnitude, (corner[3] - mid).Magnitude))
			buffer.writef32(tris, o + 76, if t < about.skin then SKIN else CLOTH)
			local row = mid.Y // ROW
			if rows[row] == nil then
				rows[row] = {}
			end
			table.insert(rows[row], t)
			if t % 128 == 0 then
				Pack.breathe()
			end
		end
		return { wide = wide, high = high, tris = tris, rows = rows, base = base, side = buffer.create(wide * high), rest = Pack.bones(look.index) }
	end)
	look.paint = ok and made or false
	if not ok then
		warn(`{look.key}: no wounds in their picture, flat stains instead: {made}`)
	end
	return look.paint or nil
end

--- The triangles within `reach` metres of these places, the nearest first, and how many of them are right beside them. down: and those that
--- lie `far` below them, where blood runs. from: only out of these, instead of looking through all.
local function around(a, places: { Vector3 }, reach: number, down: Vector3?, far: number?, from: { number }?): ({ number }, number)
	local lo, hi, mid = math.huge, -math.huge, Vector3.zero
	for _, p in places do
		lo, hi = math.min(lo, p.Y), math.max(hi, p.Y)
		mid += p / #places
	end
	local tris = a.tris
	local most = far or reach
	-- One look at the distance from the middle spares most triangles the looks at every place.
	local wide = most
	for _, p in places do
		wide = math.max(wide, most + (p - mid).Magnitude)
	end
	local mx, my, mz = mid.X, mid.Y, mid.Z
	local rings, last = {}, 0
	local top, bottom = if from then 0 else (lo - most) // ROW - 1, if from then 0 else (hi + most) // ROW + 1
	for row = top, bottom do
		for _, t in from or a.rows[row] or NONE do
			local o = t * SIZE
			local x, y, z, r = buffer.readf32(tris, o + 60), buffer.readf32(tris, o + 64), buffer.readf32(tris, o + 68), buffer.readf32(tris, o + 72)
			local ax, ay, az, can = x - mx, y - my, z - mz, wide + r
			if ax * ax + ay * ay + az * az < can * can then
				local best, below = math.huge, 0
				for _, p in places do
					local dx, dy, dz = x - p.X, y - p.Y, z - p.Z
					local d = dx * dx + dy * dy + dz * dz
					if d < best then
						best, below = d, if down then dx * down.X + dy * down.Y + dz * down.Z else 0
					end
				end
				local off = math.sqrt(best) - r
				if off < reach or off < most and below > 0 and math.sqrt(math.max(0, best - below * below)) - r < 0.045 then
					local ring = math.max(0, off) // 0.025 + 1
					if rings[ring] == nil then
						rings[ring] = {}
					end
					table.insert(rings[ring], t)
					last = math.max(last, ring)
				end
			end
		end
	end
	local list = {}
	for ring = 1, last do
		if rings[ring] then
			table.move(rings[ring], 1, #rings[ring], #list + 1, list)
		end
	end
	return list, if rings[1] then #rings[1] else 0
end

--- Where on the clothes the rules mean: they know a body as a few oval tubes. p: a place on the resting body, out: the way out of it there.
local function onCloth(a, list: { number }, p: Vector3, out: Vector3): (Vector3, Vector3)
	local tris = a.tris
	local least, place, way = 0.13 ^ 2, p, out
	for _, t in list do
		local o = t * SIZE
		local d = p - Vector3.new(buffer.readf32(tris, o + 60), buffer.readf32(tris, o + 64), buffer.readf32(tris, o + 68))
		-- How deep under the cloth it was thought to be counts less than where on it.
		local deep = d:Dot(out)
		local far = d:Dot(d) - deep * deep * 0.75
		if far < least then
			local one = Vector3.new(buffer.readf32(tris, o), buffer.readf32(tris, o + 4), buffer.readf32(tris, o + 8))
			local two = Vector3.new(buffer.readf32(tris, o + 12), buffer.readf32(tris, o + 16), buffer.readf32(tris, o + 20))
			local three = Vector3.new(buffer.readf32(tris, o + 24), buffer.readf32(tris, o + 28), buffer.readf32(tris, o + 32))
			local face = (two - one):Cross(three - one)
			-- Not the inside of a hem, nor the other side of an arm.
			if face.Magnitude > 1e-9 and face:Dot(out) > 0 then
				local n = face.Unit
				least, place, way = far, p - n * d:Dot(n), n
			end
		end
	end
	return place, way
end

-- ---------------------------------------------------------------- one person

local OUT = JS.zeros(3)
local DOT = Brush and Brush.newDot()
local C = JS.zeros(3)
local KEYS = {}

--- Somebody who can be hurt. body: from Body.new, id: their number. nil if nothing is to be painted on them. Their picture comes in the background.
function Wounds.new(body, gore: string, id: number)
	local look = body.look
	if gore == "off" or Brush == nil or Marks == nil then
		return nil
	end
	local self = setmetatable({ body = body, mild = gore == "mild", id = id, ready = false, gone = false, life = nil, list = {}, jobs = {}, dirty = {}, any = false, wait = 0 }, Wounds)
	local tone, coat = body.tone, body.coat
	self.tint = { { LINEAR[byte8(tone.R)], LINEAR[byte8(tone.G)], LINEAR[byte8(tone.B)] }, { LINEAR[byte8(coat.R)], LINEAR[byte8(coat.G)], LINEAR[byte8(coat.B)] } }
	-- Whoever gets a new look blinks for a moment on Roblox. So most get theirs before anybody looks, and only the rest when they are hurt.
	self.waits = look.about.paint ~= nil and look.paint ~= false
	if living < MOST - SPARE then
		self:_ask()
	end
	return self
end

--- A picture of their own, in the background.
function Wounds:_ask()
	if not self.waits then
		return
	end
	self.waits, self.has = false, true
	living += 1
	task.spawn(function()
		local ok, message = pcall(self._paper, self)
		if not ok or not self.ready then
			self:_drop()
			if message then
				warn(`{self.body.look.key}: no picture of their own, flat stains instead: {message}`)
			end
		end
	end)
end

--- Their own picture instead of the one that everybody of this look shares. Yields.
function Wounds:_paper()
	local look = self.body.look
	local a = atlas(look)
	if a == nil or self.gone then
		return
	end
	local size = Vector2.new(a.wide, a.high)
	local image = AssetService:CreateEditableImage({ Size = size })
	if image == nil then
		error("no room for another picture")
	end
	self.image, self.atlas = image, a
	image:WritePixelsBuffer(Vector2.zero, size, a.base)
	-- Red, open and deep of every dot, and the picture with it: made now, because a blow has no time for that.
	self.map, self.px = buffer.create(a.wide * a.high * 4), buffer.create(a.wide * a.high * 4)
	buffer.copy(self.px, 0, a.base)
	local paint = AssetService:CreateSurfaceAppearanceAsync({ ColorMap = Content.fromObject(image), RoughnessMap = look.skin.RoughnessMapContent })
	paint.AlphaMode = Enum.AlphaMode.TintMask
	if self.gone then
		return
	end
	self.body:wear(paint)
	self.ready = true
end

--- Gives the picture back.
function Wounds:_drop()
	if self.has then
		self.has, self.ready = false, false
		living -= 1
	end
	if self.image then
		self.image:Destroy()
		self.image = nil
	end
	self.list, self.jobs, self.map, self.px = {}, {}, nil, nil
end

function Wounds:destroy()
	if self.gone then
		return
	end
	self.gone = true
	self:_drop()
	if self.bolts then
		self.bolts:Destroy()
	end
end

--- Whole and clean again: a new round.
function Wounds:_clean()
	self.list, self.jobs, self.dirty = {}, {}, {}
	if self.any then
		self.any = false
		local a = self.atlas
		buffer.fill(self.map, 0, 0)
		buffer.copy(self.px, 0, a.base)
		self.image:WritePixelsBuffer(Vector2.zero, Vector2.new(a.wide, a.high), a.base)
	end
end

--- Lays mark m onto the resting body and gets ready to paint it. w: what is remembered of it.
function Wounds:_lay(f, m, w)
	local a, index = self.atlas, self.body.look.index
	local bone = nil
	for i, b in index.bones do
		if b[1] == WHERE[m.part] then
			bone = i
			break
		end
	end
	local at, rest = self.body.at[bone], a.rest[bone]
	local function place(p): Vector3
		return rest * at:PointToObjectSpace(Vector3.new(p[0], p[1], p[2]) * STUDS) / STUDS
	end
	local function way(v): Vector3
		return rest:VectorToWorldSpace(at:VectorToObjectSpace(Vector3.new(v[0], v[1], v[2])))
	end
	local places, outs = {}, {}
	for k = 0, m.n - 1 do
		places[k + 1] = place(Marks.worldOf(f, m, k, OUT))
		outs[k + 1] = way(Marks.worldOf(f, m, k, OUT, true))
	end
	local near = around(a, places, 0.12)
	if m.kind ~= Marks.STUMP then
		if near[1] == nil then
			return -- whatever is worn there is worn for faith
		end
		for k, p in places do
			places[k], outs[k] = onCloth(a, near, p, outs[k])
		end
		if m.kind == Marks.HOLE and m.half > 0 then
			-- A slit: from one end to the other, across the way in.
			local mid, out = places[1], outs[1]
			local along = way(Marks.turnsWith(f, m, m.along, OUT))
			along = (along - out * along:Dot(out)) * m.half
			places, outs = { mid - along, mid + along }, { out, out }
		end
	end
	local n = #places
	local line = { n = n, at = JS.zeros(n * 3), out = JS.zeros(n * 3), along = JS.zeros(n), down = JS.zeros(3), kind = m.kind, wide = m.wide, rough = m.rough, strong = m.strong, own = (m.no * 7.13 + self.id * 3.7) % 40 }
	local long = 0
	for k, p in places do
		local o, q = k * 3 - 3, outs[k]
		line.at[o], line.at[o + 1], line.at[o + 2] = p.X, p.Y, p.Z
		line.out[o], line.out[o + 1], line.out[o + 2] = q.X, q.Y, q.Z
		if k > 1 then
			long += (p - places[k - 1]).Magnitude
		end
		line.along[k - 1] = long
	end
	for k = 0, n - 1 do
		line.along[k] = if long > 0 then line.along[k] / long else 0.5
	end
	local down = way(Marks.turnsWith(f, m, m.down, OUT))
	line.down[0], line.down[1], line.down[2] = down.X, down.Y, down.Z
	local brush = Brush.brushOf(line, self.mild)
	self.any = true
	w.due, w.turn = {}, 0
	-- What lies further away is only looked for when this is done: this is the frame in which the blow lands, and it has enough to do.
	local tris, first = around(a, places, 0.12, nil, nil, near)
	local opens = brush.open > 0 and m.kind ~= Marks.STUMP and m.kind ~= Marks.BRUISE
	-- The newest first; and of each the opening before the blood.
	table.insert(self.jobs, 1, { w = w, brush = brush, tris = tris, next = if opens then 1 - first else 1, first = first, seen = {}, born = os.clock(), places = places, down = down })
end

--- The triangles of a job that were too far away for the first look.
function Wounds:_further(job)
	local done = {}
	for _, t in job.tris do
		done[t] = true
	end
	local list = {}
	for _, t in around(self.atlas, job.places, job.brush.close, job.down, job.brush.far) do
		if not done[t] then
			table.insert(list, t)
		end
	end
	job.tris, job.next, job.places = list, 1, nil
end

--- A dot turns as red as r (0 to 1), or shows an opening.
function Wounds:_dot(key: number, r: number)
	local a, map = self.atlas, self.map
	local o = key * 4
	local red = math.max(buffer.readu8(map, o), (r * 255) // 1)
	buffer.writeu8(map, o, red)
	local open, deep = buffer.readu8(map, o + 1) / 255, buffer.readu8(map, o + 2) / 255
	local side = buffer.readu8(a.side, key)
	local base, tint = a.base, self.tint[side]
	local own = buffer.readu8(base, o + 3) / 255
	for k = 0, 2 do
		C[k] = LINEAR[buffer.readu8(base, o + k)] * (1 + (tint[k + 1] - 1) * own)
	end
	red /= 255
	if Brush.stain(C, red, math.min(1, red * 1.3), open, deep, if side == SKIN then 1 else 0) > 0.01 then
		-- What is painted here already has its colour: nothing is left to the tint.
		buffer.writeu32(self.px, o, byte(C[0]) + byte(C[1]) * 256 + byte(C[2]) * 65536)
		self.dirty[key // a.wide // TILE * 64 + key % a.wide // TILE] = true
	end
end

--- All dots of triangle t that belong to this wound. quick: only the opening.
function Wounds:_triangle(job, t: number, quick: boolean?)
	local a = self.atlas
	local tris, o = a.tris, t * SIZE
	local side = buffer.readf32(tris, o + 76)
	local brush, seen, w = job.brush, job.seen, job.w
	if brush.kind == Marks.BRUISE and side == CLOTH then
		return -- a sleeve hides it
	end
	local ax, ay, bx, by, cx, cy = buffer.readf32(tris, o + 36), buffer.readf32(tris, o + 40), buffer.readf32(tris, o + 44), buffer.readf32(tris, o + 48), buffer.readf32(tris, o + 52), buffer.readf32(tris, o + 56)
	local det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
	if math.abs(det) < 1e-4 then
		return
	end
	-- Two thirds of a dot over the edge: otherwise a thin line of clean cloth would shine through at the seams of the picture.
	local size = math.abs(det)
	local ea = -0.67 * math.sqrt((cx - bx) ^ 2 + (cy - by) ^ 2) / size
	local eb = -0.67 * math.sqrt((cx - ax) ^ 2 + (cy - ay) ^ 2) / size
	local ec = -0.67 * math.sqrt((bx - ax) ^ 2 + (by - ay) ^ 2) / size
	local x1, y1, z1 = buffer.readf32(tris, o), buffer.readf32(tris, o + 4), buffer.readf32(tris, o + 8)
	local x2, y2, z2 = buffer.readf32(tris, o + 12), buffer.readf32(tris, o + 16), buffer.readf32(tris, o + 20)
	local x3, y3, z3 = buffer.readf32(tris, o + 24), buffer.readf32(tris, o + 28), buffer.readf32(tris, o + 32)
	local wide, high = a.wide, a.high
	-- On a chest a dot is hardly larger than a millimetre: there four of them are reckoned together.
	local own = ((y2 - y1) * (z3 - z1) - (z2 - z1) * (y3 - y1)) ^ 2 + ((z2 - z1) * (x3 - x1) - (x2 - x1) * (z3 - z1)) ^ 2 + ((x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1)) ^ 2
	local step = if own < (size * 5.3e-6) ^ 2 then 2 else 1
	local half = step / 2
	local pieces = math.max(1, brush.n - 1)
	local lo, hi = 0, pieces - 1
	if pieces > 3 then
		local near = Brush.nearest(brush, (x1 + x2 + x3) / 3, (y1 + y2 + y3) / 3, (z1 + z2 + z3) / 3)
		lo, hi = math.max(0, near - 1), math.min(pieces - 1, near + 1)
	end
	local bx1, by1, cx1, cy1 = (cy - ay) / det, (cx - ax) / det, (by - ay) / det, (bx - ax) / det
	local map, due = self.map, w.due
	for y = math.max(0, (math.min(ay, by, cy) - 1) // step * step), math.min(high - 1, (math.max(ay, by, cy) + 1) // 1), step do
		for x = math.max(0, (math.min(ax, bx, cx) - 1) // step * step), math.min(wide - 1, (math.max(ax, bx, cx) + 1) // 1), step do
			-- Which of these dots are inside?
			local n = 0
			for q = 0, step * step - 1 do
				local dx, dy = x + q % 2, y + q // 2
				local px, py = dx + 0.5 - ax, dy + 0.5 - ay
				local b, c = px * bx1 - py * by1, py * cy1 - px * cx1
				if b >= eb and c >= ec and 1 - b - c >= ea and dx < wide and dy < high then
					local key = dy * wide + dx
					if quick then
						n += 1
						KEYS[n] = key
					elseif not seen[key] then
						seen[key] = true
						n += 1
						KEYS[n] = key
					end
				end
			end
			if n > 0 then
				local px, py = x + half - ax, y + half - ay
				local b, c = (px * (cy - ay) - (cx - ax) * py) / det, ((bx - ax) * py - px * (by - ay)) / det
				local k = 1 - b - c
				if quick then
					local open = (Brush.opening(brush, x1 * k + x2 * b + x3 * c, y1 * k + y2 * b + y3 * c, z1 * k + z2 * b + z3 * c, lo, hi) * 255) // 1
					if open > 153 then
						for i = 1, n do
							local key = KEYS[i]
							buffer.writeu8(a.side, key, side)
							buffer.writeu8(map, key * 4 + 1, math.max(buffer.readu8(map, key * 4 + 1), open))
							self:_dot(key, 0)
						end
					end
				elseif Brush.dot(brush, x1 * k + x2 * b + x3 * c, y1 * k + y2 * b + y3 * c, z1 * k + z2 * b + z3 * c, noise, DOT, lo, hi) then
					local open, deep = (DOT.open * 255) // 1, (DOT.deep * 255) // 1
					for i = 1, n do
						local key = KEYS[i]
						buffer.writeu8(a.side, key, side)
						if deep > 0 then
							local q = key * 4
							buffer.writeu8(map, q + 1, math.max(buffer.readu8(map, q + 1), open))
							buffer.writeu8(map, q + 2, math.max(buffer.readu8(map, q + 2), deep))
							if open > 153 then
								self:_dot(key, 0)
							end
						end
					end
					for i = 1, 2 do
						local when, red = if i == 1 then DOT.t1 else DOT.t2, if i == 1 then DOT.r1 else DOT.r2
						if when < 1e6 then
							local turn = when // BUCKET
							if turn < w.turn or turn == w.turn and w.turned then
								for j = 1, n do
									self:_dot(KEYS[j], red)
								end
							else
								local list = due[turn]
								if list == nil then
									list = {}
									due[turn] = list
								end
								for j = 1, n do
									table.insert(list, KEYS[j])
									table.insert(list, red)
								end
							end
						end
					end
				end
			end
		end
	end
end

--- Sends the squares that have changed on to the card.
function Wounds:_show()
	local a = self.atlas
	local wide, high, px = a.wide, a.high, self.px
	for tile in self.dirty do
		local x, y = tile % 64 * TILE, tile // 64 * TILE
		local w, h = math.min(TILE, wide - x), math.min(TILE, high - y)
		local square = buffer.create(w * h * 4)
		for row = 0, h - 1 do
			buffer.copy(square, row * w * 4, px, ((y + row) * wide + x) * 4, w * 4)
		end
		self.image:WritePixelsBuffer(Vector2.new(x, y), Vector2.new(w, h), square)
	end
	table.clear(self.dirty)
end

--- Bolts of a crossbow that stick in them, 13 cm deep. They go wherever that part of the body goes, and tremble when they have just struck.
function Wounds:_bolts(f, marks)
	local n = 0
	for _, m in JS.each(marks.list) do
		if m.bolt and n < 4 and bit32.btest(f.off, bit32.lshift(1, m.part)) == false then
			if self.bolts == nil then
				self.bolts, self.shafts = Instance.new("Folder"), {}
				self.bolts.Name = "Bolts"
				self.bolts.Parent = self.body.model.Parent
			end
			n += 1
			local group = self.shafts[n]
			if group == nil then
				group = Parts.group("bolt", {
					{ "rod", { 0, 0, 0.185 }, { 0.015, 0.015, 0.37 }, Parts.color("#ffd21f"), { along = "z", shadow = false } },
					{ "block", { 0, 0.017, 0.07 }, { 0.004, 0.028, 0.09 }, Parts.color("#ff4f9a"), { shadow = false } },
					{ "block", { 0.0147, -0.0085, 0.07 }, { 0.004, 0.028, 0.09 }, Parts.color("#ff4f9a"), { shadow = false, turn = { 0, 0, -120 } } },
					{ "block", { -0.0147, -0.0085, 0.07 }, { 0.004, 0.028, 0.09 }, Parts.color("#ff4f9a"), { shadow = false, turn = { 0, 0, 120 } } },
				}, self.bolts)
				self.shafts[n] = group
			end
			local at = Marks.worldOf(f, m, 0, OUT)
			local p = Vector3.new(at[0], at[1], at[2]) * STUDS
			local along = Marks.turnsWith(f, m, m.along, OUT)
			local shakes = 0.07 * math.exp(-m.age * 9)
			-- From the nock to the place where it goes in.
			local nose = Vector3.new(-along[0] + shakes * math.sin(m.age * 130), -along[1] + shakes * math.cos(m.age * 117), -along[2]).Unit
			local side = (if math.abs(nose.Y) > 0.95 then Vector3.xAxis else Vector3.yAxis):Cross(nose).Unit
			Parts.carry(group, CFrame.fromMatrix(p - nose * 0.37 * STUDS, side, nose:Cross(side), nose))
		end
	end
	for i, group in self.shafts or {} do
		Parts.show(group, i <= n)
	end
end

-- How a wedge has to be turned (degrees) to be the lower (-1) or the upper (1) edge of a plate that gets narrower (true) or wider towards the point.
local WEDGES = { [-1] = { [true] = { 180, 0, 0 }, [false] = { 0, 0, 180 } }, [1] = { [true] = { 0, 180, 0 } } }

--- The parts of a wet plate, a hair thicker than the blade, along its outline from `from` metres to the point. edge: only along the edge.
local function plate(shape, from: number, edge: boolean)
	local list = {}
	local was = nil
	for _, s in JS.each(shape) do
		local now = { s[0], s[1], if edge then s[1] + (s[2] - s[1]) * 0.4 else s[2], s[3] }
		if was and now[1] > from + 0.002 then
			if was[1] < from then
				local k = (from - was[1]) / (now[1] - was[1])
				for i = 1, 4 do
					was[i] += (now[i] - was[i]) * k
				end
			end
			local mid, long, thick = (was[1] + now[1]) / 2, now[1] - was[1], math.max(was[4], now[4]) * 2
			local low, high = math.max(was[2], now[2]), math.min(was[3], now[3])
			if high - low > 0.0005 then
				table.insert(list, { "block", { 0, (low + high) / 2, mid }, { thick, high - low, long }, WET, { shadow = false, shine = 0.1 } })
			end
			for side = -1, 1, 2 do
				local a, b = was[2.5 + side / 2], now[2.5 + side / 2]
				if math.abs(a - b) > 0.0005 then
					table.insert(list, { "wedge", { 0, (a + b) / 2, mid }, { thick, math.abs(a - b), long }, WET, { shadow = false, shine = 0.1, turn = WEDGES[side][(b - a) * side < 0] } })
				end
			end
		end
		was = now
	end
	return list
end

--- The blade that was in somebody is wet on both of its flats as far as it was in, for a cut only along the edge, until it is put away.
--- group: the weapon in the hand of f, after it has been put there.
function Wounds.wet(group, f, gore: string)
	local wet = f.feel and f.feel.marks and f.feel.marks.wet
	if wet == nil or wet.w == 0 or wet.w ~= f.w or gore ~= "real" or Brush == nil then
		if group.wet then
			group.wet.model:Destroy()
			group.wet = nil
		end
		return
	end
	local flat = Brush.FLATS[Weapons.WEAPON_LIST[f.w].key]
	if flat == nil then
		return
	end
	local film = group.wet
	-- Again when it has been in deeper, or on its whole width.
	if film == nil or wet.from < film.from - 0.02 or film.edge and not wet.edge then
		if film then
			film.model:Destroy()
		end
		film = Parts.group("wet", plate(flat.shape, math.max(wet.from, flat.from), wet.edge == true), group.model)
		film.from, film.edge = wet.from, wet.edge == true
		group.wet = film
	end
	Parts.carry(film, Parts.at(f.wp, f.wq))
end

local frame, spent, left = 0, 0, DOTS
--- Once for every frame in which they are drawn, after the body has been put where it is: f with what contact.js feels (f.feel).
function Wounds:follow(f, dt: number)
	local marks = f.feel and f.feel.marks
	if marks == nil then
		return
	end
	self:_bolts(f, marks)
	if not self.ready then
		-- They blink when they get it, but in the moment of a blow nobody sees that.
		if self.waits and marks.list[0] and living < MOST then
			self:_ask()
		end
		return
	end
	if marks.life ~= self.life then
		self.life = marks.life
		self:_clean()
	end
	local began = os.clock()
	if began - frame > 0.004 then
		frame, spent, left = began, 0, DOTS
	end
	for _, m in JS.each(marks.list) do
		local w = self.list[m.no]
		if w == nil then
			w = { n = 0, first = 0, born = 0, turn = 0, turned = false, due = nil, bled = 0 }
			self.list[m.no] = w
		end
		w.bled = m.bled
		-- A line that is still being drawn is painted as far as it has come, and once more when the blade has left.
		if m.n > 0 and (w.n == 0 or not m.going and (w.n ~= m.n or w.first ~= m.first or w.born ~= m.born)) then
			w.n, w.first, w.born, w.turn, w.turned = m.n, m.first, m.born, 0, false
			for i = #self.jobs, 1, -1 do
				if self.jobs[i].w == w then
					table.remove(self.jobs, i)
				end
			end
			self:_lay(f, m, w)
		end
	end
	local fresh = false
	for _, w in self.list do
		-- Whatever the blood has reached by now, but not everything in the same frame.
		local now = w.bled // BUCKET
		while left > 0 and w.due and (w.turn < now or w.turn == now and not w.turned) do
			local due = w.due[w.turn]
			if due then
				local i = #due
				while i > 1 and left > 0 do
					self:_dot(due[i - 1], due[i])
					due[i - 1], due[i] = nil, nil
					i -= 2
					left -= 1
				end
				if i > 1 then
					break
				end
				w.due[w.turn] = nil
			end
			if w.turn < now then
				w.turn, w.turned = w.turn + 1, false
			else
				w.turned = true
			end
		end
	end
	while self.jobs[1] do
		local job = self.jobs[1]
		local old = began - job.born
		fresh = old < 0.25
		local most = if fresh then FRESH elseif old < 2 then SOON else SHARE
		local stop = false
		while job.next <= #job.tris do
			local quick = job.next < 1
			self:_triangle(job, job.tris[if quick then job.next + job.first else job.next], quick)
			job.next += 1
			if job.next % 4 == 0 and spent + os.clock() - began > most then
				stop = true
				break
			end
		end
		if stop then
			break
		end
		if job.places then
			if fresh and spent + os.clock() - began > SOON then
				break -- in the next frame
			end
			self:_further(job)
		else
			table.remove(self.jobs, 1)
		end
	end
	self.wait -= dt
	if self.wait <= 0 and next(self.dirty) then
		self.wait = if fresh then 0.03 else 0.12
		self:_show()
	end
	spent += os.clock() - began
end

return Wounds
