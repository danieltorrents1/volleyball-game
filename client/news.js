// What the game says about what has just happened: feed, banners, words at the wound, the hospital chart, the announcer and a buzz in the hand.
// shared/news.js works all of it out; here it is shown, spoken and felt.
import { News as Commentary } from '../shared/news.js';

export class News {
  /** ui, sound: the real ones. options: live options of the player. call(text, place, tone): words in the arena. */
  constructor({ ui, sound, options, call }) {
    Object.assign(this, { ui, sound, options, call });
    this.news = new Commentary();
  }

  /** Back where one picks a fight. */
  reset() {
    this.news.reset();
  }

  /** Another round. */
  begin() {
    this.news.begin();
  }

  /** One event. timeline knows who is who. */
  event(e, timeline, room) {
    this.#tell(this.news.event(e, timeline.view, this.#about(room, timeline.meId, (id) => timeline.who(id))));
  }

  /** Every frame: counting down, and what a change of phase means. */
  frame(view, room, meId) {
    this.#tell(this.news.frame(view, this.#about(room, meId, null)));
  }

  #about({ players, winner, settings }, meId, whose) {
    return { meId, whose, players, winner: winner ?? null, mode: settings.mode, target: settings.target, streets: this.ui.place === 'town', now: performance.now() / 1000 };
  }

  #tell(list) {
    const { ui, sound } = this;
    for (const n of list) {
      if (n.to === 'word') this.call(n.text, n.p, n.tone);
      else if (n.to === 'feed') ui.feed(n);
      else if (n.to === 'banner') ui.banner(n);
      else if (n.to === 'count') ui.countdown(n);
      else if (n.to === 'chart') ui.chart(n.rows);
      else if (n.to === 'voice') sound.say(n.text);
      else if (n.to === 'sound') sound.ui(n.name);
      else if (n.to === 'buzz' && this.options.vibrate) navigator.vibrate?.(n.ms);
    }
  }
}
