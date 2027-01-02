// Pre-commit checks: files parse, every element the code asks for exists, and
// the app runs in a real browser without errors. Run with `npm run check`.
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const failures = [];
const read = (path) => readFileSync(join(root, path), 'utf8');

// 1. Syntax
JSON.parse(read('manifest.json'));
const sources = readdirSync(join(root, 'newtab/src'), { recursive: true })
  .filter((file) => file.endsWith('.js'))
  .map((file) => join('newtab/src', file))
  .concat('web/demo.js', 'web/track.js', 'web/dev.js');
for (const file of sources) {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: read(file) });
  if (result.status !== 0) failures.push(`${file}: ${result.stderr}`);
}

// 2. Every getElementById('x') has a matching id="x"
const markup = [read('newtab/index.html'), ...sources.map(read)].join('\n');
for (const file of sources) {
  for (const [, id] of read(file).matchAll(/getElementById\('([\w-]+)'\)/g)) {
    if (!markup.includes(`id="${id}"`)) failures.push(`${file}: no element with id "${id}"`);
  }
}

// 3. Run it in a browser
let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.error('Checks need one install first: run `npm install`.');
  process.exit(1);
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (path.endsWith('/')) path += 'index.html';
  if (path === '/favicon.ico') return response.writeHead(204).end();
  const file = join(root, path);
  if (!existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
  response.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/newtab/`;

// Uses the installed Google Chrome; set CHROME_PATH to use another browser
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: 'chrome' });

// Saved values survive a reload, like the real extension storage
const extensionStub = (settings) => {
  // Stands in for Google sign-in when a scenario asks for Drive
  const drive = settings.drive ? {
    runtime: { getManifest: () => ({ oauth2: { client_id: 'test.apps.googleusercontent.com' } }) },
    identity: {
      getAuthToken: (options, done) => done('token'),
      removeCachedAuthToken: (options, done) => done()
    }
  } : {};
  // Edge has no Chrome sign-in: it opens Google's window, which this stands in for
  if (settings.drive === 'window') {
    window.signIns = [];
    drive.identity = {
      getRedirectURL: () => 'https://test.chromiumapp.org/',
      launchWebAuthFlow: ({ url, interactive }, done) => {
        window.signIns.push({ url, interactive });
        done(`https://test.chromiumapp.org/#access_token=t${window.signIns.length}&expires_in=3600`);
      }
    };
  }
  const saved = JSON.parse(sessionStorage.getItem('stub') || 'null') || { ...settings };
  window.chrome = { ...drive, storage: { local: {
    get: (keys, done) => done({ ...saved }),
    set: (values, done) => { Object.assign(saved, values); sessionStorage.setItem('stub', JSON.stringify(saved)); done?.(); }
  } } };
};

async function scenario(name, { visited, site, date = '2026-12-28T10:00:00', settings, query = '', oldPage = false, unseen = false, popup = false, timezoneId, html, dev = false, run }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  // The test server is localhost, so the local tools are swapped out unless asked for
  if (!dev) {
    await page.route('**/web/dev.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'export const startDev = () => {};' }));
  }
  await page.clock.install({ time: new Date(date) });
  if (settings) {
    const seen = settings.onboardingCompleted && !unseen ? { whatsNewSeen: '1.5' } : {};
    const now = new Date(date);
    const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000);
    if (!popup) seen.popupShownOn = `${now.getFullYear()}-${day}`;
    await page.addInitScript(extensionStub, { ...seen, ...settings });
  }
  if (oldPage) {
    // A cached page from before a feature, paired with today's scripts
    await page.route(/newtab\/(\?.*)?$/, (route) => route.fulfill({
      contentType: 'text/html',
      body: read('newtab/index.html').replace(/<div id="year-line"[\s\S]*?<\/div>/, '')
    }));
  }

  // A demo visitor who has already seen the tour and pointers
  if (visited) {
    await page.addInitScript(() => {
      localStorage.setItem('yearly-settings', localStorage.getItem('yearly-settings') || '{"onboardingCompleted":true}');
      localStorage.setItem('yearly-demo-guide', 'done');
    });
  }
  // The real address, served from this folder, with the counter intercepted
  if (site) {
    await context.route('https://eu.i.posthog.com/**', (route) => {
      site.push(...JSON.parse(route.request().postData() || '{"batch":[]}').batch);
      route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' });
    });
    await context.route('https://yearly.heynitin.com/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      const response = await fetch(new URL(path, url));
      const body = Buffer.from(await response.arrayBuffer());
      route.fulfill({ status: response.status, contentType: response.headers.get('content-type') || 'text/html', body });
    });
  }

  if (html) {
    await page.route(/newtab\/(\?.*)?$/, (route) => route.fulfill({ contentType: 'text/html', body: html }));
  }

  try {
    await page.goto((site ? 'https://yearly.heynitin.com/newtab/' : url) + query);
    await page.clock.runFor(2000);
    if (!(await page.textContent('#progress-text')).includes('%')) errors.push('the progress never appeared');
    if (run) await run(page);
  } catch (error) {
    errors.push(error.message.split('\n')[0]);
  }
  errors.forEach((error) => failures.push(`${name}: ${error}`));
  await context.close();
}

// Opens settings, visits every tab and hovers the middle of the layout
const useIt = async (page) => {
  await page.mouse.move(640, 400);
  await page.click('#settings-btn');
  for (const tab of ['themes', 'others', 'layouts']) await page.click(`[data-tab="${tab}"]`);
  await page.click('#close-modal-btn');
};

for (const layout of ['rings', 'circular-calendar', 'grid', 'clock', 'minimal']) {
  const settings = { onboardingCompleted: true, layout };
  await scenario(`extension, ${layout}`, { settings, run: useIt });
  await scenario(`extension, ${layout}, New Year's Eve`, { settings, date: '2026-12-31T23:59:59' });
}
await scenario('extension, first run', { settings: {} });
await scenario('web demo', { visited: true, run: useIt });
await scenario('first week of January', {
  visited: true,
  date: '2027-01-02T10:00:00',
  run: async (page) => {
    await page.click('.new-year-skip');
    await page.click('#year-word');
    await page.fill('#new-year-word', 'Test');
    await page.click('.new-year-save');
    await page.click('#year-word-hide', { force: true });
    await useIt(page);
  }
});
await scenario('new year preview', { query: '?newyear', run: (page) => page.click('.new-year-skip') });
await scenario('cached old page', { oldPage: true });

const openDates = async (page) => {
  await page.click('#settings-btn');
  await page.click('[data-tab="dates"]');
};
// The + button, then the card for one day
const addFromCard = async (page, { name, date, kind = 'task', time }) => {
  await page.click('#add-btn');
  if (date) await page.fill('#day-date', date);
  await page.click(`input[name="day-kind"][value="${kind}"]`);
  await page.fill('#day-name', name);
  if (time) await page.fill('#day-time', time);
  await page.click('.day-save');
  await page.click('.day-close');
};
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

await scenario('the tour keeps one size', {
  settings: {},
  run: async (page) => {
    const sizes = new Set();
    for (let step = 0; step < 7; step++) {
      sizes.add(await page.evaluate(() => document.querySelector('.onboarding-content').offsetHeight));
      if (step < 6) {
        await page.click('.onboarding-btn.next');
        await page.clock.runFor(600);
      }
    }
    expect(sizes.size === 1, `the tour changed height: ${[...sizes].join(', ')}`);
  }
});
for (const [name, settings, layout] of [
  ['a new user keeps the starting layout', {}, 'rings'],
  ['an older user without a saved layout stays on Clock', { onboardingCompleted: true }, 'clock']
]) {
  await scenario(name, {
    settings,
    run: async (page) => {
      if (!settings.onboardingCompleted) await page.click('.onboarding-skip');
      await page.reload();
      await page.clock.runFor(2000);
      await page.click('#settings-btn');
      const active = await page.getAttribute('.layout-card.active', 'data-layout');
      expect(active === layout, `shows ${active}`);
    }
  });
}

for (const layout of ['circular-calendar', 'grid']) {
  const marks = layout === 'grid' ? '.circle.marked' : '.date-mark';
  await scenario(`marked dates, ${layout}`, {
    date: '2027-03-01T10:00:00',
    settings: { onboardingCompleted: true, layout, festivalsOn: true, newYearSeen: 2027 },
    run: async (page) => {
      const festivals = await page.locator(marks).count();
      expect(festivals > 20, `only ${festivals} festival marks`);
      await addFromCard(page, { name: 'Trip', date: '2027-07-08', kind: 'special' });
      await openDates(page);
      expect(await page.locator(marks).count() === festivals + 1, 'own date was not marked');
      // Removing asks first, and Cancel keeps the date
      await page.click('[aria-label="Remove Holi"]');
      await page.click('[aria-label="Keep Holi"]');
      expect(await page.locator(marks).count() === festivals + 1, 'Cancel still removed it');
      for (const name of ['Holi', 'Trip']) {
        await page.click(`[aria-label="Remove ${name}"]`);
        await page.click(`[aria-label="Yes, remove ${name}"]`);
      }
      expect(await page.locator(marks).count() === festivals - 1, 'removing did not unmark');
      await page.click('#festivals-restore');
      expect(await page.locator(marks).count() === festivals, 'restore did not bring Holi back');
      await page.click('#festivals-on');
      expect(await page.locator(marks).count() === 0, 'festivals did not turn off');
    }
  });
}
for (const [name, date, festivalsOn, text, confetti] of [
  ['Holi', '2027-03-22', true, 'Today is Holi 🎉', 1],
  ['two on one day', '2027-08-15', true, 'Today is Independence Day and Milad-un-Nabi 🎉', 1],
  ['New Year with festivals off', '2027-01-01', false, "Today is New Year's Day 🎉", 1],
  ['Good Friday, no confetti', '2027-03-26', true, 'Today is Good Friday', 0],
  ['Gandhi Jayanti, no confetti', '2027-10-02', true, 'Today is Gandhi Jayanti', 0],
  ['an ordinary day', '2027-03-02', true, '', 0]
]) {
  await scenario(`celebration: ${name}`, {
    date: `${date}T10:00:00`,
    settings: { onboardingCompleted: true, festivalsOn, newYearSeen: 2027 },
    run: async (page) => {
      expect((await page.textContent('#today-line')) === text, await page.textContent('#today-line'));
      expect(await page.locator('#confetti').count() === confetti, 'wrong confetti');
    }
  });
}
await scenario('celebration plays once a day', {
  date: '2027-03-22T10:00:00',
  settings: { onboardingCompleted: true, festivalsOn: true, newYearSeen: 2027, celebratedOn: '2027-81' },
  run: async (page) => {
    expect(await page.locator('#confetti').count() === 0, 'played twice');
    await page.click('#today-line');
    expect(await page.locator('#confetti').count() === 1, 'click did not replay');
  }
});
for (const [name, date, text, effects] of [
  ['Lohri', '2027-01-14', 'Today is Lohri 🔥', ['bonfire']],
  ['Sankranti and Pongal', '2027-01-15', 'Today is Makar Sankranti and Pongal 🪁🌾', ['kites', 'pongal']]
]) {
  await scenario(`festival animation: ${name}`, {
    date: `${date}T10:00:00`,
    settings: { onboardingCompleted: true, festivalsOn: true, newYearSeen: 2027 },
    run: async (page) => {
      expect((await page.textContent('#today-line')) === text, await page.textContent('#today-line'));
      for (const effect of effects) expect(await page.locator(`#effect-${effect}`).count() === 1, `no ${effect}`);
      expect(await page.locator('#confetti').count() === 0, 'confetti as well');
      await page.clock.runFor(9000);
      expect(await page.locator('.effect').count() === 0, 'the animation did not end');
      await page.click('#today-line');
      expect(await page.locator('.effect').count() === effects.length, 'click did not replay');
    }
  });
}
await scenario('confetti turned off', {
  date: '2027-03-22T10:00:00',
  settings: { onboardingCompleted: true, festivalsOn: true, newYearSeen: 2027, confettiOn: false },
  run: async (page) => {
    expect((await page.textContent('#today-line')) === 'Today is Holi', 'line should stay, without the party');
    expect(await page.locator('#confetti').count() === 0, 'confetti played while off');
    await openDates(page);
    await page.click('#confetti-on');
    // Plays on the next frame
    await page.locator('#confetti').waitFor({ state: 'attached', timeout: 3000 });
  }
});
await scenario('confetti chosen per date', {
  date: '2027-03-22T10:00:00',
  settings: { onboardingCompleted: true, festivalsOn: true, newYearSeen: 2027, celebratedOn: '2027-81',
    myDates: [{ id: 'a', name: 'Trip', date: '2027-07-08', yearly: true, confetti: false }] },
  run: async (page) => {
    await openDates(page);
    const box = (name) => page.locator(`[aria-label="Celebration for ${name}"]`);
    expect(await box('Holi').isChecked(), 'Holi should start ticked');
    expect(!await box('Good Friday').isChecked(), 'Good Friday should start unticked');
    expect(!await box('Trip').isChecked(), 'saved choice for own date was ignored');
    await box('Holi').click();
    await page.waitForFunction(() => document.getElementById('today-line').textContent === 'Today is Holi');
    expect(!await box('Holi').isChecked(), 'Holi did not stay unticked');
    await box('Trip').click();
    await page.locator('#confetti').waitFor({ state: 'attached', timeout: 3000 });
    expect(await box('Trip').isChecked(), 'own date did not stay ticked');
  }
});
await scenario('first run tour', {
  settings: {},
  run: async (page) => {
    await page.click('.onboarding-btn.next');
    await page.waitForTimeout(400);
    expect((await page.textContent('.onboarding-step h2')) === 'Meet the Memory Jar', 'jar slide missing');
    for (let i = 0; i < 2; i++) {
      await page.click('.onboarding-btn.next');
      await page.waitForTimeout(400);
    }
    expect((await page.textContent('.onboarding-step h2')) === 'Focus and Habits', 'focus and habits slide missing');
    for (let i = 0; i < 2; i++) {
      await page.click('.onboarding-btn.next');
      await page.waitForTimeout(400);
    }
    expect((await page.textContent('.onboarding-step h2')) === 'Plan Your Days', 'planning slide missing');
    const slide = await page.textContent('.onboarding-step');
    expect(slide.includes('Reminders') && slide.includes('Backup and restore'), 'reminders or backup missing from the tour');
    expect(await page.locator('.progress-dot').count() === 7, 'wrong number of dots');
  }
});
const panelOpen = (page) => page.locator('#notify-panel').isVisible();
await scenario('notifications: opens once a day, stays under the bell', {
  date: '2027-03-22T21:00:00',
  popup: true,
  settings: { onboardingCompleted: true, festivalsOn: true, newYearSeen: 2027 },
  run: async (page) => {
    expect(await panelOpen(page), 'did not open');
    const text = await page.textContent('#notify-panel');
    expect(text.includes('Holi') && text.includes('Memory Jar'), text);
    await page.mouse.click(400, 500);
    expect(!await panelOpen(page), 'outside click did not close it');
    await page.reload();
    await page.clock.runFor(2000);
    expect(!await panelOpen(page), 'opened by itself again');
    await page.click('#notify-btn');
    expect((await page.textContent('#notify-panel')).includes('Holi'), 'gone when reopened');
  }
});
await scenario('notifications: earlier events and writing a note', {
  date: '2027-03-25T21:00:00',
  popup: true,
  settings: { onboardingCompleted: true, festivalsOn: true, newYearSeen: 2027 },
  run: async (page) => {
    expect((await page.textContent('#notify-list .past')).includes('Holi'), 'Holi missing from Earlier');
    await page.click('.notify-write');
    await page.locator('#jar-screen').waitFor({ state: 'visible', timeout: 3000 });
  }
});
await scenario('notifications: past jar reminders are listed', {
  date: '2027-03-05T10:00:00',
  popup: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027, jarAsked: ['2027-03-03'] },
  run: async (page) => {
    await page.click('#notify-btn');
    const text = await page.textContent('#notify-list .past');
    expect(text.includes('Memory Jar reminder') && text.includes('Mar 3'), text);
  }
});
// A day on each layout opens its card
for (const [layout, target, title] of [
  ['grid', '#days-68', '2027-03-09'],
  ['clock', '[data-period="week"][data-index="12"]', '2027-03-19']
]) {
  await scenario(`day card from the ${layout} layout`, {
    date: '2027-03-01T10:00:00',
    settings: { onboardingCompleted: true, layout, newYearSeen: 2027 },
    run: async (page) => {
      await page.click(target, { force: true });
      expect(await page.inputValue('#day-date') === title, await page.inputValue('#day-date'));
      await page.click('[aria-label="Next day"]');
      expect(await page.inputValue('#day-date') > title, 'the next day arrow did nothing');
      await page.keyboard.press('Escape');
      expect(await page.isHidden('#day-popup'), 'Escape did not close the card');
    }
  });
}
await scenario('day card from the circular calendar and the date', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, layout: 'circular-calendar', newYearSeen: 2027 },
  run: async (page) => {
    // The ring runs clockwise from the top, so 3 o'clock is early April
    const box = await page.locator('.circular-calendar-svg').boundingBox();
    const radius = (Math.min(box.width, box.height) * 285) / 800;
    await page.mouse.click(box.x + box.width / 2 + radius, box.y + box.height / 2);
    const clicked = await page.inputValue('#day-date');
    expect(clicked.startsWith('2027-04'), clicked);
    await page.click('.day-close');
    await page.click('#current-date');
    expect(await page.inputValue('#day-date') === '2027-03-01', 'the date did not open today');
  }
});
await scenario('tasks: a timed one opens the bell at its time, and can be ticked', {
  date: '2027-03-01T10:00:00',
  popup: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027, jarReminders: { on: false, every: 'daily', slots: [], weekday: 0 } },
  run: async (page) => {
    await addFromCard(page, { name: 'Call home', time: '10:30' });
    await page.clock.runFor(2000);
    expect(await page.isHidden('#notify-panel'), 'it opened too early');
    await page.clock.fastForward('31:00');
    await page.clock.runFor(2000);
    expect(await page.isVisible('#notify-panel'), 'it did not open at its time');
    expect((await page.textContent('#notify-list')).includes('Call home'), 'the task is not listed');
    await page.click('[aria-label="Done: Call home"]');
    expect(await page.locator('#notify-list .done').count() === 1, 'ticking did not mark it done');
  }
});
await scenario('tasks: a missed one shows on the next open, once', {
  date: '2027-03-05T09:00:00',
  popup: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027,
    myDates: [{ id: 't', name: 'Pay rent', date: '2027-03-02', task: true, time: '18:00', done: false }] },
  run: async (page) => {
    expect(await page.isVisible('#notify-panel'), 'the missed task did not open the bell');
    expect((await page.textContent('#notify-list')).includes('Still to do'), 'no Still to do heading');
    await page.reload();
    await page.clock.runFor(2000);
    expect(await page.isHidden('#notify-panel'), 'it was announced twice');
    expect(await page.locator('#confetti').count() === 0, 'a task must not celebrate');
  }
});

await scenario('tasks and days can be edited', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027,
    myDates: [{ id: 't', name: 'Pay rnet', date: '2027-03-01', task: true, time: '18:00', done: false }] },
  run: async (page) => {
    const saved = () => page.evaluate(() => new Promise((done) =>
      window.chrome.storage.local.get(['myDates'], ({ myDates }) => done(myDates))));
    await page.click('#add-btn');
    await page.click('[aria-label="Edit Pay rnet"]');
    expect(await page.inputValue('#day-time') === '18:00', 'the time was not filled in');
    await page.fill('#day-name', 'Pay rent');
    await page.fill('#day-move', '2027-03-04');
    await page.click('.day-save');
    expect(await page.inputValue('#day-date') === '2027-03-04', 'the card did not follow the task');
    let [item, extra] = await saved();
    expect(!extra && item.name === 'Pay rent' && item.date === '2027-03-04' && item.time === '18:00', JSON.stringify(item));
    // Turned into a special day, it keeps no time
    await page.click('[aria-label="Edit Pay rent"]');
    await page.click('input[name="day-kind"][value="special"]');
    await page.click('input[name="day-repeat"][value="yearly"]');
    await page.click('.day-save');
    [item] = await saved();
    expect(!item.task && !('time' in item) && item.yearly, JSON.stringify(item));
    // Cancel changes nothing
    await page.click('[aria-label="Edit Pay rent"]');
    await page.fill('#day-name', 'Something else');
    await page.click('.day-cancel');
    expect((await saved())[0].name === 'Pay rent' && await page.inputValue('#day-name') === '', 'Cancel saved it');
  }
});

await scenario('repeating tasks: ticked one day at a time, and reminded again', {
  date: '2027-03-01T10:00:00',
  popup: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027, jarReminders: { on: false, every: 'daily', slots: [], weekday: 0 } },
  run: async (page) => {
    await page.click('#add-btn');
    await page.fill('#day-name', 'Stretch');
    await page.click('input[name="day-repeat"][value="daily"]');
    await page.click('.day-save');
    await page.click('[aria-label="Done: Stretch"]');
    await page.click('[aria-label="Next day"]');
    expect(!await page.isChecked('[aria-label="Done: Stretch"]'), 'tomorrow was ticked too');
    await page.click('[aria-label="Previous day"]');
    expect(await page.isChecked('[aria-label="Done: Stretch"]'), 'today lost its tick');
    await page.click('[aria-label="Previous day"]');
    expect(await page.locator('[aria-label="Done: Stretch"]').count() === 0, 'it shows before it starts');
    await page.click('#day-backdrop', { position: { x: 5, y: 5 } });
    expect(await page.isHidden('#day-popup'), 'clicking outside did not close it');
    await page.clock.fastForward('24:00:00');
    await page.clock.runFor(2000);
    expect(await page.isVisible('#notify-panel'), 'no reminder the next day');
    expect(!await page.isChecked('#notify-list [aria-label="Done: Stretch"]'), 'the next day was already ticked');
  }
});
await scenario('repeating days: weekly, and monthly on the 31st', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027, myDates: [
    { id: 'm', name: 'Rent', date: '2027-01-31', repeat: 'monthly', confetti: false },
    { id: 'w', name: 'Standup', date: '2027-03-01', repeat: 'weekly', task: true, time: '23:00' }
  ] },
  run: async (page) => {
    const has = async (date, name) => {
      await page.fill('#day-date', date);
      return (await page.textContent('.day-list')).includes(name);
    };
    await page.click('#add-btn');
    const hint = () => page.isVisible('.day-month-hint');
    await page.click('input[name="day-repeat"][value="monthly"]');
    for (const [date, wanted] of [['2027-01-28', false], ['2027-01-29', true], ['2027-01-31', true]]) {
      await page.fill('#day-date', date);
      expect(await hint() === wanted, `month hint wrong on ${date}`);
    }
    expect((await page.textContent('.day-month-hint')).includes('31st'), 'hint names the wrong day');
    await page.click('input[name="day-repeat"][value="weekly"]');
    expect(!await hint(), 'the hint stayed for weekly');
    expect(await has('2027-02-28', 'Rent'), 'short month missed');
    expect(await has('2027-03-31', 'Rent') && !await has('2027-03-28', 'Rent'), 'monthly drifted');
    expect(await has('2027-03-08', 'Standup') && !await has('2027-03-09', 'Standup'), 'weekly is wrong');
  }
});

await scenario('backup file: tasks and days come back, even after removal', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027,
    myDates: [{ id: 't', name: 'Pay rent', date: '2027-03-01', task: true, time: '', done: false }] },
  run: async (page) => {
    await page.click('#settings-btn');
    await page.click('[data-tab="backup"]');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#backup-export')]);
    const file = readFileSync(await download.path());
    await page.click('#close-modal-btn');
    await page.click('#add-btn');
    await page.click('[aria-label="Remove Pay rent"]');
    await page.click('[aria-label="Yes, remove Pay rent"]');
    await page.click('.day-close');
    await page.click('#settings-btn');
    for (const wanted of ['0 slips and 1 task or day added.', '0 slips and 0 tasks and days added.']) {
      await page.setInputFiles('#backup-import-file', { name: 'b.json', mimeType: 'application/json', buffer: file });
      await page.waitForFunction((text) => document.getElementById('backup-result').textContent === text, wanted);
    }
  }
});

// A pretend Drive holding one slip written on another computer
const otherSlip = [{ id: 'other', day: '2027-03-01', text: 'from the laptop' }];
const scramble = (notes, removed = []) => JSON.stringify({ app: 'yearly', memoryJar: 1, removed,
  slips: Buffer.from(Buffer.from(JSON.stringify(notes)).map((byte) => byte ^ 0x5a)).toString('base64') });
const uploads = [];
const dateUploads = [];
const otherDates = JSON.stringify({ app: 'yearly', dates: 1, removed: ['gone'], items: [
  { id: 'far', name: 'Laptop task', date: '2027-03-09', task: true, time: '', done: false, updated: 5 },
  { id: 'gone', name: 'Removed elsewhere', date: '2027-03-09', task: true, time: '', updated: 1 }
] });
await scenario('drive backup: connect restores, a new slip is uploaded', {
  date: '2027-03-02T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027, drive: true },
  run: async (page) => {
    const settingsUploads = [];
    await page.route('https://www.googleapis.com/**', (route) => {
      const request = route.request();
      const address = decodeURIComponent(request.url());
      if (request.method() !== 'GET') {
        const body = request.postData();
        const kind = /"settings":1/.test(body) ? settingsUploads : address.includes('/files/d?') ? dateUploads : uploads;
        kind.push(body);
        return route.fulfill({ json: { id: 'f' } });
      }
      if (address.includes('alt=media')) {
        return route.fulfill({ body: address.includes('/files/d?') ? otherDates : scramble(otherSlip) });
      }
      // Nothing saved for settings yet
      if (address.includes('settings.json')) return route.fulfill({ json: { files: [] } });
      return route.fulfill({ json: { files: [{ id: address.includes('dates.json') ? 'd' : 'f' }] } });
    });
    await openDates(page);
    await page.click('[data-tab="backup"]');
    expect(await page.isVisible('#drive-connect'), 'Settings does not offer Drive');
    await page.click('#drive-connect');
    await page.waitForFunction(() => document.getElementById('drive-status').textContent.startsWith('Backed up'));
    expect(settingsUploads.length > 0, 'settings were not backed up');
    expect((await page.textContent('#jar-where')).includes('backed up to your Google Drive'), 'Settings still says this browser only');
    expect((await page.textContent('.jar-backup-note')).includes('backed up to your Google Drive'), 'jar page still says this browser only');
    expect((await page.textContent('#jar-total')).startsWith('1 sealed'), 'slip from Drive not restored');
    const sent = uploads.length;
    await page.click('#close-modal-btn');
    await page.click('#jar-btn');
    await page.fill('#jar-text', 'written here');
    await page.click('#jar-add');
    for (let i = 0; i < 20 && uploads.length === sent; i++) await page.clock.runFor(500);
    expect(uploads.length > sent, 'new slip was not uploaded');
    const file = JSON.parse(uploads.at(-1));
    const notes = JSON.parse(Buffer.from(Buffer.from(file.slips, 'base64').map((byte) => byte ^ 0x5a)).toString());
    expect(notes.length === 2, `uploaded ${notes.length} slips`);
    const dates = JSON.parse(dateUploads.at(-1));
    expect(dates.items.map(({ name }) => name).join() === 'Laptop task', `dates: ${dateUploads.at(-1)}`);
    // A task added here goes up too
    // (the sync above may still be sending its own copy of the tasks)
    const sentTask = () => dateUploads.some((body) => body.includes('Written here'));
    await page.click('#jar-close');
    await addFromCard(page, { name: 'Written here' });
    for (let i = 0; i < 20 && !sentTask(); i++) await page.clock.runFor(500);
    expect(sentTask(), 'new task was not uploaded');
  }
});
await scenario('drive backup: without Chrome sign-in it uses the Google window and renews unseen', {
  date: '2027-03-02T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027, drive: 'window' },
  run: async (page) => {
    await page.route('https://www.googleapis.com/**', (route) => {
      if (route.request().url().includes('/about')) return route.fulfill({ json: { user: { emailAddress: 'someone@example.com' } } });
      if (route.request().method() !== 'GET') return route.fulfill({ json: { id: 'f' } });
      return route.fulfill({ json: { files: [] } });
    });
    await openDates(page);
    await page.click('[data-tab="backup"]');
    await page.click('#drive-connect');
    await page.waitForFunction(() => document.getElementById('drive-status').textContent.startsWith('Backed up'));
    let signIns = await page.evaluate(() => window.signIns);
    expect(signIns.length === 1 && signIns[0].interactive, `${signIns.length} sign-ins on connect`);
    expect(signIns[0].url.includes('drive.appdata'), signIns[0].url);
    // Two hours on the token has run out, and a new slip needs another
    await page.clock.fastForward('02:00:00');
    await page.click('#close-modal-btn');
    await page.click('#jar-btn');
    await page.fill('#jar-text', 'written later');
    await page.click('#jar-add');
    for (let i = 0; i < 20 && signIns.length < 2; i++) {
      await page.clock.runFor(500);
      signIns = await page.evaluate(() => window.signIns);
    }
    const renewal = signIns.at(-1);
    expect(signIns.length === 2 && !renewal.interactive, 'token was not renewed unseen');
    expect(renewal.url.includes('prompt=none') && renewal.url.includes('login_hint=someone'), renewal.url);
  }
});
await scenario('drive backup: hidden without a sign-in id', {
  settings: { onboardingCompleted: true },
  run: async (page) => {
    await openDates(page);
    await page.click('[data-tab="backup"]');
    expect(await page.locator('#drive-backup').isHidden(), 'Drive offered where it cannot work');
  }
});
await scenario('jar page says where slips live', {
  date: '2027-03-02T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => {
    await page.click('#jar-btn');
    expect((await page.textContent('.jar-backup-note')).includes('Export a backup'), 'backup line missing');
    await page.click('#jar-backup-link');
    expect(await page.locator('#backup-export').isVisible(), 'Export not reachable from the jar page');
    expect(await page.locator('#jar-screen').isHidden(), 'jar page stayed over Settings');
  }
});
await scenario('notifications: stays closed with nothing new', {
  date: '2027-03-02T10:00:00',
  popup: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => {
    expect(!await panelOpen(page), 'opened with nothing to say');
  }
});
await scenario('notifications: preview on the demo', {
  query: '?on=2027-01-26',
  timezoneId: 'Asia/Kolkata',
  run: async (page) => {
    expect(await panelOpen(page), 'preview did not open');
  }
});
const whatsNew = async (page) => page.locator('.whats-new').count();
await scenario("what's new: existing user sees it once", {
  unseen: true,
  settings: { onboardingCompleted: true },
  run: async (page) => {
    expect(await whatsNew(page) === 1, 'not shown to an existing user');
    await page.click('.whats-new .onboarding-btn');
    await page.clock.runFor(2000);
    expect(await whatsNew(page) === 0, 'did not close');
    await page.reload();
    await page.clock.runFor(2000);
    expect(await whatsNew(page) === 0, 'shown twice');
  }
});
await scenario("what's new: Try Rings switches the layout", {
  settings: { onboardingCompleted: true, layout: 'grid', newYearSeen: 2027 },
  unseen: true,
  date: '2027-03-03T11:00:00',
  run: async (page) => {
    await page.click('text=Try Rings');
    await page.waitForSelector('.rings-svg');
    await page.clock.runFor(2000);
    expect(await page.locator('.whats-new').count() === 0, 'the popup came back');
  }
});
await scenario("what's new: not for a new user", {
  settings: {},
  run: async (page) => {
    expect(await whatsNew(page) === 0, 'shown with the tour');
    await page.click('.onboarding-skip');
    await page.reload();
    await page.clock.runFor(2000);
    expect(await whatsNew(page) === 0, 'shown after the tour');
  }
});
await scenario("what's new: waits for the new year screen", {
  date: '2027-01-01T10:00:00',
  unseen: true,
  settings: { onboardingCompleted: true },
  run: async (page) => {
    expect(await whatsNew(page) === 0, 'stacked on the new year screen');
    await page.click('.new-year-skip');
    await page.clock.runFor(2000);
    expect(await whatsNew(page) === 1, 'not shown afterwards');
  }
});

// "Add to Chrome" is for the web demo only, never the installed extension
for (const [name, settings] of [['extension', { onboardingCompleted: true }], ['web demo', undefined]]) {
  await scenario(`${name}, Add to Chrome button`, {
    settings,
    run: async (page) => {
      expect(await page.isVisible('#install-link') === !settings, settings ? 'shown in the extension' : 'missing on the demo');
    }
  });
}
const jarBase = { onboardingCompleted: true, newYearSeen: 2027 };
const pointer = (page) => page.evaluate(() => document.querySelector('.guide-pointer strong')?.textContent || '');
for (const [name, leave] of [
  ['skips the tour', (page) => page.click('.onboarding-skip')],
  ['finishes the tour', async (page) => {
    for (let step = 0; step < 7; step++) {
      await page.click('.onboarding-btn.next');
      await page.clock.runFor(500);
    }
  }]
]) {
  for (const who of ['web demo, visitor', 'extension, new user']) {
    const web = who.startsWith('web');
    await scenario(`${who} ${name}`, {
      date: '2027-01-02T10:00:00',
      ...(web ? {} : { settings: {} }),
      run: async (page) => {
        expect(await page.locator('.onboarding-modal').count() === 1, 'no tour');
        expect(await page.locator('.new-year-skip').count() === 0, 'new year screen over the tour');
        await leave(page);
        await page.clock.runFor(1000);
        expect(await pointer(page) === 'Add your memories here', 'no jar pointer');
        await page.click('.rings-jar, #jar-btn');
        await page.clock.runFor(1000);
        expect(await pointer(page) === '', 'pointer over the jar screen');
        await page.click('#jar-close');
        await page.clock.runFor(1000);
        expect(await pointer(page) === 'Make it yours', 'no settings pointer');
        // Not closed yet, so the next tab still has it
        await page.reload();
        await page.clock.runFor(2000);
        if (await page.isVisible('.new-year-skip')) await page.click('.new-year-skip');
        await page.clock.runFor(1000);
        expect(await pointer(page) === 'Make it yours', 'the pointer was lost with the tab');
        await page.click('.guide-pointer button');
        await page.clock.runFor(1000);
        expect(await pointer(page) === '', 'pointer did not close');
        await page.reload();
        await page.clock.runFor(2000);
        expect(await pointer(page) === '' && await page.locator('.onboarding-modal').count() === 0, 'guide shown again');
        const layout = await page.evaluate((demo) => (demo
          ? JSON.parse(localStorage.getItem('yearly-settings'))
          : JSON.parse(sessionStorage.getItem('stub'))).layout, web);
        expect(layout === 'rings', 'layout changed after the tour');
      }
    });
  }
}
const sent = [];
await scenario('web demo counts clicks, never what is typed', {
  date: '2027-03-02T10:00:00',
  query: '?utm_source=reddit',
  site: sent,
  run: async (page) => {
    await page.click('.onboarding-skip');
    await page.clock.runFor(1000);
    await page.click('.rings-jar, #jar-btn');
    await page.fill('#jar-text', 'Saw a peacock');
    await page.click('#jar-add');
    await page.waitForSelector('#jar-status:not([hidden])');
    const names = sent.map(({ event }) => event);
    for (const name of ['$pageview', 'yearly demo-tour-skipped', 'yearly demo-jar-open', 'yearly demo-slip-added']) {
      expect(names.includes(name), `not counted: ${name}`);
    }
    expect(sent[0].properties.utm_source === 'reddit', 'campaign tag lost');
    const visits = new Set(sent.map(({ properties }) => properties.$session_id));
    expect(visits.size === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test([...visits][0]), 'visit id is not one UUIDv7');
    expect(!JSON.stringify(sent).includes('peacock'), 'typed words were sent');
  }
});
const quiet = [];
await scenario('extension sends no counts', {
  settings: { onboardingCompleted: true },
  site: quiet,
  run: async (page) => {
    await page.click('#settings-btn');
    expect(quiet.length === 0, 'the extension sent a count');
    expect(await page.locator('.guide-pointer').count() === 0, 'pointers shown to someone who did not just take the tour');
  }
});
await scenario('memory jar: write, seal, undo', {
  date: '2027-03-02T10:00:00',
  settings: { ...jarBase },
  run: async (page) => {
    await page.click('#jar-btn');
    await page.fill('#jar-text', 'Saw a peacock');
    await page.click('#jar-add');
    await page.waitForSelector('#jar-status:not([hidden])');
    expect(await page.textContent('#jar-count') === '1 slip in the jar', 'slip not counted');
    expect((await page.textContent('#jar-message')).includes('end of December'), 'wrong message');
    await page.click('#jar-undo');
    await page.waitForSelector('#jar-form:not(.folding)');
    expect(await page.inputValue('#jar-text') === 'Saw a peacock', 'undo lost the words');
    expect(await page.textContent('#jar-count') === '0 slips in the jar', 'undo kept the slip');
    await page.click('#jar-add');
    await page.waitForSelector('#jar-status:not([hidden])');
    await page.click('#jar-close');
    expect(!(await page.textContent('body')).includes('Saw a peacock'), 'a sealed slip is on the page');
    await page.click('#settings-btn');
    await page.click('[data-tab="backup"]');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#backup-export')]);
    const backup = readFileSync(await download.path(), 'utf8');
    expect(!backup.includes('peacock'), 'backup is readable at a glance');
    await page.click('[data-tab="jar"]');
    await page.click('#jar-clear');
    await page.click('#jar-clear-yes');
    expect((await page.textContent('#jar-total')).startsWith('0 '), 'delete all did not');
    await page.setInputFiles('#backup-import-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await page.waitForFunction(() => document.getElementById('backup-result').textContent === '1 slip and 0 tasks and days added.');
    await page.setInputFiles('#backup-import-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') });
    await page.waitForFunction(() => document.getElementById('backup-result').textContent.includes('could not be read'));
  }
});
await scenario('memory jar: written in late 2026, kept for 2027', {
  date: '2026-12-30T21:00:00',
  settings: { ...jarBase },
  run: async (page) => {
    await page.click('#jar-btn');
    await page.fill('#jar-text', 'Early slip');
    await page.click('#jar-add');
    await page.waitForSelector('#jar-status:not([hidden])');
    expect((await page.textContent('#jar-message')).includes('end of December 2027'), 'wrong year in message');
    await page.click('#jar-close');
    await page.clock.setSystemTime(new Date('2027-01-02T10:00:00'));
    await page.click('#jar-btn');
    await page.waitForFunction(() => document.getElementById('jar-count').textContent === '1 slip in the jar');
  }
});
const slip = (day) => [{ id: day, day, text: 'x' }];
for (const [name, date, extra, bubble] of [
  ['evening', '2027-03-02T20:30:00', {}, true],
  ['morning is off by default', '2027-03-02T09:00:00', {}, false],
  ['morning when chosen', '2027-03-02T09:00:00', { jarReminders: { slots: ['morning'] } }, true],
  ['late night', '2027-03-02T01:00:00', {}, false],
  ['already written', '2027-03-02T20:30:00', { jarNotes: slip('2027-03-02') }, false],
  ['switched off', '2027-03-02T20:30:00', { jarReminders: { on: false } }, false],
  ['already announced', '2027-03-02T20:30:00', { jarNudge: { key: '2027-03-02:evening' } }, false],
  ['weekly, missed Sunday', '2027-03-09T10:00:00', { jarReminders: { every: 'weekly', weekday: 0 } }, true],
  ['weekly, Wednesday', '2027-03-10T10:00:00', { jarReminders: { every: 'weekly', weekday: 0 } }, false],
  ['a chosen day', '2027-03-02T20:30:00', { jarReminders: { every: 'days', days: [2] } }, true],
  ['not a chosen day', '2027-03-02T20:30:00', { jarReminders: { every: 'days', days: [1, 3] } }, false],
  ['monthly, last day', '2027-03-31T10:00:00', { jarReminders: { every: 'monthly' } }, true],
  ['monthly, missed', '2027-04-02T10:00:00', { jarReminders: { every: 'monthly' } }, true],
  ['monthly, written', '2027-04-02T10:00:00', { jarReminders: { every: 'monthly' }, jarNotes: slip('2027-03-31') }, false]
]) {
  await scenario(`reminder: ${name}`, {
    date,
    settings: { ...jarBase, ...extra },
    run: async (page) => {
      expect(await page.isVisible('.notify-write') === bubble, bubble ? 'no reminder' : 'reminder shown');
    }
  });
}
await scenario('memory jar: categories, own colour and long notes', {
  date: '2027-03-01T10:00:00',
  settings: { ...jarBase, jarNotes: slip('2027-02-01') },
  run: async (page) => {
    const saved = () => page.evaluate(() => new Promise((done) =>
      window.chrome.storage.local.get(['jarNotes', 'jarCategories'], done)));
    await page.click('#jar-btn');
    expect(await page.locator('.jar-chip:not(.more)').count() === 4, 'the four categories are missing');
    await page.click('.jar-chip[data-id="exciting"]');
    await page.fill('#jar-text', 'x'.repeat(2027));
    expect(await page.textContent('#jar-left') === '2027 / 2027', 'no length count');
    await page.click('#jar-add');
    await page.waitForSelector('#jar-status:not([hidden])');
    let { jarNotes } = await saved();
    expect(jarNotes[1].text.length === 2027 && jarNotes[1].category === 'exciting', 'long slip or category lost');
    await page.click('#jar-undo');
    expect(await page.getAttribute('.jar-chip[data-id="exciting"]', 'aria-pressed') === 'true', 'undo lost the category');
    await page.click('.jar-chip.more');
    await page.fill('#jar-new-name', 'Travel <b>');
    await page.fill('#jar-new-color', '#123456');
    await page.press('#jar-new-name', 'Enter');
    await page.waitForSelector('.jar-chip[aria-pressed="true"]:text("Travel <b>")');
    await page.fill('#jar-text', 'Saw the hills');
    await page.click('#jar-add');
    await page.waitForSelector('#jar-status:not([hidden])');
    const { jarCategories, jarNotes: notes } = await saved();
    expect(jarCategories[0].color === '#123456' && notes.at(-1).category === jarCategories[0].id, 'own category not saved');
    await page.waitForFunction(() => document.querySelector('#jar-slips g:last-child rect').getAttribute('fill') === '#123456');
    await page.click('#jar-close');
    await page.click('#settings-btn');
    await page.click('[data-tab="jar"]');
    await page.fill('[aria-label="Name of Travel <b>"]', 'Trips');
    await page.press('[aria-label="Name of Trips"], [aria-label="Name of Travel <b>"]', 'Tab');
    await page.waitForSelector('[aria-label="Name of Trips"]');
    await page.click('#jar-category-list button:text("Remove")');
    await page.waitForFunction(() => document.querySelectorAll('#jar-category-list li').length === 4);
    const after = await saved();
    expect(after.jarCategories[0].hidden && after.jarNotes.length === 2, 'removing it lost data');
    // Categories travel with an exported jar
    const kept = await page.evaluate(async () => {
      const { JarBook } = await import('./src/jar/JarBook.js');
      const book = new JarBook();
      await book.load();
      const file = book.read(book.export());
      return `${file.categories[0].name} ${file.notes.at(-1).category === file.categories[0].id}`;
    });
    expect(kept === 'Trips true', kept);
  }
});
await scenario('share: the picture downloads from the window', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => {
    await page.click('#share-btn');
    expect(!await page.isVisible('#share-video'), 'a video offered on an ordinary day');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#share-download')]);
    expect(download.suggestedFilename() === 'yearly-2027-03-01.png', download.suggestedFilename());
    await page.keyboard.press('Escape');
    expect(await page.locator('#share-panel').count() === 0, 'the window did not close');
  }
});
await scenario('share: Lohri names the day and offers the animation as a video', {
  date: '2027-01-14T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027, festivalsOn: true },
  run: async (page) => {
    await page.click('#share-btn');
    expect(await page.isVisible('#share-video'), 'no video on Lohri');
    await page.click('#share-video');
    const download = page.waitForEvent('download');
    for (let i = 0; i < 20; i++) await page.clock.runFor(500);
    expect(/^yearly-2027-01-14\.(mp4|webm)$/.test((await download).suggestedFilename()), 'no video file');
  }
});
{
  const { greetingFor } = await import('../newtab/src/dates/festivals.js');
  const wish = (...names) => greetingFor(names.map((name) => ({ kind: 'festival', name })));
  expect(wish('Lohri') === 'Happy Lohri', wish('Lohri'));
  expect(wish('Makar Sankranti', 'Pongal') === 'Happy Makar Sankranti and Pongal', wish('Makar Sankranti', 'Pongal'));
  expect(wish('Christmas') === 'Merry Christmas', wish('Christmas'));
  expect(wish('Independence Day', 'Milad-un-Nabi') === 'Happy Independence Day · Milad-un-Nabi', wish('Independence Day', 'Milad-un-Nabi'));
  expect(wish('Good Friday') === 'Today is Good Friday', wish('Good Friday'));
  expect(greetingFor([{ kind: 'special', name: 'Diwali' }]) === 'Today is Diwali', 'your own day got a wish');
}
await scenario('birthday: its own animation after the festival, and its own picture', {
  date: '2027-01-14T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027, festivalsOn: true,
    myDates: [{ id: 'y', name: 'Yash', date: '2027-01-14', repeat: 'yearly', yearly: true, type: 'birthday', confetti: true }] },
  run: async (page) => {
    expect(await page.locator('#effect-bonfire').count() === 1, 'no bonfire first');
    expect(await page.locator('#effect-cake').count() === 0, 'the cake did not wait');
    await page.clock.runFor(9000);
    expect(await page.locator('#effect-cake').count() === 1, 'no cake after the bonfire');
    await page.clock.runFor(9000);
    await page.reload();
    await page.clock.runFor(2000);
    expect(await page.locator('.effect').count() === 0, 'played twice');
    await page.click('#share-btn');
    expect(await page.locator('.share-tabs button').count() === 2, 'not two pictures');
    await page.click('[data-card="birthday"]');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#share-download')]);
    expect(download.suggestedFilename() === 'yearly-2027-01-14-birthday.png', download.suggestedFilename());
  }
});
await scenario('anniversary: hearts', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027,
    myDates: [{ id: 'a', name: 'Mum and Dad', date: '2027-03-01', repeat: 'yearly', yearly: true, type: 'anniversary', confetti: true }] },
  run: async (page) => {
    expect(await page.locator('#effect-hearts').count() === 1, 'no hearts');
    await page.click('#share-btn');
    expect(!await page.isVisible('.share-tabs'), 'tabs for one picture');
  }
});
await scenario('each kind asks its own question', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => {
    await page.click('#add-btn');
    for (const [kind, asks] of [['task', 'What do you need to do?'], ['birthday', 'Whose birthday?'], ['anniversary', 'Whose anniversary?'], ['special', 'What’s the day?']]) {
      await page.click(`input[name="day-kind"][value="${kind}"]`);
      expect((await page.getAttribute('#day-name', 'placeholder')) === asks, `wrong placeholder for ${kind}`);
    }
  }
});
await scenario('a birthday added today waits for the window to close', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => {
    await page.click('#add-btn');
    await page.click('input[name="day-kind"][value="birthday"]');
    await page.fill('#day-name', 'Asha');
    await page.click('.day-save');
    await page.clock.runFor(1000);
    expect(await page.locator('.effect').count() === 0, 'played over the window');
    await page.click('.day-remove');
    expect((await page.textContent('.day-remove')) === 'Remove?', 'a yearly entry asks to remove all');
    await page.click('.day-close');
    await page.clock.runFor(1000);
    expect(await page.locator('#effect-cake').count() === 1, 'no cake after closing');
  }
});
await scenario('on another day, the bell stays closed once closed', {
  query: '?on=2027-03-01',
  visited: true,
  date: '2027-03-01T10:00:00',
  run: async (page) => {
    await page.evaluate(() => localStorage.setItem('yearly-settings', JSON.stringify({ onboardingCompleted: true, newYearSeen: 2027,
      myDates: [{ id: 't', name: 'Meeting', date: '2027-03-01', repeat: 'once', task: true, time: '07:00' }] })));
    await page.reload();
    await page.clock.runFor(3000);
    expect(await page.isVisible('#notify-panel'), 'the due task did not open it');
    await page.mouse.click(20, 400);
    await page.clock.runFor(3000);
    expect(!await page.isVisible('#notify-panel'), 'the bell reopened');
  }
});
await scenario('a daily task can be ticked in the bell', {
  date: '2027-03-01T10:00:00',
  popup: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027,
    myDates: [{ id: 't', name: 'Meeting', date: '2027-02-20', repeat: 'daily', task: true, time: '07:00' }] },
  run: async (page) => {
    const box = page.locator('#notify-panel [aria-label="Done: Meeting"]');
    await box.click();
    expect(await box.isChecked(), 'the tick did not stay');
    await box.click();
    expect(!await box.isChecked(), 'could not untick');
  }
});
// The ring layout
const ringDay = '2027-03-03';
const ringSettings = {
  onboardingCompleted: true,
  layout: 'rings',
  newYearSeen: 2027,
  festivalsOn: true,
  myDates: [
    { id: 'a', name: 'Call the bank', date: ringDay, repeat: 'once', task: true, time: '18:00' },
    { id: 'b', name: 'Dentist', date: '2027-03-04', repeat: 'once' }
  ]
};
const text = (page, selector) => page.textContent(selector).then((value) => value.trim());

await scenario('rings: centre, coming up and the jar', {
  settings: ringSettings,
  date: `${ringDay}T11:20:00`,
  run: async (page) => {
    expect((await text(page, '.rings-time')).startsWith('11:20'), 'wrong time');
    expect((await text(page, '.rings-line')).includes('of 2027 gone'), 'no year line');
    await page.click('.rings-line');
    expect((await text(page, '.rings-line')).includes('of March gone'), 'a click did not move to the month');
    await page.reload();
    await page.clock.runFor(2000);
    expect((await text(page, '.rings-line')).includes('of March gone'), 'the chosen line was forgotten');
    expect(await page.locator('.rings-coming li').count() === 3, 'coming up does not show three');
    await page.click('.rings-more');
    expect(await page.locator('#coming-panel li').count() > 3, 'the full list is missing');
    await page.keyboard.press('Escape');
    expect(await page.locator('#coming-panel').count() === 0, 'the list did not close');
    await page.click('.rings-jar');
    expect(await page.isVisible('#jar-screen'), 'the jar did not open');
  }
});
await scenario('rings: one thing, tasks, habits and focus', {
  settings: ringSettings,
  date: `${ringDay}T11:20:00`,
  run: async (page) => {
    await page.fill('.rings-thing', 'Ship it');
    await page.press('.rings-thing', 'Enter');
    await page.check('.rings-tasks input');
    await page.click('text=+ Add a habit');
    await page.fill('.rings-new-habit', 'Read');
    await page.press('.rings-new-habit', 'Enter');
    await page.click('.rings-today-dot');
    await page.click('[aria-label="Focus for 25 minutes"]');
    await page.clock.runFor(63000);
    expect((await text(page, '.rings-left-time')).startsWith('23:'), 'the timer is not counting');
    await page.reload();
    await page.clock.runFor(2000);
    expect(await page.inputValue('.rings-thing') === 'Ship it', 'the one thing was lost');
    expect(await page.isChecked('.rings-tasks input'), 'the task was not kept done');
    expect(await page.locator('.rings-today-dot.on').count() === 1, 'the habit dot was lost');
    expect(await page.isVisible('.rings-left-time'), 'the timer was lost');
    await page.clock.runFor(25 * 60000);
    expect((await text(page, '.rings-timer')).includes('Focus done'), 'the timer never finished');
    expect((await text(page, '#alarm-card')).includes('25 minutes'), 'no alarm');
    await page.click('#alarm-card button');
    await page.clock.runFor(1000);
    expect(await page.locator('#alarm-card').count() === 0, 'the alarm did not stop');
    await page.fill('.rings-minutes', '2');
    await page.click('[aria-label="Start your own timer"]');
    await page.clock.runFor(125000);
    expect((await text(page, '#alarm-card')).includes('2 minutes'), 'no alarm for your own time');
  }
});
for (const [name, myDates, words] of [
  ['with tasks', ringSettings.myDates, '0 of 1 done. Save one good moment?'],
  ['without tasks', [], 'Anything good today?']
]) {
  await scenario(`rings: evening wrap-up ${name}`, {
    settings: { ...ringSettings, myDates },
    date: `${ringDay}T21:00:00`,
    run: async (page) => {
      expect((await text(page, '.rings-wrap p')) === words, await text(page, '.rings-wrap p'));
      await page.click('.rings-wrap button');
      expect(await page.isVisible('#jar-screen'), 'the jar did not open');
    }
  });
}
await scenario('date of birth: the age shows only when turned on', {
  settings: ringSettings,
  date: `${ringDay}T11:20:00`,
  run: async (page) => {
    await page.click('#settings-btn');
    await page.click('[data-tab="others"]');
    expect(await page.isDisabled('#age-on'), 'age can be shown without a date');
    await page.fill('#birth-date', '1998-03-03');
    await page.dispatchEvent('#birth-date', 'change');
    expect(!(await page.isVisible('#age-line')), 'adding the date showed the age');
    await page.check('#age-on');
    expect((await text(page, '#age-line')).startsWith('You are 29. '), await text(page, '#age-line'));
    await page.uncheck('#age-on');
    expect(!(await page.isVisible('#age-line')), 'the age did not hide');
    await page.click('#close-modal-btn');
    expect((await text(page, '#today-line')).includes('Your birthday'), 'own birthday is not marked');
  }
});

await scenario('backup: habits, birthday and settings come back in another browser', {
  settings: { ...ringSettings, theme: 'nature', birthDate: '1998-03-03', habits: [{ id: 'h', name: 'Read', days: [], updated: 5 }] },
  date: `${ringDay}T11:20:00`,
  run: async (page) => {
    const result = await page.evaluate(async () => {
      const { SettingsBook } = await import('./src/core/SettingsBook.js');
      const old = new SettingsBook();
      await old.load();
      const file = old.export();
      // A second browser that has only just been installed
      await new Promise((done) => window.chrome.storage.local.set({ theme: 'monochrome', layout: 'grid', birthDate: '', habits: [] }, done));
      const fresh = new SettingsBook();
      await fresh.load();
      await fresh.merge(file, true);
      return new Promise((done) => window.chrome.storage.local.get(['theme', 'layout', 'birthDate', 'habits'], done));
    });
    expect(result.theme === 'nature' && result.layout === 'rings', 'settings did not come back');
    expect(result.birthDate === '1998-03-03', 'the date of birth did not come back');
    expect(result.habits?.[0]?.name === 'Read', 'habits did not come back');
  }
});

await scenario('calendar and colours', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027,
    myDates: [{ id: 'b', name: 'Asha', date: '2027-03-09', repeat: 'yearly', yearly: true, type: 'birthday' }] },
  run: async (page) => {
    await page.click('#add-btn');
    await page.click('.day-pick');
    await page.click('[aria-label="Next month"]');
    await page.click('[aria-label="Previous month"]');
    expect(await page.locator('.calendar-day[data-date="2027-03-09"] span').count() === 1, 'no dot on the birthday');
    await page.click('.calendar-day[data-date="2027-03-09"]');
    expect((await page.textContent('.day-heading')).includes('9 March'), 'the calendar did not move the card');
    await page.click('[aria-label="Edit Asha"]');
    await page.click('.day-move-pick');
    await page.click('.calendar:visible .calendar-day[data-date="2027-03-12"]');
    await page.click('.day-save');
    expect((await page.textContent('.day-heading')).includes('12 March'), 'the date was not moved');
    await page.click('.day-close');
    await openDates(page);
    await page.fill('[aria-label="Colour for Birthday"]', '#123456');
    await page.waitForFunction(() => document.querySelector('#my-dates li').style.getPropertyValue('--row-color') === '#123456');
  }
});
// Browsers keep the last published page for a while and load it with new
// scripts, so the Dates tab must still work with the previous commit's page
const previousPage = execSync('git show HEAD:newtab/index.html', { cwd: root, encoding: 'utf8' });
await scenario('previous commit page, Dates tab', {
  html: previousPage,
  settings: { onboardingCompleted: true, festivalsOn: true },
  run: async (page) => {
    if (!previousPage.includes('id="date-form"')) return;
    await openDates(page);
    expect(await page.locator('#festival-dates li').count() > 5, 'the festival list is missing');
    expect(await page.isChecked('#festivals-on'), 'the festivals switch is not filled in');
  }
});
await scenario('picked days and a colour for each kind', {
  date: '2027-03-01T10:00:00',
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => {
    const pick = (name, value) => page.click(`input[name="${name}"][value="${value}"]`);
    const saved = () => page.evaluate(() => new Promise((done) =>
      window.chrome.storage.local.get(['myDates', 'kindColors'], done)));
    const chosen = () => page.$eval('input[name="day-color"]:checked', (input) => input.value);
    const mark = () => page.$eval('.day-list input[type="checkbox"]', (box) => box.style.accentColor);
    const listed = async (date) => {
      await page.fill('#day-date', date);
      return (await page.textContent('.day-list')).includes('Walk');
    };
    await page.click('#add-btn');
    expect(await page.locator('input[name="day-kind"]').count() === 4, 'wrong kinds');
    expect(await chosen() === '#2f80ed', 'a task does not start blue');
    await pick('day-kind', 'birthday');
    expect(await chosen() === '#f260b0', 'a birthday does not start pink');
    await pick('day-kind', 'task');
    await pick('day-repeat', 'custom');
    for (const day of ['2', '3', '4', '5']) await pick('day-on', day);
    await pick('day-at', '07:00');
    await page.fill('#day-name', 'Walk');
    await page.click('.day-save');
    const [item] = (await saved()).myDates;
    expect(item.repeat === 'days' && item.days.join() === '1,2,3,4,5' && !item.color, `saved ${JSON.stringify(item)}`);
    expect(await page.isChecked('input[name="day-repeat"][value="once"]'), 'the next entry would repeat too');
    expect(await listed('2027-03-05') && !await listed('2027-03-06') && await listed('2027-03-08'), 'wrong days');
    await pick('day-color', '#2ec5c5');
    expect((await saved()).kindColors.task === '#2ec5c5', 'the colour was not kept');
    expect(await mark() === 'rgb(46, 197, 197)', 'the task already there did not change colour');
    await pick('day-kind', 'birthday');
    expect(await chosen() === '#f260b0', 'birthdays changed with tasks');
    await page.reload();
    await page.clock.runFor(2000);
    await page.click('#add-btn');
    expect(await chosen() === '#2ec5c5', 'the colour was lost on the next tab');
  }
});

await scenario('local tools: another day', {
  visited: true,
  dev: true,
  date: '2027-01-02T10:00:00',
  run: async (page) => {
    await page.waitForSelector('.dev-pencil');
    if (await page.isVisible('.new-year-skip')) await page.click('.new-year-skip');
    await page.fill('.dev-date input', '2027-01-14');
    await page.waitForURL(/on=2027-01-14/);
    await page.clock.runFor(2000);
    expect(await page.textContent('#current-date') === 'January 14', 'the pencil did not change the day');
    await page.click('.dev-back');
    await page.waitForURL((address) => !address.search.includes('on='));
  }
});
await scenario('local tools stay out of the extension', {
  dev: true,
  settings: { onboardingCompleted: true, newYearSeen: 2027 },
  run: async (page) => expect(await page.locator('.dev-pencil').count() === 0, 'local tools in the extension')
});

await scenario('demo on another day', {
  query: '?on=2027-03-22',
  run: async (page) => expect((await page.textContent('#current-date')) === 'March 22', '?on= had no effect')
});

// The home page: the store button, the hero, and nothing from other sites
// until the video is asked for
{
  const page = await browser.newPage();
  const outside = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => !request.url().startsWith('http://127.0.0.1') && outside.push(request.url()));
  await page.route(/youtube/, (route) => route.abort());
  await page.goto(url.replace('newtab/', ''));
  if (!(await page.getAttribute('.add', 'href')).includes('fecolmdnfkdilpphkjddnoceejemegpn')) errors.push('no store button');
  if (!(await page.evaluate(() => document.querySelector('.hero img').naturalWidth > 0))) errors.push('the hero image is missing');
  if (outside.length) errors.push(`loaded from another site: ${outside[0]}`);
  await page.click('#play');
  if (!(await page.getAttribute('.video iframe', 'src'))?.includes('youtube-nocookie')) errors.push('the video did not load');
  errors.forEach((error) => failures.push(`home page: ${error}`));
  await page.close();
}

await browser.close();
server.close();

if (failures.length) {
  console.error(`Checks failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('All checks passed.');
