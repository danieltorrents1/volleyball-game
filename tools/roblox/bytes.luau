--!nocheck
--!native
--!optimize 2
-- Numbers packed into bytes, lowest byte first: the twin of shared/bytes.js, written by hand on Roblox's buffer library.
local Writer = {}
Writer.__index = Writer

--- target: a size, or a buffer that exists already.
function Writer.new(target)
	return setmetatable({ view = if type(target) == "number" then buffer.create(target) else target, at = 0 }, Writer)
end

local function put(size, write)
	return function(self, v)
		write(self.view, self.at, v)
		self.at += size
	end
end

Writer.u8 = put(1, buffer.writeu8)
Writer.i8 = put(1, buffer.writei8)
Writer.u16 = put(2, buffer.writeu16)
Writer.i16 = put(2, buffer.writei16)
Writer.u32 = put(4, buffer.writeu32)
Writer.f32 = put(4, buffer.writef32)

--- A copy of everything written so far.
function Writer:done()
	local bytes = buffer.create(self.at)
	buffer.copy(bytes, 0, self.view, 0, self.at)
	return bytes
end

local Reader = {}
Reader.__index = Reader

function Reader.new(bytes)
	return setmetatable({ view = bytes, at = 0 }, Reader)
end

function Reader:get_left()
	return buffer.len(self.view) - self.at
end

local function take(size, read)
	return function(self)
		self.at += size
		return read(self.view, self.at - size)
	end
end

Reader.u8 = take(1, buffer.readu8)
Reader.i8 = take(1, buffer.readi8)
Reader.u16 = take(2, buffer.readu16)
Reader.i16 = take(2, buffer.readi16)
Reader.u32 = take(4, buffer.readu32)
Reader.f32 = take(4, buffer.readf32)

return { Writer = Writer, Reader = Reader }
