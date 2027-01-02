/**
 * WhatsNew.js
 * Shown once to people who already had Yearly, after a significant release.
 * Change RELEASE and the list together (see CLAUDE.md).
 */

export const RELEASE = '1.5';

export class WhatsNew {
  constructor(store, { preview = false, isBusy = () => false, layout = '' } = {}) {
    this.store = store;
    this.layout = layout;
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
    // Anyone on another layout is offered the new one, and keeps theirs if not
    const offer = this.layout !== 'rings';
    modal.innerHTML = `
      <div class="onboarding-content">
        <div class="onboarding-step">
          <h2 id="whats-new-title">New in Yearly: Rings</h2>
          <img class="whats-new-shot" src="../images/layout-rings.jpg" alt="The Rings layout: your year and today in one circle, with your tasks and what’s coming up">
          <p>Your year and your day in one circle, with today on the left and what’s next on the right.</p>
          <div class="customize-features">
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61 1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.96 8.96 0 0 0 12 4a9 9 0 1 0 9 9c0-2.12-.74-4.07-1.97-5.61z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Focus timer</strong>
                <span>Rings when you’re done</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Habit dots</strong>
                <span>Tick off up to three habits</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M12 6a2 2 0 0 0 2-2c0-.4-.1-.7-.3-1L12 0l-1.7 3c-.2.3-.3.6-.3 1a2 2 0 0 0 2 2zm6 3h-5V7h-2v2H6a3 3 0 0 0-3 3v10h18V12a3 3 0 0 0-3-3z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Birthdays and slips</strong>
                <span>Your birthday, and colour slips</span>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg viewBox="0 0 24 24"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4a7.5 7.5 0 0 0-6.64 4.04A5.99 5.99 0 0 0 6 20h13a5 5 0 0 0 .35-9.96z"/></svg>
              </div>
              <div class="feature-text">
                <strong>Fuller backup</strong>
                <span>Drive keeps habits and settings</span>
              </div>
            </div>
          </div>
        </div>
        <div class="onboarding-footer">
          ${offer ? '<button type="button" class="onboarding-btn back">Keep my layout</button>' : ''}
          <button type="button" class="onboarding-btn next">${offer ? 'Try Rings' : 'Got it'}</button>
        </div>
      </div>
    `;

    const first = modal.querySelector('button');
    first.addEventListener('click', () => this.close());
    if (offer) modal.querySelector('.next').addEventListener('click', () => this.tryRings());
    modal.addEventListener('click', (e) => e.target === modal && this.close());
    modal.addEventListener('keydown', (e) => e.key === 'Escape' && this.close());

    document.body.appendChild(modal);
    this.modal = modal;
    modal.querySelector('.next').focus();
  }

  tryRings() {
    this.close();
    if (this.preview) return;
    this.store.setLayout('rings');
    location.reload();
  }

  close() {
    this.done = true;
    if (!this.preview) this.store.setWhatsNewSeen(RELEASE);
    this.modal.remove();
  }
}
