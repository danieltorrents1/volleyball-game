// What the player sees when Roblox refuses something: the picture, the keys and the title must go on, and a server that says nothing must not leave a dark screen without a word.
import assert from 'node:assert/strict';
import test from 'node:test';

let place = null;
let stage = null;
try {
  ({ stage } = await import('../tools/roblox/place/stage.mjs'));
  place = await import('../tools/roblox/place.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';

/** A place in which one line of one script is another one, twelve seconds after somebody has come in. */
async function broken(town, script, find, put) {
  const roots = place.tree({ ...place.DEFAULTS, town, ...(town ? { crowd: 2 } : {}) });
  const all = (list) => list.flatMap((t) => [t, ...all(t.kids)]);
  const t = all(roots).find((x) => x.name === script && x.props.Source !== undefined);
  assert.equal(t.props.Source.split(find).length, 2, `${script}: "${find}"`);
  t.props.Source = t.props.Source.replace(find, () => put);
  const st = await stage(roots);
  st.run('AT = MOCK.join({ name = "You", id = 11, title = true, size = { 1366, 768 }, fps = 30 })');
  for (let i = 0; i < 13; i++) st.run('MOCK.pass(1)');
  const texts = st.get('local l = {}; for _, e in MOCK.screens(AT) do if e.text and e.faint < 0.95 then table.insert(l, e.text) end end return l');
  return { texts, camera: st.get('return { AT.camera.CameraType.Name }')[0], errors: st.errors(), warnings: st.get('return MOCK.warnings') };
}

const FAILS = (thing, does) => [`function ${thing}${does}(`, `function ${thing}${does}(...) error("refused") end\nfunction ${thing}.unused(`];
for (const [town, button] of [[false, 'CLICK TO FIGHT'], [true, 'STEP OUT']]) {
  const where = town ? 'streets' : 'fight';
  for (const [script, thing, does] of [['sounds', 'Sounds', ':frame'], ['sounds', 'Sounds', '.new'], ['drops', 'Drops', ':update'], ['arena', 'Arena', '.new']]) {
    test(`${where}: ${thing}${does} is refused, and everything else goes on`, { skip }, async () => {
      const seen = await broken(town, script, ...FAILS(thing, does));
      assert.ok(seen.texts.includes(button), seen.texts.join(' | '));
      assert.equal(seen.camera, 'Scriptable');
      assert.deepEqual([seen.errors.length, seen.warnings.length], [0, 1]);
    });
  }
  test(`${where}: a character that Roblox does not take keeps nobody out`, { skip }, async () => {
    const seen = await broken(town, 'Server', '\tplayer.Character = model\n', '\terror("refused")\n');
    assert.ok(seen.texts.includes(button), seen.texts.join(' | '));
  });
  test(`${where}: a server that stops at its first line is said to be silent`, { skip }, async () => {
    const first = 'local Players = game:GetService("Players")';
    const seen = await broken(town, 'Server', first, `${first}\nerror("refused")`);
    assert.ok(seen.texts.some((t) => /^No word from the server/.test(t)), seen.texts.join(' | '));
  });
}
