// What the person who starts the game sees in the terminal.
import { encodeQR, qrToTerminal } from '../shared/qr.js';

const bold = (text) => `\x1b[1m${text}\x1b[22m`;
const red = (text) => `\x1b[31m${text}\x1b[39m`;

/** Figures five rows tall. Drawn with half blocks they take up three lines. */
const BIG = {
  0: ['###', '# #', '# #', '# #', '###'],
  1: [' # ', '## ', ' # ', ' # ', '###'],
  2: ['###', '  #', '###', '#  ', '###'],
  3: ['###', '  #', ' ##', '  #', '###'],
  4: ['# #', '# #', '###', '  #', '  #'],
  5: ['###', '#  ', '###', '  #', '###'],
  6: ['###', '#  ', '###', '# #', '###'],
  7: ['###', '  #', '  #', ' # ', ' # '],
  8: ['###', '# #', '###', '# #', '###'],
  9: ['###', '# #', '###', '  #', '###'],
  '.': [' ', ' ', ' ', ' ', '#'],
  ':': [' ', '#', ' ', '#', ' '],
};

/** Numbers, dots and colons in large figures, as three lines of text. */
export function bigText(text) {
  const rows = [0, 1, 2, 3, 4].map((y) => [...text].map((c) => BIG[c][y]).join(' '));
  rows.push(' '.repeat(rows[0].length));
  return [0, 2, 4].map((y) => [...rows[y]].map((c, x) => ' ▀▄█'[(c === '#' ? 1 : 0) + (rows[y + 1][x] === '#' ? 2 : 0)]).join(''));
}

/** Breaks text into lines of at most `width` characters. */
function wrap(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length > width) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

const STOP = 'Keep this window open. Ctrl+C ends the game.';

/** The parts of the message that depend on the network and the system. `friends` is null while there is no network. */
function facts({ join, port, platform = process.platform, wsl = false }) {
  const thing = platform === 'android' ? 'phone' : 'computer';
  const here = `http://localhost${port === 80 ? '' : `:${port}`}`;
  const others = join.urls.slice(1, 4);
  const firewall = {
    win32: 'if Windows asks about the firewall, allow private networks',
    darwin: 'if the Mac asks about incoming connections for node, allow them',
    linux: `if this computer has a firewall, let port ${port} through`,
  };
  const tips = [
    wsl ? 'this runs inside WSL, which phones cannot reach: start it from Windows instead' : firewall[platform],
    'guest Wi-Fi often keeps devices apart: use a phone hotspot instead',
    others.length ? `or try ${others.join(' or ')}` : null,
  ];
  return {
    friends: join.best === here ? null : join.best,
    how: `Friends join the same Wi-Fi or hotspot as this ${thing}, then open`,
    none: `No Wi-Fi or hotspot found. Connect this ${thing} to one, and the address for your friends will appear here.`,
    onThis: `On this ${thing}:`,
    here,
    tips: tips.filter(Boolean),
  };
}

/**
 * The welcome text for a terminal `columns` wide: beside the QR code if there is room, underneath it if not. It is
 * made to fit a window of 80 by 24, the usual size on a Mac.
 */
export function banner({ columns = 80, ...rest }) {
  const { friends, how, none, onThis, here, tips } = facts(rest);
  const out = [`  ${bold(red('LONDON SIMULATOR'))} is open for business.`, ''];
  const say = (...lines) => out.push(...lines.map((line) => `  ${line}`));

  if (!friends) {
    say(...wrap(none, columns - 4), '', onThis, bold(here), '', ...wrap(STOP, columns - 4));
    return `${out.join('\n')}\n`;
  }

  const big = bigText(friends.slice('http://'.length));
  say(...wrap(how, columns - 4), '');
  say(...(big[0].length + 4 <= columns ? big : [friends]).map(bold));
  out.push('');

  const code = qrToTerminal(encodeQR(friends)).split('\n');
  const codeWidth = code.length * 2 - 1;
  const beside = columns - codeWidth - 6;
  const width = beside >= 34 ? beside : columns - 4;
  const text = [
    ...wrap('or point a phone camera at this code.', width),
    '',
    onThis,
    bold(here),
    '',
    'If a phone cannot connect:',
    ...tips.flatMap((tip) => wrap(tip, width - 2).map((line, i) => `${i ? ' ' : '-'} ${line}`)),
    '',
    ...wrap(STOP, width),
  ];
  if (beside >= 34) {
    for (let i = 0; i < Math.max(code.length, text.length); i++) say(`${code[i] || ' '.repeat(codeWidth)}  ${text[i] || ''}`);
  } else {
    if (codeWidth + 2 <= columns) say(...code, '');
    say(...text);
  }
  return `${out.join('\n')}\n`;
}

/** The same without colours or pictures, for when the output does not go to a terminal. */
export function plainBanner(options) {
  const { friends, none, onThis, here, tips } = facts(options);
  return [
    'LONDON SIMULATOR is open for business.',
    `${onThis} ${here}`,
    friends ? `For friends on the same Wi-Fi or hotspot: ${friends}` : none,
    ...(friends ? ['If a phone cannot connect:', ...tips.map((tip) => `- ${tip}`)] : []),
    STOP,
    '',
  ].join('\n');
}
