/* Progressive enhancement and resource fallbacks. */
(() => {
  const root = document.documentElement;
  root.classList.add('enhanced');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.toggle('motion-reduced', motion.matches);
  // Images are optional: names and initials are always available.
  document.querySelectorAll('img').forEach(img => {
    const fail = () => { img.hidden = true; img.parentElement.classList.add('icon-fallback'); };
    const success = () => { img.hidden = false; img.parentElement.classList.add('image-loaded'); };
    img.addEventListener('error', fail); img.addEventListener('load', success);
    if (img.complete) { if (img.naturalWidth) success(); else fail(); }
  });
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  const close = (focus = false) => { if (!menu || !nav) return; menu.setAttribute('aria-expanded','false'); nav.classList.remove('open'); if (focus) menu.focus(); };
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') close(true); });
  document.addEventListener('pointerdown', event => { if (!event.target.closest('.site-header')) close(); }, {passive:true});
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('offscreen', !entry.isIntersecting)), {rootMargin:'180px'});
    document.querySelectorAll('main > section').forEach(section => observer.observe(section));
  }
  document.addEventListener('visibilitychange', () => root.classList.toggle('page-hidden', document.hidden));
})();
