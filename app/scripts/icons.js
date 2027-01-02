// Draws the launcher icons. Run by hand after changing the drawing:
// `node scripts/icons.js`, with CHROME_PATH if Google Chrome isn't installed.
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const res = fileURLToPath(new URL('../android/app/src/main/res/', import.meta.url));
const store = fileURLToPath(new URL('../store/', import.meta.url));
const BACK = '#1F4F63';
const jar = `<path d="M11 8v2.5C11 12 6 13 6 17v8.5C6 28 8 30 11 30h10c3 0 5-2 5-4.5V17c0-4-5-5-5-6.5V8z" fill="#d8f1f9" stroke="#8fd0e6" stroke-width="1.3" stroke-linejoin="round"/>
  <rect x="8.4" y="22.2" width="8" height="5" rx="1" fill="#ff6f91" transform="rotate(-14 12.4 24.7)"/>
  <rect x="15.6" y="22.9" width="8" height="5" rx="1" fill="#ffc93c" transform="rotate(10 19.6 25.4)"/>
  <rect x="9" y="17.6" width="8" height="5" rx="1" fill="#5cc98a" transform="rotate(9 13 20.1)"/>
  <rect x="16" y="17.4" width="7.6" height="5" rx="1" fill="#7b9dff" transform="rotate(-10 19.8 19.9)"/>
  <rect x="9.5" y="2.5" width="13" height="6" rx="2" fill="#f0b445" stroke="#a96f14" stroke-width="1"/>
  <path d="M12 4.6h8" stroke="#fff" stroke-opacity="0.75" stroke-width="1.2" stroke-linecap="round"/>`;
// scale: how much of the picture the jar takes up
const svg = (scale, round) => {
  const size = 32 / scale;
  const edge = (size - 32) / 2;
  const back = round === undefined ? '' : `<rect x="${-edge}" y="${-edge}" width="${size}" height="${size}" rx="${round * size}" fill="${BACK}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-edge} ${-edge} ${size} ${size}" width="100%" height="100%">${back}${jar}</svg>`;
};

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
const draw = async (picture, size, path) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${picture}`);
  await page.screenshot({ path, omitBackground: true });
};
for (const [name, density] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const folder = `${res}mipmap-${name}/`;
  await draw(svg(0.5), 108 * density, `${folder}ic_launcher_foreground.png`);
  await draw(svg(0.74, 0.2), 48 * density, `${folder}ic_launcher.png`);
  await draw(svg(0.66, 0.5), 48 * density, `${folder}ic_launcher_round.png`);
}
// Android's opening screen: the very jar the app draws, 150 high in a 288
// square, which PhoneJar.js then picks up and moves
const markup = readFileSync(new URL('../../newtab/index.html', import.meta.url), 'utf8').match(/<svg id="jar-art"[\s\S]*?<\/svg>/)[0]
  .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:87.75px;top:69px;width:112.5px;height:150px" ');
mkdirSync(`${res}drawable-xxhdpi`, { recursive: true });
const sharp = await browser.newPage({ deviceScaleFactor: 3, viewport: { width: 288, height: 288 } });
await sharp.setContent(`<style>*{margin:0}</style>${markup}`);
await sharp.screenshot({ path: `${res}drawable-xxhdpi/splash_jar.png`, omitBackground: true });
mkdirSync(store, { recursive: true });
await draw(svg(0.72, 0), 512, `${store}icon-512.png`);
await browser.close();
