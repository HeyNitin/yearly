/**
 * Loop.js
 * Handles the main application loop
 */

import { getDateInfo } from '../utils/dateUtils.js';

export class Loop {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.animationFrameId = null;
    this.precision = 'high';
  }

  start(precision) {
    this.precision = precision;
    this.stop();

    if (this.precision === 'high') {
       this.tick(); // recursive rAF
    } else {
       this.onUpdate(getDateInfo()); // Immediate update
       // Use interval for low precision (every second)
       this.animationFrameId = setInterval(() => {
         this.onUpdate(getDateInfo());
       }, 1000); 
    }
  }

  tick() {
    this.onUpdate(getDateInfo());
    this.animationFrameId = requestAnimationFrame(() => this.tick());
  }

  stop() {
    if (this.animationFrameId) {
        if (this.precision === 'high') {
            cancelAnimationFrame(this.animationFrameId);
        } else {
            clearInterval(this.animationFrameId);
        }
        this.animationFrameId = null;
    }
  }

  setPrecision(precision) {
      if (this.precision !== precision) {
          this.start(precision);
      }
  }
}
