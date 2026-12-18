// lamperti.me: the only script. Copies the email address, asks before leaving the
// site, plays videos while they are on screen, activates the CarOS prototypes when half visible,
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

  // Rows with a note: a click or tap unfolds the line under the row, another folds it.
  document.querySelectorAll('button.row[aria-controls]').forEach((row) => {
    row.addEventListener('click', () => row.setAttribute('aria-expanded', String(row.getAttribute('aria-expanded') !== 'true')));
  });

  // External rows: the first click or tap arms the row (its years give way to "Open <site>"),
  // the second opens the site. Elsewhere, Escape or leaving the row puts it back. Keyboard and
  // modified clicks (new tab, new window) open straight away: they are already deliberate.
  const disarm = () => document.querySelectorAll('.row.is-armed').forEach((a) => a.classList.remove('is-armed'));
  const outbound = document.querySelectorAll('a.row[target="_blank"]');
  outbound.forEach((a) => {
    a.addEventListener('click', (event) => {
      const deliberate = event.detail === 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
      if (deliberate || a.classList.contains('is-armed')) { disarm(); return; }
      event.preventDefault();
      disarm();
      // Measured before arming: the rule is clipped (no layout) to end 10px before the
      // "Open <site>" label; where the label would reach the role (phones), the role steps aside.
      // Its left edge never moves, so the cut holds whatever the hover does to its length.
      const label = a.querySelector('.go-open').getBoundingClientRect();
      const rule = a.querySelector('.rule').getBoundingClientRect();
      const role = a.querySelector('.role').getBoundingClientRect();
      a.style.setProperty('--rule-keep', `${Math.max(0, label.left - 10 - rule.left).toFixed(1)}px`);
      a.classList.toggle('is-tight', label.left - 10 < role.right);
      a.classList.add('is-armed');
    });
    a.addEventListener('mouseleave', () => a.classList.remove('is-armed'));
  });
  if (outbound.length) {
    document.addEventListener('click', (event) => { if (!event.target.closest('.row.is-armed')) disarm(); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') disarm(); });
    addEventListener('pageshow', disarm); // coming back from the other tab or the app
  }

  // Keyboard, on case studies: left and right arrows go to the previous and next case study,
  // Escape goes home. Ignored with modifier keys, in fields, and while a preview is open.
  if (document.querySelector('.title-home, .next')) {
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
      const go = { ArrowLeft: 'a[rel="prev"]', ArrowRight: 'a[rel="next"]', Escape: '.title-home' }[event.key];
      const link = go && document.querySelector(go);
      if (link) location.href = link.href;
    });
  }

  // Reading ring, on case studies: the Back to home outline fills with the study's color as
  // the page scrolls. The path starts at the top center and runs clockwise around the pill.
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
      const w = dock.offsetWidth; const h = dock.offsetHeight; const s = 0.75; const r = h / 2 - s;
      ring.setAttribute('viewBox', `0 0 ${w} ${h}`);
      path.setAttribute('d', `M ${w / 2} ${s} H ${w - h / 2} A ${r} ${r} 0 0 1 ${w - h / 2} ${h - s} H ${h / 2} A ${r} ${r} 0 0 1 ${h / 2} ${s} Z`);
    };
    let queued = false;
    const progress = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      ring.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : 1);
    };
    shape(); progress();
    document.fonts.ready.then(shape);
    addEventListener('resize', () => { shape(); progress(); });
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(progress); } }, { passive: true });
  }

  // Back on a page with rows, the row of the page just left glows for a moment.
  addEventListener('pagehide', () => sessionStorage.setItem('from', location.pathname));
  addEventListener('pageshow', () => {
    const from = sessionStorage.getItem('from');
    sessionStorage.removeItem('from');
    const row = from && from !== location.pathname && document.querySelector(`a.row[href="${from}"]`);
    if (!row) return;
    row.classList.add('is-return');
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      row.classList.replace('is-return', 'is-returned');
      setTimeout(() => row.classList.remove('is-returned'), 400);
    }, 200)));
  });

  // Home: hovering a row tints the page with a breath of its color.
  const tintRows = document.querySelectorAll('.rows a.row');
  if (tintRows.length && matchMedia('(hover: hover)').matches) {
    const root = document.documentElement;
    tintRows.forEach((row) => {
      const color = row.querySelector('.swatch')?.style.getPropertyValue('--swatch');
      if (!color) return;
      row.addEventListener('pointerenter', () => { root.style.setProperty('--tint', color); root.classList.add('is-tinted'); });
      row.addEventListener('pointerleave', () => root.classList.remove('is-tinted'));
    });
  }

  // Layout B is the default (class in the HTML); ?layout=a or the A | B switch tries the
  // one-column layout for the visit.
  const layoutParam = new URLSearchParams(location.search).get('layout');
  if (layoutParam) sessionStorage.setItem('layout', layoutParam);
  document.documentElement.classList.toggle('layout-b', sessionStorage.getItem('layout') !== 'a');

  // Layout grid: G or the small button shows the column, the 8px rhythm and redline labels
  // measuring the real gaps between blocks, like a Figma spec.
  const gridButton = document.createElement('button');
  gridButton.type = 'button';
  gridButton.className = 'grid-toggle';
  gridButton.title = 'Layout grid (G)';
  gridButton.setAttribute('aria-label', 'Show the layout grid');
  gridButton.setAttribute('aria-pressed', 'false');
  gridButton.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h11v11h-11zM6.17 2.5v11M9.83 2.5v11M2.5 8h11" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
  document.body.append(gridButton);
  // With the grid shown, A | B switches between the one-column layout and the 6-column trial.
  const layoutSwitch = document.createElement('div');
  layoutSwitch.className = 'layout-switch';
  layoutSwitch.setAttribute('role', 'group');
  layoutSwitch.setAttribute('aria-label', 'Layout');
  layoutSwitch.innerHTML = '<button type="button" data-layout="a" title="One column">A</button><button type="button" data-layout="b" title="Six columns">B</button>';
  document.body.append(layoutSwitch);
  const syncSwitch = () => layoutSwitch.querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-pressed', String((b.dataset.layout === 'b') === document.documentElement.classList.contains('layout-b')));
  });
  syncSwitch();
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
    if (document.documentElement.classList.contains('layout-b')) {
      const narrow = innerWidth < 810; const n = narrow ? 4 : 6; const g = narrow ? 16 : 24;
      const col = (box.width - (n - 1) * g) / n;
      label(`${Math.round(col)}`, { left: `${box.left + col / 2}px`, transform: 'translateX(-50%)' }, 'is-top');
      label(`${g}`, { left: `${box.left + col + g / 2}px`, transform: 'translateX(-50%)' }, 'is-top');
    }
    // Blocks in reading order: the page's children, and the children of its prose and sections.
    const blocks = [...page.children]
      .flatMap((el) => (el.matches('.prose, section') ? [...el.children] : [el]))
      .filter((el) => el.getClientRects().length && getComputedStyle(el).position !== 'absolute');
    const x = box.left + scrollX - 12;
    for (let k = 1; k < blocks.length; k++) {
      const a = blocks[k - 1].getBoundingClientRect(); const b = blocks[k].getBoundingClientRect();
      const gap = Math.round(b.top - a.bottom);
      if (gap < 4) continue;
      const top = a.bottom + scrollY;
      const line = document.createElement('span');
      line.className = 'spec-gap';
      Object.assign(line.style, { left: `${x}px`, top: `${top}px`, height: `${gap}px` });
      specs.append(line);
      label(`${gap}`, { left: `${x - 6}px`, top: `${top + gap / 2 - 8}px`, transform: 'translateX(-100%)' });
    }
    document.body.append(specs);
  };
  const setGrid = (on) => {
    document.documentElement.classList.toggle('show-grid', on);
    gridButton.setAttribute('aria-pressed', String(on));
    gridButton.setAttribute('aria-label', on ? 'Hide the layout grid' : 'Show the layout grid');
    if (on) drawSpecs(); else { specs?.remove(); specs = null; }
  };
  layoutSwitch.addEventListener('click', (event) => {
    const choice = event.target.closest('button')?.dataset.layout;
    if (!choice) return;
    sessionStorage.setItem('layout', choice);
    document.documentElement.classList.toggle('layout-b', choice === 'b');
    syncSwitch();
    requestAnimationFrame(() => { if (specs) drawSpecs(); });
  });
  gridButton.addEventListener('click', () => setGrid(!document.documentElement.classList.contains('show-grid')));
  addEventListener('resize', () => { if (specs) drawSpecs(); });
  addEventListener('load', () => { if (specs) drawSpecs(); });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'g' || event.metaKey || event.ctrlKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
    setGrid(!document.documentElement.classList.contains('show-grid'));
  });

  // Home screenshot: a click switches it between light and dark mode.
  const hero = document.querySelector('.hero');
  if (hero) {
    // The screenshot starts in the page's own mode; pressed shows the other one.
    const pageDark = matchMedia('(prefers-color-scheme: dark)');
    const label = () => {
      const showsDark = (hero.getAttribute('aria-pressed') === 'true') !== pageDark.matches;
      hero.setAttribute('aria-label', `Show the Height screenshot in ${showsDark ? 'light' : 'dark'} mode`);
    };
    label();
    pageDark.addEventListener('change', label);
    // Decode the hidden screenshot ahead of the click, so the switch is instant.
    const warm = () => hero.querySelectorAll('img').forEach((img) => img.decode().catch(() => {}));
    hero.addEventListener('pointerenter', warm, { once: true });
    hero.addEventListener('focus', warm, { once: true });
    // The screenshot leans toward the pointer, up to 3 degrees each way.
    const screen = hero.querySelector('.screen');
    if (matchMedia('(hover: hover)').matches && !reduceMotion) {
      hero.addEventListener('pointermove', (event) => {
        const box = hero.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width - 0.5;
        const y = (event.clientY - box.top) / box.height - 0.5;
        screen.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`);
        screen.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`);
      });
      hero.addEventListener('pointerleave', () => { screen.style.removeProperty('--rx'); screen.style.removeProperty('--ry'); });
    }
    hero.addEventListener('click', () => {
      hero.setAttribute('aria-pressed', String(hero.getAttribute('aria-pressed') !== 'true'));
      label();
    });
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
  const morph = (update) => (document.startViewTransition && !reduceMotion
    ? document.startViewTransition(update).finished
    : Promise.resolve(update()));
  // What travels is the screenshot itself (card image to preview image): same content at both
  // ends, and no shadow in the moving snapshot, so it lands exactly where the preview sits.
  const visual = (root) => (root
    ? [...root.querySelectorAll('video, img:not(.backdrop)')].find((el) => el.getClientRects().length) || root
    : null);
  const previewMain = () => frame.querySelector('.pv-window, .pv-fixed, .pv-phones');
  // On phones the card crops its image harder than the preview shows it, so no morph can be
  // clean: the preview simply fades and grows in (CSS), and fades out before closing.
  const phone = matchMedia('(max-width: 809px)');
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
    // Phones scroll sideways on small screens: only one phone has to fit.
    const width = el.matches('.pv-phones') ? Math.max(...[...el.children].map((c) => c.offsetWidth)) : el.scrollWidth;
    const scale = Math.min(1, frame.clientWidth / width, (frame.clientHeight - 32) / el.offsetHeight);
    if (scale < 1) el.style.zoom = scale.toFixed(3);
  };
  const open = (card) => {
    if (dialog.open) return;
    current = card;
    if (phone.matches) {
      frame.replaceChildren(take(card));
      document.documentElement.classList.add('has-preview');
      dialog.showModal();
      fit();
      frame.querySelectorAll('video').forEach((v) => {
        if (reduceMotion) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; } else play(v);
      });
      return;
    }
    const from = visual(card);
    let to = null;
    from.style.viewTransitionName = 'preview';
    morph(() => {
      from.style.viewTransitionName = '';
      frame.replaceChildren(take(card));
      document.documentElement.classList.add('has-preview');
      dialog.showModal();
      fit();
      to = visual(previewMain());
      to.style.viewTransitionName = 'preview';
      // Safari ignores autoplay on content cloned from a template: start the videos explicitly.
      frame.querySelectorAll('video').forEach((v) => {
        if (reduceMotion) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; } else play(v);
      });
    }).finally(() => { if (to) to.style.viewTransitionName = ''; });
  };
  const close = () => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    if (phone.matches) {
      if (reduceMotion) { dialog.close(); return; }
      dialog.classList.add('is-closing');
      setTimeout(() => { dialog.classList.remove('is-closing'); dialog.close(); }, 180);
      return;
    }
    const from = visual(previewMain());
    const to = current && visual(current);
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
