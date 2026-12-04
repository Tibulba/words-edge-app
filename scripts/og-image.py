#!/usr/bin/env python3
"""
The share image for Words Edge (public/og.png, 1200 x 630): what a link to the game shows in a
message or a post. It is the gate: the eye, open, on black, over the pixel wordmark. Nothing is
written on it; the link carries the words.

The two layers in scripts/og/ are the game's own canvases, caught from the running game with
toDataURL: the eye from the gate (the 72 x 44 canvas of components/GateEye.jsx, on a frame where
it looks straight out) and the wordmark from the home screen (components/WordsEdgeLogo.jsx).
Catch them again if either is redrawn, then:

    python3 scripts/og-image.py

A PNG, not a JPEG: flat red on black is what JPEG smears, and as a PNG it is a few kilobytes.
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'scripts', 'og')
OUT = os.path.join(ROOT, 'public', 'og.png')
W, H = 1200, 630
EYE, LOGO = 6, 2   # whole numbers only: every game pixel stays a square
GAP = 16           # between the eye's canvas and the wordmark's


def layer(name, scale):
    im = Image.open(os.path.join(SRC, f'{name}.png')).convert('RGBA')
    return im, lambda i: i.resize((i.width * scale, i.height * scale), Image.NEAREST)


def main():
    eye, up = layer('eye', EYE)
    # The eye's canvas is a near-black box. Outside the lid (and its one-pixel breath of glow) it
    # should be nothing at all, so the card is one black, not a box on a blacker one.
    for corner in [(0, 0), (eye.width - 1, 0), (0, eye.height - 1), (eye.width - 1, eye.height - 1)]:
        ImageDraw.floodfill(eye, corner, (0, 0, 0, 0), thresh=0)
    eye = up(eye)
    logo, up = layer('logo', LOGO)
    logo = up(logo)
    top = (H - (eye.height + GAP + logo.height)) // 2
    out = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    out.alpha_composite(eye, ((W - eye.width) // 2, top))
    out.alpha_composite(logo, ((W - logo.width) // 2, top + eye.height + GAP))
    out.convert('RGB').quantize(colors=64, method=Image.MEDIANCUT, dither=Image.NONE).save(OUT, 'PNG', optimize=True)
    print(OUT, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    main()
