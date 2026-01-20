/**
 * GridLayout.js
 * Implements the standard grid of circles layout
 */

export class GridLayout {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.circles = [];
    this.fills = [];
  }

  mount(dateInfo) {
    this.container.innerHTML = '';
    this.circles = [];
    this.fills = [];

    const { totalDays } = dateInfo;

    for (let i = 1; i <= totalDays; i++) {
        const circle = document.createElement('div');
        circle.classList.add('circle');
        circle.id = `day-${i}`;
        
        const fill = document.createElement('div');
        fill.classList.add('fill-level');
        circle.appendChild(fill);
        this.fills.push(fill);
    
        // Stagger animation
        const delay = (i / totalDays) * 0.5; 
        circle.style.animationDelay = `${delay}s`;
    
        this.container.appendChild(circle);
        this.circles.push(circle);
    }
    
    // Initial update to set correct state without animation if needed, 
    // or just let the first update loop handle it.
  }

  update(dateInfo) {
    const { dayOfYear, dayProgressPercent } = dateInfo;

    // Loop
    this.circles.forEach((circle, index) => {
        const dayNum = index + 1;
        const fill = this.fills[index];

        if (dayNum < dayOfYear) {
            // PAST
            if (!circle.classList.contains('filled')) {
                circle.classList.add('filled');
                circle.classList.remove('current');
                fill.style.height = '100%'; 
            }
        } else if (dayNum === dayOfYear) {
            // PRESENT
            if (!circle.classList.contains('current')) {
                circle.classList.add('current');
                circle.classList.remove('filled');
            }
            fill.style.height = `${dayProgressPercent}%`;
            
        } else {
            // FUTURE
            if (circle.classList.contains('filled') || circle.classList.contains('current')) {
                circle.classList.remove('filled', 'current');
                fill.style.height = '0%';
            }
        }
    });
  }

  unmount() {
    this.container.innerHTML = '';
    this.circles = [];
    this.fills = [];
  }
}
