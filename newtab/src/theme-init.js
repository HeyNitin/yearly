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
