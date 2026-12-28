/**
 * Store.js
 * Wrapper for chrome.storage.local to handle specific settings
 */

export class Store {
  constructor() {
    this.defaults = {
      theme: 'monochrome',
      precision: 'high',
      layout: 'circular-calendar',
      monochromeMode: 'auto',
      gridUnit: 'days',    // 'days' | 'weeks' | 'months'
      clockUnit: 'weeks',  // 'weeks' | 'months'
      onboardingCompleted: false
    };
  }

  async load() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['theme', 'precision', 'layout', 'monochromeMode', 'gridUnit', 'clockUnit', 'onboardingCompleted'], (result) => {
        const settings = {
          theme: result.theme || this.defaults.theme,
          precision: result.precision || this.defaults.precision,
          // Existing users who never picked a layout keep the old default (Clock)
          layout: result.layout || (result.onboardingCompleted ? 'clock' : this.defaults.layout),
          monochromeMode: result.monochromeMode || this.defaults.monochromeMode,
          gridUnit: result.gridUnit || this.defaults.gridUnit,
          clockUnit: result.clockUnit || this.defaults.clockUnit,
          onboardingCompleted: result.onboardingCompleted || this.defaults.onboardingCompleted
        };
        // Sync localStorage cache for instant theme loading on next visit
        localStorage.setItem('theme', settings.theme);
        localStorage.setItem('monochromeMode', settings.monochromeMode);
        resolve(settings);
      });
    });
  }

  setTheme(theme) {
    chrome.storage.local.set({ theme });
    localStorage.setItem('theme', theme);
  }

  setPrecision(precision) {
    chrome.storage.local.set({ precision });
  }

  setLayout(layout) {
    chrome.storage.local.set({ layout });
  }

  setMonochromeMode(mode) {
    chrome.storage.local.set({ monochromeMode: mode });
    localStorage.setItem('monochromeMode', mode);
  }

  setGridUnit(unit) {
    chrome.storage.local.set({ gridUnit: unit });
  }

  setClockUnit(unit) {
    chrome.storage.local.set({ clockUnit: unit });
  }

  setOnboardingCompleted() {
    chrome.storage.local.set({ onboardingCompleted: true });
  }
}
