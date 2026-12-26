// What the player has chosen, kept on their own device. Works (for one visit) even where storage is blocked.
import { CAST } from '../../shared/cast.js';
import { BOT_LEVELS, COLORS, HATS, MAX_PLAYERS, SKINS } from '../../shared/constants.js';
import { fitKit } from '../../shared/gear.js';
import { fitProfile } from '../../shared/progress.js';

export const NAME_MAX = 14;

export const DEFAULTS = {
  master: 0.8, sfx: 1, music: 0.5, voice: 0.8,
  gore: 'real', shake: 1, leftHanded: false, buttons: 1, vibrate: true, quality: 'auto', help: true,
  xray: true, sharp: 1, fps: false, capture: false, mouse: 1, invert: false, line: 'off',
};
const GORE_WAS = { red: 'real', confetti: 'mild' }; // what the levels of blood were called before

const any = (n) => Math.floor(Math.random() * n);

export const randomLook = () => ({ color: any(COLORS.length), hat: any(HATS.length), skin: any(SKINS.length) });

/** Names are painted on signs: one line, no control characters, not too long. */
export const cleanName = (s) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('');

export function load(key) {
  try {
    const v = JSON.parse(localStorage.getItem(`london-simulator.${key}`));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(`london-simulator.${key}`, JSON.stringify(value));
  } catch {
    // Private browsing or a full disk: the choice still counts until the page is closed.
  }
}

const inRange = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : any(n));

export function loadLook() {
  const v = load('look');
  // Somebody new comes in as one of the cast, until they have made up a character of their own.
  const who = CAST[any(CAST.length)];
  return {
    name: cleanName(v?.name) || who.name,
    color: inRange(v?.color, COLORS.length),
    hat: inRange(v?.hat ?? who.hat, HATS.length),
    skin: inRange(v?.skin ?? who.skin, SKINS.length),
    kit: fitKit(v?.kit, Infinity),
  };
}

/** Stored options on top of the defaults, ignoring anything that is not of the kind expected. */
export function loadOptions(start) {
  const out = { ...DEFAULTS, ...start };
  const kept = load('options') || {};
  for (const k of Object.keys(DEFAULTS)) if (typeof kept[k] === typeof DEFAULTS[k]) out[k] = kept[k];
  out.gore = GORE_WAS[out.gore] || out.gore;
  return out;
}

/** What this player has earned. */
export const loadRep = () => fitProfile(load('rep'));
export const loadLast = () => load('last')?.mark || null;

/**
 * The fight against bots as it was left last time: { settings as in shared/room.js, team: ours, bots: [{ level, team }] }.
 * The room looks at the settings and the teams itself, and leaves out what makes no sense.
 */
export function loadSetUp() {
  const v = load('setup');
  const bots = Array.isArray(v?.bots) ? v.bots.filter((b) => BOT_LEVELS[b?.level]) : [{ level: 1 }];
  return { settings: v?.settings, team: v?.team, bots: bots.slice(0, MAX_PLAYERS - 1) };
}
