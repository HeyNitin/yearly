/**
 * dateUtils.js
 * Handles all date-related calculations for Year Progress
 */

export const getLeapYearInfo = (year) => {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const totalDays = isLeap ? 366 : 365;
  return { isLeap, totalDays };
};

export const getDateInfo = (now = new Date()) => {
  const year = now.getFullYear();
  const { totalDays } = getLeapYearInfo(year);

  // Fix: Use noon-to-noon comparison to avoid DST off-by-one errors
  const currentNoon = new Date(year, now.getMonth(), now.getDate(), 12, 0, 0);
  const startNoon = new Date(year, 0, 1, 12, 0, 0);
  const oneDay = 1000 * 60 * 60 * 24;
  const diff = currentNoon - startNoon;
  const dayOfYear = Math.round(diff / oneDay) + 1;

  const nowStartOfDay = new Date(year, now.getMonth(), now.getDate());
  const msPassedToday = now - nowStartOfDay;
  const dayProgressPercent = (msPassedToday / oneDay) * 100;

  const yearProgress = ((dayOfYear - 1) + (msPassedToday / oneDay)) / totalDays * 100;

  return {
    year,
    dayOfYear,
    totalDays,
    dayProgressPercent,
    yearProgress
  };
};
