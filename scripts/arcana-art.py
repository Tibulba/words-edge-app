#!/usr/bin/env python3
"""
The arcana's pictures, cut out of the cards they were drawn on.

scripts/arcana/*.webp are the cards as they were made: 1024 x 1536, each with its own frame, numeral,
name, reading and earn line drawn into the picture, and no two of those quite alike. The game sets all
of that itself now (ArcanaCard.jsx), the same on every card, so what it needs from each file is the
illustration alone. This writes that to public/assets/arcana/<same name>.webp:

  - the top 1136 rows of the card, at the card's own width and scale, so the picture lies on the coded
    card exactly where it lay on the drawn one (the card puts it at its top left corner, full width);
  - moved up or down a little (DY) so the room between a card's numeral and its name, which differs from
    card to card, lands on the room the coded card leaves;
  - with everything the code now draws taken out: the frame, the corner stars and side rules, the numeral
    and its ornament, and all of it from the name down. What crosses those and is picture (the Towel's
    lightning, the Deadline's clock) stays;
  - levelled, so the older cards' duller ink sits beside the same frame as the newer ones'.

Run from the repo root:  python3 scripts/arcana-art.py [name ...]
"""
import glob
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

SRC = 'scripts/arcana'
OUT = 'public/assets/arcana'
W, H = 1024, 1136          # the picture as shipped: the card's width, its top 1136 rows
ROOM = (138, 1104)         # the coded card's room for the picture: under the numeral's ornament, over the name
SIDE = (40, 984)           # inside every card's frame, old (thin, further in) and new
TOP = 26
FRAME = 30                 # the rows of a drawn card that its own top frame takes
RULES = 70                 # the side rules lie within this of the card's edge
RULE_END = 350             # and above this row of the drawn card
STARS = (78, 150)          # the corner stars and the dots under them: within this of the edge, above this row
NUMERAL = 92               # half the width of the box the numeral and its ornament are taken out of
INK = 226                  # what the brightest red of a picture is brought to
GAIN = 1.3                 # and the most a picture is lifted to get there

# Per card, measured on the drawn card: where the numeral's ornament ends, where the name begins. A third
# number is a narrower RULES, for a picture that comes right up to the rule (the Deadline's first word).
CARDS = {
    'deadline': (151, 1138, 65),
    'fools-cap': (151, 1142),
    'one-above-all': (125, 1110),
    'strength-of-character': (152, 1132),
    'the-asterisk': (147, 1162),
    'the-collector': (135, 1061),
    'the-devils-advocate': (130, 1115),
    'the-devils-dictionary': (149, 1107),
    'the-hanged-word': (140, 1105),
    'the-hierophant': (150, 1138),
    'the-hyphenated-man': (150, 1138),
    'the-last-word': (130, 1114),
    'the-pun': (130, 1112),
    'the-towel': (150, 1140),
    'the-wheel-of-phrase': (152, 1139),
    'the-which': (150, 1177),
    'the-wordsmith': (151, 1139),
}


def cut(name):
    ornament, title, *rest = CARDS[name]
    edge = rest[0] if rest else RULES
    card = np.asarray(Image.open(os.path.join(SRC, f'{name}.webp')).convert('RGB')).astype(np.float32)
    top, bottom = ornament + 6, title - 10              # the picture's room on the drawn card
    dy = round((top + bottom) / 2 - sum(ROOM) / 2)      # and how far that is from the coded card's

    art = np.zeros((H, W, 3), np.float32)
    rows = np.arange(H) + dy
    ok = (rows >= 0) & (rows < card.shape[0])
    art[ok] = card[rows[ok]]

    y, x = np.mgrid[0:H, 0:W]
    keep = (x >= SIDE[0]) & (x <= SIDE[1]) & (y >= TOP) & (y + dy >= FRAME) & (y <= bottom - dy)
    keep &= ~(((x < edge) | (x > W - edge)) & (y + dy < RULE_END))
    keep &= ~(((x < STARS[0]) | (x > W - STARS[0])) & (y + dy < STARS[1]))
    keep &= ~((abs(x - W / 2) <= NUMERAL) & (y < top - dy))
    mask = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
    mask = np.asarray(mask).astype(np.float32) / 255
    # a blur lets through half of what sits on the line: pull the edge in so nothing cut shows as a ghost
    mask = np.clip(mask * 2 - 1, 0, 1)[..., None]

    red = art[..., 0][keep]
    gain = min(GAIN, max(1.0, INK / np.percentile(red, 99.5)))
    art = np.clip((art - 6) * gain, 0, 255) * mask
    Image.fromarray(art.round().astype(np.uint8)).save(os.path.join(OUT, f'{name}.webp'), quality=88, method=6)
    print(f'{name:24s} dy {dy:+3d}  gain {gain:.2f}')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or sorted(CARDS):
        cut(name)
