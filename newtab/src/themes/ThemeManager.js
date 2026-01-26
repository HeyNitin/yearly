/**
 * ThemeManager.js
 * Manages theme application, mode selection, and UI state
 */

export class ThemeManager {
  constructor(store) {
    this.store = store;
    this.themeCards = document.querySelectorAll('.theme-card');
    this.modeOption = document.getElementById('monochrome-mode-option');
    this.modeTabs = document.querySelectorAll('.mode-tab');
    this.currentTheme = 'monochrome';
    this.monochromeMode = 'auto'; // 'light' | 'dark' | 'auto'
    this.transitionTimer = null;
  }

  init(currentTheme, monochromeMode) {
    this.currentTheme = currentTheme;
    this.monochromeMode = monochromeMode;

    // Apply effective theme based on time
    this.applyEffectiveTheme();

    // Update UI
    this.updateActiveCard(currentTheme);
    this.updateActiveTab(monochromeMode);
    this.updateModeVisibility(currentTheme);

    // Schedule next transition (only matters for auto mode)
    this.scheduleNextTransition();

    // Bind theme card click events
    this.themeCards.forEach(card => {
      card.addEventListener('click', () => {
        const theme = card.dataset.theme;
        this.currentTheme = theme;
        this.applyEffectiveTheme();
        this.updateActiveCard(theme);
        this.updateModeVisibility(theme);
        this.store.setTheme(theme);
      });
    });

    // Bind mode tab click events
    this.modeTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.mode;
        this.monochromeMode = mode;
        this.store.setMonochromeMode(mode);
        this.updateActiveTab(mode);
        this.applyEffectiveTheme();
        // Reschedule transition timer based on new mode
        this.scheduleNextTransition();
      });
    });
  }

  /**
   * Check if current time is in dark period (6 PM to 6 AM)
   */
  isDarkTime() {
    const hour = new Date().getHours();
    return hour >= 18 || hour < 6;
  }

  /**
   * Apply the effective theme based on current settings and time
   */
  applyEffectiveTheme() {
    let effectiveTheme = this.currentTheme;

    if (this.currentTheme === 'monochrome') {
      if (this.monochromeMode === 'dark') {
        effectiveTheme = 'monochrome-dark';
      } else if (this.monochromeMode === 'auto' && this.isDarkTime()) {
        effectiveTheme = 'monochrome-dark';
      }
      // monochromeMode === 'light' stays as 'monochrome'
    }

    document.documentElement.setAttribute('data-theme', effectiveTheme);
  }

  /**
   * Show/hide mode tabs based on selected theme
   */
  updateModeVisibility(theme) {
    if (theme === 'monochrome') {
      this.modeOption.classList.add('visible');
    } else {
      this.modeOption.classList.remove('visible');
    }
  }

  /**
   * Update active state on mode tabs
   */
  updateActiveTab(activeMode) {
    this.modeTabs.forEach(tab => {
      if (tab.dataset.mode === activeMode) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });
  }

  /**
   * Update active state on theme cards
   */
  updateActiveCard(activeTheme) {
    this.themeCards.forEach(card => {
      if (card.dataset.theme === activeTheme) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });
  }

  /**
   * Schedule automatic theme transition at 6 AM or 6 PM
   * Only runs timer when mode is 'auto'
   */
  scheduleNextTransition() {
    // Clear any existing timer
    if (this.transitionTimer) {
      clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }

    // Only schedule if in auto mode and using monochrome theme
    if (this.monochromeMode !== 'auto' || this.currentTheme !== 'monochrome') {
      return;
    }

    const now = new Date();
    const hour = now.getHours();

    // Calculate next transition time (6 AM or 6 PM)
    const nextTransition = new Date(now);
    if (hour >= 18) {
      // After 6 PM, next transition is 6 AM tomorrow
      nextTransition.setDate(nextTransition.getDate() + 1);
      nextTransition.setHours(6, 0, 0, 0);
    } else if (hour >= 6) {
      // Between 6 AM and 6 PM, next transition is 6 PM today
      nextTransition.setHours(18, 0, 0, 0);
    } else {
      // Before 6 AM, next transition is 6 AM today
      nextTransition.setHours(6, 0, 0, 0);
    }

    const msUntilTransition = nextTransition.getTime() - now.getTime();

    this.transitionTimer = setTimeout(() => {
      this.applyEffectiveTheme();
      this.scheduleNextTransition(); // Schedule the next one
    }, msUntilTransition);
  }
}
