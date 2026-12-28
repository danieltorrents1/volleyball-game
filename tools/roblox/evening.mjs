// From a double click to Roblox Studio: fetches the translator's three packages (once), writes the place with the streets, lays the sounds
// where Studio finds them, and opens it. "Roblox on Windows" and "Roblox on Mac" in the top folder start this.
//
//   node tools/roblox/evening.mjs [--fight] [whatever place.mjs knows: --gore off, --px 256 ...]        --fight: a fight at once, not the streets
//   node tools/roblox/evening.mjs --publish        uploads the models to the account that Studio is signed in to and opens the place that holds only their numbers:
//                                                  docs/ROBLOX-BUILD.md, "Publishing"
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { studios } from './sounds.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOP = path.join(HERE, '../..');
const PLACE = path.join(TOP, 'London.rbxlx');
const LOG = path.join(TOP, 'publish.log');
const SETUP = 'https://create.roblox.com/docs/studio/setup';

/** What this does to the computer, apart, so that the test can look on without anything happening. */
const HANDS = {
  node: () => process.versions.node,
  ready: () => ['@luau-rs/luau', 'acorn', 'acorn-walk'].every((p) => existsSync(path.join(HERE, 'node_modules', p))),
  studios,
  say: (text) => console.log(`\n  ${text.replaceAll('\n', '\n  ')}`),
  /** npm is a script of its own on Windows, and only a shell starts those. */
  fetch: () => spawnSync('npm install --prefix tools/roblox --no-audit --no-fund', { cwd: TOP, stdio: 'inherit', shell: true }).status === 0,
  tool: (name, args) => spawnSync(process.execPath, [path.join(HERE, name), ...args], { cwd: TOP, stdio: 'inherit' }).status === 0,
  /** Lets Studio run a script over a place and gives back what it wrote: with whole paths, Studio wants no others (https://create.roblox.com/docs/studio/cli). */
  async run(program, place, script) {
    const { logged } = await import('./pack.mjs'); // only now: a Node.js that is too old would stumble over it before it is told so
    rmSync(LOG, { force: true });
    const exe = program.endsWith('.app') ? path.join(program, 'Contents/MacOS/RobloxStudio') : program;
    spawnSync(exe, ['--task', 'RunScript', '--localPlaceFile', place, '--runScriptFile', script, '--outputFile', LOG, '--quitAfterExecution'], { stdio: 'ignore' });
    // Should Studio hand the work on to another of its windows, it is only done when its last line is there.
    let text = '';
    for (let quiet = 0; quiet < 60 && !/ published now, /.test(text); quiet++) {
      await new Promise((done) => setTimeout(done, 1000));
      const now = existsSync(LOG) ? logged(LOG) : '';
      if (now !== text) [text, quiet] = [now, 0];
    }
    return text;
  },
  /** Starts something that stays when this window is closed. */
  start(program, args, verbatim = false) {
    return new Promise((done) => {
      const child = spawn(program, args, { cwd: TOP, detached: true, stdio: 'ignore', windowsVerbatimArguments: verbatim });
      child.on('error', () => done(false));
      child.on('spawn', () => {
        child.unref();
        done(true);
      });
    });
  },
  /** A page or a file, with whatever this computer has for it. */
  open(what) {
    if (process.platform === 'win32') return this.start('cmd', ['/d', '/c', `start "" "${what}"`], true);
    return this.start(process.platform === 'darwin' ? 'open' : 'xdg-open', [what]);
  },
};

/** Everything one after the other. Gives back what went wrong, in words for somebody who has never seen a command line, or ''. */
export async function evening(args, hands = HANDS) {
  const [big, small] = hands.node().split('.').map(Number);
  if (big < 22 || (big === 22 && small < 15)) return `The Node.js on this computer (${hands.node()}) is too old. Get the new one from https://nodejs.org, install it, and start this again.`;
  const upload = args.includes('--publish');
  const first = `1 of ${upload ? 4 : 3}`;
  if (hands.ready()) hands.say(`${first}  The translator is there already.`);
  else {
    hands.say(`${first}  Fetching what turns the game into the language of Roblox. Only this once.`);
    if (!hands.fetch()) return 'That needs the internet. Is it there? Then try again.';
  }

  if (upload) return publish(args.filter((a) => a !== '--publish'), hands);
  hands.say('2 of 3  Writing London.rbxlx, the game as a file for Roblox Studio. About a minute.');
  const fight = args.includes('--fight');
  if (!hands.tool('place.mjs', [PLACE, ...(fight ? [] : ['--town']), ...args.filter((a) => a !== '--fight')])) return 'The file could not be written: the lines above say why. If they say EBUSY or EPERM, the game is still open in Studio: close it there and try again.';

  const newest = hands.studios().at(-1);
  if (!newest) {
    hands.say(`3 of 3  Roblox Studio is not on this computer yet, or not where it usually is.
        Get it here, it is free: ${SETUP}
        Open it once and sign in. Then start this again: it brings the sounds along and opens the game.
        If Studio is there after all: double-click London.rbxlx in this folder.`);
    await hands.open(SETUP);
    return '';
  }
  hands.say('3 of 3  Laying the sounds where Studio finds them, and opening the game.');
  if (!hands.tool('sounds.mjs', ['--studio'])) hands.say('The sounds could not be laid there: the game is silent, and otherwise the same.');
  if (process.platform === 'darwin' || !(await hands.start(newest.program, [PLACE]))) await hands.open(PLACE);
  hands.say(`Studio is starting. That can take a minute, and at first it shows an empty world: that is right.
At the top left choose "Test" in the list beside Play, then press F5. Wait for the title and click ${fight ? 'into the picture' : 'STEP OUT'}. Shift+F5 stops the game.
What you should see, and what to do if you do not:
https://github.com/danieltorrents1/volleyball-game/blob/claude/amazing-planck-f77q3c/docs/ROBLOX.md#the-first-evening`);
  return '';
}

/** Uploads every model that has no number yet, and opens the place made of numbers. Broken off? Once more, and it goes on from there. */
async function publish(args, hands) {
  const newest = hands.studios().at(-1);
  if (!newest) return `Roblox Studio is not on this computer yet. Get it here, open it once and sign in: ${SETUP}`;
  hands.say('2 of 4  Writing the place with all models in it.');
  if (!hands.tool('place.mjs', [PLACE, '--town', ...args])) return 'The file could not be written: the lines above say why. If they say EBUSY or EPERM, the game is still open in Studio: close it there and try again.';
  hands.say('3 of 4  Studio opens by itself, uploads what has no number yet, and closes again. The first time that takes about five minutes. Leave it alone meanwhile.');
  const said = await hands.run(newest.program, PLACE, path.join(HERE, 'place/publish.luau'));
  const lines = said.split(/\r?\n/).filter((l) => l.trim() && !/PUBLISHED \{/.test(l));
  if (lines.length) hands.say(lines.join('\n'));
  if (/PUBLISHED \{/.test(said) && !hands.tool('pack.mjs', ['--numbers', LOG])) return `The numbers could not be taken over. They stand in ${LOG}: keep that file.`;
  if (!/ published now, .* 0 not published\./.test(said)) {
    return `Not everything is uploaded. ${lines.length ? 'The lines above say why' : 'Studio wrote nothing: is it signed in, and is the game closed in it?'}. Whatever has a number by now keeps it: start this again to go on.`;
  }
  hands.say('4 of 4  Writing the place that holds only numbers, and opening it.');
  if (!hands.tool('place.mjs', [PLACE, '--town', '--wear', 'none', ...args])) return 'The file could not be written: the lines above say why.';
  if (process.platform === 'darwin' || !(await hands.start(newest.program, [PLACE]))) await hands.open(PLACE);
  hands.say('Everything has a number now. Play it first (F5). What comes next, sounds and settings: docs/ROBLOX-BUILD.md, "Publishing".');
  return '';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wrong = await evening(process.argv.slice(2));
  if (wrong) {
    HANDS.say(wrong);
    process.exitCode = 1;
  }
}
