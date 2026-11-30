/* Damped mouse-wheel scrolling. Touch, trackpads, keyboards and anchors stay native. */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(hover: hover) and (pointer: fine)');
  let frame = 0, target = 0, position = 0, last = 0, commanded = 0;
  const maxScroll = () => Math.max(0, root.scrollHeight - window.innerHeight);
  const stop = () => {
    cancelAnimationFrame(frame); frame = 0; last = 0;
    root.classList.remove('wheel-easing');
  };
  const tick = time => {
    frame = 0;
    if (reduced.matches || document.hidden || Math.abs(window.scrollY - commanded) > 3) { stop(); return; }
    const dt = last ? Math.min(48, time - last) : 16.67;
    last = time;
    target = Math.max(0, Math.min(maxScroll(), target));
    position += (target - position) * (1 - Math.exp(-dt / 105));
    const done = Math.abs(target - position) < .8;
    window.scrollTo({top: done ? target : position, behavior: 'instant'});
    commanded = window.scrollY;
    if (done) stop(); else frame = requestAnimationFrame(tick);
  };
  const nested = (event) => event.composedPath().some(el => {
    if (!(el instanceof HTMLElement) || el === document.body || el === root) return false;
    if (el.matches('input,textarea,select,[contenteditable]')) return true;
    if (el.scrollHeight <= el.clientHeight + 1) return false;
    return /auto|scroll/.test(getComputedStyle(el).overflowY);
  });
  window.addEventListener('wheel', event => {
    // Conservative classification: line-mode wheels or familiar discrete pixel notches.
    const dy = Math.abs(event.deltaY);
    const discrete = event.deltaMode === 1 || (event.deltaMode === 0 && dy >= 40 && [40, 50, 100, 120].some(unit => Math.abs(dy / unit - Math.round(dy / unit)) < .001));
    if (event.defaultPrevented || !event.cancelable || !desktop.matches || reduced.matches || !discrete || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || Math.abs(event.deltaX) > 0 || nested(event)) { if (frame) stop(); return; }
    const delta = event.deltaY * (event.deltaMode === 1 ? 32 : 1);
    if (!delta) return;
    event.preventDefault();
    if (!frame) {
      position = target = commanded = window.scrollY;
      root.classList.add('wheel-easing');
      last = 0;
    }
    // Reversing direction responds immediately rather than finishing old momentum.
    if ((target - position) * delta < 0) target = position;
    target = Math.max(0, Math.min(maxScroll(), target + delta));
    if (!frame) frame = requestAnimationFrame(tick);
  }, {passive:false});
  for (const name of ['pointerdown','touchstart','keydown','resize','hashchange','pagehide']) window.addEventListener(name, stop, {passive:true});
  document.addEventListener('visibilitychange', stop);
  reduced.addEventListener?.('change', stop);
})();
