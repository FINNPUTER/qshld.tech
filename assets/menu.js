/* mobile menu: shows the nav links in a sheet on phones and tablets */
(() => {
  const nav = document.querySelector('.nav'), links = nav && nav.querySelector('.nav-links');
  if (!links) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'nav-burger';
  btn.setAttribute('aria-label', 'Menu'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<i></i><i></i>';
  nav.insertBefore(btn, nav.querySelector('.btn') || null);
  const sheet = document.createElement('div');
  sheet.className = 'nav-sheet'; sheet.hidden = true;
  sheet.appendChild(links.cloneNode(true));
  sheet.querySelector('ul').className = '';
  document.body.appendChild(sheet);
  const set = open => { sheet.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  btn.addEventListener('click', e => { e.stopPropagation(); set(sheet.hidden); });
  sheet.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', e => { if (!sheet.hidden && !sheet.contains(e.target)) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  addEventListener('scroll', () => { if (!sheet.hidden && scrollY > 40) set(false); }, { passive: true });
})();
