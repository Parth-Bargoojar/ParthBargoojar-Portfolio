"""Turns the green-screen poses in ../avatar-source into the layered avatar.

Output (src/assets/avatar), all on one shared canvas so the layers stack exactly:
  jacket.webp        mask of the jacket; CSS paints it with var(--signal)
  body.webp          everything below the collar, shared by all poses
  head-<pose>.webp   everything above it, one per pose
  mini-<face>.webp   small faces for the nav button, with mini-jacket.webp as their mask
Jacket pixels in body/head are stored as see-through black (the shading only),
so the jacket follows the Bull/Bear colour without a second set of images.

Run from portfolio/:  python tools/build-avatar.py      (needs Pillow and numpy)
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '../avatar-source')
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else 'src/assets/avatar')
POSES = ['neutral', 'left', 'right', 'happy', 'surprised', 'sleepy', 'worried']
CROP = (225, 222, 1590, 2272)   # source px; also cuts off the corner mark
WIDTH = 840
SEAM = 1480                     # source y: below the collar, above the pockets
OVERLAP = 48                    # output px where head and body blend
PAPER = np.array([243, 241, 236], float)


def load(name):
    return np.asarray(Image.open(SRC / f'{name}.png').convert('RGB')).astype(float)


def grey(mask, size=None):
    im = Image.fromarray((np.clip(mask, 0, 1) * 255).round().astype(np.uint8))
    return im


def blur(mask, r):
    return np.asarray(grey(mask).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255


def grow(mask, px):
    return np.asarray(grey(mask).filter(ImageFilter.MaxFilter(px * 2 + 1))) > 127


def key(rgb):
    """Alpha from the green screen, with the green removed from edge pixels."""
    g = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
    a = 1 - np.clip(g / 245, 0, 1)
    a = np.clip((a - 0.06) / 0.88, 0, 1)
    out = (rgb - (1 - a)[..., None] * np.array([0, 254, 1.])) / np.maximum(a, 0.05)[..., None]
    out[..., 1] = np.where(a < 1, np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2])), out[..., 1])
    return np.clip(out, 0, 255), a


def jacket_of(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    red = (r > 110) & (g < r * 0.36) & (b < r * 0.3)
    red[:1130] = False                       # nothing above the collar is jacket
    near = grow(red, 7)
    return near & ((g < r * 0.5) | (rgb.max(-1) < 80))


def skin_of(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return (r > 150) & (g > r * 0.42) & (g < r * 0.85) & (b > r * 0.2)


def resize(premult):
    h = round((CROP[3] - CROP[1]) * WIDTH / (CROP[2] - CROP[0]))
    chans = [Image.fromarray(premult[..., i].astype(np.float32)).resize((WIDTH, h), Image.LANCZOS) for i in range(4)]
    a = np.clip(np.asarray(chans[3]), 0, 1)
    rgb = np.stack([np.asarray(c) for c in chans[:3]], -1) / np.maximum(a, 1e-3)[..., None]
    return np.dstack([np.clip(rgb, 0, 255), a * 255]).round().astype(np.uint8)


def crop(x):
    return x[CROP[1]:CROP[3], CROP[0]:CROP[2]]


MINI = (98, 0, 738, 760)        # crop of the finished canvas: hair to collar
MINI_WIDTH = 192


def small(rgba):
    x0, y0, x1, y1 = MINI
    x = rgba[y0:y1, x0:x1].astype(np.float32) / 255
    size = (MINI_WIDTH, round((y1 - y0) * MINI_WIDTH / (x1 - x0)))
    premult = np.dstack([x[..., :3] * x[..., 3:], x[..., 3]])
    ch = [np.asarray(Image.fromarray(premult[..., i]).resize(size, Image.LANCZOS)) for i in range(4)]
    a = np.clip(ch[3], 0, 1)
    rgb = np.stack(ch[:3], -1) / np.maximum(a, 1e-3)[..., None]
    return Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255).round().astype(np.uint8))


def minis():
    read = lambda n: np.asarray(Image.open(OUT / f'{n}.webp').convert('RGBA')).astype(float)
    happy, neutral = read('head-happy'), read('head-neutral')
    # The happy pose winks. Opening that eye with the neutral one gives the plain smile.
    patch = np.zeros(happy.shape[:2])
    patch[360:410, 284:404] = 1
    patch = blur(patch, 3)[..., None]
    faces = {'smile': happy * (1 - patch) + neutral * patch, 'wink': happy, 'worried': read('head-worried'), 'jacket': read('jacket')}
    for name, img in faces.items():
        small(img).save(OUT / f'mini-{name}.webp', quality=76, alpha_quality=80, method=6)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    base = load('neutral')
    jacket = jacket_of(base)
    scale = WIDTH / (CROP[2] - CROP[0])
    seam = round((SEAM - CROP[1]) * scale)

    for pose in POSES:
        src = load(pose)
        own = jacket_of(src)
        # Where a turned chin covers the collar, the skin stays in front of it.
        cloth = jacket & grow(own, 2) & ~skin_of(src)
        cloth[SEAM - 20:] = jacket[SEAM - 20:]
        keep = cloth | (own & ~jacket)
        keep[SEAM - 20:] = True              # body always comes from the neutral pose
        src[keep] = base[keep]
        rgb, a = key(src)
        a[:, :CROP[0]] = 0
        a[:, CROP[2]:] = 0

        # Jacket: keep only its shading, as black with alpha.
        ink = np.where(cloth, a * (1 - np.clip(rgb[..., 0] / 255, 0, 1)), a)
        rgb = np.where(cloth[..., None], 0, rgb)

        # Cream sticker edge, so dark hair and outlines survive on a dark page.
        ring = np.clip((blur(a, 8) - 0.06) / 0.05, 0, 1)
        ring = np.where(cloth, 0, ring * (1 - a))
        alpha = ink + ring
        premult = np.dstack([rgb * ink[..., None] + PAPER * ring[..., None], alpha])
        img = resize(crop(premult))

        opts = dict(quality=72, alpha_quality=85, method=6)
        # In the shared rows the see-through shading is split between the layers:
        # (1-a)^w * (1-a)^(1-w) = 1-a, so together they give the original shade
        # and neither layer ends in a visible edge, whatever size it is drawn at.
        w = np.linspace(1, 0, OVERLAP + 2)[1:-1, None]
        clear = 1 - img[seam:seam + OVERLAP, :, 3] / 255.0
        head = img[:seam + OVERLAP].copy()
        head[seam:, :, 3] = np.round(255 * (1 - clear ** w))
        Image.fromarray(head).save(OUT / f'head-{pose}.webp', **opts)
        if pose == 'neutral':
            body = img[seam:].copy()
            body[:OVERLAP, :, 3] = np.round(255 * (1 - clear ** (1 - w)))
            Image.fromarray(body).save(OUT / 'body.webp', **opts)
            full = img.shape[0]

    m = grey(crop(jacket.astype(float))).resize((WIDTH, full), Image.LANCZOS)
    mask = Image.new('RGBA', m.size, (0, 0, 0, 0))
    mask.putalpha(m)
    mask.save(OUT / 'jacket.webp', quality=60, alpha_quality=90, method=6)

    minis()
    print(f'canvas {WIDTH}x{full}, head 0-{seam + OVERLAP}, body {seam}-{full}')
    for f in sorted(OUT.glob('*.webp')):
        print(f'{f.name:22} {f.stat().st_size / 1024:6.1f} KB')


main()
