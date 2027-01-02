/**
 * PhoneJar.js
 * The extension's jar screen, always open and fitted to a phone.
 */

import { JarScreen } from '../../newtab/src/jar/JarScreen.js';

const KEYBOARD_MS = 600;
const OFFERS = 3;

export class PhoneJar extends JarScreen {
  constructor(book, { remind }) {
    super(book);
    this.offer = document.createElement('button');
    this.offer.id = 'jar-offer';
    this.offer.type = 'button';
    this.offer.textContent = 'Remind me every evening';
    this.offer.hidden = true;
    this.offer.addEventListener('click', async () => {
      this.offer.hidden = true;
      this.message.textContent = await remind()
        ? 'Done. We’ll ask at 8:30 pm, unless you’ve already written.'
        : 'Notifications are off for Memory Jar in your phone’s settings.';
    });
    this.status.append(this.offer);
    this.offers = 0;
    // The tallest the screen has been, so the keyboard doesn't squash the jar
    this.fit();
    addEventListener('resize', () => this.fit());
  }

  fit() {
    if (innerWidth !== this.width) this.full = 0;
    this.width = innerWidth;
    this.full = Math.max(this.full, innerHeight);
    document.documentElement.style.setProperty('--full', `${this.full}px`);
  }

  async start() {
    await this.book.load();
    this.screen.hidden = false;
    this.write();
    // The jar is seen first; the keyboard comes with a tap on the slip
    this.text.blur();
  }

  // The app has nothing behind the jar to close to
  close() {}

  // Lets the keyboard slide away first, or the slip would miss the jar
  async add() {
    if (!this.text.value.trim() || this.submit.disabled) return;
    if (innerHeight < this.full - 80) {
      document.activeElement?.blur();
      const until = Date.now() + KEYBOARD_MS;
      while (innerHeight < this.full - 80 && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
    }
    this.screen.scrollTo(0, 0);
    await super.add();
    const added = !this.undo.hidden;
    this.offer.hidden = !added || this.book.reminders.on || this.offers >= OFFERS;
    if (!this.offer.hidden) this.offers += 1;
  }

  // Android's back button: true if it closed something here
  back() {
    if (this.newForm.hidden) return false;
    this.askNew(false);
    return true;
  }
}
