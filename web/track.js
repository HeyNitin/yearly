/**
 * Visit and click counts for yearly.heynitin.com, sent to GoatCounter without
 * cookies or a remote script. The extension never loads this file: it is not in
 * the release zip. Only names of pages and buttons are sent, never what is typed.
 */

// The account code from <code>.goatcounter.com. Nothing is sent while empty.
const CODE = '';
const SITE = 'yearly.heynitin.com';

const send = (values) => {
  if (!CODE || location.hostname !== SITE) return;
  try {
    // Campaign tags only, so preview settings in the address are left out
    const tags = [...new URLSearchParams(location.search)].filter(([key]) => key.startsWith('utm_'));
    const query = new URLSearchParams({
      ...values,
      q: tags.length ? `?${new URLSearchParams(tags)}` : '',
      s: `${screen.width},${screen.height},${devicePixelRatio}`,
      rnd: Math.random().toString(36).slice(2)
    });
    const url = `https://${CODE}.goatcounter.com/count?${query}`;
    // A beacon still arrives when the click leaves the page
    if (!navigator.sendBeacon?.(url)) new Image().src = url;
  } catch {
    // Counting must never break the page
  }
};

export const trackPage = () => send({ p: location.pathname, t: document.title, r: document.referrer });
export const track = (name) => send({ p: name, e: 'true' });

// Counts a click on anything matching one of these selectors
export const trackClicks = (events) => document.addEventListener('click', (event) => {
  for (const [selector, name] of Object.entries(events)) {
    const target = event.target.closest?.(selector);
    if (target) track(typeof name === 'function' ? name(target) : name);
  }
}, true);
