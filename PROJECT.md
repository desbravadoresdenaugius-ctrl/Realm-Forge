# Project: RealmForge — Top-Down City Subtheme, Multi-Era Generator, Hi-Res & Real 3D

> **Nota**: Preserva integralmente a base Fase 2/3 (`071400e`, `main` porta 8001 + `phase3` porta 8002). Todos os marcos abaixo estendem o editor offline de arquivo único (`python3 tools/build.py` -> `index.html`, zero dependências externas).

## Architecture
- **Repositório base (`main`)**: `/home/antigravity/fantasy-map-maker` (preview tmux `realmforge-preview`, porta `8001`).
- **Worktree `phase3`**: `/home/antigravity/fantasy-map-maker-phase3` (Playwright `node_modules` via symlink, preview tmux `realmforge-phase3`, porta `8002`). Deve permanecer sincronizado com `main` ao final.
- **Single-File Offline Build**: `python3 tools/build.py` concatena 29 módulos em `src/build-order.json` + `src/style.css` + `src/fonts.woff2.css` em `src/template.html` -> `index.html` (`~1.67 MB`).
- **Watercolour + Procedural Fallback City Pipeline**: Estampas top-down (`td_*`) contam com **36/36 PNGs em aquarela cartográfica com sombras escuras -80%** (`sprites/ai/` em `256/128/64 px`, registradas em `CITY_WATERCOLOUR_IDS` em `src/citystamps.js`) com fallback procedural em Canvas 2D (`drawCityPixelStamp`) e carregamento preguiçoso (`-128.png` / `256 px`).
- **Multi-Era Rule-Based City Generator (`src/citygen.js`)**: PRNG determinístico (`mulberry32`), escrevendo diretamente no schema nativo `S` (`S.objects`, `S.paths`, `S.lines`, `S.shapes`, `S.texts`, `landMask`, `terrainC`, `LW_WORLD.height`, `S.subtheme`, `S.cityMeta`) para 100% de edição manual, Undo/Redo, recorte regional e extrusão 3D.
- **Hybrid WebGL1 3D Explorer (`src/explorer3d.js` + `src/explorer3d-meshes.js`)**: Substitui billboards 2D por **geometrias 3D procedurais reais em batch estático compartilhando o depth buffer** (oclusão real pelo relevo, zero deslizamento ao orbitar, rotação `o.rot` real, luz NW alinhada a `relief.js`, textura `2048px` com mipmaps, render sob demanda dirty-flag). Overlay 2D (`#explorer3dOverlay`) fica restrito a rótulos `S.texts` com fade de oclusão por horizonte.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Base bugfixes (regional, sprites, export, determinism, self-tests) | Corrigir `regional.js` (`[[x,y]]`, `markPixelsDirty`, `landDataCache`, remover `buildRelief()`, single `pushHistory`), `ui.js` exibir stamps vetoriais no catálogo, `sprites.js` limiar `usingSmallArt`, `phase2.js` `toBlob`/`downloadCanvas`, `livingworld.js` `mulberry32`, `world.js` self-test, `#regionalModal` `--t-*`, PT-BR `Regional` + 5 stamps em `src/lang.js` | M1 | Survey 1/2/3 |
| 2 | Base performance hardening | Cache de `reliefBuffer()` em `relief.js`, batch de paths em `grid.js`, hoist `parseInt` em `terrain.js`, pular `paintWater()` redundante em `history.js`, coalescência rAF em drags `interaction.js` | M1 | Survey 1 |
| 3 | High-res rendering & export foundation | `imageSmoothingQuality = 'high'`, export 4K/8K/300 DPI via `toBlob`, proteção `<= 64e6`, suporte a renderização vetorial nítida em qualquer escala mantendo `W/H` lógicos | M1 | Survey 3 & ORIGINAL_REQUEST |
| 4 | Top-down City Subtheme (`cityTopdown`) | Paleta fiel medida de `image.png` (saturação ~0.23, tinta `#0c0d13`, sombras frias `#161a24`–`#242730`, água ardósia `#34415b`, pasto oliva `#57594f`–`#747155`, pinheiros `#2c333a`, luz/vento NO→SE, névoa/vinheta ~10%) | M2 | ORIGINAL_REQUEST & Survey 3 |
| 5 | Top-Down Stamps (`src/citystamps.js`) | 36 estampas `td_*` em aquarela cartográfica (`CITY_WATERCOLOUR_IDS`, 256/128/64 px com sombras -80% em `sprites/ai/`) + fallback procedural + renderização de falésias/sulcos/ferrovias/vinheta | M2 / Next-Orders | ORIGINAL_REQUEST & Survey 1/2/3 |
| 6 | Multi-Era Real-World City Generator (`src/citygen.js`) | 6 eras (`frontier` estilo imagem de referência, `medieval`, `classical`, `renaissance`, `modern`, `contemporary`) × 6 arquétipos de terreno (`river_bend`, `gorge_crossing`, `coastal_bay`, `hilltop_valley`, `flat_plain`, `twin_rivers`), regras lógicas de mundo real, UI `#cityGenModal` (PT-BR + EN, `aria-label`, `--t-*`, desktop-only) | M3 | ORIGINAL_REQUEST & Survey 2 |
| 7 | Real 3D Procedural Meshes (`src/explorer3d.js` + `src/explorer3d-meshes.js`) | Geometrias 3D reais compartilhando depth buffer para árvores, montanhas/falésias (`png:` fix), edifícios multi-era via `o.meta`, muralhas, pontes, docas, barcos, toras; luz NW, água tematizada c/ ondas/Fresnel, fog, textura `2048px`+mipmaps, dirty-flag rAF, ray-heightfield helper, labels 2D c/ oclusão | M4 | ORIGINAL_REQUEST & Survey 2 |
| 8 | Sync `main` ↔ `phase3`, Visual & E2E Verification | Suíte Playwright `tests/city-map-e2e-test.mjs` (29/29 PASS) + inspeção visual de capturas 2D (6 eras) e 3D WebGL + regressão das suítes invariantes + rebuild & sync em portas `8001` e `8002` | M5 | ORIGINAL_REQUEST & Survey 1/3 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|--------------|--------|
| M1 | Base Correctness, Perf & Hi-Res Foundation | `regional.js`, `sprites.js`, `ui.js`, `phase2.js`, `livingworld.js`, `world.js`, `relief.js`, `grid.js`, `terrain.js`, `history.js`, `interaction.js`, `lang.js`, `template.html` (`#regionalModal`) | none | DONE (`1016 KB`, `render()` ~1900ms→4-9ms, 6/6 suites, APPROVE+CLEAN) |
| M2 | City Subtheme & Procedural Stamps | `src/00-core.js`, `src/citystamps.js` (novo), `src/sprites.js`, `src/render.js`, `src/ui.js`, `src/lang.js`, `src/build-order.json` | M1 | DONE (`1107 KB`, 36 `td_*`, `showcase.png` OK, 6/6 suites) |
| M3 | Multi-Era City Generator & UI Modal | `src/citygen.js` (novo), `src/build-order.json`, `src/history.js`, `src/template.html`, `src/style.css`, `src/ui.js`, `src/lang.js` | M2 | DONE (`1218 KB`, 6 eras + modal PT-BR, 6/6 suites, 0 overlaps, 0 meta errors) |
| M4 | Real 3D WebGL Geometry Upgrade | `src/explorer3d-meshes.js` (novo), `src/explorer3d.js`, `src/build-order.json`, `src/template.html`, `src/style.css`, `src/lang.js` | M1, M2 (uses `o.meta` contract) | DONE (`1303 KB`, 3–13 draw calls, `0.5–1.5s` SwiftShader, 5 screenshots OK, 6/6 suites) |
| M5 | Visual QA, E2E Suite & Repo Sync | `tests/city-map-e2e-test.mjs` (29/29 PASS), sync `main` ↔ `phase3`, 36/36 `td_*` watercolour library (-80% shadows), scale rebalance | M3, M4 | DONE (`~1.67 MB`, 116 stamps / 348 PNGs) |
| M6 | Next-Orders Refinements & Docs Overhaul | Refino era `contemporary`, suavização de sombras `rl_*`, lazy-load 128 px em `citystamps.js`, slope-aware grounding 3D, overhaul de documentação/handover/GitHub prep (`docaudit.py` 0 erros) | M5 | IN_PROGRESS (2026-12-30) |

## Code Layout
- `src/build-order.json` — ordem de concatenação dos 29 módulos JS
- `src/00-core.js` — `S`, `W`/`H`, `STYLES`, `activeStyle()`, `RENDER_MODES`, `TERRAINS`, `STAMP_BANDS_BY_TYPE`, `LW_WORLD`, `mulberry32`
- `src/sprites.js` — `SPRITE_IDS` (116 IDs), `SPRITE_META`, `drawRegionalStamp()`, `drawStamp()`, `loadSprites()`
- `src/citystamps.js` — biblioteca `td_*` (36/36 em `CITY_WATERCOLOUR_IDS` + fallback procedural), helpers de falésias/sulcos/ferrovias/pátio/vinheta/névoa
- `src/citygen.js` — gerador determinístico de cidades multi-era + integração com `#cityGenModal`
- `src/explorer3d-meshes.js` — construtores procedurais de malhas 3D em batch (árvores, edifícios multi-era, torres, muralhas, pontes, docas, barcos, toras, rochas)
- `src/explorer3d.js` — renderizador WebGL1 híbrido (terreno, água, fog, nuvens sutis, malhas 3D c/ depth buffer, pick helper, overlay 2D apenas para labels)
- `src/render.js`, `src/relief.js`, `src/relief-stamps.js`, `src/terrain.js`, `src/grid.js`, `src/history.js`, `src/interaction.js`, `src/regional.js`, `src/phase2.js`, `src/livingworld.js`, `src/world.js`, `src/ui.js`, `src/lang.js`, `src/responsive.js`, `src/template.html`, `src/style.css`
- `tests/` — suítes Playwright `*-test.mjs` (rodar com `node_modules` de `phase3`)
- `tools/build.py` — build único -> `index.html`

## Interface Contracts

### 1. Invariantes Obrigatórios de Qualidade (TODOS os marcos)
- **Toolbar count**: `tests/a11y-test.mjs:86` exige **exatamente 15** `.tool-btn` com `aria-label`. Novos disparadores (`#cityGenBtn`) entram em `#topActions` (como `#view3dBtn` e `#regionalCropBtn`), **NÃO** na barra `.tool-btn`.
- **Typography tokens**: apenas `--t-micro`, `--t-mini`, `--t-small`, `--t-body`, `--t-lead`, `--t-title` (`tests/voice-test.mjs`).
- **PT-BR / i18n**: todo texto visível novo deve constar em `T` / `UI_TEXT` / `_uiTextPt` em `src/lang.js` (`tests/no-english-pt-test.mjs`).
- **Desktop-only**: manter `DESKTOP_ONLY = true` em `src/responsive.js:199` e gavetas colapsáveis em `src/ui.js`.
- **Sprite packs intactos**: não remover nem alterar os 116 PNGs (`64/128/256`, 348 arquivos) em `sprites/ai/` (`tests/stamp-scale-test.mjs`).
- **Single-file offline**: zero CDNs, zero dependências externas, `python3 tools/build.py` limpo.
- **Logical canvas**: manter `W/H` lógicos (`1600×1000` em `16:10`, `1600×1600` em `1:1`) para compatibilidade com `tests/export-test.mjs`.

### 2. Schema `S` Aditivo (M2/M3 ↔ M4/History)
- `S.subtheme`: `null | 'cityTopdown'`
- `S.cityMeta`: `null | { era, archetype, seed, density, pop, bounds, windAngle }`
- `S.objects[i].meta` (opcional, usado por `citystamps.js` e `explorer3d-meshes.js`):
  `{ era, zone, height, floors, w, d, roof, wallColor, roofColor, seed }`
  - `roof`: `'gable' | 'hip' | 'flat' | 'sawtooth' | 'setback' | 'atrium' | 'dome' | 'conical' | 'arch'`
  - `w`, `d`, `height`: proporções em unidades de mapa (`W`), onde `height` guia a extrusão vertical em 3D.
- `S.paths`, `S.lines`, `S.shapes`, `S.routes`: sempre `points: [[x, y], ...]` (tuplas numéricas).
- Qualquer mutação em `landMask`/`terrainC`/`lightC`/`shadeC` deve chamar `markPixelsDirty(...)` e limpar `landDataCache = null` (quando `landMask` mudar).

### 3. Watercolour + Procedural Fallback Stamp Contract (`td_*`)
- `SPRITE_IDS` contém **116 IDs**: 52 mundo clássico + 24 `rl_*` + 4 `regional_*` + 36 `td_*`.
- `CITY_WATERCOLOUR_IDS` (`src/citystamps.js`) registra as **36/36** estampas `td_*` com PNGs externos em `sprites/ai/` (`256/128/64 px`, sombras -80%), carregados sob demanda via `_requestCityWcImg(key, size)` com fallback instantâneo para `drawCityPixelStamp()`.
- `drawStamp(g, id, x, y, size, rot, flip, meta)` despacha `td_*` para `drawCityStamp(...)` em `src/citystamps.js`, preservando compatibilidade com chamadas de 7 argumentos.

### 4. 3D Explorer Contract (M4 ↔ Core/UI)
- Preserva `openExplorer3D()`, `closeExplorer3D()`, `#view3dBtn`, `#explorer3dModal`, `#explorer3dCanvas`, `#explorer3dOverlay`, `#explorer3dExag`, `#explorer3dWater`, `#explorer3dReset`, `#explorer3dClose` e fallback gracioso quando `LW_WORLD.height === null`.
- `buildCityMeshBuffers()` em `src/explorer3d-meshes.js` recebe height sampler + `S.objects` + `S.paths` (pontes/rios) + dimensões do mundo e retorna buffers agrupados por material (opaco, translúcido) prontos para WebGL1 `drawElements` / `drawArrays`.
