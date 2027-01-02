// Stand-ins for the checks: a phone, a Google Drive, and the real browser
// extension beside the app.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const www = fileURLToPath(new URL('../www', import.meta.url));
const root = fileURLToPath(new URL('../..', import.meta.url));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://x').pathname;
  // The app is at /, and the real browser extension at /newtab/
  const file = path.startsWith('/newtab/')
    ? join(root, path.endsWith('/') ? `${path}index.html` : path)
    : join(www, path === '/' ? 'index.html' : path);
  if (!existsSync(file)) return response.writeHead(204).end();
  response.writeHead(200, { 'Content-Type': types[extname(file)] }).end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
export const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });

// Google Drive: file name to text. down and uploads are for the checks to set and read.
export const drive = Object.assign(new Map(), { down: false, uploads: 0 });

// Yearly's site: what memory-jar.json says, or null when it can't be reached
export const site = { file: '{"oldest":"1.0.0"}' };

const withDrive = async (page) => {
  await page.route('https://www.googleapis.com/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname.endsWith('/about')) return route.fulfill({ status: 200, headers, contentType: 'application/json', body: '{"user":{"emailAddress":"me@example.com"}}' });
    if (drive.down) return route.fulfill({ status: 500, headers, body: '' });
    // A token that has run out
    if (request.headers().authorization === 'Bearer t1') return route.fulfill({ status: 401, headers, body: '' });
    const json = (body) => route.fulfill({ status: 200, headers, contentType: 'application/json', body });
    if (url.searchParams.get('alt') === 'media') return json(drive.get(url.pathname.split('/').pop()));
    if (request.method() === 'GET') {
      const name = url.searchParams.get('q').match(/name='(.*)'/)[1];
      return json(JSON.stringify({ files: drive.has(name) ? [{ id: name }] : [] }));
    }
    drive.uploads += 1;
    // A first upload carries the file's name and its text in one request
    if (request.method() === 'POST') {
      const [, details, text] = request.postData().split(/--yearly\d+/).map((part) => part.split('\r\n\r\n')[1]?.trim());
      drive.set(JSON.parse(details).name, text);
    } else drive.set(url.pathname.split('/').pop(), request.postData());
    return json('{}');
  });
};

// motion: false, as the phone's "remove animations" setting gives, so checks needn't wait
export const open = async ({ width = 412, height = 870, dark = false, motion = false, slips = [], ...more } = {}) => {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, colorScheme: dark ? 'dark' : 'light',
    reducedMotion: motion ? 'no-preference' : 'reduce', ...more
  });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(String(error)));
  await page.addInitScript(() => {
    window.phone = { allow: true, pending: [], tokens: 0, forgotten: [], signIn: true, minimized: 0 };
    const { phone } = window;
    const plugins = {
        DriveAuth: {
          token: async ({ interactive, email }) => {
            phone.asked = { interactive, email };
            if (!phone.signIn) throw new Error('Cancelled');
            phone.tokens += 1;
            return { token: `t${phone.tokens}` };
          },
          forget: async ({ token }) => { phone.forgotten.push(token); }
        },
        LocalNotifications: {
          requestPermissions: async () => ({ display: phone.allow ? 'granted' : 'denied' }),
          checkPermissions: async () => ({ display: phone.allow ? 'granted' : 'denied' }),
          getPending: async () => ({ notifications: phone.pending }),
          cancel: async () => { phone.pending = []; },
          createChannel: async () => {},
          schedule: async ({ notifications }) => { phone.pending = notifications; }
        },
        Preferences: {
          get: async ({ key }) => ({ value: localStorage.getItem(`saved.${key}`) }),
          remove: async ({ key }) => { localStorage.removeItem(`saved.${key}`); },
          set: async ({ key, value }) => {
            if (phone.full) throw new Error('No space');
            localStorage.setItem(`saved.${key}`, value);
          }
        },
        Splash: { ready: async () => { phone.ready = true; } },
        App: {
          minimizeApp: async () => { phone.minimized += 1; }
        }
      };
    // Answers the way Android does
    window.androidBridge = {};
    window.Capacitor = {
      PluginHeaders: Object.entries(plugins).map(([name, methods]) => ({
        name,
        methods: [...Object.keys(methods).map((method) => ({ name: method, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }]
      })),
      nativePromise: (plugin, method, options) => plugins[plugin][method](JSON.parse(JSON.stringify(options || {}))),
      nativeCallback: (plugin, method, { eventName }, listener) => {
        phone[eventName] = listener;
        return Promise.resolve('1');
      }
    };
  });
  if (slips.length) {
    await page.addInitScript((notes) => {
      if (!localStorage.getItem('saved.jarNotes')) localStorage.setItem('saved.jarNotes', JSON.stringify(notes));
    }, slips);
  }
  await withDrive(page);
  await page.route('https://yearly.heynitin.com/memory-jar.json', (route) => (site.file === null
    ? route.abort()
    : route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: site.file })));
  await page.goto(url);
  await page.waitForSelector('#jar-start');
  return page;
};

// The extension in its own browser, sharing the same Google Drive
export const openExtension = async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(String(error)));
  await page.addInitScript(() => {
    const now = new Date();
    const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000);
    const saved = JSON.parse(localStorage.getItem('stub') || 'null') ||
      { onboardingCompleted: true, whatsNewSeen: '1.5', newYearSeen: now.getFullYear(), popupShownOn: `${now.getFullYear()}-${day}` };
    window.chrome = {
      runtime: { getManifest: () => ({ oauth2: { client_id: 'test' } }) },
      identity: { getAuthToken: (options, done) => done('laptop'), removeCachedAuthToken: (options, done) => done() },
      storage: { local: {
        get: (keys, done) => done(structuredClone(saved)),
        set: (values, done) => { Object.assign(saved, values); localStorage.setItem('stub', JSON.stringify(saved)); done?.(); }
      } }
    };
  });
  await withDrive(page);
  await page.goto(`${url}newtab/`);
  await page.waitForFunction(() => !document.getElementById('jar-btn').hidden);
  return page;
};

export const stop = async () => {
  await browser.close();
  server.close();
};
