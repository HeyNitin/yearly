/**
 * reminders.js
 * When the jar asks for a note. No browser code here, only dates.
 */

export const SLOTS = { morning: [6, 12], afternoon: [12, 14], evening: [20, 24] };
export const DEFAULTS = { on: true, every: 'daily', slots: ['evening'], weekday: 0, days: [1, 2, 3, 4, 5] };

const pad = (n) => String(n).padStart(2, '0');
export const format = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// A note written before 4 am belongs to the day before
export const noteDay = (now) => format(new Date(now.getTime() - 4 * 3600000));

// Days that still ask if the chosen day was missed
const WEEK_GRACE = 2;
const MONTH_GRACE = 3;

/**
 * Returns a key naming the reminder that is due now, or null. The same key
 * comes back for as long as that one reminder lasts.
 */
export function dueReminder(now, settings, notes) {
  const hour = now.getHours();
  if (!settings.on || hour < 6) return null;
  const today = format(now);
  const writtenSince = (day) => notes.some((note) => note.day >= day);

  if (settings.every === 'daily' || settings.every === 'days') {
    if (settings.every === 'days' && !settings.days.includes(now.getDay())) return null;
    const slot = settings.slots.find((name) => hour >= SLOTS[name][0] && hour < SLOTS[name][1]);
    return slot && !writtenSince(today) ? `${today}:${slot}` : null;
  }

  let asked;
  if (settings.every === 'weekly') {
    const since = (now.getDay() - settings.weekday + 7) % 7;
    if (since > WEEK_GRACE) return null;
    asked = new Date(now.getFullYear(), now.getMonth(), now.getDate() - since);
  } else {
    const lastOfThis = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    if (now.getDate() === lastOfThis.getDate()) asked = lastOfThis;
    else if (now.getDate() <= MONTH_GRACE) asked = new Date(now.getFullYear(), now.getMonth(), 0);
    else return null;
  }
  return writtenSince(format(asked)) ? null : `${today}:${settings.every}`;
}
