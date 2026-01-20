/**
 * LayoutManager.js
 * switch between different layouts
 */

import { GridLayout } from './GridLayout.js';
import { MinimalLayout } from './MinimalLayout.js';
import { ClockLayout } from './ClockLayout.js';
import { CircularCalendarLayout } from './CircularCalendarLayout.js';
import { getDateInfo } from '../utils/dateUtils.js';

export class LayoutManager {
  constructor(containerId) {
    this.containerId = containerId;
    this.file = null; // Current layout instance
    this.layouts = {
        'grid': GridLayout,
        'minimal': MinimalLayout,
        'clock': ClockLayout,
        'circular-calendar': CircularCalendarLayout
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
    this.activeLayout.mount(dateInfo || getDateInfo());
    this.currentLayoutName = name;
  }

  update(dateInfo) {
    if (this.activeLayout) {
        this.activeLayout.update(dateInfo);
    }
  }
}
