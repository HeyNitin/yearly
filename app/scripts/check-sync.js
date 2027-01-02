// One jar in two places: the phone app and the real extension, in either order
// of installing. Run as part of check.js.
import assert from 'node:assert/strict';
import { drive, open, openExtension } from './standins.js';

const slips = (page) => page.evaluate(() => {
  const inApp = localStorage.getItem('saved.jarNotes');
  const notes = inApp ? JSON.parse(inApp) : JSON.parse(localStorage.getItem('stub') || '{}').jarNotes;
  return (notes || []).map(({ text }) => text).sort();
});
const has = async (page, expected, where) => {
  const wanted = JSON.stringify([...expected].sort());
  for (let tries = 0; tries < 60 && JSON.stringify(await slips(page)) !== wanted; tries += 1) await page.waitForTimeout(50);
  assert.deepEqual(await slips(page), [...expected].sort(), `wrong slips in the ${where}`);
};

const phoneWrites = async (page, text) => {
  if (await page.isVisible('#jar-again')) await page.tap('#jar-again');
  await page.fill('#jar-text', text);
  await page.tap('#jar-add');
  await page.waitForSelector('#jar-status:not([hidden])');
};
const phoneConnects = async (page) => {
  await page.tap('#settings-open');
  await page.tap('#drive-connect');
  await page.waitForFunction(() => document.getElementById('drive-status').textContent.startsWith('Backed up'));
  await page.tap('#settings-close');
};
const laptopWrites = async (page, text) => {
  if (await page.isVisible('#jar-again')) await page.click('#jar-again');
  else await page.evaluate(() => document.getElementById('jar-btn').click());
  await page.waitForSelector('#jar-text');
  await page.waitForTimeout(100);
  await page.fill('#jar-text', text);
  await page.click('#jar-add');
  await page.waitForSelector('#jar-status:not([hidden])');
};
const laptopConnects = async (page) => {
  await page.evaluate(() => document.getElementById('drive-connect').click());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('stub')).jarSync?.mark);
};
// Opened again later, when its last look at Drive is old
const reopen = async (page) => {
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const inApp = localStorage.getItem('saved.jarSync');
    const saved = JSON.parse(inApp || localStorage.getItem('stub'));
    (inApp ? saved : saved.jarSync).at = 1;
    localStorage.setItem(inApp ? 'saved.jarSync' : 'stub', JSON.stringify(saved));
  });
  await page.reload();
};

for (const first of ['extension', 'app']) {
  drive.clear();
  const phone = await open();
  const laptop = await openExtension();
  const all = ['laptop 1', 'laptop 2', 'phone 1'];
  // Slips written before backup was turned on are kept on both sides
  await laptopWrites(laptop, 'laptop 1');
  await laptopWrites(laptop, 'laptop 2');
  await phoneWrites(phone, 'phone 1');
  if (first === 'extension') {
    await laptopConnects(laptop);
    await phoneConnects(phone);
    await has(phone, all, 'app, installed second');
    await reopen(laptop);
  } else {
    await phoneConnects(phone);
    await laptopConnects(laptop);
    await has(laptop, all, 'extension, installed second');
    await reopen(phone);
  }
  await has(phone, all, 'app');
  await has(laptop, all, 'extension');

  // Both write before either looks again: nothing is lost or doubled
  await phoneWrites(phone, 'phone 2');
  await laptopWrites(laptop, 'laptop 3');
  all.push('phone 2', 'laptop 3');
  await reopen(phone);
  await has(phone, all, 'app');
  await reopen(laptop);
  await has(laptop, all, 'extension');

  // Longer than the extension lets you write, and still whole there. Undoing it
  // on the phone removes it from the laptop, and it stays gone.
  const long = 'z'.repeat(2027);
  await phoneWrites(phone, long);
  await reopen(laptop);
  await has(laptop, [...all, long], 'extension');
  await phone.tap('#jar-undo');
  await reopen(laptop);
  await has(laptop, all, 'extension after undo');
  await reopen(phone);
  await has(phone, all, 'app after undo');
  assert.deepEqual([...phone.errors, ...laptop.errors], [], `${first} first`);
  // Left open, they would go on writing to the next round's Drive
  await phone.context().close();
  await laptop.context().close();
}
