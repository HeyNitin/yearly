/**
 * Store.js
 * Loads and saves the specific settings (see storage.js)
 */

import { storage } from './storage.js';

export class Store {
  constructor() {
    this.defaults = {
      theme: 'monochrome',
      precision: 'high',
      layout: 'rings',
      monochromeMode: 'auto',
      gridUnit: 'days',    // 'days' | 'weeks' | 'months'
      clockUnit: 'weeks',  // 'weeks' | 'months'
      onboardingCompleted: false
    };
  }

  async load() {
    return new Promise((resolve) => {
      storage.get(['theme', 'precision', 'layout', 'monochromeMode', 'gridUnit', 'clockUnit', 'onboardingCompleted', 'newYearSeen', 'yearWord', 'yearWordHidden', 'myDates', 'removedFestivals', 'festivalsOn', 'celebratedOn', 'partiesOn', 'confettiOn', 'festivalConfetti', 'whatsNewSeen', 'popupShownOn', 'removedDates', 'taskAsked', 'kindColors', 'birthDate', 'showAge'], (result) => {
        const settings = {
          theme: result.theme || this.defaults.theme,
          precision: result.precision || this.defaults.precision,
          // Existing users who never picked a layout keep the old default (Clock)
          layout: result.layout || (result.onboardingCompleted ? 'clock' : this.defaults.layout),
          monochromeMode: result.monochromeMode || this.defaults.monochromeMode,
          gridUnit: result.gridUnit || this.defaults.gridUnit,
          clockUnit: result.clockUnit || this.defaults.clockUnit,
          onboardingCompleted: result.onboardingCompleted || this.defaults.onboardingCompleted,
          newYearSeen: result.newYearSeen || null,
          yearWord: result.yearWord || null,
          yearWordHidden: result.yearWordHidden || false,
          myDates: result.myDates || [],
          removedFestivals: result.removedFestivals || [],
          festivalsOn: result.festivalsOn, // undefined until chosen
          celebratedOn: result.celebratedOn || null,
          partiesOn: result.partiesOn || null,
          confettiOn: result.confettiOn, // on until turned off
          festivalConfetti: result.festivalConfetti || {},
          kindColors: result.kindColors || {},
          whatsNewSeen: result.whatsNewSeen || null,
          popupShownOn: result.popupShownOn || null,
          removedDates: result.removedDates || [],
          taskAsked: result.taskAsked || null,
          birthDate: result.birthDate || '',
          showAge: result.showAge || false
        };
        // Sync localStorage cache for instant theme loading on next visit
        localStorage.setItem('theme', settings.theme);
        localStorage.setItem('monochromeMode', settings.monochromeMode);
        resolve(settings);
      });
    });
  }

  setTheme(theme) {
    storage.set({ theme });
    localStorage.setItem('theme', theme);
  }

  setPrecision(precision) {
    storage.set({ precision });
  }

  setLayout(layout) {
    storage.set({ layout });
  }

  setMonochromeMode(mode) {
    storage.set({ monochromeMode: mode });
    localStorage.setItem('monochromeMode', mode);
  }

  setGridUnit(unit) {
    storage.set({ gridUnit: unit });
  }

  setClockUnit(unit) {
    storage.set({ clockUnit: unit });
  }

  setNewYearSeen(year) {
    storage.set({ newYearSeen: year });
  }

  setYearWord(yearWord) {
    storage.set({ yearWord });
  }

  setYearWordHidden(yearWordHidden) {
    storage.set({ yearWordHidden });
  }

  setTaskAsked(taskAsked) {
    storage.set({ taskAsked });
  }

  setRemovedFestivals(removedFestivals) {
    storage.set({ removedFestivals });
  }

  setFestivalsOn(festivalsOn) {
    storage.set({ festivalsOn });
  }

  setConfettiOn(confettiOn) {
    storage.set({ confettiOn });
  }

  setKindColors(kindColors) {
    storage.set({ kindColors });
  }

  setFestivalConfetti(festivalConfetti) {
    storage.set({ festivalConfetti });
  }

  setCelebratedOn(celebratedOn) {
    storage.set({ celebratedOn });
  }

  setPartiesOn(partiesOn) {
    storage.set({ partiesOn });
  }

  setWhatsNewSeen(whatsNewSeen) {
    storage.set({ whatsNewSeen });
  }

  setPopupShownOn(popupShownOn) {
    storage.set({ popupShownOn });
  }

  setOnboardingCompleted() {
    storage.set({ onboardingCompleted: true });
  }
}
