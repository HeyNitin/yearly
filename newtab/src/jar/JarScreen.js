/**
 * JarScreen.js
 * The jar button, its reminder bubble and the full screen for writing a slip.
 * Sealed slips are only ever counted here, never shown.
 */

import { dueReminder, noteDay } from './reminders.js';
import { jarYear } from './JarBook.js';
import { getSeasons } from '../utils/dateUtils.js';

const UNDO_MS = 10000;
const SHOWN_SLIPS = 40;
const FLIGHT_MS = 1600;
const MOUTH = { x: 120, y: 46 };

// Where the nth slip lies in the jar, in the drawing's own units
const slipPlace = (i) => ({
  x: 62 + (i % 5) * 28 + ((i * 13) % 9) - 4 + (Math.floor(i / 5) % 2) * 6,
  y: 280 - Math.floor(i / 5) * 19 - ((i * 7) % 5),
  turn: ((i * 47) % 56) - 28
});

// Each slip takes the colour of the season it was written in
const seasonColor = (day) => {
  const [year, month, date] = day.split('-').map(Number);
  const dayOfYear = (Date.UTC(year, month - 1, date) - Date.UTC(year, 0, 0)) / 86400000;
  const seasons = getSeasons().sort((a, b) => a.startDay - b.startDay);
  return (seasons.filter(({ startDay }) => startDay <= dayOfYear).pop() || seasons[seasons.length - 1]).color;
};

const shape = (name, attributes) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
};

export class JarScreen {
  constructor(book) {
    this.book = book;
    const element = (id) => {
      const found = document.getElementById(id);
      if (!found) throw new Error(`Memory Jar: #${id} is missing`);
      return found;
    };
    this.button = element('jar-btn');
    this.bubble = element('jar-bubble');
    this.screen = element('jar-screen');
    this.form = element('jar-form');
    this.text = element('jar-text');
    this.submit = element('jar-add');
    this.art = element('jar-art');
    this.slips = element('jar-slips');
    this.year = element('jar-year');
    this.countLine = element('jar-count');
    this.status = element('jar-status');
    this.message = element('jar-message');
    this.undo = element('jar-undo');
    this.again = element('jar-again');
    this.lastCheck = null;
    this.last = null;

    this.button.addEventListener('click', () => this.open());
    element('jar-ask').addEventListener('click', () => this.open());
    element('jar-later').addEventListener('click', () => this.dismiss());
    element('jar-close').addEventListener('click', () => this.close());
    this.screen.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
    this.text.addEventListener('input', () => this.book.setDraft(this.text.value));
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.add(); });
    this.undo.addEventListener('click', () => this.takeBack());
    this.again.addEventListener('click', () => this.write());
    book.onChange(() => this.render());
    // Another tab may have written since this one was last looked at
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') book.load().then(() => { this.lastCheck = null; });
    });

    this.button.hidden = false;
  }

  render() {
    const count = this.book.count();
    this.countLine.textContent = count === 1 ? '1 slip in the jar' : `${count} slips in the jar`;
    this.year.textContent = jarYear(noteDay(new Date()));
    // Folded slips piled from the bottom of the jar
    const year = jarYear(noteDay(new Date()));
    // A slip still in the air isn't in the pile yet
    const landed = this.book.notes.filter(({ day }) => jarYear(day) === year)
      .slice(0, this.flying ? -1 : undefined).slice(-SHOWN_SLIPS);
    this.slips.replaceChildren(...landed.map(({ day }, i) => {
      const { x, y, turn } = slipPlace(i);
      const slip = shape('g', { transform: `translate(${x} ${y}) rotate(${turn})` });
      slip.append(
        shape('rect', { x: -18, y: -10, width: 36, height: 20, rx: 2.5, fill: seasonColor(day), stroke: '#000', 'stroke-opacity': 0.18 }),
        // A crease and a turned-up corner, so it reads as folded paper
        shape('rect', { x: -18, y: -10, width: 36, height: 9, rx: 2.5, fill: '#fff', 'fill-opacity': 0.3 }),
        shape('path', { d: 'M9 10L18 1V10Z', fill: '#fff', 'fill-opacity': 0.75 })
      );
      return slip;
    }));
  }

  // The slip pops up, folds into a little packet and drops through the open lid
  fly(note) {
    const from = this.text.getBoundingClientRect();
    const matrix = this.art.getScreenCTM();
    const onScreen = ({ x, y }) => ({
      x: matrix.a * x + matrix.e - (from.left + from.width / 2),
      y: matrix.d * y + matrix.f - (from.top + from.height / 2)
    });
    const index = Math.min(this.book.count(), SHOWN_SLIPS) - 1;
    const mouth = onScreen(MOUTH);
    const rest = onScreen(slipPlace(index));
    const small = (36 * matrix.a) / from.width;
    const tall = (20 * matrix.d) / from.height;

    const flyer = document.createElement('div');
    flyer.className = 'jar-flyer';
    flyer.setAttribute('aria-hidden', 'true');
    flyer.textContent = note.text;
    Object.assign(flyer.style, {
      left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`
    });
    this.screen.append(flyer);
    this.art.classList.add('open');

    const colour = seasonColor(note.day);
    const at = ({ x, y }, sx, sy, turn) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${sx}, ${sy})`;
    this.flight = flyer.animate([
      { offset: 0, transform: at({ x: 0, y: 0 }, 1, 1, 0) },
      { offset: 0.18, transform: at({ x: 0, y: -36 }, 1.08, 1.08, -2), color: '#3b3226', background: '#fff8e6' },
      { offset: 0.36, transform: at({ x: 30, y: -50 }, small * 2.2, tall * 2.2, 10), color: 'transparent', background: colour },
      { offset: 0.68, transform: at({ x: mouth.x, y: mouth.y - 60 }, small * 1.3, tall * 1.3, 200), color: 'transparent', background: colour },
      { offset: 0.8, transform: at(mouth, small, tall, 290), color: 'transparent', background: colour },
      { offset: 1, transform: at(rest, small, tall, 360 + slipPlace(index).turn), color: 'transparent', background: colour }
    ], { duration: FLIGHT_MS, easing: 'ease-in-out', fill: 'forwards' });
    this.flyer = flyer;
    this.flight.onfinish = () => {
      this.land();
      this.art.classList.add('wobble');
    };
  }

  // Ends a flight, whether it arrived or was cut short
  land() {
    this.flight?.cancel();
    this.flyer?.remove();
    this.flight = this.flyer = null;
    this.flying = false;
    this.art.classList.remove('open', 'wobble');
    this.render();
  }

  // Called every frame; looks at the reminder once a second
  check() {
    const second = Math.floor(Date.now() / 1000);
    if (second === this.lastCheck || document.visibilityState !== 'visible') return;
    this.lastCheck = second;

    const key = dueReminder(new Date(), this.book.reminders, this.book.notes);
    const seen = this.book.nudge?.key === key;
    const show = Boolean(key) && !(seen && this.book.nudge.dismissed);
    this.button.classList.toggle('due', show);

    // The bubble appears once; after that only the dot stays
    if (!show) this.bubble.hidden = true;
    else if (!seen && this.screen.hidden && !document.querySelector('.onboarding-modal')) {
      this.bubble.hidden = false;
      this.book.setNudge({ key, dismissed: false });
    }
  }

  // The key of the reminder due now, unless it was already put off
  due() {
    const key = dueReminder(new Date(), this.book.reminders, this.book.notes);
    return key && !(this.book.nudge?.key === key && this.book.nudge.dismissed) ? key : null;
  }

  // Shown somewhere else, so the bubble and dot need not repeat it
  reminded(key) {
    this.bubble.hidden = true;
    this.button.classList.remove('due');
    this.book.setNudge({ key, dismissed: true });
  }

  dismiss() {
    this.bubble.hidden = true;
    this.button.classList.remove('due');
    if (this.book.nudge) this.book.setNudge({ ...this.book.nudge, dismissed: true });
  }

  open() {
    this.bubble.hidden = true;
    this.screen.hidden = false;
    this.book.load().then(() => this.write());
  }

  // Back to an empty (or drafted) slip
  write() {
    clearTimeout(this.timer);
    this.land();
    this.form.hidden = false;
    this.form.classList.remove('folding');
    this.status.hidden = true;
    this.message.textContent = '';
    this.text.value = this.book.draft;
    this.submit.disabled = false;
    this.render();
    this.text.focus();
  }

  close() {
    clearTimeout(this.timer);
    this.land();
    this.screen.hidden = true;
    this.button.focus();
  }

  async add() {
    if (!this.text.value.trim() || this.submit.disabled) return;
    this.submit.disabled = true;
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flying = animate;
    try {
      this.last = await this.book.add(this.text.value);
    } catch {
      this.flying = false;
      this.status.hidden = false;
      this.message.textContent = 'That could not be saved. Your words are still here.';
      this.undo.hidden = true;
      this.again.hidden = true;
      this.submit.disabled = false;
      return;
    }
    this.button.classList.remove('due');
    this.bubble.hidden = true;

    if (animate && !this.screen.hidden) this.fly(this.last);
    else this.flying = false;
    this.form.classList.add('folding');
    this.status.hidden = false;
    // Before 2027 begins, "December" alone would sound like this one
    const early = new Date().getFullYear() < jarYear(this.last.day);
    this.message.textContent = `It comes back at the end of December${early ? ` ${jarYear(this.last.day)}` : ''}.`;
    this.undo.hidden = false;
    this.again.hidden = false;
    this.again.focus({ preventScroll: true });
    this.timer = setTimeout(() => { this.undo.hidden = true; }, UNDO_MS);
  }

  async takeBack() {
    const { id, text } = this.last;
    await this.book.remove(id);
    this.book.setDraft(text);
    this.write();
  }
}
