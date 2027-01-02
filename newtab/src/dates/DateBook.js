/**
 * DateBook.js
 * One list of marked dates: the festivals that come added, plus your own
 * special days and tasks. Any of them can be removed.
 */

import { getFestivals, QUIET } from './festivals.js';
import { getRegion } from '../utils/dateUtils.js';
import { storage } from '../core/storage.js';
import { format } from '../jar/reminders.js';
import { cleanDays } from './repeat.js';
import { colorOf, kindOf } from './kinds.js';

export const OWN_BIRTHDAY = 'own-birthday';
export const REPEATS = ['once', 'daily', 'days', 'weekly', 'monthly', 'yearly'];
const DONE_KEPT = 400;

export class DateBook {
  constructor(store) {
    this.store = store;
    // { id, name, date: 'YYYY-MM-DD', repeat, updated } and either
    // confetti (a special day) or task, time: 'HH:MM' or '', done, doneOn.
    // Optional: days [0-6] when repeat is 'days', and type (birthday or
    // anniversary)
    this.mine = [];
    this.gone = []; // ids of your removed entries, so a backup can't bring them back
    this.removed = []; // festival ids
    this.festivalsOn = false;
    this.confettiOn = true;
    this.festivalConfetti = {}; // festival id -> choice, where changed
    this.kindColors = {}; // kind -> '#rrggbb', where changed
    this.birthDate = ''; // your own, 'YYYY-MM-DD'
    this.listeners = [];
    this.queue = Promise.resolve();
  }

  init({ myDates, removedDates, removedFestivals, festivalsOn, confettiOn, festivalConfetti, kindColors, birthDate }) {
    this.birthDate = birthDate || '';
    this.kindColors = kindColors ?? {};
    this.festivalConfetti = festivalConfetti ?? {};
    this.confettiOn = confettiOn ?? true;
    this.mine = myDates;
    this.gone = removedDates ?? [];
    this.removed = removedFestivals;
    // Until chosen, festivals are on for South Asian time zones only
    this.festivalsOn = festivalsOn ?? getRegion() === 'south-asia';
    // Keeps a second open tab up to date
    globalThis.chrome?.storage?.onChanged?.addListener((changes) => {
      if (!changes.myDates && !changes.kindColors) return;
      if (changes.myDates) this.mine = changes.myDates.newValue || [];
      if (changes.kindColors) this.kindColors = changes.kindColors.newValue || {};
      this.changed();
    });
    this.changed();
  }

  setBirthDate(date) {
    this.birthDate = date;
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

    // One entry for each day a repeating one falls on
    const mine = this.mine.flatMap((item) => datesIn(item, year).map((date) =>
      ({ ...item, date, start: item.date, repeat: repeatOf(item), done: isDone(item, date), kind: 'mine' })));

    // Your own birthday, from your date of birth
    const born = this.birthDate && year > Number(this.birthDate.slice(0, 4))
      ? [{ id: OWN_BIRTHDAY, name: 'Your birthday', date: `${year}${this.birthDate.slice(4)}`, kind: 'mine', type: 'birthday', repeat: 'yearly' }]
      : [];

    return [...mine, ...born, ...festivals]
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
    const item = build(id, { ...fields, done: old.done, doneOn: old.doneOn });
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

  // A repeating task is ticked one day at a time
  setDone(id, done, date) {
    const item = this.mine.find((other) => other.id === id);
    if (!item) return null;
    if (repeatOf(item) === 'once') return this.update(id, { done });
    const others = (item.doneOn || []).filter((day) => day !== date);
    return this.update(id, { doneOn: (done ? [...others, date] : others).slice(-DONE_KEPT) });
  }

  // Unfinished tasks whose time has come, oldest first
  dueTasks(now = new Date()) {
    return this.mine.map((item) => latestDue(item, now)).filter((task) => task && !task.done)
      .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`));
  }

  // The colour of an entry of yours, by its kind
  colorFor(event) {
    return colorOf(kindOf(event), this.kindColors);
  }

  setKindColor(kind, color) {
    this.kindColors = { ...this.kindColors, [kind]: color };
    this.store.setKindColors(this.kindColors);
    this.changed();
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

  // Restores from an exported file, and says how many entries came back. One
  // removed since gets a new id, or the next sync would remove it again.
  async import(text) {
    const { incoming } = read(text);
    let added = 0;
    await this.change((items, gone) => {
      const have = new Set(items.map(({ id }) => id));
      const fresh = [];
      incoming.forEach((item) => {
        let { id } = item;
        while (gone.has(id)) id = `${id}-r`;
        if (have.has(id)) return;
        have.add(id);
        fresh.push({ ...item, id });
      });
      added = fresh.length;
      return [...items, ...fresh];
    });
    return added;
  }

  // Joins the Drive backup with this list. The later edit of an entry wins, and
  // one removed on either side stays removed.
  async merge(text) {
    const { incoming, removed } = read(text);
    await this.change((items, gone) => {
      removed.forEach((id) => gone.add(id));
      const all = new Map(items.map((item) => [item.id, item]));
      incoming.forEach((item) => {
        const mine = all.get(item.id);
        if (!mine || (item.updated || 0) > (mine.updated || 0)) all.set(item.id, item);
      });
      return [...all.values()].filter(({ id }) => !gone.has(id));
    });
  }
}

// The entries and removed ids in an exported or Drive file
const read = (text) => {
  const file = JSON.parse(text);
  if (file.app !== 'yearly' || file.dates !== 1 || !Array.isArray(file.items)) throw new Error('Not a dates file');
  return {
    incoming: file.items.filter((item) => typeof item?.id === 'string' &&
      typeof item.name === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.date)),
    removed: Array.isArray(file.removed) ? file.removed : []
  };
};

// A task and a special day keep different things. `yearly` is still saved for
// copies of Yearly that don't know about `repeat`.
const build = (id, { name, date, task = false, time = '', done = false, doneOn = [], repeat = 'once', confetti = false, days = [], type = '' }) => {
  const shared = { id, name, date, repeat, yearly: repeat === 'yearly', updated: Date.now() };
  if (repeat === 'days') shared.days = cleanDays(days);
  if (!task && type) shared.type = type;
  return task
    ? { ...shared, task, time, done: Boolean(done), doneOn }
    : { ...shared, confetti };
};

export const repeatOf = ({ repeat, yearly }) =>
  (REPEATS.includes(repeat) ? repeat : yearly ? 'yearly' : 'once');

const isDone = (item, date) =>
  (repeatOf(item) === 'once' ? Boolean(item.done) : Boolean(item.doneOn?.includes(date)));

const pad = (n) => String(n).padStart(2, '0');

// The days in a year that an entry falls on. A yearly one shows in every year;
// the others start on their own date. Monthly on the 31st uses a month's last day.
export const datesIn = (item, year) => {
  const repeat = repeatOf(item);
  if (repeat === 'yearly') return [`${year}${item.date.slice(4)}`];
  if (repeat === 'once') return item.date.startsWith(`${year}-`) ? [item.date] : [];

  const [startYear, startMonth, startDay] = item.date.split('-').map(Number);
  const start = new Date(startYear, startMonth - 1, startDay, 12);
  const found = [];
  if (repeat === 'monthly') {
    for (let month = 0; month < 12; month++) {
      const day = Math.min(startDay, new Date(year, month + 1, 0).getDate());
      found.push(new Date(year, month, day, 12));
    }
  } else {
    for (let day = new Date(year, 0, 1, 12); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
      const on = repeat === 'daily' || (repeat === 'days'
        ? item.days?.includes(day.getDay())
        : day.getDay() === start.getDay());
      if (on) found.push(new Date(day));
    }
  }
  return found.filter((day) => day >= start)
    .map((day) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`);
};

// The latest day a task fell on, if its time has come. Earlier misses of a
// repeating task are not piled up.
export const latestDue = (item, now = new Date()) => {
  if (!item.task) return null;
  const today = format(now);
  const year = now.getFullYear();
  const date = repeatOf(item) === 'once'
    ? (item.date <= today ? item.date : null)
    : [...datesIn(item, year - 1), ...datesIn(item, year)]
      .filter((day) => day >= item.date && day <= today).sort().at(-1);
  if (!date || (date === today && (item.time || '') > now.toTimeString().slice(0, 5))) return null;
  return { ...item, date, done: isDone(item, date) };
};

// null for dates that don't exist that year (29 February)
const dayNumber = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  const noon = new Date(year, month - 1, day, 12);
  if (noon.getMonth() !== month - 1) return null;
  return Math.round((noon - new Date(year, 0, 1, 12)) / 86400000) + 1;
};
