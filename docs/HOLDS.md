# How weapons are really held, and where that is in the code

Researched in December 2026, so that hands, feet and swings look right. Numbers: `shared/weapons.js` (`grip`, `grip2`, `slide`, `feed`), fingers:
`shared/grip.js` (`GRIPS`), stances and swings: `shared/pose.js` (`CARRY`), feet and body: `shared/figure.js`. See it: `tools/figure.html` (`?w=sword&m=cutR`).

| Weapon | In real life | In the game |
|---|---|---|
| Samurai Sword | Two hands: right just behind the guard, left at the end of the handle, left fist in front of the navel, blade on the centre line, point at the throat; right foot in front, left heel up [1][2] | The same. The left hand drives, the right steers |
| Baseball Bat | Lower hand just above the knob, hands together at the back shoulder, bat at 45 degrees over it, side on; the hips turn first [3][4] | The same. Hips, shoulders, hands, bat, in this order |
| Fire Axe | Left hand at the end of the handle, right hand below the head; in the swing the upper hand slides down to the lower one; left foot in front [5] | `slide`: the hands really meet |
| Park Railing | As a spear: the rear hand pushes, the shaft runs through the front hand; first the point, then the body, then the foot [6] | `feed`: the shaft runs through the front hand |
| Nan's Brolly | Bartitsu, London's own stick fighting: left arm out in front like a shield, right hand high, thrusts with the point [7][8][9] | The same. Quick thrusts, the best guard |
| Knives | Hammer or sabre grip, strong foot slightly in front, free hand up to guard neck and chest [10][11][12] | The same |
| Sawn-Off | Stock at shoulder and cheek, front hand a little forward of the middle of the fore-end [13][14] | The same, with a short stock |
| Crossbow | Stock at the shoulder, cheek on it, front hand wholly below the rail, away from the string [15][16] | The same |
| Dodgy Revolver | Two hands, thumbs crossed, the free fingers over those of the shooting hand, square to the target [17] | The same |
| Disc Cutter | Always two hands, feet wide, never right behind the blade [18] | The same; it is heavy, so whoever runs it walks |
| Bare Hands | Boxing: left foot and hand in front, chin down, elbows in, front arm bent 90 to 120 degrees [19][20] | The same, with slips, rolls and leaning back |

With one hand left, everything that is made for two hands swings slower (`cond.second` in `shared/injury.js`).

Sources: [1] https://kenshi247.net/blog/2014/07/03/tenouchi/ [2] https://en.wikipedia.org/wiki/Ch%C5%ABdan-no-kamae
[3] https://en.wikibooks.org/wiki/Baseball/Hitting_Basics [4] https://www.littleleague.org/university/articles/gripstancecoverage/
[5] https://www.artofmanliness.com/skills/outdoors/a-primer-on-the-ax-how-to-use-an-ax-safely-and-effectively/
[6] https://www.academieduello.com/blog/attacks-of-the-spear [7] https://sirwilliamhope.org/Library/Bartitsu/stick/stick_1.html
[8] https://bartitsusociety.com/to-obviate-the-risk-of-being-disarmed-by-being-hit-upon-the-fingers/ [9] https://en.wikipedia.org/wiki/Bartitsu
[10] https://athlonoutdoors.com/article/get-the-upper-hand-fighting-blade/ [11] https://www.personaldefensenetwork.com/article/conventional-and-unconventional-knife-grips/
[12] https://en.wikipedia.org/wiki/Knife_fight [13] https://www.shootinguk.co.uk/news/how-to-hold-a-shotgun/
[14] https://www.shootinguk.co.uk/answers/hand-position-on-a-shotgun-19357 [15] https://www.bowhunter-ed.com/iowa/studyGuide/Holding-the-Crossbow/30101302_9421/
[16] https://www.tenpointcrossbows.com/blog/how-to-accurately-shoot-a-reverse-draw-crossbow [17] https://www.shootingillustrated.com/content/crossed-thumbs-revolver-grip/
[18] https://rent.cat.com/en_US/blog/saw-safety-tips.html [19] https://pressbooks.cuny.edu/homefitness/chapter/basic-boxing-stance-and-guard/
[20] https://en.wikipedia.org/wiki/Orthodox_stance
