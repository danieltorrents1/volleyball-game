// The boards of the streets on the stand-in for Roblox, without the rest of the place: for test/boards-place.test.js, and to look at them without Studio.
//
//   node tools/roblox/place/boards.mjs <out.png> [--size 1366x768] [--touch] [--letters 1.3] [--scenes tools,laces,phone-work,call]
//
// The scenes are those of tools/street-scenes.js: the real rules with somebody in them who has a bit of everything. What boards.luau puts on the screen is drawn from its
// frames and labels, so shapes, places, words and colours are right; the letters are others than Roblox's, and a little wider. The pictures need Playwright, like tools/shot.mjs.
import { createRequire } from 'node:module';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { boardsOf, linesOf } from '../../../shared/boards.js';
import { Bench } from '../../street-scenes.js';
import { MODULES, everything } from '../translate.mjs';
import { stage } from './stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const thing = (cls, name, props = {}, kids = []) => ({ class: cls, name, props, kids });
const script = (cls, name, Source) => thing(cls, name, { Source });
const own = (name) => script('ModuleScript', name, readFileSync(path.join(HERE, `${name}.luau`), 'utf8'));

/** What a player's script has to do for the boards: make them, pass on what is pressed. */
const CLIENT_SCRIPT = `
local Place = game:GetService("ReplicatedStorage"):WaitForChild("Place")
local gui = game:GetService("Players").LocalPlayer:WaitForChild("PlayerGui")
MOCK.pressed, MOCK.heard = {}, {}
MOCK.boards = require(Place.boards).new(gui, {
	press = function(act) table.insert(MOCK.pressed, act) end,
	sound = function(name) table.insert(MOCK.heard, name) end,
})`;

/** Plain data as the translated code has it: lists start at 0, and null is nothing. */
export function luau(v) {
  if (v === null || v === undefined) return 'nil';
  if (Array.isArray(v)) return `{ ${v.map((x, i) => `[${i}] = ${luau(x)}`).join(', ')} }`;
  if (typeof v === 'object') return `{ ${Object.entries(v).map(([k, x]) => `[${JSON.stringify(k)}] = ${luau(x)}`).join(', ')} }`;
  return typeof v === 'string' ? JSON.stringify(v) : String(v);
}

/** Opens the drawer for one player. show(boards, lines) puts them on the screen, seen() gives everything that is on it then, in the order in which it is drawn. */
export async function opened({ size = [1366, 768], touch = false, notch = 0, letters = 1, mirror = false, art = true, refuse = {} } = {}) {
  const shared = Object.entries(everything(MODULES, [])).map(([name, text]) => script('ModuleScript', name, text));
  const client = mirror ? CLIENT_SCRIPT.replace('sound =', 'mirror = function(at) MOCK.glass = { at = at, show = function(self, outfit, near) self.near = near end, turn = function(self, by) self.by = by end, destroy = function(self) self.gone = true end }; return MOCK.glass end,\n\tsound =') : CLIENT_SCRIPT;
  const st = await stage([
    thing('ReplicatedStorage', 'ReplicatedStorage', {}, [thing('Folder', 'Shared', {}, shared), thing('Folder', 'Place', {}, [own('parts'), own('boards'), ...(art ? [own('boardart')] : [])])]),
    thing('StarterPlayer', 'StarterPlayer', {}, [thing('StarterPlayerScripts', 'StarterPlayerScripts', {}, [script('LocalScript', 'Client', client)])]),
  ], { refuse });
  st.run(`MOCK.letters = ${letters}; WORLD = MOCK.join({ name = "Ali", size = { ${size[0]}, ${size[1]} }, touch = ${touch}, notch = ${notch} }); MOCK.pass(0.1)`);
  st.show = (boards, lines) => st.run(`BOARDS, LINES = ${luau(boards)}, ${luau(lines)}; MOCK.boards:show(BOARDS, LINES)`);
  // Whoever wants bigger letters gets them from Roblox, without a word to the script.
  st.seen = () => st.get('return MOCK.screens(WORLD)').map((q) => (q.text ? { ...q, high: q.high * letters } : q));
  /** The sheet of small pictures as { w, h, data }: four bytes a dot. */
  st.sheet = () => {
    const got = st.run('local s = MOCK.boards.sheet; if s == nil then return nil end; local p = MOCK.pixelsOf(s.image); return p[1], p[2], p[3]');
    return got && { w: got[0], h: got[1], data: Buffer.from(got[2].bytes) };
  };
  return st;
}

/** What a scene of the bench shows: { boards, lines }. */
export function sceneOf(name) {
  const bench = new Bench();
  bench.show(name);
  return JSON.parse(JSON.stringify({ boards: boardsOf(bench.see), lines: linesOf(bench.see) }));
}

const rgb = (hex, clear) => {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${1 - clear})`;
};
const safe = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const ALONG = { Left: 'flex-start', Center: 'center', Right: 'flex-end' };

/** One screen as HTML. */
function html(list, [w, h], name, sheet) {
  const pieces = list.map((q) => {
    const [x, y, wide, high] = q.rect;
    const s = [`left:${x}px;top:${y}px;width:${wide}px;height:${high}px`, `background:${rgb(q.color, q.clear)}`, `border-radius:${Math.min(q.round || 0, wide / 2)}px`];
    if (q.within) {
      const [a, b, c, d] = q.within;
      s.push(`clip-path:inset(${Math.max(-4, b - y)}px ${Math.max(-4, x + wide - a - c)}px ${Math.max(-4, y + high - b - d)}px ${Math.max(-4, a - x)}px)`);
    }
    if (q.image) s[1] = `background:url(#sheet#) ${(-q.image[0] * wide) / q.image[2]}px ${(-q.image[1] * wide) / q.image[2]}px/${(sheet.w * wide) / q.image[2]}px auto no-repeat ${q.image[3]};background-blend-mode:multiply;mask:url(#sheet#) ${(-q.image[0] * wide) / q.image[2]}px ${(-q.image[1] * wide) / q.image[2]}px/${(sheet.w * wide) / q.image[2]}px auto no-repeat`;
    if (q.stroke && !q.stroke.text) s.push(`box-shadow:0 0 0 ${q.stroke.width}px ${rgb(q.stroke.color, q.stroke.clear)}`);
    if (q.text) s.push(`color:${rgb(q.ink, q.faint)};font:${/Black|ExtraBold/.test(q.font) ? 800 : /Bold/.test(q.font) ? 700 : 500} ${q.high * 0.84}px/${q.high}px Inter,Arial;justify-content:${ALONG[q.across]};text-align:${q.across.toLowerCase()};white-space:${q.wrap ? 'pre-wrap' : 'pre'}`);
    return `<div style="${s.join(';')}">${q.text ? `<span>${safe(q.text)}</span>` : ''}</div>`;
  });
  return `<figure><figcaption>${name}</figcaption><section style="width:${w}px;height:${h}px">${pieces.join('')}</section></figure>`;
}

/** Draws screens side by side: [{ name, list, size }]. */
export async function picture(screens, out, across = 1400, sheet = null) {
  const require = createRequire(import.meta.url);
  let playwright;
  try {
    playwright = require('playwright');
  } catch {
    playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
  }
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width: across, height: 400 } });
  await page.setContent(`<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:#777;display:flex;flex-wrap:wrap;gap:8px;padding:4px;font:12px Arial}figure{margin:0}section{position:relative;overflow:hidden;background:linear-gradient(#8f97a3,#5b626c 60%,#4b4f55)}section div{position:absolute;display:flex;align-items:center}</style>${screens.map((s) => html(s.list, s.size, s.name, sheet)).join('')}`.replaceAll('url(#sheet#)', 'var(--sheet)'));
  if (sheet) await page.evaluate(async ({ w, h, data }) => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [w, h];
    c.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(data), (x) => x.charCodeAt(0)), w, h), 0, 0);
    document.body.style.setProperty('--sheet', `url(${c.toDataURL()})`);
  }, { ...sheet, data: sheet.data.toString('base64') });
  await page.screenshot({ path: out, fullPage: true, ...(out.endsWith('.jpg') ? { quality: 82, type: 'jpeg' } : {}) });
  await browser.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [out, ...rest] = process.argv.slice(2);
  const o = {};
  for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] === undefined ? true : rest[++i];
  if (!out) throw new Error('Where to? node tools/roblox/place/boards.mjs <out.png>');
  const size = (o.size || '1366x768').split('x').map(Number);
  const names = (o.scenes || 'doner,tools-picked,norf,vintage-tops,laces,gym,garage,quid,barber,cage,tin,shelf,rail,bed,phone,phone-work,phone-crewed,phone-things,phone-news,person,talk,call,asked,floored,over,job').split(',');
  const st = await opened({ size, touch: o.touch === true, letters: Number(o.letters || 1) });
  const screens = [];
  const { inset, notch } = st.get('return MOCK.look(WORLD)');
  for (const name of names) {
    const { boards, lines } = sceneOf(name);
    st.show(boards, lines);
    let list = st.seen().map((q) => ({ ...q, rect: [q.rect[0] + notch, q.rect[1] + inset, q.rect[2], q.rect[3]], ...(q.within ? { within: [q.within[0] + notch, q.within[1] + inset, q.within[2], q.within[3]] } : {}) }));
    // A board at the side is shown without the rest of the street.
    if (o.crop && boards.length === 1 && boards[0].where === 'side') {
      const [x, y, w, h] = list.find((q) => q.name === boards[0].key).rect;
      list = list.map((q) => ({ ...q, rect: [q.rect[0] - x + 4, q.rect[1] - y + 4, q.rect[2], q.rect[3]], ...(q.within ? { within: [q.within[0] - x + 4, q.within[1] - y + 4, q.within[2], q.within[3]] } : {}) }));
      screens.push({ name, list, size: [w + 8, h + 8] });
    } else screens.push({ name, list, size });
  }
  if (st.errors().length > 0) console.log(st.errors());
  await picture(screens, out, Number(o.across || 1400), st.sheet());
}
