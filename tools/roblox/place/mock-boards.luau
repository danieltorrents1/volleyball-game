-- What the boards of the streets (boards.luau) need of Roblox: words that are so and so wide, lists that scroll, and a gamepad that presses what is chosen.
-- stage.mjs puts this file into mock.luau before the first world is made (its scripts start there), so it sees everything in there.
do
	-- How wide the letters of Inter are, from the blank to the tilde, in hundredths of their size. They are a little wider than those of the boards: what fits here fits there.
	local THIN = { 27, 30, 49, 64, 65, 99, 65, 31, 37, 37, 52, 67, 30, 46, 30, 37, 65, 42, 62, 63, 66, 62, 63, 57, 63, 63, 30, 32, 67, 67, 67, 53, 98, 71, 66, 73, 72, 60, 59, 75, 74, 27, 58, 69, 57, 91, 76, 77, 64, 77, 65, 65, 65, 74, 71, 100, 70, 70, 64, 37, 37, 37, 48, 46, 34, 57, 62, 58, 62, 59, 38, 62, 60, 25, 25, 56, 25, 89, 60, 60, 62, 62, 39, 54, 34, 60, 57, 83, 56, 58, 56, 44, 35, 44, 67 }
	local THICK = { 24, 34, 55, 65, 65, 102, 67, 34, 38, 38, 56, 68, 33, 47, 33, 39, 67, 43, 63, 65, 68, 64, 65, 58, 65, 65, 33, 34, 68, 68, 68, 56, 102, 75, 66, 74, 72, 61, 59, 75, 75, 28, 58, 72, 57, 93, 76, 77, 65, 78, 66, 65, 67, 73, 75, 104, 74, 73, 66, 38, 39, 38, 49, 48, 37, 58, 63, 59, 63, 60, 40, 63, 62, 27, 27, 58, 27, 91, 62, 61, 63, 63, 41, 56, 37, 62, 60, 85, 58, 60, 57, 47, 37, 47, 68 }

	local function wide(text, size, font)
		local list = if string.find(font.Name, "Bold") or string.find(font.Name, "Black") then THICK else THIN
		local w = 0
		for _, c in utf8.codes(text) do
			w += list[c - 31] or 60
		end
		return w * size * 0.84 / 100 -- TextSize says how high a line is, not how big the letters are
	end

	--- So wide and so high: broken at the blanks, and in the middle of a word only if that is longer than a line.
	local function box(text, size, font, room)
		local lines, at, most = 1, 0, 0
		local blank = wide(" ", size, font)
		for word in string.gmatch(text, "%S+") do
			local w = wide(word, size, font)
			if at > 0 and at + blank + w > room then
				lines += 1
				at = 0
			end
			at += (if at > 0 then blank else 0) + w
			while at > room do
				lines += 1
				most = room
				at -= room
			end
			most = math.max(most, at)
		end
		return most, lines * size
	end

	--- How much bigger somebody has asked Roblox to write everything.
	Mock.letters = 1
	Mock.Vector2 = Vector2

	METHODS.TextService = {
		GetTextSize = function(_, text, size, font, room)
			if size ~= math.floor(size) or size < 1 or size > 100 then
				error(`GetTextSize: {size} is no size of letters`, 2)
			end
			Mock.measured = (Mock.measured or 0) + 1
			return v2(box(text, size, font, room.X))
		end,
	}
	GETTERS.TextBounds = function(self, d)
		local r = rectOf(self)
		return if r then v2(box(self.Text, self.TextSize * Mock.letters, self.Font, if self.TextWrapped then r[3] else math.huge)) else Vector2.zero
	end

	VALUES.Content = true -- what an ImageLabel shows

	METHODS.Instance.IsDescendantOf = function(self, other)
		local up = DATA[self].parent
		while up do
			if up == other then
				return true
			end
			up = DATA[up].parent
		end
		return false
	end

	-- What lies in a list moves with it.
	local plain = rectOf
	rectOf = function(self)
		local r = plain(self)
		local up = DATA[self].parent
		if r and up and DATA[up].class.is.ScrollingFrame then
			local at = (up :: any).CanvasPosition
			return { r[1] - at.X, r[2] - at.Y, r[3], r[4] }
		end
		return r
	end

	--- A picture that was made at run time: { wide, high, pixels }.
	function Mock.pixelsOf(content)
		local d = DATA[content.Object]
		return { d.values.Size.X, d.values.Size.Y, d.pixels }
	end

	--- The pointer goes to a place of the screen, counted from its upper left corner.
	function Mock.point(world, x, y)
		world.pointer[1], world.pointer[2] = x, y
	end

	--- A button of a gamepad (ButtonA, DPadUp ...) goes down and up again. A presses whatever is chosen, if something is.
	--- down: true or false for a button that is held; without it it is pressed and let go at once.
	function Mock.pad(world, name, down)
		table.insert(world.inputs, function()
			local chosen = METHODS.ServiceProvider.GetService(world.game, "GuiService").SelectedObject
			local o = make("InputObject", world, "InputObject")
			Mock.made -= 1
			local v = DATA[o].values
			v.UserInputType, v.KeyCode, v.Position, v.Delta = Enum.UserInputType.Gamepad1, Enum.KeyCode[name], v3(0, 0, 0), v3(0, 0, 0)
			v.UserInputState = Enum.UserInputState.Begin
			if down ~= false then
				fire(signalOf(DATA[world.uis], "InputBegan"), o, chosen ~= nil)
				if name == "ButtonA" and chosen then
					fire(signalOf(DATA[chosen], "Activated"), o, 1)
				end
			end
			if not down then
				v.UserInputState = Enum.UserInputState.End
				fire(signalOf(DATA[world.uis], "InputEnded"), o, chosen ~= nil)
			end
		end)
	end

	--- "Thumbstick1" is the left one: it goes there and stays there, up is 1.
	function Mock.stick(world, name, x, y)
		table.insert(world.inputs, function()
			local o = make("InputObject", world, "InputObject")
			Mock.made -= 1
			local v = DATA[o].values
			v.UserInputType, v.KeyCode, v.Position, v.Delta = Enum.UserInputType.Gamepad1, Enum.KeyCode[name], v3(x, y, 0), v3(0, 0, 0)
			v.UserInputState = Enum.UserInputState.Change
			fire(signalOf(DATA[world.uis], "InputChanged"), o, false)
		end)
	end
end
