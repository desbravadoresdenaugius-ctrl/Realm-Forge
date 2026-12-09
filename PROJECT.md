# Project: RealmForge Phase 3

## Architecture
- **Phase 2 Preservation**: `/home/antigravity/fantasy-map-maker` stays on `main` (`dbff4d9`) with `realmforge-preview` tmux session on port `8001` untouched.
- **Phase 3 Isolation**: Git worktree `/home/antigravity/fantasy-map-maker-phase3` on branch `phase3`, served by tmux session `realmforge-phase3` on port `8002`.
- **Single-File Offline Build**: `python3 tools/build.py` concatenates `src/*.js` per `src/build-order.json` + `src/style.css` + `src/fonts.woff2.css` into `src/template.html` -> `index.html`. Zero external network/CDN dependencies.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Isolated Phase 3 Worktree & Server | `phase3` branch worktree + tmux `realmforge-phase3` on port 8002 | M1 | ORIGINAL_REQUEST |
| 2 | F3a: WebGL 3D Map Explorer | "Ver em 3D" button, heightfield mesh from `LW_WORLD.height`, 2D map texture, sea plane, orbit/pan/zoom | M2 | PENDENCIAS.md |
| 3 | F3b: Regional Sub-map (Recorte) | Region selection & crop-transform of pixel layers, `LW_WORLD.height`, vectors/objects, scale | M3 | PENDENCIAS.md |
| 4 | F3b: Close-scale Regional Stamps | Dedicated stamps: vilas detalhadas, fazendas, entroncamentos, docas ampliadas, marcos locais | M3 | PENDENCIAS.md |
| 5 | Phase 3 E2E Verification | Full build, Playwright E2E suite (F3a + F3b), Phase 2 regression check | M4 | ORIGINAL_REQUEST |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|--------------|--------|
| M1 | Workspace & Env Isolation | Create `phase3` worktree, port 8002 tmux server, verify baseline build & tests | none | IN_PROGRESS |
| M2 | F3a: WebGL 3D Map Explorer | `src/explorer3d.js`, `src/build-order.json`, `src/template.html`, `src/style.css`, `src/lang.js` | M1 | PLANNED |
| M3 | F3b: Regional Sub-map & Stamps | `src/regional.js`, `src/sprites.js`, `src/00-core.js`, `src/ui.js`, `src/interaction.js`, `src/lang.js` | M2 | PLANNED |
| M4 | Final E2E Verification | Pass 100% E2E tests (`TEST_READY.md`) + Tier 5 hardening | M3 | PLANNED |

## Code Layout
- `src/00-core.js` — Globals, `W`/`H`, `LW_WORLD`, `STAMP_BANDS_BY_TYPE`
- `src/sprites.js` — `SPRITE_IDS`, `SPRITE_META`, `drawStamp()`
- `src/grid.js` — `render(targetCtx, tw, th)`
- `src/history.js` — `snapshot()`, `restore()`
- `src/ui.js`, `src/interaction.js` — UI handlers, canvas interaction
- `src/lang.js` — i18n (`en`, `pt`)
- `src/template.html`, `src/style.css`, `src/build-order.json` — HTML, CSS, JS build order
- `tests/` — Playwright `.mjs` test suites

## Interface Contracts
### M2 (`src/explorer3d.js`) ↔ Core/UI
- Reads `LW_WORLD.height`, `LW_WORLD.heightW`, `LW_WORLD.heightH`, `LW_WORLD.seaLevel` (handles `null` gracefully).
- Calls `render(offscreenCtx, texW, texH)` to bake 2D map texture.
- Exposes `openExplorer3D()` / `closeExplorer3D()` wired to `#view3dBtn` in `src/template.html`.

### M3 (`src/regional.js`) ↔ Core/History/Sprites
- `cropToRegion(rx, ry, rw, rh)` transforms pixel layers, `LW_WORLD.height`, `S.objects`, `S.texts`, `S.paths`, `S.lines`, `S.shapes`, `S.lore`, `S.routes`, `S.scale.width` and calls `pushHistory()` + `render()`.
- New regional stamps registered in `SPRITE_IDS`, `SPRITE_META`, `STAMP_BANDS_BY_TYPE`, and `drawStamp()`.
