// The workshop of London Simulator: hands the files of this folder to the browser on this computer, and to nobody else.
//
//   node server.js [--port 3000] [--open]      --port: this one, or the next that is free   --open: opens the browser too
//
// This file is in old-fashioned JavaScript on purpose, so that even a very old Node can read it and say what is wrong.
'use strict';

const HERE = '127.0.0.1';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream'
};

if (parseInt(process.versions.node, 10) < 18) {
  console.error('\n  London Simulator needs Node.js 18 or newer, and this computer has version ' + process.versions.node + '.');
  console.error('  Get the latest from https://nodejs.org (it is free), then start the game again.\n');
  process.exitCode = 1;
} else {
  // In a string, because an old Node cannot even read a file that has import() in it.
  const load = new Function('name', 'return import(name)');
  Promise.all(['http', 'fs', 'path', 'os', 'child_process'].map((name) => load('node:' + name)))
    .then((parts) => start(parts[0], parts[1], parts[2], parts[3], parts[4]));
}

function start(http, fs, path, os, child) {
  const root = fs.realpathSync(path.dirname(process.argv[1]));
  const words = process.argv.slice(2);
  const open = words.indexOf('--open') >= 0;
  const wish = words.indexOf('--port');
  const first = wish < 0 ? 3000 : parseInt(words[wish + 1], 10);
  if (!(first >= 0 && first < 65536)) {
    console.error('Usage: node server.js [--port 3000] [--open]');
    process.exitCode = 1;
    return;
  }

  /** What is at an address, or null. Nothing outside this folder, nothing hidden in it, and nothing of a kind we do not know. */
  const find = (url) => {
    try {
      const address = decodeURIComponent(url.split('?')[0]);
      const file = fs.realpathSync(path.join(root, address.slice(-1) === '/' ? address + 'index.html' : address));
      const inside = path.relative(root, file);
      const type = TYPES[path.extname(file).toLowerCase()];
      return !type || path.isAbsolute(inside) || /(^|[\\/])\./.test(inside) ? null : { type: type, body: fs.readFileSync(file) };
    } catch (error) {
      return null; // not there, or an address that makes no sense
    }
  };

  const server = http.createServer((req, res) => {
    const say = (status, type, body) => {
      // Never kept, so that a reload always shows what is on the disk now.
      res.writeHead(status, { 'content-type': type, 'content-length': body.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const no = (status, text) => say(status, TYPES['.txt'], Buffer.from(text + '\n'));
    // Any website could give this address a name of its own, and read our files under it.
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host)) return no(403, 'Only for this computer.');
    if (req.method !== 'GET' && req.method !== 'HEAD') return no(405, 'You can only look here, not touch.');
    const found = find(req.url);
    if (!found) return no(404, 'There is nothing at this address. The game is on the front page.');
    say(200, found.type, found.body);
  });

  const addressOf = (port) => 'http://' + HERE + ':' + port + '/';
  const browse = (port) => {
    if (!open) return;
    const windows = process.platform === 'win32' || /microsoft/i.test(os.release()); // or Linux inside Windows
    const program = windows ? 'cmd.exe' : process.platform === 'darwin' ? 'open' : process.platform === 'android' ? 'termux-open-url' : 'xdg-open';
    child.spawn(program, (windows ? ['/c', 'start', '""'] : []).concat(addressOf(port)), { stdio: 'ignore', detached: true, windowsVerbatimArguments: true, windowsHide: true })
      .on('error', () => console.log('  Open that address in your browser.'))
      .unref();
  };

  let tries = 0;
  server.on('error', (error) => {
    // Taken by another program, or (EACCES) set aside by the system, which Windows does with whole blocks of ports.
    if ((error.code !== 'EADDRINUSE' && error.code !== 'EACCES') || tries > 20) throw error;
    tries++;
    server.listen(tries > 20 || first + tries > 65535 ? 0 : first + tries, HERE);
  });
  server.on('listening', () => {
    const port = server.address().port;
    console.log('\n  London Simulator is open: ' + addressOf(port) + '\n  Keep this window open while you play. Ctrl+C ends it.\n');
    browse(port);
  });

  // Ended on purpose: the starters must not take it for a mistake.
  ['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => process.exit(0)));

  // A second double click must not end up at another address, where the browser knows nothing of the life one has there.
  const running = !open ? Promise.resolve(false)
    : fetch(addressOf(first), { signal: AbortSignal.timeout(1000) }).then((r) => r.text()).then((page) => page.indexOf('<title>London Simulator<') >= 0, () => false);
  running.then((already) => {
    if (!already) return server.listen(first, HERE);
    console.log('\n  London Simulator is open already: ' + addressOf(first) + '\n');
    browse(first);
  });
}
