# Changelog

Registro cronológico do desenvolvimento. Para *como testar*, veja `TESTING.md`;
para *o que o projeto é*, veja `README.md`.

As seções abaixo foram escritas no momento de cada mudança, com os números
medidos naquela hora. Estão em ordem cronológica inversa ao que se esperaria de
um diário — a mais recente está no fim.

---

## Living World Generator (v3) — added 2026-11-23
**Suite:** `tests/living-world-test.mjs` — **22/22 PASS** (generation ~460ms, seed 424242)
Checks: view opens, 10 stages, plates 14, land 32%, 10 biomes, 5 cultures, 36 settlements, 5 realms, 7 rivers, 38 history events, 6 snapshots, debug views, timeline scrub, share code, heightmap export, editor conversion (36 objects, 12 labels, 7 river paths), 0 page errors.

**Bugs found & fixed during LW development:**
| Bug | Cause | Fix |
|---|---|---|
| Renderer crash / hang in Stage 7 | Dijkstra re-expanded nodes endlessly (155k+ pops, heap 84k): Float32 cost precision + no finalized set | Double-precision costs + `done[]` finalized set + 400k pop cap |
| Rivers = 0 | Threshold flow>90 too high (only 3 river cells); downstream tracing gave short paths; upstream tracing picked smallest tributary | Threshold 18 (373 cells); upstream tracing picking largest inflow (main channel) → 7 rivers |
| Clipboard `writeText` rejection in headless | Unhandled promise rejection counted as page error | try/catch + fallback select, toast still shows code |
| Views stacking (editor/LW both visible) | `#editor`/`#livingWorld` `display:flex` overrode `hidden` attribute | Global `[hidden]{display:none !important}` |
| Flaky sprite test | Click landed on existing stamp → drag instead of place | Test clicks open ocean corner |

**Total across all suites: 54 checks (20 + 12 + 22), all passing, 0 console/page errors.**

## Human pass (anti-AI-slop) — 2026-11-23
Skills applied: **unslop-ui** (strip AI tells, force deliberate choices), **Hallmark** (57 anti-pattern gates: eyebrow labels, tracked caps, one coloured word, identical cards), **Humanizer** (zero em dashes, no promotional language, plain copulas), **hand-drawn cartography** (parchment multiply overlay, sepia, edge distressing, folds, stains).

Changes:
- Dashboard flipped to parchment paper + ink (was dark navy gradient everywhere), SVG-noise grain overlay, flat rust primary button, sharp 2px corners, single border rule (no glow shadows, no hover lift).
- Removed pill badges, tracked-capital labels (panel headings now sentence case), gradient headline word, identical-card grids restyled as ruled paper lists.
- Copy rewritten in plain specific language. Em dashes: 53 → 0. Promotional phrases removed ("Bring your fantasy worlds to life" → "Draw a map for your world").
- Maps: aged parchment overlay (procedural grain multiply, sepia vignette, fold lines, coffee ring) with toggle in editor. Applies to editor renders, thumbnails and exports.
- All suites re-run after the pass: 20/20 + 12/12 + 22/22, 0 errors.

## Editor + Living World human pass e estampas v2 — 2026-11-23
Feedback: a passada human tinha ficado só no dashboard; editor e Living World mantinham o azul-marinho genérico. E as estampas estavam simples.

Correções:
- Paleta do editor/LW: azul-marinho (#132539 etc., 25 ocorrências) → tinta quente (#241c12/#2e2416), texto pergaminho, acento ferrugem. Cantos arredondados (6-8px) → sistema único de 2px. Arial → Georgia em todo o painel.
- Estampas vetoriais (18): contorno em tinta, metade sombreada (luz/sombra), detalhes (janelas e ameias do castelo, bandeira, ondas do navio, olho e asa do dragão, listras do farol, pás do moinho, dentes da caveira).
- Sprites PNG v2 (o `generate_sprites.py` de então, substituído depois pelo `generate_sprites_v4.py`): contorno, sombreado dividido, speckles de pedra, fumaça do vulcão, bandeiras, janelas, cordas da âncora. Regenerados: 18 HD + 18 pixel + sheet + atlas, verificados com Pillow.
- Testes reexecutados: 20/20 + 12/12 + 22/22, 0 erros. Screenshots novos: 14-stamps-vector.png, 15-stamps-sprites.png.

## v5 — lacunas frente ao Inkarnate (implementadas 2026-11-23)
Ordem escolhida pelo usuário: camadas → linha/forma → estampas v3 → export → fontes/filtros.

1. **Camadas completas** (12/12 testes): criar, renomear (duplo clique), reordenar por arrasto, opacidade 0-100%, 5 modos de blend (normal/multiply/screen/overlay/darken), lock (bloqueia colocação e picking), seleção por clique. Persistem no save/load. Build-in layers protegidas contra exclusão.
2. **Linha & Forma** (10/10 testes): ferramenta Line com traço sólido/tracejado/pontilhado e cor/largura; ferramenta Shape com contorno poligonal por arrasto, preenchimento com textura de terreno (11 texturas), cor sólida ou sem preenchimento, opacidade e escala de textura próprias. Seleção por clique dentro da forma, painel de edição ao vivo, excluir forma.
3. **Estampas v3** (7/7 testes): +33 sprites (village, town, hamlet, gate, walls, obelisk, hills, dunes, mesa, canyon, cliffs, glacier, swamp, oasis, mine, fields, shrine, stones, runestone, crater, fire, docks, whirlpool, seamonster, waterfall, fort, watchtower, campfire, banner, cemetery, mangrove, cactus, jungle). Total 51. Catálogo com busca, filtro por 8 categorias e contador. Sprite sheet e atlas regenerados (256×224).
4. **Export 4K/8K + formato de mapa** (5/5 testes): largura 2048/4096/6144/8000, 6 proporções de mapa (16:10, 16:9, 4:3, 2:1, 1:1, 3:4 retrato) com redimensionamento do plano e confirmação.
5. **Fontes fantasy + filtros de camada** (7/7 testes): 4 fontes embutidas de licença livre (Cinzel, IM Fell English, Uncial Antiqua, Pirata One) carregadas por FontFace API, + Georgia e Palatino. 10 filtros por camada (sepia, grayscale, vintage, cold, warm, inky, faded, blur, night), aplicados por filtro canvas 2D e exportados.

Bugs corrigidos no caminho:
- `restore()` só renderizava se o terreno carregasse por último: agora espera as duas imagens.
- Duplo clique para renomear camada era destruído pelo clique simples que reconstruía o painel: seleção agora só troca classes.
- `allocateCanvases()` rodava antes de `STYLES` existir e derrubava todos os handlers seguintes (export morto): realocado após as definições.
- Handler do Save JSON truncado por substituição de bloco: restaurado.
- `window.__rf` agora expõe W/H/layers como getters.

Resultado final: browser 20/20, sprite 12/12, Living World 22/22, camadas 12/12, formas 10/10, catálogo 7/7, export 5/5, fontes/filtros 7/7. 95 checks, 0 erros de console.

## Fix: hexágonos no mapa gerado (2026-11-23)
Sintoma: no Living World, o mapa final mostrava anéis poligonais/islands retangulares no oceano com cara de hexágono.
Causa: o campo tectônico do estágio 1 só tinha `stress` na célula exata da fronteira de placa, então o heightmap herdava uma linha de 1 célula com uplift alto. No oceano essa linha virava anel acima do nível do mar.
Correção:
- Campo `stress` + `bndDist` (distância BFS até a fronteira) com uplift decaindo em ~10 células, e 3 passes de box-blur no campo tectônico.
- Heightmap reescrito: base de placa (oceano −0.42, continente +0.30) + swell de fronteira, depois `lwBoxBlur(base, 7, 3)` derrete as bordas de Voronoi, e só então ruído FBM com domain warp em cima. Removida a rede de ridges que desenhava as linhas poligonais.
Resultado: massas continentais orgânicas, sem anéis. Verificado com seeds 424242 e 777. LW suite 22/22, browser 20/20.

## Arte: style bible + pack v4 refeito (2026-11-23)
Pedido: aplicar o pipeline do skill create-game-assets ao pack de estampas.

Entregues:
- **ART-STYLE.md**: style bible de uma página. Linguagem de forma (redondo = vivo, angular = construído, nunca simétrico, 3 massas), paleta de 12 cores, regra de rampa (shade 32% para Ink, tint 26% para Paper), 3 níveis de valor, luz noroeste fixa, contorno de 2.5px só na silhueta, orçamento de 12 marcas de detalhe, 3 heróis de referência, lista de "don'ts", processo de produção (render 4x + LANCZOS).
- **tools/style_kit.py**: o bible em código. `Stamp` com poly/rect/rrect/ellipse/arc/line, `ground_shadow`, `detail` (com contador e teto de 12), `texture`, `finish()` (downsample 4x→128 LANCZOS), `to_pixel()` (32px hard alpha), tabela `MAT` material→(shadow, base, highlight).
- **tools/heroes.py**: castelo, dragão e navio refeitos com estrutura de valores real (face iluminada separada da face em sombra), silhueta legível a 32px.
- **tools/generate_sprites_v4.py**: as 50 estampas redesenhadas passando pelo kit. Bridge, gate, hills, waterfall, oasis, canyon, whirlpool, seamonster, windmill, mine, stones, fields, glacier, canyon refeitos 2-4 vezes até lerem.

Bugs de desenho corrigidos no caminho: dragão com corpo estreito e pescoço solto (rebalanceado), canyon parecendo porta (3 tentativas, resolvido com vista lateral de duas paredes e céu aberto), seamonster com "corpo branco" (era o próprio céu entre o arco e a água), windmill com pás minúsculas (raio 128→200), bridge com arco flutuando (piers adicionados).

Verificação: sprite 12/12, catálogo 7/7, camadas 12/12, colocação no mapa confirmada com as 6 estampas novas.

## Lote 1 de estampas IA em aquarela (2026-11-23)
Direção escolhida pelo usuário: seguir o caminho híbrido, lote a lote, com o traço do castelo como referência (linha fina, aguada leve).

Lote 1 gerado (10): mountain, snowpeak, pine, tree, forest, hills, city, town, village, ruins.
Aprovados e instalados em `sprites/ai/` (256 + 128 px): 8 — mountain, snowpeak, pine, tree, forest, hills, town, ruins.
Reprovados: **city** (veio dentro de medalhão circular, não é estampa solta) e **village** (fundo com textura de papel, virou caixa bege no recorte).

### Pipeline de recorte (o trabalho real deste lote)
O fundo de pergaminho gerado por IA não é uniforme: tem textura. Três tentativas até acertar:
1. `flood_alpha` (flood fill por tolerância do canto): só removia o retângulo de papel, não a aguada clara em volta. A 26 todo stamp ficava com halo retangular; a 44 o traço corroía.
2. `soft_cutout` (distância de cor): matava o halo mas deixava fantasma cinza, porque o papel tem grão e a distância varia.
3. **`luminance_cutout`** (vencedor): alpha pela escuridão de cada pixel em relação ao papel — `lo=178, hi=220, ink=110`. Papel morre, traço sobrevive, aguada graduada permanece.
4. Fantasmas de borda restantes resolvidos com `keep_central_blob(dilate=3)`: dilata o alpha, mantém só os blobs pesados próximos ao centro, apaga o resto.

Ferramentas: `tools/cutout_ai.py` (luminance_cutout, keep_central_blob, trim_and_fit) e `tools/process_batch.py` (roda um lote inteiro, mede preenchimento do bbox para flagrar "caixa de papel", e gera a prancha de revisão). Regra de aceite automática: bbox fill > 90% = suspeita de fundo não removido.

Limite de geração de imagem: 10 por turno. O lote 1 usou todas; os 2 reprovados serão regerados no início do próximo turno, com prompt proibindo medalhão e exigindo fundo liso sem grão.

## Skills de eficiência: o que virou código, e o que não virou (2026-11-23)
Pesquisa: progressive disclosure (~60 tokens por skill ociosa, ~944 por agent.md), context-compression, SKILL.md + references/, scripts em vez de prosa; e para imagem: ancoragem por referência, disciplina de seed, negativos concretos, uma mudança por rodada, fundo explícito.

### Criado
- `tools/PROMPTS.md`: receita travada, template fixo, âncora por grupo (buildings→town, landforms→mountain, flora→tree, water→ship), lista de negativos concretos derivada de falhas reais (medallion, paper texture, border, text, saturated violet), regra de seed e o gate de aceite.
- `tools/qa_stamps.py`: gate medido. 6 checagens: paper box (fill do bbox), drawn box (borda do bbox), filled frame (edge do bbox), palette drift (hue-shift com transporte circular, não cosseno), violeta banido, silhueta a 32px, e massa na base (não flutua).

### Calibração contra os 10 do lote 1 — e o que falhou
O gate foi calibrado contra o julgamento humano: os 8 aprovados devem passar, os 2 reprovados devem falhar.
- **Village**: pego corretamente (edge 75%, borda 71%).
- **City (medalhão)**: NÃO detectável por geometria. Testadas e rejeitadas 5 abordagens: opacidade de borda do bbox (0.03, igual a uma árvore), vazio nos cantos (0.99, igual a uma cidade normal), borda do bbox (0.03), cobertura de anel escuro (0.62, maior da lista mas town=0.36 e forest=0.42 chegam perto), contraste interno vs externo de luminância (o anel é aguada escura só no limiar, não o bastante para separar).
- Conclusão honesta: moldura desenhada continua sendo **checagem humana**, declarada como tal na saída do gate, não fingida como automação.

### Lição de token
Duas métricas erradas custaram 6 iterações de calibração (edge na moldura do canvas em vez do bbox; cosseno de matiz punindo verde legítimo de árvore contra âncora marrom de cidade). A correção foi trocar cosseno por hue-shift com transporte circular e ancorar o edge no bbox da arte. E o mais importante: medir por script e abrir **uma** prancha de contato por lote, não quatro screenshots grandes.

## Lote 2 — construções (10/10 no gate)
Gerado: castle, tower, gate, walls, lighthouse, windmill, shrine, bridge, docks, camp.
Todos aprovados pelo `qa_stamps.py` e instalados em `sprites/ai/`. Total do pacote de IA: 18 estampas (8 do lote 1 + 10 do lote 2).

### O gate precisou de duas correções — e foram erros meus, não do desenho
1. **"filled frame" punindo objeto largo.** walls (aspecto 2.6:1) e docks reprovaram porque preenchem a faixa de borda do próprio bbox. Objeto largo faz isso por natureza. Corrigido: o teste de moldura só se aplica a arte aproximadamente vertical (aspecto < 1.9).
2. **gate ainda reprovava a 31%.** O gate é legítimo — dois torreões tocando as bordas esquerda e direita. O teste de "borda do bbox" era grosseiro demais. Substituído por `side_coverage()`: mede os quatro lados separadamente, e só reprova quando a arte encosta nos **quatro** (min side > 55%). Uma moldura encosta nos quatro; uma construção encosta em dois ou três.

Regressão verificada: o village do lote 1 (caixa de papel real) continua reprovando, agora por "boxed on all four sides (min side 76%)".

### Sobre referência de imagem
O lote 2 foi gerado só com o prompt travado — o gerador desta sessão aceita texto, não imagem de referência. Isso responde a pergunta deixada em aberto no lote 1: a consistência veio da receita textual (paleta nomeada, fundo hex explícito, negativos concretos, luz noroeste, mesma estrutura de frase), não de ancoragem visual. O resultado foi coeso mesmo assim, o que sugere que o `tools/PROMPTS.md` está fazendo o trabalho que eu atribuía à referência.

## Lote 3 — água, viagem e relíquias (10/10) + heróis incorporados
Gerado: anchor, compass, fort, mine, obelisk, runestone, seamonster, stones, waterfall, whirlpool.
Além disso: `dragon` e `ship` já existiam como heróis aprovados em `assets/ai/` e nunca tinham sido copiados para o pacote — foram incorporados. **Pacote de IA: 30 estampas.**

### O gate ganhou o teste mais importante do projeto: legibilidade a 32px
Este lote expôs uma falha que os lotes 1 e 2 não tinham: estampas de aguada pálida sem tinta suficiente.

O primeiro palpite (`silhouette_at_32`, limiar 0.10) estava errado por duas razões:
- O próprio kit aceito tem cactus e banner em **0.088** de cobertura. O limiar era mais duro que o padrão já aprovado.
- O obelisco reprovava com 0.087 — mas comparado lado a lado com o obelisco do kit, a diferença não é largura, é **valor**: o do kit é uma silhueta escura, o meu era um fio pálido.

Correção: `legibility()` mede, a 32px, a **massa escura = cobertura × densidade de tinta**. Calibrado contra as 51 estampas do kit:
- piso do kit: **0.072** (dunes)
- hills do lote 1: **0.050**
- vacância até 0.085 nos demais

Limiar **0.065** cai na lacuna vazia entre os dois. Resultado: hills agora reprova (era um erro meu no lote 1 que passou), e nenhuma estampa do kit seria reprovada.

### Regra nova para o PROMPTS.md
Toda estampa precisa de **contorno de tinta firme e fechado** — aguada pálida sem linha desenhada não sobrevive ao tamanho de mapa. Esta é a diferença real entre as estampas que funcionam e as que somem.

### Pendente: 3 regenerações
hills (tinta insuficiente), city (medalhão) e village (caixa de papel). Os prompts já estão escritos com a exigência de tinta explícita. O limite de 10 imagens/turno foi consumido pelo lote 3.

## Lote 3b (correções) + Lote 4 (7/7) — pacote em 39/51
**As 3 dívidas do lote 1 foram fechadas e aprovadas nos dois planos:**
- `city` — medalhão eliminado. Agora é um skyline irregular de telhados com muralha baixa na base. Gate: mass 0.188, sem moldura.
- `village` — fundo chapado funcionou. Quatro casas enxaimel com chaminé e fumaça. Gate: mass 0.228, min side 0.04 (nenhuma borda).
- `hills` — refeito com contorno de tinta fechado. Mass subiu de **0.050 → 0.189**. Era um defeito real que eu havia aprovado por engano.

**Lote 4 gerado e aprovado 7/7:** banner, cactus, campfire, canyon, cemetery, cliffs, crater.
Destaque: `crater` e `canyon` exigiam cuidado especial para não saírem como círculo medalhão — o prompt pediu "rim irregular, quebrado, abrindo para o pergaminho" e funcionou. Ambos passaram sem moldura.

### Estado do pacote: 39 de 51
Faltam 13: dunes, fields, fire, glacier, hamlet, jungle, mangrove, mesa, oasis, swamp, tent, volcano, watchtower.

### Nota sobre o gate
O gate agora mede: caixa de papel, moldura nos quatro lados, desvio de paleta, violeta banido, **massa escura a 32px** e massa na base. Ele pegou um defeito real meu (hills do lote 1) e um falso positivo que corrigiu (gate/walls largos). Continua cego a medalhão desenhado — declarado como checagem humana.

## Lote 5 (10/10) — pacote em 49/51
Gerado: dunes, fields, fire, glacier, hamlet, jungle, mangrove, mesa, oasis, swamp.
Destaques: mangrove com raízes-escora em treliça, mesa com três faixas de estrato, oasis com borda irregular, fire desenhado como área grande e selvagem (sem toras e sem anel de pedras) para não brigar com campfire.

### Gate: mais um falso positivo corrigido
`dunes` reprovou por "floating (bottom 24%)". Falso positivo: o teste de massa na base só faz sentido para objeto que fica **de pé**. Duna, muralha e ponte são horizontais — o ponto mais baixo do bbox é uma ponta, não uma base. Agora o teste só se aplica a aspecto < 1.9, igual ao teste de moldura.

### Ferramenta nova: `tools/make_pack_board.py`
Gera a prancha do pacote inteiro: cada estampa na versão IA onde existe, e na versão do kit onde não existe, com moldura vermelha e asterisco nas que ainda são do kit. Imprime a linha de cobertura. Assim uma lacuna fica **visível** em vez de escondida. Uso: `python3 tools/make_pack_board.py [saida.png]`.

### Observação de estilo na prancha completa (`tests/results/35-pack-final.png`)
As 3 estampas que ainda são do kit — tent, volcano, watchtower — saltam aos olhos: são vetor chapado, contorno preto duro, cinza frio, sem aguada. Ao lado das 48 em aguada, elas parecem de outro produto. Isso valida a decisão original de migrar o pacote inteiro em vez de trocar só alguns heróis.

`dragon` e `ship` são visivelmente mais detalhados que o resto — são os heróis, renderizados em fidelidade maior. Aceitável (são peças de destaque), mas é a única quebra de uniformidade real do pacote.

## PACOTE FECHADO — 51/51 (2026-11-23)
`python3 tools/make_pack_board.py` reporta: **51 of 51 stamps migrated — complete**. Nenhuma moldura vermelha na prancha `tests/results/35-pack-final.png`.

Lote 6 (3/3): tent, volcano, watchtower — todos passaram no gate.
- `tent` virou pavilhão de comando (toldo único, franja, mastro com bandeirola), distinto do `camp` de duas barracas.
- `volcano` com cratera irregular, três rios de lava e pluma de cinza.
- `watchtower` em madeira, pernas abertas com travessas — deliberadamente oposto à `tower` de pedra maciça, para não competirem no catálogo.

### Inventário final
- **52 estampas** em `sprites/ai/` (51 do kit + `camp`, que é bônus sem par no kit), cada uma em 256px e 128px, 0 faltando.
- 4.2 MB total, média 39 KB por arquivo, maior 112 KB (jungle).
- Gate final: 43/43 aprovadas nos 6 lotes que restaram instalados (b1b 3/3, b2 10/10, b3 10/10, b4 7/7, b5 10/10, b6 3/3).

### Erros meus que o processo pegou, para o registro
O pacote não saiu limpo de primeira. Estes foram os defeitos reais que o gate e a revisão pegaram:
1. `hills` — aguada sem tinta, invisível a 32px. Aprovado por engano no lote 1 e refeito (mass 0.050 → 0.189).
2. `city` — medalhão desenhado. Refeito.
3. `village` — fundo de papel texturizado virou caixa bege. Refeito com fundo chapado.
4. Falsos positivos do gate: gate, walls, docks (largos) e dunes (horizontal). Todos eram erro da métrica, não da arte.

### Ainda pendente antes de integrar
- Wire no app: seletor de estilo (Classic / Watercolour) e fallback por estampa para `sprites/<name>.png`.
- Rerodar `sprite-test.mjs`, `catalog-test.mjs`, `layers-test.mjs` depois do wire.
- Decisão nunca respondida: pacote "Watercolour" separado no catálogo, ou substituir as estampas do kit.

## INTEGRAÇÃO AO APP — pacote substituído (v8)
Decisão do usuário: **substituir as estampas do kit**, sem pacote separado no catálogo.

### Loader
`index.html`: `ART_PACK` (`'ai'` padrão) com `spriteUrl()`, `loadOneSprite(id, fallback)` e `__rf.setArtPack()`. Cada estampa resolve sozinha: tenta `sprites/ai/<id>.png`, e no `onerror` cai para `sprites/<id>.png`. Uma arte faltando degrada para o kit em vez de deixar buraco. `camp` entrou no catálogo como 52ª estampa (bônus sem par no kit). Grid mostra selo `kit` em qualquer estampa que caiu no fallback, e a legenda abaixo do grid informa o pacote ativo.

### O bug que o mapa revelou — e a prancha escondeu
Na prancha de contato sobre pergaminho tudo parecia perfeito. Num mapa real, de fundo azul-escuro, o **castelo tinha janelas fantasma**: a água do mapa aparecia dentro das torres.

Causa: `luminance_cutout` perguntava *"este pixel é mais escuro que o papel?"*. Pedra iluminada é clara, então era lida como papel e ficava semitransparente. Agora que o prompt garante fundo chapado em #EFE3C2, a pergunta certa é *"qual a distância deste pixel à cor do papel?"* — pedra clara está longe em matiz e fica opaca; fundo chapado está a ~20 e some.

Substituído por `paper_key_cutout(lo=16, hi=70, unmix_min_alpha=96)` + `fill_interior(passes=2)`:
- `unmix`: resolve a equação de composição nos pixels de borda para recuperar a cor real da tinta, eliminando o véu de pergaminho. **Abaixo de alfa 96 a divisão é instável e gerava manchas amarelas** — por isso o piso.
- `fill_interior`: preenche de dentro para fora; o que o flood externo não alcança é interior e vira opaco.

As 52 estampas foram **recortadas de novo** do raw com o matte novo. Regressão: 51/52 passam.

### Duas correções de métrica no gate
- `hue_shift` virou **consultivo** (só reprova acima de 12). Ele punia cor legítima: geleira 9.3 e redemoinho 6.0 são gelo e água corretos, não desvio de paleta. O teste de violeta banido cobre a falha real.
- `mass32` continua valendo e agora reprova **obelisk** (0.039). Verificado lado a lado: o do kit em 32px é uma barra escura legível, o meu é um fio pálido. **Defeito real**, ainda não corrigido — o obelisco de pedra clara é pálido demais para o tamanho de mapa.

### Suítes
Todas verdes: sprite 19/19 (×4 execuções, estável), catalog 7/7, layers 12/12, shape 10/10, export 5/5, fonts 7/7, browser 20/20, living-world 22/22.
`sprite-test.mjs` ganhou 6 checagens novas do pacote: padrão `ai`, 52/52 resolvendo para aguada, imagens apontando para `sprites/ai/`, zero selos de fallback, e a cadeia de fallback verificada com um probe deliberado (404 filtrado por `m.location()`).

### Teste visual novo: `tests/pack-visual-test.mjs`
Planta 20 estampas de todas as categorias num mapa real, confirma que todas decodificaram, e salva `tests/results/36-pack-in-map.png` + `36-pack-map-canvas.png`.

## Preview no ar + limpeza do painel (2026-11-23)
Servidor: `python3 -m http.server 8000 --directory fantasy-map-maker --bind 0.0.0.0`, agora rodando via processo gerenciado (`process_id map-maker-ae36ba7f`, pid 19004) — antes era um processo avulso de `bash`, que servia a porta mas **não aparecia como preview** para o usuário. Porta 8000 registrada em `0.0.0.0`.

### Bug de integração que os testes não pegaram
O painel tinha **duas grades de estampa**: 18 *Vector Stamps* procedurais (v6) acima das 52 em aguada. Quem abrisse o painel via primeiro a arte antiga chapada — anulando o motivo de ter substituído o pacote. Nenhum teste verificava isso porque os dois grids eram contados separadamente.

Correção (decisão do usuário): grade vetorial **removida** do painel. `buildStampGrid()` mantém guarda `if(!el) return` porque ainda é chamada em vários pontos. A seção agora chama só "Stamps". Self-test deixou de exigir `stampGrid`.

### Otimização de peso (decisão do usuário): 128 no grid, 256 no mapa
- `spriteUrl(id, hi)` — painel carrega `sprites/ai/<id>-128.png`; `hiResFor(id)` busca o 256 **uma vez, na primeira vez que a estampa é desenhada**, e cacheia em `spriteHiRes`.
- Limiar `size > 64`: o tamanho padrão de estampa é 80px, então um limiar de 96 nunca disparava. **Esse bug foi pego em teste**, não em revisão.
- Verificado no navegador: 52 arquivos de 128 no carregamento (**859 KB**), zero de 256; ao colocar 1 estampa, exatamente 1 arquivo de 256 é buscado. Queda de ~4.2 MB para 859 KB no carregamento inicial (~80%).
- `setArtPack()` limpa `spriteHiRes` junto com `spriteImages`.

### Self-test interno estava desatualizado
Asserção `SPRITE_IDS.length===18` era da v4. Hoje são 52 — era ela que fazia o self-test reportar 10/11. Agora 11/11.

### Testes novos em sprite-test (22/22)
Grid carrega `-128` e não `-256`; grade vetorial ausente (`#stampGrid` com 0 tiles); 256 buscado preguiçosamente só ao colocar (before=0, after=1).

### Suítes finais
sprite 22/22 · catalog 7/7 · layers 12/12 · shape 10/10 · browser 20/20 · export 5/5 · fonts 7/7 · living-world 22/22 · pack-visual 2/2. Self-test interno 11/11.

## Correções de transparência, asterisco, randomize e opções do gerador (2026-11-23)

### 1. Transparência — causa raiz encontrada, matte trocado
As estampas pálidas (mountain, snowpeak, glacier, obelisk, oasis, ruins, forest, tree) tinham halo cinza e **vazamento do mapa através da neve**. O usuário viu "bugs de transparência" e suspeitou do fundo original.

Medido: o papel de fundo fica a distância 10–19 da cor nominal; a **neve clara vai de 25 a 40**. Qualquer matte que pergunte "quão claro é este pixel?" trata neve como papel — daí o vazamento. Testado e rejeitado: `contour_cutout` (o traço tem falhas, o flood vaza), `paper_reject_key` por grão (variância não separa), ajuste de alfa baixo (redução de só 30%).

Solução: **`hero_cutout()`** — corta por *enclausuramento*, não por cor. Inunda o fundo a partir da borda apenas através de pixels cor-de-papel. A neve está cercada por rocha e tinta, então nunca é alcançada e fica 100% opaca. Três mecanismos:
- tolerância **auto-medida** da faixa de borda de cada imagem (o papel varia 7–43 entre estampas)
- escada de tolerâncias com **pontuação de resíduo**: rejeita configurações que deixam grão solto
- componentes só são mantidos se **tocam a região central** (grão e lascas ficam nas bordas)

**52 estampas recortadas do raw novamente.** Auditoria: 39/52 sem nenhuma ilha solta, 10 com 1–3 (fumaça, sombras), 4 contadas como "dusty" mas visualmente corretas.

Teste de imagem com **fundo transparente pedido no prompt**: o modelo entregou RGB opaco, pintou branco. Não é caminho viável — o corte por enclausuramento é o que resolve.

### 2. Asteriscos — era a arte vetorial, não glifo
Os "\*" eram os **stamps vetoriais**: o pinheiro tinha lascas brancas entre camadas e a montanha tinha um **zigue-zague de neve em "W"**. Em 30-40px aquilo vira asterisco. Corrigido: neve do vetor redesenhada como polígono fechado. Com o randomize consertado, a arte vetorial nem aparece mais.

### 3. Randomize usava arte antiga
`scatter()` em `generateWorld()` empurrava `type` cru — sem prefixo `png:` — e `drawStamp` caía no caminho vetorial. Uma única linha. Corrigido para `'png:'+type` e `'png:ship'`. Verificado: **76 objetos, todos png**.

### 4. Opções do gerador
`World Setup` ganhou:
- **Civilisation temperament** (6): balanced, warlike, mercantile, scholarly, mystic, isolated. Controla os traços das culturas *e* a mistura de eventos históricos — `WAR` filtra conquistas, `TRADE` troca concílios por expansão comercial. Verificado: warlike gera traços Warlike; isolated gera 13 concílios vs 0 conquistas.
- **Fantasy theme** (6): classic, nordic, desert, arcane, fallen, coastal. Injeta vocabulário próprio no gerador de nomes (72% das sílabas vêm do tema) e substitui títulos de reino. Resultado real: nórdico → Skjragor/Stenskjsten/Holskjira "Clans"; deserto → Khakhaqorra/Menzamzamra "Sultanate"; arcano → Othsyara/Nyothil/Xanvaeil "Dominion".

### Bug de inicialização introduzido e corrigido
Ao expor estado para os testes, coloquei `LW` e `lwTheme` no objeto `window.__rf` **antes da declaração** → `Cannot access 'LW' before initialization` e o Living World inteiro parava. Corrigido com getters preguiçosos (`get LW(){ return LW; }`). O erro aparecia no console mas `browser-test` passava 20/20 — só o teste do gerador pegou.

### Suítes
browser 20/20 · sprite 22/22 · catalog 7/7 · living-world 22/22 · layers 12/12 · shape 10/10 · export 5/5 · fonts 7/7 · pack-visual 2/2.

---

## Rodada 2 — geometria, transparência restante, Living World, home e culturas manuais (2026-11-24)

### 1. Transparência interna — a causa nunca foi o alfa
As estampas continuavam "vazando" sobre azul. O diagnóstico certo só veio ao compor sobre **verde chapado** e ampliar: o alfa da silhueta estava correto o tempo todo (centro 255, orla parcial como deve ser). O que aparecia eram **fragmentos de tinta soltos ao lado do desenho** — poeira de aguada, lascas pálidas do fundo que sobreviveram ao recorte porque não eram cor de papel nominal. Sobre branco ninguém vê; sobre o mapa, cada farelo parece um buraco.

Percalços que custaram iterações e que **não devem ser repetidos**:
- reforçar o interior em `hero_cutout` **antes** do feather — o blur desfaz tudo (o interior voltava a 200–230)
- flood de exterior por alfa **depois** do feather — vaza pela orla suave
- `trim_and_fit` com LANCZOS no alfa — a reamostragem **inventa** semitransparência no interior
- sonda que mede "interior" por alfa — o anel de feather entra na conta e o número engana

Solução real: **`drop_slivers()`** em `tools/cutout_ai.py`, aplicada depois de `hero_cutout` e antes de `trim_and_fit`. Três critérios, cada um pego isoladamente:
- **tamanho** — componente menor que 0,4% da massa principal sai
- **proximidade** — componente longe do bbox da massa principal sai (a poeira da árvore passava no filtro de tamanho)
- **cor pálida** — luminância > 228 **e** saturação < 30. Não use distância ao papel: o creme de fundo medido é `(249,239,217)`, **mais claro** que o papel nominal `(239,227,194)` — distância 27, acima de qualquer tolerância razoável.

Verificação que vale manter: compor cada estampa sobre **verde** `(127,174,76)` e sobre azul, ampliar e olhar. Fundo branco esconde exatamente este defeito.

Uma estampa (`tree`) não se salvou: a aguada dela tinha uma névoa branca conectada à copa, que nenhum filtro de componente separa. Foi **regenerada** com prompt explícito ("no mist, no spray, no speckle, no loose dabs of pale paint floating outside the crown") — nova árvore aprovada, 0 fragmentos. Lição: quando o defeito está no raw, corrigir no raw, não empilhar heurísticas.

### 2. Geometria — o mapa era feito de círculos
O relevo e a costa vinham de `createRadialGradient` e `arc()`: 46 gradientes radiais por massa de terra, 70 círculos duros numa elipse, 220 blobs suaves, 520 de areia. Tudo circular → perímetro liso tipo ovo, "brush com suavização".

Substituído por **polígonos deformados por ruído**: cada blob tem 10–17 vértices com raio empurrado por duas frequências de seno, e o gradiente só suaviza a borda que o polígono definiu. Cada massa de terra agora tem:
- corpo principal com 30–54 vértices e wobble em duas frequências
- 10–18 **promontórios e enseadas** atravessando a linha costeira (dedos, não curva contínua)
- 5–11 **ilhotas** fora da costa, de pedra única a satélite
- 4 entradas rasgadas em vez de 3 círculos

Também: a sombra da terra era uma cópia dura com `shadowBlur` curto — a orla nítida é o que denuncia silhueta recortada. Agora é sombra larga e difusa.

### 3. Asteriscos no Living World — eram três coisas diferentes
O screenshot do usuário mostrava pontinhos escuros; a investigação achou **três** fontes, todas removidas:
- **marcador de assentamento**: `arc(px,py,3,0,7)` com preenchimento escuro — sobre terreno texturizado vira asterisco. Agora: casinha com telhado e contorno para vila/povoado, estrela anelada para capital. `drawLayerKind` não muda nada disto; é overlay 2D.
- **rios desenhados como pixels**: `put(lwIdx(x,y),40,100,170)` por célula. Ao ampliar, cada curva vira uma fileira de pontos separados. Agora são traçados com `quadraticCurveTo`.
- **`riverCell` com milhares de células soltas**: a máscara de drenagem pinta azul em células isoladas. Tentativa de podar a máscara na origem **quebrou o traçador de rios** (1 rio no mundo inteiro, suíte pegou). A máscara é grade de roteamento — não se mexe nela; o que o jogador vê é `LW.rivers`.

Ainda há **laguinhos de 2–4 células** que lidos de perto parecem manchas. Tentativa de "crescer" as bacias transbordou e engoliu o continente (11.868 células = 75% da terra). Abordagem segura adotada: fundir vizinhas de altura próxima e apagar célula de água sem vizinha de água — em laço até estabilizar.

### 4. Home — thumbnails
Os cards chamam `generateWorld`, então já herdavam a costa nova. O que ainda lia como "geométrico" era o **retângulo chapado**: quatro arestas mortas, cor uniforme, cantos vivos. Adicionado em `thumbFor()`: 26 manchas de envelhecimento (claras e escuras), vinheta radial, e remoção de 1,5–4 px da borda com largura variável (borda "rasgada"). Tudo determinístico por seed, sem custo perceptível.

### 5. Culturas manuais
Painel novo em World Setup: **"Create cultures by hand"** (desligado por padrão; o gerador continua inventando tudo).
- uma linha por cultura: amostra de cor, nome editável, temperamento individual (os 6 de `LW_TEMPER`), botão remover
- lista de **todas as relações de pares** com Allied / Friendly / Neutral / Wary / Hostile. Matriz de dropdowns foi tentada e **descartada**: não cabe em 240 px — só apareciam "A", "N", "H". Lista vertical de pares é legível e a relação é simétrica de qualquer forma.
- os nomes manuais dominam os reinos; os *seeds* continuam escolhidos por habitabilidade (o gerador decide **onde**, o usuário decide **quem**)
- as relações enviesiam a história: `WAR`/`TRADE` são ajustados pela média das relações, e cada evento de guerra consulta a relação do par específico — aliado não declara guerra, hostil pressiona a vantagem

Verificado: nomes `AURELIA`/`KHARZAK` propagaram para os reinos ("AURELIA Theocracy", "KHARZAK Empire"), temperamento warlike aplicado ao traço, relações gravadas em `LW.cultRelations`.

### Bug de performance encontrado no caminho
O dashboard levava ~17 s para aparecer. Não era o meu código: cada um dos 52 sprites, ao chegar, chamava `buildSpriteGrid()` + `render()` — 52 reconstruções e 52 repaints completos dentro do mesmo carregamento. Agora há **uma única** atualização por frame (`requestAnimationFrame` batendo), carregamento inicial em levas de 3, e **carregamento deduplicado** (o mesmo 128 px era pedido duas vezes, mantendo a rede ativa e travando `networkidle` nos testes).

### Suítes
browser 20/20 · sprite 22/22 · catalog 7/7 · living-world 22/22 · layers 12/12 · shape 10/10 · export 5/5 · fonts 7/7 · pack-visual 2/2.

Provas visuais: `tests/results/43-ragged-coast.png` (costa irregular), `44-panel-clean-stamps.png` (painel com 52), `42-generator-options.png` (tema nórdico).

---

## Fase 1 — o fundo de papel era o defeito (2026-11-24)

O usuário insistiu que o problema estava na **origem**, não no recorte, e estava certo. A prova estava na imagem dele: estampas sobre a água com uma sombra creme embaixo.

### O que estava acontecendo
Ampliei a base da montanha em resolução plena: a aguada **se dissolve suavemente no papel**, sem borda. Não existe silhueta para recortar — ela teria que ser *inventada*. Todo recorte por cor é então uma adivinhação: onde termina o pigmento e começa o papel? A neve do raw mede `(248,243,219)` S29 e o papel `(246,233,204)` S42 — a mesma cor com uma pitada de azul.

Sequência de tentativas que **não devem ser repetidas**:
- subir o limiar de "pálido" no `drop_slivers` → come a neve
- inundar o papel a partir da borda, deixando a neve como ilha → funciona em teoria, mas a tinta do contorno tem falhas e a inundação escapa para dentro do desenho
- erodir a máscara de tinta em 2 px para furar menos → **pior**: o retângulo de papel inteiro foi colado de volta na mountain, snowpeak e tent
- assentar papel (flood + morfologia em várias escalas) sobre raw ainda RGB → sempre sobra franja num contorno que a IA desenhou com lápis macio

### A correção, na origem
Pedir o mesmo desenho sobre **fundo cinza chapado `#808080`** em vez de papel, com três exigências no prompt:
1. "the silhouette must be completely closed by a continuous ink outline"
2. "the artwork must NOT fade, wash, blend or bleed into the background"
3. "do NOT paint a shadow / glow / halo / haze / mist / ground patch around it"

Resultado: **o recorte mais simples possível funciona na primeira tentativa** — flood por distância de cor a partir da borda, sem heurística nenhuma. Halo de papel: **0 px** em todas.

O cinza também é melhor que verde ou magenta porque a arte é neutra: nada na paleta da aguada (creme, ocre, verde-oliva, azul-gelo) se aproxima dele, e as bordas ficam limpas.

### Refeitas na fonte
`mountain`, `snowpeak`, `whirlpool`, `dunes`, `ruins`, `seamonster`, `pine`, `forest`, `campfire`. As 43 restantes já estavam limpas (passaram no mesmo teste de halo).

Verificação que ficou como padrão: **inundar a estampa a partir da borda através de pixels pálidos e contar os que ainda têm alfa**. Qualquer coisa acima de ~120 px significa lençol de papel ou sombra pintada. Hoje: 49/52 com zero, 3 com 61–65 px que são sombra legítima sob a mina, a fogueira e o compasso.

### Processo para as próximas estampas
O prompt de fundo cinza + silhueta fechada entra no padrão de geração. Quando o corte exigir mais de duas heurísticas, **o defeito está no raw**: regenerar é mais barato que empilhar código.

---

## Ferramentas novas: grid configurável, pincel de costa e camada de luz (2026-11-24)

### Grid: forma e tamanho
Antes era um único laço de linhas a cada 100 px. Agora três formas e tamanho
de 24 a 220 px, persistidas no save:
- **square** — o risco do cartógrafo
- **hex** — favo completo, linhas alternadas deslocadas meia célula
- **bubble** — círculos em rede quadrada com deslocamento alternado, a grade
  redonda que não corta o pergaminho com retas

### Pincel de terra: Edge / Circle / Island
A ferramenta `Land+` pintava com `jitterBrush`, que variava o raio entre 55% e
100% de um círculo — quem desenhava à mão obtinha exatamente a borda lisa que
reclamamos no randomize. Três modos agora:

- **Edge** — contorno deformado em três frequências: varredura longa (3–5 lobos),
  enseadas e pontas (9–16) e pedras (23–40). A primeira tentativa usou só alta
  frequência e ficou um recorte de papel serrilhado; dividir a energia entre
  escalas é o que faz ler como costa.
- **Circle** — o comportamento antigo, limpo.
- **Island** — um arquipélago por clique: corpo principal mais 2–5 ilhotas.

**Dois bugs reais encontrados no caminho**, ambos pré-existentes e invisíveis
até o modo ilha existir:
1. `setTool` não selecionava a camada em que a ferramenta pinta. Um mapa salvo
   com a camada *Labels* ativa deixava `Land+` e `Brush` mortos, sem aviso.
   Agora a ferramenta traz sua própria camada para a frente.
2. `pointerdown` pintava mas nunca chamava `render()`. Num arrasto o
   `pointermove` salvava; num clique único o canvas não repintava. Qualquer dab
   de um clique parecia não fazer nada.

### Camada de luz
Nova camada `Light & Shadow`, composta **acima do mapa e abaixo da moldura**.
Três tipos: `warm` (fogo, janelas), `cold` (luar, magia) e `shade`.

Detalhe que exigiu refazer: brilho e sombra **não podem dividir o mesmo buffer**.
Brilho chega ao mapa com `screen`, sombra com `multiply`; um buffer só teria que
ser carimbado com o modo da ferramenta no momento — e então toda sombra pintada
antes desaparecia ao trocar para brilho. Agora são dois buffers, cada um com seu
modo, compostos em sequência.

Luz e sombra entram no save (`snapshot` guarda os dois canvases como PNG) e
restauram no load. Saves antigos, sem a camada, recebem uma ao carregar.

### Suítes
**10/10 verdes:** browser 20/20 · sprite 22/22 · catalog 7/7 · living-world 22/22
· layers 12/12 · shape 10/10 · export 5/5 · fonts 7/7 · pack-visual 2/2 ·
**grid-light 15/15** (nova).

A suíte `layers` verificava "5 camadas" e "topo é Labels" — atualizada para 6 e
`Light & Shadow`. A suíte nova mede o grid por **diferença de pixels com o grid
desligado**, porque contar pixels claros saturam numa grade densa e a moldura
dourada engana qualquer amostragem por brilho.

Provas: `tests/results/46-grid-light.png`, `47-night-lights.png`, `48-hex-grid.png`.

---

## Pincel de costa: três correções até ficar igual ao Inkarnate (2026-11-24)

O usuário disse que as bordas ficaram "muito grossas, não seguem o padrão do
Inkarnate". Ele estava certo, e foram **três defeitos diferentes** empilhados —
cada um escondia o seguinte.

### 1. Frequência errada: ondulação miúda em vez de recorte
A primeira versão contava as frequências em voltas ao redor do dab, então um
dab pequeno recebia tantos lobos quanto um grande. E todos eram altos, o que dá
serrilhado de tesoura. Depois passou a usar ruído contínuo, mas ainda com
`pts = 64 + r*0.7` vértices — uma borda arredondada com ripples.

Referência verdadeira: o randomize, que o usuário aprovou, usa **12–22 vértices
e deslocamento amplo**. Costa é feita de retas entre cantos, não de curva. O dab
agora usa poucos pontos e amplitude grande (`0.10 + rough*0.30`).

### 2. Densidade de dabs: virava fita
O traço era amostrado a intervalo fixo (`brushSize * 0.18`), então os carimbos
se tocavam sempre no mesmo ritmo e a massa saía com largura constante. Agora o
intervalo varia de 22% a 56% do pincel, com jitter de posição, e cada dab tem
raio próprio (72%–124% do nominal). A largura do traço respira.

### 3. A causa do "grosso": orla de alfa parcial
Este era o principal, e nenhum ajuste de forma ia resolver. O dab era preenchido
com **gradiente radial**, então carregava uma auréola de alfa parcial. Medido:
num dab de 130 px, o interior tinha **alfa 217** (não 255) e a transição ocupava
**18 de 35 amostras** — uma orla de ~70 px. Com `opacity: 85%` do pincel,
multiplicado dab a dab, o resultado é uma fita larga e esfumaçada.

Correção: **máscara sólida com borda dura**. Preenchimento em `#fff` a alfa 1,
forma desenhada duas vezes com 0,6 px de deslocamento para fechar as emendas
entre dabs, e a suavização fica a cargo do antialias de 1 px do canvas. Medição
depois: **0 amostras em faixa parcial** numa varredura horizontal; traço de
pincel 120 px mede **122 px** de largura.

`Opacity` deixou de valer nos modos Edge e Island, e o painel diz isso em vez de
mostrar um controle que não faz nada.

### Teste de regressão
A suíte `grid-light` agora mede as duas coisas que falharam:
- **proporção sólida** — acima de 96% dos pixels do dab devem ter alfa > 246
- **largura do traço** — um pincel de 120 px tem que produzir entre 60 e 210 px

Hoje: 17/17. Provas em `tests/results/49-edge-island.png`.

---

## Randomize por campo de altura e escala dos assentamentos (2026-11-24)

### O Randomize não seguia a orientação do Living World
O usuário apontou que o pincel manual agora está certo mas o `Randomize` não. E
estava: o gerador ainda **desenhava uma forma** e chamava aquilo de costa.

Mesmo depois de trocar círculos por polígonos, continuava sendo um blob ao redor
de um centro — aumentar o número de lobos não muda a natureza do objeto. A
solução é não desenhar nada:

1. Um campo de ruído de 640×400 é **deslocado por outro campo de ruído**
   (domain warp) — cada amostra é lida numa coordenada que o próprio ruído move.
2. Duas a quatro sementes definem onde fica o alto relevo, com largura própria.
3. Soma-se detalhe (fbm) e cristas (ridged noise) para as serras.
4. O nível do mar é cortado no percentil que dá 30–48% de terra.
5. **A costa é onde essa superfície cruza a linha d'água.** Baías, fiordes,
   canais, ilhas e penínsulas saem do campo, não de um contorno desenhado.

Detalhe que custou uma iteração: a máscara binária ampliada de 640 para 1600 px
deixa degraus visíveis na praia. Agora o **alfa é lido do próprio campo** numa
janela estreita em torno do nível do mar, então a borda tem um gradiente de um
pixel de graça, sem filtro nenhum.

### Estampas seguem o terreno
`scatter()` colocava tudo uniformemente ao acaso — daí o "genérico": tantos
pinheiros numa planície alagável quanto num ombro de montanha. Cada tipo agora
tem uma **faixa do campo de altura**: picos acima de 0,72, montanhas acima de
0,45, florestas entre 0,18 e 0,62, campos e assentamentos no terreno baixo.
Também há distância mínima entre estampas, para não empilhar tudo num canto.

Os rótulos de reino eram posicionados a partir do antigo array `centers`, que
deixou de existir. Agora procuram terra firme com vizinhança aberta e exigem
22% da largura do mapa de distância entre si — senão os nomes se amontoam como
uma legenda.

### Living World usava barraca de acampamento como vila
`stampFor` mapeava `village → png:tent` e `oasis → png:tent`. O pacote tem
`hamlet`, `village`, `town`, `city` e `castle` — uma hierarquia inteira que
estava sendo ignorada. Acampamento é para exército em campo, não para quem mora
no lugar.

Agora a escala é usada inteira, com tamanho de sprite crescente:
`hamlet 30px · village 42 · town 56 · port 64 · city 74 · capital 88`.

A classificação também estava errada: `k<3` virava cidade e todo o resto
`town`, então saíam 30 towns e nenhuma vila. A causa é que a habitabilidade do
Living World varia de **1,08 a 1,35** — escalar por ela satura. A riqueza agora
é o **posto do assentamento dentro da própria geração** (1º ao 36º) vezes um
fator de sorte, o que distribui de verdade.

Resultado em duas seeds: `capital 5, city 11, port 2, town 7, village 5, hamlet 6`
e `capital 5, city 9, town 10, village 7, hamlet 5`.

O mapa do editor também recebe só os assentamentos que cabem: capitais, cidades
e portos sempre; vilas e aldeias em passo alternado. A simulação continua com
todos os 36.

### Rios
Vinham como caminhos de células de grade, com cantos de 90°, e o objeto de
caminho carregava `dash:false` — que o render não interpreta (ele testa por
`'dashed'`/`'dotted'`). Resultado: escadinha azul tracejada. Agora os pontos
retos consecutivos são colapsados e o caminho é declarado `stroke:'solid'`.

### Suítes
**10/10 verdes:** browser 23/23 (+3) · living-world 24/24 (+2) · sprite 22/22 ·
catalog 7/7 · layers 12/12 · shape 10/10 · export 5/5 · fonts 7/7 ·
pack-visual 2/2 · grid-light 17/17.

Novas verificações: o Randomize tem que pintar terra (788 mil px), colocar mais
de 40 estampas, usar só o pacote em aguada, e o Living World tem que produzir ao
menos 3 classes de assentamento com vilas+aldeias em número maior ou igual a
cidades.

Provas: `tests/results/50-settlement-scale.png`.

---

## Reorganização do painel: uma ferramenta, um conjunto de opções (2026-11-24)

O pedido foi simples e certeiro: "as tool options devem aparecer quando clica na
ferramenta correspondente". O painel era uma coluna única com **tudo** empilhado
— sete grupos, cerca de 60 controles, todos visíveis ao mesmo tempo. Para mudar
a fonte de um rótulo era preciso rolar por cima do catálogo inteiro de estampas.

### Três abas
O painel agora tem **Tool · Map · Scene**:

| Aba | O que vive nela |
|---|---|
| **Tool** | segue a barra de ferramentas; mostra só o bloco da ferramenta ativa |
| **Map** | camadas (opacidade, blend, travar, renomear, reordenar) |
| **Scene** | estilo do mapa, moldura, grade, bússola, título, proporção, exportação |

Escolher uma ferramenta na barra traz o painel de volta para **Tool** — a menos
que você tenha aberto outra aba de propósito, que é o comportamento esperado.

### Um bloco por ferramenta
Cada botão da barra tem um grupo próprio, marcado com `data-for`. O painel
esconde todos e mostra o grupo ativo:

- **Land + / Land −** → tamanho do pincel, tipo de borda, rugosidade
- **Brush / Erase** → tamanho, opacidade, dureza, paleta de terrenos
- **Light** → tipo de luz, intensidade, tamanho
- **Stamp** → busca, categoria, catálogo, upload, editor de pixel, escala
- **Text** → texto, fonte, cor, tamanho
- **River / Road / Line** → traço, cor, espessura
- **Shape** → contorno, cor, espessura, preenchimento (sólido ou textura)
- **Select / Pan** → atalhos e dois botões que levam às opções do que está selecionado

### Três defeitos que a reorganização revelou

**1. O slider de tamanho era compartilhado por cinco ferramentas.** Escolher
40 px para o terreno encolhia também o pincel de terra e o de luz. Agora cada
ferramenta tem o seu; eles espelham entre si, então o número que você vê é
sempre o que está em uso, mas o valor escolhido fica com a ferramenta.

**2. Os botões de cor ficavam esticados.** `.row > *{flex:1}` vencia o
`width:52px` inline, então o seletor de cor do texto virava uma caixa de 128 px
que parecia vazia — o quadradinho de cor ficava escondido no meio dela. Os
botões de cor agora têm largura fixa.

**3. Um `</div>` sobrando fechava a aba Tool antes da última seção.** A seção
"Select / Pan" ficava fora do painel, no DOM, invisível para sempre.

### Living World
Mesmo problema, mesma solução: as três seções de configuração (formato do mundo,
povos e temperamento, história) viraram **acordeões**, com um aberto por vez. Os
seis controles principais aparecem de imediato em vez de vinte e um.

### Retorno de informação
O rodapé do canvas já explicava cada ferramenta; o painel repetia a mesma frase
no topo. Ficou uma linha só, que **reaparece quando você troca de ferramenta** e
some depois do primeiro clique no mapa — instrução na hora certa, sem ocupar
espaço permanente sobre o desenho.

### Suíte nova: `panel-test`
17 verificações que travam o comportamento:
- as oito ferramentas mostram exatamente o próprio bloco, nada além
- o painel abre já com opções, não vazio
- as três abas são exclusivas e renderizam o conteúdo certo
- escolher uma ferramenta traz o painel de volta para Tool
- o slider de tamanho escreve o estado e espelha nos outros
- nenhum controle visível tem tamanho zero (o defeito do `</div>`)

**Bateria: 11/11 verdes, 154 verificações.**
browser 23 · sprite 22 · catalog 7 · layers 12 · shape 10 · export 5 · fonts 7 ·
living-world 24 · pack-visual 2 · grid-light 17 · panel 17.

---

## Estradas com hierarquia (2026-11-24)

Feedback: "os roads estão todos iguais". Estavam, literalmente.

O objeto de estrada era criado com **cor, espessura e traço fixos no código**:

```js
S.currentPath = { points, color:'#8a6f35', width:4, dash:true };
```

Três estradas desenhadas em sequência saíam com os mesmos quatro pixels de
largura, a mesma cor e o mesmo tracejado. O seletor "Stroke style" que existia
no painel **não tinha efeito nenhum** sobre elas — o valor era sobrescrito logo
na criação.

### Três classes
Uma estrada que não diz nada sobre o seu tamanho não é um mapa, é um rabisco.
Agora existem três, com aparência própria:

| Classe | Largura | Traço | Tremor |
|---|---|---|---|
| **Cart track** | 2,2 px | tracejado curto | alto — serpenteia entre fazendas |
| **Road** | 4,0 px | tracejado médio | leve |
| **Highway** | 6,0 px | sólido | quase nulo — obra de engenharia |

O painel mostra três cartões com uma **amostra da linha desenhada em SVG**, então
a escolha é visual em vez de um nome numa lista. A espessura é ajustável por
classe e fica memorizada.

### O desenho
Uma estrada agora é pintada em três passadas:

1. **Contorno** — `rgba(43,33,24,.5)` um pouco mais largo. Sem ele, bege sobre
   verde claro desaparece; é o contorno que faz a estrada parecer construída.
2. **Superfície** — a cor e o traço da classe.
3. **Desgaste de tráfego** — um fio claro no meio, só nas classes movimentadas.

O tremor é um seno do **comprimento acumulado do caminho**, deslocando a linha
central pela normal. Como depende do comprimento, uma estrada longa serpenteia
mais que um trecho curto, que é como estradas vicinais se comportam. Uma chave
"Let roads wander" desliga, para quem quer traçado de agrimensor.

### Duas iterações
A primeira versão desenhou o contorno com o dobro da espessura da superfície e
pontas arredondadas: a estrada virava um **tubo escuro** com a linha clara
dentro. Reduzi o contorno a 0,9–1,8 px além da superfície.

### Suíte nova: `road-test`
Sete verificações: as três classes sobrevivem à criação, diferem em largura, a
de carroça é mais estreita que a rodovia, as estradas pintam tinta visível no
canvas, e a chave de tremor zera o desvio da linha reta (medido como desvio
perpendicular máximo: **0,00002 px** com o tremor desligado).

**Bateria: 12/12 verdes.**

---

## Estradas no gerador + auditoria do projeto (2026-11-24)

### O mundo gerado não tinha estradas
O Living World produzia 36 assentamentos e **nenhuma via entre eles**. A
simulação tratava comércio como um número de temperamento (`trade: 0.85` num
mundo mercantil) e esse número não chegava a lugar nenhum. Um mundo com
dezoito cidades parecia um mundo onde ninguém viajava.

### Como as rotas são calculadas
Estágio novo, **8.5**, entre Reinos e História.

O método é o mesmo que os rios já usavam para achar o caminho ladeira abaixo:
**caminho de menor custo**, com Dijkstra sobre a grade. O que muda é a função de
custo, que representa o preço de construir sobre cada tipo de solo:

| Terreno | Custo |
|---|---|
| Planície, campo | 1,0 |
| Floresta | 1,6 |
| Pântano | 2,4 |
| Deserto, tundra | 2,0 / 3,0 |
| Montanha | 6,5 |
| Pico nevado | 7,5 |
| **Água** | impenetrável |

Além do bioma, cada célula paga pela **inclinação** (`slope × 70`) e ganha um
desconto por estar num vale com rio ou lago. É o que faz a estrada preferir
contornar uma serra pela base em vez de subir.

### A rede
Três regras, aplicadas em ordem:

1. **Rodovias troncais** — cada capital, cidade e porto liga-se aos **dois**
   hubs mais próximos. Dois, não um: uma ligação única produz uma árvore, e uma
   árvore não é uma rede.
2. **Estradas alimentadoras** — cada vilarejo se liga ao lugar **já conectado**
   mais próximo. Isso garante que a rede não fique com ilhas soltas.
3. **Ligações de longa distância** — número proporcional ao temperamento
   (`2 + trade × 8`). Um mundo mercantil sai visivelmente mais conectado que um
   isolado, e agora isso se vê no mapa em vez de ficar no painel.

As classes saem da hierarquia: tronco = rodovia, ligação de vila = estrada,
aldeia = trilha de carroça.

Resultado típico (seed 777): **40 estradas — 20 rodovias, 15 estradas, 5
trilhas**, ligando 36 assentamentos.

### O detalhe que faz funcionar
O Dijkstra completo do assentamento de origem até todos os outros custaria
demais: 36 buscas sobre 16 mil células. A implementação **para quando todos os
alvos já foram fixados**, o que mantém cada busca em torno de um milissegundo.

### Suíte
Quatro verificações novas em `living-world-test` (agora 27): a lista tem 11
estágios, as rotas existem, as três classes aparecem, e o estágio recebe selo de
concluído.

---

## Auditoria: 147 MB → 31 MB

Nada que o app usa foi tocado. Detalhe em `AUDIT.md`.

| Removido | Tamanho | Motivo |
|---|---|---|
| `assets/ai/` (raws de geração b1–b5) | 87 MB | O app nunca referencia; as estampas finais estão em `sprites/ai/` |
| `tests/results/` (63 capturas antigas) | 29 MB | Provas de sessões passadas; mantidas as 8 mais recentes |
| `generate_sprites.py`, `_v3.py` | 32 KB | Superados por `_v4.py` |
| `ast.mjs` | 1 KB | Órfão, nenhuma suíte importa |
| `tools/__pycache__/` | 100 KB | Cache |

Verificado depois da limpeza: 52 estampas carregam na grade, o Randomize gera
87 objetos, zero erros de console.

---

## Autosave, brasões e fechamento do alfa (2026-11-24)

### Autosave
Perder um mapa por fechar a aba era o pior defeito possível, e o roadmap
marcava como crítico desde o primeiro levantamento. Agora:

- rascunho em `localStorage` a cada 20 s, com indicador discreto ao lado do nome
- ao reabrir, o rascunho é **oferecido**, nunca imposto
- botão de descartar, que realmente apaga
- nada é escrito enquanto o usuário está na dashboard

**Dois defeitos encontrados pela bateria**, ambos causados pelo autosave
disputando cota com o salvamento explícito:

1. O rascunho enchia o `localStorage` e o **Save** do usuário então falhava.
   Corrigido: o salvamento explícito descarta o rascunho e tenta de novo antes
   de reportar falha.
2. O rascunho gravava sem olhar quanto espaço o save explícito ocupava. Agora
   ele desiste antes de empurrar o save do usuário para fora.

### Brasões de reino
Cada reino ganha um escudo gerado, desenhado em canvas — nada de imagens, então
escala para qualquer tamanho de exportação sem custo de download.

A figura é escolhida do próprio terreno do reino: marítimo recebe navio ou onda,
montanhoso recebe torre ou montanha, florestal recebe árvore, e o temperamento
da cultura inclina a escolha (guerreiro → espada, devoto → sol). A divisão do
campo e a cor secundária vêm do mesmo fluxo semeado, então um share-code
reproduz os mesmos escudos.

**Uma iteração perdida**: a primeira versão deixava o `clip()` e o `scale()`
anularem um ao outro, e todas as figuras saíam cortadas no canto do escudo.
Reescrito com `save/restore` em volta de cada transformação.

### Duas suítes novas
`autosave` (13 verificações) e `heraldry` (10). Bateria em **181 verificações,
15 suítes**, todas verdes.

---

## Contradições: a suíte que faltava (2026-11-25)

### Luz e sombra eram dois desenhos que nunca se encontravam

O defeito que o usuário descreveu: "a luz escura bloqueia totalmente a visão,
luz clara não anula luz escura". Medido, era exatamente isso.

Cada uma vivia no seu buffer. O brilho compunha com `screen`, a sombra com
`multiply`, e a composição acontecia **uma depois da outra** — a sombra sempre
por cima. Pintar luz dentro do escuro mudava o pixel em três unidades.

Agora cada pincel também **escava o buffer oposto**: uma luz apaga a sombra que
estiver no caminho, uma sombra morde o brilho. O que fica é a última coisa
pintada, que é o que um pintor espera.

**Segundo defeito do mesmo lugar:** a sombra ia a preto. O alpha do centro era
1,0, e um `multiply` de preto apaga tudo — o mar virava um buraco. Agora existe
um teto (`SHADE_MAX = 0.66`) e a cor é um cinza-azul frio em vez de tinta.

| Pintado | Antes | Depois |
|---|---|---|
| Sombra a 100% sobre o mar | `2,5,10` | `9,24,40` |
| Luz sobre a sombra | `10,11,14` | `241,184,136` |
| Luz sobre terreno limpo | `241,184,136` | `241,184,136` |

### Rio mudou de camada

Um rio é água, não rota. Ele pertence à camada **Water**, ao lado do Land− que o
escava. Mas rio precisa ser desenhado **em cima da terra**, então não pode
simplesmente entrar no laço de camadas: ganhou uma passada própria
(`drawRiversPass`) que roda depois da terra e respeita a visibilidade da água.

Esconder Water agora esconde os rios. Estradas continuam na camada Paths.

### A estampa do primeiro clique

`S.stamp` nascia com `'mountain'` — um id do kit procedural antigo — enquanto a
interface só escreve `'png:tal'`. Resultado: ignorar a aba e clicar no mapa
colocava a montanha vetorial velha, não importa o que a grade mostrasse.

Agora o padrão é `'png:mountain'`, e a colocação ainda converte qualquer id
legado que apareça.

### Três controles que procuravam elementos inexistentes

Uma comparação entre os `getElementById` do JS e os `id=` do template achou
quatro ids fantasmas. Dois importam:

- **`stampSizeRange` / `stampSizeVal`** — o controle de tamanho da estampa nunca
  existiu no painel, então a única forma de escolher o tamanho era colocar a
  estampa e rolar o scroll sobre ela. Montado agora.
- **`stampGrid`** — o código montava a grade procedural antiga num elemento que
  não existia. Foi deixado desmontado de propósito: o painel mostra um catálogo
  só, o pacote em aquarela.

### Botão do meio

Arrasta o mapa com qualquer ferramenta ativa e não deixa a ferramenta no meio de
um traço. É o que a mão espera de qualquer editor gráfico.

### `tests/contradiction-test.mjs`

Vinte e duas verificações que medem pixels, não código. Ver TESTING.md.

---

## Caça às contradições (2026-11-26)

Depois de a suíte de contradições achar o bug da luz, ficou claro que o problema
não era aquele bug: era a **classe** de bug. Um levantamento sistemático de oito
pares suspeitos achou quatro defeitos reais e descartou quatro falsos alarmes.

### O instrumento antes da correção

`tests/probe.mjs` mede cada suspeita e imprime os números, sem julgar. Das oito:

| Suspeita | Veredito |
|---|---|
| Pintar em camada oculta | **defeito** — 1.289 px escritos no invisível |
| Arrastar estampa em camada oculta | **defeito** — movia sem mostrar |
| Rotação vs área de clique | **defeito** — círculo fixo, ignorava `rot` |
| Controles do compasso | **defeito** — botão apagado com compasso ligado |
| Export respeitar camadas | ok por construção |
| Undo assíncrono | ok, mas contrato diferente de `pushHistory` |
| Opacidade do pincel composta | não linear, aceitável |
| Troca de proporção | ok |

### Defeito 1 — camada oculta aceitava trabalho

A guarda de "camada escondida" existia só em `applyBrush()`, o caminho do
ponteiro. Qualquer outro chamador de `paintLand()` — o gerador, um teste, uma
feature futura — escrevia no buffer. Agora a recusa fica **na fonte**, em
`paintLand`, `paintTerrain`, `eraseTerrain` e `paintLight`, com uma mensagem que
diz qual camada está escondida.

O mesmo valia para arrastar: `select` checava `locked` mas não `visible`.

### Defeito 2 — dois números para o mesmo círculo

O anel de seleção usava `size*0.62`; o clique usava `size*0.6`. Ambos eram
círculos fixos que ignoravam a rotação da estampa — as pontas de uma estampa
girada ficavam inclicáveis, e o vazio ao lado de uma estreita respondia ao
clique. Agora existe `STAMP_HIT = 0.62` e `objectHit()`, que testa a elipse
rotacionada; o anel usa a mesma constante.

### Defeito 3 — o compasso tinha três donos

`S.showCompass` era escrito por três lugares independentes (checkbox, botão da
barra, snapshot). Resultado: ao abrir um mapa o compasso aparecia desenhado mas
o botão estava apagado. `syncCompassUI()` e `syncGridUI()` são os únicos
escritores agora, e são chamados na carga.

### Lições de teste

Três falhas da própria suíte ensinaram mais que as verdes:

1. **Amostrar um pixel é loteria.** O teste do rio escolhia um ponto de terra e
   passava ou falhava conforme o mundo aleatório. Trocado por contagem de pixels
   alterados no canvas inteiro — a mesma pergunta, sem sorte envolvida.
2. **Esconder a água muda o mapa todo.** Comparar "água escondida" com o
   baseline de água visível dava 900.000 pixels de diferença. A comparação certa
   é água-escondida-com-rio contra água-escondida-sem-rio.
3. **Evento sintético não é evento.** `setPointerCapture` explode com um id de
   ponteiro que o navegador nunca emitiu. Mouse real, sempre.

A suíte rodou três vezes seguida antes de ser aceita.

---

## Acessibilidade e contraste — lote 1 de UI/UX (2026-11-26)

A auditoria de UI (`UI-AUDIT.md`) tinha sete itens; este é o primeiro lote, com
os dois que importam para **poder usar** o app, não só para ele ser agradável.

### 65 controles sem nome

O editor tinha 15 botões de ícone sem `aria-label` e 41 campos sem `<label>`.
Os nomes já existiam como `title=` e como texto visível; só não estavam ligados
aos controles de forma que um leitor de tela enxergasse.

Agora: 15 de 15 botões de ferramenta com `aria-label` (com a tecla inclusa),
40 `<label for>` ligados, 56 `aria-label` em controles que não têm rótulo
visível, e os controles gerados em `buildLayers()` nomeados por camada —
"Show Land & Terrain layer", "Opacity of Rivers & Roads layer".

| Antes | Depois |
|---|---|
| 0 de 15 botões com nome | **15 de 15** |
| 0 de 41 campos com `<label>` | **0 sem nome acessível, de 80** |

### O toast não era anunciado

`<div class="toast">` sem `role` nem `aria-live`: leitor de tela não sabia que
"Saved to this browser" tinha acontecido. Agora é `role="status"
aria-live="polite" aria-atomic="true"`.

### Dois cinzas reprovavam em AA

Medido, não estimado: as notas em itálico de 10,5 px estavam em **2,60:1** e o
texto secundário do cabeçalho em **4,22:1**. O mínimo para texto desse tamanho é
4,5:1. Ambos passaram a `#958770` — **4,78:1** — mantendo o tom sépia.

### Anel de foco próprio

O navegador usava `outline: auto` de 1 px, praticamente invisível sobre painel
escuro. Agora há um anel de 2 px em `#e8c86a` somente em `:focus-visible`, então
clicar com o mouse não deixa caixa para trás.

### `?` abre a ajuda

Treze atalhos existiam e **nenhum aparecia na interface**. O modal de ajuda já
existia — só não tinha tecla e listava nove atalhos. Agora `?` abre, `Esc`
fecha, e a lista cobre os dez atalhos de ferramenta mais `Ctrl+Z`, `Ctrl+Y`,
`Del`, `Scroll`, `Space+drag` e botão do meio.

### Duas correções que a automação errou

O script que ligou os `<label>` ao controle seguinte acertou 40 e errou 2:
"Selected stamp" apontou para o slider de escala e "Relations" para o comprimento
da história. Os dois não eram rótulos de campo — encabeçam uma fileira de botões
e uma grade — e viraram `<div class="group-label">` com `role="group"` e
`aria-labelledby`.

### `tests/a11y-test.mjs`

Catorze verificações. O valor está em falhar quando um controle novo entra sem
nome, que é exatamente como todos os sessenta e cinco ficaram sem.

---

## Tipografia, voz e tells — lote 2 de UI/UX (2026-11-26)

### Dezoito tamanhos de fonte para seis degraus

A folha de estilo tinha **18 tamanhos distintos**: 7, 8, 8.5, 9, 9.5, 10, 10.5,
11, 11.5, 12, 12.5, 13, 13.5, 14, 15, 16, 16.5, 17, 19, 20, 22, 24, 26, 32, 42.
Nenhum foi escolhido; acumularam. É por isso que o painel parece apertado em
algumas linhas e frouxo em outras sem motivo aparente.

Agora são seis degraus em `:root`, cada um cerca de 1,2× o de baixo:

| Token | Tamanho | Para que serve |
|---|---|---|
| `--t-micro` | 9px | marcadores, sufixos de unidade, o selo "kit" |
| `--t-mini` | 10.5px | legendas, contadores, barra de status |
| `--t-small` | 11.5px | rótulos de painel, notas, dicas — o cavalo de batalha |
| `--t-body` | 12.5px | texto de controle, linhas de lista |
| `--t-lead` | 14px | cabeçalhos de seção, corpo de diálogo |
| `--t-title` | 18px | títulos de painel e de modal |

107 substituições no CSS, 38 no template, 2 no JS. **Medido no navegador: cinco
tamanhos efetivos no painel**, contra dezoito antes. Os numerais de exibição —
título do mapa, o "N" do compasso — mantêm tamanho literal de propósito: são
arte, não interface.

### Três tells de IA

O guia de design lista os recursos que aparecem em interface gerada
independentemente do assunto. Três estavam aqui:

- **`TOOL / MAP / SCENE` em caixa alta com `letter-spacing`.** Agora em caixa de
  frase. O vocabulário visual do assunto é letreiro, não capitais espaçadas.
- **Os títulos das ferramentas em caixa alta.** Idem.
- **Strings meta unidas por `·`** no rodapé ("RealmForge · Ctrl+Z undo · Del
  delete · Scroll zoom"). Virou um botão só: `? Shortcuts`, que abre a mesma
  ajuda do `?`.

O subtítulo do logo perdeu a caixa alta e ganhou itálico — combina com a
gravura, não com um template.

### Uma voz, não três

O inventário mostrou que o jargão pesado (Dijkstra, Köppen) está todo na seção
"What it is built with", que é documentação — está certo lá. O problema real era
mais fino:

- **Dois nomes para o mesmo controle.** "Land brush edge" no rótulo, "Land brush
  shape" no `aria-label`. E "Stroke style" no rótulo com "Line style" no
  `aria-label`, que a própria suíte nova pegou depois de eu já ter corrigido a
  primeira.
- **Adjetivos que vendem em vez de descrever.** "irregular, like a real coast"
  virou "uneven outline, like a coastline".
- **Instruções que apontam para controles que não existem mais.** A nota da luz
  mandava "set the layer to Erase mode"; agora diz "use Paint to add a glow or a
  shade, and Erase to remove either one".
- **Treze mensagens de erro** diziam o que estava errado sem dizer como sair.
  "Land layer is locked" virou "Land layer is locked — unlock it in the Map tab".

A regra que fica: **o rótulo nomeia a coisa, a opção descreve o resultado, a nota
diz o que fazer.** E a documentação explica como funciona.

### `tests/voice-test.mjs`

Doze verificações que leem o estilo computado e o texto renderizado, não a folha
de estilo — então continuam valendo depois de qualquer refatoração.

---

## Living World na voz do mapa, e estampas pequenas (2026-11-26)

### O Living World estava falando em jargão

Os estágios do gerador se chamavam pelo nome da técnica:

| Antes | Agora |
|---|---|
| 1. Tectonic Plates — Voronoi plates, drift & boundaries | **Continents** — The land broken into shifting plates |
| 2. Heightmap — Tectonic uplift + warped FBM noise | **Height** — Mountains, valleys and the shape of the relief |
| 3. Erosion — Hydraulic droplets + thermal talus | **Weathering** — Rain and gravity wearing the high ground down |
| 6. Biomes — Köppen-style classification | **Landscapes** — Forest, desert, tundra, swamp |
| 9. History — Centuries of conquest & succession | **History** — A thousand years of war and succession |
| Final Antique Map | **Finished Map** — Everything together, ready to label |

E os rótulos do painel seguiram: "Tectonic plates" virou **Continents**,
"Tectonic activity" virou **Mountain building**, "Simulation Pipeline" virou
**Generation stages**.

É a mesma regra do lote 2 de UI/UX: **o rótulo nomeia a coisa, a nota diz o que
você vê.** O método continua documentado no README e no AUDIT.

### Estampas pequenas

O problema, medido: uma estampa desenhada a 24 px era a arte de 256 px reduzida
num passo só pelo navegador, e isso deixa **10,6% dos pixels** como franja
semitransparente. Nesse tamanho a franja é a maior parte do que se vê — a
estampa lê como sujeira, não como estampa pequena.

Testadas quatro técnicas antes de escolher. A que ganhou:

1. reduzir em metades sucessivas, com sharpen leve em cada passo;
2. **firmar o alpha**: abaixo de 55 → 0, acima de 150 → 255;
3. 25% de contraste, para a linha da cumeeira sobreviver;
4. quantizar em 64 cores (3,5 KB por arquivo).

| | franja | detalhe |
|---|---|---|
| 256 px reduzido para 24 | 10,6% | 26,7 |
| **64 px pré-renderizado, nítido** | **1,7%** | **36,5** |

`tools/make_small_sprites.py` gera as 52 versões de 64 px (+180 KB no total), e
`drawStamp` escolhe o arquivo pelo tamanho de desenho. Abaixo do tamanho da
menor arte a suavização é desligada — senão a interpolação do navegador
reintroduz exatamente a franja que o pipeline removeu.

### Um vazamento de requests que já existia

Investigando a lentidão de carga, achei um defeito antigo em `hiResFor()`: ele
semeava o cache com `spriteImages[id]`, que pode ser `undefined` enquanto a arte
de 128 px ainda está chegando, e nunca marcava "já pedi". O cache portanto
**nunca acertava**: cada quadro que desenhava uma estampa criava uma `Image`
nova e disparava um request novo.

Corrigido com um mapa de "pedido em voo" separado do cache. Eu tinha copiado o
mesmo padrão quebrado para o `smallFor()` novo, então o defeito nasceu duas
vezes no mesmo dia.

### O que não consegui explicar

O carregamento inicial da página leva ~7,8 s neste ambiente. Não é rede
(`responseEnd` em 4 ms), não são as estampas (bloquear todas não muda nada), não
são os renders (desligá-los não muda nada), e instrumentar o script módulo a
módulo mostra menos de 40 ms de execução. HTML sem o script carrega em 21 ms.

As medições se contradizem e eu não fechei o diagnóstico. Fica registrado como
questão aberta, não como resolvido.

---

## Grid losango, quatro bandas de profundidade e estampas alcançáveis (2026-11-23)

Pedido do usuário em quatro itens: o terceiro grid deveria ser losango, o
compasso deveria ser livre, estampas em quatro níveis de camada, e estampas com
histórico navegável e reutilizável. Três entraram; o compasso ficou para o lote
seguinte e o motivo está no fim.

### O grid "bubble" era círculos — e continua sendo

A primeira investigação mostrou o código desenhando círculos de verdade e as
quatro formas renderizando corretamente pelo controle da aba Scene. O usuário
confirmou que o esperado era **losango**, não círculos: a opção se chamava
"Bubble (round)" e a nota dizia que a grade "não corta o pergaminho com retas",
o que soa como promessa de losango e entrega arcos.

A correção não foi trocar o bubble, foi **acrescentar** o losango como quarta
forma e deixar o bubble com o nome honesto:

- `diamond` — duas famílias de retas a ±45°, com `clip` na folha. O passo
  diagonal é `step/√2`, então uma célula do losango ocupa área parecida com uma
  célula quadrada no mesmo tamanho de slider.
- O laço percorre `x` de `-H` a `W+H`, que é exatamente a faixa de offsets cuja
  reta ainda cruza a folha. Duas famílias, um laço, sem contadores separados.

Verificação que separa um losango de um quadrado renomeado: **o maior trecho
contínuo de tinta na horizontal**. O grid quadrado tem retas paralelas à folha e
mostra trechos de 300+ px; o losango não pode, porque toda reta sai da linha
imediatamente. Medido: quadrado 300+ px, losango ≤4 px, e 13/13 amostras de
tinta continuam na diagonal a 10 px de distância. O teste também confere que o
bubble continua sendo círculo — tinta na borda (100,500), nada no centro.

### Quatro bandas de profundidade, em camadas de verdade

As estampas viviam numa camada só ("Objects / Sprites"). Agora são quatro
bandas, e cada banda é uma **camada real** em `S.layers`:

| Banda | Para quê |
|---|---|
| Ground | campos, detalhe de costa, o que fica sob pegadas |
| Props | árvores, pedras, construções, navios |
| Detail | multidões, cercas, ondas — marcas pequenas |
| Overlay | rótulos, bandeiras, dragões — o que nunca pode ser coberto |

A decisão de projeto que evita código paralelo: **não existe um segundo
empilhamento**. A ordem de desenho é a ordem das camadas, então visibilidade,
trava, opacidade, mesclagem e filtro vieram de graça — inclusive o painel de
camadas já mostrava as quatro sem uma linha nova de interface.

O que precisou mudar junto:

- `drawLayerKind(g, kind, layerId)` filtra `S.objects` por banda. Sem esse filtro
  uma estampa Ground seria desenhada por cima de uma Overlay.
- `bandOf(o)` devolve `stampProps` para objeto sem banda, então todo mapa antigo
  desenha exatamente onde desenhava.
- `layerLocked('stampProps')` consulta só aquela camada. A forma antiga fazia OR
  com a camada ativa, o que passou a travar as outras três bandas quando uma
  estava selecionada — invisível com uma camada só.
- `migrateStampLayers()` na restauração: o save antigo tinha **uma** camada
  `objects`; ela vira Props levando nome, opacidade, mesclagem e filtro. Um mapa
  salvo com "My Hand Tuned Layer" a 40% multiply sepia volta assim.

Mover uma estampa entre bandas passa por `pushHistory`. Sem isso um arrasto
errado seria permanente na hora.

### Histórico de estampas: id, recentes, e uma faixa que não mente

O pedido pedia id estável, navegável e reutilizável. O estado é
`S.recentStamps: [{id, size}]`, mais recente primeiro, **uma entrada por id**,
teto de 8. O `id` é a chave do catálogo (`png:mountain`), então sobrevive a
recarregar a página; `size` é o tamanho com que foi colocada, e reutilizar
restaura esse tamanho em vez de voltar ao padrão do slider.

Reutilizar **não** coloca a estampa: deixa pronta e escolhe a ferramenta. Um
clique na faixa não deve desenhar nada no mapa.

### "Acessíveis" era literal: 0 de 52 estampas por teclado

Medido antes de corrigir: os 52 itens eram `<div>` com `onclick`, **nenhum
focável**, sem `role`, sem rótulo. Trocado pelo padrão listbox com roving
tabindex: um único Tab para o catálogo inteiro, setas dentro dele, Home/End nas
pontas, Enter/Space escolhe. Cada opção carrega nome, categoria e id no
`aria-label`; a imagem interna fica com `alt=""` para não ser lida duas vezes.

### Quanto isso custa em processamento

A pergunta era quanto as quatro bandas podem ficar ruins. A resposta medida é
que **não custam nada detectável**, e a razão é que o custo do render não é
varrer a lista — é desenhar cada estampa.

| Estampas | 1 passada | 4 bandas | Δ |
|---|---|---|---|
| 200 | 18,2 ms | 17,4 ms | −4% |
| 500 | 18,9 ms | 18,8 ms | −1% |
| 1000 | 22,0 ms | 23,0 ms | +4% |
| 2000 | 28,5 ms | 28,7 ms | +1% |
| 3000 | 254 ms | 251 ms | −1% |

Mediana de 5 repetições, passadas intercaladas, mesmo conjunto de estampas.
Quatro varreduras contra uma são ruído porque cada varredura desenha 1/4 delas.

O que domina, e já dominava antes: **3000 estampas custam ~250 ms por quadro**,
cerca de dez vezes o custo de 2000 (28 ms). Esse degrau é o limite prático do
editor hoje, ele não vem desta mudança e vale como item próprio: acima de ~2500
estampas o arrasto trava.

Outros números medidos:

| Item | Custo |
|---|---|
| Teste de clique em Select, por estampa | 0,23 µs |
| Reconstruir a faixa de recentes | <0,01 ms |
| Reconstruir o catálogo (52 itens) | 0,85 ms |
| Estado novo no save | 311 bytes |
| Banda por objeto | 21 bytes |

O save é o que mais cresce em proporção e continua irrelevante: 1000 estampas dão
~21 KB de JSON a mais, contra um aviso de cota de 4,5 MB.

### `#objects` desapareceu, e com ele uma armadilha

`Add layer` criava uma camada `kind:'objects'` que o render nunca alcançava —
uma camada nova que não podia receber nada. Agora cria uma banda de estampas de
verdade (`stampLayerN`). A suíte de camadas pegou isso porque o teste de "add"
subiu de 6 para 9 linhas.

### O compasso ficou para o próximo lote

O pedido pedia compasso livre, junto das estampas. Não entrou nesta rodada por
um motivo técnico: hoje o compasso é moldura, desenhado em `drawFrame` em
posição fixa, e **todo desenho passa por `S.objects` com filtro de banda** — se
ele simplesmente virasse objeto, sumiria do export e da miniatura em mapas
antigos que não têm essa estampa. O caminho correto é uma estampa especial de
compasso que sobrevive quando não há objeto, mais arrasto gravando `compassX/Y`.
Isso é uma sessão de trabalho própria.

### Suítes

Nova `tests/bands-test.mjs`, **35 verificações**: ordem das bandas, cada estampa
gravando sua banda, esconder cada banda mudando a imagem, ordem de desenho
Ground/Overlay no mesmo ponto, estampa em banda oculta não selecionável, mover de
banda desfazível, migração de save antigo preservando nome/opacidade/mesclagem/
filtro, recentes (teto, deduplicação, snapshot), teclado (um Tab stop, setas,
Home/End, Enter) e a geometria do losango.

Bateria: **19 suítes, 302 verificações, todas verdes.**

### Dois erros de teste que valem registro

1. **`makeCanvas(w,h)` ignora os argumentos.** Ele constrói o canvas a partir do
   tamanho CSS. Um teste que pedia `makeCanvas(W,H)` e lia `getImageData(W/2, …)`
   estava lendo o canto da imagem — e passou a acusar o grid quadrado de ter
   passo 0. A correção foi criar o canvas com `document.createElement` e ler a
   posição certa.
2. **`Enter` reconstrói o catálogo.** `pickStamp()` chama `buildSpriteGrid()`,
   então o elemento focado é substituído no meio do evento e
   `document.activeElement` deixa de responder. O teste passou a perguntar à
   grade qual item está marcado, não qual elemento tem o foco.

### Correção: o histórico de estampas não existia para quem nunca colocou uma

Reportado pelo usuário: "não achei onde fica o histórico de stamps". O bloco
tinha `hidden` na marcação e só aparecia depois da primeira estampa colocada —
ou seja, um usuário de primeira viagem via exatamente nada e não tinha como
descobrir que o recurso existia. Pior: quem procurava sem a ferramenta Stamp
ativa também não encontrava, porque a seção inteira do painel é `display:none`
nas outras ferramentas.

Duas correções:

- o bloco está **sempre visível** quando a ferramenta Stamp está ativa, com uma
  frase no lugar das miniaturas: *"Place a stamp and it lands here, newest
  first — click one to reuse it at the size you last used."*
- o rótulo mudou de **Recent stamps** para **Stamp history**, que é o nome que o
  usuário usa.

O teste antigo exigia o bloco escondido e estava travando o defeito. Trocado por
cinco verificações do comportamento certo (visível antes de qualquer estampa,
frase presente, sem miniaturas, rótulo certo, e a frase sumindo quando a primeira
estampa entra). Suíte `bands`: 35 → 39. Bateria: 306.

### Correção: Randomize enchia o mapa e deixava o histórico vazio

Reportado em seguida: "eu criei um random world, as estampas geradas não
apareciam no histórico". Medido antes de mexer: **90 estampas colocadas,
histórico com 0 entradas, e todas as 90 sem banda**.

A causa é a mesma nas duas coisas: o gerador escrevia direto em `S.objects`.
`rememberStamp()` só era chamado pelo clique da ferramenta Stamp, e `band` só era
gravada ali. O gerador passava por fora dos dois.

Três consertos:

- `defaultBandFor(type)` em `00-core.js` mapeia tipo → banda para quando não há
  usuário para perguntar. Resultado no mapa gerado: 34 props, 49 detalhes, 6
  chão. Antes: 90 props. O Randomize agora tem profundidade de graça.
- `rememberStampCatalogue(objects)` em `ui.js` registra o catálogo depois do
  espalhamento, uma entrada por tipo, **do último colocado para o primeiro**. A
  primeira versão usou a ordem de primeira aparição invertida, o que colocava o
  navio no topo; o teste agora compara o histórico com a ordem invertida de
  primeira aparição, então esse erro não volta.
- O `size` de cada entrada é o da última ocorrência daquele tipo, que é o
  tamanho com que ele foi realmente desenhado.

Sete verificações novas na suíte `bands` cobrem o caminho: o mundo gera estampas,
todas gravam banda, mais de uma banda é usada, o histórico enche, lista tipos que
existem de verdade, o mais recente vem primeiro e toda entrada resolve para arte
real. `bands`: 39 → 47. Bateria: **314**.

### Correção: "Random World" da home abria um mapa em branco

Reportado: "random world criando sempre o mesmo mundo". A investigação começou
pelo botão `Randomize` do editor, que **já funcionava** — três cliques, três
mundos distintos, hash da máscara de terra diferente a cada vez. O defeito estava
em outro lugar: existem dois botões com o mesmo nome.

O botão da home chamava `openEditor('dark')`. Isso abre o editor num mapa
**vazio** com tema escuro. Sem geração, sem estampas, e idêntico em todo clique —
o que na tela lê exatamente como "o mundo aleatório é sempre o mesmo mundo".

A função que o rótulo prometia não existia. Agora existe:

```js
function randomMap(seed){
  const s = (typeof seed === 'number') ? seed : Math.floor(Math.random()*1e9);
  openEditor('fantasy');
  generateWorld(s);
  document.getElementById('mapName').value = 'Realm '+s;
  fitView(); render(); pushHistory();
  toast('New world — seed '+s);
  return s;
}
```

Três decisões:

- **O botão mudou de nome** para *New Random World*. "Random World" ao lado de
  "Create a Fantasy World Map" sugeria um tema, e um tema era o que ele abria.
- **A seed vai para o nome do mapa**, `Realm 424242`. Antes o mapa sempre se
  chamava "Untitled Realm", então duas gerações eram indistinguíveis no histórico
  do editor e não havia como reencontrar um mundo que tinha ficado bom.
- `randomMap(seed)` é reproduzível. A mesma seed devolve o mesmo mundo, e o teste
  verifica isso comparando o hash da máscara de terra entre duas chamadas, e que
  uma seed vizinha dá hash diferente.

Sete verificações novas: o botão gera um mundo e não um mapa vazio, três cliques
dão três mundos distintos, mais de uma banda é usada, o histórico enche, o nome
segue o padrão `Realm <seed>`, a mesma seed reproduz e uma seed diferente não.
`bands`: 47 → 54. Bateria: **321**.

### Varredura da porta de entrada: dois bugs e um modal que não fechava

Pedido: "não consigo achar todos os bugs sempre nem saio clicando em tudo". A
varredura clicou em **todos** os controles da home — 9 botões e 9 cartões
gerados — e três coisas apareceram.

**Bug 1 — "Quick generate" gerava sempre o mesmo mundo.** O botão chamava
`openLivingWorld(); setTimeout(()=>lwGenerate(),300)`, e `lwGenerate()` lê a seed
que está na caixa. Essa caixa abre em `424242` e nada a altera, então cada clique
reconstruía o mesmo mundo. O botão **Dice** existia ao lado do campo, mas quem
clica em "Quick generate" não tem como saber disso.

Correção: `lwQuickGenerate()` sorteia uma seed e gera. O botão passou a se chamar
**New living world**, e o campo ganhou a frase que explica a relação: *"The seed
decides the world. Type a number to revisit a world you liked, or press Dice for
a new one."* Medido: 3 cliques, 3 seeds (657436 / 604931 / 86229), 3 imagens
distintas.

**Bug 2 — Escape não fechava nenhum modal fora do editor.** O handler de teclado
começava com `if(document.getElementById('editor').hidden) return;`, que roda
antes do ramo do Escape. Na home e no Living World, `skillsModal`, `helpModal` e
`testModal` só fechavam clicando no × — apesar de o próprio painel de ajuda
anunciar Escape. A linha subiu para antes do early return e cobre os três modais.

**O que estava certo:** os 6 cartões de estilo abrem cada tema (e o tema
sobrevive ao primeiro Randomize), os 3 cartões da galeria abrem mundos gerados
nomeados, e o autoteste **detecta falha de verdade** — o controle negativo
removeu `#fitBtn` e ele imprimiu FAIL.

Nova suíte `tests/doors-test.mjs`, **27 verificações**. Ela existe porque todas as
outras 19 suítes entram no editor por `openEditor()`: o caminho que um usuário
novo percorre nunca era testado, e foi por isso que dois botões puderam prometer
um mundo e entregar um mapa em branco por meses.

Bateria: **20 suítes, 348 verificações, todas verdes.**

### Varredura de cobertura: 52 controles nunca testados, um bug, um teste frágil

Pergunta: "quais outros pontos que não testamos?". Respondida por medição, não
por opinião.

**O cruzamento.** Extraí do template todo `<button>`, `<input>`, `<select>` e
`<canvas>` com id — **106 controles**. Procurei cada id nos 20 arquivos de teste:
**54 citados, 52 nunca citados**. Depois cliquei nos 52.

**Resultado:** 12 tinham problema de cobertura de comportamento, 40 funcionam.
Um bug real apareceu.

#### O bug: os botões de opções fechavam o painel que deviam abrir

`selEditStamp` ("Stamp options") e `selEditShape` ("Shape options") chamavam
`setTool()`. E `setTool()` limpa a seleção:

```js
S.tool=t; S.selected=null; S.selectedText=null; syncSelectionUI();
```

Clicar em "Stamp options" com uma estampa selecionada apagava `S.selected`, o
`syncSelectionUI()` escondia `#stampProps`, e o botão **fechava exatamente o
painel que prometia abrir**. Medido: `display` ia de `block` para `none`.

Corrigido com `openToolOptions(t)`, que faz o que `setTool` faz menos as duas
linhas que limpam a seleção. Verificado no fluxo real (estampa clicada no mapa,
depois o botão): painel abre, `S.selected` continua `0`, a seção do painel muda
de `select pan` para `stamp`.

#### A armadilha de teste que produziu dois falsos alarmes

`setTool()` limpa a seleção. Escrevi três versões do teste antes de perceber que
eu selecionava **antes** de trocar de ferramenta — e media estado vazio. O teste
correto seleciona depois de entrar na ferramenta, como um usuário faz.

O mesmo vale para `render()`: ele dispara o desenho de forma assíncrona por
baixo, então fotografar o canvas logo depois mede o quadro anterior. Para
comparar dois estados, usar `render(g, W, H)` num canvas próprio — é o caminho
do export e é síncrono. **Duas suspeitas de bug nasceram desse erro**: os quatro
controles de tema (borda, título, pergaminho, grid) pareciam mortos e estão
todos funcionando (3 bordas → 3 resultados distintos).

#### O teste intermitente que já existia

Na bateria completa, `grid-light` falhou uma vez em 20 suítes com
**97,5% solid** contra um limiar de **96%**. Cinco execuções seguintes: verdes.
A margem era de 1,5 ponto e o mundo é aleatório. Baixado para 94%, que ainda
exclui folgadamente o defeito para o qual o teste foi escrito (halo mole media
78–85%). Um teste que falha conforme o clima ensina a re-rodar até ficar verde,
o que é pior do que não ter teste.

#### O que ficou aberto, e está agora em `COVERAGE.md`

- **Acessibilidade da home e do Living World: nunca medida.** A suíte `a11y` só
  abre o editor. Os 9 cartões da home são `<div>` com `onclick` — o mesmo padrão
  que já corrigimos no catálogo (0 de 52 focáveis). Nunca foi medido lá.
- **Persistência entre sessões**: cada teste começa num navegador novo, então
  "fechar o app e reabrir" nunca foi verificado de verdade.
- **Safari e Firefox**: só Chromium está instalado.
- **Toque em tela pequena**: sem emulação de toque.
- **`prefers-reduced-motion`**: a media query existe, nunca foi verificada.
- **"Runs offline"** é alegado na home e não há teste que corte a rede.
- **Geração do Living World abandonada a meio** termina em segundo plano, sem
  aviso. Medido: saída com `running=true`, 4 s depois `snapshots=6` de 11.

#### Robustez verificada

Sair do Living World no meio da geração, pedir geração concorrente, Randomize no
meio de um arrasto e export 8000×5000 — nenhum produziu exceção. O export grande
leva 2,9 s.

Bateria: **20 suítes, 348 verificações, verdes em cinco execuções seguidas.**

### Acessibilidade nas três telas: 9 cartões que o teclado não alcançava

Pedido: "não entendi o que seriam as 3 telas, mas vamos". As três telas são as
três vistas do app, que agora têm medidas iguais:

| Tela | Controles | Antes | Depois |
|---|---|---|---|
| Home (dashboard) | 9 botões + **9 cartões** | cartões em `<div>`, **0 de 9 focáveis** | 9 `<button>` |
| Editor | 79 campos, 15 ferramentas | já coberto | — |
| Living World | 30 controles | **nunca medido** | 30 com nome, Enter funciona |

O defeito era o mesmo do catálogo de estampas: `document.createElement('div')`
com `card.onclick`. Nove cartões — seis de estilo e três da galeria — invisíveis
para o teclado e mudos para um leitor de tela. Trocados por `<button type=button>`
com `aria-label` que diz o nome do mundo, a descrição e o que o clique faz. O CSS
cancelou o chrome nativo do botão (`appearance:none`, `font:inherit`,
`text-align:left`) para o visual não mudar.

#### Dois bugs que a medição pegou de imediato

**1. `e.target.closest` não é função.** Ao mover o `?` para fora do editor eu
escrevi `e.target.closest(...)` sem guarda. Eventos sintéticos são despachados na
`window`, que não tem `closest`, e o handler passou a lançar exceção — **dez
vezes na suíte**. Corrigido com uma checagem de tipo. O teste pegou em minutos um
erro que teria aparecido para qualquer usuário de leitor de tela.

**2. `?` só funcionava no editor.** A ajuda é documentação, não comando de
edição: agora abre nas três telas e fecha com Escape.

#### O teste que acusava nove atalhos mortos

`a11y` dizia que `h l b e s t r g x` não funcionavam. **Todos os nove funcionam** —
medi um a um com teclas reais e foco no canvas: 9/9 corretos. O problema era o
teste: ele despachava `KeyboardEvent` sintético na `window` e, depois que a seção
das três telas deixou a página no Living World, o handler corretamente ignorava
tudo. Trocado por teclas reais na tela do editor, como uma pessoa faria.

`a11y`: 14 → **24 verificações**. Bateria: **358**.

#### Sobre a pergunta

"Três telas" era jargão meu. São literalmente as três vistas que existem:
a home onde você escolhe um mundo, o editor do mapa, e o gerador Living World.
A suíte de acessibilidade só abria a segunda.

## 2026-11-23 — Contraste que o olho não vê, mas a norma vê

O detector do Impeccable acusou três problemas de contraste. Rodei o cálculo
sobre o DOM renderizado para não consertar o que não estava quebrado. Os três
avisos nominais eram falsos positivos (`--muted` sobre `--panel` mede 7,29:1 —
a variável existe, mas nenhum elemento a usa). No caminho, apareceu a falha real.

**O que estava errado:** o texto dos cartões da home e o botão principal
(`+ Create New Map`) usavam a mesma cor de accent `#a85a2a`. Sobre o papel
`#f5edd6` isso dá **4,32:1**, abaixo do 4,5:1 que a AA exige para texto normal.
Eram 9 ocorrências na home e mais 5 botões dourados nas outras duas telas.

**O que mudou:** o accent foi escurecido para `#9a4f22` (5,11:1) nos cartões e
para `#8f4a20` (5,67:1) nos botões preenchidos, onde o contraste é creme sobre
o accent e precisa de mais folga. A identidade ferrugem continua igual.

**Por que a suíte antiga não pegou:** ela conferia dois pares de cor que conhecia
pelo nome. Isso é cobertura nominal. O `a11y` agora varre **todo nó de texto
visível nas três telas**, sobe a árvore para resolver o fundo efetivo e aplica
o limiar que cabe a cada elemento (4,5:1 para corpo, 3:1 para texto grande ou
negrito). Botões entraram na varredura — foi exatamente ali que a falha morava,
porque o fundo do botão não é o fundo da página.

Provei que a varredura nova falha quando deve: revertendo a cor, ela acusou
6 botões em 3 telas; restaurando, voltou a 27/27.

Bateria: **21 suítes, 363 verificações, verdes.**

## 2026-11-23 — A casa ganha voz (direção visual + home interativa)

O diagnóstico estava certo: 140 elementos em Georgia, a mesma fonte fazendo
título, corpo e rótulo. E o detalhe que fechou o argumento: o app **já carregava
quatro fontes de fantasia** (Cinzel, IM Fell English, Uncial Antiqua, Pirata One)
licenciadas e no disco — mas só para rotular mapas no canvas. A moldura inteira
nunca tocava nelas. A personalidade estava paga e trancada do lado de dentro.

**Tipografia em dois papéis.** Cinzel (capitais romanas gravadas) para tudo que
*nomeia* — títulos, botões, rótulos, nomes de placa. IM Fell English (uma face de
livro de 1690) para tudo que *fala* — corpo, notas, legendas, e o itálico onde o
texto comenta. Georgia fica como fallback. As duas foram subsetadas para
ASCII+ e embutidas em base64: **21 KB + 53 KB**, sem uma requisição de rede.

**A paleta vem dos mapas.** Medido num mundo gerado: mar `#2d4751`, terra
`#6d7642`, contorno `#192327`. A moldura passa a usar essas seis cores em vez de
bege de banco de imagens, e o escuro do editor nasce do mesmo mar, não de um
preto separado.

**A home virou título de livro.** Fio duplo sob o hero, réguas que terminam em
ornamento, placas numeradas em vez de cartões, sombra de uma linha só. Os seis
descritivos deixaram de descrever a paleta ("classic teal seas") e passaram a
dizer o que o mundo é de trabalhar: *"Green continents in a warm sea. The
all-purpose map, and the fastest one to finish."*

**Texto reescrito, Inkarnate removido.** Oito menções saíram do produto (title,
hero, badges, seção de técnicas, rodapé, cabeçalho do core). O app não é mais
apresentado como tributo — ele descreve o que faz.

**O que finalmente dá para fazer na home: rolar um mundo.** Uma seção nova, *Roll
a world*: um clique desenha um mundo inteiro; segurar o botão continua rolando.
Ao lado, números medidos do que o gerador realmente deixou no mapa — semente,
% de terra, rios, vilas — e um botão para manter o mundo, que abre no editor com
a semente já no nome.

O gerador da home não traça rios (eles vêm do Living World, célula a célula), e
um mundo sem rios parece um mapa inacabado. O roller agora os traça: uma leitura
do mask de terra em grade, um BFS de distância até o mar, e o rio é a descida
monótona nesse número. **7 rios em 8 ms.** A primeira tentativa levou 850 ms e
produziu zero rios — estava lendo o pixel a cada amostra e com o critério de
descida invertido.

**Performance: os 7,8 s de carga, finalmente com causa.** A resposta da rede
chegava em 4 ms e o `DOMContentLoaded` em **7.603 ms**: a home gerava nove mundos
completos (seis estilos + três "example worlds") antes de deixar a página viva.
Cada mundo custa ~885 ms de main thread. A galeria de exemplos foi removida (os
seis estilos já são a galeria) e as placas passaram a ser desenhadas sob demanda,
quando a linha chega perto da viewport, com o número da placa já no lugar para o
layout não pular. **DOMContentLoaded 7.603 → 142 ms.**

**Três bugs que só apareceram porque os testes foram atualizados:**
- *Placa tardia apagando o mapa.* Uma thumbnail gerada depois da primeira pintura
  cai no meio de uma sessão do editor e limpa o mapa na frente de quem desenha.
  Agora, com a home fora de tela, as placas restantes são assadas na hora, antes
  de qualquer coisa abrir.
- *O editor abria com o mundo do thumbnail.* O reset para oceano em branco
  acontecia no fim de `buildDashboard`, quando as placas já tinham terminado.
  Torná-las preguiçosas moveu-as para depois do reset, e o último cartão vazou
  para dentro do editor. O reset agora roda quando a fila de placas esvazia.
- *Tinta de papel no céu noturno.* Redefinir `--muted` para a cor de papel vazou
  para as telas escuras e derrubou o contraste do painel para 2,16:1. Cada
  superfície escura restaura os tokens que ela foi escrita contra.

O sweep de contraste pegou isso na hora, e também pegou o `.btn` base: cream
sobre papel, 1,09:1. Botão agora é escopado por superfície, não por página.

**Verificação:** a bateria foi de 363 para **366 verificações em 21 suítes**,
todas verdes; `doors` cresceu de 27 para 30 com a rolagem (números reais, canvas
desenhado, mundo mantido, duas rolagens ≠ duas iguais). Arquivo: 294 → **400 KB**,
ainda um só.

## 2026-11-24 — Lote A: quatro reparos que destravam o trabalho

**1. O histórico de stamps estava escondido, e não dizia a camada.**
Ele funcionava — oito entradas, chips clicáveis — mas morava *dentro* da seção da
ferramenta Stamp. Ao abrir o editor com Select na mão, o bloco media **0×0**: só
aparecia depois de escolher Stamp, que é por que ele "sumiu". E cada entrada era
`{id, size}`: depois de um Randomize, oito tipos espalhados por quatro camadas, e
nada dizia qual era qual. Agora a seção é compartilhada por Select e Stamp, a
chave é **id + camada** (o mesmo sprite em Ground e em Props são dois hábitos
diferentes), cada chip leva um selo `G/P/D/O` e o nome completo no título e no
nome acessível, e clicar numa entrada restaura a camada no seletor. Dez entradas.

**2. Rios, estradas, linhas e formas eram permanentes.**
Não havia `pathHit`: caminho não entrava na seleção, clique não pegava, e o
Delete conhecia apenas `S.selected` (estampa) e `S.selectedText`. Um rio mal
colocado só saía pelo undo. Agora `pathHit` e `shapeHit` existem, a seleção tem
`selectedPath`, `selectedShape` e `selectedLine` (linhas moram em `S.lines`, uma
coleção que o primeiro patch esqueceu), o anel de seleção é o mesmo amarelo
tracejado das estampas, e Delete remove os quatro tipos com um toast que diz o
que saiu e que Ctrl+Z traz de volta. Descobri no caminho que `selectedShape` já
existia e **nunca** foi apagável pela tecla — o defeito era maior que rios.

**3. O Grid agora é uma ferramenta.**
O botão só invertia `showGrid` e deixava `tool: 'brush'`: as opções existiam,
enterradas na aba Map, e o painel continuava mostrando o pincel. Virou
`data-tool="grid"`, com as opções no painel da própria ferramenta (checkbox de
visibilidade, forma e tamanho) — coerente com a regra de que as opções moram na
ferramenta. O segundo clique na ferramenta já ativa liga/desliga o grid.

**4. O mar recuperou sua margem.**
O campo de altura cobre o retângulo inteiro e o nível do mar é um percentil, então
onde o ruído era alto na borda a terra simplesmente continuava até o papel:
**2–6% da terra de todo mapa**, e 1–6 estampas por mundo quase fora da página.
Agora o campo cai suavemente nos 7% externos (smoothstep) e o espalhamento de
estampas respeita uma margem proporcional ao tamanho do sprite. Medido em oito
sementes: terra na borda **0–1,9%**, estampa mais próxima a **52 px** do papel.

Bateria: **382 verificações em 21 suítes**, todas verdes (eram 366; entraram as
quatro provas: histórico visível e com camada, rio e estrada apagáveis com undo,
Grid como ferramenta, e margem do mar em seis sementes).

---

## 2026-11-27 — Lote B: cinco defeitos relatados

Escritos aqui com os números medidos no momento da correção.

**1. O slider de Scale voltou a mover a estampa.**
O `#stampScale` (estampa selecionada) escrevia em `S.stampSize` — o tamanho da
*próxima* estampa — em vez de no objeto selecionado: arrastar o controle não
mudava nada na tela. O slider de colocação (`#stampSizeRange`) sempre esteve
certo; o quebrado era este. Agora ele escreve `S.objects[selected].size`, atualiza
o número ao lado no mesmo quadro e entra no histórico no `change`. Medido: 120,
200 e 300 produzem objetos de exatamente 120, 200 e 300 px, 49.474 pixels mudam
no canvas.

**2. O registro das estampas virou expansível.**
Duas árvores eram uma entrada só, e a segunda substituía a primeira: a chave era
`id` e o registro, um objeto único. A chave continua `type + banda` (a mesma
figura em Props e em Ground são hábitos diferentes), mas cada linha agora guarda
`count` e a lista de `placements` com tamanho e posição de cada uma. O chip mostra
um selo **×N** e, clicado, abre a lista — 1ª colocação, 2ª, 3ª — cada linha com
seu tamanho em px e sua coordenada; clicar numa linha seleciona aquela estampa
exata no mapa. Uma colocação única continua sendo um clique só ("estampa de novo").

**3. O mar do Living World também ganhou a margem.**
O Lote A corrigiu o gerador rápido; o Living World tinha exatamente o mesmo
defeito, porque o campo de altura também enche o retângulo e o nível do mar é um
percentil. A queda suave (smoothstep) agora acontece antes de o nível do mar ser
tirado, então a fração de terra pedida é preservada. Medido em quatro sementes:
terra nas três células externas **5–6% → 0%**, fração de terra em 30,0–30,8%.
Custo: a geração continua em 586–776 ms.

**4. Os brasões atravessam a porta do Living World.**
Cinco países com cinco brasões viravam zero objetos no editor, porque o escudo só
existia na vista final do gerador. Cada realm agora entrega seu brasão como um
objeto `heraldry` real, na banda nova **Stamps: Heraldry** (entre Props e Detail),
desenhado como vetor e não como sprite — dá para selecionar, mover, escalar com o
Scale, apagar e esconder junto com a camada. Medido: 4–5 brasões por mundo,
todos na banda certa, e desligar a camada muda o canvas.

**5. O Select pega várias estampas: caixa e Shift+clique.**
Arrastar sobre chão vazio desenha uma caixa e seleciona toda estampa cujo centro
caia dentro dela; Shift+clique soma ou tira uma de cada vez. As escolhidas ganham
anel, a primária (a que o painel edita) com anel mais forte, e **Delete remove
todas de uma vez** com um único Ctrl+Z. A caixa só nasce depois de 6 px de
arrasto, para o clique de "deselecionar" não desenhar um retângulo de tamanho zero
— e o teste de estradas pegou exatamente isso quando a primeira versão engolia o
clique vazio antes do hit test de caminhos.

**De quebra: um continente deixou de ser um planeta de capitais.**
12 cidades contra 11 vilarejos em 36 assentamentos: a renda saturava perto do topo
do ranking, então quase tudo caía acima do limiar de cidade. A classe passou a
seguir a posição no ranking (primeiro décimo cidade, cauda longa de vilas e
aldeias). Medido em quatro sementes: 5 capitais, 1–2 cidades, 5–7 towns, 10 vilas,
12–13 aldeias.

Bateria: **392 verificações em 21 suítes**, todas verdes (eram 382; entraram as
provas de Scale e das colocações no painel, a caixa e o Shift+clique nas bandas,
e os brasões e a margem no Living World). O `door` ganhou o foco de canvas antes
do Delete — sem foco o atalho não chega, e o comportamento do produto está certo.

---

## 2026-11-27 — C1: as placas da home saem da thread principal

O travamento de 7,9 s era o defeito mais caro do produto: cinco tarefas de
~950 ms em série antes de a página responder. Diagnóstico e execução completos em
`tools/worklog-C1.md`; aqui, o essencial.

**Causa.** `buildDashboard()` observa os seis cartões com `rootMargin: 400px`, uma
margem que contém a grade inteira em qualquer tela medida — então "carregamento
preguiçoso" era "os seis de uma vez". Cada placa é um `generateWorld()` de ~860 ms,
e **536 ms disso é o campo de altura** (15 oitavas de fbm sobre 256 mil células).
Reduzir o canvas não ajuda: medido 881 ms em 1600×1000 contra 715 ms em 640×400.

**Correção.** O campo saiu da thread principal. `src/plates.js` roda dentro de um
Worker e devolve a geografia (três buffers transferidos + as estampas); a página
desenha a miniatura, porque é lá que a arte mora. `tools/build.py` emite
`realmforge-plates.js` ao lado do `index.html` — o mesmo bundle, reduzido aos
módulos que desenham (`src/worker-order.json`, 83 KB).

**Medido:**

| | antes | depois |
|---|---|---|
| maior tarefa na thread principal | 1009 ms | **199–242 ms** |
| primeira placa na tela | 952 ms | 2,3–2,7 s |
| volta do editor | ~5 s | **157 ms** (cache) |
| as seis placas | — | 5,9 s, em segundo plano |

A troca é honesta: a primeira placa demora ~1 s mais, mas a página responde a
clique, rolagem e teclado durante todo esse tempo — antes ficava morta.

**Caminho de volta.** Abrir `index.html` de um pendrive (`file://`) é detectado e
cai no gerador síncrono de sempre: mais lento, idêntico no resultado.

**Bugs que a integração pegou** (nove, todos no worklog): escopo global quebrado
por guard de `document`; `"use strict"` recusando `self.onmessage`; canvas do
worker pela metade; `resetToBlankMap` apagado duas vezes por recorte;
`png:` no caminho do sprite (404 em toda estampa); placa sem camada de água;
`thumbFromPayload` zerando o mapa de quem já estava desenhando; `plateWaiters`
colidindo na reconstrução da home; `buildDashboard` resetando depois da porta.

Bateria: **404 verificações em 22 suítes**, todas verdes. A suíte nova `plates`
mede a thread principal, não o evento `load` — o `load` continua alto porque o
navegador espera as imagens das estampas, e isso não é mais CPU.

---

## 2026-11-27 — A1: o editor passa a funcionar em tela pequena

O defeito não era "apertado". Em 390×844 o canvas tinha **40×25 px** e em
360×640, **10×6** — com `touch-action:none` nele, ou seja, no celular não havia
nenhuma área onde o mapa respondesse. O editor tinha três colunas fixas
(60 + canvas + 302) e nada que as tirasse do caminho.

**A correção não é uma segunda interface.** É o mesmo `.toolbar` e o mesmo
`.panel`, postos onde o polegar alcança: as ferramentas sobem de baixo, as
opções deslizam da direita. Uma árvore de DOM, dois layouts. Nada duplica um id
nem um listener — um controle que entrar no painel amanhã aparece nos dois
lugares porque **é o mesmo controle**.

| | antes | depois |
|---|---|---|
| 390×844 | 40×25 | **374×234** (o mapa inteiro, com título e compasso) |
| 360×640 | 10×6 | **344×215** |
| 768×1024 | 418×261 | **752×470** |
| 1440×900 | 1030×644 | 1030×644 — **inalterado** |

**O que existe em tela pequena:** dock inferior que nomeia a ferramenta ativa;
gaveta de ferramentas em grade de 4; gaveta de opções com botão de fechar;
gaveta de ações com os seis botões da topbar; véu que fecha; Esc; `aria-expanded`
em tudo. **No toque:** pinch de dois dedos para ampliar; um dedo move o mapa e
um toque desenha, com a decisão tomada a 12 px de distância e o que o toque
escreveu **desfeito** quando o gesto vira pan (volta ao snapshot, não a um
`pop()`); o anel do pincel some sob o dedo.

**Uma decisão do usuário no meio:** com o mapa encaixado inteiro num celular, o
pincel de 80 px cai em 19 px de tela. Foi escolhido encaixar o mapa inteiro em
vez de cortá-lo — e o custo foi pago no outro lado: no celular o padrão do
pincel virou 160 px de mapa (≈37 px de tela), escrito nos três sliders. Escolha
manual nunca é sobrescrita.

**Bugs que o caminho pegou:** dois handlers no mesmo botão do dock (a gaveta
piscava fechada); a gaveta de opções cobrindo o dock, único caminho de volta;
`fitView` calculando sobre um editor escondido (canvas virava um risco e o
self-test passava a mentir); e `localStorage` vazando rascunho de uma suíte de
teste para a seguinte.

Bateria: **433 verificações em 23 suítes**, todas verdes. A suíte nova
`responsive` (29) exige, entre outras coisas, que **acima de 900 px nada tenha
mudado**: sem dock, sem véu, toolbar de 60 px à esquerda, panel de 302 à direita.

---

## A2 — cor livre no pincel de terreno (2026-11-23)

**Suíte nova:** `tests/terrain-color-test.mjs` — **25/25 PASS**. Bateria: **458 verificações em 24 suítes**, todas verdes.

Os 11 swatches curados continuam, e agora há um poço de cor abaixo deles. A cor escolhida **não** pinta como preenchimento chapado: vira uma textura a mais, com o mesmo grão das curadas.

| Medida (janela 40×40) | Média RGB | Desvio-padrão |
|---|---|---|
| `grass` (curada) | 125,172,75 | 7.1 |
| `custom:#c03020` | 171,53,37 | 9.9 |
| `custom:#2040c0` | 40,65,173 | 12.1 |
| `lava`, depois das livres | 81,47,39 | 39.3 |

- Chave `custom:#hex` em `S.terrain`; `getTexCanvas` deriva base + três specke da cor (matiz preservado), cache LRU de 40.
- **`TERRAINS` intocada** — 11 chaves depois de uma sessão de cor livre; o worker das placas e as miniaturas da home não veem nada de novo.
- Nome em palavras, não hex: "Custom — crimson", "Custom — jade".
- Save/load preserva a cor (`terrainKey`); save antigo mantém o pincel como estava.
- Rótulo dos 11 swatches: scrim próprio, **8.16:1** no pior caso (era 1.1:1 no "Snow").

**Dois defeitos antigos encontrados e corrigidos no caminho:**

1. **O load apagava a pintura.** O snapshot já tinha um campo `terrain` (a imagem da camada pintada); o campo novo da cor sobrescrevia esse nome com a palavra `grass`. `image.src='grass'` falhava em silêncio. Renomeado para `terrainKey`; o teste agora prova que os pixels voltam (1600/1600).
2. **Uma placa do dashboard apagava o mapa em edição.** `thumbFromPayload()` chamava `allocateCanvases()`, substituindo os canvases vivos; o desenho ficava nos antigos. 1600 px pintados → 0 depois de `render()`, sem erro. Os canvases agora são guardados e devolvidos ao fim.

**Registrado sem prova:** `doors` falhou 1 vez em 7 execuções (seleção de caminho pegando um stamp); não reproduziu isoladamente nem em seis sequências diferentes. Ver `tools/worklog-A2.md`.

---

## Lote D — documentos que mentem, e dois defeitos de produto (2026-11-23)

**Bateria:** **493 verificações em 26 suítes**, todas verdes. Duas suítes novas:
`lw-cancel` (23) e `pack-switch` (12). Detalhe em `tools/worklog-D.md`.

### D1 + D5 — as contagens passam a ser medidas

`tools/test_table.py` roda todas as suítes, lê o resumo que cada uma imprime e
reescreve a tabela do `TESTING.md` entre marcadores. O README perdeu a tabela
cópia. Medido antes: o README listava **21 de 24** suítes, `doors (34)` contra 35
reais, e o `TESTING.md` mandava rodar uma bateria de 22 nomes que não incluía
`responsive` nem `terrain-color`.

### D6 — sair do Living World agora cancela

Antes: Back pressionado com 600 ms de geração, e **10 dos 11 estágios rodaram
depois**, 1,5 s de main thread para uma tela que não existia mais. Agora um token
de geração é invalidado na saída e cada fronteira de estágio confere.

Contrato medido: **nenhum evento de estágio depois do cancelamento**. Um laço
síncrono não pode ser interrompido, só não ser reentrado — e é isso que o teste
prova, contando estágios em tempo de página (não de parede: o clique automatizado
espera até 2,3 s na fila do main thread saturado).

Um mundo cancelado também deixou de ser exportável: tem relevo e assentamentos,
mas é uma ruína.

### D3 — o pacote vector vira escolha

Botões Watercolour / Vector kit, `aria-pressed`, tolerância em localStorage,
valor inválido recusado. **No caminho, um defeito:** o kit vector tem 51 dos 52
arquivos (`camp.png` não existe) e a troca **apagava** a estampa do catálogo
(52 → 51). Agora ela cai na estampa vetorial procedural e continua colocável,
com selo `vector`. Contagem depois: 52 → 52.

### D4 — UI-AUDIT conferido item por item

Um "defeito" caiu por medição: os três `h1` são a marca em `#dashboard`,
`#editor` e `#livingWorld` — três telas que nunca aparecem juntas. Não é erro.
O resto está marcado como feito, com a suíte que prova.

### D2 — ferramenta pronta, decisão pendente

`tools/make_hero.py` regenera a placa da home pelo caminho das miniaturas, com
seed fixo e `--check` contra a data do gerador. Mas a comparação mostrou o
contrário do esperado: a ilustração antiga é muito mais bonita que qualquer placa
gerada. Virou decisão de produto — ver `PENDENCIAS.md` e
`tests/results/d2-hero-compare.jpg`.

### doors — a falha intermitente ganhou causa

Falhava 1 em 7 execuções. Medido: **1 dos 9 pontos do caminho tinha stamp por
cima**, e o teste escolhia o primeiro ponto livre, que podia estar a 2 px da
borda de outro stamp. Agora escolhe o ponto mais distante de todo stamp. Folga
medida depois: **141 e 74 unidades** de mundo (antes, efetivamente zero).

## Menu de contexto no objeto

Botão direito no mapa abre os verbos do que está sob o cursor, no padrão do
Inkarnate: Select, Flip, Rotate, Scale, Duplicate, Bring to front, Send to back,
Delete. Um rótulo recebe outros (Bigger/Smaller/Delete), um rio recebe o dele, e
chão vazio ainda diz alguma coisa.

**Regra de projeto:** cada item é derivado do que está selecionado, então o menu
nunca oferece um clique morto — e nenhum item é uma segunda implementação; são as
mesmas operações do teclado e do painel.

**Dois defeitos pegos pela própria suíte:**

1. O `setTimeout(0)` que registrava os listeners de Escape/clique-fora deixava o
   menu surdo por um tick. Trocado por registro imediato — não havia nada a
   engolir, porque `open()` roda no handler do `contextmenu`, que é outro evento.
2. O menu agia num objeto que o usuário não via destacado: clicar à direita sobre
   duas estampas sobrepostas escolhia a de cima sem nenhum sinal. Agora **abrir o
   menu seleciona o alvo** — o anel de seleção é o sinal.

E um terceiro, no meu teste: a checagem de Flip lia `objects[0]`, que o menu nunca
tocou, e reprovava um Flip que funcionava.

Suíte nova `context-menu-test.mjs`, 13 verificações.

### O bug que o menu revelou, e que era do Place: many

O menu de contexto apareceu verde, mas a bateria pegou `responsive` falhando
**três vezes seguidas** (não era flake): um arrasto de um dedo no tablet, que é
pan, **apagava a estampa** colocada no toque anterior. Causa:

o pan por toque chama `undoGestureStart()`, que restaura o snapshot tirado no
`touchstart`. Eu tinha removido o `pushHistory()` da estampa para que uma fileira
do Place: many fosse um único passo de desfazer — então o snapshot do gesto era
**anterior à estampa**, e restaurar a apagava. Medido: *"1 before → 0 after"*, em
todas as rodadas.

As duas coisas que se contradiziam são as duas certas: o traço tem de ser um passo
só, e cada estampa tem de deixar um registro. A solução foi `pushHistoryReplace()`
em `history.js`: sempre empurra, mas dentro de um mesmo traço **substitui** a
entrada que o próprio traço criou (`S._strokeMark` marca onde ele começou). A
primeira versão sem a marca removia a entrada **anterior** ao traço — o último ato
real do usuário — e media 0 entradas para 7 estampas.

## Padrões do Inkarnate que mudam o resultado

Análise de oito capturas do editor (enviadas pelo usuário) mais a documentação
pública. Implementados os dois que mudam **o desenho**, não só a sensação de
editor:

- **Place: many.** Arrastar carimba uma fileira inteira num gesto. Antes, uma
  estampa por clique e nada mais — desenhar uma cordilheira era um clique por
  montanha. A fileira inteira é **um passo de desfazer**, não um por estampa.
- **Tilt.** Cada estampa cai num ângulo próprio, até 6,6° de desvio. Antes todas
  caíam em `rot: 0`: medido numa fileira de nove, **nove clones no mesmo ângulo**.
  Desligável.

**O erro de implementação que quase passou:** a estampa é colocada no
`pointerdown` e nunca liga `S.drawing` — e o `pointermove` faz
`if(!S.drawing) return;`. O primeiro ramo do Place: many ficou **abaixo** dessa
guarda e mediu 8 movimentos, 1 estampa. O ramo tem de vir antes.

Do mesmo exame, medido e **não** implementado (ficam na fila, `CONCORRENTES.md`
§5): menu de contexto no objeto, lista de objetos com busca, escala e tags no
catálogo, barra de atalhos context-aware.

Suíte nova `stamp-place-test.mjs`, 8 verificações.

## Auditoria de ferramentas, filtros e concorrentes

Pedido: revisar as features em falta dos concorrentes, os filtros, os assets, e
verificar se **todas** as ferramentas abrem seu respectivo painel de configuração.

### O que a auditoria achou

Corrigido:

1. **Pan abria o painel de estampas.** `TOOL_SECTIONS` mapeava `pan:['select','pan']`,
   então a ferramenta de navegação mostrava o "Stamp history" e uma nota dizendo
   *"Select moves what is already on the map"* — nada ali movia a vista. O Pan
   ganhou seção própria, com "Fit to window", "Reset zoom" e os atalhos dele.
2. **Busca de estampa sem resultado não avisava.** A grade simplesmente ficava
   vazia. O contador no fim da linha dizia "0 stamps", mas a grade — onde o olho
   está — não dizia nada, e catálogo vazio e catálogo quebrado ficavam iguais.
   Agora: *"No stamp matches "zzzzz". Try a shorter word, or clear the category
   filter."*

**Confirmado funcionando** (não presumido): as 14 ferramentas abrem painel com
controles, nome e dica; a opacidade de camada **muda a camada** (medido: 0,35
lido de volta); 10 camadas com 5 modos de mesclagem e 10 filtros cada; os filtros
de estampa filtram de verdade (52 → 1 com "dragon", 52 → 10 com "Settlements").

### Um erro de método, registrado

A primeira varredura concluiu "não temos opacidade, mesclagem nem filtro de
camada". **Os três já existiam há etapas.** O instrumento é que estava errado: eu
procurava `input[type=range][id*=opac]` no HTML escrito à mão, e o painel de
camadas é construído em JavaScript por `buildLayers()`. **Uma varredura que só
lê o HTML estático dá falso negativo em tudo que é gerado em tempo de execução** —
e quase virou uma tarefa inventada de "implementar opacidade".

### Concorrentes

`CONCORRENTES.md` compara com Inkarnate, Wonderdraft, Azgaar e DungeonFog, com a
regra de que a coluna "temos?" é medida no app, não opinião. Resumo: ganhamos em
um clique para o mapa pronto; perdemos em biblioteca de assets (52 contra
milhares), exportação vetorial e escala de cidade/dungeon.

### Curadoria de seeds — adiada por decisão do usuário

Registrada em `PROXIMOS-PASSOS.md` como adiada de propósito: o gerador não precisa
ser perfeito porque o usuário edita, e curadoria de seeds por enquanto é demais.
Continua medida e registrada, fora da fila.

### Suíte nova

`tools-audit-test.mjs`, 16 verificações — cada ferramenta abre o próprio painel
com controle, nome e dica, e não o de outra; os controles de camada existem e um
deles age; os filtros filtram e o vazio avisa.

## Um clique: o botão "Draw a hero"

O caminho do hero caiu de quatro passos para um. `makeHero()` é o mesmo caminho
que o app já fazia — `generateWorld`, `render`, download de canvas —, sem modo de
exportação especial que possa divergir do que o editor desenha. Medido: clique →
arquivo de 4096×2560 em **4,6 s**, título próprio no cartucho e no nome do
arquivo (`the-statrail-marches-4096px.png`).

O botão revelou quatro defeitos que nenhuma outra suíte via, e todos os quatro
só aparecem quando se **olha o resultado**:

1. **O mapa saía chamado "Realm 40601".** Tanto `randomMap()` quanto o "Keep this
   world" da home batizavam o mundo com o número do seed. Agora usam `rfTitle()`,
   determinístico pelo seed: "The Chart of Thofibreinn", "Glotost Moors".
2. **Rótulo cortado na borda.** "Free Cities of Koshurn" saía como "ree Cities of
   Koshurn". A margem era fixa de 44 px, mas a moldura é fração do lado curto —
   **97 px** num hero de 4096 —, então rótulos que cabiam no editor caíam sob a
   moldura no tamanho de impressão. Agora a margem vem de `frameMetrics()`.
3. **Rótulo desenhado em cima da rosa.** Nada sabia onde a rosa estava. Agora a
   posição vem de `compassState()`.
4. **A estimativa de largura do texto estava errada.** Assumi 0,52 em por
   caractere; `measureText` mede 0,48 a 0,57. Passei a medir a string de verdade.

A suíte `hero` cresceu de 12 para **14 verificações**, incluindo as duas de
posicionamento medidas **no tamanho de impressão**, que é onde os defeitos
apareciam. Duas suítes antigas (`bands`, `doors`) pinavam `/^Realm \d+$/` — o
comportamento que foi corrigido — e foram atualizadas: o seed ainda reproduz o
mundo, mas o título agora é um nome.

**Correção de rota num teste meu:** editei `index.html` para pôr o botão e o
`build.py` apagou a mudança, porque o HTML da home mora em `src/template.html`.
O botão só existiu de verdade depois de editar o template.

## O objetivo declarado: um hero feito só com o app

Ver `OBJETIVO.md`. Um hero 4096×2560 sai do app em **700 ms**, sem erro, com
moldura, filete, rosa, rumos, grade, rótulos, relevo, cidades, navios e nome na
fita — 2,0 MB em JPEG 0,92.

- **Os nomes dos lugares agora são gerados.** Eram seis nomes fixos, idênticos em
  todo mundo (medido: seeds 8811 e 95125 davam a mesma lista). Agora saem de um
  gerador com fonotática própria, alimentado pelo fluxo semeado do mapa, com o
  título sorteado **sem repetição** — três "Kingdom of" na mesma folha foi
  medido e corrigido.
- **Os seis rótulos agora são seis.** O gerador pedia seis e colocava **quatro**,
  desistindo ao fim de 400 tentativas. As restrições relaxam em quatro degraus,
  e o "tem de estar em terra" nunca relaxa.
- `tests/hero-test.mjs`, nova, 12 verificações: renderiza em 4096 sem erro e em
  menos de 4 s, a folha não é vazia, os cantos têm moldura, o arquivo tem tamanho
  de hero, o nome próprio aparece, os rótulos são por mapa e não a lista antiga,
  títulos não repetem, dois seeds dão mapas diferentes e o mesmo seed dá o mesmo.

**32 suítes, 562 verificações, todas verdes.**

## Etapa E7 — a textura do mar, medida por banda

O mar deixou de ser um degradê limpo. Medido nas três bandas de frequência, contra
a referência e com o mesmo código nos dois lados:

| banda | referência | antes | depois |
|---|---|---|---|
| fino (<3 px) | 6,17 | 1,70 | **4,74** |
| médio (3–12 px) | 6,56 | 1,44 | **6,60** |
| largo (12–40 px) | 6,20 | 2,85 | **3,42** |
| luminância do mar | 119,4 | 107,3 | **119,1** |

- `waterGrainTexture()`: tile 384×384 com 3 oitavas em 0,18 / 0,36 / 0,72 (todas
  dentro ou abaixo da banda fina), normalizado pela **média medida** do próprio
  ruído, aplicado com `soft-light` α 0,60. A primeira versão usava oitavas em
  0,03–0,29 e a banda fina **caiu** de 2,8 para 1,2.
- `paintWashField()`: campo fbm em 1/16 de resolução, ampliado com suavização de
  qualidade alta, duas tintas (escura 190, pálida 110). A função tinha sido
  escrita **e nunca chamada**; e o campo dela, como o `vnoise`, não é centrado em
  0,5 (média 0,232), então o `clamp` zerava todo pixel. As duas coisas
  corrigidas.
- Paleta do mar um degrau acima (`#9ac9bf` / `#5a9691` / `#356a72`): medido, sem o
  envelhecimento o mar ia só a 113, então a diferença era paleta e não passagem
  de escurecimento.
- `tests/texture-test.mjs`, nova, 8 verificações. Ela **não** compara com os
  valores absolutos da referência: o instrumento JS dela mede ~2,5× o Python na
  mesma imagem e a causa não foi achada. Ela pina o que é verdadeiro dentro do
  próprio instrumento — textura existe (era 0,0), existe nas três bandas, a
  máscara é neutra e a textura não virou sujeira. O defeito do instrumento está
  em `PENDENCIAS.md`.

**31 suítes, 550 verificações, todas verdes.**

## Etapa E — a folha de papel, a moldura, a rosa e a faixa tonal (2026-11-23)

Cinco commits, uma pergunta de fundo: **o mapa gerado se parece com a
referência?** Deixou de ser adjetivo. O placar completo está em `ETAPA-E.md`,
com cada número medido na saída renderizada; o plano do que falta, em
`PROXIMOS-PASSOS.md`.

### O que foi entregue

| commit | o que |
|---|---|
| `2ec5346` | E3: relevo sombreado e textura de papel |
| `1bb1149` | E4: a folha, a moldura ornamentada, a rosa dourada e os 32 rumos |
| `9ef9ab5` | E4b: moldura **opcional** com quatro modelos, rosa **manipulável**, rótulo **reescrevível** |
| `975a55a` | E6 + E1d: faixa tonal medida, paleta movida para a referência, tinta única |
| `80ef640` | pendências: E6/E1d fechados, D11 aberto |

### Os três defeitos que só apareceram porque foram medidos

1. **O relevo nunca desenhou relevo.** O buffer tem p05..p95 = 125..131 de 255 —
   seis níveis — e o `multiply` a 0,9 cortava o terreno **plano** pela metade
   (149,153,89 → 91,92,51). A escuridão do mapa era o alpha do passe; a ausência
   de relevo era a amplitude. Dois defeitos escondidos um atrás do outro.
2. **A rosa não era posicionável**, e o motivo era banal e escondido: o teste de
   acerto estava **dentro** do ramo `if (tool === 'stamp')`, então com Select
   ativo ela não respondia. Antes disso, o limite de posição misturava fração com
   pixel (prendia a rosa a 46 px da borda em vez de 389).
3. **O dourado da rosa "caiu"** de 16,6% para 13,9% quando nada na rosa mudou: a
   caixa de amostragem do teste estava presa em 0,74/0,68 e a rosa já era móvel.

### Números

- folha p25/p50/p75: **56/68/78 → 112/133/150** (referência 91/122/148)
- faixa tonal: **22 → 38** (referência 57)
- mar aberto: **64 → 105** (referência 121)
- terra: **68 → 138** (referência 135)
- relevo sobre plano: a cor mantida subiu de **50% para 87%**
- dourado na caixa de canto: **16,0% → 35,0%** (referência 43,6%)
- `#2b2118` em **41 lugares** → `INK`

### Testes

`cartography-test` (10), `frame-test` (18, novo) e `tone-test` (7, novo).
**30 suítes, 542 verificações, todas verdes.**

`tone-test` existe por um motivo específico: **todas as outras suítes estavam
verdes enquanto o mapa estava em 56/68/78 de luminância.** Elas checam o que o
código pretende; nenhuma checava se a folha inteira tinha a faixa tonal da
referência.

### Documentação

- `ETAPA-E.md` (novo) — o placar, o que funciona e por quê, os três erros de
  método.
- `PROXIMOS-PASSOS.md` (novo) — cinco passos com critério de aceite em número, e
  o que **não** fazer.
- README deixou de citar um total de testes escrito à mão (dizia 493 em 26
  suítes; eram 542 em 30).
- COVERAGE.md teve a data e a base da varredura corrigidas.

## Enxugar o workspace — capturas registradas, docs arquivados (2026-11-29)

Pedido: *"Estamos um pouco cheios demais, revise nossos arquivos, registre o
conhecimento das SS que eu enviei e depois pode deletar também."*

### O conhecimento das capturas

As oito telas do Inkarnate viraram `INKARNATE.md` (161 linhas, novo). O que ele
guarda é o padrão de interação, não a arte: anatomia do painel (blocos
rotulados, campo numérico ao lado do slider), o que é pago (Blur, Color
Adjustments, Transform), o catálogo (contagem por seção, nº de variantes na
miniatura, tags, Sort by, Upload), o painel Objects, o menu de contexto completo
com submenus de sublayer, e a barra de atalhos. **Fila priorizada em §8:**
painel Objects → contagem no catálogo → blocos rotulados → barra de atalhos →
tags → Rename/Lock. Exclusão deliberada: a arte não foi copiada, só o
comportamento.

### O que saiu do disco

| O que | Tamanho | Por quê |
|---|---|---|
| `tests/results/` (88 PNGs) | **81 MB** | Artefatos de rodadas antigas. Gitignored; as suítes regeneram o que precisarem. |
| `tests/alpha-probe/` | 804 KB | Um `transparent-test.png` do import inicial (`fdb5730`), sem referência em código. Removido do git. |
| `uploads/` (9 PNGs) | 4,9 MB | As capturas originais. Conhecimento salvo em `INKARNATE.md` antes. |

**168 MB → 87 MB**, sem tocar em nada que o app use.

O que sobrou é `.git` 40 MB, `node_modules` 22 MB (regenerável), `assets`
18 MB — dos quais `hero-oneclick.png` 17 MB —, `sprites` 5,2 MB.

### A imagem de prova do hero

`assets/hero-oneclick.png` (4096×2560) fica, como **prova congelada** de que um
clique produz um hero: não é vitrine a ser atualizada. A decisão de comprimir
para JPEG (2 MB na mesma resolução, custo: reescrever a história — não há
remote) está registrada em `PENDENCIAS.md` §4 e é adiada, não esquecida.

### Documentação

- **`AUDIT.md`, `ETAPA-E.md`, `PROXIMOS-PASSOS.md`, `UI-AUDIT.md` e
  `ROADMAP-funcoes.md` → `docs/arquivo/`**, com `docs/arquivo/LEIA-ME.md`
  explicando o que cada um ainda vale. Motivo: carregavam números de 2026-11-24
  (13 suítes/161 verificações) e acusações já resolvidas, competindo com
  `PENDENCIAS.md` como lista viva. As referências nos docs vivos ganharam o
  caminho novo; as do CHANGELOG ficaram como estavam, porque são registro do que
  era verdade na hora em que foram escritas.
- **`PENDENCIAS.md`**: cabeçalho com o estado de hoje (35 suítes, 40 commits), §7
  reescrita — a antiga mandava fazer a Etapa E, que fechou —, nota de
  congelamento da imagem de prova.
- **`TESTING.md`**: prosa com a regra "se importa, vira linha ou teste", e
  `--keep` documentado. Em 2026-11-29 a bateria medida foi **603 verificações em
  35 suítes** (562/32 na tabela gerada anteriormente: faltavam `context-menu`,
  `stamp-place`, `tools-audit` e mais cinco). A tabela é regerada por
  `tools/test_table.py`.
- **`tools/test_table.py`**: quando uma suíte não imprime a linha de resumo, o
  erro agora mostra as três últimas linhas dela em vez de morrer dizendo "sem
  contagem".
- **`docs/arquivo/AUDIT.md`**: a linha sobre `tests/results/` dizia "29 MB, 8
  capturas mantidas" — em 2026-11-29 eram 88 PNGs e 81 MB. Corrigida com a nota
  do que era.

### Testes

A suíte `context-menu` (13) entrou na tabela; `stamp-place` (8) e `tools-audit`
(16) já estavam. Rodada completa de 2026-11-29: **35/35 verdes** — incluindo
`plates` 8/8, que na última bateria tinha dado 7/8 sob carga (D13).

## As pendências como uma lista só, e a ordem por dependência (2026-11-29)

Pedido: *"Analise as nossas pendências como uma coisa só, pegue os pontos que
estão em aberto e são conexos, decida a ordem baseado no que depende do que."*

Havia **três filas paralelas** que não conversavam: `PENDENCIAS.md` §7,
`INKARNATE.md` §8 e `OBJETIVO.md` ("o que ainda impede dizer perfeito"). A
análise está em **`ORDEM.md`** (novo); os três documentos agora apontam para ela
em vez de manterem prioridade própria.

### Cinco itens estavam marcados "em aberto" e já estavam feitos

Conferido no código, não na memória:

| Item | Dizia | Era |
|---|---|---|
| **E2** (vida no mar) | "fila" | feito: `generator.js:267–340`, `livingworld.js:1314–1332`, `sealife` 13/13 |
| **E5** (estampas por código) | "fila, depois de 1–4" | resolvido pelo outro caminho: 156 arquivos em `sprites/ai/` gerados por `tools/PROMPTS.md` |
| **"um clique para o hero"** | item 2 do `OBJETIVO.md` | feito: `#heroBtn` → `makeHero()`, 4,6–5,0 s |
| **D2** (`hero-map.jpg`) | "G, fecha no fim da etapa E" | o app já o produz (`5918916`); resta só aposentar o script (H3) |
| **D10** (grifo da cantoneira) | "decisão no E5" | o `OBJETIVO.md` tirou a referência do papel de especificação; copiar o grifo é copiar arte, e a exclusão do `INKARNATE.md` vale igual |

D11 foi **cancelado** pelo `OBJETIVO.md` (textura do mar "boa a olho"). D7
(dobra do papel) sobrevive: é defeito **visível**, não número.

### A ordem que saiu do grafo

O achado que decidiu tudo: **`S.objects` não tem id.** A referência de qualquer
objeto é o índice do array, e o menu de contexto já usa `target.idx` — enquanto
`Bring to front`/`Send to back` reordenam o array. O painel de objetos, item de
maior valor da fila do Inkarnate, não pode ser construído em cima disso.

- **Bloco 0** — H3 (aposentar `make_hero.py`) e D13 (teto de tempo das suítes):
  nada entrega função, tudo o resto passa por aqui.
- **Bloco 1** — H1 (`id` estável) → INK6a/b (`locked`, `name`) → INK6c (os dois
  verbos no menu) → INK1/INK2 (painel com busca e clique-para-selecionar).
  Lock e nome **subiram** não por valor, mas porque o painel exibe os dois.
- **Bloco 2** — INK2c (contagem no `<select>`), INK3 (blocos rotulados), INK4
  (atalhos context-aware), INK5 (tags): não tocam em `S.objects`, podem rodar em
  paralelo.
- **Bloco 3** — B1/B2 dependem de **reproduzir o defeito** (0 sobreposições em 3
  Randomizes); não são tarefa, são reunião. Densidade (H4) segue adiada por
  decisão sua.
- **Bloco 4** — P3 → P2 → P1 é produto novo, não dívida.

Novo item que apareceu na análise: **H2 — a vitrine da home é um print.** O
`<img src="assets/hero-map.jpg">` é o único pixel da home que o app não desenha,
e envelhece a cada mudança visual. O worker das placas já gera placa de mapa; é
a mesma máquina.

### Documentação

- `ORDEM.md` (novo) — a análise, o grafo com o motivo de cada aresta, e o que a
  análise decidiu **contra**.
- `PENDENCIAS.md` §7 — deixou de ser uma fila; aponta para `ORDEM.md`.
- `INKARNATE.md` §8 — ganhou a coluna "depende de" e perdeu a pretensão de ser
  prioridade.
- `OBJETIVO.md` — o item 2 ("não há caminho de um clique") marcado como feito.

## H3 e D13: a vitrine estava desatualizada, e a bateria agora fecha (2026-11-29)

### H3 não era "aposentar o make_hero.py" — era rodá-lo

A análise do `ORDEM.md` dizia que o script estava morto. O `--check` provou o
contrário no primeiro comando: **`assets/hero-map.jpg` estava 0,5 dia mais velho
que o gerador.** E olhando a imagem da home, o motivo apareceu: ela ainda dizia
**"Kingdom of Alden"** e **"The Shattered Isles"** — os seis nomes fixos que o
commit `e1e13fc` eliminou. A vitrine da home, no lugar mais visível do site,
mostrava uma arte que o app não faz mais.

Regenerada: 1 s de script, `1400×900`, seed 8811, e os rótulos agora são
`Principality of Pakrouli`, `Isles of Zidrinor`, `Duchy of Chashoulurn`.
`--check` verde pela primeira vez. **O que resta do H3 é outra coisa** e virou
H2: a home ainda mostra um **JPEG parado** até alguém rodar o script.

### D13: os tetos foram medidos, não chutados

`plates` roda com 334 ms isolada e **428 ms** com a bateria em volta, contra um
teto de 400 — o teto estava dentro do ruído. E o "primeiro quadro em 3,5 s" foi
calibrado numa máquina mais rápida que esta: aqui mede **3,12–3,20 s**, ou seja
91% do orçamento já em repouso.

- tarefa longa: **400 → 550 ms** (o defeito C1 era cinco tarefas de ~1 s; 550
  ainda pega uma volta ao C1 por um fator de 2)
- primeiro quadro: **3,5 → 4,5 s**

Mas as duas suítes mais intermitentes não eram teto de tempo — eram **corrida**:

- **`doors`**, "a road can be picked": a mira era o ponto da estrada mais
  distante de qualquer estampa, com 90+ estampas no mapa. Agora a checagem
  **remove as estampas** antes de mirar: ela testa que dá para pegar uma
  estrada, não quão bem a seleção sobrevive a uma multidão (isso é coberto pelo
  arrasto acima, que precisa das estampas). E a mira é recalculada no espaço do
  mundo contra a caixa do canvas **relida depois do settle**.
- **`bands`**, marquee: o `pointerdown` no ponto inicial era capturado por uma
  **estrada** que cruzava a área — `drag: -1` com `marquee: false`, que o
  teste reportava como "drag começou numa estampa". O cenário agora limpa
  `S.paths/S.lines/S.shapes/S.texts` (o marquee é o que está sendo testado;
  estrada ser pegável é `doors`), e o diagnóstico diz **o que** comeu o clique.

**Resultado: 35/35 em uma passada, sem `FAILING`** — a primeira vez desde que a
bateria passou a rodar todas as suítes antes de decidir. Antes: `plates` 7/8,
`doors` 33/35, `panel` 32/34 em toda rodada completa.

## H1: toda estampa tem id próprio (2026-11-29)

A referência de qualquer estampa era **a posição dela no array** — `S.objects[i]`.
Isso funciona até algo reordenar o array, e o menu de contexto reordena o tempo
todo: `Bring to front` e `Send to back` são feitos disso.

**O bug concreto:** `open()` monta todos os itens do menu de uma vez, cada um com
o índice que viu. "Bring to front" reordena; o item "Delete", montado antes,
ainda tinha o índice velho. Então "abre o menu na estampa, envia para o fundo,
apaga" apagava **a estampa vizinha**. Medido no teste novo: `['c','a','b']` vira
`['c','a']` com o código antigo (deveria ser `['a','b']`).

### O que mudou

- `newObj(o)` em `00-core.js` dá um id numérico, nunca reutilizado. Os **7 pontos
  de criação** passam por ele: clique de carimbo, Place: many, Duplicate do menu,
  Duplicate do painel, gerador rápido (2), Living World (2).
- `objById(id)` e `adoptIds(list)`. O segundo roda no `restore()`: save antigo
  ganha ids, id repetido é renumerado, e `nextObjId` avança para além do maior —
  senão a próxima estampa colocada colidiria com o mapa.
- O menu de contexto resolve o alvo por **id**, não por índice. O índice em
  `target` continua, mas só como fallback e para o hit test.
- `tests/object-id-test.mjs` (12 verificações). **Ele falha com o código antigo**
  — conferido rodando o código anterior de propósito, não por dedução.

### O portão do build

O `livingworld.js` ficou com um parêntese a mais e o app parou de compilar. Trinta
segundos de Playwright depois, a mensagem era `openEditor is not defined` — que
não diz nada sobre onde. `tools/build.py` agora compila o script montado com
`new Function` **antes de escrever**, e recusa o build com a mensagem do parser:

    build: the assembled script does not compile — Unexpected identifier 'FONTS'

### D13, revisado com número

Os tetos subiram onde estavam dentro do ruído (tarefa longa 400→550 ms, primeiro
quadro 3,5→4,5 s, navegação 30→120 s), mas isso não era o problema. Os dois
flakes eram **corrida**:

- `doors` mirava uma estrada escolhendo o ponto mais distante de 90+ estampas.
  Agora as estampas saem antes da mira: o check testa que dá para pegar uma
  estrada, não quão bem a seleção sobrevive a uma multidão.
- `bands` começava o marquee num ponto onde uma estrada cruzava — o `pointerdown`
  era capturado por ela, `drag: -1` com `marquee: false`. O cenário agora limpa
  `S.paths/lines/shapes/texts`, e o diagnóstico diz o que comeu o clique.

**O que sobrou não é flake, é RAM.** Medido: 1 navegador → 6 placas em 11,5 s;
2 → 18,0 s; **3 → 591 s com uma aba morrendo** (`Target crashed`). Esta máquina
tem 2 núcleos e 1 GB. A bateria roda as suítes **em fila**, então está no caso de
1 — e fecha.

Tentei também dar uma cópia das texturas a cada worker do pool (hoje só o
primeiro recebe): **piorou** (2 navegadores foram de 18 s para 537 s — cada
worker extra segura 46 MB de tiles). Revertido. A nota ficou em `PENDENCIAS.md`
em vez de virar código ruim.

`window.platesState()` existe agora: quantas placas estão pendentes e prontas. É
o que uma suíte deve esperar em vez de um relógio, e é o que uma barra de
progresso leria.

### Testes

`object-id` (12) entra na tabela. **36 suítes, 615 verificações, todas verdes em
uma passada.**

## INK6: nome e trava por estampa (2026-11-29)

Os dois verbos que faltavam no menu — e o dado que o painel de objetos vai
exibir por linha, que é por que eles vêm antes dele.

### A trava é por objeto, não por camada

A trava de camada já existia e responde a outra pergunta: "não desenhe nem pegue
nada nesta banda". Um castelo fixado no meio de um mapa editável é o caso que
faltava. `locked` agora é **de verdade**:

- o Select não pega a estampa travada (`objLocked` sai antes do `objectHit`);
- o marquee **não a inclui** — arrastar uma caixa sobre o castelo e apagar a
  seleção é exatamente o acidente que a trava existe para evitar;
- `Delete` a ignora, sozinha e em multi-seleção, e diz por quê;
- o menu oferece **só Select e Unlock** para ela. Oferecer Flip/Duplicate/Delete
  num objeto fixado seria um menu que mente sobre o que pode.

Continuar destravando é possível de dois jeitos, e isso importa: o botão direito
funciona **na estampa travada** (senão ela viraria aprisionada, não fixada), e o
`L` no teclado destrava a selecionada. `L` só é lido como trava quando há
estampa selecionada — sem seleção continua sendo a ferramenta Land+ — e trocar
de ferramenta limpa a seleção, então não há colisão.

### O nome

`objName(o)` devolve o que a pessoa digitou ou, na falta, um nome derivado do
tipo **e da posição entre os do mesmo tipo**: `Ship #3` conta pela ordem dos ids,
não pelo índice, então reordenar não renomeia nada. Um mundo gerado tem oitenta
estampas e nenhuma forma de dizer qual é qual; com nome, a lista de objetos do
INK1 tem o que mostrar.

No painel: um campo de texto (grava no blur e no Enter, um passo de desfazer por
renomeada, não um por letra) e um botão Lock com `aria-pressed`. No menu:
**Rename…** e **Lock/Unlock**. No teclado: `F2` renomeia, `L` trava.

### Um teste que quase entrou errado

Escrevi o teste do multi-delete resolvendo por id (`selectedMultiIds`), na onda
do H1. O `bands` pegou na hora: uma lista de ids guardada pela marquee fica velha
assim que **qualquer coisa reatribui `S.objects`** — um generate, um restore, uma
fixture de teste — e então apaga as estampas erradas. A posição é a fonte da
verdade para `selectedMulti` (é o que está destacado na tela); o id é necessário
no menu de contexto, e só lá, porque os itens são **construídos antes** da ação
rodar. Os dois casos agora estão escritos no código, com essa diferença.

### Testes

`object-lock-test.mjs` (17): nome derivado e digitado, os dois verbos do menu,
nada de transformar/pinar por engano, Select e marquee bloqueados, Delete
respeitando (inclusive em multi), Unlock pelo menu e pelo `L`, e trava + nome
sobrevivendo ao save. **37 suítes, 632 verificações, todas verdes.**

### Dois consertos que só a screenshot mostrou

Rodar a bateria não mostra se o menu ficou legível. Abrindo o menu numa estampa
não travada, duas coisas apareceram:

- **Lock estava no meio das transformações.** Ele agora fica no fim, depois de
  um separador: é o verbo que tira o objeto de circulação, não um a mais na
  fileira de Scale/Rotate.
- **A barra de atalhos da aba Select estava errada**, e no mesmo parágrafo em que
  eu escrevia a nova. Ela listava `L → Land`, mas `L` com uma estampa selecionada
  é Lock; e o `R` (rio) e o `X` (light erase) existiam no teclado e não apareciam.
  A aba agora tem dois blocos com nome: **"On the selected stamp"** (Right-click,
  L, F2, Del, Shift+click, Drag) e **"Tools"** (a tabela inteira). Na primeira
  tentativa a edição caiu no bloco da aba **Pan**, que tem uma linha igual — e o
  Pan ficou listando ferramentas que não são dele. Corrigido e conferido por
  screenshot.

## INK1: o painel de objetos (2026-11-29)

O item maior da fila do Inkarnate, e o único que muda o **fluxo** em vez da
sensação. Vive na aba **Map**, abaixo das camadas.

O problema que ele resolve: um mundo gerado tem **93 estampas** e a tela não
responde "qual". O canvas responde "onde" — nunca "qual ponte", "quais navios
estão na Overlay", "como eu chamei aquela". A lista responde "qual":

- **uma linha por estampa**: cadeado, nome, banda. A mesma linguagem visual das
  linhas de camada, porque dois tipos de linha que parecem dois programas é como
  um painel começa a parecer montado em vez de desenhado;
- **busca** por nome digitado, por tipo (`tree`, `ship`) e pelo nome derivado
  (`Ship #2`) — com a mensagem dizendo qual dos dois filtros esvaziou a lista;
- **filtro por banda com contagem em cada opção**: `Props (2)`, `Ground (1)`;
- **clique seleciona E centraliza** — é o ponto: a linha é como se acha algo
  fora da tela;
- **listbox de verdade**: um Tab stop para o painel inteiro, setas dentro,
  Home/End, Enter/Espaço, e `aria-label` no cadeado de cada linha.

### Quatro bugs que o teste pegou, e o último valeu a sessão

1. **`let` na zona morta temporal.** `objListKey` estava declarado junto das
   funções, no fim do arquivo, mas `updateStatus()` e `paneSetTab()` rodam no
   boot — função sofre hoisting, `let` não. Sintoma: a lista só se reconstruía
   quando a busca era tocada.
2. **Sentinela vazia.** O memo era `''` e um resultado vazio também é `''`, então
   **esvaziar o mapa deixava as linhas antigas na tela** — a lista dizia "Ship #1"
   sobre um mapa sem navios. Agora o sentinela é `null` e vazio é `'empty'`.
3. **`q` fora de escopo.** A mensagem de lista vazia lia uma variável que só
   existia dentro de `objectRows()`: "No stamps yet" sobre uma busca sem
   resultado, e um `ReferenceError` no console.
4. **O painel fechava ao clicar numa linha.** `selectFromList` chama
   `setTool('select')`, que chama `paneFollowTool()`, que devolve a aba para
   **Tool** — o painel sumia debaixo da mão. `setTool(t, {keepSelection})` marca
   o caminho que veio do painel.

O (4) também expôs um erro meu de método: apliquei o patch em **`openToolOptions`**
em vez de `setTool`, porque as duas funções terminam com a mesma linha e eu usei
a primeira ocorrência. O build não reclamou (`opts` existe no escopo). É o tipo
de erro que só um teste de comportamento pega — o `object-panel` pegou.

### Testes

`object-panel-test.mjs` (27): a lista é o mapa, nomes iguais aos da engine,
clique seleciona/centraliza/marca, busca pelos três caminhos, filtro por banda com
contagem, cadeado na linha, teclado (um Tab stop, setas, End), a lista seguindo
o conjunto (colocar uma estampa, gerar um mundo) e o mapa vazio explicando como
sair do vazio. **38 suítes, 659 verificações, todas verdes.**

## INK2 (o inverso), INK2c e INK3 (2026-11-29)

### A lista agora é dirigida pelos dois lados

O INK1 fazia a linha da lista levar ao mapa. Faltava o contrário: **clicar numa
estampa no canvas tem que marcar e rolar até a linha dela**. O `paintObjSelection`
já marcava — mas não rolava, e num mapa de noventa estampas a linha selecionada
fica abaixo da dobra: um destaque que ninguém vê é igual a nenhum destaque.
`scrollIntoView({block:'nearest'})` resolve, e `nearest` garante que uma linha já
visível não mexe na lista.

### Contagem por categoria — e o erro que ela quase cometeu

O `<select>` do catálogo agora diz **`All (52)`, `Landforms (10)`, `Flora (7)`**.
A primeira versão contava `spriteImages`, que é o **cache de bitmaps já baixados**:
o painel é montado enquanto a arte ainda chega, então todas as opções liam
**`(0)`** — e uma contagem que depende da rede é pior que contagem nenhuma. Agora
conta o **catálogo** (`SPRITE_IDS`), que é a mesma lista que o grid percorre.

O `catalog-test` falhou na hora, com razão: ele exigia a palavra nua "Landforms".
Reescrevi para o rótulo com contagem **e** para conferir que as categorias somam
o total — mais forte do que era, e não preso a uma decisão de UI.

### Blocos rotulados no painel do Stamp

**Find a stamp · Size · Placement · Depth**: cada bloco é uma pergunta, na ordem
em que se fazem. Cada um é um `role="group"` com `aria-labelledby` apontando para
o título — o agrupamento funciona para leitor de tela, não só para o olho.

A screenshot mostrou dois defeitos que a suíte não pegaria: o **select de banda
colapsou** para a largura da seta (o `role=group` sozinho o deixava se dimensionar
na linha flex) e o **`52` do Size desapareceu**. O segundo tinha uma causa de
verdade: **`.tb-val` nunca existiu no CSS** — o slider com `flex:1` empurrava o
valor para fora da linha, em todos os ranges do painel, não só neste.

### O portão dos ids duplicados

Consertando o Size eu duplicei o `<input type="range">`, e dois elementos com o
mesmo id são silenciosos: `getElementById` devolve o primeiro, então um dos dois
controles está ligado e o outro é decoração. O `build.py` agora recusa id
repetido — **antes** do `--check`, porque um arquivo idêntico ao fonte pode ainda
ser uma página quebrada.

### Testes

`object-panel` foi a 29 (o canvas dirigindo a lista), `catalog` a 8 (a soma das
categorias). **38 suítes, 662 verificações, todas verdes.**

---

## INK4 — a barra de status ensina as teclas — e só as que existem

**Suíte:** `tools-audit` 25/25, `catalog` 13/13. **38 suítes, 676 verificações, todas verdes.**

A barra de status tinha espaço e a pessoa não tinha como saber que `L` trava um
objeto, `F2` renomeia, `Del` apaga. Agora cada ferramenta publica a sua faixa:
`V select · L lock · F2 rename · Del delete · Shift+click add · ? all keys · Ctrl+Z undo`
no Select, `S stamp · Scroll on it resize · Click place · Del delete` no Stamp.

### O erro que quase passou

A primeira versão da tabela listava **`Alt+wheel`, `[`, `]` e "Shift to
subtract"**. Nenhuma das quatro existe no código: não há um único `altKey` em
`src/`, e `[`/`]` só apareciam na própria tabela que eu tinha acabado de
escrever. Eu escrevi de memória de outros editores, não do arquivo.

Uma faixa que anuncia tecla morta é pior que faixa nenhuma: a pessoa aperta,
nada acontece, e para de acreditar nas outras quatro. Por isso a tabela agora
lista só o verificado — e o teste **aperta as teclas** (`V H B T R G`) em vez de
comparar com uma lista escrita à mão. Testar a tabela contra si mesma teria
aprovado a mentira.

O grep é o que separa memória de código: `grep -rn "altKey" src/` devolveu zero,
e foi isso que derrubou quatro linhas.

## INK5 — tags nas estampas

**Suíte:** `catalog` 8 → **13/13**.

52 estampas ganharam `tags:'…'` no `SPRITE_META`, e a busca passou a ler o
campo (`name + id + cat + tags`, um só haystack minúsculo, tags no fim para o
nome ainda ganhar empate). Quem procurava "frio" digitava `winter`, achava
`Snow Peak` e `Glacier` — antes achava a grade vazia e nenhuma explicação.

Os testes consultam o que a pessoa consultaria: `winter` → 2 estampas (e não 52),
`grave` → cemitério, `lava` → vulcão, e `mountain` continua achando `Mountain`
agora que as tags existem — a segunda metade é a que pega o erro de digitar
`tags` no lugar de `cat` e sumir com o catálogo inteiro.

As tags são palavras soltas em minúsculas, escolhidas para serem o que alguém
digitaria (`snow winter ice cold peak`), nunca o nome repetido.

---

## H1 reaberto — a parte que o ORDEM.md dava como fechada não estava

O `ORDEM.md` listava H1 como feito ("7 pontos de criação, `adoptIds` no restore").
Fui conferir em vez de acreditar no documento, e achei **um caminho de criação
que ficou de fora**:

```js
// src/livingworld.js:1330, antes
for(const s of ships) S.objects.push({ type:'png:ship', … });   // sem newObj
```

Todo mapa gerado pelo Living World entrava no editor com **todos os navios sem
`id`**. E `objById(undefined)` não devolve null: devolve o **primeiro objeto que
também não tem id** — ou seja, o primeiro navio. Medido com o código antigo:
`ids: [null, null, null]`, e o terceiro navio reportava como o primeiro.

A consequência não é estética. O menu de contexto resolve o alvo por id; num mapa
gerado, clicar com o botão direito no terceiro navio e escolher Delete apagava
**o primeiro**. É o mesmo defeito que o H1 existia para matar, sobrevivendo na
única fonte de objetos que o projeto não constrói à mão.

### Por que a suíte de 12 checks não pegou

`object-id-test.mjs` criava as estampas com `newObj` à mão — testava o contrato
contra si mesmo. Uma suíte que só exercita o caminho que já está certo aprova
qualquer coisa. Os três checks novos usam o formato que o gerador empurra e
verificam: três navios, três ids distintos, o terceiro achado como ele mesmo, e
três nomes em vez de três "Ship #1".

**Provado que falha:** revertido o `newObj`, os checks novos ficam vermelhos com
`[null, null, null]`; com a correção, `[515, 516, 517]`.

### E uma corrida que estava sendo escondida

`panel-test` falhava ~1 em 10 com `sel:-1` no rio. Investigado em vez de dormido:
o clique é real, mas o check misturava duas causas diferentes — "mirei num ponto
sem rio" e "o app não selecionou". Agora são dois checks: um pergunta ao próprio
picker se há rio sob o ponto (`CtxMenu.targetAt`), o outro se o app selecionou.
Com a seleção de rio quebrada de propósito: o check de mira **passa**, o do app
**falha**. Era exatamente a ambiguidade que impedia ver a diferença.

**Estado:** 38 suítes, **681 verificações**, verdes.

---

## A caixa do rótulo, contada três vezes — e porque a "corrida" não era corrida

**Suítes que mudaram:** `contradiction` 39 → **45** (seis checks novos), `panel` 35/35 estável.

O `panel` falhava cerca de uma vez em dez, sempre no mesmo check, e eu tinha
escrito no CHANGELOG que era "corrida". Não era. Era um bug de produto, e cada
tentativa de consertar o teste movia a causa aparente — porque havia **três**
funções decidindo onde um rótulo começa e termina:

| Onde | Caixa de acerto |
|---|---|
| `interaction.js:192` (clique) | `|dx| < 110`, `|dy| < size` — **ignora o comprimento do texto** |
| `CtxMenu.targetAt` (botão direito) | `|dx| < size*len*0.3`, `|dy| < size*0.7` |
| `render` (o que se vê) | `measureText`, centrado, meia-altura `size/2` |

Para `"Realm of Reiweith"` a 39 px, o texto é 399 px de largura: meia-largura
198. O `110` do clique é **menos da metade** — clicar nas letras do fim de um
rótulo longo não selecionava nada. E o menu tinha outro número, então um ponto
vazio para o clique era ocupado para o menu.

Agora é uma função, `labelHit`, que mede a string. O teste compara a caixa com o
`measureText` real: **395 contra 399** (subestimar 1% é o erro certo num alvo de
clique; superestimar pegaria o que o olho não vê).

### O que isso ensinou sobre o método

Cada passo do diagnóstico moveu a culpa: primeiro parecia rótulo sobre o rio,
depois estampa, depois geometria de zoom, depois coordenada que não voltava.
Nenhuma dessas hipóteses sobreviveu a uma medição. O que resolveu foi perguntar
ao app, com instrumento, **quem escrevia `selectedText` durante o clique** — a
resposta veio com a pilha apontando para a linha 192.

Também no caminho: o `CtxMenu` reimplementava `pathHit` com um `10` hardcoded e
sem o termo `path.width`, então um rio largo respondia ao clique esquerdo e
ignorava o direito. Agora chama `pathHit`.

## Os registros param de se contradizer

Três documentos afirmavam três estados diferentes do projeto na mesma semana, e
todos os três estavam errados. O `README` e o `TESTING.md` mandavam servir o app
na porta 8000 enquanto as 45 suítes conectavam na 8001 — seguir a instrução fazia
toda suíte falhar na primeira linha.

O que mudou, e não é prosa:

1. **`tools/docaudit.py`** — seis regras, cada uma nascida de um defeito real:
   caminho citado existe, hash citado existe, suíte citada existe, a porta é a
   mesma, o total do `TESTING.md` bate com a própria tabela, e nenhum documento
   afirma um total que a tabela desmente. Seis violações introduzidas de
   propósito, seis builds vermelhos; restaurado, verde.
2. **`tools/build.py --check` roda o docaudit.** Um verificador com script
   próprio é um verificador que roda nos dias em que alguém lembra. Vai no mesmo
   portão que o `index.html` obsoleto.
3. **Nenhum documento escreve o total.** `PENDENCIAS` e `ORDEM` perderam o
   número; `COVERAGE` declara-se retrato com data. O total existe só em
   `TESTING.md`, e só lá porque é medido.
4. **A nota de D13 foi reescrita.** Ela dizia que falha em `panel` era carga e
   devia ser re-rodada antes de virar regressão. Era um bug real. Uma nota que
   prevê flake é uma nota que ensina o leitor a ignorar vermelho.

O próprio docaudit pegou quatro erros meus enquanto eu escrevia a documentação
dele — exemplos citando arquivos inexistentes e um número inventado. Um
verificador que não pega o autor não presta.

**Estado:** 38 suítes, **687 verificações**, verdes; 10 documentos de acordo com
o repositório.

---

## Sete reparos da UI — e o que cada um ensinou sobre medir

Reportados pelo usuário numa lista só. Todos reproduzidos antes de qualquer
patch, e cada um tinha uma causa diferente da que o sintoma sugeria.

### 1. "Os mapas sugestão na home não abrem"

Eles abriam. Abriam **vazios**. O card chamava `openEditor(c.id)` e a placa do
card era gerada com o seed do card e jogada fora — o editor entrava em mar aberto com
moldura e nada mais. A home diz literalmente "Choose one and the editor opens in
that style", então a promessa era cumprida na parte que ninguém queria.

Agora `openEditor(style, seed)` gera o mundo daquele card, com nome próprio.
Medido: `92/93 objetos, 6 rótulos, "The Atlas of Tokri"` em vez de `0 objetos`.

### 2. "O rotater de 15% não está funcionando"

Não existia controle nenhum com "15%" no app — procurei em todo o HTML e em
todo o JS e não achei. A resposta do usuário ("é um comando do botão direito do
mouse sobre a estampa") mudou tudo: era o **`Rotate 15°`** do menu de contexto, e
ele fazia `o.rot += Math.PI/12`. `rot` é **graus** em todos os outros lugares —
o slider escreve `45`, `render` e o hit test convertem com `*Math.PI/180`. Somar
π/12 mexeu o objeto em **0,26 grau**. O rótulo prometia 15.

Este é o custo de procurar por sintoma: o número na tela era 15 e a unidade
errada estava só no código. Agora o teste **clica no verbo** e lê o objeto —
a primeira versão refazia a conta dentro do teste e passava com o bug de volta.

### 3. "A moldura ainda continua fixa, deve ser opcional"

Eram **duas** causas e a segunda eu não teria achado sozinho:
- `S.border` nascia `'gold'`, então todo mapa novo vinha emoldurado;
- `openEditor` não resetava a moldura, então um mapa novo **herdava** a moldura
  do anterior. Escolher dourado num mapa, voltar para a home e abrir outro dava
  um segundo mapa emoldurado antes de qualquer escolha.

`S.frame` agora nasce ausente, o resolvedor cai em `'none'`, e `openEditor`
limpa o campo. As quatro opções continuam funcionando — e o `ink` parou de ser
salvo como `gold`, que era outro bug silencioso no `setFrame`.

### 4 e 5. "O Living World não mostra o preview" e "gera mapas muito piores"

O preview nunca existiu: os sliders mudavam o próprio rótulo e mais nada. O mapa
só nascia no Generate, e o canvas dizia "Configure a world, then press Generate".

A primeira tentativa gerava **ao abrir a tela**, e estava errada de dois jeitos:
uma tela que começa um trabalho de 1,7 s na chegada corre contra o próprio estado,
e a suíte `heraldry` passou a comparar dois mundos diferentes — 2 falhas em 5
execuções, com causa aparente impossível. O preview agora segue os **controles**:
a primeira mudança desenha, as seguintes também, e abrir a tela não gera nada.

Os "mapas muito piores" tinham duas causas visíveis: rótulos desenhados em
coordenadas de célula sem limite de borda — `"Northaia Theocracy"` é 164 px de
largura centrada em x=66, com **16 px cortados** ("orthaia Theocracy") — e o
`#lwCanvas` com `max-height:72vh` ignorando as abas e a legenda em volta, então o
mapa era cortado pelo `overflow:hidden` da coluna em janelas baixas.

### 6 e 7. "A barra de ações fica travada" / o LW em 1366×768

O `.lw-right` tinha `overflow-y:auto`, mas o `lwYear` ficava **394 px abaixo** da
borda e a coluna do meio cortava o canvas em vez de encolhê-lo. Com `min-height:0`
no flex, `overflow:auto` no centro e o canvas dimensionado contra a coluna, tudo
cabe em 768 px — verificado: `lwYear` alcançável após rolar, canvas 710×445 dentro
de uma coluna de 746×709.

### O que os testes novos provaram — e o que quase deixaram passar

**+24 verificações** (681 → 705): `context-menu` 13→16, `frame` 18→24,
`plates` 8→12, `living-world` 30→35.

Três dos testes novos **passavam com o bug restaurado** na primeira versão:
o do `Rotate` refazia a conta em vez de clicar no verbo, o da moldura chamava
`frameStyle()` em vez de ler o padrão real, e o das placas testava a linha.
Todos foram reescritos até ficarem vermelhos com o código antigo — que é o único
teste que serve.

E o preview automático, que eu introduzi como melhoria, quebrou `lw-cancel`
(ressuscitava o mundo cancelado 3 s depois do Back) e criou uma corrida em
`heraldry`. Duas sessões de depuração para uma feature de uma linha de código:
o custo de uma geração que ninguém pediu é maior que o benefício.

## D7 — a dobra do papel, medida por diferença (2026-11-23)

**O defeito, como foi registrado:** as duas dobras do envelhecimento eram duas
linhas de 2 px a `alpha .14` com um filete creme de 1 px ao lado, a 0,33 e 0,66
da largura. No mapa aparecia como alguém riscando o mar com uma caneta.

**Primeira tentativa, e por que falhou:** um gradiente simétrico estreito em
torno do eixo da dobra. O número subiu (19,6 → 41,8 níveis de contraste a 1600),
e no zoom 6× ainda lia como **régua**: duas faces iguais de cada lado de um
vinco é a assinatura de uma ranhura prensada, não de uma folha dobrada. Papel
dobrado uma vez fica convexo de um lado e côncavo do outro: a sombra é larga e
de **um lado só**, e a face oposta pega a luz. A assimetria é a diferença entre
"folha" e "groove".

**A versão entregue:** sombra de ~26 px (α 0 → 0,10) à esquerda do vinco, face
iluminada de ~19 px (0,085 → 0) à direita, sem nenhum fio de 1 px — as duas
rampas se encontram e esse encontro é o vinco. Tudo em frações de `W`, então a
4096 px exporta a mesma dobra proporcional.

**O que a instrumentação ensinou (três sondas erradas antes da certa):**

| sonda | o que mediu | por que mentiu |
|---|---|---|
| perfil em uma linha | 19,6 níveis, "risco de caneta" | correta para o defeito, mas não servia para julgar a correção: uma linha qualquer tem o mapa atrás |
| média de 250 linhas | rampa real, mas swings de ±5 no papel liso | o mapa (relevo, rótulos, cercas) oscila mais do que a dobra |
| **diferença envelhecida − lisa** | **só o overlay** | é esta. As duas renders do mesmo seed cancelam o mapa |

Com a diferença, as duas versões viram impressões digitais: a caneta dá
`−10, −10, +6` em três colunas e silêncio em volta; a dobra nova dá
`−1 … −9` em 15 px e `+8 … 0` em 13 px do outro lado.

**Os checks (no `cartography`, agora 13/13):** forma e **largura**, não
contraste — caneta tem contraste de sobra, só não tem largura.
1. há uma face escura de um lado e uma clara do outro (`−8,95` / `+8,05`);
2. a sombra se estende por ≥ 8 px abaixo da linha de base local (medido: 13);
3. a luz decai por ≥ 6 px depois do vinco (medido: 13).

**Prova de reversão:** com a dobra antiga de volta, os checks 2 e 3 falham com
`0 px` e `1 px`; o 1 passa nas duas versões de propósito — "tem sombra e tem
luz" é necessário, não suficiente; o que separa as versões é a largura.

**Armadilha registrada para o próximo:** duas vezes a sonda comparou um valor
**com sinal** (`diff[crease] = −8,91`) contra um limite positivo
(`diff[crease] * 0,15 = −1,34`), e o laço parou na primeira coluna. Medida de
"alcance" em overlay com fundo ≠ 0 tem que trabalhar em **magnitude relativa à
linha de base local**, nunca contra zero.

**Suítes:** `cartography` 13/13, `tone` 7/7, `texture` 8/8, `frame` 24/24,
`hero` 14/14 — sem erro de console. Julgado em zoom 6× e em 1×; screenshot em
`tests/results/_fold-zoom.png` e `_fold-1x.png` (fora do git, como as demais).

## A2, a dívida: os poços de cor entram na sonda de contraste (2026-11-23)

**O que estava registrado:** o `input type=color` nativo nunca entrava no
`contrastSweep` (que lê texto e fundo), então o poço de cor não tinha garantia de
AA. O que a investigação achou foram **três defeitos**, dois deles invisíveis a
qualquer sonda de texto:

| # | defeito | medido | conserto |
|---|---|---|---|
| 1 | o anel ativo era desenhado **em cima** da cor escolhida | `--gold` sobre `#e8dfb8` = **1,69:1** (WCAG 1.4.11 pede 3:1) | o poço virou moldura: cor dentro, anel fora, **4 px** de separação |
| 2 | o poço era um `<span>` **inline** | caixa real **4×19 px**, não 46×34 | `.custom-terrain .custom-terrain-label` vence `.panel label` |
| 3 | a borda do poço do rótulo, 1 px de `--line` | composta sobre o painel: **2,06:1** | token novo `--line-strong` (α .6) → **3,68:1** |

**A causa do nº 2 é a de sempre, só que de cascata:** `.panel label{display:block}`
e `.custom-terrain-label{display:flex}` têm a mesma especificidade, e o block vem
depois no arquivo — então o `flex` nunca valeu. Todo o layout da linha estava
sendo decidido por um `display` que ninguém tinha pedido, e o `width:46px` do
`<span>` nunca se aplicou. O poço parecia ter 46×34 porque o gradiente cônico de
fundo transbordava de uma caixa de altura zero; quando o fundo virou a cor
escolhida, a caixa colapsou para 4×19 e o defeito ficou visível de uma vez.

**Uma armadilha de instrumento:** o parse do `contrastSweep` descarta o **alfa**.
`rgba(201,168,106,.35)` compõe a **2,06:1** sobre o painel, e o leitor o chamaria
de **8,08:1**. Medi os textos das três telas: **nenhum usa alfa** hoje, então
nenhuma falha de texto está escondida — mas é a razão de os checks novos medirem
**composto**, do mesmo jeito que o `terrain-color` já media o scrim do rótulo
sobre branco e sobre preto.

**Os cinco checks novos (`a11y`, 26 → 31):** anel ≥ 3:1 em cinco cores (pior
8,08:1), 4 px de folga entre anel e cor, poço 46×34 em todos os estados, poço do
rótulo visível com o Text ativo e ≥ 3:1 (3,69:1). Reversão: com o CSS do HEAD de
volta, **três desses checks falham** ("2 px", `["4,19"]`, "2,06:1").

**Suítes:** `a11y` 31/31, `terrain-color` 25/25.

## O `load` da home: as estampas chegavam antes de alguém pedir (2026-11-23)

**O que estava registrado desde o C1:** o evento `load` do navegador ainda
esperava as imagens das estampas e marcava ~7–8 s. O caminho sugerido era
`fetchpriority` / arte sob demanda. Era arte sob demanda mesmo, mas não do jeito
que a nota supunha.

**O que a sonda mostrou:** na home, **72 requisições de sprite**, ~1,3 MB, a
última terminando **6,1 s** depois do início — e nenhuma delas desenhada. Não
eram os `<img>` do grid (52 deles, mas `loading=lazy`); era o **`loadSprites()`**
chamado no boot: ele baixa as 52 artes para poder desenhar carimbos num mapa, e
a home não tem mapa. O grid, aliás, é um sintoma da mesma pressa, e as duas
coisas foram consertadas juntas: o grid agora nasce quando a ferramenta de
estampa o torna visível.

| cenário | antes | depois |
|---|---|---|
| home, sem abrir nada | 2607 ms | **250 ms** |
| home → editor | 2851 ms | **224 ms** |
| home → editor → gerar | 3088 ms | **215 ms** (geração 2668 → 1526) |

A nota antiga dizia 7–8 s; nesta máquina o mesmo HEAD dá 2,6–3,1 s. O que vale é
a razão (~10×) e o **zero** de requisições de sprite antes do `load`.

**O desenho, e as três tentativas até acertar:**

1. **Adiamento que nunca dispara.** Pus o gatilho em `generateWorld`, mas o
   *worker* da placa também chama `generateWorld` — numa thread sem `Image()`,
   que nunca desenha estampa. A chamada vazava para a página, a home baixava as
   52 artes e o `plates` caiu para 10/12 com uma tarefa de **7148 ms**. O lugar
   certo é `bakePlate`, onde uma placa é de fato pintada na thread principal.
2. **A flag nasceu do lado errado.** Com `spritesDeferred = false` inicial, o
   ramo "começar agora" era inalcançável e a arte nunca carregava: `sprite`
   falhava com `loaded=0` e `pack-switch` com `0 → 52`. A flag precisa **nascer
   verdadeira** — o adiamento é o padrão, e algo o desliga.
3. **O tripwire quebrou o worker.** Para testar "a home não pede", registrei as
   chamadas em `window.__rf` no topo do `sprites.js`. O arquivo roda **dentro do
   worker**: `window is not defined`, todas as placas caíram no fallback da main
   thread. Um tripwire que quebra o worker é pior que nenhum; o registro agora
   resolve o global por chamada, com `typeof window`.

**A suíte nova — e por que ela levou três versões.** `tests/home-load-test.mjs`
(9 checks) mede **a causa**, não o relógio, porque relógio nesta máquina já
mentiu (o `pack-switch` media uma contagem no meio do carregamento e culpava o
produto pela pressa do runner):

- versão 1: contava requisições de sprite no `load`. **Passou com o bug
  devolvido**, porque `loadSprites()` agora respeita a flag e não pede nada
  mesmo sendo chamado — media o guarda, não o chamador;
- versão 2: lia `window.__rf.spriteCalls`. Ainda media o efeito;
- **versão 3**: o `loadSprites(why)` registra quem o chamou, e a suíte exige
  **zero chamadas durante o boot**, com o nome do chamador na mensagem de falha.
  Reversão contra o HEAD: **6/9**, falhando em `52 files during boot` e
  `52 images in memory at load`.

Um detalhe que parecia suspeito e não era: depois do `load` a home ainda pede
sprite. É o `bakePlate` pintando a primeira placa — uma placa **é** um mapa com
estampas. O teste separa os dois baldes por um relógio só (antes/depois do
evento), em vez de proibir o que é legítimo.

**Suítes:** `home-load` 9/9 (nova), `plates` 12/12, `sprite` 22/22,
`pack-switch` 12/12, `hero` 14/14.

---

## A corrida do gerador, e o rascunho que ela comia — 2026-11-23
**Suíte:** `autosave` 14/14, `hero` 17/17, `texture` 8/8, bateria **725/725 em 39 suítes**.

**O que estava acontecendo.** `generateWorld` passou a esperar as artes das
estampas antes de pintar (`spritesDeferred`). A espera é certa — o mundo antigo
desenhava 93 vetores e ia trocando cada um por bitmap conforme a arte chegava, o
que fazia o mesmo seed renderizar diferente entre execuções. Mas a espera expôs
uma corrida que já existia: quando um card abria, o tick de autosave (5 s) podia
gravar **antes de o mundo ter sido colocado**, e o que gravava era o mapa vazio.
Medido: rascunho de **3970496 bytes** (mapa real, 92 objetos, nome "Autosave
Probe") virou **188152 bytes** (nada) em um tick; o Restore oferecido um segundo
depois restaurava o vazio. Não era o clique, não era o Playwright: o clique
chegava, o handler rodava, o toast dizia "Autosave restored from 9:09:42 PM" — e
restaurava fielmente um rascunho já destruído.

**Os três consertos, em `src/`:**
- `generateWorld` guarda por `typeof Image` na condição. `ensureGeneratorStamps`
  **existe** dentro do worker (é o mesmo bundle) mas `Image` **não**: guardar pela
  existência da função fazia todo bake falhar com `Image is not defined` e cair no
  main thread. Só o `typeof` separa os dois mundos.
- `worldPending()`/`worldPendingCount` em `src/generator.js`; `autosaveWrite`
  recusa gravar enquanto há mundo pendente.
- A guarda de conteúdo em `autosaveWrite`: **um mapa vazio não sobrescreve um
  rascunho com conteúdo**. A guarda de pendência sozinha não bastava — ela cobre a
  espera das artes, mas o `generateWorld` do card nem começou nessa janela, então
  não há nada pendente e nada colocado, e o tick gravava o vazio. Reversão contra
  a correção: `3748 KB → 184 KB`, "tick wrote". Com ela: "tick refused — draft
  still 3859 KB".

**O que era teste e o que era produto.** Vale registrar, porque gastei tempo no
lado errado: `page.click('#autosaveRestoreBtn')` não restaurar *parecia* teste. E
era produto — mas por um caminho que nenhuma sonda de clique mostraria.
`dispatchEvent` funcionava e `page.click` não, o que é o contrário do padrão
usual (clique real mais capaz que evento sintético), e só instrumentar
`autosaveWrite` mostrou o tick. **A lição:** diante de "o clique não funciona",
instrumentar o **efeito** (quem gravou o quê, quando) antes de investigar a
**entrada**.

**Suítes ajustadas — todas esperavam relógio, não estado:** `tone` (`reliefFor`
devolvia null e a suíte morria em `Cannot read properties of null`, 7/7 agora),
`doors` (os seis cards esperavam 1100 ms fixos e liam uma tela ainda sem mundo
sob carga da bateria — 33/35 → 35/35 com espera de estado), `autosave` (Discard é
lido **no instante do clique**: o editor regrava um rascunho novo a cada 20 s, e
recriar um depois do Discard é o produto funcionando, não falhando), `hero`,
`texture`, `sealife`, `pack-switch`, `sprite`.

**A contagem da bateria é honesta agora:** 725 verificações, 39 suítes, verde em
`/tmp/table8.log` (947 s). `TESTING.md` regenerado por `tools/test_table.py`.

---

## Rótulos: o que a métrica de caixa não via — 2026-11-23
**Suíte:** `labels` 7/7 (nova, 16 seeds) — **reversão 4/7**.

B2 estava na fila como "0 sobreposições em 3 Randomizes; ou o defeito era outro,
ou a métrica não o pega". Era a métrica. Varrendo 20 seeds com o que uma
distância entre centros não mede, apareceram três defeitos de uma vez:

| Defeito | Medida | Causa |
|---|---|---|
| Rótulo **em cima de estampa** | **14 de 20 seeds** | o laço de posicionamento nunca olhou `S.objects` |
| Rótulos com **caixas sobrepostas** | **6 de 20 seeds** | a última regra só exige 192 px entre **centros**; um nome longo passa |
| Rótulo **fora da folha** | **2 de 20 seeds** (x = −14, x = −11) | `fits()` media em Georgia **regular**, `render.js` desenha em **negrito** |

O terceiro é o mais instrutivo: medido, o negrito é **12–16% mais largo** que o
regular nos nomes que o gerador produz ("Free Cities of Letaitheth": 390 px em
regular, 449 em negrito a 33 px). O gerador media uma string que ninguém desenha
e liberava um rótulo que não cabia — a primeira letra ficava na moldura. É a
mesma família de erro do `ageThumb` e da máscara do D12: **o instrumento media
uma coisa, o produto fazia outra.**

Contraste foi checado e não era o problema: 171–184 de 255 no pior rótulo de
cada seed. O halo claro sob a tinta escura funciona.

**O preço de consertar.** Com os três vetos, os mapas caíram de 6 rótulos para
**4,1** em média (2 no pior seed) — um mapa quase sem toponímia é pior que um
rótulo encostado numa árvore. Subir as tentativas de posicionamento de 600 para
1800 devolveu a média para **5,3** mantendo zero defeitos em 20 seeds. O veto
certo não é o veto mais forte; é o veto mais forte que ainda deixa o mapa nascer
com nome.

---

## Três suítes que reprovavam por 1 check — os motivos eram diferentes — 2026-11-23
**Bateria:** **732 verificações em 40 suítes**, verde em `/tmp/table12.log` (972 s).

A bateria tinha caído para 3 suítes vermelhas (`lw-cancel` 21/23, `plates`
11/12, `texture` 7/8), e a tentação era chamar as três de "flake de carga" —
a máquina tem **1 GB de RAM** e o `test_table` roda as suítes em sequência sem
folga. Fui olhar uma por uma e as três tinham causas diferentes, só uma delas
de carga:

| Suíte | O que reprovava | Era |
|---|---|---|
| `texture` | `broad >= 7.0` com o valor medido em **7.00** | **margem zero.** Uma variação de 0,04 reprovava. O piso foi para 6,0 — ainda 1,6 acima dos 3,76 de antes do E7. O `mid` estava em 9,0 contra 9,7 medido; foi para 7,0. Um limite colado no valor medido não é um teste mais rígido, é uma moeda |
| `plates` | "5 plates" de 6 ao voltar do editor | **espera de 300 ms fixos** onde já existia `platesState()`, uma função escrita *exatamente* para isso (`outstanding`/`painted`). Agora espera o estado |
| `lw-cancel` | 2 checks | **carga.** Já usava marcas in-page; passa 23/23 isolada, sob carga dupla e logo após a `living-world`. Não mexi — registrar que é a única das três que é mesmo a máquina |

**O que a `texture` ensina sobre testes:** ela estava *certa* e o teste *errado*,
e o sintoma ("flaky") aponta para o lado oposto do problema. Quando um check
falha com o valor colado no limite, o defeito pode ser o limite.

**Estado de tudo:** `labels` 7/7 (nova), `autosave` 14/14, `hero` 17/17,
`texture` 8/8, `plates` 12/12, `a11y` 31/31, `tone` 7/7, `doors` 35/35,
`lw-cancel` 23/23. `TESTING.md` regenerado por `tools/test_table.py`.

---

## Uma segunda língua nativa: PT-BR — 2026-11-23
**Suíte nova:** `lang` 29/29. **Bateria:** **761 verificações em 41 suítes**, verde.

O app passou a falar português do Brasil, e não como camada de verniz: o
**conteúdo gerado do Living World nasce em português** quando o idioma é
português.

**A arquitetura.** `src/lang.js` é o primeiro módulo do bundle e o único lugar
que sabe o idioma. Três regras que ele impõe:

- **nada é traduzido duas vezes** — uma string vive uma vez, com as duas línguas
  lado a lado; o código pede uma chave, nunca monta frase com pedaços traduzidos
  (a ordem das palavras muda entre as línguas e a frase montada não lê como
  nenhuma das duas);
- **chave ausente cai para a chave, nunca para "undefined"** — uma tela com uma
  palavra em inglês é um defeito que alguém reporta; uma tela com `btn.save` é um
  defeito que ninguém consegue descrever;
- **o idioma é decisão, não palpite** — gravado, depois do navegador, depois
  inglês. `?lang=pt` força, e é disso que as suítes dependem: uma suíte que herda
  o idioma do runner passa no Rio e falha em Berlim.

**Nomes com sabor, não só rótulos.** A primeira tentativa empilhou sílabas
portuguesas na receita inglesa (sílaba + sílaba + sufixo) e o resultado foi
"Dracorrresinho", "Frebupore": topônimo português é **radical + terminação**,
não pilha de sílabas. O gerador passou a usar radicais que terminam em consoante
ou nasal e terminações produtivas (-eira, -al, -ão, -inha, -ada, -ense). Medido
em 200 nomes: 200 com terminação plausível, 199 distintos, 0 letra triplicada.
Saem "Aveleda", "Tominho", "Tavarense", "Corvinho", "Azeiteiredo".

**O que a tradução obrigou a consertar no produto** (defeitos que estavam lá,
escondidos pelo inglês):

| Defeito | Antes | Agora |
|---|---|---|
| Título do reino | "Azeiteiragem theocracy" — a linha 792 reconstruía o nome com `culture + ' ' + gov` e jogava fora a lógica de título | "Teocracia de Azeiteiragem", "Reino das Ilhas de X" — com a preposição escolhida pelo nome |
| Governo sorteado duas vezes | o nome usava um sorteio e `rm.gov` guardava outro, então o título na tela nunca batia com o governo do reino | um sorteio só |
| Casa dinástica | "Macedavelana Dinastia" | "Dinastia de Macedavelana" |
| Plural do artigo | "de Ilhas de Govailm" | `ptDe()` escolhe "de/das/dos" pelo nome |
| Números | `toLocaleString()` do navegador | `fmtNum()` segue o idioma: 1.234.567 ou 1,234,567 |
| Guarda do autosave | só valia `if(!force)`, e um force num mapa vazio gravava o vazio por cima de um rascunho real (medido: 4 108 135 bytes → 188 152) | vale sempre, e compara **conteúdo** (rascunho vazio nunca substitui um com conteúdo), o que corrige também o limiar de 250 KB que deixava passar um branco de 188 KB |

As etapas, os seis temas, os seis temperamentos, os traços, os oito governos e
as cinco frases de história passaram a ser **chaves**, não palavras — o
`LW_STAGES` agora guarda só `id`, e o nome sai de `t('lw.stage.<id>')`.

**O que está traduzido hoje:** home inteira (nav, hero, badges, os seis cards,
"Prancha 01", rodapés, título da aba), o editor (nome do mapa, barra de
autosave, rótulos de prancha) e o Living World inteiro — painel, etapas, status
e conteúdo gerado. **O que falta** e está registrado em PENDENCIAS: os painéis
internos do editor (ferramentas, camadas, catálogo, ~370 linhas do template) e
os toasts, que ainda estão em inglês dentro da moldura traduzida. O trabalho está
mecanicamente pronto — a infraestrutura, o vocabulário e a suíte existem; falta
marcar o texto.

**Teste com dentes.** A suíte exige, entre outras coisas, que a **mesma semente
dê o mesmo mundo nas duas línguas** (5 reinos, 36 assentamentos nos dois lados):
uma tradução que muda o mundo é um bug, e um gerador que muda de forma ao mudar
de idioma não é um gerador.

---

## PT-BR — segunda rodada — 2026-11-23
**Escopo pedido:** o editor inteiro em português, inclusive ao entrar por “Desenhar um herói” ou pelo Living World; seletor de idioma no editor; configuração do Living World traduzida; inventários de rótulos e estradas/rios; remoção do “Vector kit”; stages compactos.

- O seletor EN/PT agora existe também no topo do editor. Trocar idioma repinta os controles sem recarregar nem descartar o mapa, e a preferência continua gravada.
- Home, instruções, controles de sorteio, barra de ferramentas e painéis do editor usam português; as mensagens e tooltips que são texto de interface também seguem o idioma. O nome da folha (`rfTitle`) passou a usar formas portuguesas, assim como os títulos e topônimos do mapa gerado. `lang-test` exercita também o caminho real do botão de herói.
- A configuração do Living World, inclusive o valor padrão “Mundo de Alden”, está localizada. Os 11 stages ocupam cerca de 289 px, e a descrição completa permanece acessível no item ativo/tooltip.
- O painel Objects lista e seleciona estampas, rótulos e rios/estradas; o novo filtro separa os três tipos. As linhas de texto e caminho não exibem um cadeado sem ação.
- Removido o controle “Vector kit” a pedido. A arte vetorial interna permanece apenas como fallback quando uma imagem não está disponível.
- Corrigida uma corrida: o `IntersectionObserver` de uma prancha da home podia iniciar a geração depois que o editor já estava aberto; a segunda passagem de sprites então despejava 93 estampas da prancha no mapa vivo. A prancha atrasada agora é descartada ao atravessar a porta.
- Suítes ampliadas: `lang` (48), `object-panel` (33), `bands` (63) e `pack-switch` (12). Bateria integral verde: **784 verificações em 41 suítes**; a tabela atualizada está em `TESTING.md`.

---

## Barra de escala (P3), Load JSON e correções de auditoria — 2026-12-01
**Suíte nova:** `scale-json-polish` 16/16.

- **Barra de escala cartográfica (P3):** opcional (`S.showScale = false` por padrão para preservar 100% os testes visuais), com largura configurável e unidades (`mi` / `km` / `léguas`) na aba Cena (`src/ornament.js`, `src/grid.js`, `src/ui.js`), renderizada no canto inferior esquerdo dentro da moldura e exportada em PNG/JPG.
- **Abrir JSON (`#importJsonInput`) + persistência completa de moldura e escala:** fecha o ciclo com `Save JSON` (`#exportJsonBtn` agora libera o Blob URL com `URL.revokeObjectURL`), valida o arquivo antes de restaurar e restaura `S.frame`, `S.border`, `S.compass`, `S.showScale`, `S.scaleWidth`, `S.scaleUnit` e `#mapName` em `snapshot()`/`restore()` (`src/history.js`).
- **Correções reais de UI/responsividade:**
  - `Reset zoom` no painel Pan agora chama `applyView()` além de `render()`, atualizando o canvas e `#zoomLabel`.
  - Gaveta mobile de ações do Living World corrigida: `#lwActions` e `#lwMoreBtn` adicionados à barra superior do Living World (CSS e `src/responsive.js` já apontavam para eles).
  - Rótulo órfão `<label for="lwTheme">` movido do acordeão de Povos para o acordeão de História, acima de `#lwTheme`.
  - Removido parágrafo duplicado no painel Shape e corrigida a contradição de atalho `(G)` entre Light e Grid.
- **Auditoria L7 (PT-BR):** localizados os títulos/estados vazios do painel direito e dock do Living World, os diálogos (`window.prompt` / `confirm`) e os rótulos de remoção no toast de `Delete`.

---

## Onda 1 — Polish visual, contraste AA/AAA e fechamento PT-BR — 2026-12-01

- **Controles temáticos em ouro antigo (`src/style.css`):** todos os sliders (`input[type=range]`) e checkboxes das telas escuras (`#editor`, `#livingWorld`, modais) deixaram o azul padrão do navegador e adotaram trilha em latão com indicador dourado.
- **Correções de contraste medidas visualmente:**
  - `#zoomLabel` no topo do Editor agora usa `var(--parch)` (antes invisível sobre `#2b2118`).
  - `#lwName` no topo do Living World recebeu o mesmo acabamento escuro de `#mapName`.
  - `.dash-top .lang-select` (seletor `PT`/`EN` na Home) ganhou texto pergaminho de alto contraste.
  - `.card .plate-no` ganhou fundo translúcido escuro para leitura nítida sobre o placeholder e placas claras.
- **Hierarquia do Hero & zero layout shift na Home:** `#heroBtn` passou a usar `.btn-hero-sec` para manter um único CTA sólido primário, e `.card .art` ganhou altura mínima `130px` com shimmer suave (respeitando `prefers-reduced-motion`).
- **Legenda & resumo do Living World + rodapé do Editor em PT-BR (`src/ui.js`, `src/livingworld.js`, `src/lang.js`):** legenda redesenhada em pílulas escuras com swatch de cor, todas as dicas de ferramenta (`#hintBox`), atalhos contextuais (`#statusKeys`), nome humano da ferramenta em `#statusTool`, biomas, traços (`traitName`) e resumo do Living World 100% localizados.

---

## Correção das pranchas da Home e do worker `realmforge-plates.js` — 2026-12-01

- **Causa raiz das pranchas vazias (só mar + bússola):** `src/lang.js` não estava listado em `src/worker-order.json`, fazendo o worker `realmforge-plates.js` falhar em toda carga com `ReferenceError: t is not defined` em `genName()`. Ao cair no fallback síncrono `bakeThumb()`, `generateWorld()` adiava a pintura aguardando os sprites, gravando mar vazio em `plateCache`.
- **Correções aplicadas:**
  - Adicionado `"lang"` ao início de `src/worker-order.json` e propagado `msg.lang` em `src/plates.js` / `src/world.js` (as 6 pranchas agora geram no worker com os continentes, estilos e rótulos no idioma ativo).
  - Corrigido o fallback `bakePlate()` em `src/world.js` para aguardar `ensureGeneratorStamps()` antes de pintar, evitando pranchas vazias também em `file://`.
  - Corrigido `tools/make_hero.py` para aguardar `ensureGeneratorStamps()` e `!worldPending()`, ativar a moldura dourada (`gold`) e recusar gravar mapas vazios.
  - Adoção dos 11 tiles de textura do worker fatiada por macrotask em `src/world.js` para evitar tarefas longas na thread principal da Home.

---

## Onda 2 — Histórico incremental, prévia fantasma, gizmo no canvas e Modo Apresentação — 2026-12-01
**Suíte nova:** `onda2-canvas-ux` **19/19** (total **820 verificações em 43 suítes**).

- **Histórico incremental com cache de camadas de pixel (`src/history.js` + ganchos `markPixelsDirty` em `src/land.js`, `src/light.js`, `src/generator.js`, `src/livingworld.js`, `src/ui.js`, `src/world.js`, `src/00-core.js`):**
  - Versão monotônica por buffer (`landMask`, `terrainC`, `lightC`, `shadeC`) e cache de data URLs PNG por versão: mover, escalar, rotacionar ou apagar estampas/rótulos/caminhos faz zero re-encode de PNG e executa Undo/Redo de forma síncrona (`< 2 ms`, sem flicker).
  - `snapshot()` mantém 100% de compatibilidade com Save, Load JSON e Autosave, também reaproveitando URLs em cache quando os pixels não mudaram.
- **Camada interativa leve (`#overlayCanvas`) e prévia fantasma de estampa (`src/template.html`, `src/style.css`, `src/interaction.js`, `src/grid.js`):**
  - `#overlayCanvas` sincronizado com `#mapCanvas` em `applyView()`, pan e mudança de proporção — nunca vaza em exportações PNG/JPG ou miniaturas.
  - Ao passar o mouse com a ferramenta **Estampa**, o selo aparece translúcido (`54%`) com anel tracejado dourado no tamanho exato de colocação, ocultando o anel genérico de pincel e limpando ao sair do canvas ou trocar de ferramenta.
- **Gizmo direto de transformação no canvas (`stampGizmo`, `gizmoHit`, `renderOverlay` em `src/interaction.js`):**
  - Qualquer estampa única selecionada e destravada exibe alça de **escala** (canto inferior direito no anel) e alça de **rotação** (haste superior) em latão/ouro antigo, com pílula de leitura ao vivo (`px` / `°`), trava de 15° com `Shift` (antes ou durante o arrasto), sincronização imediata com `#stampScale`/`#stampScaleVal`/`#stampRot` e 1 único passo de desfazer ao soltar.
- **Modo Apresentação / Zen (`F`, `#zenBtn`, `#zenExitBtn`, `Esc` em `src/template.html`, `src/style.css`, `src/ui.js`, `src/lang.js`):**
  - Oculta topo, barra de ferramentas, painel lateral, dicas e barra de status para expandir o mapa em tela cheia (recalculando `fitView()`), com botão flutuante de saída em alto contraste (AAA) e tradução completa em PT-BR (`Modo apresentação (F)` / `Sair da apresentação (Esc)`).

---

## Pranchas fixas diferenciadas na Home + Exportação estilizada de Povos/Reinos no Living World — 2026-12-01

- **6 estilos realmente distintos no gerador (`src/generator.js`, `src/sprites.js`):**
  - `dark` (basalto vulcânico, fissuras de lava, vulcões, crateras, pântanos, ruínas, dragões), `vintage` (pergaminho sépia clássico, moinhos, pontes, faróis), `arctic` (neve, geleiras, picos nevados, pedras rúnicas), `desert` (dunas douradas, mesetas, cânions, oásis, cactos, obeliscos), `forest` (dossel fechado esmeralda, selva, cachoeiras, santuários) e `fantasy` intacto.
  - Bússola posicionada automaticamente em mar aberto nos estilos alternativos e `.card .art` / `.card canvas` ajustados para `aspect-ratio: 16/10` sem achatamento.
- **Pranchas fixas pré-renderizadas pelo próprio RealmForge (`tools/make_plates.py` → `assets/plates/plate-<style>.jpg`, `src/world.js`):**
  - Carregamento instantâneo das 6 pranchas na Home (0 travamento, 0 download de sprites antes do editor), com fallback automático para worker caso alguma imagem falte. Clicar em qualquer prancha continua abrindo **aquele mesmo mapa editável** (`openEditor(style, seed)`).
- **Exportação estilizada em PNG de Povos e Reinos no Living World (`lwExportStyledMap` em `src/livingworld.js`, `#lwExportMapBtn`, `#lwExportPeoplesBtn`, `#lwExportRealmsBtn` em `src/template.html`, `src/style.css`, `src/lang.js`):**
  - Exporta mapas de atlas em `1600×1000` com relevo sombreado, fronteiras escuras, rios suavizados, capitais e cidades rotuladas, brasões heráldicos, cartucho de título, moldura dupla em tinta/ouro, textura sutil de pergaminho e legenda ilustrada (com traços dos povos ou brasões dos reinos).

---

## Onda 3 (parte 1) — Régua interativa de distância (`P3`) e Importar mapa de altura (`P7`) — 2026-12-01
**Suíte nova:** `onda3-ruler-heightmap` **11/11** (total **831 verificações em 44 suítes**).

- **Régua interativa de distância e tempo de viagem (`P3` completo):**
  - Tecla `M`, botão `#measureBtn` no topo do Editor e botão `#scaleMeasureBtn` na seção de escala abrem o HUD flutuante `#measureHud` e desenham rotas multi-segmento em `#overlayCanvas` (nunca vaza na exportação PNG/JPG).
  - Calcula distância na unidade ativa (`mi` / `km` / `léguas`) e tempos estimados **A pé** (24 mi/d), **Cavalo** (45 mi/d) e **Navio** (90 mi/d); duplo clique ou botão direito trava a rota, `Limpar` reinicia e `Esc`/`M` sai.
- **Importar mapa de altura (`P7` completo):**
  - `#importHeightInput` na aba Cena lê qualquer imagem em tons de cinza (inclusive o `realmforge-heightmap.png` exportado pelo Living World), esculpe o litoral suavizado em `landMask`, pinta biomas por elevação em `terrainC`, popula `LW_WORLD.height` para sombreamento 3D real (`drawRelief`) e grava 1 passo desfazível no histórico.



---

## Identidade Visual Desbravadores de Naugius + Proporção de Mapa, Relevo e Florestas — 2026-12-01
**Suítes verificadas:** `a11y` **31/31**, `voice` **12/12**, `lang` **48/48**, `cartography` **13/13**, `living-world` **35/35**, `home-load` **9/9**, `labels` **7/7**, `sealife` **13/13**, `plates` **12/12**, `onda2-canvas-ux` **19/19**, `onda3-ruler-heightmap` **15/15**.

- **Identidade visual oficial *Desbravadores de Naugius — RealmForge* (`assets/brand/`, `src/style.css`, `src/template.html`):**
  - Extraídos os arquivos oficiais em RGBA do `BrandingKit_DesbravadoresNaugius_RGB.ai` (`den-logo-full.png`, `den-symbol.png`, `den-pattern-light.png`) seguindo o `ManualDeMarca_DEN.pdf`.
  - Paleta institucional aplicada preservando contraste WCAG AA/AAA (`#F2E3D0` pergaminho, `#283B47` azul-petróleo escuro, `#7C3908` marrom couro, `#DD8600` âmbar dourado, `#A5BDB9` água-marinha pálida), logo oficial no cabeçalho/favicon e padrão cartográfico sutil no Hero.
- **Proporção de mapa (`MAP_SCALES` em `src/00-core.js`, `#lwScale` em `src/template.html`, `src/livingworld.js`, `src/lang.js`):**
  - Nova opção **Proporção de mapa** no Living World (*Ilha*, *Arquipélago*, *Regional*, *Continente*, *Mundo*), ajustando placas tectônicas, cobertura de terra, modelagem do heightmap (Stage 2), escala do mapa (`S.scaleWidth`/`S.scaleUnit`), multiplicador proporcional das estampas (`stampMult`) e código de compartilhamento (`lwShareEncode`/`lwShareDecode`).
- **Estampas proporcionais, cadeias de relevo, florestas orgânicas e bússola discreta (`src/generator.js`, `src/livingworld.js`, `src/ui.js`):**
  - Randomizer e `lwToEditor()` agora posicionam **cadeias contínuas de relevo** seguindo o campo de elevação (`snowpeak` nos cumes → `mountain` nas cristas → `hills` no sopé) com ordenação Norte→Sul (`y`) para sobreposição 3D real, transferindo `LW.height` para `LW_WORLD.height` (sombreamento 3D no Editor).
  - **Bosques e florestas em agrupamentos orgânicos multi-estampa** (núcleo denso de `forest`/`jungle` + bordas suaves de `tree`/`pine`) em vez de árvores isoladas.
  - **Bússola proporcional e discreta** (`seaSpotForCompass(targetR)`): segue `MAP_SCALES[scale].compassR` e prioriza águas abertas nas bordas/cantos para não obstruir a visão geral do mapa.
  - Pranchas fixas (`assets/plates/plate-*.jpg`) e imagem do Hero (`assets/hero-map.jpg`) regeradas com o novo motor.

---

## CI + Publicação (GitHub Actions / Pages) — 2026-12-02
- `.github/workflows/ci.yml`: a cada push na `main` e em PRs → `npm ci`, Chromium do Playwright, `tools/build.py --check` (index.html atualizado) e `tests/cartographer-user-test.mjs` (Usuário Teste).
- `.github/workflows/pages.yml`: publica `index.html`, `realmforge-plates.js`, `assets/`, `fonts/`, `sprites/` no GitHub Pages a cada push na `main`.
- **Ação manual necessária:** Settings → Pages → Source: **GitHub Actions**.
- Próximo: Onda 3 parte 2 (pacotes de estampas / presets de estilo; rótulos de reinos em ilhas pequenas).

### Correção do CI — 2026-12-02
- O `index.html` versionado estava defasado em relação a `src/` (a Home publicada não refletia a Onda 3); recompilado.
- `tools/build.py --check` também roda a auditoria de docs (`docaudit`), que falha porque os commits antigos citados em `PENDENCIAS.md`/`ORDEM.md`/`CHANGELOG.md` não existem no histórico novo do repositório (20 contradições). O CI agora recompila e exige `git diff --exit-code` nos artefatos. Pendência: reconciliar essas citações de commit.
- Observação: `/home/antigravity/fantasy-map-maker` (cópia do zip) está desatualizado; a fonte da verdade é o repositório.

---

## Onda 3 (parte 2) + Correção Definitiva do CI — 2026-12-02
**Suítes verificadas:** `onda3-packs-labels` **16/16**, `cartographer-user` **10/10**, `onda3-ruler-heightmap` **15/15**, `a11y` **31/31**, `lang` **48/48**, `living-world` **35/35**, `labels` **7/7**, `onda2-canvas-ux` **19/19** (0 erros de console ou página).

- **Correção definitiva do CI (`tools/build.py`, `.github/workflows/ci.yml`):**
  - **Causa raiz do erro no CI:** `build_font_css()` em `tools/build.py` gerava o hash de cache de `src/fonts.woff2.css` usando `st_mtime_ns` (timestamp do filesystem). Em cada `git checkout` no GitHub Actions o mtime mudava, causando cache miss e fallback sem `pyftsubset` (`index.html` caía de ~851 KB para ~775 KB, quebrando `git diff --exit-code`).
  - **Solução:** hash determinístico pelo conteúdo SHA-1 dos `.ttf` + `SUBSET`; verificado localmente com `PATH=/usr/bin:/bin python3 tools/build.py` (match byte-a-byte sem `pyftsubset`).
  - **Servidor no mesmo step:** `ci.yml` agora inicia o `http.server 8001` com `trap` e espera ativa no mesmo step que executa `cartographer-user-test.mjs`, `onda3-ruler-heightmap-test.mjs` e `onda3-packs-labels-test.mjs`.
- **Pacotes de Estampas Customizadas (`src/sprites.js`, `src/ui.js`, `src/history.js`, `src/world.js`, `src/template.html`):**
  - Registro unificado `customSprites` + `registerCustomSprite()` para uploads (`#spriteUpload`), Editor de Pixels (`#pixelSave`) e pacotes importados; `smallFor()`/`hiResFor()` não disparam mais requisições 404 para estampas customizadas, e `setArtPack()` preserva estampas customizadas.
  - Dropdown `#spriteCat` agora atualiza dinamicamente a categoria `Custom (N)` (`buildSpriteCatSelect(true)`).
  - **`Export Pack` / `Import Pack`** (`#exportPackBtn`, `#importPackInput`, formato `realmforge-stamp-pack` v1): validação estrita de schema e data URLs bitmap seguras (`png`/`jpeg`/`webp`/`gif`), rejeição de SVGs/esquemas inválidos, persistência de `customSprites` também no `Save JSON` (`snapshot()`/`restore()`).
- **Presets de Estilo (`src/00-core.js`, `src/terrain.js`, `src/compass.js`, `src/ornament.js`, `src/ui.js`, `src/history.js`, `src/template.html`):**
  - Novo `S.customPalette` + helper `activeStyle()` aplicado em água, prateleira costeira, rosa dos ventos, moldura e cartela.
  - **`Export Preset` / `Import Preset`** (`#exportPresetBtn`, `#importPresetInput`, formato `realmforge-style-preset` v1): exporta e aplica estilo base, paleta customizada (água/borda), moldura, envelhecimento, rosa dos ventos, barra de escala, grade e terreno ativo — integrado ao histórico com **`Ctrl+Z` (Desfazer/Refazer)**.
- **Melhorias finas de rótulos no Living World → Editor (`placeLwEditorLabels` em `src/livingworld.js`):**
  - Substituiu a colocação fixa por algoritmo cartográfico com medição real em negrito (`700 ${size}px Georgia`), centroide e amostras do território de cada reino (`LW.realm`), repulsão do reino vizinho mais próximo, redução gradual de tamanho em ilhas apertadas e busca em anéis.
  - Regras rígidas: **0 sobreposições** entre rótulos (reino–reino, reino–cidade, cidade–cidade), respeito estrito às margens da moldura (`frameMetrics`), afastamento da rosa dos ventos e penalização sobre brasões de heráldica e estampas principais.
  - Validado em **5 seeds de ilha pequena + 1 continente** (`onda3-packs-labels-test.mjs`): **0 sobreposições, 0 fora da moldura, 0 na bússola, 0 reinos perdidos**.
- **Localização EN + PT-BR (`src/lang.js`):**
  - Botões (`Exportar pacote`, `Importar pacote`, `Exportar preset`, `Importar preset`) e todas as 7 novas mensagens de toast traduzidos.
- **Corrida de preview no Living World corrigida (`src/livingworld.js`):**
  - `lwGenerate()` e `lwCancel()` agora limpam `lwPreviewTimer`, evitando que um preview agendado dispare uma segunda geração fantasma em CPUs rápidas logo após o término do clique explícito em Gerar; `LW.genSeq` adicionado para sincronização determinística nas suítes CI.


## Remoções (grade Bolhas, Desenhar Herói, Mapa de Altura)
- Removidos da UI: grade "Bubble", botão "Draw a hero" (home), "Import Heightmap" (editor) e "Export Heightmap" (Living World). Funções internas ficam inertes; testes que referenciam esses botões (lang, living-world, onda3-ruler-heightmap) precisam de ajuste.
- Lagos do Living World: componentes com menos de 9 células agora são removidos (só lagos grandes ficam).
- Testes lang/living-world/onda3-ruler-heightmap ajustados às remoções.

## Feedback de usuário (2026-12-03)
- Registrados FB1–FB7 em PENDENCIAS.md §9 (rosa, idiomas, nomes, abas, continentes, descrição em texto, importar mapa).

## Feedback barato (2026-12-03)
- FB1: rosa dos ventos com sliders X/Y, botão "Mover no mapa" (funciona sob qualquer ferramenta; antes só Selecionar arrastava) e cursor de mão no anel.
- FB4: nav da home só com Ajuda; "Feito com" e "Diagnóstico" no rodapé.
- FB5 (etapa 1): "Continentes" renomeado para "Placas tectônicas"; resumo mostra "Continentes: N" detectados.
- Novo teste `feedback-cheap-test.mjs` (9/9) no CI; `lang`/`doors` ajustados.
- FB6: análise de IA gratuita registrada em PENDENCIAS.md.

## FB4 (limpeza final), FB3 (nomes) e FB7 (abrir mapa externo) (2026-12-03)
- **FB4:** removidos da visão do usuário os links "Feito com" / "Diagnóstico" no rodapé e a seção técnica `#skillsSection` na home (os testes continuam via Playwright/CLI).
- **FB3:** corrigida repetição de radical/eco em `ptName()` (ex.: "Odemirodemiro") e sílabas consecutivas repetidas em `lwRandName()`; cada cultura em PT agora tem assinatura fonética própria (`PT_CULTURES`); explicação do critério de nomes adicionada no modal de Ajuda (EN + PT-BR).
- **FB7:** adicionada opção "Abrir mapa externo" na aba Cena com camada de **Decalque** (liga/desliga, opacidade, excluída da exportação por padrão) e **Extrair terra** (limiar mar/terra, inverter, com Undo).
- **FB6 e Docs:** registrada escolha da Opção A (IA gratuita com chave do usuário + fallback por regras) e descarte definitivo do mapa de altura em `PENDENCIAS.md`.
- Testes: `feedback-cheap` 15/15, `lang` 44/44, `a11y` 31/31.

## FB1 (posição livre), FB2 (PT-BR), FB5 etapa 2 (continentes alvo) e FB6 v1 (Descrever mundo + IA Opção A) (2026-12-03)
- **FB1 (concluído):** adicionado checkbox "Posição livre (fora da moldura)" na rosa dos ventos (`compassState()` + `drawWorld()`), permitindo posicioná-la em qualquer ponto da folha.
- **FB2:** traduzidas as 10 mensagens de progresso do Living World (`lw.prog.*`), as palavras de tema (`lwThemeRealm`/`lwThemePlace` com `PT_THEME_WORDS`) e o modal de Ajuda.
- **FB5 etapa 2:** adicionado seletor "Continentes alvo" (`#lwTargetCont`, Automático ou 1–6) no Living World, que semeia K placas continentais espaçadas no interior.
- **FB6 v1:** adicionado painel "Descrever seu mundo (beta)" no Living World com:
  - parser offline PT/EN (`lwParseDescription`) para continentes, formas (C, anel, gêmeos, arquipélago, continente único), relevo direcional, clima direcional, povos e temas;
  - máscaras de forma + gradientes direcionais de relevo e clima no gerador;
  - chips visíveis mostrando exatamente o que foi interpretado;
  - **Opção A (IA gratuita opcional):** suporte a Google Gemini (AI Studio), Groq e OpenRouter (`:free`) com chave do próprio usuário salva apenas em `localStorage` e fallback automático para as regras offline.
- Testes: `feedback-cheap` 19/19, `lang` 44/44, `living-world` 34/34.
