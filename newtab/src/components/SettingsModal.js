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

    this.currentLayout = 'grid';
    this.gridUnit = 'days';
    this.clockUnit = 'weeks';
  }

  init(currentPrecision, currentLayout, gridUnit, clockUnit) {
    this.currentLayout = currentLayout;
    this.gridUnit = gridUnit || 'days';
    this.clockUnit = clockUnit || 'weeks';

    this.setupModalToggles();
    this.setupTabNavigation();
    this.setupPrecisionControl(currentPrecision);
    this.setupLayoutCards(currentLayout);
    this.setupUnitTabs();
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
        this.currentLayout = layout;
        this.store.setLayout(layout);

        // Get the appropriate unit for this layout
        const unit = this.getUnitForLayout(layout);
        this.layoutManager.setLayout(layout, null, unit);

        // Update unit selector visibility
        this.updateUnitSelectorVisibility();
      });
    });
  }

  setupUnitTabs() {
    // Set initial visibility
    this.updateUnitSelectorVisibility();

    const unitTabsContainers = document.querySelectorAll('.unit-tabs');

    unitTabsContainers.forEach(container => {
      const layoutType = container.dataset.for;
      const tabs = container.querySelectorAll('.unit-tab');

      // Set initial active state based on stored values
      const currentUnit = layoutType === 'grid' ? this.gridUnit : this.clockUnit;
      tabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.unit === currentUnit);
      });

      // Listen for tab clicks
      tabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const unit = tab.dataset.unit;

          // Update active tab state
          tabs.forEach(t => t.classList.remove('active'));
          tab.classList.add('active');

          // Store the unit
          if (layoutType === 'grid') {
            this.gridUnit = unit;
            this.store.setGridUnit(unit);
          } else {
            this.clockUnit = unit;
            this.store.setClockUnit(unit);
          }

          // Re-render layout if this is the active layout
          if (this.currentLayout === layoutType) {
            this.layoutManager.setUnit(unit);
          }
        });
      });
    });
  }

  updateUnitSelectorVisibility() {
    const section = document.getElementById('unit-selector-section');
    const gridSelector = document.getElementById('grid-unit-selector');
    const clockSelector = document.getElementById('clock-unit-selector');

    // Show section only for grid or clock layouts
    const showSection = this.currentLayout === 'grid' || this.currentLayout === 'clock';
    section.classList.toggle('hidden', !showSection);

    // Show appropriate selector
    gridSelector.classList.toggle('hidden', this.currentLayout !== 'grid');
    clockSelector.classList.toggle('hidden', this.currentLayout !== 'clock');
  }

  getUnitForLayout(layout) {
    if (layout === 'grid') return this.gridUnit;
    if (layout === 'clock') return this.clockUnit;
    return null;
  }
}
