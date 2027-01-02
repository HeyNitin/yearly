/**
 * Celebration.js
 * On a marked day, says "Today is …" under the date and celebrates the
 * first time the page is opened that day. Click the line to see it again.
 */

import { celebrate, effectsFor } from './effects.js';
import { greetingFor } from './festivals.js';

const NEW_YEAR = "New Year's Day";

export class Celebration {
  constructor(store, dates) {
    this.store = store;
    this.dates = dates;
    this.line = document.getElementById('today-line');
    // Previews (?on=) play every time and save nothing
    this.dry = new URLSearchParams(location.search).has('on');
    this.lastDay = null;
    this.playedOn = null;
    this.info = null;

    this.line.addEventListener('click', () => celebrate(this.info.events));
    dates.onChange(() => { this.lastDay = null; });
  }

  init({ celebratedOn }) {
    this.playedOn = celebratedOn;
  }

  // Called every frame, so an open tab celebrates at midnight too
  check({ year, dayOfYear }) {
    const day = `${year}-${dayOfYear}`;
    if (day !== this.lastDay) {
      this.lastDay = day;
      this.info = this.today(year, dayOfYear);
      this.render();
    }

    // Wait until the tab is actually being looked at
    if (this.info.confetti && this.playedOn !== day && document.visibilityState === 'visible') {
      this.playedOn = day;
      if (!this.dry) this.store.setCelebratedOn(day);
      celebrate(this.info.events);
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
    return { names, greeting: greetingFor(named), events: celebrated, confetti: celebrated.length > 0 && this.dates.confettiOn };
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
