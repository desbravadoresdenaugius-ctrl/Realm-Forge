# RealmForge art style bible

One page. Every stamp in the pack follows these rules. If a stamp breaks a rule, the stamp is wrong.

## 1. What the pack is

Hand-painted cartography stamps for parchment maps. Medieval, warm, slightly worn. Think woodcut that learned watercolour, not vector icons and not game pixel art.

The unit of design is the **silhouette**: a stamp must be readable as a black shape at 32 px. If you cannot name it at 32 px, it is not finished.

## 2. Shape language

- **Round for living, angular for built.** Trees, hills and clouds are curved. Walls, roofs, towers and tools are straight with a single bevel.
- **Never symmetric.** Every piece is tilted 1–4° or off-centre. Perfect symmetry reads as machine-made.
- **Three masses maximum.** Any stamp is composed of at most three big shapes plus detail. More than three reads as noise at map scale.
- **Base at the ground line.** All stamps sit on y = 112 of 128 and carry a soft elliptical ground shadow. Nothing floats.

## 3. Palette: twelve colours, one ramp rule

| # | Name | Hex | Used for |
|---|------|-----|----------|
| 1 | Ink | `#2b2118` | every outline, deepest shadow |
| 2 | Paper | `#efe3c2` | highlight, parchment, sails |
| 3 | Bone | `#cfc4ae` | secondary highlight, stone tops |
| 4 | Stone | `#8d867a` | walls, rock, ruins |
| 5 | Stone deep | `#5f594f` | stone in shadow, caves |
| 6 | Wood | `#63432c` | timber, trunks, hulls |
| 7 | Wood deep | `#3f2a1a` | timber in shadow, roofs |
| 8 | Grass | `#4f7a3a` | foliage, fields |
| 9 | Grass deep | `#35552a` | foliage in shadow, marsh |
| 10 | Water | `#3a7ca5` | rivers, sea, cloth accents |
| 11 | Accent | `#a8332a` | banners, fire, one focal point |
| 12 | Gold | `#c9a86a` | metal, lamp light, treasure |

**Ramp rule.** No material invents a colour. Each material takes one of the twelve and derives its three values with two fixed operations:

- `shade(c)` = mix 32% toward Ink
- `tint(c)` = mix 26% toward Paper

That is why a grey wall and a gold lamp look like they were painted the same afternoon. Never sample an arbitrary new hue.

**Colour budget per stamp:** one core material + paper + ink + at most one accent. Gold and red never appear on the same stamp unless it is a hero piece.

## 4. Value structure: three levels, no more

Every mass gets exactly three values: **shadow, base, highlight**. No fourth. Shadow sits on the side away from the light, highlight on the up-facing edge, base fills the rest.

Material assignment:

- Stone: shadow `stone deep`, base `stone`, highlight `bone`
- Timber: shadow `wood deep`, base `wood`, highlight `tint(wood, .26)`
- Foliage: shadow `grass deep`, base `grass`, highlight `tint(grass, .26)`
- Water: shadow `shade(water, .32)`, base `water`, highlight `tint(water, .26)`
- Cloth/snow: shadow `shade(paper, .26)`, base `paper`, highlight Paper
- Metal/light: shadow `shade(gold, .32)`, base `gold`, highlight `tint(gold, .26)`

## 5. Light

One light, always **upper left**, roughly 45°.

- Up and left faces: highlight
- Down and right faces: shadow
- Extruded sides (walls, hulls) are shadow
- Cast shadows fall **down and right**, soft, 30% ink, never hard black

If a stamp is lit from anywhere else it looks borrowed from another pack. This single rule does more for coherence than any other.

## 6. Outline

- One ink contour, **2.5 px at 128 px** (rendered at 4× and downsampled, so it stays crisp).
- Outline is closed and continuous. No gaps at joins, no double lines.
- **Interior detail never gets an outline.** Windows, planks, scales and bricks are flat fills. Only outer silhouettes and major internal divisions (gate arch, roof ridge) are inked.
- Never outline shadow or highlight shapes.

## 7. Detail budget

Count detail marks per stamp, cap at **twelve**. The budget, in priority order:

1. Silhouette (free — it is the outline)
2. One focal detail with the accent colour (a banner, a lit window, an eye)
3. One texture pass: 6–9 marks, small, only on the base value
4. Nothing else

Texture marks are 1–2 px, low contrast, and **stop at the shadow edge**. A wall gets stone courses, a hull gets two plank lines, a wing gets three spars — not all of them at once.

## 8. Heroes

Three stamps carry the style and everything else is measured against them: **castle, dragon, ship**. They get the full budget, more masses, and the accent colour. They are the reference; when in doubt, open them and match the value structure.

## 9. Don'ts

- No gradients in the fill. Three flat values only.
- No pure black, no pure white, no saturated blue-violet.
- No drop shadows on individual details (only the ground shadow).
- No symmetry, no grid alignment, no perfect circles.
- No mixing a cool grey with a warm grey in one stamp.
- No text, no numbers, no UI shapes.

## 10. Production

- Render at 4× (512 px), downsample with LANCZOS to 128 px. That is what gives the soft painted edge.
- Pixel set: downsample to 32 px, quantise to 16 colours, hard alpha. Same silhouette survived.
- Sprite sheet: 8 columns of the 32 px set, `atlas.json` alongside.

Generated by `tools/style_kit.py` + `tools/generate_sprites_v4.py`. The kit enforces light direction, outine width, baseline and ramp rule in code, so new stamps inherit the style instead of imitating it.

---

## 11. AI Watercolour & Top-Down City (`td_*`) Pipeline

Beyond the original 52 procedural/classic stamps, RealmForge ships **116 watercolour stamps** in `sprites/ai/` (**348 PNGs total** = 116 × 3 mip tiers, 0 orphans):

- **80 world / regional / relief stamps:** 52 classic world + 24 `rl_*` relief/biome (`src/relief-stamps.js`) + 4 `regional_*` stamps.
- **36 top-down city stamps (`td_*`):** 36/36 registered in `CITY_WATERCOLOUR_IDS` (`src/citystamps.js`), with automatic procedural fallback (`drawCityPixelStamp`) while loading.

### Resolution tiers (mip pyramid)
Every stamp in `sprites/ai/` is stored in three pre-downsampled resolutions:
- **`256 px`** (`<id>.png`): full detail for large placements and 4K/8K/300 DPI exports.
- **`128 px`** (`<id>-128.png`): default working resolution for world and mid-size city stamps.
- **`64 px`** (`<id>-64.png`): small-scale placements with firmed silhouette alpha to prevent translucent fringe blur.

### Processing tools (`tools/`)
1. **Prompts:** `tools/PROMPTS.md` defines the cartographic watercolour prompt templates.
2. **Cutout (`tools/cutout_ai.py` + `tools/process_batch.py`):** `hero_cutout` performs border flood-fill matting that preserves interior pale highlights (snow, whitewash, parchment roofs), followed by `trim_and_fit` to 256 px.
3. **Downsampling (`tools/make_small_sprites.py`):** Generates `-128.png` and `-64.png` variants with firmed alpha edges.
4. **Acceptance Gate (`tools/qa_stamps.py`):** Rejects stamps that fail 32 px silhouette readability or exhibit alpha fringe artifacts.

### Top-Down City (`td_*`) `-80%` Dark Cast Shadow Convention
Top-down city stamps (`td_*`) are viewed orthogonally from above and sit directly on bright parchment plazas, cobblestone, or asphalt roads. To anchor buildings cleanly onto the ground plane without heavy runtime canvas drop shadows:
- Cast shadows baked into `td_*` watercolour PNGs are darkened by **-80%** during batch post-processing, falling consistently **down-right (NW → SE light)** to match `relief.js` and `explorer3d.js`.
- Relief stamps (`rl_*`) use a soft warm-sepia ground contact shadow in `src/relief-stamps.js` so overlapping continental mountain chains blend smoothly into continuous cordilleras without dark cutout seams.

