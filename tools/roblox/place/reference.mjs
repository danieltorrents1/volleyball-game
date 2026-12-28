// What Roblox's own reference says about the classes and enums that the place uses, in one small file: reference.json.
// The stand-in for Roblox (mock.luau) lets nothing through that is not in there, and place.mjs asks it how to write a property.
//
//   node tools/roblox/place/reference.mjs [folder with pages fetched already]
//
// Run it again when the place needs a class that is not in the lists below, or when Roblox has changed something.
// Deprecated members are left out on purpose: whoever uses one gets an error here and not one fine day in the game.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SITE = 'https://create.roblox.com/docs/reference/engine/';
/** What the place makes, asks for or listens to; what they inherit from comes along by itself. */
const CLASSES = `DataModel Part MeshPart Folder Model Script LocalScript ModuleScript SpecialMesh Workspace Camera RunService Players Player StarterPlayer StarterPlayerScripts
StarterGui PlayerGui InputObject UserInputService GuiService ScreenGui SurfaceGui Frame TextLabel TextButton UICorner UIStroke Lighting Atmosphere Sky
ColorCorrectionEffect PointLight RemoteEvent UnreliableRemoteEvent ReplicatedStorage ServerScriptService AssetService SoundService Highlight TextChatService
ServerStorage Bone WeldConstraint Humanoid SurfaceAppearance EncodingService HttpService EditableMesh EditableImage
ScrollingFrame ImageLabel ViewportFrame WorldModel TextService
Sound SoundGroup EqualizerSoundEffect CompressorSoundEffect Attachment ContentProvider AudioTextToSpeech AudioDeviceOutput Wire MaterialService
DataStoreService DataStore DataStoreKeyInfo MessagingService Stats LogService`.split(/\s+/);
const ENUMS = `PartType MeshType Material BulkMoveMode MouseBehavior CoreGuiType KeyCode UserInputType UserInputState RenderPriority ScreenInsets CameraType SurfaceType NormalId
ZIndexBehavior TextXAlignment TextYAlignment TextTruncate AutomaticSize Font ApplyStrokeMode LineJoinMode HighlightDepthMode SurfaceGuiSizingMode RunContext SignalBehavior
LightingStyle Technology DevComputerMovementMode DevTouchMovementMode DevComputerCameraMovementMode DevTouchCameraMovementMode CollisionFidelity RenderFidelity ChatVersion
AlphaMode MeshAttribute CreateContentResult CompressionAlgorithm ContentSourceType HumanoidDisplayDistanceType HumanoidHealthDisplayType AssetType AssetCreatorType
RollOffMode ReverbType AssetFetchStatus CloseReason DataStoreRequestType ScrollingDirection ScrollBarInset ElasticBehavior ScaleType PreferredTextSize MessageType`.split(/\s+/);

const [folder] = process.argv.slice(2);

async function page(kind, name) {
  for (const file of folder ? [path.join(folder, `${name}.md`), path.join(folder, kind, `${name}.md`)] : []) {
    if (existsSync(file) && readFileSync(file, 'utf8').startsWith('---\nname')) {
      const text = readFileSync(file, 'utf8');
      if (new RegExp(`^type: ${kind === 'enums' ? 'enum' : 'class'}$`, 'm').test(text)) return text;
    }
  }
  const answer = await fetch(`${SITE}${kind}/${name}.md`);
  if (!answer.ok) throw new Error(`${kind}/${name}: ${answer.status}`);
  return answer.text();
}

/** 'a: number, b?: string' as [['a', 'number'], ['b?', 'string']]. */
function given(text) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i <= text.length; i++) {
    if ('({<'.includes(text[i] || ' ')) depth++;
    if (')}>'.includes(text[i] || ' ')) depth--;
    if (i < text.length && (text[i] !== ',' || depth > 0)) continue;
    const part = text.slice(from, i).trim();
    from = i + 1;
    if (part) parts.push(part.split(/:\s*/).slice(0, 2));
  }
  return parts.map(([name, type = 'any']) => (type.endsWith('?') && !name.endsWith('?') ? [`${name}?`, type.slice(0, -1)] : [name, type]));
}

function readClass(text) {
  const head = text.slice(0, text.indexOf('\n---', 4));
  const up = /inherits:\n\s+- (\w+)/.exec(head)?.[1] || null;
  const tags = [...head.matchAll(/^\s+- (NotCreatable|Service)$/gm)].map((m) => m[1]);
  const c = { up, make: !tags.includes('NotCreatable'), service: tags.includes('Service'), props: {}, methods: {}, events: {} };
  const own = text.split('\n## Inherited Members')[0];
  for (const piece of own.split('\n### ').slice(1)) {
    const title = /^(Property|Method|Event|Callback): \w+[.:](\w+)/.exec(piece);
    if (!title || /^> \*\*Deprecated/m.test(piece) || /^.*\(.*deprecated.*\)/.test(piece.split('\n')[0])) continue;
    const [, kind, name] = title;
    if (kind === 'Property') {
      const o = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(piece)[1]);
      if (o.deprecated) continue;
      const scripts = (s) => s === 'None';
      const saved = o.serialization?.can_load;
      // The pages call everything writable, also the size of the screen. What cannot be loaded from a file mostly cannot be set either; Roblox's own camera scripts do set this one.
      const sets = saved || name === 'LocalTransparencyModifier';
      c.props[name] = [o.type.replace('Enum.', ''), `${scripts(o.security.read) ? 'r' : ''}${o.access === 'ReadWrite' && scripts(o.security.write) && sets ? 'w' : ''}${saved ? 's' : ''}`];
    } else if (kind !== 'Callback') {
      const s = (kind === 'Method' ? /\*\*Signature:\*\* `\w+:\w+\((.*)\): (.*)`/ : /\*\*Signature:\*\* `\w+\.\w+\((.*)\)`/).exec(piece);
      if (!s) throw new Error(`no signature: ${title[0]}`);
      if (kind === 'Method') c.methods[name] = [given(s[1]), s[2] || '()'];
      else c.events[name] = [given(s[1])];
    }
  }
  return c;
}

const readEnum = (text) => Object.fromEntries([...text.matchAll(/^\| `(\w+)` \| (-?\d+) \|/gm)].map((m) => [m[1], Number(m[2])]));

/** Not on their class's page in a form one can read, or said only in the text of the page. */
const BY_HAND = {
  // "This property can be read by scripts, but can only be set by plugins, the command bar, or the properties window in Studio."
  'Workspace.FallenPartsDestroyHeight': ['float', 'rs'],
  // "Used to enable and disable touch controls and touch control display UI."
  'GuiService.TouchControlsEnabled': ['boolean', 'rw'],
  // Only Studio's switch for the materials of 2022 is described there. Under this name it lies in the files that Studio writes.
  'MaterialService.Use2022MaterialsXml': ['boolean', 's'],
  // "An optional time out parameter."
  'Instance:WaitForChild': [[['childName', 'string'], ['timeOut?', 'double']], 'Instance'],
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const classes = {};
  const enums = {};
  for (let name of CLASSES) while (name && !classes[name]) name = (classes[name] = readClass(await page('classes', name))).up;
  for (const name of ENUMS) enums[name] = readEnum(await page('enums', name));
  for (const [where, what] of Object.entries(BY_HAND)) {
    const [, c, sign, name] = /^(\w+)([.:])(\w+)$/.exec(where);
    classes[c][sign === ':' ? 'methods' : 'props'][name] = what;
  }
  const line = (o) => Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  writeFileSync(path.join(HERE, 'reference.json'), `{\n  "from": ${JSON.stringify(SITE)},\n  "read": ${JSON.stringify(new Date().toISOString().slice(0, 10))},\n  "classes": {\n${line(classes)}\n  },\n  "enums": {\n${line(enums)}\n  }\n}\n`);
  console.log(`${Object.keys(classes).length} classes, ${ENUMS.length} enums`);
}
