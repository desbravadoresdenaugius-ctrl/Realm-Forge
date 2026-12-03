# Pendências — lista viva

_Atualizada em 2026-11-23: a corrida do gerador fechada (o hero saía com 93_
_estampas em vetor), o rascunho que o tick de autosave comia (3970496 → 188152_
_bytes), e as suítes que esperavam relógio em vez de estado. INK4, INK5, H1_
_reabertos (os navios do gerador sem id) e a auditoria dos registros._
_Antes:_
_a auditoria dos registros (`tools/docaudit.py`)._
_Estado: as contagens não são escritas aqui. A fonte é a tabela de `TESTING.md`,_
_gerada por `tools/test_table.py`. Este arquivo já afirmou um total que a tabela_
_desmentia, e é exatamente por isso que o número saiu daqui._ O objetivo declarado — o hero
sai do app — _está fechado, e as suítes voltaram a ficar verdes isoladas **e** sob_
_bateria (o que elas não estavam: ver a tabela de `TESTING.md`)._ O que sobra aqui é
polimento, dívida e produto novo.

Este documento substitui a memória de conversa. Ele existe para responder a uma
pergunta só: **o que ainda falta, em que ordem, e por quê.** Cada item tem o
número medido que o justifica; nenhum está aqui "porque parece bom".

Regra de leitura: **S** = uma sessão, **M** = um lote, **G** = projeto dentro do
projeto. A coluna "evidência" aponta o teste, o arquivo ou a medida que prova o
defeito — se a evidência desaparecer, o item sai da lista.

---

## 0. Segunda língua nativa (PT-BR) — etapa 2 concluída; auditoria restante

_As línguas nativas seguem o navegador, a escolha fica gravada e `?lang=` pode
forçar o idioma. O mesmo seed preserva a geografia; rótulos e topônimos são
montados no idioma escolhido. A suíte `lang` cobre home, editor e Living World._

| # | Estado | Resultado / evidência |
|---|---|---|
| ~~**L1**~~ | **FEITO 2026-11-23** | Editor em PT-BR ao entrar pela home ou pelo Living World; há seletor de idioma no próprio editor, repinta sem perder o mapa e lembra a escolha. Ferramentas, abas, opções e instruções principais estão traduzidas. `lang` 48/48. |
| ~~**L2**~~ | **FEITO 2026-11-23** | Strings dos toasts convertidas para chaves PT/EN, inclusive as mensagens com parâmetros. Busca: `grep -R "toast('" src/*.js` não retorna chamadas restantes. |
| ~~**L3**~~ | **FEITO 2026-11-23** | Título inicial do Living World localizado; rótulos das vistas geradas e etapas seguem o idioma ativo. Verificar novamente tooltips de depuração / nomes de biomas caso novas vistas sejam adicionadas. |
| ~~**L4**~~ | **FEITO 2026-11-23** | Inventário unificado: estampas, rótulos e rios/estradas aparecem como linhas selecionáveis, com filtro por tipo. `object-panel` 29/29. |
| ~~**L5**~~ | **FEITO 2026-11-23** | “Vector kit” removido da interface; só há o pacote de arte escolhido, com fallback interno. `pack-switch` 12/12. |
| ~~**L6**~~ | **FEITO 2026-11-23** | Stages de geração compactados: 11 linhas em ~289 px, descrição completa no `title` e na etapa ativa. |
| **L7** | **Auditoria contínua** | Acompanhar qualquer string nova de UI ou conteúdo gerado: ela precisa entrar no dicionário e em `lang-test`, não ser adicionada como literal. Evidência: `node tests/lang-test.mjs` e `grep` de strings literais em `src/`. |

## 1. Decididos por você, ainda não implementados

| # | Pendência | Hoje | Alvo | Esforço | Evidência |
|---|---|---|---|---|---|
| ~~**A1**~~ | ~~O editor não funciona em tela pequena~~ **FEITO em 2026-11-27**: dock inferior, gaveta de ferramentas, gaveta de opções, pinch-zoom, pan de um dedo. Canvas de 10×6 px a 360×640 passou a 344×215. Suíte `responsive` (29 verificações). | — | — |
| ~~**A2**~~ | ~~Cores de terreno: livre + curada~~ **FEITO em 2026-11-23**: os 11 swatches + `input[type=color]`; a cor livre vira chave `custom:#hex` e pinta com o mesmo grão (dp 9.9 contra 7.1 da curada); `TERRAINS` segue com 11; save/load preserva. Suíte `terrain-color` (25). No caminho apareceram e foram corrigidos dois defeitos antigos: o campo `terrain` do snapshot (a pintura sumia no load) e a placa do dashboard apagando o mapa em edição. | — | — | — |

**Dívida que o A2 deixou:** ~~o `input type=color` nativo não entra na sonda de
contraste~~ **PAGA 2026-11-23**, e no caminho apareceram **três defeitos reais**
que a sonda de texto não podia ver:

1. **O anel ativo sumia na cor escolhida.** O poço da cor livre desenhava a borda
   *em cima* da cor (2 px, sem folga). Com um creme `#e8dfb8`, o `--gold` contra
   ele dava **1,69:1** — abaixo dos 3:1 da WCAG 1.4.11 para a fronteira de um
   componente, e o "qual cor está ativa" era decoração que apagava. Agora o poço
   é moldura: 2 px de painel, a cor dentro, o anel fora, separado por **4 px**.
2. **O poço era um `<span>` inline.** `.panel label{display:block}` vencia
   `.custom-terrain-label{display:flex}` por especificidade igual (o rótulo vem
   depois no arquivo), o `<span>` ficava inline, e `width:46px;height:34px` nele
   **não faz nada** — os 46×34 que se viam eram o gradiente cônico transbordando
   de uma caixa de altura zero. Medido com o estado ativo: **4×19 px**. Agora
   `.custom-terrain .custom-terrain-label` ganha de `.panel label` e o poço mede
   46×34 nos dois estados.
3. **O poço da cor do rótulo tinha borda de 1 px** com `--line`, que compõe a
   **2,06:1**. E aqui a borda é o componente: com a cor escolhida igual à tinta
   (`#2b2118`) num painel `#1a140d`, sem ela não há poço nenhum. Novo token
   `--line-strong` (`rgba(201,168,106,.6)`, compõe a **3,68:1**) só nesse poço.

**Uma armadilha de medição, registrada:** o `contrastSweep` lê `getComputedStyle(...).color`
com um parse que **descarta o alfa**. `rgba(201,168,106,.35)` sobre o painel é
**2,06:1** de verdade, mas o leitor o chamaria de **8,08:1**. Medi os textos das
três telas: nenhum usa alfa hoje (0 em Home, Editor e Living World), então o erro
existe mas não esconde falha de texto; nos *componentes*, onde `--line` tem alfa e
é a fronteira, os checks novos medem **composto**, como o `terrain-color` já fazia
com o scrim do rótulo.

**Suíte `a11y`: 26 → 31 checks**, e a reversão prova três deles (2 px de folga,
tamanho real do poço, 2,06:1 do rótulo reprovam no código do HEAD).

---

## 2. Deferidos do pedido anterior (nunca implementados)

| # | Pendência | O que falta exatamente | Esforço |
|---|---|---|---|
| **B1** | **Massas 1–8** | O diagnóstico original apontava oito defeitos de composição nos mundos gerados. Nenhum foi corrigido; o único que avançou foi a margem do mar (Lote A) e a curva de assentamentos (Lote B). Preciso reconstruir a lista 1–8 do diagnóstico antes de implementar — **os oito não estão escritos em nenhum arquivo do repo**, só na conversa, e a conversa já foi resumida duas vezes. | **M** |
| ~~**B2**~~ | ~~**Rótulos (item 9)**~~ **FEITO em 2026-11-23, e a métrica de caixa é que estava cega.** Varri 20 seeds e achei **três** defeitos, nenhum deles visível para uma checagem de caixa entre rótulos: (1) **14 de 20 seeds** tinham rótulo **em cima de estampa** — o laço de posicionamento nunca olhou `S.objects`; (2) **6 de 20** tinham dois rótulos com **caixas sobrepostas** com centros a 192 px ("The Veki, Marches" x 685-1066 contra "Free Cities of Brukumesk" x 234-777 no seed 8); (3) **2 de 20** começavam **fora da folha**, primeira letra na moldura (seed 4 em x = −14, seed 8 em x = −11), porque `fits()` media a string em Georgia **regular** e o `render.js` desenha com `700 ${size}px` — negrito é **12–16% mais largo** (390 → 449 px a 33 px). O contraste nunca foi o problema: 171–184 de 255 em todos os seeds. Consertados os três (medição em negrito, veto de estampa, veto de caixa); as 1800 tentativas devolveram a média de rótulos de 4,1 para **5,3**. Suíte nova `labels` (7 checks, 16 seeds) — **reversão: 4/7**, com os três defeitos de volta em 15 seeds | — | — |

> **Ação necessária:** B1 e B2 chegaram até aqui como "item 6" e "item 9" de uma
> lista de nove que não foi persistida. Se você tiver os itens à mão, cole aqui —
> senão eu reconstruo por medição (gerar 10 mundos e listar os defeitos visíveis
> com screenshot), que é mais lento mas produz uma lista testável.

---

## 3. Defeitos medidos agora, não relatados antes

| # | Defeito | Medida | Esforço |
|---|---|---|---|
| ~~**C1**~~ | ~~**A home leva 7,9 s com a página travada**~~ **FEITO em 2026-11-27**: as placas geram num Worker; maior tarefa caiu de 1009 ms para 199–242 ms. Ver `tools/worklog-C1.md` | — | — |
| ~~**C2**~~ | ~~`prefers-reduced-motion` não cobre as placas~~ **ENCERRADO como falso defeito**: as placas nunca animaram — não há transição, só o desenho aparecendo. A regra de movimento reduzido no CSS cobre o que existe (hover/foco). Nada a fazer. | — | — |

**C1 está fechado** (worker + cache, 2026-11-27). O que restou dele era outra
coisa — ~~o evento `load` do navegador ainda espera as imagens das estampas e
marca ~7–8 s~~ **FEITO 2026-11-23**: não eram as imagens do grid, era o
**`loadSprites()` no boot**, que baixava as 52 artes (72 requisições, ~1,3 MB,
a última terminando 6,1 s dentro) para desenhar carimbos que a home nunca mostra.

Medido neste ambiente, mesmo servidor, antes → depois:

| cenário | antes | depois |
|---|---|---|
| home, sem abrir nada | 2607 ms | **250 ms** |
| home → editor | 2851 ms | **224 ms** |
| home → editor → gerar | 3088 ms | **215 ms** (geração: 2668 → 1526 ms) |

A nota antiga dizia 7–8 s: era de outra máquina. O que importa é a **razão**,
5–10× na mesma máquina, e **zero requisições de sprite** na home (eram 72).

**O conserto, e o que ele ensinou:** o adiamento é o padrão
(`spritesDeferred = true` em `sprites.js`), e ele termina na primeira coisa que
desenha uma estampa: `openEditor` e `bakePlate` — **não** `generateWorld`. A
primeira versão punha o gatilho em `generateWorld`, e o `plates` caiu para 10/12
com uma tarefa de 7148 ms: o **worker** da placa roda `generateWorld` numa
thread sem `Image()`, nunca desenha estampa, e a chamada vazava para a página,
que então baixava as 52 artes na home. O lugar certo é onde a placa é pintada de
verdade (`bakePlate`), não onde o mundo é calculado.

| # | Defeito | Medida | Esforço |
|---|---|---|---|
| ~~**D12**~~ | ~~**O instrumento JS da suíte `texture` não concorda com o Python**~~ **RESOLVIDO em 2026-11-23, e não havia discrepância de instrumento.** Despejei a luminância do mapa renderizado (900 000 px) e os 661 pontos de mar aberto em disco e rodei os **dois** instrumentos sobre **o mesmo array**: JS `12.615 / 9.692 / 7.004` (fine/mid/broad) contra Python `12.616 / 9.701 / 6.976`. Concordam na terceira decimal. O 2,5× era de **máscara**: a mesma imagem e o mesmo filtro dão sd 12,62 no mar aberto, 18,29 no mar inteiro, 11,49 na terra e **6,63 na terra média** (lum 110-140) — o 3,88 vinha de outra população de pixels, não de outro filtro. A suíte pode voltar a comparar valor absoluto contra a referência; o comentário que dizia "este instrumento lê 2,5× o do Python" era falso e foi reescrito | — | — |

Isto não é cosmético: uma suíte de textura que mede outra coisa que a medição
de referência é pior que nenhuma, porque dá a sensação de estar travado. A suíte
está travando o que dá, e o defeito está aqui em cima.

| # | Defeito | Medida | Esforço |
|---|---|---|---|
| ~~**D13**~~ | ~~**A bateria não fecha limpa em uma passada.**~~ **MEDIDO E FECHADO PARCIALMENTE em 2026-11-29** — duração, ver abaixo. Os tetos subiram (400→550 ms de tarefa longa, 3,5→4,5 s do primeiro quadro, 30 s→120 s de navegação) porque estavam **dentro do ruído**, e os dois flakes de verdade eram corrida, não tempo: `doors` mirava uma estrada por entre 90 estampas, e `bands` tinha a pressa capturada por uma estrada. Consertados. **O que sobrou não é flake: é RAM.** Medido nesta máquina (2 núcleos, 1 GB): 1 navegador → 6 placas em 11,5 s; 2 → 18,0 s; 3 → **591 s com uma aba morrendo** (`Target crashed`). A bateria roda as suítes em fila, então está no caso de 1 e fecha. Três suítes em paralelo não é um caso que esta máquina suporta. Registro original: **A bateria não fecha limpa em uma passada.** `plates` (teto de 400 ms de tarefa longa), `doors` (estrada selecionável) e `bands` (marquee, shift-clique) falham de forma intermitente sob carga — medido: `doors` deu 35, 33, 35 em três rodadas seguidas, e `plates` alterna entre 8/8 e 7/8 com o pior caso em 407–436 ms. **Não é regressão de funcionalidade**: cada suíte passa quando roda sozinha com a máquina ociosa, e o custo do que foi adicionado no E7 e no hero é 0,3 ms (medido). O que falha é o teto de tempo, que divide a CPU com o resto da bateria. `test_table.py` agora roda todas antes de decidir, em vez de parar na primeira, para que uma flake não seja confundida com uma regressão | 3 suites intermitentes | baixo, mas precisa de decisão: ou os tetos sobem para o pior caso medido com margem, ou as suítes lentas rodam isoladas |

---

## 4. Dívidas de documentação e arte

| # | Item | Estado | Esforço |
|---|---|---|---|
| ~~**D1**~~ | ~~README desatualizado nos números das suítes~~ **FEITO 2026-11-23**: a tabela saiu do README; as contagens agora são medidas por `tools/test_table.py`. Medido antes: 21 linhas para 24 suítes, `doors (34)` contra 35 reais. | — |
| ~~**D2**~~ | ~~**`assets/hero-map.jpg`**~~ **ENCERRADO em 2026-11-29**: o arquivo é a saída do próprio app (`5918916`) e é o que a home mostra; a proteção `OUT != REF` do `make_hero.py` segue valendo. O que resta é aposentar o script — virou **H3** em `ORDEM.md`. Histórico (mantido): **DECIDIDO: o hero é gerado pelo aplicativo** (2026-11-23). Fecha no fim da **etapa E** (`tools/worklog-E.md`): passos 1–4 de tinta/cartografia, depois `tools/make_hero.py` regera. **Correção de 23/11 (grave): a referência tinha sido apagada.** Até o commit `fdb5730` o `assets/hero-map.jpg` era a ilustração de referência; a partir de `7761947` o `make_hero.py` — que escreve exatamente esse caminho — passou a **sobrescrevê-la com o nosso próprio resultado**. Consequência: **E1a, E1b, E1c, E0.5 e E2 foram medidos contra nós mesmos**, e os "estamos perto da hero" daqueles worklogs não mediam nada. A referência foi restaurada do import inicial para `assets/reference-map.jpg`, e o `make_hero.py` agora **se recusa a rodar** se `OUT` e `REF` apontarem para o mesmo arquivo. Medido contra a referência de verdade pela primeira vez (E3): o déficit não era macro (0,90 vs 1,22) e sim **micro, 1,91 vs 11,12** — 5,8×. | **G** |
| ~~**D3**~~ | ~~O pacote "classic" é inalcançável~~ **FEITO 2026-11-23**: botões Watercolour / Vector kit no painel de carimbos, `aria-pressed`, preferência em `localStorage`, suíte `pack-switch` (12). No caminho: o kit vector tem 51 dos 52 arquivos, e a troca **apagava** a estampa que faltava do catálogo — agora cai na estampa vetorial e continua colocável. | — |
| ~~**D4**~~ | ~~`UI-AUDIT.md` (hoje em `docs/arquivo/`) velho em metade dos itens~~ **FEITO 2026-11-23**: cada item marcado com o estado medido. Um "defeito" caiu por medição: os três `h1` são a marca em três telas visíveis uma por vez — não é erro. | — |
| ~~**D5**~~ | ~~`TESTING.md` dessincroniza~~ **FEITO 2026-11-23**: `tools/test_table.py` roda as suítes, lê o resumo que cada uma imprime e reescreve a tabela entre marcadores. Falha alto se uma suíte nova não tiver descrição, e se recusa a documentar suíte vermelha. | — |
| ~~**D6**~~ | ~~Sair do Living World não cancela a geração~~ **FEITO 2026-11-23**: token de geração invalidado na saída. Medido antes: 10 de 11 estágios ainda por rodar na saída, e todos rodaram. Agora: nenhum estágio novo começa. Mundo cancelado não abre no editor nem exporta. Suíte `lw-cancel` (23). | — |

### A decisão do hero — tomada: gerado pelo aplicativo

> **Imagem de prova congelada (2026-11-29).** `assets/hero-oneclick.png`
> (4096×2560, 17 MB, versionado) é o print de um clique — a evidência de que o
> hero sai do app, não uma vitrine que deva ser atualizada a cada mudança. Ela
> conta 17 MB dos 87 MB do workspace e fica sozinha em `.git` (não há remote);
> se algum dia o peso incomodar, o corte é comprimi-la para JPEG (2 MB, mesma
> resolução) reescrevendo a história — decisão adiada, não esquecida. Capturas
> geradas pelos testes não são versionadas: `tests/results/` ficou fora do git
> e foi apagada em 2026-11-29 (81 MB).

Você decidiu em 2026-11-23: **o hero é feito pelo aplicativo**, não é ilustração
de vitrine. Isso fechou o D2 como decisão e abriu a **etapa E**, planejada em
`tools/worklog-E.md` com a anatomia da hero original em
`tests/results/e0-hero-anatomy.jpg`.

Os nove itens são, por ordem de execução:

| Passo | O que | Estado |
|---|---|---|
| **E1a** | Água não é grão: 44 manchas tonais, ondas em grupos a 1/18000, **nenhum speckle** (ruído medido 2,6 e removido). Desvio 12 px **0,94** vs 0,69 da hero; 43 tons. A métrica de "marcas de onda" foi **removida** — 4 tentativas, todas medindo outra coisa | **feito** |
| **E0.5** | **Mundo, não ilha**: kernel compacto + 3–5 sementes + lado aberto + margem 11%. Água **58,1% → 37,9%** (hero 42,0); bordas de terra **48/9/40/77 → 6/1/21/18**; costa/√terra **11,35** vs **11,43** da hero. Batimetria ainda não existe | **feito** (`tests/results/e05-vs-hero.jpg`) |
| **E1b** | Grão de terra sem ladrilho repetido: tile de 160 → 1024 px, grão como densidade (4× pontos, menos alpha). Medido: grama 127,174,76 → 116,162,68; desvio 10,1 → 17,1; sem grade visível | **feito** (`tests/results/e1b-vs-hero.jpg`) |
| **E1c** | **Não é hachura — é prateleira rasa**: a referência tem mediana 0 de tinta de traço; o que tem é faixa de aquarela de 10–30 px. `paintShelf` desenha isso da máscara. Medido por diferença: 92 936 px de tinta, alcance mediano **17 px**, pico delta 7/255. Custo 18 ms/geração | **feito** |
| **E1d** | Paleta única de tinta | **feito** (`975a55a`): `INK`/`INK_RGB`/`ink(α)` substituíram 41 literais `#2b2118` em 6 arquivos |
| ~~**E2**~~ | ~~Vida no mar: navios, serpentes, baleias~~ **FEITO** (registro corrigido em 2026-11-29): `src/generator.js:267–340` e `src/livingworld.js:1314–1332`, `sealife` 13/13. A palavra "fila" nesta linha era cópia da coluna do `docs/arquivo/ETAPA-E.md`, que nunca foi atualizada | — |
| **E3** | Cartografia: rosa dos ventos desenhada, 32 linhas de rumo | **feito** (`2ec5346`) |
| **E4** | Moldura ornamentada e cartela de época | **feito** (`1bb1149`) |
| **E4b** | Moldura **opcional** com **quatro modelos**, rosa **menor e posicionável**, rótulo **reescrevível**. Cantoneira redesenhada (voluta de acanto, contorno de gravura): dourado no canto **35,0%** contra 43,6% da referência — a diferença que sobra é figura (grifos) contra geometria. `none` tem faixa zero. A rosa ganhou tamanho/rotação/posição e três defeitos de clamp só apareceram medindo (fração×pixel, clamp fora do estado, hit-test dentro do ramo `stamp`) | **feito** (`9ef9ab5`, `tests/frame-test.mjs` 18/18) |
| **E6** | **Faixa tonal medida**: o hero estava em p25/p50/p75 = 56/68/78 de luminância contra 91/122/148 da referência. Paleta movida para os valores medidos (mar teal 91/136/119, terra oliva 148/136/94), vinheta do mar de .28 preta para .16 tingida, relevo centrado (o buffer tinha **6 níveis** de amplitude e o `multiply` a .9 cortava o plano pela metade), envelhecimento normalizado para média branca. Resultado: **110/130/152**, faixa 38 (era 22), mar 105 (era 64), terra 138 (era 68) | **feito** (`975a55a`, `tests/tone-test.mjs` 7/7) |
| ~~**E5**~~ | ~~Estampas desenhadas por código~~ **RESOLVIDO por outro caminho** (2026-11-29): a decisão do E5 era "fecha sozinho ou pede arte?" — pediu arte. As 52 estampas em aguada existem em `sprites/ai/` (156 arquivos, 3 resoluções) geradas com `tools/PROMPTS.md`, e o kit vetorial é o fallback. Não é tarefa aberta | — |
| ~~**D11**~~ | ~~**(cancelado pelo `OBJETIVO.md`)**~~ (E7: parcialmente resolvido — médio 6,60 vs 6,56, luminância 119,1 vs 119,4; falta banda larga 3,42 vs 6,20 e fino 4,74 vs 6,17)** **A textura do mar é 5× mais fraca que a da referência**: sd local em janelas de 24 px = **2,4** contra **12,1**; a terra está em 10,1 contra 16,8. Não é grão (o E1a provou que não é) — a referência tem **manchas tonais largas de aquarela** no mar. As 44 manchas do E1a viraram 150, maiores e mais fortes, e o mar só saiu de 1,8 para 2,4: ainda falta um fator de cinco. Trabalho de aquarela (camadas de wash com bordas irregulares), não de parâmetro | registrado, fila curta |
| ~~**D10**~~ | ~~**A cantoneira tem a densidade da referência, não a figura**~~ **ENCERRADO em 2026-11-29, sem trabalho pendente.** A referência pinta grifos; nós desenhamos volutas — 35,0% de dourado na caixa de canto contra 43,6%. O `OBJETIVO.md` tirou a referência do papel de especificação e o `INKARNATE.md` exclui imitar a arte de outra pessoa, então copiar o grifo está fora. Desenhar a criatura seria trabalho de arte, não de parâmetro, e o E5 (que o decidiria) fechou por outro caminho: as estampas vieram de arte gerada. Não há decisão em aberto aqui. | — |
| ~~**D8**~~ | ~~**`doors` falha 2 em 6 baterias completas, sempre passa isolado**: as falhas foram em checks diferentes ("a road can be picked" duas vezes, "the dark theme survives Randomize" uma). 5 rodadas isoladas seguidas: 0 falhas. Não sei a causa, e não vou dizer que sei. O que já foi feito: as duas esperas de caixa viraram espera de estado, a amostra do tema virou média (exigia igualdade exata de um pixel de conteúdo), e o `check` agora registra as falhas num log que o `test_table.py` imprime. O próximo passo é rodar a bateria em laço com esse log ligado. **Novo dado (23/11)**: duas baterias completas seguidas deram `doors` **35/35** com 0 linhas de `DOORS_FAILLOG` — a primeira vez que passa duas vezes seguidas em série. Continua aberto até uma terceira, porque 2/6 históricas não se explicam com 2/2. | ~~ **FECHADO 2026-11-29**: o pick removia concorrência (estampas), e a mira é recalculada na caixa relida. Causa era corrida de layout, não de tempo~~ | — |
| ~~**D7**~~ | ~~Dobras do envelhecimento são só um risco de 2 px~~ **FEITO 2026-11-23**: `foldAt()` em `drawAgedOverlay` desenha duas faces — sombra larga de um lado (rampa de ~26 px a 1600, α 0→0,10) e face iluminada do outro (0,085→0, decaimento em ~19 px), sem fio de 1 px. Medido como **diferença entre a folha envelhecida e a mesma folha lisa** (o mapa cancela): antes −10,1/+6,4 em 3 px de largura e nada fora; agora −8,9/+8,1 com **13 px de rampa de cada lado**. Julgado em zoom 6× e em 1×: lê como folha dobrada, não como caneta. Dois checks de regressão no `cartography` (13/13), provados por reversão (a versão antiga reprova nos dois de largura). | — |
| ~~**D9**~~ | ~~O check de grão do `terrain-color` tem margem de 0,1 e uma vez deu 2,5~~ **FEITO 2026-11-23**: o check comparava **dois pontos do mapa** (300,300 e 700,700) com tolerância de 12, o que supõe um tile plano. Com o wash do E3 o tile deixou de ser plano de propósito, e os dois pontos caíram em zonas tonais diferentes: 21 de diferença. Reescrito para comparar **a média da textura** (`getTexCanvas('grass')`, 512×512) antes e depois de um círculo personalizado — que é o que o check sempre quis dizer. Resultado: `118,164,69 → 118,164,69`, e o grão real subiu de **sd 3,1 para sd 13**. | — |

**Regra nova da etapa, tirada da primeira tentativa:** toda mudança visual é
avaliada em **screenshot além do número**. A primeira tentativa de grão de terra
subiu o desvio local de 10,1 para 17,1 e virou um papel de parede de ladrilho
repetido — a medida aprovou, o olho reprovou. Ver `tools/worklog-E.md`.

Depois do E4, `tools/make_hero.py` regera o hero e a comparação fica em
`tests/results/`. O E5 é o que decide se a etapa fecha sozinha ou pede arte.

---

## 5. Produto novo (roadmap, sem data)

Ordem sugerida em `docs/arquivo/ROADMAP-funcoes.md` (arquivado em 2026-11-29; a lista abaixo é o resumo vivo atualizado em **2026-12-01**):

| Prioridade | Item | Estado | Esforço |
|---|---|---|---|
| **P1** | Religiões e cismas (no Living World + camada/legenda) | **em aberto** | M |
| **P2** | Províncias (subdivisão por Dijkstra + fronteiras internas) | **em aberto** | S/M |
| ~~**P3**~~ | ~~Barra de escala cartográfica + régua interativa de distância~~ **FEITO (2026-12-01):** barra de escala (`scale-json-polish` 17/17) + régua interativa multi-segmento com tempo de viagem a pé/cavalo/navio (`M` / `#measureBtn` / `#measureHud`, `onda3-ruler-heightmap` 11/11) | **feito** | — |
| **P4** | Máscaras por camada | **em aberto** | M |
| **P5** | Grupos de camadas | **em aberto** | S |
| **P6** | Copy/paste entre mapas (ou galeria multi-mapa em IndexedDB) | **em aberto** | S/M |
| ~~**P7**~~ | ~~Importar heightmap (fecha o ciclo com `Export Heightmap` do Living World)~~ **FEITO (2026-12-01):** `#importHeightInput` na aba Cena esculpe `landMask`, biomas por elevação, prateleira costeira e relevo 3D (`LW_WORLD.height`), com Undo completo (`onda3-ruler-heightmap` 11/11) | **feito** | — |
| ~~**P8**~~ | ~~Pincel de grupo (espalhar árvores arrastando)~~ **FEITO** (`Place: many` em `stamp-place` 8/8) | **feito** | — |

Sem prioridade (em aberto): rotas marítimas, névoa de guerra, linha do tempo no mapa, nomeação assistida, exportação SVG, presets de mundo, camada de notas.
~~Modo apresentação~~ **FEITO em 2026-12-01** (Onda 2: tecla `F` / `#zenBtn` / `#zenExitBtn` / `Esc`, `onda2-canvas-ux` 19/19).

---

## 6. Perguntas antigas, respondidas agora

Três dúvidas ficaram abertas em sessões anteriores. Fui conferir no código:

| Pergunta | Resposta |
|---|---|
| O `detect` está no build? | **Não existe mais.** Nenhuma ocorrência em `src/`. Questão morta. |
| Aceitar `tiny-text`? | **Não existe.** Nenhuma ocorrência. Questão morta. |
| Criar `tools/DEBUG.md`? | **Não vale.** `PENDENCIAS.md` (este arquivo) cobre o papel; um `DEBUG.md` seria uma segunda lista para dessincronizar. |

---

## 7. A ordem — analisada como uma lista só

A ordem não mora mais aqui: mora em **`ORDEM.md`**, escrito em 2026-11-29 depois
de ler os cinco documentos em aberto (`PENDENCIAS.md`, `INKARNATE.md` §8,
`OBJETIVO.md`, `COVERAGE.md`, `docs/arquivo/`) juntos. Antes havia uma fila em
cada um, e elas não conversavam.

O resumo, para quem só quer saber o começo:

1. **H3** — aposentar o `make_hero.py`, que escreve num arquivo que o app hoje
   produz. (10 min)
2. **D13** — subir o teto de tempo de `plates`/`doors`/`panel` para o pior caso
   medido com margem, ou aceitar que a bateria nunca fecha limpa numa passada.
3. **H1** — `id` estável por objeto. **É o que destrava o painel**: hoje a
   referência é o índice do array, e `Bring to front`/`Send to back` mudam o
   índice de todo mundo.
4. **INK6a/b/c** — `locked` e `name` por objeto, e os dois verbos no menu de
   contexto.
5. **INK1/INK2** — o painel de objetos, com busca e clique-para-selecionar.
6. **INK2c, INK3, INK4, INK5** — catálogo e leitura do painel (paralelo ao 3–5,
   não toca em `S.objects`).

Cada aresta do grafo, com o motivo, está em `ORDEM.md` §2.

## 8. O que está fechado e não volta para a lista

Registrado para não ser rediscutido:

- Lote A (`c695b4c`): histórico com camada, rios/estradas/linhas/formas
  apagáveis, Grid como ferramenta, margem do mar no gerador rápido.
- Lote B (`953b05e`): Scale move a estampa, histórico expansível com posição e
  tamanho por colocação, margem do mar no Living World, brasões atravessam a
  porta para uma banda própria, Select com caixa e Shift+clique, curva de
  assentamentos (5 capitais / 1–2 cidades / ~6 towns / 10 vilas / 12–13 aldeias).
- Acessibilidade AA nas três telas (27 verificações, varredura de contraste no
  DOM com `contrastSweep`).
- Pacote de arte em aguada, 52/52 estampas, duas resoluções, fallback para o kit.
- **A1 (2026-11-27):** o editor funciona de 360×640 a 1440×900 — dock inferior,
  gaveta de ferramentas, gaveta de opções, pinch-zoom, pan de um dedo. Travado
  pela suíte `responsive` (29 verificações), que também exige que o desktop não
  tenha mudado um pixel.
- **C1 (2026-11-27):** a home não trava — as placas geram em worker, com cache e
  caminho de volta para `file://`. Travado pela suíte `plates` (12 verificações).
- Fontes Cinzel + IM Fell English embutidas; paleta e molduras duplas.
- **Auditoria + Onda 1 + Onda 2 + Pranchas Fixas + Exportação Living World (2026-12-01):**
  - Barra de escala cartográfica (`P3` parte 1), `Load JSON` + persistência completa de moldura/escala (`scale-json-polish` 17/17).
  - Controles em ouro antigo, contraste AA/AAA nas 3 telas, gaveta mobile de `Povos` e ações do Living World, PT-BR completo em hints/atalhos/biomas/traços.
  - Histórico incremental com cache de camadas de pixel, `#overlayCanvas` com prévia fantasma de estampa, gizmo direto de escala/rotação no canvas e Modo Apresentação (`F`/`Esc`) (`onda2-canvas-ux` 19/19).
  - 6 estilos realmente distintos no gerador + 6 pranchas fixas pré-renderizadas (`tools/make_plates.py` → `assets/plates/`) mantendo edição completa ao clicar.
  - Exportação estilizada em PNG (`1600×1000`) de **Povos**, **Reinos**, **História** e **Mapa Final** no Living World (`lwExportStyledMap`).
- **Onda 3 parte 2 + CI determinístico (2026-12-02):**
  - Exportar/Importar **Pacotes de Estampas Customizadas** (`realmforge-stamp-pack` v1) e **Presets de Estilo** (`realmforge-style-preset` v1 com paleta customizada e Undo/Redo completo), localizados em EN + PT-BR.
  - Colocação cartográfica de rótulos em `lwToEditor()` (`placeLwEditorLabels`) com **0 sobreposições** em ilhas pequenas e continentes (`onda3-packs-labels` 16/16).
  - Build determinístico de fontes em `tools/build.py` (hash por conteúdo SHA-1) e CI em `.github/workflows/ci.yml` executando build check + `cartographer-user` + `onda3-ruler-heightmap` + `onda3-packs-labels`.

- **Funções descartadas definitivamente (não voltam para a lista):**
  - Grade de Bolhas ("Bubble"), botão "Desenhar Herói" na home e **Mapa de Altura** (Importar/Exportar Heightmap) foram descartados a pedido do usuário. Não precisam mais ser mencionados na documentação ou no planejamento, salvo se o código inativo gerar algum bug.

---

## 9. Feedback de usuário (2026-12-03) — análise e plano

Sete pontos vindos de um teste com usuário real. Cada um foi checado no código
antes de virar item; a coluna **Veredito** diz se é defeito, lacuna ou se a
decisão atual se justifica. Esforço: P ≤ 1 h · M ≤ meio dia · G > 1 dia.

| ID | Ponto | Veredito | Esforço | Prioridade |
|---|---|---|---|---|
| FB1 | Rosa dos ventos não reposicionável | **FEITO (2026-12-03):** sliders X/Y, botão "Mover no mapa" (qualquer ferramenta), cursor de mão no anel e checkbox "Posição livre (fora da moldura)" | P→M | Alta |
| FB2 | Mistura de idiomas | **FEITO parcial (2026-12-03):** traduzidas as 10 mensagens de progresso do Living World, `lwThemeRealm`/`lwThemePlace` em PT-BR e o modal de Ajuda (e removida `#skillsSection` em EN). Resta opcional: suíte `no-english-in-pt` | M | Alta |
| FB3 | Critério dos nomes inventados | **Etapa 1 FEITA (2026-12-03):** corrigida repetição de radical/eco em `ptName` e sílabas repetidas em `lwRandName`, assinatura fonética por cultura em PT (`PT_CULTURES`) e explicação do critério no modal de Ajuda. Etapa 2 opcional: seletor de estilo de nomes e travar nome ao regenerar | M | Média |
| FB4 | Abas Habilidades / Ajuda / Autoteste | **FEITO (2026-12-03):** só Ajuda na home; links "Feito com" / "Diagnóstico" no rodapé e seção técnica `#skillsSection` removidos da visão do usuário | P | Alta |
| FB5 | Nº de continentes ≠ valor digitado | **FEITO (2026-12-03):** rótulo "Placas tectônicas" + "Continentes: N" no resumo + seletor "Continentes alvo" (Automático ou 1–6) que semeia K placas continentais espaçadas | P + G | Alta |
| FB6 | Descrever o continente em texto | **FEITO v1 (2026-12-03):** painel "Descrever seu mundo (beta)" no Living World com vocabulário offline PT/EN, máscaras de forma (C, anel, gêmeos, arquipélago, continente), relevo/clima direcional, chips visíveis e **Opção A** (chave gratuita opcional de Gemini / Groq / OpenRouter salva só no `localStorage`, com fallback automático para regras offline) | G | Média |
| FB7 | Abrir mapa externo para editar | **FEITO (2026-12-03):** "Abrir mapa externo" na aba Cena com modo Decalque (opacidade, liga/desliga, fora da exportação por padrão) e modo Extrair terra (limiar mar/terra, inverter, Undo) | M | Média |

### FB1 — Posicionar a rosa livremente
- **Diagnóstico:** `compassHit()` (`src/interaction.js`) só aceita o arrasto no *anel*
  (0,62–1,18 do raio). O miolo é do mapa, de propósito (um navio sob a rosa tem de
  continuar selecionável). Não há cursor de "mão" nem alça visível, então o
  usuário não sabe que dá para arrastar. Além disso `compassState()` prende a rosa
  à janela do mapa.
- **Correção proposta:**
  1. Cursor `grab` ao passar sobre o anel e um anel tracejado dourado quando a
     rosa está em foco; toast de dica na primeira vez.
  2. Alça explícita (ponto dourado) no centro, sempre acionável.
  3. Campos X/Y no painel da rosa (além de tamanho/rotação) e botão
     "Clicar no mapa para posicionar".
  4. Opção "Posição livre" que afrouxa o *clamp* até a borda do canvas.
  5. Teste de ponteiro (mouse + toque) na suíte `cartographer-user`.

### FB2 — Mistura de idiomas
- **Diagnóstico (confirmado no código):** o modal "Skills Necessary, Applied" e os
  cartões "Sprite Creation Skills" estão em inglês fixo, sem `data-i18n`; as
  mensagens de progresso do Living World (`status('Stage 5/9, Rivers & lakes…')`)
  são em inglês; mundos em PT usam `ptName()`, mas `lwThemeRealm/lwThemePlace`
  (palavras do tema) e nomes de categorias/estampas **precisam ser auditados**.
- **Correção proposta:** (1) traduzir/remover os textos acima; (2) nova suíte
  `no-english-in-pt`: abre as 3 telas com `?lang=pt` e falha se achar palavras de
  uma lista de termos ingleses comuns fora de `code`/nomes próprios; (3) opção de
  idioma única e persistente (hoje há seletor na home e no editor).

### FB3 — Critério dos nomes
- **Como funciona hoje:** o nome é **fonético, não semântico**. Em EN: 2–3 sílabas
  (72 % do pool do *tema*, 28 % da *língua da cultura*) + sufixo (60 % do tema).
  Em PT: `ptName()` monta radical + terminação. O título da home vem de `rfTitle(seed)`.
  Tudo é determinístico: mesma seed, mesmos nomes (é o que faz o código `RF2-…`
  reproduzir o mapa — **manter**).
- **Por que estranha:** o nome não tem relação com a geografia (o "Vale de X" não
  está num vale) e a saída dos testes mostra o defeito real **"Odemirodemiro"**
  (radical repetido, `lang.js`).
- **Correção proposta:** (1) travar repetição de radical em `ptName`; (2) cada
  cultura ganha uma "assinatura" (sílabas + terminações próprias), para os nomes de
  um povo se parecerem entre si; (3) tipo geográfico → substantivo
  (rio/serra/baía/ilha), pelo bioma/relevo real; (4) seletor "Estilo de nomes"
  (Medieval PT, Fantasia, Nórdico…); (5) tooltip/Ajuda explicando o critério;
  (6) renomear e **travar** um nome sem perdê-lo ao regenerar.

### FB4 — Habilidades / Ajuda / Autoteste
- **Justificativa por aba:** *Autoteste* é ferramenta de desenvolvedor; *Habilidades*
  é bastidor de como o app foi feito (cita "skills" internas). Nenhuma das duas serve
  ao usuário final. Só *Ajuda* tem valor.
- **Correção proposta:** manter **Ajuda** como ícone `?` discreto (já existe o
  atalho `?`); mover Habilidades para um link "Sobre/Créditos" no rodapé, reescrito
  em linguagem de usuário; esconder Autoteste atrás de `?debug=1` ou dentro da Ajuda.
  Atualizar `lang-test` e `a11y`, que citam esses botões.

### FB5 — "Continentes" que não obedece
- **Diagnóstico (confirmado):** o controle `#lwPlates` (6–30) está rotulado
  "Continentes", mas é o número de **placas tectônicas**. 40 % delas são oceânicas
  e a cobertura de terra (`#lwLand`) decide quanto fica emerso; o nº de continentes
  é *resultado*, não entrada. O usuário tem razão: o rótulo promete o que o código
  não entrega.
- **Correção em duas etapas:**
  1. *(P, imediato)* renomear para "Placas tectônicas" (+ dica) e mostrar na
     síntese "N continentes detectados" (componentes conexos de terra acima de
     um limite).
  2. *(G)* controle real **"Continentes: 1–8"**: sementear N placas continentais
     grandes e o resto oceânico, medir os continentes resultantes e reajustar a
     semente até bater (com limite de tentativas). Definir "continente" =
     massa de terra ≥ X % da terra total, senão ilhas bagunçam a contagem.

### FB6 — Descrever o continente em texto
- **Resposta:** dá, **sem IA e sem rede** (respeita o princípio 100 % offline): um
  campo "Descreva seu mundo" com um vocabulário de ~40 termos PT/EN
  ("arquipélago", "um grande continente em forma de C", "montanhoso ao norte",
  "deserto ao sul", "frio", "3 reinos", "rios longos") que vira parâmetros.
- **Transparência:** os termos entendidos aparecem como *chips* editáveis antes de
  gerar, para o usuário ver como foi interpretado (evita repetir o problema do FB5).
- **Pré-requisitos no gerador:** máscara de forma (C, anel, arquipélago) e
  gradientes direcionais de clima/relevo — hoje só há placas + sliders.
- **Fora de escopo agora:** LLM com chave própria do usuário (quebra o "offline").

### FB7 — Abrir mapa externo
- **Implementado (2026-12-03):** "Abrir mapa externo" na aba Cena com dois modos:
  (a) **Decalque** — a imagem vira camada de referência sobre o mapa com opacidade ajustável e fora da exportação por padrão;
  (b) **Extrair terra** — converte a imagem em máscara editável de terra/mar com limiar ajustável, opção Inverter e Undo completo.
  Formatos de outros programas (ex.: Azgaar) ficam para depois.

### Ordem sugerida
FB4 → FB5 (etapa 1) → FB1 → FB2 → FB3 → FB7 → FB6 → FB5 (etapa 2).
Primeiro o que é barato e muda a primeira impressão; por último o que mexe no
gerador.

### FB6 — Atualização (2026-12-03): IA gratuita é possível
O objetivo de longo prazo **deixou de ser 100 % offline**, então a IA entra como
camada *opcional*: o modo por regras continua como padrão e como fallback.
Como o site é estático (GitHub Pages) **não há onde guardar uma chave secreta**;
a chave não pode ir no JavaScript. Opções:

| Opção | Custo | Prós | Contras |
|---|---|---|---|
| **A. Chave do próprio usuário** (Gemini API / AI Studio, Groq, OpenRouter) | Grátis dentro do limite do usuário | Zero infraestrutura; nenhuma chave nossa exposta; dados vão direto ao provedor | Usuário precisa criar uma chave; limites mudam (Groq reduz para 10 req/min e 100/dia em 14/12/2026; OpenRouter `:free` ≈ 50/dia; Gemini free ≈ 10 req/min — não confirmado pelo Google) |
| **B. Proxy nosso** (Cloudflare Worker + chave nossa) | Grátis em volume baixo | Experiência sem fricção | Precisamos hospedar, limitar abuso e arcar com cota; sai do "sem servidor" |
| **C. IA no navegador** (Prompt API / Gemini Nano; WebLLM) | Grátis | Privado, sem chave | Chrome-only e exige hardware; a API web ainda é restrita (estável em extensões); modelos pequenos erram JSON |

**Recomendação:** começar pela **A** (Gemini como padrão, Groq/OpenRouter como
alternativas) e deixar **B** para depois, se houver demanda. A IA **não desenha o
mapa**: ela converte o texto em um JSON de parâmetros validado (continentes, forma,
clima, relevo, reinos, tema), que o gerador já sabe consumir. O usuário vê os
parâmetros como chips editáveis antes de gerar. Sem chave ou sem rede, cai no
vocabulário por regras. Pré-requisito continua o mesmo: máscara de forma e
gradientes direcionais no gerador, e o controle real de continentes (FB5 etapa 2).
