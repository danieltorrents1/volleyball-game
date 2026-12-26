--!nonstrict
-- One player's side of the place: hears what the server says, shows it a little in the past and smoothly, looks after the camera, and
-- sends what the player wants. It decides nothing: whom a blow hits, who bleeds and who wins, only the server says.
-- What client/main.js and client/net/session.js do for the page is done here for Roblox, with the same modules underneath.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")

if not game:IsLoaded() then
	game.Loaded:Wait()
end

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Place = ReplicatedStorage:WaitForChild("Place")
local Line = ReplicatedStorage:WaitForChild("Line")

local Settings = require(Place.settings)
local Wire = require(Place.wire)
local Parts = require(Place.parts)
local People = require(Place.people)
local Arms = require(Place.arms)
local Arena = require(Place.arena)
local Drops = require(Place.drops)
local Hands = require(Place.hands)
local Screen = require(Place.screen)
local Sounds = require(Place.sounds)

local JS = require(Shared.runtime)
local Constants = require(Shared.constants)
local Injury = require(Shared.injury)
local Protocol = require(Shared.protocol)
local Weapons = require(Shared.weapons)
local Timeline = require(Shared.timeline).Timeline
local Camera = require(Shared.camera).Camera
local Lock = require(Shared.lock).Lock
local Marks = require(Shared.mark).Marks
local pilot = require(Shared.pilot).pilot
local onScreen = require(Shared.aim).onScreen
local Prompts = require(Shared.prompts)

local PHASE = Constants.PHASE
local STUDS = Parts.STUDS
local FORGET = 450 -- ms after which a stroke the server has not confirmed is no longer worth sending
local EVERY = 15.5 -- ms between two packets
local TOO_NEAR = 0.7 -- metres: whoever is nearer to the camera than this is not drawn

local player = Players.LocalPlayer
local world = Instance.new("Folder")
world.Name = "Fight"
world.Parent = workspace

local gore = Settings.gore or "mild"
local timeline = Timeline.new()
local camera, lock, marks = Camera.new(), Lock.new(), Marks.new()
local hands = Hands.new()
local screen = Screen.new(player:WaitForChild("PlayerGui"))
local drops = Drops.new(world, gore)
local sounds = Sounds.new(world)
local joiner = Wire.joiner()

local room: any = nil
local meId = -1
local arena: any = nil
local shake = 0

local function now(): number
	return os.clock() * 1000
end

-- ---------------------------------------------------------------- what the server says

Line.Say.OnClientEvent:Connect(function(message: any)
	if message.m == "welcome" then
		meId = message.id
		timeline:reset()
	elseif message.m == "room" then
		room = Wire.back(message)
		if timeline:setRoom(room, meId) then
			drops:clear()
			camera:cut()
		end
	elseif message.m == "ev" then
		timeline:tell(message.n, Wire.back(message.e))
	end
end)

local pending: { any } = {} -- strokes the server has not confirmed

Line.Picture.OnClientEvent:Connect(function(bytes: buffer)
	local s = joiner:add(bytes)
	if s == nil then
		return
	end
	timeline:add(s, now())
	for i = #pending, 1, -1 do
		if not Protocol.newer(pending[i].n, s.gesture) then
			table.remove(pending, i)
		end
	end
end)

-- ---------------------------------------------------------------- what we say

local count, sentAt, last = 0, 0, -1

--- At most about 60 packets a second, but news at once. A stroke is repeated until the server has it.
local function steer(i: any)
	local t = now()
	local fresh = i.gestures[0] ~= nil
	for _, g in JS.each(i.gestures) do
		count = Protocol.nextNumber(count)
		g.n, g.born = count, t
		table.insert(pending, g)
	end
	if not fresh and i.buttons == last and t - sentAt < EVERY then
		return
	end
	sentAt, last = t, i.buttons
	local list = {}
	local n = 0
	for k = #pending, 1, -1 do
		if t - pending[k].born >= FORGET then
			table.remove(pending, k)
		end
	end
	for _, g in pending do
		list[n] = g
		n += 1
	end
	i.time, i.seen, i.gestures = bit32.band(JS.round(t), 0xffff), timeline.newest, list
	Line.Input:FireServer(Protocol.packInput(i))
end

screen.again = function()
	sounds:ui("tap")
	Line.Say:FireServer("again")
end

local inside = false -- has clicked the title away; until then one watches the others fight behind it
screen.play = function()
	if not inside then
		inside = true
		sounds:ui("tap")
		Line.Say:FireServer("play")
	end
end

-- ---------------------------------------------------------------- people and things

local people, held, loose, birds, shots = {}, {}, {}, {}, {}

local function away(p: any, i: number): number
	return math.sqrt((p[i] - camera.p[0]) ^ 2 + (p[i + 1] - camera.p[1]) ^ 2 + (p[i + 2] - camera.p[2]) ^ 2)
end

--- The weapon that belongs to `id` in one of the lists above, made anew when it has changed.
local function weapon(list: any, id: number, w: number): any
	local slot = list[id]
	if slot == nil or slot.w ~= w then
		if slot and slot.group then
			slot.group.model:Destroy()
		end
		slot = { w = w, group = Arms.new(w, world), seen = 0 }
		list[id] = slot
	end
	return slot
end

local turn = 0

--- Speech bubbles and voices of Roblox come from a player's character. Theirs is one unseen part, see standIn() in server.luau: it goes
--- along with the fighter or the pigeon we draw for them.
local function follow(pid: number, x: number, y: number, z: number)
	local who = timeline.players:get(pid)
	local there = if who and who.user then Players:GetPlayerByUserId(who.user) else nil
	local root = if there and there.Character then there.Character.PrimaryPart else nil
	if root then
		Parts.move(root, CFrame.new(x * STUDS, y * STUDS, z * STUDS))
	end
end

local function draw(view: any, dt: number)
	turn += 1
	for _, f in JS.each(view.fighters) do
		local v = people[f.id]
		if v and (v.shows[1] ~= f.color or v.shows[2] ~= f.hat or v.shows[3] ~= f.skin) then
			v:destroy()
			v = nil
		end
		if v == nil then
			v = People.new(f, world, gore)
			people[f.id] = v
		end
		v.seen = turn
		-- Whoever stands in front of the lens would only hide the fight.
		local seen = f.me or away(f.pos, 0) > TOO_NEAR and away(f.pos, 6) > TOO_NEAR
		if v.seen_ ~= seen then
			v.seen_ = seen
			v.model.Parent = if seen then world else nil
		end
		if seen then
			v:update(f, view)
		end
		if f.alive then
			follow(f.pid, f.pos[6], f.pos[7], f.pos[8])
		end
		local arm = weapon(held, f.id, f.w)
		arm.seen = turn
		if arm.group then
			local shown = f.alive and seen and not f.away
			Parts.show(arm.group, shown)
			if shown then
				Arms.put(arm.group, f.wp, f.wq)
			end
		end
	end
	for _, it in JS.each(view.items) do
		local arm = weapon(loose, it.id, it.w)
		arm.seen = turn
		if arm.group then
			Arms.put(arm.group, it.p, it.q)
		end
	end
	for _, list in { held, loose } do
		for id, slot in list do
			if slot.seen ~= turn then
				if slot.group then
					slot.group.model:Destroy()
				end
				list[id] = nil
			end
		end
	end
	for id, v in people do
		if v.seen ~= turn then
			v:destroy()
			people[id] = nil
		end
	end

	-- Whoever is out watches as a pigeon.
	for _, b in JS.each(view.birds) do
		local v = birds[b.pid]
		if v == nil then
			v = Parts.group("pigeon", {
				{ "ball", { 0, 0, 0 }, { 0.15, 0.15, 0.27 }, Parts.color("#8d97b0") },
				{ "ball", { 0, 0.1, 0.11 }, { 0.09, 0.1, 0.09 }, Parts.color("#59627d") },
				{ "ball", { 0, 0.1, 0.165 }, { 0.022, 0.022, 0.05 }, Parts.color("#e39a3a") },
				{ "ball", { 0, 0.05, 0.075 }, { 0.1, 0.08, 0.1 }, Parts.color("#4a8a72") },
				{ "block", { 0, 0.0, -0.17 }, { 0.09, 0.02, 0.13 }, Parts.color("#636c88") },
				{ "block", { 0.1, 0.04, -0.01 }, { 0.16, 0.016, 0.14 }, Parts.color("#bcc5d6") },
				{ "block", { -0.1, 0.04, -0.01 }, { 0.16, 0.016, 0.14 }, Parts.color("#bcc5d6") },
			}, world)
			birds[b.pid] = v
		end
		v.seen = turn
		follow(b.pid, b.p[0], b.p[1], b.p[2])
		local flap = if b.air then math.sin(view.time * 22) * 0.12 else 0
		Parts.carry(v, Parts.at(b.p) * CFrame.new(0, flap, 0) * CFrame.Angles(0, b.yaw, 0))
	end
	for id, v in birds do
		if v.seen ~= turn then
			v.model:Destroy()
			birds[id] = nil
		end
	end

	-- Bullets: short lines of light.
	local n = 0
	for _, s in JS.each(view.shots) do
		n += 1
		local streak = shots[n]
		if streak == nil then
			streak = Parts.group("shot", { { "rod", { 0, 0, 0 }, { 0.022, 0.022, 0.7 }, Parts.color("#ffe6a0"), { along = "z", material = Enum.Material.Neon, shadow = false } } }, world)
			shots[n] = streak
		end
		Parts.show(streak, true)
		local at = Vector3.new(s.p[0], s.p[1], s.p[2]) * STUDS
		local way = Vector3.new(s.d[0], s.d[1], s.d[2])
		Parts.carry(streak, CFrame.lookAt(at - way * 0.35 * STUDS, at + way))
	end
	for i = n + 1, #shots do
		Parts.show(shots[i], false)
	end
	arena:update(view)
	drops:update(view, dt)
end

--- Who has been hit, by whom and how hard: blood, sparks, words, and a jolt for whoever it concerns.
local function happen(view: any)
	for _, e in JS.each(timeline.news) do
		drops:event(e, view)
		screen:event(e, timeline)
		sounds:event(e, view)
		local victim = if e.f and e.f >= 0 then timeline:who(e.f) else nil
		local striker = if e.by and e.by >= 0 then timeline:who(e.by) else nil
		local mine, ours = victim and victim.id == meId, striker and striker.id == meId
		if e.k == "hit" then
			if people[e.f] and e.kind ~= "blunt" and e.w ~= 0 then
				people[e.f]:stain(e.part, e.p)
			end
			shake = math.max(shake, if mine then math.clamp(e.dmg / 30, 0.3, 1) elseif ours then math.clamp(e.dmg / 60, 0.15, 0.6) else 0)
		elseif e.k == "sever" and (mine or ours) then
			shake = 1
		elseif (e.k == "parry" or e.k == "clash" or e.k == "guard") and (mine or ours) then
			shake = math.max(shake, 0.4)
		end
	end
end

-- ---------------------------------------------------------------- the camera

local function look(dt: number)
	local cam = workspace.CurrentCamera
	if cam.CameraType ~= Enum.CameraType.Scriptable then
		cam.CameraType = Enum.CameraType.Scriptable
	end
	local p, r, u, f = camera.p, camera.right, camera.up, camera.forward
	-- A camera of Roblox looks along its own -z.
	local at = CFrame.fromMatrix(
		Vector3.new(p[0], p[1], p[2]) * STUDS,
		Vector3.new(r[0], r[1], r[2]),
		Vector3.new(u[0], u[1], u[2]),
		Vector3.new(-f[0], -f[1], -f[2])
	)
	shake = math.max(0, shake - dt * 3.4)
	if shake > 0 then
		local t, k = os.clock(), shake * shake * 0.012
		at *= CFrame.Angles(math.sin(t * 71) * k, math.sin(t * 57 + 1) * k, math.sin(t * 83 + 2) * k * 0.6)
	end
	if arena then
		arena:open(p)
	end
	cam.CFrame = at
	cam.Focus = at * CFrame.new(0, 0, -4 * STUDS)
	if math.abs(cam.FieldOfView - camera.fov) > 0.01 then
		cam.FieldOfView = camera.fov
	end
end

local PROMPT = { take = "Pick up", stoop = "Bend down for", butt = "Headbutt", spare = "Let them go", throw = "Throw", aid = "Hold for first aid" }

--- What the key for Use would do now, in words.
local function use(me: any, view: any): string?
	local does = Prompts.grabDoes(me, view)
	if not does.act then
		return nil
	end
	local what = PROMPT[does.act]
	if does.act == "take" or does.act == "stoop" then
		what ..= " " .. Weapons.WEAPON_LIST[does.w].name
	end
	return if hands.touch then `USE: {what}` else `E   {what}`
end

local function frame(dt: number)
	local cam = workspace.CurrentCamera
	local whole = screen.gui.AbsoluteSize
	local size = { w = whole.X, h = whole.Y }
	if size.w < 2 or size.h < 2 then
		return
	end
	screen:layout(size.w, size.h)
	hands:layout(size.w, size.h, screen.gui.AbsolutePosition)
	if room == nil then
		return
	end
	local t = now()
	local view = timeline:frame(t, dt)
	if arena == nil or arena.key ~= view.map then
		if arena then
			arena:destroy()
		end
		arena = Arena.new(view.ground.map, world)
	end
	local me: any = nil
	for _, f in JS.each(view.fighters) do
		if f.id == view.me then
			me = f
		end
	end
	local alive = if me and me.alive then me else nil
	local playing = inside and view.phase ~= PHASE.MATCH_OVER and not GuiService.MenuIsOpen
	hands:active(playing)
	hands.brave = alive ~= nil and alive.hype >= Injury.HYPE.max and alive.hyped <= 0
	hands.boxing = alive ~= nil and alive.w == 0
	local wish = hands:poll()
	local target = lock:update(view, me, wish, camera, size)
	local input = pilot(wish, { me = alive, target = target, cam = camera, size = size })
	local mark = if playing and not (me and me.floor) then marks:update(input, input.hover, { me = alive, target = target, now = t }) else nil
	steer(input)

	local bird: any = nil
	for _, b in JS.each(view.birds) do
		if b.pid == meId then
			bird = b
		end
	end
	camera:fight(view, { me = me, target = target, bird = bird, winner = if room.winner then room.winner.id else nil, size = size, dt = dt })
	sounds:music(if not inside or view.phase == PHASE.MATCH_OVER then "title" elseif view.t > view.fedsStart then "sudden" else "fight")
	sounds:frame(view, room, meId, camera, dt)
	happen(view)
	draw(view, dt)
	for id, v in people do
		v:mark(if mark and target and target.id == id then (if mark.part == 11 then 0 else mark.part) else -1)
	end
	look(dt)
	Parts.flush()
	local w = Weapons.WEAPON_LIST[if me then me.w else 0]
	local near = false
	if alive and target then
		local gap = math.sqrt((target.pos[6] - me.pos[6]) ^ 2 + (target.pos[8] - me.pos[8]) ^ 2)
		near = gap <= (if w.kind == "gun" then 12 else w.reach[1])
	end
	screen:frame({
		view = view, me = me, target = target, room = room, meId = meId, mark = mark, near = near, hands = hands, dt = dt, playing = playing, cover = not inside,
		grab = if view.phase == PHASE.FIGHT or view.phase == PHASE.LOBBY then use(alive, view) else nil,
		onScreen = function(p)
			return onScreen(p, camera, size)
		end,
	})
end

GuiService.TouchControlsEnabled = false -- ours are drawn by screen.luau
-- What Roblox shows by itself and this fight has no use for. The chat stays.
for _, kind in { Enum.CoreGuiType.PlayerList, Enum.CoreGuiType.Health, Enum.CoreGuiType.Backpack, Enum.CoreGuiType.EmotesMenu } do
	StarterGui:SetCoreGuiEnabled(kind, false)
end
RunService:BindToRenderStep("London", Enum.RenderPriority.Camera.Value, frame)
Line.Say:FireServer("hello")
