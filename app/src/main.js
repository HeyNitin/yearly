/**
 * main.js
 * Starts the phone app: the Memory Jar from Yearly and nothing else.
 */

import './chrome.js';
import { App } from '@capacitor/app';
import { storage } from '../../newtab/src/core/storage.js';
import { JarBook } from '../../newtab/src/jar/JarBook.js';
import { JarSync } from '../../newtab/src/jar/JarSync.js';
import { PhoneJar } from './PhoneJar.js';
import { Settings } from './Settings.js';
import { UpdateNotice } from './update.js';
import { askPermission, replan } from './notify.js';

const saved = (key) => new Promise((resolve) => storage.get([key], (values) => resolve(values[key])));

const start = async () => {
  const book = new JarBook();
  // Off until asked for: the phone needs permission first
  if (!await saved('jarReminders')) await book.save({ jarReminders: { on: false } });

  const remind = async () => {
    const yes = await askPermission().catch(() => false);
    if (yes) book.setReminders({ on: true });
    return yes;
  };
  const sync = new JarSync(book);
  // Opening the app brings in what was written in the browser
  sync.every = 60000;
  const jar = new PhoneJar(book, { remind });
  const settings = new Settings(book, sync, { remind });

  const note = document.querySelector('.jar-backup-note');
  const link = document.createElement('button');
  link.type = 'button';
  link.textContent = 'Back them up';
  link.addEventListener('click', () => settings.open());
  note.replaceChildren('Your slips are only on this phone. ', link);

  const update = new UpdateNotice(APP_VERSION);
  App.addListener('backButton', () => {
    if (!update.back() && !settings.back() && !jar.back()) App.minimizeApp();
  });

  await jar.begin();
  book.onChange(() => replan(book));
  replan(book);
  await sync.start();

  // Last, as nothing else should wait for the internet
  update.check();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') update.check();
  });
};

start().catch((error) => {
  console.error('Memory Jar could not start', error);
  document.body.append('Memory Jar could not start. Close it and open it again; your slips are safe.');
});
