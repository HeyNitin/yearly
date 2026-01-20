/**
 * Store.js
 * Wrapper for chrome.storage.local to handle specific settings
 */

export class Store {
  constructor() {
    this.defaults = {
      theme: 'neon',
      precision: 'high',
      layout: 'grid'
    };
  }

  async load() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['theme', 'precision', 'layout'], (result) => {
        resolve({
          theme: result.theme || this.defaults.theme,
          precision: result.precision || this.defaults.precision,
          layout: result.layout || this.defaults.layout
        });
      });
    });
  }

  setTheme(theme) {
    chrome.storage.local.set({ theme });
  }

  setPrecision(precision) {
    chrome.storage.local.set({ precision });
  }

  setLayout(layout) {
    chrome.storage.local.set({ layout });
  }
}
