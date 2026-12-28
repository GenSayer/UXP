#!/usr/bin/env python3
"""Artwork for the Darkside website: masthead, icons and 88x31 buttons.

Uses the moon and night sky from Darkside's branding renderer so the site
matches the program. Run: art.py <site-dir>
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "application", "palemoon", "branding", "darkside", "art"))
import render  # noqa: E402

ADV_BOLD = render.FONT_BOLD
ADV_REG = render.FONT_REG
# Silkscreen TTFs (OFL), e.g. converted from the @fontsource/silkscreen package
FONTS = os.environ.get("SILKSCREEN_DIR", os.path.join(HERE, "fonts"))
PIXEL = os.path.join(FONTS, "silkscreen-400.ttf")
PIXEL_BOLD = os.path.join(FONTS, "silkscreen-700.ttf")
SANS_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"

CREAM = (232, 226, 200, 255)
WHITE = (236, 240, 255, 255)
SOFT = (170, 182, 220, 255)


def sky(w, h, seed=3, stars=None, sheen=True):
    y, x = np.mgrid[0:h, 0:w]
    t = y / max(h - 1, 1)
    top = np.array([0.08, 0.11, 0.26])
    bot = np.array([0.01, 0.02, 0.07])
    img = top[None, None, :] * (1 - t[..., None]) + bot[None, None, :] * t[..., None]
    if sheen:
        img = img + 0.05 * np.exp(-((x / w - y / h * 0.6 - 0.15) ** 2) / 0.02)[..., None]
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(seed)
    n = stars if stars is not None else int(w * h / 900)
    for _ in range(n):
        sx, sy = int(rng.integers(0, w)), int(rng.integers(0, h))
        v = int(rng.uniform(80, 240))
        d.point((sx, sy), fill=(v, v, min(255, v + 25), 255))
    return im


def shadowed_text(img, xy, text, font, fill, blur=2, offset=(1, 1)):
    layer = Image.new("RGBA", img.size)
    ImageDraw.Draw(layer).text(xy, text, font=font, fill=fill)
    sh = np.asarray(layer.filter(ImageFilter.GaussianBlur(blur))).copy()
    sh[..., :3] = 0
    img.alpha_composite(Image.fromarray(sh), offset)
    img.alpha_composite(layer)


def masthead(w=760, h=100):
    img = sky(w, h, seed=11)
    m = render.moon(260, phase=0.06, light_angle=160)
    img.alpha_composite(m, (w - 205, -70))
    shadowed_text(img, (78, 16), "Darkside", ImageFont.truetype(ADV_BOLD, 44), WHITE, blur=3, offset=(2, 2))
    shadowed_text(img, (81, 70), "internet suite for Windows 95, 98, Me and NT", ImageFont.truetype(ADV_REG, 14), SOFT)
    logo = render.moon(56, light_angle=200)
    img.alpha_composite(logo, (14, 22))
    return img.convert("RGB")


def bevel(d, w, h, light, dark):
    d.line([(0, 0), (w - 1, 0)], fill=light)
    d.line([(0, 0), (0, h - 1)], fill=light)
    d.line([(0, h - 1), (w - 1, h - 1)], fill=dark)
    d.line([(w - 1, 0), (w - 1, h - 1)], fill=dark)


def pixel_text(d, xy, text, size=8, bold=False, fill=(255, 255, 255), anchor="la"):
    f = ImageFont.truetype(PIXEL_BOLD if bold else PIXEL, size)
    d.fontmode = "1"
    d.text(xy, text, font=f, fill=fill, anchor=anchor)


def sans_text(d, xy, text, size, bold=True, fill=(255, 255, 255), anchor="la", aa=False):
    f = ImageFont.truetype(SANS_BOLD if bold else SANS, size)
    d.fontmode = "L" if aa else "1"
    d.text(xy, text, font=f, fill=fill, anchor=anchor)


def to_gif(img):
    return img.convert("RGB").quantize(colors=64, method=Image.MEDIANCUT, dither=Image.NONE)


def button_get():
    """Dark button: moon, DARKSIDE, GET IT FREE."""
    w, h = 88, 31
    img = sky(w, h, seed=5, stars=14, sheen=False)
    img.alpha_composite(render.moon(26, phase=0.2, light_angle=200, glow=False), (3, 3))
    d = ImageDraw.Draw(img)
    pixel_text(d, (32, 6), "DARKSIDE", size=8, bold=True, fill=(240, 242, 255))
    pixel_text(d, (32, 17), "GET IT FREE", size=8, fill=CREAM[:3])
    bevel(d, w, h, (120, 134, 190), (5, 7, 18))
    return img


def button_best():
    """'best viewed with Darkside' in the wordmark face."""
    w, h = 88, 31
    img = sky(w, h, seed=8, stars=10, sheen=False)
    img.alpha_composite(render.moon(30, phase=0.1, light_angle=160, glow=False), (76, -12))
    d = ImageDraw.Draw(img)
    sans_text(d, (6, 3), "best viewed with", 9, bold=False, fill=SOFT[:3])
    layer = Image.new("RGBA", img.size)
    ld = ImageDraw.Draw(layer)
    ld.text((5, 13), "Darkside", font=ImageFont.truetype(ADV_BOLD, 14), fill=WHITE)
    img.alpha_composite(layer)
    bevel(d, w, h, (120, 134, 190), (5, 7, 18))
    return img


def button_win9x():
    """Darkside for Windows 98 / Me."""
    w, h = 88, 31
    img = Image.new("RGBA", (w, h), (0, 0, 0, 255))
    top = sky(w, 20, seed=2, stars=8, sheen=False)
    img.alpha_composite(top, (0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 20, w, h], fill=(198, 204, 222))
    d.line([(0, 20), (w, 20)], fill=(70, 84, 140))
    img.alpha_composite(render.moon(16, phase=0.3, light_angle=200, glow=False), (4, 2))
    layer = Image.new("RGBA", img.size)
    ImageDraw.Draw(layer).text((23, 2), "Darkside", font=ImageFont.truetype(ADV_BOLD, 13), fill=WHITE)
    img.alpha_composite(layer)
    pixel_text(d, (44, 22), "FOR WIN 9X/NT", size=8, fill=(20, 30, 72), anchor="mt")
    bevel(d, w, h, (150, 160, 200), (5, 7, 18))
    return img


def button_light():
    """Light silver button for pages with light backgrounds."""
    w, h = 88, 31
    y = np.linspace(0, 1, h)[:, None]
    g = (np.array([238, 240, 246]) * (1 - y[..., None]) + np.array([188, 194, 212]) * y[..., None])
    g = np.repeat(g, w, axis=1)
    img = Image.fromarray(g.astype(np.uint8), "RGB").convert("RGBA")
    img.alpha_composite(render.moon(25, phase=0.2, light_angle=200, glow=False), (4, 3))
    d = ImageDraw.Draw(img)
    layer = Image.new("RGBA", img.size)
    ImageDraw.Draw(layer).text((32, 3), "Darkside", font=ImageFont.truetype(ADV_BOLD, 13), fill=(16, 24, 64, 255))
    img.alpha_composite(layer)
    pixel_text(d, (33, 19), "INTERNET", size=8, fill=(60, 70, 110))
    bevel(d, w, h, (255, 255, 255), (90, 98, 128))
    return img


def button_anim():
    """Animated: the crescent brightens while the text cycles."""
    w, h = 88, 31
    lines = ["INTERNET", "MAIL+NEWS", "IRC CHAT", "98 AND ME", "GET IT FREE"]
    base = sky(w, h, seed=21, stars=12, sheen=False)
    frames, durations = [], []
    for i, b in enumerate(lines):
        a = "DARKSIDE"
        for phase, dur in ((0.16, 700), (0.24, 700)):
            img = base.copy()
            img.alpha_composite(render.moon(26, phase=phase, light_angle=200, glow=False), (3, 3))
            d = ImageDraw.Draw(img)
            pixel_text(d, (32, 6), a, size=8, bold=True, fill=(240, 242, 255))
            pixel_text(d, (32, 17), b, size=8, fill=CREAM[:3])
            bevel(d, w, h, (120, 134, 190), (5, 7, 18))
            frames.append(to_gif(img))
            durations.append(dur)
    return frames, durations


def brick():
    """80x15 micro button: DARKSIDE | 35."""
    w, h = 80, 15
    img = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w - 1, h - 1], outline=(150, 156, 180))
    d.rectangle([1, 1, 49, h - 2], fill=(20, 30, 72))
    d.rectangle([51, 1, w - 2, h - 2], fill=(214, 206, 168))
    pixel_text(d, (25, 4), "DARKSIDE", size=8, fill=(240, 242, 255), anchor="ma")
    pixel_text(d, (65, 4), "35.0", size=8, fill=(20, 30, 72), anchor="ma")
    return img


def download_banner(w=168, h=50):
    img = sky(w, h, seed=17, stars=24)
    img.alpha_composite(render.moon(38, light_angle=200), (5, 6))
    shadowed_text(img, (48, 6), "Download", ImageFont.truetype(ADV_BOLD, 17), WHITE)
    shadowed_text(img, (49, 28), "Darkside 35 \u00b7 free", ImageFont.truetype(ADV_REG, 11), CREAM)
    d = ImageDraw.Draw(img)
    bevel(d, w, h, (120, 134, 190), (5, 7, 18))
    return img.convert("RGB")


def main():
    out = sys.argv[1]
    imgs = os.path.join(out, "images")
    btn = os.path.join(out, "buttons")
    os.makedirs(imgs, exist_ok=True)
    os.makedirs(btn, exist_ok=True)
    masthead().save(os.path.join(imgs, "masthead.png"), optimize=False)
    download_banner().save(os.path.join(imgs, "download.png"))
    for s in (16, 24, 32, 48, 64, 128):
        render.moon(s, light_angle=200).save(os.path.join(imgs, "moon%d.png" % s))
    to_gif(button_get()).save(os.path.join(btn, "darkside-88x31.gif"))
    to_gif(button_best()).save(os.path.join(btn, "darkside-best-88x31.gif"))
    to_gif(button_win9x()).save(os.path.join(btn, "darkside-win9x-88x31.gif"))
    to_gif(button_light()).save(os.path.join(btn, "darkside-light-88x31.gif"))
    frames, durs = button_anim()
    frames[0].save(os.path.join(btn, "darkside-anim-88x31.gif"), save_all=True,
                   append_images=frames[1:], duration=durs, loop=0, disposal=1)
    brick().quantize(colors=16, dither=Image.NONE).save(os.path.join(btn, "darkside-80x15.gif"))


if __name__ == "__main__":
    main()


def extras(out):
    imgs = os.path.join(out, "images")
    # page background: dim starfield tile
    tile = Image.new("RGB", (160, 160), (16, 22, 50))
    td = ImageDraw.Draw(tile)
    rng = np.random.default_rng(31)
    for _ in range(18):
        v = int(rng.uniform(60, 170))
        td.point((int(rng.integers(0, 160)), int(rng.integers(0, 160))), fill=(v, v, min(255, v + 25)))
    tile.save(os.path.join(imgs, "bg.png"))
    # bar gradients
    def grad(h, a, b, path, w=4):
        y = np.linspace(0, 1, h)[:, None, None]
        g = np.array(a)[None, None, :] * (1 - y) + np.array(b)[None, None, :] * y
        Image.fromarray(np.repeat(g, w, axis=1).astype(np.uint8), "RGB").save(path)
    grad(22, (78, 96, 160), (28, 40, 86), os.path.join(imgs, "navbar.png"))
    grad(17, (60, 78, 140), (27, 39, 84), os.path.join(imgs, "boxbar.png"))
    # column background so the sidebar colour runs the full height
    col = Image.new("RGB", (760, 4), (255, 255, 255))
    d = ImageDraw.Draw(col)
    d.rectangle([0, 0, 187, 3], fill=(228, 232, 241))
    d.line([(188, 0), (188, 3)], fill=(185, 193, 214))
    col.save(os.path.join(imgs, "sidebar.png"))
    # download panel art
    p = sky(220, 90, seed=41, stars=24, sheen=False)
    p.alpha_composite(render.moon(150, phase=0.07, light_angle=160), (110, -40))
    a = np.asarray(p).copy()
    fade = np.clip(np.linspace(-0.4, 1.2, 220), 0, 1)[None, :]
    base = np.array([13, 20, 48])[None, None, :]
    a[..., :3] = (a[..., :3] * fade[..., None] + base * (1 - fade[..., None])).astype(np.uint8)
    Image.fromarray(a).convert("RGB").save(os.path.join(imgs, "dlpanel.png"))


if __name__ == "__main__" and len(sys.argv) > 2 and sys.argv[2] == "extras":
    extras(sys.argv[1])
