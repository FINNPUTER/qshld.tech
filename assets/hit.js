/* Counts a page view for QSHIELD's own statistics. No cookies, no IDs, no IP addresses are stored.
   Sent: which page, the page language, the site the visit came from, the browser's time zone
   (it becomes a country) and whether this browser was already counted today. */
(() => {
  try {
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    const path = location.pathname.replace(/^\/(de|es)(?=\/|$)/, '').replace(/\.html$/, '').replace(/\/$/, '') || '/index';
    const p = { '/index': 'index', '/wallet': 'wallet', '/vault': 'vault', '/docs': 'docs' }[path];
    if (!p) return;
    const today = new Date().toISOString().slice(0, 10);
    let first = true;
    try { first = localStorage.getItem('qs-day') !== today; localStorage.setItem('qs-day', today); } catch {}
    let r = '';
    try { r = document.referrer ? new URL(document.referrer).hostname : ''; } catch {}
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
    const api = (window.QS_WALLET && window.QS_WALLET.api) || 'https://qshld-api-production.up.railway.app';
    fetch(api + '/api/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p, l: (document.documentElement.lang || 'en').slice(0, 2), r, tz, f: first }), keepalive: true, credentials: 'omit' }).catch(() => {});
  } catch {}
})();
