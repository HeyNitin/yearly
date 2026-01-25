/**
 * Store.js
 * Wrapper for chrome.storage.local to handle specific settings
 */

export class Store {
  constructor() {
    this.defaults = {
      theme: 'monochrome',
      precision: 'normal',
      layout: 'grid'
    };
  }

  async load() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['theme', 'precision', 'layout'], (result) => {
        const settings = {
          theme: result.theme || this.defaults.theme,
          precision: result.precision || this.defaults.precision,
          layout: result.layout || this.defaults.layout
        };
        // Sync localStorage cache for instant theme loading on next visit
        localStorage.setItem('theme', settings.theme);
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
}
