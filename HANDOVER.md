# HANDOVER — RealmForge (Fase 3 + Próximas Ordens)

Documento técnico de passagem de bastão para desenvolvedores e agentes.

---

## 1. Visão Geral da Arquitetura
- **Produto:** RealmForge (*Desbravadores de Naugius*), editor e gerador offline de mapas de fantasia (mundi, regional e cidades top-down) em **arquivo único (`index.html`, ~1,67 MB)**, bilíngue (`EN` + `PT-BR`).
- **Build:** `python3 tools/build.py` concatena **29 módulos JS** listados em `src/build-order.json` + `src/style.css` + `src/fonts.woff2.css` (fontes `Cinzel` e `IMFellEnglish` em base64 subsettadas via `pyftsubset`) dentro de `src/template.html` → `index.html`. Nenhum PNG é embutido no HTML.
- **Workspaces:**
  - `main`: `/home/antigravity/fantasy-map-maker` (preview porta `8001`)
  - `phase3`: `/home/antigravity/fantasy-map-maker-phase3` (preview porta `8002`, `node_modules` via symlink)

### Carregamento Preguiçoso em 3 Camadas (3-Tier Lazy Loading)
1. **World (`src/sprites.js`):** `spritesDeferred = true` no boot — zero requisições de sprite na Home. `ensureSpritesScheduled()` dispara `loadSprites()` em rajadas de 12 (`-128.png` por padrão) apenas ao abrir o editor ou rolar um mapa.
2. **Relief (`src/relief-stamps.js`):** As 24 estampas `rl_*` são carregadas sob demanda de `sprites/ai/<id>.png`; `ensureReliefStamps()` é aguardado dentro de `ensureGeneratorStamps()`.
3. **City (`src/citystamps.js`):** `_requestCityWcImg(key, size)` carrega as 36 estampas `td_*` sob demanda dentro de `drawCityStamp()`, selecionando `-128.png` para tamanhos menores e `.png` (256 px) para tamanhos maiores/exportação hi-res, com fallback instantâneo para o kit procedural (`drawCityPixelStamp()`).

---

## 2. Módulos (`src/build-order.json` — 29 módulos)
1. `lang.js` — Dicionário completo `EN` / `PT-BR` e helper `t(key, vars)`.
2. `00-core.js` — Estado global `S`, dimensões `W`/`H`, `STYLES`, `RENDER_MODES`, `LW_WORLD`, `mulberry32`.
3. `fonts.js` — Registro de fontes e carregamento.
4. `sprites.js` — Catálogo `SPRITE_IDS` (116 IDs), `SPRITE_META`, `loadSprites()`, `drawStamp()`.
5. `relief-stamps.js` — 24 estampas de relevo/bioma `rl_*` em aquarela com sombreamento suave.
6. `citystamps-pixel.js` — Fallback procedural top-down para estampas `td_*`.
7. `citystamps.js` — Biblioteca `td_*` (36/36 em `CITY_WATERCOLOUR_IDS`), carregamento preguiçoso e elementos urbanos (falésias, sulcos, ferrovias, vinheta).
8. `citygen.js` — Gerador determinístico de cidades multi-era (6 eras × 6 arquétipos, SAT-OBB 0-overlap).
9. `terrain.js` — Água, sombreado costeiro e paletas.
10. `land.js` — Máscaras de terra (`landMask`), dab de borda e pincéis de costa.
11. `render.js` — Pipeline de composição das camadas, modos de renderização e névoa de montanha.
12. `relief.js` — Relevo sombreado (hillshade) com cache de buffer.
13. `compass.js` — Rosa dos ventos interativa com 32 linhas de rumo.
14. `frames.js` — Molduras cartográficas (*Gold*, *Ink*, *Plate*, *None*).
15. `ornament.js` — Cantoneiras, ornamentos e envelhecimento de papel.
16. `light.js` — Buffers de luz (`screen` e `multiply`).
17. `grid.js` — Grades quadrada e hexagonal em batch.
18. `generator.js` — Gerador rápido (*Randomize*).
19. `interaction.js` — Pan, zoom, ferramentas de desenho, seleção, lock-in/lock-out e menu de contexto.
20. `history.js` — Undo/Redo incremental com cache de camadas.
21. `ui.js` — Painéis, abas, catálogo, `downloadCanvas()` e exportação PNG/JPG/JSON.
22. `lore.js` — Aba `Lore` / Atlas Vivo, segredos do Mestre, links `@Nome` e exportação Gazetteer (`.md`).
23. `phase2.js` — Rios que seguem o relevo (`#riverAutoFlow`) e Estúdio de Impressão 300 DPI.
24. `world.js` — Miniaturas da Home, *Lançar dados* e autoteste embutido.
25. `livingworld.js` — Simulação tectônica, climática, rios, biomas, povos, reinos, estradas e história.
26. `responsive.js` — Layout desktop-first (`DESKTOP_ONLY = true`) e gavetas retráteis.
27. `explorer3d-meshes.js` — Construtores de malhas 3D procedurais em batch WebGL1 (35 `td_*`, 24 `rl_*`, mundo).
28. `explorer3d.js` — Explorador 3D WebGL1 híbrido (terreno, água, fog, malhas 3D com depth buffer, labels 2D).
29. `regional.js` — Recorte e geração de Sub-mapa Regional a partir do mapa mundi.

---

## 3. Inventário Completo de 116 Estampas (`sprites/ai/` = 348 PNGs)
Todas as 116 estampas existem em **3 resoluções** (`<id>.png` 256 px, `<id>-128.png` 128 px, `<id>-64.png` 64 px) em `sprites/ai/` com 0 órfãos:

| Grupo | Qtd | Prefixo / Origem | Resumo |
|---|---:|---|---|
| **Mundo clássico** | 52 | `SPRITE_IDS` (`src/sprites.js`) | Montanhas, picos, vulcão, florestas, castelos, vilas, navios, monstros, ruínas, torres, etc. |
| **Relevo / Bioma** | 24 | `rl_*` (`src/relief-stamps.js`) | `rl_mountain_*` (5), `rl_snowpeak_*` (5), `rl_hill_*` (5), `rl_spur_*` (5), `rl_canyon_gorge`, `rl_plateau_mesa`, `rl_basin_hollow`, `rl_cliff_escarpment` |
| **Regional** | 4 | `regional_*` (`src/sprites.js`) | `regional_village`, `regional_farm`, `regional_docks`, `regional_landmark` |
| **Cidade Top-Down** | 36 | `td_*` (`CITY_WATERCOLOUR_IDS` em `src/citystamps.js`) | 36/36 em aquarela cartográfica com sombras escuras **-80%** (casas, mansões, arranha-céu, fábricas, estação, forte, templos, mercados, docas, pontes, barcos, árvores, penhascos, fumaça, campo arado) |
| **Total** | **116** | **348 PNGs em `sprites/ai/`** | 100% cobertura em aquarela (80 mundo/regional/relevo + 36 cidade) |

---

## 4. Gerador de Cidades Multi-Era (`src/citygen.js`)
- **6 Eras:** `medieval` (Medieval), `classical` (Clássica), `renaissance` (Renascença), `frontier` (Fronteira/Industrial), `modern` (Moderna), `contemporary` (Contemporânea).
- **6 Arquétipos de terreno:** `river_bend`, `gorge_crossing`, `coastal_bay`, `hilltop_valley`, `flat_plain`, `twin_rivers`.
- **Zero sobreposição:** Verificação geométrica SAT-OBB (`tracker.collides()`) garantindo 0 colisões entre edifícios.
- **Ponto de atenção — Era Contemporânea (`contemporary`):**
  - Identificada como a era mais sensível visualmente após o rebalanceamento de escalas.
  - Refinos aplicados/planejados: centralizar torres do CBD dentro das quadras reais (sem invadir avenidas), criar gradiente de altura (núcleo de arranha-céus → anel misto mid-rise → subúrbios proporcionais), adicionar ruas coletoras nos quadrantes externos e melhorar coesão de estação/praça.

---

## 5. Explorador 3D WebGL1 (`src/explorer3d.js` + `src/explorer3d-meshes.js`)
- **Malhas 3D reais em batch:** 35 estampas `td_*` possuem construtores 3D dedicados (incluindo `td_smoke_wisp` translúcido); `td_field_plowed` é assado plano na textura do terreno (`FLAT_OR_UNMESHED_3D`). Todas as 24 `rl_*` e estampas de mundo também são extrudadas.
- **Assentamento sensível à inclinação (slope-aware grounding):** Amostragem de altura nos cantos do footprint para ajustar a saia (`skirt`) em terrenos inclinados e evitar cantos flutuantes em exagero de relevo (`uExag` até 2.0x), além de limites mínimos proporcionais para lotes pequenos.
- **Elevação padrão:** `1.0x`, sem bússola 2D, rótulos `S.texts` flutuantes no overlay 2D com fade de oclusão.

---

## 6. Pipeline de Aquarela & Sombras -80%
- **Recorte:** `tools/cutout_ai.py` (`hero_cutout`, `trim_and_fit`) e `tools/process_batch.py` removem fundo preservando realces claros internos e enquadram em 256 px.
- **Mips:** `tools/make_small_sprites.py` gera variantes `128 px` e `64 px` com silhueta firmada.
- **QA:** `tools/qa_stamps.py` valida legibilidade a 32 px e ausência de franja alfa.
- **Convenção `td_*` (-80%):** Estampas top-down de cidade passam por escurecimento de **-80%** nas sombras projetadas para ancorar edifícios sobre ruas e praças sem depender de drop shadow excessivo no canvas. Detalhes completos em `ART-STYLE.md` §11.

---

## 7. Testes, Sync (`main` ↔ `phase3`) e Push no GitHub
- **Build & Auditoria:**
  ```bash
  python3 tools/build.py --check   # verifica index.html + roda docaudit
  python3 tools/docaudit.py        # exige 0 contradições
  ```
- **Suítes E2E principais (Playwright):**
  ```bash
  node tests/city-map-e2e-test.mjs     # 6 eras de cidade + SAT-OBB + Undo/Redo
  node tests/phase3-e2e-test.mjs       # 3D Explorer, Regional, Lock-in/Lock-out
  node tests/world-upgrade-e2e-test.mjs # Estampas rl_* e mapa mundi
  node tests/lang-test.mjs             # EN + PT-BR
  ```
- **Regras de Sync `main` (`:8001`) ↔ `phase3` (`:8002`):**
  - Sempre reconstruir `index.html` via `python3 tools/build.py` antes de commitar.
  - **Nunca usar `git add -A`**: verificar `git status -sb` e garantir que `.agents/` e `node_modules` permaneçam ignorados (`.gitignore`).
  - Push para GitHub (`origin/phase3` / `origin/main`): pronto para envio assim que o remoto/plugin GitHub estiver conectado.
