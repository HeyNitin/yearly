/**
 * DayPopup.js
 * A dialog for one day: what is on it, and a form to add or edit a task or a
 * special day. Opens from a day on the layouts, the date, or the + button.
 */

import { spokeAt } from '../components/Tooltip.js';
import { describePeriod } from '../utils/periodUtils.js';
import { getDateInfo } from '../utils/dateUtils.js';
import { celebrate, hideEffects } from './effects.js';
import { createCalendar } from './calendar.js';
import { format } from '../jar/reminders.js';
import { datesIn, OWN_BIRTHDAY } from './DateBook.js';
import { LONG, WEEK, repeatLabel } from './repeat.js';
import { KINDS, colorOf, kindOf } from './kinds.js';

const COMING_UP = 3;
const REPEAT = [['once', 'Once'], ['daily', 'Every day'], ['custom', 'Pick days'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']];
const TIMES = [['', 'No time'], ['07:00', '7 AM'], ['09:00', '9 AM'], ['13:00', '1 PM'], ['20:00', '8 PM']];
const PLACEHOLDERS = {
  task: 'What do you need to do?',
  birthday: 'Whose birthday?',
  anniversary: 'Whose anniversary?',
  special: 'What’s the day?'
};
// Orange is left out: it is the festivals' colour
const COLORS = [['#2f80ed', 'Blue'], ['#e5484d', 'Red'], ['#ffc93c', 'Yellow'], ['#34b56a', 'Green'], ['#2ec5c5', 'Teal'], ['#9b6bff', 'Purple'], ['#f260b0', 'Pink']];
// Yearly and one-off entries are edited on the day shown, the rest keep their start
const keepsStart = (repeat) => ['daily', 'days', 'weekly', 'monthly'].includes(repeat);
const toDate = (text) => new Date(`${text}T12:00:00`);
const short = (text) => toDate(text).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric',
  ...(toDate(text).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' })
});

export const clock = (time) => new Date(`2027-01-01T${time}`)
  .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

const element = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const chips = (name, options, checked) => options.map(([value, label]) =>
  `<label class="chip"><input type="radio" name="${name}" value="${value}"${value === checked ? ' checked' : ''}><span>${label}</span></label>`).join('');

const field = (label, body, extra = '') =>
  `<div class="day-field" ${extra}><span class="day-label">${label}</span><div class="day-choices">${body}</div></div>`;

export class DayPopup {
  constructor(containerId, dates, { onAdd = () => {} } = {}) {
    this.container = document.getElementById(containerId);
    this.dates = dates;
    this.onAdd = onAdd;
    this.date = format(new Date());
    this.removing = null; // the entry waiting for a second click
    this.editing = null; // id of the entry in the form, if not a new one

    this.button = element('button', { id: 'add-btn', type: 'button', title: 'Add a task or special day' });
    this.button.setAttribute('aria-label', 'Add a task or special day');
    this.button.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

    this.card = element('div', { id: 'day-popup', hidden: true });
    this.card.setAttribute('role', 'dialog');
    this.card.setAttribute('aria-modal', 'true');
    this.card.setAttribute('aria-label', 'Your day');
    this.card.innerHTML = `
      <div class="day-head">
        <div class="day-title">
          <button type="button" class="day-pick" title="Go to another date" aria-expanded="false"><span class="day-heading"></span> <span aria-hidden="true">▾</span></button>
          <input type="date" id="day-date" aria-label="Date" tabindex="-1">
          <p class="day-when"></p>
        </div>
        <button type="button" class="day-step" data-step="-1" aria-label="Previous day">‹</button>
        <button type="button" class="day-step" data-step="1" aria-label="Next day">›</button>
        <button type="button" class="day-close" aria-label="Close">×</button>
      </div>
      <ul class="day-list"></ul>
      <form class="day-form">
        <input id="day-name" type="text" maxlength="80" autocomplete="off" aria-label="Name" required>
        <div class="day-editing" hidden>
          <label><span class="day-move-label">On</span> <button type="button" class="day-move-pick"></button><input id="day-move" type="date" aria-label="Move to date" tabindex="-1"></label>
          <button type="button" class="day-cancel">Cancel</button>
        </div>
        ${field('It is a', chips('day-kind', KINDS.map(({ id, label }) => [id, label]), 'task'), 'data-row="kind" role="radiogroup" aria-label="What to add"')}
        ${field('Repeats', chips('day-repeat', REPEAT, 'once'), 'data-row="repeat" role="radiogroup" aria-label="Repeat"')}
        ${field('On', WEEK.map((day) => `<label class="chip round"><input type="checkbox" name="day-on" value="${day}" aria-label="${LONG[day]}"><span>${LONG[day][0]}</span></label>`).join(''), 'data-row="days" hidden')}
        <small class="day-month-hint" hidden></small>
        ${field('Remind me', `${chips('day-at', TIMES, '')}<input id="day-time" type="time" aria-label="Remind me at">`, 'data-row="time" data-for="task"')}
        ${field('Colour', `${COLORS.map(([value, label]) => `<label class="dot" title="${label}"><input type="radio" name="day-color" value="${value}" aria-label="${label}"><span style="--dot: ${value}"></span></label>`).join('')}<label class="dot any" title="Any colour"><input type="color" id="day-any-color" aria-label="Any colour"><span></span></label><small class="day-color-note"></small>`, 'data-row="colour"')}
        ${field('On the day', '<label class="day-check"><input id="day-celebrate" type="checkbox" checked> Celebration</label>', 'data-row="celebrate" data-for="special" hidden')}
        <div class="day-foot">
          <small class="day-summary" aria-live="polite"></small>
          <button type="submit" class="day-save">Add task</button>
        </div>
      </form>
      <div class="day-coming"></div>`;
    this.backdrop = element('div', { id: 'day-backdrop', hidden: true });
    document.getElementById('app').append(this.button, this.backdrop, this.card);

    const find = (selector) => this.card.querySelector(selector);
    this.input = find('#day-date');
    this.heading = find('.day-heading');
    this.when = find('.day-when');
    this.list = find('.day-list');
    this.form = find('.day-form');
    this.name = find('#day-name');
    this.time = find('#day-time');
    this.move = find('#day-move');
    this.submit = find('.day-save');
    this.editRow = find('.day-editing');
    this.anyColor = find('#day-any-color');
    this.summary = find('.day-summary');
    this.coming = find('.day-coming');

    this.button.addEventListener('click', () => (this.card.hidden ? this.open() : this.close()));
    find('.day-close').addEventListener('click', () => this.close());
    const marks = (year) => new Map(this.dates.eventsFor(year)
      .filter(({ done, repeat }) => !done && repeat !== 'daily' && repeat !== 'days')
      .sort((a, b) => (a.kind === 'mine') - (b.kind === 'mine'))
      .map((event) => [event.date, event.kind === 'mine' ? this.dates.colorFor(event) : 'var(--mark-festival)']));
    this.calendar = createCalendar({ value: () => this.date, onPick: (date) => this.show(date), marks });
    this.moveCalendar = createCalendar({
      value: () => this.move.value || this.date,
      onPick: (date) => {
        this.move.value = date;
        this.showMove();
        this.monthHint();
      },
      marks
    });
    find('.day-head').after(this.calendar.element);
    this.editRow.after(this.moveCalendar.element);
    find('.day-pick').addEventListener('click', () => {
      this.calendar.toggle();
      find('.day-pick').setAttribute('aria-expanded', String(!this.calendar.element.hidden));
    });
    find('.day-move-pick').addEventListener('click', (e) => {
      e.preventDefault();
      this.moveCalendar.toggle();
    });
    this.move.addEventListener('change', () => this.showMove());
    // A half-typed year is left alone
    this.input.addEventListener('change',
      () => /^(19|20|21)\d\d-/.test(this.input.value) && this.show(this.input.value));
    this.card.querySelectorAll('.day-step').forEach((step) => step.addEventListener('click', () => {
      const date = toDate(this.date);
      date.setDate(date.getDate() + Number(step.dataset.step));
      this.show(format(date));
    }));
    this.form.addEventListener('change', (e) => this.changed(e.target));
    this.time.addEventListener('input', () => this.changed(this.time));
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.save();
    });
    find('.day-cancel').addEventListener('click', () => {
      this.reset();
      this.render();
    });

    // A day on the grid or ring, or a week or month dot
    this.container.addEventListener('click', (e) => this.pick(e));
    document.getElementById('date-display').addEventListener('click', () => this.open());
    this.backdrop.addEventListener('click', () => this.close());
    document.addEventListener('keydown', (e) => {
      if (this.card.hidden) return;
      if (e.key === 'Escape') {
        // The calendar first, then the card
        if (this.calendar.element.hidden && this.moveCalendar.element.hidden) this.close();
        else this.closeCalendars();
      }
      if (e.key === 'Tab') this.keepFocus(e);
    });
    dates.onChange(() => { if (!this.card.hidden) this.render(); });
    this.options();
  }

  pick(event) {
    const svg = this.container.querySelector('.circular-calendar-svg');
    const target = svg ? spokeAt(event, svg) : event.target.closest('[data-period]');
    if (!target) return;
    const period = svg ? 'day' : target.dataset.period;
    const { year, first, last } = describePeriod(period, Number(svg ? target.dataset.day : target.dataset.index));
    // A week or month opens on today if it holds today, else on its first day
    const today = getDateInfo().dayOfYear;
    const day = today >= first && today <= last ? today : first;
    this.open(format(new Date(year, 0, day, 12)));
  }

  open(date = format(new Date())) {
    if (this.card.hidden) this.from = document.activeElement;
    this.card.hidden = this.backdrop.hidden = false;
    hideEffects();
    document.body.classList.add('day-open');
    this.show(date);
    // Not on phones, where it would bring the keyboard up over the dialog
    if (window.matchMedia('(pointer: fine)').matches) this.name.focus({ preventScroll: true });
  }

  close() {
    if (this.card.hidden) return;
    this.closeCalendars();
    this.card.hidden = this.backdrop.hidden = true;
    document.body.classList.remove('day-open');
    this.reset();
    this.from?.focus?.({ preventScroll: true });
  }

  // Tab stays inside the dialog while it is open
  keepFocus(event) {
    const items = [...this.card.querySelectorAll('button, input, select')]
      .filter((node) => node.offsetParent && !node.disabled);
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (this.card.contains(document.activeElement) && document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? items.at(-1) : items[0]).focus();
  }

  closeCalendars() {
    this.calendar.close();
    this.moveCalendar.close();
    this.card.querySelector('.day-pick').setAttribute('aria-expanded', 'false');
  }

  showMove() {
    this.card.querySelector('.day-move-pick').textContent = /^\d{4}-/.test(this.move.value) ? short(this.move.value) : 'Pick';
  }

  show(date) {
    this.closeCalendars();
    this.date = date;
    this.input.value = date;
    this.removing = null;
    this.reset();
    this.render();
  }

  value(name) {
    return this.card.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
  }

  check(name, value) {
    this.card.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
      input.checked = input.value === value;
    });
  }

  chosenDays() {
    return [...this.card.querySelectorAll('input[name="day-on"]:checked')].map((input) => Number(input.value));
  }

  setDays(days) {
    this.card.querySelectorAll('input[name="day-on"]').forEach((input) => {
      input.checked = days.includes(Number(input.value));
    });
  }

  // Shows the colour of the kind chosen. Picking one recolours that kind.
  showColor() {
    const kind = this.value('day-kind');
    const color = colorOf(kind, this.dates.kindColors);
    this.check('day-color', color);
    const own = this.value('day-color') === null;
    this.anyColor.value = color;
    this.anyColor.parentElement.classList.toggle('chosen', own);
    const label = KINDS.find(({ id }) => id === kind).label.toLowerCase();
    this.card.querySelector('.day-color-note').textContent =
      `Used for every ${label === 'other day' ? 'other day' : label}`;
  }

  // Keeps the choices that depend on each other in step
  changed(target) {
    if (target.name === 'day-kind') {
      // A birthday comes round every year; a task or a trip usually doesn't
      if (!this.editing) this.check('day-repeat', target.value === 'task' ? 'once' : 'yearly');
    } else if (target.name === 'day-repeat') {
      if (target.value === 'custom' && !this.chosenDays().length) this.setDays([toDate(this.date).getDay()]);
    } else if (target.name === 'day-at') {
      this.time.value = target.value;
    } else if (target === this.time) {
      this.check('day-at', this.time.value);
    } else if (target.name === 'day-color') {
      this.dates.setKindColor(this.value('day-kind'), target.value);
    } else if (target === this.anyColor) {
      this.dates.setKindColor(this.value('day-kind'), this.anyColor.value);
    }
    this.options();
  }

  options() {
    const task = this.value('day-kind') === 'task';
    // A special day every day would not be special
    this.card.querySelectorAll('input[name="day-repeat"]').forEach((input) => {
      input.parentElement.hidden = !task && ['daily', 'custom'].includes(input.value);
    });
    if (!task && ['daily', 'custom'].includes(this.value('day-repeat'))) this.check('day-repeat', 'weekly');
    this.card.querySelectorAll('.day-field[data-for]').forEach((row) => {
      row.hidden = (row.dataset.for === 'task') !== task;
    });
    this.card.querySelector('[data-row="days"]').hidden = this.value('day-repeat') !== 'custom';
    this.showColor();
    this.name.placeholder = PLACEHOLDERS[this.value('day-kind')];
    this.submit.textContent = this.editing ? 'Save' : task ? 'Add task' : 'Add day';
    this.monthHint();
    this.summary.textContent = this.describe();
  }

  // The choices so far, in words
  describe() {
    const choice = this.value('day-repeat');
    const often = choice === 'custom'
      ? repeatLabel({ repeat: 'days', days: this.chosenDays() })
      : REPEAT.find(([value]) => value === choice)?.[1];
    const at = this.value('day-kind') === 'task' && this.time.value ? ` at ${clock(this.time.value)}` : '';
    return often ? `${often}${at}` : '';
  }

  // Puts an entry in the form to be changed. The stored date of a yearly one
  // may be long past, so it takes the date on the card.
  edit(event) {
    this.editing = event.id;
    this.removing = null;
    this.check('day-kind', kindOf(event));
    this.name.value = event.name;
    this.setDays(event.days || []);
    this.check('day-repeat', event.repeat === 'days' ? 'custom' : event.repeat);
    this.move.value = keepsStart(event.repeat) ? event.start : this.date;
    this.showMove();
    this.card.querySelector('.day-move-label').textContent = keepsStart(event.repeat) ? 'Starts' : 'On';
    this.time.value = event.time || '';
    this.check('day-at', this.time.value);
    this.card.querySelector('#day-celebrate').checked = event.task || event.confetti !== false;
    this.editRow.hidden = false;
    this.options();
    this.render();
    this.name.focus({ preventScroll: true });
  }

  // Back to an empty form for a new entry
  reset() {
    if (!this.editing) return;
    this.editing = null;
    this.moveCalendar?.close();
    this.clear();
    this.check('day-repeat', this.value('day-kind') === 'task' ? 'once' : 'yearly');
    this.card.querySelector('#day-celebrate').checked = true;
    this.editRow.hidden = true;
    this.options();
  }

  clear() {
    this.name.value = '';
    this.time.value = '';
    this.check('day-at', '');
  }

  save() {
    const name = this.name.value.trim();
    if (!name) return;
    const kind = this.value('day-kind');
    const task = kind === 'task';
    const choice = this.value('day-repeat');
    const days = this.chosenDays();
    const repeat = choice !== 'custom' ? choice : days.length ? 'days' : 'once';
    const fields = {
      name, task, repeat, days,
      type: task || kind === 'special' ? '' : kind,
      date: this.editing && /^(19|20|21)\d\d-/.test(this.move.value) ? this.move.value : this.date,
      time: task ? this.time.value : '',
      confetti: !task && this.card.querySelector('#day-celebrate').checked
    };
    const item = this.editing ? this.dates.edit(this.editing, fields) : this.dates.add(fields);
    if (this.editing) {
      this.reset();
      // Follow it, if it no longer falls on the day shown
      const stays = item && datesIn(item, Number(this.date.slice(0, 4))).includes(this.date);
      this.show(stays ? this.date : fields.date);
    }
    this.clear();
    // The next one should not quietly repeat the way this one did
    this.check('day-repeat', kind === 'task' ? 'once' : 'yearly');
    this.options();
    // It may start on a later day than the one shown, so say that it was saved
    this.summary.textContent = `Saved: ${name}${repeatLabel(fields) ? `, ${repeatLabel(fields).toLowerCase()}` : ''}`;
    if (item) this.onAdd(item);
  }

  // Not every month has a 29th, 30th or 31st, so say what happens then
  monthHint() {
    const date = this.editing ? this.move.value : this.date;
    const day = Number(date.slice(8));
    const hint = this.card.querySelector('.day-month-hint');
    hint.hidden = this.value('day-repeat') !== 'monthly' || !(day >= 29);
    hint.textContent = `Months without a ${day}${day === 31 ? 'st' : 'th'} use their last day.`;
  }

  eventsOn(date) {
    const year = Number(date.slice(0, 4));
    return this.dates.eventsFor(year).filter((event) => event.date === date);
  }

  render() {
    const days = Math.round((toDate(this.date) - toDate(format(new Date()))) / 86400000);
    const relative = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday'
      : days > 0 ? `In ${days} days` : `${-days} days ago`;
    const day = toDate(this.date);
    this.heading.textContent = `${day.toLocaleDateString('en-US', { weekday: 'long' })}, ${day.getDate()} ${day.toLocaleDateString('en-US', { month: 'long' })}`;
    this.when.textContent = `${relative}${this.date.startsWith(`${new Date().getFullYear()}-`) ? '' : ` · ${day.getFullYear()}`}`;

    // It may have been removed while in the form
    if (this.editing && !this.dates.mine.some(({ id }) => id === this.editing)) this.reset();

    const events = this.eventsOn(this.date);
    this.list.replaceChildren(...events.map((event) => this.row(event)));
    if (!events.length) this.list.append(element('li', { className: 'empty', textContent: 'Nothing on this day yet.' }));
    this.renderComing();
    this.monthHint();
  }

  row(event) {
    const label = element('span', { className: 'day-name', textContent: event.name });
    const item = element('li', { className: event.done ? 'done' : '' });

    if (event.kind === 'festival') {
      item.append(element('span', { className: 'day-mark festival' }), label,
        element('small', { textContent: 'Festival' }));
      return item;
    }

    if (event.task) {
      const box = element('input', { type: 'checkbox', checked: Boolean(event.done) });
      box.setAttribute('aria-label', `Done: ${event.name}`);
      box.style.accentColor = this.dates.colorFor(event);
      box.addEventListener('change', () => this.dates.setDone(event.id, box.checked, event.date));
      item.append(box, label);
      const detail = [event.time && clock(event.time), repeatLabel(event)].filter(Boolean).join(', ');
      if (detail) item.append(element('small', { textContent: detail }));
    } else {
      const party = element('button', { type: 'button', className: 'day-party', textContent: '🎉' });
      party.setAttribute('aria-label', `Celebration for ${event.name}`);
      party.setAttribute('aria-pressed', String(this.dates.confettiFor(event)));
      party.title = 'Celebration on the day';
      party.addEventListener('click', () => {
        const on = !this.dates.confettiFor(event);
        if (on && this.dates.confettiOn) celebrate([event]);
        this.dates.setEventConfetti(event, on);
      });
      const mark = element('span', { className: 'day-mark' });
      mark.style.background = this.dates.colorFor(event);
      item.append(mark, label);
      const detail = [event.type && KINDS.find(({ id }) => id === event.type)?.label, repeatLabel(event)].filter(Boolean).join(', ');
      if (detail) item.append(element('small', { textContent: detail }));
      item.append(party);
    }

    const edit = element('button', { type: 'button', className: 'day-edit', textContent: '✎', title: 'Edit' });
    edit.setAttribute('aria-label', `Edit ${event.name}`);
    edit.addEventListener('click', () => this.edit(event));
    if (this.editing === event.id) item.classList.add('editing');

    const asking = this.removing === event.id;
    const remove = element('button', { type: 'button', className: 'day-remove', textContent: asking ? 'Remove?' : '×' });
    remove.setAttribute('aria-label', asking ? `Yes, remove ${event.name}` : `Remove ${event.name}`);
    remove.addEventListener('click', () => {
      if (asking) {
        this.dates.remove(event);
        return;
      }
      this.removing = event.id;
      this.render();
    });
    // Your own birthday is changed in Settings, with your date of birth
    if (event.id !== OWN_BIRTHDAY) item.append(edit, remove);
    return item;
  }

  // Your next few entries, to jump to
  renderComing() {
    const today = format(new Date());
    const year = Number(today.slice(0, 4));
    // A yearly day appears once, and not again if it is today or on the card
    const listed = new Set([...this.eventsOn(today), ...this.eventsOn(this.date)].map(({ id }) => id));
    const next = [...this.dates.eventsFor(year), ...this.dates.eventsFor(year + 1)]
      .filter((event) => event.kind === 'mine' && !event.done && event.date > today)
      .filter(({ id }) => !listed.has(id) && listed.add(id))
      .slice(0, COMING_UP);
    this.coming.replaceChildren();
    if (!next.length) return;
    this.coming.append(element('h3', { textContent: 'Coming up' }), ...next.map((event) => {
      const jump = element('button', { type: 'button' },
        element('span', { textContent: event.name }), element('small', { textContent: short(event.date) }));
      jump.addEventListener('click', () => this.show(event.date));
      return jump;
    }));
  }
}
