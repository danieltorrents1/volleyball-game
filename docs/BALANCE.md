# Balance: what is wanted, how to measure it, where it stands

All numbers are in `shared/weapons.js`, `gear.js`, `fighter.js` (`CHARGE`, `GUARD`, `STAMINA`), `injury.js`, `grind.js`. Never change one by feeling: change,
measure against the table below, keep or undo. Bots of the same level fight each other; there is no luck in the game, `seed` only changes how the bots think.

## What is wanted
| | target | how to measure |
|---|---|---|
| every weapon, average against all others | 45 to 55% | `node tools/balance.mjs --rounds 30 --seed 77` (3 minutes on 3 cores; an average is right to within 5%). Outside of it: `--only` that weapon with 120 rounds and another seed before touching anything |
| bare hands against a sword | 30 to 40% | `node tools/tourney.mjs --suite weapons` |
| two equals: how long a round lasts, middle value | 15 to 35 s | both print seconds |
| whoever draws first blood wins | 60 to 65%, never over 70% | `node tools/tourney.mjs --suite levels` |
| one level better | wins 9 of 10 matches to five | the same |
| always the same trick | loses clearly to the same bot without it | `--suite tricks` |
| full armour against another full set | 45 to 55% | `--suite kits` |
| the place itself kills | under 1 in 10 deaths | `--suite arenas` |
| everything earned maxed out against an equal newcomer | 57 to 64% | `--suite grind` |
| the same with the best armour on top | at most 72% | `--suite grind --part armour` |
| everything maxed out against somebody one level better, two levels | under 48%, under 30% | `--suite grind --part better` |

`--try WEAPONS.pike.stab=37,CHARGE.max=2` tries other numbers without touching a file; `--only pike` measures one weapon; `--rounds`, `--seed`, `--cores`.
Measure in a copy of `shared/` and `tools/` if somebody else is working on the files meanwhile: every process reads them when it starts.

## The weapons as ways of fighting
Everyone should be able to say in one sentence how it wants to be played and what beats it (`style` in the file is what players read).

| weapon | wants | pays with |
|---|---|---|
| Kitchen Knife | to be inside their reach: 0.26 s to come, cheap (10 stamina), the best throw | no reach, poor guard |
| Samurai Sword | one clean cut: long, two hands, 31 damage | 0.42 s to come, 21 stamina, wide open after a miss |
| Fire Axe | one enormous blow through a guard: 38 damage, breaks and takes off | 0.56 s to come, half a second to recover, 30 stamina |
| Park Railing | distance: 2.6 m, 36 damage with the point | past the point it is only a pole; 24 stamina |
| Baseball Bat | bones, and sending people backwards; armour is no help | no edge, no point |
| Nan's Brolly | quick pokes (0.3 s, 9 stamina) and the best guard of all | little harm at a time |
| Zombie Knife | arms and legs at close quarters | poor point, poor guard |
| Disc Cutter | walking them down; no wind-up at all | slow feet, 6 s of petrol, 10 stamina a second, a parry throws it out of the hands |
| Revolver, Sawn-Off, Machine Pistol, Crossbow | distance and nerves: raise, click, then the line is fixed for 0.24 to 0.3 s | a step aside after the click makes it miss; few shots; a poor club up close |
| bare hands | boxing: 0.19 s for a jab, combinations, head movement, headbutts, taking weapons off people | everything else |

## Where it stands (26 December 2026, 60 rounds a pair, level Final Boss, seed 77)
```
wins of   v knif swor  axe pike  bat umbr trim pist shot  smg musk mach   all   seconds
knife          .   52   50   55   32   45   54   33   37   38   35   39    43   31
sword         48    .   50   77   57   57   43   45   37   40   47   52    50   23
axe           50   50    .   55   57   57   38   47   48   40   40   60    49   26
pike          45   23   45    .   55   40   52   53   58   52   58   48    48   29
bat           68   43   43   45    .   62   53   40   47   40   50   57    50   34
umbrella      55   43   43   60   38    .   59   43   52   45   58   53    50   23
trimmer       46   57   62   48   47   41    .   49   53   71   54   41    52   36
pistol        67   55   53   47   60   57   51    .   70   51   57   57    57   29
shotgun       63   63   52   42   53   48   47   30    .   60   60   58    53   32
smg           62   60   60   48   60   55   29   49   40    .   45   57    52   37
musket        65   53   60   42   50   42   46   43   40   55    .   57    50   30
machete       61   48   40   52   43   47   59   43   42   43   43    .    47   29
```
Knife and pistol lay at the edge, so both were measured again with 120 rounds a pair (`--only knife --rounds 120 --seed 5`): 47 and 54%. Over all rounds that is 46 and 55%, so no number was changed.
Levels, rounds won: Final Boss against Roadman 60%, against Local 63%, against Tourist 93%; Roadman against Local 70%, against Tourist 93%; Local against Tourist 78%.
A match to five makes that 73 to 100%. First blood wins 50 to 65% of the rounds between equals. Something happens 87% of the time, about 69 blows a minute, the middle pause 0.4 s.
Arenas: 4 of 36 deaths by the bus road, hardly any elsewhere. Armour sets (full kit against another full kit, 48 rounds a pair): tank 51%, knight 44, butcher 54, guard 46, batsman 44, allround 47.
What decided it was the snood: a whole life saved for one point of weight. It now lasts for one cut only, and the mask lasts longer.
The grind (400 to 800 rounds each): everything earned against nothing 61% (57 to 65 by weapon and level), with the best armour as well 65%, against one level better 41%, against two 18%.
No single thing is worth more than 55%, four ways of spending the same points lie within 48 to 53%. What brings bots nothing: lungs and hands, because they strike as soon as they have breath.

## What was tried and what came of it
- **Holding a blow back** made everything too strong until it cost something: it now takes 0.62 s to the full, twice the stamina, and half the pace on the feet.
- **Guns** won 65 to 78% while bullets were instant. The click and the fixed line made them fair without weakening the shot.
- **The disc cutter** won 73% with 45 damage and no price; 10 stamina a second brought it to 48%. Less damage did not help: it only made fights longer.
- **The brolly** lost four of five fights until its guard cost a third of everybody else's.
- **Long weapons** lose to short ones as soon as somebody is past the point: slower steps while striking did more than more damage.
- **Being pushed off the edge** decided 40% of the fights on Tower Bridge until one blow could only push once and feet learned to look for the edge.
- **The best armour in One Life** won 76 to 83% with everything earned: there it wears out 2.5 times as fast now (`LIFE.tear`); more weight had not helped.
- **Learning a weapon** took ten times as long with a crossbow as with a knife; points now go by how long a blow takes and how many shots there are (`countsWith`).
- Bots at the lowest level hardly block, so numbers from there say little. Balance at Final Boss and Roadman, then look at the others.
