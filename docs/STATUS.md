# Status: read this after CLAUDE.md

Last worked on 25 December 2026. Branch `claude/amazing-planck-f77q3c`. Everything below is in this repository.

## Done
- **The fight** (`shared/`): physics, blocking, parrying, dodging, boxing, 13 weapons with a style of their own, injuries, losing limbs and weapons. Held and swung as in reality
  (`docs/HOLDS.md`). Every weapon wins 43 to 55% against all others; the better player wins; six arenas in which the place hardly ever kills anybody by itself.
- **One Life**: lose everything or be let go. **Lessons** with Big Kev. **The grind** (`shared/grind.js`): body, knowing a weapon, looking after gear, Graft; its screens are still missing.
- All of `shared/` plays the same in Luau (`node tools/roblox/check.mjs`).
- **The page**: PC controls, settings, help, X-ray at bad injuries, chart of the body. Network play on one Wi-Fi with `node server.js`, phones by QR code.
- **The map of the open district** with safe streets, road and the Cage (`shared/town.js`), and the frame its drawing hangs in (`client/render/arenas/town*.js`; pictures: `node tools/town.mjs <folder>`).

## In the middle of
What each part is to become, word for word as the helpers got it: `docs/notes/orders/<name>.md` ("scratchpad" there was a temporary folder that no longer exists). A part is finished when `git log` says so.

| part | order | what |
|---|---|---|
| The streets | `feet`, then `eyes` | walking with the weapon in the coat; free camera, controls, signs for safe and road |
| | `rules`, then `panels` | shops, jobs, bando, crews, word, talk (`shared/streets.js` and others); their screens, phone, chat |
| | `high`, `homes`, then `crowd` | drawing Camlock; passers-by, keepers, fox, onlookers at the Cage |
| | `cage` | calling people out, the arena, borders between safe and road |
| | `wear`, then `tailor` | clothes: research, table; clothes one can put on and mix |
| Blows that look real | `bodies`, `films`, `react`, `flesh`, `judge` | knife is held by flesh, bat stops at bone, broken limbs bend, the body answers where it was hit |
| The characters | `look` | last touches to all 18 (seams, wounds on the new bodies, speed with eight) |
| Screens of the grind | `screens` | gym, weapon knowledge and care between the nights of One Life |
| Roblox | `port` | not begun: a command that writes a place file one opens in Studio |

After that: `play` (somebody plays all of it hard and mends it).

## Next
- Balance again after every change of a weapon: `node tools/balance.mjs` (45 to 55% on average for each; the park railing is weakest now with 43).
- Sounds for newer events (punches, slip, beg, spare, stoop). First aid by touch, gamepad and WebRTC guests in One Life have not been tried.
- Speed with eight fighters on an ordinary PC against the budgets in CLAUDE.md. Never tried: real phones, real hotspots, a real graphics card, sound by ear, Roblox Studio.
- Theme and red lines: `docs/THEME.md`.

## Small faults that are known
- One Life: when the only person is out, the bots fight on in `shared/room.js` (the page sends them home with `unbot`); the certificate says only "Finished, by X" if the last event comes late on a very slow machine; two tabs share one life;
  `offerOf(life, 1)` can repeat something that is on offer now; somebody who joined by code and reloads has to type the code again.
- A new picture quality needs a restart of the page (button "Use it now"). Some help pages scroll at 1366 x 768. The wardrobe scrolls on small phones.
- `VALUE` in `shared/bots.js` still ranks axe and sword highest, though all weapons are level. Bots choose their armour in `Bot.kitFor` without much thought.
- `tools/roblox/translate.mjs` does not refuse a loop whose step is no whole number (Luau counts those differently).
- Never tried: changing the enemy with wheel and Q/Tab against a person, the prompt for first aid, a real gamepad.

## Onto your own PC
1. Install Node 22 and Git. 2. `git clone -b claude/amazing-planck-f77q3c https://github.com/danieltorrents1/volleyball-game`
3. In the folder: `node server.js`, or double-click `Play on Windows.bat`. 4. Open Claude Code there and say "read CLAUDE.md and docs/STATUS.md and go on".
