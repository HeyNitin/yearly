/**
 * TodayPopup.js
 * The first time a tab is opened on a day with something on it, lists the
 * day's events and the Memory Jar reminder if one is due.
 */

import { JAR_ICON } from './jarIcon.js';

const STAR = '<svg viewBox="0 0 24 24"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>';

export class TodayPopup {
  constructor(store, { shownOn = null, preview = false, isBusy = () => false } = {}) {
    this.store = store;
    this.shownOn = shownOn;
    this.preview = preview;
    this.isBusy = isBusy;
    this.done = false;
    this.modal = null;
  }

  // Called on every tick until it can decide, once, for this page. A tab left
  // open does not pop up later.
  check(day, events, jar) {
    if (this.done || this.isBusy() || document.visibilityState !== 'visible') return;
    this.done = true;
    const reminder = jar?.due() ?? null;
    if (!events.length && !reminder) return;
    if (!this.preview) {
      if (this.shownOn === day) return;
      this.store.setPopupShownOn(day);
    }
    this.show(events, jar, reminder);
  }

  show(events, jar, reminder) {
    const modal = document.createElement('div');
    modal.className = 'onboarding-modal whats-new today-popup';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'today-popup-title');
    modal.innerHTML = `
      <div class="onboarding-content">
        <div class="onboarding-step">
          <h2 id="today-popup-title">Today</h2>
          <div class="customize-features"></div>
        </div>
        <div class="onboarding-footer">
          <button type="button" class="onboarding-btn next">Got it</button>
        </div>
      </div>
    `;

    const list = modal.querySelector('.customize-features');
    const row = (icon, title, detail) => {
      const item = document.createElement('div');
      item.className = 'feature-item';
      item.innerHTML = `<div class="feature-icon">${icon}</div><div class="feature-text"><strong></strong><span></span></div>`;
      // Names are typed by people, so they go in as text
      item.querySelector('strong').textContent = title;
      item.querySelector('span').textContent = detail;
      list.append(item);
      return item;
    };
    events.forEach((name) => row(STAR, name, ''));

    if (reminder) {
      const item = row(JAR_ICON, 'Your Memory Jar is waiting', 'Seal one good moment.');
      item.querySelector('.feature-icon').classList.add('jar-feature');
      const write = document.createElement('button');
      write.type = 'button';
      write.className = 'onboarding-btn back today-write';
      write.textContent = 'Write a note';
      write.addEventListener('click', () => { this.close(); jar.open(); });
      item.append(write);
      jar.reminded(reminder);
    }

    modal.querySelector('.next').addEventListener('click', () => this.close());
    modal.addEventListener('click', (e) => e.target === modal && this.close());
    modal.addEventListener('keydown', (e) => e.key === 'Escape' && this.close());

    document.body.appendChild(modal);
    this.modal = modal;
    modal.querySelector('.next').focus();
  }

  close() {
    this.modal.remove();
    this.modal = null;
  }
}
