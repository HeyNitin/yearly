/**
 * SettingsModal.js
 * Handles the settings popup logic
 */

export class SettingsModal {
  constructor(store, onPrecisionChange) {
    this.store = store;
    this.onPrecisionChange = onPrecisionChange;
    
    this.settingsBtn = document.getElementById('settings-btn');
    this.settingsModal = document.getElementById('settings-modal');
    this.closeModalBtn = document.getElementById('close-modal-btn');
    this.precisionRadios = document.querySelectorAll('input[name="precision"]');
  }

  init(currentPrecision) {
    this.setupModalToggles();
    this.setupPrecisionControl(currentPrecision);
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
}
