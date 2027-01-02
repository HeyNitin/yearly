/**
 * repeat.js
 * Words and presets for "on these days of the week". Days are Date#getDay
 * numbers, listed Monday first. No browser code here.
 */

export const WEEK = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKENDS = [6, 0];
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const cleanDays = (days) => WEEK.filter((day) => (days || []).includes(day));

const same = (a, b) => a.length === b.length && b.every((day) => a.includes(day));

// Which preset a choice of days is
export const presetOf = (days) =>
  (same(days, WEEKDAYS) ? 'weekdays' : same(days, WEEKENDS) ? 'weekends' : 'custom');

export const daysLabel = (days) => {
  const chosen = cleanDays(days);
  if (chosen.length === 7) return 'Every day';
  if (same(chosen, WEEKDAYS)) return 'Weekdays';
  if (same(chosen, WEEKENDS)) return 'Weekends';
  return chosen.map((day) => SHORT[day]).join(', ');
};

const OFTEN = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Every year' };
export const repeatLabel = ({ repeat, days }) => (repeat === 'days' ? daysLabel(days) : OFTEN[repeat] || '');
