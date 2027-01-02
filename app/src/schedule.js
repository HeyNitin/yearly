/**
 * schedule.js
 * When the phone should ask for a slip. No phone code here, only dates.
 */

import { format } from '../../newtab/src/jar/reminders.js';

const TIMES = { morning: [9, 0], afternoon: [13, 0], evening: [20, 30] };
// Topped up each time the app opens, so these only run out after weeks away
const MOST = 60;
const LOOK_AHEAD = 400;

const asksOn = (day, { every, days, weekday }) => {
  if (every === 'days') return days.includes(day.getDay());
  if (every === 'weekly') return day.getDay() === weekday;
  if (every === 'monthly') return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getDate() === 1;
  return true;
};

// The next reminders, as dates. Today is skipped once something is written.
export function nextReminders(now, settings, notes) {
  if (!settings.on) return [];
  const today = format(now);
  const written = notes.some(({ day }) => day >= today);
  const slots = settings.every === 'daily' || settings.every === 'days' ? settings.slots : ['evening'];
  const found = [];
  for (let ahead = written ? 1 : 0; ahead < LOOK_AHEAD && found.length < MOST; ahead += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
    if (!asksOn(day, settings)) continue;
    Object.keys(TIMES).filter((slot) => slots.includes(slot)).forEach((slot) => {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), ...TIMES[slot]);
      if (at > now) found.push(at);
    });
  }
  return found.slice(0, MOST);
}
