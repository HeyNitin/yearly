/**
 * CircularCalendarLayout.js
 * Radial calendar with 365 day spokes, seasons, and month rings
 */

import { getSeasons, getMarkers } from '../utils/dateUtils.js';

export class CircularCalendarLayout {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.config = {
      size: 800,
      center: 400,
      rings: {
        year: 40,
        seasons: 80,
        months: 190,
        daysInner: 230,
        daysOuter: 340,
        dayNumbers: 365
      }
    };

    this.months = [
      { name: 'January', days: 31 },
      { name: 'February', days: 28 },
      { name: 'March', days: 31 },
      { name: 'April', days: 30 },
      { name: 'May', days: 31 },
      { name: 'June', days: 30 },
      { name: 'July', days: 31 },
      { name: 'August', days: 31 },
      { name: 'September', days: 30 },
      { name: 'October', days: 31 },
      { name: 'November', days: 30 },
      { name: 'December', days: 31 }
    ];

    // Seasons with approximate start days (localized by hemisphere)
    this.seasons = getSeasons();

    // Solstices and equinoxes (localized by hemisphere)
    this.markers = getMarkers();
  }

  mount(dateInfo) {
    this.year = dateInfo.year;
    this.months[1].days = this.isLeapYear(dateInfo.year) ? 29 : 28;
    document.body.classList.add('layout-circular-calendar');
    this.container.innerHTML = this.createSVG(dateInfo);
    this.cacheElements();
    this.update(dateInfo);
  }

  createSVG(dateInfo) {
    const { size, center, rings } = this.config;
    const year = new Date().getFullYear();
    const totalDays = this.isLeapYear(year) ? 366 : 365;

    return `
      <div class="circular-calendar-layout">
        <svg class="circular-calendar-svg" viewBox="0 0 ${size} ${size}">
          <defs>
            ${this.createGradients()}
          </defs>

          <!-- Background circles -->
          ${this.createBackgroundRings()}

          <!-- Season arcs and labels -->
          ${this.createSeasonRing(totalDays)}

          <!-- Month labels -->
          ${this.createMonthLabels(totalDays)}

          <!-- Month dividers -->
          ${this.createMonthDividers(totalDays)}

          <!-- Day spokes -->
          <g class="day-spokes">
            ${this.createDaySpokes(totalDays)}
          </g>

          <!-- Day number labels -->
          ${this.createDayNumbers(totalDays)}

          <!-- Solstice/Equinox markers -->
          ${this.createMarkers(totalDays)}

          <!-- Center year -->
          <text
            x="${center}"
            y="${center}"
            class="year-display"
            text-anchor="middle"
            dominant-baseline="central"
          >${year}</text>
        </svg>
      </div>
    `;
  }

  createGradients() {
    // Gradients removed for cleaner look
    return '';
  }

  createBackgroundRings() {
    const { center, rings } = this.config;
    return `
      <circle cx="${center}" cy="${center}" r="${rings.daysOuter + 10}" class="ring-bg outer-ring"/>
      <circle cx="${center}" cy="${center}" r="${rings.daysInner - 10}" class="ring-bg inner-ring"/>
    `;
  }

  createSeasonRing(totalDays) {
    const { center, rings } = this.config;
    const seasonRadius = rings.seasons;
    const arcWidth = 25;
    let elements = '';

    this.seasons.forEach((season, index) => {
      const nextSeason = this.seasons[(index + 1) % this.seasons.length];
      const startAngle = this.dayToAngle(season.startDay, totalDays);

      let endDay = nextSeason.startDay;
      if (endDay < season.startDay) endDay += totalDays;
      const endAngle = this.dayToAngle(endDay, totalDays);

      // Create arc path for this season
      const arcPath = this.describeArc(center, center, seasonRadius, startAngle, endAngle);
      elements += `
        <path
          d="${arcPath}"
          fill="none"
          stroke="${season.color}"
          stroke-width="${arcWidth}"
          opacity="0.3"
          class="season-arc"
        />
      `;

      // Calculate middle angle for label
      let midDay = season.startDay + (endDay - season.startDay) / 2;
      if (midDay > totalDays) midDay -= totalDays;
      const midAngle = this.dayToAngle(midDay, totalDays);
      const labelPos = this.polarToXY(seasonRadius, midAngle);

      elements += `
        <text
          x="${labelPos.x}"
          y="${labelPos.y}"
          class="season-label"
          text-anchor="middle"
          dominant-baseline="central"
          transform="rotate(${midAngle + 90}, ${labelPos.x}, ${labelPos.y})"
        >${season.name}</text>
      `;
    });

    return `<g class="seasons-ring">${elements}</g>`;
  }

  // Helper method for drawing arc paths
  describeArc(x, y, radius, startAngle, endAngle) {
    const startX = x + radius * Math.cos(startAngle * Math.PI / 180);
    const startY = y + radius * Math.sin(startAngle * Math.PI / 180);
    const endX = x + radius * Math.cos(endAngle * Math.PI / 180);
    const endY = y + radius * Math.sin(endAngle * Math.PI / 180);

    // Handle arc spanning more than 180 degrees
    const angleDiff = endAngle - startAngle;
    const largeArcFlag = angleDiff > 180 ? 1 : 0;

    return `M ${startX} ${startY} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY}`;
  }

  createMonthLabels(totalDays) {
    const { center, rings } = this.config;
    const monthRadius = rings.months;
    let elements = '';
    let dayCounter = 0;

    this.months.forEach((month, index) => {
      // Calculate middle of month
      const monthStart = dayCounter + 1;
      const monthMid = dayCounter + month.days / 2;
      dayCounter += month.days;

      const midAngle = this.dayToAngle(monthMid, totalDays);
      const pos = this.polarToXY(monthRadius, midAngle);

      // Rotate text to be readable (flip if on bottom half)
      let rotation = midAngle + 90;
      if (midAngle > 90 && midAngle < 270) {
        rotation += 180;
      }

      elements += `
        <text
          x="${pos.x}"
          y="${pos.y}"
          class="month-label"
          text-anchor="middle"
          dominant-baseline="central"
          transform="rotate(${rotation}, ${pos.x}, ${pos.y})"
        >${month.name}</text>
      `;
    });

    return `<g class="months-ring">${elements}</g>`;
  }

  createMonthDividers(totalDays) {
    const { rings } = this.config;
    let elements = '';
    let dayCounter = 0;

    this.months.forEach((month) => {
      // Line at start of each month
      const angle = this.dayToAngle(dayCounter + 1, totalDays);
      const innerPos = this.polarToXY(rings.months - 30, angle);
      const outerPos = this.polarToXY(rings.daysOuter + 5, angle);

      elements += `
        <line
          x1="${innerPos.x}"
          y1="${innerPos.y}"
          x2="${outerPos.x}"
          y2="${outerPos.y}"
          class="month-divider"
        />
      `;

      dayCounter += month.days;
    });

    return `<g class="month-dividers">${elements}</g>`;
  }

  createDaySpokes(totalDays) {
    const { center, rings } = this.config;
    let spokes = '';

    for (let day = 1; day <= totalDays; day++) {
      const angle = this.dayToAngle(day, totalDays);
      const innerPos = this.polarToXY(rings.daysInner, angle);
      const outerPos = this.polarToXY(rings.daysOuter, angle);

      spokes += `
        <line
          x1="${innerPos.x}"
          y1="${innerPos.y}"
          x2="${outerPos.x}"
          y2="${outerPos.y}"
          class="day-spoke"
          data-day="${day}"
        />
      `;
    }

    return spokes;
  }

  createDayNumbers(totalDays) {
    const { center, rings } = this.config;
    const numberRadius = rings.dayNumbers;
    let elements = '';

    // Label every 5th day, with emphasis on 10th
    for (let day = 5; day <= totalDays; day += 5) {
      const angle = this.dayToAngle(day, totalDays);
      const pos = this.polarToXY(numberRadius, angle);

      // Rotate text to be radial
      let rotation = angle + 90;

      const isMultipleOf10 = day % 10 === 0;

      elements += `
        <text
          x="${pos.x}"
          y="${pos.y}"
          class="day-number ${isMultipleOf10 ? 'major' : 'minor'}"
          text-anchor="middle"
          dominant-baseline="central"
          transform="rotate(${rotation}, ${pos.x}, ${pos.y})"
        >${day}</text>
      `;
    }

    return `<g class="day-numbers">${elements}</g>`;
  }

  createMarkers(totalDays) {
    const { center, rings } = this.config;
    let elements = '';

    this.markers.forEach(marker => {
      const angle = this.dayToAngle(marker.day, totalDays);
      const innerPos = this.polarToXY(rings.daysInner - 15, angle);
      const outerPos = this.polarToXY(rings.daysOuter + 15, angle);

      elements += `
        <line
          x1="${innerPos.x}"
          y1="${innerPos.y}"
          x2="${outerPos.x}"
          y2="${outerPos.y}"
          class="marker-line"
          data-marker="${marker.name}"
        />
      `;
    });

    return `<g class="markers">${elements}</g>`;
  }

  cacheElements() {
    this.daySpokes = this.container.querySelectorAll('.day-spoke');
    this.yearDisplay = this.container.querySelector('.year-display');
  }

  update(dateInfo) {
    // New year: redraw so the centre year and spoke count are right
    if (dateInfo.year !== this.year) {
      this.mount(dateInfo);
      return;
    }

    const currentDay = dateInfo.dayOfYear;
    const spokeLength = this.config.rings.daysOuter - this.config.rings.daysInner; // 110

    // Calculate day progress (0 to 1) based on current time
    const now = new Date();
    const dayProgress = (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86400;
    const filledLength = spokeLength * dayProgress;

    this.daySpokes.forEach(spoke => {
      const day = parseInt(spoke.dataset.day);
      spoke.classList.remove('past', 'current', 'future');
      spoke.style.strokeDasharray = ''; // Reset dasharray

      if (day < currentDay) {
        spoke.classList.add('past');
      } else if (day === currentDay) {
        spoke.classList.add('current');
        // Apply partial fill based on time of day
        spoke.style.strokeDasharray = `${filledLength} ${spokeLength - filledLength}`;
      } else {
        spoke.classList.add('future');
      }
    });
  }

  // Convert day of year to angle (starts at top, goes clockwise)
  dayToAngle(day, totalDays) {
    return ((day - 1) / totalDays) * 360 - 90;
  }

  // Convert polar coordinates to Cartesian
  polarToXY(radius, angleDeg) {
    const rad = angleDeg * Math.PI / 180;
    return {
      x: this.config.center + radius * Math.cos(rad),
      y: this.config.center + radius * Math.sin(rad)
    };
  }

  isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  }

  unmount() {
    document.body.classList.remove('layout-circular-calendar');
    this.container.innerHTML = '';
  }
}
