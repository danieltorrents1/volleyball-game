--!nonstrict
-- One player's side of the open streets: hears what the server (camlock.luau) says, shows it a little in the past and smoothly, looks after camera, controls and
-- boards, and sends what the player wants. It decides nothing: who gets what, who bleeds and who wins, only the server says. place.mjs puts it where client.luau
-- lies otherwise when it is asked for --town.
--
-- What client/main.js and client/street/town.js do for the page is done here for Roblox, with the same modules underneath: outing.js knows the town and says when it
-- is a walk and when a fight, timeline.js makes pictures into people, camera, lock and pilot steer, hud.js, news.js and boards.js know every word on the screen.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local UserInputService = game:GetService("UserInputService")

if not game:IsLoaded() then
	game.Loaded:Wait()
end

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Place = ReplicatedStorage:WaitForChild("Place")
local Line = ReplicatedStorage:WaitForChild("Line")

local Settings = require(Place.settings)
local Wire = require(Place.wire)
local Street = require(Place.streetwire)
local Parts = require(Place.parts)
local Folk = require(Place.folk)
local Arena = require(Place.arena)
local Drops = require(Place.drops)
local Passers = require(Place.passers)
local Controls = require(Place.controls)
local Hud = require(Place.hud)
local Signs = require(Place.signs)
local Boards = require(Place.boards)
local Glass = require(Place.glass)
local Sounds = require(Place.sounds)
local Pack = require(Place.pack)
local Report = require(Place.report)

local JS = require(Shared.runtime)
local Constants = require(Shared.constants)
local Injury = require(Shared.injury)
local Protocol = require(Shared.protocol)
local Weapons = require(Shared.weapons)
local Timeline = require(Shared.timeline).Timeline
local Camera = require(Shared.camera).Camera
local Lock = require(Shared.lock).Lock
local Marks = require(Shared.mark).Marks
local Outing = require(Shared.outing).Outing
local Verdict = require(Shared.verdict).Verdict
local News = require(Shared.news).News
local hudOf = require(Shared.hud).hudOf
local pilot = require(Shared.pilot).pilot
local onScreen = require(Shared.aim).onScreen
local grabDoes = require(Shared.prompts).grabDoes

local STUDS = Parts.STUDS
local FORGET = 450 -- ms after which a stroke the server has not confirmed is no longer worth sending
local EVERY = 15.5 -- ms between two packets
local SAYS = 0.09 -- seconds between two looks at what the screen has to say: as on the page
local LOOKS = 0.35 -- seconds between two changes of who we are
local PATIENCE = 120 -- seconds on the title without a town, at the most; if Roblox refuses the town nobody waits at all

local player = Players.LocalPlayer
local paper = player:WaitForChild("PlayerGui")
local world = Instance.new("Folder")
world.Name = "Streets"
world.Parent = workspace

local gore = Settings.gore or "mild"
local timeline = Timeline.new()
local camera, lock, marks, verdict, news = Camera.new(), Lock.new(), Marks.new(), Verdict.new(), News.new()
local controls, hud, signs, sounds = Controls.new(), Hud.new(paper), Signs.new(paper), Parts.guard(Sounds.new, world)
local eyes, ears = Street.eyes(), Street.ears()
local none: any = JS.list()

local room: any = nil
local meId = -1
local shake = 0
local wanted: any = nil -- who we want to be, from a click on the title until the room says so: { hat, color, skin }
local wantedAt, asked, again = 0, true, 0 -- when we have last said so, whether we have, and how often we have had to say it once more
local stands = false -- is there a town to see? Nobody should meet the boxes that are there until it has been put up; see waits()
local came, asks = os.clock(), 0 -- when we came, and how often we have asked the server once more whether it is there
local inside = false -- has clicked the title away; until then one sees the town behind it, and nothing is written over it

local function now(): number
	return os.clock() * 1000
end

-- ---------------------------------------------------------------- the town and everybody in it

local outing = Outing.new({
	say = function(m)
		Line.Say:FireServer(Wire.out(m))
	end,
	hands = Controls.moves,
})
local boards = Boards.new(paper, {
	press = function(act)
		outing:press(act)
	end,
	sound = function(name)
		sounds:ui(name)
	end,
	-- Oneself in what one tries on.
	mirror = function(pane)
		return Parts.guard(Glass.new, pane, function()
			for _, p in JS.each(if room then room.players else {}) do
				if p.id == meId then
					return p
				end
			end
			return { hat = 0, skin = 0, color = 0 }
		end)
	end,
})
outing.paper = {
	draw = function(see)
		if inside then
			Parts.try(boards.draw, boards, see)
		end
	end,
}

local arena: any, where: any = nil, nil
local told: any = nil -- the arena that has heard everything
local folk, drops, passers = Parts.guard(Folk.new, world, gore), Parts.guard(Drops.new, world, gore), Parts.guard(Passers.new, world, gore)
-- Everything that shows or sounds, in the order in which every frame goes through it: event(e, view) for whatever has just happened, update(view, dt, camera) for
-- every frame, clear() when the streets have been opened anew.
local scene: { any } = { folk, drops, passers, sounds }

--- Our own entry in the list of everybody who is here, or nil: { id, name, color, hat, skin ... }.
local function ourselves(): any
	for _, p in JS.each(if room then room.players else none) do
		if p.id == meId then
			return p
		end
	end
	return nil
end

local function ground(view: any)
	if arena == nil or where ~= view.map then
		if arena then
			arena:destroy()
		end
		where, arena = view.map, Parts.guard(Arena.new, view.ground.map, world)
	end
	local us = ourselves()
	local says = outing:changes(arena ~= told, timeline, if us then us.color else 0) -- the bench in our room wears our colour
	told = arena
	if says then
		arena:tell(says)
		passers:tell(says)
	end
	arena:open(camera.p) -- the room under the street comes to whoever is down there, walls make way for the camera
	arena:update(view)
end

-- ---------------------------------------------------------------- what the server says

Line.Say.OnClientEvent:Connect(function(message: any)
	local m = ears:hear(message)
	if m.m == "welcome" then
		meId = m.id
		timeline:reset()
	elseif m.m == "room" then
		room = m
		if timeline:setRoom(room, meId) then
			for _, thing in scene do
				if thing.clear then
					thing:clear()
				end
			end
			verdict:clear()
			news:reset()
			camera:cut()
			hud:blink()
		end
		outing:room(room, meId)
		if asked then
			wanted = nil -- what we have asked for is there, or somebody else already wears that colour
		end
	elseif m.m == "ev" then
		timeline:tell(m.n, m.e)
	else
		outing:hear(m)
	end
end)

local pending: { any } = {} -- strokes the server has not confirmed

Line.Picture.OnClientEvent:Connect(function(bytes: buffer)
	local s = eyes:add(bytes)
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

-- ---------------------------------------------------------------- what we do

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
	for k = #pending, 1, -1 do
		if t - pending[k].born >= FORGET then
			table.remove(pending, k)
		end
	end
	local list = {}
	for k, g in pending do
		list[k - 1] = g
	end
	i.time, i.seen, i.gestures = bit32.band(JS.round(t), 0xffff), timeline.newest, list
	Line.Input:FireServer(Protocol.packInput(i))
end

-- Who one is: chosen on the title, kept by the server with everything else that is ours. What stands there is what the room says; `wanted` is where the next step goes on from.
local CHOICES = { hat = JS.len(Constants.HATS), color = JS.len(Constants.COLORS), skin = JS.len(Constants.SKINS) }
hud.choose = function(what: string, step: number)
	local us = ourselves()
	if us == nil then
		return
	end
	wanted = wanted or { hat = us.hat, color = us.color, skin = us.skin }
	wanted[what] = (wanted[what] + step) % CHOICES[what]
	asked, again = false, 0
	sounds:ui("tap")
end
--- Not more than a few times a second, however fast somebody clicks, and the last word once more if the server has had enough of us for a moment (LOOKS in camlock.luau).
local function choose()
	if not asked and os.clock() - wantedAt > LOOKS then
		asked, wantedAt = true, os.clock()
		Line.Say:FireServer({ m = "look", hat = wanted.hat, color = wanted.color, skin = wanted.skin })
	elseif asked and wanted and os.clock() - wantedAt > 2.2 then
		local us = ourselves()
		if us and again < 2 and (us.hat ~= wanted.hat or us.color ~= wanted.color or us.skin ~= wanted.skin) then
			asked, again = false, again + 1
		else
			wanted = nil -- from here on it counts what the room says
		end
	end
end

--- The town is put up when a server starts: some seconds in which the title is dark. Whoever comes later finds it there. If Roblox refuses a piece of it, everybody walks
--- among the boxes, and if nobody says so, after a while all the same.
local function waits()
	stands = arena ~= nil and (arena.awaits ~= true or workspace:GetAttribute("Plain") == true or os.clock() - came > PATIENCE)
	return not stands
end

hud.play = function()
	if not inside and stands then
		inside = true
		sounds:ui("tap")
		camera:cut() -- out of the picture of ourselves, behind our own back
		hud:blink()
	end
end
--- A gamepad has nothing to click with: there the pad at the thumb chooses who one is, and every button steps out.
local PAD = { DPadLeft = { "hat", -1 }, DPadRight = { "hat", 1 }, DPadUp = { "color", 1 }, DPadDown = { "color", -1 }, ButtonL1 = { "skin", -1 }, ButtonR1 = { "skin", 1 } } :: any
UserInputService.InputBegan:Connect(function(input)
	if inside or string.sub(input.UserInputType.Name, 1, 7) ~= "Gamepad" then
		return
	end
	local step = PAD[input.KeyCode.Name]
	if step then
		hud.choose(step[1], step[2])
	elseif string.sub(input.KeyCode.Name, 1, 6) == "Button" and input.KeyCode ~= Enum.KeyCode.ButtonStart then
		hud.play()
	end
end)

-- ---------------------------------------------------------------- what is seen

--- Speech bubbles and voices of Roblox come from a player's character. Theirs is one unseen part, see standIn() in camlock.luau: it goes along with the body we
--- draw for them.
local function follow(f: any)
	local who = timeline.players:get(f.pid)
	local there = if who and who.user then Players:GetPlayerByUserId(who.user) else nil
	local root = if there and there.Character then there.Character.PrimaryPart else nil
	if root then
		Parts.move(root, CFrame.new(f.pos[6] * STUDS, f.pos[7] * STUDS, f.pos[8] * STUDS))
	end
end

local function whose(id: number?): any
	return if id and id >= 0 then timeline:who(id) else nil
end

--- What News wants to know of the room, see shared/news.js.
local about = { meId = -1, players = none, winner = nil, mode = "streets", target = 0, whose = whose, streets = true, now = 0 }

local function announce(list: any)
	for _, n in JS.each(list) do
		if n.to == "sound" then
			sounds:ui(n.name)
		elseif n.to == "voice" then
			sounds:say(n.text)
		else
			hud:tell(n)
		end
	end
end

--- Who has been hit, by whom and how hard: blood, sound, words, and a jolt for whoever it concerns.
local function happen(view: any)
	about.meId, about.players, about.now = meId, room.players, os.clock()
	for _, e in JS.each(timeline.news) do
		for _, thing in scene do
			if thing.event then
				thing:event(e, view)
			end
		end
		announce(news:event(e, view, about))
		verdict:event(e, timeline, room)
		local victim, striker = whose(e.f), whose(e.by)
		local mine, ours = victim ~= nil and victim.id == meId, striker ~= nil and striker.id == meId
		if e.k == "hit" then
			if mine then
				hud:hit(e.dmg)
			end
			shake = math.max(shake, if mine then math.clamp(e.dmg / 30, 0.3, 1) elseif ours then math.clamp(e.dmg / 60, 0.15, 0.6) else 0)
		elseif e.k == "sever" and (mine or ours) then
			shake = 1
		elseif (e.k == "parry" or e.k == "clash" or e.k == "guard") and (mine or ours) then
			shake = math.max(shake, 0.4)
		end
	end
	announce(news:frame(view, about))
end

local stood: CFrame? = nil

local function look(dt: number)
	local cam = workspace.CurrentCamera
	if cam.CameraType ~= Enum.CameraType.Scriptable then
		cam.CameraType = Enum.CameraType.Scriptable
		stood = nil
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
	if at ~= stood then
		stood = at
		cam.CFrame = at
		cam.Focus = at * CFrame.new(0, 0, -4 * STUDS)
	end
	if math.abs(cam.FieldOfView - camera.fov) > 0.01 then
		cam.FieldOfView = camera.fov
	end
end

-- ---------------------------------------------------------------- every frame

local said: any = nil -- what the screen says, see shared/hud.js
local saidAt = 0
local size: any = { w = 0, h = 0, side = 0 }

local function spot(p: any): any
	return onScreen(p, camera, size)
end

local function coat(): any
	for _, l in JS.each(outing.lines) do
		if l.key == "coat" then
			return l
		end
	end
	return nil
end

local function frame(dt: number)
	local whole = hud.gui.AbsoluteSize
	if whole.X < 2 or whole.Y < 2 then
		return
	end
	-- The boards keep clear of a notch by themselves (ScreenInsets); everything else asks them how far in that is.
	size.w, size.h, size.side = whole.X, whole.Y, math.max(0, boards.gui.AbsolutePosition.X - hud.gui.AbsolutePosition.X)
	hud:layout(size.w, size.h, size.side, controls.device == "touch")
	controls:layout(size.w, size.h, hud.gui.AbsolutePosition, size.side)
	if room == nil then
		local since = os.clock() - came
		if since > 5 + asks * 10 then -- not oftener than HELLOS in camlock.luau allows
			asks += 1
			Line.Say:FireServer({ m = "hello" })
		end
		hud.cover.about.Text = Parts.waiting(since)
		return
	end
	dt = math.min(dt, 0.1)
	local view = timeline:frame(now(), dt)
	local me: any = nil
	for _, f in JS.each(view.fighters) do
		if f.id == view.me then
			me = f
		end
	end
	local alive = if me and me.alive then me else nil
	local playing = inside and not GuiService.MenuIsOpen
	controls:lend(boards.busy and playing)
	controls:active(playing)
	controls.brave = alive ~= nil and alive.hype >= Injury.HYPE.max and alive.hyped <= 0
	controls.boxing = alive ~= nil and alive.w == 0

	-- What the player wants, as a walk or as a fight.
	local wish = controls:poll()
	local grab = grabDoes(alive, view)
	local found = lock:update(view, me, wish, camera, size, outing:asks(view, me, wish, grab))
	local target = outing:leads(camera, view, me, wish, found, lock.picked, dt)
	local walking = not outing.walk.fighting
	controls:set(walking, alive ~= nil and not alive.away, size.w * 0.585, size.h * 0.47)
	local input = pilot(wish, { me = alive, target = target, cam = camera, size = size })
	if walking then
		input.target = outing:listens(view)
	end
	local mark = if playing and not walking and not (me and me.floor) then marks:update(input, input.hover, { me = alive, target = target, now = now() }) else nil
	steer(input)
	if not inside and me then
		camera.gaze.yaw = me.yaw + math.pi - 0.45 -- behind the title one looks into one's own face
	end
	outing:films(camera, view, me, target, size, dt)
	if not walking then
		controls:carry(camera.slid * size.w / 2)
	end

	-- What has happened, and how it looks.
	happen(view)
	if outing:looks(view, me, camera, controls.device, dt) then
		hud:blink()
	end
	sounds:music(if not inside then "title" elseif walking then nil else "fight")
	sounds:frame(view, room, meId, camera, dt)
	ground(view)
	outing:hides(view, camera)
	for _, thing in scene do
		if thing.update then
			thing:update(view, dt, camera)
		end
	end
	for _, f in JS.each(view.fighters) do
		if f.alive then
			follow(f)
		end
	end
	folk:mark(if mark and target then target.id else -1, if mark then (if mark.part == 11 then 0 else mark.part) else -1)
	look(dt)
	Parts.flush()

	-- What is written over it.
	local touch = controls.device == "touch"
	saidAt -= dt
	if saidAt <= 0 or said == nil then
		saidAt = SAYS
		said = hudOf(view, me, {
			target = target, grab = grab, verdict = if outing.see.beaten or outing.see.me.floor > 0 then nil else verdict:now(view, me), touch = touch, brave = controls.brave, players = none, streets = true,
			keys = { grab = controls:cap("grab"), strike = controls:cap("strike"), hype = controls:cap("hype") }, helps = not touch and not outing.usable, coat = coat(), watching = "", before = said,
		})
	end
	local near = false
	if alive and target then
		local w = Weapons.WEAPON_LIST[alive.w]
		near = math.sqrt((target.pos[6] - alive.pos[6]) ^ 2 + (target.pos[8] - alive.pos[8]) ^ 2) <= (if w.kind == "gun" then 12 else w.reach[1])
	end
	local mine = outing.see.mine
	if wanted then
		choose()
	end
	hud:frame({ said = said, mark = mark, near = near, controls = controls, onScreen = spot, dt = dt, playing = playing, cover = not inside, waits = not stands and waits(), look = wanted or ourselves(), known = mine ~= nil and mine.save.age > 60 })
	if signs.gui.Enabled ~= playing then
		signs.gui.Enabled = playing
	end
	if playing then
		size.big, size.cap, size.me, size.low = hud.u, if touch then "" else controls:cap("grab"), alive, hud:low(touch)
		signs:draw(outing.signs, camera, size)
	end
end

GuiService.TouchControlsEnabled = false -- ours are drawn by hud.luau
GuiService.AutoSelectGuiEnabled = false -- on a gamepad that button is the phone; boards.luau chooses the first button of a board by itself
-- What Roblox shows by itself and these streets have no use for. The chat stays.
for _, kind in { Enum.CoreGuiType.PlayerList, Enum.CoreGuiType.Health, Enum.CoreGuiType.Backpack, Enum.CoreGuiType.EmotesMenu } do
	StarterGui:SetCoreGuiEnabled(kind, false)
end
RunService:BindToRenderStep("London", Enum.RenderPriority.Camera.Value, Report.timed("our scripts in a frame", frame))
Line.Say:FireServer({ m = "hello" })
Report.player({
	town = true, folk = folk, sounds = sounds, pictures = Pack.tight,
	here = function()
		return room ~= nil
	end,
	stands = function()
		return stands
	end,
	inside = function()
		return inside
	end,
})
