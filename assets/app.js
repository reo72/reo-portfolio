"use strict";
(() => {
  const button = document.querySelector('.menu-toggle');
  const nav = document.getElementById('navigation');
  const mobile = window.matchMedia('(max-width: 639px)');
  function setOpen(open, returnFocus = false) {
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('span').textContent = open ? '−' : '＋';
    nav.hidden = mobile.matches && !open;
    if (returnFocus) button.focus();
  }
  function sync() {
    const wasInNav = nav.contains(document.activeElement);
    const wasOnButton = document.activeElement === button;
    button.hidden = !mobile.matches;
    setOpen(false);
    if (mobile.matches && wasInNav) button.focus();
    if (!mobile.matches && wasOnButton) nav.querySelector('a').focus();
  }
  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || !mobile.matches) return;
    event.preventDefault();
    setOpen(false);
    const section = document.querySelector(link.getAttribute('href'));
    const target = section?.querySelector('h2') || section;
    if (target) { target.setAttribute('tabindex', '-1'); target.focus({preventScroll:true}); section.scrollIntoView(); history.replaceState(null, '', link.getAttribute('href')); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobile.matches && button.getAttribute('aria-expanded') === 'true') setOpen(false, true);
  });
  mobile.addEventListener('change', sync);
  sync();
})();

(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const segments = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ja', {granularity:'grapheme'}) : null;
  function finish(el) {
    const state = active.get(el);
    if (!state) return;
    cancelAnimationFrame(state.frame);
    el.replaceChildren(...state.original);
    active.delete(el);
  }
  function update() {
    if (reduced.matches) [...active.keys()].forEach(finish);
  }
  function type(el) {
    if (reduced.matches || document.hidden) return;
    finish(el);
    const original = [...el.childNodes];
    const accessible = document.createElement('span');
    accessible.className = 'type-accessible';
    original.forEach(node => accessible.append(node.cloneNode(true)));
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden','true');
    const chars = [];
    function copy(node, parent) {
      if (node.nodeType === Node.TEXT_NODE) {
        const letters = segments ? [...segments.segment(node.textContent)].map(x=>x.segment) : Array.from(node.textContent);
        letters.forEach(letter => {
          const span = document.createElement('span');
          span.className = 'type-char pending'; span.textContent = letter;
          chars.push(span); parent.append(span);
        });
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const clone = node.cloneNode(false); clone.removeAttribute('id');
        [...node.childNodes].forEach(child=>copy(child,clone)); parent.append(clone);
      }
    }
    original.forEach(node => copy(node,visual));
    if (!chars.length) return;
    // Hidden characters retain the complete text's wrapping and height.
    el.replaceChildren(accessible,visual);
    const state = {original, frame:0, start:null, shown:0};
    active.set(el,state);
    const duration = Math.min(3600, Math.max(1100,chars.length*55));
    function tick(now) {
      if (!active.has(el)) return;
      if (state.start === null) state.start = now;
      const count = Math.min(chars.length, Math.floor((now-state.start)/duration*chars.length)+1);
      if (state.shown) chars[state.shown-1].classList.remove('caret');
      for (let i=state.shown;i<count;i++) chars[i].classList.remove('pending');
      state.shown=count;
      if (count===chars.length) { finish(el); return; }
      chars[count-1].classList.add('caret');
      state.frame=requestAnimationFrame(tick);
    }
    state.frame=requestAnimationFrame(tick);
  }
  reduced.addEventListener('change',update);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) [...active.keys()].forEach(finish);});
  document.addEventListener('focusin',event=>{
    for(const el of active.keys()) if(el===event.target || el.contains(event.target)) finish(el);
  });
  update();
  const targets = [...document.querySelectorAll('h1, h2')];
  const played = new WeakSet();
  const visible = new Set();
  const timers = new Map();
  function start(el) {
    if (document.hidden || reduced.matches || timers.has(el) || played.has(el)) return;
    timers.set(el, setTimeout(() => {
      timers.delete(el);
      if (visible.has(el) && !document.hidden) { played.add(el); type(el); }
    }, 180));
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { visible.add(entry.target); start(entry.target); }
        else {
          visible.delete(entry.target);
          clearTimeout(timers.get(entry.target)); timers.delete(entry.target);
          finish(entry.target);
        }
      });
    }, {threshold:.25, rootMargin:'0px 0px -60px 0px'});
    targets.forEach(el => observer.observe(el));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) visible.forEach(start);
    });
  }
})();

(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!('IntersectionObserver' in window)) return;
  const visible = new Set();
  const entered = new WeakSet();
  function enter(el) {
    if (!reduced.matches && !document.hidden && !entered.has(el)) {
      entered.add(el); el.classList.add('ui-enter');
    }
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {visible.add(entry.target); enter(entry.target);}
      else {visible.delete(entry.target); entry.target.classList.remove('ui-enter');}
    });
  }, {threshold:.2,rootMargin:'0px 0px -50px 0px'});
  document.querySelectorAll('.category, .about-art, .contact-panel, .empty-state, .hero-copy > .button').forEach(el => observer.observe(el));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) visible.forEach(el => el.classList.remove('ui-enter'));
    else visible.forEach(enter);
  });
})();

(() => {
  const button = document.querySelector('[data-copy-email]');
  if (!button) return;
  const status = document.querySelector('.copy-status');
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(button.dataset.copyEmail);
      status.textContent = 'メールアドレスをコピーしました。';
    } catch {
      status.textContent = 'コピーできませんでした。上のメールアドレスを選択してコピーしてください。';
    } finally {
      button.disabled = false;
    }
  });
})();
