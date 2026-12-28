-- A stand-in for Roblox, for trying the place where there is no Studio: enough of the engine that server and clients run in the real
-- Luau, and stricter than the engine wherever a mistake would show only there. It is never part of the place itself.
--
-- Every class, property, method, event and enum comes from reference.json, which is Roblox's own reference: a name that is not in
-- there is an error, and so is a value of the wrong type, writing what can only be read, using a client's thing on the server, sending
-- a table that would not arrive as it left, a packet above 1,000 bytes, NaN in a place or colour, parts that are too big or too small.
--
-- What is not like the engine: nothing falls or collides, of what the server makes only characters and models travel (the place needs no more),
-- text has no width, and nothing is drawn. dump() says where everything is, and picture.mjs makes a picture of it.
--
-- Called by test/place.test.js and picture.mjs as mock(reference, tree, options): tree as in place.mjs, with `run`, the compiled script,
-- in every script instead of its source.
local REFERENCE, TREE, OPTIONS = ...

local Mock = { errors = {}, warnings = {}, printed = {}, time = 0, writes = {}, made = 0, calls = {} }

local realTypeof = typeof
local TAG = {} -- metatable -> name of the type
local function typeof(v)
	local mt = type(v) == "table" and getmetatable(v)
	return mt and TAG[mt] or realTypeof(v)
end

local function finite(...)
	for i = 1, select("#", ...) do
		local x = select(i, ...)
		if type(x) ~= "number" then
			error(`a number expected, not {typeof(x)}`, 3)
		end
		if x ~= x or math.abs(x) == math.huge then
			error(`{x} is no place for anything`, 3)
		end
	end
end

-- ---------------------------------------------------------------- values

local V3, V2, CF, C3, UD, UD2 = {}, {}, {}, {}, {}, {}
TAG[V3], TAG[V2], TAG[CF], TAG[C3], TAG[UD], TAG[UD2] = "Vector3", "Vector2", "CFrame", "Color3", "UDim", "UDim2"

local function unknown(kind, k)
	error(`{tostring(k)} is not a valid member of {kind}`, 3)
end

local function v3(x, y, z)
	return setmetatable({ X = x, Y = y, Z = z }, V3)
end
local V3M = {}
function V3M.Dot(a, b)
	return a.X * b.X + a.Y * b.Y + a.Z * b.Z
end
function V3M.Cross(a, b)
	return v3(a.Y * b.Z - a.Z * b.Y, a.Z * b.X - a.X * b.Z, a.X * b.Y - a.Y * b.X)
end
function V3M.Lerp(a, b, t)
	return v3(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t, a.Z + (b.Z - a.Z) * t)
end
V3.__index = function(v, k)
	if k == "Magnitude" then
		return math.sqrt(v.X * v.X + v.Y * v.Y + v.Z * v.Z)
	elseif k == "Unit" then
		return v / v.Magnitude
	end
	return V3M[k] or unknown("Vector3", k)
end
V3.__add = function(a, b)
	return v3(a.X + b.X, a.Y + b.Y, a.Z + b.Z)
end
V3.__sub = function(a, b)
	return v3(a.X - b.X, a.Y - b.Y, a.Z - b.Z)
end
V3.__unm = function(a)
	return v3(-a.X, -a.Y, -a.Z)
end
V3.__mul = function(a, b)
	if type(a) == "number" then
		return v3(a * b.X, a * b.Y, a * b.Z)
	elseif type(b) == "number" then
		return v3(a.X * b, a.Y * b, a.Z * b)
	end
	return v3(a.X * b.X, a.Y * b.Y, a.Z * b.Z)
end
V3.__div = function(a, b)
	return if type(b) == "number" then v3(a.X / b, a.Y / b, a.Z / b) else v3(a.X / b.X, a.Y / b.Y, a.Z / b.Z)
end
V3.__eq = function(a, b)
	return a.X == b.X and a.Y == b.Y and a.Z == b.Z
end
local Vector3 = {
	new = function(x, y, z)
		x, y, z = x or 0, y or 0, z or 0
		finite(x, y, z)
		return v3(x, y, z)
	end,
	zero = v3(0, 0, 0),
	one = v3(1, 1, 1),
	xAxis = v3(1, 0, 0),
	yAxis = v3(0, 1, 0),
	zAxis = v3(0, 0, 1),
}

local function v2(x, y)
	return setmetatable({ X = x, Y = y }, V2)
end
V2.__index = function(v, k)
	if k == "Magnitude" then
		return math.sqrt(v.X * v.X + v.Y * v.Y)
	end
	return unknown("Vector2", k)
end
V2.__add = function(a, b)
	return v2(a.X + b.X, a.Y + b.Y)
end
V2.__sub = function(a, b)
	return v2(a.X - b.X, a.Y - b.Y)
end
V2.__mul = function(a, b)
	return if type(b) == "number" then v2(a.X * b, a.Y * b) else v2(a.X * b.X, a.Y * b.Y)
end
V2.__eq = function(a, b)
	return a.X == b.X and a.Y == b.Y
end
local Vector2 = {
	new = function(x, y)
		x, y = x or 0, y or 0
		finite(x, y)
		return v2(x, y)
	end,
	zero = v2(0, 0),
	one = v2(1, 1),
}

-- A CFrame is x, y, z and the rotation row by row, as GetComponents has it.
local function cf(x, y, z, a, b, c, d, e, f, g, h, i)
	return setmetatable({ x, y, z, a, b, c, d, e, f, g, h, i }, CF)
end
local CFM = {}
function CFM.GetComponents(c)
	return table.unpack(c, 1, 12)
end
function CFM.Inverse(c)
	local x, y, z, a, b, d, e, f, g, h, i, j = table.unpack(c, 1, 12)
	return cf(-(a * x + e * y + h * z), -(b * x + f * y + i * z), -(d * x + g * y + j * z), a, e, h, b, f, i, d, g, j)
end
function CFM.ToWorldSpace(c, o)
	return c * o
end
function CFM.ToObjectSpace(c, o)
	return CFM.Inverse(c) * o
end
function CFM.PointToWorldSpace(c, p)
	return c * p
end
function CFM.PointToObjectSpace(c, p)
	return CFM.Inverse(c) * p
end
CF.__index = function(c, k)
	if k == "Position" then
		return v3(c[1], c[2], c[3])
	elseif k == "X" then
		return c[1]
	elseif k == "Y" then
		return c[2]
	elseif k == "Z" then
		return c[3]
	elseif k == "RightVector" or k == "XVector" then
		return v3(c[4], c[7], c[10])
	elseif k == "UpVector" or k == "YVector" then
		return v3(c[5], c[8], c[11])
	elseif k == "ZVector" then
		return v3(c[6], c[9], c[12])
	elseif k == "LookVector" then
		return v3(-c[6], -c[9], -c[12])
	elseif k == "Rotation" then
		return cf(0, 0, 0, table.unpack(c, 4, 12))
	end
	return CFM[k] or unknown("CFrame", k)
end
CF.__mul = function(a, b)
	if getmetatable(b) == V3 then
		return v3(a[4] * b.X + a[5] * b.Y + a[6] * b.Z + a[1], a[7] * b.X + a[8] * b.Y + a[9] * b.Z + a[2], a[10] * b.X + a[11] * b.Y + a[12] * b.Z + a[3])
	elseif getmetatable(b) ~= CF then
		error(`a CFrame times {typeof(b)}`, 2)
	end
	local a4, a5, a6, a7, a8, a9, a10, a11, a12 = a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11], a[12]
	local b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11, b12 = b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12]
	return cf(
		a4 * b1 + a5 * b2 + a6 * b3 + a[1], a7 * b1 + a8 * b2 + a9 * b3 + a[2], a10 * b1 + a11 * b2 + a12 * b3 + a[3],
		a4 * b4 + a5 * b7 + a6 * b10, a4 * b5 + a5 * b8 + a6 * b11, a4 * b6 + a5 * b9 + a6 * b12,
		a7 * b4 + a8 * b7 + a9 * b10, a7 * b5 + a8 * b8 + a9 * b11, a7 * b6 + a8 * b9 + a9 * b12,
		a10 * b4 + a11 * b7 + a12 * b10, a10 * b5 + a11 * b8 + a12 * b11, a10 * b6 + a11 * b9 + a12 * b12
	)
end
CF.__add = function(a, b)
	return cf(a[1] + b.X, a[2] + b.Y, a[3] + b.Z, table.unpack(a, 4, 12))
end
CF.__sub = function(a, b)
	return cf(a[1] - b.X, a[2] - b.Y, a[3] - b.Z, table.unpack(a, 4, 12))
end
local CFrame = {}
function CFrame.new(...)
	local n = select("#", ...)
	if n == 0 then
		return cf(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1)
	elseif n == 1 then
		local p = ...
		if getmetatable(p) ~= V3 then
			error("CFrame.new takes a Vector3 or 3, 7 or 12 numbers", 2)
		end
		return cf(p.X, p.Y, p.Z, 1, 0, 0, 0, 1, 0, 0, 0, 1)
	end
	finite(...)
	if n == 3 then
		local x, y, z = ...
		return cf(x, y, z, 1, 0, 0, 0, 1, 0, 0, 0, 1)
	elseif n == 7 then
		local x, y, z, qx, qy, qz, qw = ...
		local l = math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw)
		if math.abs(l - 1) > 0.01 then
			error(`a quaternion of length {l}`, 2)
		end
		qx, qy, qz, qw = qx / l, qy / l, qz / l, qw / l
		return cf(x, y, z,
			1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw),
			2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw),
			2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy))
	elseif n == 12 then
		return cf(...)
	end
	return error(`CFrame.new with {n} numbers`, 2)
end
function CFrame.fromMatrix(p, x, y, z)
	z = z or V3M.Cross(x, y).Unit
	finite(p.X, p.Y, p.Z, x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X, z.Y, z.Z)
	return cf(p.X, p.Y, p.Z, x.X, y.X, z.X, x.Y, y.Y, z.Y, x.Z, y.Z, z.Z)
end
function CFrame.lookAt(at, to, up)
	local back = (at - to).Unit
	local right = V3M.Cross(up or Vector3.yAxis, back).Unit
	return CFrame.fromMatrix(at, right, V3M.Cross(back, right), back)
end
function CFrame.fromAxisAngle(axis, angle)
	local u = axis.Unit
	local s, c = math.sin(angle / 2), math.cos(angle / 2)
	return CFrame.new(0, 0, 0, u.X * s, u.Y * s, u.Z * s, c)
end
function CFrame.Angles(x, y, z)
	return CFrame.fromAxisAngle(Vector3.xAxis, x) * CFrame.fromAxisAngle(Vector3.yAxis, y) * CFrame.fromAxisAngle(Vector3.zAxis, z)
end
CFrame.identity = CFrame.new()

local C3M = {}
C3.__index = function(_, k)
	return C3M[k] or unknown("Color3", k)
end
C3.__eq = function(a, b)
	return a.R == b.R and a.G == b.G and a.B == b.B
end
local Color3 = {}
function Color3.new(r, g, b)
	r, g, b = r or 0, g or 0, b or 0
	finite(r, g, b)
	if math.max(r, g, b) > 1.0001 or math.min(r, g, b) < 0 then
		error(`Color3.new({r}, {g}, {b}): from 0 to 1`, 2)
	end
	return setmetatable({ R = r, G = g, B = b }, C3)
end
function Color3.fromRGB(r, g, b)
	return Color3.new(r / 255, g / 255, b / 255)
end
function Color3.fromHex(hex)
	local r, g, b = string.match(hex, "^#?(%x%x)(%x%x)(%x%x)$")
	if not r then
		error(`{hex} is no colour`, 2)
	end
	return Color3.fromRGB(tonumber(r, 16), tonumber(g, 16), tonumber(b, 16))
end
function C3M.Lerp(a, b, t)
	return Color3.new(a.R + (b.R - a.R) * t, a.G + (b.G - a.G) * t, a.B + (b.B - a.B) * t)
end

UD.__index = function(_, k)
	return unknown("UDim", k)
end
UD2.__index = function(_, k)
	return unknown("UDim2", k)
end
local UDim = {
	new = function(s, o)
		finite(s, o)
		return setmetatable({ Scale = s, Offset = o }, UD)
	end,
}
local UDim2 = {}
function UDim2.new(xs, xo, ys, yo)
	return setmetatable({ X = UDim.new(xs, xo), Y = UDim.new(ys, yo) }, UD2)
end
function UDim2.fromScale(x, y)
	return UDim2.new(x, 0, y, 0)
end
function UDim2.fromOffset(x, y)
	return UDim2.new(0, x, 0, y)
end

local ITEM = {}
TAG[ITEM] = "EnumItem"
ITEM.__index = function(_, k)
	return unknown("EnumItem", k)
end
local ENUM = {}
TAG[ENUM] = "Enum"
ENUM.__index = function(e, k)
	return error(`{tostring(k)} is not a valid member of "Enum.{rawget(e, 1)}"`, 2)
end
local Enum = {}
for name, items in REFERENCE.enums do
	local e = { name }
	for item, value in items do
		e[item] = setmetatable({ Name = item, Value = value, EnumType = name }, ITEM)
	end
	Enum[name] = setmetatable(e, ENUM)
end
setmetatable(Enum, {
	__index = function(_, k)
		error(`{tostring(k)} is not a valid member of "Enum": or it is missing in tools/roblox/place/reference.mjs`, 2)
	end,
})

-- ---------------------------------------------------------------- errors and threads

local function report(thread, message)
	table.insert(Mock.errors, `{tostring(message)}\n{debug.traceback(thread)}`)
end

--- Runs f as the engine runs whatever it calls: in a thread of its own, and an error ends only that.
local function run(f, ...)
	local thread = if type(f) == "thread" then f else coroutine.create(f)
	local ok, message = coroutine.resume(thread, ...)
	if not ok then
		report(thread, message)
	end
	return thread
end

local sleepers = {} -- { at, thread, args }

local function wake()
	local due = {}
	for i = #sleepers, 1, -1 do
		if sleepers[i].at <= Mock.time + 1e-9 then
			table.insert(due, 1, table.remove(sleepers, i))
		end
	end
	table.sort(due, function(a, b)
		return a.at < b.at
	end)
	for _, s in due do
		if coroutine.status(s.thread) == "suspended" then
			run(s.thread, table.unpack(s.args))
		end
	end
end

local task = {}
function task.spawn(f, ...)
	return run(f, ...)
end
function task.delay(seconds, f, ...)
	local thread = if type(f) == "thread" then f else coroutine.create(f)
	table.insert(sleepers, { at = Mock.time + seconds, thread = thread, args = { ... } })
	return thread
end
function task.defer(f, ...)
	return task.delay(0, f, ...)
end
function task.wait(seconds)
	local from = Mock.time
	table.insert(sleepers, { at = Mock.time + math.max(seconds or 0, 1 / 60), thread = coroutine.running(), args = {} })
	coroutine.yield()
	return Mock.time - from
end
function task.cancel(thread)
	for i = #sleepers, 1, -1 do
		if sleepers[i].thread == thread then
			table.remove(sleepers, i)
		end
	end
end

local SIGNAL = {}
TAG[SIGNAL] = "RBXScriptSignal"
local SM = {}
SIGNAL.__index = function(_, k)
	return SM[k] or unknown("RBXScriptSignal", k)
end
local function newSignal(guard)
	return setmetatable({ list = {}, guard = guard or false }, SIGNAL)
end
function SM.Connect(signal, f)
	if type(f) ~= "function" then
		error("Connect takes a function", 2)
	end
	if signal.guard then
		signal.guard()
	end
	local connection = { Connected = true, f = f }
	function connection.Disconnect(c)
		c.Connected = false
		local at = table.find(signal.list, c)
		if at then
			table.remove(signal.list, at)
		end
	end
	table.insert(signal.list, connection)
	return connection
end
function SM.Once(signal, f)
	local c
	c = SM.Connect(signal, function(...)
		c:Disconnect()
		f(...)
	end)
	return c
end
function SM.Wait(signal)
	local thread = coroutine.running()
	SM.Once(signal, function(...)
		run(thread, ...)
	end)
	return coroutine.yield()
end
local function fire(signal, ...)
	for _, c in table.clone(signal.list) do
		if c.Connected then
			run(c.f, ...)
		end
	end
end

-- ---------------------------------------------------------------- instances

--- Everything a class has, its own and what it inherits.
local CLASS = {}
local function classOf(name)
	local c = CLASS[name]
	if c then
		return c
	end
	local own = REFERENCE.classes[name]
	if not own then
		error(`{name} is not a class of Roblox, or it is missing in tools/roblox/place/reference.mjs`, 3)
	end
	c = { name = name, make = own.make, service = own.service, is = { [name] = true }, props = {}, methods = {}, events = {} }
	local up = name
	while up do
		local o = REFERENCE.classes[up]
		c.is[up] = true
		for _, what in { "props", "methods", "events" } do
			for k, v in o[what] do
				c[what][k] = c[what][k] or v
			end
		end
		up = o.up
	end
	CLASS[name] = c
	return c
end

local INSTANCE = {}
TAG[INSTANCE] = "Instance"
local DATA = setmetatable({}, { __mode = "k" })

local NUMBERS = { float = true, double = true, int = true, int64 = true }
local VALUES = { Vector3 = V3, Vector2 = V2, CFrame = CF, Color3 = C3, UDim = UD, UDim2 = UD2 }
local LIMITS = {
	FieldOfView = { 1, 120 },
	Transparency = { 0, 1 },
	BackgroundTransparency = { 0, 1 },
	TextTransparency = { 0, 1 },
	TextSize = { 1, 100 },
	Reflectance = { 0, 1 },
	Range = { 0, 60 },
	ClockTime = { 0, 24 },
	ExposureCompensation = { -5, 5 },
}

local function check(class, name, kind, v)
	local got = typeof(v)
	local function wrong()
		error(`{class}.{name} takes a {kind}, not {got} ({tostring(v)})`, 4)
	end
	if NUMBERS[kind] then
		if got ~= "number" or v ~= v or math.abs(v) == math.huge then
			wrong()
		end
		if string.sub(kind, 1, 3) == "int" and v ~= math.floor(v) then
			wrong()
		end
		local l = LIMITS[name]
		if l and (v < l[1] or v > l[2]) then
			error(`{class}.{name} = {v}: only from {l[1]} to {l[2]}`, 4)
		end
	elseif kind == "boolean" then
		if got ~= "boolean" then
			wrong()
		end
	elseif kind == "string" or kind == "ContentId" then
		if got ~= "string" then
			wrong()
		end
	elseif VALUES[kind] then
		if got ~= kind then
			wrong()
		end
		if name == "Size" and kind == "Vector3" and (math.min(v.X, v.Y, v.Z) < 0.001 or math.max(v.X, v.Y, v.Z) > 2048) then
			error(`{class}.Size = {v.X}, {v.Y}, {v.Z}: only from 0.001 to 2048`, 4)
		end
		if kind == "CFrame" then
			finite(table.unpack(v, 1, 12))
			if math.max(math.abs(v[1]), math.abs(v[2]), math.abs(v[3])) > 49000 then
				error(`{class}.{name} is too far away`, 4)
			end
		end
	elseif REFERENCE.enums[kind] then
		if got ~= "EnumItem" or v.EnumType ~= kind then
			wrong()
		end
	elseif REFERENCE.classes[kind] then
		if v ~= nil and (got ~= "Instance" or not DATA[v].class.is[kind]) then
			wrong()
		end
	else
		error(`{class}.{name} is a {kind}: the stand-in does not know that yet`, 4)
	end
end

local NOTHING = { float = 0, double = 0, int = 0, int64 = 0, boolean = false, string = "", ContentId = "", Vector3 = Vector3.zero, Vector2 = Vector2.zero, CFrame = CFrame.new(), Color3 = Color3.new(), UDim = UDim.new(0, 0), UDim2 = UDim2.new(0, 0, 0, 0) }
--- What a new thing has where that is not nothing.
local FIRST = { Visible = true, Enabled = true, CastShadow = true, TextSize = 8, TextStrokeTransparency = 1, ZIndex = 1, Shape = Enum.PartType.Block, MouseIconEnabled = true, MouseBehavior = Enum.MouseBehavior.Default, Material = Enum.Material.Plastic }

local METHODS = {} -- class -> name -> function(self, ...)
local GETTERS = {} -- property -> function(self, data)

local function signalOf(d, name, guard)
	local s = d.signals[name]
	if not s then
		s = newSignal(guard)
		d.signals[name] = s
	end
	return s
end

local function childOf(d, name)
	for _, k in d.kids do
		if DATA[k].values.Name == name then
			return k
		end
	end
	return nil
end

local CLIENT_ONLY = { UserInputService = true, GuiService = true }
local SIDES = { OnClientEvent = "client", OnServerEvent = "server", PreRender = "client", RenderStepped = "client" }

INSTANCE.__index = function(self, k)
	local d = DATA[self]
	local c = d.class
	local p = c.props[k]
	if p then
		if not string.find(p[2], "r") then
			error(`{c.name}.{k} cannot be read by a script`, 2)
		end
		if GETTERS[k] then
			return GETTERS[k](self, d)
		end
		local v = d.values[k]
		if v == nil then
			v = FIRST[k]
			if v == nil then
				v = NOTHING[p[1]]
			end
			if v == nil and REFERENCE.enums[p[1]] then
				for _, item in Enum[p[1]] do
					if type(item) == "table" and item.Value == 0 then
						v = item
					end
				end
			end
		end
		return v
	end
	if c.methods[k] then
		for up in c.is do
			if METHODS[up] and METHODS[up][k] then
				return METHODS[up][k]
			end
		end
		return error(`{c.name}:{k}() exists, but the stand-in cannot do it yet`, 2)
	end
	if c.events[k] then
		return signalOf(d, k, function()
			if SIDES[k] and SIDES[k] ~= d.world.side then
				error(`{k} can only be used on the {SIDES[k]}`, 3)
			end
		end)
	end
	local child = childOf(d, k)
	if child then
		return child
	end
	return error(`{tostring(k)} is not a valid member of {c.name} "{METHODS.Instance.GetFullName(self)}"`, 2)
end

local function setParent(self, d, to)
	if d.dead then
		error(`{d.values.Name} has been destroyed: its Parent cannot be set any more`, 3)
	end
	if d.parent then
		local kids = DATA[d.parent].kids
		table.remove(kids, table.find(kids, self))
	end
	d.parent = to
	if to then
		table.insert(DATA[to].kids, self)
		fire(signalOf(DATA[to], "ChildAdded"), self)
	end
end

INSTANCE.__newindex = function(self, k, v)
	local d = DATA[self]
	local c = d.class
	local p = c.props[k]
	if not p then
		error(`{tostring(k)} is not a valid member of {c.name} "{d.values.Name}"`, 2)
	end
	if not string.find(p[2], "w") then
		error(`{c.name}.{k} can only be read`, 2)
	end
	check(c.name, k, p[1], v)
	local key = `{d.world.side} {c.name}.{k}`
	Mock.writes[key] = (Mock.writes[key] or 0) + 1
	if k == "Parent" then
		return setParent(self, d, v)
	end
	d.values[k] = v
	if k == "CFrame" and c.is.BasePart then
		d.values.Position = v.Position
	end
	local changed = d.changed and d.changed[k]
	if changed then
		fire(changed)
	end
end
INSTANCE.__tostring = function(self)
	return DATA[self].values.Name
end

local function make(class, world, name)
	local self = setmetatable({}, INSTANCE)
	DATA[self] = { class = classOf(class), world = world, values = { Name = name or class }, kids = {}, signals = {}, parent = nil, attributes = {} }
	Mock.made += 1
	return self
end

GETTERS.Parent = function(_, d)
	return d.parent
end
GETTERS.ClassName = function(_, d)
	return d.class.name
end

--- Where a piece of a screen lies: { x, y, w, h } in the coordinates of AbsolutePosition, or nil if it hangs nowhere.
local function rectOf(self)
	local d = DATA[self]
	local world = d.world
	if d.class.is.ScreenGui then
		local s, i, notch = world.size, world.inset, world.notch
		local insets = d.values.ScreenInsets
		local kind = if insets then insets.Name elseif d.values.IgnoreGuiInset then "DeviceSafeInsets" else "CoreUISafeInsets"
		if kind == "None" then
			return { -notch, -i, s.X, s.Y }
		elseif kind == "DeviceSafeInsets" then
			return { 0, -i, s.X - 2 * notch, s.Y }
		end
		return { 0, 0, s.X - 2 * notch, s.Y - i }
	elseif d.class.is.SurfaceGui then
		return { 0, 0, d.values.CanvasSize and d.values.CanvasSize.X or 800, d.values.CanvasSize and d.values.CanvasSize.Y or 600 }
	end
	if not d.parent or not DATA[d.parent].class.is.GuiBase2d then
		return nil
	end
	local r = rectOf(d.parent)
	if not r then
		return nil
	end
	local size, at, anchor = self.Size, self.Position, self.AnchorPoint
	local w, h = r[3] * size.X.Scale + size.X.Offset, r[4] * size.Y.Scale + size.Y.Offset
	return { r[1] + r[3] * at.X.Scale + at.X.Offset - w * anchor.X, r[2] + r[4] * at.Y.Scale + at.Y.Offset - h * anchor.Y, w, h }
end
GETTERS.AbsolutePosition = function(self)
	local r = rectOf(self)
	return if r then v2(r[1], r[2]) else Vector2.zero
end
GETTERS.AbsoluteSize = function(self)
	local r = rectOf(self)
	return if r then v2(r[3], r[4]) else Vector2.zero
end

METHODS.Instance = {
	FindFirstChild = function(self, name, deep)
		local d = DATA[self]
		local found = childOf(d, name)
		if not found and deep then
			for _, k in d.kids do
				found = found or METHODS.Instance.FindFirstChild(k, name, true)
			end
		end
		return found
	end,
	FindFirstChildOfClass = function(self, class)
		for _, k in DATA[self].kids do
			if DATA[k].class.name == class then
				return k
			end
		end
		return nil
	end,
	WaitForChild = function(self, name, most)
		local until_ = Mock.time + (most or 5)
		while true do
			local found = childOf(DATA[self], name)
			if found then
				return found
			end
			if Mock.time > until_ then
				if most then
					return nil
				end
				error(`Infinite yield possible on {METHODS.Instance.GetFullName(self)}:WaitForChild("{name}")`, 2)
			end
			task.wait(0.1)
		end
	end,
	GetChildren = function(self)
		return table.clone(DATA[self].kids)
	end,
	GetDescendants = function(self)
		local all = {}
		local function add(o)
			for _, k in DATA[o].kids do
				table.insert(all, k)
				add(k)
			end
		end
		add(self)
		return all
	end,
	GetFullName = function(self)
		local d = DATA[self]
		return if d.parent and DATA[d.parent].class.name ~= "DataModel" then `{METHODS.Instance.GetFullName(d.parent)}.{d.values.Name}` else d.values.Name
	end,
	Destroy = function(self)
		local d = DATA[self]
		for _, k in table.clone(d.kids) do
			METHODS.Instance.Destroy(k)
		end
		setParent(self, d, nil)
		d.dead = true
	end,
	ClearAllChildren = function(self)
		for _, k in table.clone(DATA[self].kids) do
			METHODS.Instance.Destroy(k)
		end
	end,
	SetAttribute = function(self, k, v)
		DATA[self].attributes[k] = v
	end,
	GetAttribute = function(self, k)
		return DATA[self].attributes[k]
	end,
	GetAttributes = function(self)
		return table.clone(DATA[self].attributes)
	end,
}
local OBJECT = {
	IsA = function(self, class)
		return DATA[self].class.is[class] == true
	end,
	GetPropertyChangedSignal = function(self, name)
		local d = DATA[self]
		if not d.class.props[name] then
			error(`{d.class.name} has no property {name}`, 2)
		end
		d.changed = d.changed or {}
		d.changed[name] = d.changed[name] or newSignal()
		return d.changed[name]
	end,
}
METHODS.Object = OBJECT

METHODS.ServiceProvider = {
	GetService = function(self, name)
		local d = DATA[self]
		local c = REFERENCE.classes[name]
		if not c or not c.service then
			error(`{name} is no service, or it is missing in tools/roblox/place/reference.mjs`, 2)
		end
		if CLIENT_ONLY[name] and d.world.side ~= "client" then
			error(`{name} is only of use on the client`, 2)
		end
		local found = METHODS.Instance.FindFirstChildOfClass(self, name)
		if not found then
			found = make(name, d.world, name)
			setParent(found, DATA[found], self)
		end
		return found
	end,
}
METHODS.DataModel = {
	IsLoaded = function(self)
		return DATA[self].world.loaded
	end,
}

METHODS.WorldRoot = {
	BulkMoveTo = function(self, parts, cframes, mode)
		if mode ~= nil then
			check("BulkMoveTo", "eventMode", "BulkMoveMode", mode)
		end
		if #parts ~= #cframes then
			error(`{#parts} parts, but {#cframes} places`, 2)
		end
		local moved = 0
		for i, part in parts do
			local d = DATA[part]
			if not d or not d.class.is.BasePart then
				error(`number {i} is no part`, 2)
			end
			if d.dead then
				error(`{d.values.Name} has been destroyed`, 2)
			end
			check(d.class.name, "CFrame", "CFrame", cframes[i])
			d.values.CFrame = cframes[i]
			d.values.Position = cframes[i].Position
			moved += 1
		end
		local key = `{DATA[self].world.side} BulkMoveTo`
		Mock.calls[key] = (Mock.calls[key] or 0) + 1
		Mock.writes[`{key} parts`] = (Mock.writes[`{key} parts`] or 0) + moved
	end,
}

-- ---------------------------------------------------------------- remote events

local network = {} -- { at, order, deliver }
local sent = 0
local traffic = {} -- name of the event and direction -> { packets, bytes, biggest, lost }
Mock.traffic = traffic

--- What a value weighs on its way, about. In doubt a little more than in truth.
local function weigh(v)
	local t = typeof(v)
	if t == "nil" or t == "boolean" then
		return 1
	elseif t == "number" then
		return 9
	elseif t == "string" then
		return #v + 2
	elseif t == "buffer" then
		return buffer.len(v) + 3
	elseif t == "table" then
		local n = 2
		for k, x in v do
			n += weigh(x) + (if type(k) == "string" then #k + 2 else 0)
		end
		return n
	end
	return 24
end

--- A copy the way the engine makes one, or an error where it would lose something on the way.
local function copied(v, where)
	local t = typeof(v)
	if t == "buffer" then
		local b = buffer.create(buffer.len(v))
		buffer.copy(b, 0, v)
		return b
	elseif t == "function" or t == "thread" then
		error(`{where}: a {t} cannot be sent`, 4)
	elseif t ~= "table" then
		return v
	end
	if getmetatable(v) then
		error(`{where}: a table with a metatable would arrive without it`, 4)
	end
	local n, names = 0, false
	for k in v do
		if type(k) == "string" then
			names = true
		elseif type(k) == "number" and k >= 1 and k == math.floor(k) then
			n += 1
		else
			error(`{where}: {tostring(k)} is no key that would arrive`, 4)
		end
	end
	if names and n > 0 or n ~= #v then
		error(`{where}: a table with holes, or with numbers and names as keys, would lose half of it`, 4)
	end
	local r = {}
	for k, x in v do
		r[k] = copied(x, `{where}.{k}`)
	end
	return r
end

local function send(event, from, to, reliable, args, receive)
	local d = DATA[event]
	local label = `{d.values.Name} {from.side} to {to.side}`
	local c = traffic[label] or { packets = 0, bytes = 0, biggest = 0, lost = 0, dropped = 0 }
	traffic[label] = c
	local size = 0
	local copy = {}
	for i = 1, args.n do
		size += weigh(args[i])
		copy[i] = copied(args[i], d.values.Name)
	end
	c.packets += 1
	c.bytes += size
	c.biggest = math.max(c.biggest, size)
	if not reliable and size > 1000 then
		c.dropped += 1
		table.insert(Mock.errors, `{label}: {size} bytes, and the engine drops everything above 1,000`)
		return
	end
	local net = OPTIONS.net or {}
	local delay = (net.delay or 0.04) + (net.jitter or 0) * Mock.random()
	if not reliable and Mock.random() < (net.loss or 0) then
		c.lost += 1
		return
	end
	local at = Mock.time + delay
	if reliable then
		-- What is never lost also never overtakes: it waits for whatever went before.
		local key = `{from.name}>{to.name}`
		at = math.max(at, (Mock.lines[key] or 0) + 1e-6)
		Mock.lines[key] = at
	end
	sent += 1
	table.insert(network, { at = at, order = sent, to = to, run = function()
		receive(table.unpack(copy, 1, args.n))
	end })
end
Mock.lines = {}

--- Numbers that come in the same order every time: a test that fails must fail again.
local seed = OPTIONS.seed or 7
function Mock.random()
	seed = (seed * 16807) % 2147483647
	return seed / 2147483647
end

local worlds = {} -- the server and every client: { side, name, game, workspace, ... }
local server

local function twin(event, world)
	local at = world.game
	for name in string.gmatch(METHODS.Instance.GetFullName(event), "[^.]+") do
		at = METHODS.Instance.FindFirstChild(at, name)
		if not at then
			return nil
		end
	end
	return at
end

--- An event of the kind that waits for a listener hands over what it has kept as soon as there is one.
local function deliver(event, name, reliable, ...)
	local d = DATA[event]
	local signal = signalOf(d, name)
	if #signal.list > 0 then
		fire(signal, ...)
	elseif reliable then
		d.kept = d.kept or {}
		table.insert(d.kept, table.pack(...))
	else
		table.insert(Mock.warnings, `{d.values.Name}: nobody listens yet`)
	end
end

local function remote(reliable)
	local M = {}
	function M.FireServer(self, ...)
		local d = DATA[self]
		if d.world.side ~= "client" then
			error("FireServer can only be called on the client", 2)
		end
		local world = d.world
		send(self, world, server, reliable, table.pack(...), function(...)
			local player = server.players[world.name]
			if player then
				deliver(twin(self, server), "OnServerEvent", reliable, player, ...)
			end
		end)
	end
	function M.FireClient(self, player, ...)
		local d = DATA[self]
		if d.world.side ~= "server" then
			error("FireClient can only be called on the server", 2)
		end
		if typeof(player) ~= "Instance" or not DATA[player].class.is.Player then
			error("FireClient takes a Player first", 2)
		end
		local world = worlds[DATA[player].values.Name]
		if world then
			send(self, server, world, reliable, table.pack(...), function(...)
				deliver(twin(self, world), "OnClientEvent", reliable, ...)
			end)
		end
	end
	function M.FireAllClients(self, ...)
		for _, player in server.players do
			M.FireClient(self, player, ...)
		end
	end
	return M
end
METHODS.RemoteEvent = remote(true)
METHODS.UnreliableRemoteEvent = remote(false)

-- ---------------------------------------------------------------- the services that do something

METHODS.RunService = {
	IsServer = function(self)
		return DATA[self].world.side == "server"
	end,
	IsClient = function(self)
		return DATA[self].world.side == "client"
	end,
	IsStudio = function()
		return OPTIONS.game ~= true
	end,
	BindToRenderStep = function(self, name, priority, f)
		local world = DATA[self].world
		if world.side ~= "client" then
			error("RunService:BindToRenderStep can only be called from a LocalScript", 2)
		end
		if type(name) ~= "string" or type(priority) ~= "number" or type(f) ~= "function" then
			error("BindToRenderStep(name, priority as a number, function)", 2)
		end
		table.insert(world.bound, { name = name, priority = priority, f = f })
		table.sort(world.bound, function(a, b)
			return a.priority < b.priority
		end)
	end,
	UnbindFromRenderStep = function(self, name)
		local bound = DATA[self].world.bound
		for i = #bound, 1, -1 do
			if bound[i].name == name then
				table.remove(bound, i)
			end
		end
	end,
}
--- How it runs: report.luau reads these.
METHODS.Stats = {
	GetTotalMemoryUsageMb = function()
		return 512
	end,
}
METHODS.LogService = {
	GetLogHistory = function(self)
		local list, side = {}, `{DATA[self].world.side}: `
		for _, text in Mock.warnings do
			if string.sub(text, 1, #side) == side then
				table.insert(list, { message = string.sub(text, #side + 1), messageType = Enum.MessageType.MessageWarning, timestamp = 0 })
			end
		end
		for _, text in Mock.errors do
			table.insert(list, { message = text, messageType = Enum.MessageType.MessageError, timestamp = 0 })
		end
		return list
	end,
}

METHODS.Players = {
	GetPlayers = function(self)
		local list = {}
		for _, k in DATA[self].kids do
			if DATA[k].class.is.Player then
				table.insert(list, k)
			end
		end
		return list
	end,
	GetPlayerByUserId = function(self, id)
		check("GetPlayerByUserId", "userId", "int64", id)
		for _, k in DATA[self].kids do
			if DATA[k].class.is.Player and DATA[k].values.UserId == id then
				return k
			end
		end
		return nil
	end,
}
METHODS.UserInputService = {
	GetMouseDelta = function(self)
		local world = DATA[self].world
		return if world.uis.MouseBehavior == Enum.MouseBehavior.Default then Vector2.zero else v2(world.moved[1], world.moved[2])
	end,
	GetMouseLocation = function(self)
		local world = DATA[self].world
		return v2(world.pointer[1], world.pointer[2])
	end,
	GetFocusedTextBox = function(self)
		return DATA[self].world.typing
	end,
	IsKeyDown = function(self, key)
		check("IsKeyDown", "keyCode", "KeyCode", key)
		return DATA[self].world.down[key.Name] == true
	end,
	IsMouseButtonPressed = function(self, button)
		check("IsMouseButtonPressed", "mouseButton", "UserInputType", button)
		return DATA[self].world.down[button.Name] == true
	end,
}
METHODS.GuiService = {
	GetGuiInset = function(self)
		return v2(0, DATA[self].world.inset), Vector2.zero
	end,
}
METHODS.StarterGui = {
	SetCoreGuiEnabled = function(self, kind, on)
		check("SetCoreGuiEnabled", "coreGuiType", "CoreGuiType", kind)
		check("SetCoreGuiEnabled", "enabled", "boolean", on)
		DATA[self].world.core[kind.Name] = on
	end,
}
METHODS.AssetService = {
	-- There is nothing uploaded here: whoever calls this gets the error that a wrong number would give.
	LoadAssetAsync = function(_, id)
		error(`asset {id} is not here`, 2)
	end,
}

-- ---------------------------------------------------------------- server and clients

--- The tree of the place as instances of one world. pick(root) says which of the containers this world gets to see.
local function plant(world, t, parent)
	local self
	if classOf(t.class).service then
		self = METHODS.ServiceProvider.GetService(world.game, t.class)
	else
		self = make(t.class, world, t.name)
	end
	local d = DATA[self]
	d.values.Name = t.name
	for k, v in t.props do
		-- Values from the file, not yet of the engine's types.
		local kind = classOf(t.class).props[k][1]
		if REFERENCE.enums[kind] then
			for _, item in Enum[kind] do
				if type(item) == "table" and (item.Value == v or item.Name == v) then
					d.values[k] = item
				end
			end
		elseif kind == "Color3" then
			d.values[k] = Color3.new(v[1], v[2], v[3])
		elseif kind == "ContentId" then
			d.values[`{k}Content`] = Mock.Content.fromUri(v)
		elseif kind == "Content" then
			d.values[k] = Mock.Content.fromUri(v)
		else
			d.values[k] = v
		end
	end
	if t.run then
		d.run = t.run
	end
	if not d.parent then
		setParent(self, d, parent)
	end
	for _, k in t.kids do
		plant(world, k, self)
	end
	return self
end

local function newWorld(side, name)
	local world = { side = side, name = name, bound = {}, down = {}, moved = { 0, 0 }, pointer = { 0, 0 }, core = {}, loaded = false, players = {}, inputs = {}, touches = {}, touched = {} }
	world.size = v2(1280, 720)
	world.inset = 58
	world.notch = 0
	world.game = make("DataModel", world, "game")
	worlds[name] = world
	for _, t in TREE do
		-- Scripts of the server and what lies in its containers stay with the server.
		if side == "server" or t.class ~= "ServerScriptService" then
			plant(world, t, world.game)
		end
	end
	world.workspace = METHODS.ServiceProvider.GetService(world.game, "Workspace")
	world.runService = METHODS.ServiceProvider.GetService(world.game, "RunService")
	world.playersService = METHODS.ServiceProvider.GetService(world.game, "Players")

	local loaded = {} -- ModuleScript -> what it returned
	local environment = {}
	local function start(scriptObject, ...)
		return DATA[scriptObject].run(environment, scriptObject, ...)
	end
	local function require(module)
		if typeof(module) ~= "Instance" or not DATA[module].class.is.ModuleScript then
			error(`require takes a ModuleScript, not {typeof(module)}`, 2)
		end
		if loaded[module] == nil then
			loaded[module] = "busy"
			local answer = table.pack(start(module))
			if answer.n ~= 1 or answer[1] == nil then
				error(`{DATA[module].values.Name}: a module must return exactly one value`, 2)
			end
			loaded[module] = answer
		elseif loaded[module] == "busy" then
			error(`{DATA[module].values.Name} requires itself, by a detour`, 2)
		end
		return loaded[module][1]
	end
	local Instance = {
		new = function(class, parent)
			local c = classOf(class)
			if not c.make then
				error(`Unable to create an Instance of type "{class}"`, 2)
			end
			local o = make(class, world)
			local key = `{side} Instance.new {class}`
			Mock.calls[key] = (Mock.calls[key] or 0) + 1
			if parent then
				(o :: any).Parent = parent
			end
			return o
		end,
	}
	environment.game = world.game
	environment.workspace = world.workspace
	environment.require = require
	environment.Instance = Instance
	environment.Enum = Enum
	environment.CFrame = CFrame
	environment.Vector3 = Vector3
	environment.Vector2 = Vector2
	environment.Color3 = Color3
	environment.UDim = UDim
	environment.UDim2 = UDim2
	environment.Content = Mock.Content
	environment.NumberRange = Mock.NumberRange
	environment.typeof = typeof
	environment.task = task
	environment.os = { clock = function()
		return Mock.time + (world.clock or 0)
	end }
	environment.DateTime = Mock.DateTime
	environment.print = function(...)
		local words = {}
		for i = 1, select("#", ...) do
			words[i] = tostring((select(i, ...)))
		end
		table.insert(Mock.printed, `{side}: {table.concat(words, " ")}`)
	end
	environment.warn = function(...)
		local words = {}
		for i = 1, select("#", ...) do
			words[i] = tostring((select(i, ...)))
		end
		table.insert(Mock.warnings, `{side}: {table.concat(words, " ")}`)
	end
	world.require = require
	--- Runs every script of one class below o.
	function world.launch(o, class)
		for _, k in METHODS.Instance.GetDescendants(o) do
			if DATA[k].class.name == class then
				run(function()
					start(k)
				end)
			end
		end
	end
	return world
end

server = newWorld("server", "server")
server.loaded = true
Mock.server = server
server.launch(METHODS.ServiceProvider.GetService(server.game, "ServerScriptService"), "Script")

local lastUser = 0

local function newPlayer(world, name, id, display)
	local player = make("Player", world, name)
	local d = DATA[player]
	d.values.UserId = id
	d.values.DisplayName = display
	setParent(player, d, world.playersService)
	return player
end

--- Somebody joins and clicks the title away as soon as it is there. o = { name, id, display, size = { w, h }, notch, touch, fps, title = true to
--- leave the title }.
function Mock.join(o)
	o = o or {}
	lastUser += 1
	local name = o.name or `Player{lastUser}`
	local id = o.id or -lastUser -- as in Studio's test with several players
	local world = newWorld("client", name)
	world.clock = 100 * lastUser -- every machine has a clock of its own
	if o.size then
		world.size = v2(o.size[1], o.size[2])
	end
	world.notch = o.notch or 0
	world.eager = not o.title
	world.fps = o.fps or 60
	world.due = Mock.time + (o.phase or 0.004)
	world.last = Mock.time
	world.pointer = { world.size.X / 2, world.size.Y / 2 }
	local uis = METHODS.ServiceProvider.GetService(world.game, "UserInputService")
	world.uis = uis
	local u = DATA[uis].values
	u.TouchEnabled = o.touch == true
	u.MouseEnabled = o.touch ~= true
	u.KeyboardEnabled = o.touch ~= true
	local camera = make("Camera", world, "Camera")
	setParent(camera, DATA[camera], world.workspace)
	-- The picture fills the screen, but this only counts what lies between the notch and the same on the other side.
	DATA[camera].values.ViewportSize = v2(world.size.X - 2 * world.notch, world.size.Y)
	DATA[world.workspace].values.CurrentCamera = camera
	world.camera = camera
	local me = newPlayer(world, name, id, o.display or name)
	DATA[world.playersService].values.LocalPlayer = me
	world.me = me
	world.others = { [name] = { player = me } }
	local gui = make("PlayerGui", world, "PlayerGui")
	setParent(gui, DATA[gui], me)
	world.gui = gui
	-- The container is copied once. PlayerScripts is no class of ours to make: a folder will do.
	local scripts = make("Folder", world, "PlayerScripts")
	setParent(scripts, DATA[scripts], me)
	local starter = METHODS.Instance.FindFirstChildOfClass(METHODS.ServiceProvider.GetService(world.game, "StarterPlayer"), "StarterPlayerScripts")
	for _, k in table.clone(DATA[starter].kids) do
		setParent(k, DATA[k], scripts)
	end
	world.scripts = scripts
	local there = newPlayer(server, name, id, o.display or name)
	server.players[name] = there
	fire(signalOf(DATA[server.playersService], "PlayerAdded"), there)
	world.launch(scripts, "LocalScript")
	-- The script waits for this: everything of the place is there from here on.
	world.loaded = true
	fire(signalOf(DATA[world.game], "Loaded"))
	return world
end

function Mock.leave(world)
	local there = server.players[world.name]
	server.players[world.name] = nil
	worlds[world.name] = nil
	fire(signalOf(DATA[server.playersService], "PlayerRemoving"), there)
	METHODS.Instance.Destroy(there)
end

-- ---------------------------------------------------------------- what a player does

local function inputObject(world, kind, key, x, y, z, dx, dy, state)
	local o = make("InputObject", world, "InputObject")
	Mock.made -= 1
	local v = DATA[o].values
	v.UserInputType = Enum.UserInputType[kind]
	v.KeyCode = Enum.KeyCode[key or "None"]
	v.Position = v3(x, y, z or 0)
	v.Delta = v3(dx or 0, dy or 0, 0)
	v.UserInputState = Enum.UserInputState[state]
	return o
end

--- The button that lies on top at a place of the screen, in the coordinates of InputObject.Position.
local function buttonAt(world, x, y)
	local best
	for _, o in METHODS.Instance.GetDescendants(world.gui) do
		if DATA[o].class.is.GuiButton and o.Visible then
			local up = DATA[o].parent
			local seen = true
			while up and up ~= world.gui do
				if DATA[up].class.is.GuiObject and not (up :: any).Visible or DATA[up].class.is.ScreenGui and not (up :: any).Enabled then
					seen = false
				end
				local list = if DATA[up].class.is.ScrollingFrame then rectOf(up) else nil
				if list and (y < list[2] or y > list[2] + list[4]) then
					seen = false -- it has been scrolled out of its list
				end
				up = DATA[up].parent
			end
			local r = rectOf(o)
			if seen and r and x >= r[1] and y >= r[2] and x <= r[1] + r[3] and y <= r[2] + r[4] then
				best = o
			end
		end
	end
	return best
end

--- The mouse moves by so many pixels.
function Mock.mouse(world, dx, dy)
	table.insert(world.inputs, function()
		local locked = world.uis.MouseBehavior ~= Enum.MouseBehavior.Default
		if not locked then
			world.pointer[1] = math.clamp(world.pointer[1] + dx, 0, world.size.X)
			world.pointer[2] = math.clamp(world.pointer[2] + dy, 0, world.size.Y)
		end
		world.moved[1] += dx
		world.moved[2] += dy
		local o = inputObject(world, "MouseMovement", nil, world.pointer[1], world.pointer[2] - world.inset, 0, dx, dy, "Change")
		fire(signalOf(DATA[world.uis], "InputChanged"), o, false)
	end)
end

--- A button of the mouse (MouseButton1 ...) or a key (W, Space ...) goes down or up.
function Mock.press(world, name, down)
	table.insert(world.inputs, function()
		local mouse = string.sub(name, 1, 11) == "MouseButton"
		world.down[name] = down
		local x, y = world.pointer[1], world.pointer[2] - world.inset
		local on = mouse and buttonAt(world, x, y)
		local taken = on ~= nil and on ~= false
		local o = inputObject(world, if mouse then name else "Keyboard", if mouse then nil else name, x, y, 0, 0, 0, if down then "Begin" else "End")
		-- A button is pressed by whoever goes down and up on it, not by whoever only lets go there.
		if mouse and down then
			world.pressed = on
		elseif taken and world.pressed == on then
			fire(signalOf(DATA[on], "Activated"), o, 1)
			fire(signalOf(DATA[on], "MouseButton1Click"))
		end
		fire(signalOf(DATA[world.uis], if down then "InputBegan" else "InputEnded"), o, taken)
	end)
end

function Mock.wheel(world, z)
	table.insert(world.inputs, function()
		fire(signalOf(DATA[world.uis], "InputChanged"), inputObject(world, "MouseWheel", nil, world.pointer[1], world.pointer[2] - world.inset, z, 0, 0, "Change"), false)
	end)
end

--- A finger: state "Begin", "Change" or "End", at x, y of the whole screen. The engine keeps one object for each finger.
function Mock.touch(world, finger, state, x, y)
	table.insert(world.inputs, function()
		local o = world.touches[finger]
		local px, py = x - world.notch, y - world.inset
		if state == "Begin" then
			o = inputObject(world, "Touch", nil, px, py, 0, 0, 0, "Begin")
			world.touches[finger] = o
		end
		local v = DATA[o].values
		v.Position = v3(px, py, 0)
		v.UserInputState = Enum.UserInputState[state]
		local on = buttonAt(world, px, py)
		local name = if state == "Begin" then "TouchStarted" elseif state == "Change" then "TouchMoved" else "TouchEnded"
		if state == "Begin" then
			world.touched[finger] = on
		elseif on and state == "End" and world.touched[finger] == on then
			fire(signalOf(DATA[on], "Activated"), o, 1)
		end
		fire(signalOf(DATA[world.uis], if state == "Begin" then "InputBegan" elseif state == "Change" then "InputChanged" else "InputEnded"), o, on ~= nil)
		fire(signalOf(DATA[world.uis], name), o, on ~= nil)
	end)
end

--- The menu of Roblox (Escape) opens or closes.
function Mock.menu(world, open)
	local service = METHODS.ServiceProvider.GetService(world.game, "GuiService")
	DATA[service].values.MenuIsOpen = open
	fire(signalOf(DATA[service], if open then "MenuOpened" else "MenuClosed"))
end

-- ---------------------------------------------------------------- time

local function post(to)
	table.sort(network, function(a, b)
		if a.at ~= b.at then
			return a.at < b.at
		end
		return a.order < b.order
	end)
	local i = 1
	while network[i] and network[i].at <= Mock.time + 1e-9 do
		if network[i].to == to then
			table.remove(network, i).run()
		else
			i += 1
		end
	end
end

--- Events that were kept because nobody listened yet.
local function kept(world)
	for _, o in METHODS.Instance.GetDescendants(world.game) do
		local d = DATA[o]
		if d.kept then
			local signal = signalOf(d, if world.side == "server" then "OnServerEvent" else "OnClientEvent")
			if #signal.list > 0 then
				local waiting = d.kept
				d.kept = nil
				for _, args in waiting do
					fire(signal, table.unpack(args, 1, args.n))
				end
			end
		end
	end
end

local function copy(o, world, parent)
	local from = DATA[o]
	local new = make(from.class.name, world, from.values.Name)
	Mock.made -= 1
	for k, v in from.values do
		if typeof(v) ~= "Instance" then
			DATA[new].values[k] = v
		end
	end
	setParent(new, DATA[new], parent)
	for _, k in from.kids do
		local kid = copy(k, world, new)
		if from.values.PrimaryPart == k then
			DATA[new].values.PrimaryPart = kid
		end
	end
	return new
end

--- Players and their characters reach everybody's machine. Nothing else that the server makes while it runs is copied: this place makes nothing else.
local function mirror(world)
	for name, there in server.players do
		local here = world.others[name]
		if here == nil then
			here = { player = newPlayer(world, name, there.UserId, there.DisplayName) }
			world.others[name] = here
		end
		local model = DATA[there].values.Character
		if model and DATA[model].parent == nil then
			model = nil
		end
		if here.from ~= model then
			if here.model then
				METHODS.Instance.Destroy(here.model)
			end
			here.from, here.model = model, if model then copy(model, world, world.workspace) else nil
			DATA[here.player].values.Character = here.model
		end
	end
	for name, here in world.others do
		if server.players[name] == nil then
			if here.model then
				METHODS.Instance.Destroy(here.model)
			end
			METHODS.Instance.Destroy(here.player)
			world.others[name] = nil
		end
	end
end

local function frame(world)
	local dt = Mock.time - world.last
	world.last = Mock.time
	world.moved[1], world.moved[2] = 0, 0
	local inputs = world.inputs
	world.inputs = {}
	for _, f in inputs do
		f()
	end
	mirror(world)
	kept(world)
	post(world)
	for _, b in table.clone(world.bound) do
		run(b.f, dt)
	end
	local d = DATA[world.runService]
	fire(signalOf(d, "PreRender"), dt)
	fire(signalOf(d, "Heartbeat"), dt)
	world.frames = (world.frames or 0) + 1
	if world.eager then
		local on = buttonAt(world, world.size.X / 2 - world.notch, world.size.Y / 2 - world.inset)
		if on and DATA[on].values.Name == "Cover" then
			world.eager = false
			fire(signalOf(DATA[on], "Activated"), nil, 1)
		end
	end
end

server.due = 0
server.last = 0
server.fps = 60

--- Lets so many seconds pass. each(time) is called before every step of the server.
function Mock.pass(seconds, each)
	local stop = Mock.time + seconds
	while true do
		local world = server
		for _, w in worlds do
			if w.due < world.due then
				world = w
			end
		end
		if world.due > stop then
			Mock.time = stop
			return
		end
		Mock.time = math.max(Mock.time, world.due)
		if Mock.time >= Mock.travelled + 0.1 then
			Mock.travelled = Mock.time
			Mock.travel()
		end
		-- A late frame now and then, as on a real machine.
		local late = if OPTIONS.hiccup and Mock.random() < OPTIONS.hiccup then 0.05 else 0
		world.due += 1 / world.fps + late
		wake()
		if world == server then
			if each then
				each(Mock.time)
			end
			kept(server)
			post(server)
			local dt = Mock.time - server.last
			server.last = Mock.time
			fire(signalOf(DATA[server.runService], "Heartbeat"), dt)
			server.frames = (server.frames or 0) + 1
		else
			frame(world)
		end
	end
end

-- ---------------------------------------------------------------- looking at it

local function hex(c)
	return string.format("#%02x%02x%02x", math.round(c.R * 255), math.round(c.G * 255), math.round(c.B * 255))
end

--- Every part under Workspace as plain tables: { name, shape, size, at (12 numbers, rows), color, material, transparency, light, words }.
function Mock.parts(world)
	local list = {}
	for _, o in METHODS.Instance.GetDescendants(world.workspace) do
		local d = DATA[o]
		if d.class.is.BasePart then
			local part = o :: any
			local shape = if d.class.name == "Part" then part.Shape.Name else d.class.name
			local mesh = METHODS.Instance.FindFirstChildOfClass(o, "SpecialMesh") :: any
			local scale = Vector3.one
			if mesh then
				shape = mesh.MeshType.Name
				scale = if DATA[mesh].values.Scale then mesh.Scale else Vector3.one
			end
			local size = part.Size
			local entry = {
				name = METHODS.Instance.GetFullName(o),
				shape = shape,
				size = { size.X * scale.X, size.Y * scale.Y, size.Z * scale.Z },
				at = { table.unpack(part.CFrame, 1, 12) },
				color = hex(part.Color),
				material = part.Material.Name,
				transparency = part.Transparency,
				reflectance = part.Reflectance,
				shadow = part.CastShadow,
				lights = {},
				signs = {},
			}
			for _, k in d.kids do
				local kd = DATA[k]
				if kd.class.name == "PointLight" then
					local l = k :: any
					table.insert(entry.lights, { color = hex(l.Color), range = l.Range, brightness = l.Brightness })
				elseif kd.class.name == "SurfaceGui" then
					table.insert(entry.signs, { face = (k :: any).Face.Name, screen = Mock.screenOf(k), size = { (k :: any).AbsoluteSize.X, (k :: any).AbsoluteSize.Y }, glow = (k :: any).LightInfluence })
				end
			end
			table.insert(list, entry)
		end
	end
	return list
end

--- Everything visible on a screen, in the order in which it is drawn.
function Mock.screenOf(gui)
	local list = {}
	local function add(o, z, clip)
		local d = DATA[o]
		if d.class.is.GuiObject then
			local g = o :: any
			if not g.Visible then
				return
			end
			local r = rectOf(o)
			local entry = { rect = r, z = z, within = clip, name = g.Name, color = hex(g.BackgroundColor3), clear = g.BackgroundTransparency, turn = g.Rotation, clip = g.ClipsDescendants, class = d.class.name }
			local corner = METHODS.Instance.FindFirstChildOfClass(o, "UICorner") :: any
			if corner then
				entry.round = corner.CornerRadius.Scale * math.min(r[3], r[4]) + corner.CornerRadius.Offset
			end
			local stroke = METHODS.Instance.FindFirstChildOfClass(o, "UIStroke") :: any
			if stroke and stroke.Enabled then
				entry.stroke = { color = hex(stroke.Color), width = stroke.Thickness, clear = stroke.Transparency, text = d.class.is.TextLabel == true }
			end
			if d.class.props.Text then
				entry.text = g.Text
				entry.ink = hex(g.TextColor3)
				entry.faint = g.TextTransparency
				entry.high = g.TextSize
				entry.font = g.Font.Name
				entry.across = g.TextXAlignment.Name
				entry.down = g.TextYAlignment.Name
				entry.wrap = g.TextWrapped
				entry.bounds = { g.TextBounds.X, g.TextBounds.Y }
				entry.scaled = g.TextScaled
				entry.edge = if g.TextStrokeTransparency < 1 then hex(g.TextStrokeColor3) else nil
				entry.edgeClear = g.TextStrokeTransparency
			end
			if d.class.props.ImageRectOffset then
				entry.image = { g.ImageRectOffset.X, g.ImageRectOffset.Y, g.ImageRectSize.X, hex(g.ImageColor3) }
			end
			table.insert(list, entry)
			clip = if g.ClipsDescendants or d.class.is.ScrollingFrame then r else clip
		end
		local kids = table.clone(d.kids)
		table.sort(kids, function(a, b)
			local x, y = DATA[a].values.ZIndex or 1, DATA[b].values.ZIndex or 1
			if x ~= y then
				return x < y
			end
			return table.find(d.kids, a) < table.find(d.kids, b)
		end)
		for _, k in kids do
			if DATA[k].class.is.GuiObject then
				add(k, z + 1, clip)
			end
		end
	end
	if DATA[gui].class.is.LayerCollector and not (gui :: any).Enabled then
		return list
	end
	add(gui, 0)
	return list
end

function Mock.screens(world)
	local guis = {}
	for _, k in DATA[world.gui].kids do
		if DATA[k].class.is.ScreenGui then
			table.insert(guis, k)
		end
	end
	table.sort(guis, function(a, b)
		return (a :: any).DisplayOrder < (b :: any).DisplayOrder
	end)
	local list = {}
	for _, g in guis do
		for _, e in Mock.screenOf(g) do
			table.insert(list, e)
		end
	end
	return list
end

function Mock.look(world)
	local camera = world.camera :: any
	local light = METHODS.ServiceProvider.GetService(world.game, "Lighting") :: any
	return {
		at = { table.unpack(camera.CFrame, 1, 12) },
		fov = camera.FieldOfView,
		type = camera.CameraType.Name,
		size = { world.size.X, world.size.Y },
		inset = world.inset,
		notch = world.notch,
		mouse = (world.uis :: any).MouseBehavior.Name,
		icon = (world.uis :: any).MouseIconEnabled,
		light = { clock = light.ClockTime, ambient = hex(light.Ambient), outdoor = hex(light.OutdoorAmbient), brightness = light.Brightness },
	}
end

function Mock.count(world, class)
	local n = 0
	for _, o in METHODS.Instance.GetDescendants(world.workspace) do
		if DATA[o].class.is[class] then
			n += 1
		end
	end
	return n
end

--- Anything made of plain tables as JSON, for whoever drives this from outside.
function Mock.json(v)
	local t = type(v)
	if t == "nil" then
		return "null"
	elseif t == "number" then
		return if v ~= v or math.abs(v) == math.huge then "null" elseif v == math.floor(v) then string.format("%d", v) else string.format("%.6g", v)
	elseif t == "string" and not string.find(v, "[%c\\\"]") then
		return '"' .. v .. '"'
	elseif t == "string" then
		return `"{string.gsub(string.gsub(v, "[\\\"]", "\\%0"), "%c", function(c)
			return string.format("\\u%04x", string.byte(c))
		end)}"`
	elseif t ~= "table" then
		return tostring(v)
	end
	local parts = {}
	if #v > 0 or next(v) == nil then
		for _, x in ipairs(v) do
			table.insert(parts, Mock.json(x))
		end
		return `[{table.concat(parts, ",")}]`
	end
	for k, x in v do
		table.insert(parts, `{Mock.json(tostring(k))}:{Mock.json(x)}`)
	end
	return `\{{table.concat(parts, ",")}}`
end

Mock.find = function(world, path)
	local at = world.game
	for name in string.gmatch(path, "[^.]+") do
		at = METHODS.Instance.FindFirstChild(at, name)
	end
	return at
end
Mock.typeof = typeof

return Mock
