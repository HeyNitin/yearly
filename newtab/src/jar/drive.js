/**
 * drive.js
 * Reads and writes one backup file in Yearly's own hidden folder in the
 * user's Google Drive. It can't see any of their other files.
 */

const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const NAME = 'memory-jar.json';

// Only Chrome can sign in this way, and only once a client id is filled in
export const driveAvailable = () => {
  const chrome = globalThis.chrome;
  const client = chrome?.runtime?.getManifest?.().oauth2?.client_id;
  return Boolean(chrome?.identity?.getAuthToken && client && !client.startsWith('REPLACE') &&
    !navigator.userAgent.includes('Edg/'));
};

const getToken = (interactive) => new Promise((resolve, reject) => {
  chrome.identity.getAuthToken({ interactive }, (result) => {
    const token = typeof result === 'string' ? result : result?.token;
    if (chrome.runtime.lastError || !token) reject(new Error('Not signed in'));
    else resolve(token);
  });
});

const forget = (token) => new Promise((resolve) =>
  chrome.identity.removeCachedAuthToken({ token }, resolve));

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

export const signIn = () => getToken(true);

export const signOut = async () => {
  const token = await getToken(false).catch(() => null);
  if (!token) return;
  await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`).catch(() => {});
  await forget(token);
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
