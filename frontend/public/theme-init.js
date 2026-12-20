// Pre-paint theme bootstrap — external script (CSP-safe, no inline JS).
// Restores the persisted palette + light/dark theme before first paint so
// there is no theme flash. Keys are written by the landing theme toggle.
(function () {
  try {
    var palette = localStorage.getItem('devcompass_palette');
    if (palette === 'forest-gold') {
      document.documentElement.setAttribute('data-palette', 'forest-gold');
    }
    var theme = localStorage.getItem('devcompass_theme');
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.setAttribute('data-theme', theme);
    }
  } catch {
    /* storage unavailable — keep default obsidian theme */
  }
})();
