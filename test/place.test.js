// The place file for Roblox: is it written properly, and does it really play? What is right in a fight is proved elsewhere
// (tools/roblox/check.mjs); here the scripts around it run in the real Luau, server and players, on a strict stand-in for Roblox.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { HATS } from '../shared/constants.js';

let stage = null;
let REFERENCE = null;
let place = null;
let pack = null;
try {
  ({ pack } = await import('../tools/roblox/pack.mjs'));
  ({ stage, REFERENCE } = await import('../tools/roblox/place/stage.mjs'));
  place = await import('../tools/roblox/place.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';
const LIMIT = 200_000; // characters that Roblox takes in one script

const scripts = (roots) => {
  const all = [];
  const go = (t, at) => {
    if (t.props.Source !== undefined) all.push([[...at, t.name].join('/'), t.props.Source]);
    t.kids.forEach((k) => go(k, [...at, t.name]));
  };
  roots.forEach((r) => go(r, []));
  return all;
};

/** The place with a line added to the script `name`: the only way for a test to see what that script knows. packed: the real models, see tree(). */
const probed = (settings, lines, packed = null) => {
  const roots = place.tree({ ...place.DEFAULTS, ...settings }, packed);
  const go = (t) => {
    if (lines[t.name] && t.props.Source !== undefined) t.props.Source = lines[t.name](t.props.Source);
    t.kids.forEach(go);
  };
  roots.forEach(go);
  return roots;
};
const SERVER = (s) => `${s}
RunService.Heartbeat:Connect(function()
	if match == nil or match.sim == nil then return end
	local list = {}
	for _, f in JS.each(match.sim.fighters) do list[f.id] = { f.parts[2].x, f.parts[2].y, f.parts[2].z, f.parts[0].x, f.parts[0].y, f.parts[0].z } end
	MOCK.truth = MOCK.truth or {}
	table.insert(MOCK.truth, { t = match.sim.t, sim = match.sim, list = list })
	MOCK.match = match
end)`;
const CLIENT = (s) => `${s}
MOCK.clients = MOCK.clients or {}
MOCK.clients[player.Name] = { timeline = timeline, people = folk.people, held = folk.held, hands = hands, screen = screen, room = function() return room end, me = function() return meId end }`;
/** Counts in every frame who ought to be seen and is not, neither plain nor real: nobody blinks when they change from one into the other. */
const WATCH = (s) => `${CLIENT(s)}
MOCK.unseen, MOCK.frames, MOCK.changes = 0, 0, {}
RunService.Heartbeat:Connect(function()
	if timeline.view == nil then return end
	MOCK.frames += 1
	for _, f in JS.each(timeline.view.fighters) do
		local one = folk.people[f.id]
		if one then
			local plain, real = one.plain and one.plain.here, one.real and one.real.here and one.real.body.shown
			if not plain and not (real and real.root.Position.Y < 1000) and (f.me or ((f.pos[0] - camera.p[0]) ^ 2 + (f.pos[2] - camera.p[2]) ^ 2) > 1) then MOCK.unseen += 1 end
			if one.real and one.real.body.shown and one.real.body.shown.root.Position.Y > 1000 and one.real.here then MOCK.unseen += 1 end
			local what = (if one.plain then "plain" else "") .. (if one.real then "real" else "")
			local list = MOCK.changes[f.id] or {}
			MOCK.changes[f.id] = list
			if list[#list] ~= what then table.insert(list, what) end
		end
	end
end)`;

/** How far (metres) hips and head of everybody are on this player's screen from where the server had them at that very moment. */
const APART = `
	local c, worst, n = MOCK.clients[NAME], 0, 0
	local view = c.timeline.view
	local a, b
	for i = #MOCK.truth, 2, -1 do
		if MOCK.truth[i].sim == MOCK.match.sim and MOCK.truth[i - 1].t <= view.t and MOCK.truth[i].t >= view.t then a, b = MOCK.truth[i - 1], MOCK.truth[i] break end
	end
	if a == nil or view.phase ~= 2 then return { worst = 0, people = 0 } end
	local k = if b.t > a.t then (view.t - a.t) / (b.t - a.t) else 0
	for i = 0, #view.fighters do
		local f = view.fighters[i]
		local p, q = f and a.list[f.id], f and b.list[f.id]
		if p and q and f.alive then
			n += 1
			-- The hips as the timeline has worked them out. A blow then moves what is drawn (contact.js), by no more than 12 cm.
			local root
			for m = 0, #c.timeline.contact.people do
				local o = c.timeline.contact.people[m]
				if o and o.id == f.id then root = o.now.root end
			end
			for j = 0, 5 do
				local at = f.pos[if j < 3 then 6 + j else j - 3]
				local was = p[j + 1] + (q[j + 1] - p[j + 1]) * k
				if j < 3 then worst = math.max(worst, math.abs(root[j] - was)) end
				worst = math.max(worst, math.abs(at - was) - 0.12)
			end
			-- And what is really drawn: the head is where the head is. Whoever stands right in front of the lens is not drawn.
			local who = c.people[f.id]
			local function head(at, what)
				local far = math.sqrt((at.X * 0.28 - f.pos[0]) ^ 2 + (at.Y * 0.28 - f.pos[1]) ^ 2 + (at.Z * 0.28 - f.pos[2]) ^ 2)
				MOCK.far = math.max(MOCK.far or 0, far)
				MOCK.heads = MOCK.heads or {}
				MOCK.heads[what] = (MOCK.heads[what] or 0) + 1
			end
			-- Behind the camera and far away nobody is posed anew in every frame (people.luau, body.luau).
			if who.plain and who.plain.here and who.plain.posed then
				local sum, m = MOCK.Vector3.new(0, 0, 0), 0
				for _, part in who.plain.model:GetChildren() do
					if part.Name == "Head" then sum += part.Position; m += 1 end
				end
				head(sum / m, "plain")
			end
			if who.real and who.real.here and who.real.posed then
				-- The bone sits where the head joins the neck, its middle is higher up.
				for _, b in who.real.body.shown.model:GetDescendants() do
					if b.Name == "Head" then head(MOCK.bone(b) * MOCK.Vector3.new(0, 0.16 / 0.28, 0), "real") end
				end
				-- What they hold is in one of their hands.
				local arm = c.held[f.id]
				if arm and arm.group and arm.group.shown and arm.group.pieces then
					local near = 9
					for _, b in who.real.body.shown.model:GetDescendants() do
						if b.Name == "RightHand" or b.Name == "LeftHand" then
							local at = MOCK.bone(b).Position
							near = math.min(near, math.sqrt((at.X * 0.28 - f.wp[0]) ^ 2 + (at.Y * 0.28 - f.wp[1]) ^ 2 + (at.Z * 0.28 - f.wp[2]) ^ 2))
						end
					end
					MOCK.grips = MOCK.grips or {}
					table.insert(MOCK.grips, near)
				end
			end
		end
	end
	return { worst = worst, people = n }`;

/** Is `got`, read back from a file, the same as what was written? Names of an enumeration are stored as their numbers. */
const same = (want, got, at = want.name) => {
  assert.deepEqual([got.class, got.name, got.kids.length, Object.keys(got.props).sort()], [want.class, want.name, want.kids.length, Object.keys(want.props).sort()], at);
  for (const [k, v] of Object.entries(want.props)) {
    if (k !== 'Source' && typeof got.props[k] === 'number' && typeof v === 'string') assert.ok(Object.values(REFERENCE.enums).some((e) => e[v] === got.props[k]), `${at}.${k}`);
    else assert.equal(got.props[k], v, `${at}.${k}`);
  }
  want.kids.forEach((kid, i) => same(kid, got.kids[i], `${at}.${kid.name}`));
};
const sameFile = (roots) => {
  const back = place.fromXml(place.toXml(roots));
  assert.equal(back.length, roots.length);
  roots.forEach((r, i) => same(r, back[i]));
};

const sum = (writes, who) => Object.entries(writes).reduce((n, [k, v]) => n + (k.startsWith(who) ? v : 0), 0);

test('the file is written so that it comes back unchanged, and every script fits', { skip }, () => {
  const roots = place.tree(place.DEFAULTS);
  const all = scripts(roots);
  assert.ok(all.length > 45, `${all.length} scripts`);
  for (const [name, text] of all) assert.ok(text.length > 0 && text.length < LIMIT, `${name}: ${text.length} characters`);
  sameFile(roots);
  // Published pictures of the town stand ready in the file, the glow of its windows as well.
  const lit = place.tree({ ...place.DEFAULTS, town: true }, null, { scripts: [['index', 'return {}\n']], looks: [{ name: 'west shine', color: 123, glow: 456 }, { name: 'far soft', color: 789 }] });
  sameFile(lit);
  assert.match(place.toXml(lit), /<string name="Name">west shine<\/string>\s*<token name="AlphaMode">3<\/token>\s*<Content name="ColorMap"><url>rbxassetid:\/\/123<\/url><\/Content>\s*<Content name="EmissiveMaskContent"><uri>rbxassetid:\/\/456<\/uri><\/Content>/);
  // The one thing that could end a script too early in such a file.
  sameFile([{ class: 'Folder', name: 'a & b <c>', props: {}, kids: [{ class: 'Script', name: 'x', props: { Source: 'local a = t[t[1]]>2 --[[ ]]> ]]]>\n\t"é" & <b>' }, kids: [] }] }]);
});

test('as a folder for Rojo it holds the same, and nothing of anybody else is written over', { skip }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'place-'));
  try {
    const roots = place.tree(place.DEFAULTS);
    const to = path.join(dir, 'game');
    place.toFolder(roots, to);
    place.toFolder(roots, to); // once more over itself is fine
    const texts = new Set(scripts(roots).map(([, text]) => text));
    const found = readdirSync(to, { recursive: true, withFileTypes: true }).filter((f) => f.name.endsWith('.lua'));
    assert.equal(found.length, scripts(roots).length);
    for (const f of found) assert.ok(texts.has(readFileSync(path.join(f.parentPath ?? f.path, f.name), 'utf8')), f.name);
    const other = path.join(dir, 'other');
    place.toFolder(roots, other);
    writeFileSync(path.join(other, 'default.project.json'), '{"name":"somebody else"}');
    assert.throws(() => place.toFolder(roots, other));
    assert.ok(existsSync(path.join(other, 'default.project.json')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a wrong order is explained, not guessed, and what Roblox could not read is not written', { skip }, async () => {
  assert.equal(place.asked(['London.rbxlx', '--map', 'shop', '--bots=5', '--level', '2']).settings.map, 'shop');
  assert.deepEqual([place.asked(['London.rbxlx', '--town']).wear, place.asked(['London.rbxlx', '--town', '--wear', 'none']).wear], [true, false]);
  for (const wrong of [['--map', 'moon'], ['--bots', '99'], ['--bots', 'some'], ['--level', '77'], ['--fly', '1'], ['--wear', 'hats'], ['a.rbxlx', 'b.rbxlx'], ['--map']]) assert.throws(() => place.asked(wrong), wrong.join(' '));
  const many = Array.from({ length: 201 }, (_, i) => `local n${i} = {}`).join('\n');
  await assert.rejects(place.readable([{ class: 'Folder', name: 'Shared', props: {}, kids: [{ class: 'ModuleScript', name: 'full', props: { Source: many }, kids: [] }] }]), /Shared\.full.*200/s);
  // A name that nobody has made, in a branch that never runs: line and name, before Studio has to find it.
  const slip = 'local a = 1\nif a > 2 then\n\tprint(math.max(a, oh.no))\nend\nb = game.Workspace';
  await assert.rejects(place.readable([{ class: 'Folder', name: 'Place', props: {}, kids: [{ class: 'ModuleScript', name: 'slip', props: { Source: slip }, kids: [] }] }]), /Place\.slip, line 3: nobody has made "oh"/);
  await assert.rejects(place.readable([{ class: 'ModuleScript', name: 'slip', props: { Source: slip.replace('oh.no', '0') }, kids: [] }]), /slip, line 5: nobody has made "b"/);
});

/** Somebody walks and strikes for `turns` quarters of a second: forward most of the time; a stab, a slash, a block and a dodge in turn. */
const play = (st, turns, each = () => {}) => {
  st.lua.globals.set('NAME', 'Ali');
  const press = (key, down) => st.run(`MOCK.press(WORLD, "${key}", ${down})`);
  let worst = 0;
  let seen = 0;
  for (let i = 0; i < turns; i++) {
    each(i);
    press('W', i % 8 < 5);
    if (i % 4 === 0) press('MouseButton1', true);
    if (i % 8 === 4) st.run('MOCK.pass(0.05); MOCK.mouse(WORLD, 70, 8); MOCK.pass(0.05); MOCK.mouse(WORLD, 90, 12)');
    st.run('MOCK.pass(0.08)');
    press('MouseButton1', false);
    if (i % 8 === 4) st.run('MOCK.mouse(WORLD, -160, -20)');
    if (i % 8 === 6) press('MouseButton2', true);
    if (i % 16 === 10) press('Space', true);
    st.run('MOCK.pass(0.16)');
    press('MouseButton2', false);
    press('Space', false);
    const a = st.get(APART);
    worst = Math.max(worst, a.worst);
    seen = Math.max(seen, a.people);
  }
  assert.deepEqual(st.errors(), []);
  assert.ok(worst < 0.08, `somebody is shown ${worst.toFixed(3)} m from where the server had them`);
  const far = st.get('return MOCK.far');
  assert.ok(far < 0.2, `a head is drawn ${far.toFixed(3)} m from where it is`);
  return { worst, seen, far };
};
/** How everybody who is here in the end was drawn, one after the other. */
const WAYS = '(function() local list = {}; for id in MOCK.clients.Ali.people do table.insert(list, table.concat(MOCK.changes[id], ", ")) end; return list end)()';
const LINE = { net: { delay: 0.04, jitter: 0.02, loss: 0.02 }, seed: 5, hiccup: 0.02 };
const COUNTED = 'return { w = MOCK.writes, f = WORLD.frames or 0 }';
/** What one frame of a player's machine moves and writes, between two answers to COUNTED. */
const perFrame = (before, after) => {
  const frames = after.f - before.f;
  const of = (k) => ((after.w[k] || 0) - (before.w[k] || 0)) / frames;
  const all = (sum(after.w, 'client ') - sum(before.w, 'client ')) / frames;
  return { moved: of('client BulkMoveTo parts'), bones: of('client Bone.Transform'), written: all - of('client BulkMoveTo parts') - of('client Bone.Transform') };
};

test('twenty seconds with somebody who walks and strikes', { skip }, async () => {
  const st = await stage(place.fromXml(place.toXml(probed({ bots: 3, level: 1 }, { Server: SERVER, Client: CLIENT }))), LINE);
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  let before = null;
  const { worst, seen } = play(st, 80, (i) => { if (i === 24) before = st.get(COUNTED); });
  assert.deepEqual(st.get('return MOCK.warnings'), []);
  assert.equal(seen, 4);
  const after = st.get('return { w = MOCK.writes, f = WORLD.frames or 0, parts = MOCK.parts(WORLD), t = MOCK.traffic }');
  const { moved, written } = perFrame(before, after);
  const people = after.parts.filter((p) => !/\.Fight\.(Drops|estate|shot|pigeon)\b/.test(p.name) && !(p.transparency >= 1)); // what nobody sees is not drawn
  console.log(`# plain: worst ${worst.toFixed(3)} m; per frame ${moved.toFixed(0)} parts moved, ${written.toFixed(1)} other writes; ${people.length} parts for four people and their weapons; ${JSON.stringify(after.t)}`);
  assert.ok(people.length < 250, `${people.length} parts for four people`);
  assert.ok(written < 60, `${written.toFixed(1)} properties written per frame`);
  for (const [name, t] of Object.entries(after.t)) assert.ok(t.biggest < 1000, `${name}: a packet of ${t.biggest} bytes`);
});

/** The same fight with the real people and weapons: who is in it only the server knows, so it is asked first. */
let crew = null;
const packedCrew = () => (crew ??= (async () => {
  const st = await stage(probed({ bots: 3, level: 1 }, { Client: CLIENT }), LINE);
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" }); MOCK.pass(1.5)');
  const hats = st.get('local list = {}; for _, one in MOCK.clients.Ali.people do table.insert(list, one.hat) end; return list');
  assert.equal(hats.length, 4);
  return pack({ assets: {}, people: hats.map((h) => HATS[h].key), px: 128 });
})());

test('the same with the real people and weapons: from plain to real without anybody blinking or jumping', { skip }, async () => {
  const packed = await packedCrew();
  const roots = probed({ bots: 3, level: 1 }, { Server: SERVER, Client: WATCH }, packed);
  for (const [name, text] of scripts(roots)) assert.ok(text.length > 0 && text.length < LIMIT, `${name}: ${text.length} characters`);
  // This machine has less room for pictures than all of them need: then they are made coarser, and nobody goes without.
  const st = await stage(place.fromXml(place.toXml(roots)), { ...LINE, room: 24 });
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  let before = null;
  const { worst, seen, far } = play(st, 60, (i) => { if (i === 30) before = st.get(COUNTED); });
  assert.deepEqual(st.get('return MOCK.warnings'), []);
  assert.equal(seen, 4);
  const got = st.get(`return { unseen = MOCK.unseen, frames = MOCK.frames, changes = ${WAYS}, heads = MOCK.heads, grips = MOCK.grips }`);
  assert.equal(got.unseen, 0, `somebody was not to be seen in ${got.unseen} of ${got.frames} frames`);
  assert.deepEqual(got.changes, Array(4).fill('plain, plainreal, real'), 'how everybody changed');
  const { moved, bones, written } = perFrame(before, st.get(COUNTED));
  // And the report that Studio's Output gets of it (report.luau) says the same.
  st.run('MOCK.server.workspace:SetAttribute("Report", 1); MOCK.pass(1)');
  const report = st.get('return MOCK.printed').join('\n');
  assert.match(report, /people in sight: 4 real; 0 in clothes of their own/);
  assert.match(report, /from hand to weapon: \d+ cm on average, at most \d+ \(up to 25 is right\); (\d+) of \1 meshes follow the bones/);
  assert.match(report, /room for pictures: LITTLE/);
  assert.doesNotMatch(report, /CANNOT SAY|it does not tell|\bnil\b|\bnan\b/);
  const loose = got.grips.filter((d) => d > 0.25).length;
  console.log(`# real: worst ${worst.toFixed(3)} m, heads ${far.toFixed(3)} m; per frame ${bones.toFixed(0)} bones, ${moved.toFixed(0)} parts moved, ${written.toFixed(1)} other writes; ${got.heads.real} heads looked at, ${loose} of ${got.grips.length} weapons out of hand`);
  assert.ok(got.heads.real > 100 && got.grips.length > 50);
  assert.ok(loose < got.grips.length * 0.05, `${loose} of ${got.grips.length} weapons are not in a hand`);
  assert.ok(bones < 400 && moved < 40 && written < 60, `${bones} bones, ${moved} parts, ${written} other things a frame`);
});

test('whatever Roblox refuses in the middle stays plain, and the fight goes on', { skip }, async () => {
  const roots = probed({ bots: 3, level: 1 }, { Server: SERVER, Client: WATCH }, await packedCrew());
  // The server runs out of room for meshes as soon as the weapons and somebody are there. Whoever is nearly ready by then still comes.
  const st = await stage(roots, LINE);
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  const models = `local m, n = MOCK.server.game:GetService("ReplicatedStorage"):FindFirstChild("Models"), 0
    for _, f in if m then m:GetChildren() else {} do if f.Name ~= "arms" and f.Name ~= "fox" then n += 1 end end; return n`;
  let stopped = false;
  play(st, 44, () => {
    if (!stopped && st.get(models) >= 1) {
      stopped = true;
      st.run('MOCK.refuse.CreateDataModelContentAsync = true');
    }
  });
  assert.ok(stopped, 'somebody came');
  const came = st.get(models);
  assert.ok(came >= 1 && came <= 3, `${came} of 4 came`);
  assert.deepEqual(st.get(`return ${WAYS}`).sort(), [...Array(4 - came).fill('plain'), ...Array(came).fill('plain, plainreal, real')]);
  assert.equal(st.get('return MOCK.unseen'), 0);
  const warnings = st.get('return MOCK.warnings');
  assert.ok(warnings.some((w) => /server: A model stays a plain one: \w+: .*StorageLimitExceeded/.test(w)) && warnings.some((w) => /client: .*plain people, because no meshes came/.test(w)), warnings.join('\n'));

  // On this machine no picture can be made: everybody and everything stays plain, with one line about each.
  const poor = await stage(roots, { ...LINE, refuse: { CreateEditableImage: true } });
  poor.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  play(poor, 24);
  assert.deepEqual(poor.get(`return ${WAYS}`), Array(4).fill('plain'));
  assert.ok(poor.get('return MOCK.warnings').every((w) => /no room for another picture/.test(w)));
});

/** Lets the time pass until `code` gives something true; false when it never does. */
const until = (st, code, seconds, step = 0.25) => {
  for (let t = 0; t < seconds; t += step) {
    st.run(`MOCK.pass(${step})`);
    if (st.get(`return (${code}) and true or false`)) return true;
  }
  return false;
};

test('a match ends, "Play again" starts the next one, and somebody with a phone comes and goes', { skip }, async () => {
  const st = await stage(probed({ bots: 1, level: 4, target: 1 }, { Server: SERVER, Client: CLIENT }), { net: { delay: 0.03, jitter: 0.01, loss: 0.01 }, seed: 9 });
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali", size = { 1280, 720 } })');
  // Whoever stands about is beaten sooner or later.
  assert.ok(until(st, 'MOCK.clients.Ali and MOCK.clients.Ali.timeline.view.phase == 4', 120, 1), 'the match ends');
  st.run('MOCK.pass(0.5)');
  const button = st.get('return MOCK.screens(WORLD)').find((s) => s.text === 'PLAY AGAIN');
  assert.ok(button, 'there is a button');
  const look = st.get('return MOCK.look(WORLD)');
  assert.deepEqual([look.mouse, look.icon], ['Default', true], 'the mouse is free again');
  const serial = st.get('return MOCK.clients.Ali.room().serial');
  st.run(`MOCK.mouse(WORLD, ${button.rect[0] + button.rect[2] / 2 + look.notch} - WORLD.pointer[1], ${button.rect[1] + button.rect[3] / 2 + look.inset} - WORLD.pointer[2]); MOCK.press(WORLD, "MouseButton1", true); MOCK.pass(0.05); MOCK.press(WORLD, "MouseButton1", false)`);
  assert.ok(until(st, `MOCK.clients.Ali.room().serial ~= ${serial} and MOCK.clients.Ali.timeline.view.phase == 1`, 6), 'the next match begins');
  assert.equal(st.get('return MOCK.screens(WORLD)').some((s) => s.text === 'PLAY AGAIN'), false, 'and the card is gone');
  assert.deepEqual(((l) => [l.mouse, l.icon])(st.get('return MOCK.look(WORLD)')), ['LockCenter', false], 'the fight has the mouse to itself');

  st.run('PHONE = MOCK.join({ name = "Sam", display = "Sam", size = { 844, 390 }, touch = true, notch = 40 })');
  const his = 'local c = MOCK.clients.Sam; local v = c.timeline.view; local me; for i = 0, #v.fighters do local f = v.fighters[i]; if f and f.id == v.me then me = f end end';
  // He takes part from the next round on; when the match is over by then, somebody has to press the button.
  assert.ok(until(st, `(function() if MOCK.clients.Ali.timeline.view.phase == 4 then MOCK.clients.Ali.screen.again() end ${his} return me and me.alive and v.phase == 2 end)()`, 45, 0.5), 'he gets into the fight');
  const at = () => st.get(`${his} return { me and me.pos[6] or 0, me and me.pos[8] or 0, c.hands.stick.x, c.hands.stick.y, me ~= nil }`);
  const [x0, z0, sx, sy] = at();
  st.run(`MOCK.touch(PHONE, 1, "Begin", ${sx}, ${sy}); MOCK.touch(PHONE, 1, "Change", ${sx + 50}, ${sy - 30}); MOCK.pass(0.4)`);
  assert.deepEqual(st.get('for _, f in MOCK.clients.Sam.hands.fingers do return { f.x0, f.y0 } end'), [sx, sy], 'the thumb is where the screen was touched, notch or not');
  st.run('MOCK.touch(PHONE, 2, "Begin", 560, 150); MOCK.pass(0.05); MOCK.touch(PHONE, 2, "End", 560, 150); MOCK.pass(0.6)');
  const [x1, z1] = at();
  assert.ok(Math.hypot(x1 - x0, z1 - z0) > 0.4, `the stick moves him: ${Math.hypot(x1 - x0, z1 - z0).toFixed(2)} m`);
  assert.equal(st.get('local n = 0; for _ in MOCK.clients.Sam.hands.fingers do n += 1 end; return n'), 1, 'only the thumb on the stick is left');
  st.run('MOCK.touch(PHONE, 1, "End", 0, 0); MOCK.pass(0.3); MOCK.leave(PHONE); MOCK.pass(1.5)');
  const names = st.get('local list = {}; local r = MOCK.clients.Ali.room(); for i = 0, #r.players do if r.players[i] then table.insert(list, r.players[i].name) end end; return list');
  assert.ok(names.includes('Ali') && !names.includes('Sam'), names.join());
  assert.deepEqual(st.errors(), []);
});

test('the title lets one look on first; the ninth waits for a place and gets it; neither a silence nor a mistake stops the game', { skip }, async () => {
  const server = (s) => `${SERVER(s)}
RunService.Heartbeat:Connect(function()
	MOCK.breaks = function() match.step = function() error("on purpose") end end
	MOCK.alone = function() for _, g in table.clone(guests) do if g.bot then remove(g) end end end
	MOCK.silence = function(name) for _, g in guests do if g.player and g.player.Name == name then return now() - g.heard end end return -1 end
end)`;
  const st = await stage(probed({ bots: 3, level: 1 }, { Server: server, Client: CLIENT }), { net: { delay: 0.03, jitter: 0.01, loss: 0.01 }, seed: 3 });
  const names = () => st.get('local list = {}; local r = MOCK.clients.Ali.room(); for i = 0, 12 do if r.players[i] then table.insert(list, r.players[i].name) end end; return list');
  const phase = () => st.get('return MOCK.clients.Ali.timeline.view.phase');
  const says = (world, words) => st.get(`return MOCK.screens(${world})`).some((s) => words.test(s.text ?? ''));
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali", id = 5, title = true, fps = 20 }); MOCK.pass(5)');
  assert.ok(says('WORLD', /CLICK TO FIGHT/), 'the title is there');
  assert.deepEqual([names().length, names().includes('Ali'), phase()], [4, false, 2], 'and behind it four others fight');
  st.run('WORLD.eager = true; MOCK.pass(1)');
  assert.deepEqual(st.errors(), []);
  assert.deepEqual([names().length, names().includes('Ali'), phase()], [4, true, 1], 'one click, and it begins anew with him in it');
  assert.equal(says('WORLD', /CLICK TO FIGHT/), false);

  st.run('CROWD = {}; for i = 2, 9 do if i == 9 then MOCK.pass(1) end; CROWD[i] = MOCK.join({ name = "P" .. i, display = "P" .. i, id = 100 + i, fps = 5 }) end; MOCK.pass(2.5)');
  assert.deepEqual(names().sort(), ['Ali', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'], 'people take the places of the bots');
  assert.ok(says('CROWD[9]', /All places are taken/), 'the ninth is told to wait');
  st.run('MOCK.leave(CROWD[2]); MOCK.pass(0.5)');
  assert.deepEqual(names().sort(), ['Ali', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9'], 'and is in as soon as somebody leaves');
  // What speech bubbles hang on: everybody who is here has it, nobody else, and it goes where the fighter goes.
  const [bodies, far] = st.get(`local n = 0
    for _, m in WORLD.workspace:GetChildren() do if m.ClassName == "Model" and m.PrimaryPart then n += 1 end end
    local v = MOCK.clients.Ali.timeline.view
    for i = 0, #v.fighters do local f = v.fighters[i]; if f and f.me then local at = WORLD.me.Character.PrimaryPart.Position; return { n, math.sqrt((at.X * 0.28 - f.pos[6]) ^ 2 + (at.Z * 0.28 - f.pos[8]) ^ 2) } end end`);
  assert.equal(bodies, 8);
  assert.ok(far < 0.1, `the character is ${far} m from its fighter`);

  // A window out of sight sends nothing, and in the meantime the 16 bits of its clock go round.
  st.run('for i = 3, 9 do MOCK.leave(CROWD[i]) end; WORLD.due = MOCK.time + 0.7; WORLD.clock += 40; MOCK.pass(1)');
  assert.ok(st.get('return MOCK.silence("Ali")') < 200, 'whoever comes back is heard at once');
  st.run('MOCK.breaks(); MOCK.pass(1)');
  assert.deepEqual(st.errors(), []);
  assert.ok(until(st, 'MOCK.clients.Ali.timeline.view.phase == 1', 5), 'after a mistake in the rules there is a new match');
  const warnings = st.get('return MOCK.warnings');
  assert.ok(warnings.length === 1 && /on purpose/.test(warnings[0]), warnings.join('\n'));
  assert.deepEqual(names().includes('Ali') && names().length, 4, 'with bots again');
  // Whoever is left over and strikes once more strikes at nobody.
  assert.ok(until(st, 'MOCK.clients.Ali.timeline.view.phase == 2', 5), 'which begins');
  st.run('MOCK.alone(); MOCK.pass(0.3); MOCK.press(WORLD, "MouseButton1", true); MOCK.pass(0.1); MOCK.press(WORLD, "MouseButton1", false); MOCK.pass(1)');
  assert.deepEqual(st.get('return MOCK.warnings').slice(1), [], 'a stab with nobody there is no mistake');
  assert.deepEqual(st.errors(), []);
});

test('with their back to a wall everybody still sees themselves', { skip }, async () => {
  // The first thing the line from the camera to one's own chest goes into, and whether the camera is outside.
  const LINE = (s) => `${s}
MOCK.line = function()
	local v, me = timeline.view, nil
	for i = 0, #v.fighters do if v.fighters[i] and v.fighters[i].id == v.me then me = v.fighters[i] end end
	if v.phase ~= 2 or me == nil or not me.alive then return nil end
	local from, to = workspace.CurrentCamera.CFrame.Position, Vector3.new(me.pos[0], me.pos[1] + 0.3, me.pos[2]) * STUDS
	local out = false
	for _, side in ground.arena.sides do out = out or not side.shown end
	for _, part in ground.arena.model:GetDescendants() do
		if part:IsA("BasePart") and part.Transparency < 0.7 then
			local a, b = part.CFrame:Inverse() * from, part.CFrame:Inverse() * to
			local t0, t1 = 0, 1
			for _, k in { "X", "Y", "Z" } do
				local h, d = part.Size[k] / 2, if math.abs(b[k] - a[k]) < 1e-6 then 1e-6 else b[k] - a[k]
				t0, t1 = math.max(t0, math.min((-h - a[k]) / d, (h - a[k]) / d)), math.min(t1, math.max((-h - a[k]) / d, (h - a[k]) / d))
			end
			if t0 > 0 and t0 < t1 then return { out = out, by = part.Name } end
		end
	end
	return { out = out }
end`;
  for (const map of ['shop', 'tube']) {
    const st = await stage(probed({ map, bots: 1, level: 0, arms: 'fists' }, { Client: LINE }), { seed: 5 });
    st.run('WORLD = MOCK.join(); MOCK.pass(6); MOCK.press(WORLD, "S", true)');
    let out = 0;
    const seen = [];
    for (let k = 0; k < 60; k++) {
      if (k % 12 === 0) st.run(`MOCK.press(WORLD, "A", ${k % 24 === 0}); MOCK.press(WORLD, "D", ${k % 24 !== 0}); MOCK.pass(0.05)`);
      st.run('MOCK.pass(0.25)');
      const l = st.get('return MOCK.line()');
      if (l?.out) out++;
      if (l?.by) seen.push(l.by);
    }
    assert.ok(out > 10, `${map}: the camera was behind a wall for a while (${out})`);
    assert.deepEqual(seen.filter((x) => /wall|gate|tunnel|Part|machine/.test(x)), [], `${map}: no wall in the way`);
    assert.ok(seen.length < 6, `${map}: hidden behind ${seen}`);
    assert.deepEqual(st.errors(), []);
  }
});

test('rubbish and floods from one player do no harm to the others', { skip }, async () => {
  const bad = (s) => `${CLIENT(s)}
if player.Name == "Bad" then
	local I, S = Line.Input, Line.Say
	local nan = 0 / 0
	local rubbish = { false, "", "x", 5, nan, 1e308, {}, { m = "room" }, { m = nan }, Vector3.new(1e9, 1, 1), buffer.create(0), buffer.create(1), buffer.create(18), buffer.create(400), "hello", "again", workspace }
	RunService.Heartbeat:Connect(function()
		for _, x in rubbish do I:FireServer(x); S:FireServer(x); I:FireServer(x, x) end
		I:FireServer(); S:FireServer()
		local b = buffer.create(60)
		for i = 0, 59 do buffer.writeu8(b, i, (i * 37 + 11) % 256) end
		buffer.writeu8(b, 0, 1)
		I:FireServer(b)
	end)
end`;
  const st = await stage(probed({ bots: 1, level: 1 }, { Server: SERVER, Client: bad }), { net: { delay: 0.03, jitter: 0.01, loss: 0 }, seed: 2 });
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" }); BAD = MOCK.join({ name = "Bad", display = "Bad", fps = 60 })');
  for (let i = 0; i < 6; i++) st.run('MOCK.pass(1)');
  assert.deepEqual(st.errors(), []);
  const v = st.get('local v = MOCK.clients.Ali.timeline.view; return { phase = v.phase, t = v.t }');
  assert.ok(v.phase === 2 && v.t > 1.5, `the others play on: phase ${v.phase}, ${v.t} s`);
  assert.ok(st.get(`local ok = true; for _, f in ipairs({ 1 }) do for id, p in MOCK.truth[#MOCK.truth].list do for i = 1, 6 do ok = ok and p[i] == p[i] and math.abs(p[i]) < 100 end end end; return ok`), 'and nobody is flung away');
});
