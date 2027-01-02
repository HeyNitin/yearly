/**
 * OnboardingModal.js
 * 7-step onboarding wizard for first-time users
 */

import { JAR_ICON } from './jarIcon.js';

export class OnboardingModal {
  constructor(store, onComplete) {
    this.store = store;
    this.onComplete = onComplete;
    this.currentStep = 0;
    this.totalSteps = 7;
    this.modal = null;
    this.isTransitioning = false;
  }

  show() {
    this.modal = this.createModal();
    document.body.appendChild(this.modal);

    // Trigger animation
    requestAnimationFrame(() => {
      this.modal.classList.remove('hidden');
    });
  }

  createModal() {
    const modal = document.createElement('div');
    modal.className = 'onboarding-modal hidden';
    modal.innerHTML = `
      <div class="onboarding-content">
        <button class="onboarding-skip">Skip</button>
        <div class="onboarding-step">
          ${this.getStepContent(0)}
        </div>
        <div class="onboarding-footer">
          <div class="progress-dots">
            ${this.createProgressDots()}
          </div>
          <div class="onboarding-nav">
            <button class="onboarding-btn back" disabled>Back</button>
            <button class="onboarding-btn next">Next</button>
          </div>
        </div>
      </div>
    `;

    this.bindEvents(modal);
    return modal;
  }

  createProgressDots() {
    return Array.from({ length: this.totalSteps }, (_, i) =>
      `<button class="progress-dot${i === 0 ? ' active' : ''}" data-step="${i}"></button>`
    ).join('');
  }

  getStepContent(step) {
    switch (step) {
      case 0: return this.getWelcomeStep();
      case 1: return this.getJarStep();
      case 2: return this.getVisualizationStep();
      case 3: return this.getFocusStep();
      case 4: return this.getLayoutsStep();
      case 5: return this.getDatesStep();
      case 6: return this.getCustomizeStep();
      default: return '';
    }
  }

  getWelcomeStep() {
    return `
      <h2>Welcome to Yearly</h2>
      <p>Visualize your year at a glance. Watch each day fill up as time passes, giving you a beautiful and mindful perspective on the passage of time.</p>
      <div class="welcome-visual">
        <div class="animated-progress-circle">
          <div class="fill"></div>
        </div>
      </div>
    `;
  }

  getJarStep() {
    return `
      <h2>Meet the Memory Jar</h2>
      <p>When something good happens, write it on a slip and drop it in. Slips stay sealed and come back to you at the end of December.</p>
      <div class="jar-intro">${JAR_ICON}</div>
      <p>Click the jar on your new tab to add one. Give it a colour for the kind of moment, or make your own category.</p>
    `;
  }

  getVisualizationStep() {
    return `
      <h2>Reading the Rings</h2>
      <p>One circle for your year and your day:</p>
      <div class="customize-features">
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Outer ring: the year</strong>
            <span>It fills month by month. Dots are your days and festivals</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Inner ring: today</strong>
            <span>Click the line under the time for the month, week or day</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Your day beside it</strong>
            <span>Today’s tasks on the left, what’s coming up on the right</span>
          </div>
        </div>
      </div>
    `;
  }

  getFocusStep() {
    return `
      <h2>Focus and Habits</h2>
      <p>In the Today panel, next to the rings:</p>
      <div class="customize-features">
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg>
          </div>
          <div class="feature-text">
            <strong>The one thing</strong>
            <span>Write the one thing you want done today</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61 1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.96 8.96 0 0 0 12 4a9 9 0 1 0 9 9c0-2.12-.74-4.07-1.97-5.61z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Focus timer</strong>
            <span>15, 25, 50 or your own minutes. It rings while Yearly is open</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Habit dots</strong>
            <span>Up to three habits. Tap today’s circle when you’ve done one</span>
          </div>
        </div>
      </div>
    `;
  }

  getLayoutsStep() {
    return `
      <h2>Choose Your View</h2>
      <p>Pick a layout that suits your style:</p>
      <div class="layouts-preview">
        <div class="layout-preview-item">
          <img src="../images/layout-rings.jpg" alt="Rings layout">
          <span>Rings</span>
        </div>
        <div class="layout-preview-item">
          <img src="../images/layout-grid.jpg" alt="Grid layout">
          <span>Grid</span>
        </div>
        <div class="layout-preview-item">
          <img src="../images/layout-clock.jpg" alt="Clock layout">
          <span>Clock</span>
        </div>
        <div class="layout-preview-item">
          <img src="../images/layout-minimal.jpg" alt="Minimal layout">
          <span>Minimal</span>
        </div>
        <div class="layout-preview-item">
          <img src="../images/layout-circular-calendar.jpg" alt="Circular Calendar layout">
          <span>Circular Calendar</span>
        </div>
      </div>
    `;
  }

  getDatesStep() {
    return `
      <h2>Plan Your Days</h2>
      <p>Click any day, or the + button:</p>
      <div class="customize-features">
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Tasks and special days</strong>
            <span>Just once or repeating. Festivals are in Settings, under Dates</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Reminders</strong>
            <span>Give a task a time and the bell shows it then, or on your next new tab</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4a7.5 7.5 0 0 0-6.64 4.04A5.99 5.99 0 0 0 6 20h13a5 5 0 0 0 .35-9.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Backup and restore</strong>
            <span>Turn on Google Drive in Settings and your setup follows you</span>
          </div>
        </div>
      </div>
    `;
  }

  getCustomizeStep() {
    return `
      <h2>Make It Yours</h2>
      <p>Personalize your experience with these options:</p>
      <div class="customize-features">
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Themes</strong>
            <span>Neon, Sunset, Nature, or Monochrome</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Precision</strong>
            <span>Normal or hyper-accurate time tracking</span>
          </div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">
            <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>
          </div>
          <div class="feature-text">
            <strong>Units</strong>
            <span>Days, weeks, or months view</span>
          </div>
        </div>
      </div>
      <div class="settings-pointer">
        <svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.3-.06.63-.06.94s.02.64.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.04.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.57 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.08-.47-.12-.61l-2.03-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>
        Click the gear icon anytime to customize
      </div>
    `;
  }

  bindEvents(modal) {
    // Skip button
    modal.querySelector('.onboarding-skip').addEventListener('click', () => {
      this.complete();
    });

    // Back button
    modal.querySelector('.onboarding-btn.back').addEventListener('click', () => {
      if (this.currentStep > 0) {
        this.goToStep(this.currentStep - 1);
      }
    });

    // Next button
    modal.querySelector('.onboarding-btn.next').addEventListener('click', () => {
      this.handleNext();
    });

    // Progress dots
    modal.querySelectorAll('.progress-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        const step = parseInt(dot.dataset.step, 10);
        this.goToStep(step);
      });
    });

    // Close on click outside
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.complete();
      }
    });
  }

  handleNext() {
    if (this.currentStep < this.totalSteps - 1) {
      this.goToStep(this.currentStep + 1);
    } else {
      this.complete();
    }
  }

  goToStep(step) {
    if (step === this.currentStep || this.isTransitioning) return;
    if (step < 0 || step >= this.totalSteps) return;

    this.isTransitioning = true;
    const stepContainer = this.modal.querySelector('.onboarding-step');
    const direction = step > this.currentStep ? 'left' : 'right';

    // Fade out current step
    stepContainer.classList.add('fade-out');
    if (direction === 'right') {
      stepContainer.style.transform = 'translateX(20px)';
    }

    setTimeout(() => {
      // Update content
      stepContainer.innerHTML = this.getStepContent(step);
      this.currentStep = step;
      this.updateProgress();
      this.updateNavigation();

      // Prepare for fade in
      stepContainer.classList.remove('fade-out');
      stepContainer.classList.add('fade-in');

      requestAnimationFrame(() => {
        stepContainer.classList.remove('fade-in');
        stepContainer.style.transform = '';
        this.isTransitioning = false;
      });
    }, 200);
  }

  updateProgress() {
    const dots = this.modal.querySelectorAll('.progress-dot');
    dots.forEach((dot, index) => {
      dot.classList.remove('active', 'completed');
      if (index === this.currentStep) {
        dot.classList.add('active');
      } else if (index < this.currentStep) {
        dot.classList.add('completed');
      }
    });
  }

  updateNavigation() {
    const backBtn = this.modal.querySelector('.onboarding-btn.back');
    const nextBtn = this.modal.querySelector('.onboarding-btn.next');

    // Disable back on first step
    backBtn.disabled = this.currentStep === 0;

    // Change button text on last step
    if (this.currentStep === this.totalSteps - 1) {
      nextBtn.textContent = 'Get Started';
    } else {
      nextBtn.textContent = 'Next';
    }
  }

  complete() {
    // Mark onboarding as completed
    this.store.setOnboardingCompleted();

    // Fade out and remove modal
    this.modal.classList.add('hidden');

    setTimeout(() => {
      this.modal.remove();
      if (this.onComplete) {
        this.onComplete();
      }
    }, 300);
  }
}
