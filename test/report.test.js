// How the game runs in Roblox Studio is written into its Output for whoever goes on with it there (place/report.luau). Here: on our stand-in for Roblox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const luau = existsSync(new URL('../tools/roblox/node_modules/@luau-rs/luau', import.meta.url));
const skip = luau ? false : 'needs: npm install --prefix tools/roblox';
const { stage } = luau ? await import('../tools/roblox/place/stage.mjs') : {};
const { streets } = luau ? await import('../tools/roblox/place/street.mjs') : {};
const { tree } = luau ? await import('../tools/roblox/place.mjs') : {};

const LINE = { net: { delay: 0.04, jitter: 0.02, loss: 0.02 }, seed: 4 };
const JOIN = 'WORLD = MOCK.join({ name = "Ali", display = "Ali" })';
const blocks = (st) => st.get('return MOCK.printed').filter((t) => t.includes('LONDON SIMULATOR'));

/** Both sides have written one block each, and every line of it has something to say. */
function both(st) {
  const all = blocks(st);
  const [ours, theirs] = ['client', 'server'].map((side) => all.find((t) => t.startsWith(`${side}: `)));
  assert.ok(ours && theirs && all.length === 2, all.join('\n\n') || 'nothing');
  for (const t of all) assert.doesNotMatch(t, /CANNOT SAY|it does not tell|\bnil\b|\bnan\b|\binf\b/, t);
  assert.match(ours, /our scripts in a frame: \d+\.\d\d ms on average/);
  assert.match(ours, /frames: 60 a second/);
  assert.match(ours, /after the start, version unknown\./); // place.mjs writes it in when it writes a file
  assert.match(ours, /the server has answered: after \d/);
  assert.match(ours, /people in sight: 0 real, BUT \d+ of plain parts/); // there are no real ones in these places
  assert.match(theirs, /our rules in a frame: \d+\.\d\d ms on average/);
  assert.match(theirs, /people: 1 played by somebody, \d/);
  return [ours, theirs];
}

test('in a fight both sides say how it runs, half a minute after the start and whenever they are asked', { skip }, async () => {
  const st = await stage(tree({ bots: 1 }), LINE);
  st.run(JOIN);
  st.run('MOCK.pass(20)');
  assert.deepEqual(blocks(st), [], 'not yet');
  st.run('MOCK.pass(18)');
  both(st);
  st.run('MOCK.server.workspace:SetAttribute("Report", 1); MOCK.pass(1)');
  assert.equal(blocks(st).length, 4, 'whoever wants another one gets it');
  assert.deepEqual(st.errors(), []);
});

test('in the streets it counts from when somebody steps out, and says when the town was there', { skip }, async () => {
  const st = await streets({ crowd: 2, ...LINE });
  const ali = st.visit('Ali', { id: 11 });
  st.pass(3);
  ali.press('STEP OUT');
  st.pass(33);
  for (const t of both(st)) assert.match(t, /the town stands: after [\d.]+ s/);
  assert.deepEqual(st.errors(), []);
});

test('whoever never gets past the title is told as well how it stands', { skip }, async () => {
  const st = await streets({ crowd: 1, ...LINE });
  st.visit('Ali', { id: 11, fps: 20 });
  st.pass(93);
  const ours = blocks(st).find((t) => t.startsWith('client: '));
  assert.match(ours || '', /has clicked the title away: NOT YET/);
});

test('in a game, outside Studio, nothing of it is measured or written', { skip }, async () => {
  const st = await stage(tree({ bots: 1 }), { seed: 4, game: true });
  st.run(JOIN);
  st.run('MOCK.pass(38); MOCK.server.workspace:SetAttribute("Report", 1); MOCK.pass(1)');
  assert.deepEqual(blocks(st), []);
  assert.equal(st.get('local R = MOCK.server.require(MOCK.server.game:GetService("ReplicatedStorage").Place.report); local f = function() end; return R.timed("x", f) == f'), true);
  assert.deepEqual(st.errors(), []);
});
