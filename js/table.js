/**
 * MY CAREER COMPANY — "The Table" interaction layer
 * Header + menus, route loader, breadcrumbs state, scroll motion (GSAP when present),
 * typed emphasis, magnetic CTAs, dummy sign-in state.
 * Everything degrades: without JS or with reduced motion the page is fully readable.
 */
(function () {
  'use strict';

  const doc = document.documentElement;
  const body = document.body;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-a11y-motion') === 'reduce';
  const fine = window.matchMedia('(pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  if (reduce) doc.classList.add('no-motion');
  else doc.classList.add('motion-ready');

  /* ------------------------------------------------------------------ 0. Curtain raise (home, first visit per session) */
  const INTRO = (() => {
    const isHome = /^\/?$|\/index(\.html)?$/.test(location.pathname.replace(/\/$/, '') || '/') || location.pathname === '/';
    let seen = false; try { seen = sessionStorage.getItem('mcc_intro') === '1'; } catch (e) {}
    const want = isHome && !seen && !reduce && !/[?&]nointro\b/.test(location.search);
    let release; const done = new Promise(r => { release = r; });
    if (!want) { doc.classList.remove('mcc-intro-pending'); release(); return { on: false, done }; }
    if (window.gsap) gsap.globalTimeline.pause();

    const el = document.createElement('div'); el.id = 'mcc-intro';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Welcome to My Career Company');
    const lock = $('.mcc-header .mcc-word');
    el.innerHTML = `<div class="mi-table"><div class="mi-cloth"><i class="mi-line"></i><i class="mi-spot"></i>
      ${(innerHeight > innerWidth ? [[0, 0], [0, 50], [0, 100], [100, 0], [100, 50], [100, 100]] : [[0, 0], [50, 0], [100, 0], [0, 100], [50, 100], [100, 100]]).map(([x, y]) => `<i class="mi-pocket" style="left:${x}%;top:${y}%"></i>`).join('')}
      <div class="mi-brand"><img src="${($('.mcc-header .mcc-lockup img') || {}).src || '/assets/brand-emblem-sm.webp'}" alt="">${lock ? lock.outerHTML : ''}</div>
      <i class="mi-aim"></i><div class="mi-ball" aria-hidden="true"></div><button type="button" class="mi-enter">Enter <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div></div>
      <div class="mi-ui"><p class="mi-hint">Drag or flick the cue ball</p></div>`;
    body.appendChild(el);
    { const gi = $('.mi-brand img', el); if (gi) gi.classList.add('ghost'); }
    doc.classList.remove('mcc-intro-pending');
    body.style.overflow = 'hidden';
    const cloth = $('.mi-cloth', el), ball = $('.mi-ball', el), aim = $('.mi-aim', el), enter = $('.mi-enter', el);
    enter.addEventListener('pointerdown', (e) => e.stopPropagation());
    setTimeout(() => enter.focus({ preventScroll: true }), 300);

    let quietT = 0, W = 0, H = 0, R = 14, x = 0, y = 0, vx = 0, vy = 0, raf = 0, dragging = false, sunk = false, finished = false, played = false;
    const pockets = () => H > W ? [[0, 0], [0, H / 2], [0, H], [W, 0], [W, H / 2], [W, H]] : [[0, 0], [W / 2, 0], [W, 0], [0, H], [W / 2, H], [W, H]];
    const put = () => { ball.style.transform = `translate(${x}px, ${y}px)`; };
    const size = () => { const r = cloth.getBoundingClientRect(); const fx = W ? x / W : 0.5, fy = H ? y / H : 0.5; W = r.width; H = r.height; R = W < 600 ? 12 : 14; x = fx * W; y = fy * H; put(); };
    size(); x = W * 0.5; y = H * 0.5; put();
    window.addEventListener('resize', size);

    function step() {
      raf = 0; if (dragging || sunk) return;
      x += vx; y += vy; vx *= 0.986; vy *= 0.986;
      let hit = false;
      if (x < R) { x = R; vx = -vx * 0.78; hit = true; } else if (x > W - R) { x = W - R; vx = -vx * 0.78; hit = true; }
      if (y < R) { y = R; vy = -vy * 0.78; hit = true; } else if (y > H - R) { y = H - R; vy = -vy * 0.78; hit = true; }
      const sp = Math.hypot(vx, vy);
      if (hit && sp > 1.5) SND.clack(0, Math.min(0.3, sp / 60));
      for (const [px, py] of pockets()) {
        if (Math.hypot(px - x, py - y) < (W < 600 ? 22 : 26)) { pot(px, py); return; }
      }
      put();
      if (sp > 0.05) raf = requestAnimationFrame(step);
      else if (played) { clearTimeout(quietT); quietT = setTimeout(() => { if (!dragging) finish(); }, 8000); }
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(step); };
    function pot(px, py) {
      sunk = true; ball.classList.add('sunk'); ball.style.transform = `translate(${px}px, ${py}px) scale(.4)`;
      SND.thunk(0.05); setTimeout(finish, 650);
    }
    const markPlayed = () => { if (!played) { played = true; ball.classList.add('played'); clearTimeout(autoT); } };

    // drag the ball directly; release flicks it with the pointer's velocity
    let hist = [];
    ball.addEventListener('pointerdown', e => {
      if (finished || sunk) return; e.preventDefault(); e.stopPropagation(); SND.unlock(); markPlayed();
      dragging = true; vx = vy = 0; hist = []; ball.setPointerCapture(e.pointerId);
    });
    ball.addEventListener('pointermove', e => {
      if (!dragging) return;
      const r = cloth.getBoundingClientRect();
      x = Math.max(R, Math.min(W - R, e.clientX - r.left)); y = Math.max(R, Math.min(H - R, e.clientY - r.top)); put();
      hist.push([x, y, performance.now()]); if (hist.length > 5) hist.shift();
    });
    const release_ = () => {
      if (!dragging) return; dragging = false;
      if (hist.length > 1) { const a = hist[0], b = hist[hist.length - 1], dt = Math.max(8, b[2] - a[2]); vx = (b[0] - a[0]) / dt * 16; vy = (b[1] - a[1]) / dt * 16; }
      const sp = Math.hypot(vx, vy); if (sp > 34) { vx *= 34 / sp; vy *= 34 / sp; }
      if (sp > 1) SND.clack(0, 0.3);
      go();
    };
    ball.addEventListener('pointerup', release_); ball.addEventListener('pointercancel', release_);
    // tap the cloth: a cue strike from the ball toward the tap
    cloth.addEventListener('pointerdown', e => {
      if (finished || sunk || dragging) return; SND.unlock(); markPlayed();
      const r = cloth.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top;
      const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, sp = Math.min(30, 6 + d / 16);
      aim.style.width = d + 'px'; aim.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(dy, dx)}rad)`; aim.classList.add('on');
      setTimeout(() => aim.classList.remove('on'), 220);
      vx = dx / d * sp; vy = dy / d * sp; SND.clack(0, 0.4); go();
    });
    // nobody plays? a gentle demo roll, then the curtain rises on its own
    const demoT = setTimeout(() => { if (!played) { vx = 4.2; vy = -2.4; go(); } }, 1600);
    const autoT = setTimeout(() => { if (!played) finish(); }, 7000);
    setTimeout(() => { if (!finished) finish(); }, 45000);

    function finish() {
      if (finished) return; finished = true; clearTimeout(demoT); clearTimeout(autoT);
      cancelAnimationFrame(raf); raf = 0;
      try { sessionStorage.setItem('mcc_intro', '1'); } catch (e) {}
      const gi = $('.mi-brand img', el); if (gi) gi.classList.remove('ghost');
      el.classList.add('gather');                         // the brand racks up in the middle
      setTimeout(() => {
        el.classList.add('lift');                          // and the felt rises like a curtain
        body.style.overflow = '';
        if (window.gsap) gsap.globalTimeline.resume();
        release();
        setTimeout(() => { el.remove(); window.removeEventListener('resize', size); const m = $('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } }, 1150);
      }, 1100);
    }
    enter.addEventListener('click', e => { e.stopPropagation(); SND.unlock(); finish(); });
    el.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); finish(); } if (e.key === 'Tab') { e.preventDefault(); enter.focus(); } });
    return { on: true, done };
  })();

  /* ------------------------------------------------------------------ 1. Loader */
  const loader = $('#mcc-loader');
  const label = $('#mcc-loader-label');
  const ROUTE_NAMES = {
    '/': 'Home', '/readiness-gap': 'The Readiness Gap', '/framework': 'The Framework', '/career-clinic': 'Career Clinic',
    '/career-clinic/readiness-score': 'Career Readiness Score™', '/career-clinic/placement-plan': 'Placement Plan™',
    '/readiness-score': 'Career Readiness Score™', '/placement-plan': 'Placement Plan™',
    '/students': 'Students', '/institutions': 'Institutions', '/mentors': 'Mentors', '/mentoronboarding': 'Join as a Mentor', '/experience': 'Track Record',
    '/contact': 'Book a Pilot', '/login': 'Sign in', '/ResumeFitScore': 'Resume Fit Score™', '/getreferred': 'Get Referred™'
  };
  const cleanPath = (p) => (p.replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/$/, '') || '/');


  function hideLoader() {
    if (!loader) return;
    requestAnimationFrame(() => loader.classList.add('is-hidden'));
  }
  if (loader) {
    loader.classList.add('js');
    let pending = null;
    try { pending = sessionStorage.getItem('mcc-next-label'); sessionStorage.removeItem('mcc-next-label'); } catch (e) {}
    if (label) label.textContent = pending || ROUTE_NAMES[cleanPath(location.pathname)] || '';
    if (reduce || INTRO.on) { loader.style.display = 'none'; }
    else {
      // Doherty threshold: never hold the visitor longer than ~450ms
      const t = setTimeout(hideLoader, 450);
      window.addEventListener('load', () => { clearTimeout(t); setTimeout(hideLoader, pending ? 120 : 220); }, { once: true });
    }
    // Back/forward cache restores a page with the curtain down — lift it
    window.addEventListener('pageshow', (e) => { if (e.persisted) { loader.classList.remove('is-entering'); loader.classList.add('is-hidden'); } });

    // Route transition: curtain of felt rises with the destination name, then navigate
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || reduce) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.hash) return;   // in-page anchor
      if (url.href === location.href) return;
      e.preventDefault();
      const name = ROUTE_NAMES[cleanPath(url.pathname)] || a.textContent.trim().slice(0, 40);
      try { sessionStorage.setItem('mcc-next-label', name); } catch (err) {}
      if (label) label.textContent = name;
      loader.classList.remove('is-hidden');
      loader.classList.add('is-entering');
      void loader.offsetWidth;
      loader.classList.remove('is-entering');
      setTimeout(() => { location.href = url.href; }, 420);
    });
  }

  /* ------------------------------------------------------------------ 1b. Wordmark fit: COMPANY spans MY CAREER exactly */
  function fitWordmarks() {
    document.querySelectorAll('.mcc-word').forEach(w => {
      const top = w.querySelector('b'), bot = w.querySelector('span');
      if (!top || !bot || w.offsetParent === null) return;
      bot.style.letterSpacing = '0'; bot.style.marginRight = '0';
      const target = top.getBoundingClientRect().width + parseFloat(getComputedStyle(top).marginRight || 0);
      const gap = (target - bot.getBoundingClientRect().width) / Math.max(1, bot.textContent.trim().length - 1);
      bot.style.letterSpacing = gap + 'px'; bot.style.marginRight = (-gap) + 'px';
    });
  }
  fitWordmarks();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitWordmarks);
  let fitT = 0; window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitWordmarks, 120); });
  document.addEventListener('mcc:drawer', fitWordmarks);

  /* ------------------------------------------------------------------ 2. Lamp follows the pointer */
  const lamp = $('.table-lamp');
  if (lamp && fine && !reduce) {
    let raf = 0, mx = 50, my = 30;
    window.addEventListener('pointermove', (e) => {
      mx = (e.clientX / innerWidth) * 100; my = (e.clientY / innerHeight) * 100;
      if (!raf) raf = requestAnimationFrame(() => { lamp.style.setProperty('--mx', mx + '%'); lamp.style.setProperty('--my', my + '%'); raf = 0; });
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ 3. Header: scrolled + progress */
  const header = $('.mcc-header');
  if (header) {
    // one read + one write per frame; page height cached and refreshed only when layout changes
    let max = 1, ticking = false, wasScrolled = null;
    const measure = () => { max = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
    const paint = () => {
      ticking = false;
      const y = window.scrollY, sc = y > 24;
      if (sc !== wasScrolled) { header.classList.toggle('scrolled', sc); wasScrolled = sc; }
      header.style.setProperty('--progress', Math.min(1, y / max).toFixed(4));
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } };
    measure();
    if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    paint();
  }

  /* ------------------------------------------------------------------ 4. Menus (hover intent, click, keyboard) */
  const items = $$('.mcc-nav-item').filter(li => li.querySelector('.mcc-panel'));
  const closeAll = (except) => items.forEach(li => {
    if (li === except) return;
    li.classList.remove('open');
    const b = li.querySelector('.mcc-nav-trigger'); if (b) b.setAttribute('aria-expanded', 'false');
  });
  items.forEach(li => {
    const btn = li.querySelector('.mcc-nav-trigger');
    let timer = 0;
    const open = () => { clearTimeout(timer); closeAll(li); li.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
    const close = () => { timer = setTimeout(() => { li.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }, 160); };
    if (fine) { li.addEventListener('pointerenter', open); li.addEventListener('pointerleave', close); }
    btn.addEventListener('click', (e) => { e.preventDefault(); li.classList.contains('open') ? (li.classList.remove('open'), btn.setAttribute('aria-expanded', 'false')) : open(); });
    li.addEventListener('focusout', (e) => { if (!li.contains(e.relatedTarget)) { li.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(); const f = li.querySelector('.mcc-panel a'); if (f) f.focus(); }
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openItem = items.find(li => li.classList.contains('open'));
    if (openItem) { closeAll(); openItem.querySelector('.mcc-nav-trigger').focus(); }
    if (body.classList.contains('menu-open')) toggleDrawer(false);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.mcc-nav-item')) closeAll(); });

  // Mobile drawer
  const burger = $('.mcc-burger');
  function toggleDrawer(force) {
    const on = typeof force === 'boolean' ? force : !body.classList.contains('menu-open');
    body.classList.toggle('menu-open', on);
    if (burger) { burger.setAttribute('aria-expanded', on ? 'true' : 'false'); burger.setAttribute('aria-label', on ? 'Close menu' : 'Open menu'); }
    if (on) $$('.mcc-drawer a').forEach((a, i) => { a.style.transitionDelay = (0.03 * i) + 's'; });
  }
  if (burger) burger.addEventListener('click', () => toggleDrawer());

  /* ------------------------------------------------------------------ 5. Dummy sign-in state */
  let user = null;
  try { user = JSON.parse(localStorage.getItem('mcc_user') || 'null'); } catch (e) {}
  if (user && user.name) {
    const initials = user.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    $$('[data-auth-slot]').forEach(a => { a.innerHTML = `<span class="mcc-avatar" aria-hidden="true">${initials}</span><span>${user.name.split(' ')[0]}</span>`; a.setAttribute('aria-label', 'Signed in as ' + user.name + '. Open account'); });
    $$('[data-auth-slot-drawer]').forEach(a => { a.innerHTML = `${user.name}<small>Signed in · account</small>`; });
  }

  /* ------------------------------------------------------------------ 6. Typed emphasis in the hero */
  $$('[data-typed]').forEach(el => {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    if (reduce) return;
    el.textContent = '';
    const out = document.createElement('span'); out.setAttribute('aria-hidden', 'true');
    const caret = document.createElement('span'); caret.className = 'typed-caret'; caret.setAttribute('aria-hidden', 'true');
    el.append(out, caret);
    let i = 0;
    const start = 900;
    const tick = () => {
      out.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(tick, 48 + Math.random() * 60);
      else { const line = el.closest('.em-line'); if (line) line.classList.add('drawn'); setTimeout(() => caret.remove(), 1600); }
    };
    INTRO.done.then(() => setTimeout(tick, INTRO.on ? 500 : start));
  });

  /* ------------------------------------------------------------------ 7. Reveal + counters + bars (IntersectionObserver) */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      if (en.target.classList.contains('em-line')) en.target.classList.add('drawn');
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }) : null;

  if (io && !reduce) {
    $$('[data-reveal], [data-statement]').forEach(el => io.observe(el));
    $$('.em-line').filter(el => !el.querySelector('[data-typed]')).forEach(el => io.observe(el));
  } else {
    $$('[data-reveal], [data-statement]').forEach(el => el.classList.add('in'));
    $$('.em-line').forEach(el => el.classList.add('drawn'));
  }

  // Progress bars grow when their card comes into view
  const barGroups = $$('.dim-micro-list, .dimensions-stack');
  if (io && !reduce) {
    barGroups.forEach(g => {
      g.classList.add('bars-armed');
      const bio = new IntersectionObserver((ents) => ents.forEach(en => { if (en.isIntersecting) { g.classList.add('bars-in'); bio.disconnect(); } }), { threshold: 0.25 });
      bio.observe(g);
    });
  }

  // Count-up for big numbers (68 / 100, 1,200+, 5 IIMs …) — reads the authored text, never changes it
  function countUp(el) {
    const raw = el.textContent;
    const m = raw.match(/[\d,]+/);
    if (!m || reduce) return;
    const target = parseInt(m[0].replace(/,/g, ''), 10);
    if (!target || target < 5) return;
    const fmt = (n) => (m[0].includes(',') ? n.toLocaleString('en-IN') : String(n));
    const t0 = performance.now(), dur = 1200;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = raw.replace(m[0], fmt(Math.round(target * e)));
      if (p < 1) requestAnimationFrame(step); else el.textContent = raw;
    };
    requestAnimationFrame(step);
  }
  const counters = $$('[data-count], .study-stat-number, .big-gauge-num');
  if (io && !reduce) {
    const cio = new IntersectionObserver((ents) => ents.forEach(en => { if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); } }), { threshold: 0.6 });
    counters.forEach(c => cio.observe(c));
  }

  /* ------------------------------------------------------------------ 8. Magnetic CTAs + scorecard tilt */
  if (fine && !reduce) {
    $$('[data-magnetic], .btn-lg').forEach(btn => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
        btn.style.transform = `translate(${x * 8}px, ${y * 6 - 2}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
    $$('[data-tilt]').forEach(card => {
      card.addEventListener('pointermove', (e) => {
        if (!card.classList.contains('is-flat')) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
        card.style.transition = 'transform .2s ease-out';
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; card.style.transition = ''; });
    });
  }

  /* ------------------------------------------------------------------ 9. Framework explorer: deal the new card in */
  const panel = $('.framework-card-panel');
  $$('.roadmap-node-btn[data-stage]').forEach((btn, i, all) => {
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', btn.classList.contains('active') ? 'true' : 'false');
    btn.addEventListener('click', () => {
      all.forEach(b => b.setAttribute('aria-selected', 'false'));
      btn.setAttribute('aria-selected', 'true');
      if (panel && !reduce) { panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap'); }
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const n = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
      n.focus(); n.click();
    });
  });
  $$('.dim-bar-card').forEach(card => {
    card.setAttribute('tabindex', '0'); card.setAttribute('role', 'button');
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
  });

  /* ------------------------------------------------------------------ 10. Contact form: field states */
  $$('.form-field input, .form-field select, .form-field textarea').forEach(f => {
    const sync = () => f.closest('.form-field').classList.toggle('is-filled', !!f.value && f.checkValidity());
    f.addEventListener('input', sync); f.addEventListener('change', sync);
  });

  /* ------------------------------------------------------------------ 10b. Sound: chalk on slate, cue on ball (WebAudio, no files) */
  const SND = (() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    const isOff = () => { try { return localStorage.getItem('mcc_sound') === 'off'; } catch (e) { return false; } };
    function unlock() {
      if (!AC || isOff()) return;
      try { if (!ctx) ctx = new AC(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
    }
    ['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, unlock, { passive: true, capture: true }));
    const live = () => !!ctx && ctx.state === 'running' && !isOff();
    function buffer(dur, fill) {
      const sr = ctx.sampleRate, n = Math.max(1, Math.floor(sr * dur)), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
      fill(d, n, sr); return b;
    }
    function out(gainVal, t0) { const g = ctx.createGain(); g.gain.value = gainVal; g.connect(ctx.destination); return g; }
    // Chalk dragged along a slate: grainy bursts of filtered noise riding a stroke-shaped envelope
    function chalk(dur = 0.95, delay = 0) {
      if (!live()) return;
      const t0 = ctx.currentTime + delay;
      const b = buffer(dur, (d, n, sr) => {
        let g = 0, next = 0, squeal = 0;
        for (let i = 0; i < n; i++) {
          const t = i / n;
          if (i >= next) { g = 0.35 + Math.random() * 0.9; next = i + sr * (0.006 + Math.random() * 0.03); }
          g *= 0.9992;
          const env = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.45) * (1 - t * 0.4);
          squeal = 0.12 * Math.sin(2 * Math.PI * (2900 + 300 * t) * i / sr) * (Math.random() < 0.5 ? 1 : 0.4);
          d[i] = ((Math.random() * 2 - 1) * g + squeal * g) * env;
        }
      });
      const src = ctx.createBufferSource(); src.buffer = b;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(2300, t0); bp.frequency.linearRampToValueAtTime(3800, t0 + dur);
      src.connect(hp).connect(bp).connect(out(0.22)); src.start(t0);
    }
    // Cue tip meets ivory: a short, bright click
    function clack(delay = 0, level = 0.35) {
      if (!live()) return;
      const t0 = ctx.currentTime + delay;
      const b = buffer(0.06, (d, n) => { for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6); });
      const src = ctx.createBufferSource(); src.buffer = b;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 3;
      const o = ctx.createOscillator(); o.frequency.value = 1900; const og = ctx.createGain();
      og.gain.setValueAtTime(level * 0.5, t0); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      o.connect(og).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.06);
      src.connect(bp).connect(out(level)); src.start(t0);
    }
    // Ball drops into the pocket: a soft, low thud
    function thunk(delay = 0) {
      if (!live()) return;
      const t0 = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(170, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + 0.25);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.45, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.35);
    }
    function setOff(v) { try { localStorage.setItem('mcc_sound', v ? 'off' : 'on'); } catch (e) {} if (!v) unlock(); }
    return { chalk, clack, thunk, isOff, setOff, unlock };
  })();

  // Chalk sound whenever a brass underline is drawn; hover or tap the phrase to draw it again
  const chalkReplay = (line) => {
    const path = $('svg.stroke path', line); if (!path || reduce) return;
    if (line._busy) return; line._busy = true; setTimeout(() => { line._busy = false; }, 1300);
    path.style.transition = 'none'; path.style.strokeDashoffset = '400'; void path.getBoundingClientRect();
    path.style.transition = 'stroke-dashoffset .9s cubic-bezier(.65,0,.35,1)'; path.style.strokeDashoffset = '0';
    SND.chalk(0.85, 0.02);
  };
  $$('.em-line').forEach(line => {
    if (!('MutationObserver' in window)) return;
    const mo = new MutationObserver(() => { if (line.classList.contains('drawn')) { mo.disconnect(); line._busy = true; setTimeout(() => { line._busy = false; }, 1400); SND.chalk(0.95, 0.25); } });
    if (!line.classList.contains('drawn')) mo.observe(line, { attributes: true, attributeFilter: ['class'] });
    if (fine) line.addEventListener('pointerenter', () => { if (line.classList.contains('drawn')) chalkReplay(line); });
    line.addEventListener('click', () => { SND.unlock(); setTimeout(() => chalkReplay(line), 30); });
    line.classList.add('em-chalk');
  });

  // A quiet sound switch in the footer's legal bar (remembered per browser)
  const legal = $('.footer-legal-bar');
  if (legal && (window.AudioContext || window.webkitAudioContext)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mcc-sound';
    const paint = () => { const off = SND.isOff(); b.setAttribute('aria-pressed', String(!off)); b.setAttribute('aria-label', off ? 'Turn interface sounds on' : 'Turn interface sounds off'); b.title = b.getAttribute('aria-label'); b.classList.toggle('is-off', off); };
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path class="w1" d="M15.2 9.2a4 4 0 0 1 0 5.6"/><path class="w2" d="M17.8 6.8a7.4 7.4 0 0 1 0 10.4"/><path class="x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
    b.addEventListener('click', () => { SND.setOff(!SND.isOff()); paint(); if (!SND.isOff()) setTimeout(() => SND.clack(0, 0.25), 60); });
    paint(); (legal.lastElementChild || legal).appendChild(b);
  }

  // Ticket icons settle (needle sweeps up, letter seats) once the ticket is on screen
  const tkIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { setTimeout(() => e.target.classList.add('tk-live'), 500); tkIO.unobserve(e.target); } }), { threshold: 0.6 }) : null;
  $$('.btn-fitscore-subhero, .btn-fitscore-home, .auth-next-item').forEach(t => tkIO ? tkIO.observe(t) : t.classList.add('tk-live'));

  /* ------------------------------------------------------------------ 10c. The Readiness Gap: two banks, a keystone, one clean shot */
  const rg = $('.gap-comparison-container');
  if (rg && !reduce) {
    rg.classList.add('rg-live');
    const jit = [[-6, -1.4], [9, 1.1], [-2, 0.7], [7, -1.6]];
    const cards = $$('.gap-col-card', rg);
    $$('.gap-item', cards[0]).forEach((it, i) => { it.style.setProperty('--jx', jit[i % 4][0] + 'px'); it.style.setProperty('--jr', jit[i % 4][1] + 'deg'); });
    const right = cards[cards.length - 1];
    const seals = $$('.gap-num.check', right); seals.forEach((n, i) => n.style.setProperty('--i', i));
    const sealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; right.classList.add('rg-sealed'); sealIO.unobserve(right);
      seals.forEach((_, i) => SND.clack(0.2 + i * 0.16 + 0.18, 0.12));
    }), { threshold: 0.35 }) : null;
    if (sealIO) sealIO.observe(right); else right.classList.add('rg-sealed');
  }

  const fc = $('.gap-flow-card');
  const steps = fc && $('.gap-flow-steps', fc);
  const pills = steps ? $$('.gap-flow-pill', steps) : [];
  if (pills.length >= 3) {
    fc.classList.add('gf-live');
    const N = pills.length, last = N - 1;
    let gi = pills.findIndex(p => /gap/i.test(p.textContent)); if (gi < 1 || gi >= last) gi = -1;
    pills.forEach((p, i) => { p.dataset.n = String(i + 1); if (i === gi) p.classList.add('gf-gap'); });
    pills[last].classList.add('gf-pocket');
    const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); if (html) d.innerHTML = html; steps.appendChild(d); return d; };
    const rail = mk('gf-rail'), crack = gi > 0 ? mk('gf-crack') : null, fill = mk('gf-fill'), ball = mk('gf-ball');
    const rp = document.createElement('button'); rp.type = 'button'; rp.className = 'gf-replay'; rp.setAttribute('aria-label', 'Replay the shot');
    rp.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg>';
    fc.appendChild(rp);
    const vert = () => window.matchMedia('(max-width: 768px)').matches;
    let pos = [], at = 0, timers = [], playing = false;
    function layout() {
      const V = vert();
      pos = pills.map(p => V ? p.offsetTop + p.offsetHeight / 2 : p.offsetLeft + p.offsetWidth / 2);
      const a = pos[0], z = pos[last];
      if (V) { Object.assign(rail.style, { top: a + 'px', height: (z - a) + 'px', left: '', width: '' }); fill.style.top = a + 'px'; fill.style.width = ''; }
      else { Object.assign(rail.style, { left: a + 'px', width: (z - a) + 'px', top: '', height: '' }); fill.style.left = a + 'px'; fill.style.height = ''; }
      if (crack) {
        const s = (pos[gi - 1] + pos[gi]) / 2, e = (pos[gi] + pos[gi + 1]) / 2, L = e - s;
        const jag = [], pl = [];
        if (V) {
          Object.assign(crack.style, { top: s + 'px', height: L + 'px', left: '', width: '' });
          for (let k = 0; k <= 10; k++) jag.push(`${k ? 'L' : 'M'}${13 + (k % 2 ? 7 : -7)} ${(k / 10 * L).toFixed(1)}`);
          for (let k = 1; k < 8; k++) pl.push(`M4 ${(k / 8 * L).toFixed(1)}h18`);
          crack.innerHTML = `<svg viewBox="0 0 26 ${L.toFixed(1)}" preserveAspectRatio="none"><path class="jag" d="${jag.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6"/><path class="plank" d="${pl.join(' ')}" stroke="#D4AF7C" stroke-width="2.2"/></svg>`;
        } else {
          Object.assign(crack.style, { left: s + 'px', width: L + 'px', top: '', height: '' });
          for (let k = 0; k <= 12; k++) jag.push(`${k ? 'L' : 'M'}${(k / 12 * L).toFixed(1)} ${12 + (k % 2 ? 8 : -8)}`);
          for (let k = 1; k < 10; k++) pl.push(`M${(k / 10 * L).toFixed(1)} 4v16`);
          crack.innerHTML = `<svg viewBox="0 0 ${L.toFixed(1)} 24" preserveAspectRatio="none"><path class="jag" d="${jag.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6"/><path class="plank" d="${pl.join(' ')}" stroke="#D4AF7C" stroke-width="2.2"/></svg>`;
        }
      }
      place(at, true);
    }
    function place(k, instant) {
      const V = vert();
      if (instant) { ball.style.transition = 'none'; fill.style.transition = 'none'; }
      ball.style.transform = V ? `translateY(${pos[k] - 11}px)` : `translateX(${pos[k]}px)`;
      if (V) fill.style.height = (pos[k] - pos[0]) + 'px'; else fill.style.width = (pos[k] - pos[0]) + 'px';
      if (instant) { void ball.offsetWidth; ball.style.transition = ''; fill.style.transition = ''; }
    }
    function reset() {
      timers.forEach(clearTimeout); timers = [];
      pills.forEach(p => p.classList.remove('lit', 'potted')); fc.classList.remove('bridged');
      ball.classList.remove('sunk', 'hop'); at = 0; place(0, true);
    }
    function play() {
      if (playing) return; playing = true; reset();
      const STEP = 820;
      SND.clack(0.05, 0.4);
      pills[0].classList.add('lit');
      for (let k = 1; k < N; k++) {
        timers.push(setTimeout(() => {
          at = k; place(k);
          if (k === gi) { ball.classList.remove('hop'); void ball.offsetWidth; ball.classList.add('hop'); }
          if (k === gi + 1) fc.classList.add('bridged');
        }, k * STEP));
        timers.push(setTimeout(() => {
          pills[k].classList.add('lit');
          if (k === last) { ball.classList.add('sunk'); pills[k].classList.add('potted'); SND.thunk(0.05); playing = false; }
          else SND.clack(0, 0.08);
        }, k * STEP + 620));
      }
    }
    function finalState() { pills.forEach(p => p.classList.add('lit')); pills[last].classList.add('potted'); fc.classList.add('bridged'); at = last; place(last, true); ball.classList.add('sunk'); }
    layout();
    window.addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(layout, 120); }; })());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    rp.addEventListener('click', () => { playing = false; play(); });
    if (reduce || !('IntersectionObserver' in window)) finalState();
    else {
      const sIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { sIO.disconnect(); setTimeout(play, 250); } }), { threshold: 0.55 });
      sIO.observe(steps);
    }
  }

  /* ------------------------------------------------------------------ 10d. Accessibility mode (WCAG 2.2) */
  (function a11yMode() {
    const root = document.documentElement, KEY = 'mcc_a11y';
    const DEF = { vision: 'standard', contrast: 'standard', text: '100', links: 'off', font: 'off', spacing: 'off', motion: 'off', focus: 'off' };
    let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    st = Object.assign({}, DEF, st);
    const ON = { links: 'underline', font: 'plain', spacing: 'wide', motion: 'reduce', focus: 'strong' };
    function apply() {
      for (const k in DEF) {
        const v = st[k], val = ON[k] ? (v === 'on' ? ON[k] : null) : (v === DEF[k] ? null : v);
        if (val) root.setAttribute('data-a11y-' + k, val); else root.removeAttribute('data-a11y-' + k);
      }
      try { const out = {}; for (const k in DEF) { const v = st[k]; if (v !== DEF[k]) out[k] = ON[k] ? ON[k] : v; } if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (e) {}
      btn.classList.toggle('is-set', Object.keys(DEF).some(k => st[k] !== DEF[k]));
      window.dispatchEvent(new Event('resize'));
    }
    // stored values use attribute words; map back to on/off for switches
    for (const k in ON) if (st[k] === ON[k]) st[k] = 'on';

    const actions = $('.mcc-actions'); if (!actions) return;
    const wrap = document.createElement('div'); wrap.className = 'mcc-a11y-wrap';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mcc-a11y-btn';
    btn.setAttribute('aria-label', 'Accessibility settings'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'mcc-a11y');
    btn.title = 'Accessibility settings';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="7.2" r="1.4" fill="currentColor" stroke="none"/><path d="M7 10l5 1.2 5-1.2M12 11.2v3.4M12 14.6l-2.6 4.2M12 14.6l2.6 4.2"/></svg>';
    wrap.appendChild(btn); actions.insertBefore(wrap, actions.firstChild);

    const seg = (name, legend, opts) => `<fieldset><legend>${legend}</legend><div class="a11y-seg" role="radiogroup">${opts.map(([v, l, extra]) => `<label><input type="radio" name="a11y-${name}" value="${v}"${extra ? ` aria-label="${extra}"` : ''}><span>${l}</span></label>`).join('')}</div></fieldset>`;
    const sw = (name, label, hint) => `<label class="a11y-sw"><span>${label}<small>${hint}</small></span><input type="checkbox" role="switch" name="a11y-${name}"></label>`;
    const panel = document.createElement('div'); panel.id = 'mcc-a11y'; panel.className = 'mcc-a11y-panel';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'false'); panel.setAttribute('aria-labelledby', 'mcc-a11y-h');
    panel.innerHTML = `<h2 id="mcc-a11y-h">Accessibility</h2><p class="sub">Adjust colour, contrast, type and motion. Saved on this device.</p>
      ${seg('vision', 'Colour vision', [['standard', 'Standard'], ['redgreen', 'Red–green safe', 'Red–green safe palette, for protanopia and deuteranopia'], ['blueyellow', 'Blue–yellow safe', 'Blue–yellow safe palette, for tritanopia'], ['mono', 'Monochrome', 'Monochrome, for achromatopsia']])}
      ${seg('contrast', 'Contrast', [['standard', 'Standard'], ['high', 'High (AAA)', 'High contrast, WCAG AAA']])}
      ${seg('text', 'Text size', [['100', 'A', 'Text size 100 percent'], ['112', 'A+', 'Text size 112 percent'], ['125', 'A++', 'Text size 125 percent'], ['150', 'A+++', 'Text size 150 percent']])}
      <div>${sw('links', 'Underline links', 'Links never rely on colour alone')}${sw('font', 'Readable font', 'Swap serif headings for a plain sans')}${sw('spacing', 'Text spacing', 'Wider letter, word and line spacing')}${sw('motion', 'Reduce motion', 'Stop animation, parallax and typing')}${sw('focus', 'Strong focus ring', 'High-visibility keyboard outline')}${sw('sound', 'Interface sounds', 'Chalk and cue-ball sounds')}</div>
      <p class="a11y-note" aria-live="polite"></p>
      <div class="a11y-foot"><button type="button" class="a11y-reset">Reset all</button><button type="button" class="a11y-done">Done</button></div>`;
    document.body.appendChild(panel);
    const note = $('.a11y-note', panel);
    const sync = () => {
      $$('input[type=radio]', panel).forEach(i => { i.checked = st[i.name.slice(5)] === i.value; });
      $$('input[type=checkbox]', panel).forEach(i => { const k = i.name.slice(5); i.checked = k === 'sound' ? !SND.isOff() : st[k] === 'on'; });
    };
    panel.addEventListener('change', e => {
      const i = e.target, k = i.name.slice(5);
      if (k === 'sound') { SND.setOff(!i.checked); const s = $('.mcc-sound'); if (s) { s.classList.toggle('is-off', !i.checked); s.setAttribute('aria-pressed', String(i.checked)); } note.textContent = i.checked ? 'Sounds on.' : 'Sounds off.'; return; }
      st[k] = i.type === 'checkbox' ? (i.checked ? 'on' : 'off') : i.value;
      apply();
      if (k === 'motion' && i.checked && window.ScrollTrigger) { ScrollTrigger.getAll().forEach(t => { if (t.animation) t.animation.progress(1); t.kill(); }); }
      note.textContent = k === 'motion' && !i.checked ? 'Motion returns fully on the next page you open.' : (i.closest('label').textContent.trim().split('\n')[0] + (i.type === 'checkbox' ? (i.checked ? ' on.' : ' off.') : ' selected.'));
    });
    const focusables = () => $$('input, button', panel);
    const open = () => { sync(); panel.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); setTimeout(() => { const c = $('input:checked', panel) || focusables()[0]; c && c.focus(); }, 60); };
    const close = (refocus = true) => { if (!panel.classList.contains('open')) return; panel.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus(); };
    btn.addEventListener('click', () => panel.classList.contains('open') ? close() : open());
    $('.a11y-done', panel).addEventListener('click', () => close());
    $('.a11y-reset', panel).addEventListener('click', () => { st = Object.assign({}, DEF); apply(); sync(); note.textContent = 'All settings reset.'; });
    document.addEventListener('keydown', e => {
      if (!panel.classList.contains('open')) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') { const f = focusables(), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
    document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && !wrap.contains(e.target)) close(false); });
    // Alt+A opens the panel from anywhere
    document.addEventListener('keydown', e => { if (e.altKey && (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) { e.preventDefault(); panel.classList.contains('open') ? close() : open(); } });
    apply();
  })();

  // Progress ring on the guided "next" card fills when it comes into view
  $$('.mcc-next-card .step').forEach(s => {
    if (reduce || !('IntersectionObserver' in window)) { s.classList.add('in'); return; }
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { s.classList.add('in'); o.disconnect(); } }), { threshold: .6 });
    o.observe(s);
  });


  // Infinite loops (marquees, glows, floats) pause when off screen to keep the main thread free
  if ('IntersectionObserver' in window) {
    const loopIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-offscreen', !e.isIntersecting)), { rootMargin: '120px' });
    $$('.rack-pocket, .bridge-badge-circle, [class*="marquee"], [class*="alumni-track"], [class*="scroll-track"], .hero-objects').forEach(el => loopIO.observe(el));
  }
  /* ------------------------------------------------------------------ 10e. Pool-table components: ball timelines, dealt cards, journey dock, scroll to top */
  // Framework roadmap → a rail of object balls; the cue ball parks beside the stage in play
  const fwBar = $('.roadmap-flow-bar');
  if (fwBar) {
    fwBar.classList.add('pool');
    const nodes = $$('.roadmap-node-btn', fwBar);
    nodes.forEach((n, i) => { const ix = $('.node-index', n); if (ix && !n.classList.contains('dest')) ix.classList.add('pball', 'pb-' + (i + 1)); });
    const cue = document.createElement('i'); cue.className = 'fw-cue'; cue.setAttribute('aria-hidden', 'true'); fwBar.appendChild(cue);
    const park = (instant) => {
      const a = $('.roadmap-node-btn.active .node-index', fwBar); if (!a) return;
      const br = fwBar.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (instant) cue.style.transition = 'none';
      cue.style.transform = `translate(${r.left - br.left - 14}px, ${r.top - br.top + r.height - 6}px)`;
      if (instant) { void cue.offsetWidth; cue.style.transition = ''; }
    };
    nodes.forEach(n => n.addEventListener('click', () => { requestAnimationFrame(() => park(false)); SND.clack(0, 0.25); }));
    park(true); window.addEventListener('resize', () => park(true)); if (document.fonts) document.fonts.ready.then(() => park(true));
  }

  // Home rack: stage numbers become object balls; a cue ball rides the rail (driven by the GSAP scrub below)
  $$('.rack-stage .n').forEach((n, i) => n.classList.add('pball', 'pb-' + (i + 1)));
  const rackEl = $('[data-rack]');
  if (rackEl) { const c = document.createElement('i'); c.className = 'rack-cue'; c.setAttribute('aria-hidden', 'true'); rackEl.appendChild(c); }

  // 30-day plan: a felt rail above the milestones; the shot deals each card onto the table
  const plan = $('.roadmap-30-grid');
  if (plan) {
    const items = $$('.roadmap-30-item', plan);
    const wrap = document.createElement('div'); wrap.className = 'pool-rail-wrap'; wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<i class="pr-line"></i><i class="pr-fill"></i>' + items.map((_, i) => `<span class="pball pb-${i + 1}">${i + 1}</span>`).join('') + '<i class="pr-cue"></i>';
    plan.parentNode.insertBefore(wrap, plan);
    const balls = $$('.pball', wrap), cueB = $('.pr-cue', wrap), fillB = $('.pr-fill', wrap);
    let px = [];
    const lay = () => { const wr = wrap.getBoundingClientRect(); px = items.map(it => { const r = it.getBoundingClientRect(); return r.left - wr.left + r.width / 2; }); balls.forEach((b, i) => { b.style.left = px[i] + 'px'; }); };
    lay(); window.addEventListener('resize', lay);
    const dealAll = () => { items.forEach(it => it.classList.add('dealt')); balls.forEach(b => b.classList.add('hit')); };
    if (reduce || !('IntersectionObserver' in window)) dealAll();
    else {
      cueB.style.transform = 'translateX(-30px)';
      const o = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return; o.disconnect(); lay(); SND.clack(0.05, 0.35);
        items.forEach((it, i) => setTimeout(() => {
          cueB.style.transform = `translateX(${px[i] - 26}px)`; fillB.style.width = (px[i] - 26) + 'px';
          setTimeout(() => { balls[i].classList.add('hit'); it.classList.add('dealt'); SND.clack(0, 0.12); }, 560);
        }, 200 + i * 520));
      }), { threshold: 0.35 });
      o.observe(wrap);
    }
  }

  // Dynamic cards: grids of cards are dealt onto the felt in sequence
  if (!reduce && 'IntersectionObserver' in window) {
    const grids = $$('.pillars-system-grid, .modules-grid, .preview-cards-grid, .venture-grid, .leaders-grid, .acc-modules-grid, .stakeholder-grid').filter(g => g.children.length > 1 && !g.closest('[data-reveal]'));
    const dealIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('dealt'); dealIO.unobserve(e.target); } }), { threshold: 0.15 });
    grids.forEach(g => { g.classList.add('deal-ready'); Array.from(g.children).forEach((c, i) => { c.style.setProperty('--di', i); c.style.setProperty('--dr', (i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.4) + 'deg'); }); dealIO.observe(g); });
  }

  // Journey dock: once you're into the page, the next step floats up — no need to dig into the footer
  const nextCard = $('.mcc-next-card');
  const foot = $('.site-footer');
  let dock = null;
  if (nextCard) {
    dock = document.createElement('a'); dock.className = 'mcc-dock'; dock.href = nextCard.getAttribute('href');
    const kick = ($('.kicker', nextCard) || {}).textContent || '';
    const m = kick.match(/(\d+)\s*of\s*(\d+)/i), k = m ? +m[1] : 1, tot = m ? +m[2] : 10, C = 2 * Math.PI * 14;
    dock.innerHTML = `<span class="dk-ring" aria-hidden="true"><svg viewBox="0 0 34 34"><circle class="t" cx="17" cy="17" r="14"/><circle class="f" cx="17" cy="17" r="14" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - k / tot)).toFixed(1)}"/></svg><b>${k}</b></span>
      <span><small>Next</small><strong>${(($('.title', nextCard) || {}).textContent || '').trim()}</strong></span>
      <span class="dk-go" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>`;
    dock.setAttribute('aria-label', 'Next: ' + (($('.title', nextCard) || {}).textContent || '').trim());
    body.appendChild(dock);
    dock.addEventListener('click', () => { try { sessionStorage.setItem('mcc-next-label', (($('.title', nextCard) || {}).textContent || '').trim()); } catch (e) {} });
  }
  // Scroll to top: a cue ball with a brass ring that fills as you read
  const toTop = document.createElement('button'); toTop.type = "button"; toTop.className = "mcc-totop"; toTop.setAttribute("aria-label", "Back to top"); toTop.title = "Back to top";
  const TC = 2 * Math.PI * 24;
  toTop.innerHTML = `<svg class="ring" viewBox="0 0 52 52" aria-hidden="true"><circle class="t" cx="26" cy="26" r="24"/><circle class="f" cx="26" cy="26" r="24" stroke-dasharray="${TC.toFixed(1)}" stroke-dashoffset="${TC.toFixed(1)}"/></svg><span class="ball" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></span>`;
  body.appendChild(toTop);
  const topFill = $('.f', toTop);
  toTop.addEventListener('click', () => {
    SND.clack(0, 0.3);
    if (!reduce) { toTop.classList.remove('rolling'); void toTop.offsetWidth; toTop.classList.add('rolling'); }
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => { const s = $('.mcc-skip, a[href="#main"]') || $('main'); if (s && s.focus) s.focus({ preventScroll: true }); }, reduce ? 0 : 700);
  });
  // one rAF-throttled scroll reader drives both
  {
    let tick = false, maxS = 1;
    const meas = () => { maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
    const upd = () => {
      tick = false;
      const y = window.scrollY, p = Math.min(1, y / maxS);
      const tall = maxS > innerHeight * 0.6;                       // short pages: no top button needed
      toTop.classList.toggle('show', tall && y > innerHeight * 0.7);
      topFill.style.strokeDashoffset = (TC * (1 - p)).toFixed(1);
      if (dock) {
        const nr = nextCard.getBoundingClientRect(), fr = foot ? foot.getBoundingClientRect().top : 1e9;
        const show = y > innerHeight * 0.5 && nr.top > innerHeight * 1.5 && fr > innerHeight && (innerWidth > 768 || p > 0.4);
        dock.classList.toggle('show', show);
      }
    };
    const on = () => { if (!tick) { tick = true; requestAnimationFrame(upd); } };
    meas(); if ('ResizeObserver' in window) new ResizeObserver(() => { meas(); on(); }).observe(body);
    window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', () => { meas(); on(); }); upd();
  }

  /* ------------------------------------------------------------------ 11. GSAP choreography (hero + rack + objects) */
  function choreograph() {
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const card = $('.mcc-hero .hero-dashboard-preview');
    if (!gsap || reduce) {
      if (card) card.classList.add('is-flat');
      $$('.rack-stage').forEach(s => s.classList.add('lit'));
      return;
    }
    if (ST) gsap.registerPlugin(ST);

    // Hero: one orchestrated entrance (the only autoplay moment on the page)
    const steps = $$('[data-hero-step]');
    if (steps.length) {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.25 });
      tl.from(steps, { y: 28, opacity: 0, duration: 1.1, stagger: 0.09 })
        .from('.obj', { y: -40, opacity: 0, rotate: '+=25', duration: 1.2, stagger: 0.08, ease: 'back.out(1.6)' }, 0.35)
        .from('.scorecard-stage', { y: 60, opacity: 0, duration: 1.3 }, 0.45)
        .from('.hero-chits a', { y: 30, opacity: 0, duration: 1, stagger: 0.1 }, 0.7)
        .from('.hero-plaque', { y: 20, opacity: 0, duration: 1 }, 0.9);
    }

    if (!ST) { if (card) card.classList.add('is-flat'); return; }

    // Scorecard lies at an angle on the table, then turns to face the reader as you scroll
    if (card) {
      ST.create({ trigger: card, start: 'top 85%', end: 'top 35%', scrub: 0.6,
        onUpdate: (self) => { if (self.progress > 0.95) card.classList.add('is-flat'); },
        animation: gsap.fromTo(card, { rotateX: 18, rotate: -1.2 }, { rotateX: 0, rotate: 0, ease: 'none' }) });
      const arc = $('.hero-score-arc');
      if (arc) gsap.from(arc, { strokeDashoffset: 276.5, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 75%' } });
    }

    // Objects drift at different depths (parallax), plus pointer parallax
    $$('.obj').forEach(o => {
      const d = parseFloat(o.dataset.depth || 1);
      gsap.to(o, { yPercent: -40 * d, rotate: `+=${8 * d}`, ease: 'none', scrollTrigger: { trigger: '.mcc-hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
    if (fine) {
      const hero = $('.mcc-hero');
      hero && hero.addEventListener('pointermove', (e) => {
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        $$('.obj').forEach(o => { const d = parseFloat(o.dataset.depth || 1); gsap.to(o, { x: x * 22 * d, y: y * 16 * d, duration: 1.2, ease: 'power3.out', overwrite: 'auto' }); });
      });
    }

    // The rack: as you scroll, the cue rail fills and each stage ball lights in order
    const rack = $('[data-rack]');
    if (rack) {
      const stages = $$('.rack-stage', rack);
      const fill = $('.rack-fill', rack);
      const rackCue = $('.rack-cue', rack), rail = $('.rack-rail', rack);
      let rackSpan = 0; const span = () => { if (rail) rackSpan = rail.getBoundingClientRect().width; }; span(); window.addEventListener('resize', span);
      ST.create({ trigger: rack, start: 'top 78%', end: 'bottom 45%', scrub: 0.5,
        onUpdate: (self) => {
          const p = self.progress;
          if (fill) fill.style.transform = `scaleX(${p.toFixed(3)})`;
          if (rackCue) { rackCue.style.transform = `translateX(${(p * rackSpan).toFixed(1)}px)`; rackCue.classList.toggle('sunk', p > 0.985); }
          stages.forEach((s, i) => s.classList.toggle('lit', p >= (i + 0.5) / stages.length));
        } });
    }

    // Inner page heroes: engraving drifts and the gauge needle swings to the score
    $$('.hero-engraving').forEach(eng => {
      gsap.from(eng, { opacity: 0, scale: 0.92, rotate: -4, duration: 1.4, ease: 'expo.out', delay: 0.2 });
      gsap.to(eng, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: eng, start: 'top top', end: 'bottom top', scrub: true } });
      const needle = $('.eng-needle', eng);
      if (needle) gsap.fromTo(needle, { rotation: -130, svgOrigin: '200 200' }, { rotation: -130 + 260 * 0.68, svgOrigin: '200 200', duration: 2, ease: 'elastic.out(1, 0.5)', delay: 0.6 });
      const route = $('.eng-route', eng);
      if (route) gsap.fromTo(route, { strokeDashoffset: 300 }, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut', delay: 0.4 });
    });
    $$('.page-hero-content > *').forEach((el, i) => gsap.from(el, { y: 24, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.15 + i * 0.07 }));
  }

  // Scripts are deferred; GSAP is loaded before this file, but guard anyway
  if (document.readyState === 'complete' || document.readyState === 'interactive') choreograph();
  else document.addEventListener('DOMContentLoaded', choreograph);
})();
