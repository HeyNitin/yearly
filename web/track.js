/**
 * Visit and click counts for yearly.heynitin.com, sent to PostHog without
 * cookies or a remote script, the way Adjustment does it. The extension never
 * loads this file: it is not in the release zip. Only names of pages and buttons
 * are sent, never what is typed.
 */

// Not a secret: a key that can send counts in but can't read them. It is the
// same PostHog project as Adjustment, so Yearly's events start with "yearly".
const KEY = 'phc_CzoqtiXWFnQcnb5kgASpVzwpaqVypAP6j4jgkQpFPJ5J';
const ADDRESS = 'https://eu.i.posthog.com/batch/';
const SITE = 'yearly.heynitin.com';
const ID = 'yearly-visitor';

// A random number for this browser, not tied to a person
let visitor;
const visitorId = () => {
  if (visitor) return visitor;
  try {
    visitor = localStorage.getItem(ID);
  } catch {
    // Storage blocked: a new number each page
  }
  visitor ||= `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    localStorage.setItem(ID, visitor);
  } catch {
    // As above
  }
  return visitor;
};

const send = (event, details = {}) => {
  // Browsers that ask not to be tracked send nothing
  if (location.hostname !== SITE || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  try {
    // Campaign tags only, so preview settings in the address are left out
    const tags = Object.fromEntries([...new URLSearchParams(location.search)].filter(([key]) => key.startsWith('utm_')));
    const properties = {
      ...details,
      ...tags,
      app: 'yearly',
      $current_url: `${location.origin}${location.pathname}`,
      // No profile of the person, and no place worked out from their address
      $process_person_profile: false,
      $geoip_disable: true
    };
    const body = JSON.stringify({ api_key: KEY, batch: [{ event, distinct_id: visitorId(), timestamp: new Date().toISOString(), properties }] });
    // keepalive lets it arrive when the click leaves the page
    fetch(ADDRESS, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch {
    // Counting must never break the page
  }
};

export const trackPage = () => {
  const from = document.referrer ? new URL(document.referrer) : null;
  send('$pageview', {
    $pathname: location.pathname,
    $referrer: from?.href || '$direct',
    $referring_domain: from?.hostname || '$direct',
    $screen_width: screen.width,
    $screen_height: screen.height
  });
};
export const track = (name) => send(`yearly ${name}`);

// Counts a click on anything matching one of these selectors
export const trackClicks = (events) => document.addEventListener('click', (event) => {
  for (const [selector, name] of Object.entries(events)) {
    const target = event.target.closest?.(selector);
    if (target) track(typeof name === 'function' ? name(target) : name);
  }
}, true);
