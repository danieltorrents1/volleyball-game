// Hands out the page and its files, and nothing else. A request is only ever looked up in a list made by reading the
// folders, never turned into a path, so there is no way out of them. Hidden files and links are not on the list.
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const squeeze = promisify(gzip);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
};
/** Folders that are public as a whole. */
const FOLDERS = ['client', 'shared'];
/** Browsers ask for these at the top of a site, whatever the page says. They live in client/. */
const TOP_LEVEL = /^(favicon|manifest|icon|apple-touch-icon)[\w-]*\.(ico|png|svg|webmanifest|json)$/;
/** New files are noticed this often at most, so that asking for things that do not exist stays cheap. */
const RESCAN_MS = 1000;

/** Every address that exists, with the file behind it. */
async function listFiles(root) {
  const files = new Map();
  const walk = async (folder, address) => {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) await walk(file, `${address}/${entry.name}`);
      else if (entry.isFile()) files.set(`${address}/${entry.name}`, file);
      if (entry.isFile() && address === '/client' && TOP_LEVEL.test(entry.name)) files.set(`/${entry.name}`, file);
    }
  };
  for (const name of FOLDERS) await walk(path.join(root, name), `/${name}`);
  files.set('/', path.join(root, 'index.html'));
  files.set('/index.html', path.join(root, 'index.html'));
  return files;
}

/** '/client/ui.js' from '/client/ui.js?v=2', or null if it makes no sense. */
function addressOf(url) {
  try {
    return decodeURIComponent(url.split(/[?#]/)[0]);
  } catch {
    return null;
  }
}

const acceptsGzip = (header = '') => /\bgzip\b(?!\s*;\s*q=0(\.0*)?\s*(,|$))/i.test(header);
const hasTag = (header = '', tag) => header.split(',').some((t) => t.trim() === tag || t.trim() === '*');

/** Short answers for people who took a wrong turn. */
function say(req, res, status, text, headers = {}) {
  const body = `${text}\n`;
  res.writeHead(status, { 'content-type': TYPES['.txt'], 'content-length': Buffer.byteLength(body), ...headers });
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** Returns an async request handler that serves index.html, client/ and shared/ from `root`. */
export function staticFiles(root) {
  const cache = new Map(); // file -> { stamp, ready }: contents, and compressed contents, as they were at `stamp`
  let files = new Map();
  let scanned = -Infinity;
  let scanning = null;

  async function find(address) {
    if (!files.has(address) && performance.now() - scanned > RESCAN_MS) {
      scanning ??= listFiles(root).finally(() => (scanning = null));
      files = await scanning;
      scanned = performance.now();
    }
    return files.get(address);
  }

  async function read(file) {
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const plain = await readFile(file);
    const small = type.includes('charset') ? await squeeze(plain, { level: 9 }) : null;
    return { type, plain, small: small && small.length < plain.length ? small : null };
  }

  async function load(file) {
    const { mtimeMs, size } = await stat(file);
    const stamp = `${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}`;
    let entry = cache.get(file);
    if (entry?.stamp !== stamp) {
      // Keeping the promise means that eight phones asking at once still only read and compress it once.
      entry = { stamp, ready: read(file) };
      cache.set(file, entry);
      entry.ready.catch(() => cache.delete(file));
    }
    return { tag: `W/"${stamp}"`, ...(await entry.ready) };
  }

  return async function serve(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return say(req, res, 405, 'You can only look here, not touch.', { allow: 'GET, HEAD', connection: 'close' });
    }
    const file = await find(addressOf(req.url));
    const found = file && (await load(file).catch((error) => (error.code === 'ENOENT' ? null : Promise.reject(error))));
    if (!found) return say(req, res, 404, 'There is nothing at this address. The game is on the front page.');

    const { tag, type, plain, small } = found;
    const headers = { etag: tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
    if (small) headers.vary = 'accept-encoding';
    if (hasTag(req.headers['if-none-match'], tag)) return res.writeHead(304, headers).end();
    const body = small && acceptsGzip(req.headers['accept-encoding']) ? small : plain;
    if (body === small) headers['content-encoding'] = 'gzip';
    res.writeHead(200, { ...headers, 'content-type': type, 'content-length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
}
