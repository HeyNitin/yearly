/**
 * NewYear.js
 * The "2027 has begun" screen. It appears once in the first week of January
 * and asks for one word or goal, which then sits under the date all year.
 * Add ?newyear to the address to preview it on any day; previews are not saved.
 */

import { getDateInfo, getLeapYearInfo } from '../utils/dateUtils.js';

const FIRST_YEAR = 2027;
const LAST_DAY = 7; // of January

export class NewYear {
  constructor(store) {
    this.store = store;
    this.preview = new URLSearchParams(location.search).has('newyear');
    this.seen = null;
    this.word = null; // { year, text }
    this.screen = null;

    this.wordButton = document.getElementById('year-word');
    this.wordButton.addEventListener('click', () => this.show(this.word.year));
  }

  init({ newYearSeen, yearWord }) {
    this.seen = newYearSeen;
    this.word = yearWord;
    this.ready = true;

    if (this.preview) {
      const now = new Date();
      this.show(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear());
    }
  }

  // Called on every tick, so a tab left open over midnight gets the screen too
  check({ year, dayOfYear }) {
    if (!this.ready) return;
    this.renderWord(year);

    if (year >= FIRST_YEAR && dayOfYear <= LAST_DAY && this.seen !== year && !this.screen) {
      this.show(year);
    }
  }

  renderWord(year) {
    const visible = Boolean(this.word?.text) && (this.preview || this.word.year === year);
    if (this.wordButton.hidden === visible) this.wordButton.hidden = !visible;
    if (visible && this.wordButton.textContent !== this.word.text) {
      this.wordButton.textContent = this.word.text;
    }
  }

  show(year) {
    if (this.screen) return;

    const now = getDateInfo();
    const daysLeft = year === now.year
      ? now.totalDays - now.dayOfYear + 1
      : getLeapYearInfo(year).totalDays;

    const screen = document.createElement('div');
    screen.className = 'new-year';
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    screen.innerHTML = `
      <form class="new-year-content">
        <h1></h1>
        <p class="new-year-days"></p>
        <label for="new-year-word">One word or goal for the year</label>
        <input id="new-year-word" type="text" maxlength="40" autocomplete="off">
        <div class="new-year-actions">
          <button type="button" class="new-year-skip">Skip</button>
          <button type="submit" class="new-year-save">Save</button>
        </div>
      </form>
    `;
    screen.querySelector('h1').textContent = `${year} has begun`;
    screen.querySelector('.new-year-days').textContent = `${daysLeft} days ahead of you.`;

    const input = screen.querySelector('input');
    input.value = this.word?.year === year ? this.word.text : '';

    screen.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.close(year, input.value.trim());
    });
    screen.querySelector('.new-year-skip').addEventListener('click', () => this.close(year));
    screen.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close(year);
    });

    document.body.appendChild(screen);
    this.screen = screen;
    input.focus();
  }

  // text is undefined when skipped, which keeps any word saved earlier
  close(year, text) {
    this.screen.remove();
    this.screen = null;
    this.seen = year;

    if (text !== undefined) this.word = { year, text };
    if (!this.preview) {
      this.store.setNewYearSeen(year);
      if (text !== undefined) this.store.setYearWord(this.word);
    }
    this.renderWord(getDateInfo().year);
  }
}
