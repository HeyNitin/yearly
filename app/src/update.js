/**
 * update.js
 * Asks people on an old version to update. The oldest version still allowed is
 * in memory-jar.json on Yearly's site, so it can be raised without a release.
 * It never stops anyone adding a slip, and sends nothing about them.
 */

import { Preferences } from '@capacitor/preferences';

const FILE = 'https://yearly.heynitin.com/memory-jar.json';
const STORE = 'https://play.google.com/store/apps/details?id=com.heynitin.memoryjar';
const MESSAGE = 'Your year is ready to come back. This version can’t open the jar, but the new one can. Your slips stay safe.';
const EVERY_MS = 6 * 3600000;
const VERSION = /^\d+\.\d+\.\d+$/;

// Is version a older than b? Anything unreadable counts as no.
export function isOlder(a, b) {
  if (!VERSION.test(a) || !VERSION.test(b)) return false;
  const [mine, theirs] = [a, b].map((version) => version.split('.').map(Number));
  const at = mine.findIndex((number, i) => number !== theirs[i]);
  return at >= 0 && mine[at] < theirs[at];
}

// What the site says, or what it said last time if it can't be reached
async function read() {
  const saved = JSON.parse((await Preferences.get({ key: 'oldest' })).value || 'null');
  if (saved && Date.now() - saved.at < EVERY_MS && Date.now() >= saved.at) return saved;
  try {
    const response = await fetch(FILE, { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) return saved;
    const { oldest, message } = await response.json();
    const found = { oldest, message: typeof message === 'string' ? message : '', at: Date.now() };
    await Preferences.set({ key: 'oldest', value: JSON.stringify(found) });
    return found;
  } catch {
    return saved;
  }
}

export class UpdateNotice {
  constructor(version) {
    this.version = version;
    this.sheet = document.getElementById('update');
    document.getElementById('update-go').href = STORE;
    document.getElementById('update-later').addEventListener('click', () => this.back());
  }

  // Each time the app is opened, until it is updated
  async check() {
    const { oldest, message } = await read() || {};
    if (!isOlder(this.version, oldest)) return;
    document.getElementById('update-text').textContent = message || MESSAGE;
    this.sheet.hidden = false;
  }

  // True if there was something to close
  back() {
    if (this.sheet.hidden) return false;
    this.sheet.hidden = true;
    return true;
  }
}
