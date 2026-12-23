/* Ramat Essence Luxe — theme bootstrap (runs before first paint).
   External same-origin file because the site CSP (script-src 'self' …)
   forbids inline scripts. Applies the saved choice, else system preference. */
try {
  var t = localStorage.getItem('rel-theme');
  if (t === 'dark' || ((!t || t === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  }
} catch (e) {}
