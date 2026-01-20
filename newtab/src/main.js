/**
 * main.js
 * Application Entry Point
 */

import { Store } from './core/Store.js';
import { Loop } from './core/Loop.js';
import { ThemeManager } from './themes/ThemeManager.js';
import { LayoutManager } from './layouts/LayoutManager.js';
import { Header } from './components/Header.js';
import { SettingsModal } from './components/SettingsModal.js';
import { getDateInfo } from './utils/dateUtils.js';

class App {
  constructor() {
    this.store = new Store();
    this.header = new Header();
    this.themeManager = new ThemeManager(this.store);
    this.layoutManager = new LayoutManager('grid-container');
    
    // Pass a callback to change precision in real-time
    this.settingsModal = new SettingsModal(this.store, (newPrecision) => {
        this.loop.setPrecision(newPrecision);
    });

    this.loop = new Loop((dateInfo) => this.tick(dateInfo));
  }

  async init() {
    // 1. Load Settings
    const settings = await this.store.load();
    
    // 2. Initialize Subsystems
    this.themeManager.init(settings.theme);
    this.settingsModal.init(settings.precision);
    
    // 3. Initialize Layout
    // For now we only have 'grid', but this could be stored in settings too
    this.layoutManager.init('grid', getDateInfo());

    // 4. Start Loop
    this.loop.start(settings.precision);
  }

  tick(dateInfo) {
    this.header.update(dateInfo, this.loop.precision);
    this.layoutManager.update(dateInfo);
  }
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const app = new App();
    app.init();
});
