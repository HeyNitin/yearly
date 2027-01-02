/**
 * RingsLayout.js
 * One circle: the year filling day by day, today filling over 24 hours, and the
 * time in the middle. Today's things sit on the left, what's next and the jar on
 * the right.
 */

import { getDateInfo } from '../utils/dateUtils.js';
import { storage } from '../core/storage.js';
import { format, noteDay } from '../jar/reminders.js';
import { jarYear } from '../jar/JarBook.js';
import { clock } from '../dates/DayPopup.js';
import { moment, period, upcoming } from './ringsText.js';
import { TodayPanel } from './TodayPanel.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PERIODS = ['year', 'month', 'week', 'day'];
const COMING = 3;

const point = (radius, turn) => {
  const angle = turn * 2 * Math.PI - Math.PI / 2;
  return [400 + radius * Math.cos(angle), 400 + radius * Math.sin(angle)];
};
const arc = (radius, from, to, sweep = 1) => {
  const end = Math.abs(to - from) >= 1 ? from + 0.9999 : to;
  const [x1, y1] = point(radius, from);
  const [x2, y2] = point(radius, end);
  return `M${x1} ${y1}A${radius} ${radius} 0 ${Math.abs(end - from) > 0.5 ? 1 : 0} ${sweep} ${x2} ${y2}`;
};

const element = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export class RingsLayout {
  constructor(containerId, services = {}) {
    this.container = document.getElementById(containerId);
    this.services = services;
    this.saved = {};
    this.drawn = '';
    this.refresh = () => this.load();
  }

  mount() {
    document.body.classList.add('layout-rings');
    this.container.innerHTML = `
      <div class="rings">
        <aside class="rings-side rings-left"></aside>
        <div class="rings-center">
          <svg class="rings-svg" viewBox="0 0 800 800" aria-hidden="true"></svg>
          <div class="rings-face">
            <button type="button" class="rings-date" title="Open today"></button>
            <div class="rings-time"></div>
            <button type="button" class="rings-line" title="Click for month, week or day"></button>
            <div class="rings-extra"></div>
            <div class="rings-moment"></div>
          </div>
          <div class="rings-tip" role="tooltip" hidden></div>
        </div>
        <aside class="rings-side rings-right">
          <section class="rings-coming"></section>
          <button type="button" class="rings-jar">
            <svg viewBox="0 0 32 32" width="84" height="84" aria-hidden="true"></svg>
            <small></small><strong></strong>
          </button>
        </aside>
      </div>`;
    const find = (selector) => this.container.querySelector(selector);
    this.svg = find('.rings-svg');
    this.tip = find('.rings-tip');
    this.coming = find('.rings-coming');
    this.jarButton = find('.rings-jar');
    const art = document.querySelector('#jar-btn svg');
    if (art) this.jarButton.querySelector('svg').innerHTML = art.innerHTML;

    this.today = new TodayPanel(find('.rings-left'), this.services, () => this.load());

    find('.rings-date').addEventListener('click', () => document.getElementById('date-display').click());
    find('.rings-line').addEventListener('click', (e) => {
      e.stopPropagation();
      const next = PERIODS[(PERIODS.indexOf(this.saved.ringsLine || 'year') + 1) % PERIODS.length];
      this.saved.ringsLine = next;
      storage.set({ ringsLine: next });
      this.update(getDateInfo());
    });
    this.jarButton.addEventListener('click', (e) => {
      e.stopPropagation();
      this.services.openJar?.();
    });
    // Point or tap at a ring to read it
    const read = (e) => this.showTip(e);
    this.svg.addEventListener('pointermove', read);
    this.svg.addEventListener('pointerdown', read);
    this.svg.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') this.tip.hidden = true;
    });

    this.services.dates?.onChange(this.refresh);
    window.addEventListener('rings-changed', this.refresh);
    this.load();
  }

  unmount() {
    document.body.classList.remove('layout-rings');
    window.removeEventListener('rings-changed', this.refresh);
    this.gone = true;
    this.container.innerHTML = '';
  }

  load() {
    if (this.gone) return;
    storage.get(['ringsLine', 'ringsExtra', 'focusThing', 'habits', 'focusTimer', 'precision'], (saved) => {
      this.saved = saved;
      this.drawn = '';
      this.update(getDateInfo());
    });
  }

  get decimals() {
    return this.saved.precision === 'normal' ? 4 : 6;
  }

  events(year) {
    return this.services.dates?.eventsFor(year) || [];
  }

  showTip(event) {
    const target = event.target.closest('[data-tip]');
    this.tip.hidden = !target;
    if (!target) return;
    const box = this.svg.parentElement.getBoundingClientRect();
    this.tip.textContent = target.dataset.tip === 'day'
      ? period('day', new Date()) : period('month', new Date(), Number(target.dataset.tip));
    this.tip.style.left = `${Math.min(Math.max(event.clientX - box.left, 100), box.width - 100)}px`;
    this.tip.style.top = `${event.clientY - box.top - 14}px`;
  }

  // The year ring with its months and marked days, and today's ring inside it
  draw(info, now) {
    const { year, dayOfYear, totalDays, yearProgress, dayProgressPercent } = info;
    const year01 = yearProgress / 100;
    const day01 = dayProgressPercent / 100;
    const track = (r, w) => `<circle cx="400" cy="400" r="${r}" fill="none" class="rings-track" stroke-width="${w}"/>`;
    const filled = (r, w, turn, name) => `<path d="${arc(r, 0, Math.max(turn, 0.001))}" fill="none" class="${name}" stroke-width="${w}" stroke-linecap="round"/>`;

    let out = track(320, 16) + filled(320, 16, year01, 'rings-year') + track(238, 20) + filled(238, 20, day01, 'rings-day');

    let start = 0;
    MONTHS.forEach((name, i) => {
      const length = new Date(year, i + 1, 0).getDate();
      const from = start / totalDays;
      const to = (start + length) / totalDays;
      const middle = (from + to) / 2;
      start += length;
      const [a, b] = [point(332, from), point(343, from)];
      // Names in the lower half run the other way, so none reads upside down
      const low = middle > 0.25 && middle < 0.75;
      out += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="rings-tick"/>
        <path id="rings-month-${i}" d="${low ? arc(362, to, from, 0) : arc(347, from, to)}" fill="none"/>
        <text class="rings-month${i === now.getMonth() ? ' current' : ''}"><textPath href="#rings-month-${i}" startOffset="50%" text-anchor="middle">${name}</textPath></text>
        <path d="${arc(338, from, to)}" class="rings-hit" stroke-width="58" data-tip="${i}"/>`;
    });
    out += `<circle cx="400" cy="400" r="238" class="rings-hit" stroke-width="40" data-tip="day"/>`;

    this.events(year)
      .filter(({ done, repeat }) => !done && !['daily', 'days', 'weekly'].includes(repeat))
      .forEach((event) => {
        const [x, y] = point(320, (event.day - 0.5) / totalDays);
        const color = event.kind === 'mine' ? this.services.dates.colorFor(event) : 'var(--mark-festival)';
        out += `<circle cx="${x}" cy="${y}" r="5.5" fill="${color}" class="rings-mark" data-period="day" data-index="${event.day}"/>`;
      });

    const [x, y] = point(320, year01);
    out += `<circle cx="${x}" cy="${y}" r="11" class="rings-now" data-period="day" data-index="${dayOfYear}"/>`;

    // The focus timer runs round the inside of today's ring
    const timer = this.saved.focusTimer;
    if (timer?.end > now.getTime()) {
      const done = 1 - (timer.end - now.getTime()) / (timer.minutes * 60000);
      out += filled(216, 6, done, 'rings-focus');
    }
    this.svg.innerHTML = out;
  }

  update(info) {
    if (!this.svg) return;
    const now = new Date();
    const find = (selector) => this.container.querySelector(selector);

    find('.rings-date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    find('.rings-time').innerHTML = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      .replace(/\s?([AP]M)$/, '<small>$1</small>');
    find('.rings-line').textContent = period(this.saved.ringsLine || 'year', now, undefined, this.decimals).replace(' · ', '\n');
    const extra = this.saved.ringsExtra || {};
    find('.rings-extra').replaceChildren(...['month', 'week']
      .filter((name) => extra[name] && name !== this.saved.ringsLine)
      .map((name) => element('div', { textContent: period(name, now) })));
    find('.rings-moment').textContent = moment(now);

    // The rings move slowly, so they are redrawn once a minute, or each second
    // while the focus timer runs
    const running = this.saved.focusTimer?.end > now.getTime();
    const minute = Math.floor(now.getTime() / (running ? 1000 : 60000));
    const state = `${minute}|${this.services.dates?.mark?.()}|${this.events(info.year).length}`;
    if (state !== this.drawn) {
      this.drawn = state;
      this.draw(info, now);
      this.renderComing(now);
    }
    this.today.update(now, this.saved, this.events(info.year));
    this.renderJar(now);
  }

  renderJar(now) {
    const book = this.services.jarBook;
    if (!book) return;
    const day = noteDay(now);
    const count = book.count();
    const saved = book.notes.some((note) => note.day === day);
    this.jarButton.querySelector('small').textContent =
      count ? `${count} ${count === 1 ? 'moment' : 'moments'} in your ${jarYear(day)} jar` : 'Your Memory Jar';
    this.jarButton.querySelector('strong').textContent = saved ? 'Add another' : 'Add one for today';
  }

  row(event, now) {
    const dot = element('span', { className: 'rings-dot' });
    dot.style.background = event.kind === 'mine' ? this.services.dates.colorFor(event) : 'var(--mark-festival)';
    const today = format(now);
    const tomorrow = format(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const day = event.date === today ? 'Today' : event.date === tomorrow ? 'Tomorrow'
      : new Date(`${event.date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    const when = event.time ? `${day}, ${clock(event.time)}` : day;
    return element('li', {}, dot, element('div', {},
      element('strong', { textContent: when }), element('span', { textContent: event.name })));
  }

  renderComing(now) {
    const list = upcoming((year) => this.events(year), now);
    const head = element('h2', { textContent: 'Coming up' });
    if (!list.length) {
      const add = element('button', { type: 'button', className: 'rings-link', textContent: '+ Add a day' });
      add.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelector('#add-btn')?.click();
      });
      this.coming.replaceChildren(head, add);
      return;
    }
    const parts = [head, element('ul', { className: 'rings-list' }, ...list.slice(0, COMING).map((event) => this.row(event, now)))];
    if (list.length > COMING) {
      const more = element('button', { type: 'button', className: 'rings-link rings-more', textContent: `+ ${list.length - COMING} more` });
      more.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openComing(list, now);
      });
      parts.push(more);
    }
    this.coming.replaceChildren(...parts);
  }

  // Everything coming up, month by month
  openComing(list, now) {
    const close = element('button', { type: 'button', className: 'rings-close', textContent: '×' });
    close.setAttribute('aria-label', 'Close');
    const box = element('div', { className: 'rings-box' }, element('div', { className: 'rings-box-head' }, element('h2', { textContent: 'Coming up' }), close));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Coming up');
    let month = '';
    let group;
    list.forEach((event) => {
      const name = new Date(`${event.date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      if (name !== month) {
        month = name;
        group = element('ul', { className: 'rings-list' });
        box.append(element('h3', { textContent: name }), group);
      }
      group.append(this.row(event, now));
    });
    const panel = element('div', { id: 'coming-panel' }, box);
    const shut = () => {
      panel.remove();
      document.removeEventListener('keydown', escape);
    };
    const escape = (e) => e.key === 'Escape' && shut();
    close.addEventListener('click', shut);
    panel.addEventListener('click', (e) => e.target === panel && shut());
    document.addEventListener('keydown', escape);
    document.body.append(panel);
    close.focus();
  }
}
