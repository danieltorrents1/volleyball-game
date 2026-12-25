# Makes a fresh scratch copy of the game and connects the drill in it, exactly as the report tells the lead to.
import os, shutil, subprocess
S = '/tmp/claude-0/s/151705309153/scratchpad/drill'
shutil.rmtree(S + '/repo', ignore_errors=True)
os.makedirs(S + '/repo')
subprocess.check_call('cd /home/user/volleyball-game && tar --exclude=.git --exclude=node_modules -cf - . | tar -xf - -C ' + S + '/repo', shell=True)
def edit(p, pairs):
    p = S + '/repo/' + p
    s = open(p).read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, s.count(a), a)
        s = s.replace(a, b)
    open(p, 'w').write(s)
edit('shared/room.js', [
    ("    this.match = null;\n    this.tickNo = 0;", "    this.match = null;\n    this.drill = null; // learning to fight, see drill.js\n    this.tickNo = 0;"),
    ("if (p.bot === null && !p.client) this.#remove(p);\n    this.match = null;\n", "if (p.bot === null && !p.client) this.#remove(p);\n    this.match = null;\n    this.drill = null;\n"),
    ("    match.step();\n    this.tickNo++;", "    match.step();\n    this.drill?.step();\n    this.tickNo++;"),
    ("    else if (msg.m === 'stop') {\n      this.match = null;\n", "    else if (msg.m === 'stop') {\n      this.match = null;\n      this.drill = null;\n"),
])
edit('client/main.js', [
    ("import { BOTTLE } from '../shared/injury.js';\n", "import { Drill, WORDS } from '../shared/drill.js';\nimport { BOTTLE } from '../shared/injury.js';\n"),
    ("      drill: () => this.#practise(this.ui.look, { level: 0, count: 1 }),\n", "      drill: () => this.#learn(),\n      lesson: () => !!this.room?.drill && !this.room.drill.over,\n      skip: () => this.room?.drill?.skip(),\n"),
    ("    this.controls = new Controls($('touch'), { place: (x, y) => this.#place(x, y), options });\n", "    this.controls = new Controls($('touch'), { place: (x, y) => this.#place(x, y), options });\n    if (!touch) this.controls.device = 'mouse'; // so that Barry does not talk of thumbs\n"),
    ("  #leave(home = true) {\n", """  // Learning to fight: alone with Barry.
  #learn() {
    this.room = new Room();
    this.#enter(localLine(this.room), this.ui.look, (s) => {
      s.say('settings', { mode: 'last', target: 3, map: 'pub', arms: 'blades', kit: 'none' });
      s.say('bot', { level: 0 });
      s.say('start');
      const { room } = this;
      room.players.find((p) => p.bot !== null).name = 'Barry';
      room.drill = new Drill(room.match, s.id);
      room.dirty = true;
      this.told = '';
    });
  }

  // What Barry says goes on the sign, in the words of whatever the player holds in their hands.
  #teach(drill) {
    const { device } = this.controls;
    const told = drill ? `${drill.changed} ${device}` : '';
    if (told === this.told) return;
    this.told = told;
    this.ui.lesson(drill && drill.say.text.replace(/\\{(\\w+)\\}/g, (_, k) => WORDS[device][k]), drill?.say);
  }

  #leave(home = true) {
"""),
    ("    if (playing) {\n      const near =", "    if (playing) {\n      this.#teach(this.room?.drill);\n      const near ="),
    ("mark, help: this.options.help, now, dt,", "mark, wanted: this.room?.drill?.button, help: this.options.help, now, dt,"),
])
edit('client/overlay.js', [
    ("const { controls, me, hands, wish } = o;", "const { controls, me, hands, wanted, wish } = o;"),
    ("const calls = name === 'bottle' ||", "const calls = name === wanted || name === 'bottle' ||"),
    ("const beat = name === 'bottle' ? 1", "const beat = name === 'bottle' || name === wanted ? 1"),
])
edit('client/ui/sheets.js', [
    ("        ui.isHost && ui.room && item('plain', 'End the match', () => { ui.closeSheet(); ui.actions.stop(); }),\n", "        ui.actions.lesson?.() ? item('plain', 'Skip this lesson', () => { ui.closeSheet(); ui.actions.skip(); })\n          : ui.isHost && ui.room && item('plain', 'End the match', () => { ui.closeSheet(); ui.actions.stop(); }),\n"),
])
edit('client/ui/hud.js', [("el('div.upper', null, this.lessonNode, this.bannerNode, this.count),", "el('div.upper', null, this.bannerNode, this.count),\n      this.lessonNode,")])
edit('client/style.css', [(".lesson { max-width: min(30rem, 88%); margin-bottom: 6px;", ".lesson { position: absolute; left: 0; right: 0; bottom: calc(var(--sb) + 8px); width: fit-content; max-width: min(30rem, 43%); margin: 0 auto;")])
print('wired')
