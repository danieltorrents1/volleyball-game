// The sounds on Roblox: are the recordings those of today's game, and does the player of the place (tools/roblox/place/sounds.luau) play
// the right piece of them, without making anything new in a fight and without ever stopping the game when a recording is missing?
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { SOUNDS } from '../client/audio/sounds.js';
import { TUNES } from '../client/audio/tunes.js';
import { FOLDER, fileOf, soundtable, wanted } from '../tools/roblox/sounds.mjs';

let stage = null;
let place = null;
try {
  ({ stage } = await import('../tools/roblox/place/stage.mjs'));
  place = await import('../tools/roblox/place.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';
const TABLE = JSON.parse(readFileSync(path.join(FOLDER, 'table.json'), 'utf8'));
const AGAIN = 'node tools/roblox/sounds.mjs makes them anew';

test('every sound of the game lies in a recording, and the recordings are within what Roblox takes', () => {
  assert.deepEqual(Object.keys(TABLE.takes).sort(), Object.keys(SOUNDS).sort(), AGAIN);
  assert.deepEqual(Object.keys(TABLE.files), Object.keys(wanted()));
  assert.ok(TUNES['tune.title'] && TUNES['tune.fight'] && TABLE.tracks.title && TABLE.tracks.fight && TABLE.tracks.sudden);
  for (const [key, spec] of Object.entries(SOUNDS)) {
    const t = TABLE.takes[key];
    assert.equal(t.file, fileOf(key), key);
    assert.equal(t.at.length, spec.loop ? 1 : spec.n, `${key}: ${AGAIN}`);
    // One-shots lose their silent end; what repeats keeps its length to the sample, or it would click at the join.
    for (const [, seconds] of t.at) assert.ok(spec.loop ? Math.abs(seconds - spec.loop) < 1e-3 : seconds > 0.02 && seconds <= spec.len + 1e-3, `${key}: ${seconds} s of ${spec.loop || spec.len}. ${AGAIN}`);
  }
  // https://create.roblox.com/docs/audio/assets: below 20 MB and 7 minutes each.
  for (const [file, { seconds }] of Object.entries(TABLE.files)) {
    assert.ok(seconds < 7 * 60 && statSync(path.join(FOLDER, `${file}.ogg`)).size < 2e6, file);
    const places = [...Object.values(TABLE.takes).filter((t) => t.file === file).flatMap((t) => t.at), ...Object.values(TABLE.tracks).filter((t) => t.file === file).map((t) => t.at)].sort((a, b) => a[0] - b[0]);
    places.forEach(([from, long], i) => assert.ok(from + long < (places[i + 1]?.[0] ?? seconds) - 0.1, `${file} at ${from}: too near to the next one`));
  }
});

test('the table for Roblox takes the numbers of uploaded recordings, and Studio\'s own folder for the others', () => {
  const text = soundtable({ fight: 1234567 });
  assert.match(text, /fight = "rbxassetid:\/\/1234567"/);
  assert.match(text, /contact = "rbxasset:\/\/sounds\/london\/contact\.ogg"/);
  assert.match(text, /\["hit\.cut"\] = \{ file = "contact"/);
  assert.match(text, /\["loop\.feds"\] = \{ file = "places", loop = true/);
});

/** What a player hears of a fight, with names. */
async function listen(seconds, options = {}, probe = '') {
  const roots = place.tree({ ...place.DEFAULTS, ...options.settings });
  if (probe) {
    const go = (t) => {
      if (t.name === 'Client') t.props.Source += probe;
      t.kids.forEach(go);
    };
    roots.forEach(go);
  }
  const st = await stage(roots, options);
  st.run('WORLD = MOCK.join({ name = "Ann", display = "Ann", id = 1 }); MOCK.pass(6); BEFORE = {}; for k, v in MOCK.calls do BEFORE[k] = v end');
  const voices = Number(st.run(`local most = 0; for i = 1, ${seconds * 5} do MOCK.pass(0.2); most = math.max(most, MOCK.voices(WORLD)) end; return most`));
  const name = ({ file, from, to }) => {
    const f = /(\w+)\.ogg$/.exec(file)[1];
    for (const [key, t] of Object.entries(TABLE.takes)) if (t.file === f && t.at.some(([a, long]) => Math.abs(a - from) < 1e-3 && Math.abs(a + long - to) < 1e-3)) return key;
    return Object.keys(TABLE.tracks).find((k) => TABLE.tracks[k].file === f && Math.abs(TABLE.tracks[k].at[0] - from) < 1e-3);
  };
  const heard = st.get('return MOCK.played').map((h) => ({ ...h, key: name(h) }));
  const made = st.get('local n = 0; for k, v in MOCK.calls do if string.find(k, "Sound") or string.find(k, "Attachment") then n += v - (BEFORE[k] or 0) end end; return { n }')[0];
  return { st, heard, made, voices, errors: st.get('return MOCK.errors'), warnings: st.get('return MOCK.warnings') };
}

test('a fight is heard: the right pieces, where they happen, with voices that are there already', { skip }, async () => {
  const { heard, made, voices, errors, warnings } = await listen(10);
  assert.deepEqual([errors, warnings], [[], []]);
  assert.ok(heard.every((h) => h.key), `unknown piece: ${JSON.stringify(heard.find((h) => !h.key))}`);
  const all = new Set(heard.map((h) => h.key));
  for (const key of ['ui.count', 'ui.fight', 'step.estate', 'air.estate', 'fight']) assert.ok(all.has(key), `no ${key}: ${[...all].join(' ')}`);
  assert.ok([...all].some((k) => k.startsWith('swing.')) && [...all].some((k) => k.startsWith('hit.') || k.startsWith('block.')), [...all].join(' '));
  assert.equal(made, 0, 'no voice is made while people fight');
  assert.ok(voices >= 2 && voices <= 40, `${voices} voices at once`);
  for (const h of heard) {
    assert.ok(h.volume >= 0 && h.volume <= 1.2 && h.speed > 0.3 && h.speed < 3, JSON.stringify(h));
    if (h.key.startsWith('step.')) assert.ok(h.at && Math.hypot(...h.at) < 60 / 0.28, `a step has a place: ${JSON.stringify(h)}`);
    assert.equal(h.loop, !!SOUNDS[h.key]?.loop || h.key in TABLE.tracks, h.key);
  }
});

test('without the recordings the game goes on in silence and says once for each what to do', { skip }, async () => {
  const { heard, errors, warnings } = await listen(3, { refuse: { sounds: true } });
  assert.deepEqual([errors, heard], [[], []]);
  assert.equal(warnings.length, Object.keys(TABLE.files).length, warnings.join('\n'));
  assert.match(warnings[0], /sounds\.mjs --studio/);
});

test('what is no longer asked for falls silent, one tune gives way to the other, and the announcer keeps to his share', { skip }, async () => {
  const { st, errors } = await listen(1, {}, '\nMOCK.sounds = sounds\nMOCK.timeline = timeline');
  const [on, off] = st.get(`
    local s = MOCK.sounds
    local spot = { [0] = s.camera[1], [1] = s.camera[2], [2] = s.camera[3] }
    local function mine() for _, v in s.held do if v.key == "loop.train" then return v end end return nil end
    for i = 1, 30 do s:hold("loop.train", 7, spot, 1, 1, 1); MOCK.pass(1 / 60) end
    local on = mine() and mine().level or 0
    MOCK.pass(1)
    return { on, mine() and 1 or 0 }`);
  assert.ok(on > 0.7 && off === 0, `${on} and then ${off}`);
  // Two shots in the same moment are one louder one.
  const twins = st.run('local s = MOCK.sounds; local n = #MOCK.played; for i = 1, 8 do s:play("gun.shotgun", nil, 0.5, 1, 1, 0) end return #MOCK.played - n');
  assert.equal(Number(twins), 1);
  st.run('for i = 1, 9 do MOCK.sounds:say("Line " .. i); MOCK.pass(2.5) end; MOCK.sounds:say("Line 3"); MOCK.pass(2.5); MOCK.sounds:say("Line 3"); MOCK.pass(2.5)'); // the fight has something to say as well
  const said = st.get('return MOCK.spoken').map((l) => l.text);
  assert.deepEqual(said.filter((t) => /^Line/.test(t)).slice(-2), ['Line 3', 'Line 3'], said.join(', '));
  assert.ok(Number(st.run('return MOCK.asked')) <= 6, 'new lines in half a minute');
  assert.deepEqual(errors, []);
  assert.deepEqual(st.get('return MOCK.errors'), []);
});
