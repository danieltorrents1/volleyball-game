// The command people run: node server.js [--port 3000] [--open]. Started by server.js, which first checks Node's age.
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Room } from '../shared/room.js';
import { startServer } from './app.js';
import { banner, plainBanner } from './banner.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = `Usage: node server.js [--port 3000] [--open]
  --port N   use this port, or the next free one
  --open     open the game in this computer's browser`;

const isWsl = process.platform === 'linux' && /microsoft/i.test(os.release());

/** { port, open } from the words after the command, or null if they make no sense. */
export function readArgs(words) {
  const options = { port: 3000, open: false };
  for (let i = 0; i < words.length; i++) {
    const [flag, value] = words[i].split('=');
    if (flag === '--open' && value === undefined) options.open = true;
    else if (flag === '--port') {
      const text = value ?? words[++i];
      options.port = Number(text);
      if (!/^\d+$/.test(text) || options.port > 65535) return null;
    } else return null;
  }
  return options;
}

/** The port asked for, those after it, a few that are usually free, and at last whichever the system likes. */
const portsToTry = (first) => [...Array.from({ length: 10 }, (_, i) => first + i), 8080, 8888, 4321, 0].filter((p) => p < 65536);

async function startOnFreePort(first, options) {
  for (const port of portsToTry(first)) {
    try {
      return await startServer({ ...options, port });
    } catch (error) {
      // Taken by another program, or (EACCES) set aside by the system, which Windows does with whole blocks of ports.
      if ((error.code !== 'EADDRINUSE' && error.code !== 'EACCES') || port === 0) throw error;
    }
  }
}

/** Is this same game already running on this computer at that port? */
async function isRunningAt(port) {
  try {
    const answer = await fetch(`http://localhost:${port}/api/info`, { signal: AbortSignal.timeout(1000) });
    return (await answer.json()).app === 'london-simulator';
  } catch {
    return false;
  }
}

/** Runs a program and does not care whether it exists. */
function launch(command, args, options) {
  const child = spawn(command, args, { stdio: 'ignore', detached: true, ...options });
  child.on('error', () => {});
  child.unref();
}

function openBrowser(url) {
  if (process.platform === 'win32' || isWsl) launch('cmd.exe', ['/c', 'start', '""', url], { windowsVerbatimArguments: true, windowsHide: true });
  else if (process.platform === 'darwin') launch('open', [url]);
  else if (process.platform === 'android') launch('termux-open-url', [url]);
  else launch('xdg-open', [url]);
}

/** A computer that hosts a game played on phones looks idle, and would go to sleep in the middle of it. */
function keepSteady() {
  if (process.platform === 'darwin') launch('caffeinate', ['-i', '-w', String(process.pid)]);
  // Windows lets anyone ask for a little more attention than the browser next door gets.
  if (process.platform === 'win32') os.setPriority(os.constants.priority.PRIORITY_ABOVE_NORMAL);
}

function log(text) {
  console.log(`[${new Date().toTimeString().slice(0, 8)}] ${text}`);
}

export async function main(words) {
  const options = readArgs(words);
  if (!options) {
    console.log(USAGE);
    process.exitCode = words.includes('--help') ? 0 : 1;
    return;
  }
  // Double-clicking twice should not leave half of the friends in one game and half in another.
  if (options.open && (await isRunningAt(options.port))) {
    console.log('The game is already running on this computer. Opening it in the browser.');
    openBrowser(`http://localhost:${options.port}`);
    return;
  }

  // One mistake should not end the evening for everybody.
  process.on('uncaughtException', (error) => log(`Something went wrong: ${error?.stack || error}`));
  process.stdout.on('error', () => {});
  process.stderr.on('error', () => {});

  const show = (join) => {
    const screen = process.stdout.isTTY ? banner : plainBanner;
    process.stdout.write(screen({ join, port: server.port, columns: process.stdout.columns, wsl: isWsl }));
  };
  const room = new Room({ log });
  const server = await startOnFreePort(options.port, { room, root: ROOT, log, onjoin: show });
  keepSteady();
  show(room.joinInfo);
  if (options.open) openBrowser(`http://localhost:${server.port}`);

  let leaving = false;
  const stop = async () => {
    if (leaving) process.exit();
    leaving = true;
    console.log('\nThat is closing time. Thanks for playing.');
    await server.close();
    process.exit();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
