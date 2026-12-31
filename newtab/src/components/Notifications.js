/**
 * Notifications.js
 * The bell beside the jar. Its panel lists today's events, the Memory Jar
 * reminder if one is due, and the last 30 days of both. It opens by itself the
 * first time a tab is opened on a day with events, and once for each reminder.
 */

import { JAR_ICON } from './jarIcon.js';
import { format } from '../jar/reminders.js';

const DAYS_KEPT = 30;

export class Notifications {
  constructor(store, dates, { shownOn = null, preview = false, autoOpen = true, isBusy = () => false } = {}) {
    this.store = store;
    this.dates = dates;
    this.shownOn = shownOn;
    this.preview = preview;
    this.autoOpen = autoOpen;
    this.isBusy = isBusy;
    this.decided = false;
    this.lastCheck = null;
    this.day = null;
    this.jar = null;

    this.button = document.getElementById('notify-btn');
    this.panel = document.getElementById('notify-panel');
    this.list = document.getElementById('notify-list');

    this.button.addEventListener('click', () => (this.panel.hidden ? this.open() : this.close()));
    document.addEventListener('click', (e) => {
      if (!this.panel.contains(e.target) && !this.button.contains(e.target)) this.close();
    });
    document.addEventListener('keydown', (e) => e.key === 'Escape' && this.close());
    dates.onChange(() => { if (!this.panel.hidden) this.render(); });
    this.button.hidden = false;
  }

  // Called on every tick. Events open the panel only on the first look, so a
  // tab left open pops up just for a new jar reminder.
  check(day, jar) {
    this.day = day;
    this.jar = jar;
    const second = Math.floor(Date.now() / 1000);
    if (second === this.lastCheck || this.isBusy() || document.visibilityState !== 'visible') return;
    this.lastCheck = second;

    const key = jar?.due();
    let fresh = Boolean(key) && jar.book.nudge?.key !== key;
    if (!this.decided) {
      this.decided = true;
      const events = this.today().length > 0 && (this.preview || this.shownOn !== day);
      fresh = fresh || events || (this.preview && Boolean(key));
    }
    if (!fresh) return;
    if (this.autoOpen) this.open();
    else this.button.classList.add('unread');
  }

  today() {
    return this.eventsBack(0, 0);
  }

  // Events between two numbers of days ago, newest first
  eventsBack(from, to) {
    const now = new Date();
    const years = {};
    const found = [];
    for (let back = from; back <= to; back++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, 12);
      const year = date.getFullYear();
      const number = Math.round((date - new Date(year, 0, 1, 12)) / 86400000) + 1;
      years[year] ??= this.dates.eventsFor(year);
      years[year].filter((event) => event.day === number)
        .forEach((event) => found.push({ name: event.name, date }));
    }
    return found;
  }

  open() {
    if (this.day && !this.preview) {
      this.shownOn = this.day;
      this.store.setPopupShownOn(this.day);
    }
    this.button.classList.remove('unread');
    this.render();
    this.panel.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
  }

  close() {
    this.panel.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
  }

  render() {
    this.list.replaceChildren();
    const today = this.today();
    const reminder = this.jar?.due() ?? null;

    this.heading('Today');
    today.forEach(({ name }) => this.row(name));
    if (reminder) {
      this.reminderRow();
      this.jar.book.announced(reminder);
    }
    if (!today.length && !reminder) this.row('Nothing today', '', 'quiet');

    const earlier = this.earlier();
    if (!earlier.length) return;
    this.heading('Earlier');
    earlier.forEach(({ name, date }) =>
      this.row(name, date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), 'past'));
  }

  // Past events and jar reminders, newest first
  earlier() {
    const today = format(new Date());
    const reminders = (this.jar?.book.asked ?? [])
      .filter((day) => day < today)
      .map((day) => ({ name: 'Memory Jar reminder', date: new Date(`${day}T12:00:00`) }));
    const first = new Date(Date.now() - DAYS_KEPT * 86400000);
    return [...this.eventsBack(1, DAYS_KEPT), ...reminders.filter(({ date }) => date >= first)]
      .sort((a, b) => b.date - a.date);
  }

  heading(text) {
    const title = document.createElement('h3');
    title.textContent = text;
    this.list.append(title);
  }

  // Names are typed by people, so they go in as text
  row(name, when = '', kind = '') {
    const item = document.createElement('div');
    item.className = `notify-row ${kind}`;
    const label = document.createElement('span');
    label.textContent = name;
    const detail = document.createElement('small');
    detail.textContent = when;
    item.append(label, detail);
    this.list.append(item);
    return item;
  }

  reminderRow() {
    const write = document.createElement('button');
    write.type = 'button';
    write.className = 'notify-row notify-write';
    write.innerHTML = `${JAR_ICON}<span>Your Memory Jar is waiting<small>Write one good moment</small></span>`;
    write.addEventListener('click', () => {
      this.close();
      this.jar.open();
    });
    this.list.append(write);
  }
}
