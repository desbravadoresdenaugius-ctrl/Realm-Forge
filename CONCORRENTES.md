# Concorrentes — o que eles têm, o que nós temos, o que falta

Comparação feita em 2026-11-23 contra os quatro nomes que aparecem em toda lista de
"melhor gerador de mapa de fantasia": **Inkarnate**, **Wonderdraft**, **Azgaar's
Fantasy Map Generator** e **DungeonFog**. As fontes estão no fim.

A regra deste documento: **a coluna "temos?" não é opinião**, é o resultado de uma
varredura no app (`setTool` em cada ferramenta, inspeção do DOM e do estado). Onde
eu não verifiquei, está escrito "não verificado" e não "não temos".

---

## 1. A tabela

| Recurso | Inkarnate | Wonderdraft | Azgaar | Nós | Temos? |
|---|---|---|---|---|---|
| Pintar terreno com pincel | sim | sim | sim | ferramenta Brush | **sim** |
| Carimbar arte (stamps) | sim, o forte deles | sim, o forte deles | limitado | 52 estampas, 7 categorias, busca | **sim** |
| Camadas com ordem | sim | sim | sim | 10 camadas, ordem, trava | **sim** |
| Opacidade por camada | sim | sim | — | 0–100% por camada | **sim** |
| Modo de mesclagem por camada | sim | — | — | Normal, Multiply, Screen, Overlay, Darken | **sim** |
| Filtro por camada | — | parcial | — | 10 filtros (sépia, vinho, noite, blur…) | **sim** |
| Exportar PNG/JPG em alta | até 8K (Pro) | sim | sim | 2048 / 4096 / 6144 / 8000 | **sim** |
| Exportar vetor (SVG) | sim (Pro) | **sim**, é o diferencial | sim | — | **não** |
| Exportar código de compartilhamento | — | — | sim (seed) | share-code | **sim** |
| Salvar no navegador | conta | arquivo | navegador | localStorage + JSON | **sim** |
| Desfazer/refazer | sim | sim | sim | sim | **sim** |
| Gerar mundo procedural | **não** | parcial | **sim, o forte deles** | Living World + Randomize | **sim** |
| Nomes de lugares gerados | manual | manual | **sim** | rfTitle / rótulos por seed | **sim** |
| Simulação de história/culturas | — | — | **sim, o forte deles** | Living World (11 estágios) | **sim** |
| Brasões | — | assets | sim | heráldica por código | **sim** |
| Grade (quadrada/hex/balão) | sim | sim | sim, hex nativa | quadrada, diamante, hex, balão | **sim** |
| Rosa dos ventos | asset | asset | — | desenhada por código, móvel | **sim** |
| Molduras | assets | assets | — | 4 modelos, opcional | **sim** |
| Escala/zoom/pan | sim | sim | sim | sim, pinch em tablet | **sim** |
| Mapa de cidade/dungeon | **sim** | Dungeondraft (app à parte) | não | — | **não** |
| Fog of war / linha de visão | — | — | — | — | **não** (só DungeonFog) |
| VTT (roll20, Foundry) | — | — | — | — | **não** |
| Biblioteca de assets enorme | **sim, o forte deles** | **sim**, com mods | não | 52 estampas | **não** |
| Camadas de rótulo com estilo | sim | sim | sim | fonte, cor, tamanho | parcial |
| Curvas/linhas editáveis depois de criadas | sim | sim | sim | arrastar pontos | parcial |
| Um clique = mapa pronto | não | não | ≈ | **Draw a hero** | **sim, nosso diferencial** |

---

## 2. Leitura honesta

**Onde ganhamos de todos os quatro:** o mapa pronto em um clique. Inkarnate e
Wonderdraft são ferramentas de desenho — o resultado depende de horas de trabalho.
Azgaar gera, mas o visual é de diagrama e o usuário costuma redesenhar em outro
lugar. Nosso "Draw a hero" entrega uma folha acabada em ~5 s, e a mesma semente
reproduz o mesmo mundo.

**Onde perdemos feio:**

1. **Biblioteca de assets.** 52 estampas contra milhares. É o maior abismo e não se
   fecha com código — é produção de arte.
2. **Exportar vetor (SVG).** Wonderdraft vende isso como diferencial; Azgaar exporta.
   Nosso mapa é canvas, e SVG exigiria redesenhar o pipeline inteiro.
3. **Escala de mapa.** Nenhum dos nossos concorrentes diretos faz cidade ou dungeon
   no mesmo app (Inkarnate faz; Wonderdraft vende Dungeondraft à parte). Somos só
   mundo/região.

**Onde estamos no meio:** filtros de estampa (temos busca e 7 categorias — Azgaar
não tem nem isso) e rótulos (temos geração por seed, falta estilo por rótulo).

**Uma correção de método, registrada porque quase virou um erro grave:** a minha
primeira varredura disse "não temos opacidade, mesclagem nem filtro de camada" —
os três **já estavam implementados**. O que falhou foi o instrumento: eu procurava
`input[type=range][id*=opac]` no HTML escrito à mão, e o painel de camadas é
**gerado em JavaScript** (`buildLayers()`), então o seletor nunca casava. Uma
varredura que só olha o HTML estático dá falso negativo em tudo que é construído
em tempo de execução. A tabela acima foi corrigida lendo o gerador, não o DOM
inicial.

---

## 3. Lacunas que valem consertar, em ordem de custo/benefício

| # | Lacuna | Custo | Por que vale |
|---|---|---|---|
| 1 | ~~Filtro sem resultado não avisa~~ | **feito** | era um beco sem saída |
| 2 | ~~Pan abria o painel de estampas~~ | **feito** | 1 de 14 ferramentas abria a coisa errada |
| 3 | Estilo por rótulo (itálico, contorno, espaçamento) | baixo | hoje todo rótulo é Georgia, na mesma cor, com o mesmo alinhamento |
| 5 | Exportar SVG | **alto** | redesenho do pipeline; só vale se virar pedido real |
| 6 | Biblioteca de assets | **muito alto** | é produção de arte, não de código |
| 7 | Mapa de cidade/dungeon | **muito alto** | outro produto |

O item 3 se conecta com o `docs/arquivo/PROXIMOS-PASSOS.md` (E2: vida no mar, dourado
espalhado), porque opacidade de camada é o que permite afinar o peso visual sem
mexer no gerador.

---

## 4. Fontes

- [FantasyGen — 5 melhores geradores (2026)](https://fantasygen.net/blog/top-5-fantasy-map-generators-2025) — preços e limitações dos cinco
- [Worldmetrics — Top 10 fantasy map maker](https://worldmetrics.org/best/fantasy-map-maker-software/) — camadas, SVG, comparação de fluxo
- [Sprixen — Best Fantasy Map Makers 2026](https://sprixen.com/blog/best-fantasy-map-makers-2026) — tiers do Inkarnate, curva de aprendizado
- [Gitnux — Best Fantasy Map Making Software](https://gitnux.org/best/fantasy-map-making-software/) — cache de estampas, SVG do Wonderdraft
- [CharGen — Best DND Map Generators 2026](https://char-gen.com/blogs/best-dnd-map-generators-2026) — camadas do Azgaar, hex

> **Ressalva de método:** os números de preço e os nomes de recurso vêm das fontes
> acima, não de teste próprio. Onde a fonte não afirmava com clareza, a célula está
> vazia ("—") em vez de chutada.


---

## 5. O que as telas do Inkarnate mostraram (capturas do usuário, 2026-11-23)

Oito capturas do editor, analisadas uma a uma. O que **não** estava na documentação
pública e vale copiar:

### Padrão: o painel é uma pilha de blocos rotulados

Todo tool panel deles tem a mesma anatomia — título, preview grande, e depois
blocos com cabeçalho: **Scale / Rotation / Sublayer**, **Opacity / Shadow Type /
Blend Mode / Blur / Clip Mask**, **Place / Many / Auto**. Cada slider tem um campo
numérico colado nele. **Nós temos** os controles, mas espalhados e sem a cadência de
blocos — o deles ensina o que existe só pela lista.

### Padrão: barra de atalhos no rodapé, context-aware

`(shift)` `W/S` `Ctrl+(alt)` `+` `/` `Cycle Stamps` `Catalog F` — muda com a
ferramenta. **Não temos** isso; temos a linha de dica, que informa sem ensinar o
atalho.

### Padrão: menu de contexto no objeto

Botão direito numa estampa em 2026 deles: Select, Flip H, Flip V, Rename, Duplicate,
Copy, Lock Selection, Move (Move Up a Sublayer / Move Down / Move Up / Move Down /
Top / Bottom), Flatten, Delete. **Não temos menu de contexto nenhum.**

### Padrão: painel de Objetos com busca

Aba à direita listando cada objeto `Brown Mountain` com contagem, busca própria,
cadeado e alvo. **Não temos** lista de objetos — só a lista de camadas.

### Padrão: o catálogo mostra escala e tags

Cada miniatura carrega um número no canto (o tamanho em que foi desenhada: `9`,
`14`, `24`) e as tags em inglês no tooltip (`trees`, `winter`), com seções
colapsáveis e contagem por grupo (`Core (270)`, `Decorations (55 Assets)`).
**Não temos** nem escala nem tags; temos busca e categoria.

### Padrão: o cursor é um anel do tamanho do pincel

Círculo branco de borda fina seguindo o mouse, do tamanho exato do dab.
**Já temos** (`#brushCursor`).

### Gap medido por este exame

| Achado | Temos? | Custo |
|---|---|---|
| Place: many (arrastar uma fileira) | **feito nesta rodada** | — |
| Tilt por estampa (variedade de ângulo) | **feito nesta rodada** | — |
| Menu de contexto no objeto | **feito** | — |
| Lista de objetos com busca | não | médio |
| Escala e tags no catálogo | não | baixo |
| Barra de atalhos context-aware | não | baixo |
| Blocos rotulados no painel do tool | parcial | baixo |

Os dois primeiros foram implementados porque mudam **o resultado visual** — as
montanhas de uma fileira deixam de ser clones. Os outros quatro mudam a sensação
de editor, não o mapa; ficam na fila conforme o `docs/arquivo/PROXIMOS-PASSOS.md`.
