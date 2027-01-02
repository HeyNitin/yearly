/**
 * The web demo's extras: the first-run tour, the pointers after it, and click
 * counts. The installed extension never loads this.
 */

import { OnboardingModal } from '../newtab/src/components/OnboardingModal.js';
import { startPointers } from '../newtab/src/components/Pointers.js';
import { track, trackPage, trackClicks } from './track.js';

export function startDemo(store, { onboardingCompleted, layout }, { preview }) {
  // Keeps the layout a first-time visitor sees. Unsaved, a finished tour would
  // turn the next visit into the old default, Clock.
  if (!onboardingCompleted) store.setLayout(layout);
  trackPage();
  trackClicks({
    '#install-link': 'demo-add-to-chrome',
    '.rings-jar, #jar-btn': 'demo-jar-open',
    '#jar-add': 'demo-slip-added',
    '#settings-btn': 'demo-settings-open',
    '#add-btn': 'demo-add-day',
    '#share-btn': 'demo-share',
    '.layout-card': (card) => `demo-layout-${card.dataset.layout}`,
    '.theme-card': (card) => `demo-theme-${card.dataset.theme}`,
    '.onboarding-skip': 'demo-tour-skipped',
    // The last step's button reads "Get Started"
    '.onboarding-btn.next': (button) => (button.textContent.trim() === 'Get Started' ? 'demo-tour-finished' : 'demo-tour-next')
  });

  // Previews such as ?on= show one screen, with nothing over it
  if (preview) return;
  const guide = () => startPointers({ fromStart: true });
  if (onboardingCompleted) guide();
  else new OnboardingModal(store, guide).show();
}
