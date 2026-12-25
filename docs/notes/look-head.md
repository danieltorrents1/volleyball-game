# Task `head`
Your files: `tools/people/street/{heads,faces,hair,hats,...}.mjs` (small files with one job). Entry point: `tools/people/street/heads.mjs` with
`export function drawHead(c, key, mood = REST)`: draws everything above the collar of look `key` into the `Cloth` c, and `export const MOODS`: the faces, in this order:
`shutLeft, shutRight, open (jaw), angry (brows down), pain (inner brows up), teeth (mouth stretched), gazeLeft, gazeUp`. `drawHead` with one mood at 1 must give exactly the same number and order of vertices as at rest: `body`'s builder draws the head once per
mood and keeps the differences as morphs. Gaze is signed (-1 to 1), the others go from 0 to 1. `client/render/people.js` (`body`'s) feeds them from `state.face` of `shared/figure.js` (order in the contract); tell `body` by a comment at the top of your file what 1 means.

1. Take over the old skulls, eyes, brows, noses, moustaches, mouths and hair and make them rounder and better: these faces are why people like the old look. No ink any more, so what the outline did (lids, lips, jaw, nose) has to come from shape, soft baked shading and a darker colour.
   The old eyes: white ball, big dark pupil, a small light in it, lids that half close, brows that say what they think. They must work in the game's light, at night, from 4 m away.
2. Expressions: calm, angry in a blow (teeth), pain (brows up, eyes shut), out cold (lids half down, jaw slack), blinking, eyes that follow the opponent. Try all of them together with figure's numbers, not only one at a time. Nothing may pop through anything else.
3. All eighteen heads: the twelve old ones and the six new ones in the same style. Different skull shapes, ages, noses, hairlines: nobody is a recoloured copy. Women: Shaz/Priya (`hoops`), Hodan/Zaynab (`hijab`), Auntie Meena (`auntie`), Nan (`nan`) have faces of their own. The turban is wound cloth with a
   clear front and neat layers, the hijab frames the face and falls softly to the shoulders, kufi and koofiyad sit on the head with their patterns, the hennaed beard glows. The pigeon mask, the helmet, the rollers and the fur hood stay as funny and as clear as they were.
4. About 2,200 of the 6,000 triangles at `@0` are yours. Small things (earrings, glasses, lashes) may disappear in the lower sizes: mark them (`fine`, see `dress.mjs`).
5. Until `shape.mjs` exists look at your drawings with a small page of your own (`Cloth` → three.js mesh); afterwards with `tools/people.html` (`&face=` sets the expression). Make `scratchpad/street/heads.png`: all eighteen at the same scale and light as `old-heads.png`, and `scratchpad/street/moods.png`: three heads in six expressions.
6. Test: neck cut with every head (the cut must sit under beard, scarf and hood without gaps).
