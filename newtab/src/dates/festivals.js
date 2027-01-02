/**
 * festivals.js
 * The dates that come already added. Fixed ones repeat every year. Moving ones
 * are the day people celebrate, so add a new block for each year. They follow
 * the Government of India 2027 holiday list (restricted holidays included)
 * except where the panchang says otherwise: Makar Sankranti is 15 January (the
 * list has the 14th) and Holi is 22 March (the office holiday is the 23rd).
 * Lohri is not on the list. Eid dates depend on the moon.
 */

// Days of mourning or reflection: confetti stays off unless someone ticks it.
// Milad-un-Nabi is also observed by many as Barah Wafat.
export const QUIET = ['Good Friday', 'Milad-un-Nabi', 'Gandhi Jayanti', 'Buddha Purnima'];

// What the share picture says. A festival not listed gets "Happy <name>".
// Days of reflection are only named.
const OWN_WORDS = {
  "New Year's Day": 'Happy New Year',
  'Christmas': 'Merry Christmas',
  'Eid al-Fitr': 'Eid Mubarak',
  'Eid al-Adha': 'Eid al-Adha Mubarak',
  'Gudi Padwa / Ugadi': 'Happy Gudi Padwa and Ugadi',
  'Guru Nanak Jayanti': 'Happy Gurpurab'
};

// `events` are today's, festivals and your own days alike
export function greetingFor(events) {
  const wishes = [];
  const names = [];
  events.forEach(({ kind, name }) => {
    if (kind !== 'festival' || QUIET.includes(name)) names.push(name);
    else wishes.push(OWN_WORDS[name] || `Happy ${name}`);
  });
  // "Happy Makar Sankranti and Pongal" rather than "Happy" twice
  const wish = wishes.map((words, i) => (i ? words.replace(/^Happy /, '') : words)).join(' and ');
  if (!wish) return names.length ? `Today is ${names.join(' and ')}` : '';
  return [wish, ...names].join(' · ');
}

const FIXED = [
  ['01-01', "New Year's Day"],
  ['01-26', 'Republic Day'],
  ['08-15', 'Independence Day'],
  ['10-02', 'Gandhi Jayanti'],
  ['12-25', 'Christmas']
];

const MOVING = {
  2027: [
    ['01-14', 'Lohri'],
    ['01-15', 'Makar Sankranti'],
    ['01-15', 'Pongal'],
    ['02-11', 'Vasant Panchami'],
    ['03-06', 'Maha Shivratri'],
    ['03-10', 'Eid al-Fitr'],
    ['03-22', 'Holi'],
    ['03-26', 'Good Friday'],
    ['03-28', 'Easter'],
    ['04-07', 'Gudi Padwa / Ugadi'],
    ['04-14', 'Baisakhi'],
    ['04-15', 'Ram Navami'],
    ['04-19', 'Mahavir Jayanti'],
    ['05-17', 'Eid al-Adha'],
    ['05-20', 'Buddha Purnima'],
    ['08-15', 'Milad-un-Nabi'],
    ['08-17', 'Raksha Bandhan'],
    ['08-25', 'Janmashtami'],
    ['09-04', 'Ganesh Chaturthi'],
    ['09-12', 'Onam'],
    ['10-09', 'Dussehra'],
    ['10-29', 'Diwali'],
    ['11-04', 'Chhath Puja'],
    ['11-14', 'Guru Nanak Jayanti']
  ]
};

export const getFestivals = (year) => [...FIXED, ...(MOVING[year] || [])]
  .map(([monthDay, name]) => ({ id: name, name, date: `${year}-${monthDay}`, kind: 'festival' }))
  .sort((a, b) => a.date.localeCompare(b.date));
