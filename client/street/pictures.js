// The small pictures on the boards of the streets. Weapons, armour and faces are photographed from the models of the game; what has no model of its own is a few lines
// with a pen. `icon` is what shared/blocks.js calls one: { kind, id, color, skin, wear }.
import { drawing, el } from '../ui/dom.js';

const BOX = 'M4 4h16v16H4z';
const SKULL = 'M12 3c-5 0-8 3.300-8 7.500 0 2.500 1 4 2.500 5V19h11v-3.500c1.500-1 2.500-2.500 2.500-5C20 6.300 17 3 12 3zM9 11v.1M15 11v.1M10 19v-2.500M14 19v-2.500';
const GLOVE = 'M7 20v-3c-2.500-1-3.500-3-3.500-5.500C3.500 7 6 4 11 4h3c3.500 0 6 2 6 5.500 0 3-2 5-4 6.500v4zM7 17h9M13 9.500c-3 0-4.500 1-5 3';
const SHOE = 'M3 8c1 1.500 3 1.500 4 0l2-2 5 5.500 5 1.500c1.500.5 2 1.500 2 4H3zM3 17h18v2H3zM10 8.500L8.500 10M12 11l-1.500 1.500';

/** In a box of 24 by 24, drawn with a pen. */
const SIGNS = {
  purse: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M10 17V7h2.700a3 3 0 0 1 0 6H10', bag: 'M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2M8 13h8', trolley: 'M2 4h3l2.500 11h10L20 7H6M7.500 15l-1 2.500h11M9 20.500v.1M16 20.500v.1',
  trouble: 'M12 3l10 18H2zM12 10v5M12 18v.1', bout: `${BOX}M9.300 4v16M14.600 4v16M4 9.300h16M4 14.600h16`, next: 'M5 5l7 7-7 7M12 5l7 7-7 7', gate: 'M5 21V5h14v16M5 9h14M12 9v12M9.500 15v.1M14.500 15v.1',
  kind0: GLOVE, kind1: 'M4 4l12 12M20 4L8 16M14 18l4-4M10 18l-4-4M17 17l3 3M7 17l-3 3', kind2: SKULL,
  paint: 'M8 9h8v12H8zM9.500 9V6h5v3M11 6V4h2v2M18 4v.1M20.500 3v.1M20.500 6v.1M8 13h8', wall: 'M3 5h18v14H3zM3 9.700h18M3 14.300h18M9 5v4.700M15 5v4.700M6 9.700v4.600M12 9.700v4.600M18 9.700v4.600M9 14.300V19M15 14.300V19',
  crew: 'M8.500 11a3.500 3.500 0 1 0 0-7a3.500 3.500 0 0 0 0 7zM2 20c0-4 2.500-6.500 6.500-6.500S15 16 15 20M16 11a3 3 0 1 0-1.500-5.600M17 13.600c3 .4 5 2.600 5 6.400', home: 'M3 11.500L12 4l9 7.500M5.500 10v10h13V10M10 20v-6h4v6',
  coat: 'M9 3L4 7l1.500 14h13L20 7l-5-4-3 3zM12 6v15M8 14h2M14 14h2', bed: 'M3 19V6M3 15h18v4M21 15v-2.500c0-1.500-1-2.500-2.500-2.500H9v5M6 12.500a1.500 1.500 0 1 0 0-3a1.500 1.500 0 0 0 0 3z',
  door: 'M6 21V3h12v18M3.500 21h17M14.500 12v.1', shelves: 'M3 6h18M3 13h18M3 20h18M6 6V3h4v3M13 13V9h5v4M6 20v-4h3v4M14 20v-3h5v3', bench: 'M2 9h20M4 9v11M20 9v11M4 15h16M7 9V5h3v4M14 9l4-5',
  weights: 'M2 12h20M5 7v10M8 5v14M16 5v14M19 7v10', sofa: 'M5 10V7.500C5 6 6 5 7.500 5h9C18 5 19 6 19 7.500V10M3 19v-7.500C3 10.500 3.700 10 4.700 10s1.800.5 1.800 1.500V14h11v-2.500c0-1 .8-1.500 1.800-1.500s1.700.5 1.700 1.500V19zM5 19v2M19 19v2',
  nod: 'M12 3v17M8 16l4 4 4-4M9 6l3-3 3 3',
  wave: 'M8 13V6.500a1.500 1.500 0 0 1 3 0V11M11 11V4.500a1.500 1.500 0 0 1 3 0V11M14 11V6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4.500-1.500-6-4l-2-3.500c-.6-1.200 1-2.300 2-1.300L8 14', phone: 'M7 2h10v20H7zM7 5h10M7 18h10M11.500 20h1', shut: 'M5 5l14 14M19 5L5 19', left: 'M15 4l-8 8 8 8', right: 'M9 4l8 8-8 8',
};
const FOOD = {
  doner: 'M12 2v20M8 5h8l1.500 3-1.500 3 1 3-2 4H9l-2-4 1-3-1.500-3zM7 22h10', rice: 'M3 12h18c0 5-4 8-9 8s-9-3-9-8zM6 12c0-3 2.500-5 6-5s6 2 6 5M12 7V4M9 9.500v.1M14 9v.1', sambuus: 'M2 19L9 5l7 14zM12 9l2.500-4L22 19h-6M7.500 14v.1M10.500 15.500v.1',
};
const BODY = {
  lungs: 'M12 3v8M12 8c-1.600 2-3 2.600-3 5v5.500c0 1.700-5.500 2-5.500-1C3.500 13 6 6 8 6s1 3 1 6M12 8c1.600 2 3 2.600 3 5v5.500c0 1.700 5.500 2 5.500-1C20.500 13 18 6 16 6s-1 3-1 6', legs: 'M7 3h10l.5 9-1.500 9h-3.500L12 11l-.5 10H8L6.500 12zM7 7h10', skull: SKULL,
  arms: 'M6 3l4 1-1 6c3-2 7-1.500 9 1 1.500 2 1 5-1 6.500-4 2.500-9 1.500-12-1.500L3 14zM9 10c-.5 1.500 0 2.500 1 3.500', bones: 'M5.500 9.500A2.500 2.500 0 1 1 9 6l0 .5 8.500 8.500h.5a2.500 2.500 0 1 1-3.500 3.500v-.5L6 9.500z', blood: 'M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3zM9 15a3 3 0 0 0 3 3',
  hands: 'M4 9l11-5 5 11-11 5zM8.500 11.500l7-3M10 15l7-3',
};
const JACKET = 'M8 3L3 7l2 5 2-1v10h10V11l2 1 2-5-5-4-2 2h-4z';
const LONG = 'M8 2L3 6l1 6 3-1-1 11h12l-1-11 3 1 1-6-5-4-2 2h-4z';
const TROUSERS = 'M7 3h10l1.500 18h-5L12 9l-1.500 12h-5z';
/** How a piece of clothing looks on a hanger, by its cut: filled with its colour. */
const CUTS = {
  cap: 'M4 14c0-5 3-8 8-8s8 3 8 8zM4 14h18c0 1.500-2 2.500-4 2.500H4z', flatcap: 'M3 14c0-5 5-7 10-7 4 0 6 2 8 6v3H3z', rollers: 'M5 8h14v3H5zM4 12h16v3H4zM5 16h14v3H5z', bally: 'M12 3c5 0 7 4 7 9s-2 9-7 9-7-4-7-9 2-9 7-9zM8 9.500h8v3H8z',
  three: 'M12 3c5 0 7 4 7 9s-2 9-7 9-7-4-7-9 2-9 7-9zM8 10h2.500v2H8zM13.500 10H16v2h-2.500zM10 16h4v1.500h-4z', bonnet: 'M12 3c5 0 7 4 7 9v7H5v-7c0-5 2-9 7-9zM12 7a4.500 5 0 1 0 0 10a4.500 5 0 1 0 0-10', beanie: 'M5 16c0-8 2-12 7-12s7 4 7 12zM4 15h16v4H4z',
  bucket: 'M7 12l1.500-7h7L17 12zM3 17l4-5h10l4 5c-5 2-13 2-18 0z', helmet: 'M4 13c0-6 3-9 8-9s8 3 8 9v6H9l-5-3zM11 11h9v4h-9z', pigeon: 'M4 11c0-4 3-6 6.500-6S17 7 17 10l5 1.500-5 1.500c0 5-3 7-7 7s-6-4-6-9zM13 9v.1', turban: 'M4 14c0-6 3.500-9 8-9s8 3 8 9c-2.500 2.500-13.500 2.500-16 0zM6 9l11 6.500M18 9L7 15.500',
  patka: 'M5 15c0-6 2.500-9 7-9s7 3 7 9zM10.500 6V3.500h3V6', kufi: 'M6 8c3-2 9-2 12 0l1 8H5zM5.500 12.500h13', hijab: 'M12 3c5 0 7 4 7 8 0 5 2 7 2 10H3c0-3 2-5 2-10 0-4 2-8 7-8zM12 6.500c2.500 0 4 1.800 4 4.500s-1.500 5-4 5-4-2.300-4-5 1.500-4.500 4-4.500z',
  hoodie: `${JACKET}M8 3c0 4.500 8 4.500 8 0M9 15h6v4H9z`, puffer: `${JACKET}M12 5v16M7 9.500h10M7 13.500h10M7 17.500h10`, cropped: `${JACKET}M12 5v16M7 11h10M7 16h10`, gilet: 'M8 3L6 6v15h12V6l-2-3-2 2h-4zM12 5v16M6 10h12M6 15h12', zip: `${JACKET}M12 5v16M9 15l-1 3M15 15l1 3`, track: `${JACKET}M12 5v16M4.500 8l2.500 1M19.500 8L17 9`,
  retro: `${JACKET}M7 10l5 4 5-4`, polo: 'M8 3L3 7l2 5 2-1v10h10V11l2 1 2-5-5-4-4 4zM12 7v4', longcoat: `${LONG}M12 4v18M8.500 15h2M13.500 15h2`, parka: `${LONG}M8 2c-1 3 0 5 4 5s5-2 4-5M12 7v15`, storm: `${JACKET}M12 5v16M7 11h10M8.500 15h2M13.500 15h2`, rider: `${JACKET}M12 5v16M5 9l3 .5M19 9l-3 .5M7 18h10`,
  leather: `${JACKET}M10 5l5 16`, sheepskin: `${JACKET}M12 5v16M9 3l1 5 2-3 2 3 1-5M7 19h10`, jacket: `${JACKET}M9 3l3 8 3-8M12 11v10`, kurta: `${LONG}M12 4v8M9.500 22v-4M14.500 22v-4`, gown: `${LONG}M12 4v6M6.500 19h11`,
  jogger: `${TROUSERS}M6 18.500h4.500M13.500 18.500H18M7 5h10`, cargo: `${TROUSERS}M6.500 11h3v4h-3zM14.500 11h3v4h-3z`, tight: 'M8 3h8l.5 18h-3.500L12 9l-1 12H7.500z', flare: 'M8 3h8l3 18h-6L12 9l-1 12H5z', tucked: `${TROUSERS}M6 16h4.700M13.300 16H18`, straight: `${TROUSERS}M7 5.500h10M12 5.500V9`, narrow: 'M8 3h8l-.5 18h-2.500L12 9l-1 12H8.500z',
  shalwar: 'M7 3h10c2 6 2 11 0 18h-3L12 10l-2 11H7C5 14 5 9 7 3z', tunic: 'M8 3h8l2 11H6zM9 14v7M15 14v7', skirt: 'M8 3h8l3 18H5zM8 6h8', plimsoll: SHOE, runner: `${SHOE}M4 19c1 2 3 2 4 0M10 19c1 2 3 2 4 0M16 19c1 2 3 2 4 0`, court: `${SHOE}M14 11.500l1 5`, slide: 'M3 16c4-2 14-2 18 0v3H3zM8 15.500c1-5 7-5 9 0', boot: 'M7 3h6v9c3 1 7 2 7 6v3H6zM6 18h14',
  fluffy: 'M3 16c0-3 2-6 6-6 5 0 11 2 12 6v3H3zM6 12v.1M9 11.500v.1M12 12v.1M15 13v.1', brogue: `${SHOE}M16 14c-1 1-1 2-1 3`, pouch: 'M5 8h14v11H5zM5 12h14M2 5l3 3M22 5l-3 3M11 14.500h2', gloves: SIGNS.wave, chain: 'M5 4c0 8 3 13 7 13s7-5 7-13M12 17v4', hoops: 'M7 8a4 4 0 1 0 .1 0M17 8a4 4 0 1 0 .1 0M7 8V5M17 8V5',
  rings: 'M8 11a4.500 4.500 0 1 0 .1 0M16 11a4.500 4.500 0 1 0 .1 0M6 9l2-3 2 3M14 9l2-3 2 3', snood: 'M5 8c4 2 10 2 14 0l1 8c-4 4-12 4-16 0zM5 12c4 2 10 2 14 0', bangle: 'M12 6a8 6 0 1 0 .1 0M12 9a5 3 0 1 0 .1 0', bare: 'M12 4a6 7 0 1 0 .1 0', none: 'M6 12h12',
};
const SETS = { sign: SIGNS, food: FOOD, body: BODY, thing: { pair: SHOE, fists: GLOVE } };
/** The names of what is drawn with the pen, for the sheet of pictures that Roblox gets (tools/roblox/place/boardart.mjs). */
export const SHEET = Object.fromEntries(Object.entries(SETS).map(([kind, set]) => [kind, Object.keys(set)]));

const pen = (d, more = '') => drawing(`<svg class="sketch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"${more}><path d="${d}"/></svg>`);
export const sign = (key) => pen(SIGNS[key] || BOX);

/** ui: for photographs and faces. cutOf: how a piece of clothing with that key is cut. */
export function pictureOf(ui, { kind, id, color, skin, wear }, cutOf) {
  if (kind === 'face') {
    const box = el('span.portrait');
    ui.setFace(box, { color, hat: id, skin, kit: null, wear }, 96);
    return box;
  }
  const lines = SETS[kind]?.[id];
  if (lines) {
    const node = pen(lines);
    if (color) node.style.color = color;
    return node;
  }
  if (kind === 'wear') return pen(CUTS[cutOf(id)] || BOX, ` style="fill:${color};stroke:${/^#[0-3]/.test(color) ? '#c9c4b6' : '#15131d'}"`);
  return ui.picture(id, 96);
}
