/**
 * Celebration.js
 * On a marked day, says "Today is …" under the date and celebrates the
 * first time the page is opened that day. Festivals and other days play
 * together, then birthdays, then anniversaries. Click the line to see it all
 * again.
 */

import { celebrate, effectsFor, lengthOf } from './effects.js';
import { greetingFor } from './festivals.js';
import { OWN_BIRTHDAY } from './DateBook.js';

const NEW_YEAR = "New Year's Day";
const APART = ['birthday', 'anniversary'];

export class Celebration {
  constructor(store, dates) {
    this.store = store;
    this.dates = dates;
    this.line = document.getElementById('today-line');
    // Previews (?on=) play every time and save nothing
    this.dry = new URLSearchParams(location.search).has('on');
    this.lastDay = null;
    this.playedOn = null;
    // Birthdays and anniversaries already shown, as { day, ids }
    this.parties = { day: '', ids: [] };
    this.info = null;
    this.queue = [];
    this.busyUntil = 0;

    this.line.addEventListener('click', () => {
      this.queue = this.info.cards.map(({ events }) => events).filter((events) => events.length);
      this.busyUntil = 0;
      this.next();
    });
    dates.onChange(() => { this.lastDay = null; });
  }

  init({ celebratedOn, partiesOn }) {
    this.playedOn = celebratedOn;
    if (partiesOn) this.parties = partiesOn;
  }

  // Plays what is next in line, once the one before has finished
  next() {
    if (!this.queue.length || Date.now() < this.busyUntil) return false;
    const events = this.queue.shift();
    this.busyUntil = Date.now() + lengthOf(events);
    celebrate(events);
    return true;
  }

  // Called every frame, so an open tab celebrates at midnight too
  check({ year, dayOfYear }) {
    const day = `${year}-${dayOfYear}`;
    if (day !== this.lastDay) {
      this.lastDay = day;
      this.queue = [];
      this.info = this.today(year, dayOfYear);
      this.render();
    }

    // Wait until the tab is actually being looked at
    if (document.visibilityState !== 'visible' || Date.now() < this.busyUntil) return;
    // Not over an open window: it plays once that is closed
    if (document.querySelector('body.day-open, #share-panel')) return;
    if (this.next() || !this.info.confetti) return;

    const shown = this.parties.day === day ? this.parties.ids : [];
    for (const { id, events } of this.info.cards) {
      const apart = APART.includes(id);
      const due = apart ? events.filter((event) => !shown.includes(event.id)) : this.playedOn === day ? [] : events;
      if (!due.length) continue;
      if (apart) {
        this.parties = { day, ids: [...shown, ...due.map((event) => event.id)] };
        if (!this.dry) this.store.setPartiesOn(this.parties);
      } else {
        this.playedOn = day;
        if (!this.dry) this.store.setCelebratedOn(day);
      }
      this.queue = [due];
      this.next();
      return;
    }
  }

  today(year, dayOfYear) {
    const events = this.dates.eventsFor(year).filter(({ day, task }) => day === dayOfYear && !task);
    const names = events.map(({ name }) => name);
    const named = [...events];
    const celebrated = events.filter((event) => this.dates.confettiFor(event));

    // New Year is celebrated even with festivals turned off, unless removed
    if (dayOfYear === 1 && !names.includes(NEW_YEAR) && !this.dates.removed.includes(NEW_YEAR)) {
      names.push(NEW_YEAR);
      const newYear = { kind: 'festival', id: NEW_YEAR, name: NEW_YEAR };
      named.unshift(newYear);
      if (this.dates.confettiFor(newYear)) celebrated.push(newYear);
    }
    // Festivals and other days share one share picture. Birthdays and
    // anniversaries each get their own, worded just as you wrote them.
    const groupOf = ({ kind, type }) => (kind === 'mine' && APART.includes(type) ? type : 'day');
    const cards = ['day', ...APART].map((id) => {
      const these = named.filter((event) => groupOf(event) === id);
      return {
        id,
        greeting: id === 'day' ? greetingFor(these)
          : these.map((event) => (event.id === OWN_BIRTHDAY ? 'It’s my birthday' : event.name)).join(' · '),
        events: celebrated.filter((event) => groupOf(event) === id)
      };
    }).filter(({ greeting }) => greeting);
    return { names, cards, events: celebrated, confetti: celebrated.length > 0 && this.dates.confettiOn };
  }

  render() {
    const { names, events, confetti } = this.info;
    this.line.hidden = names.length === 0;
    this.line.disabled = !confetti;
    this.line.title = confetti ? 'Celebrate again' : '';
    this.line.textContent = names.length
      ? `Today is ${names.join(' and ')}${confetti ? ` ${effectsFor(events).map(({ icon }) => icon).join('')}` : ''}`
      : '';
  }
}
