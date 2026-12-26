--!nonstrict
-- The people of Camlock whom nobody plays: passers-by, keepers behind their counters, whoever watches at the Cage, and Pat with her sign; and the fox. Runs on every
-- player's machine; the server knows nothing of them, and they change nothing in a fight. Who they are, where they are and who of them is in the picture says Shared.extras,
-- for the page and for us alike; here they get a body, the same as everybody's (body.luau), only without anything that could come off.
--
-- What it may cost decides everything:
--   * Every body is made once, one a frame, and used for as long as the game runs. Each of them has one of the cheapest size; of the middle one there is one a look,
--     lent to whoever stands near. Whoever is not in the picture waits high up in the sky.
--   * The nearest move in every frame, the others in every second, fourth or eighth one, whoever is not in the picture not at all.
--   * So many of them and no more, the nearest first.
-- If a look does not come from the server, those who have it are put together from plain parts (people.luau).
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Crowd = require(Shared.crowd)
local Extras = require(Shared.extras).Extras
local Fox = require(Shared.fox)
local JS = require(Shared.runtime)
local Skeleton = require(Shared.skeleton)
local Body = require(script.Parent.body)
local Parts = require(script.Parent.parts)
local People = require(script.Parent.people)
local Shade = require(script.Parent.shade)
local Tailor = script.Parent:FindFirstChild("tailor") and require(script.Parent.tailor)

local STUDS = Parts.STUDS
local AWAY = CFrame.new(0, 6000, 0)

local WALKERS = if Tailor then Tailor.WALKERS else 16 -- so many passers-by there are (of PASSERS in Shared.crowd)
local MOST = 15 -- so many people are drawn at once, the nearest first
local FAR = 42 -- metres: nobody is drawn beyond
local INDOORS = 18 -- and a keeper in a shop not beyond that
local LAZY = JS.list(8, 15, 27) -- metres from which on they move in every second, fourth and eighth frame
local NEAR, SLACK = 6, 0.7 -- metres up to which somebody has the middle size, and how much later it goes again
local POSES = 9 -- so many of them may move in one frame; the others have to wait for the next one
local BOTH = 2 -- poses in which the old size and the new one are both drawn: Roblox may need a moment to show a model with bones
local FINGERS = 6 -- poses after which fingers follow
local SHADES = 30 -- metres up to which they have a dark spot under them
local TOO_NEAR = 0.65 -- metres: whoever is that near to the camera is not drawn
local ENTERS = 26 -- metres from which on nobody notices that somebody has just come into being
local PATIENCE = 4 -- but behind a counter there is soon somebody, whoever looks on

local OUT = JS.zeros(Skeleton.BONE_COUNT * 12)
local RIGHT, LEFT = 0, 0
for i, b in JS.each(Skeleton.SKELETON) do
	if b.name == "RightHand" then
		RIGHT = i + 1
	elseif b.name == "LeftHand" then
		LEFT = i + 1
	end
end

-- ---------------------------------------------------------------- what they carry

-- In the space of the hand, in metres: fingers along -y, the thumb along +z, the palm of the right hand looks along +x. The same as in client/street/crowd.js.
local hex = Parts.color
local DARK, PAPER, SLEEVE, BAG = hex("#15161c"), hex("#efe6d6"), hex("#b5653a"), hex("#e3ddcf")
local small = { shadow = false }
local lit = { material = Enum.Material.Neon, shadow = false }
local along = { along = "z", shadow = false }
local THINGS = {
	-- The screen looks at whoever holds it.
	phone = { { "block", { 0.043, -0.122, 0.002 }, { 0.014, 0.185, 0.097 }, DARK, small }, { "block", { 0.0505, -0.122, 0.002 }, { 0.002, 0.168, 0.084 }, hex("#7f9fd0"), lit } },
	cup = { { "rod", { 0.055, -0.078, 0.003 }, { 0.074, 0.074, 0.115 }, PAPER, along }, { "rod", { 0.055, -0.078, 0 }, { 0.078, 0.078, 0.044 }, SLEEVE, along } },
	-- Its handles are in the fist, and below it hangs whatever one buys at half past ten in the evening.
	bag = {
		{ "block", { -0.0465, -0.33, 0 }, { 0.117, 0.26, 0.26 }, BAG, small }, { "block", { -0.1055, -0.33, 0 }, { 0.002, 0.2, 0.2 }, hex("#d7603c"), small },
		{ "block", { -0.047, -0.135, -0.075 }, { 0.006, 0.13, 0.024 }, hex("#d8d2c4"), small }, { "block", { -0.047, -0.135, 0.075 }, { 0.006, 0.13, 0.024 }, hex("#d8d2c4"), small },
	},
	-- Round, as it is held up outside every school in the country.
	sign = {
		{ "rod", { 0.05, -0.078, -0.31 }, { 0.034, 0.034, 1.62 }, hex("#22242c"), along }, { "rod", { 0.05, -0.078, 0.56 }, { 0.036, 0.036, 0.12 }, hex("#f2f0e6"), along },
		{ "rod", { 0.05, -0.078, 0.825 }, { 0.47, 0.03, 0.47 }, hex("#14151a"), small }, { "rod", { 0.05, -0.078, 0.825 }, { 0.436, 0.036, 0.436 }, hex("#e9d21b"), small },
		{ "block", { 0.05, -0.078, 0.811 }, { 0.42, 0.038, 0.04 }, hex("#14151a"), small },
	},
}

--- What is written on Pat's sign, on both sides of it.
local function lettered(group)
	local plate = group.parts[4]
	for _, side in { Enum.NormalId.Left, Enum.NormalId.Right } do
		local gui = Instance.new("SurfaceGui")
		gui.Face = side
		gui.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
		gui.CanvasSize = Vector2.new(200, 200)
		gui.LightInfluence = 1
		gui.MaxDistance = 80
		-- The flat ends of the round part look to its sides; which way is up there is turned back here.
		for _, line in { { "STOP", 0.22, 0.27 }, { "CHILDREN", 0.62, 0.14 } } do
			local t = Instance.new("TextLabel")
			t.Position = UDim2.fromScale(0.08, line[2])
			t.Size = UDim2.fromScale(0.84, line[3])
			t.BackgroundTransparency = 1
			t.Font = Enum.Font.GothamBlack
			t.TextColor3 = DARK
			t.TextScaled = true
			t.Text = line[1]
			t.Parent = gui
		end
		gui.Parent = plate
	end
end

-- ---------------------------------------------------------------- the fox

local PAWS = JS.zeros(#Fox.FOX_BONES * 12 + 12)

local RED, DEEP, WHITE, SOCK = hex("#d2602a"), hex("#a8451d"), hex("#f3e9da"), hex("#241a17")
--- Out of plain parts, where Roblox refuses its mesh: which of its bones, what, where on the resting fox, how large.
local PLAIN = {
	{ 0, "ball", { 0, 0.37, -0.2 }, { 0.2, 0.21, 0.36 }, RED }, { 1, "ball", { 0, 0.365, 0.1 }, { 0.2, 0.23, 0.36 }, RED }, { 1, "ball", { 0, 0.35, 0.2 }, { 0.14, 0.17, 0.14 }, WHITE },
	{ 2, "ball", { 0, 0.46, 0.25 }, { 0.17, 0.22, 0.18 }, RED }, { 3, "ball", { 0, 0.585, 0.36 }, { 0.22, 0.18, 0.2 }, RED }, { 3, "ball", { 0, 0.555, 0.48 }, { 0.09, 0.075, 0.22 }, WHITE },
	{ 3, "ball", { 0, 0.565, 0.585 }, { 0.034, 0.03, 0.03 }, SOCK }, { 3, "ball", { -0.07, 0.695, 0.32 }, { 0.075, 0.14, 0.04 }, DEEP }, { 3, "ball", { 0.07, 0.695, 0.32 }, { 0.075, 0.14, 0.04 }, DEEP },
	{ 3, "ball", { -0.078, 0.602, 0.43 }, { 0.022, 0.034, 0.03 }, SOCK }, { 3, "ball", { 0.078, 0.602, 0.43 }, { 0.022, 0.034, 0.03 }, SOCK },
	{ 4, "ball", { 0, 0.385, -0.47 }, { 0.17, 0.17, 0.36 }, RED }, { 5, "ball", { 0, 0.36, -0.7 }, { 0.16, 0.15, 0.3 }, WHITE },
}
for _, s in { 1, -1 } do
	local right = if s < 0 then 0 else 2
	table.insert(PLAIN, { 6 + right, "rod", { s * 0.066, 0.28, 0.158 }, { 0.06, 0.18, 0.07 }, RED })
	table.insert(PLAIN, { 7 + right, "rod", { s * 0.066, 0.1, 0.16 }, { 0.044, 0.2, 0.05 }, SOCK })
	table.insert(PLAIN, { 10 + right, "ball", { s * 0.075, 0.28, -0.25 }, { 0.08, 0.22, 0.16 }, RED })
	table.insert(PLAIN, { 11 + right, "rod", { s * 0.07, 0.09, -0.27 }, { 0.044, 0.18, 0.05 }, SOCK })
end

local function plainFox(parent)
	local model = Instance.new("Model")
	model.Name = "fox"
	local pieces = {}
	for i, p in PLAIN do
		local rest = Fox.FOX_BONES[p[1]].at
		local part, turn = Parts.make(p[2], p[4], p[5], { shadow = false })
		pieces[i] = { part = part, o = p[1] * 12, at = Parts.place(p[3][1] - rest[0], p[3][2] - rest[1], p[3][3] - rest[2]) * turn }
		part.Parent = model
	end
	model.Parent = parent
	local fox = { here = true }
	function fox:pose(out)
		self.here = true
		for _, p in pieces do
			local o = p.o
			local bone = CFrame.new(out[o + 9] * STUDS, out[o + 10] * STUDS, out[o + 11] * STUDS, out[o], out[o + 1], out[o + 2], out[o + 3], out[o + 4], out[o + 5], out[o + 6], out[o + 7], out[o + 8])
			Parts.move(p.part, bone * p.at)
		end
	end
	function fox:hide()
		if self.here then
			self.here = false
			for _, p in pieces do
				Parts.move(p.part, AWAY)
			end
		end
	end
	function fox:destroy()
		model:Destroy()
	end
	return fox
end

-- ---------------------------------------------------------------- who is in the picture

local eye: any, right: any, up: any, ahead: any = nil, nil, nil, nil
local wide, high, slackWide, slackHigh = 1, 1, 1, 1

local function aim(camera)
	eye, right, up, ahead = camera.p, camera.right, camera.up, camera.forward
	local size = workspace.CurrentCamera.ViewportSize
	high = math.tan(math.rad(camera.fov) / 2)
	wide = high * size.X / math.max(1, size.Y)
	slackHigh, slackWide = math.sqrt(1 + high * high), math.sqrt(1 + wide * wide)
end

--- Is any of a ball in the picture? All in metres.
local function inside(x: number, y: number, z: number, r: number): boolean
	local dx, dy, dz = x - eye[0], y - eye[1], z - eye[2]
	local far = dx * ahead[0] + dy * ahead[1] + dz * ahead[2]
	return far > -r
		and math.abs(dx * right[0] + dy * right[1] + dz * right[2]) < math.max(0, far) * wide + r * slackWide
		and math.abs(dx * up[0] + dy * up[1] + dz * up[2]) < math.max(0, far) * high + r * slackHigh
end

-- ---------------------------------------------------------------- everybody

local Passers = {}
Passers.__index = Passers

--- parent: where everything goes. _gore: nobody here bleeds.
function Passers.new(parent, _gore: string?)
	local folder = Instance.new("Folder")
	folder.Name = "Passers"
	folder.Parent = parent
	return setmetatable({ parent = folder, says = {}, ones = {}, lent = {}, whole = false, den = { wait = 0 } }, Passers)
end

--- What has changed in the town: the same as arena:tell() gets, see changes() in client/street/outing.js. It is remembered, so nothing has to be said twice.
function Passers:tell(town)
	for _, k in { "cage", "people", "fox", "room" } do
		if town[k] ~= nil then
			self.says[k] = town[k]
		end
	end
	if self.extras then
		self.extras:tell(town)
	end
end

--- Something has happened in a fight.
function Passers:event(e, _view)
	if self.extras then
		self.extras:event(e)
	end
end

function Passers:_start(view)
	self.ground = view.ground
	self.extras = Extras.new(view.ground, { passers = WALKERS, far = FAR, lazy = LAZY })
	self.extras:tell(self.says)
	self.ones, self.lent, self.whole = {}, {}, false
	local doubles = if Tailor then Tailor.doubles() else {}
	for _, s in JS.each(self.extras.slots) do
		local who = s.o.who
		self.ones[s.i] = {
			key = Constants.HATS[who.hat].key, own = hex(Constants.COLORS[who.color].hex), skin = who.skin, who = who,
			-- Behind a counter in a house one sees nobody from the other end of the street.
			reach = if s.o.n < 0 and who.name ~= "" and who.holds ~= "sign" then INDOORS else FAR,
			sewn = doubles[s.o.n] ~= nil, -- in clothes of their own, see _make
			body = nil, near = nil, on = nil, plain = nil, shade = nil, things = {}, enters = false, waits = 0, change = 0, poses = 0, owed = false, here = false,
			x = 0, z = 0, time = -1, vx = 0, vz = 0, way = Vector3.zero, base = nil, hand = nil, other = nil, -- see _glide
		}
	end
end

--- One body a frame, the nearest first, until everybody has one. Then one of the middle size of every look.
function Passers:_make()
	if self.whole then
		return
	end
	local waiting = false
	for _, s in JS.each(self.extras.order) do
		local one = self.ones[s.i]
		if one.body == nil and one.plain == nil then
			if one.sewn then
				one.key = Tailor.wants(one.who) -- until the server has sewn it nobody sees them; if it cannot, they come in what their look comes in
			end
			if Body.here(one.key) then
				one.body = Body.calm(one.key, 3, self.parent)
				one.body:dress(one.own, one.skin)
				one.shade = Shade.new(self.parent)
				return
			elseif Body.lost(one.key) then
				one.plain = People.new({ id = s.o.id, name = "", color = one.who.color, hat = one.who.hat, skin = one.skin }, self.parent, "off")
				one.plain:show(false)
				one.shade = Shade.new(self.parent)
				return
			end
			waiting = true
		end
	end
	for _, one in self.ones do
		if self.lent[one.key] == nil and one.body then
			self.lent[one.key] = { body = Body.calm(one.key, 2, self.parent), by = nil }
			return
		end
	end
	self.whole = not waiting
end

--- What is in a hand: made when it is first needed, and put away when it is not.
function Passers:_hold(one, what: string, at: CFrame?)
	local group = one.things[what]
	if group == nil then
		if at == nil then
			return
		end
		group = Parts.group(what, THINGS[what], self.parent)
		if what == "sign" then
			lettered(group)
		end
		one.things[what] = group
		group.here = true
	end
	if at then
		group.here = true
		Parts.carry(group, at)
	elseif group.here then
		group.here = false
		Parts.carry(group, AWAY)
	end
end

function Passers:_hide(one)
	if not one.here then
		return
	end
	one.here, one.owed, one.change = false, false, 0
	if one.plain then
		one.plain:show(false)
	else
		one.body:hide()
		self:_back(one)
	end
	one.on = nil
	one.shade:hide()
	for what in one.things do
		self:_hold(one, what, nil)
	end
end

--- The body of the middle size goes back to where the next one can have it.
function Passers:_back(one)
	if one.near then
		one.near:hide()
		self.lent[one.key].by = nil
		one.near = nil
	end
end

--- Puts somebody where Shared.crowd says.
function Passers:_pose(one, s)
	local o = s.o
	local near = false
	if one.body then
		local spare = self.lent[one.key]
		near = s.d < NEAR + (if one.near then SLACK else 0) and (one.near ~= nil or spare ~= nil and spare.by == nil)
		if near and one.near == nil then
			one.near, spare.by = spare.body, one
			one.near:dress(one.own, one.skin)
		end
	end
	Crowd.poses(o, OUT, near)
	local hand, other
	if one.plain then
		one.plain:show(true)
		one.plain:stand(OUT)
		hand, other = one.plain:bone("RightHand"), one.plain:bone("LeftHand")
	else
		local to = if near then one.near else one.body
		one.poses += 1
		to:pose(OUT, to == one.near and (one.on ~= to or one.poses % FINGERS == 0))
		if one.on ~= to then
			if one.on == nil then
				one.on = to
			else
				one.on:pose(OUT, false)
				one.change += 1
				if one.change > BOTH then
					one.change = 0
					one.on = to
					if near then
						one.body:hide()
					else
						self:_back(one)
					end
				end
			end
		elseif one.change > 0 then
			-- It has thought better of it halfway.
			one.change = 0
			if near then
				one.body:hide()
			else
				self:_back(one)
			end
		end
		hand, other = to.at[RIGHT], to.at[LEFT]
	end
	local w = o.walker
	one.vx, one.vz = math.sin(w.yaw) * w.v, math.cos(w.yaw) * w.v
	one.x, one.z, one.time, one.way = w.x, w.z, self.extras.clock, Vector3.zero
	one.base, one.hand, one.other = one.on and one.on.root.CFrame, hand, other
	one.here = true
	local what = o.hand
	for name in one.things do
		if name ~= what and name ~= o.carry then
			self:_hold(one, name, nil)
		end
	end
	if what ~= "" then
		self:_hold(one, what, hand)
	end
	if o.carry ~= "" then
		self:_hold(one, o.carry, other)
	end
	if s.d < SHADES then
		one.shade:put(w.x, w.y, w.z)
	else
		one.shade:hide()
	end
end

--- Whoever gets a new pose only now and then still moves on in every frame, all of them in one piece: otherwise they would come down the street in jerks.
function Passers:_glide(one, s, dt: number)
	if math.abs(one.vx) + math.abs(one.vz) < 0.08 then
		return
	end
	local way = one.way + Vector3.new(one.vx * dt * STUDS, 0, one.vz * dt * STUDS)
	one.way = way
	if one.plain then
		one.plain:shift(way)
	else
		one.on.root.CFrame = one.base + way
	end
	local o = s.o
	if o.hand ~= "" then
		self:_hold(one, o.hand, one.hand + way)
	end
	if o.carry ~= "" then
		self:_hold(one, o.carry, one.other + way)
	end
	if s.d < SHADES then
		one.shade:put(one.x + way.X / STUDS, o.walker.y, one.z + way.Z / STUDS)
	end
end

--- The fox goes about its business whoever looks; it has a body as soon as there is one.
function Passers:_fox(dt: number)
	local extras, den = self.extras, self.den
	if den.body == nil then
		den.wait -= dt
		if den.wait > 0 then
			return
		end
		den.wait = 0.5
		local ok, body = pcall(Body.fox, self.parent)
		if not ok then
			warn(`The fox stays a plain one: {body}`)
		end
		if ok and body == nil then
			return
		end
		den.body = if ok and body then body else plainFox(self.parent)
		den.shade = Shade.new(self.parent, 0.42)
	end
	if not extras.foxSeen then
		if den.body.here then
			den.body:hide()
			den.shade:hide()
		end
		return
	end
	local fox = extras.fox
	Fox.foxPose(fox, PAWS, extras.clock, extras.under)
	den.body:pose(PAWS, false)
	local dx, dz = math.sin(fox.yaw) * 0.2, math.cos(fox.yaw) * 0.2
	den.shade:put(fox.x - dx, fox.y, fox.z - dz, nil, fox.x + dx, fox.z + dz)
end

--- Every frame. view: of timeline.js, camera: ours.
function Passers:update(view, dt: number, camera)
	if view.ground == nil or view.map ~= "town" then
		return
	end
	if self.ground ~= view.ground then
		self:clear()
		self:_start(view)
	end
	local extras = self.extras
	aim(camera)
	extras:look(view, eye[0], eye[1], eye[2], inside)
	view.crowd = extras.told -- for whoever makes it heard: client/audio/district.js
	self:_make()
	local drawn, posed = 0, 0
	for _, s in JS.each(extras.order) do
		local one = self.ones[s.i]
		if one.body or one.plain then
			if not one.enters then
				one.waits += dt
				one.enters = not s.seen or s.d > ENTERS or s.o.n < 0 and one.waits > PATIENCE
			end
			if one.enters and s.seen and drawn < MOST and s.d < one.reach and s.d > TOO_NEAR then
				drawn += 1
				if s.due or one.owed or not one.here then
					one.owed = posed >= POSES
					if not one.owed then
						posed += 1
						self:_pose(one, s)
					end
				end
				if one.time ~= extras.clock then
					self:_glide(one, s, dt)
				end
			else
				self:_hide(one)
			end
		end
	end
	self.drawn, self.posed = drawn, posed
	self:_fox(dt)
end

--- The streets have been opened anew: nobody is left. Call it between two frames.
function Passers:clear()
	for _, one in self.ones do
		for _, thing in { one.body or false, one.plain or false, one.shade or false } do
			if thing then
				thing:destroy()
			end
		end
		for _, group in one.things do
			group.model:Destroy()
		end
	end
	for _, spare in self.lent do
		spare.body:destroy()
	end
	if self.den.body then
		self.den.body:destroy()
		self.den.shade:destroy()
	end
	self.ones, self.lent, self.extras, self.ground, self.whole, self.den = {}, {}, nil, nil, false, { wait = 0 }
end

return Passers
