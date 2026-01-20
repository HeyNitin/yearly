/**
 * Header.js
 * Updates the date and progress text in the header
 */

export class Header {
  constructor() {
    this.currentDateEl = document.getElementById('current-date');
    this.currentYearEl = document.getElementById('current-year');
    this.progressTextEl = document.getElementById('progress-text');
  }

  update(dateInfo, precision) {
    const { year, yearProgress } = dateInfo;
    const now = new Date();
    
    // Update Date/Year only if changed (simple check or just update always, DOM is fast)
    // For clock-like updates, we might want to optimize, but textContent is cheap enough here.
    const options = { month: 'long', day: 'numeric' };
    this.currentDateEl.textContent = now.toLocaleDateString('en-US', options);
    this.currentYearEl.textContent = year;

    // Format based on precision
    const decimals = precision === 'high' ? 6 : 4;
    this.progressTextEl.textContent = `${yearProgress.toFixed(decimals)}% ${year} COMPLETED`;
  }
}
