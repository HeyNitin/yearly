// Builds the app's screens and runs them in a browser at phone size, with
// stand-ins for the phone and for Google Drive. Run with `npm run check`.
// SHOTS=folder also saves pictures of each screen.
import './build.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { drive, open, site, stop } from './standins.js';
import { nextReminders } from '../src/schedule.js';
import { isOlder } from '../src/update.js';
import { JarBook } from '../../newtab/src/jar/JarBook.js';

const shots = process.env.SHOTS;

// 1. Reminder dates
const at = (...parts) => new Date(...parts);
const daily = { on: true, every: 'daily', slots: ['evening'], weekday: 0, days: [1, 2, 3, 4, 5] };
const first = (...args) => nextReminders(...args)[0]?.toString();
const morning = at(2027, 0, 2, 8, 0); // a Saturday
assert.equal(first(morning, daily, []), at(2027, 0, 2, 20, 30).toString());
assert.equal(first(morning, daily, [{ day: '2027-01-02' }]), at(2027, 0, 3, 20, 30).toString(), 'written today');
assert.equal(first(at(2027, 0, 2, 21, 0), daily, []), at(2027, 0, 3, 20, 30).toString(), 'time has passed');
assert.equal(first(morning, { ...daily, every: 'days' }, []), at(2027, 0, 4, 20, 30).toString(), 'weekdays only');
assert.equal(first(morning, { ...daily, every: 'weekly' }, []), at(2027, 0, 3, 20, 30).toString(), 'Sundays');
const monthly = nextReminders(morning, { ...daily, every: 'monthly' }, []);
assert.deepEqual(monthly.slice(0, 2).map((day) => day.getDate()), [31, 28]);
assert.equal(nextReminders(morning, { ...daily, on: false }, []).length, 0);
assert.equal(nextReminders(morning, daily, []).length, 60);

// The live file must be readable, and never ask for a version that isn't made yet
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const live = JSON.parse(readFileSync(new URL('../../memory-jar.json', import.meta.url)));
assert.match(live.oldest, /^\d+\.\d+\.\d+$/);
assert.ok(!isOlder(version, live.oldest), 'memory-jar.json asks for a version newer than the app');
assert.ok(isOlder('1.9.0', '1.10.0') && isOlder('1.0.9', '2.0.0') && !isOlder('1.1.0', '1.0.9') && !isOlder('1.0.0', '1.0.0') && !isOlder('1.0.0', 'x') && !isOlder('1.0.0', undefined));

// 2. The app itself
// A slip and a category written in the browser extension
const laptop = new JarBook();
laptop.notes = [{ id: 'from-laptop', day: '2027-01-01', text: 'Saw the sunrise', category: 'c-1' }];
laptop.saved = [{ id: 'c-1', name: 'Travel', color: '#2ec5c5', updated: 1 }];
drive.set('memory-jar.json', laptop.export());

const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
const notes = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('saved.jarNotes') || '[]'));
const write = async (page, text, category) => {
  if (await page.isVisible('#jar-start')) await page.tap('#jar-start');
  await page.fill('#jar-text', text);
  if (category) await page.tap(`.jar-chip[data-id="${category}"]`);
  await page.tap('#jar-add');
  await page.waitForSelector('#jar-status:not([hidden])');
};

{
  const page = await open();
  await page.waitForTimeout(200);
  await shot(page, '1-start');
  // First, the jar and one button. Nothing to write on yet.
  assert.equal(await page.isVisible('#jar-text'), false);
  const [jar, button] = [await page.locator('#jar-art').boundingBox(), await page.locator('#jar-start').boundingBox()];
  assert.ok(jar.height > 330 && jar.y > 50 && jar.y + jar.height < button.y && button.y + button.height < 870, 'the first screen does not fit');
  assert.ok(await page.evaluate(() => window.phone.ready), 'the opening screen was never lifted');
  // The credit opens Nitin's page, outside the app
  const [profile] = await Promise.all([page.context().waitForEvent('page'), page.tap('.brand .credit a')]);
  assert.match(profile.url(), /x\.com\/07_Nitin_07|chrome-error|about:blank/);
  await profile.close();
  assert.equal(await page.getAttribute('.brand .credit a', 'href'), 'https://x.com/07_Nitin_07');
  await page.tap('#jar-start');
  assert.equal(await page.isVisible('#jar-start'), false);
  await shot(page, '1b-writing');

  // A full-length slip
  const long = 'a'.repeat(2100);
  await page.fill('#jar-text', long);
  await page.evaluate(() => document.getElementById('jar-text').value.length);
  assert.equal(await page.getAttribute('#jar-text', 'maxlength'), '2027');
  assert.match(await page.textContent('#jar-left'), /\/ 2027$/);
  await page.tap('.jar-chip[data-id="grateful"]');
  await page.tap('#jar-add');
  await page.waitForTimeout(700);
  await shot(page, '2-flying');
  await page.waitForTimeout(1300);
  await shot(page, '3-added');
  let [note] = await notes(page);
  assert.equal(note.text.length, 2027);
  assert.equal(note.category, 'grateful');
  assert.equal(await page.textContent('#jar-count'), '1 slip in the jar');
  assert.ok(!(await page.textContent('body')).includes('aaaaaa'), 'a sealed slip must never be shown');

  // Undo brings the words back, on the paper
  await page.tap('#jar-undo');
  await page.waitForFunction(() => document.getElementById('jar-text').value.length === 2027);
  assert.equal((await notes(page)).length, 0);

  // Going back keeps the words for next time
  await page.fill('#jar-text', 'Half a thou');
  await page.tap('#write-close');
  assert.equal(await page.isVisible('#jar-text'), false);
  await page.tap('#jar-start');
  assert.equal(await page.inputValue('#jar-text'), 'Half a thou');

  // Own category, made from the jar
  await page.fill('#jar-text', '');
  await page.tap('.jar-chip.more');
  await page.fill('#jar-new-name', 'Family');
  await shot(page, '4-new-category');
  await page.evaluate(() => window.phone.backButton());
  assert.equal(await page.isVisible('#jar-new'), false, 'back closes the new category');
  await page.tap('.jar-chip.more');
  await page.fill('#jar-new-name', 'Family');
  await page.tap('#jar-new-save');
  await page.waitForSelector('.jar-chip[aria-pressed="true"]');
  await write(page, 'Dinner at home');
  [note] = await notes(page);
  assert.match(note.category, /^c-/);

  // The reminder offered after a slip
  await page.tap('#jar-offer');
  await page.waitForFunction(() => window.phone.pending.length === 60);
  const next = await page.evaluate(() => new Date(window.phone.pending[0].schedule.at).toDateString() !== new Date().toDateString() || new Date().getHours() < 4);
  assert.ok(next, 'no reminder today once written');
  await write(page, 'Another', 'happy');
  assert.equal(await page.isVisible('#jar-offer'), false, 'not offered when already on');

  // Settings
  await page.tap('#settings-open');
  await shot(page, '5-settings');
  await page.tap('#remind-every input[value="weekly"]');
  await page.tap('#remind-days input[value="3"]');
  await page.waitForFunction(() => window.phone.pending.every(({ schedule }) => new Date(schedule.at).getDay() === 3));
  await page.tap('#category-list li[data-id="happy"] > .dot');
  await page.tap('#category-list li[data-id="happy"] .colors .dot:nth-child(8)');
  await page.waitForFunction(() => document.querySelector('.jar-chip[data-id="happy"]').style.getPropertyValue('--chip') === '#2ec5c5');

  // Drive: sign-in turned down, then an expired token, then joined with the laptop's jar
  await page.evaluate(() => { window.phone.signIn = false; });
  await page.tap('#drive-connect');
  await page.waitForFunction(() => document.getElementById('drive-status').textContent.includes('not completed'));
  await page.evaluate(() => { window.phone.signIn = true; });
  await page.tap('#drive-connect');
  await page.waitForFunction(() => document.getElementById('drive-status').textContent.startsWith('Backed up'));
  assert.deepEqual(await page.evaluate(() => window.phone.forgotten), ['t1']);
  assert.deepEqual(await page.evaluate(() => window.phone.asked), { interactive: false, email: 'me@example.com' }, 'renews with the chosen account');
  assert.match(await page.textContent('#drive-status'), /^Backed up to me@example.com/);
  assert.equal((await notes(page)).length, 3);
  assert.equal(await page.locator('.jar-chip', { hasText: 'Travel' }).count(), 1);
  const backup = new JarBook().read(drive.get('memory-jar.json'));
  assert.equal(backup.notes.length, 3);
  assert.ok(!drive.get('memory-jar.json').includes('Dinner'), 'not readable at a glance');
  await shot(page, '6-backed-up');

  // Back closes Settings, then leaves the app
  await page.evaluate(() => window.phone.backButton());
  assert.equal(await page.isVisible('#settings'), false);
  await page.evaluate(() => window.phone.backButton());
  assert.equal(await page.evaluate(() => window.phone.minimized), 1);

  // A new slip is backed up by itself; a failure is shown and can be retried
  const before = drive.uploads;
  await write(page, 'Backed up by itself');
  await page.waitForTimeout(300);
  assert.ok(drive.uploads > before);
  drive.down = true;
  await write(page, 'While Drive is down');
  await page.waitForFunction(() => document.getElementById('drive-status').textContent.includes('didn’t reach'));
  drive.down = false;
  await page.tap('#settings-open');
  await page.tap('#drive-connect');
  await page.waitForFunction(() => document.getElementById('drive-status').textContent.startsWith('Backed up'));
  assert.equal(new JarBook().read(drive.get('memory-jar.json')).notes.length, 5);

  // Everything is still there after the app is closed and opened
  await page.reload();
  await page.waitForFunction(() => document.getElementById('jar-count').textContent === '5 slips in the jar');
  await shot(page, '7-five-slips');

  // A full phone never loses the words
  await page.evaluate(() => { window.phone.full = true; });
  await page.tap('#jar-start');
  await page.fill('#jar-text', 'Keep me');
  await page.tap('#jar-add');
  await page.waitForFunction(() => document.getElementById('jar-error').textContent.includes('could not be saved'));
  assert.equal(await page.inputValue('#jar-text'), 'Keep me');
  await page.evaluate(() => { window.phone.full = false; });

  await page.evaluate(() => window.phone.backButton());

  // Stopping leaves the saved backup alone, and delete all asks first
  await page.tap('#settings-open');
  await page.tap('#drive-stop');
  await page.waitForSelector('#drive-connect:not([hidden])');
  assert.equal(await page.evaluate(() => localStorage.getItem('saved.driveEmail')), null, 'the account was not forgotten');
  await page.tap('#clear');
  assert.equal((await notes(page)).length, 5);
  await page.tap('#clear-yes');
  await page.waitForFunction(() => document.getElementById('slip-total').textContent.startsWith('0 '));
  assert.equal(new JarBook().read(drive.get('memory-jar.json')).notes.length, 5);
  assert.deepEqual(page.errors, []);
}

// A refused permission is explained, and the switch goes back off
{
  const page = await open({ width: 360, height: 640, dark: true });
  await shot(page, '8-small-dark');
  const wide = await page.evaluate(() => document.getElementById('jar-screen').scrollWidth);
  assert.ok(wide <= 360, 'wider than a small phone');
  await page.evaluate(() => { window.phone.allow = false; });
  await page.tap('#settings-open');
  await page.tap('#remind-on');
  await page.waitForSelector('#remind-blocked:not([hidden])');
  assert.equal(await page.isChecked('#remind-on'), false);
  await shot(page, '9-settings-dark');
  // The keyboard takes half the screen: the slip can still be reached and added
  await page.tap('#settings-close');
  await page.tap('#jar-start');
  await page.tap('#jar-text');
  await page.setViewportSize({ width: 360, height: 340 });
  await page.fill('#jar-text', 'With the keyboard up');
  await shot(page, '10-keyboard');
  await page.locator('#jar-add').scrollIntoViewIfNeeded();
  await page.tap('#jar-add');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForSelector('#jar-status:not([hidden])');
  assert.equal((await notes(page)).length, 1);
  assert.deepEqual(page.errors, []);
}

// An old version is asked to update, and can still add slips
{
  const page = await open();
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#update'), false, 'asked to update for no reason');
  const reopen = async (file) => {
    site.file = file;
    await page.evaluate(() => {
      const saved = localStorage.getItem('saved.oldest');
      if (saved) localStorage.setItem('saved.oldest', JSON.stringify({ ...JSON.parse(saved), at: 1 }));
    });
    await page.reload();
    await page.waitForTimeout(400);
  };
  await reopen('{"oldest":"99.0.0"}');
  assert.ok(await page.isVisible('#update'));
  assert.match(await page.getAttribute('#update-go', 'href'), /play\.google\.com.*com\.heynitin\.memoryjar$/);
  await shot(page, '11-update');
  await page.tap('#update-later');
  await write(page, 'Still works');
  assert.equal((await notes(page)).length, 1);
  // Offline it remembers; a broken file or a lowered version lets people be
  await reopen(null);
  assert.ok(await page.isVisible('#update'), 'forgotten when offline');
  await page.evaluate(() => window.phone.backButton());
  assert.equal(await page.isVisible('#update'), false, 'back did not close it');
  await reopen('{"oldest":"99.0.0","message":"<b>Hi</b>"}');
  assert.equal(await page.textContent('#update-text'), '<b>Hi</b>');
  for (const fine of ['{"oldest":"1.0.0"}', '{"oldest":"soon"}', '{}']) {
    await reopen(fine);
    assert.equal(await page.isVisible('#update'), false, `asked to update by ${fine}`);
  }
  site.file = '{"oldest":"1.0.0"}';
  assert.deepEqual(page.errors, []);
}

// The same with every animation on, and someone who won't wait for them
{
  const slips = Array.from({ length: 45 }, (_, i) => ({ id: `n${i}`, day: '2027-01-01', text: `slip ${i}`, category: 'happy' }));
  const page = await open({ motion: true, slips });
  const tidy = async (count) => {
    await page.waitForTimeout(4200);
    assert.deepEqual(await page.evaluate(() => ({
      paper: document.querySelectorAll('.jar-flyer').length,
      lid: document.getElementById('jar-art').classList.contains('open'),
      busy: document.body.className,
      unseen: [...document.querySelectorAll('#jar-slips g')].filter((slip) => slip.style.visibility).length,
      count: document.getElementById('jar-count').textContent
    })), { paper: 0, lid: false, busy: '', unseen: 0, count: `${count} slips in the jar` });
  };
  const credit = () => page.evaluate(() => getComputedStyle(document.getElementById('opening-credit')).opacity);
  // Left alone, the opening finishes by itself
  await tidy(45);
  assert.equal(await credit(), '0');
  // A tap skips it
  await page.reload();
  await page.waitForTimeout(500);
  await page.touchscreen.tap(200, 300);
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => document.body.classList.contains('intro')), false, 'a tap did not skip the opening');
  await tidy(45);
  // Slip after slip, each cutting the last one's flight short
  for (const text of ['one', 'two', 'three']) {
    await page.evaluate(() => document.getElementById('jar-start').click());
    await page.fill('#jar-text', text);
    await page.evaluate(() => document.getElementById('jar-add').click());
    await page.waitForFunction((last) => JSON.parse(localStorage.getItem('saved.jarNotes')).at(-1).text === last, text);
    await page.waitForTimeout(250);
  }
  await tidy(48);
  // In and straight back out
  await page.tap('#jar-start');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.phone.backButton());
  await tidy(48);
  await page.tap('#jar-art');
  await tidy(48);
  assert.deepEqual(page.errors, []);
}

await import('./check-sync.js');
await stop();
console.log('App checks passed');
