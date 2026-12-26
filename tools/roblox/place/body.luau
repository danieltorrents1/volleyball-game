--!nonstrict
-- A real person out of the meshes that pack.luau made: one skeleton, skin and clothes hanging on it, posed by Shared.figure like in the
-- page. Runs on every player's machine.
--
-- What Roblox made us do:
--   * One skeleton moves all pieces, because they are welded to the part it lies in and their joints have the names of its bones.
--   * Nothing is ever made visible or invisible, bigger or smaller: Roblox then draws nothing of that person for a moment. Whatever is
--     not wanted is put somewhere else. The two other sizes of a body wait high up in the sky, and a cut that is closed is folded up
--     inside the limb (see packPerson in pack.mjs).
--   * A Humanoid sits in the model only so that the whole person is drawn in one go. It sleeps.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = script.Parent.Parent.Shared
local Constants = require(Shared.constants)
local Figure = require(Shared.figure)
local JS = require(Shared.runtime)
local Pack = require(script.Parent.pack)
local Parts = require(script.Parent.parts)
--- Shares out the turn of an arm between shoulder and collarbone, as the page does before it draws.
local Sleeves = Shared:FindFirstChild("sleeves") and require(Shared.sleeves)
--- The painter of cuts. Without it they are plain and dark.
local Flesh = Shared:FindFirstChild("flesh") and require(Shared.flesh)
--- Paints wounds and blood into a picture of one's own.
local Wounds = script.Parent:FindFirstChild("wounds") and require(script.Parent.wounds)
--- Knows in which look somebody is to be drawn who wears what they have bought.
local Tailor = script.Parent:FindFirstChild("tailor") and require(script.Parent.tailor)

local STUDS = Parts.STUDS
local AWAY = CFrame.new(0, 6000, 0)
local CLOSED = CFrame.Angles(0, 0, math.pi)
local OPEN = CFrame.new()
local FIELD = 48 -- pixels of the picture of one cut
local PLAIN = Color3.fromHex("#5c201a") -- a cut that shows nothing
local FINGERS = 8 -- further away they only follow every so many frames

local Body = {}
Body.__index = Body

local LOOKS = {} -- key -> everything that all people of this look share
local ASKED = {}
local LOST = {} -- those that will never be ready
local none = false -- are there no real people in this place at all?
local cutLooks = {} -- level of blood -> the picture of cuts

-- ---------------------------------------------------------------- colours

local function linear(v: number): number
	return if v <= 0.04045 then v / 12.92 else ((v + 0.055) / 1.055) ^ 2.4
end
local function srgb(v: number): number
	return if v <= 0.0031308 then v * 12.92 else 1.055 * v ^ (1 / 2.4) - 0.055
end

--- Clothes in somebody's colour are a little darker than the button in the menu, as in the page.
local function coat(own: Color3): Color3
	return Color3.new(srgb(linear(own.R) * 0.86), srgb(linear(own.G) * 0.86), srgb(linear(own.B) * 0.86))
end

-- ---------------------------------------------------------------- what all people of one look share

--- The picture of all cuts, painted here and now and never uploaded: one field each, and one for the dark inside of clothes.
local function cutLook(index, gore: string)
	if cutLooks[gore] then
		return cutLooks[gore]
	end
	local n = #index.kinds
	local wide = (n + 1) * FIELD
	local px = buffer.create(wide * FIELD * 4)
	local function dot(x: number, y: number, r: number, g: number, b: number, tint: number)
		local o = (y * wide + x) * 4
		buffer.writeu8(px, o, r)
		buffer.writeu8(px, o + 1, g)
		buffer.writeu8(px, o + 2, b)
		buffer.writeu8(px, o + 3, tint)
	end
	local own = math.round(255 * srgb(0.42 * index.lighter)) -- with the tint of the skin on it: as if they were solid
	for k, kind in index.kinds do
		local c = if gore ~= "mild" and gore ~= "off" and Flesh then Flesh.cutTexture(kind, FIELD) else nil
		for y = 0, FIELD - 1 do
			for x = 0, FIELD - 1 do
				if c then
					-- Fresh meat is darker than the pictures in a book of anatomy.
					local o = (y * FIELD + x) * 4
					local function fresh(v: number)
						return math.clamp(math.round(v * 0.8), 0, 255)
					end
					dot((k - 1) * FIELD + x, y, fresh(c[o]), fresh(c[o + 1]), fresh(c[o + 2]), 0)
				elseif gore == "off" then
					dot((k - 1) * FIELD + x, y, own, own, own, 255)
				else
					dot((k - 1) * FIELD + x, y, math.round(PLAIN.R * 255), math.round(PLAIN.G * 255), math.round(PLAIN.B * 255), 0)
				end
			end
		end
		Pack.breathe()
	end
	for y = 0, FIELD - 1 do
		for x = 0, FIELD - 1 do
			local light = math.clamp((x / FIELD - 0.35) / 0.22, 0, 1)
			dot(n * FIELD + x, y, math.round(6 + 14 * light), math.round(4 + 12 * light), math.round(5 + 13 * light), 0)
		end
	end
	-- Flesh is wet, cloth is not.
	local rough = buffer.create((n + 1) * 8 * 8 * 4)
	for i = 0, (n + 1) * 64 - 1 do
		local v = if i % ((n + 1) * 8) >= n * 8 then 240 elseif gore == "off" then 150 else 80
		buffer.writeu32(rough, i * 4, v * 0x10101 + 0xff000000)
	end
	local look = game:GetService("AssetService"):CreateSurfaceAppearanceAsync({
		ColorMap = Content.fromObject(Pack.picture({ wide, FIELD }, px)),
		RoughnessMap = Content.fromObject(Pack.picture({ (n + 1) * 8, 8 }, rough)),
	})
	look.AlphaMode = Enum.AlphaMode.TintMask
	cutLooks[gore] = look
	return look
end

--- Puts one size of a look together, to be copied for each person: { model, and what of it has to be moved, by name }. calm: for somebody of whom nothing ever comes
--- off, see Body.calm.
local function build(look, size: number, calm: boolean?)
	local index, about = look.index, look.about
	local name = Pack.SIZES[size]
	local bones, joints = Pack.bones(index), Pack.joints(index, about)
	local model = Instance.new("Model")
	model.Name = name
	local root = Instance.new("Part")
	root.Name = "Root"
	root.Size = Vector3.new(1, 1, 1)
	root.Transparency = 1
	root.Anchored = true
	root.CanCollide = false
	root.CanQuery = false
	root.CanTouch = false
	root.CastShadow = false
	root.CFrame = AWAY
	root.Parent = model
	model.PrimaryPart = root

	local made = {}
	local plan = { model = model, back = bones[1]:Inverse(), bones = {}, fingers = {}, halves = {}, ghosts = {}, lids = {}, faces = {} }
	local function bone(title: string, on, at: CFrame)
		local b = Instance.new("Bone")
		b.Name = title
		b.CFrame = at
		b.Parent = on
		made[title] = b
		return b
	end
	--- A bone of the skeleton, and before it whatever it hangs on.
	local function real(i: number)
		local title, up = index.bones[i][1], index.bones[i][2]
		if made[title] then
			return made[title]
		end
		if up == 0 then
			return bone(title, root, bones[i])
		end
		local on = real(up)
		local at = bones[up]:ToObjectSpace(bones[i])
		-- Only the bones of the fingers have numbers. Behind the skeleton come the lower halves of long bones.
		local list = if i > Figure.BONES then plan.halves elseif string.find(title, "%d$") then plan.fingers else plan.bones
		table.insert(list, { name = title, i = i, up = up, inv = at:Inverse() })
		return bone(title, on, at)
	end
	--- Any joint of the index. Only those a mesh of this size hangs on are made.
	local function joint(j: number)
		local o = about.joints[j]
		if made[o.name] then
			return made[o.name]
		end
		if o.cuts and calm then
			-- Hanging on the bone it goes with, it never has to be moved.
			return bone(o.name, real(o.bone), OPEN)
		elseif o.cuts then
			local at = bones[o.segment]:ToObjectSpace(bones[o.bone])
			table.insert(plan.ghosts, { name = o.name, i = o.bone, up = o.segment, inv = at:Inverse(), cuts = o.cuts })
			return bone(o.name, real(o.segment), at)
		elseif o.bone then
			return real(o.bone)
		elseif o.face then
			table.insert(plan.faces, { name = o.name, by = about.face[o.face] })
			return bone(o.name, real(look.head), bones[look.head]:ToObjectSpace(joints[j]))
		end
		local lid = { name = o.name, bit = bit32.lshift(1, about.lids[o.lid].part), shut = if o.as and not o.fold then OPEN else CLOSED }
		if o.as then
			-- Where the two joints are that it has to know once the cut is open.
			local function way(k: number)
				local w = about.joints[k]
				return { i = w.bone, up = w.segment, cuts = w.cuts, rel = w.cuts and bones[w.segment]:ToObjectSpace(bones[w.bone]) }
			end
			lid.on, lid.as = way(o.twin), way(o.as)
			lid.back, lid.fore = joints[j]:ToObjectSpace(joints[o.twin]), joints[o.as]:ToObjectSpace(joints[j])
		end
		table.insert(plan.lids, lid)
		return bone(o.name, joint(o.twin), joints[o.twin]:ToObjectSpace(joints[j]))
	end

	for title, what in Pack.pieces(about) do
		local side = string.match(title, `^{name}_(%a+)$`) or if title == "cut" and size < 3 and not calm then "cut" else nil
		if side then
			local part = look.folder:FindFirstChild(title):Clone()
			for _, j in what.joints do
				joint(j)
			end
			part.Name = side
			part.Anchored = false
			part.CFrame = root.CFrame * CFrame.new(what.mid[1], what.mid[2], what.mid[3])
			if side == "cloth" and about.hem > 0 then
				-- One looks into a gown from below once a leg is gone.
				part.DoubleSided = true
			end
			if side ~= "cut" then
				look.skin:Clone().Parent = part
			end
			part.Parent = model
			local weld = Instance.new("WeldConstraint")
			weld.Part0 = root
			weld.Part1 = part
			weld.Parent = part
		end
	end
	local sleeper = Instance.new("Humanoid")
	sleeper.EvaluateStateMachine = false
	sleeper.RequiresNeck = false
	sleeper.BreakJointsOnDeath = false
	sleeper.AutomaticScalingEnabled = false
	sleeper.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	sleeper.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	sleeper.Parent = model
	return plan
end

--- Gets one look ready. Yields. folder: its meshes, from the server, gore: the level of blood, for its cuts.
function Body.prepare(pack, key: string, folder: Folder, gore: string)
	local index = pack.index
	local about = Pack.about(pack, key)
	local ready = ReplicatedStorage:FindFirstChild("Looks")
	local skin = ready and ready:FindFirstChild(key)
	if skin == nil then
		skin = game:GetService("AssetService"):CreateSurfaceAppearanceAsync({ ColorMap = Pack.image(pack, about.color), RoughnessMap = Pack.image(pack, about.rough) })
		skin.AlphaMode = Enum.AlphaMode.TintMask
	end
	Pack.breathe()
	local look = { key = key, index = index, about = about, folder = folder, skin = skin, sizes = {}, gore = gore, cut = cutLook(index, gore), pack = pack }
	for i, b in index.bones do
		if b[1] == "Head" then
			look.head = i
		end
	end
	for size = 1, 3 do
		look.sizes[size] = build(look, size)
		Pack.breathe()
	end
	LOOKS[key] = look
end

--- Gets everybody ready in the background as they come from the server, first those who have been asked for. Call it once. ended: called
--- at the end, if there is one.
function Body.start(gore: string, ended)
	local pack = Pack.here()
	if pack == nil then
		none = true
		return
	end
	local todo, lost = table.clone(pack.index.people), {}
	for _, hat in JS.each(Constants.HATS) do
		LOST[hat.key] = table.find(todo, hat.key) == nil or nil
	end
	task.spawn(function()
		while #todo > 0 do
			local pick, meshes = nil, nil
			for i = #todo, 1, -1 do
				local key = todo[i]
				local folder, may = Pack.come(key)
				if folder and (pick == nil or ASKED[key] or not ASKED[todo[pick]]) then
					pick, meshes = i, folder
				elseif not may then
					table.remove(todo, i)
					pick = if pick then pick - 1 else nil
					table.insert(lost, key)
					LOST[key] = true
				end
			end
			if pick then
				local key = table.remove(todo, pick)
				local ok, message = pcall(Body.prepare, pack, key, meshes, gore)
				if not ok then
					LOST[key] = true
					warn(`{key} stays a plain person: {message}`)
				end
				task.wait()
			elseif #todo > 0 then
				task.wait(0.2)
			end
		end
		if lost[1] then
			warn(`{table.concat(lost, ", ")}: plain people, because no meshes came from the server`)
		end
		if ended then
			ended()
		end
	end)
end

--- Is this look ready? If not it comes next.
function Body.ready(key: string): boolean
	ASKED[key] = true
	return LOOKS[key] ~= nil
end

--- The same without asking for it: whoever only walks past does not come before those who fight.
function Body.here(key: string): boolean
	return LOOKS[key] ~= nil
end

--- Something about this look does not work here: from now on nobody has it any more.
function Body.forget(key: string)
	LOOKS[key] = nil
	LOST[key] = true
end

--- Is there no hope of a real body for this look?
function Body.lost(key: string): boolean
	return none or LOST[key] == true
end

-- ---------------------------------------------------------------- one person

--- One person, or nil if this look is not ready. key: of HATS. colours = { own: Color3 of the clothes, skin: number in SKINS }.
function Body.new(key: string, colours)
	local look = LOOKS[key]
	if look == nil then
		return nil
	end
	local model = Instance.new("Model")
	model.Name = key
	local tone = look.index.tones[colours.skin + 1]
	local self = setmetatable({
		model = model, look = look, tone = Color3.new(tone[1], tone[2], tone[3]), coat = coat(colours.own), off = 0, sizes = {}, shown = nil, want = 1,
		at = {}, turn = 0, held = {}, moods = table.create(8, 0),
	}, Body)
	self:far(0)
	return self
end

--- Makes one of the three sizes for this person. It waits out of sight until it is wanted.
function Body:_dress(size: number)
	local plan = self.look.sizes[size]
	local model = plan.model:Clone()
	local found = {}
	for _, o in model:GetDescendants() do
		if o:IsA("Bone") then
			found[o.Name] = o
		end
	end
	for _, side in { "skin", "cloth", "cut" } do
		local part = model:FindFirstChild(side)
		if part then
			local paint = if side == "cut" then self.look.cut:Clone() else part:FindFirstChildOfClass("SurfaceAppearance")
			if self.own and side ~= "cut" then
				paint:Destroy()
				paint = self.own:Clone()
			end
			paint.Color = if side == "cloth" then self.coat else self.tone
			paint.Parent = part
		end
	end
	local function bind(list)
		local mine = table.create(#list)
		for k, o in list do
			mine[k] = setmetatable({ bone = found[o.name] }, { __index = o })
			-- Written out, because looking things up in the plan every frame would cost more than the sums.
			mine[k].i, mine[k].up, mine[k].inv, mine[k].cuts = o.i, o.up, o.inv, o.cuts
		end
		return mine
	end
	local s = {
		model = model, root = model:FindFirstChild("Root"), back = plan.back, bones = bind(plan.bones), fingers = bind(plan.fingers), halves = bind(plan.halves), ghosts = bind(plan.ghosts),
		lids = bind(plan.lids), faces = bind(plan.faces), loose = {}, off = nil, age = 0, broken = 0, moods = table.create(8, 0),
	}
	model.Parent = self.model
	self.sizes[size] = s
	return s
end

--- A picture of their own instead of the one that everybody of this look shares: wounds.luau paints into it. Better before anybody looks.
function Body:wear(own)
	self.own = own
	for _, s in self.sizes do
		for _, side in { "skin", "cloth" } do
			local part = s.model:FindFirstChild(side)
			if part then
				local old, new = part:FindFirstChildOfClass("SurfaceAppearance"), own:Clone()
				new.Color = old.Color
				new.Parent = part
				old:Destroy()
			end
		end
	end
end

--- How far away it is seen from: 0 near, 1 further away, 2 far. The change comes with one of the next poses, when Roblox has drawn the
--- other size once out of sight, so nothing blinks.
function Body:far(level: number)
	self.want = if self.off ~= 0 then math.min(level, 1) + 1 else level + 1
	if self.sizes[self.want] == nil then
		self:_dress(self.want)
	end
end

--- Limbs that are gone, as bits: 1 << part for every part (PART in Shared.constants), as the rules have them in `off`.
function Body:limbs(off: number)
	if off ~= self.off then
		self.off = off
		self:far(self.want - 1)
	end
end

--- Takes a limb off and shows the cut on both sides, or puts it back on. limb: number of the part.
function Body:cut(limb: number, back: boolean?)
	local bit = bit32.lshift(1, limb)
	self:limbs(if back then bit32.band(self.off, bit32.bnot(bit)) else bit32.bor(self.off, bit))
end

local function open(s, off: number)
	for _, g in s.ghosts do
		g.stiff = bit32.band(off, g.cuts) ~= 0
		if g.stiff then
			g.bone.Transform = OPEN
		end
	end
	s.loose = {}
	for _, l in s.lids do
		local shut = bit32.band(off, l.bit) == 0
		l.bone.Transform = if shut then l.shut else OPEN
		if not shut and l.as then
			table.insert(s.loose, l)
		end
	end
	s.off = off
end

--- Where a joint is: beside its segment if one of its cuts has been made, else where its bone is.
local function where(w, at, off: number): CFrame
	return if w.cuts and bit32.band(off, w.cuts) ~= 0 then at[w.up] * w.rel else at[w.i]
end

local function move(list, at)
	for _, b in list do
		b.bone.Transform = b.inv * at[b.up]:ToObjectSpace(at[b.i])
	end
end

--- One bone of figure.js: twelve numbers from o on, three rows of its rotation and then its place in metres.
local function frame(out, o: number): CFrame
	return CFrame.new(out[o + 9] * STUDS, out[o + 10] * STUDS, out[o + 11] * STUDS, out[o], out[o + 1], out[o + 2], out[o + 3], out[o + 4], out[o + 5], out[o + 6], out[o + 7], out[o + 8])
end

--- Puts every bone where figure.js says. out: twelve numbers a bone from 0 on, halves: the same for the lower halves of the long bones,
--- bend: how far each of these is broken away from its bone (`feel.bend` of the fighter; nil: nothing is broken).
function Body:pose(out, halves, bend)
	local at = self.at
	local whole = Figure.BONES
	for i = 1, whole do
		at[i] = frame(out, i * 12 - 12)
	end
	local index = self.look.index.bones
	local broken = 0
	for i = whole + 1, #index do
		local h = i - whole - 1
		if bend and bend[h] >= 0.01 then
			broken += 1
			at[i] = frame(halves, h * 12)
		else
			at[i] = at[index[i][2]]
		end
	end
	local s = self.sizes[self.want]
	local old = self.shown
	local fresh = s ~= old
	if fresh and old and s.age < 2 then
		s.age += 1
		s, fresh = old, false
	end
	self.turn += 1
	s.root.CFrame = at[1] * s.back
	move(s.bones, at)
	if s.fingers[1] and (fresh or self.want == 1 or self.turn % FINGERS == 0) then
		move(s.fingers, at)
	end
	if broken + s.broken > 0 then
		move(s.halves, at)
		s.broken = broken
	end
	if s.off ~= self.off then
		open(s, self.off)
	end
	for _, g in s.ghosts do
		if not g.stiff then
			g.bone.Transform = g.inv * at[g.up]:ToObjectSpace(at[g.i])
		end
	end
	for _, l in s.loose do
		l.bone.Transform = l.back * where(l.on, at, s.off):ToObjectSpace(where(l.as, at, s.off)) * l.fore
	end
	if fresh then
		if old then
			old.root.CFrame = AWAY
		end
		self.shown = s
		self:mood(self.moods, 0)
	end
	for _, h in self.held do
		Parts.carry(h.group, at[h.hand] * h.at)
	end
end

--- The face: how much of each of the eight moods of the index (about.moods), as a list from 1. Small changes nobody sees are left out.
function Body:mood(want, least: number?)
	local s = self.shown
	self.moods = want
	if s == nil or s.faces[1] == nil then
		return
	end
	local change = 0
	for m, w in want do
		change = math.max(change, math.abs(w - s.moods[m]))
	end
	if change <= (least or 0.03) then
		return
	end
	s.moods = table.clone(want)
	for _, f in s.faces do
		local by = f.by
		local x, y, z = 0, 0, 0
		for m, w in want do
			if w ~= 0 then
				x += by[m * 3 - 2] * w
				y += by[m * 3 - 1] * w
				z += by[m * 3] * w
			end
		end
		f.bone.Transform = CFrame.new(x, y, z)
	end
end

--- Where a bone is now: number from 1 as in Shared.skeleton (there from 0). In the space of the world, in studs.
function Body:bone(i: number): CFrame
	return self.at[i]
end

--- Gives something into a hand ("Right" or "Left"), and from now on it goes wherever the hand goes. group: from armoury.luau; at: where it
--- lies, seen from the bone of the hand. In a fight nobody needs this: there the rules say where a weapon is, and figure.js makes the
--- hands hold it.
function Body:hold(group, hand: string, at: CFrame?)
	self:drop(hand)
	for i, b in self.look.index.bones do
		if b[1] == `{hand}Hand` then
			self.held[hand] = { group = group, hand = i, at = at or CFrame.new() }
		end
	end
end

--- The hand lets go. Returns what was in it.
function Body:drop(hand: string)
	local h = self.held[hand]
	self.held[hand] = nil
	return h and h.group
end

function Body:destroy()
	self.model:Destroy()
end

-- ---------------------------------------------------------------- whoever nobody plays

local Calm = {}
Calm.__index = Calm

--- Somebody who cannot be hurt: one size (2 or 3, see Pack.SIZES), without any cuts, and nothing of it is ever moved but the skeleton: 18 bones, and the fingers now
--- and then. It waits high up until it is wanted, and may be lent from one to the next. nil if this look is not ready.
function Body.calm(key: string, size: number, parent)
	local look = LOOKS[key]
	if look == nil then
		return nil
	end
	look.calm = look.calm or {}
	local plan = look.calm[size]
	if plan == nil then
		plan = build(look, size, true)
		look.calm[size] = plan
	end
	local model = plan.model:Clone()
	model.Name = key
	local found = {}
	for _, o in model:GetDescendants() do
		if o:IsA("Bone") then
			found[o.Name] = o
		end
	end
	for _, l in plan.lids do
		found[l.name].Transform = l.shut
	end
	local function bind(list)
		local mine = table.create(#list)
		for k, o in list do
			mine[k] = { bone = found[o.name], i = o.i, up = o.up, inv = o.inv }
		end
		return mine
	end
	local paints = {}
	for _, side in { "skin", "cloth" } do
		local part = model:FindFirstChild(side)
		paints[side] = part and part:FindFirstChildOfClass("SurfaceAppearance")
	end
	model.Parent = parent
	return setmetatable({
		model = model, root = model:FindFirstChild("Root"), back = plan.back, bones = bind(plan.bones), fingers = bind(plan.fingers), paints = paints, look = look, at = {}, here = false,
	}, Calm)
end

--- Whose it is now. own: the colour of their clothes, skin: number in SKINS.
function Calm:dress(own: Color3, skin: number)
	local tone = self.look.index.tones[skin + 1]
	if self.paints.skin then
		self.paints.skin.Color = Color3.new(tone[1], tone[2], tone[3])
	end
	if self.paints.cloth then
		self.paints.cloth.Color = coat(own)
	end
end

--- out: twelve numbers a bone from 0 on, as figure.js and crowd.js have them. fingers: them too?
function Calm:pose(out, fingers: boolean)
	local at = self.at
	at[1] = frame(out, 0)
	self.root.CFrame = at[1] * self.back
	self.here = true
	for _, b in self.bones do
		local i = b.i
		local here = frame(out, i * 12 - 12)
		at[i] = here
		b.bone.Transform = b.inv * at[b.up]:ToObjectSpace(here)
	end
	if fingers then
		for _, b in self.fingers do
			local i = b.i
			local here = frame(out, i * 12 - 12)
			at[i] = here
			b.bone.Transform = b.inv * at[b.up]:ToObjectSpace(here)
		end
	end
end

--- The fox, out of its one mesh, as somebody calm with 14 bones of its own (see packFox in pack.mjs). nil: its mesh has not come yet, false: and it never will.
function Body.fox(parent)
	local pack = Pack.here()
	if pack == nil or not pack.index.fox then
		return false
	end
	local folder, may = Pack.come("fox")
	if folder == nil then
		return if may then nil else false
	end
	local about = Pack.about(pack, "fox")
	local rest = Pack.joints(pack.index, about)
	local what = Pack.pieces(about).fox_1
	local model = Instance.new("Model")
	model.Name = "fox"
	local root = Instance.new("Part")
	root.Name = "Root"
	root.Size = Vector3.new(1, 1, 1)
	root.Transparency = 1
	root.Anchored = true
	root.CanCollide = false
	root.CanQuery = false
	root.CanTouch = false
	root.CastShadow = false
	root.CFrame = AWAY
	root.Parent = model
	model.PrimaryPart = root
	local made, bones = {}, {}
	for i, joint in about.joints do
		local up = joint.on
		local at = if up == 0 then rest[i] else rest[up]:ToObjectSpace(rest[i])
		local b = Instance.new("Bone")
		b.Name = joint.name
		b.CFrame = at
		b.Parent = if up == 0 then root else made[up]
		made[i] = b
		if up > 0 then
			table.insert(bones, { bone = b, i = i, up = up, inv = at:Inverse() })
		end
	end
	local part = folder:FindFirstChild("fox_1"):Clone()
	part.Anchored = false
	part.Material = Enum.Material.SmoothPlastic
	part.Color = Color3.new(1, 1, 1)
	part.CastShadow = false
	part.CFrame = root.CFrame * CFrame.new(what.mid[1], what.mid[2], what.mid[3])
	part.Parent = model
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = root
	weld.Part1 = part
	weld.Parent = part
	model.Parent = parent
	return setmetatable({ model = model, root = root, back = rest[1]:Inverse(), bones = bones, fingers = {}, paints = {}, at = {}, here = false }, Calm)
end

function Calm:hide()
	if self.here then
		self.here = false
		self.root.CFrame = AWAY
	end
end

function Calm:destroy()
	self.model:Destroy()
end

-- ---------------------------------------------------------------- a person of the game

-- The same calls as in people.luau, so that client.luau need not know which of the two it draws.
local Person = {}
Person.__index = Person

local OUT = JS.zeros(Figure.BONES * 12)
local SEEN = { { 6, 18 }, { 0.4, 0.4 } } -- metres at which the finer and the middle size end, and how much slack there is
local SLOW = { { 15, 2 }, { 30, 4 } } -- from so many metres on they move only in every so many frames
--- Where a stain of blood hangs, by part of the body.
local WHERE = { [0] = "Head", "UpperTorso", "LowerTorso", "RightUpperArm", "RightLowerArm", "LeftUpperArm", "LeftLowerArm", "RightUpperLeg", "RightLowerLeg", "LeftUpperLeg", "LeftLowerLeg" }
local STAINS = 8
local STAIN = Color3.fromHex("#6d0f13")
local HIGH, ROUND, UNIT = 8, 16, 0.002 -- how `clothes` in tools/roblox/pack.mjs counts

--- How far out the clothes are at a height along a bone and in a direction, in studs, between the four nearest places of the table that
--- came with the model. nil: what is worn there is worn for faith, and no blood is ever to be seen on it.
local function outside(clothes, x: number, y: number, z: number): number?
	local h = math.clamp((y / STUDS - clothes[1]) / (clothes[2] - clothes[1]) * HIGH - 0.5, 0, HIGH - 1)
	local d = math.atan2(x, z) / (2 * math.pi) * ROUND % ROUND
	local h0, d0 = math.floor(h), math.floor(d)
	local sum = 0
	for i = 0, 1 do
		for k = 0, 1 do
			local v = clothes[3 + math.min(h0 + i, HIGH - 1) * ROUND + (d0 + k) % ROUND]
			if v == 0 then
				return nil
			end
			sum += v * (if i == 1 then h - h0 else 1 - h + h0) * (if k == 1 then d - d0 else 1 - d + d0)
		end
	end
	return sum * UNIT * STUDS
end

--- f: a fighter as the client sees it, gore: "real", "mild" or "off". nil if this look is not ready: then people.luau draws them.
--- state: what figure.js remembers of them, if somebody has drawn them before. Feet and springs go on from there, and a limb that is off
--- already keeps its shape: without it a severed forearm would have its hand halfway to the elbow.
function Body.person(f, parent, gore: string, state, look: string?)
	local key = look or if Tailor then Tailor.wants(f) else Constants.HATS[f.hat].key
	if not Body.ready(key) or LOOKS[key].gore ~= gore then
		return nil
	end
	local body = Body.new(key, { own = Color3.fromHex(Constants.COLORS[f.color].hex), skin = f.skin })
	body.model.Name = if f.name ~= "" then f.name else "Somebody"
	body.model.Parent = parent
	-- Whoever arrives together does not blink together: the same start as in client/render/people.js.
	if state == nil then
		state = Figure.newFigure()
		state.blink = 2 + f.id * 0.618 % 1 * 2.5
	end
	return setmetatable({
		body = body, model = body.model, state = state, gore = gore, shows = { f.color, f.hat, f.skin, f.team }, size = 0, turn = 0, late = 0, posed = true, here = true,
		stains = {}, stained = 0, want = table.create(8, 0), wounds = Wounds and Wounds.new(body, gore, f.id),
	}, Person)
end

--- Whoever is far away or behind the camera needs no new pose in every frame. posed says whether there was one: a weapon must then wait too.
function Person:_due(f, dt: number): boolean
	local eye = workspace.CurrentCamera.CFrame
	local to = Vector3.new(f.pos[0] * STUDS, f.pos[1] * STUDS, f.pos[2] * STUDS) - eye.Position
	local away = to.Magnitude / STUDS
	local ends, slack = SEEN[1], SEEN[2][1]
	if self.size < 2 and away > ends[self.size + 1] + slack then
		self.size += 1
	elseif self.size > 0 and away < ends[self.size] - slack then
		self.size -= 1
	end
	self.body:far(self.size)
	self.turn += 1
	self.late += dt
	local every = 1
	for _, s in SLOW do
		if away > s[1] then
			every = s[2]
		end
	end
	if f.hidden or away > 4 and to.Unit:Dot(eye.LookVector) < -0.2 then -- hidden: behind a house, see client/street/outing.js
		every = 12
	end
	if self.back or self.body.shown == nil then
		self.back = nil
		every = 1
	end
	return self.turn % every == 0
end

--- Takes them out of the picture, or lets them back in with the next pose. That too without making anything invisible, see above.
function Person:show(yes: boolean)
	if yes == self.here then
		return
	end
	self.here, self.back = yes, yes
	if not yes and self.body.shown then
		self.body.shown.root.CFrame = AWAY
	end
	if self.marks then
		self.marks.Parent = if yes then self.model else nil
	end
end

function Person:update(f, view)
	self.posed = self:_due(f, view.dt)
	if not self.posed then
		return
	end
	local dt = math.min(self.late, 0.25)
	self.late = 0
	local body = self.body
	Figure.figure(f, OUT, self.state, dt, view.ground)
	if Sleeves then
		Sleeves.ease(OUT, f.off)
	end
	if f.off == 0 and body.off ~= 0 then
		self:_clean()
	end
	body:limbs(f.off)
	body:pose(OUT, self.state.halves, f.feel and f.feel.bend)
	self:_mood()
	if self.wounds then
		if self.wounds.ready and self.stains[1] then
			self:_clean() -- the picture shows the same, and better
		end
		self.wounds:follow(f, dt)
	end
	for _, s in self.stains do
		Parts.move(s.part, body.at[s.bone] * s.at)
	end
	self:_glow(f)
end

--- What a face shows, from what figure.js says about it. From afar it is at rest: nobody walks off in the middle of a blink.
function Person:_mood()
	local want = self.want
	if self.size == 2 then
		return
	end
	local face = self.state.face -- aside, up, left lid, right lid, jaw, brows, pain, teeth, slack, squint
	want[1] = math.max(face[2], face[9] * 0.35)
	want[2] = math.max(face[3], face[9] * 0.35)
	want[3] = math.min(1, face[4] + face[8] * 0.35)
	want[4], want[5], want[6] = face[5], face[6], face[7]
	want[7] = math.clamp(face[0] / 0.6, -1, 1)
	want[8] = math.clamp(face[1] / 0.4, -1, 1)
	self.body:mood(want, if self.size == 0 then 0.03 else 0.08)
end

--- Whoever cannot be hurt, or is on a roll, is seen to be.
function Person:_glow(f)
	local want = if f.protect and not f.away then "safe" elseif f.hyped > 0 then "hyped" else nil
	if want == self.glows then
		return
	end
	self.glows = want
	if want and self.light == nil then
		self.light = Instance.new("Highlight")
		self.light.DepthMode = Enum.HighlightDepthMode.Occluded
		self.light.Adornee = self.model
		self.light.Parent = self.model
	end
	if want then
		self.light.FillColor = if want == "safe" then Color3.new(1, 1, 1) else Color3.fromHex("#ffcf4a")
		self.light.OutlineColor = self.light.FillColor
		self.light.FillTransparency = if want == "safe" then 0.7 else 0.88
		self.light.OutlineTransparency = 0.3
	end
	if self.light then
		self.light.Enabled = want ~= nil
	end
end

--- A blow that drew blood leaves a stain on the clothes until the round is over: flat on them, the larger the worse it was, and longer
--- than wide, because it runs down. p: place in metres, a list from 0, dmg: what it cost.
function Person:stain(part: number, p, dmg: number?)
	local index = self.body.look.index
	local at, bone = nil, nil
	for i, b in index.bones do
		if b[1] == WHERE[part] then
			at, bone = self.body.at[i], i
		end
	end
	if self.gore == "off" or at == nil or self.wounds and self.wounds.ready then
		return
	end
	local hit = at:PointToObjectSpace(Vector3.new(p[0] * STUDS, p[1] * STUDS, p[2] * STUDS))
	-- Along the limb as far as it was hit, but out on the clothes: a blow is told where the bone is.
	local clothes = self.body.look.about.clothes[part + 1]
	local y = math.clamp(hit.Y / STUDS, clothes[1] + 0.02, clothes[2] - 0.02) * STUDS
	local flat = Vector3.new(hit.X, 0, hit.Z)
	local way = if flat.Magnitude > 0.02 then flat.Unit else Vector3.new(0, 0, 1)
	if part == 0 and way.Z > 0.55 and y > 0.115 * STUDS and y < 0.34 * STUDS then
		y = 0.115 * STUDS -- never on an eye: the cheek under it
	end
	local reach = outside(clothes, way.X, y, way.Z)
	if reach == nil then
		return
	end
	local s
	if #self.stains < STAINS then
		if self.marks == nil then
			-- Not among the parts of the person: whenever one is added there, all of it is put together anew.
			self.marks = Instance.new("Folder")
			self.marks.Name = "Marks"
			self.marks.Parent = if self.here then self.model else nil
		end
		s = { part = Parts.make("ball", { 0.05, 0.07, 0.02 }, STAIN, { shadow = false, name = "blood" }) }
		s.part.Parent = self.marks
		table.insert(self.stains, s)
	else
		self.stained = self.stained % STAINS + 1
		s = self.stains[self.stained]
	end
	local wide = 0.028 + math.min(dmg or 8, 24) / 24 * 0.04
	s.part.Size = Vector3.new(wide, wide * 1.45, 0.02) * STUDS
	s.bone = bone
	local middle = Vector3.new(way.X * reach, y, way.Z * reach)
	-- Half of it lies in the cloth, so that its edge is not a coin's; and no two lie at the same angle.
	s.at = CFrame.lookAt(middle - way * 0.004 * STUDS, middle + way) * CFrame.Angles(0, 0, ((hit.X * 3.7 + hit.Y * 9.1) % 1 - 0.5) * 1.1)
end

function Person:_clean()
	for _, s in self.stains do
		s.part:Destroy()
	end
	self.stains, self.stained = {}, 0
end

function Person:destroy()
	if self.wounds then
		self.wounds:destroy()
	end
	self.body:destroy()
end

return Body
