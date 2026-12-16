// lamperti.me: the only script. Copies the email address, plays videos while
// they are on screen, activates the CarOS prototypes when half visible,
// switches the home screenshot to dark mode, and opens full-screen previews.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Email pill: copy the address and show "Copied" for one second.
  document.querySelectorAll('[data-copy]').forEach((el) => {
    const label = el.textContent;
    let timer;
    el.addEventListener('click', async (event) => {
      if (!navigator.clipboard) return; // falls back to the mailto: link
      event.preventDefault();
      try {
        await navigator.clipboard.writeText(el.dataset.copy);
        el.textContent = 'Copied';
        el.classList.add('is-copied');
        clearTimeout(timer);
        timer = setTimeout(() => {
          el.textContent = label;
          el.classList.remove('is-copied');
        }, 1000);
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

  // CarOS prototypes: fade in and play when at least half visible, fade out and pause otherwise.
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
      entries.forEach(({ target, intersectionRatio }) => setActive(target, intersectionRatio >= 0.5));
    }, { threshold: [0, 0.5] });
    protos.forEach((p) => io.observe(p));
  } else {
    protos.forEach((p) => setActive(p, true));
  }
  if (reduceMotion) protos.forEach((p) => { const v = p.querySelector('video'); if (v) v.controls = true; });

  // Home screenshot: a click switches it between light and dark mode.
  const hero = document.querySelector('.hero');
  if (hero) {
    hero.addEventListener('click', () => {
      const dark = hero.getAttribute('aria-pressed') !== 'true';
      hero.setAttribute('aria-pressed', String(dark));
      hero.setAttribute('aria-label', `Show the Height screenshot in ${dark ? 'light' : 'dark'} mode`);
    });
  }

  // Full-screen previews, desktop only: a card with data-preview opens the content of its
  // <template> in a dialog. A click anywhere closes it, except on the toggle buttons.
  const cards = document.querySelectorAll('.card[data-preview]');
  if (!cards.length || !window.HTMLDialogElement) return;
  const desktop = matchMedia('(min-width: 810px)');
  const dialog = document.createElement('dialog');
  dialog.className = 'preview';
  dialog.setAttribute('aria-label', 'Larger view, click anywhere to close');
  const frame = document.createElement('div');
  frame.className = 'preview-frame';
  dialog.append(frame);
  document.body.append(dialog);

  const open = (card) => {
    if (!desktop.matches) return;
    frame.replaceChildren(document.getElementById(card.dataset.preview).content.cloneNode(true));
    document.documentElement.classList.add('has-preview');
    dialog.showModal();
    // Safari ignores autoplay on content cloned from a template: start the videos explicitly.
    frame.querySelectorAll('video').forEach((v) => {
      if (reduceMotion) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; } else play(v);
    });
  };
  dialog.addEventListener('close', () => {
    frame.replaceChildren();
    document.documentElement.classList.remove('has-preview');
  });
  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) { dialog.close(); return; }
    // Height toggles: pick a version and a view, show the matching screenshot.
    button.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    const state = {};
    frame.querySelectorAll('.pv-toggles [aria-pressed="true"]').forEach((b) => Object.assign(state, b.dataset));
    frame.querySelectorAll('picture[data-view]').forEach((pic) => {
      pic.hidden = !(pic.dataset.version === state.version && pic.dataset.view === state.view);
    });
  });

  const setInteractive = () => cards.forEach((card) => {
    if (desktop.matches) {
      card.setAttribute('role', 'button');
      card.tabIndex = 0;
      card.setAttribute('aria-haspopup', 'dialog');
    } else {
      card.removeAttribute('role');
      card.removeAttribute('tabindex');
      card.removeAttribute('aria-haspopup');
    }
  });
  setInteractive();
  desktop.addEventListener('change', () => { setInteractive(); if (!desktop.matches && dialog.open) dialog.close(); });
  cards.forEach((card) => {
    card.addEventListener('click', () => open(card));
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(card); }
    });
  });
})();
