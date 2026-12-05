#!/usr/bin/env python3
"""Ikoner (512 och 180 px) för Lyssna och slå: ett bildkort på en matta med ljudvågor."""
import math
import os
from PIL import Image, ImageDraw

OUT = '/opt/data/workspace/enzos-spel/spel/lyssnaochsla'
S = 512
BG1 = (250, 240, 219)
BG2 = (232, 211, 171)
KORT = (255, 253, 247)
KANT = (201, 169, 120)
MINT = (79, 174, 148)
MINT_D = (58, 137, 115)
CORAL = (239, 128, 100)
CORAL_D = (201, 85, 63)
GUL = (247, 201, 72)
INK = (63, 58, 52)

img = Image.new('RGB', (S, S), BG1)
d = ImageDraw.Draw(img)
for y in range(S):
    t = y / S
    c = tuple(int(BG1[i] + (BG2[i] - BG1[i]) * t) for i in range(3))
    d.line([(0, y), (S, y)], fill=c)

# matta: vågräta band
for y in range(0, S, 26):
    d.line([(0, y), (S, y)], fill=(224, 202, 164), width=2)

# skugga + kort på sned
card = Image.new('RGBA', (S, S), (0, 0, 0, 0))
cd = ImageDraw.Draw(card)
x0, y0, x1, y1 = S * 0.20, S * 0.18, S * 0.80, S * 0.84
cd.rounded_rectangle([x0 + 8, y0 + 12, x1 + 8, y1 + 12], radius=S * 0.06, fill=(120, 95, 60, 70))
cd.rounded_rectangle([x0, y0, x1, y1], radius=S * 0.06, fill=KORT, outline=KANT, width=8)
card = card.rotate(-5, resample=Image.BICUBIC, center=(S // 2, S // 2))
img.paste(card, (0, 0), card)
d = ImageDraw.Draw(img)

# bollen på kortet
cx, cy, r = S * 0.50, S * 0.46, S * 0.19
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=CORAL, outline=CORAL_D, width=6)
d.rectangle([cx - r, cy - r * 0.22, cx + r, cy + r * 0.18], fill=KORT)
d.rectangle([cx - r, cy + r * 0.44, cx + r, cy + r * 0.66], fill=KORT)
d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=CORAL_D, width=6)
d.ellipse([cx - r * 0.55, cy - r * 0.60, cx - r * 0.10, cy - r * 0.25], fill=(255, 220, 210))

# ljudvågor uppe till vänster
for i, rr in enumerate([S * 0.055, S * 0.095, S * 0.135]):
    bb = [S * 0.10 - rr, S * 0.16 - rr, S * 0.10 + rr, S * 0.16 + rr]
    d.arc(bb, start=-55, end=55, fill=MINT_D if i % 2 == 0 else MINT, width=int(S * 0.020))
d.ellipse([S * 0.045, S * 0.115, S * 0.115, S * 0.205], fill=MINT_D)

# en liten stjärna: rätt svar
sx, sy, sr = S * 0.79, S * 0.20, S * 0.085
pts = []
for i in range(10):
    rad = sr if i % 2 == 0 else sr * 0.46
    a = -math.pi / 2 + i * math.pi / 5
    pts.append((sx + math.cos(a) * rad, sy + math.sin(a) * rad))
d.polygon(pts, fill=GUL, outline=(223, 166, 22))

img.save(os.path.join(OUT, 'icon-512.png'))
img.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'icon-180.png'))
print('ikoner klara')
