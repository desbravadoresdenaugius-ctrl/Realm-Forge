# HANDOVER — RealmForge (Fase 3)

Documento técnico de passagem de bastão para desenvolvedores e agentes.

## 1. Visão Geral da Arquitetura
- **Produto:** RealmForge (Desbravadores de Naugius), editor e gerador de mapas de fantasia offline em **arquivo único (`index.html`)**, bilíngue (`EN` + `PT-BR`).
- **Build:** `python3 tools/build.py` concatena `src/template.html`, `src/style.css`, `src/lang.js` e os módulos JS conforme `src/build-order.json`, gerando `index.html`.
- **Worktree ativo:** `/home/antigravity/fantasy-map-maker-phase3` (branch `phase3`).

## 2. Módulos Principais
- `src/00-core.js`: Estado global (`S`, `W`, `H`, `RENDER_MODES`), utilitários de canvas.
- `src/lang.js`: Dicionário completo `EN` / `PT-BR` e função `t(key, vars)`.
- `src/world.js`: Gerador rápido da Home (*Lançar dados*) e definição interna das 11 etapas `LW_STAGES`.
- `src/livingworld.js`: Simulação tectônica/climática/histórica, gerador por descrição (`lwParseDescription`), renderização de visões parciais (`lwRenderView`), exportação estilizada (`lwExportStyledMap`) e envio ao editor (`lwToEditor`).
- `src/ui.js`: Controles do editor, `downloadCanvas(canvas, filename, mimeType, quality)` e `exportImage(type, size)`.
- `src/explorer3d.js` & `src/regional.js`: Explorador 3D WebGL e Sub-mapa Regional (Fase 3).

## 3. Alterações Recentes (Fase 3 + Refinos)
1. **Continentes orgânicos (`src/livingworld.js`):** Removidos presets simétricos; uso de *rejection sampling* com separação mínima, rotação/escala anisotrópica por continente e *domain warping* multi-oitava.
2. **Gerador por descrição (`src/livingworld.js`):** Vocabulário PT/EN expandido (incluindo numerais por extenso) e `reliefDir` desacoplado de `hasMtn`.
3. **UI do Living World (`src/template.html`, `src/livingworld.js`):** Removido `#lwStages` (*Etapas de geração*); `lwBuildTabs()` exibe apenas `LW_CURATED_VIEWS = ['height', 'climate', 'rivers', 'biomes', 'peoples', 'roads', 'final']`.
4. **Exportação PNG (`src/ui.js`, `src/livingworld.js`):** Helper `downloadCanvas()` com `canvas.toBlob()` + `URL.createObjectURL()` e `<a>` anexado ao `document.body`.
5. **Abrir no Editor (`src/livingworld.js`):** `lwToEditor(viewOverride)` lê `LW.view` e pinta `terrainCtx` conforme a visão ativa, permitindo abrir visões parciais mesmo antes de `LW.settlements`.

## 4. Testes e Verificação
- Build: `python3 tools/build.py` (deve sair com código `0` e gerar `index.html`).
- Suíte de idiomas: `node tests/lang-test.mjs` (requer servidor HTTP local ou Playwright).
- Suítes E2E: `tests/phase3-e2e-test.mjs`, `tests/export-test.mjs`, `tests/living-world-test.mjs`.
