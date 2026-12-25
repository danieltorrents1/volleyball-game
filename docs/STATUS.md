# Status: read this after CLAUDE.md

Last worked on 25 December 2026. Branch `claude/amazing-planck-f77q3c`. Everything below is in this repository.

## Done
- Rules in `shared/`: physics, blocking, parrying, dodging, boxing, injuries, losing limbs and weapons, One Life (kill or spare, permadeath).
- Weapons are held and swung as in reality, both hands on them; the winner goes down on a knee to finish somebody.
- Page: PC controls, settings, help, One Life screens, X-ray at bad injuries, chart of the body after a match.
- All 18 characters in the old simple look on the new skeleton (`client/assets/people/`), Indian, Muslim and Somali Londoners among them.
- Network play on one Wi-Fi with `node server.js`, phones by QR code. Translator to Luau with a check that both play alike.

## In the middle of (do this first)
1. **Rocket, exploding kettle and gliding umbrella were taken out** (owner: nothing ridiculous). Still named in `tools/fx-scenes.js`,
   `tools/audio.html`, `tools/ui.html`, `tools/weapons.html`; unused names: `node tools/scratch/unused.mjs client/render/fx/*.js client/render/*.js`.
   The crossbow's model still has a kitchen knife taped to its end (`client/render/weapons.js`, "stirrup"): remove it, its tip is now 0.8.
2. **Guns were rebuilt**: the gun is raised (`raise`), clicks, and for `sure` seconds the line is fixed; a step aside then makes it miss;
   no guard stops a bullet. Test 16 in `test/combat.test.js` fails: find out whether the test or the rule is wrong.
   Missing: a sound and a small glint for the event `click`, a line in the help, removing the warning ring for bullets in `fx/trails.js`.
3. After that: all tests, and `node tools/roblox/check.mjs` (not run since the guns were rebuilt).
4. Add the **Zombie Knife** (`machete`): the model exists. Needs an entry at the end of `WEAPON_LIST`, `CARRY`, `GRIPS`, `ARMOURY`, `VALUE`.
5. **Balance** (each weapon v the sword, wanted 42 to 58%): crossbow 78, sawn-off 77, disc cutter 73, revolver and machine pistol 65,
   axe 53, bat 47, knife 42, railing 37 to 48, brolly 19, fists 30. Measure: `tools/scratch/arms.sh 60 "" sword axe ...`. Tried and good:
   railing stab 31, dmg 27, recover 0.36. Heavy blows are too strong against the level Local.

## Next
- Look at every character in the game and in a fight; the helpers were stopped while polishing (`docs/notes/look-*.md` are their orders).
  Then delete the parts of `tools/people/` that only made the realistic people.
- Worn cuts and wet skin: `python3 tools/scratch/patch.py client/render/surfaces/shader.js` (uses `client/render/blood/worn.js`).
- `await this.stage.warm(view, cam)` before a fight; the real drill in `client/main.js` (`drill:` is a stand-in).
- Names in code: `python3 tools/scratch/rename.py .` (puff to stamina, tea to doner, fog to feds), then all tests.
- `offerOf` in `shared/life.js` can offer the same thing twice in a row; "End the match" should be hidden in One Life (`client/ui/sheets.js`).
- Measure speed with eight fighters on an ordinary PC against the budgets in CLAUDE.md. Never tried: real phones, real hotspots,
  a real graphics card, sound by ear, Roblox Studio.
- `docs/HOLDS.md` with the sources for how weapons are held, `docs/ROBLOX.md` up to date, credits, README picture.
- Open reports of the helpers: `docs/notes/life.md`, `docs/notes/desk.md`. Theme and red lines: `docs/THEME.md`.

## Onto your own PC
1. Install Node 22 and Git. 2. `git clone -b claude/amazing-planck-f77q3c https://github.com/danieltorrents1/volleyball-game`
3. In the folder: `node server.js`, or double-click `Play on Windows.bat`. 4. Open Claude Code there and say "read CLAUDE.md and docs/STATUS.md and go on".
