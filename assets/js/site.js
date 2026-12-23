// lamperti.me: the only script. Copies the email address, unfolds the notes of the home rows,
// plays videos while they are on screen, activates the CarOS prototypes when half visible,
// switches the home screenshot to dark mode, and opens full-screen previews.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Images fade in once decoded instead of painting in bands. Those already there when the
  // script runs show at once; the class on <html> keeps pages without JS untouched.
  document.documentElement.classList.add('fade-images');
  document.querySelectorAll('main img').forEach((img) => {
    const show = () => img.classList.add('is-loaded');
    if (img.complete) { show(); return; }
    img.addEventListener('load', () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(show), { once: true });
    img.addEventListener('error', show, { once: true });
  });

  // iOS Safari applies :active (the press state) only when a touch listener exists.
  document.addEventListener('touchstart', () => {}, { passive: true });

  // Email pill: hovering turns "Email" into "Copy"; a click copies the address and shows
  // "✓ Copied". The word changes outright; only the pill's width glides.
  document.querySelectorAll('[data-copy]').forEach((el) => {
    if (!navigator.clipboard) return; // the mailto: link does the job
    const label = el.textContent;
    el.innerHTML = `<svg class="pill-check check" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.4 5 8.8 9.5 3.4"/></svg><span class="pill-t">${label}</span><span class="pill-ghost" aria-hidden="true"></span>`;
    const status = document.createElement('span');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    el.after(status);
    const text = el.querySelector('.pill-t');
    const ghost = el.querySelector('.pill-ghost');
    const set = (open, copied) => {
      const next = copied ? 'Copied' : open ? 'Copy' : label;
      ghost.textContent = next;
      el.style.width = `${ghost.offsetWidth + (copied ? 16 : 0) + 20}px`;
      el.classList.toggle('is-open', open);
      el.classList.toggle('is-copied', copied);
      text.textContent = next;
    };
    document.fonts.ready.then(() => set(false, false));
    const reveal = (on) => set(on, el.classList.contains('is-copied'));
    el.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') reveal(true); });
    el.addEventListener('pointerleave', () => reveal(false));
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) reveal(true); });
    el.addEventListener('blur', () => reveal(false));
    let timer;
    el.addEventListener('click', async (event) => {
      event.preventDefault();
      try {
        await navigator.clipboard.writeText(el.dataset.copy);
        set(el.classList.contains('is-open'), true);
        status.textContent = 'Email address copied';
        clearTimeout(timer);
        timer = setTimeout(() => {
          set(el.classList.contains('is-open'), false);
          status.textContent = '';
        }, 1600);
      } catch {
        location.href = el.href;
      }
    });
  });

  const play = (video) => {
    const p = video.play();
    if (p) p.catch(() => {});
  };

  // Looping demo videos load and play only near the viewport.
  const videos = document.querySelectorAll('video[data-autoplay]');
  if (reduceMotion) {
    videos.forEach((v) => { v.controls = true; });
  } else if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => (isIntersecting ? play(target) : target.pause()));
    }, { rootMargin: '200px 0px' });
    videos.forEach((v) => io.observe(v));
  } else {
    videos.forEach(play);
  }

  // CarOS prototypes: fade in and play when at least half their height is on screen, fade out
  // and pause otherwise. Height, not area: on phones the stage is far wider than the screen, so
  // half its area is never visible.
  const protos = document.querySelectorAll('.proto');
  const setActive = (el, active) => {
    el.classList.toggle('is-active', active);
    const v = el.querySelector('video');
    if (!v) return;
    if (active && !reduceMotion) play(v);
    else v.pause();
  };
  // On phones the whole car is scaled down until its screen fits the width (CSS zoom keeps the
  // layout in step); at full size only the middle of the screen showed.
  const fitProtos = () => protos.forEach((p) => {
    p.style.zoom = innerWidth < 810 ? Math.min(1, (innerWidth - 32) / 744).toFixed(3) : '';
  });
  if (protos.length) { fitProtos(); addEventListener('resize', fitProtos); }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(({ target, intersectionRect, boundingClientRect }) => {
        setActive(target, intersectionRect.height >= boundingClientRect.height * 0.5);
      });
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
    protos.forEach((p) => io.observe(p));
  } else {
    protos.forEach((p) => setActive(p, true));
  }
  if (reduceMotion) protos.forEach((p) => { const v = p.querySelector('video'); if (v) v.controls = true; });

  // Home rows: a click or tap unfolds a short note under the row, and turns the row's years into
  // its way out (Read → or Visit ↗), on the same line. Open, a row with a case study leads to it,
  // so a second tap goes without moving the finger; a tap on the note folds it. Rows that lead to
  // another site, or nowhere, fold on a second tap.
  // One note open at a time: opening one folds the others.
  const noteRows = [...document.querySelectorAll('button.row[aria-controls]')];
  // A note that would unfold past the screen's bottom (or under the light and dark buttons) brings
  // the page up with it, just enough to show it whole, its row staying in sight. Measured before
  // anything moves: the note's full height, and the row's place once the open note above folds.
  let revealing = 0;
  const stopReveal = () => cancelAnimationFrame(revealing);
  addEventListener('wheel', stopReveal, { passive: true });
  addEventListener('touchstart', stopReveal, { passive: true });
  const reveal = (row, note) => {
    let top = row.getBoundingClientRect().top;
    noteRows.forEach((other) => {
      if (other === row || other.getAttribute('aria-expanded') !== 'true') return;
      if (other.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) {
        top -= document.getElementById(other.getAttribute('aria-controls')).getBoundingClientRect().height;
      }
    });
    const bottom = top + (note.getBoundingClientRect().top - row.getBoundingClientRect().top) + note.firstElementChild.scrollHeight;
    const controls = document.querySelector('.float-controls');
    const edge = (controls ? controls.getBoundingClientRect().top : innerHeight) - 16;
    const by = Math.min(bottom - edge, top - 24);
    if (by <= 0) return;
    stopReveal();
    if (reduceMotion) { scrollBy(0, by); return; }
    const from = scrollY;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 500);
      scrollTo(0, from + by * (1 - (1 - k) ** 3));
      if (k < 1) revealing = requestAnimationFrame(step);
    };
    revealing = requestAnimationFrame(step);
  };
  noteRows.forEach((row) => {
    const go = row.parentElement.querySelector('.row-go:not([target])');
    const note = document.getElementById(row.getAttribute('aria-controls'));
    row.addEventListener('click', () => {
      const open = row.getAttribute('aria-expanded') !== 'true';
      if (!open && go) { go.click(); return; }
      if (open && note) reveal(row, note);
      if (open) noteRows.forEach((other) => { if (other !== row) other.setAttribute('aria-expanded', 'false'); });
      row.setAttribute('aria-expanded', String(open));
    });
    // A tap on the open note itself folds it too.
    note?.addEventListener('click', (event) => {
      if (event.target.closest('a, button') || getSelection().toString()) return;
      row.setAttribute('aria-expanded', 'false');
    });
  });

  // Keyboard, on case studies: left and right arrows go to the previous and next case study,
  // Escape goes home. Ignored with modifier keys, in fields, and while a preview is open.
  if (document.querySelector('.dock, .next')) {
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape' && document.documentElement.classList.contains('show-grid')) return; // Escape hides the grid first
      const go = { ArrowLeft: 'a[rel="prev"]', ArrowRight: 'a[rel="next"]', Escape: '.dock a' }[event.key];
      const link = go && document.querySelector(go);
      if (link) location.href = link.href;
    });
  }

  // Reading ring, on case studies: the Home outline fills with the study's color as the page
  // scrolls (--read, from 0 at the top to 1 at the bottom). The path starts at the top center and
  // runs clockwise around the pill.
  const dock = document.querySelector('.accented .dock');
  if (dock) {
    const ns = 'http://www.w3.org/2000/svg';
    const ring = document.createElementNS(ns, 'svg');
    ring.classList.add('ring');
    ring.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('pathLength', '1');
    ring.append(path);
    dock.append(ring);
    const shape = () => {
      const w = dock.offsetWidth; const h = dock.offsetHeight; const s = 1; const r = h / 2 - s; // half the 2px stroke
      ring.setAttribute('viewBox', `0 0 ${w} ${h}`);
      path.setAttribute('d', `M ${w / 2} ${s} H ${w - h / 2} A ${r} ${r} 0 0 1 ${w - h / 2} ${h - s} H ${h / 2} A ${r} ${r} 0 0 1 ${h / 2} ${s} Z`);
    };
    let queued = false;
    const progress = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      ring.style.setProperty('--read', max > 0 ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : 1);
    };
    shape(); progress();
    document.fonts.ready.then(shape);
    addEventListener('resize', () => { shape(); progress(); });
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(progress); } }, { passive: true });
  }

  // Title capsule, on case studies: as the header scrolls away, its title and logo show in a
  // capsule at the top left, drawn like the Home button below it, in the same order, the logo's tile
  // round. A tap or a click goes back to the top, like the status bar of iOS; Home, at the bottom,
  // goes home.
  const intro = document.querySelector('.accented .intro');
  const introLogo = intro && intro.querySelector('.logo');
  if (introLogo) {
    const h1 = intro.querySelector('h1');
    const capsule = document.createElement('div');
    capsule.className = 'title-capsule';
    capsule.inert = true; // out of reach until it shows
    // Its label names the page, not "Back to top": content blockers hide "Back to top" buttons
    // (by that label, or a back-to-top class), and the title and logo went with it.
    const top = document.createElement('span');
    top.className = 'tc-main';
    top.setAttribute('role', 'button');
    top.tabIndex = 0;
    top.setAttribute('aria-label', `${h1.textContent}, start of the page`);
    const toTop = () => scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    top.addEventListener('click', toTop);
    top.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toTop(); }
    });
    const title = document.createElement('span');
    title.className = 'tc-title';
    title.textContent = h1.textContent;
    const logo = document.createElement('span');
    logo.className = 'tc-logo';
    // A copy of the header's logo, its gradient ids renamed so they stay unique.
    logo.innerHTML = introLogo.outerHTML.replace(/id="([^"]+)"/g, 'id="$1-tc"').replace(/url\(#([^)]+)\)/g, 'url(#$1-tc)');
    top.append(title, logo);
    capsule.append(top);
    document.body.append(capsule);
    // The same progressive blur band as under Back to home, upside down.
    const band = document.querySelector('.fade');
    const topBand = band && band.cloneNode(true);
    if (topBand) { topBand.classList.add('is-top'); document.body.append(topBand); }

    // The handover follows the scroll, like the large titles of iOS, with no timing: it moves with
    // the finger, and back. The header's title rises with the page and stops on the capsule's line,
    // like a sticky header, and the capsule and its blur band come in around it; on phones, where
    // the capsule keeps off the screen's edge, the title also steps 16px in. Then the capsule opens
    // like a drawer and the logo slides out of it. The tagline and the header's logo fade as they
    // pass under it.
    const range = 24;
    let stick = 0; // the scroll where the title reaches the capsule's line
    let stepIn = 0; // how far right of the header's title the capsule's sits
    const measure = () => {
      const cap = capsule.getBoundingClientRect();
      const h = h1.getBoundingClientRect();
      stick = Math.max(0, h.top + scrollY - (cap.top + title.offsetTop));
      stepIn = cap.left + title.offsetLeft - h.left;
      // The capsule first holds the title alone, then opens to the logo.
      capsule.style.setProperty('--narrow', `${capsule.offsetWidth - title.offsetLeft - title.offsetWidth - 16}px`);
    };
    const clamp = (v) => Math.min(1, Math.max(0, v));
    const update = () => {
      let p = clamp((scrollY - stick) / range);
      let q = clamp((scrollY - stick - range) / 24); // then the logo slides out of it
      if (reduceMotion) { p = p < 0.5 ? 0 : 1; q = q < 0.5 ? 0 : 1; }
      const stuck = scrollY > 0 && scrollY >= stick;
      title.style.opacity = stuck ? 1 : 0;
      h1.style.opacity = stuck ? 0 : 1;
      title.style.translate = `${-(1 - p) * stepIn}px 0`;
      capsule.style.setProperty('--p', p);
      capsule.style.setProperty('--q', q);
      intro.style.setProperty('--p', p);
      const t = clamp((scrollY - stick + 4) / 20);
      intro.style.setProperty('--t', t);
      if (topBand) topBand.style.opacity = t; // not over the title before it stops
      const on = p >= 0.5;
      capsule.classList.toggle('is-on', on);
      capsule.inert = !on;
    };
    measure();
    let queuedTitle = false;
    addEventListener('scroll', () => { if (!queuedTitle) { queuedTitle = true; requestAnimationFrame(() => { queuedTitle = false; update(); }); } }, { passive: true });
    addEventListener('resize', () => { measure(); update(); });
    document.fonts.ready.then(() => { measure(); update(); });
    update();
  }

  // Back on a page with rows, the row of the page just left (or the row that links to it)
  // glows for a moment.
  addEventListener('pagehide', () => sessionStorage.setItem('from', location.pathname));
  addEventListener('pageshow', () => {
    const from = sessionStorage.getItem('from');
    sessionStorage.removeItem('from');
    const row = from && from !== location.pathname && document.querySelector(`a.row[href="${from}"], .rows > li:has(> .row-go[href="${from}"]) > .row`);
    if (!row) return;
    row.classList.add('is-return');
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      row.classList.replace('is-return', 'is-returned');
      setTimeout(() => row.classList.remove('is-returned'), 400);
    }, 200)));
  });

  // Home: hovering a row tints the page with a breath of its color.
  const tintRows = document.querySelectorAll('.rows .row');
  if (tintRows.length && matchMedia('(hover: hover)').matches) {
    const root = document.documentElement;
    tintRows.forEach((row) => {
      const color = row.querySelector('.swatch')?.style.getPropertyValue('--swatch');
      if (!color) return;
      row.addEventListener('pointerenter', () => { root.style.setProperty('--tint', color); root.classList.add('is-tinted'); });
      row.addEventListener('pointerleave', () => root.classList.remove('is-tinted'));
    });
  }

  // Grid and appearance. The grid button shows or hides the site's grid, with a note that explains
  // it for a few seconds, then leaves the grid alone; kept for the visit (?grid also shows it). Next to it, a second
  // button switches between light and dark, kept across visits. The inline script in each page's
  // head applies both before the first paint; this only changes them.
  const root = document.documentElement;
  const GRID_NOTE = 'A 6-column grid, 4 on phones, and one typeface in just two sizes and two weights. Inspired by Massimo Vignelli, who built entire systems from a few elements.';
  const store = (area, key, value) => { try { if (value == null) area.removeItem(key); else area.setItem(key, value); } catch {} };
  const gridShown = () => root.classList.contains('show-grid');
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const appearance = () => (root.classList.contains('appearance-dark') ? 'dark' : root.classList.contains('appearance-light') ? 'light' : 'auto');
  const isDark = () => root.classList.contains('theme-dark') || appearance() === 'dark' || (appearance() === 'auto' && systemDark.matches);
  // The browser bars follow the page color, also when the appearance is forced.
  const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
  metas.forEach((m) => { m.dataset.content = m.content; m.dataset.media = m.media; });
  const syncBars = () => metas.forEach((m) => {
    const forced = appearance() !== 'auto';
    m.content = forced ? (isDark() ? '#161616' : '#fdfdfd') : m.dataset.content;
    m.media = forced ? '' : m.dataset.media;
  });
  const applyAppearance = (value) => {
    root.classList.toggle('appearance-light', value === 'light');
    root.classList.toggle('appearance-dark', value === 'dark');
    store(localStorage, 'appearance', value === 'auto' ? null : value);
    syncBars();
    document.dispatchEvent(new Event('appearancechange'));
  };
  systemDark.addEventListener('change', syncBars);

  // Both buttons share one capsule, bottom right, like the Back to home dock.
  const controls = document.createElement('div');
  controls.className = 'float-controls';
  document.body.append(controls);
  const control = (className, icon, first = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `float-toggle ${className}`;
    button.innerHTML = icon;
    if (first) controls.prepend(button); else controls.append(button);
    return button;
  };
  // Columns: a rounded frame cut in three, drawn like the circle next to it.
  const gridButton = control('grid-toggle', '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.17 2.5v11M9.83 2.5v11" stroke="currentColor" stroke-width="1.3"/></svg>');
  gridButton.title = 'Grid (G)';
  gridButton.setAttribute('aria-label', 'Grid');
  const note = document.createElement('p');
  note.className = 'grid-note';
  note.setAttribute('role', 'status');
  document.body.append(note);

  let specs = null;
  const drawSpecs = () => {
    specs?.remove();
    specs = document.createElement('div');
    specs.className = 'specs';
    specs.setAttribute('aria-hidden', 'true');
    const label = (text, css, extra = '') => {
      const el = document.createElement('span');
      el.className = `spec-label ${extra}`;
      el.textContent = text;
      Object.assign(el.style, css);
      specs.append(el);
    };
    const page = document.querySelector('.page');
    const box = page.firstElementChild.getBoundingClientRect();
    label(`${Math.round(box.width)}`, { left: `${box.left + box.width / 2}px`, transform: 'translateX(-50%)' }, 'is-top');
    const n = parseFloat(getComputedStyle(root).getPropertyValue('--gn'));
    const g = parseFloat(getComputedStyle(root).getPropertyValue('--gg'));
    if (n && g) {
      const col = (box.width - (n - 1) * g) / n;
      label(`${Math.round(col)}`, { left: `${box.left + col / 2}px`, transform: 'translateX(-50%)' }, 'is-top');
      label(`${g}`, { left: `${box.left + col + g / 2}px`, transform: 'translateX(-50%)' }, 'is-top');
    }
    // Blocks in reading order: the page's children, and the children of its prose and sections.
    const blocks = [...page.children]
      .flatMap((el) => (el.matches('.prose, section') ? [...el.children] : [el]))
      .filter((el) => el.getClientRects().length && getComputedStyle(el).position !== 'absolute');
    // Redlines in the left margin; on phones the margin is too narrow, so they go just inside it.
    const inside = box.left < 48;
    const x = box.left + scrollX + (inside ? 8 : -12);
    for (let k = 1; k < blocks.length; k++) {
      const a = blocks[k - 1].getBoundingClientRect(); const b = blocks[k].getBoundingClientRect();
      const gap = Math.round(b.top - a.bottom);
      if (gap < 4) continue;
      const top = a.bottom + scrollY;
      const line = document.createElement('span');
      line.className = 'spec-gap';
      Object.assign(line.style, { left: `${x}px`, top: `${top}px`, height: `${gap}px` });
      specs.append(line);
      label(`${gap}`, inside
        ? { left: `${x + 6}px`, top: `${top + gap / 2 - 8}px` }
        : { left: `${x - 6}px`, top: `${top + gap / 2 - 8}px`, transform: 'translateX(-100%)' });
    }
    document.body.append(specs);
  };
  // Turned on, the grid comes with its note for 5 seconds, then shows alone. A page opened with the
  // grid already on (from the page before) shows it without the note.
  let noteTimer = 0;
  const showGrid = (on, explain = true) => {
    root.classList.toggle('show-grid', on);
    store(sessionStorage, 'grid', on ? 'site' : null);
    gridButton.setAttribute('aria-pressed', String(on));
    clearTimeout(noteTimer);
    note.textContent = on && explain ? GRID_NOTE : '';
    note.classList.toggle('is-shown', on && explain);
    if (on && explain) noteTimer = setTimeout(() => note.classList.remove('is-shown'), 5000);
    if (on) drawSpecs(); else { specs?.remove(); specs = null; }
  };
  syncBars();
  if (new URLSearchParams(location.search).has('grid') || gridShown()) {
    const explain = new URLSearchParams(location.search).has('grid');
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => showGrid(true, explain)); else showGrid(true, explain);
  } else gridButton.setAttribute('aria-pressed', 'false');
  gridButton.addEventListener('click', () => showGrid(!gridShown()));
  addEventListener('resize', () => { if (specs) drawSpecs(); });
  addEventListener('load', () => { if (specs) drawSpecs(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && gridShown()) { showGrid(false); return; }
    if (event.key !== 'g' || event.metaKey || event.ctrlKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
    showGrid(!gridShown());
  });

  // Light or dark: a circle half filled, like the Dark Mode button of iOS. The filled half turns
  // to the other side with the theme. Picking what the system already shows goes back to
  // following the system. CarOS has its own dark theme, so no button there.
  if (!root.classList.contains('theme-dark')) {
    const DAY_NIGHT = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.3"/><path class="half" d="M8 1.75a6.25 6.25 0 0 0 0 12.5Z" fill="currentColor"/></svg>';
    const themeButton = control('theme-toggle', DAY_NIGHT, true);
    const labelTheme = () => {
      themeButton.classList.toggle('is-dark', isDark());
      themeButton.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
      themeButton.title = isDark() ? 'Light mode' : 'Dark mode';
    };
    labelTheme();
    // The whole page fades to the other theme in one piece: while .is-theming is on, backgrounds,
    // lines and images share one 0.4s fade (site.css). The text keeps its old colors until the
    // background passes its midpoint, 0.14s in, then switches everywhere at once. The half of the
    // icon turns.
    let themingTimer;
    let holdTimer;
    // Safari 26 fills the areas behind its status bar and toolbar with colors it reads from the
    // page, and missed this change, made by a fade. Once the fade is over, a theme-color that
    // differs for one frame makes it read them all again.
    // Safari reads the color behind its status bar and toolbar from the page. Up top, it missed
    // this change, made by a fade: once the fade is over, a theme-color that differs for one frame
    // makes it read again. At the bottom of case studies it reads the blur band under Home, and only
    // a plain color at the edge follows the theme: a 12px strip of the page color, at its foot.
    const retint = () => {
      metas.forEach((m) => { m.content = `${m.content}fe`; });
      requestAnimationFrame(() => requestAnimationFrame(syncBars));
    };
    if (document.querySelector('body > .fade:not(.is-top)')) {
      const strip = document.createElement('div');
      strip.className = 'edge-strip';
      strip.setAttribute('aria-hidden', 'true');
      document.body.append(strip);
    }
    // Apps built on Safari's engine, like Quiche, paint the area behind the status bar themselves,
    // from the page's top edge, and only follow a theme change there: the same strip along the
    // top, fading with the page.
    const topStrip = document.createElement('div');
    topStrip.className = 'edge-strip is-top';
    topStrip.setAttribute('aria-hidden', 'true');
    document.body.append(topStrip);
    // Test, until one is chosen: both strips hidden, or hidden but shown for a second when the
    // theme changes, so the browser reads their new color. A switch above the light and dark
    // buttons picks one.
    const STRIPS = [['hidden', 'Hidden'], ['pulse', 'Pulse']];
    let stripMode = 'pulse';
    try { stripMode = localStorage.getItem('strip') || 'pulse'; } catch (e) { /* private mode */ }
    if (!STRIPS.some(([v]) => v === stripMode)) stripMode = 'pulse';
    let stripsTimer;
    const stripSwitch = document.createElement('div');
    stripSwitch.className = 'pv-pills strip-switch';
    stripSwitch.setAttribute('role', 'group');
    stripSwitch.setAttribute('aria-label', 'Strip test');
    const setStrip = (mode) => {
      stripMode = mode;
      root.dataset.strip = mode;
      stripSwitch.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    };
    STRIPS.forEach(([value, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.mode = value;
      b.textContent = label;
      b.addEventListener('click', () => {
        setStrip(value);
        try { localStorage.setItem('strip', value); } catch (e) { /* private mode */ }
      });
      stripSwitch.append(b);
    });
    document.body.append(stripSwitch);
    setStrip(stripMode);
    const fade = (update) => {
      clearTimeout(themingTimer);
      clearTimeout(holdTimer);
      root.classList.remove('hold-light-text', 'hold-dark-text');
      const hold = isDark() ? 'hold-dark-text' : 'hold-light-text';
      root.classList.add('is-theming', 'strips-on');
      clearTimeout(stripsTimer);
      stripsTimer = setTimeout(() => root.classList.remove('strips-on'), 1000);
      if (!reduceMotion) root.classList.add(hold);
      update();
      holdTimer = setTimeout(() => root.classList.remove(hold), 140);
      themingTimer = setTimeout(() => { root.classList.remove('is-theming'); retint(); }, 500);
    };
    themeButton.addEventListener('click', () => {
      const target = isDark() ? 'light' : 'dark';
      fade(() => {
        applyAppearance(target === (systemDark.matches ? 'dark' : 'light') ? 'auto' : target);
        labelTheme();
      });
    });
    systemDark.addEventListener('change', labelTheme);
  }

  // Home screenshot: one slide per product (Height, then Dial). They fade from one to the next
  // every 4 seconds, and a click shows the next one at once. The rotation waits while the mouse is
  // over the screenshot, while it is out of view or the tab hidden, and does not run at all with
  // reduced motion.
  const hero = document.querySelector('.hero');
  if (hero) {
    const slides = [...hero.querySelectorAll('.slide')];
    let shown = Math.max(0, slides.findIndex((slide) => slide.classList.contains('is-shown')));
    const show = (index) => {
      slides[shown].classList.remove('is-shown');
      shown = (index + slides.length) % slides.length;
      slides[shown].classList.add('is-shown');
      hero.setAttribute('aria-label', `${slides[shown].dataset.name}. Show ${slides[(shown + 1) % slides.length].dataset.name}`);
    };
    show(shown);
    let timer = 0;
    let inView = true;
    let hovered = false;
    const schedule = () => {
      clearTimeout(timer);
      if (reduceMotion || slides.length < 2 || !inView || hovered || document.hidden) return;
      timer = setTimeout(() => { show(shown + 1); schedule(); }, 4000);
    };
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(); }).observe(hero);
    document.addEventListener('visibilitychange', schedule);
    hero.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { hovered = true; schedule(); } });
    hero.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') { hovered = false; schedule(); } });
    hero.addEventListener('click', () => { show(shown + 1); schedule(); });
    // Decode the other screenshots ahead of their turn, so the fade never shows a blank.
    const warm = () => hero.querySelectorAll('img').forEach((img) => img.decode().catch(() => {}));
    if ('requestIdleCallback' in window) requestIdleCallback(warm); else addEventListener('load', warm);
    // The screenshot leans toward the pointer, up to 3 degrees each way.
    if (matchMedia('(hover: hover)').matches && !reduceMotion) {
      const lean = (name, value) => slides.forEach((slide) => slide.querySelector('.screen, .device').style.setProperty(name, value));
      hero.addEventListener('pointermove', (event) => {
        const box = hero.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width - 0.5;
        const y = (event.clientY - box.top) / box.height - 0.5;
        lean('--ry', `${(x * 6).toFixed(2)}deg`);
        lean('--rx', `${(-y * 6).toFixed(2)}deg`);
      });
      hero.addEventListener('pointerleave', () => { lean('--rx', null); lean('--ry', null); });
    }
  }

  // Full-screen previews: a card with data-preview opens the content of its <template> in a
  // dialog. A click anywhere closes it, except on the toggle buttons. On phones the preview is
  // the same, zoomed down to fit the screen when it is wider or taller.
  const cards = document.querySelectorAll('.card[data-preview]');
  if (!cards.length || !window.HTMLDialogElement) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'preview';
  dialog.autofocus = true; // focus the dialog itself on open, not its first toggle button
  dialog.setAttribute('aria-label', 'Larger view, click anywhere to close');
  const frame = document.createElement('div');
  frame.className = 'preview-frame';
  dialog.append(frame);
  document.body.append(dialog);

  // The card morphs into the preview and back (View Transitions API, where supported).
  const morph = (update) => {
    if (!document.startViewTransition || reduceMotion) return Promise.resolve(update());
    document.documentElement.classList.add('is-morphing'); // the page fades as slowly as a cropped card's veil
    return document.startViewTransition(update).finished.finally(() => document.documentElement.classList.remove('is-morphing'));
  };
  // What travels is the screenshot itself (card image to preview image): same content at both
  // ends, and no shadow in the moving snapshot, so it lands exactly where the preview sits.
  const visual = (root) => (root
    ? [...root.querySelectorAll('video, img:not(.backdrop)')].find((el) => el.getClientRects().length) || root
    : null);
  const previewMain = () => frame.querySelector('.pv-window, .pv-fixed, .pv-phones');
  // A screenshot the card crops (phones cut by its bottom edge) cannot use a View Transition: a
  // snapshot ignores its parent's clipping, so the whole phone would show at the tap.
  const cropped = (el, card) => {
    const a = el.getBoundingClientRect(); const b = card.getBoundingClientRect();
    return a.top < b.top - 1 || a.bottom > b.bottom + 1 || a.left < b.left - 1 || a.right > b.right + 1;
  };
  // Those open from the crop instead: the preview starts inside the card's outline, its screenshot
  // on the card's, and the outline grows to the whole preview, so the rest of the screen shows as
  // it opens. Web Animations on the frame (not zoomed, unlike the preview inside it).
  const ease = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const full = { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)', transformOrigin: '0 0' };
  let flips = [];
  const settle = () => { flips.forEach((a) => a.cancel()); flips = []; frame.style.overflow = ''; };
  const onCard = (card) => {
    const c = card.getBoundingClientRect();
    const a = visual(card).getBoundingClientRect();
    const b = visual(previewMain()).getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    const k = a.width / b.width;
    const x = a.left - f.left - (b.left - f.left) * k;
    const y = a.top - f.top - (b.top - f.top) * k;
    const inset = [c.top - f.top - y, f.width * k - (c.right - f.left - x), f.height * k - (c.bottom - f.top - y), c.left - f.left - x];
    const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
    return {
      transform: `translate(${x}px, ${y}px) scale(${k})`,
      clipPath: `inset(${inset.map((v) => `${(v / k).toFixed(1)}px`).join(' ')} round ${(radius / k).toFixed(1)}px)`,
      transformOrigin: '0 0',
    };
  };
  // The veil (scrim and blur) comes and goes on its own, the blur radius with it: Safari drops a
  // backdrop blur while its element fades, and the blur would then land at once at the end.
  const veil = () => {
    const cs = getComputedStyle(dialog);
    const on = { backgroundColor: cs.backgroundColor };
    const off = { backgroundColor: 'transparent' };
    ['backdropFilter', 'webkitBackdropFilter'].forEach((p) => {
      if (cs[p] && cs[p] !== 'none') { on[p] = cs[p]; off[p] = 'blur(0px)'; }
    });
    return [off, on];
  };
  const startVideos = () => frame.querySelectorAll('video').forEach((v) => {
    if (reduceMotion) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; } else play(v);
  });
  // Phones morph too where View Transitions exist (large windows are no longer shrunk whole on
  // phones, so card and preview show the same thing); elsewhere the preview fades and grows in
  // (CSS), and fades out before closing.
  const phone = matchMedia('(max-width: 809px)');
  const fadeOnly = () => phone.matches && (!document.startViewTransition || reduceMotion);
  let byKeyboard = false;
  let current = null;

  // Hovering or focusing a card builds its preview ahead of the click: the images start loading
  // and decoding, and the click shows nodes that are ready instead of a fresh, empty clone.
  const prepared = new Map();
  const prepare = (card) => {
    if (prepared.has(card)) return;
    // importNode, not cloneNode: a template's content is inert, its images would not load.
    const content = document.importNode(document.getElementById(card.dataset.preview).content, true);
    content.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; img.decode().catch(() => {}); });
    prepared.set(card, content);
  };
  const take = (card) => {
    const content = prepared.get(card) || document.importNode(document.getElementById(card.dataset.preview).content, true);
    prepared.delete(card);
    return content;
  };

  // Zooms the preview down (CSS zoom, so layout and the morph see the real size) when it is
  // wider or taller than the frame: phones, small windows.
  const fit = () => {
    const el = frame.firstElementChild;
    if (!el) return;
    el.style.zoom = '';
    // Phones scroll sideways on small screens: two phones fit side by side (the rest scrolls in),
    // so each one shows at a size that still reads as a set, not one screen blown up.
    const phones = el.matches('.pv-phones') ? [...el.children] : [];
    const width = phones.length
      ? phones.slice(0, 2).reduce((sum, c) => sum + c.offsetWidth, 0) + (phones.length > 1 ? 16 : 0)
      : el.scrollWidth;
    const scale = Math.min(1, frame.clientWidth / width, (frame.clientHeight - 32) / el.offsetHeight);
    if (scale < 1) el.style.zoom = scale.toFixed(3);
    el.style.setProperty('--z', scale < 1 ? scale.toFixed(3) : 1); // labels keep their size
  };
  const show = (card) => {
    frame.replaceChildren(take(card));
    document.documentElement.classList.add('has-preview');
    dialog.showModal();
    fit();
    // Safari ignores autoplay on content cloned from a template: start the videos explicitly.
    startVideos();
  };
  const open = (card) => {
    if (dialog.open) return;
    current = card;
    if (fadeOnly()) { show(card); return; }
    const shot = visual(card);
    if (!reduceMotion && cropped(shot, card)) {
      show(card);
      frame.style.overflow = 'visible';
      flips = [
        frame.animate([onCard(card), full], { duration: 420, easing: ease }),
        frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }),
        dialog.animate(veil(), { duration: 420, easing: 'ease-out' }),
      ];
      flips[0].finished.then(() => { if (!dialog.classList.contains('is-closing')) settle(); }, () => {});
      return;
    }
    let to = null;
    shot.style.viewTransitionName = 'preview';
    morph(() => {
      shot.style.viewTransitionName = '';
      show(card);
      to = visual(previewMain());
      to.style.viewTransitionName = 'preview';
    }).finally(() => { if (to) to.style.viewTransitionName = ''; });
  };
  const close = () => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    if (fadeOnly()) {
      if (reduceMotion) { dialog.close(); return; }
      dialog.classList.add('is-closing');
      setTimeout(() => { dialog.classList.remove('is-closing'); dialog.close(); }, 180);
      return;
    }
    const shot = current && visual(current);
    if (shot && !reduceMotion && cropped(shot, current)) {
      dialog.classList.add('is-closing');
      const done = () => { dialog.classList.remove('is-closing'); dialog.close(); settle(); };
      if (flips[0]?.playState === 'running') {
        // Still opening: play the opening back from where it is.
        flips.forEach((a) => { a.effect.updateTiming({ fill: 'both' }); a.reverse(); });
      } else {
        settle();
        frame.style.overflow = 'visible';
        flips = [
          frame.animate([full, onCard(current)], { duration: 420, easing: ease, fill: 'forwards' }),
          frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 260, easing: 'ease-in', fill: 'forwards' }),
          dialog.animate(veil().reverse(), { duration: 400, delay: 20, easing: 'ease-in-out', fill: 'forwards' }),
        ];
      }
      flips[0].finished.then(done, () => {});
      return;
    }
    const from = visual(previewMain());
    const to = shot;
    if (from) from.style.viewTransitionName = 'preview';
    morph(() => {
      if (from) from.style.viewTransitionName = '';
      dialog.close();
      if (to) to.style.viewTransitionName = 'preview';
    }).finally(() => { if (to) to.style.viewTransitionName = ''; });
  };
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.addEventListener('close', () => {
    // The dialog hands focus back to the card: keep its ring for keyboard users only.
    if (!byKeyboard && document.activeElement === current) current.blur();
    frame.replaceChildren();
    document.documentElement.classList.remove('has-preview');
  });
  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) { close(); return; }
    // Height toggles: pick a version and a view, show the matching screenshot.
    button.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    const state = {};
    frame.querySelectorAll('.pv-toggles [aria-pressed="true"]').forEach((b) => Object.assign(state, b.dataset));
    frame.querySelectorAll('picture[data-view]').forEach((pic) => {
      pic.hidden = !(pic.dataset.version === state.version && pic.dataset.view === state.view);
    });
  });

  cards.forEach((card) => {
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.setAttribute('aria-haspopup', 'dialog');
  });
  addEventListener('resize', () => { if (dialog.open) fit(); });
  cards.forEach((card) => {
    card.addEventListener('pointerenter', () => prepare(card));
    card.addEventListener('focus', () => prepare(card));
    card.addEventListener('click', () => { byKeyboard = false; open(card); });
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); byKeyboard = true; open(card); }
    });
  });
})();
