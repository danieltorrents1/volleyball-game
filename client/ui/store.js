// What the player has chosen, kept on their own device. Works (for one visit) even where storage is blocked.
import { CAST } from '../../shared/cast.js';
import { COLORS, HATS, SKINS } from '../../shared/constants.js';
import { fitKit } from '../../shared/gear.js';
import { fitProfile } from '../../shared/progress.js';

export const NAME_MAX = 14;

export const DEFAULTS = {
  master: 0.8, sfx: 1, music: 0.5, voice: 0.8,
  gore: 'real', shake: 1, leftHanded: false, buttons: 1, vibrate: true, quality: 'auto', help: true,
  xray: true, sharp: 1, fps: false, capture: false, mouse: 1,
};
const GORE_WAS = { red: 'real', confetti: 'mild' }; // what the levels of blood were called before

const any = (n) => Math.floor(Math.random() * n);

export const randomLook = () => ({ color: any(COLORS.length), hat: any(HATS.length), skin: any(SKINS.length) });

/** Names travel over the network and are painted on signs: one line, no control characters, not too long. */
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
    look: {
      name: cleanName(v?.name) || who.name,
      color: inRange(v?.color, COLORS.length),
      hat: inRange(v?.hat ?? who.hat, HATS.length),
      skin: inRange(v?.skin ?? who.skin, SKINS.length),
      kit: fitKit(v?.kit, Infinity),
    },
    fresh: !v,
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

/** What this player has earned on this phone. */
export const loadRep = () => fitProfile(load('rep'));
export const loadLast = () => load('last')?.mark || null;

export const loadPractice = () => ({ level: 1, count: 1, ...load('practice') });
