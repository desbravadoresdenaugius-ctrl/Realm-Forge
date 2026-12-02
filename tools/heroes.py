#!/usr/bin/env python3
"""
Three hero stamps: castle, dragon, ship.
Full detail budget, accent colour, light from the upper left.
These define the style for the rest of the pack.

Geometry notes: every mass gets a lit face (upper-left), a base face and a
shadow face (lower-right). Masses are built from beams of polygons, not from
one silhouette with a second blob on top.
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(__file__))
from style_kit import *
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "sprites")
os.makedirs(os.path.join(OUT, "pixel"), exist_ok=True)
os.makedirs(os.path.join(OUT, "hero"), exist_ok=True)


def lit_beam(s, x0, y0, w, h, mat, bevel=10):
    """A vertical mass: lit left strip, base middle, shadow right strip."""
    s.poly([(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h)], mat, role="base")
    s.poly([(x0, y0), (x0 + bevel, y0), (x0 + bevel, y0 + h), (x0, y0 + h)], mat, role="highlight")
    s.poly([(x0 + w - bevel, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0 + w - bevel, y0 + h)], mat, role="shadow")


def pitched_roof(s, cx, y_top, half_w, height, mat):
    """Cone roof: lit left face, shadow right face."""
    s.poly([(cx - half_w, y_top + height), (cx, y_top), (cx + half_w, y_top + height)], mat, role="shadow")
    s.poly([(cx - half_w, y_top + height), (cx, y_top), (cx, y_top + height)], mat, role="highlight")


# ============================ CASTLE ============================
def castle():
    s = Stamp()
    s.ground_shadow(256, 196, 24)

    # --- curtain wall behind everything
    s.poly([(110, 258), (402, 258), (402, 448), (110, 448)], "stone", role="base")
    s.poly([(110, 258), (402, 258), (402, 288), (110, 288)], "stone", role="highlight")
    # crenellations on the wall
    for i in range(5):
        x = 122 + i * 58
        s.poly([(x, 258), (x + 34, 258), (x + 34, 222), (x, 222)], "stone", role="base")
        s.poly([(x, 222), (x + 34, 222), (x + 34, 232), (x, 232)], "stone", role="highlight")
    # wall courses: 3 flat marks
    s.detail("course", [(118, 330), (396, 330)], "stone_deep", 1)
    s.detail("course", [(118, 382), (396, 382)], "stone_deep", 1)

    # --- left tower (lit side faces us)
    lit_beam(s, 82, 196, 92, 252, "stone", bevel=16)
    s.poly([(78, 196), (82, 196), (174, 196), (178, 196), (178, 226), (78, 226)], "stone", role="highlight")
    pitched_roof(s, 128, 92, 62, 108, "timber")
    # --- right tower (shadow side faces us)
    s.poly([(338, 196), (430, 196), (430, 448), (338, 448)], "stone", role="shadow")
    s.poly([(338, 196), (354, 196), (354, 448), (338, 448)], "stone", role="base")
    s.poly([(338, 196), (430, 196), (430, 218), (338, 218)], "stone", role="base")
    pitched_roof(s, 384, 92, 62, 108, "timber")
    # roofs: shadow half already there, add a lit edge
    s.line([(128, 92), (74, 200)], "timber", 8, role="highlight")
    s.line([(384, 92), (330, 200)], "timber", 8, role="highlight")

    # --- keep, tallest mass
    lit_beam(s, 206, 150, 104, 298, "stone", bevel=18)
    s.poly([(202, 122), (206, 122), (314, 122), (318, 122), (318, 154), (202, 154)], "stone", role="highlight")
    for i in range(3):
        x = 210 + i * 34
        s.poly([(x, 122), (x + 22, 122), (x + 22, 96), (x, 96)], "stone", role="base")
        s.poly([(x, 96), (x + 22, 96), (x + 22, 104), (x, 104)], "stone", role="highlight")
    pitched_roof(s, 256, 40, 66, 84, "timber")
    s.line([(256, 40), (196, 128)], "timber", 8, role="highlight")

    # --- gate: arch with iron bands
    s.d.pieslice([216, 348, 296, 428], start=180, end=360, fill=INK)
    s.d.rectangle([216, 388, 296, 448], fill=INK)
    s.detail("plank", [(224, 400), (290, 400)], "wood", 1)
    s.detail("plank", [(224, 426), (290, 426)], "wood", 1)

    # --- windows: the keep gets the one lit window (focal accent)
    s.detail("win", (236, 176, 258, 206), "ink")
    s.detail("win", (272, 176, 294, 206), "ink")
    s.detail("win", (232, 250, 252, 280), "gold")
    s.detail("win", (272, 250, 292, 280), "ink")
    s.detail("win", (108, 262, 128, 292), "ink")
    s.detail("win", (108, 330, 128, 360), "ink")
    s.detail("win", (366, 262, 386, 292), "ink")

    # --- accent: banner on the keep
    s.line([(256, 40), (256, 4)], "ink", 7)
    s.poly([(256, 8), (322, 22), (256, 40)], "accent", role="base")
    s.poly([(256, 8), (322, 22), (290, 26)], "accent", role="highlight")
    s.ellipse([248, 0, 264, 16], "metal", role="highlight")

    # --- stone texture, base values only
    s.texture((90, 210, 170, 440), "stone", n=4, size=5, seed=3)
    s.texture((344, 210, 424, 440), "stone", n=3, size=5, seed=4)
    s.texture((214, 160, 302, 340), "stone", n=3, size=5, seed=9)
    return s.finish()


# ============================ DRAGON ============================
def dragon():
    s = Stamp()
    s.ground_shadow(262, 186, 20)

    # ---- far wing: behind the body, darker, only the upper sweep shows
    s.poly([(232, 268), (196, 132), (266, 176), (300, 100), (330, 186), (286, 262)], "accent", role="shadow")
    s.poly([(266, 176), (300, 100), (330, 186)], "accent", role="base")

    # ---- body: chest left, haunch right, belly line low. Wider than tall.
    s.poly([(138, 350), (152, 300), (198, 278), (272, 272), (330, 288),
            (356, 326), (346, 366), (306, 386), (226, 390), (166, 380)], "accent", role="base")
    # back: lit ridge along the top-left
    s.poly([(152, 300), (198, 278), (272, 272), (300, 284), (220, 296), (176, 316)], "accent", role="highlight")
    # belly: bone plates, wide and low
    s.poly([(170, 342), (206, 322), (288, 322), (330, 340), (312, 378), (222, 384)], "bone", role="base")
    for i in range(4):
        x = 200 + i * 34
        s.detail("tick", [(x, 332), (x + 16, 362)], "bone", 1)

    # ---- neck: thick S from chest up-left to the head
    s.poly([(156, 322), (134, 282), (120, 240), (134, 214), (166, 222),
            (182, 262), (188, 306)], "accent", role="base")
    s.poly([(134, 282), (120, 240), (134, 214), (150, 226), (158, 268), (166, 312)], "accent", role="highlight")

    # ---- head: snout pointing left, jaw below, brow above
    s.poly([(84, 222), (116, 198), (162, 202), (176, 222), (146, 238), (98, 240)], "accent", role="base")
    s.poly([(84, 222), (116, 198), (132, 202), (100, 224)], "accent", role="highlight")
    s.poly([(92, 240), (146, 238), (158, 252), (100, 256)], "accent", role="shadow")
    # teeth: 3 tiny marks
    s.detail("tick", [(110, 238), (114, 250)], "bone", 1)
    s.detail("tick", [(128, 238), (132, 250)], "bone", 1)

    # ---- horns, swept back and up
    s.poly([(148, 200), (172, 152), (180, 198)], "bone", role="base")
    s.poly([(148, 200), (172, 152), (162, 194)], "bone", role="highlight")
    s.poly([(166, 204), (200, 168), (200, 206)], "bone", role="shadow")

    # ---- near wing: big readable membrane, raised
    s.poly([(252, 256), (272, 108), (330, 144), (386, 84), (396, 190), (350, 244), (292, 272)], "accent", role="base")
    s.poly([(272, 108), (330, 144), (386, 84), (394, 140), (332, 186), (284, 158)], "accent", role="highlight")
    # membrane spars: 3 marks, no outline (ART-STYLE 6)
    s.detail("tick", [(292, 248), (302, 140)], "ink", 1)
    s.detail("tick", [(316, 254), (356, 158)], "ink", 1)
    s.detail("tick", [(338, 260), (382, 196)], "ink", 1)
    # wing claw
    s.poly([(272, 108), (268, 90), (284, 100)], "bone", role="base")

    # ---- legs + claws
    s.poly([(190, 372), (216, 372), (222, 412), (198, 412)], "accent", role="shadow")
    s.poly([(286, 376), (312, 376), (316, 414), (292, 414)], "accent", role="shadow")
    for i in range(3):
        s.detail("tick", [(196 + i * 9, 408), (192 + i * 9, 420)], "bone", 1)

    # ---- tail: connects to haunch, sweeps right and up
    s.poly([(344, 330), (392, 306), (438, 268), (452, 236), (464, 250),
            (446, 296), (396, 336), (352, 358)], "accent", role="base")
    s.poly([(392, 300), (440, 264), (456, 232), (458, 250), (410, 300), (368, 336)], "accent", role="highlight")
    # tail spade
    s.poly([(456, 232), (486, 214), (468, 250)], "bone", role="base")

    # ---- back spines: 3 marks
    for i, (x, y) in enumerate([(206, 274), (246, 264), (288, 266)]):
        s.detail("tick", [(x, y), (x + 6, y - 18)], "bone", 1)

    # ---- eye: the single hottest focal point
    s.ellipse([112, 208, 134, 228], "metal", role="base")
    s.d.ellipse([118, 213, 128, 223], fill=INK)
    return s.finish()


# ============================= SHIP =============================
def ship():
    s = Stamp()
    s.ground_shadow(258, 178, 18)

    # ---- hull: keel curve, lit near side, shaded far side
    s.poly([(84, 352), (432, 352), (396, 424), (300, 452), (188, 448), (110, 412)], "timber", role="shadow")
    s.poly([(84, 352), (432, 352), (420, 378), (94, 378)], "timber", role="highlight")
    # planking: 2 marks
    s.detail("plank", [(104, 402), (410, 402)], "ink", 1)
    s.detail("plank", [(126, 424), (388, 424)], "ink", 1)

    # ---- stern castle (raised deck at the right)
    s.poly([(354, 352), (432, 352), (432, 296), (354, 296)], "timber", role="shadow")
    s.poly([(354, 296), (432, 296), (432, 316), (354, 316)], "timber", role="highlight")
    s.detail("win", (372, 322, 390, 344), "gold")

    # ---- mast, drawn first so the sail overlaps it naturally
    s.line([(244, 352), (244, 96)], "timber", 12, role="shadow")

    # ---- main sail: billowing, lit left panel with shadow folds
    s.poly([(244, 116), (352, 186), (352, 312), (244, 296)], "cloth", role="shadow")
    s.poly([(244, 116), (150, 180), (150, 306), (244, 296)], "cloth", role="base")
    # fold shadows on the lit sail: 2 soft bands
    s.poly([(196, 150), (216, 140), (216, 296), (196, 300)], "cloth", role="shadow")
    s.poly([(232, 132), (244, 122), (244, 296), (232, 298)], "cloth", role="shadow")
    # reef lines
    s.detail("course", [(158, 214), (346, 208)], "bone", 1)
    s.detail("course", [(156, 258), (348, 250)], "bone", 1)

    # ---- jib sail at the bow
    s.poly([(150, 196), (78, 300), (150, 316)], "cloth", role="base")
    s.poly([(118, 244), (78, 300), (118, 306)], "cloth", role="shadow")

    # ---- crow's nest + pennant (accent)
    s.poly([(224, 104), (264, 104), (258, 120), (230, 120)], "timber", role="base")
    s.poly([(244, 96), (318, 82), (244, 112)], "accent", role="base")
    s.poly([(244, 96), (318, 82), (288, 92)], "accent", role="highlight")

    # ---- rigging: 2 thin lines, no outline
    s.line([(244, 100), (96, 340)], "ink", 3, role="shadow")
    s.line([(244, 100), (420, 330)], "ink", 3, role="shadow")

    # ---- waves
    s.arc([76, 404, 200, 456], start=195, end=345, mat="water", width=11, role="base", outline=False)
    s.arc([236, 424, 372, 472], start=195, end=345, mat="water", width=9, role="shadow", outline=False)
    s.arc([388, 400, 470, 444], start=200, end=340, mat="water", width=8, role="base", outline=False)

    # ---- hull texture
    s.texture((112, 382, 400, 420), "timber", n=4, size=5, seed=5)
    return s.finish()


def save(img, name):
    img.save(os.path.join(OUT, name + ".png"))
    to_pixel(img).save(os.path.join(OUT, "pixel", name + ".png"))
    img.resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, "hero", name + ".png"))


if __name__ == "__main__":
    for name, fn in (("castle", castle), ("dragon", dragon), ("ship", ship)):
        save(fn(), name)
        print("hero written:", name)
