// The files one double-clicks: they must be right the first time, on a computer nobody here can see.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { evening } from '../tools/roblox/evening.mjs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'latin1');

test('Windows gets line ends of its own, plain letters only, and every place it jumps to is there', () => {
  for (const name of ['Play on Windows.bat', 'Roblox on Windows.bat']) {
    const text = read(name);
    assert.equal(text.replaceAll('\r\n', '').search(/[\r\n]/), -1, `${name}: a line without its Windows end`);
    assert.equal(text.search(/[^\r\n\x20-\x7e]/), -1, `${name}: a letter a command window may show wrongly`);
    for (const [, label] of text.matchAll(/goto :(\w+)/g)) assert.match(text, new RegExp(`^:${label}\\r$`, 'm'), `${name}: nothing is called ${label}`);
    for (const [, file] of text.matchAll(/node ([\w\\.]+\.m?js)/g)) assert.ok(statSync(new URL(`../${file.replaceAll('\\', '/')}`, import.meta.url)).isFile());
  }
});

test('a Mac and Linux may start their files, and find no Windows line ends in them', () => {
  for (const name of ['Play on Mac.command', 'Roblox on Mac.command', 'play.sh']) {
    assert.ok(!read(name).includes('\r'), name);
    if (process.platform !== 'win32') assert.ok(statSync(new URL(`../${name}`, import.meta.url)).mode & 0o100, `${name} cannot be started`);
  }
});

test('one double click fetches the translator, writes the streets, brings the sounds and opens the newest Studio', async () => {
  const done = [];
  const hands = (over) => ({
    node: () => '22.15.0',
    ready: () => true,
    studios: () => [{ program: 'old Studio' }, { program: 'new Studio' }],
    say: () => {},
    fetch: () => Boolean(done.push('fetch')),
    tool: (name, args) => Boolean(done.push([name, ...args.map((a) => a.replace(/.*[/\\]/, ''))].join(' '))),
    start: async (program) => Boolean(done.push(`start ${program}`)),
    open: async (what) => Boolean(done.push(`open ${what.replace(/.*[/\\]/, '')}`)),
    ...over,
  });
  const steps = async (args, over) => {
    done.length = 0;
    const wrong = await evening(args, hands(over));
    return [...done, ...(wrong ? ['wrong'] : [])];
  };
  const opened = process.platform === 'darwin' ? 'open London.rbxlx' : 'start new Studio';
  assert.deepEqual(await steps([], { ready: () => false }), ['fetch', 'place.mjs London.rbxlx --town', 'sounds.mjs --studio', opened]);
  assert.deepEqual(await steps(['--fight', '--gore', 'off']), ['place.mjs London.rbxlx --gore off', 'sounds.mjs --studio', opened]);
  // No Studio yet: the file is written all the same, and the page to get it opens.
  assert.deepEqual(await steps([], { studios: () => [] }), ['place.mjs London.rbxlx --town', 'open setup']);
  // Studio does not start this way: Windows opens the file with whatever belongs to it.
  assert.deepEqual((await steps([], { start: async () => false })).at(-1), 'open London.rbxlx');
  // Nothing goes on after something that failed.
  assert.deepEqual(await steps([], { ready: () => false, fetch: () => false }), ['wrong']);
  assert.deepEqual(await steps([], { tool: () => false }), ['wrong']);
  assert.deepEqual(await steps([], { node: () => '22.14.0' }), ['wrong']);
  assert.deepEqual((await steps([], { node: () => '26.1.0' })).at(-1), opened);
});

test('one line uploads everything and opens the place made of numbers, and says so when it did not work', async () => {
  const done = [];
  const said = [];
  const last = (file) => file.replace(/.*[/\\]/, '');
  const run = async (log, over = {}) => {
    done.length = said.length = 0;
    const wrong = await evening(['--publish'], {
      node: () => '22.15.0', ready: () => true, studios: () => [{ program: 'new Studio' }], say: (text) => said.push(text),
      tool: (name, args) => Boolean(done.push([name, ...args.map(last)].join(' '))),
      run: async (program, place, script) => { done.push(`${program} runs ${last(script)} over ${last(place)}`); assert.ok(path.isAbsolute(place) && path.isAbsolute(script)); return log; },
      start: async (program) => Boolean(done.push(`start ${program}`)), open: async (what) => Boolean(done.push(`open ${last(what)}`)), ...over,
    });
    return { wrong, steps: [...done] };
  };
  const number = 'PUBLISHED {"model":"hood","from":"ab","piece":"color","id":123}';
  const first = ['place.mjs London.rbxlx --town', 'new Studio runs publish.luau over London.rbxlx'];
  const good = await run(`${number}\r\nLondon hood color fetched back: it is the same.\r\n1 published now, 0 models had all their numbers before, 0 not published.\r\n`);
  assert.deepEqual(good, { wrong: '', steps: [...first, 'pack.mjs --numbers publish.log', 'place.mjs London.rbxlx --town --wear none', process.platform === 'darwin' ? 'open London.rbxlx' : 'start new Studio'] });
  assert.ok(said.some((t) => /fetched back/.test(t)) && !said.some((t) => /PUBLISHED/.test(t)));
  // Half of it: the numbers there are are kept, and nothing is opened that is not whole.
  const half = await run(`${number}\nNot published: London hood rough: NotAllowed: Quota\n1 published now, 0 models had all their numbers before, 1 not published: type the same line again.`);
  assert.deepEqual(half.steps, [...first, 'pack.mjs --numbers publish.log']);
  assert.match(half.wrong, /Not everything is uploaded\. The lines above say why/);
  // Studio does not even start, or is signed out: nothing is taken over.
  const none = await run('');
  assert.deepEqual(none.steps, first);
  assert.match(none.wrong, /Studio wrote nothing/);
  assert.match((await run('', { studios: () => [] })).wrong, /not on this computer yet/);
});
