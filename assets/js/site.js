// lamperti.me: the only script. Copies the email address, plays videos while
// they are on screen, and activates the CarOS prototypes when half visible.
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
})();
