/**
 * WhatsNew.js
 * Shown once to people who already had Yearly, after a significant release.
 * Change RELEASE and the list together (see CLAUDE.md).
 */

export const RELEASE = '1.5';

export class WhatsNew {
  constructor(store, { preview = false, isBusy = () => false } = {}) {
    this.store = store;
    this.preview = preview;
    this.isBusy = isBusy;
    this.done = false;
    this.modal = null;
  }

  // Called on every tick, so it can wait while another screen is up
  check() {
    if (this.done || this.modal || this.isBusy()) return;
    this.show();
  }

  show() {
    const modal = document.createElement('div');
    modal.className = 'onboarding-modal whats-new';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'whats-new-title');
    modal.innerHTML = `
      <div class="onboarding-content">
        <div class="onboarding-step">
          <h2 id="whats-new-title">What's new in Yearly</h2>
          <div class="customize-features">
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Colourful slips</strong>
                <span>Mark a slip as a happy memory, an exciting day, something you’re grateful for or a proud moment</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Your own categories</strong>
                <span>Tap + New in the jar, name it and pick any colour</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Longer notes</strong>
                <span>Each slip now holds 1,000 characters</span>
              </div>
            </div>
          </div>
        </div>
        <div class="onboarding-footer">
          <button type="button" class="onboarding-btn next">Got it</button>
        </div>
      </div>
    `;

    modal.querySelector('button').addEventListener('click', () => this.close());
    modal.addEventListener('click', (e) => e.target === modal && this.close());
    modal.addEventListener('keydown', (e) => e.key === 'Escape' && this.close());

    document.body.appendChild(modal);
    this.modal = modal;
    modal.querySelector('button').focus();
  }

  close() {
    this.done = true;
    if (!this.preview) this.store.setWhatsNewSeen(RELEASE);
    this.modal.remove();
  }
}
