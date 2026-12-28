/**
 * JarScreen.js
 * The jar button, its reminder bubble and the full screen for writing a slip.
 * Sealed slips are only ever counted here, never shown.
 */

import { dueReminder } from './reminders.js';

const UNDO_MS = 10000;
const SHOWN_SLIPS = 24;

export class JarScreen {
  constructor(book) {
    this.book = book;
    const element = (id) => {
      const found = document.getElementById(id);
      if (!found) throw new Error(`Memory Jar: #${id} is missing`);
      return found;
    };
    this.button = element('jar-btn');
    this.bubble = element('jar-bubble');
    this.screen = element('jar-screen');
    this.form = element('jar-form');
    this.text = element('jar-text');
    this.submit = element('jar-add');
    this.slips = element('jar-slips');
    this.countLine = element('jar-count');
    this.status = element('jar-status');
    this.message = element('jar-message');
    this.undo = element('jar-undo');
    this.again = element('jar-again');
    this.lastCheck = null;
    this.last = null;

    this.button.addEventListener('click', () => this.open());
    element('jar-ask').addEventListener('click', () => this.open());
    element('jar-later').addEventListener('click', () => this.dismiss());
    element('jar-close').addEventListener('click', () => this.close());
    this.screen.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
    this.text.addEventListener('input', () => this.book.setDraft(this.text.value));
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.add(); });
    this.undo.addEventListener('click', () => this.takeBack());
    this.again.addEventListener('click', () => this.write());
    book.onChange(() => this.render());
    // Another tab may have written since this one was last looked at
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') book.load().then(() => { this.lastCheck = null; });
    });

    this.button.hidden = false;
  }

  render() {
    const count = this.book.count();
    this.countLine.textContent = count === 1 ? '1 slip in the jar' : `${count} slips in the jar`;
    // Folded slips piled from the bottom of the jar
    this.slips.replaceChildren(...Array.from({ length: Math.min(count, SHOWN_SLIPS) }, (_, i) => {
      const slip = document.createElement('i');
      slip.style.left = `${8 + (i % 4) * 22 + ((i * 7) % 5)}%`;
      slip.style.bottom = `${6 + Math.floor(i / 4) * 11}%`;
      slip.style.transform = `rotate(${((i * 47) % 70) - 35}deg)`;
      return slip;
    }));
  }

  // Called every frame; looks at the reminder once a second
  check() {
    const second = Math.floor(Date.now() / 1000);
    if (second === this.lastCheck || document.visibilityState !== 'visible') return;
    this.lastCheck = second;

    const key = dueReminder(new Date(), this.book.reminders, this.book.notes);
    const seen = this.book.nudge?.key === key;
    const show = Boolean(key) && !(seen && this.book.nudge.dismissed);
    this.button.classList.toggle('due', show);

    // The bubble appears once; after that only the dot stays
    if (!show) this.bubble.hidden = true;
    else if (!seen && this.screen.hidden && !document.querySelector('.onboarding-modal')) {
      this.bubble.hidden = false;
      this.book.setNudge({ key, dismissed: false });
    }
  }

  dismiss() {
    this.bubble.hidden = true;
    this.button.classList.remove('due');
    if (this.book.nudge) this.book.setNudge({ ...this.book.nudge, dismissed: true });
  }

  open() {
    this.bubble.hidden = true;
    this.screen.hidden = false;
    this.book.load().then(() => this.write());
  }

  // Back to an empty (or drafted) slip
  write() {
    clearTimeout(this.timer);
    this.form.hidden = false;
    this.form.classList.remove('folding');
    this.status.hidden = true;
    this.message.textContent = '';
    this.text.value = this.book.draft;
    this.submit.disabled = false;
    this.render();
    this.text.focus();
  }

  close() {
    clearTimeout(this.timer);
    this.screen.hidden = true;
    this.button.focus();
  }

  async add() {
    if (!this.text.value.trim() || this.submit.disabled) return;
    this.submit.disabled = true;
    try {
      this.last = await this.book.add(this.text.value);
    } catch {
      this.status.hidden = false;
      this.message.textContent = 'That could not be saved. Your words are still here.';
      this.undo.hidden = true;
      this.again.hidden = true;
      this.submit.disabled = false;
      return;
    }
    this.button.classList.remove('due');
    this.bubble.hidden = true;

    this.form.classList.add('folding');
    this.status.hidden = false;
    this.message.textContent = 'It comes back at the end of December.';
    this.undo.hidden = false;
    this.again.hidden = false;
    this.again.focus({ preventScroll: true });
    this.timer = setTimeout(() => { this.undo.hidden = true; }, UNDO_MS);
  }

  async takeBack() {
    const { id, text } = this.last;
    await this.book.remove(id);
    this.book.setDraft(text);
    this.write();
  }
}
