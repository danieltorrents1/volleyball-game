// Writes the game as a place for Roblox Studio: a double click opens the file, and Play starts a fight.
//
//   node tools/roblox/place.mjs <out.rbxlx> [--map estate] [--bots 3] [--level 1] [--arms all] [--gore mild]
//   node tools/roblox/place.mjs <out.rbxlx> --town                the open streets instead: Camlock for everybody on the server, with saving (place/camlock.luau)
//   ... [--people all] [--weapons all] [--px 512]                 which real models go in (all, none, or a list: hood,cap), and how wide their pictures are
//   ... [--wear none]                                             the streets without the clothes from the shops, which cannot be published yet: docs/ROBLOX-BUILD.md, "Publishing"
//   node tools/roblox/place.mjs --folder <folder> [the same]      a project for Rojo instead: one file for every script
//
// It needs nothing from the internet and nothing has to be uploaded first. What goes in: everything translate.mjs makes from shared/ and
// client/, the scripts of this place in tools/roblox/place/, and the real people and weapons as numbers (pack.mjs). Until those are
// unpacked, and wherever Roblox refuses one, people and weapons are put together from plain parts, as places are.
// How to try it, and what one should see: docs/ROBLOX.md, "The first evening".
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_LEVELS, MAX_PLAYERS } from '../../shared/constants.js';
import { MAPS } from '../../shared/maps.js';
import { ARMOURY } from '../../shared/weapons.js';
import { known, pack } from './pack.mjs';
import { soundtable } from './sounds.mjs';
import { packWear } from './tailor.mjs';
import { outOfDate, packTown } from './town.mjs';
import { CLIENT, MODULES, everything } from './translate.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OWN = path.join(HERE, 'place');
const REFERENCE = JSON.parse(readFileSync(path.join(OWN, 'reference.json'), 'utf8'));
/** Studio takes no script that is longer: https://devforum.roblox.com/t/3928089 */
const LONGEST = 199999;
/** Scripts of the place that both sides or the player's side fetch with require(). */
const PARTS = ['wire', 'parts', 'report', 'pack', 'tailor', 'people', 'arms', 'wounds', 'body', 'armoury', 'shade', 'trainers', 'folk', 'scenery', 'homes', 'bronze', 'shows', 'arena', 'drops', 'hands', 'fightscreen', 'screen', 'sounds'];

/** What the open streets need besides: a part for both sides, and scripts that nobody but the server may ever see. */
const TOWN = { both: ['streetwire', 'boards', 'boardart', 'glass', 'paper', 'controls', 'hud', 'signs', 'passers'], server: ['keep', 'forget'], settings: { town: true, crowd: 16 } };

/** Which real models go in: everybody and everything (null), with pictures as wide as the page has them on a weak machine. */
export const MODELS = { people: null, weapons: null, px: 512 };
export const DEFAULTS = { map: 'estate', bots: 3, level: 1, mode: 'last', target: 3, arms: 'all', kit: 'none', gore: 'mild' };

// ---------------------------------------------------------------- what is in the place

const own = (name) => readFileSync(path.join(OWN, `${name}.luau`), 'utf8');
const script = (cls, name, source) => ({ class: cls, name, props: { Source: fit(name, source) }, kids: [] });
const thing = (cls, name, props = {}, kids = []) => ({ class: cls, name, props, kids });

/** "]]>" would end the wrapping in which a script lies in the file. In Luau a space there changes nothing. */
function fit(name, source) {
  const text = source.replaceAll(']]>', ']] >');
  if (text.length > LONGEST) throw new Error(`${name} has ${text.length} characters, but a script in Roblox takes ${LONGEST}: split the module it is made from.`);
  return text;
}

const luau = (v) => (Array.isArray(v) ? `{ ${v.map(luau).join(', ')} }` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k} = ${luau(x)}`).join(', ')} }` : JSON.stringify(v));

/** What is published stands ready with its pictures: no script may put the number of a picture into a SurfaceAppearance. mode: how its alpha is meant. */
const look = ({ name, ...maps }, mode) => thing('SurfaceAppearance', name, {
  AlphaMode: mode,
  ...Object.fromEntries(Object.entries({ color: 'ColorMap', rough: 'RoughnessMap', metal: 'MetalnessMap', glow: 'EmissiveMaskContent' }).filter(([k]) => maps[k]).map(([k, prop]) => [prop, `rbxassetid://${maps[k]}`])),
});

/** The folder with the looks of people and weapons that are published: `looks` of pack() in pack.mjs. */
export const looksFolder = (looks) => thing('Folder', 'Looks', {}, looks.map((l) => look(l, l.name === 'arms' ? 'Opaque' : 'TintMask')));

/** The folder with what packTown() of town.mjs gave: its scripts, and beside them the looks whose pictures are published. */
export const townFolder = ({ scripts, looks }) => thing('Folder', 'Town', {}, [
  ...scripts.map(([name, text]) => script('ModuleScript', name, text)),
  ...looks.map((l) => look(l, / shine$/.test(l.name) ? 'Opaque' : 'Transparency')),
]);

/** The small pictures of the boards. Once publish.luau has uploaded their sheet only its number goes in; it is known by what is on it. */
export function boardart(assets = known()) {
  const text = own('boardart');
  const [line, sheet] = /^local SHEET = "([^"]*)"$/m.exec(text);
  const key = createHash('sha256').update(sheet).digest('hex').slice(0, 16);
  const id = assets.boards?.[key];
  return text.replace('local Art = { id = "" }', `local Art = { id = "${id ? `rbxassetid://${id}` : ''}", key = "${key}" }`).replace(line, id ? 'local SHEET = ""' : line);
}

/**
 * The whole place as a tree: { class, name, props, kids }. packed: what pack() of pack.mjs gave; without it everybody stays put together from plain parts.
 * town: what packTown() of town.mjs gave; without it the open streets stay the plain boxes of their map.
 */
export function tree(settings = {}, packed = null, town = null) {
  const s = { ...DEFAULTS, ...settings };
  const shared = Object.entries(everything(MODULES, CLIENT)).map(([name, text]) => script('ModuleScript', name, text));
  const packedFor = (who) => packed.scripts.filter(([, , side]) => side === who).map(([name, text]) => script('ModuleScript', name, text));
  const words = `-- What place.mjs was asked for. Change it here and press Play again, or write the file anew.\nreturn ${luau(s)}\n`;
  return [
    thing('Workspace', 'Workspace', { StreamingEnabled: false, FallenPartsDestroyHeight: -50000 }),
    // No character of Roblox's own comes in: the people are ours, and so are camera and controls.
    thing('Players', 'Players', { CharacterAutoLoads: false }),
    // After rain, late in the day. arena.luau says the same again when it builds, but the style only a file can set: "Soft" with the
    // quality first means real shadows without the price of "Realistic", and without it blurred blocks of four studs.
    thing('Lighting', 'Lighting', { TimeOfDay: '17:21:00', GeographicLatitude: 51.5, Brightness: 2.2, GlobalShadows: true, LightingStyle: 'Soft', PrioritizeLightingQuality: true }),
    // Brick, concrete and asphalt as Studio has them in every new place. Without this line a file gets those of before 2022, and no script can change that.
    thing('MaterialService', 'MaterialService', { Use2022MaterialsXml: true }),
    // Without this line the file would ask for Roblox's old chat, which has been switched off.
    thing('TextChatService', 'TextChatService', { ChatVersion: 'TextChatService' }),
    thing('ReplicatedStorage', 'ReplicatedStorage', {}, [
      thing('Folder', 'Shared', {}, shared),
      thing('Folder', 'Place', {}, [...PARTS.concat(s.town ? TOWN.both : []).map((name) => script('ModuleScript', name, name === 'boardart' ? boardart() : own(name))), script('ModuleScript', 'soundtable', soundtable(known().sounds)), script('ModuleScript', 'settings', words)]),
      // What the players' machines need of the real models: the index and the pictures.
      ...(packed ? [thing('Folder', 'Pack', {}, packedFor('all'))] : []),
      ...(packed?.looks.length ? [looksFolder(packed.looks)] : []),
      thing('Folder', 'Line', {}, [thing('UnreliableRemoteEvent', 'Input'), thing('UnreliableRemoteEvent', 'Picture'), thing('RemoteEvent', 'Say')]),
    ]),
    // Only the server makes the meshes, so nobody waits for their numbers when joining.
    ...(packed || town ? [thing('ServerStorage', 'ServerStorage', {}, [
      ...(packed ? [thing('Folder', 'Pack', {}, packedFor('server'))] : []),
      ...(town ? [townFolder(town)] : []),
    ])] : []),
    thing('ServerScriptService', 'ServerScriptService', {}, [script('Script', 'Server', own(s.town ? 'camlock' : 'server')), ...(s.town ? TOWN.server : []).map((name) => script('ModuleScript', name, own(name)))]),
    thing('StarterPlayer', 'StarterPlayer', { DevComputerMovementMode: 'Scriptable', DevTouchMovementMode: 'Scriptable', EnableMouseLockOption: false, CreateDefaultPlayerModule: false }, [
      thing('StarterPlayerScripts', 'StarterPlayerScripts', {}, [
        script('LocalScript', 'Client', own(s.town ? 'street' : 'client')),
        script('ModuleScript', 'PlayerModule', own('player-module')),
      ]),
    ]),
  ];
}

// ---------------------------------------------------------------- as one file, the way Studio writes it

/** What the reference says about a property of a class or of one it inherits from. */
function kindOf(cls, prop) {
  for (let c = cls; c; c = REFERENCE.classes[c].up) {
    if (!REFERENCE.classes[c]) throw new Error(`${c} is not in reference.json: add it to the list in tools/roblox/place/reference.mjs`);
    const found = REFERENCE.classes[c].props[prop];
    if (found) {
      if (!found[1].includes('s')) throw new Error(`${cls}.${prop} cannot be set in a file`);
      return found[0];
    }
  }
  throw new Error(`${cls} has no property ${prop}`);
}

const safe = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function property(cls, name, v) {
  const kind = kindOf(cls, name);
  const as = (tag, inside) => `<${tag} name="${name}">${inside}</${tag}>`;
  if (kind === 'boolean') return as('bool', v ? 'true' : 'false');
  if (kind === 'float' || kind === 'double' || kind === 'int') return as(kind, v);
  if (kind === 'string') return as('string', safe(v));
  // What would end such a section too early is written like any other text.
  if (kind === 'ProtectedString') return as('ProtectedString', v.includes(']]>') ? safe(v) : `<![CDATA[${v}]]>`);
  if (kind === 'ContentId') return as('Content', `<url>${safe(v)}</url>`);
  if (kind === 'Content') return as('Content', `<uri>${safe(v)}</uri>`);
  if (kind === 'Color3') return as('Color3', v.map((x, i) => `<${'RGB'[i]}>${x}</${'RGB'[i]}>`).join(''));
  if (REFERENCE.enums[kind]) {
    if (!(v in REFERENCE.enums[kind])) throw new Error(`Enum.${kind} has no ${v}`);
    return as('token', REFERENCE.enums[kind][v]);
  }
  throw new Error(`${cls}.${name}: no idea how to write a ${kind}`);
}

export function toXml(roots) {
  let count = 0;
  const item = (t, at) => {
    const tab = '\t'.repeat(at);
    const props = Object.entries({ Name: t.name, ...t.props }).map(([k, v]) => `${tab}\t\t${property(t.class, k, v)}`);
    return [`${tab}<Item class="${t.class}" referent="RBX${count++}">`, `${tab}\t<Properties>`, ...props, `${tab}\t</Properties>`, ...t.kids.map((k) => item(k, at + 1)), `${tab}</Item>`].join('\n');
  };
  return `<roblox version="4">\n\t<Meta name="ExplicitAutoJoints">true</Meta>\n${roots.map((r) => item(r, 1)).join('\n')}\n</roblox>\n`;
}

/** Reads such a file again: strict on purpose, because whatever surprises us here could surprise Studio too. */
export function fromXml(text) {
  let at = 0;
  const skip = () => {
    while (/\s/.test(text[at] || '')) at++;
  };
  const eat = (s) => {
    skip();
    if (!text.startsWith(s, at)) throw new Error(`${s} expected at ${at}: ${text.slice(at, at + 60)}`);
    at += s.length;
  };
  const ahead = (s) => {
    skip();
    return text.startsWith(s, at);
  };
  const plain = (s) => s.replaceAll('&quot;', '"').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&');
  const until = (s) => {
    const end = text.indexOf(s, at);
    if (end < 0) throw new Error(`${s} is missing after ${at}`);
    const piece = text.slice(at, end);
    at = end + s.length;
    return piece;
  };
  const seen = new Set();
  const item = () => {
    eat('<Item ');
    const [, cls, ref] = /^class="(\w+)" referent="(\w+)"$/.exec(until('>'));
    if (seen.has(ref)) throw new Error(`two things are called ${ref}`);
    seen.add(ref);
    const t = { class: cls, name: '', props: {}, kids: [] };
    eat('<Properties>');
    while (!ahead('</Properties>')) {
      eat('<');
      const [, tag, name] = /^(\w+) name="(\w+)"$/.exec(until('>'));
      let v;
      if (text.startsWith('<![CDATA[', at)) {
        at += 9;
        v = until(']]>');
        eat(`</${tag}>`);
      } else {
        v = until(`</${tag}>`);
        v = plain(tag === 'Content' ? /^<(ur[li])>([^<]*)<\/\1>$/.exec(v)[2] : v);
      }
      if (tag === 'bool') v = v === 'true';
      else if (['float', 'double', 'int', 'token'].includes(tag)) v = Number(v);
      else if (tag === 'Color3') v = [...v.matchAll(/<([RGB])>([^<]*)<\/\1>/g)].map((m) => Number(m[2]));
      if (name === 'Name') t.name = v;
      else t.props[name] = v;
    }
    eat('</Properties>');
    while (ahead('<Item ')) t.kids.push(item());
    eat('</Item>');
    return t;
  };
  eat('<roblox version="4">');
  while (ahead('<Meta ')) until('</Meta>');
  const roots = [];
  while (ahead('<Item ')) roots.push(item());
  eat('</roblox>');
  skip();
  if (at !== text.length) throw new Error('something comes after the end');
  return roots;
}

// ---------------------------------------------------------------- as a project for Rojo (https://rojo.space/docs/v7/project-format/)

const NAME = 'London Simulator';
const ENDS = { Script: '.server.lua', LocalScript: '.client.lua', ModuleScript: '.lua' };
/** Written out with their type, so that no version of Rojo has to know the property. */
const EXPLICIT = { boolean: 'Bool', float: 'Float32', double: 'Float64', int: 'Int32', string: 'String', Color3: 'Color3' };

export function toFolder(roots, dir) {
  const main = path.join(dir, 'default.project.json');
  const src = path.join(dir, 'src');
  // Nothing is ever deleted, and nobody else's project written over: what is no longer needed is no longer named in the project.
  if (existsSync(main) ? JSON.parse(readFileSync(main, 'utf8')).name !== NAME : existsSync(dir) && readdirSync(dir).length) throw new Error(`There is something else in ${dir}. Name a new folder.`);
  mkdirSync(dir, { recursive: true });
  const value = (cls, name, v) => {
    const kind = kindOf(cls, name);
    return REFERENCE.enums[kind] ? { Enum: REFERENCE.enums[kind][v] } : EXPLICIT[kind] ? { [EXPLICIT[kind]]: v } : v;
  };
  const known = (name) => name.replace(/Xml$/, ''); // Rojo names a property as Studio shows it
  const about = (t, where) => {
    const o = { $className: t.class };
    const props = Object.entries(t.props).filter(([k]) => k !== 'Source');
    if (props.length) o.$properties = Object.fromEntries(props.map(([k, v]) => [known(k), value(t.class, k, v)]));
    for (const k of t.kids) {
      if (k.props.Source !== undefined) {
        const file = [...where, `${k.name}${ENDS[k.class]}`];
        mkdirSync(path.join(src, ...where), { recursive: true });
        writeFileSync(path.join(src, ...file), k.props.Source);
        o[k.name] = { $path: ['src', ...file].join('/') };
      } else o[k.name] = about(k, [...where, k.name]);
    }
    return o;
  };
  const all = { name: NAME, tree: { $className: 'DataModel' } };
  for (const t of roots) all.tree[t.name] = about(t, [t.name]);
  writeFileSync(main, `${JSON.stringify(all, null, 2)}\n`);
}

// ---------------------------------------------------------------- the command

/** What a script may use without having made it: Luau's own names, then those Roblox adds. Left out on purpose: wait, spawn, delay, tick, _G. */
const GIVEN = new Set(`assert bit32 buffer coroutine debug error getmetatable ipairs math next os pairs pcall print rawequal rawget rawlen rawset require select
  setmetatable string table tonumber tostring type typeof unpack utf8 vector xpcall
  game script workspace task warn time Enum Instance BrickColor CFrame Color3 ColorSequence ColorSequenceKeypoint Content DateTime Font NumberRange NumberSequence
  NumberSequenceKeypoint OverlapParams PhysicalProperties Random Ray RaycastParams Rect Region3 TweenInfo UDim UDim2 Vector2 Vector3`.split(/\s+/));

/** Names that `source` uses and nobody has made: [[line, name], ...]. A slip of the pen in a branch that hardly ever runs would only show when it does. */
export function strangers(lua, source) {
  const found = [];
  for (const [, line, how, name] of lua.dump(source, { optimizationLevel: 0 }).matchAll(/^(\d+): (GETGLOBAL|SETGLOBAL|GETIMPORT) .*\['?(\w+)/gm)) {
    if (how === 'SETGLOBAL' || !GIVEN.has(name)) found.push([+line, name]);
  }
  return found;
}

/**
 * Has Luau itself read every script once. What it does not take, a module with more than 200 names of its own for one, would otherwise
 * only show in the Output window of Studio, over a town in which nothing moves.
 */
export async function readable(roots) {
  const { Lua } = await import('@luau-rs/luau');
  const lua = await Lua.create();
  const go = (t, where) => {
    if (t.props.Source !== undefined) {
      try {
        lua.load(t.props.Source, { name: `=${t.name}` });
      } catch (e) {
        throw new Error(`Roblox could not read ${where}${t.name}, so nothing has been written: ${e.message}`);
      }
      // Packed models are nothing but numbers.
      const [lost] = /^(Pack|Town|Looks)\b/.test(where.split('.').at(-2)) ? [] : strangers(lua, t.props.Source);
      if (lost) throw new Error(`${where}${t.name}, line ${lost[0]}: nobody has made "${lost[1]}", so nothing has been written`);
    }
    t.kids.forEach((k) => go(k, `${where}${t.name}.`));
  };
  roots.forEach((r) => go(r, ''));
}

/** ['a.rbxlx', '--bots', '3'] as { out, folder, settings }, or an error that says what is wrong in plain words. */
export function asked(args) {
  const settings = { ...DEFAULTS };
  const o = { out: null, folder: null, settings, models: { ...MODELS }, wear: true };
  const whole = (name, text, most) => {
    const n = Number(text);
    if (!Number.isInteger(n) || n < 0 || n > most) throw new Error(`--${name} takes a whole number from 0 to ${most}, not ${text}.`);
    return n;
  };
  for (let i = 0; i < args.length; i++) {
    const [, name, joined] = /^--(\w+)(?:=(.*))?$/.exec(args[i]) || [];
    if (!name) {
      if (o.out) throw new Error(`One file at a time: ${o.out} or ${args[i]}?`);
      o.out = args[i];
      continue;
    }
    if (name === 'town') {
      Object.assign(settings, TOWN.settings);
      continue;
    }
    const v = joined ?? args[++i];
    if (v === undefined) throw new Error(`--${name} needs something after it.`);
    if (name === 'folder') o.folder = v;
    else if (name === 'map') {
      if (v !== 'rotate' && !Object.hasOwn(MAPS, v)) throw new Error(`There is no map called ${v}. There are: ${Object.keys(MAPS).join(', ')}, and rotate for a new one every round.`);
      settings.map = v;
    } else if (name === 'bots') settings.bots = whole(name, v, MAX_PLAYERS - 1);
    else if (name === 'level') settings.level = whole(name, v, BOT_LEVELS.length - 1);
    else if (name === 'gore') {
      if (!['off', 'mild', 'real'].includes(v)) throw new Error(`--gore is off (like shop window dummies), mild (blood) or real (blood and what is inside, for adults), not ${v}.`);
      settings.gore = v;
    } else if (name === 'arms') {
      if (!Object.hasOwn(ARMOURY, v)) throw new Error(`There are no arms called ${v}. There are: ${Object.keys(ARMOURY).join(', ')}.`);
      settings.arms = v;
    } else if (name === 'people' || name === 'weapons') o.models[name] = v === 'none' ? [] : v === 'all' ? null : v.split(',');
    else if (name === 'wear') {
      if (!['all', 'none'].includes(v)) throw new Error(`--wear is all or none, not ${v}.`);
      o.wear = v === 'all';
    } else if (name === 'px') {
      if (!['128', '256', '512'].includes(v)) throw new Error(`--px is 128, 256 or 512: how wide the picture of each person is, not ${v}.`);
      o.models.px = Number(v);
    } else throw new Error(`I do not know --${name}. There are --town, --map, --bots, --level, --arms, --gore, --people, --weapons, --wear, --px and --folder.`);
  }
  if (!o.out && !o.folder) throw new Error('node tools/roblox/place.mjs <out.rbxlx> [--map estate] [--bots 3] [--level 1] [--arms all] [--gore mild] [--people all] [--weapons all] [--px 512]   or   --town   or   --folder <folder>');
  if (o.out && !/\.rbxlx$/i.test(o.out)) throw new Error(`Studio only opens the file if its name ends in .rbxlx: ${o.out}.rbxlx?`);
  return o;
}

/** Which state of the project the file comes from: report.luau says it in Studio, so that whoever reads that knows what was played. */
function version() {
  const git = (...words) => execFileSync('git', words, { cwd: HERE, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  try {
    return `${git('log', '-1', '--format=%h of %cs')}${git('status', '--porcelain', '--untracked-files=no', ':/') === '' ? '' : ', changed since'}`;
  } catch {
    return 'unknown'; // no Git, or a folder out of a ZIP
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { out, folder, settings, models, wear } = asked(process.argv.slice(2));
    settings.made = version();
    const real = models.people?.length !== 0 || models.weapons?.length !== 0;
    if (real) console.log('Packing the real people and weapons: about a minute ...');
    const packed = real ? await pack({ ...models, fox: !!settings.town }) : null;
    // In the streets people wear what they have bought, and nobody knows beforehand what that will be.
    const dressed = packed && settings.town && wear;
    if (dressed) packed.scripts.push(...(await packWear({ px: Math.max(256, models.px) })).scripts);
    if (settings.town && outOfDate()) console.log('The town has been changed in the page since it was packed: node tools/roblox/town.mjs brings the changes along (a minute, needs Playwright).');
    const town = settings.town ? packTown() : null;
    const roots = tree(settings, packed, town);
    await readable(roots);
    const scripts = [];
    const count = (t) => {
      if (t.props.Source !== undefined) scripts.push(t.props.Source.length);
      t.kids.forEach(count);
    };
    roots.forEach(count);
    const what = `${scripts.length} scripts, ${Math.round(scripts.reduce((a, b) => a + b, 0) / 1000)} kB; ${settings.town ? `the streets of Camlock, ${settings.crowd} people` : `map ${settings.map}, ${settings.bots} bots (${BOT_LEVELS[settings.level].name})`}; ${packed ? `${Object.keys(packed.note.people).length} real people and ${packed.note.arms ? 'the' : 'no'} real weapons` : 'everybody out of plain parts'}`;
    if (out) {
      mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      writeFileSync(out, toXml(roots));
      console.log(`${path.resolve(out)}: ${what}.\nDouble click it: Studio opens. Then press Play (F5).`);
      const loose = Object.entries({
        'people and weapons': packed && [...Object.keys(packed.note.people), ...['arms', 'fox'].filter((k) => packed.note[k])].some((k) => !packed.note.done.includes(k)),
        'the clothes from the shops': dressed,
        'the town': town?.scripts.length > 1,
        'the small pictures of the boards': town && !/^local SHEET = ""$/m.test(boardart()),
      }).filter(([, there]) => there).map(([what]) => what);
      if (loose.length) console.log(`Only for trying out in Studio: ${loose.join(', ')} lie in it as numbers, and Roblox does not want that in anything published. How to upload them: docs/ROBLOX-BUILD.md, "Publishing". For friends without uploading anything, a fight out of plain parts:
node tools/roblox/place.mjs Friends.rbxlx --people none --weapons none`);
    }
    if (folder) {
      toFolder(roots, folder);
      console.log(`${path.resolve(folder)}: ${what}.\nWith Rojo: rojo serve, or rojo build -o game.rbxlx`);
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
