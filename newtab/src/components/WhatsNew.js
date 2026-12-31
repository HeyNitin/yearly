/**
 * WhatsNew.js
 * Shown once to people who already had Yearly, after a significant release.
 * Change RELEASE and the list together (see CLAUDE.md).
 */

import { JAR_ICON } from './jarIcon.js';

export const RELEASE = '1.2';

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
                <span>Click the jar and write down a good moment. Slips stay sealed and come back to you at the end of December.</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Your dates and festivals</strong>
                <span>Mark birthdays and deadlines in Settings, under Dates</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Share your year</strong>
                <span>Save today's view as an image</span>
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
