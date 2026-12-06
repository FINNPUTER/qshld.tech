/* Show / hide button on every password field. */
(function () {
  var EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.5 6.6C3.700 8.500 2 12 2 12s3.600 7 10 7c1.700 0 3.200-.5 4.500-1.200"/><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200"/></svg>';
  var all = document.querySelectorAll('input[type="password"]');
  for (var i = 0; i < all.length; i++) (function (input) {
    var wrap = document.createElement('span'); wrap.className = 'pwwrap';
    input.parentNode.insertBefore(wrap, input); wrap.appendChild(input);
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pweye'; b.innerHTML = EYE;
    b.setAttribute('aria-label', 'Show password'); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function (e) {
      e.preventDefault();
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      b.innerHTML = show ? OFF : EYE;
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.setAttribute('aria-pressed', String(show));
      input.focus();
    });
    wrap.appendChild(b);
    // never leave a password readable after the form was sent
    if (input.form) input.form.addEventListener('submit', function () { if (input.type === 'text') { input.type = 'password'; b.innerHTML = EYE; b.setAttribute('aria-pressed', 'false'); } });
  })(all[i]);
})();
