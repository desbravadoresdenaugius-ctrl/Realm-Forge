#!/usr/bin/env python3
"""
Builds the full-pack contact sheet: every stamp in the kit, AI version where it
exists and the kit version where it does not, so gaps are visible rather than
hidden. Also prints a coverage line.

    python3 tools/make_pack_board.py [out.png]
"""
import json
import os
import sys

from PIL import Image, ImageDraw

BASE = os.path.join(os.path.dirname(__file__), "..")
PAPER = (239, 227, 194, 255)
INK = (74, 55, 38, 255)
MUTED = (140, 118, 92, 255)
PDF = (168, 66, 52, 255)


def kit_names():
    with open(os.path.join(BASE, "sprites", "atlas.json")) as fh:
        frames = json.load(fh)["frames"]
    names = sorted(set(frames) if isinstance(frames, list) else frames.keys())
    return names


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        BASE, "tests", "results", "35-pack-final.png")

    names = kit_names()
    ai_dir = os.path.join(BASE, "sprites", "ai")
    ai = {f[:-4] for f in os.listdir(ai_dir)
          if f.endswith(".png") and not f.endswith("-128.png")}

    cols, cell, pad = 9, 132, 8
    rows = (len(names) + cols - 1) // cols
    usable = [n for n in names if n in ai]
    missing = [n for n in names if n not in ai]

    head = 54
    board = Image.new("RGBA",
                      (cols * cell + pad * 2,
                       head + rows * (cell + 16) + pad),
                      PAPER)
    d = ImageDraw.Draw(board)
    d.text((pad + 2, 8), "WATERCOLOUR PACK", fill=INK)
    d.text((pad + 2, 24),
           f"{len(usable)} of {len(names)} stamps migrated"
           + (f"  ·  still kit: {', '.join(missing)}" if missing else "  ·  complete"),
           fill=MUTED)

    for i, name in enumerate(names):
        col, row = i % cols, i // cols
        x = pad + col * cell
        y = head + row * (cell + 16)
        if name in ai:
            src = os.path.join(ai_dir, name + ".png")
            border = None
        else:
            src = os.path.join(BASE, "sprites", name + ".png")
            border = PDF
        try:
            im = Image.open(src).convert("RGBA").resize((cell - 14, cell - 14),
                                                        Image.LANCZOS)
        except FileNotFoundError:
            continue
        board.alpha_composite(im, (x + 7, y))
        label = name if border is None else name + " *"
        d.text((x + 6, y + cell - 8), label,
               fill=MUTED if border is None else PDF)
        if border:
            d.rectangle([x + 2, y - 4, x + cell - 4, y + cell + 8],
                        outline=border)

    board.convert("RGB").save(out)
    print(f"{len(usable)}/{len(names)} migrated  ->  {out}")
    if missing:
        print("still on the kit:", ", ".join(missing))


if __name__ == "__main__":
    main()
