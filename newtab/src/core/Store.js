/**
 * Store.js
 * Wrapper for chrome.storage.local to handle specific settings
 */

export class Store {
  constructor() {
    this.defaults = {
      theme: 'neon',
      precision: 'high'
    };
  }

  async load() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['theme', 'precision'], (result) => {
        resolve({
          theme: result.theme || this.defaults.theme,
          precision: result.precision || this.defaults.precision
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
}
