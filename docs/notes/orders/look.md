# Task `look`: finish the characters and everything drawn on them
Folder: the main repo `/home/user/volleyball-game` (the lead changes only `shared/weapons.js`, `shared/bots.js` there meanwhile). Scratch: `scratchpad/look8/`.
Your files: `tools/people/**`, `client/render/people.js`, `client/render/people/**`, `client/assets/people/`, `client/render/{armour,doll,faces,fighter-*,hats,outfits,tailor,pigeon,portrait}.js`, `client/render/surfaces/shader.js`, `client/render/blood/**`, `client/render/stage.js` (only `warm` and what your work needs).
Background: `docs/notes/look-common.md`, `look-body.md`, `look-head.md` are the orders of the two helpers who drew the cast; they were stopped minutes before they were done, their work is in place (18 looks, 5,000 triangles, 250 kB each, all built today with
`node tools/people/build.mjs --style street`; run it for several looks at once with `--only`, four processes, 25 s). Group photo: `scratchpad/pics/the-cast.jpg`.
1. **Look at everybody** from the game's distance and close up, in motion: `node tools/scratch/snap.mjs 'tools/people.html?who=nan,adeer&pose=ready&w=sword&turn=30' out.png 1200 700 1 50`; moves `tools/figure.html` (see its header; `look=`), fights `tools/film.html`, whole scenes
   `tools/bench.html?map=estate&people=...`. Four poses each for all 18: stride, high kick, lying down, bent down; front and back. Repair what floats, tears, pokes through or looks wrong. Hands on every weapon from both sides.
2. **Cuts**: all nine cuts on five different outfits (puffer, thobe, parka, tracksuit, kameez): clean edge, flesh inside, the sleeve on the limb. Blood on clothes: never on what is worn for faith.
3. **Armour, bandages, splints** on the new bodies: every piece on a thin, a wide and a long-gowned look, no gaps, nothing through it.
4. **Wounds and wet cloth**: `python3 tools/scratch/patch.py client/render/surfaces/shader.js` was prepared for this (uses `client/render/blood/worn.js`); check, connect, look at it, delete the script afterwards.
5. **No hitch**: `await stage.warm(view, cam)` before a fight, so that nothing is compiled or loaded in the middle of it. The call belongs in `client/main.js` in `#curtain`: do that one change too.
6. **Portraits** (`client/render/portrait.js`): faces small and dark in their frames; frame them closer and lighter.
7. **Tidy**: the owner has decided for this look. Take out everything in `tools/people/` that only served the realistic people (and `clothes/`), so that `node tools/people/build.mjs [--only a,b] [--out folder] [--roblox folder]` builds the street look without any option; whatever nobody needs any more in
   `client/render/` goes too (check by following the imports). What armour, pigeon and portraits still need may stay, if it is small and says what it is for. `tools/people.html` and `tools/fighters.html`: keep one, with the options of both.
8. **Cost**: eight people in a fight: triangles, draw calls, milliseconds of our own code per frame (not the software drawing), before and after; levels `@1` and `@2` really used at a distance; budgets in `CLAUDE.md`.
End with pictures at double resolution: `scratchpad/look8/{cast,fight,cuts}.png`.
