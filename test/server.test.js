// The small web server of the workshop: hands out the right things with the right names, and only to this computer.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../server.js', import.meta.url));
const running = [];
let folder;

/** A folder of its own, with a few things in it that are nobody's business. */
before(() => {
  folder = mkdtempSync(path.join(os.tmpdir(), 'london-'));
  const files = {
    'proj/index.html': '<title>London Simulator</title>', 'proj/client/ui.js': 'export {};', 'proj/client/a b.css': 'p {}', 'proj/client/body.glb': 'glTF', 'proj/tools/index.html': 'benches',
    'proj/client/program.exe': 'no', 'proj/.git/config.txt': 'secret', 'proj/client/.hidden.js': 'secret', 'secret.txt': 'secret',
  };
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.join(folder, path.dirname(name)), { recursive: true });
    writeFileSync(path.join(folder, name), text);
  }
  writeFileSync(path.join(folder, 'proj/package.json'), '{ "type": "module" }');
  cpSync(SERVER, path.join(folder, 'proj/server.js'));
  try {
    symlinkSync(path.join(folder, 'secret.txt'), path.join(folder, 'proj/client/link.txt'));
  } catch {
    // Windows does not let everybody make links.
  }
});
after(() => {
  for (const p of running) p.kill();
  rmSync(folder, { recursive: true, force: true });
});

/** Starts it and waits for the address it gives. Returns the port. */
function start(...words) {
  const p = spawn(process.execPath, [path.join(folder, 'proj/server.js'), ...words], { cwd: os.tmpdir(), env: { ...process.env, PATH: '' } }); // without PATH, --open finds no browser to open
  running.push(p);
  return new Promise((done, fail) => {
    let said = '';
    p.stdout.on('data', (d) => {
      said += d;
      const port = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(said)?.[1];
      if (port) done({ port: Number(port), said });
    });
    p.stderr.on('data', (d) => (said += d));
    p.on('exit', () => fail(new Error(said)));
  });
}
const free = () => new Promise((done) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => done(port));
  });
});
/** Asks with the address exactly as it is written here: a browser or fetch would tidy it up first. */
const ask = (port, address, { method = 'GET', host = `127.0.0.1:${port}` } = {}) => new Promise((done, fail) => {
  const req = http.request({ host: '127.0.0.1', port, path: address, method, headers: { host } }, (res) => {
    let body = '';
    res.on('data', (d) => (body += d)).on('end', () => done({ status: res.statusCode, type: res.headers['content-type'], keep: res.headers['cache-control'], body }));
  });
  req.on('error', fail).end();
});

test('hands out the files of the project, with the right types and never from a cache', async () => {
  const { port } = await start('--port', String(await free()));
  const got = async (address) => (({ status, type, body }) => [status, type, body])(await ask(port, address));
  assert.deepEqual(await got('/'), [200, 'text/html; charset=utf-8', '<title>London Simulator</title>']);
  assert.deepEqual(await got('/?debug&line=80,30,2'), [200, 'text/html; charset=utf-8', '<title>London Simulator</title>']);
  assert.deepEqual(await got('/client/ui.js?v=2'), [200, 'text/javascript; charset=utf-8', 'export {};']);
  assert.deepEqual(await got('/client/a%20b.css'), [200, 'text/css; charset=utf-8', 'p {}']);
  assert.deepEqual(await got('/client/body.glb'), [200, 'model/gltf-binary', 'glTF']);
  assert.deepEqual(await got('/tools/'), [200, 'text/html; charset=utf-8', 'benches']);
  assert.equal((await ask(port, '/')).keep, 'no-store');
  assert.deepEqual(await ask(port, '/', { method: 'HEAD' }).then((r) => [r.status, r.body]), [200, '']);
  assert.equal((await ask(port, '/', { method: 'POST' })).status, 405);
  writeFileSync(path.join(folder, 'proj/client/ui.js'), 'export const a = 1;');
  assert.equal((await ask(port, '/client/ui.js')).body, 'export const a = 1;', 'a change on the disk shows at once');

  for (const address of [
    '/../secret.txt', '/client/../../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/client/..%5c..%5csecret.txt', '//etc/passwd', '/client/link.txt', '/.git/config.txt', '/client/.hidden.js',
    '/client/program.exe', '/client', '/client/', '/nothing.js', '/%', '/%zz', '/client/ui.js%00.html', '/\\..\\secret.txt', `/${'a/'.repeat(3000)}b.js`,
  ]) assert.deepEqual([(await ask(port, address)).status, address], [404, address]);
  assert.equal((await ask(port, '/')).status, 200, 'and it is still there after all that');
});

test('only this computer, under its own name', async () => {
  const { port } = await start('--port', String(await free()));
  for (const host of ['evil.example', `evil.example:${port}`, '127.0.0.1.evil.example', '192.168.0.7']) assert.equal((await ask(port, '/', { host })).status, 403, host);
  assert.equal((await ask(port, '/', { host: `localhost:${port}` })).status, 200);
  const outside = Object.values(os.networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal);
  if (!outside) return;
  await assert.rejects(new Promise((done, fail) => net.connect(port, outside.address, done).on('error', fail)), 'nobody hears it on the network');
});

test('takes the next port if the first is taken, but does not open the same game twice', async () => {
  const first = await free();
  assert.equal((await start('--port', String(first))).port, first);
  assert.notEqual((await start('--port', String(first))).port, first);
  const again = await start('--port', String(first), '--open');
  assert.equal(again.port, first);
  assert.match(again.said, /open already/);
  await assert.rejects(start('--port', 'three'), /Usage/);
});
