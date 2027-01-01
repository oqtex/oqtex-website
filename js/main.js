'use strict';
document.documentElement.classList.add('js');

/* Header: border on scroll, mobile menu, current section */
{
  const head = document.getElementById('navbar');
  const btn = document.getElementById('menuBtn');
  const nav = document.getElementById('siteNav');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(a => document.querySelector(a.hash));

  const setMenu = open => {
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Close' : 'Menu';
  };
  btn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); btn.focus(); }
  });

  const onScroll = () => {
    head.classList.toggle('scrolled', scrollY > 8);
    let current = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.35) current = i; });
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* Videos open in a dialog. The link still goes to YouTube without JavaScript. */
{
  const dialog = document.getElementById('videoDialog');
  const slot = dialog.querySelector('div');
  document.querySelectorAll('[data-video-id]').forEach(a => {
    a.addEventListener('click', e => {
      if (!dialog.showModal || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.videoId}?autoplay=1&rel=0`;
      f.title = a.textContent.trim();
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      slot.replaceChildren(f);
      dialog.showModal();
    });
    const img = a.querySelector('img');
    const failed = () => img.classList.add('failed');
    img.addEventListener('error', failed);
    if (img.complete && !img.naturalWidth && img.currentSrc) failed();
  });
  document.getElementById('videoClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => slot.replaceChildren());
}

/* Contact form */
{
  const form = document.getElementById('contactForm');
  const note = document.getElementById('formNote');
  const btn = form.querySelector('button');

  document.querySelectorAll('[data-interest]').forEach(a =>
    a.addEventListener('click', () => { form.elements.interest.value = a.dataset.interest; }));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new FormData(form);
    if (data.get('interest')) data.set('_subject', `OQTEX Website Inquiry - ${data.get('interest')}`);
    btn.disabled = true;
    btn.textContent = 'Sending…';
    note.textContent = '';
    try {
      const res = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || String(body.success) === 'false') throw new Error('Form submission failed');
      form.reset();
      note.textContent = 'Message sent. We will be in touch soon.';
    } catch {
      note.textContent = 'Your message was not sent. Please try again, or email info@oqtex.net.';
    }
    btn.disabled = false;
    btn.textContent = 'Send message';
  });
}

/* Blocks come into focus as they enter the screen */
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.remove('unfocused'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('main > section:not(.stage) :is(h2, .lead, .product > *, .split > *, .figures > div, .cols > div, .team > li, .award > *, .stories > article)').forEach(el => {
    if (el.parentElement.closest('.product, .split, .award')) return;
    const nth = [...el.parentElement.children].indexOf(el);
    el.style.setProperty('--wait', `${Math.min(nth, 5) * 90}ms`);
    el.classList.add('focusable', 'unfocused');
    io.observe(el);
  });
}

/* Vision: dawn rises and the quote lights up word by word */
{
  const quote = document.getElementById('quote');
  const vision = document.getElementById('vision');
  const words = quote.textContent.trim().split(/\s+/).map(w => Object.assign(document.createElement('span'), { textContent: w }));
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    quote.replaceChildren(...words.flatMap(w => [w, ' ']));
    const light = () => {
      const r = quote.getBoundingClientRect(), v = vision.getBoundingClientRect();
      if (v.bottom < 0 || v.top > innerHeight) return;
      const t = (innerHeight * 0.88 - r.top) / (innerHeight * 0.42);
      words.forEach((w, i) => { w.style.opacity = Math.min(1, Math.max(0.28, t * words.length - i)); });
      vision.style.setProperty('--dawn', Math.min(1, Math.max(0, (innerHeight - v.top) / v.height)).toFixed(3));
    };
    addEventListener('scroll', light, { passive: true });
    light();
  }
}

document.getElementById('year').textContent = new Date().getFullYear();
