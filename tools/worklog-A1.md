# A1 — o editor em tela pequena

_Diário de trabalho. Começado em 2026-11-27, logo depois do C1._
_Regra da casa: cada passo é escrito aqui **antes** de ser codado e **medido**
depois. O que veio da conversa está marcado como "pedido"; o que veio de medir o
código está marcado como "medido em"._

---

## O pedido

Duas decisões do usuário (2026-11-27):

| | escolha |
|---|---|
| **Ferramentas em tela pequena** | **gaveta que sobe de baixo**: barra inferior com o nome da ferramenta ativa; tocar abre uma grade de ícones grandes por cima do canvas |
| **Painel de opções** | **gaveta lateral deslizante**: sai da borda direita quando chamado, canvas em tela cheia atrás |

Nada disso vale acima de 900 px — a decisão anterior (A1 aprovado) fixou o
ponto de corte: **abaixo de 900 px** o editor muda de forma.

---

## Diagnóstico — medido em `_a1.mjs`, 2026-11-27

O editor hoje é uma linha flex: `toolbar (60 px) | canvas (flex) | panel (302 px)`,
com um `@media(max-width:900px)` que só encolhe a toolbar para 52 e o panel para
250. Não há nada para tirar esses dois da linha. Resultado, em pixels:

| tela | toolbar | panel | canvas (elemento) | veredito |
|---|---|---|---|---|
| 1280×800 | 60 | 302 | 870×544 | ok |
| 1024×768 | 60 | 302 | 614×384 | apertado |
| 900×700 | 52 | 250 | 550×344 | apertado |
| 820×1180 | 52 | 250 | 470×294 | ruim |
| 768×1024 | 52 | 250 | 418×261 | ruim |
| 700×900 | 52 | 250 | 350×219 | ruim |
| **390×844** | 52 | 250 | **40×25** | inútil |
| **360×640** | 52 | 250 | **10×6** | inútil |

A linha de cima (topbar) não corta: ela **quebra** (`flex-wrap:wrap`). Mas quebra
em quatro linhas a 360 px, comendo **207 px de altura** antes do mapa começar.

**Achado que não estava no pedido e é o pior:** o canvas a 390 px tem 40×25 px,
e `#mapCanvas` tem `touch-action:none`. Ou seja, no celular **não existe área
onde o mapa responda**, e qualquer dedo na tela é capturado pelo `pointerdown`
do canvas mesmo assim. Não é "apertado": é um editor que não funciona.

**O que já ajuda:** `fitView()` escuta `resize` e reescala pela área disponível
(`min((wrapW-48)/W, (wrapH-48)/H)`), então quando o canvas ganha largura ele se
ajusta sozinho. Não preciso mexer em zoom.

---

## Desenho

### Abaixo de 900 px

```
┌────────────────────────────────────────────┐
│ topbar compacta: logo | nome | ↩ ↪ | ⋯ menu │  1 linha, 48 px
├────────────────────────────────────────────┤
│                                            │
│                 CANVAS                     │  tela cheia
│            (gaveta fechada)                │
│                                            │
├────────────────────────────────────────────┤
│ [ferramenta atual]           ⬚  ⚙  Exportar │  dock 52 px
└────────────────────────────────────────────┘
```

- **Dock inferior** (52 px): nome da ferramenta ativa (toca e abre a gaveta),
  grid de ferramentas, botão de opções, botão de exportar/menu.
- **Gaveta de ferramentas** (sobe de baixo, ~62% da altura): a **mesma** `.toolbar`
  de sempre, reordenada em grade de 4 colunas com ícones e nomes. Reusa os
  botões — nenhum `data-tool` novo, nenhum listener novo, zero risco de os
  testes de ferramenta quebrarem.
- **Gaveta de opções** (desliza da direita, 88% da largura): a **mesma** `.panel`,
  com um cabeçalho "Options" e o botão de fechar. As abas Tool/Map/Scene
  continuam como estão.
- **Véu** (backdrop): tocar fora fecha. `Esc` fecha. `aria-expanded` no botão.
- Topbar compacta: o que não cabe vai para um menu "⋯" (Randomize, Save, Load,
  Clear, Export PNG, ← Dashboard) — os mesmos botões, movidos de lugar por CSS,
  sem duplicar `id`.

### Acima de 900 px

Byte a byte o que existe hoje. Nenhum teste existente muda de comportamento.

### Como implementar sem duplicar nada

A tentação é criar uma toolbar nova e um panel novo para mobile. Isso duplica
`id`, duplica listeners, e os dois divergem na primeira semana. O caminho é
**um DOM, dois layouts**: `@media` move os mesmos elementos para posição fixa
quando a gaveta abre. Uma classe `body.small-ui` (posta por um `matchMedia` em
JS, porque parte dos gestos é JS) liga os comportamentos.

---

## Ordem dos passos

1. **Esqueleto**: `matchMedia('(max-width: 899px)')` → `body.small-ui`; dock
   inferior com o nome da ferramenta; gaveta de ferramentas em grade; gaveta de
   opções; véu; Esc; `aria-expanded`. *(medir: canvas ≥ 70% da largura e ≥ 55%
   da altura em 390×844, 360×640, 768×1024)*
2. **Topbar compacta** com o menu "⋯" — nada some sem um caminho de volta.
3. **Dedos**: `pointer` já é usado, mas conferir alvo de 44 px, `touch-action`,
   pinch-zoom de dois dedos (hoje só existe roda), e o `brushCursor` (não faz
   sentido no toque).
4. **Suíte nova `responsive-test`** com os três tamanhos; rodar a bateria inteira
   para provar que nada acima de 900 px mudou.

## Registro

- *(2026-11-27)* Diagnóstico acima concluído e medido; desenho aprovado pelo
  usuário em duas perguntas (gaveta inferior + gaveta lateral). Nada codado.

---

## Passo 1 — esqueleto (feito e medido, 2026-11-27)

`src/responsive.js` (novo, depois de `livingworld` na ordem) + CSS
`body.small-ui` + um punhado de elementos no template: o dock, o véu, o menu
"⋯" da topbar, e um `.top-actions` em volta dos botões da topbar (é o mesmo
botão, só embrulhado — nenhum id novo, nenhum listener novo).

**Medido** com `_a3.mjs` / `_a4.mjs`, sete tamanhos:

| tela | `small-ui` | canvas antes | canvas depois | % da tela |
|---|---|---|---|---|
| 1440×900 | não | 1030×644 | 1030×644 | 72% — **inalterado** |
| 1280×800 | não | 870×544 | 870×544 | 68% — inalterado |
| 1024×768 | não | 614×384 | 614×384 | 60% — inalterado |
| 900×700 | não | 550×344 | 550×344 | 61% — inalterado |
| 820×1180 | sim | 470×294 | **772×483** | 94% |
| 768×1024 | sim | 418×261 | **720×450** | 94% |
| 390×844 | sim | **40×25** | **374×234** | 96% de largura |
| 360×640 | sim | **10×6** | **344×215** | 96% de largura |

A altura do canvas em retrato não é espaço perdido: o mapa é 1600×1000 e o
`fitView` encaixa pela largura. Dá para girar o celular ou usar o pincel — o
que não dá é ter 40 px.

**Duas coisas que só apareceram nos screenshots:**

1. O dock escrevia "stamp" (o id interno, lido de `#statusTool`). Passou a ler
   `#paneToolName`, que é o nome que o painel já usa — "Stamps", "Land +". Uma
   ferramenta tem **um** nome.
2. O `wireDock()` rodava duas vezes (chamada direta + `DOMContentLoaded`) e
   ligava dois handlers no mesmo botão: o segundo fechava o que o primeiro abria,
   e a gaveta piscava fechada. Um guard `wireDock.done` resolveu. Esse é o tipo
   de bug que não aparece em `evaluate` de uma linha — apareceu porque o teste
   clicou como um dedo clica.

**Medido também:** `Esc` fecha; tocar no véu fecha; escolher uma ferramenta
fecha a gaveta de ferramentas sozinha e o dock passa a nomeá-la; a gaveta de
opções abre com botão de fechar próprio; nada de `scrollWidth > innerWidth` em
nenhum tamanho (nenhuma rolagem lateral); zero erros de console.

---

## Passo 2 e 3 — dedos e o quadro (2026-11-27)

**Uma decisão tomada com você, no meio do caminho.** O mapa é 1600×1000. Num
celular em retrato há três jeitos de encaixá-lo, e nenhum é grátis:

| enquadramento | o que aparece | o que custa |
|---|---|---|
| encaixar inteiro | mapa, título e compasso | 374×234 numa tela de 390×844 — 72% da altura é vazio |
| cobrir a tela | o mapa como se fosse a página | corta as laterais e o título cai sob o dock |
| ancorar no topo | o mapa grande, sem corte lateral | o título fica escondido atrás do dock |

Eu tinha escolhido "cobrir"; você escolheu **encaixar inteiro**. Feito — e a
consequência foi tratada em vez de escondida: com o mapa a 0.23, o pincel de
80 px cai em 19 px de tela, menor que o dedo que o cobre. No celular o padrão do
pincel virou **160 px de mapa ≈ 37 px de tela**, escrito nos três sliders que o
painel mostra (o número na tela é o número com que se pinta). Só vale enquanto
o valor ainda é o de fábrica: escolha sua nunca é sobrescrita.

**Toque — o que foi feito (medido em `_t1`…`_t4`, hoje na suíte `responsive`):**

- **pinch de dois dedos** funciona: 0.23 → 0.82 numa gesta de 80 px de vão. O
  `PointerEvent` não carrega os outros dedos, então a distância é guardada por
  `pointerId` conforme cada um chega.
- **um dedo move o mapa** e **um toque desenha**. A decisão sai no primeiro
  movimento, acima de 12 px (o dedo treme mais que o mouse). Se virou pan, o que
  o toque de partida já tinha escrito no mapa é **desfeito** — não com um `pop()`,
  mas voltando ao snapshot do topo do histórico, porque um `pop()` deixaria o
  histórico desalinhado do desenho.
- **o anel do pincel** não aparece sob o dedo: sem hover ele ficaria congelado
  no último toque, parecendo um segundo cursor.

**O bug de verdade que o teste de toque pegou:** o dedo que *começa* o gesto não
é sempre o que entrega os `pointermove` — o browser pode mandar os movimentos
com outro `pointerId`. A primeira versão decidia só no `pointermove` e deixava
um carimbo no mapa quando acontecia. Agora a decisão é tomada também no
`pointerup`, com a última posição vista.

**E o bug de CSS que o teste não pegaria:** a gaveta de opções ia até o fim da
tela e cobria o dock — o único caminho de volta para as ferramentas. Agora ela
para em `bottom: var(--dock-h)`.

## O que os testes exigem (e o que isso revelou)

A suíte `responsive` passou por 29 verificações: 8 tamanhos de 360×640 a
1440×900, as quatro gavetas (ferramentas, opções, ações, véu), Esc, foco de
volta, toque (carimbo, pan, pinch, anel) e — a linha que importa — **acima de
900 px nada mudou**: sem dock, sem véu, toolbar de 60 px à esquerda, panel de
302 px à direita, statusbar no lugar.

Duas coisas que só apareceram aqui:

1. **`fitView` precisava saber que o pano mudou.** Ele lê `wrap.clientWidth` e
   `clientHeight`; ao trocar de layout o tamanho muda e o zoom ficava com o
   número do layout antigo. Agora `applySmallUI()` re-chama `fitView()` quando a
   query muda.
2. **O retângulo do canvas pode ter coordenadas negativas** — com o mapa maior
   que a tela, `getBoundingClientRect()` começa fora da janela. O teste de toque
   passou a medir a interseção com a viewport, que é onde o dedo pode cair.

---

## Fechamento (2026-11-27)

**Estado: concluído.** Bateria **433/433 em 23 suítes** (a nova `responsive`
responde por 29), emendando o C1 sem uma única falha de comportamento.

**Arquivos que mudaram de forma:** `src/responsive.js` (novo), `src/style.css`
(seção `small screens`), `src/template.html` (dock, véu, `#topActions`,
`#lwDock`, ids nas duas colunas do Living World), `src/interaction.js` (pinch,
pan de um dedo, desfazer do gesto, `fitView` ciente do layout e do editor
escondido), `src/build-order.json`, `index.html` (gerado).

**Bugs meus, todos pegos por medição:**
1. dois handlers `click` no mesmo botão do dock — a gaveta abria e fechava no
   mesmo tique;
2. `#statusTool` mostrava o id interno (`stamp`) em vez do nome (`Stamps`);
3. a gaveta de opções cobria o dock — sem caminho de volta para as ferramentas;
4. `fitView()` calculando sobre um editor escondido: `clientWidth` 0, escala no
   piso, canvas virando um risco, e o self-test passando a dar PASS em tudo
   porque "Water painted" lia um canvas de 240 px;
5. `localStorage.clear()` em **toda** navegação, que apagou os saves que `fonts`
   e `layers` usam para provar persistência — passou a limpar só na primeira
   carga da aba.

**Uma dívida registrada:** o mapa encaixado inteiro num celular fica pequeno
(374×234 em 390×844) e o gesto de desenho é feito numa área de 37 px de pincel.
É a escolha do usuário e está certa para ver o mapa; quem for desenhar no
celular vai querer pinch para ampliar — que agora existe. O próximo passo
natural, se houver demanda, é uma opção "Cover / Fit" no painel Scene.
