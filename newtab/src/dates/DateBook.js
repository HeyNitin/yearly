/**
 * DateBook.js
 * One list of marked dates: the festivals that come added, plus your own
 * special days and tasks. Any of them can be removed.
 */

import { getFestivals, QUIET } from './festivals.js';
import { getRegion } from '../utils/dateUtils.js';
import { storage } from '../core/storage.js';

export class DateBook {
  constructor(store) {
    this.store = store;
    // { id, name, date: 'YYYY-MM-DD', updated } and either
    // yearly, confetti (a special day) or task, time: 'HH:MM' or '', done
    this.mine = [];
    this.gone = []; // ids of your removed entries, so a backup can't bring them back
    this.removed = []; // festival ids
    this.festivalsOn = false;
    this.confettiOn = true;
    this.festivalConfetti = {}; // festival id -> choice, where changed
    this.listeners = [];
    this.queue = Promise.resolve();
  }

  init({ myDates, removedDates, removedFestivals, festivalsOn, confettiOn, festivalConfetti }) {
    this.festivalConfetti = festivalConfetti ?? {};
    this.confettiOn = confettiOn ?? true;
    this.mine = myDates;
    this.gone = removedDates ?? [];
    this.removed = removedFestivals;
    // Until chosen, festivals are on for South Asian time zones only
    this.festivalsOn = festivalsOn ?? getRegion() === 'south-asia';
    // Keeps a second open tab up to date
    globalThis.chrome?.storage?.onChanged?.addListener((changes) => {
      if (!changes.myDates) return;
      this.mine = changes.myDates.newValue || [];
      this.changed();
    });
    this.changed();
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  changed() {
    this.listeners.forEach((listener) => listener());
  }

  // Every change reads what is saved first, one at a time, so two open tabs
  // cannot overwrite each other's entries
  change(edit) {
    const run = async () => {
      const saved = await new Promise((resolve) => storage.get(['myDates', 'removedDates'], resolve));
      const before = saved.myDates || [];
      const gone = new Set(saved.removedDates || []);
      const items = edit(before, gone);
      const kept = new Set(items.map(({ id }) => id));
      before.forEach(({ id }) => { if (!kept.has(id)) gone.add(id); });
      this.mine = items;
      this.gone = [...gone];
      storage.set({ myDates: this.mine, removedDates: this.gone });
      this.changed();
    };
    this.queue = this.queue.then(run).catch((error) => console.warn('Yearly: could not save', error));
    return this.queue;
  }

  update(id, changes) {
    return this.change((items) => items.map((item) =>
      (item.id === id ? { ...item, ...changes, updated: Date.now() } : item)));
  }

  // Everything marked in a year, in date order, with its day number
  eventsFor(year) {
    const festivals = this.festivalsOn
      ? getFestivals(year).filter(({ id }) => !this.removed.includes(id))
      : [];

    const mine = this.mine
      .filter(({ date, yearly }) => yearly || date.startsWith(`${year}-`))
      .map((event) => ({ ...event, date: `${year}${event.date.slice(4)}`, kind: 'mine' }));

    return [...mine, ...festivals]
      .map((event) => ({ ...event, day: dayNumber(event.date) }))
      .filter(({ day }) => day !== null)
      .sort((a, b) => a.day - b.day || (a.time || '').localeCompare(b.time || ''));
  }

  add(fields) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const item = build(id, fields);
    this.change((items) => [...items, item]);
    return item;
  }

  // Replaces an entry, which may move it or turn it into the other kind
  edit(id, fields) {
    const old = this.mine.find((item) => item.id === id);
    if (!old) return null;
    const item = build(id, { ...fields, done: old.done });
    this.change((items) => items.map((other) => (other.id === id ? item : other)));
    return item;
  }

  remove(event) {
    if (event.kind === 'mine') {
      this.change((items) => items.filter(({ id }) => id !== event.id));
    } else {
      this.setRemoved([...this.removed, event.id]);
      this.changed();
    }
  }

  setDone(id, done) {
    return this.update(id, { done });
  }

  confettiFor(event) {
    if (event.task) return false;
    if (event.kind === 'mine') return event.confetti !== false;
    return this.festivalConfetti[event.id] ?? !QUIET.includes(event.id);
  }

  setEventConfetti(event, on) {
    if (event.kind === 'mine') {
      this.update(event.id, { confetti: on });
    } else {
      this.festivalConfetti = { ...this.festivalConfetti, [event.id]: on };
      this.store.setFestivalConfetti(this.festivalConfetti);
      this.changed();
    }
  }
  restoreFestivals() {
    this.setRemoved([]);
    this.changed();
  }

  setRemoved(ids) {
    this.removed = ids;
    this.store.setRemovedFestivals(ids);
  }

  setConfettiOn(on) {
    this.confettiOn = on;
    this.store.setConfettiOn(on);
    this.changed();
  }

  setFestivalsOn(on) {
    this.festivalsOn = on;
    this.store.setFestivalsOn(on);
    this.changed();
  }

  // Changes whenever an entry is added, edited or removed
  mark() {
    return [...this.mine.map(({ id, updated }) => `${id}:${updated || 0}`), '|', ...this.gone].join();
  }

  export() {
    return JSON.stringify({ app: 'yearly', dates: 1, items: this.mine, removed: this.gone });
  }

  // Joins the Drive backup with this list. The later edit of an entry wins, and
  // one removed on either side stays removed.
  async merge(text) {
    const file = JSON.parse(text);
    if (file.app !== 'yearly' || file.dates !== 1 || !Array.isArray(file.items)) throw new Error('Not a dates file');
    const incoming = file.items.filter((item) => typeof item?.id === 'string' &&
      typeof item.name === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.date));
    await this.change((items, gone) => {
      (Array.isArray(file.removed) ? file.removed : []).forEach((id) => gone.add(id));
      const all = new Map(items.map((item) => [item.id, item]));
      incoming.forEach((item) => {
        const mine = all.get(item.id);
        if (!mine || (item.updated || 0) > (mine.updated || 0)) all.set(item.id, item);
      });
      return [...all.values()].filter(({ id }) => !gone.has(id));
    });
  }
}

// A task and a special day keep different things
const build = (id, { name, date, task = false, time = '', done = false, yearly = false, confetti = false }) =>
  (task
    ? { id, name, date, task, time, done: Boolean(done), updated: Date.now() }
    : { id, name, date, yearly, confetti, updated: Date.now() });

// null for dates that don't exist that year (29 February)
const dayNumber = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  const noon = new Date(year, month - 1, day, 12);
  if (noon.getMonth() !== month - 1) return null;
  return Math.round((noon - new Date(year, 0, 1, 12)) / 86400000) + 1;
};
