/**
 * DatesPanel.js
 * The Dates tab in Settings: remove any, bring festivals back. New ones are
 * added from the day itself (DayPopup.js).
 */

import { celebrate } from './effects.js';
import { repeatLabel } from './repeat.js';
import { KINDS, colorOf, kindOf } from './kinds.js';
import { getDateInfo } from '../utils/dateUtils.js';

export class DatesPanel {
  constructor(dates) {
    this.dates = dates;
    this.confirming = null; // the date waiting for "Remove?" to be answered
    this.festivalsToggle = document.getElementById('festivals-on');
    this.confettiToggle = document.getElementById('confetti-on');
    this.mineList = document.getElementById('my-dates');
    this.festivalList = document.getElementById('festival-dates');
    this.restore = document.getElementById('festivals-restore');
    this.heading = document.getElementById('festivals-heading');
    // Optional: a cached older page may not have the colours
    this.colors = document.getElementById('kind-colors');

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
    this.heading.textContent = `Festivals and holidays ${year}`;
    this.restore.hidden = !this.dates.festivalsOn || this.dates.removed.length === 0;
    this.restore.textContent = `Restore removed (${this.dates.removed.length})`;

    // Your list shows every special day you added, whatever its year. Tasks
    // stay with their day.
    const mine = this.dates.mine
      .filter(({ task }) => !task)
      .map((event) => ({ ...event, kind: 'mine' }))
      .sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));
    this.renderColors();
    this.fill(this.mineList, mine, 'Nothing yet. Click a day, or the + button, to add one.');
    this.fill(this.festivalList, events.filter(({ kind }) => kind === 'festival'),
      this.dates.festivalsOn ? 'All removed.' : 'Turned off.');
  }

  // One colour for each kind, changed here or on a day
  renderColors() {
    this.colors?.replaceChildren(...KINDS.map(({ id, label }) => {
      const chip = document.createElement('label');
      chip.className = 'kind-color';
      const input = document.createElement('input');
      input.type = 'color';
      input.value = colorOf(id, this.dates.kindColors);
      input.setAttribute('aria-label', `Colour for ${label}`);
      input.addEventListener('change', () => this.dates.setKindColor(id, input.value));
      chip.append(input, label);
      return chip;
    }));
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

  // Ticking it plays the celebration once, so you can see what you chose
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
      if (box.checked) celebrate([event]);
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
      const often = event.repeat !== 'yearly' && repeatLabel(event);
      const date = new Date(year, month - 1, day);

      const item = document.createElement('li');
      const dateLabel = document.createElement('span');
      dateLabel.className = 'date-when';
      if (often) {
        dateLabel.textContent = often;
        dateLabel.classList.add('often');
      } else {
        // A small calendar leaf: the month over the day
        const leaf = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
        dateLabel.append(leaf('small', date.toLocaleDateString('en-US', { month: 'short' })), ' ', leaf('b', String(day)));
        if (event.kind === 'mine' && !event.yearly) dateLabel.append(' ', leaf('small', String(year)));
      }
      const color = event.kind === 'mine' ? this.dates.colorFor(event) : 'var(--mark-festival)';
      item.style.setProperty('--row-color', color);
      const label = document.createElement('span');
      label.className = 'date-name';
      label.textContent = event.name;
      if (event.kind === 'mine') {
        const detail = document.createElement('small');
        detail.textContent = KINDS.find(({ id }) => id === kindOf(event)).label;
        label.append(detail);
      }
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
