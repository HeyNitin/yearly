/**
 * chrome.js
 * The jar was written for a Chrome extension. This gives it the three Chrome
 * features it uses, made from the phone's own: saved data and Google sign-in.
 * It must be the first import in main.js.
 */

import { registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const DriveAuth = registerPlugin('DriveAuth');
const ABOUT = 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)';
const TOKEN_MS = 50 * 60000; // Google's last an hour

// Saved on every key press, so it is kept apart from the slips
const QUICK = new Set(['jarDraft']);

const readOne = async (key) => {
  const value = QUICK.has(key) ? localStorage.getItem(key) : (await Preferences.get({ key })).value;
  return value === null ? [] : [[key, JSON.parse(value)]];
};

const writeOne = async ([key, value]) => {
  const text = JSON.stringify(value);
  if (QUICK.has(key)) localStorage.setItem(key, text);
  else await Preferences.set({ key, value: text });
};

const runtime = {
  // The sign-in itself is set up in Google Cloud, by app name and signing key
  getManifest: () => ({ oauth2: { client_id: 'android' } })
};

// The account chosen at sign-in, so the phone never quietly uses another one
let current = { token: null, until: 0 };
export const forgetEmail = () => Preferences.remove({ key: 'driveEmail' });
export const driveEmail = async () => (await Preferences.get({ key: 'driveEmail' })).value || '';

const getToken = async (interactive) => {
  if (!interactive && current.token && Date.now() < current.until) return current.token;
  const email = interactive ? '' : await driveEmail();
  const { token } = await DriveAuth.token({ interactive, ...(email ? { email } : {}) });
  current = { token, until: Date.now() + TOKEN_MS };
  if (interactive) {
    const response = await fetch(ABOUT, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    const found = response?.ok ? (await response.json()).user?.emailAddress : '';
    await Preferences.set({ key: 'driveEmail', value: found || '' });
  }
  return token;
};

// Chrome reports a failure through lastError, only while the callback runs
const answer = (work, callback) => work.then((value) => callback?.(value), (error) => {
  runtime.lastError = { message: String(error?.message || error) };
  try {
    callback?.();
  } finally {
    delete runtime.lastError;
  }
});

globalThis.chrome = {
  runtime,
  storage: {
    local: {
      get: (keys, callback) => answer(
        Promise.all(keys.map(readOne)).then((found) => Object.fromEntries(found.flat())),
        (values) => callback(values || {})),
      set: (values, callback) => answer(Promise.all(Object.entries(values).map(writeOne)), () => callback?.())
    }
  },
  identity: {
    getAuthToken: ({ interactive }, callback) => answer(getToken(interactive), callback),
    removeCachedAuthToken: ({ token }, callback) => {
      current = { token: null, until: 0 };
      answer(DriveAuth.forget({ token }), callback);
    }
  }
};
