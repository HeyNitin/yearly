/**
 * JarSettings.js
 * The Memory Jar tab in Settings: reminders, slip count and delete all.
 */

import { MAX_NAME } from './categories.js';

export class JarSettings {
  constructor(book) {
    this.book = book;
    this.on = document.getElementById('jar-reminders-on');
    this.every = [...document.getElementById('jar-every').querySelectorAll('input')];
    this.dayPicks = document.getElementById('jar-days');
    this.slotBox = document.getElementById('jar-slots');
    this.dayBox = document.getElementById('jar-weekday-row');
    this.weekday = document.getElementById('jar-weekday');
    this.monthHint = document.getElementById('jar-month-hint');
    this.total = document.getElementById('jar-total');
    this.result = document.getElementById('jar-result');
    this.clear = document.getElementById('jar-clear');
    this.confirm = document.getElementById('jar-clear-confirm');
    this.list = document.getElementById('jar-category-list');
    const slots = [...this.slotBox.querySelectorAll('input')];

    this.on.addEventListener('change', () => book.setReminders({ on: this.on.checked }));
    this.every.forEach((input) => input.addEventListener('change',
      () => book.setReminders({ every: input.value })));
    const days = [...this.dayPicks.querySelectorAll('input')];
    days.forEach((box) => box.addEventListener('change', () =>
      book.setReminders({ days: days.filter((d) => d.checked).map((d) => Number(d.value)) })));
    this.weekday.addEventListener('change', () => book.setReminders({ weekday: Number(this.weekday.value) }));
    slots.forEach((box) => box.addEventListener('change', () =>
      book.setReminders({ slots: slots.filter((s) => s.checked).map((s) => s.value) })));

    this.clear.addEventListener('click', () => this.ask(true));
    document.getElementById('jar-clear-no').addEventListener('click', () => this.ask(false));
    document.getElementById('jar-clear-yes').addEventListener('click', async () => {
      await book.clear();
      this.ask(false);
      this.result.textContent = 'All slips deleted.';
    });

    book.onChange(() => this.render());
    this.render();
  }

  // Rows are kept and updated, so the field being used is not replaced
  renderCategories() {
    const choices = this.book.choices();
    const rows = new Map([...this.list.children].map((row) => [row.dataset.id, row]));
    choices.forEach(({ id, name, color, builtIn }) => {
      const row = rows.get(id) || this.row(id, builtIn);
      rows.delete(id);
      const [picker, field] = row.querySelectorAll('input');
      if (document.activeElement !== picker) picker.value = color;
      if (document.activeElement !== field) field.value = name;
      picker.setAttribute('aria-label', `Colour of ${name}`);
      field.setAttribute('aria-label', `Name of ${name}`);
      if (!row.isConnected) this.list.append(row);
    });
    rows.forEach((row) => row.remove());
  }

  row(id, builtIn) {
    const row = document.createElement('li');
    row.dataset.id = id;
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.addEventListener('change', () => this.book.editCategory(id, { color: picker.value }));
    const field = document.createElement('input');
    field.type = 'text';
    field.maxLength = MAX_NAME;
    field.addEventListener('change', async () => {
      await this.book.editCategory(id, { name: field.value });
      field.value = this.book.category(id).name;
    });
    row.append(picker, field);
    if (!builtIn) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.addEventListener('click', () => this.book.editCategory(id, { hidden: true }));
      row.append(remove);
    }
    return row;
  }

  render() {
    this.renderCategories();
    const { on, every, slots, weekday } = this.book.reminders;
    this.on.checked = on;
    this.every.forEach((input) => {
      input.checked = input.value === every;
      input.disabled = !on;
    });
    this.dayPicks.querySelectorAll('input').forEach((box) => {
      box.checked = this.book.reminders.days.includes(Number(box.value));
      box.disabled = !on;
    });
    this.dayPicks.hidden = every !== 'days';
    this.weekday.value = String(weekday);
    this.slotBox.querySelectorAll('input').forEach((box) => {
      box.checked = slots.includes(box.value);
      box.disabled = !on;
    });
    this.slotBox.hidden = every !== 'daily' && every !== 'days';
    this.dayBox.hidden = every !== 'weekly';
    this.monthHint.hidden = every !== 'monthly';
    const total = this.book.notes.length;
    this.total.textContent = total === 1 ? '1 sealed slip saved in this browser.' : `${total} sealed slips saved in this browser.`;
    this.clear.disabled = total === 0;
  }

  ask(asking) {
    this.confirm.hidden = !asking;
    this.clear.hidden = asking;
  }
}
