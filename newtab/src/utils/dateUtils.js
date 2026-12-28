/**
 * dateUtils.js
 * Handles all date-related calculations for Year Progress
 */

export const getLeapYearInfo = (year) => {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const totalDays = isLeap ? 366 : 365;
  return { isLeap, totalDays };
};

// South Asian timezones (use 6 Indian seasons)
const SOUTH_ASIAN_TIMEZONES = [
  'Asia/Kolkata', 'Asia/Calcutta',
  'Asia/Karachi',
  'Asia/Dhaka', 'Asia/Dacca',
  'Asia/Colombo',
  'Asia/Kathmandu', 'Asia/Katmandu'
];

// Southern Hemisphere timezone prefixes
const SOUTHERN_HEMISPHERE_TIMEZONES = [
  'Australia/',
  'Pacific/Auckland',
  'Pacific/Fiji',
  'Antarctica/',
  'America/Buenos_Aires',
  'America/Argentina/',
  'America/Santiago',
  'America/Sao_Paulo',
  'Africa/Johannesburg',
  'Africa/Harare',
  'Indian/Madagascar'
];

export const getRegion = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (SOUTH_ASIAN_TIMEZONES.includes(tz)) return 'south-asia';
    if (SOUTHERN_HEMISPHERE_TIMEZONES.some(prefix => tz.startsWith(prefix))) return 'southern';
    return 'northern';
  } catch {
    return 'northern';
  }
};

// Season data - localized by region
export const getSeasons = () => {
  const region = getRegion();

  // Indian 6 seasons (Ritu system)
  if (region === 'south-asia') {
    return [
      { name: 'Shishir', english: 'Winter', startDay: 356, color: '#4682B4' },
      { name: 'Vasant', english: 'Spring', startDay: 49, color: '#FF69B4' },
      { name: 'Grishma', english: 'Summer', startDay: 110, color: '#FF8C00' },
      { name: 'Varsha', english: 'Monsoon', startDay: 172, color: '#228B22' },
      { name: 'Sharad', english: 'Autumn', startDay: 235, color: '#FFD700' },
      { name: 'Hemant', english: 'Pre-winter', startDay: 296, color: '#CD853F' }
    ];
  }

  // Southern Hemisphere (flipped season names)
  if (region === 'southern') {
    return [
      { name: 'Summer', startDay: 355, color: '#ffb74d' },
      { name: 'Autumn', startDay: 80, color: '#ff8a65' },
      { name: 'Winter', startDay: 172, color: '#6ec6ff' },
      { name: 'Spring', startDay: 266, color: '#81c784' }
    ];
  }

  // Northern Hemisphere (default)
  return [
    { name: 'Winter', startDay: 355, color: '#6ec6ff' },
    { name: 'Spring', startDay: 80, color: '#81c784' },
    { name: 'Summer', startDay: 172, color: '#ffb74d' },
    { name: 'Autumn', startDay: 266, color: '#ff8a65' }
  ];
};

export const getMarkers = () => {
  const region = getRegion();

  // South Asia: no solstice/equinox markers (seasons don't align with them)
  if (region === 'south-asia') {
    return [];
  }

  // Southern Hemisphere (flipped marker names)
  if (region === 'southern') {
    return [
      { name: 'Summer Solstice', day: 355 },
      { name: 'Autumn Equinox', day: 80 },
      { name: 'Winter Solstice', day: 172 },
      { name: 'Spring Equinox', day: 266 }
    ];
  }

  // Northern Hemisphere (default)
  return [
    { name: 'Winter Solstice', day: 355 },
    { name: 'Spring Equinox', day: 80 },
    { name: 'Summer Solstice', day: 172 },
    { name: 'Autumn Equinox', day: 266 }
  ];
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

// The year is shown as 52 weeks. The last one also takes the leftover
// 1 day (2 in leap years), so it runs 8 or 9 days.
export const getWeekInfo = ({ dayOfYear, totalDays, dayProgressPercent }) => {
  const currentWeek = Math.min(Math.ceil(dayOfYear / 7), 52);
  const weekStartDay = (currentWeek - 1) * 7 + 1;
  const weekLength = currentWeek === 52 ? totalDays - weekStartDay + 1 : 7;
  const weekProgress = ((dayOfYear - weekStartDay + dayProgressPercent / 100) / weekLength) * 100;

  return { currentWeek, weekProgress };
};
