// Every sound and tune of the game as a handful of recordings for Roblox, and a table that says where in them each one lies.
//
//   node tools/roblox/sounds.mjs              makes the recordings in sounds/ and their table anew. Needs Playwright and ffmpeg, and
//                                             only has to be done after a change in client/audio/{sounds,tunes}.js: they are in the repository
//   node tools/roblox/sounds.mjs --studio     lays them where Roblox Studio on this computer finds them, without uploading anything
//
// Why so few files: Roblox takes 100 uploads in 30 days from people without an ID check (https://create.roblox.com/docs/audio/assets), and
// the game has nearly 300 takes. So many of them lie one behind the other in one recording, and place/sounds.luau plays its piece of it.
// What wet blows sound like is a recording of its own: if Roblox ever refuses that one, everything else is still there.
//
// Nothing here is recorded from anywhere: all of it is made by our own code, in the browser, through tools/audio.html.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from '../../client/audio/sounds.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
export const FOLDER = path.join(HERE, 'sounds');
export const RATE = 44100;
const GAP = 0.15; // seconds of silence between two sounds: a player that stops a little late hears nothing of the next one
const LAP = 0.1; // seconds that a loop goes on before its beginning and after its end, for a player that turns back a little late

/** The recording a sound goes into, by the first word of its name. Whatever is not listed belongs to the fight. */
const CONTACT = ['hit', 'sever', 'injury', 'butt', 'die', 'down', 'winded', 'splat', 'drip', 'flesh', 'bone', 'cloth'];
const PLACES = ['air', 'loop', 'far', 'cue', 'splash', 'step', 'chip', 'town', 'fox', 'crowd'];
export function fileOf(key) {
  const [word] = key.split('.');
  if (key === 'loop.wind' || key === 'loop.heart') return 'fight';
  return CONTACT.includes(word) ? 'contact' : PLACES.includes(word) ? 'places' : 'fight';
}

/** What has to be made: { file: [{ key, v, loop }] }. The tunes come as a whole, in stereo: sudden death is the fight tune pushed. */
export function wanted() {
  const files = { fight: [], contact: [], places: [], title: [{ key: 'title', track: true, v: 0, loop: true }], music: [{ key: 'fight', track: true, v: 0, loop: true }, { key: 'sudden', track: true, v: 0, loop: true }] };
  for (const [key, spec] of Object.entries(SOUNDS)) for (let v = 0; v < (spec.loop ? 1 : spec.n); v++) files[fileOf(key)].push({ key, v, loop: !!spec.loop });
  return files;
}

/** Runs in the browser. One recording as { data: base64 of 16 bit samples, places: [[start, seconds], ...] }. */
async function record({ list, stereo, RATE: rate, GAP: gap, LAP: lap }) {
  const { mixTrack } = await import('/tools/wav.js');
  const { bank } = globalThis.bench;
  const buffers = [];
  for (const { key, v, track } of list) buffers.push(track ? await mixTrack(key, bank.get(key === 'title' ? 'tune.title' : 'tune.fight')) : bank.get(key)[v]);
  const places = [];
  let at = gap;
  for (const [i, b] of buffers.entries()) {
    const own = list[i].loop ? lap : 0;
    places.push([at + own, b.duration]);
    at += own * 2 + b.duration + gap;
  }
  const ctx = new OfflineAudioContext(stereo ? 2 : 1, Math.ceil(at * rate), rate);
  buffers.forEach((b, i) => {
    const src = ctx.createBufferSource();
    src.buffer = b;
    // Made at a low sample rate, a sound has nothing above half of it but ghosts: taken off as in client/audio/desk.js.
    const clean = ctx.createBiquadFilter();
    clean.Q.value = -3;
    clean.frequency.value = Math.min(20000, b.sampleRate * 0.45);
    src.connect(clean).connect(ctx.destination);
    const [start, seconds] = places[i];
    if (list[i].loop) {
      src.loop = true;
      src.start(start - lap, b.duration - lap);
      src.stop(start + seconds + lap);
    } else src.start(start);
  });
  const made = await ctx.startRendering();
  const channels = Array.from({ length: made.numberOfChannels }, (_, c) => made.getChannelData(c));
  const out = new Int16Array(made.length * channels.length);
  for (let i = 0, o = 0; i < made.length; i++) for (const x of channels) out[o++] = Math.round(Math.max(-1, Math.min(1, x[i])) * 32767);
  let text = '';
  const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { data: btoa(text), places };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
async function make() {
  const require = createRequire(import.meta.url);
  const from = [ROOT, spawnSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' }).stdout.trim()];
  const { chromium } = require(require.resolve('playwright', { paths: from }));
  const server = createServer((q, r) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    const there = file.startsWith(ROOT) && existsSync(file) && path.extname(file);
    r.writeHead(there ? 200 : 404, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    r.end(there ? readFileSync(file) : '');
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  const temp = mkdtempSync(path.join(os.tmpdir(), 'sounds-'));
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/audio.html`);
    await page.waitForFunction(() => globalThis.bench, null, { timeout: 30000 });
    await page.evaluate(() => globalThis.bench.all());
    mkdirSync(FOLDER, { recursive: true });
    const before = existsSync(path.join(FOLDER, 'table.json')) ? JSON.parse(readFileSync(path.join(FOLDER, 'table.json'), 'utf8')) : { files: {} };
    const table = { files: {}, takes: {}, tracks: {} };
    for (const [file, list] of Object.entries(wanted())) {
      const stereo = list[0].track === true;
      const { data, places } = await page.evaluate(record, { list, stereo, RATE, GAP, LAP });
      const pcm = Buffer.from(data, 'base64');
      const channels = stereo ? 2 : 1;
      const seconds = pcm.length / 2 / channels / RATE;
      const from = createHash('sha256').update(pcm).digest('hex').slice(0, 12);
      const ogg = path.join(FOLDER, `${file}.ogg`);
      if (before.files[file]?.from !== from || !existsSync(ogg)) {
        const raw = path.join(temp, `${file}.raw`);
        writeFileSync(raw, pcm);
        const { status, stderr } = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', String(channels), '-i', raw, '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libvorbis', '-q:a', stereo ? '3' : '4', ogg]);
        if (status !== 0) throw new Error(`ffmpeg: ${stderr}`);
      }
      table.files[file] = { from, seconds: +seconds.toFixed(3) };
      list.forEach(({ key, track, loop }, i) => {
        const place = places[i].map((v) => +v.toFixed(4));
        if (track) table.tracks[key] = { file, at: place };
        else (table.takes[key] ||= { file, ...(loop ? { loop } : {}), at: [] }).at.push(place);
      });
      console.log(`${file}.ogg  ${seconds.toFixed(1)} s  ${(readFileSync(ogg).length / 1024).toFixed(0)} kB  ${list.length} takes`);
    }
    const lines = (o) => Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
    writeFileSync(path.join(FOLDER, 'table.json'), `{\n${Object.entries(table).map(([k, v]) => `  ${JSON.stringify(k)}: {\n${lines(v)}\n  }`).join(',\n')}\n}\n`);
  } finally {
    await browser.close();
    server.close();
    rmSync(temp, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- for the place

/** Where Studio looks for `rbxasset://sounds/london/...`: beside its own sounds. An update of Studio brings a new folder: then once more. */
const INSIDE = 'london';
/** Every Roblox Studio on this computer, the newest last: where its sounds lie, and what starts it (https://create.roblox.com/docs/studio/cli). */
export function studios() {
  const list = [];
  for (const home of [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
    const versions = home && path.join(home, 'Roblox', 'Versions');
    if (!versions || !existsSync(versions)) continue;
    for (const v of readdirSync(versions)) {
      const program = path.join(versions, v, 'RobloxStudioBeta.exe');
      if (existsSync(program)) list.push({ sounds: path.join(versions, v, 'content', 'sounds'), program, made: statSync(program).mtimeMs });
    }
  }
  for (const home of ['/Applications', path.join(os.homedir(), 'Applications')]) {
    const program = path.join(home, 'RobloxStudio.app');
    const sounds = path.join(program, 'Contents', 'Resources', 'content', 'sounds');
    if (existsSync(sounds)) list.push({ sounds, program, made: statSync(program).mtimeMs });
  }
  return list.sort((a, b) => a.made - b.made);
}
function toStudio() {
  const list = studios();
  if (!list.length) throw new Error('Roblox Studio was not found on this computer.');
  for (const { sounds } of list) {
    mkdirSync(path.join(sounds, INSIDE), { recursive: true });
    for (const f of readdirSync(FOLDER)) if (f.endsWith('.ogg')) copyFileSync(path.join(FOLDER, f), path.join(sounds, INSIDE, f));
    console.log(`laid into ${path.join(sounds, INSIDE)}`);
  }
}

const short = (v) => String(+v.toFixed(4));
/**
 * The table as a ModuleScript for place/sounds.luau. ids: what has been uploaded, as { fight: 123, ... } (`sounds` in assets.json). What has
 * no number yet is looked for in Studio's own folder, where --studio lays it.
 */
export function soundtable(ids = {}) {
  const { files, takes, tracks } = JSON.parse(readFileSync(path.join(FOLDER, 'table.json'), 'utf8'));
  const place = ([from, long]) => `{ ${short(from)}, ${short(from + long)} }`;
  const entry = ([key, t]) => `\t\t["${key}"] = { file = "${t.file}"${t.loop ? ', loop = true' : ''}, ${t.at.map(place).join(', ')} },`;
  return ['-- Written by tools/roblox/sounds.mjs: which recording each sound lies in, and from which second to which. sounds.luau reads it.', 'return {', '\tfiles = {',
    ...Object.keys(files).map((f) => `\t\t${f} = "${ids[f] ? `rbxassetid://${ids[f]}` : `rbxasset://sounds/${INSIDE}/${f}.ogg`}",`), '\t},', '\ttakes = {', ...Object.entries(takes).map(entry), '\t},', '\ttracks = {',
    ...Object.entries(tracks).map(([key, t]) => `\t\t${key} = { file = "${t.file}", ${place(t.at)} },`), '\t},', '}', ''].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--studio')) await make();
  else {
    try {
      toStudio();
    } catch (e) {
      console.error(e.message);
      process.exitCode = 1;
    }
  }
}
