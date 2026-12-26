-- The part of mock.luau that has to do with sound; stage.mjs puts its text into it. Nothing can be heard here, but Mock.played lists what
-- each player would have heard, and Mock.spoken what the announcer said. Strict wherever Roblox would only stay silent: a piece that is
-- set before its recording has loaded, a voice that starts again without having been stopped, a speaker that no wire leads to.
local RANGE = {}
RANGE.__index = RANGE
TAG[RANGE] = "NumberRange"
VALUES.NumberRange = RANGE
Mock.NumberRange = {
	new = function(a, b)
		b = b or a
		finite(a, b)
		if b < a then
			error(`NumberRange.new({a}, {b}): the end comes before the beginning`, 2)
		end
		return setmetatable({ Min = a, Max = b }, RANGE)
	end,
}
NOTHING.NumberRange = Mock.NumberRange.new(0, 0)
FIRST.PlaybackSpeed, FIRST.Volume, FIRST.RollOffMinDistance = 1, 0.5, 10
LIMITS.HighGain, LIMITS.MidGain, LIMITS.LowGain = { -80, 10 }, { -80, 10 }, { -80, 10 }
LIMITS.PlaybackSpeed, LIMITS.Pitch, LIMITS.Speed = { 0.01, 20 }, { -12, 12 }, { 0.5, 2 }
LIMITS.Threshold, LIMITS.Ratio, LIMITS.Attack, LIMITS.Release = { -80, 0 }, { 1, 50 }, { 0.001, 1 }, { 0.001, 5 }

Mock.played, Mock.spoken, Mock.asked = {}, {}, 0
local fetched = {} -- world and address -> true

local function there(self)
	local d = DATA[self]
	if not fetched[`{d.world.name} {d.values.SoundId}`] then
		return false
	end
	d.born = d.born or Mock.time -- also what is in the store takes a moment
	return Mock.time > d.born
end
GETTERS.IsLoaded = there
local function going(d)
	return d.playing and (d.values.Looped or Mock.time < d.playing.till) or false
end
GETTERS.IsPlaying = function(_, d)
	return going(d)
end

METHODS.ContentProvider = {
	PreloadAsync = function(_, list, told)
		task.wait(0.3)
		for _, o in list do
			local d = DATA[o]
			local id = d.values.SoundId
			local missing = OPTIONS.refuse and OPTIONS.refuse.sounds
			fetched[`{d.world.name} {id}`] = not missing or nil
			d.born = -1
			if told then
				told(id, if missing then Enum.AssetFetchStatus.Failure else Enum.AssetFetchStatus.Success)
			end
		end
	end,
}

METHODS.Sound = {
	Play = function(self)
		local d = DATA[self]
		local v = d.values
		if not there(self) then
			error(`{v.Name} is played before it has loaded`, 2)
		elseif going(d) then
			error(`{v.Name} is still playing: a new PlaybackRegion only counts after Stop`, 2)
		end
		local at = d.parent and DATA[d.parent]
		if not at then
			error(`{v.Name} hangs nowhere, so nobody hears it`, 2)
		end
		local r = if v.PlaybackRegionsEnabled then v.PlaybackRegion else nil
		local speed = v.PlaybackSpeed or 1
		d.playing = { till = if r then Mock.time + (r.Max - r.Min) / speed else math.huge }
		table.insert(Mock.played, {
			who = d.world.name, t = Mock.time, file = v.SoundId, from = if r then r.Min else 0, to = if r then r.Max else 0, volume = v.Volume or 0.5, speed = speed, loop = v.Looped == true,
			at = if at.class.name == "Attachment" then { table.unpack(at.values.CFrame or CFrame.identity, 1, 3) } else nil,
		})
	end,
	Stop = function(self)
		DATA[self].playing = nil
	end,
}
--- How many voices of a player sound at this moment.
function Mock.voices(world)
	local n = 0
	for _, root in { world.workspace, METHODS.ServiceProvider.GetService(world.game, "SoundService") } do
		for _, o in METHODS.Instance.GetDescendants(root) do
			if DATA[o].class.name == "Sound" and going(DATA[o]) and (o :: any).Volume > 0 then
				n += 1
			end
		end
	end
	return n
end

METHODS.AudioTextToSpeech = {
	LoadAsync = function(self)
		Mock.asked += 1
		if #(self :: any).Text == 0 then
			return Enum.AssetFetchStatus.Failure
		end
		task.wait(0.4)
		DATA[self].spoken = true
		return Enum.AssetFetchStatus.Success
	end,
	Play = function(self)
		local d = DATA[self]
		if not d.spoken then
			error("Speech is played before LoadAsync has fetched it", 2)
		end
		local to = nil
		for _, o in METHODS.Instance.GetDescendants(d.world.game) do
			local w = DATA[o]
			if w.class.name == "Wire" and w.values.SourceInstance == self and w.values.TargetInstance and DATA[w.values.TargetInstance].class.name == "AudioDeviceOutput" then
				to = w.values.TargetInstance
			end
		end
		if not to or not DATA[to].parent then
			error("No wire leads from this voice to a speaker", 2)
		end
		table.insert(Mock.spoken, { who = d.world.name, t = Mock.time, text = d.values.Text })
	end,
	Pause = function() end,
}
