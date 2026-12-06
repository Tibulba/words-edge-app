#!/usr/bin/env python3
"""
The share image for Words Edge (public/og.png, 1200 x 630): what a link to the game shows in a
message or a post. The gate's eye, open, over the pixel wordmark, large; behind them the home
screen's haze, faded. Nothing is written on it; the link carries the words.

The three layers in scripts/og/ are the game's own canvases, caught from the running game with
toDataURL: the eye from the gate (the 72 x 44 canvas of components/GateEye.jsx, on a frame where
it looks straight out), the wordmark (components/WordsEdgeLogo.jsx) and the haze behind the
crystal ball (the backdrop canvas of components/CrystalBall.jsx) from the home screen.
Catch them again if any is redrawn, then:

    python3 scripts/og-image.py
"""
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'scripts', 'og')
OUT = os.path.join(ROOT, 'public', 'og.png')
W, H = 1200, 630
EYE, LOGO, HAZE = 5, 3, 2   # screen pixels to a game pixel; whole numbers, so every one stays a square
GAP = 28                    # between the eye and the wordmark
LEVEL = 0.6                 # the haze at its brightest, as a share of how it burns on the home screen
REACH = (540, 400)          # how far from its middle the haze lasts, across and down, before it is black
STEPS = 8                   # it goes out in flat steps, not a gradient: a screenprint, like the game


def layer(name):
    return Image.open(os.path.join(SRC, f'{name}.png')).convert('RGBA')


def ink(im):
    """Cropped to what is drawn."""
    return im.crop(im.getchannel('A').getbbox())


def up(im, scale):
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def backdrop(focus):
    """The haze, laid across the card on its own coarse grid and faded: dimmed, and let go to
    black toward the edges, so the eye and the wordmark are what burn."""
    haze = layer('haze').convert('RGB')
    cols, rows = math.ceil(W / HAZE), math.ceil(H / HAZE)
    grid = Image.new('RGB', (cols, rows), (0, 0, 0))
    grid.paste(haze, ((cols - haze.width) // 2, (rows - haze.height) // 2))
    px = grid.load()
    fx, fy = focus[0] / HAZE, focus[1] / HAZE
    rx, ry = REACH[0] / HAZE, REACH[1] / HAZE
    for y in range(rows):
        for x in range(cols):
            k = max(0.0, 1 - ((x - fx) / rx) ** 2 - ((y - fy) / ry) ** 2)
            k = round(k ** 0.8 * STEPS) / STEPS * LEVEL
            r, g, b = px[x, y]
            px[x, y] = (round(r * k), round(g * k), round(b * k))
    return up(grid, HAZE).crop((0, 0, W, H))


def main():
    eye = layer('eye')
    # The eye's canvas is a near-black box. Outside the lid (and its one-pixel breath of glow) it
    # should be nothing at all, so the haze shows round the eye and not round a box.
    for corner in [(0, 0), (eye.width - 1, 0), (0, eye.height - 1), (eye.width - 1, eye.height - 1)]:
        ImageDraw.floodfill(eye, corner, (0, 0, 0, 0), thresh=0)
    eye, logo = up(ink(eye), EYE), up(ink(layer('logo')), LOGO)
    top = (H - (eye.height + GAP + logo.height)) // 2
    out = backdrop((W / 2, H / 2)).convert('RGBA')
    out.alpha_composite(eye, ((W - eye.width) // 2, top))
    out.alpha_composite(logo, ((W - logo.width) // 2, top + eye.height + GAP))
    out.convert('RGB').quantize(colors=96, method=Image.MEDIANCUT, dither=Image.NONE).save(OUT, 'PNG', optimize=True)
    print(OUT, os.path.getsize(OUT) // 1024, 'KB')


if __name__ == '__main__':
    main()
