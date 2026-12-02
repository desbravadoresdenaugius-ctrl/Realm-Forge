#!/usr/bin/env python3
"""
Turn AI watercolour renders (flat parchment background) into transparent stamps.

Background is near-uniform parchment; we flood fill from the corners with a
tolerance, then feather the matte so the watercolour edge stays soft.
"""
import os, sys
from collections import deque
from PIL import Image, ImageFilter

SRC = os.path.join(os.path.dirname(__file__), "..", "assets", "ai")
DST = os.path.join(os.path.dirname(__file__), "..", "assets", "ai")


def flood_alpha(img, tol=26):
    """Alpha 0 where the flat background connects to the image border."""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    # sample background from the four corners
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    def is_bg(c):
        return abs(c[0] - bg[0]) < tol and abs(c[1] - bg[1]) < tol and abs(c[2] - bg[2]) < tol

    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            q.append((x, y))
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        p = px[x, y]
        if not is_bg(p):
            continue
        px[x, y] = (p[0], p[1], p[2], 0)
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))

    # soften the matte a touch so the wash edge is not jagged
    alpha = img.split()[3].filter(ImageFilter.GaussianBlur(1.2))
    img.putalpha(alpha)
    return img


def soft_cutout(img, near=18, far=64, ink_guard=120):
    """
    Alpha from colour distance to the parchment, not from connectivity.
    That removes both the paper rectangle AND the pale watercolour halo,
    while a luminance guard keeps the dark ink line intact.
    """
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            dist = ((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2) ** 0.5
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            # parchment luminance ~ 225; ink is far darker
            if lum < ink_guard:
                alpha = 255 if dist > near else 0
            elif dist <= near:
                alpha = 0
            elif dist >= far:
                alpha = 255
            else:
                t = (dist - near) / (far - near)
                alpha = int(255 * (t * t * (3 - 2 * t)))  # smoothstep
            if unmix and 0 < alpha < 255:
                a = alpha / 255.0
                rgb_out = []
                for c, pv in ((r, paper[0]), (g, paper[1]), (b, paper[2])):
                    v = (c - (1 - a) * pv) / a
                    rgb_out.append(max(0, min(255, int(round(v)))))
                px[x, y] = (rgb_out[0], rgb_out[1], rgb_out[2], alpha)
            else:
                px[x, y] = (r, g, b, alpha)
    return img


def luminance_cutout(img, lo=150, hi=205, ink=110, feather=1.0,
                     paper=(239, 227, 194), unmix=True):
    """
    Best matte for watercolour on parchment: alpha is driven by how much darker
    each pixel is than the paper. Pale halos die, ink survives, graded wash stays.
    lo  = luminance that is definitely paper (alpha 0)
    hi  = luminance that is definitely paint (alpha 255)
    ink = pixels darker than this are forced fully opaque

    unmix: the source pixels were painted ON parchment, so a semi-transparent
    edge pixel holds a blend of paint and paper. Leaving it as-is bakes paper
    white into the RGB, and on a dark map that shows up as a pale halo around
    every stamp. Solving the compositing equation  C = a*F + (1-a)*paper  for
    the foreground colour F removes the contamination and lets the edge sit on
    any background.
    """
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum <= ink:
                alpha = 255
            elif lum >= hi:
                alpha = 0
            elif lum <= lo:
                alpha = 255
            else:
                t = (hi - lum) / (hi - lo)
                alpha = int(255 * (t * t * (3 - 2 * t)))
            if unmix and 0 < alpha < 255:
                a = alpha / 255.0
                rgb_out = []
                for c, pv in ((r, paper[0]), (g, paper[1]), (b, paper[2])):
                    v = (c - (1 - a) * pv) / a
                    rgb_out.append(max(0, min(255, int(round(v)))))
                px[x, y] = (rgb_out[0], rgb_out[1], rgb_out[2], alpha)
            else:
                px[x, y] = (r, g, b, alpha)
    if feather:
        from PIL import ImageFilter
        img.putalpha(img.split()[3].filter(ImageFilter.GaussianBlur(feather)))
    return img


def keep_central_blob(img, dilate=3, min_keep=0.01):
    """
    The artwork is the blob near the centre; paper texture clings at the edges.
    Dilate the alpha so a wash with soft edges stays connected, keep every blob
    that overlaps the central 60% box and is heavier than min_keep of the total,
    discard the rest.
    """
    from collections import deque
    from PIL import ImageFilter
    img = img.convert("RGBA")
    w, h = img.size
    solid = img.split()[3].point(lambda a: 255 if a > 40 else 0)
    grown = solid.filter(ImageFilter.MaxFilter(dilate * 2 + 1))
    gp = grown.load()
    px = img.load()
    seen = bytearray(w * h)
    blobs = []
    for sy in range(h):
        for sx in range(w):
            if seen[sy * w + sx] or gp[sx, sy] == 0:
                continue
            blob = []
            q = deque([(sx, sy)])
            seen[sy * w + sx] = 1
            while q:
                x, y = q.popleft()
                blob.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and gp[nx, ny]:
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            blobs.append(blob)
    if not blobs:
        return img
    x0, y0, x1, y1 = w * 0.2, h * 0.2, w * 0.8, h * 0.8
    total = max(len(b) for b in blobs)
    keep = set()
    for b in blobs:
        cx = sum(p[0] for p in b) / len(b)
        cy = sum(p[1] for p in b) / len(b)
        heavy = len(b) >= max(400, total * min_keep)
        central = x0 <= cx <= x1 and y0 <= cy <= y1
        if heavy and central:
            keep.update(b)
    for y in range(h):
        for x in range(w):
            if (x, y) not in keep:
                r, g, b, a = px[x, y]
                px[x, y] = (r, g, b, 0)
    return img


def paper_key_cutout(img, lo=16, hi=70, paper=(239, 227, 194), unmix_min_alpha=96):
    """
    The matte for stamps generated against an explicitly FLAT parchment fill.

    luminance_cutout asked "is this pixel darker than paper?", which is wrong for
    pale subjects: sunlit stone in a castle is light, so it was read as paper and
    every lit tower turned into a window through which the map showed. Now that
    the prompt pins the background to a single known colour, the question becomes
    "how far is this pixel from the paper colour?" — pale stone sits far from
    parchment in hue and stays opaque, while the flat fill sits within ~20 and
    becomes transparent.

    Edge pixels are a blend of paint and paper. Above unmix_min_alpha the
    compositing equation is solved to recover the true foreground colour, so the
    edge can sit on any background without a parchment halo. Below that the
    division is numerically unstable and would ring in bright colours, so those
    pixels keep their raw colour.
    """
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            d = ((r - paper[0]) ** 2 + (g - paper[1]) ** 2 + (b - paper[2]) ** 2) ** 0.5
            if d <= lo:
                a = 0
            elif d >= hi:
                a = 255
            else:
                t = (d - lo) / (hi - lo)
                a = int(255 * (t * t * (3 - 2 * t)))
            if a >= unmix_min_alpha:
                al = a / 255.0
                rgb = [max(0, min(255, int(round((c - (1 - al) * pv) / al))))
                       for c, pv in ((r, paper[0]), (g, paper[1]), (b, paper[2]))]
                px[x, y] = (rgb[0], rgb[1], rgb[2], a)
            else:
                px[x, y] = (r, g, b, a)
    return img


def hero_cutout(img, paper=(239, 227, 194), margin=None, feather=0.8,
                centre_frac=0.30, near=120, verbose=False):
    """
    The matte that finally handles pale subjects.

    Colour thresholds cannot separate "pale snow inside the mountain" from
    "parchment outside it" — both sit within a few units of the paper colour,
    so a global threshold either keeps the background or makes the snow
    translucent, and a translucent mountain lets the map show through its peak.

    This cuts by enclosure instead. Flood the border through paper-coloured
    pixels only: the outside is reachable, the snow inside the mountain is not,
    so the snow survives at full opacity. Two clean-up passes follow:
      1. the tolerance is measured from each image's own border band, because
         every render's paper sits a different distance from the nominal colour
      2. components are kept only if they overlap the central region, which is
         where a stamp's subject always is — paper grain and detached wash
         splinters sit out at the edges and are dropped
    Edges are unmixed so no cream cast rides along the silhouette.
    """
    import math
    from collections import deque
    from PIL import ImageFilter

    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size

    # 1. Measure this image's own background spread
    dists = []
    band = max(2, min(w, h) // 40)
    for y in list(range(band)) + list(range(h - band, h)):
        for x in range(0, w, 2):
            r, g, b, _ = px[x, y]
            dists.append(math.dist((r, g, b), paper))
    for x in list(range(band)) + list(range(w - band, w)):
        for y in range(0, h, 2):
            r, g, b, _ = px[x, y]
            dists.append(math.dist((r, g, b), paper))
    dists.sort()
    base = dists[int(len(dists) * 0.95)]

    # Pick the tolerance adaptively when no explicit margin is given. Too tight
    # and the paper box survives; too loose and pale rock is eaten. Try a ladder
    # and take the first setting whose outside region drops clear of the centre.
    def flood(tol):
        paperish = bytearray(w * h)
        for y in range(h):
            row = y * w
            for x in range(w):
                r, g, b, _ = px[x, y]
                if math.dist((r, g, b), paper) <= tol:
                    paperish[row + x] = 1
        outside = bytearray(w * h)
        q = deque()
        for x in range(w):
            for y in (0, h - 1):
                if paperish[y * w + x] and not outside[y * w + x]:
                    outside[y * w + x] = 1
                    q.append((x, y))
        for y in range(h):
            for x in (0, w - 1):
                if paperish[y * w + x] and not outside[y * w + x]:
                    outside[y * w + x] = 1
                    q.append((x, y))
        while q:
            x, y = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and not outside[ny * w + nx] and paperish[ny * w + nx]:
                    outside[ny * w + nx] = 1
                    q.append((nx, ny))
        return outside

    def residue(outside_map):
        """
        Paper grain that survived the flood shows up as many small islands
        floating away from the subject. Score it, so a tolerance that leaves
        dust behind can be rejected instead of shipped.
        """
        keepm = bytearray(w * h)
        for i in range(w * h):
            if not outside_map[i]:
                keepm[i] = 1
        cx0, cy0 = int(w * 0.18), int(h * 0.18)
        cx1, cy1 = int(w * 0.82), int(h * 0.82)
        seen = bytearray(w * h)
        islands = 0
        for i in range(w * h):
            if not keepm[i] or seen[i]:
                continue
            comp = []
            qq = deque([(i % w, i // w)])
            seen[i] = 1
            central = False
            while qq:
                x, y = qq.popleft()
                comp.append((x, y))
                if cx0 <= x <= cx1 and cy0 <= y <= cy1:
                    central = True
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        j = ny * w + nx
                        if keepm[j] and not seen[j]:
                            seen[j] = 1
                            qq.append((nx, ny))
            if len(comp) >= 40 and not central:
                islands += 1
        return islands

    if margin is None:
        cx, cy = w // 2, h // 2
        best = None
        fallback = None
        for m in (2, 5, 8, 12, 16, 20, 26, 32):
            cand = flood(base + m)
            cleared = sum(cand) / (w * h)
            if cand[cy * w + cx] or not (0.10 <= cleared <= 0.85):
                continue
            fallback = (base + m, cand)
            # prefer the tightest tolerance that also leaves no grain behind
            if residue(cand) <= 2:
                best = (base + m, cand)
                break
        if best is None:
            best = fallback or (base + 32, flood(base + 32))
        tol, outside = best
    else:
        tol = base + margin
        outside = flood(tol)
    if verbose:
        print(f"    tol {tol:.1f} (base {base:.1f})")

    # 2. keepset = everything the border flood could not reach
    keepset = bytearray(w * h)
    for i in range(w * h):
        if not outside[i]:
            keepset[i] = 1

    # 3. Keep components that touch the central region
    cx0, cy0 = int(w * (0.5 - centre_frac)), int(h * (0.5 - centre_frac))
    cx1, cy1 = int(w * (0.5 + centre_frac)), int(h * (0.5 + centre_frac))
    seen = bytearray(w * h)
    solid = bytearray(w * h)
    for i in range(w * h):
        if not keepset[i] or seen[i]:
            continue
        comp = []
        qq = deque([(i % w, i // w)])
        seen[i] = 1
        central = False
        while qq:
            x, y = qq.popleft()
            comp.append((x, y))
            if cx0 <= x <= cx1 and cy0 <= y <= cy1:
                central = True
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h:
                    j = ny * w + nx
                    if keepset[j] and not seen[j]:
                        seen[j] = 1
                        qq.append((nx, ny))
        if central and len(comp) >= near:
            for x, y in comp:
                solid[y * w + x] = 1

    alpha = Image.new("L", (w, h), 0)
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            if solid[y * w + x]:
                ap[x, y] = 255
    # Hard mask before any blur. Interior/exterior must be decided here, while
    # the shape still has a crisp boundary; after feathering every edge pixel is
    # partial, so a flood through "mostly transparent" pixels leaks inward.
    hard = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if ap[x, y] > 24:          # any ink at all counts; feather must not open the rim
                hard[y * w + x] = 1

    if feather:
        alpha = alpha.filter(ImageFilter.GaussianBlur(feather))
    ap = alpha.load()
    for x in range(w):
        ap[x, 0] = 0
        ap[x, h - 1] = 0
    for y in range(h):
        ap[0, y] = 0
        ap[w - 1, y] = 0

    out = img.copy()
    op = out.load()

    # Interior must be fully opaque. Partial alpha is only legitimate on the
    # one-pixel silhouette edge. The feather pass blurs across the whole shape,
    # so pale interior regions end up with alpha in the 200s and the map colour
    # shows through the snow — which reads as broken transparency. Anything the
    # border cannot reach through transparent pixels is inside the artwork.
    exterior = bytearray(w * h)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not hard[y * w + x] and not exterior[y * w + x]:
                exterior[y * w + x] = 1
                dq.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not hard[y * w + x] and not exterior[y * w + x]:
                exterior[y * w + x] = 1
                dq.append((x, y))
    while dq:
        x, y = dq.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h:
                j = ny * w + nx
                if not exterior[j] and not hard[j]:
                    exterior[j] = 1
                    dq.append((nx, ny))

    for y in range(h):
        for x in range(w):
            r, g, b, _ = op[x, y]
            a = ap[x, y]
            if a == 0:
                op[x, y] = (r, g, b, 0)
            elif not exterior[y * w + x]:
                op[x, y] = (r, g, b, 255)          # inside the drawing: solid
            else:
                al = a / 255.0                      # edge: keep the soft cut
                rgb = [max(0, min(255, int(round((c - (1 - al) * pv) / al))))
                       for c, pv in ((r, paper[0]), (g, paper[1]), (b, paper[2]))]
                op[x, y] = (rgb[0], rgb[1], rgb[2], a)
    return out


def contour_cutout(img, ink=135, seal=2, feather=1, paper=(239, 227, 194)):
    """
    Cut by the ink contour instead of by colour.

    Every stamp is painted with a continuous dark-brown outline. Colour mattes
    keep failing on pale subjects because pale snow is nearly the colour of the
    background, so the matte makes it translucent and the map leaks through the
    mountain. A contour cut cannot make that mistake: it floods in from the
    border and stops at the ink. Whatever the flood cannot reach is inside the
    drawing, so it stays fully opaque — white snow, pale ice, bare parchment
    highlights, all of it.

    ink    luminance below which a pixel counts as the outline
    seal   dilate the outline before flooding, to close hairline gaps
    feather soften the resulting edge by this many px
    """
    from collections import deque
    from PIL import ImageFilter

    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()

    # barrier = the ink outline, thickened slightly so gaps cannot leak
    barrier = Image.new("L", (w, h), 0)
    bp = barrier.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if 0.299 * r + 0.587 * g + 0.114 * b < ink:
                bp[x, y] = 255
    if seal:
        barrier = barrier.filter(ImageFilter.MaxFilter(seal * 2 + 1))
    bp = barrier.load()

    outside = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not bp[x, y] and not outside[y * w + x]:
                outside[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not bp[x, y] and not outside[y * w + x]:
                outside[y * w + x] = 1
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not outside[ny * w + nx] and not bp[nx, ny]:
                outside[ny * w + nx] = 1
                q.append((nx, ny))

    alpha = Image.new("L", (w, h), 255)
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            if outside[y * w + x] or bp[x, y]:
                ap[x, y] = 0
    if feather:
        alpha = alpha.filter(ImageFilter.GaussianBlur(feather))

    # outer margin must be born transparent: the blur bleeds a ring back in
    ap = alpha.load()
    for x in range(w):
        ap[x, 0] = 0; ap[x, h - 1] = 0
    for y in range(h):
        ap[0, y] = 0; ap[w - 1, y] = 0

    out = img.copy()
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = op[x, y]
            a = ap[x, y]
            if a == 0:
                op[x, y] = (r, g, b, 0)
            elif a >= 240:
                op[x, y] = (r, g, b, 255)
            else:
                # edge pixels sat on paper; unmix so they carry no cream cast
                al = a / 255.0
                rgb = [max(0, min(255, int(round((c - (1 - al) * pv) / al))))
                       for c, pv in ((r, paper[0]), (g, paper[1]), (b, paper[2]))]
                op[x, y] = (rgb[0], rgb[1], rgb[2], a)
    return out


def fill_interior(img, passes=3, alpha_threshold=230):
    """
    A stamp is a solid object, but a luminance matte can leave the inside
    semi-transparent wherever the paint is pale: light stone in a castle becomes
    a window through to the map behind it. Flood-fill the transparent region in
    from the border; anything the flood cannot reach is interior, so it is
    forced fully opaque. Runs `passes` times to close thin bleeds where the
    exterior leaks through a gap in the palette edge.
    """
    from collections import deque
    from PIL import ImageFilter
    img = img.convert("RGBA")
    for _ in range(max(1, passes)):
        w, h = img.size
        a = img.split()[3]
        solid = a.point(lambda v: 255 if v > alpha_threshold else 0)
        solid = solid.filter(ImageFilter.MaxFilter(3))      # seal pinholes first
        sp = solid.load()
        outside = bytearray(w * h)
        q = deque()
        for x in range(w):
            for y in (0, h - 1):
                if sp[x, y] == 0 and not outside[y * w + x]:
                    outside[y * w + x] = 1
                    q.append((x, y))
        for y in range(h):
            for x in (0, w - 1):
                if sp[x, y] == 0 and not outside[y * w + x]:
                    outside[y * w + x] = 1
                    q.append((x, y))
        while q:
            x, y = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and not outside[ny * w + nx] and sp[nx, ny] == 0:
                    outside[ny * w + nx] = 1
                    q.append((nx, ny))
        px = img.load()
        changed = 0
        for y in range(h):
            for x in range(w):
                if sp[x, y] == 0 and not outside[y * w + x]:
                    r, g, b, al = px[x, y]
                    if al < 255:
                        px[x, y] = (r, g, b, 255)
                        changed += 1
        if not changed:
            break
    return img


def drop_islands(img, min_area=400):
    """
    Remove specks and edge slivers left by paper grain, keeping the big
    connected artwork. Flood fill on the alpha channel.
    """
    from collections import deque
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    seen = bytearray(w * h)
    for sy in range(h):
        for sx in range(w):
            if seen[sy * w + sx] or px[sx, sy][3] < 24:
                continue
            # collect one blob
            blob = []
            q = deque([(sx, sy)])
            seen[sy * w + sx] = 1
            while q:
                x, y = q.popleft()
                blob.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny][3] >= 24:
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            if len(blob) < min_area:
                for x, y in blob:
                    r, g, b, a = px[x, y]
                    px[x, y] = (r, g, b, 0)
    return img


def drop_slivers(img, min_frac=0.004, min_px=120):
    """
    Delete small detached marks, keeping the main drawing.

    Watercolour renders carry specks near the silhouette: a fleck of wash under
    a mountain's base, a dab beside a tree. They survive a border flood because
    they are paint, not paper — but they read as dirt floating next to the
    stamp, and on a dark map they look like holes in the artwork. The main mass
    is kept whatever its size; anything much smaller goes.
    """
    from collections import deque

    img = img.convert("RGBA")
    w, h = img.size
    a = img.split()[3]
    px = a.load()
    solid = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if px[x, y] > 40:
                solid[y * w + x] = 1

    seen = bytearray(w * h)
    comps = []
    for i in range(w * h):
        if not solid[i] or seen[i]:
            continue
        comp = []
        q = deque([(i % w, i // w)])
        seen[i] = 1
        while q:
            x, y = q.popleft()
            comp.append((x, y))
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h:
                    j = ny * w + nx
                    if solid[j] and not seen[j]:
                        seen[j] = 1
                        q.append((nx, ny))
        comps.append(comp)
    if not comps:
        return img

    biggest = max(comps, key=len)
    limit = max(min_px, len(biggest) * min_frac)

    # A washed leaf or a fleck of spray can be a sizeable patch, so size alone
    # is not enough: a fragment must also sit close to the main mass to belong
    # to it. Anything far away is loose paint on the paper.
    bx0 = min(p[0] for p in biggest); bx1 = max(p[0] for p in biggest)
    by0 = min(p[1] for p in biggest); by1 = max(p[1] for p in biggest)
    reach = max(bx1 - bx0, by1 - by0) * 0.12

    # A patch that is essentially the paper colour is leftover background, not
    # subject: it stayed opaque because the flood could not reach it, but it
    # carries no paint. Pale snow stays, because snow sitting inside a drawing
    # is surrounded by ink and the main mass; a fleck alone on the paper is not.
    def is_pale_wash(comp):
        """
        Leftover background, as opposed to pale paint. The distinction is not
        distance from the paper colour: leftover cream is often LIGHTER than the
        nominal parchment (249,239,217 against 239,227,194). What marks it is
        being bright and nearly colourless at once. Snow inside a drawing is
        blue-tinted and sits within the ink contour, so it does not qualify.
        """
        rs = gs = bs = 0
        for x, y in comp:
            r, g, b, _ = op0[x, y]
            rs += r; gs += g; bs += b
        n = len(comp)
        r, g, b = rs / n, gs / n, bs / n
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        sat = max(r, g, b) - min(r, g, b)
        return lum > 228 and sat < 30

    def near_main(comp):
        for x, y in comp:
            dx = max(bx0 - x, 0, x - bx1)
            dy = max(by0 - y, 0, y - by1)
            if (dx * dx + dy * dy) ** 0.5 <= reach:
                return True
        return False

    out = img.copy()
    op = out.load()
    op0 = img.load()
    for comp in comps:
        if comp is biggest:
            continue
        pale = is_pale_wash(comp)
        if len(comp) < limit or pale or not near_main(comp):
            for x, y in comp:
                r, g, b, _ = op[x, y]
                op[x, y] = (r, g, b, 0)
    return out


def trim_and_fit(img, size=256, pad=6):
    """
    Crop to the artwork, then fit into a square with margins.

    Resampling has to be done with care on the alpha channel. LANCZOS is right
    for the colour, but applied to alpha it sprinkles partial values across the
    whole interior, and a stamp whose snow is 15% transparent shows the map
    through it. So: resize the colour and the hard silhouette separately, keep
    the soft alpha only within one pixel of that silhouette, and force the
    interior solid.
    """
    from PIL import ImageFilter

    bbox = img.split()[3].getbbox()
    if not bbox:
        return img
    art = img.crop(bbox)
    scale = (size - pad * 2) / max(art.size)
    tw, th = max(1, int(art.width * scale)), max(1, int(art.height * scale))

    hard = art.split()[3].point(lambda a: 255 if a > 127 else 0)
    rgb = art.convert("RGB").resize((tw, th), Image.LANCZOS)

    # The silhouette is carried as a binary mask and resampled with NEAREST.
    # Any interpolating filter would invent intermediate alpha all through the
    # interior, which is exactly what makes a stamp look see-through.
    mask = hard.resize((tw, th), Image.NEAREST)

    # Close hairline gaps, then erode one pixel so the soft ring can live on the
    # boundary without any of it falling inside the shape.
    closed = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    inner = closed.filter(ImageFilter.MinFilter(3))
    ring = Image.new("L", (tw, th), 0)
    cp, ip2, rp = closed.load(), inner.load(), ring.load()
    for y in range(th):
        for x in range(tw):
            if cp[x, y] and not ip2[x, y]:
                rp[x, y] = 255
    soft_ring = ring.filter(ImageFilter.GaussianBlur(0.8))

    final = Image.new("L", (tw, th), 0)
    fp, sp, op = final.load(), soft_ring.load(), inner.load()
    for y in range(th):
        for x in range(tw):
            fp[x, y] = 255 if op[x, y] else sp[x, y]

    art = rgb.convert("RGBA")
    art.putalpha(final)

    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2))
    return out


if __name__ == "__main__":
    for name in ("castle", "dragon", "ship"):
        src = os.path.join(SRC, f"{name}-raw.png")
        if not os.path.exists(src):
            print("missing", src); continue
        im = Image.open(src)
        cut = flood_alpha(im)
        big = trim_and_fit(cut, 256)
        big.save(os.path.join(DST, f"{name}-256.png"))
        small = trim_and_fit(cut, 128)
        small.save(os.path.join(DST, f"{name}-128.png"))
        print(f"{name}: cut + trimmed")
