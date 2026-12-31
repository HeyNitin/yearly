/**
 * JarSync.js
 * Optional backup to Google Drive. Off until connected. Then it syncs after a
 * slip is added or removed, and once a day, which also brings in slips
 * written on another computer.
 */

import { storage } from '../core/storage.js';
import { signIn, signOut, readBackup, writeBackup } from './drive.js';

const DAY_MS = 20 * 3600000;

export class JarSync {
  constructor(book) {
    this.book = book;
    this.state = { on: false, at: 0, mark: '', failed: false };
    this.running = false;
    this.listeners = [];
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  async start() {
    this.state = await new Promise((resolve) =>
      storage.get(['jarSync'], ({ jarSync }) => resolve({ ...this.state, ...jarSync })));
    this.book.onChange(() => this.syncIfNeeded());
    this.changed();
    this.syncIfNeeded();
  }

  // Which slips are in and which were removed
  mark() {
    return [...this.book.notes.map(({ id }) => id), '|', ...this.book.removed].join();
  }

  syncIfNeeded() {
    const { on, at, mark } = this.state;
    if (on && (mark !== this.mark() || Date.now() - at > DAY_MS)) this.sync();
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
      const backup = await readBackup();
      if (backup) await this.book.merge(backup.text);
      const mark = this.mark();
      await writeBackup(backup?.id, this.book.export());
      this.save({ at: Date.now(), mark, failed: false });
    } catch (error) {
      console.warn('Yearly: backup to Drive failed', error);
      this.save({ failed: true });
    } finally {
      this.running = false;
    }
    // A slip added while this was running goes in the next one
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
