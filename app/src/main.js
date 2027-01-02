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
import { askPermission, replan } from './notify.js';

const MAX_LENGTH = 2027;

const saved = (key) => new Promise((resolve) => storage.get([key], (values) => resolve(values[key])));

const start = async () => {
  const book = new JarBook();
  book.maxLength = MAX_LENGTH;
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

  App.addListener('backButton', () => {
    if (!settings.back() && !jar.back()) App.minimizeApp();
  });

  await jar.start();
  book.onChange(() => replan(book));
  replan(book);
  await sync.start();
};

start().catch((error) => {
  console.error('Memory Jar could not start', error);
  document.body.append('Memory Jar could not start. Close it and open it again; your slips are safe.');
});
