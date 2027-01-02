/**
 * BackupSettings.js
 * The Backup & restore tab in Settings: Google Drive, and one file holding the
 * Memory Jar, tasks, special days, habits and settings.
 */

import { format } from '../jar/reminders.js';

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export class BackupSettings {
  constructor(jar, dates, sync = null, settings = null) {
    this.settings = settings;
    this.jar = jar;
    this.dates = dates;
    this.file = document.getElementById('backup-import-file');
    this.result = document.getElementById('backup-result');
    // A cached page may not have this tab yet
    if (!this.file) return;

    document.getElementById('backup-export').addEventListener('click', () => this.download());
    document.getElementById('backup-import').addEventListener('click', () => this.file.click());
    this.file.addEventListener('change', () => this.upload());
    if (sync) this.initDrive(sync);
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
      where.textContent = on && !failed
        ? 'Your slips, tasks, special days, habits and settings, including your date of birth, are saved in this browser and backed up to your Google Drive.'
        : 'Your slips, tasks, special days, habits and settings live only in this browser and are deleted if you remove Yearly.';
    };
    connect.addEventListener('click', async () => {
      if (!await sync.connect()) status.textContent = 'Google sign-in was not completed.';
      // Layout, theme and the rest apply from a fresh page
      else if (this.settings?.restored) location.reload();
    });
    stop.addEventListener('click', () => sync.disconnect());
    sync.onChange(render);
    render();
    document.getElementById('drive-backup').hidden = false;
  }

  export() {
    return JSON.stringify({ app: 'yearly', backup: 1, jar: this.jar.export(), dates: this.dates?.export(), settings: this.settings?.export() });
  }

  async download() {
    await this.settings?.load();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([this.export()], { type: 'application/json' }));
    link.download = `yearly-backup-${format(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async upload() {
    const [file] = this.file.files;
    if (!file) return;
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      // Files exported before 1.4 hold the jar only
      const whole = backup?.app === 'yearly' && backup.backup === 1;
      const slips = await this.jar.import(whole ? backup.jar : text);
      let message = count(slips, 'slip', 'slips');
      if (whole && backup.dates && this.dates) {
        message += ` and ${count(await this.dates.import(backup.dates), 'task or day', 'tasks and days')}`;
      }
      let settings = '';
      if (whole && backup.settings && this.settings) {
        if (await this.settings.merge(backup.settings, true)) {
          settings = ' Your habits and settings are back: open a new tab to see them.';
        }
      }
      this.result.textContent = `${message} added.${settings}`;
    } catch {
      this.result.textContent = 'That file could not be read as a Yearly backup.';
    }
    this.file.value = '';
  }
}
