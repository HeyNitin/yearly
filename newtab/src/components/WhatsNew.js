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
                <svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm0-13a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>
              </div>
              <div class="feature-text">
                <strong>A new layout: Rings</strong>
                <span>Your year and today in one circle. Pick it in Settings, under Layouts</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Your day in Rings</strong>
                <span>Today’s one thing, a focus timer, habit dots and an evening wrap-up</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M12 6a2 2 0 0 0 2-2c0-.4-.1-.7-.3-1L12 0l-1.7 3c-.2.3-.3.6-.3 1a2 2 0 0 0 2 2zm6 3h-5V7h-2v2H6a3 3 0 0 0-3 3v10h18V12a3 3 0 0 0-3-3z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Birthdays</strong>
                <span>Add your date of birth in Settings, under Others, to mark your own</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Colourful slips</strong>
                <span>Kinds of moments in the jar, your own categories and 1,000 characters</span>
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
