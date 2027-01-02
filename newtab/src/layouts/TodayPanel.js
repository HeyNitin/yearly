/**
 * TodayPanel.js
 * The left side of the ring layout: the one thing for today with its focus
 * timer, today's tasks, habit dots, and the evening wrap-up.
 */

import { storage } from '../core/storage.js';
import { format, noteDay } from '../jar/reminders.js';
import { clock } from '../dates/DayPopup.js';
import { armAlarm, primeAlarm, quietAlarm } from '../components/Alarm.js';

const EVENING = 20; // when the wrap-up appears
const DOTS = 14;
const MAX_HABITS = 3;
const KEPT = 400;
const MAX_MINUTES = 240;

const element = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const button = (textContent, className, run, label) => {
  const node = element('button', { type: 'button', textContent, className });
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', (e) => {
    e.stopPropagation();
    run();
  });
  return node;
};
// Reads what is saved before changing it, so another open tab is not undone
const change = (key, edit, done) => storage.get([key], (saved) => storage.set({ [key]: edit(saved[key]) }, done));

export class TodayPanel {
  constructor(node, services, reload) {
    this.services = services;
    this.reload = reload;
    this.drawn = '';

    this.thing = element('input', { className: 'rings-thing', maxLength: 80, placeholder: 'The one thing today', autocomplete: 'off' });
    this.thing.setAttribute('aria-label', 'The one thing today');
    this.thing.addEventListener('change', () =>
      change('focusThing', () => ({ day: format(new Date()), text: this.thing.value.trim() }), reload));
    this.thing.addEventListener('keydown', (e) => e.key === 'Enter' && this.thing.blur());

    this.timer = element('div', { className: 'rings-timer' });
    this.tasks = element('div');
    this.habits = element('div', { className: 'rings-habits' });
    this.wrap = element('div', { className: 'rings-wrap', hidden: true });
    node.append(element('h2', { textContent: 'Today' }), this.wrap, this.thing, this.timer, this.tasks, this.habits);
  }

  update(now, saved, events) {
    const today = format(now);
    if (document.activeElement !== this.thing) {
      this.thing.value = saved.focusThing?.day === today ? saved.focusThing.text : '';
    }
    this.renderTimer(now, saved.focusTimer);

    const tasks = events.filter((event) => event.task && event.date === today);
    const habits = saved.habits || [];
    const noted = Boolean(this.services.jarBook?.notes.some((note) => note.day === noteDay(now)));
    const evening = now.getHours() >= EVENING;
    // Rebuilt only when something changed, so typing is never interrupted
    const state = JSON.stringify([today, tasks.map(({ id, name, done, time }) => [id, name, done, time]), habits, noted, evening]);
    if (state === this.drawn) return;
    this.drawn = state;

    this.renderTasks(tasks);
    this.renderHabits(now, habits);
    this.renderWrap(evening, tasks, noted);
  }

  renderTimer(now, timer) {
    const left = timer?.end - now.getTime();
    const mode = left > 0 ? 'running' : timer?.end && left > -3600000 ? 'done' : 'idle';
    if (mode !== this.mode) {
      this.mode = mode;
      const stop = () => {
        quietAlarm();
        change('focusTimer', () => null, () => {
          armAlarm();
          this.reload();
        });
      };
      const start = (minutes) => {
        primeAlarm();
        change('focusTimer', () => ({ end: Date.now() + minutes * 60000, minutes }), () => {
          armAlarm({ here: true });
          this.reload();
        });
      };
      if (mode === 'running') {
        this.clockText = element('span', { className: 'rings-left-time' });
        this.timer.replaceChildren(this.clockText, button('Stop', 'rings-link', stop, 'Stop the focus timer'),
          element('small', { textContent: 'Rings while this tab stays open' }));
      } else if (mode === 'done') {
        this.timer.replaceChildren(element('span', { textContent: 'Focus done. Take a break.' }), button('OK', 'rings-link', stop));
      } else {
        const own = element('input', { type: 'number', className: 'rings-minutes', min: 1, max: MAX_MINUTES, placeholder: 'min' });
        own.setAttribute('aria-label', 'Your own minutes');
        const run = () => {
          const minutes = Math.round(Number(own.value));
          if (minutes >= 1 && minutes <= MAX_MINUTES) start(minutes);
          else own.focus();
        };
        own.addEventListener('keydown', (e) => e.key === 'Enter' && run());
        this.timer.replaceChildren(element('span', { textContent: 'Focus' }), ...[15, 25, 50].map((minutes) =>
          button(`${minutes} min`, 'rings-chip', () => start(minutes), `Focus for ${minutes} minutes`)),
        own, button('Start', 'rings-chip', run, 'Start your own timer'));
      }
    }
    if (mode === 'running') {
      const seconds = Math.ceil(left / 1000);
      this.clockText.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`;
    }
  }

  renderTasks(tasks) {
    const list = element('ul', { className: 'rings-tasks' }, ...tasks.map((task) => {
      const box = element('input', { type: 'checkbox', checked: Boolean(task.done) });
      box.setAttribute('aria-label', `Done: ${task.name}`);
      box.addEventListener('click', (e) => e.stopPropagation());
      box.addEventListener('change', () => this.services.dates.setDone(task.id, box.checked, task.date));
      return element('li', { className: task.done ? 'done' : '' },
        element('label', {}, box, element('span', { textContent: task.name })),
        element('small', { textContent: task.time ? clock(task.time) : '' }));
    }));
    this.tasks.replaceChildren(list, button('+ Add a task', 'rings-link', () => document.querySelector('#add-btn')?.click()));
  }

  renderHabits(now, habits) {
    const today = format(now);
    const days = Array.from({ length: DOTS }, (_, i) =>
      format(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DOTS - 1 - i))));
    const save = (edit) => change('habits', (list = []) => edit(list), this.reload);

    const rows = habits.map(({ id, name, days: kept = [] }) => {
      const done = kept.includes(today);
      const dots = element('span', { className: 'rings-dots' }, ...days.slice(0, -1).map((day) =>
        element('i', { className: kept.includes(day) ? 'on' : '', title: day })));
      const tick = button('', `rings-today-dot${done ? ' on' : ''}`, () => save((list) => list.map((habit) =>
        (habit.id === id ? { ...habit, updated: Date.now(), days: done ? habit.days.filter((day) => day !== today) : [...(habit.days || []), today].slice(-KEPT) } : habit))),
      `${name}, done today`);
      tick.setAttribute('aria-pressed', String(done));
      return element('div', { className: 'rings-habit' },
        element('span', { className: 'rings-habit-name', textContent: name }), dots, tick,
        button('×', 'rings-remove', () => change('habitsGone', (gone = []) => [...gone, id],
          () => save((list) => list.filter((habit) => habit.id !== id))), `Remove habit ${name}`));
    });

    const extra = [];
    if (habits.length < MAX_HABITS) {
      const input = element('input', { className: 'rings-new-habit', maxLength: 30, placeholder: 'Name the habit', hidden: true, autocomplete: 'off' });
      input.setAttribute('aria-label', 'New habit');
      const add = button('+ Add a habit', 'rings-link', () => {
        add.hidden = true;
        input.hidden = false;
        input.focus();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          input.hidden = true;
          add.hidden = false;
        }
        const name = input.value.trim();
        if (e.key === 'Enter' && name) save((list) => [...list, { id: `${Date.now()}`, name, days: [], updated: Date.now() }]);
      });
      extra.push(add, input);
    }
    this.habits.replaceChildren(...rows, ...extra);
  }

  // In the evening: how the day went, and a nudge to keep one good moment
  renderWrap(evening, tasks, noted) {
    this.wrap.hidden = !evening;
    if (!evening) return;
    const done = tasks.filter((task) => task.done).length;
    const count = tasks.length ? `${done} of ${tasks.length} done. ` : '';
    if (noted) {
      this.wrap.replaceChildren(element('p', { textContent: `${count}Today’s moment is saved.` }));
      return;
    }
    this.wrap.replaceChildren(
      element('p', { textContent: tasks.length ? `${count}Save one good moment?` : 'Anything good today?' }),
      button('Save a moment', 'rings-chip', () => this.services.openJar?.()));
  }
}
