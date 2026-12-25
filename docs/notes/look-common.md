# The old characters come back, on the new body
The owner has seen the realistic people and wrote: "I'm not sure if we should stick to these realistic looking characters or resort back to the
look of the old characters, but keep realistic animations and anatomy for the fighting. As realism on the characters might not port well into
Roblox." The lead has recommended the old look and promised a picture. So:

**Old look** = the shapes, proportions, faces and colours of the old cast: `scratchpad/street/old-cast.png` and `scratchpad/street/old-heads.png` (look at both
first, they are the target), code in `client/render/{doll,faces,tailor,outfits,hats,fighter-looks}.js` (a complete old copy of the game lies in
`scratchpad/old/`). Big heads with big eyes, thick brows, a nose with character, chunky hands and trainers, puffers in fat rolls, two stripes, clear colours.
**New** = everything that moves, holds, cuts and bleeds: the 49 bones of `shared/skeleton.js` posed by `shared/figure.js` (real grips, five fingers with
three joints), smooth bends at elbows, knees and shoulders, clean anatomical cuts (`tools/people/flesh.mjs`), wounds painted on (`client/render/blood/paint.js`),
the new light and arenas.
**Gone**: ink outlines, hard toon steps in the shading, facets where something should be round, comic splats. Think of a well made stylised game under real
light: simple shapes, believable cloth, soft baked shading in the folds. Smooth normals, a hard edge only where there is one.

It must port to Roblox and run on weak machines, that is the reason for the whole change. Per look at most **6,000 triangles at `@0`, 3,000 at `@1`, 1,300 at `@2`**, one
colour atlas of **512 px** (soft shading in seams and folds baked in), the small mask, no normal map unless it earns its bytes, under **250 kB** per file.

**The trick that keeps everything else unchanged:** same file format, same bones, same segments, caps and names as now (`scratchpad/tasks5/CONTRACT.md`, first two sections, still
holds apart from the numbers above). `tools/people/build.mjs` gets its pieces from `dress()`: `{ body, pieces, sheer, morphs }`. The street style is another source of such pieces, in
`tools/people/street/`; atlas, sizes, cuts, caps and saving stay as they are. `client/render/people.js` then shows them without knowing the difference.

**How a character is drawn:** with the old collector `Cloth` from `client/render/tailor.js` (loft, orb, sweep, grid, quilt, band, patch, stroke ...), in the OLD bind pose of `doll.js`
(metres, feet on y = 0, facing +z, right side at -x, arms hanging straight down, colours by name from a palette). `tools/people/street/shape.mjs` (`body` writes it, FIRST, within its first 15
tool calls) turns a finished `Cloth` into pieces: into the new rest pose, with weights that are smooth over the joints. So both of you can draw at once with tools that exist, and most old shapes can be taken over
and made rounder. A drawing function has the form `(c, key, opts)`; what belongs to a head goes on the bones Head and Neck, everything else is found from the place on the body.

**Who does what:** `body` = shape.mjs, build, torso, limbs, hands, feet, all eighteen outfits up to the collar. `head` = everything above the collar: skull, face, expressions, hair, hats, hoods, headscarf, turban, masks, earrings.
Chains, scarves and snoods that hang on the chest: body. Hood up and balaclava: head, down to where they meet the collar at y = 1.47 to 1.50 (agree by files, not by waiting).

**Eighteen looks** (`HATS` in `shared/constants.js`), who they are: `shared/cast.js`. The first twelve exist in the old style. The six new ones have to be drawn in the same style, after what was found out for the realistic ones
(`tools/people/clothes/*.mjs`, `tools/people/looks.mjs`, picture `scratchpad/cast/first-look.jpg`): `turban` (tied dastar, full beard, puffer), `kurta` (embroidered kurta, gilet, neat beard), `thobe` (white thobe, kufi cap, open puffer,
trainers), `hijab` (headscarf, long puffer, tracksuit bottoms), `auntie` (salwar kameez with a printed front, gilet, plait, gold earrings, bangles), `adeer` (macawiis in a check, jacket, scarf, koofiyad cap, hennaed beard). With pride and respect: as cool as the
rest, never a joke; no religious symbols or writing; what is worn for faith is never torn, knocked off or stained (put it in pieces marked holy, as `dress.mjs` does, so that no blood is painted on it).
Every look works with all six skins and all ten player colours (the mask decides where the colour shows).

**Rules of work**: those of `scratchpad/tasks5/COMMON.md` hold (read it, except that the realistic look of people is now off). In short: only your own files; every file on disk loads at any moment; no git; British spelling, comments say why, no emoji, no em dashes;
pictures small, time limits, one at a time; no servers left running; finish with an honest report. Two more helpers work on `client/ui`, `client/input`, `client/main.js`; the lead changes `shared/` (grips, poses): read, never write there.
Bench: `node /tmp/claude-0/s/151705309153/scratchpad/photo/snap.mjs 'tools/people.html?who=hood,turban&skin=2&turn=30&w=sword' out.png 1200 800 1 50`, run in the repo folder; moves: `tools/figure.html?w=sword&m=cutR&look=hood` (see its header).
Judge your own pictures harshly: beside `old-cast.png`, from the game's camera (3 to 5 m) and close up. Does every character have the charm of the old one? Is anything floating, stepping, poking through, flat or plastic? Would a player on Roblox want to be this one?
