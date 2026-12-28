/**
 * storage.js
 * chrome.storage.local inside the extension, localStorage in the web demo.
 */

export const isExtension = Boolean(globalThis.chrome?.storage?.local);

const KEY = 'yearly-settings';

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};

export const storage = isExtension ? globalThis.chrome.storage.local : {
  get: (keys, callback) => callback(read()),
  set: (values, done) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), ...values }));
    } catch {
      // Storage blocked: settings just last until the page is closed
    }
    done?.();
  }
};
