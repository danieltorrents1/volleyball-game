// The announcer: the phone's own speech engine with the most British voice it has.
//
// Speech cannot be routed through Web Audio, so its volume is set on each line, and the music is asked to
// step back while it talks. Every phone has different voices and most of them turn up late, so the choice
// is made anew whenever the list changes. The game is often played without the internet, so a voice that
// needs a server is only used where there is no other British one, and dropped as soon as it fails to start.

// Voices known to be good, best first. The names are those on Apple, Windows, Edge, Chrome and Android.
const FAVOURITES = [
  'daniel (enhanced)', 'daniel (premium)', 'daniel', 'arthur', 'oliver', 'jamie', 'malcolm',
  'ryan', 'george', 'thomas', 'google uk english male', 'kate', 'serena', 'stephanie', 'martha', 'sonia', 'hazel', 'susan', 'libby',
  'google uk english female', 'english united kingdom',
];
// Apple's joke voices also claim to be British.
const JOKERS = /eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|\borgan\b|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph/i;

const RATE = 1.12;
const PITCH = 0.82;
const RESTART_MS = 70; // some browsers swallow a line that follows straight after `cancel`
const PATIENCE_MS = 1300; // for a voice on a server to begin

const languageOf = (v) => (v.lang || '').replace('_', '-').toLowerCase();

const isRemote = (v) => v.localService === false;

/** How well a voice suits the job. Zero or less = rather say it with the browser's default. */
function rank(v) {
  const lang = languageOf(v);
  if (!lang.startsWith('en') || JOKERS.test(v.name)) return 0;
  const name = v.name.toLowerCase();
  const favourite = FAVOURITES.findIndex((f) => name.includes(f));
  let score = lang.startsWith('en-gb') ? 100 : /^en-(ie|au|nz|za|in)/.test(lang) ? 40 : 20;
  if (favourite >= 0) score += 30 - favourite;
  if (/enhanced|premium|natural/.test(name)) score += 12;
  if (/compact/.test(name)) score -= 6;
  if (isRemote(v)) score -= navigator.onLine === false ? score : 60;
  return score;
}

export class Announcer {
  /** `onspeech(speaking)` is told when a line starts and when silence returns. */
  constructor(onspeech) {
    this.synth = globalThis.speechSynthesis && globalThis.SpeechSynthesisUtterance ? globalThis.speechSynthesis : null;
    this.onspeech = onspeech;
    this.voice = null;
    this.known = -1; // how many voices the choice was made from
    this.barred = new Set(); // voices that failed, for example for want of a network
    this.line = null; // kept, because Chrome forgets an utterance nobody refers to and never ends it
    this.timer = 0;
    this.primed = false;
  }

  /** iPhones only talk after a first word from inside a tap. That word is silent. */
  prime() {
    if (!this.synth || this.primed) return;
    this.primed = true;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    this.synth.speak(u);
  }

  #choose() {
    const voices = this.synth.getVoices() || [];
    if (voices.length === this.known) return;
    this.known = voices.length;
    this.voice = null;
    let best = 0;
    for (const v of voices) {
      const score = this.barred.has(v.name) ? 0 : rank(v);
      if (score > best) {
        best = score;
        this.voice = v;
      }
    }
  }

  /** Says a line at once. Whatever was being said is dropped: the newest news is the news. */
  say(text, volume) {
    if (!this.synth || !text || volume <= 0) return;
    const busy = this.line || this.synth.speaking || this.synth.pending;
    this.hush();
    this.#choose();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    if (this.voice) u.voice = this.voice;
    u.rate = RATE;
    u.pitch = PITCH;
    u.volume = Math.min(1, volume);
    u.onend = () => this.#done(u);
    u.onerror = (e) => this.#failed(u, e, text, volume);
    this.line = u;
    if (busy) this.timer = setTimeout(() => this.#speak(u), RESTART_MS);
    else this.#speak(u);
  }

  #speak(u) {
    this.synth.resume(); // Chrome on Android can be left paused by a trip to another app
    this.synth.speak(u);
    this.onspeech(true);
    clearTimeout(this.timer);
    // Some engines never report the end of a line.
    const finish = () => {
      this.timer = setTimeout(() => this.#done(u), 1500 + u.text.length * 110);
    };
    if (u.voice && isRemote(u.voice)) {
      this.timer = setTimeout(() => u.onerror({ error: 'network' }), PATIENCE_MS);
      u.onstart = () => {
        clearTimeout(this.timer);
        finish();
      };
    } else finish();
  }

  #done(u) {
    if (this.line !== u) return;
    clearTimeout(this.timer);
    this.line = null;
    this.onspeech(false);
  }

  /** A voice that cannot do its job is not asked again; the next best one says the line instead. */
  #failed(u, e, text, volume) {
    if (this.line !== u) return;
    this.#done(u);
    const spoilt = e.error !== 'interrupted' && e.error !== 'canceled' && e.error !== 'not-allowed';
    if (!spoilt || !u.voice || this.barred.has(u.voice.name)) return;
    this.barred.add(u.voice.name);
    this.known = -1;
    this.synth.cancel();
    this.say(text, volume);
  }

  hush() {
    if (!this.synth) return;
    clearTimeout(this.timer);
    if (this.line) {
      this.line = null;
      this.onspeech(false);
    }
    this.synth.cancel();
  }
}
