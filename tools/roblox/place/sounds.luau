--!nonstrict
-- What the player hears. Which sound belongs to what happens is decided by the Ears (client/audio/ears.js, translated): they ask for a
-- sound at a place, and here it is played. All sounds lie one behind the other in a few recordings (tools/roblox/sounds.mjs); every
-- voice below is one Sound that plays its piece of one of them, again and again: none is made during a fight.
--
-- Three things about Sound that no page of the reference says, but Roblox's own people do (https://devforum.roblox.com/t/2805769,
-- /3140949 and /4757400): a PlaybackRegion only counts if it is set after loading and followed by Stop and Play, and copying a Sound
-- that has one makes all others stutter.
local ContentProvider = game:GetService("ContentProvider")
local SoundService = game:GetService("SoundService")

local Shared = script.Parent.Parent.Shared
local Parts = require(script.Parent.parts)
local Table = require(script.Parent.soundtable)
local JS = require(Shared.runtime)
local PHASE = require(Shared.constants).PHASE
local Ears = require(Shared.ears).Ears
local Commentary = require(Shared.commentary).Commentary

local STUDS = Parts.STUDS
local NEAR = 3.5 -- metres from the camera within which a sound is at full level
local LOUD = 0.5 -- of a single sound: the rest is room for a crowd of them
local TUNE = 0.19 -- of the music next to that
local TWIN = 0.045 -- the same sound again within so many seconds only makes the first one louder
local SILENT = 0.004 -- not worth playing
local DULL, DISTANT = 13, 28 -- metres beyond which air and corners take the edge off a sound, and nearly all of its brightness

--- How many voices each recording has: { once in the world, once in front of you, kept going in the world, kept going around you }.
local VOICES = { fight = { 14, 4, 5, 1 }, contact = { 10, 1, 0, 0 }, places = { 8, 3, 10, 4 } }
--- What sort of place it is for the echo. Whatever is not listed is a street.
local ECHO = {
	shop = Enum.ReverbType.StoneRoom, tube = Enum.ReverbType.StoneCorridor, bridge = Enum.ReverbType.Plain, ben = Enum.ReverbType.Plain, bus = Enum.ReverbType.City,
	estate = Enum.ReverbType.City, cage = Enum.ReverbType.Alley,
}
local TRACKS = { title = 1, fight = 0.85, sudden = 0.95 } -- how loud next to each other

local REMARK = 0.35 -- seconds the announcer waits before a remark, so that real news can go first
local WORDS = 5 -- new lines a minute at most: Roblox gives a whole experience 1 + 6 for every player
local KEEP = 12 -- lines that have been spoken once and stay ready

local function make(class: string, name: string, parent: any, props: any): any
	local o = Instance.new(class) :: any
	o.Name = name
	for k, v in props do
		o[k] = v
	end
	o.Parent = parent
	return o
end

local Sounds = {}
Sounds.__index = Sounds

--- world: where the unseen part goes that carries all voices with a place.
function Sounds.new(world: any): any
	local self = setmetatable({}, Sounds) :: any
	self.shots, self.loops, self.decks = {}, {}, {} -- file -> { near = voices, flat = voices }; track -> voice
	self.playing, self.held = {}, {} -- voices that are at it
	self.last = {} -- sound -> which take was heard last
	self.camera = { 0, 2, 0 }
	self.right, self.ahead = { 1, 0, 0 }, { 0, 0, -1 }
	self.map, self.track = "", nil
	self.dipped, self.dipUntil, self.duck = 1, 0, 1
	self.haze = 0
	self.phase, self.counted = -1, -1
	self.lines, self.asked, self.speaking = {}, {}, 0
	self.remark = nil

	SoundService.DopplerScale = 0 -- the Ears bend the pitch of a train themselves
	local everything = make("SoundGroup", "London", SoundService, { Volume = 1 })
	-- One sound passes through untouched, only a crowd of them is held back.
	make("CompressorSoundEffect", "Limit", everything, { Threshold = -6, Ratio = 20, Attack = 0.002, Release = 0.12, GainMakeup = 0 })
	self.near = make("SoundGroup", "Near", everything, { Volume = 1 })
	self.dull = make("SoundGroup", "Dull", everything, { Volume = 1 })
	make("EqualizerSoundEffect", "Air", self.dull, { HighGain = -12, MidGain = -2, LowGain = 0 })
	self.distant = make("SoundGroup", "Distant", everything, { Volume = 1 })
	make("EqualizerSoundEffect", "Air", self.distant, { HighGain = -30, MidGain = -9, LowGain = 0 })
	self.music_ = make("SoundGroup", "Music", everything, { Volume = 1 })
	self.fog = make("EqualizerSoundEffect", "Fog", self.music_, { HighGain = 0, MidGain = 0, LowGain = 0 })
	self.carrier = make("Part", "Voices", world, {
		Anchored = true, CanCollide = false, CanQuery = false, CanTouch = false, CastShadow = false, Transparency = 1, Size = Vector3.one, CFrame = CFrame.identity,
	})
	for file, id in Table.files do
		task.spawn(function()
			self:_open(file, id)
		end)
	end
	self.ears = Ears.new(self)
	self.commentary = Commentary.new()
	return self
end

--- One Sound per recording asks first whether it is there at all: without it there would be fifty red lines instead of one.
function Sounds:_open(file: string, id: string)
	local first = make("Sound", file, SoundService, { SoundId = id })
	ContentProvider:PreloadAsync({ first })
	if not first.IsLoaded then
		task.wait(1)
	end
	if not first.IsLoaded then
		first:Destroy()
		warn(`No {file} to be heard yet. On the computer with Studio: node tools/roblox/sounds.mjs --studio`)
		return
	end
	local all = {}
	local function voice(flat: boolean, loop: boolean): any
		local at = if flat then SoundService else make("Attachment", file, self.carrier, {})
		local sound = make("Sound", file, at, {
			SoundId = id, PlaybackRegionsEnabled = true, Looped = loop, Volume = 0, RollOffMode = Enum.RollOffMode.Inverse, RollOffMaxDistance = 10000,
			SoundGroup = if TRACKS[file] or file == "music" then self.music_ else self.near,
		})
		table.insert(all, sound)
		return { sound = sound, at = if flat then nil else at, key = "", id = 0, since = -1, till = -1, level = 0, power = 0, loudest = 0, reach = -1, spot = Vector3.zero, group = nil }
	end
	local function voices(n: number, flat: boolean, loop: boolean): any
		local list = {}
		for i = 1, n do
			list[i] = voice(flat, loop)
		end
		return list
	end
	local n = VOICES[file]
	local shots, loops, decks = nil, nil, {}
	if n then
		shots = { near = voices(n[1], false, false), flat = voices(n[2], true, false) }
		loops = { near = voices(n[3], false, true), flat = voices(n[4], true, true) }
	end
	for track, piece in Table.tracks do
		if piece.file == file then
			decks[track] = voice(true, true)
		end
	end
	-- Every voice has to have loaded before it is told its first piece.
	ContentProvider:PreloadAsync(all)
	for _, sound in all do
		while not sound.IsLoaded do
			task.wait(0.1)
		end
	end
	self.shots[file], self.loops[file] = shots, loops
	for track, v in decks do
		self.decks[track] = v
	end
	first:Destroy()
end

--- Sets a voice up for a piece of its recording and starts it.
local function begin(v: any, piece: any, rate: number, volume: number)
	local sound = v.sound
	sound:Stop()
	sound.PlaybackRegion = NumberRange.new(piece[1], piece[2])
	if sound.Looped then
		sound.LoopRegion = NumberRange.new(piece[1], piece[2])
	end
	sound.PlaybackSpeed = rate
	sound.Volume = volume
	sound:Play()
end

--- How much is left of a sound at p, and how far away that is (metres).
function Sounds:_away(p: any, reach: number): (number, number)
	local c = self.camera
	local d = math.sqrt((p[0] - c[1]) ^ 2 + (p[1] - c[2]) ^ 2 + (p[2] - c[3]) ^ 2)
	return NEAR * reach / math.max(NEAR * reach, d), d
end

--- Puts a voice where its sound comes from. Whatever is far away loses its brightness.
function Sounds:_put(v: any, spot: Vector3, reach: number, away: number)
	if (spot - v.spot).Magnitude > 0.05 then
		v.spot = spot
		v.at.CFrame = CFrame.new(spot)
	end
	if v.reach ~= reach then
		v.reach = reach
		v.sound.RollOffMinDistance = NEAR * reach * STUDS
	end
	local group = if away / reach > DISTANT then self.distant elseif away / reach > DULL then self.dull else self.near
	if v.group ~= group then
		v.group = group
		v.sound.SoundGroup = group
	end
end

-- ---------------------------------------------------------------- what the Ears ask for

--- Plays a sound once: at p, or without a p right in front of you, or `pan` to the side.
function Sounds:play(key: string, p: any, gain: number, rate: number, reach: number, pan: number)
	local takes = Table.takes[key]
	local set = takes and self.shots[takes.file]
	if not set or not (gain > 0 and rate > 0) then
		return
	end
	local t = os.clock()
	local heard, away = gain, 0
	local spot = Vector3.zero
	if p then
		local left
		left, away = self:_away(p, reach)
		heard = gain * left
		spot = Vector3.new(p[0], p[1], p[2]) * STUDS
	elseif pan ~= 0 and pan ~= nil then
		local c, r, a = self.camera, self.right, self.ahead
		local s = math.sqrt(math.max(0, 1 - pan * pan))
		spot = Vector3.new(c[1] + r[1] * pan + a[1] * s, c[2] + r[2] * pan + a[2] * s, c[3] + r[3] * pan + a[3] * s) * STUDS
	end
	if heard < SILENT then
		return
	end
	local list = if p or pan ~= 0 and pan ~= nil then set.near else set.flat
	local free, weakest, least = nil, nil, heard
	for _, v in list do
		if v.till <= t then
			free = free or v
		elseif v.key == key and t - v.since < TWIN and heard < v.level * 2 then
			-- Ten pellets hitting at once are one louder thud, not ten.
			v.power += gain * gain
			v.loudest = math.max(v.loudest, gain)
			v.sound.Volume = math.min(math.sqrt(v.power), v.loudest * 1.5) * LOUD
			return
		else
			local worth = v.level * (v.till - t) / (v.till - v.since) -- quiet or nearly over: missed least
			if worth < least then
				weakest, least = v, worth
			end
		end
	end
	local v = free or weakest
	if v == nil then
		return -- it would be the quietest thing to be heard
	end
	-- Any take but the one that was heard last.
	local n = #takes
	local i = if n == 1 then 1 else ((self.last[key] or 1) + math.random(0, n - 2)) % n + 1
	self.last[key] = i
	local piece = takes[i]
	if v.at then
		self:_put(v, spot, if p then reach else 1, away)
	end
	v.key, v.since, v.till = key, t, t + (piece[2] - piece[1]) / rate + 0.03
	v.level, v.power, v.loudest = heard, gain * gain, gain
	begin(v, piece, rate, gain * LOUD)
	if not table.find(self.playing, v) then
		table.insert(self.playing, v)
	end
end

--- Keeps a sound going for as long as it is asked for, frame after frame: at p, or all around you. `id` tells apart several of the same.
function Sounds:hold(key: string, id: number, p: any, gain: number, rate: number, reach: number)
	local takes = Table.takes[key]
	local set = takes and self.loops[takes.file]
	if not set or not (gain > 0 and rate > 0) then
		return
	end
	local left, away = 1, 0
	if p then
		left, away = self:_away(p, reach)
	end
	local mine, free = nil, nil
	for _, v in if p then set.near else set.flat do
		if v.till == 0 then
			if v.key == key and v.id == id then
				mine = v
			end
		else
			free = free or v
		end
	end
	if mine == nil then
		if free == nil or gain * left < SILENT then
			return
		end
		mine = free
		mine.key, mine.id, mine.till, mine.level, mine.rate = key, id, 0, 0, rate -- 0: no end
		if p then
			self:_put(mine, Vector3.new(p[0], p[1], p[2]) * STUDS, reach, away)
		end
		begin(mine, takes[1], rate, 0)
		table.insert(self.held, mine)
	elseif p then
		self:_put(mine, Vector3.new(p[0], p[1], p[2]) * STUDS, reach, away)
	end
	mine.want, mine.kept = gain, true
	if math.abs(rate - mine.rate) > 0.004 * rate then
		mine.rate = rate
		mine.sound.PlaybackSpeed = rate
	end
end

--- The music steps back for a moment, so that something important stands out.
function Sounds:dip(level: number, seconds: number)
	local t = os.clock()
	if t < self.dipUntil and level > self.dipped then
		return
	end
	self.dipped, self.dipUntil = level, t + seconds
end

function Sounds:now(): number
	return os.clock()
end

function Sounds:luck(): number
	return math.random()
end

-- ---------------------------------------------------------------- menus, music and the announcer

--- Menus and scores: tap, back, toggle, error, ready, count, fight, round, lose, draw, win, beaten.
function Sounds:ui(name: string)
	self:play(if Table.takes[`ui.{name}`] then `ui.{name}` else "ui.tap", nil, 1, 1, 1, 0)
end

--- "title", "fight", "sudden" or nil. Harmless to repeat every frame.
function Sounds:music(track: string?)
	self.track = track
end

--- The announcer says a line in a British voice of Roblox's own. What he says stands on the screen too, so nothing is lost without him.
function Sounds:say(text: string)
	self.remark = nil
	local t = os.clock()
	local line
	for i, l in self.lines do
		if l.text == text then
			line = l
			table.remove(self.lines, i)
			break
		end
	end
	if line == nil then
		while self.asked[1] and t - self.asked[1] > 60 do
			table.remove(self.asked, 1)
		end
		if #self.asked >= WORDS then
			return
		end
		table.insert(self.asked, t)
		if self.out == nil then
			self.out = make("AudioDeviceOutput", "Announcer", SoundService, {})
		end
		local voice = make("AudioTextToSpeech", "Announcer", SoundService, { Text = text, VoiceId = "1", Speed = 1.12, Pitch = -2, Volume = 1, AutoLocalize = false })
		make("Wire", "Wire", voice, { SourceInstance = voice, TargetInstance = self.out })
		line = { text = text, voice = voice }
	end
	table.insert(self.lines, line)
	if #self.lines > KEEP then
		table.remove(self.lines, 1).voice:Destroy()
	end
	local now_ = self.current
	if now_ and now_ ~= line then
		now_.voice:Pause()
	end
	self.current = line
	task.spawn(function()
		if not line.ready then
			line.ready = line.voice:LoadAsync() == Enum.AssetFetchStatus.Success
		end
		-- Too late, or somebody else's turn by now.
		if not line.ready or self.current ~= line or os.clock() - t > 1.5 then
			return
		end
		line.voice.TimePosition = 0
		line.voice:Play()
		self.speaking = os.clock() + 0.4 + #text * 0.06
	end)
end

--- Something has happened: `e` is an event of the fight, `view` what the player sees of it.
function Sounds:event(e: any, view: any)
	self.ears:hear(e, view)
	if e.k ~= "parry" and e.k ~= "counter" and e.k ~= "butt" and e.k ~= "die" then
		return
	end
	local t = os.clock()
	local _, away = self:_away(e.p, 1)
	local text = self.commentary:pick(e, t, away)
	if text ~= "" then
		self.remark = { text = text, at = t + REMARK }
	end
end

--- Counting down, and how it ended.
function Sounds:_phase(view: any, room: any, meId: number)
	if view.phase == PHASE.COUNTDOWN then
		local n = math.ceil(3.4 - view.clock)
		if n ~= self.counted and n >= 1 and n <= 3 then
			self:ui("count")
		end
		self.counted = n
	end
	if view.phase == self.phase then
		return
	end
	local was = self.phase
	self.phase = view.phase
	local winner = room.winner and room.winner.id
	if view.phase == PHASE.FIGHT and was == PHASE.COUNTDOWN then
		self:ui("fight")
	elseif view.phase == PHASE.ROUND_OVER then
		self:ui(if winner == nil then "draw" elseif winner == meId then "round" else "lose")
	elseif view.phase == PHASE.MATCH_OVER then
		self:ui(if winner == meId then "win" else "beaten")
		for _, p in JS.each(room.players) do
			if p.id == winner then
				self:say(if winner == meId then "You win!" else `{p.name} wins!`)
			end
		end
	end
end

--- Every frame. camera: as in client/camera.js; dt in real seconds.
function Sounds:frame(view: any, room: any, meId: number, camera: any, dt: number)
	local t = os.clock()
	local ears = self.ears
	for i = 0, 2 do
		self.camera[i + 1], self.right[i + 1], self.ahead[i + 1] = camera.p[i], camera.right[i], camera.forward[i]
		ears.ear[i] = camera.p[i]
	end
	if self.map ~= view.map then
		self.map = view.map
		ears:enter(view.map)
		self.commentary:reset()
		SoundService.AmbientReverb = ECHO[view.map] or Enum.ReverbType.City
	end
	self:_phase(view, room, meId)
	if self.remark and t >= self.remark.at then
		if t < self.speaking then
			self.remark = nil
		else
			self:say(self.remark.text)
		end
	end
	ears:listen(view, dt)

	-- A piece ends by itself. In case Roblox plays on into the next one, it is stopped here.
	for i = #self.playing, 1, -1 do
		local v = self.playing[i]
		if v.till <= t then
			v.sound:Stop()
			table.remove(self.playing, i)
		end
	end
	for i = #self.held, 1, -1 do
		local v = self.held[i]
		local to = if v.kept then v.want else 0
		local was = v.level
		v.level += (to - was) * (1 - math.exp(-dt / 0.06))
		if not v.kept and v.level < SILENT then
			v.sound:Stop()
			v.till, v.level = -1, 0
			table.remove(self.held, i)
		elseif math.abs(v.level * LOUD - v.sound.Volume) > 0.012 * v.level * LOUD then
			v.sound.Volume = v.level * LOUD
		end
		v.kept = false
	end

	-- The music: one tune fades into the other, steps back for the announcer and sounds as through a wall while time runs slowly.
	local back = if t < self.dipUntil then self.dipped else 1
	self.duck += (back - self.duck) * (1 - math.exp(-dt / (if back < self.duck then 0.03 else 0.25)))
	local talk = if t < self.speaking then 0.4 else 1
	for track, v in self.decks do
		local to = if track == self.track then TRACKS[track] * TUNE * talk else 0
		if to > 0 and v.till ~= 0 then
			v.till, v.level = 0, 0
			begin(v, Table.tracks[track][1], 1, 0)
		end
		if v.till == 0 then
			v.level += (to - v.level) * (1 - math.exp(-dt / 0.18))
			if to == 0 and v.level < 0.002 then
				v.sound:Stop()
				v.till, v.level = -1, 0
			end
			local volume = v.level * self.duck
			if math.abs(volume - v.sound.Volume) > 0.012 * TUNE then
				v.sound.Volume = volume
			end
		end
	end
	local faint = ears.loops.faint or 0
	local haze = if view.slow and view.slow < 0.95 then 1 else math.clamp(faint, 0, 1)
	self.haze += (haze - self.haze) * (1 - math.exp(-dt / 0.08))
	if math.abs(self.haze * -36 - self.fog.HighGain) > 0.5 then
		self.fog.HighGain, self.fog.MidGain = self.haze * -36, self.haze * -10
	end
end

return Sounds
