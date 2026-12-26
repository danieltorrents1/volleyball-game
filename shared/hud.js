// What the screen of a fight says, worked out once: blood, breath, wounds and what they do, the weapon, whom one is aiming at, what the Grab key would do, finish or
// spare. Plain data, already in words, with shares from 0 to 1 and colours by their name. The page draws it with HTML (client/ui/hud.js), Roblox with a ScreenGui:
// neither rounds anything, and neither knows a word or a condition. What stands on the boards of the streets is worked out in boards.js.
//
//   said = hudOf(view, me, { target, grab, verdict, keys, touch, helps, brave, players, streets, coat, watching, before: said })
//
// me: our own fighter in the view, or null. o.target: whom we are aiming at, or null. grab: what the Grab key would do (client/prompts.js). verdict: who lies beaten and
// who decides (client/verdict.js), or null. keys: what is written on them, { grab, strike, hype }. touch: played with thumbs, helps: hints are wanted, brave: there is
// Hype to spend. players: whose blood is to be seen along the top, streets: out in the streets, coat: the line of that name in linesOf (boards.js), or null, watching: the
// name of whoever one is looking at while one is out. before: what came out last time, or null: a body about which nothing has changed is the same one then, so that
// whoever draws it has nothing to do.
import { clockOf } from './blocks.js';
import { COLORS, PART_COUNT, PHASE, clamp } from './constants.js';
import { GEAR, SLOTS } from './gear.js';
import { FORCE, HYPE, INJURIES, REGION_COUNT, REGION_OF } from './injury.js';
import { BRANCH } from './rig.js';
import { WEAPON_LIST } from './weapons.js';
import { DOES, HUD, JUDGE, fill } from './words.js';

const LOW = 30; // blood and breath at which their bars throb
const FEDS = 20; // seconds of notice before the feds close in
const TIMED = 360; // where no feds come it is the clock that ends it, after so many seconds
const STATES = ['fine', 'hurt', 'ruined'];

/** Nothing to say at all. */
export const BLANK = { own: null, foe: null, clock: null, feds: '', watching: '', prompt: null, judge: null, others: [] };

/** Bars move in steps of one percent: finer than anyone can see, and it saves most of the work. */
const share = (v) => Math.round(clamp(v, 0, 100)) / 100;

// Several small numbers as one.
function packed(list, base) {
  let n = 0;
  for (const v of list) n = n * base + v;
  return n;
}

/**
 * The little figure: { parts, signs, key }. parts: one for each part of the body and the collar last, { look: 'fine', 'hurt', 'ruined', 'gone' or 'collar', plate: '' = bare, 'whole' or
 * 'dented' = what armour covers it }. signs: [{ kind: 'tendon' cut, 'bone' broken, 'wrap' bandaged or 'drop' bleeding, region }]. all: our own body, about which we know everything;
 * of others one knows what one sees.
 */
function bodyOf(f, all, before) {
  const { off, gush } = f;
  const [wounds, mended] = all ? [f.wounds, f.mended] : [0, 0];
  let worn = 0;
  if (all) for (const w of f.worn) worn = worn * 2 + (w ? 1 : 0);
  const key = [packed(f.doll, 4), off, gush, wounds, mended, packed(f.kit, 8), worn];
  if (before !== null && before.key.every((v, i) => v === key[i])) return before;
  let gone = 0;
  for (let i = 0; i < PART_COUNT; i++) {
    // Without a list of parts a region that is gone is gone altogether; otherwise what is left of it stays.
    if ((off & (1 << i)) !== 0) gone |= BRANCH[i];
    else if (off === 0 && f.doll[REGION_OF[i]] === 3) gone |= 1 << i;
  }
  const parts = [];
  for (let i = 0; i <= PART_COUNT; i++) {
    const collar = i === PART_COUNT; // a piece of its own, and it goes with the head
    const lost = (gone & (1 << (collar ? 0 : i))) !== 0;
    const slot = lost ? -1 : SLOTS.findIndex((name, j) => GEAR[name][f.kit[j]].covers.includes(i));
    parts.push({ look: collar ? 'collar' : lost ? 'gone' : STATES[Math.min(2, f.doll[REGION_OF[i]])], plate: slot < 0 ? '' : all && f.worn[slot] ? 'dented' : 'whole' });
  }
  const signs = [];
  for (let region = 0; region < REGION_COUNT; region++) {
    let [tendon, bone, wrap] = [false, false, false];
    for (const j of INJURIES) {
      if (j.region !== region || (wounds & j.bit) === 0) continue;
      if ((mended & j.bit) !== 0) wrap = true;
      else if (j.key === 'tendon') tendon = true;
      else if (j.force === FORCE.CRUSH) bone = true;
    }
    if (tendon) signs.push({ kind: 'tendon', region });
    if (bone) signs.push({ kind: 'bone', region });
    if (wrap) signs.push({ kind: 'wrap', region });
    if ((gush & (1 << region)) !== 0) signs.push({ kind: 'drop', region });
  }
  return { key, parts, signs };
}

// Three bolts of Hype, how full each of them is. While it is being spent they go out one after the other with the time that is left.
function boltsOf(f) {
  const n = f.hyped > 0 ? Math.ceil(f.hyped * HYPE.max * 8) / 8 : f.hype;
  const list = [];
  for (let i = 0; i < HYPE.max; i++) list.push(clamp(n - i, 0, 1));
  return list;
}

/** What anybody can see of a fighter. */
const stateOf = (f, all, before) => ({
  blood: share(f.blood), breath: share(f.stamina), brave: f.hyped > 0, bolts: boltsOf(f), full: f.hype >= HYPE.max || f.hyped > 0, body: bodyOf(f, all, before === null ? null : before.body),
});

// The most important thing about ourselves right now, in a word: { kind, text, done: how much of it is done }.
function noteOf(me) {
  if (me.aid > 0) return { kind: 'aid', text: HUD.aid, done: Math.round(me.aid * 20) / 20 };
  if (me.hyped > 0) return { kind: 'hyped', text: HUD.hyped, done: 0 };
  if (me.gush > 0) return { kind: 'bleeds', text: HUD.bleeds, done: 0 };
  if (me.slack) return { kind: 'slack', text: HUD.slack, done: 0 };
  return null;
}

// away: it is in the coat, and where says so. ammo: '' for what does not shoot. toss: the key that throws it, '' if that key does something else now.
function weaponOf(me, coat, toss) {
  const w = WEAPON_LIST[me.w];
  const away = me.w === 0 && coat !== null;
  const shoots = (w.ammo ?? 0) > 0;
  return {
    key: away ? coat.icon.id : w.key, name: away ? coat.text : w.name, away, where: away ? coat.note : '',
    ammo: shoots ? `${me.ammo}` : '', empty: shoots && me.ammo === 0, toss,
  };
}

// One line below the fight: a key and what it would do right now.
function promptOf({ act, w, p }, key) {
  if (act === null || act === 'throw') return null; // that one stands beside the weapon
  const [what, more] = DOES[act];
  return { cap: key, what: p === null ? what : `${what}: ${WEAPON_LIST[w].name}`, more, risky: act === 'stoop' };
}

// Finish or spare, and for the other one: beg. left: how much of the time is left, -1 = there is no hurry. far: too far away to spare them.
function judgeOf(v, keys, touch) {
  const left = v.left === null ? -1 : Math.round(v.left * 100) / 100;
  if (v.lost) {
    const beg = v.begs > 0 ? JUDGE.heard : touch ? JUDGE.tap : JUDGE.press;
    return { lost: true, title: JUDGE.beaten, text: `${beg} ${fill(JUDGE.waits, { name: v.name === '' ? JUDGE.winner : v.name })}`, left, far: false, finish: null, mercy: null };
  }
  return {
    lost: false, title: v.name === '' ? JUDGE.nobody : fill(JUDGE.title, { name: v.name }), text: '', left, far: !v.near,
    finish: { cap: keys.strike, what: JUDGE.finish, brings: v.all === '' ? JUDGE.nothing : fill(JUDGE.all, { things: v.all }) },
    mercy: { cap: keys.grab, what: v.near ? JUDGE.spare : JUDGE.closer, brings: v.best === '' ? JUDGE.remember : fill(JUDGE.best, { thing: v.best }) },
  };
}

function fedsOf(secs) {
  if (secs > FEDS) return '';
  return secs > 0 ? fill(HUD.fedsIn, { n: Math.ceil(secs) }) : HUD.feds;
}

/**
 * { own, foe, clock, feds, watching, prompt, judge, others }. own: ourselves as long as we live, or null: { blood, breath, pale, spent: their bars throb, brave, bolts, full, body, spend: the key
 * that spends the Hype or '', note, weapon }. foe: { name, color, blood, breath, open: cannot guard, brave, bolts, full, body } or null. clock: '' before it starts, null where there is
 * none. feds: how long until they come, or ''. prompt: { cap, what, more, risky } or null. judge: see judgeOf. others: [{ id, blood, dead }].
 */
export function hudOf(view, me, { target, grab, verdict, keys, touch, helps, brave, players, streets, coat, watching, before }) {
  const fights = view.phase === PHASE.FIGHT;
  const timed = view.fedsStart > 1e9; // no feds at all
  const hints = helps && fights;
  const alive = me !== null && me.alive;
  const last = before ?? BLANK;
  const judge = verdict !== null && fights ? judgeOf(verdict, keys, touch) : null;
  return {
    own: alive ? {
      ...stateOf(me, true, last.own), pale: me.blood < LOW, spent: me.stamina < LOW, spend: hints && brave ? keys.hype : '', note: noteOf(me),
      weapon: weaponOf(me, coat, hints && grab.act === 'throw' ? keys.grab : ''),
    } : null,
    foe: target === null ? null : { ...stateOf(target, false, last.foe), name: target.name, color: COLORS[target.color].key, open: target.stun },
    clock: streets ? null : !fights ? '' : clockOf(timed ? TIMED - view.clock : view.t),
    feds: streets || timed || !fights ? '' : fedsOf(view.fedsStart - view.t),
    watching: watching === '' ? '' : fill(HUD.watching, { name: watching }),
    prompt: hints && judge === null ? promptOf(grab, keys.grab) : null,
    judge,
    others: players.map((p) => {
      const f = view.fighters.find((o) => o.pid === p.id && o.alive) ?? null;
      return { id: p.id, blood: f === null ? 0 : share(f.blood), dead: f === null };
    }),
  };
}
