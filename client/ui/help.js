// How to fight: the chapters of the help. Every number comes from the rules themselves, so this cannot go out of date.
import { BOX, BUTT, COUNTER, DUCK, GUARD, KICK, STAMINA, SHAVE, STEP, STOOP } from '../../shared/fighter.js';
import { GEAR, KITS, SLOTS, STUFF, WEIGHT } from '../../shared/gear.js';
import { AID, HYPE } from '../../shared/injury.js';
import { LIFE } from '../../shared/life.js';
import { TOWN } from '../../shared/streets.js';
import { PUNCHES, WEAPONS, WEAPON_LIST } from '../../shared/weapons.js';
import { STAKES, ZONES } from '../../shared/words.js';
import { BodyChart } from './anatomy.js';
import { WORST } from './anatomy-words.js';
import { stops } from './armour.js';
import { choice, el, show } from './dom.js';
import { picture } from './glyphs.js';
import { PAD, keys } from './keys.js';

const DEVICES = [['keys', 'Mouse and keys'], ['pad', 'Gamepad'], ['touch', 'Touch']];
const s2 = (v) => `${+v.toFixed(2)} s`;
const m1 = (v) => `${+v.toFixed(1)}\u00a0m`;

/** What the buttons are called on each device. */
const called = (device) => {
  if (device === 'touch') return { block: 'Block', dodge: 'Dodge', grab: 'Grab', hype: 'Hype', strike: 'a tap', aim: 'drag' };
  if (device === 'pad') return { block: PAD.block, dodge: PAD.dodge, grab: PAD.grab, hype: PAD.hype, strike: PAD.strike, aim: 'push the right stick' };
  return { block: keys.say('block'), dodge: keys.say('dodge'), grab: keys.say('grab'), hype: keys.say('hype'), strike: keys.say('strike'), aim: 'move the mouse' };
};
const WALKS = ['up', 'left', 'down', 'right'];
const DODGE = `Tap while walking: a quick step. Tap standing still: a duck. Hold longer than ${STEP.hold} s: a jump`;
const GRAB = 'Picks up, headbutts, spares, throws. The screen says which';
const cap = (what) => ['key', keys.main(what)];
const both = (what) => keys.map[what].filter(Boolean).map((c) => keys.cap(c)).join(' or ');
const usual = (what, code, drawn) => (keys.map[what].includes(code) ? drawn : cap(what));
const BASICS = {
  keys: () => [
    [['walkKeys', ...WALKS.map((k) => keys.main(k))], 'Walk', 'You always face the one you fight'],
    [usual('strike', 'Mouse0', 'tapMouse'), 'Stab or shoot', 'Click the exact spot. The part under the mouse lights up'],
    [usual('strike', 'Mouse0', 'slashMouse'), 'Slash', 'Drag across the part you want off, the way you want to cut'],
    [usual('strike', 'Mouse0', 'holdMouse'), 'Heavy blow', 'Hold, then drag or let go. Block calls it off: a feint'],
    [usual('block', 'Mouse2', 'blockMouse'), 'Block', `${both('block')}. Move the mouse to cover one side, down for the legs`],
    [cap('dodge'), 'Dodge', DODGE],
    [cap('grab'), 'Use', GRAB],
    [cap('next'), 'Next enemy', `${both('next')}. Or just strike at them`],
  ],
  pad: () => [
    ['walkPad', 'Walk', 'Left stick'],
    ['tapPad', 'Stab or shoot', `Tap ${PAD.strike}`],
    ['slashPad', 'Slash', 'Flick the right stick the way you want to cut'],
    ['holdPad', 'Heavy blow', `Hold ${PAD.strike}, then let go. ${PAD.block} calls it off: a feint`],
    ['blockPad', 'Block', `Hold ${PAD.block}. The right stick covers one side, down for the legs`],
    ['leapPad', 'Dodge', DODGE],
    ['grabPad', 'Use', `X or Y. ${GRAB}`],
    ['switchPad', 'Next enemy', 'If you have a choice'],
  ],
  touch: (left) => [
    ['walkTouch', 'Walk', `${left ? 'Right' : 'Left'} thumb`],
    ['tapTouch', 'Stab or shoot', 'Tap the exact spot'],
    ['slashTouch', 'Slash', 'Swipe across the part you want off'],
    ['holdTouch', 'Heavy blow', 'Hold, then swipe or let go. Block calls it off: a feint'],
    ['blockTouch', 'Block', 'Hold it. Drag to cover one side, down for the legs'],
    ['leapTouch', 'Dodge', DODGE],
    ['grabTouch', 'Grab', GRAB],
  ],
};
const share = (n) => (n === 0.5 ? 'half a bolt' : n === 1 ? 'a whole one' : `${n} bolts`);
const TRICKS = (b) => [
  ['parry', 'Parry', `Press ${b.block} at most ${GUARD.parry} s before the blow lands: they lose their balance. Within ${GUARD.spotOn} s it is spot on, and they reel for longer.`],
  ['counter', 'Counter-cut', `Slash quickly at most ${COUNTER.window} s before their blow lands, towards the side it comes from. Theirs is knocked aside, yours carries on.`],
  ['shave', 'Close shave', `Dodge late, so that the blow only just misses. For ${SHAVE.lasts} s your answer comes quicker.`],
  ['duck', 'Duck and hop', `Standing still, tap ${b.dodge} to duck high cuts for ${DUCK.time} s. Hold it to hop over low ones.`],
  ['gun', 'Guns', `Nothing you hold stops a bullet. The gun comes up, then it clicks: from there to the shot, ${WEAPONS.pistol.sure} s, it points where it points. ${b.dodge} sideways at the click and it misses. Too early, and it follows you.`],
  ['bend', 'Bend down', `A weapon on the ground: ${b.grab} bends you down, ${s2(STOOP.down)} there and ${s2(STOOP.up)} back up. You cannot guard, and a blow in the back counts ${STOOP.back === 2 ? 'double' : `${STOOP.back} times`}. Make room first. Theirs lies there? Wait for it.`],
  ['butt', 'Headbutt', `${b.grab} when you are nose to nose, about ${m1(BUTT.range)}. Beats any guard, but takes ${BUTT.windup} s: step back if you see it coming.`],
  ['kick', 'Dropkick', `Walk at them and hold ${b.dodge}, from within ${m1(KICK.range)}. It beats a guard. Miss, and you are on the floor.`],
  ['aid', 'First aid', `Hold ${b.grab} when nobody is near. Each wound takes ${AID.takes} s, the worst first. Any blow interrupts it.`],
  ['hype', 'Hype', `Bolts, earned by skill: a parry, close shave or headbutt is ${share(HYPE.parry)}, spot on or a counter-cut ${share(HYPE.spotOn)}. With all ${HYPE.max}, press ${b.hype}: for ${HYPE.lasts} s injuries do not slow you, nothing bleeds, and it ends a stagger.`],
];

// ---- Boxing: which stroke is which punch, and what the head can do about it (see #punch and #weave in shared/fighter.js).

const STROKE = {
  keys: { tap: 'Click', hold: 'Hold, let go', across: 'Drag across', up: 'Drag up', down: 'Drag down' },
  pad: { tap: `Tap ${PAD.strike}`, hold: `Hold ${PAD.strike}, let go`, across: 'Flick across', up: 'Flick up', down: 'Flick down' },
  touch: { tap: 'Tap', hold: 'Hold, let go', across: 'Swipe across', up: 'Swipe up', down: 'Swipe down' },
};
const PUNCH = [
  ['jab', 'Jab', (d) => d.tap, 'Lean left, right or back'],
  ['cross', 'Cross', (d) => `${d.tap} again within ${BOX.combo} s`, 'Lean left, right or back'],
  ['hook', 'Hook', (d) => d.across, 'Roll under it, pull back, or lean in towards the side it comes from'],
  ['uppercut', 'Uppercut', (d) => d.up, 'Lean left or right. Hands up do not stop it'],
  ['overhand', 'Overhand', (d) => d.down, 'Lean left or right'],
];
const boxing = (ui, device) => {
  const b = called(device);
  const all = PUNCH.map(([key]) => PUNCHES[key]);
  const top = Math.max(...all.map((p) => p.dmg));
  return [
    el('p', null, 'No weapon, no problem. The stroke makes the punch, the place decides whether it goes to the head or the body. Body work takes their stamina.'),
    el('table.punches', null,
      el('thead', null, el('tr', null, ['Punch', 'Your hand', 'Lands after', 'Hurts', 'What beats it'].map((t) => el('th', { scope: 'col' }, t)))),
      el('tbody', null, PUNCH.map(([key, name, how, out]) => {
        const p = PUNCHES[key];
        const bar = el('i.much');
        bar.style.setProperty('--v', p.dmg / top);
        return el('tr', null, el('th', { scope: 'row' }, name), el('td', null, how(STROKE[device])), el('td', null, s2(p.windup + p.strike)), el('td', null, bar, String(p.dmg)), el('td', null, out));
      }))),
    moves([
      ['weave', 'Move your head', `Hold ${b.block} and ${b.aim}: left, right, back (up) or under (down). For ${BOX.fresh} s their blow still goes where your head was. Leaning there early is no use: the next one finds you.`],
      ['parry', 'One, two', `The other hand within ${BOX.combo} s comes ${Math.round((1 - BOX.flow) * 100)}% quicker. A blow that has just missed opens them up: hit back at once.`],
    ], '.long'),
    el('p.wise', null, `Each move of the head costs ${BOX.stamina} stamina, and only one every ${BOX.again} s counts. Lean with a hook instead of into it and it hurts more.`),
  ];
};

// ---- Weapons: each has its own way of fighting, none is better than the others. Numbers for those who like to compare.

const lands = (w) => (w.kind === 'gun' ? s2(w.raise + w.sure) : w.kind === 'saw' ? s2(w.windup) : w.kind === 'fists' ? `From ${s2(PUNCHES.jab.windup + PUNCHES.jab.strike / 2)}` : s2(w.windup + w.strike / 2));
const far = (w) => (w.kind === 'gun' ? (w.speed * w.life < 12 ? m1(w.speed * w.life) : 'Far') : m1(w.reach[1]));
const harm = (w) => (w.kind === 'gun' ? `${Math.round(w.dmg * w.fan.length)} a shot` : w.kind === 'saw' ? `${w.dmg} a second` : w.kind === 'fists' ? `${PUNCHES.jab.dmg} to ${PUNCHES.overhand.dmg}` : `${w.dmg}, stab ${w.stab}`);
const tires = (w) => (w.kind === 'gun' ? `${w.ammo} shots` : w.kind === 'saw' ? `${w.stamina} a second` : w.kind === 'fists' ? `${PUNCHES.jab.stamina} to ${PUNCHES.overhand.stamina}` : String(w.stamina));
const arsenal = (ui) => [
  el('p', null, 'Every one of them can win, and none does it for you. Find the one that fights the way you do.'),
  el('table.punches.arsenal', null,
    el('thead', null, el('tr', null, ['Weapon', 'Lands after', 'Reach', 'Harm', 'Stamina', 'On foot'].map((t) => el('th', { scope: 'col' }, t)))),
    el('tbody', null, WEAPON_LIST.map((w) => el('tr', null,
      el('th', { scope: 'row' }, el('div', null, ui.picture(w.key, 72), el('div', null, w.name, el('small', null, w.style)))),
      el('td', null, lands(w)), el('td', null, far(w)), el('td', null, harm(w)), el('td', null, tires(w)),
      el('td', null, w.mass ? `${Math.round(WEIGHT.carry * w.mass * 100)}% slower` : 'Quickest'))))),
];

const HARM = [
  ['cuts', 'Cuts', 'Sever tendons. Arm: weak grip, and a parry knocks the weapon away. Leg: slow feet. Keep at it and the limb comes off.'],
  ['stabs', 'Stabs', 'Open arteries, gut and lung. Arteries and gut bleed until somebody ties them off, so first aid or a quick win.'],
  ['crushes', 'Crushing blows', 'Bats, fists and boots break bones and ribs: weak blows, costly dodges, less stamina. The best answer to armour.'],
];
const DEADLY = [
  ['Neck.', 'Cut it through. The head is off, bruv.'],
  ['Heart.', 'One charged stab, a little to their left.'],
  ['Brain.', 'Stabs and shots to the head add up.'],
  ['Out cold.', 'So do knocks on the head, but those wear off.'],
];
const PER_CENT = (n) => `${+(n * 100).toFixed(1)}%`;
const PIECES = SLOTS.flatMap((slot) => GEAR[slot]).filter((g) => g.weight);
/** [name, what it lets through, which pieces]: the three stuffs, then the pieces that are a law unto themselves. */
const STUFFS = [
  ...[['padding', 'Padding'], ['mail', 'Mail'], ['plate', 'Plate']].map(([key, name]) => [name, STUFF[key].lets, PIECES.filter((g) => g.stuff === key && !g.lets).map((g) => g.name).join(', ')]),
  ...PIECES.filter((g) => g.lets).map((g) => [g.name, g.lets, g.blurb]),
];

const moves = (list, cls = '') => el(`ul.moves${cls}`, null, list.map(([pic, name, how]) => el('li', null, picture(...[pic].flat()), el('div', null, el('strong', null, name), el('span', null, how)))));

/** What is different out in the streets, by device: [picture, name, how]. */
const STREETS = (device) => {
  const words = { grab: 'Grab', draw: 'Draw', phone: 'Phone', talk: 'Talk' };
  const on = (what) => (device === 'touch' ? ['press', words[what]] : device === 'pad' ? ['key', PAD[what]] : cap(what));
  const walk = { touch: ['walkTouch', 'Left thumb. Look round with the right one'], pad: ['walkPad', 'Left stick. Look round with the right one'],
    keys: [['walkKeys', ...WALKS.map((k) => keys.main(k))], `Look round with the mouse. ${keys.say('stroll')} held down: no hurry`] }[device];
  return [
    [walk[0], 'Walk', walk[1]],
    [on('grab'), 'Use', 'Does what is in front of you: eat, buy, knock, talk, pick up. A sign says what'],
    [on('draw'), 'Weapon out', 'Out of the coat, or back in. Not in safe streets'],
    [on('phone'), 'Phone', `Map, jobs, your crew and your things. ${device === 'touch' ? words.talk : device === 'pad' ? PAD.talk : keys.say('talk')}: say something to whoever is near`],
  ];
};
const tips = (list) => el('ol.tips', null, list.map(([a, b]) => el('li', null, el('strong', null, `${a}.`), ` ${b}`)));
const upper = (s) => s[0] + s.slice(1).toLowerCase();

const PAGES = {
  streets: ['Streets', (ui, device) => [
    moves(STREETS(device)),
    el('h3', null, 'Where you are'),
    tips([ZONES.safe, ZONES.road, ZONES.cage].map(([a, b]) => [a === ZONES.cage[0] ? 'The Cage' : upper(a), b])),
    el('h3', null, 'Fights in the Cage'),
    tips(STAKES),
    el('p.wise', null, `What you carry can be taken. What is at home is safe. For your first ${TOWN.fresh} minutes nobody lays a hand on you, unless you draw first or carry more than ${TOWN.rich} Ps.`),
  ]],
  basics: ['Basics', (ui, device) => [
    moves(BASICS[device](ui.options.leftHanded)),
    el('p.wise', null, `The blue bar is stamina. Blows, blocks and dodges cost some, and it comes back ${STAMINA.wait} s after the last. Run out and it is peak for you.`),
  ]],
  tricks: ['Tricks', (ui, device) => [el('h3', null, 'Tricks that win fights'), moves(TRICKS(called(device)), '.long')]],
  arms: ['Weapons', arsenal],
  boxing: ['Boxing', boxing],
  harm: ['What hurts', () => [
    whatHurts(),
    el('h3', null, 'What hurts how'),
    moves(HARM, '.long'),
    el('h3', null, 'The four deadly places'),
    el('div.deadly', null, picture('deadly'), el('ol.tips', null, DEADLY.map(([a, b]) => el('li', null, el('strong', null, a), ` ${b}`)))),
    el('p.wise', null, 'Or you just bleed out. Eat a doner: it heals you and grows back a limb. Nobody asks how.'),
  ]],
  armour: ['Armour', () => [
    el('p', null, `The rules of a fight set the limit: ${KITS.filter((k) => k.budget).map((k) => `${k.name} ${k.budget}`).join(', ')} of weight. Pick your pieces in the wardrobe beside your character.`),
    el('h3', null, 'What it stops'),
    el('div.stuffs', null, STUFFS.map(([name, lets, worn]) => {
      const bars = stops();
      bars.set(lets);
      return el('div', null, el('strong', null, name), bars.node, el('small', null, worn));
    })),
    el('h3', null, 'What it costs'),
    el('ol.tips', null, [
      ['Weight.', `Each point: ${PER_CENT(WEIGHT.run)} slower, ${PER_CENT(WEIGHT.regen)} slower stamina, quick steps cost ${PER_CENT(WEIGHT.step)} more.`],
      ['Gaps.', 'Bare places stay bare. Some pieces only cover the front.'],
      ['Wear.', 'What it stops still costs you stamina, and battered pieces fall off.'],
    ].map(([a, b]) => el('li', null, el('strong', null, a), ` ${b}`))),
  ]],
  life: ['One Life', (ui, device) => {
    const b = called(device);
    return [
      el('p', null, 'You own what you wear and carry, until somebody takes it. A new life begins with a kitchen knife. After every night you pick one new thing.'),
      moves([
        ['mercy', 'Beat somebody', `They lie there for ${LIFE.floor} s, and you decide. Strike with ${b.strike} to finish: you take everything, and their life is over. ${b.grab} to spare: they live, and you take the best thing you do not have.`],
        ['deadly', 'Get beaten', 'Press anything to beg. It moves some more than others. Nobody decides in time? Then you get away.'],
      ], '.long'),
      el('h3', null, 'What costs what'),
      el('ol.tips', null, [
        ['Finished.', 'Everything is gone. A new life begins.'],
        ['Spared.', 'One thing is gone, the best they lack.'],
        ['Accidents.', 'The river, a road, a train: your best thing, never your life.'],
        ['Walking out.', 'Your best thing. While you lie on the floor: your life.'],
      ].map(([a, t]) => el('li', null, el('strong', null, a), ` ${t}`))),
      el('p.wise', null, 'Word gets round. Those who spare are spared more often.'),
    ];
  }],
};

/** The body to turn round: where things break, and what each does to you. */
function whatHurts() {
  const c = new BodyChart({ title: 'What hurts' });
  c.set(WORST);
  return c.node;
}

const DEVICED = new Set(['streets', 'basics', 'tricks', 'boxing', 'life']); // chapters in which buttons are named

export function helpSheet(ui) {
  let page = ui.streets ? 'streets' : 'basics';
  let device = ui.touch ? 'touch' : 'keys';
  const box = el('div.chapter');
  const paint = () => {
    show(devices.node, DEVICED.has(page));
    box.replaceChildren(...PAGES[page][1](ui, device));
    box.parentNode?.scrollTo(0, 0);
  };
  const pages = choice({ label: 'Chapter', choices: Object.entries(PAGES).map(([key, [name]]) => [key, name]), value: page, onpick: (v) => { page = v; ui.sound('ui.tap'); paint(); }, cls: 'chapters many' });
  const devices = choice({ label: 'Controls', choices: DEVICES, value: device, onpick: (v) => { device = v; ui.sound('ui.toggle'); paint(); }, cls: 'devices' });
  paint();
  return { title: 'How to fight', wide: true, tabs: pages.node, body: [devices.node, box] };
}

