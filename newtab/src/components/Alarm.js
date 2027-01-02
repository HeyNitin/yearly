/**
 * Alarm.js
 * Rings when the focus timer ends: a chime and a card with Stop. It works only
 * while a Yearly tab is open, as the extension has no background page.
 */

import { storage } from '../core/storage.js';

const CLAIM = 'yearly-rang';
const AGAIN = 3000;
const TIMES = 20; // about a minute

let context = null;
let waiting = null;
let repeating = null;
let title = '';

// Browsers only allow sound after a click, so this is called from one
export const primeAlarm = () => {
  try {
    context ||= new AudioContext();
    context.resume();
  } catch {
    context = null;
  }
};

const chime = () => {
  if (!context) return;
  [0, 0.25, 0.5].forEach((delay, i) => {
    const tone = context.createOscillator();
    const volume = context.createGain();
    const at = context.currentTime + delay;
    tone.frequency.value = [880, 1175, 1568][i];
    volume.gain.setValueAtTime(0.25, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
    tone.connect(volume).connect(context.destination);
    tone.start(at);
    tone.stop(at + 0.22);
  });
};

export const quietAlarm = () => {
  clearInterval(repeating);
  repeating = null;
  const card = document.querySelector('#alarm-card');
  if (!card) return;
  card.remove();
  document.title = title;
};

const ring = (minutes) => {
  quietAlarm();
  const card = document.createElement('div');
  card.id = 'alarm-card';
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-label', 'Focus finished');
  const text = document.createElement('span');
  text.textContent = `⏰ ${minutes} ${Number(minutes) === 1 ? 'minute' : 'minutes'} of focus done`;
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.textContent = 'Stop';
  stop.addEventListener('click', () => {
    quietAlarm();
    storage.set({ focusTimer: null }, () => window.dispatchEvent(new Event('rings-changed')));
  });
  card.append(text, stop);
  document.body.append(card);
  title = document.title;
  document.title = '⏰ Focus done';
  if (!context) primeAlarm();
  chime();
  let count = 1;
  repeating = setInterval(() => {
    chime();
    if (++count >= TIMES) clearInterval(repeating);
  }, AGAIN);
};

// One tab rings: the one that started the timer, or whichever is left
const fire = (end, here) => {
  waiting = setTimeout(() => storage.get(['focusTimer'], ({ focusTimer }) => {
    if (focusTimer?.end !== end) return;
    try {
      if (!here && localStorage.getItem(CLAIM) === String(end)) return;
      localStorage.setItem(CLAIM, String(end));
    } catch {
      // Storage blocked: every open tab rings
    }
    ring(focusTimer.minutes);
  }), here ? 0 : 1500);
};

// Called when a timer starts or stops, and when a tab opens
export function armAlarm({ here = false } = {}) {
  clearTimeout(waiting);
  storage.get(['focusTimer'], ({ focusTimer }) => {
    const left = focusTimer?.end - Date.now();
    if (!(left > 0)) return;
    clearTimeout(waiting);
    waiting = setTimeout(() => fire(focusTimer.end, here), left);
  });
}
