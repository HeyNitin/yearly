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

const area = isExtension ? globalThis.chrome.storage.local : {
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

// Told about everything that is saved, so the backup knows what changed
const listeners = [];
export const onStored = (listener) => listeners.push(listener);

export const storage = {
  get: (keys, callback) => area.get(keys, callback),
  set: (values, done) => {
    area.set(values, done);
    listeners.forEach((listener) => listener(values));
  }
};
