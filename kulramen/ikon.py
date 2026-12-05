#!/usr/bin/env python3
"""Ikon till Kulramen: en kulramsrad med fem röda och fem vita kulor."""
from PIL import Image, ImageDraw

S = 512
CREAM = (255, 250, 243)
BG1 = (246, 241, 222)
BG2 = (231, 220, 192)
WOOD = (176, 122, 66)
WOOD_D = (126, 83, 39)
WOOD_L = (211, 162, 105)
RED = (217, 88, 79)
RED_D = (168, 63, 56)
WHITE = (255, 250, 243)
WHITE_D = (205, 191, 165)
WIRE = (123, 106, 82)


def main():
    img = Image.new('RGB', (S, S), BG1)
    d = ImageDraw.Draw(img)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(BG1[i] + (BG2[i] - BG1[i]) * t) for i in range(3)))

    # ram
    d.rounded_rectangle([40, 96, 78, 416], 16, fill=WOOD)
    d.rounded_rectangle([434, 96, 472, 416], 16, fill=WOOD)
    d.rounded_rectangle([46, 104, 62, 408], 8, fill=WOOD_L)
    d.rounded_rectangle([450, 104, 466, 408], 8, fill=WOOD_L)

    for cy in (206, 306):
        d.rounded_rectangle([60, cy - 5, 452, cy + 5], 5, fill=WIRE)
        for i in range(10):
            cx = 96 + i * 36
            r = 21
            col = RED if i < 5 else WHITE
            edge = RED_D if i < 5 else WHITE_D
            d.ellipse([cx - r - 2, cy - r + 3, cx + r + 2, cy + r + 5], fill=(214, 202, 176))
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=edge, width=3)
            d.ellipse([cx - r * 0.55, cy - r * 0.62, cx - r * 0.10, cy - r * 0.20], fill=(255, 255, 255))
            d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(120, 104, 82))

    img.save('icon-512.png')
    img.resize((180, 180), Image.LANCZOS).save('icon-180.png')
    print('ikoner skrivna')


if __name__ == '__main__':
    main()
