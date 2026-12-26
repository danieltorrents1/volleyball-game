// The boards of the streets as Roblox draws them (tools/roblox/place/boards.luau), on the strict stand-in for Roblox: does everything the rules want to say stand on the screen,
// whole and readable, on a PC, on a phone and with bigger letters; and does everything that can be pressed with a mouse, a thumb, a key or a gamepad do what it says?
// What stands on the boards is proved elsewhere (test/boards.test.js, tools/roblox/check.mjs).
import assert from 'node:assert/strict';
import test from 'node:test';

let place = null;
try {
  place = await import('../tools/roblox/place/boards.mjs');
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run: nothing to play it with
}
const skip = !place && 'needs npm install in tools/roblox';

const SCENES = ['doner', 'cafe', 'tools', 'tools-picked', 'norf-picked', 'vintage', 'bally', 'laces', 'kicks', 'boot', 'gym', 'gym-hands', 'garage', 'quid', 'barber', 'cage', 'tin', 'shelf', 'rail', 'bed', 'bench', 'weights', 'sofa',
  'phone', 'phone-work', 'phone-crew', 'phone-crewed', 'phone-things', 'phone-news', 'person', 'talk', 'call', 'call-2', 'asked', 'floored', 'over', 'job'];

const line = (key, where, text, note, tone, value = -1) => ({ key, where, text, note, tone, value, icon: null });
const CROWDED = [
  line('purse', 'corner', '12,486 Ps', '+25', 'good'), line('zone', 'corner', 'Safe', '', 'safe'), line('coat', 'corner', 'Baseball Bat', 'In the coat', ''), line('job', 'task', 'Studio 2, under the arches', 'Still hot, 48 Ps', 'good', 0.8),
  line('bout', 'bout', 'Big Kev against Sorry Simon', 'A straight fight, 1:24', 'gold'), line('told', 'top', 'You beat Sorry Simon. 25 Ps from the gate.', '', 'good'),
];

/** Every word that has to be on the screen for these boards and lines, once for every time it stands there. */
function wanted({ boards, lines }, { touch, mirror, art = true }) {
  const list = [];
  const say = (...words) => list.push(...words.filter((w) => w !== ''));
  const plate = (b, how = '') => {
    if (b.color !== '') return;
    if (b.key !== '' && !touch) say(b.key);
    say(b.text, b.why !== '' && how !== 'places' ? b.why.trim() : b.note);
  };
  for (const b of boards) {
    say(b.title.toUpperCase(), b.note, b.says === '' ? '' : `\u201c${b.says}\u201d`);
    if (!art && (b.where === 'side' || b.key === 'talk')) say('X'); // a small picture where there are some
    [...b.tabs, ...b.foot].forEach((x) => plate(x));
    for (const i of b.items) {
      if (i.kind === 'mirror') {
        if (mirror) say('<', '>');
        continue;
      }
      if (i.kind === 'head') say(i.name.toUpperCase(), i.text);
      else if (i.kind === 'text') say(i.note);
      else if (i.kind === 'map') i.list.forEach((m) => say(m.sign === 'part' ? m.name.toUpperCase() : m.sign === 'place' ? m.name : m.sign === 'goal' ? '\u25ce' : m.sign === 'me' ? 'ARROW' : ''));
      else say(i.name, i.kind === 'grid' ? '' : i.note, i.kind === 'grid' ? '' : i.text);
      if (i.kind === 'row') i.list.forEach((f) => say(f.name, f.text, f.than === '' ? '' : `now ${f.than}`));
      i.buttons.forEach((x) => plate(x, i.key));
    }
  }
  const side = boards.some((b) => b.where === 'side');
  for (const l of lines) if (l.key !== 'coat' && !(side && l.where === 'bout')) say(l.text, l.key === 'zone' || (l.where === 'top' && side) ? '' : l.note);
  return list.map((w) => (/^[\u2190-\u2199]$/.test(w) ? 'ARROW' : w)).sort();
}
const isLetter = (q) => /^.$/u.test(q.text) && q.font === 'BuilderSansExtraBold' && q.ink === '#ffffff'; // the letter on somebody's disc
const drawn = (list) => list.filter((q) => q.text && q.text !== 'London' && !isLetter(q)).map((q) => (/^[\u2190-\u2199]$/.test(q.text) ? 'ARROW' : q.text)).sort();
const clip = ([x, y, w, h], c) => {
  if (!c) return [x, y, w, h];
  const [l, t] = [Math.max(x, c[0]), Math.max(y, c[1])];
  return [l, t, Math.min(x + w, c[0] + c[2]) - l, Math.min(y + h, c[1] + c[3]) - t];
};
const meet = (a, b) => Math.min(Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));

/** What is wrong with a screen: words that are cut off, that lie on each other or outside. */
function faults(st, name, size, told = '') {
  const list = st.seen();
  const bad = [];
  // Of every label: how much room its words take and how much they have.
  const tight = st.get(`local bad = {}
    for _, o in WORLD.gui:GetDescendants() do
      if o:IsA("TextLabel") and o.Name ~= "Probe" and o.Text ~= "" and o.Visible then
        local b, s = o.TextBounds, o.AbsoluteSize
        if b.Y > s.Y + 1.5 or b.X > s.X + 1.5 then table.insert(bad, \`{o.Text}: {b.X} x {b.Y} in {s.X} x {s.Y}\`) end
      end
    end
    return bad`);
  bad.push(...tight.map((t) => `${name}: cut off, ${t}`));
  const map = list.find((q) => q.name === 'Map');
  const words = list.filter((q) => q.text && q.text !== 'London').map((q) => ({ text: q.text, rect: clip(q.rect, q.within) })).filter((q) => q.text !== told && q.rect[2] > 1 && q.rect[3] > 1 && !(map && meet(q.rect, map.rect) > 1));
  words.forEach((a, i) => words.slice(i + 1).forEach((b) => meet(a.rect, b.rect) > 2.5 && bad.push(`${name}: "${a.text}" lies on "${b.text}"`)));
  const { inset, notch } = st.get('return MOCK.look(WORLD)');
  for (const { text, rect: [x, y, w, h] } of words) if (x < -0.5 || y + inset < -0.5 || x + w > size[0] - 2 * notch + 0.5 || y + inset + h > size[1] + 0.5) bad.push(`${name}: "${text}" lies outside`);
  return bad;
}

for (const [what, o] of Object.entries({
  'an ordinary PC': { size: [1366, 768] }, 'a big screen': { size: [1920, 1080] }, 'a phone with a notch': { size: [844, 390], touch: true, notch: 44 }, 'letters a third bigger': { size: [1366, 768], letters: 1.33 },
})) {
  test(`every board stands on the screen whole: ${what}`, { skip }, async () => {
    const st = await place.opened(o);
    const bad = [];
    for (const name of SCENES) {
      const scene = place.sceneOf(name);
      st.show(scene.boards, scene.lines);
      assert.deepEqual(drawn(st.seen()), wanted(scene, o), `${what}, ${name}: other words than the rules want`);
      // What one is told stands over the name on the sign for a moment, on a ground of its own.
      bad.push(...faults(st, name, o.size, scene.lines.find((l) => l.where === 'top')?.text));
    }
    // Everything at once that can stand there without a board: with a bag in the hand at the Cage, the weapon in the coat and out of it.
    for (const lines of [CROWDED, CROWDED.filter((l) => l.key !== 'coat')]) {
      st.show([], lines);
      assert.deepEqual(drawn(st.seen()), wanted({ boards: [], lines }, o), `${what}, a bout: other words than the rules want`);
      bad.push(...faults(st, 'a bout', o.size));
    }
    assert.deepEqual(bad, []);
    assert.deepEqual(st.errors(), []);
  });
}

test('mouse, thumb, keys and gamepad press what stands there, and nothing that does not go', { skip }, async () => {
  const st = await place.opened();
  /** The middle of the button with these words, on the whole screen. */
  const at = (text) => st.get(`for _, o in WORLD.gui:GetDescendants() do
    if o:IsA("TextLabel") and o.Text == ${JSON.stringify(text)} or o:IsA("TextButton") and o.Name == ${JSON.stringify(text)} and o.Visible then
      local b = if o:IsA("TextButton") then o else o.Parent
      return { b.AbsolutePosition.X + b.AbsoluteSize.X / 2 + WORLD.notch, b.AbsolutePosition.Y + b.AbsoluteSize.Y / 2 + WORLD.inset }
    end
  end`);
  const took = () => st.get('local p = MOCK.pressed; MOCK.pressed = {}; return p');
  const click = (text) => {
    const [x, y] = at(text);
    st.run(`MOCK.point(WORLD, ${x}, ${y}); MOCK.press(WORLD, "MouseButton1", true); MOCK.pass(0.05); MOCK.press(WORLD, "MouseButton1", false); MOCK.pass(0.05)`);
    return took();
  };
  const key = (name) => {
    st.run(`MOCK.press(WORLD, "${name}", true); MOCK.press(WORLD, "${name}", false); MOCK.pass(0.05)`);
    return took();
  };
  const pad = (name) => {
    st.run(`MOCK.pad(WORLD, "${name}"); MOCK.pass(0.05)`);
    return took();
  };
  const show = (name) => {
    const s = place.sceneOf(name);
    st.show(s.boards, s.lines);
    return s.boards;
  };
  const same = (got, act) => assert.deepEqual(got, JSON.parse(st.run(`return MOCK.json({ ${place.luau(act)} })`)));

  let [b] = show('call');
  assert.equal(st.run('return MOCK.boards.busy'), false, 'one walks on while somebody calls one out');
  same(click('No'), b.foot[1].act);
  same(key('Y'), b.foot[0].act);
  same(pad('DPadUp'), b.foot[0].act);
  same(pad('DPadDown'), b.foot[1].act);
  assert.deepEqual(key('Two'), [], 'there is nothing on that key');

  [b] = show('phone-work');
  assert.equal(st.run('return MOCK.boards.busy'), true);
  same(key('Three'), b.tabs[2].act);
  same(pad('ButtonR1'), b.tabs[2].act);
  same(pad('ButtonL1'), b.tabs[0].act);
  assert.deepEqual(key('Backspace'), [{ close: true }]);
  assert.deepEqual(pad('ButtonB'), [{ close: true }]);
  assert.deepEqual(click('Shut'), [{ close: true }]);
  same(click('News'), b.tabs[4].act);

  // A row can be pressed as a whole, and a button in it does its own.
  [b] = show('norf');
  const row = b.items.find((i) => i.kind === 'row' && i.act !== null);
  same(click(row.name), row.act);
  // What does not go says why and does nothing.
  [b] = show('tools-picked');
  assert.ok(b.items.some((i) => i.buttons.some((x) => x.why !== '')));
  assert.deepEqual(click('Two are enough'), []);

  // With a gamepad the first button is chosen as soon as a board is there, and let go of when it is gone.
  show('garage');
  st.run('MOCK.pad(WORLD, "DPadLeft"); MOCK.pass(0.05); MOCK.boards:show(BOARDS, LINES)');
  const chosen = 'local o = game:GetService("GuiService").SelectedObject; return o and o:FindFirstChildOfClass("TextLabel").Text or ""';
  const inPlayer = (code) => st.run(`local game = WORLD.game; ${code}`);
  assert.notEqual(inPlayer(chosen), '');
  assert.equal(pad('ButtonA').length, 1);
  st.show([], []);
  assert.equal(inPlayer('return game:GetService("GuiService").SelectedObject == nil'), true);
  assert.deepEqual(st.errors(), []);
});

test('a long list scrolls, for thumbs as well, and what has gone out of it cannot be pressed', { skip }, async () => {
  const st = await place.opened({ size: [844, 390], touch: true, notch: 44 });
  const s = place.sceneOf('phone');
  st.show(s.boards, s.lines);
  const tap = (text) => {
    const [x, y] = st.get(`for _, o in WORLD.gui:GetDescendants() do
      if o:IsA("TextLabel") and o.Text == ${JSON.stringify(text)} and o.Parent:IsA("TextButton") then
        return { o.Parent.AbsolutePosition.X + 20 + WORLD.notch, o.Parent.AbsolutePosition.Y + o.Parent.AbsoluteSize.Y / 2 + WORLD.inset }
      end
    end`);
    st.run(`MOCK.touch(WORLD, 1, "Begin", ${x}, ${y}); MOCK.pass(0.05); MOCK.touch(WORLD, 1, "End", ${x}, ${y}); MOCK.pass(0.05)`);
    return [y, st.get('local p = MOCK.pressed; MOCK.pressed = {}; return p')];
  };
  const list = 'local l = MOCK.boards.views.phone.list;';
  const fades = () => st.run('return MOCK.boards.views.phone.fade[1].Visible');
  const [y, before] = tap('The Notice Board');
  assert.ok(y > 390, 'it lies further down');
  assert.deepEqual(before, []);
  assert.equal(fades(), true, 'the list says that it goes on');
  st.run(`${list} l.CanvasPosition = MOCK.Vector2.new(0, l.CanvasSize.Y.Offset - l.AbsoluteSize.Y); MOCK.pass(0.05)`);
  assert.equal(fades(), false);
  assert.deepEqual(tap('The Notice Board')[1], [{ go: 'board' }]);
  assert.deepEqual(faults(st, 'phone, scrolled down', [844, 390]), []);
  // Another page starts at the top.
  const work = place.sceneOf('phone-work');
  st.show(work.boards, work.lines);
  assert.equal(st.run(`${list} return l.CanvasPosition.Y`), 0);
  assert.deepEqual(st.errors(), []);
});

test('nothing is made, measured or moved when nothing is different', { skip }, async () => {
  const st = await place.opened();
  const s = place.sceneOf('gym');
  st.show(s.boards, s.lines);
  st.run('MOCK.boards:show(BOARDS, LINES)');
  const count = () => st.get('return { MOCK.made, MOCK.measured, #WORLD.gui:GetDescendants() }');
  st.run(`WRITES = 0
    for _, o in WORLD.gui:GetDescendants() do
      if o:IsA("GuiObject") then
        for _, k in { "Position", "Size", "Visible", "BackgroundColor3", "BackgroundTransparency" } do o:GetPropertyChangedSignal(k):Connect(function() WRITES += 1 end) end
      end
    end`);
  const before = count();
  for (let i = 0; i < 20; i++) st.show(s.boards, s.lines);
  assert.deepEqual(count(), before);
  assert.equal(st.run('return WRITES'), 0);
  // And when a clock runs on, only that is touched.
  s.boards[0].note = '75 Graft';
  st.show(s.boards, s.lines);
  assert.ok(count()[1] - before[1] <= 2, `${count()[1] - before[1]} texts measured for one number`);
  // Everything goes with the board.
  st.show([], []);
  assert.ok(count()[2] < 60, `${count()[2]} things are left over`);
});

test('without leave to make pictures there are words and letters, and a mirror comes and goes with its board', { skip }, async () => {
  const st = await place.opened({ refuse: { CreateEditableImage: true }, mirror: true });
  const s = place.sceneOf('norf-picked');
  st.show(s.boards, s.lines);
  assert.deepEqual(drawn(st.seen()), wanted(s, { mirror: true, art: false }));
  assert.ok(st.seen().some(isLetter), 'the keeper is a letter on a disc');
  assert.equal(st.seen().some((q) => q.image), false);
  assert.equal(typeof st.run('return MOCK.glass.near'), 'number');
  st.show([], []);
  assert.equal(st.run('return MOCK.glass.gone'), true);
  assert.deepEqual(st.errors(), []);
});
