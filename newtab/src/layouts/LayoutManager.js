/**
 * LayoutManager.js
 * switch between different layouts
 */

import { GridLayout } from './GridLayout.js';

export class LayoutManager {
  constructor(containerId) {
    this.containerId = containerId;
    this.file = null; // Current layout instance
    this.layouts = {
        'grid': GridLayout
    };
    // Default
    this.currentLayoutName = 'grid'; 
  }

  init(layoutName = 'grid', dateInfo) {
    this.setLayout(layoutName, dateInfo);
  }

  setLayout(name, dateInfo) {
    if (this.activeLayout) {
        this.activeLayout.unmount();
    }

    const LayoutClass = this.layouts[name] || this.layouts['grid'];
    this.activeLayout = new LayoutClass(this.containerId);
    this.activeLayout.mount(dateInfo);
    this.currentLayoutName = name;
  }

  update(dateInfo) {
    if (this.activeLayout) {
        this.activeLayout.update(dateInfo);
    }
  }
}
