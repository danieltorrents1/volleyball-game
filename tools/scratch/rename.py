"""Gives the data in the code the names people see on screen. Usage: rename.py <game folder>. Safe to run twice."""
import os, re, sys
R = os.path.abspath(sys.argv[1])
count = {}

def files(*tops):
    for top in tops:
        p = os.path.join(R, top)
        if os.path.isfile(p):
            yield p
            continue
        for d, dirs, names in os.walk(p):
            dirs[:] = [x for x in dirs if x not in ('node_modules', 'vendor', '.git')]
            for n in names:
                if n.endswith(('.js', '.mjs', '.html', '.css', '.md', '.luau', '.lua')):
                    yield os.path.join(d, n)

def rel(p): return os.path.relpath(p, R)

def sub(p, pairs):
    s = old = open(p, encoding='utf8').read()
    for a, b in pairs:
        s, n = re.subn(a, b, s)
        if n: count[b] = count.get(b, 0) + n
    if s != old: open(p, 'w', encoding='utf8').write(s)

W = lambda w: r'(?<![A-Za-z0-9_$])' + w + r'(?![A-Za-z0-9_$])'
everything = list(files('shared', 'client', 'test', 'tools', 'server', 'docs/ROBLOX.md'))

# ------------------------------------------------------------------ stamina
SMOKE = {'client/render/weapons.js', 'client/render/fx/atlas.js', 'client/render/fx/looks.js', 'client/render/tailor.js', 'client/render/arenas/skyline.js',
         'client/render/fx/bangs.js', 'client/render/fx/moves.js', 'client/render/fx/toolbox.js', 'client/render/arenas/estate-far.js', 'client/audio/sounds.js', 'client/render/fx.js',
         'client/render/outfits.js', 'client/render/fighter-looks.js'}
for p in everything:
    if rel(p) in SMOKE or '/arenas/' in p: continue
    sub(p, [(r'puff \(stamina, out of 100\)', 'stamina (out of 100)'), (W('leapPuff'), 'leapStamina'), (W('puffWait'), 'staminaWait'), (W('PUFF'), 'STAMINA'), (W('puff'), 'stamina')])

# ------------------------------------------------------------------ Hype
sub(os.path.join(R, 'shared/bots.js'), [(r'nerve   how readily they think of the Bottle', 'hype    how readily they use their Hype'), (W('nerve') + r'(?=: [\d.]+)', 'hype'), (r'level\.nerve\b', 'level.hype'), (r'The Bottle: for when', 'Hype: for when')])
sub(os.path.join(R, 'shared/protocol.js'), [(r'ALSO\.NERVE', 'ALSO.HYPED'), (r'NERVE: 16', 'HYPED: 16'), (r'const nerve = r\.u8\(\)', 'const hype = r.u8()'), (r'if \(nerve > 100\) f\.nerve = \(nerve - 100\) / 100;', 'if (hype > 100) f.hyped = (hype - 100) / 100;'), (r'else f\.bottle = nerve / 2;', 'else f.hype = hype / 2;')])
sub(os.path.join(R, 'client/ui/hud.js'), [(r'set\(full = 0, nerve = 0\)', 'set(full = 0, hyped = 0)'), (r'const n = nerve > 0 \? Math\.ceil\(nerve \*', 'const n = hyped > 0 ? Math.ceil(hyped *'), (r'BOTTLE\.max \|\| nerve > 0', 'BOTTLE.max || hyped > 0')])
sub(os.path.join(R, 'client/ui/sheets.js'), [(W('nerve') + r"(?=: ')", 'hype'), (r'\$\{b\.nerve\}', '${b.hype}')])
sub(os.path.join(R, 'client/ui/glyphs.js'), [(r'\bnerve(Touch|Keys|Pad)\b', r'hype\1'), (r'\|nerve\)', '|hype)')])
sub(os.path.join(R, 'shared/injury.js'), [(r'/\*\* Bottle, as Londoners call nerve: earned only by skill, spent on not falling apart\. \*/', '/** Hype: earned only by skill, spent on not falling apart. */'), (r'seconds of a stiff upper lip: no injury counts and nothing bleeds', 'seconds of being hyped: no injury counts and nothing bleeds')])
sub(os.path.join(R, 'shared/fighter.js'), [(r'this\.bottle = 0; // nerve, earned by skill', 'this.hype = 0; // earned by skill'), (r'seconds left of a stiff upper lip', 'seconds left of being hyped'), (r'a missing limb or a stiff upper lip has', 'a missing limb or being hyped has'), (r'A stiff upper lip: up at once', 'Hyped: up at once'), (r'earn\(bottle\)', 'earn(hype)'), (r'this\.bottle \+ bottle\)', 'this.hype + hype)')])
sub(os.path.join(R, 'shared/constants.js'), [(r'NERVE: 32, // spend a full bottle', 'HYPE: 32, // spend a full meter of it')])
for p in everything:
    if rel(p) == 'client/render/arenas/shop-props.js': continue
    sub(p, [(r'BTN\.NERVE', 'BTN.HYPE'), (r'ALSO\.NERVE', 'ALSO.HYPED'), (W('BOTTLE'), 'HYPE'), (W('Bottle'), 'Hype'), (W('bottle'), 'hype'), (W('nerve'), 'hyped')])

# ------------------------------------------------------------------ doners
pads = os.path.join(R, 'client/render/pads.js')
sub(pads, [
    (r'The three kinds of pad\. `tea` is the old name of the doner: the view and the maps still call it that\.', 'The three kinds of pad.'),
    (r'tea: dinnerStand, cup: doner', 'stand: dinnerStand, doner'), (r"'tea', 'cup'", "'stand', 'doner'"), (r"isTea \? 'tea'", "isDoner ? 'stand'"), (r"'cup'", "'doner'"), (W('isTea'), 'isDoner'),
    (r'const \{ pads, tea \} = view', 'const { pads, doners } = view'), (r'(?<=[ (])tea\.length', 'doners.length'), (r'(?<= )tea\[', 'doners['), (r'view\.tea\[s\.tea\]', 'view.doners[s.doner]'),
])
for p in everything:
    if '/arenas/' in p: continue
    sub(p, [
        (r'(?<=[a-z]\.)tea(?=(\.map|\.forEach|\.length|\[| = |\)))', 'doners'), (r'(?<![A-Za-z.])tea(?=: \[\])', 'doners'), (r'(?<![A-Za-z.])tea(?=: \[\{)', 'doners'), (r'(?<![A-Za-z.])tea(?=: m\.)', 'doners'),
        (r'(?<=  )tea(?=: \[\n)', 'doners' if '/shared/' in p else 'doner'), (W('teas'), 'doners'), (r'a cup of tea when', 'a doner when'), (r'for tea to put back', 'for a doner to put back'), (r'tea is remarkable stuff', 'a doner is remarkable stuff'),
        (r'Pads and tea run', 'Pads and doners run'), (r"test\('tea heals", "test('a doner heals"), (r"test\('tea puts", "test('a doner puts"), (r'A tea tray covers', 'A speed sign covers'), (r'\(`tea`\) ', ''), (r"pad\.tea'", "pad.doner'"), (W('tea'), 'doner'),
    ])
for p in files('shared/sim.js', 'shared/protocol.js', 'client/net/timeline.js', 'client/net/protocol.js'):
    if os.path.exists(p): sub(p, [(W('cup'), 'stand')])

# ------------------------------------------------------------------ the kebab shop
for p in everything:
    if rel(p) in ('test/peer.test.js',): continue
    sub(p, [(r'a duel in the pub', 'a duel in the kebab shop'), (r"import \{ build as pub \} from", 'import { build as shop } from'), (r'(?<=[ \'"`.(=|])pub(?=[ \'"`:,)|.\];&])', 'shop')])

# ------------------------------------------------------------------ the feds
for p in everything:
    if '/arenas/' in p or rel(p) in ('client/render/kit.js', 'client/render/stage.js', 'client/render/portrait.js', 'tools/weapons.html', 'tools/fighters.html', 'tools/bench.html'):
        sub(p, [(W('fogStart'), 'fedsStart')])
        continue
    sub(p, [
        (W('fogStart'), 'fedsStart'), (W('fogDepth'), 'pastTape'), (W('fogEach'), 'fedsEach'), (W('fogIn'), 'fedsIn'), (W('fogged'), 'raided'), (r'FLAG\.FOG', 'FLAG.WANTED'), (r'(?<=[ {])FOG(?=: \d)', 'WANTED'), (W('FOG'), 'FEDS'),
        (r'\bf\.fog\b', 'f.wanted'), (r'\bv\.fog\b', 'v.wanted'), (r'air: false, fog: false', 'air: false, wanted: false'), (r"this\.kill\(f, 'fog'", "this.kill(f, 'nicked'"), (r"e\.how === 'fog' \|\| e\.how === 'nicked'", "e.how === 'nicked'"),
        (r"'fall', 'fog', 'bled'", "'fall', 'nicked', 'bled'"), (r'OWN = \{ fog: handcuffs \}', 'OWN = { nicked: handcuffs }'), (r"\['sword', 'fog', 'rocket'", "['sword', 'nicked', 'rocket'"), (r'\|sign\|fog/', '|sign|nicked/'), (r'sign, fog \(the feds\)', 'sign, nicked (the feds)'),
        (r'\bthis\.fog\b', 'this.feds'), (r'new Fog\(', 'new Feds('), (r'class Fog\b', 'class Feds'), (r"\{ Fog \} from './fx/fog\.js'", "{ Feds } from './fx/feds.js'"), (r"'fx-fog'", "'fx-feds'"),
        (r'hazards and fog\.', 'hazards and the feds.'), (r'A fall or the fog belongs', 'A fall or the feds belong'), (r'Bleeding, fog, falling', 'Bleeding, the feds, falling'), (r'the fog waits this much', 'the feds wait this much'), (r'clear of fog', 'clear of the feds'),
        (r'while there is no fog', 'while there are none'), (r'when the fog comes', 'when the feds come'), (r'no deliveries, no fog', 'no deliveries, no feds'), (r'low bridges and fog', 'low bridges and the feds'),
        (r"(?<=k: )'fog'", "'feds'"), (r"(?<=k === )'fog'", "'feds'"), (r'^  fog(?=\(s\))', '  feds'), (r'\n  fog(?=\(s\))', '\n  feds'), (r'\n  fog(?=: \[)', '\n  nicked'), (r'\n  fog(?=: \{ f:)', '\n  feds'),
    ])
old, new = os.path.join(R, 'client/render/fx/fog.js'), os.path.join(R, 'client/render/fx/feds.js')
if os.path.exists(old): os.rename(old, new)

# ------------------------------------------------------------------ odds and ends of the old London
sub(os.path.join(R, 'client/render/arenas/bus-city.js'), [(W('cuppa'), 'doner')])
sub(os.path.join(R, 'client/render/arenas/bus-paint.js'), [(W('cuppa'), 'doner')])
sub(os.path.join(R, 'client/render/arenas/tube-posters.js'), [(r'  tea: \[1, 1\.5, trainers, 150\], // \(the key names the place on the wall\)', '  trainers: [1, 1.5, trainers, 150],')])
sub(os.path.join(R, 'client/render/arenas/tube.js'), [(r"\['tea', 1\.4", "['trainers', 1.4")])
sub(os.path.join(R, 'test/ws.test.js'), [('Fancy a £5 pint\\? 🍺', 'Fancy a £5 doner? 🥙'), (r"'cuppa\?'", "'safe?'")])

for k in sorted(count): print(f'{count[k]:5} {k}')
