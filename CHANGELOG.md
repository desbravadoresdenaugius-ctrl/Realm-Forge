# Changelog — RealmForge

> Ordem **mais recente no topo**. Histórico anterior (novembro/2026) arquivado em [`docs/arquivo/CHANGELOG-2026-11.md`](docs/arquivo/CHANGELOG-2026-11.md).

---

## 2026-12-30

### Marcos M1–M5 + Próximas Ordens — Cidades Multi-Era, 116 Estampas em Aquarela, 3D Real & Documentação
- **Biblioteca de 36/36 estampas top-down de cidade (`td_*`) em aquarela (`sprites/ai/`, `src/citystamps.js`):** todas as 36 estampas `td_*` registradas em `CITY_WATERCOLOUR_IDS` em 3 resoluções (`256/128/64 px` = 108 PNGs novos, totalizando **116 estampas / 348 PNGs** em `sprites/ai/`) com sombras projetadas escuras **-80%** e fallback procedural automático (`drawCityPixelStamp`).
- **Gerador de Cidades Multi-Era (`src/citygen.js`):** 6 eras (*Medieval*, *Clássica*, *Renascença*, *Fronteira/Industrial*, *Moderna*, *Contemporânea*) × 6 arquétipos de terreno, verificação SAT-OBB com 0 sobreposições, rebalanceamento de escalas (29/29 PASS em `tests/city-map-e2e-test.mjs`) e refino da era **Contemporânea (`contemporary`)** (torres centralizadas nas quadras sem invadir avenidas, gradiente de altura e ruas coletoras nos quadrantes externos).
- **Fusão de montanhas continentais (`src/relief-stamps.js`):** suavização da sombra de contato das 24 estampas `rl_*` para eliminar bordas de recorte em cordilheiras sobrepostas.
- **Performance & Lazy Loading em 3 camadas (`src/citystamps.js`, `src/sprites.js`, `src/relief-stamps.js`):** zero PNGs embutidos em `index.html` (~1,67 MB) e seleção de `-128.png` / `.png` (256 px) sob demanda para estampas `td_*`.
- **Explorador 3D WebGL1 com malhas reais (`src/explorer3d.js`, `src/explorer3d-meshes.js`):** 35 estampas `td_*` com geometria 3D procedural em batch + 1 plana (`td_field_plowed`), assentamento sensível à inclinação (slope-aware grounding) e limites mínimos proporcionais.
- **Documentação, Handover & Preparação GitHub:** atualização completa de `README.md`, `HANDOVER.md`, `ART-STYLE.md` (§11), `PROJECT.md`, `PENDENCIAS.md`, `TESTING.md`, `package.json` e `.gitignore` (ignorando `.agents/` e symlink `node_modules`), com `tools/docaudit.py` 100% verde.

---

## 2026-12-14

### Fase 3 — Explorador 3D, Sub-mapa Regional & Refinos do Living World / Exportação
- **Continentes orgânicos (`src/livingworld.js`):** substituídos os presets simétricos de `targetContinents` por posicionamento assimétrico com separação mínima, rotação e escala anisotrópica por continente e *domain warping* multi-oitava.
- **Gerador por descrição (`src/livingworld.js`):** expandido o vocabulário PT/EN (incluindo numerais por extenso) e desacoplado `reliefDir` de `hasMtn` para aplicar orientações geográficas mesmo sem palavras-chave de montanha.
- **Interface simplificada do Living World (`src/template.html`, `src/livingworld.js`):** removida a lista redundante *"Etapas de geração"* (`#lwStages`) e curadas as abas de visão parcial (`height`, `climate`, `rivers`, `biomes`, `peoples`, `roads`, `final`), ocultando `plates`, `erosion`, `realms` e `history`.
- **Exportação PNG confiável (`src/ui.js`, `src/livingworld.js`):** criado helper compartilhado `downloadCanvas()` usando `canvas.toBlob()` + `URL.createObjectURL()` com `<a>` anexado ao `document.body` em `exportImage()`, `lwExportHeightmap()` e `lwExportStyledMap()`.
- **Abrir no Editor para visões específicas (`src/livingworld.js`):** `lwToEditor(viewOverride)` agora lê `LW.view` (`peoples`, `realms`, `height`, `climate`, `biomes`, `final`) e pinta o terreno correspondente mesmo antes de `LW.settlements` ser populado.
- **Explorador 3D WebGL & Sub-mapa Regional (`src/explorer3d.js`, `src/regional.js`):** cena 3D orbitável com relevo e estampas proporcionais, gavetas retráteis desktop-first e recorte regional; Névoa de Guerra removida no commit `8b1804e`.

---

## 2026-12-08

### Fase 2 (Rios que seguem o relevo, Névoa de Guerra & Estúdio de Impressão 300 DPI)
- **F2a — Rios que seguem o relevo (`src/phase2.js`, `#riverAutoFlow`):** opção na ferramenta `Rio` que amostra `LW_WORLD.height` (com fallback por distância à costa + FBM em mapas esculpidos), traça um curso suave relevo abaixo até o mar com suavização Chaikin e espessura afunilada da nascente à foz, com suporte completo a `Undo/Redo`.
- **F2b — Névoa de Guerra para mesa de RPG (`fogC` em `src/00-core.js`, `src/phase2.js`, `src/render.js`, `src/history.js`):** controles na aba `Mapa` com pincéis *Revelar* e *Cobrir*, *Cobrir tudo* / *Revelar tudo*, *Visão dos jogadores (névoa opaca)* que oculta pinos de Lore do Mestre (integrada ao Modo Apresentação `F`) e persistência da máscara no histórico e no JSON.
- **F2c — Estúdio de Impressão de Livro (300 DPI) (`#printStudioBox` na aba `Cena`):** presets *6×9" Página dupla (3600×2700)*, *6×9" Página simples*, *A4* e *A5*, guia visual *Dobra da lombada* no `#overlayCanvas` e exportação *Miolo P&B de alto contraste* puramente monocromática (incluindo moldura e margem em `Ink`).
- **Testes:** nova suíte `tests/phase2-studio-test.mjs` (**10/10 PASS**) + regressões 100% verdes (`no-english-pt` 5/5, `panel` 35/35, `a11y` 31/31, `voice` 12/12, `lang` 44/44, `atlas-lore` 10/10, `cartography` 13/13, `plates` 12/12, `cartographer-user` 10/10).

### Fase 1 (Atlas Vivo — estilo ForgeTales + LegendKeeper) & Limpeza de artefatos abandonados
- **Nova 4ª aba `Lore` (`src/lore.js`, `src/template.html`, `src/style.css`):** Índice do Atlas buscável e filtrável, fichas com **Lore pública**, **Segredos do Mestre (privado)**, detecção de ligações **`@Nome`** clicáveis, pinos visuais no `#overlayCanvas`, preenchimento automático pelo Living World e exportação **Gazetteer (`.md`)**.
- **5 Modos de Renderização Não-Destrutivos (`RENDER_MODES` em `src/00-core.js`, `src/render.js`, `#renderModeSelect`):** *Colorido*, *Tinta (Livro P&B)*, *Gravura*, *Pergaminho* e *Atlas Político* — aplicados inclusive à bússola/título e exportados fielmente em PNG/JPG sem alterar o mapa.
- **Rotas de Viagem Fixadas pela Régua (`M`):** seletor de transporte (`Cavalo`, `A pé`, `Navio`) e botão **Fixar rota** (`#measurePinBtn`) desenhando jornadas tracejadas exportáveis com cartucho de tempo de viagem acima das montanhas.
- **Otimização / remoção de código morto:** removidos src/stamps.js (vetores legados), src/plates.js, src/worker-order.json, realmforge-plates.js (313 KB), ~220 linhas de pool Web Worker morto em `src/world.js`, `buildStampGrid()` e scripts temporários (tests/_load.mjs, _probe2.mjs, probe.mjs).

---

## 2026-12-03

### Hero alternativo em PT-BR (`assets/hero-map-pt.jpg`)
- Gerado novo mapa de capa em português (`assets/hero-map-pt.jpg`, 1400×900, título *Carta de Naugius*, rótulos em PT-BR e rios orgânicos) usando o próprio RealmForge.
- `applyLang()` agora alterna automaticamente `#heroImg` entre `assets/hero-map-pt.jpg` (PT-BR) e `assets/hero-map.jpg` (EN); verificado em `no-english-pt-test.mjs` (5/5).

### Rios orgânicos no "Lançar dados" (`rollRivers`)
- **Causa raiz:** `rollRivers()` em `src/world.js` descia um campo de distância Manhattan puro em 4 vizinhos sem suavização, gerando rios retos ou em escadinha simétrica.
- **Correção:** adicionado campo de potencial com ruído coerente 2D, caminhada em 8 vizinhos com meandro lateral suave (garantindo chegada ao mar) e 2 passes de suavização Chaikin.
- **Auditoria:** confirmado que o Randomizer (`generateWorld`) não gera rios e o Living World (`LW.rivers`) já usa fluxo sobre relevo FBM real com suavização.
- **Testes:** `feedback-cheap` 25/25 (com verificação de sinuosidade dos rios).

### Continentes exatos (FB5/FB6) + correções finais de PT-BR (Home, Living World e atalho `?`)
- **Continentes exatos (`src/livingworld.js`):** quando *Continentes alvo* (`1–6`) está definido (direto ou via *Descrever seu mundo*), o gerador agora cria K domos continentais orgânicos separados por estreitos oceânicos, eliminando o conflito com as placas tectônicas de Voronoi (verificado com `K=2 → 2` e `K=3 → 3`).
- **Home — Lançar dados (`src/world.js`):** traduzidos `rollSeed`, `rollCount` e `rollHint` (`roll.seed`, `roll.first`, `roll.count`, `roll.after`).
- **Living World inicial (`src/livingworld.js`):** traduzidas a mensagem do canvas inicial (`lw.canvas.ready`) e a mensagem de cancelamento (`lw.cancelled`).
- **Atalho `?` (`src/lang.js`):** corrigida tradução de `"This sheet"` de `"Esta folha"` para `"Ajuda e atalhos"`.
- **Testes:** `feedback-cheap` 24/24, `no-english-pt` 4/4.

### FB3b (estilo/trava de nomes), UX1 (paleta visual), R4 (proxy de IA) e descarte de R1/R2
- **FB3b:** seletor *Estilo de nomes* (`#lwNameStyle`) em `lwRandName()` + botão de trava (`#lwNameLock`) no nome do mundo no Living World.
- **UX1:** seção *Paleta personalizada* (`#paletteBox`) na aba Cena com 4 seletores de cor (*Água rasa*, *Água média*, *Mar profundo*, *Moldura*) + *Restaurar paleta*, sincronizados com `activeStyle()`, Presets e Undo/Redo.
- **R4:** opção *URL de Proxy de IA (sem chave)* no Living World + Cloudflare Worker pronto em `tools/ai-proxy-worker.js` e guia `tools/AI-PROXY.md`.
- **Descartados:** R1 (Religiões) e R2 (Províncias) removidos das pendências e do escopo do projeto.

### Docs enxutos + PK1 (`pack-switch`), FB2b (`no-english-pt`) e FB6b (chips removíveis)
- **Organização:** `CHANGELOG.md` invertido (mais recente no topo) e `PENDENCIAS.md` resumido para leitura rápida; histórico de novembro arquivado em `docs/arquivo/`.
- **PK1 (`pack-switch` 12/12):** `buildSpriteGrid()` preserva estampas sem bitmap no pacote (`spriteSource === 'missing'`) desenhando miniatura vetorial; `pack-switch-test.mjs` incluído na CI.
- **FB2b (`no-english-pt` 4/4):** modal de Ajuda traduzido via `data-i18n` e suíte `no-english-pt-test.mjs` incluída na CI varrendo Home, Ajuda, Editor e Living World em PT-BR.
- **FB6b:** chips de *Descrever seu mundo* agora são removíveis individualmente com um clique (`×`).

### FB1 (posição livre), FB2 (PT-BR), FB5 etapa 2 e FB6 v1 (Descrever mundo + IA Opção A)
- **FB1 (concluído):** checkbox *Posição livre (fora da moldura)* na rosa dos ventos (`compassState()` + `drawWorld()`).
- **FB2:** traduzidas as 10 mensagens de progresso do Living World (`lw.prog.*`), palavras de tema (`lwThemeRealm`/`lwThemePlace` com `PT_THEME_WORDS`) e modal de Ajuda.
- **FB5 etapa 2:** seletor *Continentes alvo* (`#lwTargetCont`, Automático ou 1–6) semeando K placas continentais espaçadas.
- **FB6 v1:** painel *Descrever seu mundo (beta)* no Living World com parser offline PT/EN (`lwParseDescription`), máscaras de forma (C, anel, gêmeos, arquipélago, continente), relevo/clima direcional, chips visíveis e **Opção A** (chave gratuita opcional Gemini / Groq / OpenRouter em `localStorage`, com fallback offline).
- **Testes:** `feedback-cheap` 19/19, `lang` 44/44, `living-world` 34/34 · CI e Pages verdes.

### FB4 (limpeza final), FB3 (nomes) e FB7 (abrir mapa externo)
- **FB4:** removidos os links técnicos do rodapé e a seção `#skillsSection` da home (visão limpa para o usuário).
- **FB3:** bloqueio de radical repetido/eco em `ptName()` e sílabas repetidas em `lwRandName()`, assinatura fonética por cultura em PT (`PT_CULTURES`) e explicação do critério no modal de Ajuda.
- **FB7:** *Abrir mapa externo* na aba Cena com modo **Decalque** (opacidade, fora da exportação por padrão) e **Extrair terra** (limiar mar/terra, inverter, Undo).
- **Docs:** registrada escolha da Opção A no FB6 e descarte definitivo do mapa de altura.
- **Testes:** `feedback-cheap` 15/15, `lang` 44/44, `a11y` 31/31 · CI e Pages verdes.

### Feedback inicial (FB1, FB4, FB5 etapa 1)
- **FB1:** sliders X/Y, botão *Mover no mapa* (funciona sob qualquer ferramenta) e cursor de mão no anel da rosa.
- **FB4:** barra superior da home reduzida a *Ajuda*.
- **FB5 etapa 1:** controle renomeado para *Placas tectônicas* e resumo exibindo *Continentes: N*.
- **Testes:** criada suíte `feedback-cheap-test.mjs` na CI.

---

## 2026-12-02

### Remoções + filtro de lagos
- Removidos da UI: grade *Bubble*, botão *Draw a hero* e controles de mapa de altura.
- Living World agora mantém apenas lagos com 9 células ou mais (`LAKE_MIN = 9`).

### Onda 3 (parte 2) + CI e Pages estáveis
- **Pacotes de estampas customizadas:** `Export Pack` / `Import Pack` (`realmforge-stamp-pack` v1), registro unificado `customSprites`, persistência no JSON e categoria `Custom (N)`.
- **Presets de estilo:** `Export Preset` / `Import Preset` (`realmforge-style-preset` v1) com `S.customPalette`, `activeStyle()` e Undo/Redo.
- **Rótulos no Living World → Editor:** `placeLwEditorLabels()` com 0 sobreposições em ilhas pequenas e continentes.
- **CI determinístico:** hash SHA-1 por conteúdo em `tools/build.py` para `src/fonts.woff2.css`, limpeza de `lwPreviewTimer` e sincronização por `LW.genSeq`.
- **GitHub Actions + Pages:** publicados em `https://desbravadoresdenaugius-ctrl.github.io/Realm-Forge/`.

---

## 2026-12-01

### Ondas 1, 2 e 3 (parte 1) + Identidade Desbravadores de Naugius
- **Identidade e proporção:** tema visual Desbravadores de Naugius, pranchas fixas diferenciadas na home (`assets/plates/`) e proporções de mapa no Living World.
- **Editor UX (Onda 2):** histórico incremental com cache de camadas, prévia fantasma de carimbo, gizmo de escala/rotação no canvas e Modo Apresentação (`F`/`Esc`).
- **Cartografia e exportação:** barra de escala (`P3`), régua interativa de distância (`M`), `Load JSON` completo e exportação estilizada PNG de Povos/Reinos/História no Living World.
- **Acessibilidade e PT-BR (Onda 1):** contraste AA/AAA nas 3 telas, gaveta mobile no Living World e fechamento da tradução PT-BR.

---

*Histórico completo de novembro/2026 em [`docs/arquivo/CHANGELOG-2026-11.md`](docs/arquivo/CHANGELOG-2026-11.md).*
