"""Slice a character sheet of Piou's kids level into transparent WebP images.

The sheet is a 4 x 2 grid on plain magenta (#FF00FF). Usage (from the repo
root, needs Pillow and numpy), names in reading order:
    python scripts/piou_slice.py sheet.jpeg lune ondin braise sylve ...

Writes public/games/piou/assets/characters/<name>.webp (512 x 512).
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public/games/piou/assets/characters"
COLS, ROWS, SIZE = 4, 2, 512
KEY = np.array([255.0, 0.0, 255.0])
# Magenta excess (min(R, B) - G): opaque below LOW, background above HIGH.
LOW, HIGH = 70.0, 235.0


def cut_out(cell):
    rgb = np.asarray(cell, dtype=float)
    excess = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
    alpha = 1 - np.clip((excess - LOW) / (HIGH - LOW), 0, 1)
    # Edges and glows are mixed with the background: take the magenta out.
    safe = np.maximum(alpha, 0.05)[..., None]
    color = np.clip((rgb - (1 - alpha[..., None]) * KEY) / safe, 0, 255)
    # What is left of the pink fringe on half-transparent pixels.
    limit = color[..., 1] + LOW * alpha
    mixed = alpha < 1
    for channel in (0, 2):
        band = color[..., channel]
        band[mixed] = np.minimum(band[mixed], np.maximum(limit, 0)[mixed])
    rgba = np.dstack([color, alpha * 255]).round().astype("uint8")
    return Image.fromarray(rgba, "RGBA")


def main():
    sheet = Image.open(sys.argv[1]).convert("RGB")
    names = sys.argv[2:]
    assert len(names) == COLS * ROWS, "one name per cell"
    OUT.mkdir(parents=True, exist_ok=True)
    w, h = sheet.width / COLS, sheet.height / ROWS
    for i, name in enumerate(names):
        x, y = (i % COLS) * w, (i // COLS) * h
        image = cut_out(sheet.crop((int(x), int(y), int(x + w), int(y + h))))
        solid = image.getchannel("A").point(lambda a: 255 if a > 40 else 0)
        image = image.crop(solid.getbbox())
        side = max(image.size)
        square = Image.new("RGBA", (side, side))
        square.paste(image, ((side - image.width) // 2, (side - image.height) // 2))
        path = OUT / f"{name}.webp"
        square.resize((SIZE, SIZE), Image.LANCZOS).save(path, quality=88)
        print(path.name, image.size, path.stat().st_size)


main()
