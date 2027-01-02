/**
 * ringsText.js
 * The words of the ring layout: how far along a period is, the line that only
 * shows when a day is a turning point, and what is coming up. No browser code.
 */

import { getDateInfo } from '../utils/dateUtils.js';
import { format } from '../jar/reminders.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const month = (date) => date.toLocaleDateString('en-US', { month: 'long' });

const leftToday = (now) => {
  const minutes = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
};

// `which` picks another month of this year, counted from 0
export function period(name, now, which = now.getMonth(), decimals = 4) {
  const { year, yearProgress, dayProgressPercent, totalDays, dayOfYear } = getDateInfo(now);
  const day = dayProgressPercent / 100;
  if (name === 'day') return `${Math.floor(dayProgressPercent)}% of today gone · ${leftToday(now)} left`;
  if (name === 'week') {
    // Monday first
    const passed = (now.getDay() + 6) % 7;
    return `${Math.floor(((passed + day) / 7) * 100)}% of the week gone · ${plural(6 - passed, 'day')} left`;
  }
  if (name === 'month') {
    const label = month(new Date(year, which, 1, 12));
    const length = new Date(year, which + 1, 0).getDate();
    if (which < now.getMonth()) return `${label} is done`;
    if (which > now.getMonth()) return `${label} · ${plural(length, 'day')}`;
    return `${Math.floor(((now.getDate() - 1 + day) / length) * 100)}% of ${label} gone · ${plural(length - now.getDate(), 'day')} left`;
  }
  return `${yearProgress.toFixed(decimals)}% of ${year} gone · ${plural(totalDays - dayOfYear, 'day')} left`;
}

// Says something only at a turning point, and nothing otherwise
export function moment(now) {
  const { year, dayOfYear, totalDays } = getDateInfo(now);
  const left = totalDays - dayOfYear;
  const inMonth = new Date(year, now.getMonth() + 1, 0).getDate() - now.getDate();
  if (left === 0) return `The last day of ${year}`;
  if (dayOfYear === 1) return `Day 1 of ${totalDays}`;
  if (left === 100) return `100 days left in ${year}`;
  if (dayOfYear === Math.ceil(totalDays / 2)) return `Halfway through ${year}`;
  if (now.getHours() >= 22) return `${leftToday(now)} left today`;
  if (inMonth === 0) return `The last day of ${month(now)}`;
  if (now.getDate() === 1) return `A new month: ${month(now)}`;
  if (inMonth < 7) return `Last week of ${month(now)}`;
  return '';
}

// What is still ahead, within a year: later today, then the days after. Things
// that repeat daily or weekly would crowd everything else out, so are left out.
export function upcoming(eventsFor, now) {
  const today = format(now);
  const until = format(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
  const time = now.toTimeString().slice(0, 5);
  return [...eventsFor(now.getFullYear()), ...eventsFor(now.getFullYear() + 1)]
    .filter(({ date, done, repeat, time: at }) => !done && !['daily', 'days', 'weekly'].includes(repeat) &&
      date < until && (date > today || (date === today && at > time)))
    .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`));
}
