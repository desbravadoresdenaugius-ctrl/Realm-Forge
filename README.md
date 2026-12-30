# RealmForge

Um editor de mapas de fantasia que roda no navegador, offline, em um arquivo.
Cada costa, glifo e rótulo é desenhado em código; não há arte de terceiros em
lugar nenhum. Um mundo inteiro sai de uma semente.

---

## Rodar

```bash
python3 -m http.server 8001 --bind 0.0.0.0
# abra http://localhost:8001 (worktree phase3 usa porta 8002)
```

Não há build para usar o app, não há dependências de runtime, não há servidor de
aplicação. `index.html` (~1,67 MB) é o produto inteiro.

---

## Arquivo único

O app inteiro é **um único arquivo: `index.html`**, gerado por `python3 tools/build.py`.
Não há arquivos auxiliares obrigatórios em runtime — basta abrir `index.html` no navegador.

## O que ele faz

### Desenhar

| Ferramenta | O que faz |
|---|---|
| **Land + / Land −** | Esculpe a costa. Modo *Edge* produz borda angulosa de largura variável; *Island* derruba uma ilha inteira num clique |
| **Brush / Erase** | Pinta terreno (grama, areia, rocha, neve…) só sobre a terra |
| **Stamp** | 116 estampas em aguada (80 mundo/regional/relevo + 36 cidade `td_*`), com busca e categorias |
| **Text** | Rótulos em 6 fontes, com contorno para não sumirem no fundo |
| **River / Road / Line** | Rios, e estradas em **três classes** (trilha de carroça, estrada, rodovia), cada uma com largura, cor e traço próprios |
| **Shape** | Regiões com preenchimento em textura de terreno |
| **Light** | Camada de luz própria: brilho quente, luar frio ou sombra |

**Botão do meio** arrasta o mapa, com qualquer ferramenta ativa.
**`?`** abre a lista de atalhos. Todo controle tem nome acessível e anel de foco.

Estampas existem em **três resoluções** (64/128/256 px) e o editor escolhe a
certa para o tamanho em que vai desenhar — uma estampa de 24 px usa a arte de
64 px, não a de 256 px reduzida. **Place: many** arrasta uma fileira inteira de
estampas num gesto, e a fileira inteira é **um** passo de desfazer. Cada estampa
cai num ângulo levemente próprio (até 6,6°), porque nove clones perfeitamente
alinhados leem como carimbo, não como paisagem.

**Botão direito no mapa** abre os verbos do objeto sob o cursor: selecionar,
espelhar, girar, escalar, duplicar, trazer para a frente, mandar para o fundo e
apagar — só os que aquele objeto tem.

O editor **salva sozinho** a cada 20 segundos. Se a aba fechar, o rascunho é
oferecido na próxima abertura — nunca imposto.

### Organizar

- 6 camadas com opacidade, modos de mesclagem, trava e ordem arrastável
- Painel dividido em **Tool / Map / Scene** — cada ferramenta mostra só as suas opções
- Grade quadrada, hexagonal ou de balão, de 24 a 220 px
- Seis estilos de mundo (fantasia, sombrio, vintage, ártico, deserto, floresta élfica)

### A carta

O mapa é impresso numa folha: o papel vai primeiro, o desenho é recortado na
janela interna e as regras e o ornamento ficam **por cima da borda do recorte** —
é o que faz a moldura ler como carta impressa em vez de figura colada num fundo.

- **Quatro molduras**, e uma delas é nenhuma: *Gold* (papel quente, filete
  duplo, cantoneiras de acanto), *Ink* (estreita, fria, impressa), *Plate*
  (creme, larga, filete duplo fino) e *None*, em que o mar vai até a borda
- **Rosa dos ventos** com 32 linhas de rumo, que você **arrasta** no mapa e
  ajusta em tamanho e ângulo; um botão procura mar aberto para ela
- **Rótulos** reescrevíveis: clique num texto e o painel traz o conteúdo, o
  tamanho e a cor; duplo-clique no mapa abre o mesmo editor

### Exportar & Estúdio de Impressão (300 DPI)

PNG ou JPG até 8000 px, seis proporções de mapa (paisagem, panorama, retrato,
quadrado), presets de livro em 300 DPI (*6×9" Página dupla/simples*, *A4*, *A5*
com guia de dobra da lombada e modo *Miolo P&B de alto contraste*) e JSON do
projeto. Salva no navegador automaticamente.

### Gerador de Cidades Multi-Era (`src/citygen.js`)

Gera mapas urbanos top-down editáveis com verificação geométrica SAT-OBB (0
sobreposições) em **6 eras** (*Medieval*, *Clássica*, *Renascença*, *Fronteira /
Industrial*, *Moderna* e *Contemporânea*) e **6 arquétipos de terreno** (curva
de rio, desfiladeiro, baía costeira, vale/colina, planície e rios gêmeos),
usando a biblioteca de **36 estampas `td_*`** em aquarela cartográfica com
sombras escuras `-80%`.

### Explorador 3D WebGL (`src/explorer3d.js` + `src/explorer3d-meshes.js`)

Cena 3D orbitável em WebGL1 que funciona em qualquer mapa (com fallback
automático de relevo), extrudando **malhas 3D procedurais reais em batch** para
35 estampas `td_*` (mais `td_field_plowed` assado plano no terreno), 24 relevos
`rl_*` e estampas de mundo, com assentamento sensível à inclinação (slope-aware
grounding), elevação padrão `1.0x` e rótulos flutuantes `S.texts`.

### Sub-mapa Regional, Atlas / Lore & Modos de Renderização

- **Sub-mapa Regional (`src/regional.js`):** recorta qualquer região do mapa mundi em um novo mapa de detalhe editável.
- **Aba Lore / Atlas Vivo (`src/lore.js`):** fichas com *Lore pública*, *Segredos do Mestre*, links `@Nome` clicáveis e exportação **Gazetteer (`.md`)**.
- **5 Modos de Renderização não-destrutivos:** *Colorido*, *Tinta (Livro P&B)*, *Gravura*, *Pergaminho* e *Atlas Político*.
- **Carregamento Preguiçoso em 3 Camadas:** World (`spritesDeferred`), Relief (`ensureReliefStamps`) e City (`_requestCityWcImg` com seleção `128 px` / `256 px`), garantindo 0 downloads de sprites na tela inicial.

---

## O gerador de mundos

Dez estágios físicos, cada um inspecionável em separado:

```
1. Placas tectônicas   →  Voronoi, deriva, limites
2. Mapa de altura      →  soerguimento + ruído FBM deformado por domínio
3. Erosão              →  gotas hidráulicas + depósito de talus
4. Clima               →  temperatura, ventos, precipitação
5. Rios e lagos        →  acúmulo de fluxo e drenagem
6. Biomas              →  classificação tipo Köppen
7. Povos               →  culturas se espalham por custo de viagem
8. Reinos              →  territórios, fronteiras, governos
8.5 Estradas           →  rotas de menor custo entre assentamentos
    (brasões)          →  um escudo por reino, gerado do terreno e do temperamento
9. História            →  séculos de conquista e sucessão
   Mapa final          →  biomas + rios + estradas + reinos + rótulos
```

O estágio de **estradas** é o mais recente: Dijkstra sobre a grade, com custo por
tipo de solo (planície barata, montanha caríssima, água impossível) e desconto em
vales com rio. Depois liga os assentamentos em três regras — hubs aos dois mais
próximos, vilas ao lugar já conectado mais próximo, e ligações longas
proporcionais ao temperamento do mundo. Um mundo mercantil sai visivelmente mais
conectado que um isolado.

O resultado chega ao editor com as mesmas classes de estrada do pincel manual.

### Compartilhar um mundo

O código `RF2-…` carrega **a configuração inteira**: seed, placas, terra, clima,
temperamento, tema, e as culturas escritas à mão com sua matriz de relações. Um
código importado reproduz o mundo exatamente, não aproximadamente. Códigos `RF1`
antigos continuam funcionando.

---

## Estrutura do projeto

```
index.html                  o produto (~1,67 MB): gerado, não editado
src/                        a fonte (29 módulos JS em src/build-order.json)
  lang.js                   dicionário EN / PT-BR e i18n
  00-core.js                estado compartilhado S, estilos e constantes
  fonts.js                  @font-face
  sprites.js                catálogo e carregamento das 116 estampas
  relief-stamps.js          24 estampas de relevo/bioma rl_* em aquarela
  citystamps-pixel.js       fallback procedural top-down para td_*
  citystamps.js             36 estampas de cidade td_* (CITY_WATERCOLOUR_IDS)
  citygen.js                gerador de cidades multi-era (6 eras × 6 arquétipos)
  terrain.js                água e sombreado costeiro
  land.js                   máscaras de terra, dab de borda, pincel de costa
  render.js                 composição das camadas e modos de renderização
  relief.js                 relevo sombreado (hillshade) com cache
  compass.js                rosa dos ventos interativa
  frames.js                 molduras cartográficas
  ornament.js               cantoneiras, ornamentos e envelhecimento
  light.js                  dois buffers de luz (screen e multiply)
  grid.js                   grades quadrada e hexagonal
  generator.js              o botão Randomize
  interaction.js            pan, zoom, ferramentas, lock-in/lock-out e menu
  history.js                desfazer e refazer incremental
  ui.js                     abas, seções por ferramenta, exportação
  lore.js                   Atlas Vivo / Lore e exportação Gazetteer
  phase2.js                 rios por relevo e Estúdio de Impressão 300 DPI
  world.js                  miniaturas da home e autoteste
  livingworld.js            gerador completo: 10 estágios, estradas, história
  responsive.js             layout desktop-first e gavetas retráteis
  explorer3d-meshes.js      malhas 3D procedurais em batch WebGL1
  explorer3d.js             explorador 3D WebGL1 híbrido
  regional.js               recorte de Sub-mapa Regional
  style.css                 estilos
  template.html             o esqueleto do arquivo final
tools/build.py              monta index.html a partir de src/
```

**Editar `index.html` não adianta**: ele é sobrescrito. A regra é editar `src/` e
rodar:

```bash
python3 tools/build.py           # reconstrói
python3 tools/build.py --check   # falha se index.html estiver desatualizado
```

O motivo de existir assim: o app precisa ser um arquivo que abre com duplo clique
e funciona de um pendrive. Isso tornou o código um monólito de ~1,67 MB — bom para
entregar, ruim para navegar. Os módulos são scripts simples que dividem um escopo,
não um sistema de módulos; o build é uma concatenação com manifesto.

---

## Testes

```bash
node tests/browser-test.mjs        # e cada uma das outras, arquivo por arquivo
```

Precisa de um servidor rodando na porta 8001 (`main`) ou 8002 (`phase3`). Cada suíte abre um Chromium real e
verifica comportamento, não implementação.

Não há tabela de contagens aqui de propósito, e também não há um total escrito à
mão: os dois já estiveram errados ao mesmo tempo (o README **dizia** 493 verificações
em 26 suítes quando o certo era 550 em 31). As contagens são medidas por
`tools/test_table.py`, que roda cada suíte e lê o resumo que ela mesma imprime.
O número de hoje está em `TESTING.md`, e só lá.

**Todas as suítes, com contagem e o que cada uma cobre → [`TESTING.md`](TESTING.md#as-suítes).**

**`PENDENCIAS.md` é a lista viva do que falta**, com a medida que justifica
cada item — é o único desses documentos que descreve o presente. Os placares e
planos antigos (`AUDIT.md`, `ETAPA-E.md`, `PROXIMOS-PASSOS.md`, `UI-AUDIT.md`,
`ROADMAP-funcoes.md`) foram para `docs/arquivo/`, com um `LEIA-ME.md` dizendo o
que cada um guarda e por que os números deles envelheceram. **`INKARNATE.md`**
registra os padrões de interação que guiam a próxima fila de trabalho.


---

## Arte

As **116 estampas** (80 de mundo/regional/relevo + 36 de cidade `td_*` com
sombras escuras `-80%`) são pintadas em aguada cartográfica em `sprites/ai/` em
**três resoluções** (`256 px`, `128 px` e `64 px` — **348 PNGs** ao todo). O kit
original em `sprites/` e o fallback procedural em `src/citystamps-pixel.js`
continuam disponíveis: se um arquivo faltar, a estampa degrada suavemente em vez
de virar um buraco no mapa.

`ART-STYLE.md` é a bíblia de estilo — linguagem de forma, paleta de 12 cores com
regra de rampa, três níveis de valor, luz no canto superior esquerdo, orçamento
de 12 marcas de detalhe e (§11) o pipeline de aquarela IA e sombras `-80%` para
cidades top-down.

O pipeline de produção fica em `tools/`: os prompts em `tools/PROMPTS.md`, o recorte em
`tools/cutout_ai.py` e `tools/process_batch.py`, os mips em `tools/make_small_sprites.py`,
e o portão de aceitação em `tools/qa_stamps.py`, que rejeita estampa que não lê a 32 px.

---

## Licença e créditos

Código e arte originais. Fontes sob SIL Open Font License (ver `fonts/`).
Nada de terceiros é usado: nem arte, nem fonte, nem código. A interface usa
Cinzel (títulos e rótulos) e IM Fell English (o texto), ambas em SIL OFL e
embutidas em base64 no `index.html` — o arquivo abre de um pendrive, sem rede.
