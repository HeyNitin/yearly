// Makes the Google Play pictures in store/ from the real app. Run by hand after
// the screens change: `node scripts/store.js`.
import './build.js';
import { fileURLToPath } from 'node:url';
import { browser, open, stop } from './standins.js';

const store = fileURLToPath(new URL('../store/', import.meta.url));
const kinds = ['happy', 'exciting', 'grateful', 'proud'];
const slips = Array.from({ length: 23 }, (_, i) => ({ id: `n${i}`, day: '2027-01-01', text: 'x', category: kinds[(i * 7 + (i >> 2)) % 4] }));
const SIZE = { width: 412, height: 716, deviceScaleFactor: 2.2 };
const canvas = await browser.newPage();

// A caption above the screen, on a plain colour
const page = async (name, caption, back, ink, picture) => {
  await canvas.setViewportSize({ width: 1080, height: 1920 });
  await canvas.setContent(`<style>
    * { margin: 0; box-sizing: border-box; }
    body { height: 1920px; background: ${back}; color: ${ink}; font-family: Inter, Roboto, system-ui, sans-serif; text-align: center; }
    h1 { display: grid; place-items: center; height: 300px; padding: 30px 80px 0; font-size: 66px; line-height: 1.15; letter-spacing: -1px; text-wrap: balance; }
    img { display: block; width: 906px; margin: 22px auto 0; border-radius: 48px; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.28); }
  </style><h1>${caption}</h1><img src="data:image/png;base64,${picture.toString('base64')}">`);
  await canvas.waitForFunction(() => document.querySelector('img').complete);
  await canvas.screenshot({ path: `${store}${name}.png` });
};

let app = await open({ ...SIZE, slips });
await app.evaluate(() => { document.querySelector('.jar-backup-note').style.visibility = 'hidden'; });
await app.waitForTimeout(700);
await page('1-jar', 'One good thing at a time', '#1F4F63', '#fff', await app.screenshot());

await app.tap('#jar-start');
await app.fill('#jar-text', 'Papa called just to say the mangoes on our tree are ready.');
await app.tap('.jar-chip[data-id="grateful"]');
await app.evaluate(() => document.activeElement.blur());
await page('2-write', 'Write it on a slip', '#5cc98a', '#10301f', await app.screenshot());
await app.context().close();

// Caught in the air
app = await open({ ...SIZE, slips, motion: true });
await app.evaluate(() => { document.querySelector('.jar-backup-note').style.visibility = 'hidden'; });
await app.waitForTimeout(4200);
await app.tap('#jar-start');
await app.waitForTimeout(1000);
await app.fill('#jar-text', 'x');
await app.tap('.jar-chip[data-id="exciting"]');
await app.tap('#jar-add');
await app.waitForFunction(() => {
  const paper = document.querySelector('.jar-flyer')?.getBoundingClientRect();
  const jar = document.getElementById('jar-art').getBoundingClientRect();
  const dropping = document.querySelector('.jar-flyer')?.getAnimations().some((one) => one.effect.getTiming().duration === 640 && one.currentTime > 300);
  if (!paper || !jar || !dropping) return false;
  document.getAnimations().forEach((one) => { if (one.playState === 'running') one.pause(); });
  return true;
}, null, { polling: 'raf' });
await page('3-seal', 'Seal it until December', '#ff6f91', '#3a0714', await app.screenshot());
await app.context().close();

app = await open({ ...SIZE, slips });
await app.tap('#settings-open');
await app.tap('#drive-connect');
await app.waitForFunction(() => document.getElementById('drive-status').textContent.startsWith('Backed up'));
await app.evaluate(() => document.activeElement.blur());
await page('4-backup', 'Backed up to your own Google Drive', '#ffc93c', '#3a2a00', await app.screenshot());
await app.tap('#remind-on');
await app.tap('#remind-every input[value="days"]');
await app.evaluate(() => {
  document.activeElement.blur();
  document.getElementById('settings').scrollTo(0, document.getElementById('remind-on').closest('.group').offsetTop - 64);
});
await app.waitForTimeout(300);
await page('5-reminders', 'A gentle nudge, only if you want it', '#7b9dff', '#0c1a45', await app.screenshot());

// The banner
const jar = await app.evaluate(() => document.getElementById('jar-art').outerHTML);
await canvas.setViewportSize({ width: 1024, height: 500 });
await canvas.setContent(`<style>
  * { margin: 0; }
  body { position: relative; width: 1024px; height: 500px; overflow: hidden; background: radial-gradient(circle at 76% 55%, #3b7f99, #1F4F63 60%); color: #fff; font-family: Inter, Roboto, system-ui, sans-serif; }
  svg { position: absolute; right: 90px; top: 24px; height: 452px; width: 339px; overflow: visible; }
  div { position: absolute; left: 72px; top: 150px; width: 500px; }
  h1 { font-size: 84px; line-height: 1; letter-spacing: -2px; }
  p { margin-top: 22px; font-size: 33px; line-height: 1.3; color: #d8f1f9; }
  .glass { position: absolute; right: 100px; top: 120px; }
</style>${jar}<div><h1>Memory Jar</h1><p>Good things go in.<br>They come back in December.</p></div>`);
await canvas.screenshot({ path: `${store}feature.png` });
await stop();
