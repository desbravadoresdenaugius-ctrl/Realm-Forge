# Etapa E — o mapa gerado, medido contra a referência

A etapa E existe por uma decisão de produto: **o hero da home é desenhado pelo
aplicativo**, não é ilustração de vitrine. Isso transformou "o mapa tem que ser
bonito" em "o mapa tem que se parecer com `assets/reference-map.jpg`", e
transformou o adjetivo em número.

Este documento é o placar. Cada linha foi medida na saída renderizada, não lida
do código. O histórico das tentativas, com os becos sem saída, está em
`tools/worklog-E.md`; o que falta está em `PENDENCIAS.md`.

---

## O placar

`assets/reference-map.jpg` (1408×768) contra `assets/hero-map.jpg` (1400×900,
seed 8811, estilo fantasy). Comparação visual em
`tests/results/e6-comparacao.png`.

| Medida | Referência | Antes da etapa E | Hoje | Estado |
|---|---|---|---|---|
| luminância da folha p25 / p50 / p75 | 91 / 122 / 148 | 56 / 68 / 78 | **112 / 133 / 150** | 🟢 |
| faixa tonal (p75−p25) | 57 | 22 | **38** | 🟢 |
| mar aberto, luminância | 121 | 64 | **105** | 🟡 −16 |
| terra, luminância | 135 | 68 | **138** | 🟢 |
| banda de papel na margem | 32 px (2,3% da largura) | 8 px, sem papel | **34 px (3,8%)** | 🟢 |
| regra escura na borda da margem | lum 57 | 1,4–75 (sem margem) | **46** | 🟢 |
| papel na margem (lum externo / interno) | 253 / 180 | — | **174 / 169** | 🟡 arte do papel |
| dourado na rosa dos ventos | 15,0% da caixa | 0,4% (disco creme) | **19,6%** | 🟢 |
| desvio tonal da rosa | 47,3 | 13,3 | **40,2** | 🟢 |
| largura da rosa | ~20% da folha | 8,5% | **17,6%** | 🟢 |
| dourado na caixa de canto | 43,6% | 16,0% | **35,0%** | 🟡 D10 |
| textura do mar (sd local, 24 px) | 12,1 | — | **2,4** | 🔴 D11 |
| textura da terra (sd local, 24 px) | 16,8 | — | **10,1** | 🟡 D11 |
| dourado na folha inteira | 18,5% | 9,9% | **15,5%** | 🟡 −3 pp |
| plano mantém a cor sob o relevo | — | 50% | **87%** | 🟢 |

O −3 pp do dourado não é falta de ornamento: é **distribuição**. Numa grade 6×4
sobre a folha, a referência tem dourado espalhado pelo interior (11–28% em quase
toda célula — grifos, barcos, detalhes), e nós temos a rosa concentrando 51,5%
numa célula só e o resto entre 2% e 16%. Fechar isso é povoar o mapa, não
engordar a moldura — é o E2/E5.

Legenda: 🟢 dentro de ~15% da referência · 🟡 desvio conhecido, com causa
registrada · 🔴 falta um fator de cinco, é trabalho de arte.

---

## O que funciona bem, e por quê

### A folha de papel e a moldura (`1bb1149`, `9ef9ab5`)

O mapa é **impresso numa folha**: papel primeiro, o desenho recortado na janela
interna, as regras e o ornamento por cima da borda do recorte. Sem esse recorte o
mar escorria pela margem e a moldura lia como figura colada num fundo, não como
carta impressa. A banda de papel hoje tem 34 px, contra 32 px da referência.

Quatro modelos de moldura, um deles `none` — o pedido de "opcional" era
literalmente isso, e `none` tem faixa zero e o mar indo até a borda:

| modelo | faixa | papel (lum) | filete (lum) | ornamento |
|---|---|---|---|---|
| gold | 17 px | 171 | 46 | volutas de acanto |
| ink | 9 px | 226 | 57 | traço |
| plate | 22 px | 231 | 75 | filete duplo |
| none | 0 px | — | — | — |

**A cantoneira** levou três tentativas medidas. A primeira era um colchete fino
com um arco escuro do dobro da espessura do ouro, e lia como traço quebrado. A
segunda virou mancha arredondada (32,7% de dourado). A terceira — hastes ao longo
da orla, voluta principal no canto, folhas penduradas, medalhão no coração — deu
**35,0%** de dourado na caixa de canto, medindo em proporção igual à referência
(10,6% da largura, não uma caixa fixa de 150 px, que na nossa folha representa o
dobro da área). O que sobra de diferença é **figura, não parâmetro**: eles pintam
grifos, nós desenhamos geometria (D10).

### A rosa dos ventos e os rumos (`1bb1149`, `9ef9ab5`)

A rosa é opaca, dourada e desenhada em 4 famílias de pontas com proporções lidas
do recorte da referência: cardeais alcançam o anel, ordinais ~0,78,
intercardinais ~0,55, quartos ~0,34. As 32 linhas de rumo ficam **dentro** do
recorte da cartografia — fora dele, vazavam na margem do papel.

Ela é **manipulável**: tamanho (3–20%), rotação (±180°), posição por arrasto e um
botão que procura mar aberto em oito direções ao redor do centro. Três defeitos
só apareceram porque foram medidos, e os três estão documentados no código:

1. `compassState()` calculava o limite com `r` em fração e comparava com pixels —
   o limite virava ~0 e a rosa era presa a 46 px da borda em vez de 389.
2. O limite só existia onde a rosa é pintada; o estado guardava `x = 3.0` depois
   de um arrasto absurdo, e todo outro leitor lia outra coisa.
3. O teste de acerto estava **dentro** do ramo `if (tool === 'stamp')`: com
   Select ativo a rosa não se movia — exatamente a queixa "não posicionável".

### O relevo e a faixa tonal (`2ec5346`, `975a55a`)

O achado da etapa: **o relevo nunca desenhou relevo**. O buffer tem p05..p95 =
125..131 de 255, seis níveis de amplitude; e o `multiply` a 0,9 sobre um buffer
centrado em 128 cortava o terreno **plano** pela metade (149,153,89 → 91,92,51).
Dois defeitos que se escondiam: a escuridão era o alpha do passe, a ausência de
relevo era a amplitude.

A correção separa as duas coisas. `reliefBuffer()` renormaliza o buffer uma vez —
ganho 9× em torno do neutro — e monta uma máscara em que plano fica em
`RELIEF_BASE` (90%) do próprio terreno, a encosta na sombra vai a 80%, a encosta
na luz vai a 100%.

Três tentativas erradas antes, todas registradas como aviso no código:
`overlay` a 1,0 **apagou** o relevo (sobre 6 níveis de amplitude ele devolve
quase o próprio terreno); base 1,0 deixou o buffer inteiro em 255 (máscara branca
é a identidade de um multiply); e as duas rampas estavam invertidas — o mapa era
iluminado do sudeste com a luz desenhada a noroeste.

Somado a isso, a paleta foi movida para os valores **medidos** (mar teal
91/136/119 em vez de navy; terra oliva 148/136/94 em vez de verde-gramado), a
vinheta do mar deixou de ser preta 0,28, e o envelhecimento passou a ser textura
de média branca em vez de um veio azul permanente de 11%.

### Um nome para a tinta (`975a55a`, E1d)

`#2b2118` estava colado em **41 lugares** em seis arquivos. Virou `INK`,
`INK_RGB` e `ink(alpha)`. Nenhum pixel mudou — o que mudou é que a próxima vez
que a tinta tiver de se mexer (e o E6 mexeu em todas as outras cores) tem um
lugar só.

### O que sustenta tudo: as suítes medidas

**30 suítes, 542 verificações**, todas verdes, mais um teste que roda dentro do
app (11 verificações). As contagens em `TESTING.md` são geradas por
`tools/test_table.py`, que roda cada suíte e lê o resumo que ela mesma imprime —
não há total escrito à mão em lugar nenhum, porque quando havia, ele mentia.

As suítes da etapa E, e o que cada uma existe para impedir:

- **`cartography-test.mjs`** (10) — a folha, a regra, a rosa e os rumos, medidos
  em pixel na saída. Foi ele que pegou a caixa de amostragem da rosa presa em
  `0.74/0.68` depois que a rosa passou a ser móvel: o dourado "caiu" de 16,6%
  para 13,9% sem que nada na rosa tivesse mudado.
- **`frame-test.mjs`** (18) — a moldura como opcional de verdade, os quatro
  modelos **diferentes entre si** (largura, papel e filete medidos), a rosa
  obedecendo aos três controles, e o rótulo reescrito pelos dois caminhos.
- **`tone-test.mjs`** (7) — a faixa tonal da folha, o mar, a terra e o relevo
  centrado. Existe porque **todas as outras suítes estavam verdes enquanto o
  mapa estava em 56/68/78 de luminância**: elas checam o que o código pretende
  (uma banda de papel, uma rosa dourada, um grão de grama) e nenhuma checava se
  a folha inteira tem a faixa tonal da referência.
- **`terrain-color-test.mjs`** (25) — a paleta de fábrica e a cor livre. Um
  check dele fixava `#7fae4c` como "cor de fábrica"; com o E6 a cor mudou de
  propósito, e o check passou a fixar a cor de hoje **com o motivo escrito**,
  porque o que ele guarda é que pintura personalizada não vaza para a paleta —
  não um hex.

---

## Os três erros de método que a etapa ensinou

1. **Medida certa, caixa errada.** A rosa media 13,9% de dourado porque a caixa
   de amostragem estava onde a rosa *costumava* estar. Teste que mede um objeto
   móvel tem que perguntar onde ele está.
2. **Um pixel não é uma amostra.** O check do relevo dizia 126% porque o ponto
   sorteado caiu sobre um carimbo. Virou média de uma área de 9 px, num ponto
   plano **encontrado** no buffer, não escolhido a dedo.
3. **Medida que aprova o que o olho reprova.** O grão de terra do E1b subiu o
   desvio local de 10,1 para 17,1 e virou papel de parede de ladrilho repetido.
   Desde então toda mudança visual é julgada em imagem **e** em número.

---

## Etapa E7 — a textura do mar, medida por banda

### O placar, com o mesmo instrumento dos dois lados

| banda | referência | antes do E7 | depois do E7 | razão |
|---|---|---|---|---|
| fino (<3 px) — dente do papel | 6,17 | 1,70 | **4,74** | 0,77 |
| médio (3–12 px) — marcas de onda | 6,56 | 1,44 | **6,60** | **1,01** |
| largo (12–40 px) — borrão de aquarela | 6,20 | 2,85 | **3,42** | 0,55 |
| luminância do mar | 119,4 | 107,3 | **119,1** | — |

O **médio bateu exato**. O fino chegou a 77% partindo de 28%. O largo é o que falta.

### Três erros de método que custaram a etapa

**1. Medir o mar como um número só.** A métrica agregada dizia "sem textura" e a etapa E1a
concluiu "não é grão". Era metade verdade: a referência não tem ruído branco por pixel, mas
tem grão **correlacionado** em 2–3 px. A decomposição por banda, com o **mesmo código** nos
dois arquivos, é o que revela isso. Um número único esconde qual das três texturas falta.

**2. A máscara de mar não era a mesma dos dois lados.** A erosão de 25 px deixa 16 310 px
na referência e 108 688 px na nossa — a referência tem o mar **fragmentado** por marcas de
onda e grão, então a erosão morfológica por conectividade come a amostra inteira. Comparar
5,92 com 1,47 nessas condições é comparar duas populações diferentes. Com distância ao
contorno (20 px) e abertura 5×5, as duas amostras ficam comparáveis: **4 335 px da referência
contra 76 348 da nossa**, e os números citados acima usam essa máscara.

**3. `vnoise` e `fbm2` não devolvem campos centrados em 0,5.** Medido: `vnoise` sobre o tile
dá média **0,25** (faixa 0,03–0,46); `fbm2` sobre o campo do wash dá média **0,232** (faixa
0,099–0,497). Toda máscara montada com `(n - 0.5)` era **inteiramente negativa** e o `clamp`
zerava. Consequências medidas: a granulação escureceu o mar de 105 para 75 sem textura
visível; e `paintWashField()` — escrita no E7 e **esquecida sem chamada** — desenhava zero
pixels mesmo depois de ligada, o que fez três rodadas de ajuste de alpha moverem a banda
larga em exatamente 0,00. As duas funções agora normalizam pelo próprio campo medido.

### O que ficou no código

- `waterGrainTexture()` — tile 384×384, 3 oitavas (`f` 0,18 / 0,36 / 0,72 → comprimentos
  5,5 / 2,8 / 1,4 px, todas dentro ou abaixo da banda fina), normalizado pela média medida
  (`GRAIN_MEAN = 0.25`, `GRAIN_GAIN = 700`), aplicado com `soft-light` α 0,60.
- `paintWashField()` — campo fbm em 1/16 de resolução, ampliado com
  `imageSmoothingQuality='high'`, normalizado pela faixa medida do campo; tinta escura 190
  e pálida 110. **Ligado** em `paintWater()`, logo depois do gradiente.
- Paleta do mar um degrau acima (`#9ac9bf` / `#5a9691` / `#356a72`): com a textura no lugar,
  o mar estava em 106–110 contra os 121 da referência, e o resto da diferença era paleta,
  não passagem de escurecimento (medido: sem o envelhecimento o mar ia só a 113).

### O que não bateu, e por quê

- **Largo em 3,42 contra 6,20.** O wash desenha borrão visível a 1:1, mas o campo fbm em
  1/16 tem estrutura suave demais para a banda 12–40 px na amostra de mar aberto. O wash
  forte o bastante para mover o número (tinta 255) deixava o mar leitoso — medido e olhado.
  A justificativa de mexer mais no wash **não** é o número: é o olho a 1:1.
- **Fino em 4,74 contra 6,17.** Subir o ganho move fino e médio **juntos** (é ruído: espectro
  chato). Gain 780 dava fino 5,22 e médio 7,26; gain 700 dá 4,74 e 6,60. O médio bateu
  primeiro porque é o que a referência tem mais definido.
- **A suíte `texture-test.mjs` não compara com os valores da referência.** O instrumento JS
  dela mede cerca de 2,5× o Python na mesma imagem, e a causa não foi encontrada. Em vez de
  afrouxar o limite e fingir, a suíte pina o que é verdadeiro **no próprio instrumento**:
  textura existe (era 0,0 no início da etapa), existe nas três bandas, a máscara é neutra,
  a luminância está na faixa e a textura não virou sujeira. Registrado em PENDENCIAS.


## O que não está pronto

- **D11 — a textura do mar.** A referência tem desvio local de **12,1** em
  janelas de 24 px no mar aberto; o nosso tem **2,4**. Não é grão (o E1a provou
  que não é grão: grão em mar lê como sujeira de scanner). É **mancha tonal larga
  de aquarela**. As manchas foram de 44 para 150 e o mar saiu de 1,8 para 2,4 —
  ainda falta um fator de cinco. É o item de maior impacto visual que resta.
- **D10 — a cantoneira tem a densidade, não a figura.** 35,0% contra 43,6%. Para
  fechar, é preciso desenhar a criatura, não ajustar parâmetro. Depende do E5.
- **O mar em 105 contra 121.** Os 16 níveis que restam vêm da vinheta de idade na
  borda (a amostra de mar aberto é, por construção, perto da margem).
- **E2 — vida no mar** e **E5 — estampas desenhadas por código**, os dois itens
  aditivos da etapa que ainda não começaram.
