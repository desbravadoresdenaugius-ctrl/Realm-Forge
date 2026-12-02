#!/usr/bin/env python3
"""
RealmForge style kit v4.
Everything in ART-STYLE.md enforced in code so stamps inherit the style
instead of imitating it.

Render at 4x, then LANCZOS down to 128 — that is where the painted edge comes from.
"""
from PIL import Image, ImageDraw, ImageFilter
import math

# ---------- palette (12 colours, ART-STYLE.md section 3) ----------
INK        = (43, 33, 24)
PAPER      = (239, 227, 194)
BONE       = (207, 196, 174)
STONE      = (141, 134, 122)
STONE_DEEP = (95, 89, 79)
WOOD       = (99, 67, 44)
WOOD_DEEP  = (63, 42, 26)
GRASS      = (79, 122, 58)
GRASS_DEEP = (53, 85, 42)
WATER      = (58, 124, 165)
ACCENT     = (168, 51, 42)
GOLD       = (201, 168, 106)

def mix(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return tuple(int(round(a + (b - a) * t)) for a, b in zip(c1, c2))

def shade(c, t=0.32): return mix(c, INK, t)
def tint(c, t=0.26):  return mix(c, PAPER, t)

# material -> (shadow, base, highlight)
MAT = {
    "stone":  (STONE_DEEP, STONE, BONE),
    "timber": (WOOD_DEEP, WOOD, tint(WOOD)),
    "leaf":   (GRASS_DEEP, GRASS, tint(GRASS)),
    "water":  (shade(WATER), WATER, tint(WATER)),
    "cloth":  (shade(PAPER), PAPER, PAPER),
    "metal":  (shade(GOLD), GOLD, tint(GOLD)),
    "gold":   (shade(GOLD), GOLD, tint(GOLD)),
    "bone":   (shade(BONE), BONE, tint(BONE, .3)),
    "accent": (shade(ACCENT), ACCENT, tint(ACCENT, .35)),
    "ink":    (INK, INK, INK),
    "stone_deep": (shade(STONE_DEEP), STONE_DEEP, STONE),
    "wood":   (WOOD_DEEP, WOOD, tint(WOOD)),
    "deep":   (shade(GRASS_DEEP), GRASS_DEEP, GRASS),
}

S = 512          # render size (4x of 128)
OUTLINE = 10     # 10/4 = 2.5 px at 128 — ART-STYLE.md section 6
GROUND_Y = 448  # baseline at 112/128


class Stamp:
    """One stamp on a 4x canvas. All coordinates are in 4x space."""

    def __init__(self):
        self.img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)
        self.detail_marks = 0

    # -- primitives -------------------------------------------------
    def poly(self, pts, mat, outline=True, role="base"):
        fill = MAT.get(mat, MAT["ink"])[1] if role == "base" else MAT.get(mat, MAT["ink"])[0] if role == "shadow" else MAT.get(mat, MAT["ink"])[2]
        self.d.polygon(pts, fill=fill)
        if outline:
            self.d.line(list(pts) + [pts[0]], fill=INK, width=OUTLINE, joint="curve")
        return self

    def rect(self, box, mat, outline=True, role="base"):
        x0, y0, x1, y1 = box
        self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], mat, outline, role)
        return self

    def rrect(self, box, r, mat, outline=True, role="base"):
        fill = MAT.get(mat, MAT["ink"])[1] if role == "base" else MAT.get(mat, MAT["ink"])[0] if role == "shadow" else MAT.get(mat, MAT["ink"])[2]
        self.d.rounded_rectangle(box, radius=r, fill=fill,
                                 outline=INK if outline else None, width=OUTLINE if outline else 0)
        return self

    def ellipse(self, box, mat, outline=True, role="base"):
        fill = MAT.get(mat, MAT["ink"])[1] if role == "base" else MAT.get(mat, MAT["ink"])[0] if role == "shadow" else MAT.get(mat, MAT["ink"])[2]
        self.d.ellipse(box, fill=fill, outline=INK if outline else None, width=OUTLINE if outline else 0)
        return self

    def arc(self, box, start, end, mat, width, role="base", outline=True):
        fill = MAT.get(mat, MAT["ink"])[1] if role == "base" else MAT.get(mat, MAT["ink"])[0] if role == "shadow" else MAT.get(mat, MAT["ink"])[2]
        self.d.arc(box, start, end, fill=fill, width=width)
        if outline:
            self.d.arc(box, start, end, fill=INK, width=max(2, width // 5))
        return self

    def line(self, pts, mat, width, role="base", outline=False):
        fill = MAT.get(mat, MAT["ink"])[1] if role == "base" else MAT.get(mat, MAT["ink"])[0] if role == "shadow" else MAT.get(mat, MAT["ink"])[2]
        self.d.line(pts, fill=fill, width=width, joint="curve")
        return self

    def ground_shadow(self, cx, rx, ry=26):
        """Soft ellipse under the base. ART-STYLE.md 2 + 5."""
        sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        g = ImageDraw.Draw(sh)
        g.ellipse([cx - rx, GROUND_Y - ry, cx + rx, GROUND_Y + ry], fill=(43, 33, 24, 76))
        sh = sh.filter(ImageFilter.GaussianBlur(9))
        self.img.alpha_composite(sh)
        return self

    # -- detail helpers (flat fills, never outlined) -----------------
    def detail(self, kind, box, mat="ink", n=1):
        """kind: 'win' | 'plank' | 'course' | 'tick' . Interior detail is never outlined."""
        if self.detail_marks + n > 12:
            return self
        fill = MAT[mat][1]
        if kind == "win":
            self.d.rounded_rectangle(box, radius=4, fill=fill)
        elif kind == "plank":
            self.d.line(box, fill=fill, width=6)
        elif kind == "course":
            self.d.line(box, fill=fill, width=5)
        elif kind == "tick":
            self.d.line(box, fill=fill, width=4)
        self.detail_marks += n
        return self

    def texture(self, box, mat, n=7, size=3, seed=1):
        """Small marks only on the base value, stopping before the shadow edge."""
        if self.detail_marks + n > 12:
            n = max(0, 12 - self.detail_marks)
        x0, y0, x1, y1 = box
        rnd = _rng(seed)
        for _ in range(n):
            x = x0 + rnd() * (x1 - x0)
            y = y0 + rnd() * (y1 - y0)
            self.d.ellipse([x, y, x + size, y + size], fill=MAT[mat][0] if rnd() < .5 else MAT[mat][2])
        self.detail_marks += n
        return self

    # -- output ------------------------------------------------------
    def finish(self):
        """Downsample 4x -> 128 with LANCZOS: soft painted edge."""
        return self.img.resize((128, 128), Image.LANCZOS)


def _rng(seed):
    s = [seed * 7919 + 13]
    def r():
        s[0] = (s[0] * 1103515245 + 12345) & 0x7FFFFFFF
        return s[0] / 0x7FFFFFFF
    return r


def to_pixel(img128):
    """32 px set: hard alpha, light quantise (ART-STYLE.md section 10)."""
    small = img128.resize((32, 32), Image.LANCZOS)
    px = small.load()
    for y in range(32):
        for x in range(32):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255 if a >= 128 else 0)
    return small.convert("RGBA")


def hero_glow(img, cx, cy, r, color, strength=0.5):
    """Only heroes get glow, and only as a soft paint bloom, never a neon ring."""
    base = img.convert("RGBA")
    glow = Image.new("RGBA", base.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (int(255 * strength),))
    glow = glow.filter(ImageFilter.GaussianBlur(r // 2))
    base.alpha_composite(glow)
    return base
