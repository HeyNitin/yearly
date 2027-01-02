/**
 * notify.js
 * Hands the next reminders to the phone. Redone after every change, so a slip
 * written today cancels today's reminder.
 */

import { LocalNotifications } from '@capacitor/local-notifications';
import { nextReminders } from './schedule.js';

const CHANNEL = 'reminders';
const PERIOD = { daily: 'today', days: 'today', weekly: 'this week', monthly: 'this month' };

export const askPermission = async () =>
  (await LocalNotifications.requestPermissions()).display === 'granted';

export const allowed = async () =>
  (await LocalNotifications.checkPermissions()).display === 'granted';

const plan = async (book) => {
  const { notifications: waiting } = await LocalNotifications.getPending();
  if (waiting.length) await LocalNotifications.cancel({ notifications: waiting.map(({ id }) => ({ id })) });
  const times = nextReminders(new Date(), book.reminders, book.notes);
  if (!times.length || !await allowed()) return;
  await LocalNotifications.createChannel({ id: CHANNEL, name: 'Reminders to write', importance: 3 });
  await LocalNotifications.schedule({
    notifications: times.map((at, index) => ({
      id: index + 1,
      title: 'Memory Jar',
      body: `What’s one good thing that happened ${PERIOD[book.reminders.every]}?`,
      channelId: CHANNEL,
      // A few minutes late is fine, and needs no extra permission
      isExactNotification: false,
      schedule: { at, allowWhileIdle: true }
    }))
  });
};

// One at a time, and only the newest state matters
let running = null;
let again = false;
export const replan = async (book) => {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await plan(book).catch((error) => console.warn('Memory Jar: reminders failed', error));
    } while (again);
    running = null;
  })();
  return running;
};
