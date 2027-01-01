/**
 * DayPopup.js
 * A small card for one day: what is on it, and a line to add a task or a
 * special day. Opens from a day on the layouts, the date, or the + button.
 */

import { spokeAt } from '../components/Tooltip.js';
import { describePeriod } from '../utils/periodUtils.js';
import { getDateInfo } from '../utils/dateUtils.js';
import { throwConfetti } from './confetti.js';
import { format } from '../jar/reminders.js';

const COMING_UP = 3;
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
    this.at = null; // where the click that opened it was
    this.editing = null; // id of the entry in the form, if not a new one

    this.button = element('button', { id: 'add-btn', type: 'button', title: 'Add a task or special day' });
    this.button.setAttribute('aria-label', 'Add a task or special day');
    this.button.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

    this.card = element('div', { id: 'day-popup', hidden: true });
    this.card.setAttribute('role', 'dialog');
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
          <label>On <input id="day-move" type="date" aria-label="Move to date"></label>
          <button type="button" class="day-cancel">Cancel</button>
        </div>
        <div class="day-options" data-for="task">
          <label>Remind me at <input id="day-time" type="time"></label>
          <small>Optional. Shows in the bell then, or the next time you open a tab.</small>
        </div>
        <div class="day-options" data-for="special" hidden>
          <label><input id="day-yearly" type="checkbox" checked> Every year</label>
          <label><input id="day-celebrate" type="checkbox" checked> Celebration on the day</label>
        </div>
      </form>
      <div class="day-coming"></div>`;
    document.getElementById('app').append(this.button, this.card);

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
    this.form.addEventListener('change', () => this.options());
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
    document.addEventListener('pointerdown', (e) => {
      const inside = [this.card, this.button, this.container].some((node) => node.contains(e.target));
      if (!inside && e.target.id !== 'date-display' && !e.target.closest?.('#date-display')) this.close();
    });
    document.addEventListener('keydown', (e) => e.key === 'Escape' && this.close());
    dates.onChange(() => { if (!this.card.hidden) this.render(); });
    this.options();
  }

  pick(event) {
    const svg = this.container.querySelector('.circular-calendar-svg');
    const target = svg ? spokeAt(event, svg) : event.target.closest('[data-period]');
    if (!target) {
      this.close();
      return;
    }
    const period = svg ? 'day' : target.dataset.period;
    const { year, first, last } = describePeriod(period, Number(svg ? target.dataset.day : target.dataset.index));
    // A week or month opens on today if it holds today, else on its first day
    const today = getDateInfo().dayOfYear;
    const day = today >= first && today <= last ? today : first;
    this.open(format(new Date(year, 0, day, 12)), { x: event.clientX, y: event.clientY });
  }

  open(date = format(new Date()), at = null) {
    this.at = at;
    this.card.hidden = false;
    document.body.classList.add('day-open');
    this.show(date);
    // Not on phones, where it would bring the keyboard up over the card
    if (window.matchMedia('(pointer: fine)').matches) this.name.focus({ preventScroll: true });
  }

  close() {
    this.card.hidden = true;
    document.body.classList.remove('day-open');
    this.reset();
  }

  // Beside the day that was clicked, else under the + button
  place(at) {
    this.card.style.left = this.card.style.top = this.card.style.right = '';
    if (this.card.hidden) return;
    if (!at || window.innerWidth <= 600) return;
    const { offsetWidth: width, offsetHeight: height } = this.card;
    const left = at.x + 24 + width > window.innerWidth - 12 ? at.x - width - 24 : at.x + 24;
    this.card.style.left = `${Math.max(12, left)}px`;
    this.card.style.right = 'auto';
    this.card.style.top = `${Math.max(12, Math.min(at.y - 80, window.innerHeight - height - 12))}px`;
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
    this.card.querySelectorAll('.day-options').forEach((row) => {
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
    this.move.value = this.date;
    this.time.value = event.time || '';
    this.card.querySelector('#day-yearly').checked = event.task || Boolean(event.yearly);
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
    this.card.querySelector('#day-yearly').checked = true;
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
      yearly: !task && this.card.querySelector('#day-yearly').checked,
      confetti: !task && this.card.querySelector('#day-celebrate').checked
    };
    const item = this.editing ? this.dates.edit(this.editing, fields) : this.dates.add(fields);
    if (this.editing) {
      this.reset();
      // Follow it, if it moved to another day
      this.show(fields.date);
    }
    this.name.value = '';
    this.time.value = '';
    if (item) this.onAdd(item);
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
    // It may have grown or shrunk, so keep it on screen
    this.place(this.at);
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
      box.addEventListener('change', () => this.dates.setDone(event.id, box.checked));
      item.append(box, label);
      if (event.time) item.append(element('small', { textContent: clock(event.time) }));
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
      if (event.yearly) item.append(element('small', { textContent: 'Every year' }));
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
