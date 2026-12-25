// The prizes handed out after a match, from what everybody did in it.

/**
 * Every award: the number it goes by, how much of it is needed at least, its title and its text. `low` awards go to
 * the smallest number. Listed from the most to the least wanted: a player gets the best one they qualify for first.
 */
const AWARDS = [
  { by: 'heads', least: 2, title: 'Head Hunter', text: (n) => `Took ${n} heads clean off` },
  { by: 'spared', least: 1, title: 'Soft Touch', text: (n) => (n === 1 ? 'Had somebody on the floor and let them go' : `Had ${n} people on the floor and let them go`) },
  { by: 'counters', least: 2, title: 'Right of Reply', text: (n) => `${n} counter-cuts, each in the nick of time` },
  { by: 'spots', least: 2, title: 'Dead on Time', text: (n) => `${n} parries at the very last moment. Not a train driver, then` },
  { by: 'shaves', least: 3, title: 'Close Shave', text: (n) => `Slipped ${n} blows by a whisker` },
  { by: 'parries', least: 3, title: 'The Thames Barrier', text: (n) => `Parried ${n} blows` },
  { by: 'limbs', least: 3, title: 'Arms Dealer', text: (n) => `Removed ${n} limbs, no refunds` },
  { by: 'streak', least: 3, title: 'On a Roll', text: (n) => `${n} kills without dying` },
  { by: 'injuries', least: 5, title: 'Not a Real Doctor', text: (n) => `Severed, broke or opened ${n} things` },
  { by: 'butts', least: 2, title: 'Using Your Head', text: (n) => `${n} headbutts landed` },
  { by: 'kicks', least: 2, title: 'Boot Sale', text: (n) => `${n} dropkicks landed` },
  { by: 'damage', least: 150, title: 'Anti-Social Behaviour', text: (n) => `Did ${n} points of damage` },
  { by: 'lost', least: 3, title: 'Spare Parts', text: (n) => `Left ${n} body parts behind` },
  { by: 'falls', least: 2, title: 'Minded No Gap', text: (n) => `Fell out of the arena ${n} times` },
  { by: 'aids', least: 3, title: 'Own Paramedic', text: (n) => `Bandaged ${n} wounds mid-fight` },
  { by: 'doners', least: 2, title: 'Extra Chilli Sauce', text: (n) => `Ate ${n} doners mid-fight` },
  { by: 'shots', least: 12, title: 'Trigger Happy', text: (n) => `Fired ${n} shots` },
  { by: 'throws', least: 4, title: 'Butterfingers', text: (n) => `Threw away ${n} weapons` },
  { by: 'deaths', least: 3, title: 'Regular at A&E', text: (n) => `Died ${n} times, no hard feelings` },
  { by: 'deaths', least: 0, low: true, title: 'Hard to Kill', text: (n) => (n === 0 ? 'Never died at all' : `Died only ${n} ${n === 1 ? 'time' : 'times'}`) },
];

const MOST = 4;

/**
 * seats: [{ id, stats }]. Returns up to four [{ id, title, text }], one per player before anybody gets a second.
 * Nobody wins an award they share: equal numbers cancel out.
 */
export function awardsFor(seats) {
  const found = [];
  if (seats.length < 2) return found;
  for (const a of AWARDS) {
    const sorted = [...seats].sort((x, y) => (a.low ? x.stats[a.by] - y.stats[a.by] : y.stats[a.by] - x.stats[a.by]));
    const n = Math.round(sorted[0].stats[a.by]);
    if (n < a.least || n === Math.round(sorted[1].stats[a.by])) continue;
    found.push({ id: sorted[0].id, title: a.title, text: a.text(n) });
  }
  const winners = [];
  const first = found.filter((a) => {
    if (winners.includes(a.id)) return false;
    winners.push(a.id);
    return true;
  });
  return [...first, ...found.filter((a) => !first.includes(a))].slice(0, MOST);
}
