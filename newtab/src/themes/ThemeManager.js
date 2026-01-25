/**
 * ThemeManager.js
 * Manages theme application and UI state
 */

export class ThemeManager {
  constructor(store) {
    this.store = store;
    this.themeCards = document.querySelectorAll('.theme-card');
  }

  init(currentTheme) {
    this.applyTheme(currentTheme);
    this.updateActiveCard(currentTheme);

    // Bind click events
    this.themeCards.forEach(card => {
      card.addEventListener('click', () => {
        const theme = card.dataset.theme;
        this.applyTheme(theme);
        this.updateActiveCard(theme);
        this.store.setTheme(theme);
      });
    });
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  updateActiveCard(activeTheme) {
    this.themeCards.forEach(card => {
      if (card.dataset.theme === activeTheme) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });
  }
}
