/**
 * Tooltip.js
 * Shows the date and state of whatever day, week or month is under the pointer.
 * Grid circles and clock dots carry data-period/data-index; the circular
 * calendar is matched by angle, since its 1px spokes are too thin to hover.
 */

import { describePeriod } from '../utils/periodUtils.js';
import { getDateInfo } from '../utils/dateUtils.js';

// The circular calendar's day under the pointer
export const spokeAt = (event, svg) => {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;

  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  const x = point.x - 400;
  const y = point.y - 400;
  const radius = Math.hypot(x, y);

  // Spokes run from radius 230 to 340, day numbers sit just outside
  if (radius < 212 || radius > 375) return null;
  const { totalDays } = getDateInfo();
  const turn = (Math.atan2(y, x) / (2 * Math.PI) + 0.25 + 1) % 1; // 0 at the top
  const day = (Math.round(turn * totalDays) % totalDays) + 1;
  return svg.querySelector(`.day-spoke[data-day="${day}"]`);
};

export class Tooltip {
  constructor(containerId, dates) {
    this.dates = dates;
    this.container = document.getElementById(containerId);
    this.hoveredSpoke = null;

    this.element = document.createElement('div');
    this.element.className = 'tooltip';
    this.element.setAttribute('role', 'tooltip');
    this.element.innerHTML = '<div class="tooltip-title"></div><div class="tooltip-detail"></div><div class="tooltip-events"></div>';
    document.body.appendChild(this.element);

    this.container.addEventListener('pointermove', (e) => this.handle(e));
    // Taps on phones
    this.container.addEventListener('pointerdown', (e) => this.handle(e));
    this.container.addEventListener('pointerleave', (e) => {
      // A finger lifting also "leaves"; keep the tooltip until the next tap
      if (e.pointerType !== 'touch') this.hide();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!this.container.contains(e.target)) this.hide();
    });
  }

  handle(event) {
    const svg = this.container.querySelector('.circular-calendar-svg');
    const target = svg ? this.findSpoke(event, svg) : event.target.closest('[data-period]');

    if (!target) {
      this.hide();
      return;
    }

    const period = svg ? 'day' : target.dataset.period;
    const index = Number(svg ? target.dataset.day : target.dataset.index);
    this.show(describePeriod(period, index), event.clientX, event.clientY);
  }

  findSpoke(event, svg) {
    const spoke = spokeAt(event, svg);
    this.highlight(spoke);
    return spoke;
  }

  highlight(spoke) {
    if (spoke === this.hoveredSpoke) return;
    this.hoveredSpoke?.classList.remove('hovered');
    spoke?.classList.add('hovered');
    this.hoveredSpoke = spoke;
  }

  show({ title, detail, year, first, last }, x, y) {
    const names = (this.dates?.eventsFor(year) || [])
      .filter(({ day }) => day >= first && day <= last)
      .map(({ name }) => name);
    const more = names.length > 3 ? ` +${names.length - 3} more` : '';
    this.element.querySelector('.tooltip-events').textContent = names.slice(0, 3).join(', ') + more;
    this.element.querySelector('.tooltip-title').textContent = title;
    this.element.querySelector('.tooltip-detail').textContent = detail;
    this.element.classList.add('visible');

    // Above the pointer, kept inside the window
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const left = Math.min(Math.max(x - width / 2, 8), window.innerWidth - width - 8);
    const top = y - height - 16 < 8 ? y + 20 : y - height - 16;
    this.element.style.left = `${left}px`;
    this.element.style.top = `${top}px`;
  }

  hide() {
    this.element.classList.remove('visible');
    this.highlight(null);
  }
}
