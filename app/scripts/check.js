// Builds the app's screens and runs them in a browser at phone size, with
// stand-ins for the phone and for Google Drive. Run with `npm run check`.
// SHOTS=folder also saves pictures of each screen.
import './build.js';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { drive, open, stop } from './standins.js';
import { nextReminders } from '../src/schedule.js';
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

// 2. The app itself
// A slip and a category written in the browser extension
const laptop = new JarBook();
laptop.notes = [{ id: 'from-laptop', day: '2027-01-01', text: 'Saw the sunrise', category: 'c-1' }];
laptop.saved = [{ id: 'c-1', name: 'Travel', color: '#2ec5c5', updated: 1 }];
drive.set('memory-jar.json', laptop.export());

const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
const notes = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('saved.jarNotes') || '[]'));
const write = async (page, text, category) => {
  if (await page.isVisible('#jar-again')) await page.tap('#jar-again');
  await page.fill('#jar-text', text);
  if (category) await page.tap(`.jar-chip[data-id="${category}"]`);
  await page.tap('#jar-add');
  await page.waitForSelector('#jar-status:not([hidden])');
};

{
  const page = await open();
  await page.waitForTimeout(200);
  await shot(page, '1-start');
  // Everything fits without scrolling, and nothing is wider than the phone
  const fits = await page.evaluate(() => {
    const screen = document.getElementById('jar-screen');
    return [screen.scrollHeight - screen.clientHeight, screen.scrollWidth - screen.clientWidth];
  });
  assert.ok(fits[0] <= 1 && fits[1] <= 0, `start screen overflows by ${fits}`);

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

  // Undo brings the words back
  await page.tap('#jar-undo');
  await page.waitForFunction(() => document.getElementById('jar-text').value.length === 2027);
  assert.equal((await notes(page)).length, 0);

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
  await page.fill('#jar-text', 'Keep me');
  await page.tap('#jar-add');
  await page.waitForFunction(() => document.getElementById('jar-message').textContent.includes('could not be saved'));
  assert.equal(await page.inputValue('#jar-text'), 'Keep me');
  await page.evaluate(() => { window.phone.full = false; });

  // Stopping leaves the saved backup alone, and delete all asks first
  await page.tap('#settings-open');
  await page.tap('#drive-stop');
  assert.equal(await page.isVisible('#drive-connect'), true);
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

await import('./check-sync.js');
await stop();
console.log('App checks passed');
