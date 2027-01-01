/**
 * JarBook.js
 * The notes and reminder settings. Every change reads what is saved first, so
 * two open tabs cannot overwrite each other's notes.
 */

import { storage } from '../core/storage.js';
import { DEFAULTS, noteDay } from './reminders.js';

const KEYS = ['jarNotes', 'jarDraft', 'jarReminders', 'jarNudge', 'jarAsked', 'jarRemoved'];
const ASKED_KEPT = 30;
export const MAX_LENGTH = 500;

// The first jar is 2027's, so slips written in the last days of 2026 go in it
export const jarYear = (day) => Math.max(2027, Number(day.slice(0, 4)));

export class JarBook {
  constructor() {
    this.notes = []; // { id, day: 'YYYY-MM-DD', text }
    this.draft = '';
    this.reminders = DEFAULTS;
    this.nudge = null; // { key }, the last reminder announced
    this.asked = []; // days a reminder was announced
    this.removed = []; // ids of deleted slips, so a backup can't bring them back
    this.listeners = [];
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  load() {
    return new Promise((resolve) => {
      storage.get(KEYS, ({ jarNotes, jarDraft, jarReminders, jarNudge, jarAsked, jarRemoved }) => {
        this.notes = jarNotes || [];
        this.draft = jarDraft || '';
        this.reminders = { ...DEFAULTS, ...jarReminders };
        this.nudge = jarNudge || null;
        this.asked = jarAsked || [];
        this.removed = jarRemoved || [];
        this.listeners.forEach((listener) => listener());
        resolve();
      });
    });
  }

  // Rejects if the browser could not save, so no note is lost silently
  save(values) {
    return new Promise((resolve, reject) => {
      storage.set(values, () => {
        const error = globalThis.chrome?.runtime?.lastError;
        if (error) reject(new Error(error.message));
        else resolve();
      });
    });
  }

  async change(edit) {
    await this.load();
    const notes = edit(this.notes);
    const kept = new Set(notes.map(({ id }) => id));
    const gone = this.notes.map(({ id }) => id).filter((id) => !kept.has(id));
    const removed = [...new Set([...this.removed, ...gone])].filter((id) => !kept.has(id));
    await this.save({ jarNotes: notes, jarRemoved: removed });
    this.notes = notes;
    this.removed = removed;
    this.listeners.forEach((listener) => listener());
  }

  async add(text) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const note = { id, day: noteDay(new Date()), text: text.trim().slice(0, MAX_LENGTH) };
    await this.change((notes) => [...notes, note]);
    this.setDraft('');
    return note;
  }

  remove(id) {
    return this.change((notes) => notes.filter((note) => note.id !== id));
  }

  clear() {
    return this.change(() => []);
  }

  // How many slips are in this year's jar
  count() {
    const year = jarYear(noteDay(new Date()));
    return this.notes.filter(({ day }) => jarYear(day) === year).length;
  }

  setDraft(draft) {
    this.draft = draft;
    this.save({ jarDraft: draft }).catch(() => {});
  }

  setReminders(changes) {
    this.reminders = { ...this.reminders, ...changes };
    this.save({ jarReminders: this.reminders }).catch(() => {});
    this.listeners.forEach((listener) => listener());
  }

  // Remembers a reminder was announced, so it opens once and stays in history
  announced(key) {
    if (this.nudge?.key === key) return;
    const day = key.split(':')[0];
    this.nudge = { key };
    this.asked = [...this.asked.filter((other) => other !== day), day].slice(-ASKED_KEPT);
    this.save({ jarNudge: this.nudge, jarAsked: this.asked }).catch(() => {});
  }

  // Scrambled so it can't be read at a glance. This is not encryption.
  // Which slips are in and which were removed
  mark() {
    return [...this.notes.map(({ id }) => id), '|', ...this.removed].join();
  }

  export() {
    const bytes = new TextEncoder().encode(JSON.stringify(this.notes)).map((byte) => byte ^ 0x5a);
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return JSON.stringify({ app: 'yearly', memoryJar: 1, slips: btoa(binary), removed: this.removed });
  }

  // Reads a backup, from a file or from Drive
  read(text) {
    const file = JSON.parse(text);
    if (file.app !== 'yearly' || file.memoryJar !== 1) throw new Error('Not a Memory Jar file');
    const bytes = Uint8Array.from(atob(file.slips), (char) => char.charCodeAt(0) ^ 0x5a);
    const notes = JSON.parse(new TextDecoder().decode(bytes)).filter((note) =>
      typeof note?.id === 'string' && typeof note.text === 'string' && /^\d{4}-\d\d-\d\d$/.test(note.day));
    return { notes, removed: Array.isArray(file.removed) ? file.removed : [] };
  }

  // Adds what an imported file has and this jar doesn't, including slips
  // deleted earlier. Returns how many were added.
  async import(text) {
    const incoming = this.read(text).notes;
    let added = 0;
    await this.change((notes) => {
      const have = new Set(notes.map(({ id }) => id));
      const fresh = incoming.filter(({ id }) => !have.has(id));
      added = fresh.length;
      return [...notes, ...fresh];
    });
    return added;
  }

  // Joins the Drive backup with this jar. A slip deleted on either side stays deleted.
  async merge(text) {
    const backup = this.read(text);
    await this.load();
    const removed = new Set([...this.removed, ...backup.removed]);
    this.removed = [...removed];
    await this.save({ jarRemoved: this.removed });
    await this.change((notes) => {
      const have = new Set(notes.map(({ id }) => id));
      return [...notes, ...backup.notes.filter(({ id }) => !have.has(id))]
        .filter(({ id }) => !removed.has(id));
    });
  }
}
