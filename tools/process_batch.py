#!/usr/bin/env python3
"""
Cut AI watercolour renders into transparent stamps.
Usage: python3 tools/process_batch.py b1

The matte is hero_cutout: it floods the background in from the border through
paper-coloured pixels, so anything enclosed by the drawing — pale snow, white
ice, bare parchment highlights — survives at full opacity. Earlier mattes
(luminance_cutout, paper_key_cutout) asked how pale a pixel was, which made
sunlit stone translucent and let the map show through the artwork.
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from cutout_ai import hero_cutout, trim_and_fit
from PIL import Image, ImageDraw

batch = sys.argv[1] if len(sys.argv) > 1 else "b1"
root = os.path.join(os.path.dirname(__file__), "..", "assets", "ai", batch)
out = os.path.join(root, "cut")
os.makedirs(out, exist_ok=True)

names = sorted(f[:-8] for f in os.listdir(root) if f.endswith("-raw.png"))
board = Image.new("RGBA", (5 * 200, ((len(names) + 4) // 5) * 200 + 20), (239, 227, 194, 255))
d = ImageDraw.Draw(board)

report = []
for i, n in enumerate(names):
    im = Image.open(os.path.join(root, f"{n}-raw.png"))
    cut = hero_cutout(im)
    big = trim_and_fit(cut, 256)
    big.save(os.path.join(out, f"{n}-256.png"))
    trim_and_fit(cut, 128).save(os.path.join(out, f"{n}-128.png"))
    a = big.split()[3]
    px = a.load(); w, h = big.size
    opaque = sum(1 for y in range(h) for x in range(w) if px[x, y] > 40)
    bbox = a.getbbox()
    bw, bh = (bbox[2] - bbox[0]), (bbox[3] - bbox[1]) if bbox else (1, 1)
    fill = opaque / (bw * bh)
    verdict = "OK" if fill < 0.9 else "BOX? redo"
    report.append((n, fill, verdict))
    x, y = (i % 5) * 200, (i // 5) * 200
    board.alpha_composite(big.resize((150, 150), Image.LANCZOS), (x + 25, y + 20))
    d.text((x + 8, y + 178), n, fill=(60, 45, 30, 255))

board.convert("RGB").save(os.path.join(os.path.dirname(__file__), "..", "tests", "results", f"batch-{batch}.png"))
for n, f, v in report:
    print(f"{n:12} fill {f*100:5.1f}%  {v}")
print(f"{len(names)} stamps -> assets/ai/{batch}/cut/")
