# RealmForge

Um editor de mapas de fantasia que roda no navegador, offline, em um arquivo.
Cada costa, glifo e rótulo é desenhado em código; não há arte de terceiros em
lugar nenhum. Um mundo inteiro sai de uma semente.

---

## Rodar

```bash
python3 -m http.server 8001 --bind 0.0.0.0
# abra http://localhost:8000
```

Não há build para usar o app, não há dependências de runtime, não há servidor de
aplicação. `index.html` é o produto inteiro.

---

## Um aviso sobre os dois arquivos

O app é **um arquivo, `index.html`**, com uma exceção: `realmforge-plates.js`, um
worker que desenha as placas da home fora da thread principal (sem ele a home
trava 5 s ao abrir). **Os dois viajam juntos.** Se só o `index.html` for copiado,
tudo funciona — o worker é recusado, o app detecta e volta a gerar as placas no
caminho antigo, mais lento e igualmente correto. Os dois são gerados por
`python3 tools/build.py`.

## O que ele faz

### Desenhar

| Ferramenta | O que faz |
|---|---|
| **Land + / Land −** | Esculpe a costa. Modo *Edge* produz borda angulosa de largura variável; *Island* derruba uma ilha inteira num clique |
| **Brush / Erase** | Pinta terreno (grama, areia, rocha, neve…) só sobre a terra |
| **Stamp** | 52 estampas em aguada, com busca e 8 categorias |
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

### Exportar

PNG ou JPG até 8000 px, seis proporções de mapa (paisagem, panorama, retrato,
quadrado), e JSON do projeto. Salva no navegador automaticamente.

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
index.html            o produto: gerado, não editado
src/                  a fonte
  00-core.js          estado compartilhado e constantes
  fonts.js            @font-face
  stamps.js           o kit procedural (fallback)
  sprites.js          catálogo e carregamento das 52 estampas
  terrain.js          água e sombreado costeiro
  land.js             máscaras de terra, dab de borda, pincel de costa
  render.js           composição das camadas
  light.js            dois buffers de luz (screen e multiply)
  grid.js             grades e moldura
  generator.js        o botão Randomize
  interaction.js      pan, zoom, todo o ponteiro
  history.js          desfazer e refazer
  ui.js               abas, seções por ferramenta, editor de pixel
  world.js            miniaturas da home e autoteste
  livingworld.js      gerador completo: 10 estágios, estradas, história
  style.css           estilos
  template.html       o esqueleto do arquivo final
tools/build.py        monta index.html a partir de src/
```

**Editar `index.html` não adianta**: ele é sobrescrito. A regra é editar `src/` e
rodar:

```bash
python3 tools/build.py           # reconstrói
python3 tools/build.py --check   # falha se index.html estiver desatualizado
```

O motivo de existir assim: o app precisa ser um arquivo que abre com duplo clique
e funciona de um pendrive. Isso tornou o código um monólito de 240 KB — bom para
entregar, ruim para navegar. Os módulos são scripts simples que dividem um escopo,
não um sistema de módulos; o build é uma concatenação com manifesto.

---

## Testes

```bash
node tests/browser-test.mjs        # e cada uma das outras, arquivo por arquivo
```

Precisa de um servidor rodando na porta 8001. Cada suíte abre um Chromium real e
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

As 52 estampas são pintadas em aguada, geradas para este projeto, em
`sprites/ai/` (256 px e 128 px). O kit vetorial original em `sprites/` continua
no disco como fallback automático: se um arquivo faltar, a estampa degrada para
o desenho procedural em vez de virar um buraco no mapa.

`ART-STYLE.md` é a bíblia de estilo — linguagem de forma, paleta de 12 cores com
regra de rampa, três níveis de valor, luz no canto superior esquerdo, orçamento
de 12 marcas de detalhe.

O pipeline de produção fica em `tools/`: os prompts em `tools/PROMPTS.md`, o recorte em
`process_batch.py`, e o portão de aceitação em `qa_stamps.py`, que rejeita
estampa que não lê a 32 px.

---

## Licença e créditos

Código e arte originais. Fontes sob SIL Open Font License (ver `fonts/`).
Nada de terceiros é usado: nem arte, nem fonte, nem código. A interface usa
Cinzel (títulos e rótulos) e IM Fell English (o texto), ambas em SIL OFL e
embutidas em base64 no `index.html` — o arquivo abre de um pendrive, sem rede.
