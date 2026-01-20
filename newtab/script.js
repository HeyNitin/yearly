

let animationFrameId; // To clean up loops
let currentPrecision = 'high'; // Default

// Check enabled status immediately
document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['theme', 'precision'], (result) => {
      // Apply theme immediately
      if (result.theme) {
        document.body.setAttribute('data-theme', result.theme);
      }
      init(result.theme || 'neon', result.precision || 'high');
  });
});

function init(savedTheme, savedPrecision) {
  const gridContainer = document.getElementById('grid-container');
  const currentDateEl = document.getElementById('current-date');
  const currentYearEl = document.getElementById('current-year');
  const progressTextEl = document.getElementById('progress-text');
  
  // Modal Elements
  const settingsBtn = document.getElementById('settings-btn');
  const settingsModal = document.getElementById('settings-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const themeCards = document.querySelectorAll('.theme-card');
  const precisionRadios = document.querySelectorAll('input[name="precision"]');

  // Set initial state
  currentPrecision = savedPrecision;
  updateActiveThemeCard(savedTheme);
  
  // Set initial radio
  precisionRadios.forEach(r => {
      if(r.value === currentPrecision) r.checked = true;
  });

  // Event Listeners
  settingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('hidden');
  });

  closeModalBtn.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });

  // Click outside to close
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      settingsModal.classList.add('hidden');
    }
  });

  // Theme selection
  themeCards.forEach(card => {
    card.addEventListener('click', () => {
      const theme = card.dataset.theme;
      document.body.setAttribute('data-theme', theme);
      chrome.storage.local.set({ theme });
      updateActiveThemeCard(theme);
    });
  });

  function updateActiveThemeCard(activeTheme) {
    themeCards.forEach(card => {
      if (card.dataset.theme === activeTheme) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });
  }

  // Precision selection
  precisionRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      currentPrecision = e.target.value;
      chrome.storage.local.set({ precision: currentPrecision });
      
      // Restart loop with new precision
      startLoop();
    });
  });

  const now = new Date();
  const year = now.getFullYear();
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const totalDays = isLeap ? 366 : 365;

  // Set Header
  const options = { month: 'long', day: 'numeric' };
  currentDateEl.textContent = now.toLocaleDateString('en-US', options);
  currentYearEl.textContent = year;

  // Generate Circles
  let circles = [];
  let fills = []; // Keep track of fill elements to update fast

  gridContainer.innerHTML = '';
  for (let i = 1; i <= totalDays; i++) {
    const circle = document.createElement('div');
    circle.classList.add('circle');
    circle.id = `day-${i}`;
    
    // Create the inner fill element
    const fill = document.createElement('div');
    fill.classList.add('fill-level');
    circle.appendChild(fill);
    fills.push(fill);

    // Stagger animation
    const delay = (i / totalDays) * 0.5; 
    circle.style.animationDelay = `${delay}s`;

    gridContainer.appendChild(circle);
    circles.push(circle);
  }

  function update() {
    const nowLocal = new Date();
    // Fix: Use noon-to-noon comparison to avoid DST off-by-one errors
    const currentNoon = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate(), 12, 0, 0);
    const startNoon = new Date(nowLocal.getFullYear(), 0, 1, 12, 0, 0);
    const oneDay = 1000 * 60 * 60 * 24;
    const diff = currentNoon - startNoon;
    const dayOfYear = Math.round(diff / oneDay) + 1;
    
    const nowStartOfDay = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate());
    const msPassedToday = nowLocal - nowStartOfDay;
    const dayProgressPercent = (msPassedToday / oneDay) * 100;

    const yearProgress = ((dayOfYear - 1) + (msPassedToday / oneDay)) / totalDays * 100;
    
    // Format based on precision
    const decimals = currentPrecision === 'high' ? 6 : 4;
    progressTextEl.textContent = `${yearProgress.toFixed(decimals)}% ${year} COMPLETED`;

    // Loop
    circles.forEach((circle, index) => {
      const dayNum = index + 1;
      const fill = fills[index];

      if (dayNum < dayOfYear) {
        // PAST
        if (!circle.classList.contains('filled')) {
             circle.classList.add('filled');
             circle.classList.remove('current');
             fill.style.height = '100%'; // Full
        }
      } else if (dayNum === dayOfYear) {
        // PRESENT
        if (!circle.classList.contains('current')) {
            circle.classList.add('current');
            circle.classList.remove('filled');
        }
        // Update height directly
        fill.style.height = `${dayProgressPercent}%`;
        
      } else {
        // FUTURE
        if (circle.classList.contains('filled') || circle.classList.contains('current')) {
             circle.classList.remove('filled', 'current');
             fill.style.height = '0%';
        }
      }
    });

    if (currentPrecision === 'high') {
       animationFrameId = requestAnimationFrame(update);
    }
  }


  function startLoop() {
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    
    if (currentPrecision === 'high') {
       update(); // Uses rAF recursively
    } else {
       update();
       // Use interval for low precision
       animationFrameId = setInterval(update, 1000); 
    }
  }

  startLoop();
}
