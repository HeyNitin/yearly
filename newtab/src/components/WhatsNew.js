/**
 * WhatsNew.js
 * Shown once to people who already had Yearly, after a significant release.
 * Change RELEASE and the list together (see CLAUDE.md).
 */

import { JAR_ICON } from './jarIcon.js';

export const RELEASE = '1.3';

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
              <div class="feature-icon jar-feature">${JAR_ICON}</div>
              <div class="feature-text">
                <strong>Memory Jar</strong>
                <span>Click the jar and write down a good moment. Slips stay sealed until the end of December.</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Notifications</strong>
                <span>The bell shows today's dates and jar reminders, and what you missed</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4a7.5 7.5 0 0 0-6.64 4.04A5.99 5.99 0 0 0 6 20h13a5 5 0 0 0 .35-9.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Back up your jar</strong>
                <span>Save it to your own Google Drive, from Settings under Memory Jar</span>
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
