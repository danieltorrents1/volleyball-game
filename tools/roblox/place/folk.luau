--!nonstrict
-- Who and what there is to see in a fight: everybody with what they hold, what lies about, pigeons and bullets. Runs on every player's machine.
--
-- From the first second on people are put together from plain parts (people.luau). As soon as the real ones have come from the server
-- (body.luau) one after the other changes over, where they stand and in the middle of what they do: figure.js goes on from what it
-- remembers of them, and for a few frames both are drawn, because a model with bones may need a moment until Roblox shows it. Whatever
-- does not come or does not work stays plain. The same goes for weapons, see armoury.luau.
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local JS = require(Shared.runtime)
local WEAPONS = require(Shared.weapons).WEAPON_LIST
local Armoury = require(script.Parent.armoury)
local Body = require(script.Parent.body)
local Parts = require(script.Parent.parts)
local People = require(script.Parent.people)
local Wounds = require(script.Parent.wounds)
local Shade = require(script.Parent.shade)
--- Shows how clean everybody's shoes are. Not in every small place that tries something out.
local Trainers = script.Parent:FindFirstChild("trainers") and require(script.Parent.trainers)
--- Puts together what people have bought.
local Tailor = script.Parent:FindFirstChild("tailor") and require(script.Parent.tailor)

local STUDS = Parts.STUDS
local BOTH = 20 -- frames in which the plain body and the real one are drawn together: Roblox needs a moment to show a mesh for the first time
local SHADES = 45 -- metres from which on nobody looks for the dark spot under somebody
local SHOES = 16 -- and from which on nobody looks at their shoes

local RIGHT, LEFT = 27, 49 -- the bones of the feet, counted from 1 as in body.luau

local Folk = {}
Folk.__index = Folk

--- parent: where everything goes, gore: "off", "mild" or "real" (see settings).
local GLOWS = { shadow = false, material = Enum.Material.Neon }
local LINE = { { "rod", { 0, 0, -0.3 }, { 0.013, 0.013, 0.6 }, Parts.color("#ffe9c4"), { along = "z", shadow = false, material = Enum.Material.Neon } } }
local FIRE = { { "ball", { 0, 0, 0.15 }, { 0.09, 0.09, 0.3 }, Parts.color("#ffab45"), GLOWS }, { "ball", { 0, 0, 0.09 }, { 0.055, 0.055, 0.18 }, Parts.color("#fff4dc"), GLOWS } }
local BEHIND = { line = CFrame.new(), bolt = CFrame.new(0, 0, -0.5 * STUDS) }

function Folk.new(parent, gore: string)
	Body.start(gore)
	if Tailor then
		Tailor.follow(function(pack, key: string, meshes)
			Body.prepare(pack, key, meshes, gore)
		end)
	end
	Armoury.start()
	return setmetatable({ parent = parent, gore = gore, turn = 0, people = {}, held = {}, loose = {}, birds = {}, shots = { line = {}, bolt = {} }, bangs = {}, nextBang = 0 }, Folk)
end

--- All of what figure.js remembers of somebody once more: two bodies cannot go on from the same.
local function twin(v)
	if type(v) ~= "table" then
		return v
	end
	local copy = {}
	for k, x in v do
		copy[k] = twin(x)
	end
	return copy
end

--- The name of the look somebody is to be drawn in. now: the one they are drawn in at present, if any. Until the clothes they wear are ready they keep on the old ones;
--- and whoever is not there yet, or has become somebody else on the title, comes in what that look comes in, which is there from the start.
local function lookOf(f, now: string?): string
	local own = Constants.HATS[f.hat].key
	local key = if Tailor then Tailor.wants(f) else own
	if key == own or Body.ready(key) or now and string.match(now, "^%S+") == own then
		return key
	end
	return own
end

--- The real body of a fighter, or nil. state: what figure.js knows of them, if a plain one has been drawn before.
function Folk:_real(f, state, now: string?)
	local key = lookOf(f, now)
	if not Body.ready(key) then
		return nil
	end
	local ok, person = pcall(Body.person, f, self.parent, self.gore, state and twin(state), key)
	if not ok then
		warn(`{key} stays a plain person: {person}`)
		Body.forget(key)
		return nil
	end
	return person
end

local function gone(one)
	one.shade:destroy()
	if one.trainers then
		one.trainers:destroy()
	end
	if one.plain then
		one.plain:destroy()
	end
	if one.real then
		one.real:destroy()
	end
end

--- Whoever is to be drawn as this fighter: { plain, real, shade }, one of the first two or for a moment both.
function Folk:_who(f)
	local one = self.people[f.id]
	if one and (one.color ~= f.color or one.hat ~= f.hat or one.skin ~= f.skin) then
		gone(one)
		one = nil
	end
	if one == nil then
		one = { color = f.color, hat = f.hat, skin = f.skin, both = 0, seen = 0, real = self:_real(f, nil), shade = Shade.new(self.parent) }
		if one.real == nil then
			one.plain = People.new(f, self.parent, self.gore)
		end
		self.people[f.id] = one
	elseif one.real == nil and not self.busy then
		-- One a frame, so that nothing stops when four of them are ready at the same time.
		one.real = self:_real(f, one.plain.state)
		self.busy = one.real ~= nil
	elseif one.real and one.plain == nil and not self.busy and one.real.body.look.key ~= lookOf(f, one.real.body.look.key) then
		-- They have changed. As soon as the new clothes are ready both are drawn for a moment, as with the plain ones above.
		local new = self:_real(f, one.real.state, one.real.body.look.key)
		if new then
			one.plain, one.real, one.both, self.busy = one.real, new, 0, true
		end
	end
	return one
end

--- Only so much of a body is to be seen, 0 to 1: whoever stands right in front of the lens fades, see `fades` in client/camera.js.
local function fade(body, solid: number)
	if body == nil or (body.solid or 1) == solid then
		return
	end
	body.solid = solid
	for _, part in body.model:GetDescendants() do
		if part:IsA("BasePart") then
			part.LocalTransparencyModifier = 1 - solid
		end
	end
end

--- One frame of somebody. Returns whether their weapon has to follow.
function Folk:_person(one, f, view, seen: boolean): boolean
	if one.both > BOTH then
		one.plain:destroy()
		one.plain, one.both = nil, 0
	end
	local plain, real = one.plain, one.real
	fade(plain, f.solid or 1)
	fade(real, f.solid or 1)
	if plain then
		plain:show(seen)
		if seen then
			plain:update(f, view)
		end
	end
	if real then
		real:show(seen)
	end
	if not seen then
		return false
	end
	if real then
		real:update(f, view)
		if plain then
			if one.both == 0 and plain.stained_at then
				for _, s in plain:stained_at() do
					real:stain(s.part, s.p, s.dmg)
				end
			end
			one.both += 1
			return true
		end
		return real.posed
	end
	return plain.posed
end

--- How clean their trainers are, see trainers.luau. follows: whether their feet have moved, nil if nobody sees them.
function Folk:_shoes(one, clean: number?, follows: boolean?)
	local now = one.trainers
	if now and now.clean ~= clean then
		now:destroy() -- before anything of it is moved in this frame
		now, one.trainers = nil, nil
	end
	if now == nil and follows and Trainers.shows(clean) then
		now = Trainers.new(self.parent, clean)
		one.trainers = now
	end
	if now == nil then
		return
	elseif follows == nil then
		now:hide()
	elseif follows or not now.here then
		if one.real and one.real.body.shown then
			now:on(one.real.body:bone(RIGHT), one.real.body:bone(LEFT))
		elseif one.plain and one.plain.bone then
			now:on(one.plain:bone("RightFoot"), one.plain:bone("LeftFoot"))
		end
	end
end

--- The weapon that belongs to `id` in one of the lists, made anew when it has changed or when there is a better one of it by now.
function Folk:_weapon(list, id: number, w: number)
	local slot = list[id]
	if slot == nil or slot.w ~= w or slot.group and Armoury.stale(slot.group) then
		if slot and slot.group then
			slot.group.model:Destroy()
		end
		slot = { w = w, group = Armoury.new(w, self.parent), seen = 0 }
		list[id] = slot
	end
	slot.seen = self.turn
	return slot.group
end

--- What nobody has mentioned in this frame is no longer there.
function Folk:_sweep(list, drop)
	for id, v in list do
		if v.seen ~= self.turn then
			drop(v)
			list[id] = nil
		end
	end
end
local function dropGroup(v)
	local group = v.group or v
	if group.model then
		group.model:Destroy()
	end
end

--- Every frame. eye: the camera's place in metres, a list from 0.
function Folk:update(view, dt: number, camera)
	self.turn += 1
	self.busy = false
	local eye = camera.p
	local function away(p, i: number): number
		return math.sqrt((p[i] - eye[0]) ^ 2 + (p[i + 1] - eye[1]) ^ 2 + (p[i + 2] - eye[2]) ^ 2)
	end
	for _, f in JS.each(view.fighters) do
		local one = self:_who(f)
		one.seen = self.turn
		local solid = f.solid or 1
		local seen = solid > 0.02
		local follows = self:_person(one, f, view, seen)
		if seen and away(f.pos, 6) < SHADES then
			-- Under the hips; under all of whoever lies there.
			local lies = (f.floor or 0) ~= 0 or not f.alive
			one.shade:under(view.ground, f.pos[6], f.pos[7], f.pos[8], if lies then 0.3 else 1, if lies then f.pos[3] else nil, if lies then f.pos[5] else nil)
		else
			one.shade:hide()
		end
		if Trainers then
			self:_shoes(one, f.clean, if solid > 0.95 and away(f.pos, 0) < SHOES then follows else nil)
		end
		local arm = self:_weapon(self.held, f.id, f.w)
		if arm then
			local shown = f.alive and solid > 0.6 and not f.away
			Parts.show(arm, shown)
			if shown and follows then
				Armoury.put(arm, f.wp, f.wq, f, nil, dt)
				Wounds.wet(arm, f, self.gore)
			end
		end
	end
	for _, it in JS.each(view.items) do
		local arm = self:_weapon(self.loose, it.id, it.w)
		if arm then
			Armoury.put(arm, it.p, it.q, nil, it, dt)
		end
	end
	self:_sweep(self.people, gone)
	self:_sweep(self.held, dropGroup)
	self:_sweep(self.loose, dropGroup)

	-- Whoever is out watches as a pigeon.
	for _, b in JS.each(view.birds) do
		local v = self.birds[b.pid]
		if v == nil then
			v = Parts.group("pigeon", {
				{ "ball", { 0, 0, 0 }, { 0.15, 0.15, 0.27 }, Parts.color("#8d97b0") },
				{ "ball", { 0, 0.1, 0.11 }, { 0.09, 0.1, 0.09 }, Parts.color("#59627d") },
				{ "ball", { 0, 0.1, 0.165 }, { 0.022, 0.022, 0.05 }, Parts.color("#e39a3a") },
				{ "ball", { 0, 0.05, 0.075 }, { 0.1, 0.08, 0.1 }, Parts.color("#4a8a72") },
				{ "block", { 0, 0.0, -0.17 }, { 0.09, 0.02, 0.13 }, Parts.color("#636c88") },
				{ "block", { 0.1, 0.04, -0.01 }, { 0.16, 0.016, 0.14 }, Parts.color("#bcc5d6") },
				{ "block", { -0.1, 0.04, -0.01 }, { 0.16, 0.016, 0.14 }, Parts.color("#bcc5d6") },
			}, self.parent)
			self.birds[b.pid] = v
		end
		v.seen = self.turn
		local flap = if b.air then math.sin(view.time * 22) * 0.12 else 0
		Parts.carry(v, Parts.at(b.p) * CFrame.new(0, flap, 0) * CFrame.Angles(0, b.yaw, 0))
	end
	self:_sweep(self.birds, dropGroup)

	-- Shots: a thin pale line for something fast in the air, no firework, and bolts as they are.
	local flying = { line = 0, bolt = 0 }
	for _, s in JS.each(view.shots) do
		local kind = if WEAPONS[s.w].key == "musket" then "bolt" else "line"
		local list = self.shots[kind]
		local n = flying[kind] + 1
		flying[kind] = n
		if list[n] == nil then
			list[n] = Parts.group("shot", if kind == "bolt" then Parts.bolt(0.5) else LINE, self.parent)
		end
		Parts.show(list[n], true)
		local at, way = Vector3.new(s.p[0], s.p[1], s.p[2]) * STUDS, Vector3.new(s.d[0], s.d[1], s.d[2])
		Parts.carry(list[n], CFrame.lookAt(at, at - way) * BEHIND[kind])
	end
	for kind, list in self.shots do
		for i = flying[kind] + 1, #list do
			Parts.show(list[i], false)
		end
	end
	-- Burning powder in front of a barrel, for two or three pictures.
	for _, o in self.bangs do
		if o.left > 0 then
			o.left -= dt
			if o.left <= 0 then
				Parts.show(o.group, false)
			end
		end
	end
end

--- A gun goes off: fire in front of it, and whatever stands near is lit for as long.
function Folk:_bang(e)
	self.nextBang = self.nextBang % 3 + 1
	local o = self.bangs[self.nextBang]
	if o == nil then
		o = { group = Parts.group("bang", FIRE, self.parent), left = 0 }
		local light = Instance.new("PointLight")
		light.Color, light.Range, light.Brightness, light.Shadows = Parts.color("#ffc27a"), 14, 5, false
		light.Parent = o.group.parts[1]
		self.bangs[self.nextBang] = o
	end
	o.left = 0.045
	local at = Vector3.new(e.p[0], e.p[1], e.p[2]) * STUDS
	Parts.show(o.group, true)
	Parts.carry(o.group, CFrame.lookAt(at, at - Vector3.new(e.d[0], e.d[1], e.d[2])))
end

--- A blow that drew blood leaves its mark on whom it hit.
function Folk:event(e, _view)
	if e.k == "shot" and WEAPONS[e.w].key ~= "musket" then
		self:_bang(e)
	end
	local one = self.people[e.f]
	if e.k == "hit" and one and e.kind ~= "blunt" and e.w ~= 0 then
		(one.real or one.plain):stain(e.part, e.p, e.dmg)
	end
end

--- Which part of whom one is aiming at: only plain people light up there. id: -1 = nobody.
function Folk:mark(id: number, part: number)
	for i, one in self.people do
		if one.plain and one.plain.mark then -- (while they change clothes the old real body stands there)
			one.plain:mark(if i == id then part else -1)
		end
	end
end

return Folk
