// Clothes: every piece that hangs in the shops of the town, what it costs, who may put it on, and who has taken it off whom.
// One table and pure functions on plain data, like trade.js, which keeps the save. docs/CLOTHES.md says where all this comes from.
//
// Nothing in here changes a fight: a coat for 4,000 Ps stops no blow, hides nobody and weighs nothing. Clothes are there to be
// seen in, and whoever loses their life on the road loses what they had on. Nothing is left to luck, and nothing is for sale for real money.
//
// An outfit is a list of five { id, color }, one for each of the SLOTS. id: place in PIECES, color: place in CLOTH. Both lists
// are only ever added to, at the end, because saves and packets hold these numbers.
// A wardrobe is a list of { id, color, from }: everything somebody has bought or won, also what they are wearing just now.
// `from` is the name of whoever it was taken off, or ''.
import { GEAR, NO_KIT } from './gear.js';

export const SLOTS = ['head', 'top', 'legs', 'feet', 'extra'];
const [HEAD, TOP, LEGS, FEET, EXTRA] = [0, 1, 2, 3, 4];
/** The shops with clothes in them, by the keys of PLACES in town.js. */
export const RACKS = ['norf', 'vintage', 'bally', 'kicks'];

/** What cloth comes in. The first is no colour of its own but that of whoever wears it: it is how one tells people apart from afar. */
export const CLOTH = [
  { key: 'main', name: 'Your colour', hex: '' },
  { key: 'black', name: 'Black', hex: '#454152' },
  { key: 'white', name: 'White', hex: '#f7f3ea' },
  { key: 'grey', name: 'Grey marl', hex: '#9b98a5' },
  { key: 'navy', name: 'Navy', hex: '#2c3260' },
  { key: 'sky', name: 'Baby blue', hex: '#9ecbf0' },
  { key: 'pink', name: 'Baby pink', hex: '#f5a9c6' },
  { key: 'red', name: 'Bus red', hex: '#c9242f' },
  { key: 'burgundy', name: 'Burgundy', hex: '#6e1f35' },
  { key: 'orange', name: 'Traffic cone', hex: '#f47a20' },
  { key: 'cream', name: 'Cream', hex: '#e9dcc3' },
  { key: 'tan', name: 'Tan', hex: '#c08a50' },
  { key: 'brown', name: 'Gravy', hex: '#553a2e' },
  { key: 'khaki', name: 'Canal', hex: '#656a45' },
  { key: 'green', name: 'Bottle green', hex: '#1f6148' },
  { key: 'gold', name: 'Gold', hex: '#e0a92c' },
  { key: 'silver', name: 'Silver', hex: '#d9dfe8' },
];

const EVERY_TURBAN = 'main black navy white orange burgundy pink sky khaki cream red green grey';
const TRACK = 'main black navy grey red green white';
const FLEECE = 'grey black navy khaki main';
const VELOUR = 'pink sky main black burgundy cream';
const RUSTLE = 'main sky pink orange green';
const KURTA = 'main white cream navy green burgundy black sky';
const KAMEEZ = 'main pink sky green red burgundy navy cream';
const GOWN = 'white cream grey black navy khaki';
const ABAYA = 'black brown burgundy cream khaki navy tan main';

/**
 * at      where it is sold, one of RACKS; if left out it is free, for everybody, at every mirror
 * era     'now' = on road today, 'then' = the noughties and what led up to them
 * colors  what it comes in, the usual one first
 * cut     the pattern it is sewn from; what shares a word here shares a pattern
 * stuff   what it is made of
 * mark    the label. All of them are invented, see docs/CLOTHES.md
 * set     pieces that were made for each other
 * how     how it is worn: that is what makes it real
 * way     another way of wearing that piece: whoever has the one has the other
 * hood    'up' = over the head
 * face    what can still be seen of a head in it: 'bare' = everything, 'sides' = the hair under the brim, 'face' = no hair,
 *         'oval' = only the front, 'mouth' = eyes and mouth, 'eyes', 'none'
 * over    a hood goes over it; over anything else on a head the hood stays down
 * shut    done up to the chin: a chain is underneath
 * needs   the other half of a gown, which reaches from the shoulders to the ankles and so takes up two slots
 * faith   worn for one's faith, or handed down in the family: free, never sold, lost, taken off somebody, dirtied or joked about. It goes with
 *         everything: of whatever reaches below the hip there is the lower half on its own, to wear under any coat
 */
const TABLE = [
  // What everybody has and nobody can lose. The first piece of every slot is the plain one.
  { key: 'bare', slot: HEAD, name: 'Your Own Hair', colors: 'main', cut: 'bare', stuff: 'hair', face: 'bare', over: true,
    how: 'nothing on the head', text: 'Free, yours, and nobody can take it off you.' },
  { key: 'hoodie', slot: TOP, name: 'Plain Hoodie', colors: 'main black grey navy', cut: 'hoodie', stuff: 'jersey',
    how: 'hood down, strings hanging out', text: 'No name on it. Goes with everything, impresses nobody.' },
  { key: 'joggers', slot: LEGS, name: 'Plain Joggers', colors: 'grey black navy', cut: 'jogger', stuff: 'jersey',
    how: 'cuffs on the ankle, white socks', text: 'Elastic at the top, elastic at the bottom, you in between.' },
  { key: 'plimsolls', slot: FEET, name: 'School Plimsolls', colors: 'black white', cut: 'plimsoll', stuff: 'canvas',
    how: 'no socks to speak of', text: 'Canvas, out of the lost property box. Nearly the same size.' },
  { key: 'nothing', slot: EXTRA, name: 'Nothing Else', colors: 'main', cut: 'none', stuff: 'none',
    how: 'hands in pockets', text: 'Nothing to carry, nothing to lose.' },
  { key: 'hoodieUp', way: 'hoodie', hood: 'up', name: 'Plain Hoodie, Hood Up',
    how: 'strings pulled a little', text: 'The world gets smaller and warmer.' },

  // NORF: on road today.
  { key: 'puffer', slot: TOP, at: 'norf', era: 'now', price: 420, name: 'NORF Puffer', colors: 'main black navy khaki cream red orange', cut: 'puffer', stuff: 'down', mark: 'NORF', shut: true,
    how: 'zipped to the chin, hem on the belt', text: 'Short, boxy and full of down. Takes up two seats on the bus.' },
  { key: 'pufferUp', way: 'puffer', hood: 'up', name: 'NORF Puffer, Hood Out',
    how: 'the hood of the hoodie underneath comes out over the collar and goes up', text: 'The hood is not on the coat. That is the whole point.' },
  { key: 'gilet', slot: TOP, at: 'norf', era: 'now', price: 190, name: 'NORF Gilet', colors: 'main black navy khaki', cut: 'gilet', stuff: 'down', mark: 'NORF',
    how: 'half zipped over a hoodie, its hood hanging out at the back', text: 'Warm chest, cold arms. Nobody knows why, everybody has one.' },
  { key: 'tech', slot: TOP, at: 'norf', era: 'now', price: 240, name: 'FLEECED Zip-Up', colors: FLEECE, cut: 'zip', stuff: 'fleece', mark: 'FLEECED', set: 'fleeced',
    how: 'zipped to the collarbone, hood lying flat', text: 'Smooth as a phone screen. Read the label, then look at your balance.' },
  { key: 'techUp', way: 'tech', hood: 'up', shut: true, name: 'FLEECED Zip-Up, Hood Up',
    how: 'zipped over the chin, the stiff hood standing off the head', text: 'Only the middle of a face is left.' },
  { key: 'techs', slot: LEGS, at: 'norf', era: 'now', price: 170, name: 'FLEECED Bottoms', colors: FLEECE, cut: 'jogger', stuff: 'fleece', mark: 'FLEECED', set: 'fleeced',
    how: 'narrow from the knee, stacked in folds on the tongue of the trainer', text: 'Tight at the ankle, so that nobody misses the trainers.' },
  { key: 'tracktop', slot: TOP, at: 'norf', era: 'now', price: 95, name: 'TWO BOB Track Top', colors: TRACK, cut: 'track', stuff: 'poly', mark: 'TWO BOB', set: 'two bob',
    how: 'half open over a white tee', text: 'One thick stripe, one thin. The budget ran out.' },
  { key: 'tracktopUp', way: 'tracktop', hood: 'up', shut: true, name: 'TWO BOB Track Top, Hood Up',
    how: 'zipped right up, hood over the brow', text: 'A whole kind of music was made in this.' },
  { key: 'trackies', slot: LEGS, at: 'norf', era: 'now', price: 75, name: 'TWO BOB Trackies', colors: TRACK, cut: 'jogger', stuff: 'poly', mark: 'TWO BOB', set: 'two bob',
    how: 'the same colour as the top, or do not bother', text: 'Zips on the pockets, so the keys stay where they are.' },
  { key: 'bench', slot: TOP, at: 'norf', era: 'now', price: 380, name: 'Touchline Coat', colors: 'black main navy cream', cut: 'longcoat', stuff: 'down', mark: 'NORF', shut: true,
    how: 'to the knee, hands in the pockets', text: 'Made for people who watch others do the running.' },
  { key: 'parka', slot: TOP, at: 'norf', era: 'now', price: 780, name: 'PARKY Parka', colors: 'khaki black navy main', cut: 'parka', stuff: 'coated', mark: 'PARKY', shut: true,
    how: 'to the middle of the thigh, fur hood lying on the back', text: 'Parky means cold. This is for when it is.' },
  { key: 'parkaUp', way: 'parka', hood: 'up', name: 'PARKY Parka, Hood Up',
    how: 'zipped into a tunnel, only fur and eyes at the end of it', text: 'Crossing the road becomes a matter of trust.' },
  { key: 'storm', slot: TOP, at: 'norf', era: 'now', price: 560, name: 'BRACING Storm Jacket', colors: 'black orange main navy khaki sky', cut: 'storm', stuff: 'coated', mark: 'BRACING', shut: true,
    how: 'over a hoodie, cuffs strapped tight', text: 'Keeps out wind, rain and small talk.' },
  { key: 'stormUp', way: 'storm', hood: 'up', name: 'BRACING Storm Jacket, Hood Up',
    how: 'stiff peak over the eyes, collar over the chin', text: 'The rain runs off it and down somebody else.' },
  { key: 'rider', slot: TOP, at: 'norf', era: 'now', price: 260, name: 'Moped Jacket', colors: 'main black red', cut: 'rider', stuff: 'coated', shut: true,
    how: 'shut, even indoors, ready to go', text: 'Pads, reflective strips, and a faint smell of other people\'s dinner.' },
  { key: 'cargos', slot: LEGS, at: 'norf', era: 'now', price: 110, name: 'Cargo Trousers', colors: 'black khaki grey cream', cut: 'cargo', stuff: 'nylon',
    how: 'wide, drawstring pulled over the trainer', text: 'Six pockets. What you need is always in the sixth.' },
  { key: 'leggings', slot: LEGS, at: 'norf', era: 'now', price: 35, name: 'Leggings', colors: 'black grey tan navy', cut: 'tight', stuff: 'lycra',
    how: 'white socks pulled up over them', text: 'Stretchy, shiny, and yes, they count as trousers.' },
  { key: 'pouch', slot: EXTRA, at: 'norf', era: 'now', price: 80, name: 'NORF Pouch', colors: 'black grey khaki main', cut: 'pouch', stuff: 'nylon', mark: 'NORF',
    how: 'high on the chest, strap short, over the coat', text: 'Room for a phone, a bus pass and a lot of confidence.' },
  { key: 'gloves', slot: EXTRA, at: 'norf', era: 'now', price: 20, name: 'Thin Black Gloves', colors: 'black grey', cut: 'gloves', stuff: 'knit',
    how: 'cuffs under the sleeves', text: 'Cold hands. That is all it is.' },
  { key: 'deposit', slot: TOP, at: 'norf', era: 'now', price: 4000, name: 'The Deposit', colors: 'black silver burgundy main', cut: 'longcoat', stuff: 'gloss', mark: 'NORF', shut: true,
    how: 'chin to shin, wet shine, never in a hurry', text: 'Real down. It is what other people put down on a flat.' },

  // 2004 Called: the noughties, a little before and a little after.
  { key: 'velour', slot: TOP, at: 'vintage', era: 'then', price: 210, name: 'CUSHTY Velour Top', colors: VELOUR, cut: 'track', stuff: 'velour', mark: 'CUSHTY', set: 'cushty',
    how: 'short, zipped to the heart, over a white vest', text: 'Soft as a sofa, with CUSHTY across the back in little stones.' },
  { key: 'velours', slot: LEGS, at: 'vintage', era: 'then', price: 150, name: 'CUSHTY Velour Bottoms', colors: VELOUR, cut: 'flare', stuff: 'velour', mark: 'CUSHTY', set: 'cushty',
    how: 'low on the hip, wide at the hem, treading on it', text: 'Always slightly damp from the pavement.' },
  { key: 'shell', slot: TOP, at: 'vintage', era: 'then', price: 130, name: 'Shell Suit Top', colors: RUSTLE, cut: 'track', stuff: 'shell', set: 'shell',
    how: 'blown up like a sail, cuffs tight', text: 'Made in 1991 out of pure noise. They hear you before they see you.' },
  { key: 'shells', slot: LEGS, at: 'vintage', era: 'then', price: 90, name: 'Shell Suit Bottoms', colors: RUSTLE, cut: 'jogger', stuff: 'shell', set: 'shell',
    how: 'baggy, with the zigzag at the shin', text: 'Swish, swish, swish. Keep away from barbecues.' },
  { key: 'retro', slot: TOP, at: 'vintage', era: 'then', price: 120, name: 'Big Collar Track Top', colors: 'main red green navy burgundy', cut: 'retro', stuff: 'poly',
    how: 'collar out flat, zip half way, white tee', text: 'The school disco of 2003 would like it back.' },
  { key: 'whites', slot: LEGS, at: 'vintage', era: 'then', price: 85, name: 'White Trackies in White Socks', colors: 'white', cut: 'tucked', stuff: 'poly',
    how: 'tucked in, socks pulled half way up the shin', text: 'One puddle and the day is over.' },
  { key: 'polo', slot: TOP, at: 'vintage', era: 'then', price: 45, name: 'Polo, Collar Up', colors: 'white pink sky navy main', cut: 'polo', stuff: 'cotton',
    how: 'collar standing, all buttons open', text: 'The collar is up. No, it is not for the sun.' },
  { key: 'duvet', slot: TOP, at: 'vintage', era: 'then', price: 340, name: 'Duvet Day', colors: 'main white pink silver black sky', cut: 'cropped', stuff: 'gloss', shut: true,
    how: 'ends above the belt, fur hood never up', text: 'Warm to the waist and not a centimetre further.' },
  { key: 'goggle', slot: TOP, at: 'vintage', era: 'then', price: 1600, name: 'The Lookout', colors: 'navy khaki black cream main', cut: 'storm', stuff: 'coated', mark: 'BRACING', shut: true,
    how: 'hood on the back, its window looking at whoever walks behind', text: 'There is a window in the hood. Mostly it has a view of other people\'s faces.' },
  { key: 'goggleUp', way: 'goggle', hood: 'up', name: 'The Lookout, Zipped Right Up', face: 'none',
    how: 'zip to the crown, window over the eyes', text: 'You can see them. They can see a coat.' },
  { key: 'leather', slot: TOP, at: 'vintage', era: 'then', price: 2800, name: 'Garage Leather', colors: 'black brown burgundy red main', cut: 'leather', stuff: 'leather', mark: 'SMART DRESS ONLY',
    how: 'a size too big, open over a white tee', text: 'As heavy as a door. In 2001 people crossed the road for one, in both directions.' },
  { key: 'sheepskin', slot: TOP, at: 'vintage', era: 'then', price: 950, name: 'Motor Trade', colors: 'tan brown main', cut: 'sheepskin', stuff: 'sheepskin',
    how: 'buttoned over a polo neck, collar up in the wind', text: 'Sheepskin. One careful owner, or so he says.' },
  { key: 'jeans', slot: LEGS, at: 'vintage', era: 'then', price: 60, name: 'Straight Jeans', colors: 'navy sky black white', cut: 'straight', stuff: 'denim',
    how: 'sitting on the shoe, turned up once', text: 'No holes, no writing, no story.' },
  { key: 'check', slot: HEAD, at: 'vintage', era: 'then', price: 70, name: 'Biscuit Tin Cap', colors: 'cream sky pink main', cut: 'cap', stuff: 'cotton', face: 'sides',
    how: 'high on the head, peak up and to one side', text: 'The check is off a tin of biscuits. The angle is off a school photo.' },
  { key: 'flatcap', slot: HEAD, at: 'vintage', era: 'then', price: 55, name: 'Flat Cap', colors: 'brown grey green', cut: 'flatcap', stuff: 'wool', face: 'sides',
    how: 'pulled down over one eye', text: 'Adds thirty years and the right to give advice.' },
  { key: 'rollers', slot: HEAD, at: 'vintage', era: 'then', price: 20, name: 'Rollers In', colors: 'pink sky', cut: 'rollers', stuff: 'plastic', face: 'face',
    how: 'in the street, on purpose', text: 'The hair is for later. The shops are now.' },
  { key: 'chain', slot: EXTRA, at: 'vintage', era: 'then', price: 260, name: 'Gold Chain', colors: 'gold silver', cut: 'chain', stuff: 'metal',
    how: 'outside, over the tee', text: 'Out of the catalogue, paid off by the week.' },
  { key: 'hoops', slot: EXTRA, at: 'vintage', era: 'then', price: 95, name: 'Big Hoops', colors: 'gold silver', cut: 'hoops', stuff: 'metal',
    how: 'hair scraped back, so that they can swing', text: 'If a budgie can sit in it, it is big enough.' },
  { key: 'sovs', slot: EXTRA, at: 'vintage', era: 'then', price: 2200, name: 'Full Set of Sovereigns', colors: 'gold', cut: 'rings', stuff: 'metal',
    how: 'coins on both hands, faces outwards', text: 'Grandad had one. You have eight.' },
  { key: 'pearls', slot: EXTRA, at: 'vintage', era: 'then', price: 160, name: 'Good Pearls', colors: 'cream', cut: 'chain', stuff: 'pearl',
    how: 'over the coat, or what are they for', text: 'For weddings, funerals and the fish counter.' },

  // Bally Good: heads.
  { key: 'bally', slot: HEAD, at: 'bally', era: 'now', price: 35, name: 'One-Hole Bally', colors: 'black main grey navy burgundy green', cut: 'bally', stuff: 'knit', mark: 'BALLY GOOD', face: 'eyes', over: true,
    how: 'eyes only, neck tucked into the collar', text: 'Say hello, or nobody will know that it is you.' },
  { key: 'ballyRolled', way: 'bally', name: 'Bally, Rolled Up', cut: 'roll', face: 'sides',
    how: 'rolled to the brow, a thick roll above the ears', text: 'Now it is a hat. Everybody knows that it is not a hat.' },
  { key: 'three', slot: HEAD, at: 'bally', price: 30, name: 'Three-Hole Bally', colors: 'khaki black navy', cut: 'three', stuff: 'knit', face: 'mouth', over: true,
    how: 'army knit, sewn edges round the holes', text: 'Two for the eyes, one for the sandwich.' },
  { key: 'thin', slot: HEAD, at: 'bally', era: 'now', price: 50, name: 'Summer Bally', colors: 'black white sky pink main', cut: 'bally', stuff: 'lycra', mark: 'BALLY GOOD', face: 'eyes', over: true,
    how: 'smooth as a second skin, one wide slit', text: 'For days that are far too hot for one.' },
  { key: 'open', slot: HEAD, at: 'bally', price: 25, name: 'Nan Knitted This', colors: 'main cream red green pink', cut: 'bonnet', stuff: 'knit', face: 'oval',
    how: 'round the whole face, bobble on top', text: 'It itches. You are wearing it.' },
  { key: 'stones', slot: HEAD, at: 'bally', era: 'now', price: 1800, name: 'The Chandelier', colors: 'silver gold pink black', cut: 'bally', stuff: 'stones', mark: 'BALLY GOOD', face: 'eyes', over: true,
    how: 'under a lamp, whenever there is one', text: 'Four thousand stones, stuck on by hand. Hide your face and be seen from the bridge.' },
  { key: 'beanie', slot: HEAD, at: 'bally', era: 'now', price: 25, name: 'Ribbed Beanie', colors: 'black main grey navy orange', cut: 'beanie', stuff: 'knit', mark: 'BALLY GOOD', face: 'sides', over: true,
    how: 'turned up once, sitting above the ears', text: 'Covers everything except the part that is cold.' },
  { key: 'cap', slot: HEAD, at: 'bally', era: 'now', price: 45, name: 'Fitted Cap, Sticker On', colors: 'main black navy red grey', cut: 'cap', stuff: 'cotton', face: 'sides', over: true,
    how: 'pulled down to the brows, flat peak, gold sticker left on it', text: 'How else would they know that it is new?' },
  { key: 'bucket', slot: HEAD, at: 'bally', era: 'then', price: 30, name: 'Bucket Hat', colors: 'main black cream khaki', cut: 'bucket', stuff: 'cotton', face: 'sides',
    how: 'low, so that one has to look up to look out', text: 'For festivals, fishing and bad hair.' },
  { key: 'helmet', slot: HEAD, at: 'bally', era: 'now', price: 140, name: 'Moped Helmet', colors: 'white black main', cut: 'helmet', stuff: 'plastic', face: 'oval',
    how: 'on foot, visor up', text: 'The moped is just round the corner. It has been for months.' },
  { key: 'pigeon', slot: HEAD, at: 'bally', price: 300, name: 'Pigeon Head', colors: 'grey', cut: 'pigeon', stuff: 'rubber', face: 'none',
    how: 'with a straight face, not that anybody can tell', text: 'Rubber, full size. The pigeons are not sure either.' },
  { key: 'snood', slot: EXTRA, at: 'bally', era: 'now', price: 25, name: 'Snood', colors: 'black main grey', cut: 'snood', stuff: 'fleece',
    how: 'up over the nose', text: 'Over the nose at the bus stop, round the neck in the warm.' },

  // Kicks and Mortar: shoes. How clean they are is for word.js to say, and every one of them can show it.
  { key: 'bubbles', slot: FEET, at: 'kicks', era: 'now', price: 190, name: 'BUBBLES One-Nineties', colors: 'white black grey navy main', cut: 'runner', stuff: 'mesh', mark: 'BUBBLES',
    how: 'laced loose, tongue out, spotless', text: 'Named after what they cost. They used to be One-Tens.' },
  { key: 'flats', slot: FEET, at: 'kicks', era: 'then', price: 90, name: 'Plain White Leathers', colors: 'white black cream', cut: 'court', stuff: 'leather',
    how: 'fat laces, not one crease', text: 'Walk without bending your feet.' },
  { key: 'suedes', slot: FEET, at: 'kicks', era: 'then', price: 130, name: 'Suede Terraces', colors: 'tan navy green burgundy sky', cut: 'court', stuff: 'suede',
    how: 'slim, gum sole, under a straight hem', text: 'Scared of rain. In this country.' },
  { key: 'slides', slot: FEET, at: 'kicks', era: 'now', price: 25, name: 'Slides and Socks', colors: 'black white main', cut: 'slide', stuff: 'rubber',
    how: 'white socks pulled up, heels dragging', text: 'The corner shop is a journey like any other.' },
  { key: 'boots', slot: FEET, at: 'kicks', era: 'now', price: 160, name: 'Site Boots', colors: 'tan black brown', cut: 'boot', stuff: 'suede',
    how: 'laces open, trousers behind the tongue', text: 'Have never seen a building site.' },
  { key: 'fluffies', slot: FEET, at: 'kicks', era: 'then', price: 110, name: 'Sheepskin Boots', colors: 'tan black pink grey', cut: 'fluffy', stuff: 'sheepskin',
    how: 'to the calf, trousers tucked in or trodden down', text: 'Like two hugs, until it rains.' },
  { key: 'slippers', slot: FEET, at: 'kicks', price: 20, name: 'Slippers', colors: 'pink tan burgundy', cut: 'slide', stuff: 'wool',
    how: 'as far as the shops', text: 'The street counts as indoors if you know everybody.' },
  { key: 'brogues', slot: FEET, at: 'kicks', era: 'then', price: 140, name: 'Court Shoes', colors: 'brown black', cut: 'brogue', stuff: 'leather',
    how: 'polished, one can hear them coming', text: 'For weddings and magistrates.' },

  // What people wear for their faith, and what is handed down in families. On every mirror in town, for everybody.
  { key: 'turban', slot: HEAD, faith: true, name: 'Turban', colors: EVERY_TURBAN, cut: 'turban', stuff: 'cotton', face: 'face',
    how: 'folds crossing over the forehead, evenly, higher at the back', text: 'Tied fresh every morning, in whatever colour the day wants.' },
  { key: 'patka', slot: HEAD, faith: true, name: 'Patka', colors: EVERY_TURBAN, cut: 'patka', stuff: 'cotton', face: 'face', over: true,
    how: 'tight over the hair and the knot, tied at the back', text: 'The small one. Stays where it is, whatever you do.' },
  { key: 'kufi', slot: HEAD, faith: true, name: 'Kufi', colors: 'white cream black', cut: 'kufi', stuff: 'knit', face: 'sides', over: true,
    how: 'crocheted, straight on the head', text: 'Crocheted by hand. Goes with everything there is.' },
  { key: 'koofiyad', slot: HEAD, faith: true, name: 'Koofiyad', colors: 'cream white', cut: 'kufi', stuff: 'cotton', face: 'sides', over: true,
    how: 'embroidered all round, straight sides, flat top', text: 'Stitched by somebody with patience.' },
  { key: 'hijab', slot: HEAD, faith: true, name: 'Hijab', colors: 'main black cream navy grey pink sky burgundy khaki green tan brown white', cut: 'hijab', stuff: 'jersey', face: 'oval', over: true,
    how: 'close round the face, ends tucked into the coat', text: 'Soft jersey, wrapped once, pinned once, good for the whole day.' },
  { key: 'kurta', slot: TOP, faith: true, name: 'Kurta', colors: KURTA, cut: 'kurta', stuff: 'cotton',
    how: 'to the knee, slit at the sides, a dark gilet over it', text: 'Gold thread at the collar. Trainers welcome.' },
  { key: 'kameez', slot: TOP, faith: true, name: 'Kameez and Gilet', colors: KAMEEZ, cut: 'kurta', stuff: 'cotton',
    how: 'printed, gold at the hem, the long scarf tucked away under a gilet', text: 'Flowers, gold thread, and pockets where they are needed.' },
  { key: 'thobe', slot: TOP, faith: true, needs: 'thobeSkirt', name: 'Thobe', colors: GOWN, cut: 'gown', stuff: 'cotton',
    how: 'from the shoulders to above the ankle, small stand-up collar', text: 'Pressed this morning. Hangs like a straight line.' },
  { key: 'abaya', slot: TOP, faith: true, needs: 'abayaSkirt', name: 'Abaya', colors: ABAYA, cut: 'gown', stuff: 'jersey',
    how: 'street cut: wide, big square pockets, over trainers', text: 'Cut for the city: wide, with pockets that hold a book.' },
  { key: 'adeer', slot: TOP, faith: true, name: 'Shirt, Jacket and Scarf', colors: 'main green red navy', cut: 'jacket', stuff: 'wool',
    how: 'white shirt, brown jacket, the scarf over one shoulder', text: 'How the uncles do it. They have done it longer.' },
  { key: 'narrow', slot: LEGS, faith: true, name: 'Narrow Cottons', colors: 'cream white black', cut: 'narrow', stuff: 'cotton',
    how: 'gathered in small folds at the ankle', text: 'Belong under a kurta, go with anything.' },
  { key: 'shalwar', slot: LEGS, faith: true, name: 'Shalwar', colors: 'cream white main', cut: 'shalwar', stuff: 'cotton',
    how: 'wide at the hip, drawn in at the ankle', text: 'Light, wide and cool.' },
  { key: 'kurtaSkirt', slot: LEGS, faith: true, name: 'Kurta, under a Coat', colors: KURTA, cut: 'tunic', stuff: 'cotton',
    how: 'knee-long under any coat, narrow cottons below it', text: 'What shows of it below the puffer is the best part.' },
  { key: 'kameezSkirt', slot: LEGS, faith: true, name: 'Kameez, under a Coat', colors: KAMEEZ, cut: 'tunic', stuff: 'cotton',
    how: 'knee-long under any coat, shalwar below it', text: 'The coat is warm. The flowers are for everybody else.' },
  { key: 'thobeSkirt', slot: LEGS, faith: true, name: 'Thobe, under a Coat', colors: GOWN, cut: 'skirt', stuff: 'cotton',
    how: 'any hoodie, gilet or puffer over it', text: 'The coat is for the weather. The rest stays as it is.' },
  { key: 'abayaSkirt', slot: LEGS, faith: true, name: 'Abaya, under a Coat', colors: ABAYA, cut: 'skirt', stuff: 'jersey',
    how: 'a puffer or a hoodie over it, trainers under it', text: 'Any coat on top, any trainers underneath.' },
  { key: 'macawiis', slot: LEGS, faith: true, name: 'Macawiis', colors: 'main green navy burgundy', cut: 'skirt', stuff: 'cotton',
    how: 'folded over in front and rolled down at the waist, to the calf', text: 'One length of checked cotton, and nothing is more comfortable.' },
  { key: 'bangle', slot: EXTRA, faith: true, name: 'Steel Bangle', colors: 'silver', cut: 'bangle', stuff: 'metal',
    how: 'on the right wrist, every day', text: 'A plain band of steel.' },
  { key: 'bangles', slot: EXTRA, faith: true, name: 'Gold Bangles', colors: 'gold', cut: 'bangle', stuff: 'metal',
    how: 'on both wrists, more on the right', text: 'Handed down. They can be heard before the door opens.' },
];

const clothOf = (key) => CLOTH.findIndex((c) => c.key === key);
const placeOf = (key) => TABLE.findIndex((p) => p.key === key);

/** The table with nothing left out: slot is a place in SLOTS, colors are places in CLOTH, way and needs are ids. way = its own id if it is no other way of wearing something. needs = -1: nothing. */
export const PIECES = TABLE.map((p, id) => {
  // Another way of wearing something is that very thing, except for what is said about it.
  const of = p.way ? TABLE[placeOf(p.way)] : p;
  return {
    id, key: p.key, name: p.name, how: p.how, text: p.text, way: p.way ? placeOf(p.way) : id,
    slot: of.slot, at: of.at || '', era: of.era || '', price: of.price || 0, faith: of.faith === true, colors: of.colors.split(' ').map(clothOf),
    cut: p.cut || of.cut, stuff: of.stuff, mark: of.mark || '', set: of.set || '', hood: p.hood || '', face: p.face || of.face || '',
    over: of.over === true, shut: p.shut === true || of.shut === true, needs: of.needs ? placeOf(of.needs) : -1,
  };
});

/** The number of a piece, or -1. */
export const wearId = (key) => PIECES.findIndex((p) => p.key === key);
/** Everything that hangs in a shop, by the keys of PLACES in town.js. */
export const rackOf = (place) => PIECES.filter((p) => p.price > 0 && p.at === place && p.way === p.id).map((p) => p.id);
/** All ways of wearing the same thing: its own number first. */
export const waysOf = (id) => PIECES.filter((p) => p.way === PIECES[id].way).map((p) => p.id);
/** Free things are everybody's: the plain set, and whatever people wear for their faith. */
const isFree = (id) => PIECES[id].price === 0;
const isPiece = (id) => Number.isInteger(id) && id >= 0 && id < PIECES.length;
/** That colour if the piece comes in it, or else its usual one. */
const dyed = (id, color) => (PIECES[id].colors.includes(color) ? color : PIECES[id].colors[0]);

/** An outfit out of words, 'bally:black puffer:main', in any order: for tables, test pages and pictures. What is not mentioned is plain. */
export function outfitFrom(words) {
  const outfit = SLOTS.map((_, slot) => ({ id: slot, color: PIECES[slot].colors[0] }));
  for (const word of words.split(' ')) {
    const [key, color] = word.split(':');
    const id = placeOf(key);
    if (id >= 0) outfit[PIECES[id].slot] = { id, color: dyed(id, clothOf(color)) };
  }
  return outfit;
}

/** What is left on somebody who owns nothing. It costs nothing and cannot be lost. */
export const BASIC = outfitFrom('hoodie:main joggers:grey plimsolls:black');
const plain = (slot) => ({ id: BASIC[slot].id, color: BASIC[slot].color });

/** The eighteen looks of HATS in constants.js, in their order. */
const LOOKS = [
  'bally:black puffer:main joggers:black bubbles:white',
  'tracktopUp:main trackies:main bubbles:black snood:black',
  'cap:main retro:main trackies:navy flats:white pouch:black',
  'beanie:black gilet:main joggers:grey bubbles:grey gloves:black',
  'bucket:main shell:main shells:main flats:white',
  'parkaUp:main joggers:black boots:tan gloves:black',
  'tracktop:main joggers:black flats:white chain:gold',
  'duvet:main leggings:black bubbles:white hoops:gold',
  'helmet:white rider:main cargos:black bubbles:black gloves:black',
  'pigeon:grey tracktop:main joggers:grey suedes:tan',
  'rollers:pink bench:main leggings:tan slippers:pink pearls:cream',
  'flatcap:brown sheepskin:main jeans:black brogues:brown',
  'turban:main puffer:main joggers:grey bubbles:black bangle:silver',
  'kurta:main narrow:cream flats:white',
  'kufi:white puffer:main thobeSkirt:white bubbles:black',
  'hijab:main bench:cream trackies:black flats:white',
  'kameez:main shalwar:cream flats:white bangles:gold',
  'koofiyad:cream adeer:main macawiis:main flats:white',
].map(outfitFrom);

const copy = (outfit) => outfit.map((o) => ({ id: o.id, color: o.color }));

/**
 * What one of the eighteen looks wears, by its number in HATS: for bots, passers-by, and fights in which nobody owns anything.
 * Something big in it is always `main`, so it needs no colour: that comes with the person. A bot has it on without owning it:
 * its wardrobe stays empty, so nobody can live on taking coats off bots.
 */
export const outfitOf = (hat) => copy(LOOKS[Number.isInteger(hat) && hat >= 0 && hat < LOOKS.length ? hat : 0]);
/** What somebody with that look comes to town in: the plain set, and whatever that look wears for its faith. Nobody has to take that off because they are new. */
export const firstOutfit = (hat) => bereft(outfitOf(hat));

/** Whole outfits for shop windows, passers-by and mirrors. */
export const FITS = [
  { key: 'road', name: 'Say Less', wear: 'bally:black pufferUp:black techs:black bubbles:white pouch:black' },
  { key: 'greyday', name: 'Grey Day', wear: 'ballyRolled:black tech:grey techs:grey bubbles:black pouch:black' },
  { key: 'pirate', name: 'Pirate Radio', wear: 'cap:black tracktopUp:black trackies:black bubbles:black gloves:black' },
  { key: 'rain', name: 'Rain Stopped Play', wear: 'beanie:black stormUp:orange cargos:black boots:tan' },
  { key: 'league', name: 'Sunday League', wear: 'bench:navy joggers:grey slides:white snood:black' },
  { key: 'disco', name: 'School Disco', wear: 'check:cream retro:navy whites:white flats:white chain:gold' },
  { key: 'cushty', name: 'Cushty', wear: 'velour:pink velours:pink fluffies:tan hoops:gold' },
  { key: 'rustle', name: 'Nineteen Ninety-One', wear: 'bucket:cream shell:sky shells:sky flats:white chain:gold' },
  { key: 'away', name: 'Away Day', wear: 'bucket:khaki goggle:navy jeans:navy suedes:tan' },
  { key: 'garage', name: 'Strictly No Trainers', wear: 'leather:black jeans:white brogues:black sovs:gold' },
  { key: 'friday', name: 'Friday Best', wear: 'kufi:white puffer:black thobeSkirt:white bubbles:white' },
  { key: 'tied', name: 'Tied Fresh', wear: 'turban:orange tech:black techs:black bubbles:white bangle:silver' },
  { key: 'lecture', name: 'Late for the Lecture', wear: 'hijab:cream duvet:black abayaSkirt:black bubbles:white pouch:black' },
  { key: 'family', name: 'Family Do', wear: 'kurta:green jeans:navy flats:white' },
].map((f) => ({ key: f.key, name: f.name, outfit: outfitFrom(f.wear) }));

// ------------------------------------------------------------------------------------------------
// What somebody owns

/** Hangers on the rail at home. */
export const RAIL = 60;
/** Letters of a name that a piece remembers. */
const NAME = 16;
/** What a thing brings at Quid Pro Quo, and when it has to go on the spot: the same shares as for weapons, see SHARE in trade.js. */
const SOLD = 1 / 2;
const FLOGGED = 1 / 3;

const nameOf = (v) => (typeof v === 'string' ? v.slice(0, NAME) : '');
const hangs = (wardrobe, id, color) => wardrobe.findIndex((w) => w.id === id && w.color === color);

/** A wardrobe out of whatever was stored or sent. One of a kind and colour is enough: if there are two, the one with a story stays. */
export function fitWardrobe(v) {
  const wardrobe = [];
  if (!Array.isArray(v)) return wardrobe;
  for (const o of v) {
    if (!o || typeof o !== 'object' || !isPiece(o.id) || isFree(o.id)) continue;
    const id = PIECES[o.id].way;
    const color = dyed(id, o.color);
    const i = hangs(wardrobe, id, color);
    if (i >= 0) wardrobe[i].from = wardrobe[i].from || nameOf(o.from);
    else if (wardrobe.length < RAIL) wardrobe.push({ id, color, from: nameOf(o.from) });
  }
  return wardrobe;
}

/** May they wear it? Whoever has a thing may wear it in every way there is. color: left out = in any colour. */
export function ownWear(wardrobe, id, color = -1) {
  if (!isPiece(id)) return false;
  return isFree(id) || wardrobe.some((w) => w.id === PIECES[id].way && (color < 0 || w.color === color));
}

/** Can they buy it here and now? save: { cash, wardrobe, outfit }, see trade.js. 'none' = it is not for sale, or not in that colour; 'own', 'full' = no hanger left, 'poor'; '' = yes. Whether they stand in the right shop is for whoever hosts to check: see rackOf. */
export function whyNotBuyWear(save, id, color) {
  if (!isPiece(id) || isFree(id) || PIECES[id].way !== id || !PIECES[id].colors.includes(color)) return 'none';
  if (ownWear(save.wardrobe, id, color)) return 'own';
  if (save.wardrobe.length >= RAIL) return 'full';
  return save.cash < PIECES[id].price ? 'poor' : '';
}

/** Returns the Ps it took. It hangs at home then; to walk out in it, they put it on. */
export function buyWear(save, id, color) {
  if (whyNotBuyWear(save, id, color) !== '') return 0;
  save.cash -= PIECES[id].price;
  save.wardrobe.push({ id, color, from: '' });
  return PIECES[id].price;
}

/** What Quid Pro Quo pays for it. */
export const wearWorth = (id) => Math.floor(PIECES[id].price * SOLD);

/** Returns the Ps it brought. Whoever was wearing it stands there without. */
export function sellWear(save, id, color) {
  const i = isPiece(id) && !isFree(id) ? hangs(save.wardrobe, PIECES[id].way, color) : -1;
  if (i < 0) return 0;
  save.wardrobe.splice(i, 1);
  save.outfit = packOutfit(fitOutfit(save.outfit, save.wardrobe));
  save.cash += wearWorth(id);
  return wearWorth(id);
}

// ------------------------------------------------------------------------------------------------
// What somebody wears

/** Puts right what cannot be worn together: both halves of a gown, and a hood that does not go over what is on the head. */
function straighten(outfit) {
  const top = PIECES[outfit[TOP].id];
  if (top.hood === 'up' && !PIECES[outfit[HEAD].id].over) outfit[TOP].id = top.way;
  if (top.needs >= 0) outfit[LEGS] = { id: top.needs, color: outfit[TOP].color };
  return outfit;
}

/** Ten numbers from 0 to 255: a piece and its colour for each slot. That is how it is saved and sent. */
export const packOutfit = (outfit) => outfit.flatMap((o) => [o.id, o.color]);

/** Reads the ten numbers, or an outfit as it is. Whatever makes no sense becomes plain; whether it is theirs is not asked: see fitOutfit. */
export function readOutfit(v) {
  const outfit = copy(BASIC);
  if (!Array.isArray(v)) return outfit;
  const packed = v.length > SLOTS.length;
  for (let slot = 0; slot < SLOTS.length; slot++) {
    const o = packed ? { id: v[slot * 2], color: v[slot * 2 + 1] } : v[slot];
    if (!o || typeof o !== 'object' || !isPiece(o.id) || PIECES[o.id].slot !== slot) continue;
    outfit[slot] = { id: o.id, color: dyed(o.id, o.color) };
  }
  return straighten(outfit);
}

/** An outfit they may walk out in, out of whatever was saved or asked for: instead of what is not theirs they wear something plain. */
export const fitOutfit = (v, wardrobe) => straighten(readOutfit(v).map((o, slot) => (ownWear(wardrobe, o.id, o.color) ? o : plain(slot))));

/**
 * Puts one thing on: returns the outfit with it. The last thing one puts on is on, and what cannot be worn with it gives way: whoever
 * takes trousers instead of the lower half of a gown takes the gown off, and for a hood the hat comes off. But nothing pushes off
 * what somebody wears on their head for their faith: over a turban the hood stays down. Whether it is theirs is not asked: see fitOutfit.
 */
export function putOn(outfit, id, color) {
  const out = copy(outfit);
  if (!isPiece(id)) return out;
  const { slot, hood } = PIECES[id];
  const head = PIECES[out[HEAD].id];
  out[slot] = { id, color: dyed(id, color) };
  if (hood === 'up' && !head.over && !head.faith) out[HEAD] = plain(HEAD);
  if (slot === LEGS) {
    const { needs } = PIECES[out[TOP].id];
    if (needs === id) out[TOP].color = out[LEGS].color;
    else if (needs >= 0) out[TOP] = plain(TOP);
  }
  return straighten(out);
}

/** The outfit without anything that can be lost. */
function bereft(outfit) {
  return straighten(outfit.map((o, slot) => (PIECES[o.id].faith ? { id: o.id, color: o.color } : plain(slot))));
}

/** The dearest piece they have on, for whoever finishes them: { id, color, from }. null if there is nothing to take. from: the name of whoever is wearing it now. */
export function trophy(outfit, from = '') {
  let best = null;
  for (const o of outfit) {
    const { price, way } = PIECES[o.id];
    if (price > 0 && (best === null || price > PIECES[best.id].price)) best = { id: way, color: o.color, from: nameOf(from) };
  }
  return best;
}

/** Somebody has been finished: what they had on is gone, except what is free. Returns the trophy for `keepWear`, or null. name: theirs. */
export function loseWear(save, name) {
  const outfit = fitOutfit(save.outfit, save.wardrobe);
  const prize = trophy(outfit, name);
  save.wardrobe = save.wardrobe.filter((w) => !outfit.some((o) => PIECES[o.id].way === w.id && o.color === w.color));
  save.outfit = packOutfit(bereft(outfit));
  return prize;
}

/** Whoever did it hangs the trophy up at home. If they have the same one already, the one with the new name stays and the other goes on the spot, for a third; so does the trophy if there is no hanger left. Returns those Ps, or 0. */
export function keepWear(save, prize) {
  const i = hangs(save.wardrobe, prize.id, prize.color);
  if (i < 0 && save.wardrobe.length < RAIL) {
    save.wardrobe.push({ id: prize.id, color: prize.color, from: prize.from });
    return 0;
  }
  if (i >= 0) save.wardrobe[i].from = prize.from;
  const ps = Math.floor(PIECES[prize.id].price * FLOGGED);
  save.cash += ps;
  return ps;
}

// ------------------------------------------------------------------------------------------------
// What can be seen of it

/** With these on, ears can be seen; and these come down over the neck. By `face` and by `cut`. */
const EARS = ['bare', 'sides', 'face'];
const NECKS = ['bally', 'three', 'bonnet', 'hijab', 'pigeon'];

/**
 * The outfit as it is drawn, for everybody the same: armour sits over clothes, so some things are not to be seen beside it, and
 * others hide each other. Nobody loses anything by it. kit: four numbers, see gear.js.
 */
export function seen(outfit, kit = NO_KIT) {
  const out = straighten(copy(outfit));
  const [neck, chest, hands] = [GEAR.head[kit[0]].key, GEAR.body[kit[1]].key, GEAR.arms[kit[2]].key];
  if (neck === 'grille') {
    // The mask is strapped round the head: no hood goes over it, and nothing bigger than wool fits inside.
    out[TOP].id = PIECES[out[TOP].id].way;
    if (['helmet', 'pigeon'].includes(PIECES[out[HEAD].id].cut)) out[HEAD] = plain(HEAD);
  }
  const head = PIECES[out[HEAD].id];
  const top = PIECES[out[TOP].id];
  const { cut, stuff } = PIECES[out[EXTRA].id];
  const hidden = (cut === 'hoops' && (!EARS.includes(head.face) || top.hood === 'up'))
    || (cut === 'snood' && (NECKS.includes(head.cut) || neck === 'collar'))
    || (cut === 'chain' && ((top.shut && stuff !== 'pearl') || neck === 'collar' || chest !== 'none'))
    || (cut === 'pouch' && chest !== 'none')
    || (['gloves', 'rings', 'bangle'].includes(cut) && hands !== 'none');
  if (hidden) out[EXTRA] = plain(EXTRA);
  return out;
}

/** What fits closely under a hood and still takes up room there. Whose collar ends low enough for a scarf to fall over it. What is so wide at the ankle that nobody sees the shaft of a boot. */
const THICK = ['roll', 'beanie', 'cap', 'patka', 'kufi', 'hijab'];
const LOW = ['hoodie', 'track', 'retro', 'polo', 'gown'];
const WIDE = ['cargo', 'flare', 'straight', 'shalwar', 'skirt'];

/**
 * What the pieces of an outfit make of each other: every shape that somebody is drawn with says for which of these words it is there
 * (tools/people/street/folk.mjs), for example `hood=up` or `face=bare,sides`. outfit: as `seen` gives it.
 */
export function company(outfit) {
  const head = PIECES[outfit[HEAD].id];
  const top = PIECES[outfit[TOP].id];
  const legs = PIECES[outfit[LEGS].id];
  const extra = PIECES[outfit[EXTRA].id];
  const up = top.hood === 'up';
  // Whoever zips up to the crown has no face and no hat, and in a hood one sees the front of a face and no more.
  let face = head.face;
  if (top.face === 'none') face = 'none';
  else if (up && ['bare', 'sides', 'face'].includes(face)) face = 'oval';
  const pressed = ['bally', 'three'].includes(head.cut) || extra.cut === 'snood';
  return {
    face, chin: ['eyes', 'none'].includes(face) || extra.cut === 'snood' ? 'hidden' : 'bare',
    hat: top.face === 'none' ? 'none' : head.cut, hood: up ? 'up' : 'down', room: up && THICK.includes(head.cut) ? 'wide' : 'usual',
    nose: pressed ? 'pressed' : 'free', collar: LOW.includes(top.cut) ? 'low' : 'high', gown: top.needs === legs.id ? 'whole' : 'half',
    leg: WIDE.includes(legs.cut) ? 'wide' : 'narrow', hands: extra.cut === 'gloves' ? 'gloved' : 'bare',
  };
}
