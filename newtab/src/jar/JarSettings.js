/**
 * JarSettings.js
 * The Memory Jar tab in Settings: reminders, backup (a file, or Google Drive) and delete all.
 */

import { format } from './reminders.js';

export class JarSettings {
  constructor(book, sync = null) {
    this.book = book;
    this.on = document.getElementById('jar-reminders-on');
    this.every = document.getElementById('jar-every');
    this.slotBox = document.getElementById('jar-slots');
    this.dayBox = document.getElementById('jar-weekday-row');
    this.weekday = document.getElementById('jar-weekday');
    this.monthHint = document.getElementById('jar-month-hint');
    this.total = document.getElementById('jar-total');
    this.file = document.getElementById('jar-import-file');
    this.result = document.getElementById('jar-result');
    this.clear = document.getElementById('jar-clear');
    this.confirm = document.getElementById('jar-clear-confirm');
    const slots = [...this.slotBox.querySelectorAll('input')];

    this.on.addEventListener('change', () => book.setReminders({ on: this.on.checked }));
    this.every.addEventListener('change', () => book.setReminders({ every: this.every.value }));
    this.weekday.addEventListener('change', () => book.setReminders({ weekday: Number(this.weekday.value) }));
    slots.forEach((box) => box.addEventListener('change', () =>
      book.setReminders({ slots: slots.filter((s) => s.checked).map((s) => s.value) })));

    document.getElementById('jar-export').addEventListener('click', () => this.download());
    document.getElementById('jar-import').addEventListener('click', () => this.file.click());
    this.file.addEventListener('change', () => this.upload());

    this.clear.addEventListener('click', () => this.ask(true));
    document.getElementById('jar-clear-no').addEventListener('click', () => this.ask(false));
    document.getElementById('jar-clear-yes').addEventListener('click', async () => {
      await book.clear();
      this.ask(false);
      this.result.textContent = 'All slips deleted.';
    });

    book.onChange(() => this.render());
    this.render();
    if (sync) this.initDrive(sync);
  }

  render() {
    const { on, every, slots, weekday } = this.book.reminders;
    this.on.checked = on;
    this.every.value = every;
    this.every.disabled = !on;
    this.weekday.value = String(weekday);
    this.slotBox.querySelectorAll('input').forEach((box) => {
      box.checked = slots.includes(box.value);
      box.disabled = !on;
    });
    this.slotBox.hidden = every !== 'daily';
    this.dayBox.hidden = every !== 'weekly';
    this.monthHint.hidden = every !== 'monthly';
    const total = this.book.notes.length;
    this.total.textContent = total === 1 ? '1 sealed slip saved in this browser.' : `${total} sealed slips saved in this browser.`;
    this.clear.disabled = total === 0;
  }

  initDrive(sync) {
    const connect = document.getElementById('drive-connect');
    const stop = document.getElementById('drive-stop');
    const status = document.getElementById('drive-status');
    const note = document.querySelector('.jar-backup-note');
    const noteText = note?.firstChild;
    const where = document.getElementById('jar-where');
    // Only offered once Drive works here, so the web demo never mentions it
    const offText = 'They live only in this browser and are deleted if you remove Yearly. Back up to Google Drive or export a file from ';
    const render = () => {
      const { on, at, failed } = sync.state;
      connect.hidden = on && !failed;
      connect.textContent = on ? 'Sign in again' : 'Back up to Google Drive';
      stop.hidden = !on;
      if (!on) status.textContent = 'Saved in a hidden folder that only Yearly can open.';
      else if (failed) status.textContent = 'The last backup did not reach Drive.';
      else status.textContent = at ? `Backed up ${new Date(at).toLocaleString()}.` : 'Backing up…';
      if (noteText) noteText.textContent = on && !failed ? 'Your slips are backed up to your Google Drive. Manage it ' : offText;
      // A cached page may not have this line yet
      if (where) {
        where.textContent = on && !failed
          ? 'They are saved in this browser and backed up to your Google Drive.'
          : 'They live only in this browser and are deleted if you remove Yearly. Back them up to Google Drive below, or export a file now and then.';
      }
    };
    connect.addEventListener('click', async () => {
      if (!await sync.connect()) status.textContent = 'Google sign-in was not completed.';
    });
    stop.addEventListener('click', () => sync.disconnect());
    sync.onChange(render);
    render();
    document.getElementById('drive-backup').hidden = false;
  }

  ask(asking) {
    this.confirm.hidden = !asking;
    this.clear.hidden = asking;
  }

  download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([this.book.export()], { type: 'application/json' }));
    link.download = `yearly-memory-jar-${format(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async upload() {
    const [file] = this.file.files;
    if (!file) return;
    try {
      const added = await this.book.import(await file.text());
      this.result.textContent = added === 1 ? '1 slip added.' : `${added} slips added.`;
    } catch {
      this.result.textContent = 'That file could not be read as a Memory Jar backup.';
    }
    this.file.value = '';
  }
}
