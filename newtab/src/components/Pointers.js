/**
 * Pointers.js
 * Two notes that follow the first-run tour, whether it was finished or
 * skipped: one on the jar, one on Settings. Each stays until it is closed or its
 * button is used, across new tabs.
 */

const KEY = 'yearly-demo-guide';
const STEPS = {
  jar: { target: '.rings-jar, #jar-btn', title: 'Add your memories here', text: 'Drop in one good thing that happened. It comes back at the end of December.', next: 'settings' },
  settings: { target: '#settings-btn', title: 'Make it yours', text: 'Change the layout and theme from Settings.', next: 'done' }
};
// The pointers wait while any of these is open
const BUSY = '.onboarding-modal, .new-year, .whats-new, #jar-screen:not([hidden]), #settings-modal:not(.hidden), #day-popup:not([hidden]), #notify-panel:not([hidden]), #share-panel';

const remembered = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const remember = (step) => {
  try {
    localStorage.setItem(KEY, step);
  } catch {
    // Storage blocked: the pointers show again next visit
  }
};

// fromStart begins them; without it they only carry on where they were left
export function startPointers({ fromStart = false } = {}) {
  const saved = remembered();
  let step = STEPS[saved] || saved === 'done' ? saved : fromStart ? 'jar' : 'done';
  if (step === 'done') return;
  remember(step);
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('../../styles/pointers.css', import.meta.url).href;
  document.head.append(style);
  let bubble = null;
  let timer = null;

  const hide = () => {
    bubble?.remove();
    bubble = null;
  };
  const advance = () => {
    step = STEPS[step].next;
    remember(step);
    hide();
    if (step === 'done') clearInterval(timer);
  };

  const place = (target) => {
    const at = target.getBoundingClientRect();
    const width = bubble.offsetWidth;
    const below = at.top < window.innerHeight / 2;
    const centre = at.left + at.width / 2;
    const left = Math.max(12, Math.min(centre - width / 2, window.innerWidth - width - 12));
    bubble.classList.toggle('above', !below);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${below ? at.bottom + 12 : at.top - bubble.offsetHeight - 12}px`;
    bubble.style.setProperty('--arrow', `${centre - left}px`);
  };

  const show = () => {
    if (step === 'done') return;
    const { target: selector, title, text } = STEPS[step];
    const target = document.querySelector(selector);
    if (!target || target.hidden || document.querySelector(BUSY)) return hide();
    if (!bubble) {
      bubble = document.createElement('div');
      bubble.className = 'guide-pointer';
      bubble.setAttribute('role', 'status');
      bubble.innerHTML = '<button type="button" aria-label="Dismiss">&times;</button><strong></strong><p></p>';
      bubble.querySelector('strong').textContent = title;
      bubble.querySelector('p').textContent = text;
      bubble.querySelector('button').addEventListener('click', advance);
      document.body.append(bubble);
    }
    place(target);
  };

  // Using the button counts as having seen its pointer
  document.addEventListener('click', (event) => {
    if (step !== 'done' && event.target.closest?.(STEPS[step].target)) advance();
  }, true);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && bubble) advance();
  });

  timer = setInterval(show, 300);
}
