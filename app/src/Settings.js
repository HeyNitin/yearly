/**
 * Settings.js
 * The settings page: backup, reminders, categories and delete all.
 */

import { driveEmail, forgetEmail } from './chrome.js';
import { MAX_NAME, DEFAULT_CATEGORIES, SWATCHES } from '../../newtab/src/jar/categories.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const COLORS = [...DEFAULT_CATEGORIES.map(({ color }) => color), ...SWATCHES];
const HINTS = { weekly: 'At 8:30 pm that day.', monthly: 'At 8:30 pm on the last day of each month.' };

const byId = (id) => document.getElementById(id);

export class Settings {
  constructor(book, sync, { remind }) {
    this.book = book;
    this.sync = sync;
    this.remind = remind;
    this.page = byId('settings');
    byId('settings-open').addEventListener('click', () => this.open());
    byId('settings-close').addEventListener('click', () => this.back());
    this.initReminders();
    this.initDrive();
    this.initClear();
    book.onChange(() => this.render());
    sync.onChange(async () => {
      this.email = await driveEmail().catch(() => '');
      this.render();
    });
    this.render();
  }

  open() {
    this.page.hidden = false;
    this.page.scrollTo(0, 0);
    byId('clear-result').textContent = '';
    byId('remind-blocked').hidden = true;
    byId('settings-close').focus();
  }

  // True if there was something to close
  back() {
    if (this.page.hidden) return false;
    document.activeElement?.blur();
    this.askClear(false);
    this.page.hidden = true;
    return true;
  }

  initReminders() {
    const { book } = this;
    byId('remind-on').addEventListener('change', async ({ target }) => {
      const on = target.checked;
      if (!on) {
        book.setReminders({ on: false });
        return;
      }
      byId('remind-blocked').hidden = await this.remind();
      this.render();
    });
    byId('remind-every').addEventListener('change', ({ target }) => book.setReminders({ every: target.value }));
    const slots = [...byId('remind-slots').querySelectorAll('input')];
    slots.forEach((box) => box.addEventListener('change', () => {
      const chosen = slots.filter(({ checked }) => checked).map(({ value }) => value);
      // At least one time, or it would say "on" and never ask
      if (chosen.length) book.setReminders({ slots: chosen });
      else box.checked = true;
    }));
    byId('remind-days').append(...DAYS.map((name, day) => {
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = day;
      const text = document.createElement('span');
      text.textContent = name;
      label.append(box, text);
      box.addEventListener('change', () => this.pickDay(day, box.checked));
      return label;
    }));
  }

  // Weekly asks on one day, so picking another moves it
  pickDay(day, on) {
    const { every, days } = this.book.reminders;
    if (every === 'weekly') this.book.setReminders({ weekday: day });
    else {
      const chosen = on ? [...days, day].sort() : days.filter((other) => other !== day);
      if (chosen.length) this.book.setReminders({ days: chosen });
      else this.render();
    }
  }

  initDrive() {
    const connect = byId('drive-connect');
    connect.addEventListener('click', async () => {
      connect.disabled = true;
      const done = await this.connect();
      connect.disabled = false;
      if (!done) byId('drive-status').textContent = 'Google sign-in was not completed.';
    });
    // Only this phone stops. Taking away Google's permission as well would also
    // stop the backup in the browser extension, which shares it.
    byId('drive-stop').addEventListener('click', async () => {
      await forgetEmail().catch(() => {});
      this.sync.save({ on: false, failed: false });
    });
  }

  // "Try again" first uses the account already chosen, and asks only if that fails
  async connect() {
    if (this.sync.state.on) {
      await this.sync.sync();
      if (!this.sync.state.failed) return true;
      const allowed = await new Promise((resolve) =>
        chrome.identity.getAuthToken({ interactive: false }, (token) => resolve(Boolean(token))));
      if (allowed) return true; // signed in, so it was the connection: the status says so
    }
    return this.sync.connect();
  }

  initClear() {
    byId('clear').addEventListener('click', () => this.askClear(true));
    byId('clear-no').addEventListener('click', () => this.askClear(false));
    byId('clear-yes').addEventListener('click', async () => {
      await this.book.clear();
      this.askClear(false);
      byId('clear-result').textContent = 'All slips deleted.';
    });
  }

  askClear(asking) {
    byId('clear-confirm').hidden = !asking;
    byId('clear').hidden = asking;
    byId('clear-warning').textContent = this.sync.state.on
      ? 'This can’t be undone. They are also deleted from your Google Drive backup, and from Yearly in your browser if it uses the same backup.'
      : 'This can’t be undone.';
  }

  render() {
    this.renderDrive();
    this.renderReminders();
    this.renderCategories();
    const total = this.book.notes.length;
    byId('slip-total').textContent = total === 1 ? '1 sealed slip on this phone.' : `${total} sealed slips on this phone.`;
    byId('clear').disabled = total === 0;
  }

  renderDrive() {
    const { on, at, failed } = this.sync.state;
    byId('drive-connect').hidden = on && !failed;
    byId('drive-connect').textContent = on ? 'Try again' : 'Back up to Google Drive';
    byId('drive-stop').hidden = !on;
    let status = 'Your slips are only on this phone. Back them up to a hidden folder in your own Google Drive, so a lost phone doesn’t lose the year. If you use Yearly in your browser, choose the same Google account there and both share one jar.';
    if (on && failed) status = 'The last backup didn’t reach Google Drive.';
    else if (on) status = at ? `Backed up${this.email ? ` to ${this.email}` : ''} on ${new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Backing up…';
    byId('drive-status').textContent = status;
    const note = document.querySelector('.jar-backup-note');
    note.hidden = on && !failed;
  }

  renderReminders() {
    const { on, every, slots, days, weekday } = this.book.reminders;
    byId('remind-on').checked = on;
    byId('remind-options').hidden = !on;
    byId('remind-every').querySelectorAll('input').forEach((input) => { input.checked = input.value === every; });
    byId('remind-slots').hidden = every !== 'daily' && every !== 'days';
    byId('remind-slots').querySelectorAll('input').forEach((box) => { box.checked = slots.includes(box.value); });
    byId('remind-days').hidden = every !== 'days' && every !== 'weekly';
    byId('remind-days').querySelectorAll('input').forEach((box) => {
      const day = Number(box.value);
      box.checked = every === 'weekly' ? day === weekday : days.includes(day);
    });
    byId('remind-hint').textContent = HINTS[every] || 'You won’t be asked on a day you’ve already written.';
  }

  // Rows are kept and updated, so the field being typed in is not replaced
  renderCategories() {
    const list = byId('category-list');
    const rows = new Map([...list.children].map((row) => [row.dataset.id, row]));
    this.book.choices().forEach(({ id, name, color, builtIn }) => {
      const row = rows.get(id) || this.row(id, builtIn);
      rows.delete(id);
      const field = row.querySelector('input');
      if (document.activeElement !== field) field.value = name;
      field.setAttribute('aria-label', `Name of ${name}`);
      const dot = row.querySelector('.dot');
      dot.style.setProperty('--chip', color);
      dot.setAttribute('aria-label', `Change the colour of ${name}`);
      if (!row.isConnected) list.append(row);
    });
    rows.forEach((row) => row.remove());
  }

  row(id, builtIn) {
    const row = document.createElement('li');
    row.dataset.id = id;
    const button = (className, text = '') => {
      const made = document.createElement('button');
      made.type = 'button';
      made.className = className;
      made.textContent = text;
      return made;
    };
    const dot = button('dot');
    const field = document.createElement('input');
    field.type = 'text';
    field.maxLength = MAX_NAME;
    field.addEventListener('change', async () => {
      await this.book.editCategory(id, { name: field.value });
      field.value = this.book.category(id).name;
    });
    const colors = document.createElement('div');
    colors.className = 'colors';
    colors.hidden = true;
    colors.append(...COLORS.map((color) => {
      const swatch = button('dot');
      swatch.style.setProperty('--chip', color);
      swatch.setAttribute('aria-label', `Colour ${color}`);
      swatch.addEventListener('click', async () => {
        await this.book.editCategory(id, { color });
        colors.hidden = true;
      });
      return swatch;
    }));
    dot.addEventListener('click', () => { colors.hidden = !colors.hidden; });
    row.append(dot, field);
    if (!builtIn) {
      const remove = button('remove', 'Remove');
      remove.addEventListener('click', () => this.book.editCategory(id, { hidden: true }));
      row.append(remove);
    }
    row.append(colors);
    return row;
  }
}
