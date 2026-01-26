/**
 * GridLayout.js
 * Implements the standard grid of circles layout
 */

export class GridLayout {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.circles = [];
    this.fills = [];
    this.unit = 'days';
  }

  mount(dateInfo, unit = 'days') {
    this.container.innerHTML = '';
    this.circles = [];
    this.fills = [];
    this.unit = unit;

    const { totalDays } = dateInfo;
    const count = unit === 'days' ? totalDays : unit === 'weeks' ? 52 : 12;

    for (let i = 1; i <= count; i++) {
        const circle = document.createElement('div');
        circle.classList.add('circle');
        circle.id = `${unit}-${i}`;

        const fill = document.createElement('div');
        fill.classList.add('fill-level');
        circle.appendChild(fill);
        this.fills.push(fill);

        // Stagger animation
        const delay = (i / count) * 0.5;
        circle.style.animationDelay = `${delay}s`;

        this.container.appendChild(circle);
        this.circles.push(circle);
    }

    // Initial update to set correct state
    this.update(dateInfo);
  }

  update(dateInfo) {
    if (this.unit === 'days') {
      this.updateDays(dateInfo);
    } else if (this.unit === 'weeks') {
      this.updateWeeks(dateInfo);
    } else {
      this.updateMonths(dateInfo);
    }
  }

  updateDays(dateInfo) {
    const { dayOfYear, dayProgressPercent } = dateInfo;

    this.circles.forEach((circle, index) => {
        const dayNum = index + 1;
        const fill = this.fills[index];

        if (dayNum < dayOfYear) {
            // PAST
            if (!circle.classList.contains('filled')) {
                circle.classList.add('filled');
                circle.classList.remove('current');
                fill.style.height = '100%';
            }
        } else if (dayNum === dayOfYear) {
            // PRESENT
            if (!circle.classList.contains('current')) {
                circle.classList.add('current');
                circle.classList.remove('filled');
            }
            fill.style.height = `${dayProgressPercent}%`;

        } else {
            // FUTURE
            if (circle.classList.contains('filled') || circle.classList.contains('current')) {
                circle.classList.remove('filled', 'current');
                fill.style.height = '0%';
            }
        }
    });
  }

  updateWeeks(dateInfo) {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const dayOfYear = dateInfo.dayOfYear;

    // Calculate current week (1-indexed)
    const currentWeek = Math.ceil(dayOfYear / 7);

    // Calculate progress within current week (0-100%)
    const dayInWeek = ((dayOfYear - 1) % 7) + 1;
    const weekProgress = ((dayInWeek - 1 + dateInfo.dayProgressPercent / 100) / 7) * 100;

    this.circles.forEach((circle, index) => {
        const weekNum = index + 1;
        const fill = this.fills[index];

        if (weekNum < currentWeek) {
            // PAST
            if (!circle.classList.contains('filled')) {
                circle.classList.add('filled');
                circle.classList.remove('current');
                fill.style.height = '100%';
            }
        } else if (weekNum === currentWeek) {
            // PRESENT
            if (!circle.classList.contains('current')) {
                circle.classList.add('current');
                circle.classList.remove('filled');
            }
            fill.style.height = `${weekProgress}%`;
        } else {
            // FUTURE
            if (circle.classList.contains('filled') || circle.classList.contains('current')) {
                circle.classList.remove('filled', 'current');
                fill.style.height = '0%';
            }
        }
    });
  }

  updateMonths(dateInfo) {
    const now = new Date();
    const currentMonth = now.getMonth(); // 0-indexed
    const currentDay = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), currentMonth + 1, 0).getDate();

    // Calculate progress within current month including time of day
    const dayProgress = ((currentDay - 1 + dateInfo.dayProgressPercent / 100) / daysInMonth) * 100;

    this.circles.forEach((circle, index) => {
        const monthNum = index; // 0-indexed to match currentMonth
        const fill = this.fills[index];

        if (monthNum < currentMonth) {
            // PAST
            if (!circle.classList.contains('filled')) {
                circle.classList.add('filled');
                circle.classList.remove('current');
                fill.style.height = '100%';
            }
        } else if (monthNum === currentMonth) {
            // PRESENT
            if (!circle.classList.contains('current')) {
                circle.classList.add('current');
                circle.classList.remove('filled');
            }
            fill.style.height = `${dayProgress}%`;
        } else {
            // FUTURE
            if (circle.classList.contains('filled') || circle.classList.contains('current')) {
                circle.classList.remove('filled', 'current');
                fill.style.height = '0%';
            }
        }
    });
  }

  unmount() {
    this.container.innerHTML = '';
    this.circles = [];
    this.fills = [];
  }
}
