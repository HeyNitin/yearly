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
import { OnboardingModal } from './components/OnboardingModal.js';
import { Tooltip } from './components/Tooltip.js';
import { NewYear } from './components/NewYear.js';
import { isExtension } from './core/storage.js';
import { getDateInfo } from './utils/dateUtils.js';

// Extras such as the tooltip must never stop the year from showing. A failure
// is logged and that one feature is left out.
const optional = (create) => {
  try {
    return create();
  } catch (error) {
    console.warn('Yearly: a feature failed to start', error);
    return null;
  }
};

class App {
  constructor() {
    this.store = new Store();
    this.header = new Header();
    this.tooltip = optional(() => new Tooltip('grid-container'));
    this.newYear = optional(() => new NewYear(this.store));
    this.themeManager = new ThemeManager(this.store);
    this.layoutManager = new LayoutManager('grid-container');
    
    // Pass a callback to change precision in real-time
    this.settingsModal = new SettingsModal(this.store, this.layoutManager, (newPrecision) => {
        this.loop.setPrecision(newPrecision);
    });

    this.loop = new Loop((dateInfo) => this.tick(dateInfo));
  }

  async init() {
    // 1. Load Settings
    const settings = await this.store.load();

    // 2. Initialize Subsystems
    this.themeManager.init(settings.theme, settings.monochromeMode);
    document.body.classList.add('theme-ready');
    this.settingsModal.init(settings.precision, settings.layout, settings.gridUnit, settings.clockUnit);

    // 3. Initialize Layout with appropriate unit
    const currentUnit = settings.layout === 'grid' ? settings.gridUnit :
                        settings.layout === 'clock' ? settings.clockUnit : null;
    this.layoutManager.init(settings.layout, getDateInfo(), currentUnit);

    // 4. Start Loop
    this.loop.start(settings.precision);

    // 5. Word for the year. The new year screen waits on a first run.
    const autoShow = !isExtension || settings.onboardingCompleted;
    optional(() => this.newYear?.init(settings, { autoShow }));

    // 6. Show onboarding for first-time users. The web demo skips it and
    // offers the extension instead.
    if (!isExtension) {
      document.getElementById('install-link').hidden = false;
    } else if (!settings.onboardingCompleted) {
      const onboarding = new OnboardingModal(this.store, () => {});
      onboarding.show();
    }
  }

  tick(dateInfo) {
    this.header.update(dateInfo, this.loop.precision);
    this.themeManager.refresh();
    this.newYear?.check(dateInfo);

    // In Hyper mode this runs every frame; shapes only need one redraw a second
    const second = Math.floor(Date.now() / 1000);
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.layoutManager.update(dateInfo);
    }
  }
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const app = new App();
    app.init();
});
