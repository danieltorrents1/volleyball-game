# What is still open, and what we learned the hard way

Read the part you are about to touch, not the whole page. In every part the most important thing comes first. Done? Delete the line. What is done and what comes next: `docs/STATUS.md`.
What only Roblox Studio can answer stands in `docs/ROBLOX-BUILD.md`, "Try first in Studio".

## Never tried by anybody
A real graphics card, a real phone, a real gamepad, any browser but Chromium, the sounds by ear, Roblox Studio. All pictures and all frame times so far come from a machine without a graphics card.

## The blow (`shared/contact.js`, `strike.js`, `landing.js`, `touch.js`, `fall.js`; pictures: `tools/contact.mjs`)
Somebody who did not know the code judged every scene harshly on 26 December. Bat on forearm, axe, sword on forearm, punches, dead eyes and faces in pain are mended since. Still open, what is seen most first:
- Bat on the ribs, and in the first quarter of a second on the knee: the whole person slides back upright, 60 cm.
- Shots: the blood comes as a loose cloud beside the wound instead of out of it.
- Trimmer on the arm: the arm stays in the disc for 0.8 s. Everybody answers alike: whatever hits, the weapon stays up.
- Small leaps in the picture right after a blow: sword on forearm and chest at 83 ms, trimmer on arm just before it, the shin of whoever is dropkicked at 117 ms. In the rules, not in the look: the knife's arm jumps 10 cm in one step of a wind-up, a jab 7 cm in its first.
- Whoever dies standing sinks with the face past the blade that is being drawn back (300 ms).
- Blood on the thighs of a long loose coat can lie up to 5 cm beside it; a leg cut off under the checked cotton of `macawiis` leaves a small gap at the hip.

Learned:
- Measure what is seen to move, not the gap between what is shown and what the rules say: that one leaps on purpose when a hit holds somebody still.
- What is drawn may be up to 12 cm away from the truth for 0.3 s. The truth: `timeline.contact.people[..].now`.
- `p.part` is -1 for a blow that a guard has stopped. The event of a hit comes while the fist is still 10 to 20 cm away.
- Arms are short (59 cm to the middle of the hand) and heads big: how far away a blow is thrown from decides whether it looks like one (`reach` of `PUNCHES`; below 0.9 a jab lands with the elbow at a right angle and the bellies touch).

## Walking (`shared/fighter.js`, `gait.js`)
Open: knees bend too fast going up the footbridge (the hips probably stand 2 to 3 cm too high there); two people who run into each other still jolt their heads; at edges of boats and kerbs a foot is under the ground now and then (worst 20 cm);
a step counts as finished while the foot is still up to 8 cm up.
Learned: a test that is green on the old code too proves nothing. Any change here changes every fight: play the old ones again and compare them bit for bit.

## Camera and controls (`client/camera.js`, `client/input/`)
Trials in which nobody has to play: `tools/trials/` (without a browser `duels`, `trace`, `incage`, `walkcage`, `round`; with one `evening`, `monkey`, `start`, `out`, `menus`, `looks`).

Open:
- In 32,000 frames of fights 15 jumps of more than 28 cm; the worst, 2.4 m, with one's back in the recess of a front door (19.4, 26.7). On a walk 30 of 29,000 frames come in by more than 25 cm, when one turns quickly past the edge of a wall.
- Boxes on the roof of the white car in Boarded Row are drawn, but not in `shared/town.js` (cars): the camera stands right beside them.
- Names over many heads are written anew in every frame (`#name` in `client/overlay.js`, 0.5 ms with eight).
- With two gamepads the first one counts, also if it is one that a driver has made up and nobody touches (`#gamepad` in `controls.js`): take the one that was moved last.

Learned:
- A material that changes a switch needs a new shader, 0.15 s and more in the middle of the game: rehearse it in `Stage.warm`.
- What the search for a spot feels (`#flaws`) and what the arm does (`#reach`) have to use the same width.
- The gates of the Cage are not in the ground, so the camera keeps to its four sides by itself (`SIDES`).
- Browsers differ with a captured mouse: Firefox says 0 in the parts of a bundled movement (`bundle` in `controls.js`), Chrome refuses for a second after Esc, older Safari promises nothing. `test/input.test.js` plays all three.
- `server.js` hands out nothing through links that lead out of its folder: a trial in a copy needs real files.

## The town (`client/render/arenas/town*.js`) and its people (`client/street/`, `shared/crowd.js`)
Open:
- The mirror image in the canal is photographed once while one already plays (0.4 s here): better while loading.
- `low`: slits of 2 or 3 pixels beside the shop windows from 10 m on; the patch of tarmac by the bus looks like sandpaper; an awning seen exactly from its end shows a thin gap.
- A runner who turns sharply beside a passer-by goes through their shoulder for a tenth of a second. On the stand beside the Cage whoever climbs rises a whole step at once.

Learned:
- `ground.clear` sees no wall when the ray starts inside a box: always look from where somebody stands.
- Whoever weighs left against right anew in every frame trembles. Count how often it turns round, one does not see it in still pictures.
- `hide()` works with `layers`, not `visible`: whoever photographs the town from elsewhere calls `showAll(town)` first. The exporter makes a part of its own of every mesh that has a name: name the group instead.
- What the town looks like has changed: `node tools/roblox/town.mjs`. A sound has changed: `node tools/roblox/sounds.mjs`.

## People and clothes (`tools/people/`, `client/assets/wear/`, `shared/wear.js`)
Open:
- Adeer's brown jacket looks like a bare back from behind in the evening light: another cloth colour. Big Kev in red with white fur trim looks like Father Christmas.
- Long gowns and cargo pockets come up to 4 cm through long coats at the lower edge (rare pairs, `test/fit.test.js` knows them). From far away: two spots of skin on the balaclava, the strap on the yellow tracksuit, a dark triangle in a white sock.
- Labels of injuries overlap on a phone. The bench of screens can show a vest in another colour than the swatch.

Learned:
- Positions are whole numbers up to `REACH`: whatever is higher is pressed flat. `care` 2 and more for everything narrow, or it crumples in the smaller sizes; `since` for what exists only from afar.
- A flat shape is only printed on cloth: in an opening with nothing behind it one looks through the person, so give it `thick`. Two sheets that meet edge to edge leave a slit: let one end inside the other.

## Screens (`shared/boards.js`; page `client/street/boards.js`, Roblox `place/boards.luau`)
Trial in which nobody has to play: `node tools/trials/boards.mjs [1366x768 | 844x390t | 390x844t] [minutes] [seed]` spends an evening of 20 minutes in 2 and looks at every board that comes up (26 December: some 700 different states on each of the three screens, nothing cut off, nothing over anything else).
Learned: in the page `window.game` is only there with `?debug`; `game.stage.draw = () => {}` makes a slow machine quick, the boards stay the same. `tools/ui.html` has its own list of imports.

## Roblox (`tools/roblox/place/`)
Open:
- The bronze is life size (page: 1.14 times). Whoever stands in view when one arrives stays away until one looks aside.
- `folk` 0.8 ms, `passers` 0.5, `timeline` 0.5, camera 0.3 of a player's frame in plain Luau: `timeline.js` could work out hidden people more simply. Should eight fighters cost too much: `SLOW` in `body.luau` from 8 m on.
- Played with real hands on the stand-in (`place/street.mjs`, `test/street.test.js`): title, walking, shop, talk, a fight on the road, a life lost, a bout in the Cage, a crew, painting a wall, throwing a weapon and picking it up, letting somebody go, a doner run. Not yet: a bout for keeps, the trolley, one's own bando (their boards are pressed one by one in `test/boards-place.test.js`). "Invert camera" of Roblox's settings is not asked for.
  Trial in which nobody has to play: `node tools/trials/roblox.mjs [seed] [minutes] [people]`, two players who press everything everywhere; it says what breaks and which words leave the screen or lie on others. Every new seed finds something small.
- Bolts, the icon of a weapon and the skull in the news are plain frames and words. More than eight wounded nearby: the rest has flat stains.
- Faces hang on 16 bones: with 24 a snarl would be twice as exact.

Learned:
- Never destroy a part in the frame in which it was given to `Parts.move`. Never change `Transparency`, `Size` or `Parent` of a person in play: Roblox shows nothing of them for a moment. They are parked 6000 studs up instead.
- A mesh with colours at its corners must not wear a `SurfaceAppearance`. A `Decal` is no way round it: on a `MeshPart` it is laid on side by side and does not follow our picture. A part that is not clear at all shows
  half-transparent dots as a grid: shadows that fade need 0.011 or more (`soft` in `scenery.luau`). `TextSize` stops at 100, and letters are as high as it says with their line, 0.84 of a browser's (`px()` in `boards.luau`).
- At the top of a phone there is one hand's breadth between purse and thumbs: whatever hangs there in a fight covers heads, so gossip waits (`waits` in `shared/boards.js`).
- A frame lets clicks through to the button behind it: a panel over a button has to be a button itself. What is turned is not cut off by a scrolling frame.
- In Luau nothing tells a list from an object, `undefined < 0` breaks, and a module has room for 200 names, imports included (`check.mjs` says so ten names before): cut it in two at a seam then.
- Two modules cannot have the same name, `shared/` and `client/` together. A new file in `place/` first gets its name in `place.mjs`.
- The stand-in: its clock stands still without `MOCK.pass`, a script's first line runs before `MOCK` is there, warnings are in `MOCK.warnings`, and only the folders named in `mock-meshes.luau` (`TRAVELS`) reach the players.
- More light on people washes the street out: the painted town needs an almost white night.
