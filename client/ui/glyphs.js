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
export const doll = () => drawing(`<svg class="doll" viewBox="0 -1 40 72">${DOLL.join('')}</svg>`);

// ---- Drawings for the help sheet: a sparring partner and what a hand does to it.
const man = (x = 60) => `<g transform="translate(${x - 30} 8) scale(1.5)" fill="#3a8bf0" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round">${DOLL.join('')}</g>`;
const finger = (x, y) => `<g transform="translate(${x} ${y})"><circle r="11" fill="none" stroke="#d9a441" stroke-width="3"/><path d="M-5 26V1a5 5 0 0 1 10 0v13l9 3c3 1 5 3 4.5 6l-1.5 11H-3l-10-10c-2-3 2-6 5-3z" fill="#f4f1e8" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;
const mouse = (x, y, right = false) => `<g transform="translate(${x} ${y})"><rect x="-12" y="-4" width="24" height="36" rx="12" fill="#f4f1e8" stroke="${INK}" stroke-width="2.5"/><path d="${right ? 'M0 -4a12 12 0 0 1 12 12v3H0z' : 'M0 -4a12 12 0 0 0-12 12v3H0z'}" fill="#d8232a" stroke="${INK}" stroke-width="2"/></g>`;
const cut = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f4f1e8" stroke-width="4.5" stroke-linecap="round"/>`;
const mark = (x, y) => `<g transform="translate(${x} ${y})" stroke-linecap="round"><circle r="9" fill="none" stroke="${INK}" stroke-width="7"/><circle r="9" fill="none" stroke="#d8232a" stroke-width="3.5"/><circle r="2.5" fill="#d8232a"/></g>`;
const keycap = (x, y, s, w = 26) => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-13" width="${w}" height="26" rx="5" fill="#f4f1e8" stroke="${INK}" stroke-width="2.5"/><path d="M${-w / 2 + 2} 9h${w - 4}" stroke="#c9c2b0" stroke-width="3"/><text y="5.5" text-anchor="middle" font-family="'Archivo Narrow',sans-serif" font-weight="700" font-size="15" fill="${INK}">${s}</text></g>`;
const dial = (x, y, t) => `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${INK}" stroke-width="8"/><path d="M${x} ${y - 17}a17 17 0 ${t > 0.5 ? 1 : 0} 1 ${(Math.sin(t * 6.283) * 17).toFixed(1)} ${(17 - Math.cos(t * 6.283) * 17).toFixed(1)}" fill="none" stroke="#d9a441" stroke-width="5"/>`;
const button = (s, color) => `<circle cx="60" cy="58" r="33" fill="${color}" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="58" r="26" fill="none" stroke="#f4f1e8" stroke-width="2"/><text x="60" y="64" text-anchor="middle" font-family="'Archivo Narrow',sans-serif" font-weight="700" font-size="19" fill="#f4f1e8">${s}</text>`;

const pictures = {
  walkTouch: () => `<circle cx="60" cy="58" r="36" fill="#0f3d33" stroke="${INK}" stroke-width="4"/><path d="M60 28l6 8H54zM60 88l6-8H54zM30 58l8-6v12zM90 58l-8-6v12z" fill="#f4f1e8"/>${finger(68, 50)}`,
  slashTouch: () => `${man(56)}${cut('M22 38L92 66')}${finger(92, 66)}`,
  tapTouch: () => `${man(56)}${mark(60, 48)}${finger(66, 56)}`,
  holdTouch: () => `${man(50)}${dial(88, 50, 0.72)}${finger(88, 54)}`,
  slashMouse: () => `${man(52)}${cut('M18 38L88 62')}${mouse(96, 72)}`,
  tapMouse: () => `${man(52)}${mark(55, 48)}${mouse(94, 68)}`,
  holdMouse: () => `${man(50)}${dial(88, 40, 0.72)}${mouse(94, 72)}`,
  blockTouch: () => button('Block', '#2a5f9e'),
  leapTouch: () => button('Leap', '#0f3d33'),
  grabTouch: () => button('Grab', '#8a5a1c'),
  walkKeys: () => `${keycap(60, 42, 'W')}${keycap(31, 71, 'A')}${keycap(60, 71, 'S')}${keycap(89, 71, 'D')}`,
  blockMouse: () => `<g transform="translate(60 40) scale(1.5)">${mouse(0, 0, true)}</g>`,
  leapKeys: () => keycap(60, 58, 'Space', 74),
  grabKeys: () => keycap(60, 58, 'E', 34),
  switchKeys: () => keycap(60, 58, 'Q', 34),
};
const CLOSE_UP = /^(block|leap|grab|switch|walkKeys)/; // buttons and keys fill the frame, the sparring partner needs all of it
export const picture = (name) => drawing(`<svg class="picture" viewBox="${CLOSE_UP.test(name) ? '16 14 88 88' : '0 0 120 120'}">${pictures[name]()}</svg>`);
