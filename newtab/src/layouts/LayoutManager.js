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
    this.currentUnit = null;
  }

  init(layoutName = 'grid', dateInfo, unit) {
    this.setLayout(layoutName, dateInfo, unit);
  }

  setLayout(name, dateInfo, unit) {
    if (this.activeLayout) {
        this.activeLayout.unmount();
    }

    const LayoutClass = this.layouts[name] || this.layouts['grid'];
    this.activeLayout = new LayoutClass(this.containerId);
    this.currentUnit = unit;
    this.activeLayout.mount(dateInfo || getDateInfo(), unit);
    this.currentLayoutName = name;
  }

  setUnit(unit) {
    this.currentUnit = unit;
    if (this.activeLayout) {
      this.activeLayout.mount(getDateInfo(), unit);
    }
  }

  update(dateInfo) {
    if (this.activeLayout) {
        this.activeLayout.update(dateInfo);
    }
  }
}
