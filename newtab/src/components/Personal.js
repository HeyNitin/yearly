/**
 * Personal.js
 * Your date of birth: your own birthday marked, and your age if you turn it on.
 * Also the extra lines of the ring layout. Saved on this device only.
 */

import { storage } from '../core/storage.js';
import { format } from '../jar/reminders.js';

export class Personal {
  constructor(dates, { birthDate = '', showAge = false } = {}) {
    this.birthDate = birthDate;
    this.showAge = showAge;

    this.line = document.createElement('p');
    this.line.id = 'age-line';
    document.getElementById('app').append(this.line);

    // Adding the date and showing the age are separate choices
    const input = document.getElementById('birth-date');
    const toggle = document.getElementById('age-on');
    input.value = birthDate;
    input.max = format(new Date());
    toggle.checked = showAge;
    toggle.disabled = !birthDate;
    input.addEventListener('change', () => {
      const value = /^(19|20)\d\d-\d\d-\d\d$/.test(input.value) && input.value <= input.max ? input.value : '';
      this.birthDate = value;
      toggle.disabled = !value;
      storage.set({ birthDate: value });
      dates.setBirthDate(value);
      this.update();
    });
    toggle.addEventListener('change', () => {
      this.showAge = toggle.checked;
      storage.set({ showAge: this.showAge });
      this.update();
    });

    const boxes = document.querySelectorAll('input[name="rings-extra"]');
    storage.get(['ringsExtra'], ({ ringsExtra = {} }) => boxes.forEach((box) => { box.checked = Boolean(ringsExtra[box.value]); }));
    boxes.forEach((box) => box.addEventListener('change', () => {
      const ringsExtra = Object.fromEntries([...boxes].map((each) => [each.value, each.checked]));
      storage.set({ ringsExtra }, () => window.dispatchEvent(new Event('rings-changed')));
    }));
    this.update();
  }

  // Called on every tick
  update(now = new Date()) {
    this.line.hidden = !this.birthDate || !this.showAge;
    if (this.line.hidden) return;
    const [year, month, day] = this.birthDate.split('-').map(Number);
    let years = now.getFullYear() - year;
    if (now < new Date(now.getFullYear(), month - 1, day)) years -= 1;
    const seconds = Math.floor((now - new Date(year, month - 1, day)) / 1000).toLocaleString('en-US');
    this.line.textContent = `You are ${years}. ${seconds} seconds and counting`;
  }
}
