// Every small drawing in the menus, as plain SVG. Colours follow the text unless they are part of the picture.
import { drawing } from './dom.js';

const INK = '#15131d';
const line = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d) => `<path d="${d}" fill="currentColor"/>`;

const GLYPHS = {
  menu: line('M4 6.5h16M4 12h16M4 17.5h16', 3),
  close: line('M6 6l12 12M18 6L6 18', 3),
  back: line('M14.5 5L7.5 12l7 7', 3.2),
  next: line('M9.5 5l7 7-7 7', 3.2),
  gear: `${line('M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2', 3.2)}<circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="3.4"/>`,
  help: `${line('M8.2 8.6c.2-2.2 1.8-3.6 4-3.6 2.3 0 3.9 1.4 3.9 3.4 0 3.2-3.9 3-3.9 6', 3)}<circle cx="12.1" cy="19" r="1.9" fill="currentColor"/>`,
  dice: `<rect x="3.5" y="3.5" width="17" height="17" rx="3.5" fill="none" stroke="currentColor" stroke-width="2.6"/><g fill="currentColor"><circle cx="8.3" cy="8.3" r="1.7"/><circle cx="15.7" cy="8.3" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8.3" cy="15.7" r="1.7"/><circle cx="15.7" cy="15.7" r="1.7"/></g>`,
  hat: fill('M6.5 14.5V9.2C6.5 6 8.8 4 12 4s5.5 2 5.5 5.2v5.3c2 .1 3.6-.4 4.9-1.3-.5 3.6-4.6 5.6-10.4 5.6S2.1 16.8 1.6 13.2c1.3.9 2.9 1.4 4.9 1.3z'),
  coat: fill('M8 3.5l4 3 4-3 4.6 2.3 1.9 7.2-3.3 1-1.2-3.5V20.5H6V10.5L4.8 14l-3.3-1L3.4 5.8z'),
  armour: `<path d="M5 3.5l3.5 1.2q3.5 3 7 0L19 3.5l1.5 6-2 1.5v7.5q-6.5 4-13 0V11l-2-1.5z" fill="var(--c, #a9bcc4)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${line('M12 8v11.5M7.5 12.5q2.3 1.8 4.5 0 2.2 1.8 4.5 0', 1.8)}`,
  swap: line('M4 8.5h14M14 4l4.5 4.5L14 13M20 16H6.5M10 12l-4 4 4 4', 2.6),
  tick: line('M5 12.5l5 5L19.5 7', 3.4),
  crown: fill('M3 7.5l4.5 3.7L12 4.5l4.5 6.7L21 7.5 19.3 18.5H4.7z'),
  kick: line('M9 4.5H5v15h4M12 12h8M16.5 8l4 4-4 4', 2.8),
  share: `${line('M12 15V4M8 7.5L12 3.5l4 4M5.5 12v7.5h13V12', 2.8)}`,
  shield: fill('M12 2.8l8 2.7v6c0 5-3.3 8.2-8 9.9-4.7-1.7-8-4.9-8-9.9v-6z'),
  pint: `<path d="M5.5 3h13l-1.6 18H7.1z" fill="var(--full, #d9a441)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M5.5 3h13l-.45 5H5.95z" fill="var(--head, #f4f1e8)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
};

export const glyph = (name, cls = '') => drawing(`<svg class="glyph" viewBox="0 0 24 24">${GLYPHS[name]}</svg>`, cls);

/** Four bars, like a phone's signal: `n` of them are lit by the style sheet through data-n. */
export const signal = () => drawing('<svg class="signal" viewBox="0 0 20 16"><rect x="0" y="11" width="4" height="5"/><rect x="5.3" y="8" width="4" height="8"/><rect x="10.6" y="4" width="4" height="12"/><rect x="16" y="0" width="4" height="16"/></svg>');

/**
 * The logo: an enamelled street nameplate that has been up since the war. The edge is slightly bent, the enamel has
 * chipped down to rusty steel at the screws, and textLength keeps the lettering inside before the font has loaded.
 */
export const nameplate = () => drawing(`
<svg class="nameplate" viewBox="0 0 640 172">
  <path d="M10 14 Q8 8 15 8 L318 5 L627 8 Q635 8 634 15 L636 92 L633 158 Q633 165 626 165 L402 167 L388 163 L15 166 Q8 166 8 159 L6 80z" fill="#15131d"/>
  <path d="M15 17 Q14 12 19 12 L318 9.5 L623 12.5 Q629 12.5 629 18 L630.5 92 L628 155 Q628 160 622 160 L403 161.5 L388 158 L19 160.5 Q13 160.5 13 155 L11.5 80z" fill="#f4f1e8"/>
  <path d="M388 158 L403 161.5 L622 160 Q628 160 628 155 L629 120 L420 146z" fill="#dcd6c6"/>
  <path d="M24 22 H617 V150 H24z" fill="none" stroke="#15131d" stroke-width="3"/>
  <g fill="#7a4a2c" stroke="#15131d" stroke-width="2" stroke-linejoin="round">
    <path d="M13 60l9 4 3 9-6 5 2 9-9 3z"/><path d="M560 160l5-8 11-2 4 5 9-1 4 6z"/><path d="M629 34l-8 3-3 9 6 5 5 1z"/><path d="M96 12l4 6 9 2 4-4 8 0 2-5z"/>
  </g>
  <g fill="#c9c2b0" stroke="#15131d" stroke-width="2.5"><circle cx="38" cy="36" r="6.5"/><circle cx="603" cy="36" r="6.5"/><circle cx="38" cy="136" r="6.5"/><circle cx="603" cy="136" r="6.5"/></g>
  <path d="M34 39l8-6M599 34l8 4M35 133l6 6M600 139l6-6" stroke="#15131d" stroke-width="2.5"/>
  <text x="320" y="53" text-anchor="middle" font-family="'Archivo Narrow','Arial Narrow',sans-serif" font-weight="700" font-size="27" textLength="244" lengthAdjust="spacingAndGlyphs" fill="#15131d">BOROUGH OF BRUISES</text>
  <g font-family="'Archivo Narrow','Arial Narrow',sans-serif" font-weight="700" font-size="76">
    <text x="52" y="125" textLength="466" lengthAdjust="spacingAndGlyphs" fill="#15131d">LONDON SIMULATOR</text>
    <text x="588" y="125" text-anchor="end" textLength="54" lengthAdjust="spacingAndGlyphs" fill="#d8232a">E1</text>
  </g>
</svg>`);

// ---- The little figure that shows what still works. Seen from behind, so its right is the player's right.
// One shape per entry of PARTS, in that order, and what hangs off each of them.
const DOLL = [
  '<circle cx="20" cy="8" r="6.2"/>',
  '<path d="M12.5 16h15l-1.5 14h-12z"/>',
  '<path d="M14 31h12l1 6.5H13z"/>',
  '<path d="M29 16.5l5 1.5 1.5 11h-5z"/>', '<path d="M30.7 30.5h5l1.3 12h-5z"/>',
  '<path d="M11 16.5L6 18 4.5 29h5z"/>', '<path d="M9.3 30.5h-5L3 42.5h5z"/>',
  '<path d="M20.8 39h6.4l.3 13.5h-5.5z"/>', '<path d="M22 54h5.5L27 69h-4.5z"/>',
  '<path d="M19.2 39h-6.4l-.3 13.5H18z"/>', '<path d="M18 54h-5.5L13 69h4.5z"/>',
];
export const HANGS = [[0], [1], [2], [3, 4], [4], [5, 6], [6], [7, 8], [8], [9, 10], [10]];
const COLLAR = '<path d="M12.5 13.5h15v3h-15z"/>'; // stands for the neck, the last entry of what armour can cover

// Where the small signs of each region go: a drop, a cut tendon, a broken bone and a bandage. Regions as in REGION.
const SIGNS = [
  { drop: [29, 14], wrap: [20, 5, 0] }, { bone: [16, 23], wrap: [20, 24, 0] }, { drop: [20, 33], wrap: [20, 34, 0] },
  { drop: [40, 24], tendon: [33, 23], bone: [34, 36], wrap: [33, 24, 8] }, { drop: [0, 24], tendon: [7, 23], bone: [6, 36], wrap: [7, 24, -8] },
  { drop: [33, 56], tendon: [24, 45], bone: [25, 60], wrap: [24, 46, 0] }, { drop: [7, 56], tendon: [16, 45], bone: [15, 60], wrap: [16, 46, 0] },
];
const twice = (d, color, thick = 7, thin = 3.4) => `<path d="${d}" stroke="${INK}" stroke-width="${thick}"/><path d="${d}" stroke="${color}" stroke-width="${thin}"/>`;
const SIGN = {
  drop: () => `<path class="blob" d="M0-8.5Q6 0 6 4a6 6 0 0 1-12 0Q-6 0 0-8.5z" fill="#ff3b41" stroke="${INK}" stroke-width="2.4"/>`,
  tendon: () => twice('M-6.5 3.5L6.5-3.5', '#fff'),
  bone: () => twice('M-3.5-6.5L3-1.5L-3 1.5L3.5 6.5', '#ffc928'),
  wrap: (r) => twice(r > 2 ? 'M-4.5 0H4.5' : r ? 'M-6.5 0H6.5' : 'M-5.5 0H5.5', '#fff', 9, 5),
};
const sign = (kind, r) => {
  const at = SIGNS[r][kind];
  return at ? `<g class="sign ${kind}" data-r="${r}" transform="translate(${at[0]} ${at[1]})${at[2] ? ` rotate(${at[2]})` : ''}">${SIGN[kind](r)}</g>` : '';
};
/** Armour behind, then the body, one shape per part in both, then the signs, which show once they get the class `on`. */
export const doll = () => drawing(`<svg class="doll" viewBox="-6 -4 52 77"><g class="plates">${DOLL.join('')}${COLLAR}</g><g class="limbs">${DOLL.join('')}</g><g fill="none" stroke-linecap="round" stroke-linejoin="round">${['wrap', 'tendon', 'bone', 'drop'].map((k) => SIGNS.map((_, r) => sign(k, r)).join('')).join('')}</g></svg>`);

/** A little gin bottle. How full it is comes from the variable --v. */
export const bottle = () => drawing(`<svg class="bottle" viewBox="0 0 14 25"><path d="M5 1.5h4v5l3 3.2V22q0 1.5-1.5 1.5h-7Q2 23.5 2 22V9.7l3-3.2z" fill="#28493f"/><path class="gin" d="M2.5 10h9v13h-9z"/><path d="M5 1.5h4v5l3 3.2V22q0 1.5-1.5 1.5h-7Q2 23.5 2 22V9.7l3-3.2z" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></svg>`);

// ---- Drawings for the help sheet: a sparring partner and what a hand does to it.
const man = (x = 60, turn = '', color = '#3a8bf0') => `<g transform="translate(${x - 30} 8) scale(1.5) ${turn}" fill="${color}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round">${DOLL.join('')}</g>`;
const finger = (x, y) => `<g transform="translate(${x} ${y})"><circle r="11" fill="none" stroke="#d9a441" stroke-width="3"/><path d="M-5 26V1a5 5 0 0 1 10 0v13l9 3c3 1 5 3 4.5 6l-1.5 11H-3l-10-10c-2-3 2-6 5-3z" fill="#f4f1e8" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;
const mouse = (x, y, right = false) => `<g transform="translate(${x} ${y})"><rect x="-12" y="-4" width="24" height="36" rx="12" fill="#f4f1e8" stroke="${INK}" stroke-width="2.5"/><path d="${right ? 'M0 -4a12 12 0 0 1 12 12v3H0z' : 'M0 -4a12 12 0 0 0-12 12v3H0z'}" fill="#d8232a" stroke="${INK}" stroke-width="2"/></g>`;
const cut = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f4f1e8" stroke-width="4.5" stroke-linecap="round"/>`;
const mark = (x, y) => `<g transform="translate(${x} ${y})" stroke-linecap="round"><circle r="9" fill="none" stroke="${INK}" stroke-width="7"/><circle r="9" fill="none" stroke="#d8232a" stroke-width="3.5"/><circle r="2.5" fill="#d8232a"/></g>`;
const keycap = (x, y, s, w = 26) => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-13" width="${w}" height="26" rx="5" fill="#f4f1e8" stroke="${INK}" stroke-width="2.5"/><path d="M${-w / 2 + 2} 9h${w - 4}" stroke="#c9c2b0" stroke-width="3"/><text y="5.5" text-anchor="middle" font-family="'Archivo Narrow',sans-serif" font-weight="700" font-size="15" fill="${INK}">${s}</text></g>`;
const dial = (x, y, t) => `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${INK}" stroke-width="8"/><path d="M${x} ${y - 17}a17 17 0 ${t > 0.5 ? 1 : 0} 1 ${(Math.sin(t * 6.283) * 17).toFixed(1)} ${(17 - Math.cos(t * 6.283) * 17).toFixed(1)}" fill="none" stroke="#d9a441" stroke-width="5"/>`;
const button = (s, color) => `<circle cx="60" cy="58" r="33" fill="${color}" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="58" r="26" fill="none" stroke="#f4f1e8" stroke-width="2"/><text x="60" y="64" text-anchor="middle" font-family="'Archivo Narrow',sans-serif" font-weight="700" font-size="19" fill="#f4f1e8">${s}</text>`;

const clock = (x, y, t) => `<circle cx="${x}" cy="${y}" r="19" fill="#f4f1e8" stroke="${INK}" stroke-width="4"/><path d="M${x} ${y}V${y - 17}A17 17 0 0 1 ${(x + Math.sin(t * 6.283) * 17).toFixed(1)} ${(y - Math.cos(t * 6.283) * 17).toFixed(1)}z" fill="#d8232a"/><path d="M${x} ${y - 15}V${y}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const sword = (x, y, turn, color = '#dfe6e8') => `<g transform="translate(${x} ${y}) rotate(${turn})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M-4 0V-54L0-62L4-54V0z" fill="${color}"/><path d="M-11-3h22v6h-22z" fill="#d9a441"/><path d="M-3 3h6v14h-6z" fill="#7a4a2c"/></g>`;
const head = (x, y, color, look) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"><path d="M${-18 * look} 44L${-9 * look} 14H${8 * look}L${20 * look} 44z" fill="${color}"/><circle r="19" fill="#f0bd92"/><path d="M${7 * look}-6l${6 * look} 4" stroke-linecap="round"/></g>`;
const star = (x, y) => `<path transform="translate(${x} ${y})" d="M0-17l4 10 11-4-5 10 9 6-11 2 1 11-9-7-9 7 1-11-11-2 9-6-5-10 11 4z" fill="#ffc928" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
const pin = (x, y, n) => `<circle cx="${x}" cy="${y}" r="10" fill="#d8232a" stroke="${INK}" stroke-width="3"/><text x="${x}" y="${y + 5.5}" text-anchor="middle" font-family="'Archivo Narrow',sans-serif" font-weight="700" font-size="16" fill="#fff">${n}</text>`;
const stick = (x, y, d = '') => `<circle cx="${x}" cy="${y}" r="30" fill="#24292c" stroke="${INK}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="17" fill="#6d7470" stroke="${INK}" stroke-width="3"/>${d && `<path d="${d}" fill="none" stroke="#d9a441" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`}`;
// Someone seen from the side, drawn with a few thick strokes: head, trunk and limbs.
const side = (hx, hy, d, color = '#3a8bf0') => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${INK}" stroke-width="17"/><path d="${d}" stroke="${color}" stroke-width="11"/><circle cx="${hx}" cy="${hy}" r="12" fill="${color}" stroke="${INK}" stroke-width="3"/></g>`;

const GREEN = '#0f3d33';
const pictures = {
  walkTouch: () => `<circle cx="60" cy="58" r="36" fill="#0f3d33" stroke="${INK}" stroke-width="4"/><path d="M60 28l6 8H54zM60 88l6-8H54zM30 58l8-6v12zM90 58l-8-6v12z" fill="#f4f1e8"/>${finger(68, 50)}`,
  slashTouch: () => `${man(56)}${cut('M22 38L92 66')}${finger(92, 66)}`,
  tapTouch: () => `${man(56)}${mark(60, 48)}${finger(66, 56)}`,
  holdTouch: () => `${man(50)}${dial(88, 50, 0.72)}${finger(88, 54)}`,
  slashMouse: () => `${man(52)}${cut('M18 38L88 62')}${mouse(96, 72)}`,
  tapMouse: () => `${man(52)}${mark(55, 48)}${mouse(94, 68)}`,
  holdMouse: () => `${man(50)}${dial(88, 40, 0.72)}${mouse(94, 72)}`,
  blockTouch: () => button('Block', '#2a5f9e'),
  leapTouch: () => button('Dodge', GREEN),
  grabTouch: () => button('Grab', '#8a5a1c'),
  nerveTouch: () => button('Bottle', '#6a3f8f'),
  walkKeys: () => `${keycap(60, 42, 'W')}${keycap(31, 71, 'A')}${keycap(60, 71, 'S')}${keycap(89, 71, 'D')}`,
  blockMouse: () => `<g transform="translate(60 40) scale(1.5)">${mouse(0, 0, true)}</g>`,
  leapKeys: () => keycap(60, 58, 'Space', 74),
  grabKeys: () => keycap(60, 58, 'E', 34),
  nerveKeys: () => keycap(60, 58, 'C', 34),
  switchKeys: () => keycap(60, 58, 'Q', 34),
  walkPad: () => stick(60, 58, 'M60 40v36M42 58h36'),
  slashPad: () => stick(60, 58, 'M38 72L82 44M70 43l12 1-4 11'),
  tapPad: () => keycap(60, 58, 'RT', 50),
  holdPad: () => `${dial(60, 58, 0.72)}${keycap(60, 58, 'RT', 36)}`,
  blockPad: () => keycap(60, 58, 'LT', 50),
  leapPad: () => button('A', '#2f7d3b'),
  grabPad: () => button('X', '#2a5f9e'),
  nervePad: () => button('B', '#a8242b'),
  switchPad: () => keycap(60, 58, 'RB', 50),

  parry: () => `${sword(26, 104, 32)}${sword(100, 88, -52, '#9db0b8')}${star(62, 48)}${clock(95, 28, 0.2)}`,
  counter: () => `${sword(104, 92, -62, '#9db0b8')}${sword(22, 96, 48)}<path d="M30 30Q66 4 98 30M98 30l-3-13M98 30l-13-2" fill="none" stroke="#d8232a" stroke-width="5" stroke-linecap="round"/>${star(64, 62)}`,
  shave: () => `${man(76, 'rotate(9 20 60)')}${cut('M22 12Q44 54 26 104')}<path d="M40 40h9M42 58h9M40 76h9" stroke="#d8232a" stroke-width="4" stroke-linecap="round"/>`,
  duck: () => `${side(34, 62, 'M30 78L22 94L38 98L30 108')}${cut('M8 34H60')}${side(86, 34, 'M86 50V68L78 82M86 68L98 80')}${cut('M64 100H112')}`,
  butt: () => `${head(38, 52, '#3a8bf0', 1)}${head(84, 58, '#e8363c', -1)}${star(61, 30)}`,
  kick: () => `${side(22, 44, 'M36 50L56 56L82 52M56 58L80 62')}${side(98, 38, 'M98 54V78L88 106M98 78L108 104', '#e8363c')}${star(82, 57)}`,
  aid: () => `<g transform="rotate(-28 60 60)"><rect x="12" y="42" width="96" height="36" rx="18" fill="#f0c9a0" stroke="${INK}" stroke-width="4"/><path d="M42 42h36v36H42z" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M60 50v20M50 60h20" stroke="#35a05c" stroke-width="7"/></g>`,
  bottle: () => [22, 60, 98].map((x) => `<g transform="translate(${x - 15} 28) scale(2.15)"><path d="M5 1.5h4v5l3 3.2V22q0 1.5-1.5 1.5h-7Q2 23.5 2 22V9.7l3-3.2z" fill="#ffc928" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/><path d="M4 13h6v5H4z" fill="#f4f1e8" stroke="${INK}" stroke-width="1"/></g>`).join(''),

  cuts: () => `${man(60)}${cut('M66 24L104 54')}<path d="M88 66q8 12 8 17a8 8 0 0 1-16 0q0-5 8-17z" fill="#ff3b41" stroke="${INK}" stroke-width="3"/>`,
  stabs: () => `${man(60)}${sword(108, 58, -90)}<path d="M60 64q9 13 9 19a9 9 0 0 1-18 0q0-6 9-19z" fill="#ff3b41" stroke="${INK}" stroke-width="3"/>`,
  crushes: () => `${man(60)}<g transform="translate(83 54) scale(1.7)" fill="none" stroke-linecap="round" stroke-linejoin="round">${SIGN.bone()}</g>${star(36, 26)}`,
  deadly: () => `${man(60)}<path d="M36 40L60 31M36 12L55 18M85 12L65 18" stroke="${INK}" stroke-width="3"/>${pin(34, 41, 1)}${pin(67, 47, 2)}${pin(34, 12, 3)}${pin(86, 12, 4)}`,
};
const CLOSE_UP = /(Pad|Keys)$|^(block|leap|grab|nerve)[TM]/; // buttons and keys fill the frame, the sparring partner needs all of it
export const picture = (name) => drawing(`<svg class="picture" viewBox="${name === 'deadly' ? '18 -2 84 84' : CLOSE_UP.test(name) ? '16 14 88 88' : '0 0 120 120'}">${pictures[name]()}</svg>`);
