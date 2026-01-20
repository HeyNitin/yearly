/**
 * SettingsModal.js
 * Handles the settings popup logic
 */

export class SettingsModal {
  constructor(store, layoutManager, onPrecisionChange) {
    this.store = store;
    this.layoutManager = layoutManager;
    this.onPrecisionChange = onPrecisionChange;

    this.settingsBtn = document.getElementById('settings-btn');
    this.settingsModal = document.getElementById('settings-modal');
    this.closeModalBtn = document.getElementById('close-modal-btn');
    this.precisionRadios = document.querySelectorAll('input[name="precision"]');
    this.layoutCards = document.querySelectorAll('.layout-card');
  }

  init(currentPrecision, currentLayout) {
    this.setupModalToggles();
    this.setupTabNavigation();
    this.setupPrecisionControl(currentPrecision);
    this.setupLayoutCards(currentLayout);
  }

  setupModalToggles() {
    this.settingsBtn.addEventListener('click', () => {
      this.settingsModal.classList.remove('hidden');
    });

    this.closeModalBtn.addEventListener('click', () => {
      this.settingsModal.classList.add('hidden');
    });

    // Click outside to close
    this.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.settingsModal) {
        this.settingsModal.classList.add('hidden');
      }
    });
  }

  setupTabNavigation() {
    const tabs = document.querySelectorAll('.sidebar-tab');
    const panels = document.querySelectorAll('.modal-panel');

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        // Remove active from all
        tabs.forEach(t => t.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));

        // Activate clicked tab and panel
        tab.classList.add('active');
        const panelId = tab.dataset.tab;
        document.querySelector(`[data-panel="${panelId}"]`).classList.add('active');
      });
    });
  }

  setupPrecisionControl(currentPrecision) {
    // Set initial state
    this.precisionRadios.forEach(r => {
      if(r.value === currentPrecision) r.checked = true;
    });

    // Listen for changes
    this.precisionRadios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        const newPrecision = e.target.value;
        this.store.setPrecision(newPrecision);
        if (this.onPrecisionChange) {
          this.onPrecisionChange(newPrecision);
        }
      });
    });
  }

  setupLayoutCards(currentLayout) {
    const layoutList = document.querySelector('.layout-list');

    // Set initial state and move selected to top
    this.layoutCards.forEach(card => {
      if (card.dataset.layout === currentLayout) {
        card.classList.add('active');
        // Move selected card to the top
        layoutList.prepend(card);
      }
    });

    // Listen for clicks
    this.layoutCards.forEach(card => {
      card.addEventListener('click', () => {
        this.layoutCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');

        const layout = card.dataset.layout;
        this.store.setLayout(layout);
        this.layoutManager.setLayout(layout);

        // Move newly selected card to the top
        layoutList.prepend(card);
      });
    });
  }
}
