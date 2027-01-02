/**
 * calendar.js
 * A small month calendar, used wherever a date is picked. It dots the days
 * that already have something on them.
 */

import { format } from '../jar/reminders.js';

const element = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const toDate = (text) => new Date(`${text}T12:00:00`);

// marks(year) gives a Map of 'YYYY-MM-DD' to a colour
export function createCalendar({ value, onPick, marks = () => new Map() }) {
  const root = element('div', { className: 'calendar', hidden: true });
  let month = toDate(value());

  const button = (text, label, onClick, className = '') => {
    const node = element('button', { type: 'button', textContent: text, className });
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('click', onClick);
    return node;
  };
  const move = (by) => {
    month = new Date(month.getFullYear(), month.getMonth() + by, 1, 12);
    draw();
  };
  const pick = (date) => {
    root.hidden = true;
    onPick(date);
  };

  function draw() {
    const chosen = value();
    const today = format(new Date());
    const dots = marks(month.getFullYear());
    const title = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const head = element('div', { className: 'calendar-head' },
      button('‹', 'Previous month', () => move(-1)), element('strong', { textContent: title }),
      button('›', 'Next month', () => move(1)), button('Today', '', () => pick(today), 'calendar-today'));
    const cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day) => element('b', { textContent: day }));
    const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
    for (let i = 0; i < (first.getDay() + 6) % 7; i++) cells.push(element('i'));
    for (const day = new Date(first); day.getMonth() === first.getMonth(); day.setDate(day.getDate() + 1)) {
      const date = format(day);
      const cell = button(String(day.getDate()), '', () => pick(date), 'calendar-day');
      cell.dataset.date = date;
      if (date === chosen) cell.classList.add('chosen');
      if (date === today) cell.classList.add('today');
      if (dots.has(date)) {
        const dot = element('span');
        dot.style.background = dots.get(date);
        cell.append(dot);
      }
      cells.push(cell);
    }
    root.replaceChildren(head, element('div', { className: 'calendar-grid' }, ...cells));
  }

  return {
    element: root,
    toggle() {
      root.hidden = !root.hidden;
      if (root.hidden) return;
      month = toDate(value());
      draw();
    },
    close() {
      root.hidden = true;
    }
  };
}
