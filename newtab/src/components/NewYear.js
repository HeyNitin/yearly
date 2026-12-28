/**
 * NewYear.js
 * The word or goal for the year. It is asked on the "2027 has begun" screen in
 * the first week of January, sits under the date (unless hidden there) and can
 * always be changed in Settings.
 * Add ?newyear to the address to preview it on any day; previews are not saved.
 */

import { getDateInfo, getLeapYearInfo } from '../utils/dateUtils.js';

const FIRST_YEAR = 2027;
const LAST_DAY = 7; // of January

export class NewYear {
  constructor(store) {
    this.store = store;
    this.preview = new URLSearchParams(location.search).has('newyear');
    // Previews and time travel (?on=) don't save the new-year answers
    this.dry = this.preview || new URLSearchParams(location.search).has('on');
    this.seen = null;
    this.word = null; // { year, text }
    this.hidden = false; // under the date only; Settings always has it
    this.screen = null;

    this.line = document.getElementById('year-line');
    this.wordButton = document.getElementById('year-word');
    this.input = document.getElementById('year-word-input');
    this.showToggle = document.getElementById('year-word-show');
    this.heading = document.getElementById('year-word-heading');

    this.wordButton.addEventListener('click', () => this.show(this.targetYear()));
    document.getElementById('year-word-hide')
      .addEventListener('click', () => this.setHidden(true));
    this.showToggle.addEventListener('change', () => this.setHidden(!this.showToggle.checked));
    this.input.addEventListener('input', () => this.setWord(this.targetYear(), this.input.value.trim()));
  }

  // autoShow is off on a first run, where the welcome screen comes first
  init({ newYearSeen, yearWord, yearWordHidden }, { autoShow = true } = {}) {
    this.seen = newYearSeen;
    this.word = yearWord;
    this.hidden = yearWordHidden;
    this.autoShow = autoShow;
    this.ready = true;
    this.render();

    if (this.preview && autoShow) this.show(this.targetYear());
  }

  // The year the word is for: this year, or 2027 while we are still before it
  targetYear() {
    const now = new Date();
    if (this.preview && now.getMonth() === 11) return now.getFullYear() + 1;
    return Math.max(now.getFullYear(), FIRST_YEAR);
  }

  // Called on every tick, so a tab left open over midnight gets the screen too
  check({ year, dayOfYear }) {
    if (!this.ready) return;
    this.render();

    const due = year >= FIRST_YEAR && dayOfYear <= LAST_DAY && this.seen !== year;
    if (due && this.autoShow && !this.screen) this.show(year);
  }

  setWord(year, text) {
    this.word = { year, text };
    if (!this.dry) this.store.setYearWord(this.word);
    this.render();
  }

  setHidden(hidden) {
    this.hidden = hidden;
    if (!this.dry) this.store.setYearWordHidden(hidden);
    this.render();
  }

  // Runs often, so it only touches the page when something changed
  render() {
    const year = this.targetYear();
    const text = this.word?.year === year ? this.word.text : '';
    // Nothing under the date before the year arrives
    const started = this.preview || new Date().getFullYear() >= year;
    const visible = started && !this.hidden;

    if (this.line.hidden === visible) this.line.hidden = !visible;

    const label = text || `+ Add your word for ${year}`;
    if (this.wordButton.textContent !== label) this.wordButton.textContent = label;
    this.wordButton.classList.toggle('empty', !text);

    const heading = `Word for ${year}`;
    if (this.heading.textContent !== heading) this.heading.textContent = heading;
    if (document.activeElement !== this.input && this.input.value !== text) {
      this.input.value = text;
    }
    this.showToggle.checked = !this.hidden;
  }

  show(year) {
    if (this.screen) return;

    const now = getDateInfo();
    const upcoming = year !== now.year;
    const isNewYear = upcoming || now.dayOfYear <= LAST_DAY;
    const daysLeft = upcoming
      ? getLeapYearInfo(year).totalDays
      : now.totalDays - now.dayOfYear + 1;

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
          <button type="button" class="new-year-skip"></button>
          <button type="submit" class="new-year-save">Save</button>
        </div>
      </form>
    `;
    screen.querySelector('h1').textContent = isNewYear ? `${year} has begun` : `Your word for ${year}`;
    screen.querySelector('.new-year-days').textContent =
      `${daysLeft} days ${isNewYear ? 'ahead of you' : 'left'}.`;
    screen.querySelector('.new-year-skip').textContent = isNewYear ? 'Skip' : 'Cancel';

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
    if (!this.dry) this.store.setNewYearSeen(year);

    if (text !== undefined) this.setWord(year, text);
    else this.render();
  }
}
