#!/usr/bin/env python3
"""
RealmForge sprite pack v4 — every stamp drawn through style_kit.
Rules come from ART-STYLE.md: upper-left light, 3 values, one ink contour,
identity baseline, ground shadow, 12-colour palette, max 12 detail marks.

Heroes (castle, dragon, ship) are imported from heroes.py and left untouched.
Everything else is redrawn so the pack reads as one hand.
"""
import json, math, os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from style_kit import *
import heroes

OUT = os.path.join(os.path.dirname(__file__), "..", "sprites")
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(OUT, "pixel"), exist_ok=True)


def tree_crown(s, cx, cy, r, mat="leaf", lobes=3):
    """Canopy: base circle, lit lobes upper-left, shadow lobe lower-right."""
    s.ellipse([cx - r, cy - r, cx + r, cy + r], mat, role="base")
    for dx, dy, rr in [(-r * .38, -r * .34, r * .52), (r * .1, -r * .5, r * .4)]:
        s.ellipse([cx + dx - rr, cy + dy - rr, cx + dx + rr, cy + dy + rr], mat, role="highlight", outline=False)
    s.ellipse([cx + r * .18, cy + r * .2, cx + r * .92, cy + r * .9], mat, role="shadow", outline=False)


def pine_stack(s, cx, base_y, w, h, tiers=3):
    """Conifer: each tier lit on the left face only."""
    for i in range(tiers):
        ty = base_y - h + i * (h / tiers)
        half = w * (0.45 + 0.55 * (i + 1) / tiers) / 2
        apex = ty
        bot = ty + h / tiers + 10
        s.poly([(cx - half, bot), (cx, apex), (cx + half, bot)], "leaf", role="shadow")
        s.poly([(cx - half, bot), (cx, apex), (cx, bot)], "leaf", role="base")


def roof_house(s, cx, base_y, w, h, wall="stone", roof="timber"):
    """Small building: lit wall left strip, roof lit left face, one window."""
    s.poly([(cx - w / 2, base_y), (cx + w / 2, base_y), (cx + w / 2, base_y - h), (cx - w / 2, base_y - h)], wall, role="base")
    s.poly([(cx - w / 2, base_y - h), (cx - w / 2 + 14, base_y - h), (cx - w / 2 + 14, base_y), (cx - w / 2, base_y)], wall, role="highlight", outline=False)
    s.poly([(cx + w / 2 - 16, base_y - h), (cx + w / 2, base_y - h), (cx + w / 2, base_y), (cx + w / 2 - 16, base_y)], wall, role="shadow", outline=False)
    top = base_y - h
    s.poly([(cx - w / 2 - 14, top), (cx, top - h * .62), (cx + w / 2 + 14, top)], roof, role="shadow")
    s.poly([(cx - w / 2 - 14, top), (cx, top - h * .62), (cx, top)], roof, role="highlight")


STAMPS = {}

# ---------------------------------------------------------------- landforms
def mountain():
    s = Stamp(); s.ground_shadow(256, 176, 20)
    # two peaks: far (shadow) and near (lit)
    s.poly([(268, 428), (352, 150), (444, 428)], "stone", role="shadow")
    s.poly([(268, 428), (352, 150), (352, 428)], "stone", role="base")
    s.poly([(96, 428), (208, 96), (330, 428)], "stone", role="base")
    s.poly([(208, 96), (330, 428), (246, 428)], "stone", role="shadow", outline=False)
    # lit ridge
    s.poly([(208, 96), (150, 260), (176, 246), (214, 132)], "stone", role="highlight", outline=False)
    # snow cap
    s.poly([(208, 96), (166, 190), (188, 176), (208, 190), (228, 172), (252, 190)], "cloth", role="base")
    s.poly([(208, 96), (166, 190), (208, 190)], "cloth", role="highlight", outline=False)
    s.texture((140, 300, 310, 420), "stone", n=5, size=5, seed=11)
    return s.finish()

def snowpeak():
    s = Stamp(); s.ground_shadow(256, 168, 18)
    s.poly([(84, 428), (256, 80), (428, 428)], "cloth", role="base")
    s.poly([(256, 80), (428, 428), (300, 428)], "cloth", role="shadow", outline=False)
    s.poly([(256, 80), (196, 232), (222, 216), (256, 236), (286, 210)], "cloth", role="highlight", outline=False)
    s.line([(256, 84), (256, 424)], "bone", 6, role="shadow")
    return s.finish()

def volcano():
    s = Stamp(); s.ground_shadow(256, 180, 20)
    s.poly([(76, 428), (176, 148), (352, 148), (452, 428)], "stone", role="shadow")
    s.poly([(76, 428), (176, 148), (264, 148), (200, 428)], "stone", role="base")
    # crater
    s.poly([(176, 148), (352, 148), (322, 194), (206, 194)], "accent", role="base")
    s.poly([(206, 194), (322, 194), (300, 224), (232, 224)], "accent", role="highlight")
    # lava flow
    s.poly([(238, 224), (268, 224), (262, 344), (240, 344)], "accent", role="base")
    s.poly([(238, 224), (252, 224), (248, 344), (240, 344)], "accent", role="highlight", outline=False)
    # smoke: three soft puffs, paper on stone
    for cx, cy, r in ((196, 112, 40), (156, 74, 32), (206, 46, 26)):
        s.ellipse([cx - r, cy - r, cx + r, cy + r], "cloth", role="base", outline=False)
    s.texture((120, 300, 420, 420), "stone", n=5, size=5, seed=21)
    return s.finish()

def hills():
    s = Stamp(); s.ground_shadow(256, 190, 18)
    def mound(cx, rx, ry, top=0):
        # bottom half hidden by the ground line
        s.d.ellipse([cx - rx, 440 - ry * 2, cx + rx, 440], fill=MAT["leaf"][0], outline=INK, width=OUTLINE)
        s.d.ellipse([cx - rx + 8, 440 - ry * 2 + 8, cx + rx - 8, 440], fill=MAT["leaf"][1], outline=None)
        s.d.ellipse([cx - rx + 14, 440 - ry * 2 + 12, cx - rx * .2, 440 - ry * .9], fill=MAT["leaf"][2], outline=None)
    mound(160, 130, 84)
    mound(352, 144, 100)
    mound(258, 96, 58)
    s.texture((120, 396, 400, 432), "leaf", n=5, size=5, seed=31)
    return s.finish()

def dunes():
    s = Stamp(); s.ground_shadow(256, 190, 16)
    s.poly([(60, 428), (170, 300), (280, 428)], "cloth", role="base")
    s.poly([(170, 300), (280, 428), (206, 428)], "cloth", role="shadow", outline=False)
    s.poly([(250, 428), (360, 268), (470, 428)], "club" if False else "cloth", role="base")
    s.poly([(360, 268), (470, 428), (392, 428)], "cloth", role="shadow", outline=False)
    s.detail("tick", [(120, 396), (200, 384)], "bone", 1)
    s.detail("tick", [(300, 392), (386, 376)], "bone", 1)
    return s.finish()

def mesa():
    s = Stamp(); s.ground_shadow(256, 180, 16)
    s.poly([(120, 428), (150, 200), (362, 200), (392, 428)], "stone", role="base")
    s.poly([(256, 200), (362, 200), (392, 428), (300, 428)], "stone", role="shadow", outline=False)
    s.poly([(140, 200), (162, 164), (350, 164), (372, 200)], "stone", role="highlight")
    for y in (280, 350):
        s.detail("course", [(132, y), (378, y)], "stone_deep", 1)
    return s.finish()

def canyon():
    """Two rock walls with an open sky between them and a river at the bottom."""
    s = Stamp(); s.ground_shadow(256, 188, 12)
    # LEFT wall: open top, jagged inner face
    s.poly([(30, 92), (128, 78), (188, 150), (172, 226), (194, 268), (170, 320),
            (196, 432), (30, 432)], "stone", role="base")
    s.poly([(128, 78), (188, 150), (172, 226), (194, 268), (170, 320), (196, 432),
            (140, 432), (150, 300), (130, 240), (148, 150)], "stone", role="shadow", outline=False)
    s.poly([(30, 92), (128, 78), (140, 104), (34, 118)], "stone", role="highlight", outline=False)
    # RIGHT wall: mirrors, no top face (sky stays open)
    s.poly([(482, 96), (386, 82), (324, 154), (340, 230), (318, 272), (342, 324),
            (316, 432), (482, 432)], "stone", role="base")
    s.poly([(482, 96), (430, 88), (440, 432), (316, 432), (342, 324), (318, 272),
            (340, 230), (324, 154)], "stone", role="highlight", outline=False)
    s.poly([(482, 96), (386, 82), (376, 108), (478, 122)], "stone", role="shadow", outline=False)
    # river on the floor, widening toward the viewer
    s.poly([(196, 300), (332, 296), (368, 432), (166, 432)], "water", role="shadow")
    s.poly([(196, 300), (332, 296), (356, 432), (178, 432)], "water", role="base", outline=False)
    s.poly([(204, 304), (252, 302), (250, 428), (178, 430)], "water", role="highlight", outline=False)
    # strata on outer faces only
    for y in (236, 300, 372):
        s.detail("course", [(44, y), (120, y + 6)], "stone_deep", 1)
    for y in (240, 306, 378):
        s.detail("course", [(396, y + 6), (470, y)], "stone_deep", 1)
    # scree at the base
    s.texture((60, 380, 160, 424), "stone", n=4, size=5, seed=75)
    s.texture((360, 384, 452, 426), "stone", n=3, size=5, seed=76)
    return s.finish()

def cliffs():
    s = Stamp(); s.ground_shadow(256, 190, 14)
    s.poly([(30, 210), (482, 150), (482, 428), (30, 428)], "stone", role="base")
    s.poly([(30, 420), (482, 400), (482, 428), (30, 428)], "stone", role="shadow", outline=False)
    s.line([(30, 210), (482, 150)], "bone", 8, role="highlight")
    for x in (110, 210, 310, 400):
        s.detail("tick", [(x, 230 + x % 40), (x - 10, 400)], "stone_deep", 1)
    s.texture((60, 250, 450, 390), "stone", n=6, size=5, seed=41)
    return s.finish()

def glacier():
    s = Stamp(); s.ground_shadow(256, 186, 16)
    # ice sheet with a jagged snout
    s.poly([(56, 210), (168, 168), (300, 176), (420, 150), (462, 250), (440, 384), (360, 428), (232, 420), (120, 388), (72, 300)], "cloth", role="base")
    s.poly([(300, 176), (420, 150), (462, 250), (440, 384), (356, 420), (300, 300)], "cloth", role="shadow", outline=False)
    # lit top edge
    s.poly([(56, 210), (168, 168), (300, 176), (420, 150), (462, 250), (420, 236), (296, 214), (166, 206), (74, 240)], "cloth", role="highlight", outline=False)
    # crevasses
    for x0, y0, x1, y1 in ((150, 260, 178, 380), (232, 240, 250, 400), (330, 230, 350, 392), (392, 248, 402, 350)):
        s.line([(x0, y0), (x1, y1)], "water", 9, role="shadow")
        s.line([(x0 + 4, y0 + 4), (x1 + 4, y1 - 6)], "water", 4, role="base", outline=False)
    return s.finish()

def swamp():
    s = Stamp(); s.ground_shadow(256, 186, 18)
    s.poly([(50, 250), (170, 210), (300, 236), (420, 200), (470, 300), (430, 420), (120, 430), (44, 340)], "deep", role="base")
    s.poly([(180, 300), (300, 280), (380, 320), (350, 400), (200, 410), (150, 350)], "water", role="shadow")
    s.poly([(200, 320), (290, 306), (340, 336), (300, 372), (216, 376)], "water", role="base", outline=False)
    for x, y in ((120, 280), (390, 260), (300, 404)):
        s.poly([(x - 20, y), (x, y - 46), (x + 20, y)], "leaf", role="shadow")
        s.poly([(x - 20, y), (x, y - 46), (x, y)], "leaf", role="highlight")
    return s.finish()

def oasis():
    s = Stamp(); s.ground_shadow(256, 190, 18)
    s.ellipse([64, 200, 448, 424], "cloth", role="base")
    s.ellipse([64, 200, 448, 424], "cloth", role="shadow", outline=False)
    s.ellipse([84, 216, 428, 408], "cloth", role="base", outline=False)
    # water
    s.ellipse([154, 288, 358, 396], "water", role="shadow")
    s.ellipse([172, 300, 338, 382], "water", role="base", outline=False)
    # palms: trunk curves from the pool edge
    for x, dirn, sc in ((128, 1, 1.0), (386, -1, .9)):
        base = (x, 360)
        s.line([base, (x + dirn * 26 * sc, 250), (x + dirn * 54 * sc, 214)], "timber", 14, role="shadow")
        for a, ln in ((-150, 1.0), (-110, .9), (-70, .95), (-30, .8)):
            x2 = x + dirn * 54 * sc + math.cos(math.radians(a)) * 70 * ln * dirn
            y2 = 214 + math.sin(math.radians(a)) * 44 * ln
            s.line([(x + dirn * 54 * sc, 214), (x2, y2)], "leaf", 12, role="shadow")
            s.line([(x + dirn * 54 * sc, 214), (x2, y2)], "leaf", 6, role="base", outline=False)
    return s.finish()

def crater():
    s = Stamp(); s.ground_shadow(256, 190, 16)
    s.ellipse([60, 150, 452, 420], "stone", role="base")
    s.ellipse([150, 210, 362, 372], "stone", role="shadow")
    s.ellipse([186, 240, 326, 342], "ink", role="base")
    s.texture((90, 190, 420, 390), "stone", n=6, size=6, seed=51)
    return s.finish()

# ------------------------------------------------------------------- flora
def tree():
    s = Stamp(); s.ground_shadow(256, 120, 16)
    s.poly([(232, 428), (252, 428), (256, 260), (236, 260)], "timber", role="shadow")
    s.poly([(236, 260), (256, 260), (256, 428), (246, 428)], "timber", role="base", outline=False)
    tree_crown(s, 256, 200, 108)
    s.detail("tick", [(230, 300), (222, 360)], "timber", 1)
    return s.finish()

def pine():
    s = Stamp(); s.ground_shadow(256, 100, 14)
    s.poly([(248, 428), (264, 428), (264, 380), (248, 380)], "timber", role="shadow")
    pine_stack(s, 256, 400, 190, 300, tiers=3)
    return s.finish()

def forest():
    s = Stamp(); s.ground_shadow(256, 190, 16)
    pine_stack(s, 140, 424, 130, 200, tiers=2)
    pine_stack(s, 372, 424, 130, 200, tiers=2)
    pine_stack(s, 256, 428, 160, 268, tiers=2)
    return s.finish()

def jungle():
    s = Stamp(); s.ground_shadow(256, 190, 18)
    tree_crown(s, 168, 250, 78)
    tree_crown(s, 344, 240, 84)
    tree_crown(s, 256, 316, 96)
    s.detail("tick", [(150, 300), (156, 400)], "timber", 1)
    s.detail("tick", [(360, 296), (352, 396)], "timber", 1)
    return s.finish()

def mangrove():
    s = Stamp(); s.ground_shadow(256, 186, 16)
    for x, h, sc in ((170, 150, 1.0), (256, 190, 1.1), (342, 156, .95)):
        s.line([(x, 424), (x, 424 - h)], "timber", 12, role="shadow")
        s.line([(x - 40 * sc, 424), (x, 424 - h * .5)], "timber", 8, role="shadow")
        s.line([(x + 40 * sc, 424), (x, 424 - h * .5)], "timber", 8, role="shadow")
        tree_crown(s, x, 424 - h - 30 * sc, 44 * sc)
    return s.finish()

def cactus():
    s = Stamp(); s.ground_shadow(256, 130, 14)
    s.rrect([224, 190, 288, 424], 30, "leaf", role="shadow")
    s.rrect([232, 196, 264, 424], 16, "leaf", role="base", outline=False)
    s.rrect([164, 260, 216, 292], 14, "leaf", role="shadow")
    s.rrect([160, 260, 190, 330], 15, "leaf", role="shadow")
    s.rrect([300, 226, 350, 258], 14, "leaf", role="shadow")
    s.rrect([324, 226, 350, 310], 13, "leaf", role="shadow")
    for y in (250, 310, 370):
        s.detail("tick", [(246, y), (252, y - 26)], "bone", 1)
    return s.finish()

# ------------------------------------------------------------- settlements
def village():
    s = Stamp(); s.ground_shadow(256, 176, 16)
    roof_house(s, 170, 424, 130, 120)
    roof_house(s, 320, 424, 110, 96)
    s.detail("win", (172, 356, 192, 384), "gold")
    return s.finish()

def town():
    s = Stamp(); s.ground_shadow(256, 184, 18)
    roof_house(s, 140, 424, 110, 104)
    roof_house(s, 268, 424, 130, 140)
    roof_house(s, 390, 424, 96, 88)
    s.detail("win", (262, 330, 284, 362), "gold")
    s.detail("win", (128, 356, 146, 384), "ink")
    return s.finish()

def hamlet():
    s = Stamp(); s.ground_shadow(256, 168, 16)
    roof_house(s, 210, 424, 150, 130)
    s.detail("win", (208, 350, 232, 386), "gold")
    s.detail("tick", [(330, 424), (336, 360)], "timber", 1)
    s.detail("tick", [(336, 360), (364, 352)], "timber", 1)
    return s.finish()

def gate():
    s = Stamp(); s.ground_shadow(256, 178, 16)
    for x in (140, 372):
        s.poly([(x - 52, 160), (x + 52, 160), (x + 52, 428), (x - 52, 428)], "stone", role="shadow")
        s.poly([(x - 52, 160), (x - 32, 160), (x - 32, 428), (x - 52, 428)], "stone", role="base")
        s.poly([(x - 56, 160), (x + 56, 160), (x + 56, 190), (x - 56, 190)], "stone", role="highlight")
        # tower windows
        s.detail("win", (x - 14, 220, x + 14, 254), "ink")
        s.detail("win", (x - 14, 300, x + 14, 334), "ink")
    # wall between towers + arch
    s.poly([(140, 262), (372, 262), (372, 428), (140, 428)], "stone", role="base")
    s.poly([(140, 262), (372, 262), (372, 286), (140, 286)], "stone", role="highlight")
    s.d.pieslice([176, 286, 336, 446], start=180, end=360, fill=INK)
    s.d.rectangle([176, 366, 336, 428], fill=INK)
    # portcullis bars
    for x in (204, 256, 308):
        s.detail("tick", [(x, 300), (x, 424)], "timber", 1)
    # battlement on top of the wall
    for i in range(4):
        x = 156 + i * 56
        s.poly([(x, 262), (x + 34, 262), (x + 34, 228), (x, 228)], "stone", role="base")
    return s.finish()

def walls():
    s = Stamp(); s.ground_shadow(256, 190, 14)
    s.poly([(40, 250), (472, 250), (472, 428), (40, 428)], "stone", role="base")
    s.poly([(40, 250), (472, 250), (472, 286), (40, 286)], "stone", role="highlight")
    for i in range(6):
        x = 52 + i * 72
        s.poly([(x, 250), (x + 44, 250), (x + 44, 206), (x, 206)], "stone", role="base")
        s.poly([(x, 206), (x + 44, 206), (x + 44, 222), (x, 222)], "stone", role="highlight")
    for y in (330, 390):
        s.detail("course", [(50, y), (462, y)], "stone_deep", 1)
    return s.finish()

def tower():
    s = Stamp(); s.ground_shadow(256, 120, 14)
    lit_beam_local = [(196, 170), (316, 428)]
    s.poly([(196, 170), (316, 170), (316, 428), (196, 428)], "stone", role="shadow")
    s.poly([(196, 170), (216, 170), (216, 428), (196, 428)], "stone", role="base")
    for y in (240, 320, 390):
        s.detail("course", [(200, y), (312, y)], "stone_deep", 1)
    s.poly([(186, 170), (256, 84), (326, 170)], "timber", role="shadow")
    s.poly([(186, 170), (256, 84), (256, 170)], "timber", role="highlight")
    s.detail("win", (240, 300, 272, 344), "gold")
    s.detail("win", (240, 200, 272, 236), "ink")
    return s.finish()

def windmill():
    s = Stamp(); s.ground_shadow(256, 150, 14)
    s.poly([(206, 432), (222, 306), (290, 306), (306, 432)], "stone", role="base")
    s.poly([(256, 306), (290, 306), (306, 432), (272, 432)], "stone", role="shadow", outline=False)
    s.poly([(212, 432), (222, 306), (256, 306), (248, 432)], "stone", role="highlight", outline=False)
    s.poly([(204, 306), (256, 250), (308, 306)], "timber", role="shadow")
    s.poly([(204, 306), (256, 250), (256, 306)], "timber", role="highlight")
    hubx, huby, reach = 256, 292, 200
    for a2 in (0.72, 0.72 + math.pi / 2, 0.72 + math.pi, 0.72 + 3 * math.pi / 2):
        tx = hubx + math.cos(a2) * reach
        ty = huby + math.sin(a2) * reach
        mx = hubx + math.cos(a2) * 62
        my = huby + math.sin(a2) * 62
        s.line([(hubx, huby), (tx, ty)], "timber", 10, role="shadow")
        px, py = -math.sin(a2) * 17, math.cos(a2) * 17
        s.poly([(mx + px, my + py), (tx + px, ty + py), (tx, ty), (mx, my)], "cloth", role="base")
        s.d.line([(mx + px, my + py), (tx + px, ty + py)], fill=INK, width=4)
    s.ellipse([246, 282, 266, 302], "metal", role="base")
    s.detail("win", (240, 348, 272, 386), "gold")
    return s.finish()

def lighthouse():
    s = Stamp(); s.ground_shadow(256, 150, 14)
    s.poly([(212, 428), (228, 190), (284, 190), (300, 428)], "cloth", role="base")
    s.poly([(256, 190), (284, 190), (300, 428), (266, 428)], "cloth", role="shadow", outline=False)
    s.poly([(214, 300), (296, 292), (298, 328), (212, 336)], "accent", role="base")
    s.poly([(210, 190), (302, 190), (300, 218), (212, 218)], "timber", role="shadow")
    s.ellipse([234, 156, 278, 194], "metal", role="base")
    s.poly([(202, 158), (256, 96), (310, 158)], "timber", role="shadow")
    s.poly([(202, 158), (256, 96), (256, 158)], "timber", role="highlight")
    return s.finish()

# --------------------------------------------------------------- landmarks
def shrine():
    s = Stamp(); s.ground_shadow(256, 150, 14)
    for x in (170, 306):
        s.poly([(x, 240), (x + 34, 240), (x + 34, 428), (x, 428)], "stone", role="shadow")
    s.poly([(150, 196), (362, 196), (362, 240), (150, 240)], "stone", role="base")
    s.poly([(150, 196), (362, 196), (362, 212), (150, 212)], "stone", role="highlight")
    s.poly([(136, 196), (256, 128), (376, 196)], "timber", role="shadow")
    s.poly([(136, 196), (256, 128), (256, 196)], "timber", role="highlight")
    s.ellipse([232, 268, 280, 316], "metal", role="base")
    return s.finish()

def obelisk():
    s = Stamp(); s.ground_shadow(256, 120, 14)
    s.poly([(214, 428), (238, 120), (274, 120), (298, 428)], "stone", role="base")
    s.poly([(256, 120), (274, 120), (298, 428), (266, 428)], "stone", role="shadow", outline=False)
    s.poly([(238, 120), (256, 84), (274, 120)], "metal", role="base")
    s.detail("course", [(220, 300), (292, 300)], "stone_deep", 1)
    s.poly([(186, 428), (326, 428), (326, 404), (186, 404)], "stone", role="base")
    return s.finish()

def stones():
    s = Stamp(); s.ground_shadow(256, 184, 16)
    # four monoliths of different heights, each lit on the left
    for x, w, h in ((116, 54, 214), (176, 44, 168), (222, 58, 250), (292, 46, 150)):
        s.poly([(x, 428), (x + w, 428), (x + w, 428 - h), (x, 428 - h)], "stone", role="shadow")
        s.poly([(x, 428), (x + 16, 428), (x + 16, 428 - h + 4), (x, 428 - h + 2)], "stone", role="base", outline=False)
        s.poly([(x + w - 14, 428), (x + w, 428), (x + w, 428 - h), (x + w - 14, 428 - h + 6)], "stone", role="highlight", outline=False)
        s.detail("tick", [(x + w / 2, 428 - h + 30), (x + w / 2 + 6, 428 - 24)], "stone_deep", 1)
    # fallen lintel between the tall pair
    s.poly([(206, 214), (350, 196), (356, 232), (210, 250)], "stone", role="base")
    s.poly([(206, 214), (350, 196), (350, 206), (206, 224)], "stone", role="highlight")
    return s.finish()

def runestone():
    s = Stamp(); s.ground_shadow(256, 120, 14)
    s.poly([(196, 428), (212, 150), (256, 100), (300, 150), (316, 428)], "stone", role="base")
    s.poly([(256, 100), (300, 150), (316, 428), (262, 428)], "stone", role="shadow", outline=False)
    for y in (190, 236, 282):
        s.detail("tick", [(240, y), (272, y + 20)], "accent", 1)
    s.detail("tick", [(256, 190), (256, 300)], "accent", 1)
    return s.finish()

def ruins():
    s = Stamp(); s.ground_shadow(256, 170, 16)
    s.poly([(150, 428), (162, 240), (196, 200), (206, 260), (214, 428)], "stone", role="shadow")
    s.poly([(310, 428), (300, 280), (334, 244), (348, 300), (356, 428)], "stone", role="base")
    s.poly([(196, 380), (320, 380), (320, 414), (196, 414)], "stone", role="shadow")
    s.poly([(200, 254), (250, 240), (258, 268), (206, 282)], "stone", role="base")
    s.detail("course", [(206, 340), (300, 340)], "stone_deep", 1)
    return s.finish()

def cemetery():
    s = Stamp(); s.ground_shadow(256, 176, 16)
    for x, h in ((160, 150), (250, 120), (340, 160)):
        s.poly([(x - 40, 424), (x + 40, 424), (x + 40, 424 - h), (x, 424 - h - 44), (x - 40, 424 - h)], "stone", role="shadow")
        s.poly([(x - 40, 424), (x - 24, 424), (x - 24, 424 - h + 6), (x - 40, 424 - h + 4)], "stone", role="base", outline=False)
        s.detail("tick", [(x, 330), (x, 400)], "stone_deep", 1)
        s.detail("course", [(x - 20, 356), (x + 20, 356)], "stone_deep", 1)
    s.detail("tick", [(430, 424), (430, 300)], "timber", 1)
    s.detail("tick", [(400, 320), (460, 320)], "timber", 1)
    return s.finish()

def mine():
    s = Stamp(); s.ground_shadow(256, 170, 16)
    # rocky mound the adit is cut into
    s.poly([(60, 424), (150, 300), (232, 250), (330, 258), (416, 330), (452, 424)], "stone", role="base")
    s.poly([(232, 250), (330, 258), (416, 330), (452, 424), (300, 424)], "stone", role="shadow", outline=False)
    s.poly([(150, 300), (232, 250), (250, 274), (170, 320)], "stone", role="highlight", outline=False)
    # timber portal frame
    s.poly([(196, 424), (196, 316), (226, 316), (226, 424)], "timber", role="shadow")
    s.poly([(316, 424), (316, 316), (346, 316), (346, 424)], "timber", role="shadow")
    s.poly([(190, 316), (352, 316), (352, 344), (190, 344)], "timber", role="base")
    s.poly([(190, 316), (352, 316), (352, 326), (190, 326)], "timber", role="highlight")
    # dark adit
    s.d.pieslice([222, 344, 320, 442], start=180, end=360, fill=INK)
    s.d.rectangle([222, 392, 320, 424], fill=INK)
    # rails
    s.detail("tick", [(240, 424), (244, 372)], "stone_deep", 1)
    s.detail("tick", [(300, 424), (296, 372)], "stone_deep", 1)
    # ore cart
    s.poly([(354, 400), (410, 400), (402, 428), (362, 428)], "timber", role="shadow")
    return s.finish()

def fields():
    s = Stamp(); s.ground_shadow(256, 186, 16)
    # three crop strips with furrows, green and gold alternating
    bands = [(52, 168, "leaf"), (176, 300, "metal"), (308, 456, "leaf")]
    for x0, x1, mat in bands:
        s.poly([(x0, 250), (x1, 236), (x1, 424), (x0, 432)], mat, role="base")
        s.poly([(x0, 250), (x1, 236), (x1, 258), (x0, 272)], mat, role="highlight")
        s.poly([(x1 - 22, 238), (x1, 236), (x1, 424), (x1 - 22, 426)], mat, role="shadow", outline=False)
        # furrows
        for k in range(4):
            yy0 = 288 + k * 34
            s.detail("course", [(x0 + 8, yy0), (x1 - 10, yy0 - 8)], "stone_deep" if mat == "leaf" else "timber", 1)
    # stone boundary wall between strips
    s.poly([(170, 244), (180, 243), (180, 428), (170, 428)], "stone", role="shadow")
    s.poly([(302, 238), (312, 237), (312, 424), (302, 424)], "stone", role="shadow")
    return s.finish()

def bridge():
    s = Stamp(); s.ground_shadow(256, 176, 14)
    # river
    s.poly([(30, 356), (482, 344), (482, 440), (30, 448)], "water", role="shadow")
    s.poly([(30, 372), (482, 360), (482, 400), (30, 408)], "water", role="base", outline=False)
    # piers standing in the water
    for x in (74, 400):
        s.poly([(x, 250), (x + 60, 246), (x + 60, 424), (x, 428)], "stone", role="shadow")
        s.poly([(x, 250), (x + 16, 249), (x + 16, 426), (x, 428)], "stone", role="base", outline=False)
    # stone arch ring: the opening shows the river through it
    s.d.arc([134, 246, 380, 470], start=180, end=360, fill=MAT["stone"][1], width=34)
    s.d.arc([134, 246, 380, 470], start=180, end=360, fill=INK, width=6)
    # deck
    s.poly([(30, 214), (482, 200), (482, 250), (30, 264)], "stone", role="base")
    s.poly([(30, 214), (482, 200), (482, 214), (30, 228)], "stone", role="highlight")
    # parapet stones
    for i in range(7):
        x = 52 + i * 62
        s.detail("tick", [(x, 220 - i), (x, 246 - i)], "stone_deep", 1)
    return s.finish()

def docks():
    s = Stamp(); s.ground_shadow(256, 176, 14)
    s.poly([(90, 250), (430, 250), (430, 292), (90, 292)], "timber", role="base")
    s.poly([(90, 250), (430, 250), (430, 266), (90, 266)], "timber", role="highlight")
    for x in (120, 220, 320, 400):
        s.poly([(x - 14, 292), (x + 14, 292), (x + 14, 428), (x - 14, 428)], "timber", role="shadow")
    s.arc([60, 380, 460, 470], start=195, end=345, mat="water", width=14, role="base", outline=False)
    return s.finish()

def whirlpool():
    s = Stamp(); s.ground_shadow(256, 190, 16)
    s.ellipse([46, 168, 466, 420], "water", role="shadow", outline=False)
    cx, cy = 256, 300
    for i in range(5):
        rx = 190 - i * 34
        ry = rx * .5
        start = 190 + i * 34
        s.d.arc([cx - rx, cy - ry, cx + rx, cy + ry], start=start, end=start + 250,
                fill=MAT["water"][1] if i % 2 else MAT["water"][2], width=16)
    s.ellipse([cx - 26, cy - 16, cx + 26, cy + 16], "ink", role="base", outline=False)
    return s.finish()

def seamonster():
    s = Stamp(); s.ground_shadow(256, 206, 18)
    # sea band across the bottom
    s.poly([(24, 386), (488, 378), (488, 448), (24, 448)], "water", role="shadow")
    s.poly([(24, 392), (488, 384), (488, 412), (24, 418)], "water", role="base", outline=False)
    # humps rising out of the water
    for cx, cy, rx, ry in ((128, 372, 76, 62), (262, 356, 90, 76), (392, 372, 64, 50)):
        s.d.pieslice([cx - rx, cy - ry, cx + rx, cy + ry], start=180, end=360, fill=MAT["leaf"][0])
        s.d.pieslice([cx - rx + 10, cy - ry + 10, cx + rx - 6, cy + ry - 4], start=180, end=360, fill=MAT["leaf"][1])
        s.d.pieslice([cx - rx + 16, cy - ry + 14, cx - rx * .18, cy + 6], start=180, end=300, fill=MAT["leaf"][2])
        s.d.arc([cx - rx, cy - ry, cx + rx, cy + ry], start=180, end=360, fill=INK, width=8)
    # head on the right, above the surface
    s.poly([(430, 380), (446, 268), (492, 240), (508, 282), (474, 316), (486, 372)], "leaf", role="shadow")
    s.poly([(446, 268), (492, 240), (500, 290), (462, 300)], "leaf", role="base")
    s.d.ellipse([464, 256, 488, 280], fill=INK)
    s.detail("tick", [(452, 366), (456, 384)], "bone", 1)
    s.detail("tick", [(470, 370), (472, 388)], "bone", 1)
    return s.finish()

def waterfall():
    s = Stamp(); s.ground_shadow(256, 170, 14)
    # cliff block
    s.poly([(56, 128), (456, 110), (456, 432), (56, 432)], "stone", role="base")
    s.poly([(56, 128), (456, 110), (456, 142), (56, 160)], "stone", role="highlight")
    s.poly([(300, 120), (456, 110), (456, 432), (330, 432)], "stone", role="shadow", outline=False)
    # notch the water pours from
    s.poly([(196, 122), (268, 118), (268, 160), (196, 164)], "water", role="shadow")
    # fall
    s.poly([(196, 160), (268, 158), (300, 412), (176, 412)], "water", role="base")
    s.poly([(206, 164), (238, 162), (250, 404), (196, 404)], "water", role="highlight", outline=False)
    # plunge pool
    s.ellipse([120, 386, 396, 446], "water", role="base")
    s.ellipse([164, 396, 348, 434], "water", role="highlight", outline=False)
    # ledges
    for y in (220, 300, 370):
        s.detail("course", [(76, y), (170, y - 4)], "stone_deep", 1)
        s.detail("course", [(320, y - 8), (430, y - 10)], "stone_deep", 1)
    return s.finish()

def tent():
    s = Stamp(); s.ground_shadow(256, 170, 16)
    s.poly([(100, 424), (256, 156), (412, 424)], "cloth", role="shadow")
    s.poly([(100, 424), (256, 156), (256, 424)], "cloth", role="base")
    s.poly([(216, 424), (256, 300), (296, 424)], "ink", role="base")
    s.line([(256, 156), (256, 96)], "timber", 8, role="shadow")
    s.poly([(256, 96), (330, 116), (256, 136)], "accent", role="base")
    return s.finish()

def fort():
    s = Stamp(); s.ground_shadow(256, 184, 16)
    s.poly([(80, 268), (432, 268), (432, 428), (80, 428)], "timber", role="shadow")
    s.poly([(80, 268), (432, 268), (432, 292), (80, 292)], "timber", role="base")
    for i in range(6):
        x = 92 + i * 58
        s.poly([(x, 268), (x + 36, 268), (x + 18, 230)], "timber", role="base")
    s.d.pieslice([216, 330, 296, 410], start=180, end=360, fill=INK)
    s.d.rectangle([216, 370, 296, 428], fill=INK)
    s.line([(256, 230), (256, 150)], "timber", 8, role="shadow")
    s.poly([(256, 152), (330, 172), (256, 192)], "accent", role="base")
    return s.finish()

def watchtower():
    s = Stamp(); s.ground_shadow(256, 130, 14)
    s.poly([(196, 428), (216, 190), (296, 190), (316, 428)], "timber", role="shadow")
    s.poly([(196, 428), (210, 190), (232, 190), (222, 428)], "timber", role="base", outline=False)
    s.poly([(180, 150), (332, 150), (332, 200), (180, 200)], "timber", role="base")
    s.poly([(180, 150), (332, 150), (332, 166), (180, 166)], "timber", role="highlight")
    s.detail("win", (238, 246, 274, 286), "gold")
    for y in (300, 360):
        s.detail("course", [(212, y), (300, y)], "timber", 1)
    return s.finish()

def campfire():
    s = Stamp(); s.ground_shadow(256, 150, 14)
    for a in (0.2, 2.2, 4.2):
        s.line([(256 + math.cos(a) * 70, 404 + math.sin(a) * 20), (256 - math.cos(a) * 70, 404 - math.sin(a) * 20)], "timber", 22, role="shadow")
    s.poly([(256, 180), (196, 320), (216, 400), (296, 400), (316, 320)], "accent", role="shadow")
    s.poly([(256, 220), (226, 340), (240, 396), (272, 396), (286, 340)], "accent", role="base")
    s.poly([(256, 268), (240, 350), (256, 388), (272, 350)], "metal", role="base")
    return s.finish()

def banner():
    s = Stamp(); s.ground_shadow(256, 90, 12)
    s.line([(220, 428), (220, 80)], "timber", 14, role="shadow")
    s.poly([(220, 96), (400, 130), (220, 176)], "accent", role="shadow")
    s.poly([(220, 96), (400, 130), (310, 136)], "accent", role="base")
    s.poly([(220, 196), (350, 222), (220, 252)], "accent", role="base")
    s.ellipse([208, 66, 232, 90], "metal", role="base")
    return s.finish()

def fire():
    s = Stamp(); s.ground_shadow(256, 176, 16)
    for x, h in ((150, 120), (256, 170), (356, 110)):
        s.poly([(x - 52, 424), (x, 424 - h - 100), (x + 52, 424)], "leaf", role="shadow")
        s.poly([(x - 52, 424), (x, 424 - h - 100), (x, 424)], "leaf", role="base")
    s.poly([(256, 150), (196, 330), (216, 420), (296, 420), (316, 330)], "accent", role="shadow")
    s.poly([(256, 210), (222, 350), (240, 412), (272, 412), (290, 350)], "accent", role="base")
    s.poly([(256, 262), (238, 360), (256, 404), (274, 360)], "metal", role="base")
    return s.finish()

# ------------------------------------------------------------------ mythic
def compass_stamp():
    s = Stamp(); s.ground_shadow(256, 150, 14)
    s.ellipse([96, 96, 416, 416], "cloth", role="base")
    s.ellipse([130, 130, 382, 382], "cloth", role="shadow", outline=False)
    s.ellipse([146, 146, 366, 366], "cloth", role="base", outline=False)
    s.poly([(256, 150), (300, 256), (256, 362), (212, 256)], "accent", role="shadow")
    s.poly([(256, 150), (300, 256), (256, 256)], "accent", role="base")
    for a in (0, 90, 180, 270):
        x = 256 + math.cos(math.radians(a)) * 130
        y = 256 + math.sin(math.radians(a)) * 130
        s.detail("tick", [(256 + math.cos(math.radians(a)) * 96, 256 + math.sin(math.radians(a)) * 96), (x, y)], "stone_deep", 1)
    s.ellipse([240, 240, 272, 272], "metal", role="base")
    return s.finish()

def dragon_hero():
    return heroes.dragon()

def castle_hero():
    return heroes.castle()

def anchor():
    s = Stamp(); s.ground_shadow(256, 140, 14)
    s.line([(256, 190), (256, 400)], "water", 26, role="shadow")
    s.line([(256, 196), (256, 396)], "water", 12, role="base", outline=False)
    s.line([(160, 240), (352, 240)], "water", 22, role="shadow")
    s.arc([120, 240, 392, 440], start=15, end=165, mat="water", width=26, role="shadow")
    s.poly([(120, 300), (168, 268), (162, 330)], "water", role="base")
    s.poly([(392, 300), (344, 268), (350, 330)], "water", role="base")
    s.ellipse([224, 160, 288, 210], "water", role="shadow")
    return s.finish()


def ship_hero():
    return heroes.ship()

def dragon_hero():
    return heroes.dragon()

def castle_hero():
    return heroes.castle()


BUILDERS = {
    "mountain": mountain, "snowpeak": snowpeak, "volcano": volcano, "hills": hills,
    "dunes": dunes, "mesa": mesa, "canyon": canyon, "cliffs": cliffs,
    "glacier": glacier, "swamp": swamp, "oasis": oasis, "crater": crater,
    "tree": tree, "pine": pine, "forest": forest, "jungle": jungle,
    "mangrove": mangrove, "cactus": cactus,
    "village": village, "town": town, "hamlet": hamlet, "gate": gate,
    "walls": walls, "tower": tower, "windmill": windmill, "lighthouse": lighthouse,
    "shrine": shrine, "obelisk": obelisk, "stones": stones, "runestone": runestone,
    "ruins": ruins, "cemetery": cemetery, "mine": mine, "fields": fields,
    "bridge": bridge, "docks": docks, "whirlpool": whirlpool, "seamonster": seamonster,
    "waterfall": waterfall, "tent": tent, "fort": fort, "watchtower": watchtower,
    "campfire": campfire, "banner": banner, "fire": fire,
    "compass": compass_stamp, "anchor": anchor,
    # heroes drawn by heroes.py
    "castle": castle_hero, "dragon": dragon_hero, "ship": ship_hero,
}


def main():
    made = []
    for name, fn in BUILDERS.items():
        img = fn()
        img.save(os.path.join(OUT, name + ".png"))
        to_pixel(img).save(os.path.join(OUT, "pixel", name + ".png"))
        made.append(name)

    # sprite sheet of the 32px set + atlas
    names = sorted(f[:-4] for f in os.listdir(OUT)
                   if f.endswith(".png") and f != "spritesheet.png"
                   and os.path.exists(os.path.join(OUT, "pixel", f)))
    cols = 8
    rows = math.ceil(len(names) / cols)
    sheet = Image.new("RGBA", (cols * 32, rows * 32), (0, 0, 0, 0))
    atlas = {"frames": {}, "meta": {"size": [cols * 32, rows * 32], "spriteSize": 32}}
    for i, n in enumerate(names):
        im = Image.open(os.path.join(OUT, "pixel", n + ".png")).convert("RGBA")
        x, y = (i % cols) * 32, (i // cols) * 32
        sheet.paste(im, (x, y))
        atlas["frames"][n] = {"x": x, "y": y, "w": 32, "h": 32}
    sheet.save(os.path.join(OUT, "spritesheet.png"))
    with open(os.path.join(OUT, "atlas.json"), "w") as f:
        json.dump(atlas, f, indent=2)

    print(f"v4 pack written through style kit: {len(made)} stamps")
    print(f"sheet {cols*32}x{rows*32}, atlas frames {len(atlas['frames'])}")


if __name__ == "__main__":
    main()
