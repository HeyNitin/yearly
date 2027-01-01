/**
 * Notifications.js
 * The bell beside the jar. Its panel lists today's events, the Memory Jar
 * reminder if one is due, your tasks, and the last 30 days of events. It opens
 * by itself the first time a tab is opened on a day with events, once for each
 * reminder, and once for each task when its time comes.
 */

import { JAR_ICON } from './jarIcon.js';
import { format } from '../jar/reminders.js';
import { clock } from '../dates/DayPopup.js';

const DAYS_KEPT = 30;
const ASKED_KEPT = 200;

// Changes if the task is moved, so it is announced again
const askKey = ({ id, date, time }) => `${id}@${date} ${time || ''}`;

export class Notifications {
  constructor(store, dates, { shownOn = null, asked = null, preview = false, autoOpen = true, isBusy = () => false } = {}) {
    this.store = store;
    this.dates = dates;
    this.shownOn = shownOn;
    this.asked = asked || []; // tasks already announced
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
    const tasks = this.due().filter((task) => !this.asked.includes(askKey(task)));
    let fresh = tasks.length > 0 || (Boolean(key) && jar.book.nudge?.key !== key);
    if (!this.decided) {
      this.decided = true;
      // Tasks open it at their own time, above
      const events = this.today().some(({ task }) => !task) && (this.preview || this.shownOn !== day);
      fresh = fresh || events || (this.preview && Boolean(key));
    }
    if (!fresh) return;
    // A task was asked for by name, so it opens in the web demo too
    if (this.autoOpen || tasks.length) this.open();
    else this.button.classList.add('unread');
  }

  // Unfinished tasks whose time has come, oldest first
  due() {
    const now = new Date();
    const today = format(now);
    const time = now.toTimeString().slice(0, 5);
    return this.dates.mine
      .filter((item) => item.task && !item.done &&
        (item.date < today || (item.date === today && (item.time || '') <= time)))
      .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`));
  }

  // Marks tasks as announced, so each opens the panel only once
  seen(tasks) {
    const keys = tasks.map(askKey).filter((key) => !this.asked.includes(key));
    if (!keys.length || this.preview) return;
    this.asked = [...this.asked, ...keys].slice(-ASKED_KEPT);
    this.store.setTaskAsked(this.asked);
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
        .forEach((event) => found.push({ ...event, date }));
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

    const day = format(new Date());
    const late = this.due().filter(({ date }) => date < day);
    this.seen(this.due());

    this.heading('Today');
    today.forEach((event) => (event.task ? this.taskRow(event, event.time ? clock(event.time) : '') : this.row(event.name)));
    if (reminder) {
      this.reminderRow();
      this.jar.book.announced(reminder);
    }
    if (!today.length && !reminder) this.row('Nothing today', '', 'quiet');

    if (late.length) {
      this.heading('Still to do');
      late.reverse().forEach((task) => this.taskRow(task,
        new Date(`${task.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })));
    }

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
    return [...this.eventsBack(1, DAYS_KEPT).filter(({ task }) => !task), ...reminders.filter(({ date }) => date >= first)]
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

  taskRow(task, when) {
    const item = this.row(task.name, when, task.done ? 'task done' : 'task');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = Boolean(task.done);
    box.setAttribute('aria-label', `Done: ${task.name}`);
    box.addEventListener('change', () => this.dates.setDone(task.id, box.checked));
    item.prepend(box);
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
