// Sync theme application - runs before CSS to prevent FOUC
// This must be a regular script (not module) loaded in <head> before stylesheets
(function() {
  const theme = localStorage.getItem('theme') || 'monochrome';
  document.documentElement.setAttribute('data-theme', theme);
})();
