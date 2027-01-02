/**
 * SettingsBook.js
 * What the backup holds besides slips and dates: your habits, date of birth,
 * word for the year and choices. Each setting keeps the time it was changed so
 * the newer one wins; habits are joined one by one.
 */

import { storage, onStored } from './storage.js';

export const SYNCED = ['birthDate', 'showAge', 'focusThing', 'yearWord', 'yearWordHidden', 'layout', 'theme',
  'monochromeMode', 'precision', 'gridUnit', 'clockUnit', 'ringsLine', 'ringsExtra', 'festivalsOn', 'confettiOn',
  'festivalConfetti', 'removedFestivals', 'kindColors', 'jarReminders'];

const read = (keys) => new Promise((resolve) => storage.get(keys, resolve));
const write = (values) => new Promise((resolve) => storage.set(values, resolve));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const parse = (text) => {
  const file = JSON.parse(text);
  if (file.app !== 'yearly' || file.settings !== 1) throw new Error('Not a settings backup');
  return file;
};

export class SettingsBook {
  constructor() {
    this.values = {};
    this.stamps = {};
    this.habits = [];
    this.gone = [];
    this.listeners = [];
    this.applying = false;
    this.restored = false; // something here was changed by a backup
    onStored((saved) => this.note(saved));
  }

  async load() {
    const saved = await read([...SYNCED, 'syncStamps', 'habits', 'habitsGone']);
    this.stamps = saved.syncStamps || {};
    this.habits = saved.habits || [];
    this.gone = saved.habitsGone || [];
    this.values = Object.fromEntries(SYNCED.filter((key) => saved[key] !== undefined).map((key) => [key, saved[key]]));
  }

  // Remembers when each setting was changed here
  note(saved) {
    if (this.applying) return;
    let changed = false;
    SYNCED.forEach((key) => {
      if (!(key in saved) || same(saved[key], this.values[key])) return;
      this.values[key] = saved[key];
      this.stamps = { ...this.stamps, [key]: Date.now() };
      changed = true;
    });
    if (saved.habits && !same(saved.habits, this.habits)) {
      this.habits = saved.habits;
      changed = true;
    }
    if (saved.habitsGone && !same(saved.habitsGone, this.gone)) {
      this.gone = saved.habitsGone;
      changed = true;
    }
    if (!changed) return;
    storage.set({ syncStamps: this.stamps });
    this.listeners.forEach((listener) => listener());
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  mark() {
    return JSON.stringify([this.stamps, this.habits.map(({ id, updated }) => `${id}:${updated || 0}`), this.gone]);
  }

  export() {
    const values = Object.fromEntries(Object.entries(this.values).map(([key, value]) => [key, { value, at: this.stamps[key] || 0 }]));
    return JSON.stringify({ app: 'yearly', settings: 1, values, habits: this.habits, gone: this.gone });
  }

  // `restore` is a browser that has just been connected, where what is backed
  // up wins over what it started with
  async merge(text, restore = false) {
    const file = parse(text);
    await this.load();
    const next = {};
    const stamps = { ...this.stamps };
    SYNCED.forEach((key) => {
      const entry = file.values?.[key];
      if (!entry || same(entry.value, this.values[key])) return;
      if (restore || this.values[key] === undefined || entry.at > (stamps[key] || 0)) {
        next[key] = entry.value;
        stamps[key] = entry.at;
      }
    });

    const gone = [...new Set([...this.gone, ...(file.gone || [])])];
    const all = new Map(this.habits.map((habit) => [habit.id, habit]));
    (file.habits || []).forEach((habit) => {
      const mine = all.get(habit.id);
      if (!mine || (habit.updated || 0) > (mine.updated || 0)) all.set(habit.id, habit);
    });
    const habits = [...all.values()].filter(({ id }) => !gone.includes(id));

    const changed = Object.keys(next).length > 0 || !same(habits, this.habits);
    if (changed) this.restored = true;
    Object.assign(this.values, next);
    this.stamps = stamps;
    this.habits = habits;
    this.gone = gone;
    this.applying = true;
    try {
      await write({ ...next, syncStamps: stamps, habits, habitsGone: gone });
    } finally {
      this.applying = false;
    }
    window.dispatchEvent(new Event('rings-changed'));
    return changed;
  }
}
