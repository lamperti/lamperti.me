# lamperti.me

Portfolio of Christophe Lamperti. Plain HTML and CSS with one small script, no framework and no build step. Hosted on GitHub Pages.

## Structure

```
index.html              Home
height/index.html       Height case study    (/height/)
double/index.html       Double case study    (/double/)
microsoft/index.html    Microsoft case study (/microsoft/)
car-os/index.html       CarOS project        (/car-os/)
404.html                Not found page
assets/css/site.css     Shared stylesheet (tokens, layout, cards, dock, effects)
assets/js/site.js       Email copy, videos on screen, CarOS prototypes, home dark mode toggle, previews
assets/media/           Optimized images (AVIF, WebP, PNG/JPEG), original videos (H.264) with WebP posters
favicon.png, og.png     Favicon and social preview image
CNAME                   Custom domain for GitHub Pages
tools/                  One-off scripts (media optimization). Not needed to deploy.
```

`_archive/` holds the Framer export (rendered HTML, original assets, Framer JS, reference screenshots). It is ignored by git on purpose: it is large and contains Framer's runtime code. Keep a backup of it somewhere safe.

## Run locally

```sh
python3 -m http.server 8417
```

Then open http://localhost:8417.

## Editing

Edit the HTML files directly. Each page links `/assets/css/site.css` and `/assets/js/site.js`.

- Text: paragraphs are `<p>` inside `<article class="prose">`; section titles are `<h2>`.
- Media cards: `<figure class="card ...">` with `--h` (desktop height) and `--hm` (mobile height) set inline. Shared pieces are `.window`, `.phones`, `.pair` and `.centered-window`; one-off compositions use a `fig-*` class in `site.css`.
- Images: each `<picture>` lists AVIF and WebP sources and a PNG or JPEG fallback at 1x and 2x of the display width.
- Videos: `<video data-autoplay>` loads and plays only while on screen. With reduced motion, controls are shown instead.
- Previews: a card with `data-preview="preview-x"` opens the `<template id="preview-x">` it contains in a full-screen dialog (desktop only). Edit the preview by editing that template.

To add or replace media, put the originals in `_archive/framerusercontent/`, list them in `tools/build-media.mjs`, then:

```sh
cd tools && npm install && node build-media.mjs
```

Requires Node 20+ and ffmpeg. Images are resized and converted; videos are copied untouched (only the poster frame is generated).

## Effects (measured from the Framer site)

- Hover on media cards that open a preview: scale 1.01, spring (bounce 0.2, 0.4s), zoom-in cursor.
- Previews: open and close instantly, light gray backdrop (rgb 240 at 75%) with a 32px blur, a click anywhere closes. Windows are at most 1120px wide and 80% of the viewport tall. The Height app preview has 2.0/1.0 and Inbox/Spreadsheet toggles.
- Home screenshot: slides 16px up and left on hover (spring, bounce 0.2, 0.3s); a click switches it to dark mode.
- Hover on the Back to home button and experience rows: color or background, spring (bounce 0.2, 0.3s and 0.4s).
- Email pill: copies the address and shows "Copied" for 1s (falls back to `mailto:` without JS).
- CarOS prototypes: fade in and play when 50% visible, fade out and pause when not (spring, bounce 0.2, 1.5s).
- Back to home: a floating button on every case study and the 404, 32px from the bottom (phones: 16px above the browser toolbar, or 21pt above the screen edge, with a progressive blur band behind it on every size). The home page has none: its list is the index.

Springs are sampled into a CSS `linear()` easing (`--spring` in `site.css`).
