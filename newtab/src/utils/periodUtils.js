/**
 * periodUtils.js
 * Text for the hover tooltip: which date(s) a day, week or month is, and where it stands.
 */

import { getDateInfo } from './dateUtils.js';

const format = (date, options) => date.toLocaleDateString('en-US', options);
const short = (date) => format(date, { month: 'short', day: 'numeric' });
// Day 1 is Jan 1; the Date constructor rolls the day number into the right month
const dateOfDay = (year, day) => new Date(year, 0, day, 12);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const describeState = (first, last, today, currentLabel, progress) => {
  if (today > last) return { state: 'past', text: `${plural(today - last, 'day')} ago` };
  if (today < first) return { state: 'future', text: `in ${plural(first - today, 'day')}` };
  return { state: 'current', text: `${currentLabel} · ${Math.floor(progress)}% gone` };
};

/**
 * @param {'day'|'week'|'month'} period
 * @param {number} index 1-based
 */
export const describePeriod = (period, index, now = new Date()) => {
  const { year, dayOfYear: today, totalDays, dayProgressPercent } = getDateInfo(now);
  let first = index;
  let last = index;
  let title;
  let currentLabel = 'Today';

  if (period === 'week') {
    first = (index - 1) * 7 + 1;
    last = index === 52 ? totalDays : first + 6;
    title = `Week ${index} · ${short(dateOfDay(year, first))} – ${short(dateOfDay(year, last))}`;
    currentLabel = 'This week';
  } else if (period === 'month') {
    const dayNumber = (date) => Math.round((date - dateOfDay(year, 1)) / 86400000) + 1;
    first = dayNumber(new Date(year, index - 1, 1, 12));
    last = dayNumber(new Date(year, index, 0, 12));
    title = format(dateOfDay(year, first), { month: 'long', year: 'numeric' });
    currentLabel = 'This month';
  } else {
    title = format(dateOfDay(year, index), { weekday: 'long', month: 'long', day: 'numeric' });
  }

  const progress = ((today - first + dayProgressPercent / 100) / (last - first + 1)) * 100;
  const { state, text } = describeState(first, last, today, currentLabel, progress);
  const lead = period === 'day' ? `Day ${index} of ${totalDays}` : plural(last - first + 1, 'day');

  return { title, detail: `${lead} · ${text}`, state, year, first, last };
};
