#!/usr/bin/env python3
"""
The share image for Words Edge (public/og.jpg, 1200 x 630): what a link to the game shows in a
message or a post. It is the home screen as it stands: the haze, the crystal ball and the pixel
wordmark, laid out for a card. Nothing is written on it; the link carries the words.

The three layers in scripts/og/ are the home screen's own canvases, caught from the running game
(in the browser console: `document.querySelectorAll('canvas')`, in page order haze, ball, wordmark,
each saved with toDataURL). Catch them again if the ball or the wordmark is redrawn, then:

    python3 scripts/og-image.py
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'scripts', 'og')
OUT = os.path.join(ROOT, 'public', 'og.jpg')
W, H = 1200, 630
SCALE = 2          # whole numbers only: every game pixel stays a square
FOOT = 34          # from the foot of the wordmark to the bottom edge
OVERLAP = 21       # game pixels the wordmark is pulled up into the ball's base, as on the home screen


def layer(name):
    return Image.open(os.path.join(SRC, f'{name}.png')).convert('RGBA')


def main():
    haze, ball, logo = layer('haze'), layer('ball'), layer('logo')
    ball = ball.resize((ball.width * SCALE, ball.height * SCALE), Image.NEAREST)
    logo = logo.resize((logo.width * SCALE, logo.height * SCALE), Image.NEAREST)
    # ball over wordmark, centred; the empty sky above the glass runs off the top
    ly = H - FOOT - logo.height
    by = ly + OVERLAP * SCALE - ball.height
    out = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    # the haze fills the width and stands on the bottom edge, which keeps the ball in its bright middle
    haze = haze.resize((W, round(haze.height * W / haze.width)), Image.NEAREST)
    out.alpha_composite(haze, (0, H - haze.height))
    out.alpha_composite(ball, ((W - ball.width) // 2, by))
    out.alpha_composite(logo, ((W - logo.width) // 2, ly))
    out.convert('RGB').save(OUT, 'JPEG', quality=86, optimize=True, progressive=True)
    print(OUT, os.path.getsize(OUT) // 1024, 'KB')


if __name__ == '__main__':
    main()
