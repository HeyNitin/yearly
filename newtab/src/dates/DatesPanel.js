/**
 * DatesPanel.js
 * The Dates tab in Settings: add your own, remove any, bring festivals back.
 */

import { getDateInfo } from '../utils/dateUtils.js';

export class DatesPanel {
  constructor(dates) {
    this.dates = dates;
    this.form = document.getElementById('date-form');
    this.name = document.getElementById('date-name');
    this.date = document.getElementById('date-value');
    this.yearly = document.getElementById('date-yearly');
    this.confetti = document.getElementById('date-confetti');
    this.festivalsToggle = document.getElementById('festivals-on');
    this.confettiToggle = document.getElementById('confetti-on');
    this.mineList = document.getElementById('my-dates');
    this.festivalList = document.getElementById('festival-dates');
    this.restore = document.getElementById('festivals-restore');
    this.heading = document.getElementById('festivals-heading');

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = this.name.value.trim();
      if (!name || !this.date.value) return;
      this.dates.add({ name, date: this.date.value, yearly: this.yearly.checked, confetti: this.confetti?.checked ?? true });
      this.form.reset();
    });
    this.festivalsToggle.addEventListener('change',
      () => this.dates.setFestivalsOn(this.festivalsToggle.checked));
    // Optional: a cached older page may not have this switch
    this.confettiToggle?.addEventListener('change',
      () => this.dates.setConfettiOn(this.confettiToggle.checked));
    this.restore.addEventListener('click', () => this.dates.restoreFestivals());

    dates.onChange(() => this.render());
    this.render();
  }

  render() {
    // Moving festivals are listed from 2027, so show that year while it is ahead
    const year = Math.max(getDateInfo().year, 2027);
    const events = this.dates.eventsFor(year);

    this.festivalsToggle.checked = this.dates.festivalsOn;
    if (this.confettiToggle) this.confettiToggle.checked = this.dates.confettiOn;
    // The per-date choice means nothing while all confetti is off
    if (this.confetti) this.confetti.disabled = !this.dates.confettiOn;
    this.heading.textContent = `Festivals and holidays ${year}`;
    this.restore.hidden = !this.dates.festivalsOn || this.dates.removed.length === 0;
    this.restore.textContent = `Restore removed (${this.dates.removed.length})`;

    // Your list shows every date you added, whatever its year
    const mine = this.dates.mine
      .map((event) => ({ ...event, kind: 'mine' }))
      .sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));
    this.fill(this.mineList, mine, 'Nothing added yet.');
    this.fill(this.festivalList, events.filter(({ kind }) => kind === 'festival'),
      this.dates.festivalsOn ? 'All removed.' : 'Turned off.');
  }

  fill(list, events, emptyText) {
    list.replaceChildren(...events.map((event) => {
      const [year, month, day] = event.date.split('-').map(Number);
      const when = new Date(year, month - 1, day).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(event.kind === 'mine' && !event.yearly ? { year: 'numeric' } : {})
      });

      const item = document.createElement('li');
      const dateLabel = document.createElement('span');
      dateLabel.className = 'date-when';
      dateLabel.textContent = when;
      const label = document.createElement('span');
      label.className = 'date-name';
      label.textContent = event.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${event.name}`);
      remove.addEventListener('click', () => this.dates.remove(event));
      item.append(dateLabel, label, remove);
      return item;
    }));

    if (!events.length) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = emptyText;
      list.append(empty);
    }
  }
}
