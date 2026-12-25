# Status: read this after CLAUDE.md

Last worked on 25 December 2026. Branch `claude/amazing-planck-f77q3c`. Everything below is in this repository.

## Done
- **The fight** (`shared/`): physics, blocking, parrying, dodging, boxing, 13 weapons with a style of their own, injuries, losing limbs and weapons. Held and swung as in reality
  (`docs/HOLDS.md`). Every weapon wins 43 to 55% against all others; the better player wins; six arenas in which the place hardly ever kills anybody by itself.
- **One Life**: lose everything or be let go. **Lessons** with Big Kev. All in Luau as well (`node tools/roblox/check.mjs`).
- **The page**: PC controls, settings, help, X-ray at bad injuries, chart of the body. Network play on one Wi-Fi with `node server.js`, phones by QR code.
- **The map of the open district** (`shared/town.js`, `test/town.test.js`): only data, nothing to see yet.

## In the middle of
1. **The streets**, the owner's main wish: `docs/STREETS.md` is plan and contract, with the order of building at its end. Next is step 2.
2. **The grind** (body, knowing a weapon, looking after gear, Graft): rules nearly finished, screens to follow, not merged yet.
3. **The characters**: last touches to all 18 (seams, wounds on the new bodies, speed with eight). If `git log` does not say they are finished: see `docs/notes/look-*.md`.

## Next
- Balance again after every change of a weapon: `node tools/balance.mjs` (45 to 55% on average for each; the park railing is weakest now with 43).
  Armour sets: tank and knight win 40 to 50%, butcher 55 to 63%: bring them together (`shared/gear.js`), measure with `node tools/tourney.mjs --suite kits`.
- Sounds for newer events (punches, slip, beg, spare, stoop). First aid by touch, gamepad and WebRTC guests in One Life have not been tried.
- Speed with eight fighters on an ordinary PC against the budgets in CLAUDE.md. Never tried: real phones, real hotspots, a real graphics card, sound by ear, Roblox Studio.
- `docs/ROBLOX.md` up to date (it still talks of 18 modules), `docs/MMO.md` to fit the open district, credits, README (PC first, picture).
- Theme and red lines: `docs/THEME.md`. Open reports: `docs/notes/life.md`, `docs/notes/desk.md`.

## Onto your own PC
1. Install Node 22 and Git. 2. `git clone -b claude/amazing-planck-f77q3c https://github.com/danieltorrents1/volleyball-game`
3. In the folder: `node server.js`, or double-click `Play on Windows.bat`. 4. Open Claude Code there and say "read CLAUDE.md and docs/STATUS.md and go on".
