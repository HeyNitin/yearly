// Web demo only: ?on=2027-03-23 shows the app as it will look on that day
(function() {
  const on = new URLSearchParams(location.search).get('on');
  if (!on || (window.chrome && window.chrome.storage)) return;

  const RealDate = Date;
  const offset = new RealDate(on + 'T12:00:00') - RealDate.now();
  if (Number.isNaN(offset)) return;

  window.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [RealDate.now() + offset]));
    }
    static now() {
      return RealDate.now() + offset;
    }
  };
})();

// Sync theme application - runs before CSS to prevent FOUC
// This must be a regular script (not module) loaded in <head> before stylesheets
(function() {
  const theme = localStorage.getItem('theme') || 'monochrome';
  const mode = localStorage.getItem('monochromeMode') || 'auto';

  // Check if it's dark time (6 PM to 6 AM)
  const hour = new Date().getHours();
  const isDarkTime = hour >= 18 || hour < 6;

  // Determine effective theme for monochrome
  let effectiveTheme = theme;
  if (theme === 'monochrome') {
    if (mode === 'dark') {
      effectiveTheme = 'monochrome-dark';
    } else if (mode === 'auto' && isDarkTime) {
      effectiveTheme = 'monochrome-dark';
    }
    // mode === 'light' stays as 'monochrome'
  }

  document.documentElement.setAttribute('data-theme', effectiveTheme);
})();
