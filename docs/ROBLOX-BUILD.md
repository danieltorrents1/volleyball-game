# Building the whole game on Roblox: decisions and order of work

`docs/ROBLOX.md` says how the code gets there and what to do on the first evening; `docs/MMO.md` servers, saving and safety. This page says how everything one sees and hears gets there, who
does what, and in which order. Read in the official documentation on 25 December 2026; numbers in brackets are the sources at the end. **Nobody has seen any of it in Studio yet.**

## The most important thing first: on a PC, Claude Code can see and play it in Studio
Roblox Studio has a door for AI tools built in (an "MCP server", "Quick connect" knows Claude Code) [1]. Through it Claude opens the place file, presses Play, moves, clicks, takes pictures and
films, reads the errors and runs Luau. So from the first day on the PC on, everything below can be checked and mended by Claude itself:
1. Install Roblox Studio and log in. 2. Studio: Assistant > ... > Manage MCP Servers > "Enable Studio as MCP server"; Assistant Settings > MCP Servers > Quick connect > Claude Code.
3. In the project's folder: `claude`, then: "read CLAUDE.md, docs/STATUS.md and docs/ROBLOX-BUILD.md, write the place file, open it in Studio, play it and mend what you see".
Studio also runs a script without anybody clicking: `RobloxStudioBeta.exe --task RunScript --localPlaceFile <place> --runScriptFile <script> --outputFile <log> --quitAfterExecution` [2].

## Decisions
**One command writes the place, nobody builds anything by hand in Studio.** `node tools/roblox/place.mjs <file.rbxlx>` puts the translated rules, our scripts and the models into one file. What was changed in
Studio is lost at the next writing: change it here.

**Models take three steps, one after the other.**
1. *Plain parts*: balls, cylinders, blocks in the right colours. Always works, stays as the fallback and for people far away.
2. *Packed in the file*: the real models as numbers in scripts (18 people, all levels: 1.5 MB of text, their pictures 7 MB), turned into meshes at the start with `EditableMesh` and
   `CreateDataModelContentAsync` [3][4]. Only for trying out in Studio: Roblox does not want models or pictures in published games to come from source code or strings [5].
3. *Real assets*: a script that Studio runs by command (above) publishes each packed model once with `CreatePlatformContentAsync` [4][6], notes the numbers in `tools/roblox/assets.json` and throws the packed data
   out of the place. From then on the place refers to the numbers. It needs the owner's account; the review takes some hours. Until a place has been through this step it must not be published.

**No uploaded picture shows blood.** Uploads are judged by themselves, whatever the label of the game [7]. Blood is made in the game: parts, particles, colours, pictures painted by our code.

**People** are one `Model` each: a skeleton of `Bone`s named like ours, one skinned mesh per part of the body and piece of clothing, all with the same picture. A `Humanoid` that does nothing sits in the model, because
then the engine draws the whole person in one go [8]. A lost arm is a mesh made invisible and a cut made visible. Weapons are stiff meshes welded to the hand bone. The colour of the clothes comes through
`SurfaceAppearance.Color` with `AlphaMode = TintMask`: one picture for everybody [9]. `Player.Character` is this model, so that chat bubbles and voice hang on it; `CharacterAutoLoads` is off.

**How they stand** comes from `shared/figure.js` on every player's machine, into `Bone.Transform` on `PreSimulation`. Measured here (one core): 0.25 ms a person in plain Luau, because native code runs on
servers only [10]; writing 49 bones adds about 0.1 ms. So: whoever is near every frame, from 15 m on every second one, from 30 m on every fourth, behind the camera not at all; the sums in Actors if that is not enough.

**The server** runs the rules and draws nothing: no meshes, no parts, no physics of Roblox. One step costs, in native code on one core here: 2 people 0.5 ms, 8 people 1.7 ms, 16 people 3.6 ms (at worst 7); 16.6 is all there is.

**Wounds** on whoever is near: an `EditableImage` for each person, painted like `client/render/blood/paint.js` does it, a few brush strokes a blow, one picture refreshed per frame [11]. If the memory for it is refused, or on
low quality: small dark meshes on the bone where the blow went in. Decals do not work on skinned meshes.

**The town** is meshes only to look at (`Anchored`, no collisions, `CanQuery` off): walls and floors that stop anybody are the boxes in `shared/town.js`. At most 20,000 triangles a mesh, few pictures of at most 1,024 px, near and far
versions. It is 370 x 300 studs and lies whole inside the streaming distance [12]. Budget as in `CLAUDE.md`; Roblox's guide figure for weak phones is 500 draw calls and 500,000 triangles altogether [13].
Lighting: `LightingStyle` and `PrioritizeLightingQuality` stand in the place file and cannot be changed by scripts; shadows go by themselves on low quality.

**Screens**: what they say comes from `shared/boards.js` (shops, talk, garage) and `shared/hud.js` (blood, breath, wounds, prompts), as plain data. Roblox draws it with `ScreenGui`s that a client script makes; `StarterGui` is not copied without a normal character.
**Buttons** through `InputAction`s [14]; mouse locked with `MouseBehavior.LockCenter`, freed by a button with `Modal`. Keys that Roblox keeps for itself: Esc, F9, F11, F12; "/", Tab, 0 to 9 and Shift only if the part of Roblox that uses them is switched off.

**Talk** is Roblox's own chat with bubbles. What keepers say is our text and shown with `DisplayBubble`. Set phrases for players must go through Roblox's Quick Words by May 2027 [15]: no phrase wheel of our own.

**Sounds**: many short ones in a few long files, cut out with `PlaybackRegion` [16], because uploads are counted (10 to 100 a month without an ID, more with one).

**Saving, matching, bans, reports**: `docs/MMO.md`.

## Order of work
Each step ends with something one can see in Studio. "Here" can be done without Studio, against the stand-in in `tools/roblox/place/mock.luau` and the list of real names in `reference.json`.

| step | what | where | done when |
|---|---|---|---|
| 1 | place file with the fight in plain parts | here (`port`) | double click, Play: one moves, strikes, blocks, loses an arm, the round goes on |
| 2 | first evening in Studio: names, camera, buttons, speed of a server step | PC | no red line in the output, F9 shows under 5 ms a step |
| 3 | real people and weapons, packed; how they stand | here (`models`), then PC | the same pose as in the page, side by side; 60 pictures a second with eight |
| 4 | the streets on the server: `Streets` for all `Players`, walking, zones; the town in meshes | here (`district`), then PC | walk from the gym to the Cage without a hitch |
| 5 | screens, prompts, touch, gamepad | here (`screens`), then PC | buy, wear, mend, call somebody out, with mouse and with thumbs |
| 6 | wounds, blood, X-ray at the three gore levels | here, then PC | the strips of `tools/contact.mjs` beside pictures from Studio |
| 7 | sounds | here (files), PC (upload) | every blow, step and shop is heard |
| 8 | saving with a lock per life, shutdown, coming back | here (against the stand-in), then a private place | pull the plug in the middle of a fight, come back, nothing doubled, nothing lost |
| 9 | real assets instead of packed data | PC, one command | the place file is under 5 MB and has no packed models in it |
| 10 | private test with friends, label questionnaire, then open | owner | `docs/MMO.md`, "Order of building" |

## What only the owner can do
Log into Studio; switch on "Allow Mesh / Image APIs" (Experience Settings > Security); say which account or group owns the game; fill in the questionnaire for the age label; pass the age check that a
Restricted game asks for; decide the questions at the end of `docs/MMO.md`; publish.

## Sources (R/ = https://create.roblox.com/docs/, DF/ = https://devforum.roblox.com/t/)
1 R/studio/mcp · 2 R/studio/cli · 3 R/reference/engine/classes/EditableMesh · 4 R/reference/engine/classes/AssetService · 5 DF/4541898 · 6 DF/5035325 · 7 R/production/promotion/content-maturity ·
8 R/performance-optimization/improve and DF/4147160 · 9 R/art/modeling/surface-appearance · 10 R/luau/native-code-gen · 11 R/reference/engine/classes/EditableImage · 12 R/workspace/streaming ·
13 DF/3127146 (guide written by developers, published by Roblox) · 14 R/input/input-action-system · 15 R/chat/preset-system-guidelines and R/chat/quick-words · 16 R/reference/engine/classes/Sound and R/audio/assets ·
Bones: DF/2650723, R/updates (week of 28 September 2026) · Place files up to 100 MB, scripts up to 200,000 characters: R/projects/place-files
