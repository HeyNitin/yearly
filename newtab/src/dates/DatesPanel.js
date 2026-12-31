/**
 * DatesPanel.js
 * The Dates tab in Settings: add your own, remove any, bring festivals back.
 */

import { throwConfetti } from './confetti.js';
import { getDateInfo } from '../utils/dateUtils.js';

export class DatesPanel {
  constructor(dates) {
    this.dates = dates;
    this.confirming = null; // the date waiting for "Remove?" to be answered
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

  button(text, ariaLabel, className, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.setAttribute('aria-label', ariaLabel);
    button.addEventListener('click', onClick);
    return button;
  }

  // Ticking it plays the confetti once, so you can see what you chose
  confettiChoice(event) {
    const choice = document.createElement('label');
    choice.className = 'date-confetti';
    choice.title = this.dates.confettiOn ? 'Celebration on the day' : 'All celebrations are turned off';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = this.dates.confettiFor(event);
    box.disabled = !this.dates.confettiOn;
    box.setAttribute('aria-label', `Celebration for ${event.name}`);
    box.addEventListener('change', () => {
      if (box.checked) throwConfetti();
      this.dates.setEventConfetti(event, box.checked);
      this.focus(`Celebration for ${event.name}`);
    });
    choice.append(box, '🎉');
    return choice;
  }

  // Swaps a row between its normal form and "Remove?"
  ask(id, event) {
    this.confirming = id;
    this.render();
    this.focus(id ? `Keep ${event.name}` : `Remove ${event.name}`);
  }

  // Redrawing the list would otherwise lose the keyboard's place
  focus(ariaLabel) {
    [this.mineList, this.festivalList]
      .flatMap((list) => [...list.querySelectorAll('[aria-label]')])
      .find((element) => element.getAttribute('aria-label') === ariaLabel)
      ?.focus({ preventScroll: true });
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
      if (this.confirming === event.id) {
        const question = document.createElement('span');
        question.className = 'date-name';
        question.textContent = `Remove ${event.name}?`;
        item.className = 'confirming';
        item.append(question,
          this.button('Cancel', `Keep ${event.name}`, 'keep', () => this.ask(null, event)),
          this.button('Remove', `Yes, remove ${event.name}`, 'remove', () => {
            this.confirming = null;
            this.dates.remove(event);
          }));
        return item;
      }

      item.append(dateLabel, label, this.confettiChoice(event),
        this.button('Remove', `Remove ${event.name}`, 'remove', () => this.ask(event.id, event)));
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
