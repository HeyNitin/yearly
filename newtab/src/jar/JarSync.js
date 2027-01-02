/**
 * JarSync.js
 * Optional backup to Google Drive. Off until connected. Then it syncs the jar
 * and your dates after a change to either, and every few minutes
 * while in use, which also brings in what was written on another computer or in
 * the Memory Jar phone app.
 */

import { storage } from '../core/storage.js';
import { signIn, signOut, readBackup, writeBackup } from './drive.js';

const EVERY_MS = 10 * 60000;

export class JarSync {
  constructor(jar, dates = null, settings = null) {
    // One file each. Every book has mark, merge, export and onChange.
    this.settings = settings;
    this.books = [['memory-jar.json', jar], ['dates.json', dates], ['settings.json', settings]].filter(([, book]) => book);
    this.state = { on: false, at: 0, mark: '', failed: false };
    this.every = EVERY_MS; // the phone app sets its own
    this.running = false;
    this.listeners = [];
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  async start() {
    this.state = await new Promise((resolve) =>
      storage.get(['jarSync'], ({ jarSync }) => resolve({ ...this.state, ...jarSync })));
    this.books.forEach(([, book]) => book.onChange(() => this.syncIfNeeded()));
    this.changed();
    this.syncIfNeeded();
  }

  // Changes whenever a slip or a date does
  mark() {
    return this.books.map(([, book]) => book.mark()).join(';');
  }

  syncIfNeeded() {
    const { on, at, mark } = this.state;
    if (on && (mark !== this.mark() || Date.now() - at > this.every)) this.sync();
  }

  async connect() {
    try {
      await signIn();
    } catch {
      return false;
    }
    this.save({ on: true, mark: '' });
    await this.sync();
    return true;
  }

  async disconnect() {
    this.save({ on: false, failed: false });
    await signOut();
  }

  async sync() {
    if (this.running || !this.state.on) return;
    this.running = true;
    try {
      const backups = [];
      // Nothing sent from here yet: this browser was only just connected
      const restore = !this.state.mark;
      await this.settings?.load();
      for (const [name, book] of this.books) {
        const backup = await readBackup(name);
        if (backup) await book.merge(backup.text, restore);
        backups.push(backup);
      }
      const mark = this.mark();
      for (const [index, [name, book]] of this.books.entries()) {
        const text = book.export();
        if (text !== backups[index]?.text) await writeBackup(name, backups[index]?.id, text);
      }
      this.save({ at: Date.now(), mark, failed: false });
    } catch (error) {
      console.warn('Yearly: backup to Drive failed', error);
      this.save({ failed: true });
    } finally {
      this.running = false;
    }
    // Anything added while this was running goes in the next one
    if (!this.state.failed && this.state.mark !== this.mark()) await this.sync();
  }

  save(changes) {
    this.state = { ...this.state, ...changes };
    storage.set({ jarSync: this.state });
    this.changed();
  }

  changed() {
    this.listeners.forEach((listener) => listener());
  }
}
