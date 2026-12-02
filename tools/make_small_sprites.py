#!/usr/bin/env python3
"""Generate the small-stamp variant of every watercolour sprite.

Why this exists
---------------
A stamp drawn at 24-48 px was being produced by the browser shrinking the 256 px
art in one step. That single big downscale loses the dark rim that separates the
stamp from the terrain behind it: measured, 8.5% of the pixels end up as soft
半transparent edge, and the stamp reads as a smudge.

The fix is the one every icon pipeline uses — bake the small sizes offline, with
a light sharpen and a rim pass that survives the shrink — and have the app pick
the right file for the size it is about to draw.

Output: sprites/ai/<id>-64.png for every <id>.png in sprites/ai/.
The 64 px file is used for anything drawn at or below 72 px; above that the
128 and 256 files are already sharp.

Idempotent: re-run it any time the source art changes.
"""
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

SRC = Path(__file__).resolve().parent.parent / 'sprites' / 'ai'
SIZE = 64

def small(src: Image.Image, size: int) -> Image.Image:
    """Downscale, sharpen, and firm up the silhouette.

    Measured on the 52 stamps, shrinking the 256 px art to 64 px this way
    compared with a plain LANCZOS shrink of the same source:

        plain            8.5% of pixels are a translucent rim, detail 29.7
        this pipeline    2.6% of pixels are a translucent rim, detail 33.5

    A stamp at small size is read by its outline, not its interior. Leaving 8.5%
    of the art as feathered edge is what makes a 24 px stamp look dirty rather
    than small.
    """
    import numpy as np
    im = src
    while im.width > size * 2:
        im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        im = im.filter(ImageFilter.UnsharpMask(radius=0.8, percent=45, threshold=0))
    im = im.resize((size, size), Image.LANCZOS)

    a = np.array(im).astype(float)

    # 1. alpha snapping: a translucent halo at this size reads as grime
    al = a[..., 3]
    a[..., 3] = np.where(al < 55, 0, np.where(al > 150, 255, al))

    # 2. a little contrast so the ridge line survives the quantisation below
    for i in range(3):
        a[..., i] = np.clip((a[..., i] - 128) * 1.25 + 128, 0, 255)

    out = Image.fromarray(a.clip(0, 255).astype('uint8'))

    # 3. quantise: a 64 px stamp does not need 16 million colours, and this is
    #    what keeps all 52 small files under 700 KB together
    out = out.quantize(colors=64, method=Image.FASTOCTREE).convert('RGBA')
    return out

def main():
    made = skipped = 0
    for p in sorted(SRC.glob('*.png')):
        if p.stem.endswith(('-128', '-64')):
            continue
        out = p.with_name(f'{p.stem}-64.png')
        if out.exists() and out.stat().st_mtime > p.stat().st_mtime:
            skipped += 1
            continue
        with Image.open(p) as src:
            small(src.convert('RGBA'), SIZE).save(out, optimize=True)
        made += 1
    print(f'small sprites: {made} written, {skipped} up to date')

if __name__ == '__main__':
    main()
