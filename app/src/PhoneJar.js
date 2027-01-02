/**
 * PhoneJar.js
 * The extension's jar, as two phone screens. Home is the jar alone. Writing
 * lifts a slip of paper out of it, and adding drops the slip back in.
 */

import { registerPlugin } from '@capacitor/core';
import { JarScreen, slipPlace } from '../../newtab/src/jar/JarScreen.js';
import { jarYear } from '../../newtab/src/jar/JarBook.js';
import { noteDay } from '../../newtab/src/jar/reminders.js';
import { Stage } from './Stage.js';

const Splash = registerPlugin('Splash');
const KEYBOARD_MS = 600;
const OFFERS = 3;
const INTRO_MS = 2300;
// How tall the jar is on Android's own opening screen (see scripts/icons.js)
const SPLASH_JAR = 150;
const MOUTH = { x: 120, y: 48 };
const SPRING = 'cubic-bezier(0.34, 1.5, 0.64, 1)';
const SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const make = (tag, id, text = '') => Object.assign(document.createElement(tag), { id, textContent: text });

export class PhoneJar extends JarScreen {
  constructor(book, { remind }) {
    super(book);
    this.stage = new Stage();
    this.moves = [];
    this.writing = false;
    this.writeView = this.screen.querySelector('.jar-write');
    this.home = this.screen.querySelector('.jar-side');
    this.controls = [this.writeView.querySelector('h2'), this.picker, this.submit];

    // What happened to the last slip is said on the home screen
    this.start = make('button', 'jar-start', 'Add to jar');
    this.start.type = 'button';
    this.start.addEventListener('click', () => this.write());
    this.offer = make('button', 'jar-offer', 'Remind me every evening');
    this.offer.type = 'button';
    this.offer.hidden = true;
    this.offer.addEventListener('click', async () => {
      this.offer.hidden = true;
      this.message.textContent = await remind()
        ? 'Done. We’ll ask at 8:30 pm, unless you’ve already written.'
        : 'Notifications are off for Memory Jar in your phone’s settings.';
    });
    this.offers = 0;
    // The message and the foot keep their room when empty, so the jar stays put
    const foot = make('div', 'jar-foot');
    foot.append(this.offer, this.screen.querySelector('.jar-backup-note'));
    this.home.prepend(this.status);
    this.home.append(this.start, foot);
    this.error = make('p', 'jar-error');
    this.error.setAttribute('role', 'alert');
    this.submit.before(this.error);

    this.art.addEventListener('click', () => this.shake());
    document.getElementById('write-close').addEventListener('click', () => this.back());
    this.fit();
    addEventListener('resize', () => this.fit());
    this.show(false);
  }

  // The tallest the screen has been, so the keyboard doesn't squash the jar
  fit() {
    if (innerWidth !== this.width) this.full = 0;
    this.width = innerWidth;
    this.full = Math.max(this.full || 0, innerHeight);
    document.documentElement.style.setProperty('--full', `${this.full}px`);
  }

  // Which of the two screens can be used. The other stays laid out, unseen.
  show(writing) {
    this.writing = writing;
    document.body.classList.toggle('writing', writing);
    this.writeView.inert = !writing;
    this.home.inert = writing;
  }

  // Runs an animation that can be cut short by the next tap
  move(element, frames, options) {
    const animation = element.animate(frames, { fill: 'backwards', ...options });
    this.moves.push(animation);
    document.body.classList.add('moving');
    this.busy = (this.busy || 0) + 1;
    // The clock as well: one on a slip that was redrawn meanwhile never ends
    const longest = wait(options.duration + (options.delay || 0) + 100);
    return Promise.race([animation.finished.catch(() => {}), longest]).then(() => {
      this.busy -= 1;
      if (!this.busy) document.body.classList.remove('moving');
    });
  }

  // A slip still in the air isn't counted yet
  render() {
    super.render();
    if (!this.flying) return;
    const count = this.book.count() - 1;
    this.countLine.textContent = count === 1 ? '1 slip in the jar' : `${count} slips in the jar`;
  }

  settle() {
    this.moves.forEach((animation) => animation.cancel());
    this.moves = [];
    this.stage.clear();
    this.turn = (this.turn || 0) + 1; // whatever was waiting its turn gives up
    this.land();
  }

  // A point in the jar's drawing, on the screen
  point({ x, y }) {
    const matrix = this.art.getScreenCTM();
    return { x: matrix.a * x + matrix.e, y: matrix.d * y + matrix.f };
  }

  // The move that puts an element over the jar's mouth, small as a folded slip
  overMouth(element, above = 0, times = 1, turn = -14) {
    const box = element.getBoundingClientRect();
    const mouth = this.point(MOUTH);
    const scale = (times * 36 * this.art.getScreenCTM().a) / box.width;
    return {
      transform: `translate(${mouth.x - box.left - box.width / 2}px, ${mouth.y - above - box.top - box.height / 2}px) rotate(${turn}deg) scale(${scale})`
    };
  }

  /* Opening the app */

  async begin() {
    await this.book.load();
    this.screen.hidden = false;
    this.render();
    const quiet = still();
    if (quiet) document.body.classList.remove('intro');
    else this.startIntro();
    // Android's opening screen has waited for this one. Not in an animation
    // frame: none are drawn until it lifts.
    await Splash.ready().catch(() => {});
    document.body.classList.remove('still');
    if (!quiet) await this.intro();
  }

  // The jar stands where Android's opening screen drew it
  startIntro() {
    const box = this.art.getBoundingClientRect();
    const scale = SPLASH_JAR / (320 * this.art.getScreenCTM().a);
    this.splashed = `translate(${innerWidth / 2 - box.left - box.width / 2}px, ${innerHeight / 2 - box.top - box.height / 2}px) scale(${scale})`;
    this.art.style.transform = this.splashed;
  }

  async intro() {
    const { art } = this;
    const turn = this.turn = (this.turn || 0) + 1;
    const slips = [...this.slips.children];
    slips.forEach((slip) => { slip.style.visibility = 'hidden'; });
    const skip = () => this.endIntro();
    addEventListener('pointerdown', skip, { once: true, capture: true });
    this.skip = skip;
    const on = () => this.turn === turn;

    // It crouches, leaps and lands at full size
    art.style.transform = '';
    const from = this.splashed;
    await this.move(art, [
      { transform: from, easing: 'ease-in-out' },
      { transform: `${from} scale(1.12, 0.86)`, offset: 0.24, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
      { transform: 'translateY(-70px) scale(0.94, 1.08)', offset: 0.62, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
      { transform: 'translateY(0) scale(1.07, 0.9)', offset: 0.84, easing: 'ease-out' },
      { transform: 'none' }
    ], { duration: 720 });
    if (!on()) return;

    // The lid pops, and the year so far whirls in
    art.classList.add('open', 'glow');
    const { a: scale } = art.getScreenCTM();
    const shown = this.shown();
    this.stage.whirl({
      mouth: this.point(MOUTH),
      scale,
      duration: INTRO_MS - 720,
      slips: shown.map((note, i) => ({ color: this.colorOf(note), rest: { ...this.point(slipPlace(i)), turn: slipPlace(i).turn } })),
      landed: (i) => { if (slips[i]) slips[i].style.visibility = ''; }
    });
    await wait((INTRO_MS - 720) * 0.72);
    if (!on()) return;
    document.body.classList.remove('intro');
    await wait((INTRO_MS - 720) * 0.3);
    if (!on()) return;
    this.shut();
    this.endIntro(false);
  }

  endIntro(cut = true) {
    removeEventListener('pointerdown', this.skip, { capture: true });
    document.body.classList.remove('intro');
    this.art.style.transform = '';
    this.slips.querySelectorAll('g').forEach((slip) => { slip.style.visibility = ''; });
    if (cut) this.settle();
  }

  // The lid goes back on, with a flourish
  shut(color = '#ffc93c') {
    this.art.classList.remove('open');
    this.move(this.art, [
      { transform: 'none' },
      { transform: 'scale(1.05, 0.95)', offset: 0.3 },
      { transform: 'rotate(-2.5deg) scale(0.98, 1.03)', offset: 0.55 },
      { transform: 'rotate(1.5deg)', offset: 0.78 },
      { transform: 'none' }
    ], { duration: 620, delay: 180, easing: 'ease-in-out' });
    this.stage.burst(this.point({ x: 120, y: 30 }), color);
    setTimeout(() => this.art.classList.remove('glow'), 500);
  }

  // The notes drawn in the jar, oldest first
  shown() {
    const year = jarYear(noteDay(new Date()));
    return this.book.notes.filter(({ day }) => jarYear(day) === year).slice(-Math.max(1, this.slips.children.length));
  }

  // Tapping the jar: the slips hop
  shake() {
    if (this.writing || still() || this.flying) return;
    this.move(this.art, [
      { transform: 'none' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' },
      { transform: 'rotate(-2deg)' }, { transform: 'none' }
    ], { duration: 520, easing: 'ease-in-out' });
    [...this.slips.children].forEach((slip, i) => {
      const at = slip.getAttribute('transform').match(/translate\((.*?) (.*?)\) rotate\((.*?)\)/).slice(1);
      const place = (up, turn) => ({ transform: `translate(${at[0]}px, ${at[1] - up}px) rotate(${Number(at[2]) + turn}deg)` });
      this.move(slip, [place(0, 0), place(14 + ((i * 7) % 26), (i % 2 ? 1 : -1) * 24), place(0, 0)],
        { duration: 420 + ((i * 37) % 160), easing: 'cubic-bezier(0.3, 0.1, 0.5, 1)' });
    });
  }

  /* From the jar to the paper */

  // Also what the shared code calls for "Undo"
  async write() {
    const from = this.writing;
    this.settle();
    clearTimeout(this.timer);
    this.error.textContent = '';
    this.newForm.hidden = true;
    this.form.classList.remove('folding');
    this.form.hidden = false;
    this.status.hidden = true;
    this.submit.disabled = false;
    this.text.value = this.book.draft;
    this.showLeft();
    this.render();
    this.writeView.scrollTo(0, 0);
    if (from || still()) {
      this.show(true);
      this.text.focus();
      return;
    }

    const { turn } = this;
    const mouth = this.overMouth(this.text);
    this.art.classList.add('open');
    this.show(true);
    this.move(this.start, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.9)' }], { duration: 160, fill: 'both' });
    // A blank slip rises out of the jar and grows, while the jar sinks away
    this.move(this.home, [
      { opacity: 1, visibility: 'visible', transform: 'none' },
      { opacity: 1, visibility: 'visible', transform: 'translateY(12px)', offset: 0.42, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' },
      { opacity: 0, visibility: 'visible', transform: 'translateY(40vh) scale(0.72)' }
    ], { duration: 620 });
    this.controls.forEach((control, i) => this.move(control, [
      { opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }
    ], { duration: 380, delay: 430 + i * 70, easing: SOFT }));
    await this.move(this.text, [
      { ...mouth, opacity: 0 },
      { ...mouth, opacity: 1, offset: 0.14, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
      { ...this.overMouth(this.text, 130, 2.4, 6), opacity: 1, offset: 0.48, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
      { transform: 'none', opacity: 1 }
    ], { duration: 760 });
    if (this.turn !== turn) return;
    this.art.classList.remove('open');
    this.text.focus({ preventScroll: true });
  }

  // Android's back button and the arrow: true if it closed something here
  back() {
    if (!this.writing) return false;
    if (!this.newForm.hidden) this.askNew(false);
    else this.leave();
    return true;
  }

  // Back to the jar without adding. The words stay on the slip for next time.
  async leave() {
    this.settle();
    await this.keyboardGone();
    if (still()) {
      this.show(false);
      return;
    }
    const mouth = this.overMouth(this.text);
    this.show(false);
    this.art.classList.add('open');
    this.rise();
    this.controls.forEach((control) => this.move(control, [
      { opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }
    ], { duration: 140 }));
    const { turn } = this;
    await this.move(this.text, [
      { transform: 'none', opacity: 1, visibility: 'visible' },
      { transform: 'translateY(-40px) rotate(4deg) scale(0.55)', opacity: 1, visibility: 'visible', offset: 0.45 },
      { ...mouth, opacity: 1, visibility: 'visible', offset: 0.95 },
      { ...mouth, opacity: 0, visibility: 'visible' }
    ], { duration: 560, easing: 'ease-in-out' });
    if (this.turn === turn) this.art.classList.remove('open');
  }

  // The jar comes back up from below
  rise(delay = 0) {
    return this.move(this.home, [
      { opacity: 0, transform: 'translateY(46vh) scale(0.72)' },
      { opacity: 1, offset: 0.4 },
      { opacity: 1, transform: 'none' }
    ], { duration: 620, delay, easing: SPRING });
  }

  // Lets the keyboard slide away first, or the slip would miss the jar
  async keyboardGone() {
    document.activeElement?.blur();
    const until = Date.now() + KEYBOARD_MS;
    while (innerHeight < this.full - 80 && Date.now() < until) await wait(30);
  }

  /* From the paper back to the jar */

  async add() {
    if (!this.text.value.trim() || this.submit.disabled) return;
    this.error.textContent = '';
    await this.keyboardGone();
    this.writeView.scrollTo(0, 0);
    this.undo.hidden = true;
    await super.add();
    if (this.undo.hidden) {
      // Not saved. Still on the paper, with every word.
      this.error.textContent = this.message.textContent;
      this.status.hidden = true;
      return;
    }
    if (this.writing) this.show(false);
    this.offer.hidden = this.book.reminders.on || this.offers >= OFFERS;
    if (!this.offer.hidden) this.offers += 1;
  }

  // Called by the shared code once the slip is saved
  async fly(note) {
    this.moves.forEach((animation) => animation.cancel());
    this.moves = [];
    const turn = this.turn = (this.turn || 0) + 1;
    const color = this.colorOf(note);
    const from = this.text.getBoundingClientRect();
    const { a: scale } = this.art.getScreenCTM();
    const mouth = this.point(MOUTH);
    const place = slipPlace(Math.min(this.slips.children.length, 39));
    const rest = this.point(place);

    const flyer = document.createElement('div');
    flyer.className = 'jar-flyer';
    flyer.setAttribute('aria-hidden', 'true');
    flyer.textContent = note.text;
    Object.assign(flyer.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    // The back of the paper, in the slip's colour, shows as it folds
    const back = document.createElement('i');
    back.style.setProperty('--chip', color);
    flyer.append(back);
    document.body.append(flyer);
    this.flyer = flyer;

    const middle = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
    const at = (point, sx, sy, angle) => `translate(${point.x - middle.x}px, ${point.y - middle.y}px) rotate(${angle}deg) scale(${sx}, ${sy})`;
    const small = (36 * scale) / from.width;
    const tall = (20 * scale) / from.height;
    const top = { x: mouth.x, y: Math.max(70, mouth.y - 190) };

    this.show(false);
    this.art.classList.add('open');
    this.controls.forEach((control) => this.move(control, [
      { opacity: 1, visibility: 'visible', transform: 'none' }, { opacity: 0, visibility: 'visible', transform: 'translateY(18px)' }
    ], { duration: 180 }));
    this.rise(330);
    this.move(this.start, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 1250, easing: SOFT });
    this.move(this.status, [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 1500, easing: SOFT });

    this.move(back, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 330, fill: 'both' });
    // Folds in half twice on its way to the top of the screen...
    await this.move(flyer, [
      { transform: at(middle, 1, 1, 0) },
      { transform: at({ x: middle.x, y: middle.y - 14 }, 1.03, 1.03, -1.5), offset: 0.16 },
      { transform: at({ x: middle.x, y: middle.y - 40 }, 0.8, 0.42, 1), offset: 0.36 },
      { transform: at({ x: middle.x + 26, y: (middle.y + top.y) / 2 }, small * 2.3, tall * 2.3, 14), offset: 0.62 },
      { transform: at(top, small * 1.7, tall * 1.7, 180) }
    ], { duration: 820, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'both' });
    if (this.turn !== turn) return;
    // ...hangs there for a moment, and drops into the jar
    await this.move(flyer, [
      { transform: at(top, small * 1.7, tall * 1.7, 180), easing: 'ease-in-out' },
      { transform: at({ x: top.x, y: top.y - 12 }, small * 1.7, tall * 1.7, 196), offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: at(mouth, small * 1.05, tall * 1.05, 320), offset: 0.78, easing: 'linear' },
      { transform: at(rest, small, tall, 360 + place.turn) }
    ], { duration: 640, fill: 'both' });
    if (this.turn !== turn) return;
    this.land();
    navigator.vibrate?.(18);
    this.shut(color);
    this.move(this.countLine, [{ transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
  }

  // The app has nothing behind the jar to close to
  close() {}
}
