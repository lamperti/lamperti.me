// One-off media pipeline. Not needed to deploy: its output in assets/media/ is committed.
// Reads the originals from _archive/framerusercontent/ and writes optimized files.
//   cd tools && npm install && node build-media.mjs
// Requires ffmpeg on PATH (poster frames only: videos are copied untouched).
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, '_archive/framerusercontent');
const out = path.join(root, 'assets/media');
fs.mkdirSync(out, { recursive: true });

// name: [source file, CSS display widths (desktop and mobile), fallback format, optional crop]
// Each display width is generated at 1x and 2x (capped at the source width).
// The largest widths serve the full-screen previews (1120px windows, 312px and 360px phones).
const images = {
  'home-hero': ['images/dDS0NiXPR5UPEgbIQ1pEQ8sGY.png', [740], 'png', { left: 0, top: 0, width: 1480, height: 680 }],
  'home-hero-dark': ['images/pcZtxWRxemAqjsAFCjpTaqzXc.png', [740], 'png', { left: 0, top: 0, width: 1480, height: 680 }],
  'height-inbox': ['images/dDS0NiXPR5UPEgbIQ1pEQ8sGY.png', [787, 1120], 'png'],
  // Height preview toggles: 2.0 Inbox is height-inbox above.
  'height-spreadsheet': ['images/5cseVxgGFuU1XThEOTDMwihI2jg.png', [1120], 'png'],
  'height-v1-inbox': ['images/nFtHckBYLeZRWSGxZqsQljKI32k.png', [1120], 'png'],
  'height-v1-spreadsheet': ['images/EdtQ3nUahG1mR1COBAHBqGM3gY.png', [1120], 'png'],
  'height-logo': ['images/YOoag5822vFUgqK0IhsUp5nLbhg.png', [48], 'png'],
  'height-backdrop': ['images/yycoWiywVqwYVG8qkhivAidtyGQ.jpg', [1030, 600], 'jpg'],
  'height-discard-dialog': ['images/Mg46mSQqZCqBkOfmVvzQ0HhyB88.png', [339], 'png'],
  'height-sidebar': ['images/deBnJMeZAdvVSTsavuhxOOd7t8.png', [1196], 'png'],
  'height-buttons': ['images/cyXBwQkQoyjkJL4v3nt4Zfc0qY.png', [180], 'png'],
  'height-menu': ['images/hFtlGGuTuZLZH4d88J8LUEgR0.png', [269], 'png'],
  'height-app-icons': ['images/6tpPy0xOP7BCMueNq8pLq2pmcnw.png', [365], 'png'],
  'double-logo': ['images/5HdEU5eeidFYkRQ1AyZDOhupzs.png', [48], 'png'],
  'double-home': ['images/L3sZIgrQ66Q1pJLQ0Y5EskTjcz8.png', [155, 127, 312], 'png'],
  'double-chat': ['images/gVWYczK8zVSsJEEqW7DazHbEM.png', [155, 127, 312], 'png'],
  'double-voice': ['images/Ljzej25GnoS1zZMKgzfaoi7zL4.png', [276, 111, 312], 'png'],
  'double-rating': ['images/YnF4PYde6dvuT1EzyhrjAcBELrE.png', [276, 111, 312], 'png'],
  'double-dashboard': ['images/iAomLqC1QMKNOa8n4Tk3mwLytQ.png', [592, 262, 1120], 'png'],
  'double-matching': ['images/EaTKpOjzrQcMLa6b08Df4gBlM.png', [592, 262, 1120], 'png'],
  'car-dashboard': ['images/6TVvgBK3xXLbpEYU46lA3gI1JIU.png', [1104], 'png'],
  'microsoft-logo': ['images/OeOZJbFN8d3tKCUsEbYtzxs0.png', [48], 'png'],
  'outlook-inbox': ['images/M00SRhmjih5gqWNWIZiQtX3Ops.png', [276, 155, 111, 312], 'png'],
  'outlook-calendar': ['images/wgPBHd49NM6zcpmm7c9R2NTTHI.png', [276, 155, 111, 312], 'png'],
  'outlook-ios11-search': ['images/s7wF8M1REpGCXTPoUYlO9F4XDek.png', [155, 312], 'png'],
  'outlook-merge-1': ['images/bqWU9oukANXfneQN1v0I62ry1s.png', [179, 131, 360], 'png'],
  'outlook-merge-2': ['images/l6GcLTJW7OEgaBO5owdSo4V7c5M.png', [179, 131, 360], 'png'],
  'outlook-email-1': ['images/cnSqUrry6WmlpX1muN4uPjgnY.png', [179, 360], 'png'],
  'outlook-email-2': ['images/NCLTiTGl7gv6pMUtDW2VB9Jmub0.png', [179, 360], 'png'],
  'outlook-email-3': ['images/nsZt8Z0IYVmH9LbXS6jwDhIO4.png', [179, 360], 'png'],
  'outlook-android-1': ['images/dYkviw97YCWENwVKaeKZBNzfxGE.png', [179, 360], 'png'],
  'outlook-android-2': ['images/xhknfYOCfUm6wHbd8SAFntqEA.png', [179, 360], 'png'],
  'outlook-android-3': ['images/rrbzJSsDT0W6waGxjMiYvd7P8.png', [179, 360], 'png'],
  'outlook-hub-1': ['images/ncq1RGJrzkcgAjkIT9hBnlz2sq4.png', [179, 360], 'png'],
  'outlook-hub-2': ['images/tw6SEj74pCsEMhsiS5hh0PcrRo.png', [179, 360], 'png'],
  'outlook-hub-3': ['images/KA73hsRxnXyQqV7g4qvAHVqEQ.png', [179, 360], 'png'],
  'outlook-kit-screens': ['images/acrfJUPvPVkMNdO2IraA0wr3w0.png', [605, 524], 'png'],
  'outlook-kit-components': ['images/9JM86d98LpggmUfv6pCsnB0Sdg.png', [740], 'png'],
};

// name: [source] (copied as is, plus a poster frame)
const videos = {
  'height-copilot': ['assets/SFd5SuqdWsGwpOxWln0oFvGyFY8.mp4'],
  'height-side-by-side': ['assets/uAgzUgI2FyCRbvEZwPS7sTHCQ.mp4'],
  'height-subtasks': ['assets/ODQYuAROJtmdyQUxopKwC8BLAo.mp4'],
  'height-scanning': ['assets/ERArTNSj5IZ3HZ9TLBBK5qUo.mp4'],
  'height-autofill': ['assets/CTlZ27YiNSm9Z6CUoPLzmTFk5NM.mp4'],
  'height-customization': ['assets/s6Cjde4NCMzkK5Y9w0U9vjEVeQ.mp4'],
  'double-transitions': ['assets/ufWq76ekWKhBYV5Kvx8MBkJbk.mp4'],
  'car-dual-tasking': ['assets/gZny5yIk97EIqbp4zxh47QXyE.mp4'],
  'car-charging': ['assets/aRxPtGkRdNq770LEMxBrtrL0.mp4'],
  'car-lunch-stop': ['assets/NbU3y4rUK6Ds5hassyqcwGej4.mp4'],
};

const manifest = {};
for (const [name, [file, displays, fallback, crop]] of Object.entries(images)) {
  const base = () => (crop ? sharp(path.join(src, file)).extract(crop) : sharp(path.join(src, file)));
  const { width: natural, height: natH } = crop ? { width: crop.width, height: crop.height } : await sharp(path.join(src, file)).metadata();
  const widths = [...new Set(displays.flatMap((d) => [d, d * 2]).map((w) => Math.min(Math.round(w), natural)))].sort((a, b) => a - b);
  for (const w of widths) {
    if (fs.existsSync(`${out}/${name}-${w}.avif`) && !process.env.FORCE) continue;
    const img = () => base().resize({ width: w, withoutEnlargement: true });
    await img().avif({ quality: 60, effort: 6, chromaSubsampling: fallback === 'png' ? '4:4:4' : '4:2:0' }).toFile(`${out}/${name}-${w}.avif`);
    await img().webp({ quality: 82, effort: 6, smartSubsample: true }).toFile(`${out}/${name}-${w}.webp`);
    if (fallback === 'jpg') await img().jpeg({ quality: 80, mozjpeg: true }).toFile(`${out}/${name}-${w}.jpg`);
    else await img().png({ compressionLevel: 9, palette: false }).toFile(`${out}/${name}-${w}.png`);
  }
  manifest[name] = { widths, fallback, ratio: +(natural / natH).toFixed(4), width: natural, height: natH };
  console.log('img', name, widths.join(','));
}

for (const [name, [file]] of Object.entries(videos)) {
  const input = path.join(src, file);
  const mp4 = `${out}/${name}.mp4`;
  // Framer's originals are already H.264, video only, with the index at the front: copy them byte for byte, no quality loss.
  fs.copyFileSync(input, mp4);
  const frame = execFileSync('ffmpeg', ['-v', 'error', '-i', mp4, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { maxBuffer: 64 * 1024 * 1024 });
  await sharp(frame).webp({ quality: 90, effort: 6 }).toFile(`${out}/${name}-poster.webp`);
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', mp4]).toString().trim().split(',').map(Number);
  manifest[name] = { video: true, width: w, height: h };
  console.log('vid', name, w, h, (fs.statSync(input).size / 1e6).toFixed(1) + 'MB ->', (fs.statSync(mp4).size / 1e6).toFixed(1) + 'MB');
}

// Favicon and touch icon from the original 32px portrait favicon.
fs.copyFileSync(path.join(src, 'images/X9EnZjXHYsWC6ijmIXbGycFmsw.png'), path.join(root, 'favicon.png'));
fs.writeFileSync(path.join(import.meta.dirname, 'media-manifest.json'), JSON.stringify(manifest, null, 1));
