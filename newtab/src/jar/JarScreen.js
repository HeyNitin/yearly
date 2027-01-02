/**
 * JarScreen.js
 * The jar button and the full screen for writing a slip.
 * Sealed slips are only ever counted here, never shown.
 */

import { dueReminder, noteDay } from './reminders.js';
import { jarYear } from './JarBook.js';
import { SWATCHES } from './categories.js';
import { getSeasons } from '../utils/dateUtils.js';

const UNDO_MS = 10000;
const SHOWN_SLIPS = 40;
const FLIGHT_MS = 1600;
// The count under the slip appears only when space is running out
const COUNT_LAST = 200;
const MOUTH = { x: 120, y: 46 };

// Where the nth slip lies in the jar, in the drawing's own units
const slipPlace = (i) => ({
  x: 62 + (i % 5) * 28 + ((i * 13) % 9) - 4 + (Math.floor(i / 5) % 2) * 6,
  y: 280 - Math.floor(i / 5) * 19 - ((i * 7) % 5),
  turn: ((i * 47) % 56) - 28
});

// A slip with no category takes the colour of the season it was written in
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
    this.picker = element('jar-categories');
    this.left = element('jar-left');
    this.newForm = element('jar-new');
    this.newName = element('jar-new-name');
    this.newColor = element('jar-new-color');
    this.swatches = element('jar-swatches');
    this.lastCheck = null;
    this.last = null;
    this.chosen = null;
    this.text.maxLength = book.maxLength;
    this.buildNewForm(element);

    this.button.addEventListener('click', () => this.open());
    element('jar-close').addEventListener('click', () => this.close());
    element('jar-backup-link').addEventListener('click', () => this.openBackup());
    this.screen.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.newForm.hidden) this.close();
      else this.askNew(false);
    });
    this.text.addEventListener('input', () => {
      this.book.setDraft(this.text.value);
      this.showLeft();
    });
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
    this.renderPicker();
    this.countLine.textContent = count === 1 ? '1 slip in the jar' : `${count} slips in the jar`;
    this.year.textContent = jarYear(noteDay(new Date()));
    // Folded slips piled from the bottom of the jar
    const year = jarYear(noteDay(new Date()));
    // A slip still in the air isn't in the pile yet
    const landed = this.book.notes.filter(({ day }) => jarYear(day) === year)
      .slice(0, this.flying ? -1 : undefined).slice(-SHOWN_SLIPS);
    this.slips.replaceChildren(...landed.map((note, i) => {
      const { x, y, turn } = slipPlace(i);
      const slip = shape('g', { transform: `translate(${x} ${y}) rotate(${turn})` });
      slip.append(
        shape('rect', { x: -18, y: -10, width: 36, height: 20, rx: 2.5, fill: this.colorOf(note), stroke: '#000', 'stroke-opacity': 0.18 }),
        // A crease and a turned-up corner, so it reads as folded paper
        shape('rect', { x: -18, y: -10, width: 36, height: 9, rx: 2.5, fill: '#fff', 'fill-opacity': 0.3 }),
        shape('path', { d: 'M9 10L18 1V10Z', fill: '#fff', 'fill-opacity': 0.75 })
      );
      return slip;
    }));
  }

  colorOf({ category, day }) {
    return this.book.category(category)?.color || seasonColor(day);
  }

  showLeft() {
    const { length } = this.text.value;
    this.left.hidden = length < this.book.maxLength - COUNT_LAST;
    this.left.textContent = `${length} / ${this.book.maxLength}`;
  }

  // Picking is optional: click the chosen one again to clear it
  choose(id) {
    this.chosen = id;
    this.renderPicker();
  }

  renderPicker() {
    const focused = this.picker.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    const chips = this.book.choices().map(({ id, name, color }) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'jar-chip';
      chip.dataset.id = id;
      chip.textContent = name;
      chip.style.setProperty('--chip', color);
      chip.setAttribute('aria-pressed', String(id === this.chosen));
      chip.addEventListener('click', () => this.choose(id === this.chosen ? null : id));
      return chip;
    });
    if (this.book.canAddCategory()) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'jar-chip more';
      more.dataset.id = 'new';
      more.textContent = '+ New';
      more.setAttribute('aria-expanded', String(!this.newForm.hidden));
      more.addEventListener('click', () => this.askNew(this.newForm.hidden));
      chips.push(more);
    }
    this.picker.replaceChildren(...chips);
    if (focused) this.picker.querySelector(`[data-id="${focused}"]`)?.focus();
    // The margin line of the paper takes the chosen colour
    const color = this.book.category(this.chosen)?.color;
    if (color) this.text.style.setProperty('--slip-line', color);
    else this.text.style.removeProperty('--slip-line');
  }

  buildNewForm(element) {
    this.swatches.replaceChildren(...SWATCHES.map((color) => {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'jar-swatch';
      swatch.style.setProperty('--chip', color);
      swatch.dataset.color = color;
      swatch.setAttribute('aria-label', `Colour ${color}`);
      swatch.addEventListener('click', () => this.setColor(color));
      return swatch;
    }));
    this.newColor.addEventListener('input', () => this.setColor(this.newColor.value));
    element('jar-new-cancel').addEventListener('click', () => this.askNew(false));
    // Not a form of its own, so Enter is handled here
    element('jar-new-save').addEventListener('click', () => this.saveNew());
    this.newName.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      this.saveNew();
    });
  }

  setColor(color) {
    this.newColor.value = color;
    this.swatches.querySelectorAll('button').forEach((swatch) =>
      swatch.setAttribute('aria-pressed', String(swatch.dataset.color === color)));
  }

  askNew(asking) {
    this.newForm.hidden = !asking;
    if (asking) {
      this.newName.value = '';
      // A colour that isn't taken yet
      const used = new Set(this.book.choices().map(({ color }) => color));
      this.setColor(SWATCHES.find((color) => !used.has(color)) || SWATCHES[0]);
    }
    this.renderPicker();
    if (asking) this.newName.focus();
  }

  async saveNew() {
    if (!this.newName.value.trim()) {
      this.newName.focus();
      return;
    }
    const item = await this.book.addCategory(this.newName.value, this.newColor.value).catch(() => null);
    if (!item) return;
    this.askNew(false);
    this.choose(item.id);
    this.text.focus();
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

    const colour = this.colorOf(note);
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

  // Called every frame; looks at the reminder once a second. The dot stays
  // for as long as the reminder is due.
  check() {
    const second = Math.floor(Date.now() / 1000);
    if (second === this.lastCheck || document.visibilityState !== 'visible') return;
    this.lastCheck = second;
    this.button.classList.toggle('due', Boolean(this.due()));
  }

  // The key of the reminder due now, or null
  due() {
    return dueReminder(new Date(), this.book.reminders, this.book.notes);
  }

  // Settings, on the Memory Jar tab, where Export is
  openBackup() {
    this.close();
    document.getElementById('settings-btn').click();
    (document.querySelector('.sidebar-tab[data-tab="backup"]') ||
      document.querySelector('.sidebar-tab[data-tab="jar"]')).click();
  }

  open() {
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
    this.newForm.hidden = true;
    this.text.value = this.book.draft;
    this.showLeft();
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
      this.last = await this.book.add(this.text.value, this.chosen);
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
    this.chosen = null;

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
    const { id, text, category } = this.last;
    this.chosen = category || null;
    await this.book.remove(id);
    this.book.setDraft(text);
    this.write();
  }
}
