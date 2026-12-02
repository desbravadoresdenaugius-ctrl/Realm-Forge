# Etapa E — a hero feita pelo aplicativo

_Decidido por você em 2026-11-23: **o hero é gerado pelo aplicativo**, não é
ilustração de vitrine._

A pergunta que abriu esta etapa foi "o que falta para chegarmos à hero original?".
A resposta curta: **nove camadas**, das quais o produto tem quatro. A resposta
útil: **metade das peças já existe e não é chamada**, e a diferença maior não é
resolução — é que a hero foi *desenhada* e o produto *cola*.

Este documento fixa o que vamos fazer, em que ordem, e como medir. O trabalho em
si está em `worklog-E.md`.

---

## O que a hero original tem, camada por camada

Levantado em 2026-11-23 recortando a imagem em regiões e ampliando cada uma
(`tests/results/e0-hero-anatomy.jpg`).

| # | Camada | Como a hero faz | O que o produto tem hoje | Estado |
|---|---|---|---|---|
| 1 | Massa de terra com biomas | mancha de aquarela, cor saturada variando por região | `generateWorld` + `TERRAINS`, textura de grão por bioma | **tem** |
| 2 | Grão de papel/aquarela sobre tudo | textura visível, irregular, sobre mar e terra | `parchmentTexture()` a **alpha 0.55 em multiply** sobre a cena inteira | **tem, fraco** |
| 3 | Hachura de costa e de rio | pincel seco paralelo à costa, mais denso na foz | costa é **um traço liso** de largura variável | **não tem** |
| 4 | Relevo desenhado | montanhas em perfil, uma a uma, com sombra a lápis | PNGs de `mountain`/`snowpeak` colados com sombra | **não tem** |
| 5 | Cidades como ilustração | conjunto de telhados, torres, muralha | um PNG de castelo por cidade | **não tem** |
| 6 | Vida no mar | navios, serpentes, polvos, baleias, pássaros | estampas `ship`, `dragon`, `seamonster`, `whirlpool` **no disco e nunca usadas** | **pronto para ligar** |
| 7 | Rosas dos ventos e linhas de rumo | 32 raios saindo de dois centros, rosa elaborada | uma bússola simples de 52 px, sem rumos | **tem, mínimo** |
| 8 | Moldura e cartela | ornamento em relevo, pergaminho rasgado, borda irregular | duas linhas douradas, cartela retangular simples | **tem, mínimo** |
| 9 | Paleta pintada única | uma só mão de tinta, tudo na mesma temperatura | cada peça é um PNG recortado de outra fonte | **não tem** |

Duas leituras que mudam o plano:

- **A 6 é dinheiro no chão.** O mar da hero é o que mais a diferencia, e o
  produto tem as estampas certas sem colocá-las.
- **A 9 é a diferença estrutural.** A hero não parece pintada por causa da
  textura; parece porque *cada elemento foi desenhado na mesma técnica*. O
  produto pode chegar perto com desenho procedural coerente (passos 1–4) e não
  chega com PNGs de fontes misturadas (o que exigiria arte, passo 5).

---

## O que a primeira tentativa ensinou (2026-11-23)

Escrevi a suíte `tests/ink-test.mjs` antes do código — a textura de mar aberto
medida em janelas de 24 px contra a referência pintada. Depois subi a tinta.

**O mar funcionou:** 1,5 → 10,9 de desvio local, tonalidades distintas de 45 para
239. O grão fino (20 mil pontos de 1–3 px) era o que faltava, e é exatamente o
que a medição pedia.

**A terra não funcionou, e piorou o produto.** Subi a textura do ladrilho de
terreno de 10,1 para 17,1 e o resultado na tela é **papel de parede**: o ladrilho
tem 160 px e se repete, e com grão forte a repetição fica visível como uma
grade. Qualquer ganho no número foi pago com uma degradação óbvia na imagem.

Tentei três formas de consertar por cima — uma lavagem de mapa inteiro com
`source-atop`, depois `overlay`, depois `multiply`. Medidas, todas moveram a
textura da terra em **0,0** (12,0 com, 12,0 sem): ruído em camadas se anula
contra ruído. Nenhuma delas servia, e a última versão medida chegou a **reduzir**
o desvio relativo.

**Revertido.** O `src/` voltou ao commit anterior; a suíte e este documento
ficam. Dois erros meus, registrados aqui para não repetir:

1. **Otimizei a métrica em vez de olhar a imagem.** A suíte media desvio local e
   o desvio subiu; só que o que subiu foi a repetição do ladrilho. Uma medida que
   não distingue "grão" de "padrão repetido" não é uma medida boa o bastante, e eu
   deveria ter olhado o resultado na tela antes de perseguir o número.
2. **Empilhei camadas em vez de corrigir a origem.** Três tentativas de lavagem
   por cima do problema, quando a origem era o ladrilho de 160 px repetido.

### Os quatro erros de instrumento, em ordem, porque são a lição

Chegar ao grão certo levou quatro rodadas, e nenhuma delas falhou por falta de
talento no desenho — falharam por medir a coisa errada:

1. **Otimizei o número, não a imagem.** Subi o grão do tile para 17,1 de desvio e
   o mapa virou papel de parede. A medida aprovou, o olho reprovou.
2. **`const S = 1024` sombreou o estado global `S`.** Compilou, rodou, e toda
   leitura de `S.*` dentro da função virou propriedade do número 1024. Quatro
   ajustes seguidos "não mudaram nada" porque o código medido e o código editado
   não eram o mesmo código.
3. **O instrumento tinha uma cópia da receita.** O script de medição carregava
   o próprio desenho, com valores antigos: media o que eu tinha escrito antes, não
   o produto.
4. **O `getImageData` de uma janela não é a média do tile.** Eu ajustava o alpha
   de nuvens enquanto o número que eu via era de outra coisa.

E dois defeitos de produto que só apareceram porque insisti:

- **As nuvens de gradiente escureciam tudo em 30%.** Um gradiente cujo fim é
  `rgba(0,0,0,0)` interpola por **preto**: a cor viaja até o preto enquanto o
  alpha cai, e a camada inteira escurece. Medido: grass de (127,174,76) para
  (104,151,56), e toda cor livre saindo amarronzada. A correção é desenhar disco
  sólido com alpha baixo, não gradiente para transparente.
- **A cobertura, não o alpha, é o que escurece.** 60 discos de 40–140 px num tile
  de 1024 cobrem cada pixel várias vezes. Com 14 discos (meia cobertura), a média
  volta para 121 e o desvio sobe.

Resultado final medido, no produto:

| | antes | depois |
|---|---|---|
| grass (média do tile) | 127,174,76 (fiel) | 116,162,68 (−8%) |
| desvio do tile | 10,1 | 17,1 |
| água, desvio local | 1,5 | 10,9 |
| tonalidades de água | 45 | 239 |

O −8% na média do grass é intencional: tinta sobre papel não devolve a cor pura
do pigmento. A cor livre continua reconhecível (`custom:#c03020` pinta 168,69,46
contra os 171,49,35 da cor pedida).

### Um defeito de acessibilidade que a bateria revelou de passagem

`a11y` falhou em "Restore"/"Discard" **2,18:1**. Não era regressão: a barra de
autosave é escondida quase sempre, e a varredura de contraste pulava elementos de
tamanho zero. Dois botões com contraste abaixo de AA desde que existem, e nenhuma
suíte podia vê-los. Corrigido nos dois lados: o botão usa `--parch`, e a varredura
**revela a barra** antes de medir.

---

## E1a, feito do jeito certo: marcas, não grão

A primeira versão do E1a perseguia "10,9 de desvio, como a hero". Isso levou a
dois erros em sequência:

1. **Speckle branco/preto sobre a água.** Medido, subiu o desvio para 2,6–3,4 em
   todas as escalas de 12 a 96 px — ruído branco, invariante por escala. A
   imagem parece um scan sujo, não um mar.
2. **O limiar premiava isso.** Um preenchimento chapado mede 1,0 e a referência
   mede 0,9: o desvio local **não distingue** uma coisa da outra. Ele só
   distingue ambas de ruído. Era um instrumento que aprovava o defeito.

O que a referência tem no mar é **marca**: traços curtos e claros, esparsos,
às vezes quebrados em dois. Detectados por "pixel mais claro que 3 px acima e 3
abaixo, dentro da água": **40,5 marcas por 10 000 px de mar**.

A receita final do `paintWater`, medida no mapa renderizado:

| | antes | depois | referência |
|---|---|---|---|
| desvio 12 px | 0,9 | **0,86** | 0,69 |
| desvio 24 px | 0,9 | **1,06** | 0,98 |
| desvio 48 px | 1,0 | **1,63** | 1,18 |
| marcas de onda / 10k px | — | **43,6** | 40,5 |
| tons distintos na camada de água | 45 | **65** | — |

A curva por escala é o que importa: sobe com o tamanho da janela, como a
referência. Ruído seria plano. O mar ganhou 44 manchas tonais (disco sólido,
alpha .05–.10), ondas em grupos de 1–3 traços com alpha .07–.16, e **nenhum
speckle** — o speckle foi tentado, medido e removido.

### E a composição, medindo de novo

O plano dizia 69% de água. Medido em cinco sementes: **51%, 55,5%, 64,3%,
53,4%, 59,5%** — média 57%. Continua longe da referência (32%), então o E0.5
segue sendo o trabalho de verdade, mas o número do plano era de uma amostra só.

---

## Correção de 23/11: os números de referência estavam errados

Antes de reaplicar o E1a, medi a referência de novo — e a referência não era o
que o plano dizia.

`assets/hero-map.jpg` já tinha sido **regerado por este gerador** antes de eu
começar a etapa. `git show 7761947:assets/hero-map.jpg` e
`git show d393f54:assets/hero-map.jpg` são **byte-idênticos**. Não existia no
repo uma hero pintada à mão para servir de alvo.

Medindo os dois com o mesmo instrumento que uso no gerador (desvio dentro de
janela, janelas 100% puras por máscara de cor, 24 px):

| | mar aberto | terra |
|---|---|---|
| hero do repo (já gerada) | **0,9** | **7,0** |
| gerador antes do E1b | 1,0 | 8,5 |
| gerador depois do E1b | 1,0 | **8,0** |

Os números 45,7 / 41,8 que orientaram o E1 (e que estão repetidos no
`ink-target`) **não descrevem nenhum arquivo do repositório**. Vinham de uma
janela que misturava rótulo, objeto e costa dentro do mesmo quadrado — a "sd"
era densidade de objeto por janela, não textura.

O que isso corrige no plano:

- **O gerador nunca esteve atrás da referência em textura.** Está à frente:
  mar 2,3 contra 0,9; terra 8,0 contra 7,0. Perseguir 45,7 era perseguir um
  número inventado.
- **O que faz a hero parecer pintada** é composição (seis massas, estreitos,
  ilhas), objetos na escala certa e manchas de aquarela **grandes e suaves** —
  não grão fino. O E1b entregou o grão; ele não era o gargalo.
- **E1a (grão de água) continua valendo, mas com alvo honesto:** sair do
  preenchimento chapado (1,0) para algo visível (>= 2), não para 10,9 "como a
  hero" — a hero tem 0,9.
- **E0.5 sobe mais ainda na fila.** A composição é o trabalho de verdade.

Isto é a terceira vez nesta etapa que medi a coisa errada antes de olhar a
coisa certa. A regra do screenshot não bastou; a regra que faltava é: **medir a
referência com o instrumento do produto, no mesmo arquivo que se está
copiando.**

---

## E1c — a hachura que não existia

O plano pedia "hachura de costa": traços paralelos ao litoral, densidade
decrescente. A suíte exigia **mediana de tinta >= 6 px** do lado do mar.

A referência não passa nesse critério. Medida com a mesma sonda:
**mediana 0 px, p75 10, 29% das amostras com 6 px ou mais**. E olhando a costa da
hero de perto, ela não tem traços — tem uma **faixa de aquarela**: a terra
termina, a água começa mais escura e vai clareando em 10–30 px irregulares.

Então o E1c virou outra coisa: não uma hachura, uma **prateleira rasa**
(`paintShelf`) — um anel de `waterDeep` em volta de toda a costa, construído da
máscara de terra, com largura que vagueia entre 22 e 50 px por um campo de
ruído. Desenhado na camada de água, depois da máscara e antes do terreno, para
não vazar por cima da terra.

### Seis medições erradas em sequência

A sonda de costa custou seis tentativas, e a lição não é sobre hachura:

1. **Sonda direcional ("ande 20 px para a esquerda")**: mede só a costa virada
   para oeste. Num mundo com o mar à direita, é minoria do litoral. Produziu
   35% para o gerador e 29% para a referência — populações diferentes.
2. **Sonda radial de 8 direções**, mas comparando com a água a 20 px: o ponto de
   referência estava DENTRO da faixa que ela queria medir. Mediana 0 nas duas
   imagens, para sempre.
3. **Referência a 60 px**: aí sim. Gerador 30,9%, referência 10,2%.
4. **Mas 88% do número não era a faixa.** Com o `paintShelf` desligado o gerador
   media 28,5% — o valor com a faixa ligada era 31,9%. O que a sonda chamava de
   "tinta de costa" era a **rampa de alpha da própria máscara de terra** (8 px
   por projeto, para a costa não ter degraus).
5. **Desliguei tudo uma coisa por vez** — areia (28,9%), vignette do mar
   (32,6%), manchas de bioma (28,9%). Nenhum era. Era a máscara.
6. **A sonda final mede a diferença**: renderiza com e sem `paintShelf` e olha
   só o que muda. Resultado: a faixa acrescenta tinta sobre 92 936 px, alcance
   mediano de 17 px da costa, pico de delta 7/255. Isso é comparável entre as
   duas imagens e não engole máscara nem vignette.

### E um custo que apareceu como cascata de testes

A primeira versão da `paintShelf` custava **244 ms por geração** (1058 com,
814 sem — medido). Não derrubava nada diretamente, mas empurrava a bateria para
timeouts mais adiante: `lw-cancel` e `doors` começaram a falhar em rodadas
alternadas. Duas otimizações depois (fbm numa treliça 8× com interpolação, grid
de 6 px, uma passada de chamfer em vez de duas), o custo real é **18 ms**
(medido 6 vezes, intercalado: 877 com contra 859 sem).

### O defeito de produto que estava atrás do teste instável

`lw-cancel` falhava com "11 de 11 estágios rodaram". A causa era o teste: ele
esperava `.stage-row[data-stage="rivers"].running` e clicava Back de fora; se a
geração terminasse antes do polling, o clique caía num mundo pronto. Passou a
cancelar no evento, dentro da página.

Aí apareceu o defeito de verdade: **ao cancelar, o painel continuava dizendo
"Stage 5/9, Rivers & lakes (flow accumulation)…"**. Cada estágio escreve o
próprio rótulo ANTES do yield; quando o cancel cai nesse yield, o rótulo do
estágio vence o "Cancelled" que o `lwCancel` tinha acabado de escrever. Corrigido
com um `stopDead()` único para os dez caminhos de saída.

---

## E0.5 — o mundo, e mais três referências erradas

Este passo começou com um número errado. O plano dizia 32% de água na
referência. Medido com uma regra de cor ingênua, deu 22,9%; com matiz e
validado em seis pontos de controle, **42,0%**. A regra antiga classificava o
oceano escuro (vignette) como terra, e o "99% de terra na borda direita" que ela
reportava era exatamente o oposto do que a imagem mostra.

Com a referência medida direito:

| | antes | agora | hero |
|---|---|---|---|
| água no quadro | 58,1% | **37,9%** | 42,0% |
| massas ≥5% da terra | 1,3 | **1,0** | 1,0 |
| maior massa | 91,4% | **99,6%** | 97,2% |
| costa/√terra | — | **11,35** | 11,43 |
| terra na borda esq/dir/topo/base | 48/9/40/77 | **6/1/21/18** | — |

O que mudou no `generateWorld`:

1. **Kernel de suporte compacto** em vez de gaussiano. Uma gaussiana nunca chega
   a zero, então duas ou três sementes sempre se somavam em algum ponto entre
   elas: medido, uma massa só com 91-99% da terra em qualquer número de
   sementes e qualquer fração de terra. Um kernel que é zero além do raio deixa
   um vazio de verdade, e é o vazio que faz dois continentes serem dois.
2. **3 a 5 sementes**, colocadas longe umas das outras (24 tentativas, fica a
   mais distante).
3. **Lado aberto**: um terço da folha em mar, com o lado sorteado (70% direita).
   A referência tem 85/98/81/**22**/**4**% de terra nas cinco colunas — o mar
   mora à direita, e é isso que faz a terra ler como costa em vez de padrão.
   Sem o viés o gerador punha 57-82% de terra em toda coluna.
4. **Margem de 11% e falloff 1,9** (era 7% e 1,05). O viés empurrou a terra para
   as outras três bordas: medido, 48% da faixa esquerda, 40% do topo e 77% da
   base viraram terra — o continente saía do papel em três lados.

### O defeito que a suíte deixou passar

`bands` checava "terra no anel externo" como fração de **toda** a terra, com teto
de 2,5%. Um continente grande satisfaz isso e ainda assim encosta na moldura. A
suíte ficou verde com 77% da faixa inferior sendo terra. Agora ela mede **por
lado**, com teto de 45%, e roda em 10 sementes — 62 checks.

### E uma métrica que foi removida, não ajustada

Tentei medir "marcas de onda" quatro vezes. Todas as quatro mediram outra coisa:
mar raso, tinta de costa, a rosa dos ventos, a mancha de café, a moldura. A
última versão — blobs claros curtos e horizontais — encontrou **49 372 pixels
candidatos** numa chapa que tem umas sessenta ondas de dois traços. O que ela
detectava era a textura do mar e da terra, isto é, tudo menos ondas.

Uma métrica em que não se pode confiar é pior que métrica nenhuma, porque faz
uma mudança parecer verificada. Ela saiu do `ink-target` com a explicação no
lugar. O que sobra de verificável na água: 43 tons distintos, desvio de 12 px em
0,94 contra 2,6 do ruído que foi tentado e removido, e média que não deriva.

A densidade das ondas ficou em `W*H/18000` — a que a imagem aprovou, antes de
qualquer número.

---

### A descoberta que muda a etapa inteira

Depois de estabilizar o grão, medi a composição em vez de continuar olhando a
textura:

| | água no quadro |
|---|---|
| hero original | **32%** |
| mapa gerado | **69%** |

O gerador faz um **continente**, não um mundo. Ele escolhe 2–4 sementes de massa
e todas se fundem numa massa central; cerca de dois terços do quadro viram mar
vazio. A hero é um mapa-múndi: seis massas de terra, ilhas, estreitos, mares
entre continentes.

Nenhuma quantidade de grão conserta isso — e é por isso que a comparação lado a
lado parecia "textura" quando o problema era **composição**. Foi a segunda vez
que olhei a métrica errada.

---

### O que isso muda no plano

O passo 1 continua certo no **mar** e errado como estava escrito para a **terra**.
A correção não é "mais textura no ladrilho": é **não ter ladrilho**. O grão da
terra precisa vir de uma fonte que não se repita — o que nos leva a mudar o
E1 para:

- **E1a (feito, medido):** grão de água por pontos finos. 1,5 → 10,9.
- **E1b (feito, medido):** grão de terra sem ladrilho visível — o tile passou de
  160 para 1024 px, o que tira a grade do campo de visão (mais de meio mapa), e a
  receita do grão foi refeita como densidade e não como pontos: 4× mais pontos,
  1/3 do alpha, metade do tamanho. O confete virou textura.
- **E0.5 (novo, antes de qualquer outro passo):** **o gerador precisa fazer um
  mundo, não uma ilha.** Medido: 69% de água contra 32% da referência. Massas
  separadas, arquipélagos, estreitos, e mar com batimetria (raso perto da costa,
  fundo escuro longe). Sem isso os passos 2–4 ficam decorando um quadro errado.
- **E1c:** hachura de costa, que ficou pela metade (p75 de 15 px de tinta contra
  28 px da referência, mediana 0).
- **E1d:** paleta única.

E uma regra nova para esta etapa, que passa a valer para todos os passos:

> **Toda mudança visual é avaliada em screenshot, não só em número.** A medida
> detecta regressão de textura; não detecta regressão estética. As duas são
> necessárias.

---

## Os cinco passos, e por que nesta ordem

A ordem é do que mais muda a leitura por esforço, e cada passo tem que terminar
verde sozinho.

### Passo 1 — Tinta: textura, paleta, hachura de costa

Sem isso, tudo o mais fica colado por cima de um fundo liso.

- **textura de papel visível**: hoje `drawAgedOverlay` roda a 0.55 em `multiply`
  sobre a cena inteira. Medir e subir até o grão aparecer sem sujar o rótulo.
- **água com grão**: as 900 linhas de onda do `paintWater` estão a `alpha .07`.
  Subir e variar; a hero tem mar com mancha, não com linha.
- **hachura de costa**: função nova em `land.js`, gerada da `landMask`
  (percorre o perímetro, desenha traços paralelos com densidade decrescente).
  Mesma técnica para margem de rio.
- **paleta única**: hoje `TERRAINS` e `STYLES` foram escolhidos separadamente.
  Fixar uma paleta de tinta (mar, terra, tinta) e derivar os dois conjuntos dela.

**Critério de pronto:** um mapa gerado, recortado em 700 px, mostra grão visível
no mar e hachura na costa a 100% de zoom; a bateria segue verde.

### Passo 2 — Vida no mar

A estampa existe; falta a regra que a coloca.

- navios em mar aberto, perto de rotas; serpente/polvo em mar profundo longe de
  costa; baleia, pássaro em pequeno número;
- quantidade proporcional à área de mar **visível**, com teto (a hero tem 7
  navios numa página; um mapa de continente não deve ter 40);
- viram objetos normais (`S.objects`), então o usuário pode apagar, mover e
  escolher a camada — não é overlay decorativo;
- o gerador do Living World também ganha o mar (share-code, editor).

**Critério de pronto:** todo mundo gerado tem entre 3 e 8 elementos de mar,
nunca sobre a terra, e cada um é selecionável e apagável.

### Passo 3 — Cartografia: rosas dos ventos e rumos

- rosa dos ventos desenhada (não a bússola de 52 px): 8 pontas, anel duplo,
  N/E/S/W em serifa, tamanho proporcional ao mapa;
- 32 linhas de rumo saindo de dois centros, `alpha` baixo, **por baixo** das
  camadas de conteúdo;
- opção na aba Map: "Rosa e rumos" (liga/desliga), e o export respeita.

**Critério de pronto:** a rosa é legível a 200 px de mapa e some quando desligada;
não mancha o rótulo.

### Passo 4 — Moldura e cartela

- moldura ornamentada desenhada em código (canto com voluta, filete duplo,
  desgaste nas bordas);
- cartela com ornamento e tipografia de época, não retângulo com contorno;
- a borda irregular do papel (o `ageThumb` já rasga 1.5–4 px; a hero rasga 8–14
  em escala equivalente).

**Critério de pronto:** um mapa exportado a 2048 px tem moldura e cartela que não
parecem retângulo de CSS; desligar "borda" continua funcionando.

### Passo 5 — Estampas desenhadas (procedural), e só então arte

Aqui está a decisão de produto. Duas rotas:

- **5a — desenho procedural coerente**: montanha, cidade e castelo desenhados por
  código na mesma técnica (traço, hachura, aquarela). Cabe no pipeline, é
  determinístico, e resolve a "colagem" sem uma sessão de arte.
- **5b — arte pintada**: o que a hero realmente tem. Exige artista ou geração de
  imagem e curadoria; é o único passo que eu não executo sozinho com honestidade.

**Recomendação:** fazer 5a, medir o salto, e só pedir 5b se 5a não bastar.

---

## Como medimos "ficou parecido"

Comparação cega não serve. Três medidas objetivas, todas já instrumentáveis:

1. **Cobertura de tinta**: fração de pixels do mar/terra com desvio local acima
   de um limiar (textura *visível*). Hoje o mar tem desvio ~2; a hero, ~11.
2. **Densidade de marcas**: elementos desenhados por 1000 px² (navios, rumos,
   hachuras). Hoje: ~0.15; hero: ~1.4.
3. **Unidade de tinta**: desvio-padrão de matiz entre elementos de primeiro plano.
   Quanto menor, mais "uma mão só".

O alvo não é igualar os números da hero (é uma ilustração, e nós seremos um
gerador). É chegar perto o bastante para que, **lado a lado, a diferença pareça
de meio e não de categoria**.

---

## Riscos

| Risco | O que fazer |
|---|---|
| Textura subindo demais e sujando rótulo | textura **nunca** sobre a camada de texto: compor antes dos rótulos |
| Hachura cara (perímetro de 1600×1000) | medir; se passar de 60 ms, pré-computar na geração e cachear |
| Navios tapando cidade | regra de exclusão por distância de objeto e de costa |
| A paleta única quebrar os seis estilos | os estilos continuam; a paleta de tinta é o **padrão**, não a única |
| Passo 5 estourar o escopo | 5a tem teto de uma sessão; 5b só por decisão explícita |

---

## Definição de pronto da etapa

- [ ] os quatro primeiros passos feitos, cada um com suíte própria verde;
- [ ] bateria completa em série verde, contagem na tabela gerada;
- [ ] `tools/make_hero.py` regerando o hero **com o resultado dos quatro**, e a
      comparação lado a lado em `tests/results/`;
- [ ] `PENDENCIAS.md` com D2 fechado e o que sobrar do passo 5 listado;
- [ ] `CHANGELOG.md` com as medidas antes/depois das três métricas.

---

## O worker de placas morrendo, e um diagnóstico que eu errei pela metade

A suíte `plates` estava vermelha em 6/8: tarefa de **5 846 ms** na main thread
e a primeira placa em **7 701 ms**. O teste existe justamente para impedir isso
(o defeito C1: a home travava ~8 s enquanto gerava seis mundos).

**O erro de diagnóstico.** Passei três rodadas convencido de que o gerador
tinha ficado lento — medi `generateWorld` (1 046 ms), o chamfer de costa (9 ms),
as 160 tentativas de `S.objects.some()` (1,1 ms), e comparei seis commits
(`7761947` 841 ms → atual 1 159 ms). Tudo isso era verdade e nada disso era o
problema: o gerador **já custava ~850–1 100 ms desde o E1b**, e nunca foi
600 ms. Eu estava otimizando o que não estava quebrado.

**A causa.** O teste mede tarefa longa na **main thread**, e as placas deveriam
gerar num **worker** (`src/plates.js`). O worker subia e morria no primeiro
pedido com `ReferenceError: window is not defined`, porque o E2 acrescentou no
`generateWorld`:

```js
const coastDist = window.__rfCoastDist = (x, y) => { ... }
```

Em worker não existe `window`. O `onerror` marcava `plateWorkerBroken = true` e
as seis placas **caíam de volta para a main thread**, uma a uma, dentro do
primeiro paint. Exatamente o defeito original, escondido atrás de 3 linhas de
fallback "seguro".

**O conserto** é uma palavra: `globalThis.__rfCoastDist`, que é o mesmo objeto
na página e existe no worker. Nenhuma otimização foi necessária.

| Placa | antes | depois |
|---|---|---|
| pior tarefa na main thread | 5 846 ms | **237 ms** |
| primeira placa na tela | 7 701 ms | **2 767 ms** |
| `plates` | 6/8 | **8/8** |

**A lição, que é a mesma do `S` local em `getTexCanvas`.** Um fallback que
"degrada para o caminho lento" transforma uma exceção numa regressão de
performance silenciosa. O `onerror` do worker engolia `e.message`; foi preciso
perguntar ao worker diretamente (`postMessage` cru) para ver a frase que
explicava tudo. Ou seja: **o teste estava certo, a instrumentação é que
escondia o motivo.** E o `plate-failed` já carregava `reason` — ninguém lia.

### Duas correções de registro, para não repetir

1. **A "otimização de textura" nunca existiu no repositório.** Passei a etapa
   inteira citando `specks 4.5 → 1.6`, `pincel 520 → 260` e "grão 6,49 → 6,43"
   como se estivessem no working tree. `git diff src/00-core.js` contra o HEAD
   é **vazio**: o arquivo está idêntico. As medidas foram feitas com
   instrumentação temporária que foi restaurada. O que existe de fato é a
   regressão do grão **6,49 → 6,43 não medida** — não há ganho de textura para
   registrar.
2. **O `terrain-color` 24/25 foi ruído, não defeito.** O check exige
   `sd > 3` no grão da grama e deu **2,5** na primeira bateria, passando em 8
   execuções seguintes com **3,1** determinístico. A cor nunca mudou
   (`115,161,65` nas duas pontas). A hipótese "minha otimização de textura
   quebrou o grão" era falsa porque a otimização não existia. Fica registrado
   como fragilidade conhecida: o valor típico é **3,1** contra um piso de
   **3,0** — margem de 0,1 —, e a janela de 40×40 inclui borda não pintada
   quando o pincel cai perto do limite da área, o que derruba o sd para 2,5.
   O check deveria medir só pixels opacos, como o `_grainsd` fazia.

## E2 e o Living World — o que ficou de fato

- **E2 (vida no mar, gerador do editor)**: chamfer de costa em grade de 4 px
  (2 passadas, 9 ms) no lugar de raios, que subestimam costa diagonal. 3–8
  peças, nunca em terra: navios em água rasa (40–170 px da costa), monstro só
  em água aberta (≥190 px), dragão nos baixios. Todas são objetos normais em
  `S.objects` — selecionáveis, móveis, apagáveis.
- **Living World, portos**: a regra antiga não podia casar um povoado, porque
  `coastDist` é 0 **em toda a água** (28 192 células medidas) e um povoado
  nunca está na água. O ranking é habitabilidade, e vale de rio (+0,25) vence
  a costa (+0,15). Agora um pré-passe `coastalRanked` escolhe até 3 povoados
  **por serem portos**, antes do ranking: **2–3 portos de 36 em 5 seeds, 0
  fora da costa**.
- **Living World, navios**: `LW.seaDist` (BFS semeado em terra, sobe mar
  afora) — 3–5 navios por mundo, 0 em terra em 5 seeds.

**Bateria completa: 27 suítes verdes, 0 falhas.** `sealife` entrou na tabela
com descrição.

---

## E3 — relevo, textura de papel, e a referência que eu tinha apagado

Você pediu duas coisas: **sombreamento e profundidade como no hero**, e **o aumento
das texturas/pincéis que ainda não tinha vindo**. As duas estavam certas, e a
segunda era a maior.

Antes de escrever código, medi. E a primeira medição desmontou a etapa inteira.

### O erro grave: a referência já não era a referência

Desde o import inicial (`fdb5730`), `assets/hero-map.jpg` era a **ilustração de
referência** — um mapa pintado à mão, com relevo sombreado de verdade, mar raso e
profundo, moldura dourada. No commit `7761947` o `tools/make_hero.py` entrou, e ele
**escreve exatamente esse caminho**. Resultado: a partir dali o script substituiu a
referência pela nossa própria saída, a cada execução.

Consequência, e é feia: **E1a, E1b, E1c, E0.5 e E2 foram medidos contra o nosso
próprio resultado.** Quando eu escrevia "estamos a X da hero", o X comparava o
gerador com ele mesmo. O laço estava fechado e nada denunciava — a imagem era
plausível, os números eram estáveis, e o worklog registrava progresso.

O que fez cair a ficha: medi "a hero" e "o atual" com o mesmo instrumento e deu
**diferença absoluta média 4,67**, com os blocos divergentes sendo só posição de
rótulo. Duas imagens independentes não fazem isso.

**O conserto.** A referência foi restaurada do import para
`assets/reference-map.jpg`. O `make_hero.py` agora verifica `REF.resolve() ==
OUT.resolve()` e **se recusa a rodar** se os dois caminhos apontarem para o mesmo
arquivo, com a mensagem de como restaurar. O hero continua sendo gerado pelo
aplicativo (decisão D2, sua), mas agora o que se mede é a referência.

### O que a referência dizia, medido por escala de detalhe

Com a referência de verdade, decompor a variância por banda deixa o diagnóstico
óbvio — e ele não era o que eu esperava:

| banda | referência (gradiente) | gerado | déficit |
|---|---|---|---|
| **1–2 px** | **11,12** | **1,91** | **5,8×** |
| 3–6 px | 6,60 | 1,96 | 3,4× |
| 7–16 px | 2,74 | 1,27 | 2,2× |
| 17–48 px | 1,22 | 0,90 | 1,35× |
| 49–128 px | 0,49 | 0,40 | ~1× |

Ou seja: **a forma do mapa nunca foi o problema.** O que faltava era textura no
pixel a pixel — exatamente o que você disse. E, separando paleta de contraste
(dividindo cada valor pela mediana da terra), a referência tem **23,1% da terra
abaixo de 0,8× a própria mediana**; nós tínhamos 14,2%.

### O que foi feito

**1. Textura de papel (`PAPER_GRAIN = 22`).** Uma passada de ruído simétrico por
pixel no tile, o ingrediente mais barato de todos. Varredura medida: 8→4,48,
14→7,48, **22→11,58**, 26→13,64 contra **11,12** da referência. Aos 22 o gradiente
fino bate no alvo E a luminância média não se move (143 antes e depois), porque o
ruído é simétrico — a paleta fica intacta de propósito.

**2. Variação tonal do wash (`PAPER_WASH = 0.35`).** Aqui está a parte que a luz
não podia resolver, por aritmética: **um multiply só escurece em direção ao preto,
não faz a TINTA variar.** A referência varia porque a aquarela poça. Sete ondas
senoidais de baixa frequência multiplicando cada pixel: `<0,7×` foi de 5,7 para
**13,0**, contra **13,3** da referência.

**3. Relevo de verdade (`src/relief.js`).** O `generateWorld` construía um campo de
altura bom — fbm com domain warp, ridges para as serras — cortava o nível do mar
através dele e **jogava fora**. Agora o campo sobrevive (`LW_WORLD`), atravessa
para o worker de placas, e a terra é iluminada a partir das inclinações reais, de
noroeste (a convenção cartográfica: luz de cima-esquerda é o que se lê como "para
cima" sem precisar explicar).

Três versões erradas antes da certa, e vale registrar:

- a primeira usou a luz como vetor 2-D contra `(slopeX, slopeY, 1)` **sem
  normalizar a luz**. Como o termo vertical é +1 e a luz valia ±0,7, o produto
  escalar dava positivo em todo pixel → **o canvas saía uniformemente 255**, e
  `multiply` por branco é a identidade. O relevo existia, rodava em todo render, e
  não mudava pixel nenhum;
- por isso **toda varredura de força media "sem efeito"**, e era verdade: eu
  varri `0.02` a `1600` em três escalas diferentes perseguindo um parâmetro que
  não estava ligado ao resultado;
- a segunda versão computava a grade em `min(W, max(w, 640))`, que com `w=640` e
  `W=1600` resolvia para **W** — a otimização estava no código e nunca rodava.

A que funciona normaliza a luz e subtrai o valor plano, de forma que **terra plana
caia exatamente em 128**: `v = 128 + (lit - LZ) * 127`. O sinal que denuncia o erro
é o canvas ser uniformemente 255 — está escrito no comentário para não repetir.

Custo: a grade de sombreamento é a do campo (640×400), não a do mapa. Fazer por
pixel de mapa custava **100 ms por placa** e as seis placas davam tarefa de 390–426
ms na main thread (o limite do teste é 400). Na grade do campo: **25 ms**, e as
placas fecham com folga.

### Números, medidos contra a referência de verdade

| métrica | referência | antes do E3 | depois |
|---|---|---|---|
| gradiente 1–2 px | 11,12 | 1,91 | **~4,4** (mapa inteiro; no tile, 11,58) |
| terra < 0,7× mediana | 13,3% | 5,7% | **~12,8%** (tile) |
| amplitude p05–p95 | 126 | 78 | **97** |
| grão da grama (sd, check) | — | 3,1 | **13** |
| `plates` pior tarefa | — | 5 846 ms (E2) | **168–391 ms** |
| relevo por placa | — | — | **25 ms** |

**O que ainda não está igual, e eu não vou fingir que está:** o gradiente fino do
mapa inteiro mede 4,4 contra 11,12 da referência, não 11,12. O valor 11,58 foi
medido no **tile isolado**; no mapa, o downscale para a placa de 420×260 e a
composição com as outras camadas comem parte disso. A referência continua com mais
detalhe fino em todas as escalas. O `micro` do mapa subiu de 2,95 para 4,30 — é
progresso real e mensurável, e ainda é 3× menos que a referência.

### O que a imagem mostra

O mapa deixou de ser chapado. Há vales escuros, encostas com lado claro e lado
escuro, e a terra tem corpo de papel em vez de superfície lisa. Comparado lado a
lado com a referência (`tests/results/lado-a-lado.png`), as diferenças que restam
são de **categoria de mídia**, não de execução: a referência é uma pintura com
hachura desenhada à mão, monstruosidades ilustradas, rosa dos ventos dourada e
moldura gravada; o nosso é um gerador. O que era para ser igual — textura, tom,
relevo — agora é mensurável e próximo.

### Uma correção no `terrain-color`

O check "a mesma grama de antes" comparava **dois pontos do mapa** com tolerância
de 12, o que supõe um tile plano. O E3 torna o tile deliberadamente não-plano, e
os dois pontos caíram em zonas tonais diferentes: 21 de diferença, falha. O check
foi reescrito para comparar **a média da textura** antes e depois de um círculo
personalizado — que é o que ele sempre quis dizer. `118,164,69 → 118,164,69`.

---

## E4 — a folha de papel, a moldura e a rosa dos ventos

Depois do E3 a terra tinha relevo e textura. O que ainda separava as duas imagens
à primeira vista não era a terra: era o **objeto**. A referência é uma folha de
papel com um mapa impresso nela; a nossa era um mapa que ia até a borda do
arquivo.

### Medido antes de desenhar

Cruzando a borda da referência a 1408 de largura:

| distância da borda | luminância | o que é |
|---|---|---|
| 0–4 px | 253 | a coluna mais externa do papel |
| 6–30 px | 146 → 180 | a faixa de papel, cor `rgb(214,176,117)` |
| 34 px | **57** | o filete escuro |
| 36–40 px | ~100 | um lápis de papel antes do mapa |
| 42 px + | — | o mapa |

A nossa, no mesmo lugar: **0–6 px em luminância 1–75** (quase preto) e o mar
começando em 8 px. Zero margem. É por isso que lado a lado a nossa lia como
captura de tela de um mapa e a dela como uma folha — nenhum detalhe de terreno
fecha essa distância.

A rosa dos ventos, pelo mesmo método, na caixa em volta dela:

| | referência | a nossa (antes) |
|---|---|---|
| largura da caixa | 20% da folha | 8,5% |
| pixels dourados | **15,0%** | **0,4%** |
| sd da luminância | 47,3 | 13,3 |

Ou seja: a nossa bússola era uma elipse vermelha num disco creme, com 0,4% de
dourado — invisível sobre mar escuro, e sem nenhuma relação com a de lá.

### O que foi feito

**`src/ornament.js`** — a margem é papel de verdade, desenhada primeiro, e o mapa
é recortado para a janela dentro dela. Geometria final, medida na coluna da
esquerda: papel até 29, filete em 31–34, **lápis de papel em 35–40**, mar em 41.
A primeira versão tinha o filete na borda de dentro do papel — o mar começava
logo depois — e lia como um passe-partout com um risco na beira, não como papel.

O ornamento de canto é um volutado desenhado, não uma gravura: este projeto não
tem nem terá arte pintada. Está escrito assim no arquivo, porque a diferença
entre um volutado e um grifo entalhado é de meio, e fingir o contrário com uma
textura não enganaria ninguém.

**`src/compass.js`** — rosa de 32 pontas gerada de um único polígono, em quatro
famílias (cardinais a 1,00 do raio, ordinais a 0,78, intercardinais a 0,55,
quartos a 0,34), cada ponta com metade escura e metade clara — que é o truque que
dá a uma rosa gravada o aspecto facetado. Mais flor-de-lis acima do norte, núcleo
hachurado, anel dourado e as quatro letras em serifa itálica. Os rumos são 32
linhas que irradiam da rosa e param no papel.

**A correção que o teste pegou, e que eu não tinha visto:** as linhas de rumo
eram desenhadas fora do recorte e atravessavam a margem nos quatro lados. Como
`drawFrame` fazia as regras e os rumos na mesma função, não havia onde recortar.
Separado em `drawChartCartography` (dentro do recorte) e `drawMarginRules`
(fora) — que é a razão de a suíte medir **0 pixels escuros na faixa de papel**.

### Números

| métrica | referência | antes do E4 | depois |
|---|---|---|---|
| margem de papel | 32 px, lum 180 | **0 px** | 34 px, lum 165 |
| filete escuro | lum 57 | — | lum 46 |
| rosa: largura da folha | ~20% | 8,5% | **17,6%** |
| rosa: dourado na caixa | 15,0% | 0,4% | **16,6%** |
| rosa: sd da luminância | 47,3 | 13,3 | **40,8** |
| rumos sobre a margem | 0 | vazava nos 4 lados | **0** |

**Suíte nova: `cartography` (10 verificações).** Ela mede o resultado renderizado,
não o código — uma moldura calculada e recortada fora, ou uma rosa desenhada sob a
camada de água, passariam num teste de código e falhariam a uma pessoa. Os três
números da tabela acima são o que ela trava.

### O que continua diferente

A moldura da referência é **gravura dourada**: grifos, volutas, cartela com
arabescos. A nossa é um filete duplo com quatro cantos desenhados. É a diferença
de categoria que sobra, e ela é de meio, não de execução: a nossa continua sendo
gerada por código, e código desenha geomais bem do que desenha bicho.

O resto da lista é o que o plano já pedia e ainda não foi feito: estampas
desenhadas (passo 5), e a cor da água, que na referência é um azul-esverdeado
luminoso e na nossa é um azul-escuro profundo.

## E4b — moldura opcional, rosa posicionável, rótulo reescrita

Os três pedidos, nas palavras do usuário: a moldura deve ser **opcional** e ter
**mais modelos**; a rosa dos ventos está **enorme** e **não é posicionável**;
ao clicar num texto deve haver opção de **reescrever/alterar**.

### A moldura

Quatro modelos, medidos na folha de 700×450 (`tests/frame-test.mjs`):

| modelo | faixa | papel (lum) | filete (lum) | ornamento |
|---|---|---|---|---|
| gold  | 17 px | 171 | 46 | volutas de acanto |
| ink   |  9 px | 226 | 57 | cantoneiras em traço |
| plate | 22 px | 231 | 75 | filete duplo |
| none  |  0 px | —   | —   | nenhum |

`none` é o pedido "opcional": zero faixa, o mar vai até a borda
(`edge lum 74`, sem margem). O modelo vive em `src/frames.js` e o resto do
desenho passa a ser dirigido por `frameSpec()`.

**A cantoneira** precisou de três tentativas medidas. A primeira era um colchete
fino com um arco escuro do dobro da espessura do ouro — lia como traço quebrado.
A segunda virou mancha arredondada (32,7% de dourado contra 43,6% da
referência). A terceira organizou o desenho em hastes ao longo da orla, voluta
principal no canto, folhas penduradas e um medalhão no coração. O que faltava
era **escala**: a cantoneira da referência ocupa ~14% da altura da folha; a
nossa ocupava 7,5%. Com `FRAME.corner = 0.092` e a caixa medida em **igual
proporção** (10,6% da largura, não 150 px fixos, que davam 48% da largura):

| | referência | nossa |
|---|---|---|
| dourado na caixa de canto | 43,6% | 35,0% |
| dourado na folha inteira | 18,5% | 10,1% |

A diferença que sobra é honesta: a referência pinta **grifos**, nós desenhamos
geometria. A densidade é comparável; a figura não é.

### A rosa

O padrão passou de `r = 0.088` (17,6% da largura; referência ~20%) e ganhou
três controles no painel: tamanho (3–20%), rotação (±180°) e posição
("Place at the open sea", que procura mar aberto em 8 direções ao redor do
centro). O ajuste de dourado no anel, de 16,6% para 17,0%, é o mesmo objeto
medido com a caixa certa — ver a armadilha do teste abaixo.

**Três defeitos reais apareceram só porque foram medidos:**

1. `compassState()` calculava `need = r * 1.42` com `r` em **fração** e comparava
   com `m.x0` e `W` em **pixels**. O limite virava ~0 e a rosa era presa a 46 px
   da borda em vez de 389. Corrigido para `need = r * W * 1.42`.
2. O clamp só existia onde a rosa é **pintada**. O estado guardava `x = 3.0`
   depois de um arrasto absurdo: a rosa parecia certa e todo outro leitor
   (export, medição) lia outra coisa. O clamp mudou para dentro de
   `compassState()`, e o arrasto passou a só gravar a posição crua.
3. O teste de acerto da rosa estava **dentro** do ramo `if(S.tool==='stamp')`:
   com Select ativo a rosa não podia ser arrastada de jeito nenhum — que é
   exatamente a queixa "não posicionável". E, ao ser movido para fora, engolia
   o clique de um carimbo próximo (o `bands` caiu de 62 para 60). Ordem final:
   carimbos e rótulos primeiro, a rosa depois, e só o **anel** da rosa recebe o
   clique — o miolo pertence ao mapa.

### O rótulo

Selecionar um texto abre o editor com o conteúdo atual; `editText`,
`editTextSize` e `editTextColor` escrevem direto no estado. Duplo-clique no
mapa seleciona o rótulo sob o cursor e abre o campo. A primeira versão exigia
`S.selectedText != null` — mas o evento dispara **antes** de a seleção ser
commitada, então a função sempre devolvia `false` enquanto o painel abria por
outro caminho, e o defeito passava despercebido. Agora ela procura o rótulo
sob o ponto e só desiste se não houver nenhum.

### Medições

- `tests/frame-test.mjs`: **18/18** — quatro modelos distintos, rosa
  tamanho/rotação/posição/clamp, arrasto com a ferramenta Select, rótulo
  reescrito pelos dois caminhos.
- `tests/cartography-test.mjs`: **10/10**, com a caixa da rosa passando a ler o
  estado vivo em vez de `0.74/0.68` fixos.
- Bateria completa: **29/29 verdes** (542 verificações).
- `assets/hero-map.jpg` regenerado: 314 272 B.

### Armadilhas registradas

- **Caixa fixa contra objeto móvel**: o teste da rosa amostrava uma caixa
  centrada em `W*0.74, H*0.68`; quando o padrão mudou para `0.72/0.66`, a caixa
  saiu de cima da rosa e o dourado "caiu" de 16,6% para 13,9% sem que nada na
  rosa tivesse mudado. Teste que mede um objeto móvel tem de perguntar onde ele
  está.
- **Raio de acerto sólido** numa propriedade do mapa come o clique do que está
  embaixo; o anel é o alvo, o miolo não.
- `file://` contamina o canvas e todo `getImageData` vira `SecurityError`: as
  suítes de pixel rodam por HTTP.
- `lw-cancel` falhou 2 de 23 dentro da bateria e passou 23/23 em duas execuções
  isoladas — intermitência de tempo, não regressão.

## E6 — a faixa tonal e a paleta única (E1d junto)

O item não estava na fila com esse nome. Ele apareceu ao medir o hero contra a
referência depois do E4b, e o número era grande demais para ficar como estava:

| | referência | nós, antes |
|---|---|---|
| luminância da folha p25/p50/p75 | 91 / 122 / 148 | **56 / 68 / 78** |
| mar aberto (lum) | 121 | **64** |
| terra (lum) | 135 | **68** |

Não era "cor errada": era a folha inteira comprimida no escuro, com um terço da
faixa que a referência usa. Quatro causas, todas medidas antes de mexer:

**1. A paleta era escura e não era a da referência.** O mar ia de `#3a7ca5` a
`#143a57` (navy); a referência é **teal, 91/136/119**. A terra ia de `#7fae4c`
(verde gramado) e a referência é **oliva, 148/136/94**. As duas famílias foram
movidas para os valores medidos, e as manchas (speckles) junto, porque uma base
que se move sozinha deixa o grão descrevendo uma cor que a terra não é mais.

**2. A vinheta do mar pintava preto em toda a folha.** `rgba(0,0,0,.28)` no
canto e o mar cru já saía em 94 de luminância antes de qualquer camada. Ficou em
0,16 e passou a escurecer *para o azul profundo do próprio mapa*, não para um
buraco.

**3. O relevo não desenhava relevo — e era ele que escurecia tudo.**

Foi o achado do dia, e são dois defeitos somados:

- **Amplitude.** O buffer de relevo tem p05..p95 = **125..131 de 255**: seis
  níveis. Um `multiply` sobre ele não "sombreia encostas", porque as encostas
  não têm sinal.
- **Neutralidade.** `multiply` a 0,9 sobre um buffer centrado em 128 divide a cor
  pela metade em terreno **plano** (medido: 149,153,89 → 91,92,51). Essa metade
  era toda a escuridão da terra.

A correção: `reliefBuffer()` renormaliza o buffer uma vez — ganho 9× em torno do
neutro, e um mascaramento em que **plano fica em `RELIEF_BASE` do próprio
terreno**, encosta na sombra vai a `base - (1-base)`, encosta na luz vai a 1,0.

Três tentativas erradas no caminho, todas registradas no código:

- `overlay` a 1,0 parecia a resposta certa e **apagou** o relevo: sobre uma
  amplitude de 6 níveis, overlay devolve quase o próprio terreno. O mapa ficou
  claro e chapado (p50 132).
- Base **1,0** deixou o buffer inteiro em 255: máscara branca é a identidade de
  um multiply, então a luz não tinha para onde ir e a sombra era multiplicada por
  `1-base = 0`. Medido: `reliefBufMean 255`, folha em 154.
- As duas rampas estavam **invertidas**: `t > 0` é encosta virada para a luz e
  tem de **clarear**. Escrita ao contrário, o mapa era iluminado do sudeste com a
  luz desenhada a noroeste.

**4. O envelhecimento era um tom, não uma textura.** O pergaminho tem média
229/217/189; multiplicado a 0,42 ele divide cada canal por 0,958/0,937/0,891 —
uma deriva azul permanente de 11%, e era por isso que o mar media 97 depois de
todas as outras causas corrigidas. `parchmentNeutral()` normaliza a folha para
média branca (mesma média nos três canais, para não zerar a separação de cor) e
a textura sobrevive sem o veio.

### A paleta única (E1d)

`#2b2118` estava colado em **41 lugares** em seis arquivos. Virou `INK`,
`INK_RGB` e `ink(alpha)` em `00-core.js`. Nenhum pixel mudou com isso — o que
mudou é que, na próxima vez que a tinta tiver de se mexer (e o E6 mexeu em todas
as outras cores), há um lugar só.

### Resultado

| | referência | antes | depois |
|---|---|---|---|
| folha p25/p50/p75 | 91 / 122 / 148 | 56 / 68 / 78 | **110 / 130 / 152** |
| faixa p75-p25 | 57 | 22 | **38** |
| mar aberto | 121 | 64 | **105** |
| terra | 135 | 68 | **138** |
| plano mantém a cor no relevo | — | 50% | **87%** |

O que **não** fechou, medido de igual para igual (sd local em janelas de 24 px):

| | referência | nós |
|---|---|---|
| textura do mar | 12,1 | **2,4** |
| textura da terra | 16,8 | **10,1** |

A referência tem **manchas tonais largas** no mar — não grão. As 44 manchas do
E1a viraram 150, maiores e mais fortes, e o mar saiu de 1,8 para 2,4: ainda falta
um fator de cinco. Registrado como **D11**; é trabalho de aquarela, não de
parâmetro, e o mar é onde ele mais falta.

### Medições

- `tests/tone-test.mjs`, novo: **7/7** — p50, faixa, mar, terra, terra>mar, e o
  relevo centrado (com o ponto plano **achado** no buffer, não escolhido a dedo,
  e medido por média de área: um pixel pegou um carimbo e deu 126%).
- `terrain-color` **25/25**: um check fixava `#7fae4c` como "cor de fábrica";
  passou a fixar `#b3b473` com o motivo escrito, porque o que ele guarda é que
  pintura personalizada não vaza para a paleta, não um hex.
- Bateria: **30/30**, 542 verificações. Hero: 380 625 B.

## E7 — a textura do mar, medida por banda (e três erros de método)

**O que se pediu:** fechar o D11, a textura do mar. A etapa anterior tinha a
métrica agregada em "sd 2,4 contra 12,1" e a conclusão de que o mar precisava de
mancha de aquarela.

**O que se descobriu, em ordem — cada um destes custou uma rodada:**

1. **A métrica agregada mentiu por duas etapas.** Decompor por banda (diferenças
   de gaussianas em 1,5 / 6 / 20 px sobre a luminância) mostrou que a referência
   tem *três* texturas: dente fino em <3 px (5,92), marcas em 3–12 px (6,28) e
   borrão em 12–40 px (7,37). O E1a tinha concluído "não é grão" a partir de um
   número só. Era metade verdade.
2. **A oitava estava errada.** A primeira textura usava f = 0,030 × 2,13 → a
   oitava mais rápida tinha comprimento de ~6 px. Medido: fino **caiu** de 2,8
   para 1,2. Grão em 2–3 px precisa de 0,6–0,9 células/px no topo.
3. **`vnoise` não devolve 0..1 centrado em 0,5.** Medido no tile: média 0,25,
   faixa 0,03–0,46. Toda máscara `(n-0,5)` era negativa; o `overlay` escureceu o
   mar de 105 para 75 sem textura visível. Agora normaliza pela média medida.
4. **`paintWashField()` nunca foi chamada.** Escrita no E7, ligada em lugar
   nenhum. Três rodadas de ajuste de alpha moveram a banda larga em 0,00 — e eu
   quase registrei "o wash não afeta o largo" como fato.
5. **`fbm2` tem o mesmo defeito do `vnoise`** — média 0,232, faixa 0,099–0,497 —
   então, mesmo ligado, o wash desenhava alpha 0 em todos os pixels. Descoberto
   com uma marca magenta no canto do mapa, que não apareceu.
6. **A máscara de mar não era a mesma dos dois lados.** Erosão de 25 px: 16 310 px
   na referência, 108 688 na nossa. A referência tem o mar fragmentado pelas
   próprias ondas, então a erosão por conectividade come a amostra. Trocado por
   distância ao contorno (20 px) + abertura 5×5, que deixa as amostras
   comparáveis.
7. **A suíte nova media outra coisa.** `texture-test.mjs` dava 12,02 onde o
   Python dava 3,88 na mesma imagem. A causa não foi encontrada; em vez de
   afrouxar o limite, a suíte passou a pinar só o que é verdadeiro dentro do
   próprio instrumento. Fica registrado como defeito conhecido.

**Placar final, mesmo instrumento dos dois lados:**

| banda | referência | antes | depois |
|---|---|---|---|
| fino (<3 px) | 6,17 | 1,70 | 4,74 |
| médio (3–12 px) | 6,56 | 1,44 | **6,60** |
| largo (12–40 px) | 6,20 | 2,85 | 3,42 |
| luminância | 119,4 | 107,3 | **119,1** |

**O que fica no código:** `waterGrainTexture()` (3 oitavas 0,18/0,36/0,72,
normalizada, `soft-light` α 0,60) e `paintWashField()` (fbm em 1/16, normalizado
pela faixa medida, tinta 190 e 110, **ligada** depois do gradiente). Paleta do mar
um degrau acima. Suíte `texture-test.mjs`, 8 verificações.

**Bateria:** 31 suítes, 550 verificações, todas verdes.
