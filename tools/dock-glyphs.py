"""Cut the Height and Double logos out of their app tiles for the dock icons.

Reads the originals from _archive/framerusercontent/images and writes, at 96px:
  assets/media/dock-height.png       Height loops in color, transparent background
  assets/media/dock-height-mask.png  same shape, used as a CSS mask (monochrome)
  assets/media/dock-double-mask.png  Double "D", used as a CSS mask (gray or purple)
The Outlook and Home icons are inline SVG in each page's dock.
Run: python3 tools/dock-glyphs.py (needs Pillow and NumPy).
"""
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent
src = root / '_archive/framerusercontent/images'
out = root / 'assets/media'


def load(name):
    a = np.asarray(Image.open(src / name).convert('RGBA')).astype(float)
    return a[..., :3], a[..., 3] / 255


def save(rgb, alpha, name, size=96):
    im = Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 1) * 255]).astype(np.uint8))
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    w, h = im.size
    side = max(w, h)
    square = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    square.paste(im, ((side - w) // 2, (side - h) // 2))
    square.resize((size, size), Image.LANCZOS).save(out / name)


# Height: bright loops on a near-black tile. Keep the inner 80% to drop the tile's edge.
rgb, tile = load('YOoag5822vFUgqK0IhsUp5nLbhg.png')
h, w = tile.shape
yy, xx = np.mgrid[:h, :w]
inner = (abs(xx - w / 2) < w * 0.40) & (abs(yy - h / 2) < h * 0.40)
alpha = np.clip((rgb.max(-1) - 70) / 70, 0, 1) * tile * inner
color = np.clip(rgb / np.maximum(alpha[..., None], 1e-3), 0, 255)  # un-premultiply against black
save(color, alpha, 'dock-height.png')
save(np.zeros_like(rgb), alpha, 'dock-height-mask.png')

# Double: white "D" on a purple tile.
rgb, tile = load('5HdEU5eeidFYkRQ1AyZDOhupzs.png')
low = rgb.min(-1)
purple = np.median(rgb[(tile > 0.9) & (low < 150)], axis=0)
alpha = np.clip((low - purple.min() - 20) / (255 - purple.min() - 40), 0, 1) * tile
save(np.zeros_like(rgb), alpha, 'dock-double-mask.png')
