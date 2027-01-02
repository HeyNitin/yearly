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
import { WhatsNew, RELEASE } from './components/WhatsNew.js';
import { Notifications } from './components/Notifications.js';
import { startPointers } from './components/Pointers.js';
import { Tooltip } from './components/Tooltip.js';
import { Personal } from './components/Personal.js';
import { NewYear } from './components/NewYear.js';
import { ShareCard } from './components/ShareCard.js';
import { DateBook, latestDue } from './dates/DateBook.js';
import { DateMarks } from './dates/DateMarks.js';
import { DatesPanel } from './dates/DatesPanel.js';
import { BackupSettings } from './dates/BackupSettings.js';
import { DayPopup } from './dates/DayPopup.js';
import { Celebration } from './dates/Celebration.js';
import { JarBook } from './jar/JarBook.js';
import { JarScreen } from './jar/JarScreen.js';
import { SettingsBook } from './core/SettingsBook.js';
import { armAlarm } from './components/Alarm.js';
import { JarSync } from './jar/JarSync.js';
import { driveAvailable } from './jar/drive.js';
import { JarSettings } from './jar/JarSettings.js';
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
    this.dates = optional(() => new DateBook(this.store));
    this.tooltip = optional(() => new Tooltip('grid-container', this.dates));
    this.newYear = optional(() => new NewYear(this.store));
    this.celebration = optional(() => new Celebration(this.store, this.dates));
    this.themeManager = new ThemeManager(this.store);
    this.layoutManager = new LayoutManager('grid-container');
    
    // Pass a callback to change precision in real-time
    this.settingsModal = new SettingsModal(this.store, this.layoutManager, (newPrecision) => {
        this.loop.setPrecision(newPrecision);
        window.dispatchEvent(new Event('rings-changed'));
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
    this.layoutManager.services = { dates: this.dates, openJar: () => this.jar?.open() };
    const currentUnit = settings.layout === 'grid' ? settings.gridUnit :
                        settings.layout === 'clock' ? settings.clockUnit : null;
    this.layoutManager.init(settings.layout, getDateInfo(), currentUnit);

    // Marked dates and tasks: dots on the layouts, the card for a day, and the
    // Dates tab in Settings
    optional(() => this.dates.init(settings));
    optional(() => new DateMarks('grid-container', this.dates));
    optional(() => new DatesPanel(this.dates));
    // A task already due is not announced back to the person who just added it
    optional(() => new DayPopup('grid-container', this.dates, {
      onAdd: (item) => {
        const due = latestDue(item);
        if (due) this.notifications?.seen([due]);
      }
    }));
    optional(() => this.celebration.init(settings));
    optional(() => armAlarm());
    this.personal = optional(() => new Personal(this.dates, settings));

    optional(() => new ShareCard(this.newYear, this.celebration));

    // Memory Jar: starts once its slips are read
    optional(() => {
      const jar = new JarBook();
      this.layoutManager.services.jarBook = jar;
      const screen = new JarScreen(jar);
      // Backup is an extra: without it the jar works as before
      const book = new SettingsBook();
      const sync = driveAvailable() ? optional(() => new JarSync(jar, this.dates, book)) : null;
      new JarSettings(jar);
      optional(() => new BackupSettings(jar, this.dates, sync, book));
      this.jarLoading = true;
      Promise.all([jar.load(), book.load()]).then(() => {
        this.jar = screen;
        this.jarLoading = false;
        sync?.start();
        window.dispatchEvent(new Event('rings-changed'));
      });
    });

    // 4. Start Loop
    this.loop.start(settings.precision);

    // 5. Word for the year. The new year screen waits on a first run.
    // Nor on a first visit to the web demo, which starts with the tour
    const autoShow = Boolean(settings.onboardingCompleted) || new URLSearchParams(location.search).has('newyear');
    optional(() => this.newYear?.init(settings, { autoShow }));

    // 6. Tell existing users about the last big release, once. It waits for
    // the new year screen to close. ?whatsnew previews it.
    const preview = new URLSearchParams(location.search).has('whatsnew');
    const unseen = isExtension && settings.onboardingCompleted && settings.whatsNewSeen !== RELEASE;
    if (preview || unseen) {
      this.whatsNew = optional(() => new WhatsNew(this.store, {
        preview,
        layout: settings.layout,
        isBusy: () => Boolean(this.newYear?.screen)
      }));
    }

    // 7. The bell, which opens itself on the first open of a day with something
    // on it. ?on=YYYY-MM-DD previews a day, every time.
    const dayPreview = new URLSearchParams(location.search).has('on');
    this.notifications = optional(() => new Notifications(this.store, this.dates, {
      shownOn: settings.popupShownOn,
      asked: settings.taskAsked,
      preview: dayPreview,
      autoOpen: dayPreview || (isExtension && settings.onboardingCompleted),
      // Waits its turn behind the jar loading and the full screens
      isBusy: () => this.jarLoading || Boolean(this.newYear?.screen) ||
        Boolean(this.whatsNew && !this.whatsNew.done) ||
        // Not over the tour, or while a slip is being written
        Boolean(document.querySelector('.onboarding-modal, #jar-screen:not([hidden]), #day-popup:not([hidden])'))
    }));

    // 8. Show onboarding for first-time users. The web demo also offers the
    // extension, and points at the jar and Settings after the tour. Its file is
    // outside newtab/, so it is never part of the extension.
    if (!isExtension) {
      document.getElementById('install-link').hidden = false;
      const preview = ['on', 'newyear', 'whatsnew'].some((key) => new URLSearchParams(location.search).has(key));
      import('../../web/demo.js')
        .then(({ startDemo }) => startDemo(this.store, settings, { preview }))
        .catch((error) => console.warn('Yearly: the demo guide failed to start', error));
      // On your own machine only: a pencil to change today
      if (['localhost', '127.0.0.1'].includes(location.hostname)) {
        import('../../web/dev.js')
          .then(({ startDev }) => startDev())
          .catch((error) => console.warn('Yearly: the local tools failed to start', error));
      }
    } else if (!settings.onboardingCompleted) {
      // The tour covers everything, so a new user has nothing to catch up on
      this.store.setWhatsNewSeen(RELEASE);
      // Keeps the layout they start on. Unsaved, finishing the tour would turn
      // the next tab into the old default, Clock.
      this.store.setLayout(settings.layout);
      new OnboardingModal(this.store, () => optional(() => startPointers({ fromStart: true }))).show();
    } else {
      // Whatever a new user has not closed yet. Nothing for anyone else.
      optional(() => startPointers());
    }
  }

  tick(dateInfo) {
    this.header.update(dateInfo, this.loop.precision);
    this.themeManager.refresh();
    this.newYear?.check(dateInfo);
    this.celebration?.check(dateInfo);
    this.jar?.check();
    this.whatsNew?.check();
    if (this.celebration?.info) this.notifications?.check(this.celebration.lastDay, this.jar);

    // In Hyper mode this runs every frame; shapes only need one redraw a second
    const second = Math.floor(Date.now() / 1000);
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.layoutManager.update(dateInfo);
      this.personal?.update();
    }
  }
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const app = new App();
    app.init();
});
