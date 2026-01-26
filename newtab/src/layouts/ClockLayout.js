/**
 * ClockLayout.js
 * Circular progress arc with analog clock and unit indicators (weeks/months)
 */

export class ClockLayout {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.clockInterval = null;
    this.unit = 'weeks';
  }

  mount(dateInfo, unit = 'weeks') {
    this.unit = unit;
    document.body.classList.add('layout-clock');
    this.container.innerHTML = this.createClockHTML(dateInfo);
    this.cacheElements();
    this.update(dateInfo);
    this.startClockUpdate();
  }

  createClockHTML(dateInfo) {
    const radius = 155;
    const circumference = 2 * Math.PI * radius;
    const year = new Date().getFullYear();

    return `
      <div class="clock-layout">
        <div class="clock-face">
          <svg class="progress-ring" viewBox="0 0 350 350">
            <circle
              class="progress-bg"
              cx="175"
              cy="175"
              r="${radius}"
            />
            <circle
              class="progress-fill"
              cx="175"
              cy="175"
              r="${radius}"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${circumference}"
            />
          </svg>
          <div class="clock-center">
            <div class="clock-hands">
              <div class="hour-hand"></div>
              <div class="minute-hand"></div>
              <div class="clock-dot"></div>
            </div>
          </div>
        </div>
        <div class="unit-dots ${this.unit === 'weeks' ? 'weeks-mode' : 'months-mode'}">
          ${this.createUnitDots()}
        </div>
      </div>
    `;
  }

  createUnitDots() {
    const count = this.unit === 'weeks' ? 52 : 12;
    return Array.from({ length: count }, (_, index) =>
      `<div class="unit-dot" data-index="${index}">
        <div class="unit-dot-fill"></div>
      </div>`
    ).join('');
  }

  cacheElements() {
    this.progressFill = this.container.querySelector('.progress-fill');
    this.hourHand = this.container.querySelector('.hour-hand');
    this.minuteHand = this.container.querySelector('.minute-hand');
    this.unitDots = this.container.querySelectorAll('.unit-dot');
    this.unitDotFills = this.container.querySelectorAll('.unit-dot-fill');
  }

  update(dateInfo) {
    this.updateProgressArc(dateInfo);
    this.updateClockHands();
    this.updateUnitDots(dateInfo);
  }

  updateProgressArc(dateInfo) {
    const radius = 155;
    const circumference = 2 * Math.PI * radius;
    const progress = dateInfo.yearProgress / 100;
    const offset = circumference * (1 - progress);

    this.progressFill.style.strokeDashoffset = offset;
  }

  updateClockHands() {
    const now = new Date();
    const hours = now.getHours() % 12;
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();

    // Smooth hour hand movement including minutes
    const hourAngle = (hours + minutes / 60) * 30;
    // Smooth minute hand movement including seconds
    const minuteAngle = (minutes + seconds / 60) * 6;

    this.hourHand.style.transform = `translateX(-50%) rotate(${hourAngle}deg)`;
    this.minuteHand.style.transform = `translateX(-50%) rotate(${minuteAngle}deg)`;
  }

  updateUnitDots(dateInfo) {
    if (this.unit === 'weeks') {
      this.updateWeekDots(dateInfo);
    } else {
      this.updateMonthDots();
    }
  }

  updateWeekDots(dateInfo) {
    const dayOfYear = dateInfo.dayOfYear;
    const currentWeek = Math.ceil(dayOfYear / 7);

    // Calculate progress within current week (0-100%)
    const dayInWeek = ((dayOfYear - 1) % 7) + 1;
    const weekProgress = ((dayInWeek - 1 + dateInfo.dayProgressPercent / 100) / 7) * 100;

    this.unitDots.forEach((dot, index) => {
      const fill = this.unitDotFills[index];
      const weekNum = index + 1;
      dot.classList.remove('filled', 'current');

      if (weekNum < currentWeek) {
        // Past weeks: fully filled
        dot.classList.add('filled');
        fill.style.height = '100%';
      } else if (weekNum === currentWeek) {
        // Current week: partial fill
        dot.classList.add('current');
        fill.style.height = `${weekProgress}%`;
      } else {
        // Future weeks: empty
        fill.style.height = '0%';
      }
    });
  }

  updateMonthDots() {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentDay = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), currentMonth + 1, 0).getDate();
    const dayProgress = (currentDay / daysInMonth) * 100;

    this.unitDots.forEach((dot, index) => {
      const fill = this.unitDotFills[index];
      dot.classList.remove('filled', 'current');

      if (index < currentMonth) {
        // Past months: fully filled
        dot.classList.add('filled');
        fill.style.height = '100%';
      } else if (index === currentMonth) {
        // Current month: partial fill based on day
        dot.classList.add('current');
        fill.style.height = `${dayProgress}%`;
      } else {
        // Future months: empty
        fill.style.height = '0%';
      }
    });
  }

  startClockUpdate() {
    // Update clock hands every second
    this.clockInterval = setInterval(() => {
      this.updateClockHands();
    }, 1000);
  }

  unmount() {
    document.body.classList.remove('layout-clock');
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
    this.container.innerHTML = '';
  }
}
