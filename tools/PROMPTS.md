# Stamp prompt recipe (locked)

Every stamp generation uses this template. Do not improvise the style block — the
consistency of the pack depends on it being identical each time.

## Reference image is mandatory

Pass the approved anchor stamp as an **image reference** on every call. Text alone
drifts; a reference image locks line weight, wash strength and palette.

Anchor by group:

| Group | Anchor file |
|-------|-------------|
| Buildings | `assets/ai/b1/cut/town-256.png` |
| Landforms | `assets/ai/b1/cut/mountain-256.png` |
| Flora | `assets/ai/b1/cut/tree-256.png` |
| Water & travel | `assets/ai/hero/ship-256.png` |

When a group gets its first new approval, promote it to anchor for the rest of that group.

## Template

```
Hand-painted antique cartography stamp of {SUBJECT}. {ONE OR TWO SPECIFIC FEATURES}.
Watercolour with a fine dark-brown ink line, light transparent washes, muted warm
palette of parchment cream, {MATERIAL COLOURS}, umber.
The background must be a completely FLAT, EVEN, UNTEXTURED solid fill of parchment
colour #EFE3C2 with no paper grain, no staining, no shading, no vignette.
The object is free-standing with an open irregular silhouette, NOT inside a circle,
NOT inside an oval, no medallion, no vignette frame, no etched border.
Light from the upper left, soft shadow falling to the lower right.
Facing straight on, isolated single object, generous empty margin on all sides,
nothing else in frame, no text, no labels, no border, no frame, no grid.
```

## Negatives (concrete, not vague)

These are the failure modes actually observed:

- `medallion` — city came back inside a round frame
- `paper texture / grain` — village came back with a textured background that
  survived the cutout and became a beige box
- `border / frame / vignette`
- `text / labels / numbers`
- `multiple objects / scattered props`
- `hard black outline` — clashes with the wash
- `saturated blue-violet` — not in the palette

If a generation violates one of these, do not fix it in post. Regenerate with the
negative made explicit and the offending word removed from the subject line.

## Seed discipline

Record in `TESTING.md`: subject, date, which anchor was used, and the QA verdict.
Keeper images get their prompt and anchor noted next to them. Without this, a
later re-run cannot reproduce the pack.

## Acceptance gate

Nothing is installed into `sprites/ai/` before it passes `tools/qa_stamps.py`.
The gate is the authority, not the eye. A stamp that looks good but fails the
gate gets regenerated, because the gate encodes rules the eye forgets at 2am.
