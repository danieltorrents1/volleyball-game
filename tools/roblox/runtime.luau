--!nocheck
--!native
--!optimize 2
-- The few things that JavaScript has and Luau does not, for the modules made by translate.mjs.
-- Arrays start at 0 here: t[0] is the first element. Use JS.len and JS.each with them, not # and ipairs.
local JS = {}

local floor, sqrt, abs = math.floor, math.sqrt, math.abs

-- ---------------------------------------------------------------- yes or no

function JS.yes(x)
	return x ~= nil and x ~= false and x ~= 0 and x ~= "" and x == x
end

function JS.typeof(x)
	local t = type(x)
	return if t == "table" then "object" elseif t == "nil" then "undefined" else t
end

--- A field, or what the getter of that name says.
function JS.get(o, name)
	local v = o[name]
	if v ~= nil then
		return v
	end
	local getter = o["get_" .. name]
	return if getter then getter(o) else nil
end

--- A method of the object's own, or the one that every array has.
function JS.call(o, name, ...)
	if type(o) == "table" then
		local own = o[name]
		if own then
			return own(o, ...)
		end
	end
	return JS[name](o, ...)
end

-- ---------------------------------------------------------------- numbers

function JS.round(x)
	local f = floor(x)
	return if x - f >= 0.5 then f + 1 else f
end

function JS.trunc(x)
	return if x < 0 then -floor(-x) else floor(x)
end

function JS.sar(x, n)
	return x // 2 ^ n
end

function JS.hypot(x, y, z, w)
	return sqrt(x * x + y * y + (if z then z * z else 0) + (if w then w * w else 0))
end

function JS.isInteger(x)
	return type(x) == "number" and x == floor(x) and abs(x) < math.huge
end

function JS.max(t)
	local m = -math.huge
	for i = 0, JS.len(t) - 1 do
		m = math.max(m, t[i])
	end
	return m
end

function JS.min(t)
	local m = math.huge
	for i = 0, JS.len(t) - 1 do
		m = math.min(m, t[i])
	end
	return m
end

-- ---------------------------------------------------------------- arrays

function JS.len(t)
	if type(t) == "string" then
		return #t
	end
	return if t[0] == nil then 0 else #t + 1
end
local len = JS.len

local function nextOne(t, i)
	i += 1
	local v = t[i]
	if v ~= nil then
		return i, v
	end
	return nil
end

--- for _, x in JS.each(array, Map or Set) do
function JS.each(t)
	if t.order then
		return t:each()
	end
	return nextOne, t, -1
end
local each = JS.each

function JS.zeros(n)
	if type(n) == "table" then
		return JS.slice(n)
	end
	local t = table.create(n, 0)
	t[0] = 0
	t[n] = nil
	return t
end

function JS.list(...)
	local t = {}
	for i = 1, select("#", ...) do
		t[i - 1] = (select(i, ...))
	end
	return t
end

function JS.spread(t)
	if t.order then
		t = JS.from(t)
	end
	local n = len(t)
	if n == 0 then
		return
	end
	return table.unpack(t, 0, n - 1)
end

function JS.build(n, f)
	local t = {}
	for i = 0, n - 1 do
		t[i] = f(nil, i)
	end
	return t
end

function JS.from(list, f)
	local t = {}
	local i = 0
	for _, x in each(list) do
		if f then
			t[i] = f(x, i)
		else
			t[i] = x
		end
		i += 1
	end
	return t
end

function JS.join_(...)
	local t = {}
	local n = 0
	for i = 1, select("#", ...) do
		for _, x in each((select(i, ...))) do
			t[n] = x
			n += 1
		end
	end
	return t
end

function JS.cut(t, n)
	for i = len(t) - 1, n, -1 do
		t[i] = nil
	end
end

function JS.push(t, ...)
	local n = len(t)
	for i = 1, select("#", ...) do
		t[n] = (select(i, ...))
		n += 1
	end
	return n
end

function JS.pop(t)
	local n = len(t)
	if n == 0 then
		return nil
	end
	local x = t[n - 1]
	t[n - 1] = nil
	return x
end

function JS.shift(t)
	return JS.splice(t, 0, 1)[0]
end

function JS.map(t, f)
	local r = {}
	for i = 0, len(t) - 1 do
		r[i] = f(t[i], i, t)
	end
	return r
end

function JS.flatMap(t, f)
	local r = {}
	local n = 0
	for i = 0, len(t) - 1 do
		local part = f(t[i], i, t)
		if type(part) == "table" and (part[0] ~= nil or next(part) == nil) then
			for _, x in each(part) do
				r[n] = x
				n += 1
			end
		else
			r[n] = part
			n += 1
		end
	end
	return r
end

function JS.filter(t, f)
	local r = {}
	local n = 0
	for i = 0, len(t) - 1 do
		local x = t[i]
		if JS.yes(f(x, i, t)) then
			r[n] = x
			n += 1
		end
	end
	return r
end

function JS.forEach(t, f)
	if t.order then
		for _, x in each(t) do
			if t.isMap then
				f(x[1], x[0])
			else
				f(x)
			end
		end
		return
	end
	for i = 0, len(t) - 1 do
		f(t[i], i, t)
	end
end

function JS.find(t, f)
	for i = 0, len(t) - 1 do
		if JS.yes(f(t[i], i)) then
			return t[i]
		end
	end
	return nil
end

function JS.findIndex(t, f)
	for i = 0, len(t) - 1 do
		if JS.yes(f(t[i], i)) then
			return i
		end
	end
	return -1
end

function JS.findLast(t, f)
	for i = len(t) - 1, 0, -1 do
		if JS.yes(f(t[i], i)) then
			return t[i]
		end
	end
	return nil
end

function JS.findLastIndex(t, f)
	for i = len(t) - 1, 0, -1 do
		if JS.yes(f(t[i], i)) then
			return i
		end
	end
	return -1
end

function JS.some(t, f)
	for i = 0, len(t) - 1 do
		if JS.yes(f(t[i], i)) then
			return true
		end
	end
	return false
end

function JS.every(t, f)
	for i = 0, len(t) - 1 do
		if not JS.yes(f(t[i], i)) then
			return false
		end
	end
	return true
end

function JS.indexOf(t, x)
	if type(t) == "string" then
		local at = string.find(t, x, 1, true)
		return if at then at - 1 else -1
	end
	for i = 0, len(t) - 1 do
		if t[i] == x then
			return i
		end
	end
	return -1
end

function JS.includes(t, x)
	return JS.indexOf(t, x) >= 0
end

function JS.reduce(t, f, value)
	local from = 0
	if value == nil then
		value = t[0]
		from = 1
	end
	for i = from, len(t) - 1 do
		value = f(value, t[i], i, t)
	end
	return value
end

function JS.join(t, between)
	local parts = {}
	for i = 0, len(t) - 1 do
		parts[i + 1] = tostring(t[i])
	end
	return table.concat(parts, between or ",")
end

--- What typed arrays call set: the numbers of one list into another, from place `at` on.
function JS.put(t, list, at)
	at = at or 0
	for i = 0, len(list) - 1 do
		t[at + i] = list[i]
	end
end

function JS.fill(t, x, from, to)
	for i = from or 0, (to or len(t)) - 1 do
		t[i] = x
	end
	return t
end

function JS.at(t, i)
	return if i < 0 then t[len(t) + i] else t[i]
end

function JS.keys(t)
	if t.order then
		return t:keys()
	end
	local r = {}
	for i = 0, len(t) - 1 do
		r[i] = i
	end
	return r
end

function JS.slice(t, from, to)
	if type(t) == "buffer" then -- a packet: a copy of all of it is the only thing anybody wants
		local copy = buffer.create(buffer.len(t))
		buffer.copy(copy, 0, t)
		return copy
	end
	local n = len(t)
	from = from or 0
	to = to or n
	if from < 0 then
		from = math.max(0, n + from)
	end
	if to < 0 then
		to = n + to
	end
	to = math.min(to, n)
	if type(t) == "string" then
		return string.sub(t, from + 1, to)
	end
	local r = {}
	for i = from, to - 1 do
		r[i - from] = t[i]
	end
	return r
end

function JS.concat(t, other)
	return JS.join_(t, other)
end

function JS.splice(t, from, count, ...)
	local n = len(t)
	if from < 0 then
		from = math.max(0, n + from)
	end
	from = math.min(from, n)
	count = math.clamp(count or n - from, 0, n - from)
	local out = {}
	for i = 0, count - 1 do
		out[i] = t[from + i]
	end
	local new = select("#", ...)
	local tail = {}
	for i = from + count, n - 1 do
		tail[i - from - count] = t[i]
	end
	for i = n - 1, from, -1 do
		t[i] = nil
	end
	for i = 1, new do
		t[from + i - 1] = (select(i, ...))
	end
	for i = 0, n - from - count - 1 do
		t[from + new + i] = tail[i]
	end
	return out
end

--- Equal ones stay in the order in which they were: table.sort would not promise that.
function JS.sort(t, compare)
	compare = compare or function(a, b)
		return if a < b then -1 elseif a > b then 1 else 0
	end
	for i = 1, len(t) - 1 do
		local x = t[i]
		local k = i - 1
		while k >= 0 and compare(t[k], x) > 0 do
			t[k + 1] = t[k]
			k -= 1
		end
		t[k + 1] = x
	end
	return t
end

function JS.reverse(t)
	local n = len(t)
	for i = 0, n // 2 - 1 do
		t[i], t[n - 1 - i] = t[n - 1 - i], t[i]
	end
	return t
end

-- ---------------------------------------------------------------- text

function JS.startsWith(s, start)
	return string.sub(s, 1, #start) == start
end

function JS.endsWith(s, finish)
	return finish == "" or string.sub(s, -#finish) == finish
end

function JS.toLowerCase(s)
	return string.lower(s)
end

function JS.toUpperCase(s)
	return string.upper(s)
end

function JS.trim(s)
	return (string.gsub(s, "^%s*(.-)%s*$", "%1"))
end

--- Between plain signs only, never a pattern.
function JS.split(s, between)
	if #between > #s then
		return { [0] = s } -- the Luau of our tests stumbles over that, Roblox's does not
	end
	local parts = string.split(s, between)
	local r = {}
	for i, part in ipairs(parts) do
		r[i - 1] = part
	end
	return r
end

-- ---------------------------------------------------------------- objects

function JS.keysOf(o)
	local r = {}
	for k in o do
		table.insert(r, k)
	end
	table.sort(r, function(a, b)
		if type(a) == type(b) then
			return a < b
		end
		return type(a) == "number"
	end)
	table.move(r, 1, #r, 0)
	r[#r] = nil
	return r
end

function JS.valuesOf(o)
	return JS.map(JS.keysOf(o), function(k)
		return o[k]
	end)
end

function JS.entriesOf(o)
	return JS.map(JS.keysOf(o), function(k)
		return { [0] = k, o[k] }
	end)
end

function JS.fromEntries(list)
	local o = {}
	for _, e in each(list) do
		o[e[0]] = e[1]
	end
	return o
end

function JS.assign(o, ...)
	for i = 1, select("#", ...) do
		local from = (select(i, ...))
		if from then
			for k, v in from do
				o[k] = v
			end
		end
	end
	return o
end

function JS.hasOwn(o, k)
	return rawget(o, k) ~= nil
end

function JS.same(o)
	return o
end

-- ---------------------------------------------------------------- Map and Set, in the order in which things were put in

local GONE = {}

local function compact(self)
	local order, n = {}, 0
	for i = 1, self.last do
		local k = self.order[i]
		if k ~= GONE then
			n += 1
			order[n] = k
			self.spot[k] = n
		end
	end
	self.order, self.last = order, n
end

local function remove(self, k)
	local at = self.spot[k]
	if not at then
		return false
	end
	self.order[at] = GONE
	self.spot[k] = nil
	self.size -= 1
	if self.last > 32 and self.size * 2 < self.last and not self.walking then
		compact(self)
	end
	return true
end

local Map = {}
Map.__index = Map
JS.Map = Map

function Map.new(list)
	local self = setmetatable({ order = {}, spot = {}, store = {}, last = 0, size = 0, isMap = true }, Map)
	if list then
		for _, e in each(list) do
			self:set(e[0], e[1])
		end
	end
	return self
end

function Map:get(k)
	return self.store[k]
end

function Map:has(k)
	return self.spot[k] ~= nil
end

function Map:set(k, v)
	if not self.spot[k] then
		self.last += 1
		self.order[self.last] = k
		self.spot[k] = self.last
		self.size += 1
	end
	self.store[k] = v
	return self
end

function Map:delete(k)
	self.store[k] = nil
	return remove(self, k)
end

function Map:clear()
	self.order, self.spot, self.store, self.last, self.size = {}, {}, {}, 0, 0
end

function Map:each()
	local i = 0
	return function()
		while i < self.last do
			i += 1
			local k = self.order[i]
			if k ~= GONE then
				return i, { [0] = k, self.store[k] }
			end
		end
		return nil
	end
end

function Map:keys()
	local r, n = {}, 0
	for i = 1, self.last do
		if self.order[i] ~= GONE then
			r[n] = self.order[i]
			n += 1
		end
	end
	return r
end

function Map:values()
	return JS.map(self:keys(), function(k)
		return self.store[k]
	end)
end

function Map:entries()
	return JS.from(self)
end

local Set = {}
Set.__index = Set
JS.Set = Set

function Set.new(list)
	local self = setmetatable({ order = {}, spot = {}, last = 0, size = 0 }, Set)
	if list then
		for _, x in each(list) do
			self:add(x)
		end
	end
	return self
end

function Set:has(k)
	return self.spot[k] ~= nil
end

function Set:add(k)
	if not self.spot[k] then
		self.last += 1
		self.order[self.last] = k
		self.spot[k] = self.last
		self.size += 1
	end
	return self
end

function Set:delete(k)
	return remove(self, k)
end

function Set:clear()
	self.order, self.spot, self.last, self.size = {}, {}, 0, 0
end

function Set:each()
	local i = 0
	return function()
		while i < self.last do
			i += 1
			local k = self.order[i]
			if k ~= GONE then
				return i, k
			end
		end
		return nil
	end
end

function Set:values()
	return JS.from(self)
end

return JS
