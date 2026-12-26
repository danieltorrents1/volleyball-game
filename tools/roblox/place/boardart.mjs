// Makes the sheet of small pictures for the boards of the streets on Roblox (boardart.luau): signs, food, clothes on their hangers, things and the faces of whoever belongs to
// the town, exactly as the page draws them (client/street/pictures.js). Run it again when one of them changes. It needs Playwright, like tools/shot.mjs.
//
//   node tools/roblox/place/boardart.mjs [sheet.png]     the picture as well, for whoever wants to upload it: see Art.id in what it writes
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { THINGS } from '../../../shared/life.js';
import { PLACES } from '../../../shared/town.js';
import { keeperOf } from '../../../shared/blocks.js';
import { REGULARS } from '../../../shared/regulars.js';
import { PIECES } from '../../../shared/wear.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../../..');
const PX = 56; // as wide as a picture is on a good screen
const ACROSS = 14;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

const icon = (kind, id, more = {}) => ({ kind, id, color: '', skin: 0, wear: null, ...more });
/** Everybody whose face is always the same: the keepers and the regulars. */
const faces = new Map();
for (const f of [...PLACES.map(keeperOf).filter((f) => f !== null), ...REGULARS.map((r) => ({ hat: r.hat, color: r.color, skin: r.skin }))]) faces.set(`${f.hat}/${f.color}/${f.skin}`, icon('face', f.hat, { color: f.color, skin: f.skin }));
const things = [...THINGS.map((t) => t.key), 'knife', 'fists', 'pair'];

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
}
const server = createServer(async (req, res) => {
  try {
    const p = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: ACROSS * PX, height: 16 * PX }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
// The page itself and not the bench: only there people wear what they wear and armour has pictures.
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug`);
await page.waitForFunction(() => window.game?.ui && !document.getElementById('loading'), null, { timeout: 90000 });
await page.waitForTimeout(4000);

/** Lays the pictures out side by side with nothing behind them, and says what lies where. */
const cells = await page.evaluate(async ({ PX, ACROSS, things, faces, pieces }) => {
  const { pictureOf, SHEET } = await import('/client/street/pictures.js');
  const { ui } = window.game;
  const plain = (kind, id) => ({ kind, id, color: '', skin: 0, wear: null });
  const list = [];
  for (const kind of ['sign', 'food', 'body']) for (const id of SHEET[kind]) list.push([`${kind}/${id}`, plain(kind, id), true]);
  for (const id of things) list.push([`thing/${id}`, plain('thing', id), SHEET.thing.includes(id)]);
  for (const f of faces) list.push([`face/${f.id}/${f.color}/${f.skin}`, f, false]);
  // Many pieces are cut alike: one picture for all of them, white, so that it takes the colour of each.
  const cuts = {};
  for (const { key, cut } of pieces) {
    if (cuts[cut] === undefined) {
      cuts[cut] = key;
      list.push([`wear/${key}`, { ...plain('wear', key), color: '#ffffff' }, true]);
    }
  }
  const style = document.createElement('style');
  style.textContent = `html, body { background: none !important; } body > *:not(#art) { opacity: 0 !important; } #art { position: fixed; inset: 0; z-index: 9; display: grid; grid-template-columns: repeat(${ACROSS}, ${PX}px); grid-auto-rows: ${PX}px; color: #fff; }
    #art > span { display: grid; place-items: center; overflow: hidden; } #art svg { width: ${PX - 8}px; height: ${PX - 8}px; } #art canvas { width: ${PX - 2}px !important; height: ${PX - 2}px !important; object-fit: contain; } #art .portrait { --p: ${PX - 2}px; border: 0; } #art .portrait canvas { width: 100% !important; height: 100% !important; }`;
  document.head.append(style);
  const art = document.createElement('div');
  art.id = 'art';
  document.body.append(art);
  for (const [, what] of list) {
    const box = document.createElement('span');
    box.append(pictureOf(ui, what, (key) => pieces.find((p) => p.key === key)?.cut));
    art.append(box);
  }
  return { list: list.map(([key, , white]) => [key, white]), same: pieces.filter((p) => cuts[p.cut] !== p.key).map((p) => [`wear/${p.key}`, `wear/${cuts[p.cut]}`]) };
}, { PX, ACROSS, things, faces: [...faces.values()], pieces: PIECES.map((p) => ({ key: p.key, cut: p.cut })) });
// Clothes come out of files, and those take a moment. A page that is not looked at would not hurry.
await page.waitForTimeout(12000);

const rows = Math.ceil(cells.list.length / ACROSS);
const [w, h] = [ACROSS * PX, rows * PX];
await page.setViewportSize({ width: w, height: h });
await page.waitForTimeout(500);
const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
if (process.argv[2]) await writeFile(process.argv[2], png);
const raw = Buffer.from(await page.evaluate(async (src) => {
  const image = new Image();
  image.src = `data:image/png;base64,${src}`;
  await image.decode();
  const c = document.createElement('canvas');
  [c.width, c.height] = [image.width, image.height];
  const g = c.getContext('2d');
  g.drawImage(image, 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  let s = '';
  for (let i = 0; i < data.length; i += 32768) s += String.fromCharCode(...data.subarray(i, i + 32768));
  return btoa(s);
}, png.toString('base64')), 'base64');
await browser.close();
server.close();

// Lines are white right out to the edges of their square, so that nothing dark shows around them; colours keep six bits, which nobody sees and which halves the file.
cells.list.forEach(([key, white], n) => {
  const [x0, y0] = [(n % ACROSS) * PX, Math.floor(n / ACROSS) * PX];
  for (let y = y0; y < y0 + PX; y++) {
    for (let x = x0; x < x0 + PX; x++) {
      const i = (y * w + x) * 4;
      raw[i + 3] = raw[i + 3] < 6 ? 0 : raw[i + 3] & 0xfc | 3;
      for (let c = 0; c < 3; c++) raw[i + c] = white && !key.startsWith('wear') ? 255 : raw[i + 3] === 0 ? (white ? 255 : 0) : raw[i + c] & 0xfc | 3;
    }
  }
});
for (let i = cells.list.length * PX * PX * 4; i < raw.length; i++) if (i % 4 === 3 && Math.floor(Math.floor(i / 4) / w) >= rows * PX) raw[i] = 0;
const text = zlib.zstdCompressSync(raw, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19 } }).toString('base64');

await writeFile(path.join(HERE, 'boardart.luau'), `--!nonstrict
-- The small pictures of the boards of the streets, all on one sheet. Written by tools/roblox/place/boardart.mjs from the pictures of the page: do not change it here.
local AssetService = game:GetService("AssetService")
local EncodingService = game:GetService("EncodingService")

--- id: once the sheet has been uploaded as a picture, its number, "rbxassetid://..." Then nobody needs leave to make pictures at run time.
local Art = { id = "" }

local PX, ACROSS, WIDE, HIGH = ${PX}, ${ACROSS}, ${w}, ${h}
--- What lies on it, line by line. + are lines that take whatever colour they are given.
local LIST = "${cells.list.map(([key, white]) => `${key}${white ? '+' : ''}`).join(' ')}"
--- Clothes that are cut alike share a picture.
local SAME = "${cells.same.map((s) => s.join('=')).join(' ')}"
local SHEET = "${text}"

local made: any = nil

--- { image, size, cells = { ["sign/purse"] = { x, y, may it be coloured? } } }, or nil where Roblox does not allow pictures to be made.
function Art.sheet(): any
	if made ~= nil then
		return made or nil
	end
	made = false
	local done, image = pcall(function()
		if Art.id ~= "" then
			return Content.fromUri(Art.id)
		end
		local pixels = EncodingService:DecompressBuffer(EncodingService:Base64Decode(buffer.fromstring(SHEET)), Enum.CompressionAlgorithm.Zstd)
		local size = Vector2.new(WIDE, HIGH)
		local picture = AssetService:CreateEditableImage({ Size = size })
		picture:WritePixelsBuffer(Vector2.zero, size, pixels)
		return Content.fromObject(picture)
	end)
	if not done then
		warn(\`The boards go without their small pictures: {image}\`)
		return nil
	end
	local cells, n = {}, 0
	for key in string.gmatch(LIST, "%S+") do
		local white = string.sub(key, -1) == "+"
		cells[if white then string.sub(key, 1, -2) else key] = { (n % ACROSS) * PX, (n // ACROSS) * PX, white }
		n += 1
	end
	for one, other in string.gmatch(SAME, "(%S+)=(%S+)") do
		cells[one] = cells[other]
	end
	made = { image = image, size = PX, cells = cells }
	return made
end

return Art
`);
console.log(`${cells.list.length} pictures on ${w} x ${h}, ${cells.same.length} pieces share one; ${Math.round(text.length / 1000)} kB of text`);
