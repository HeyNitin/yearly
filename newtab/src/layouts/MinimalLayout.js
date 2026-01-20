/**
 * MinimalLayout.js
 * Text-only layout that hides the grid and centers content
 */

export class MinimalLayout {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
  }

  mount(dateInfo) {
    this.container.innerHTML = '';
    document.body.classList.add('layout-minimal');
  }

  update(dateInfo) {
    // Header handles text updates independently
  }

  unmount() {
    document.body.classList.remove('layout-minimal');
  }
}
