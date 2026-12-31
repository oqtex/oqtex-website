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

/* Hero illustration: a premature retina. Vessels grow from the optic disc and
   stop short of the edge. Drawn once, then left still. */
{
  const canvas = document.getElementById('fundus');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const DISC = [-0.34, 0.02], MACULA = [0.2, 0.06];
  const limit = a => 0.78 + 0.012 * Math.sin(2 * a + 1) + 0.006 * Math.sin(9 * a); // where growth stops
  const segs = []; // [x1, y1, x2, y2, width, isVein, distance grown]

  const branch = (x, y, dir, width, vein, dist, depth) => {
    let turn = 0;
    const max = depth === 1 ? 60 : depth === 2 ? 26 : 12;
    for (let i = 0; i < max; i++) {
      turn = turn * 0.8 + (rnd() - 0.5) * 0.16;
      const out = Math.atan2(y, x);
      dir += turn + Math.sin(out - dir) * 0.05;
      const nx = x + Math.cos(dir) * 0.014, ny = y + Math.sin(dir) * 0.014;
      if (Math.hypot(nx, ny) > limit(Math.atan2(ny, nx))) return;
      if (Math.hypot(nx - MACULA[0], ny - MACULA[1]) < 0.15) return;
      segs.push([x, y, nx, ny, width, vein, dist]);
      x = nx; y = ny; dist += 0.014; width *= 0.982;
      if (depth < 3 && i > 3 && rnd() < 0.085) {
        branch(x, y, dir + (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.4), width * 0.68, vein, dist, depth + 1);
      }
    }
  };

  // Main vessels as curves: control point, end point
  const arcades = [
    [[-0.18, -0.62], [0.62, -0.42]], [[-0.18, 0.66], [0.62, 0.45]],
    [[-0.5, -0.3], [-0.56, -0.5]], [[-0.5, 0.32], [-0.54, 0.52]],
  ];
  arcades.forEach(([c, e], n) => [0, 1].forEach(vein => {
    const o = vein ? 0.06 : -0.03;
    let x = DISC[0] + (vein ? 0.02 : -0.012), y = DISC[1] + Math.sign(c[1]) * 0.012, dist = 0;
    const steps = n < 2 ? 90 : 40;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t, wob = Math.sin(t * 17 + n * 2 + vein * 3) * 0.009 * t;
      const nx = u * u * DISC[0] + 2 * u * t * (c[0] + o) + t * t * (e[0] + o) + wob;
      const ny = u * u * DISC[1] + 2 * u * t * (c[1] - Math.sign(c[1]) * o * 1.6) + t * t * (e[1] - Math.sign(e[1]) * o * 1.6) + wob;
      if (Math.hypot(nx, ny) > limit(Math.atan2(ny, nx))) break;
      const w = (vein ? 0.017 : 0.0125) * (1 - t * 0.62);
      segs.push([x, y, nx, ny, w, vein, dist]);
      const dir = Math.atan2(ny - y, nx - x);
      dist += Math.hypot(nx - x, ny - y); x = nx; y = ny;
      if (i > 5 && (i + n + vein * 3) % 10 === 0) {
        branch(x, y, dir + ((i + vein) % 2 ? -1 : 1) * (0.55 + rnd() * 0.45), w * 0.72, vein, dist, 1);
      }
    }
  }));
  segs.forEach(s => { if (!s[5]) s[6] += 0.08; }); // arteries trail slightly, so they sit on top at the disc
  segs.sort((a, b) => a[6] - b[6]);
  const far = segs[segs.length - 1][6];

  let done = 0, R = 0, start = 0, raf = 0;
  const base = () => {
    const size = canvas.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * dpr);
    R = canvas.width / 2;
    ctx.setTransform(R, 0, 0, R, R, R);
    ctx.lineCap = 'round';
    ctx.fillStyle = '#5E1421';
    ctx.fillRect(-1, -1, 2, 2);
    // Vascularized area, up to the ridge
    ctx.beginPath();
    for (let a = 0; a <= 6.3; a += 0.03) ctx.lineTo(Math.cos(a) * (limit(a) + 0.02), Math.sin(a) * (limit(a) + 0.02));
    ctx.closePath();
    const g = ctx.createRadialGradient(DISC[0], DISC[1], 0, 0, 0, 0.95);
    g.addColorStop(0, '#A8402F'); g.addColorStop(1, '#7A2130');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#EBC3AE'; ctx.lineWidth = 0.011; ctx.stroke();
    // Macula and optic disc
    const m = ctx.createRadialGradient(MACULA[0], MACULA[1], 0, MACULA[0], MACULA[1], 0.17);
    m.addColorStop(0, 'rgba(70,12,22,.75)'); m.addColorStop(1, 'rgba(70,12,22,0)');
    ctx.fillStyle = m; ctx.fillRect(-0.2, -0.4, 0.9, 0.9);
    ctx.fillStyle = '#F4CBAA';
    ctx.beginPath(); ctx.ellipse(DISC[0], DISC[1], 0.068, 0.08, 0, 0, 7); ctx.fill();
    done = 0;
  };
  const drawTo = d => {
    while (done < segs.length && segs[done][6] <= d) {
      const [x1, y1, x2, y2, w, vein] = segs[done++];
      ctx.strokeStyle = vein ? '#4A0D18' : '#F0A273';
      ctx.lineWidth = Math.max(w, 1.1 / R);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  };
  const frame = now => {
    start = start || now;
    const t = Math.min((now - start) / 2600, 1);
    drawTo(far * (1 - (1 - t) ** 2) + 0.001);
    if (t < 1) raf = requestAnimationFrame(frame);
  };
  let width = 0;
  new ResizeObserver(() => {
    if (canvas.clientWidth === width) return;
    const first = !width;
    width = canvas.clientWidth;
    cancelAnimationFrame(raf);
    base();
    if (first && !still) raf = requestAnimationFrame(frame); else drawTo(far + 1);
  }).observe(canvas);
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

document.getElementById('year').textContent = new Date().getFullYear();
