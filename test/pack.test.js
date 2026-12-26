// The real people and weapons on their way to Roblox (tools/roblox/pack.mjs, place/pack.luau, body.luau, armoury.luau, publish.luau).
// The Luau runs for real, against a stand-in for Roblox that is as strict as its own reference (place/mock.luau, place/mock-meshes.luau).
// The measure is always our own page: every corner of a body has to be where the page draws it.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HATS, PART } from '../shared/constants.js';
import { SKELETON } from '../shared/skeleton.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { newPerson } from '../shared/landing.js';
import { HALVES } from '../client/render/people/halves.js';

const here = (p) => new URL(p, import.meta.url);
const skip = existsSync(here('../tools/roblox/node_modules/@luau-rs/luau')) ? false : 'run `npm install` in tools/roblox first';
const packer = await import('../tools/roblox/pack.mjs');
const { CUTS, STUD, numbers, pack, packPerson, readArms, readPerson } = packer;
const stage = skip ? {} : await import('../tools/roblox/place/beside.mjs');
const { open, prepare, film, play, meshes, posed, cornerOf } = stage;

const hat = (key) => HATS.findIndex((h) => h.key === key);
const MM = STUD * 1000; // millimetres to a stud
const PEOPLE = ['hood', 'thobe', 'nan'];
const models = {};
const model = async (key) => {
  if (!models[key]) {
    const p = await readPerson({ hat: hat(key) });
    models[key] = { p, ...packPerson(p, { px: 256 }) };
  }
  return models[key];
};
let place = null;
const main = () => { place ??= open({ people: PEOPLE, weapons: ['bat', 'knife', 'umbrella'] }).then(prepare); return place; };

/** Below the bone `root` of the skeleton, or that bone itself. */
const under = (root, b) => { for (let i = b < SKELETON.length ? b : HALVES[b - SKELETON.length]; i >= 0; i = SKELETON[i].parent) if (i === root) return true; return false; };
/** Somebody plays a scene in Luau; returns the drawn triangles of the size that is shown, by name, and the page's bones. */
async function act(key, o, more = {}) {
  const at = await main();
  const frames = film({ ...o, who: { hat: hat(key), color: 2, skin: 3, id: 1, name: '', team: -1, off: more.off || 0, ...more.who }, at: [3, -2], turn: 0.7 });
  const name = `T${++count}`;
  play(at, name, frames, { size: more.size || 0 });
  const drawn = Object.fromEntries(meshes(at, `${name}.body.shown.model`).map((m) => [m.name, m.data]));
  return { at, name, frames, drawn, ...posed(frames) };
}
let count = 0;
/** What each mood does to the corners of a face right now, in metres: as in PersonView.#mood of client/render/people.js. */
function moved(p, { face }) {
  const lid = face[9] * 0.35;
  const want = [Math.max(face[2], lid), Math.max(face[3], lid), Math.min(1, face[4] + face[8] * 0.35), face[5], face[6], face[7], Math.max(-1, Math.min(1, face[0] / 0.6)), Math.max(-1, Math.min(1, face[1] / 0.4))];
  const by = new Map();
  p.moods.forEach((m, k) => m.at.forEach((v, i) => { const x = by.get(v) || [0, 0, 0]; for (let c = 0; c < 3; c++) x[c] += m.by[i * 3 + c] * want[k]; by.set(v, x); }));
  return by;
}
const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * MM;
/** How far point p is from a triangle, by walking down to it in its own two directions. */
function apart(p, [a, b, c]) {
  const [u, v, w] = [b, c, p].map((x) => x.map((y, i) => y - a[i]));
  const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const [uu, uv, vv, wu, wv] = [dot(u, u), dot(u, v), dot(v, v), dot(w, u), dot(w, v)];
  let [s, t] = [0, 0];
  for (let i = 0; i < 8; i++) { s = Math.max(0, Math.min(1 - t, (wu - t * uv) / (uu || 1))); t = Math.max(0, Math.min(1 - s, (wv - s * uv) / (vv || 1))); }
  return Math.hypot(...w.map((x, i) => x - s * u[i] - t * v[i]));
}
const corner = (data, i) => [data[i * 8], data[i * 8 + 1], data[i * 8 + 2]];
/** How far the drawn corners of a size are from the page's, in millimetres. crosses(v): leave this one out. */
function compare({ p, proof, about }, { drawn, out, state }, size = 0, crosses = () => false) {
  const face = size === 2 ? new Map() : moved(p, state);
  const mood = new Set(p.moods.flatMap((m) => m.at));
  const r = { body: 0, face: 0, faces: 0, n: 0, left: 0 };
  const lists = about.levels.flatMap((l) => ['skin', 'cloth'].filter((k) => l[k]).map((k) => [l.level, k]));
  proof.lists.forEach((list, m) => {
    const [level, side] = lists[m];
    if (level !== size) return;
    assert.equal(drawn[side].length / 8, list.length, `${side}: as many corners as were packed`);
    list.forEach((c, i) => {
      const v = parseInt(proof.names[c], 10);
      if (crosses(v)) { r.left++; return; }
      const d = away(corner(drawn[side], i), cornerOf(p, v, out, face.get(v)));
      r.n++;
      if (mood.has(v)) { r.face = Math.max(r.face, d); r.faces += d; } else r.body = Math.max(r.body, d);
    });
  });
  return r;
}
const area = (d) => { let s = 0; for (let i = 0; i < d.length / 8; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => corner(d, i + k)); const [u, v] = [b, c].map((x) => x.map((y, k) => y - a[k])); s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return (s * MM * MM) / 100; }; // square centimetres

test('packed models keep to what Roblox takes, and no picture of them shows flesh', async () => {
  const { scripts, note } = await pack({ people: ['hood', 'thobe'], assets: {} });
  for (const [name, source] of scripts) assert.ok(source.length < 200000, `${name}: ${source.length} characters`);
  assert.equal(new Set(scripts.map(([name]) => name)).size, scripts.length);
  assert.ok(scripts.every(([name, , side]) => side === (/_(body|cuts)\d+$/.test(name) ? 'server' : 'all')), 'only pictures and descriptions go to the players');
  assert.equal(note.arms.triangles, (await readArms(WEAPON_LIST.map((w) => w.key).filter((k) => k !== 'fists'))).reduce((n, a) => n + a.index.length / 3, 0));
  for (const key of PEOPLE) {
    const { p, about, lumps } = await model(key);
    assert.ok(about.joints.length < 256 && about.cut.count / 3 < 1500);
    let seen = 0;
    const [w, h] = about.color.px;
    for (const l of p.lids) for (const v of l.flesh) {
      const o = (Math.min(h - 1, Math.floor(p.uv[v * 2 + 1] * h)) * w + Math.min(w - 1, Math.floor(p.uv[v * 2] * w))) * 4;
      seen = Math.max(seen, lumps.color[o] - lumps.color[o + 1], lumps.color[o] - lumps.color[o + 2]);
    }
    assert.ok(seen < 12, `${key}: something red where the cuts were (${seen})`);
  }
});

test('people are read in the measure of the skeleton they hang on', async () => {
  for (const key of PEOPLE) {
    const { p } = await model(key);
    const mean = [...SKELETON, ...HALVES].map(() => [0, 0, 0, 0]);
    for (let v = 0; v < p.n; v++) if (p.weights[v * 4] > 250) { const m = mean[p.joints[v * 4]]; for (let c = 0; c < 3; c++) m[c] += p.pos[v * 3 + c]; m[3]++; }
    // The one scale that brings what hangs on a bone alone closest to that bone.
    let [up, down] = [0, 0];
    mean.slice(0, SKELETON.length).forEach(([x, y, z, n], b) => { if (n > 5) [x / n, y / n, z / n].forEach((c, k) => { up += c * SKELETON[b].rest[k]; down += c * c; }); });
    assert.ok(Math.abs(up / down - 1) < 0.045, `${key} would have to be ${(up / down).toFixed(3)} times as big`);
  }
});

test('a shut lid lies where the page has it, or the white of the eye shows through', async () => {
  for (const key of PEOPLE) {
    const { p } = await model(key);
    const { on, moves } = packer.faceBones(p);
    p.moods.forEach((m, k) => {
      if (!m.name.startsWith('shut')) return;
      let off = 0;
      m.at.forEach((v, i) => { for (let c = 0; c < 3; c++) { let d = m.by[i * 3 + c]; for (const [b, w] of on.get(v)) d -= moves[b][k * 3 + c] * w; off += d * d; } });
      const mm = 1000 * Math.sqrt(off / m.at.length);
      assert.ok(m.at.length > 50 && mm < 1.6, `${key} ${m.name}: ${mm.toFixed(2)} mm off`);
    });
  }
});

test('in Luau every corner of a person is where the page has it', { skip }, async () => {
  const worst = {};
  for (const [key, o] of [['hood', { weapon: 'bat', move: 'block', to: 0.5 }], ['hood', { weapon: 'bat', move: 'cutR', to: 0.35 }], ['thobe', { weapon: 'knife', move: 'stab', to: 0.3 }], ['thobe', { weapon: 'fists', move: 'run', to: 0.9 }], ['nan', { weapon: 'umbrella', move: 'duck', to: 0.4 }], ['nan', { weapon: 'fists', move: 'fall', to: 1.2 }]]) {
    const r = compare(await model(key), await act(key, o));
    worst[`${key} ${o.move}`] = `${r.n} corners, body ${r.body.toFixed(3)} mm, face ${r.face.toFixed(1)} mm, on average ${(r.faces / r.n).toFixed(2)}`;
    assert.ok(r.body < 0.3, `${key} ${o.move}: a corner is ${r.body.toFixed(2)} mm off`);
    assert.ok(r.face < 16, `${key} ${o.move}: a corner of the face is ${r.face.toFixed(2)} mm off`);
  }
  if (process.env.SAY) for (const k in worst) console.log('SAY', k, worst[k]);
  assert.deepEqual((await main()).errors(), [[], []]);
});

test('a broken bone bends in its middle, as in the page, and straightens when it is mended', { skip }, async () => {
  const hurt = (...list) => {
    const { feel } = newPerson(1);
    for (const [h, bend, side] of list) { feel.bend[h] = bend; feel.side.set(side, h * 3); }
    return feel;
  };
  // Forearm and thigh, then the other arm above the elbow and the shin.
  for (const [key, ...list] of [['hood', [1, 0.6, [1, 0, 0.3]], [6, 0.35, [0, 0, 1]]], ['nan', [2, 0.5, [0, 0.4, 1]], [5, 0.4, [1, 0, 0]]]]) {
    const o = { weapon: 'fists', move: 'stand', to: 0.3 };
    const straight = await act(key, o);
    const bent = await act(key, o, { who: { feel: hurt(...list) } });
    const r = compare(await model(key), bent);
    assert.ok(r.body < 0.3, `${key}: a corner is ${r.body.toFixed(2)} mm off`);
    let most = 0;
    for (const side in bent.drawn) for (let i = 0; i < bent.drawn[side].length / 8; i++) most = Math.max(most, away(corner(bent.drawn[side], i), corner(straight.drawn[side], i)));
    assert.ok(most > 30, `${key}: nothing is bent more than ${most.toFixed(0)} mm`);
    assert.deepEqual(bent.at.errors(), [[], []]);
  }
});

test('somebody made of plain parts holds a broken limb from joint to joint', { skip }, async () => {
  const { feel } = newPerson(1);
  for (const [h, bend, side] of [[1, 0.6, [1, 0, 0.3]], [2, 0.5, [0, 0.4, 1]], [5, 0.4, [1, 0, 0]], [6, 0.35, [0, 0, 1]]]) { feel.bend[h] = bend; feel.side.set(side, h * 3); }
  const { at } = await act('hood', { weapon: 'fists', move: 'stand', to: 0.3 }, { who: { feel } });
  const pairs = [['RightLowerArm', 'RightHand'], ['LeftUpperArm', 'LeftLowerArm'], ['RightLowerLeg', 'RightFoot'], ['LeftUpperLeg', 'LeftLowerLeg']];
  const [bent, straight] = ['MOCK.last', '(function() local f = table.clone(MOCK.last); f.feel = nil; return f end)()'].map((f) => at.get(`
    local f, t = ${f}, {}
    local one = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Place.people).new(f, WORLD.workspace, "real")
    for _ = 1, 30 do one:update(f, { dt = 1 / 60 }) end
    for _, name in { ${pairs.flat().map((n) => `"${n}"`).join(', ')} } do
      local c = one.bones[name].at
      t[name] = { p = { c.X, c.Y, c.Z }, y = { c.YVector.X, c.YVector.Y, c.YVector.Z } }
    end
    Parts.flush()
    one:destroy()
    return t`));
  const rest = (n) => SKELETON.find((b) => b.name === n).rest;
  const gap = (one, bone, next) => 1000 * STUD * Math.hypot(...one[bone].p.map((x, i) => x - (one[bone].y[i] * Math.hypot(...rest(bone).map((v, k) => v - rest(next)[k]))) / STUD - one[next].p[i]));
  const gaps = pairs.map(([bone, next]) => [bone, gap(bent, bone, next), gap(straight, bone, next)]);
  if (process.env.SAY) console.log('SAY', gaps.map(([bone, a, b]) => `${bone} ${a.toFixed(1)} mm, whole ${b.toFixed(1)}`).join('; '));
  // A hand of a broken arm hangs a little on its own (figure.js), the cuff covers that.
  for (const [bone, a, b] of gaps) assert.ok(a < 13 && b < 1, `${bone}: ${a.toFixed(0)} mm from its end to the next bone, ${b.toFixed(0)} mm when it is whole`);
  assert.deepEqual(at.errors(), [[], []]);
});

test('blood lies flat on the clothes, and never on what is worn for faith', { skip }, async () => {
  for (const key of PEOPLE) {
    const o = await act(key, { weapon: 'fists', move: 'stand', to: 0.3 });
    const tris = Object.values(o.drawn).flatMap((d) => Array.from({ length: d.length / 24 }, (_, t) => [0, 1, 2].map((k) => corner(d, t * 3 + k))));
    const { about } = await model(key);
    let [worst, sum, n, none] = [0, 0, 0, 0];
    for (let part = 0; part <= 10; part++) for (let d = 0; d < 8; d++) for (const y of [0.3, 0.7]) {
      const [from, to] = about.clothes[part];
      const got = o.at.get(`
        local one, part = ${o.name}, ${part}
        local before = #one.stains
        local bone
        for i, b in one.body.look.index.bones do if b[1] == "${packer.MIDDLES[part]}" then bone = one.body.at[i] end end
        local a = ${((d + 0.2) / 8) * 2 * Math.PI}
        local p = bone * MOCK.Vector3.new(math.sin(a) * 0.05 / ${STUD}, ${(from + (to - from) * y) / STUD}, math.cos(a) * 0.05 / ${STUD})
        one:_clean()
        one:stain(part, { [0] = p.X * ${STUD}, p.Y * ${STUD}, p.Z * ${STUD} }, 10)
        local s = one.stains[1]
        if s == nil then return {} end
        local at = bone * s.at
        return { at.X, at.Y, at.Z }`);
      if (!Array.isArray(got) || !got.length) { none++; continue; }
      const off = Math.min(...tris.map((t) => apart(got, t))) * MM;
      // Her long coat swings over the thighs and hangs on none of them: there blood may be a little under it or before it.
      if (key === 'nan' && (part === 7 || part === 9)) { assert.ok(off < 50, `${off} mm from the coat`); continue; }
      [worst, sum, n] = [Math.max(worst, off), sum + off, n + 1];
      if (process.env.SAY && off > 12) console.log('SAY', key, packer.MIDDLES[part], d, y, off.toFixed(0), 'mm');
    }
    if (process.env.SAY) console.log('SAY', key, n, 'stains,', (sum / n).toFixed(1), 'mm from the clothes, the worst', worst.toFixed(1), 'mm;', none, 'places stay clean');
    assert.ok(worst < 30 && sum / n < 6, `${key}: blood ${worst.toFixed(0)} mm from the clothes, ${(sum / n).toFixed(1)} on average`);
    assert.equal(none > 0, key === 'thobe', `${key}: ${none} places stay clean`);
    assert.deepEqual(o.at.errors(), [[], []]);
  }
  // A turban, a scarf, a gown: clean all round. The face below is not.
  const clean = async (key, part) => (await model(key)).about.clothes[part].slice(2).map((v) => v === 0);
  for (const [key, part] of [['thobe', 7], ['thobe', 8], ['hijab', 0], ['adeer', 8]]) assert.ok((await clean(key, part)).filter(Boolean).length > 40, `${key}, part ${part}`);
  const turban = await clean('turban', 0);
  assert.ok(turban.slice(80).every(Boolean) && !turban.slice(0, 32).some(Boolean), 'the turban is clean and the face below it is not');
});

test('everybody blinks at their own time, as in the page, and with their lids shut they still have its face', { skip }, async () => {
  // Nobody can make a PersonView without a screen, so its line is read: if the page starts otherwise one day, this says so.
  const [, line] = readFileSync(here('../client/render/people.js'), 'utf8').match(/this\.state\.blink = (.+?);/);
  const start = new Function('f', `return ${line}`);
  for (const id of [1, 2, 3, 34]) {
    const o = await act('hood', { weapon: 'fists', move: 'stand', to: 0.01 }, { who: { id } });
    // The first frame counts as a whole second, so that everything has settled.
    const got = o.at.get(`return ${o.name}.state.blink`);
    assert.ok(Math.abs(got - (start({ id }) - 1)) < 1e-9, `${id} blinks in ${got} seconds, in the page in ${start({ id }) - 1}`);
  }
  const o = await act('hood', { weapon: 'fists', move: 'stand', to: 1 }, { who: { id: 34 } });
  assert.ok(o.state.face[2] > 0.5, 'nobody blinks here, so nothing is checked: choose another id');
  const r = compare(await model('hood'), o);
  if (process.env.SAY) console.log('SAY blink', o.state.face[2].toFixed(2), 'body', r.body.toFixed(3), 'face', r.face.toFixed(1), 'on average', (r.faces / r.n).toFixed(2));
  assert.ok(r.body < 0.3 && r.face < 16, `body ${r.body} mm, face ${r.face} mm`);
});

test('the smaller sizes are the page\'s too, and only one size is there to be seen', { skip }, async () => {
  for (const size of [1, 2]) {
    const o = await act('hood', { weapon: 'bat', move: 'stand', to: 0.4 }, { size });
    const r = compare(await model('hood'), o, size);
    // From afar the fingers are carried by the hand, so they may be somewhere else.
    assert.ok(size === 1 ? r.body < 0.3 : r.n > 2000, `size ${size}: ${r.body} mm`);
    const far = o.at.get(`local list = {} for _, s in ${o.name}.body.sizes do local p = s.model.PrimaryPart.Position table.insert(list, (p - ${o.name}.body.shown.model.PrimaryPart.Position).Magnitude) end return list`);
    assert.equal(far.filter((d) => d < 1).length, 1);
    assert.ok(far.every((d) => d < 1 || d > 3000), far.join());
  }
});

test('nobody sees a cut before it is made', { skip }, async () => {
  for (const [key, o] of [['hood', { move: 'stand', to: 0.3 }], ['hood', { move: 'kick', to: 0.9 }], ['nan', { move: 'fall', to: 1.2 }], ['thobe', { move: 'run', to: 0.9 }], ['nan', { move: 'duck', to: 0.4 }]]) {
    // Folded up, all corners of a cut lie on one line: however somebody bends, there is no surface left that could show.
    const left = area((await act(key, { weapon: 'fists', ...o })).drawn.cut);
    assert.ok(left < 0.05, `${key} ${o.move}: ${left.toFixed(3)} square centimetres of closed cuts`);
  }
});

test('a limb that is off comes away cleanly', { skip }, async () => {
  for (const [key, names] of [['hood', ['FORE_R']], ['thobe', ['ARM_L', 'FORE_L']], ['nan', ['SHIN_R']], ['hood', ['HEAD']], ['thobe', ['THIGH_R', 'SHIN_R']]]) {
    const made = CUTS.filter((c) => names.some((n) => PART[n] === c.part));
    assert.ok(made.length, names.join());
    const m = await model(key);
    const o = { weapon: 'fists', move: 'stand', to: 0.4 };
    const whole = await act(key, o);
    const shut = area(whole.drawn.cut);
    const off = names.reduce((b, n) => b | (1 << PART[n]), 0);
    const cut = await act(key, o, { off, who: { alive: !names.includes('HEAD') } });
    const open2 = area(cut.drawn.cut) - shut;
    assert.ok(open2 > 20 && open2 < 5000, `${key} ${names}: the open cut has ${open2.toFixed(1)} square centimetres`);
    // Corners that follow bones on both sides of the cut have to choose; all others stay the page's.
    const own = (v) => m.p.segment[v];
    const crosses = (v) => made.some((c) => [0, 1, 2, 3].some((k) => m.p.weights[v * 4 + k] && under(c.root, m.p.joints[v * 4 + k]) !== under(c.root, own(v))));
    const r = compare(m, cut, 0, crosses);
    assert.ok(r.body < 0.3, `${key} ${names}: ${r.body} mm`);
    assert.ok(r.face < 16, `${key} ${names}: a corner of the face is ${r.face.toFixed(1)} mm off`);
    assert.ok(r.left > 0);
    if (process.env.SAY) console.log('SAY face', r.face.toFixed(1), Array.from(cut.state.face, (v) => +v.toFixed(2)).join(' '), 'place', cut.at.get(`local w = {} for i, x in ${cut.name}.body.moods do w[i] = math.round(x * 100) / 100 end return w`).join(' '));
    // The cut closes the limb: its corners lie where the page has them, and where bones of the other side pulled at them, close by.
    let gap = 0;
    m.proof.cutLists.flat().forEach((c, i) => {
      const v = parseInt(m.proof.cuts[c], 10);
      if (made.some((x) => CUTS.indexOf(x) === m.p.lids[m.proof.lids[Math.floor(i / 3)]].cut) && !crosses(v)) gap = Math.max(gap, away(corner(cut.drawn.cut, i), cornerOf(m.p, v, cut.out)));
    });
    if (process.env.SAY) console.log('SAY', key, names.join('+'), `cut ${open2.toFixed(0)} cm2, ${r.left} corners had to choose, cuts at most ${gap.toFixed(1)} mm beside the page's`);
    assert.ok(gap < 12, `${key} ${names}: the cut is ${gap.toFixed(1)} mm beside the limb`);
    // And nothing is stretched between the limb and the body.
    for (const side of ['skin', 'cloth']) for (let i = 0; i < cut.drawn[side].length / 8; i++) {
      const j = i % 3 === 2 ? i - 2 : i + 1;
      const [now, before] = [cut, whole].map(({ drawn }) => away(corner(drawn[side], i), corner(drawn[side], j)));
      assert.ok(now < before * 1.7 + 45, `${key} ${names}: an edge of ${side} grows from ${before.toFixed(0)} to ${now.toFixed(0)} mm`);
    }
  }
});

test('weapons are the page\'s, corner by corner, and lie where the rules say', { skip }, async () => {
  const at = await main();
  for (const arm of await readArms(['bat', 'knife', 'umbrella'])) {
    const id = WEAPON_LIST.findIndex((w) => w.key === arm.key);
    at.run(`L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list; W = Armoury.new(${id}, WORLD.workspace); Armoury.put(W, L(1, 2, 3), L(0, ${Math.SQRT1_2}, 0, ${Math.SQRT1_2}), { guard = 1, ammo = 0, fuel = 1, running = false }, nil, 1); Parts.flush()`);
    // Everything that moves has a mesh of its own; held up, an umbrella is open and its furled cloth is out of the way.
    const all = meshes(at, 'W.model');
    const lists = arm.joints.map((_, b) => Array.from(arm.index).filter((v) => arm.corners[v].bone === b)).filter((_, b) => arm.key !== 'umbrella' || b !== 1);
    assert.equal(all.length, lists.length, arm.key);
    all.forEach((m, b) => {
    assert.equal(m.data.length / 8, lists[b].length);
    let [most, wrong] = [0, 0];
    lists[b].forEach((v, i) => {
      const { pos: [x, y, z], nor, color } = arm.corners[v];
      most = Math.max(most, away(corner(m.data, i), [1 + z, 2 + y, 3 - x].map((c) => c / STUD)));
      const n = [m.data[i * 8 + 3], m.data[i * 8 + 4], m.data[i * 8 + 5]];
      assert.ok(n[0] * nor[2] + n[1] * nor[1] - n[2] * nor[0] > 0.99);
      // As a graphics card looks a colour up: between four pixels.
      const [u, w] = [m.data[i * 8 + 6] * m.color.w - 0.5, m.data[i * 8 + 7] * m.color.h - 0.5].map((x) => Math.round(x * 100) / 100);
      const look = (k) => [0, 1].reduce((t, dy) => t + [0, 1].reduce((r, dx) => r + m.color.data[((Math.floor(w) + dy) * m.color.w + Math.floor(u) + dx) * 4 + k] * (dx ? u % 1 : 1 - (u % 1)), 0) * (dy ? w % 1 : 1 - (w % 1)), 0);
      const want = color.map((c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055));
      if (want.some((c, k) => Math.abs(c - look(k)) > 8)) wrong++;
    });
    assert.ok(most < 0.1, `${arm.key} ${b}: ${most} mm`);
    assert.equal(wrong, 0, `${arm.key}: corners with another colour`);
    });
  }
  // What one holds outside a fight goes with the hand.
  const { name } = await act('hood', { weapon: 'fists', move: 'stand', to: 0.2 });
  const [d] = at.get(`local g = Armoury.new(${WEAPON_LIST.findIndex((w) => w.key === 'knife')}, WORLD.workspace)
    ${name}.body:hold(g, "Right", MOCK.CFrame.new(0, -0.3, 0))
    local out = {}
    for i = 1, 3 do ${name}:update(MOCK.last, { dt = 1 / 60, time = 0 }) Parts.flush() end
    for i, b in require and {} or {} do end
    return { (g.pieces[1].part.Position - ${name}.body.shown.model.PrimaryPart.Position).Magnitude }`);
  assert.ok(d * STUD < 1, `the knife is ${d * STUD} m from the pelvis`);
});

test('whatever Roblox refuses, the game goes on with plain parts', { skip }, async () => {
  for (const refuse of [['CreateDataModelContentAsync'], ['CreateEditableImage'], ['CreateEditableMesh']]) {
    const at = await open({ people: ['hood'], weapons: ['knife'], levels: [2], px: 64, refuse });
    const [person, weapon] = at.get('return { Body.ready("hood") == true, Armoury.ready() == true }');
    assert.deepEqual([person, weapon], [false, false], refuse[0]);
    const [errors, warnings] = at.errors();
    assert.deepEqual(errors, [], refuse[0]);
    assert.ok(warnings.length, 'it says so');
  }
});

test('the stand-in is as strict as the reference', { skip }, async () => {
  const at = await main();
  const fails = (code, words) => assert.throws(() => at.run(`local A = WORLD.game:GetService("AssetService") local E, V = MOCK.Enum, MOCK.Vector3 local m = A:CreateEditableMesh()
    local ids = m:BatchAdd(E.MeshAttribute.Vertex, { V.new(0, 0, 0), V.new(1, 0, 0), V.new(0, 1, 0) })\n${code}`), words);
  fails('m:AddVertices({})', /AddVertices/);
  fails('m:BatchAdd(E.MeshAttribute.Face, { { ids[1], ids[2] } })', /./);
  fails('m:BatchAdd(E.MeshAttribute.Face, { { 1, 2, 3 } })', /./);
  fails('local f = {} for i = 1, 20001 do f[i] = { ids[1], ids[2], ids[3] } end m:BatchAdd(E.MeshAttribute.Face, f)', /20,?000/);
  fails('local b = {} for i = 1, 5 do b[i] = m:AddBone({ Name = "B" .. i, CFrame = MOCK.CFrame.new() }) end m:SetVertexBones(ids[1], b)', /4|four/);
  fails('local b = m:AddBone({ Name = "B", CFrame = MOCK.CFrame.new() }) m:SetVertexBoneWeights(ids[1], { 1 })', /./);
  fails('A:CreateEditableImage({ Size = V.new(8, 8, 0) })', /Vector2/);
});

test('publishing goes on where it stopped, and afterwards the place needs only numbers', { skip }, async () => {
  const source = readFileSync(here('../tools/roblox/place/publish.luau'), 'utf8');
  const what = { people: ['hood'], weapons: ['knife'], levels: [0, 2], px: 64 };
  const go = async (assets, trouble) => {
    const at = await open({ ...what, assets, studio: true, player: false, script: source, first: 100000000000000 + 1000 * Object.keys(assets).length });
    at.run(`local n = 0 MOCK.refuse.CreatePlatformContentAsync = function(name) n += 1 ${trouble} end`);
    at.run('for i = 1, 400 do MOCK.pass(0.5) end');
    const [errors] = at.errors();
    assert.deepEqual(errors, []);
    return { at, names: at.get('return MOCK.published'), log: at.get('return MOCK.printed').join('\n') };
  };
  // Too fast, once lost on the way, and then nobody may upload any more.
  const one = await go({}, 'if n == 2 then return { Code = "RateLimited", RetryAfter = 5 } elseif n == 3 then return { Code = "UploadFailed", Retryable = true } elseif n > 5 then return { Code = "NotAllowed", Reason = "Quota" } end');
  assert.equal(one.names.length, 3);
  const half = numbers(one.log);
  assert.equal(half.count, 3);
  const two = await go(half.all, '');
  const { all } = numbers(two.log, half.all);
  assert.equal(new Set([...one.names, ...two.names]).size, one.names.length + two.names.length, 'nothing twice');
  // Two sizes of skin and clothes and two pictures; one mesh and three pictures. No cut among them.
  assert.equal(one.names.length + two.names.length, 4 + 2 + 1 + 3);
  assert.ok(![...one.names, ...two.names].some((n) => /cut|flesh|blood/i.test(n)));
  assert.deepEqual(JSON.parse(/NUMBERS (.*)/.exec(two.log)[1]).hood.from, all.hood.from);
  const done = await pack({ ...what, assets: all });
  // hood_paint: where every dot of the picture lies on the body, for the wounds that are painted into it.
  assert.deepEqual(done.scripts.map(([name]) => name).sort(), ['arms_about', 'hood_about', 'hood_cuts1', 'hood_paint1', 'index']);
  assert.deepEqual(done.looks.map((l) => l.name).sort(), ['arms', 'hood']);
  // And a player who gets it that way sees the same person.
  const at = prepare(await open({
    ...what, assets: all, old: await pack({ ...what, assets: {} }), script: `task.wait()
      local Pack = require(game:GetService("ReplicatedStorage").Place.pack)
      local old, now = Pack.open(game:GetService("ServerStorage").Old), Pack.here()
      for _, name in { "hood", "arms" } do
        local was, is = Pack.about(old, name), Pack.about(now, name)
        local rest = was.joints and Pack.joints(old.index, was)
        local have = Pack.pieces(is)
        for piece, w in Pack.pieces(was) do
          if piece ~= "cut" then MOCK.asset(have[piece].id, Pack.mesh(was, Pack.read(old, was.body), w, was.joints, rest)) end
        end
        for _, map in { "color", "rough", "metal" } do
          if was[map] then MOCK.asset(LOOKS[name][map], Pack.picture(was[map].px, Pack.read(old, was[map]))) end
        end
        local look = game:GetService("ReplicatedStorage").Looks[name]
        if name == "hood" then look.AlphaMode = Enum.AlphaMode.TintMask end
        MOCK.stand(look, { ColorMap = LOOKS[name].color, RoughnessMap = LOOKS[name].rough, MetalnessMap = LOOKS[name].metal })
      end
      Pack.serve()`.replaceAll('LOOKS', `({ ${done.looks.map((l) => `${l.name} = { color = ${l.color}, rough = ${l.rough}${l.metal ? `, metal = ${l.metal}` : ''} }`).join(', ')} })`),
  }));
  assert.deepEqual(at.errors(), [[], []]);
  const frames = film({ weapon: 'fists', move: 'stand', to: 0.3, who: { hat: 1, color: 2, skin: 3, id: 1, name: '', team: -1 } });
  play(at, 'P', frames, {});
  const drawn = Object.fromEntries(meshes(at, 'P.body.shown.model').map((m) => [m.name, m.data]));
  const r = compare({ ...(await model('hood')), ...packPerson((await model('hood')).p, { levels: [0, 2], px: 64 }) }, { drawn, ...posed(frames) });
  assert.ok(r.body < 0.3 && r.n > 10000, `${r.body} mm`);
});
