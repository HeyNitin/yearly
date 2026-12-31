/**
 * drive.js
 * Reads and writes one backup file in Yearly's own hidden folder in the
 * user's Google Drive. It can't see any of their other files.
 */

import { storage } from '../core/storage.js';

const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const ABOUT = 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const NAME = 'memory-jar.json';

// The sign-in ID for browsers without Chrome's own sign-in. It is public by design.
const WEB_CLIENT = '501526163341-mcceb3oktul5a8og2ul3epqv6ose7r28.apps.googleusercontent.com';

// Chrome signs in with the browser's account. Edge and Brave offer the same
// function but it fails there, so they get Google's sign-in window.
const native = () => Boolean(globalThis.chrome?.identity?.getAuthToken &&
  !navigator.userAgent.includes('Edg/') && !navigator.brave);

export const driveAvailable = () => {
  const chrome = globalThis.chrome;
  const client = chrome?.runtime?.getManifest?.().oauth2?.client_id;
  return Boolean(client && (native() || chrome.identity?.launchWebAuthFlow));
};

const nativeToken = (interactive) => new Promise((resolve, reject) => {
  chrome.identity.getAuthToken({ interactive }, (result) => {
    const token = typeof result === 'string' ? result : result?.token;
    if (chrome.runtime.lastError || !token) reject(new Error('Not signed in'));
    else resolve(token);
  });
});

// The window's token lasts about an hour, so it is kept and then renewed unseen
const saved = () => new Promise((resolve) =>
  storage.get(['driveSignIn'], ({ driveSignIn }) => resolve(driveSignIn || {})));

const windowToken = async (interactive) => {
  const { token, expires, email } = await saved();
  if (token && Date.now() < expires) return token;
  const query = new URLSearchParams({
    client_id: WEB_CLIENT, response_type: 'token', scope: SCOPE,
    redirect_uri: chrome.identity.getRedirectURL(),
    prompt: interactive ? 'select_account' : 'none',
    // Says which account to renew, for people signed in to more than one
    ...(!interactive && email ? { login_hint: email } : {})
  });
  const url = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      { url: `https://accounts.google.com/o/oauth2/v2/auth?${query}`, interactive },
      (result) => (chrome.runtime.lastError || !result ? reject(new Error('Not signed in')) : resolve(result)));
  });
  const answer = new URLSearchParams(new URL(url).hash.slice(1));
  const fresh = answer.get('access_token');
  if (!fresh) throw new Error('Not signed in');
  // A minute early, so a token does not run out halfway through a sync
  const lasts = (Number(answer.get('expires_in')) || 3600) - 60;
  storage.set({ driveSignIn: { token: fresh, expires: Date.now() + lasts * 1000, email } });
  return fresh;
};

const getToken = (interactive) => (native() ? nativeToken(interactive) : windowToken(interactive));

const forget = async (token) => {
  if (native()) {
    await new Promise((resolve) => chrome.identity.removeCachedAuthToken({ token }, resolve));
    return;
  }
  const { email } = await saved();
  storage.set({ driveSignIn: { email } });
};

const request = async (url, options = {}, interactive = false, retried = false) => {
  const token = await getToken(interactive);
  const response = await fetch(url, {
    ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` }
  });
  // An expired token is dropped and asked for again, once
  if (response.status === 401 && !retried) {
    await forget(token);
    return request(url, options, interactive, true);
  }
  if (!response.ok) throw new Error(`Google Drive said ${response.status}`);
  return response;
};

export const signIn = async () => {
  const token = await getToken(true);
  if (native()) return;
  const response = await fetch(ABOUT, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  const email = response?.ok ? (await response.json()).user?.emailAddress : undefined;
  storage.set({ driveSignIn: { ...await saved(), email } });
};

export const signOut = async () => {
  const token = await getToken(false).catch(() => null);
  if (!token) return;
  await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`).catch(() => {});
  await forget(token);
  if (!native()) storage.set({ driveSignIn: {} });
};

// { id, text } of the backup, or null if there is none yet
export const readBackup = async () => {
  const query = new URLSearchParams({
    spaces: 'appDataFolder', q: `name='${NAME}'`, fields: 'files(id)', orderBy: 'modifiedTime desc'
  });
  const { files } = await (await request(`${FILES}?${query}`)).json();
  if (!files.length) return null;
  const { id } = files[0];
  return { id, text: await (await request(`${FILES}/${id}?alt=media`)).text() };
};

export const writeBackup = async (id, text) => {
  if (id) {
    await request(`${UPLOAD}/${id}?uploadType=media`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: text
    });
    return;
  }
  const metadata = { name: NAME, parents: ['appDataFolder'] };
  const boundary = `yearly${Date.now()}`;
  const part = (content) => `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${content}\r\n`;
  await request(`${UPLOAD}?uploadType=multipart`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: `${part(JSON.stringify(metadata))}${part(text)}--${boundary}--`
  });
};
