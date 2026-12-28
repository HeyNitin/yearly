/**
 * DateBook.js
 * One list of marked dates: the festivals that come added, plus your own.
 * Either kind can be removed.
 */

import { getFestivals, QUIET } from './festivals.js';
import { getRegion } from '../utils/dateUtils.js';

export class DateBook {
  constructor(store) {
    this.store = store;
    this.mine = []; // { id, name, date: 'YYYY-MM-DD', yearly, confetti }
    this.removed = []; // festival ids
    this.festivalsOn = false;
    this.confettiOn = true;
    this.festivalConfetti = {}; // festival id -> choice, where changed
    this.listeners = [];
  }

  init({ myDates, removedFestivals, festivalsOn, confettiOn, festivalConfetti }) {
    this.festivalConfetti = festivalConfetti ?? {};
    this.confettiOn = confettiOn ?? true;
    this.mine = myDates;
    this.removed = removedFestivals;
    // Until chosen, festivals are on for South Asian time zones only
    this.festivalsOn = festivalsOn ?? getRegion() === 'south-asia';
    this.changed();
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  changed() {
    this.listeners.forEach((listener) => listener());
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
      .sort((a, b) => a.day - b.day);
  }

  add({ name, date, yearly, confetti }) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.mine = [...this.mine, { id, name, date, yearly, confetti }];
    this.store.setMyDates(this.mine);
    this.changed();
  }

  remove(event) {
    if (event.kind === 'mine') {
      this.mine = this.mine.filter(({ id }) => id !== event.id);
      this.store.setMyDates(this.mine);
    } else {
      this.setRemoved([...this.removed, event.id]);
    }
    this.changed();
  }

  confettiFor(event) {
    if (event.kind === 'mine') return event.confetti !== false;
    return this.festivalConfetti[event.id] ?? !QUIET.includes(event.id);
  }

  setEventConfetti(event, on) {
    if (event.kind === 'mine') {
      this.mine = this.mine.map((mine) => (mine.id === event.id ? { ...mine, confetti: on } : mine));
      this.store.setMyDates(this.mine);
    } else {
      this.festivalConfetti = { ...this.festivalConfetti, [event.id]: on };
      this.store.setFestivalConfetti(this.festivalConfetti);
    }
    this.changed();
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
}

// null for dates that don't exist that year (29 February)
const dayNumber = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  const noon = new Date(year, month - 1, day, 12);
  if (noon.getMonth() !== month - 1) return null;
  return Math.round((noon - new Date(year, 0, 1, 12)) / 86400000) + 1;
};
