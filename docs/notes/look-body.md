# Task `body`
Your files: `tools/people/street/{shape,index,limbs,hands,shoes,coats,outfits,...}.mjs` (small files with one job), `tools/people/build.mjs` (add `--style street`, which needs no source folder; the realistic path keeps working),
`tools/people/{atlas,mesh,save}.mjs` only where the street style needs it, `client/render/people.js` and `client/render/people/*`.

1. `shape.mjs`: `Cloth` drawing → pieces as `dress()` makes them, moved from the old bind pose to the rest pose of `SKELETON`, weights smooth over neck, shoulders, elbows, wrists, hips, knees, ankles and the waist (four at most), unique places in the
   atlas (left and right too, because of the blood), soft shading baked from the shape itself. Put a short description of how to use it at the top; `head` waits for it. Then the glue in `index.mjs` and `build.mjs`.
2. **First picture early** (after about 25 tool calls): `scratchpad/street/first.png`, 1600 x 900, `hood`, `bally`, `turban`, `hijab` with a sword, a knife, a bat and bare hands, whatever state the heads are in. The lead shows it to the owner. Tell nobody, just write the file, and
   make it again whenever it has become clearly better.
3. Limbs are one continuous skin each: a sleeve that bends, not two tubes and a ball. Trousers and torso likewise. Puffers keep their fat rolls through the elbow. Hands: as chunky as the old ones, five fingers with three joints each on the finger bones, closed fists look like
   fists, and with every weapon in `shared/grip.js` the fingers touch the handle (check with `tools/figure.html`, cams `hand` and `other`; a finger may be up to 25% thicker than the figure module thinks, tell the lead which numbers in `shared/figure.js` you would like instead).
4. All eighteen outfits. Long garments (parka, kurta, thobe, kameez, macawiis, long puffer) must follow both legs without tearing or showing them (see `tools/people/clothes/gown.mjs`), also in a stride, a kick and lying down.
5. Caps: the cut sits cleanly in sleeve or trouser with the flesh picture inside, at all nine cuts. Armour and bandages (`client/render/people/worn.js`, drawn in `client/render/armour.js` for exactly this old body) must fit again without gaps and without cloth poking through.
6. Lower sizes keep their character: faces stay readable at `@2`.
7. `node tools/people/build.mjs --style street` writes all eighteen into `client/assets/people/`. Before the first time copy the realistic files to `scratchpad/real-people/`. Do the switch look by look as soon as a street look is better than none.
   `--roblox <folder>` must work too. Then measure: triangles, bytes, time per frame with eight people (before = the realistic ones).
Report also: what of `tools/people/` is only there for the realistic style (so that the lead can take it out), and which files in `client/render/` nobody needs any more (doll, faces, outfits, hats, tailor and so on once their shapes live in `tools/people/street/`; armour and bandages may still need some).
