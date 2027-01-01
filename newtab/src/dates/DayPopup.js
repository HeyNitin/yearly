/**
 * DayPopup.js
 * A dialog for one day: what is on it, and a form to add or edit a task or a
 * special day. Opens from a day on the layouts, the date, or the + button.
 */

import { spokeAt } from '../components/Tooltip.js';
import { describePeriod } from '../utils/periodUtils.js';
import { getDateInfo } from '../utils/dateUtils.js';
import { throwConfetti } from './confetti.js';
import { format } from '../jar/reminders.js';
import { datesIn } from './DateBook.js';

const COMING_UP = 3;
const OFTEN = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Every year' };
// Yearly and one-off entries are edited on the day shown, the rest keep their start
const keepsStart = (repeat) => ['daily', 'weekly', 'monthly'].includes(repeat);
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
        <button type="button" class="day-step" data-step="-1" aria-label="Previous day">‹</button>
        <input type="date" id="day-date" aria-label="Date">
        <button type="button" class="day-step" data-step="1" aria-label="Next day">›</button>
        <button type="button" class="day-close" aria-label="Close">×</button>
      </div>
      <p class="day-when"></p>
      <ul class="day-list"></ul>
      <form class="day-form">
        <div class="day-kinds" role="radiogroup" aria-label="What to add">
          <label><input type="radio" name="day-kind" value="task" checked><span>Task</span></label>
          <label><input type="radio" name="day-kind" value="special"><span>Special day</span></label>
        </div>
        <div class="day-row">
          <input id="day-name" type="text" maxlength="80" autocomplete="off" aria-label="Name" required>
          <button type="submit">Add</button>
        </div>
        <div class="day-editing" hidden>
          <label><span class="day-move-label">On</span> <input id="day-move" type="date" aria-label="Move to date"></label>
          <button type="button" class="day-cancel">Cancel</button>
        </div>
        <div class="day-options">
          <label>Repeat
            <select id="day-repeat">
              <option value="once">Once</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Every year</option>
            </select>
          </label>
          <small class="day-month-hint" hidden></small>
        </div>
        <div class="day-options" data-for="task">
          <label>Remind me at <input id="day-time" type="time"></label>
          <small>Optional. Shows in the bell then, or the next time you open a tab.</small>
        </div>
        <div class="day-options" data-for="special" hidden>
          <label><input id="day-celebrate" type="checkbox" checked> Celebration on the day</label>
        </div>
      </form>
      <div class="day-coming"></div>`;
    this.backdrop = element('div', { id: 'day-backdrop', hidden: true });
    document.getElementById('app').append(this.button, this.backdrop, this.card);

    const find = (selector) => this.card.querySelector(selector);
    this.input = find('#day-date');
    this.when = find('.day-when');
    this.list = find('.day-list');
    this.form = find('.day-form');
    this.name = find('#day-name');
    this.time = find('#day-time');
    this.move = find('#day-move');
    this.submit = find('.day-row button');
    this.editRow = find('.day-editing');
    this.repeat = find('#day-repeat');
    this.coming = find('.day-coming');

    this.button.addEventListener('click', () => (this.card.hidden ? this.open() : this.close()));
    find('.day-close').addEventListener('click', () => this.close());
    // A half-typed year is left alone
    this.input.addEventListener('change',
      () => /^(19|20|21)\d\d-/.test(this.input.value) && this.show(this.input.value));
    this.card.querySelectorAll('.day-step').forEach((step) => step.addEventListener('click', () => {
      const date = toDate(this.date);
      date.setDate(date.getDate() + Number(step.dataset.step));
      this.show(format(date));
    }));
    this.form.addEventListener('change', (e) => {
      this.monthHint();
      if (e.target.name !== 'day-kind') return;
      // A special day usually comes round every year, a task usually doesn't
      if (!this.editing) this.repeat.value = e.target.value === 'task' ? 'once' : 'yearly';
      this.options();
      this.monthHint();
    });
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
      if (e.key === 'Escape') this.close();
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
    document.body.classList.add('day-open');
    this.show(date);
    // Not on phones, where it would bring the keyboard up over the dialog
    if (window.matchMedia('(pointer: fine)').matches) this.name.focus({ preventScroll: true });
  }

  close() {
    if (this.card.hidden) return;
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

  show(date) {
    this.date = date;
    this.input.value = date;
    this.removing = null;
    this.reset();
    this.render();
  }

  options() {
    const task = this.form.elements['day-kind'].value === 'task';
    // A special day every day would not be special
    this.repeat.querySelector('[value="daily"]').hidden = !task;
    if (!task && this.repeat.value === 'daily') this.repeat.value = 'weekly';
    this.card.querySelectorAll('.day-options[data-for]').forEach((row) => {
      row.hidden = (row.dataset.for === 'task') !== task;
    });
    this.name.placeholder = task ? 'Something to do…' : 'Birthday, anniversary, trip…';
  }

  // Puts an entry in the form to be changed. The stored date of a yearly one
  // may be long past, so it takes the date on the card.
  edit(event) {
    this.editing = event.id;
    this.removing = null;
    this.form.elements['day-kind'].value = event.task ? 'task' : 'special';
    this.name.value = event.name;
    this.repeat.value = event.repeat;
    this.move.value = keepsStart(event.repeat) ? event.start : this.date;
    this.card.querySelector('.day-move-label').textContent = keepsStart(event.repeat) ? 'Starts' : 'On';
    this.time.value = event.time || '';
    this.card.querySelector('#day-celebrate').checked = event.task || event.confetti !== false;
    this.editRow.hidden = false;
    this.submit.textContent = 'Save';
    this.options();
    this.render();
    this.name.focus({ preventScroll: true });
  }

  // Back to an empty form for a new entry
  reset() {
    if (!this.editing) return;
    this.editing = null;
    this.name.value = '';
    this.time.value = '';
    this.repeat.value = this.form.elements['day-kind'].value === 'task' ? 'once' : 'yearly';
    this.card.querySelector('#day-celebrate').checked = true;
    this.editRow.hidden = true;
    this.submit.textContent = 'Add';
  }

  save() {
    const name = this.name.value.trim();
    if (!name) return;
    const task = this.form.elements['day-kind'].value === 'task';
    const fields = {
      name, task,
      date: this.editing && /^(19|20|21)\d\d-/.test(this.move.value) ? this.move.value : this.date,
      time: task ? this.time.value : '',
      repeat: this.repeat.value,
      confetti: !task && this.card.querySelector('#day-celebrate').checked
    };
    const item = this.editing ? this.dates.edit(this.editing, fields) : this.dates.add(fields);
    if (this.editing) {
      this.reset();
      // Follow it, if it no longer falls on the day shown
      const stays = item && datesIn(item, Number(this.date.slice(0, 4))).includes(this.date);
      this.show(stays ? this.date : fields.date);
    }
    this.name.value = '';
    this.time.value = '';
    if (item) this.onAdd(item);
  }

  // Not every month has a 29th, 30th or 31st, so say what happens then
  monthHint() {
    const date = this.editing ? this.move.value : this.date;
    const day = Number(date.slice(8));
    const hint = this.card.querySelector('.day-month-hint');
    hint.hidden = this.repeat.value !== 'monthly' || !(day >= 29);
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
    this.when.textContent = `${toDate(this.date).toLocaleDateString('en-US', { weekday: 'long' })} · ${relative}`;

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
      box.addEventListener('change', () => this.dates.setDone(event.id, box.checked, event.date));
      item.append(box, label);
      const detail = [event.time && clock(event.time), OFTEN[event.repeat]].filter(Boolean).join(', ');
      if (detail) item.append(element('small', { textContent: detail }));
    } else {
      const party = element('button', { type: 'button', className: 'day-party', textContent: '🎉' });
      party.setAttribute('aria-label', `Celebration for ${event.name}`);
      party.setAttribute('aria-pressed', String(this.dates.confettiFor(event)));
      party.title = 'Celebration on the day';
      party.addEventListener('click', () => {
        const on = !this.dates.confettiFor(event);
        if (on && this.dates.confettiOn) throwConfetti();
        this.dates.setEventConfetti(event, on);
      });
      item.append(element('span', { className: 'day-mark' }), label);
      if (OFTEN[event.repeat]) item.append(element('small', { textContent: OFTEN[event.repeat] }));
      item.append(party);
    }

    const edit = element('button', { type: 'button', className: 'day-edit', textContent: '✎', title: 'Edit' });
    edit.setAttribute('aria-label', `Edit ${event.name}`);
    edit.addEventListener('click', () => this.edit(event));
    if (this.editing === event.id) item.classList.add('editing');

    const asking = this.removing === event.id;
    const remove = element('button', { type: 'button', className: 'day-remove', textContent: asking ? (event.repeat === 'once' ? 'Remove?' : 'Remove all?') : '×' });
    remove.setAttribute('aria-label', asking ? `Yes, remove ${event.name}` : `Remove ${event.name}`);
    remove.addEventListener('click', () => {
      if (asking) {
        this.dates.remove(event);
        return;
      }
      this.removing = event.id;
      this.render();
    });
    item.append(edit, remove);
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
