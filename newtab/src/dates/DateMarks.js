/**
 * DateMarks.js
 * Puts a dot on marked days in the Grid and Circular Calendar layouts.
 */

import { getDateInfo } from '../utils/dateUtils.js';

const SVG = 'http://www.w3.org/2000/svg';

export class DateMarks {
  constructor(containerId, dates) {
    this.container = document.getElementById(containerId);
    this.dates = dates;

    // Repaint when a layout is built or rebuilt, and when the dates change
    new MutationObserver(() => this.paint()).observe(this.container, { childList: true });
    dates.onChange(() => this.paint());
    this.paint();
  }

  paint() {
    const { year, totalDays } = getDateInfo();
    const byDay = new Map();
    // Your own date wins the colour when it shares a day with a festival
    // A finished task no longer needs its dot
    this.dates.eventsFor(year)
      .filter(({ done, repeat }) => !done && repeat !== 'daily' && repeat !== 'days' && repeat !== 'weekly')
      .forEach((event) => {
      const { day, kind } = event;
      if (byDay.get(day)?.kind === 'mine') return;
      byDay.set(day, { kind, color: kind === 'mine' ? this.dates.colorFor(event) : '' });
    });

    this.container.querySelectorAll('[data-period="day"]').forEach((circle) => {
      const { kind, color } = byDay.get(Number(circle.dataset.index)) || {};
      if (color) circle.style.setProperty('--mark-mine', color);
      else circle.style.removeProperty('--mark-mine');
      circle.classList.toggle('marked', Boolean(kind));
      circle.classList.toggle('marked-mine', kind === 'mine');
    });

    const svg = this.container.querySelector('.circular-calendar-svg');
    if (!svg) return;
    svg.querySelector('.date-marks')?.remove();

    const group = document.createElementNS(SVG, 'g');
    group.setAttribute('class', 'date-marks');
    byDay.forEach(({ kind, color }, day) => {
      // Same angle as the day's spoke, just inside it
      const angle = ((day - 1) / totalDays) * 2 * Math.PI - Math.PI / 2;
      const dot = document.createElementNS(SVG, 'circle');
      dot.setAttribute('cx', 400 + 221 * Math.cos(angle));
      dot.setAttribute('cy', 400 + 221 * Math.sin(angle));
      dot.setAttribute('r', 3.5);
      dot.setAttribute('class', `date-mark ${kind}`);
      if (color) dot.style.fill = color;
      group.appendChild(dot);
    });
    svg.appendChild(group);
  }
}
