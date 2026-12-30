# PENDENCIAS — o que está em aberto, e em que ordem

Escrito em **2026-11-29** depois de ler os cinco documentos em aberto
(`PENDENCIAS.md`, `INKARNATE.md` §8, `OBJETIVO.md`, `COVERAGE.md`, e o que sobrou
em `docs/arquivo/`) como **uma lista só**. O problema que motivou este arquivo:
cada documento tinha a sua própria fila, e as três filas não conversavam — o
`INKARNATE.md` mandava fazer o painel de objetos, o `PENDENCIAS.md` §7 mandava
fazer a fila do Inkarnate "e depois" rótulos, e o `OBJETIVO.md` dizia que os
números de textura não importam mais. Nenhum dos três sabia dos outros.

Aqui a pergunta não é "qual é o mais valioso" e sim **o que destrava o quê**.

---

## 1. O primeiro achado: cinco itens estavam marcados "fila" e já estavam feitos

Isto saiu da leitura cruzada, não de memória — cada um foi conferido no código:

| Item | Estava registrado como | O código diz |
|---|---|---|
| **E2 — vida no mar** | "fila" (`PENDENCIAS.md` §4) | **feito.** `src/generator.js:267–340` (navios 2–4, monstro marinho, baleia, por água e distância de costa) e o Living World em `src/livingworld.js:1314–1332`. A "fila" na verdade era só a coluna do `docs/arquivo/ETAPA-E.md`. Travado por `sealife` (13) |
| **E5 — estampas desenhadas** | "fila, depois de 1–4" | **feito por outro caminho.** As 52 estampas em aguada existem em `sprites/ai/` (156 arquivos, 256/128/64 px) e o kit vetorial é o fallback. O que o E5 ia decidir — "fecha sozinho ou pede arte" — foi decidido: **pediu arte**, e a arte foi gerada com `tools/PROMPTS.md`. Não é tarefa aberta |
| **"Um clique para o hero"** | o item 2 de `OBJETIVO.md` "ainda impede dizer perfeito" | **feito.** `#heroBtn` → `makeHero()` em `src/template.html:34`, medido em 4,6–5,0 s, `hero` 14/14. O que resta é outro item (**H2**, abaixo) |
| **D2 — `hero-map.jpg`** | "G, fecha no fim da etapa E" | **sem sentido hoje.** O arquivo foi regenerado pelo próprio app (2026-11-29 05:01, commit histórico rebaseado) e é o que a home mostra. O `make_hero.py` escreve nesse caminho e a proteção `OUT != REF` continua valendo. Não há trabalho a fazer; só a decisão de remover o script morto (H3) |
| **P7 — importar heightmap** | "S, fecha o ciclo com o exportador" | **não pesquisei** se o exportador existe de fato. Fica como está até alguém olhar |

Corrigir o registro **antes** de planejar não é cosmético: três desses itens
estavam na frente da fila em algum documento, e planejar em cima de trabalho
feito é a forma mais cara de ficar parado.

---

## 2. O grafo: o que depende do que

Aresta `A → B` quer dizer **A tem de vir antes de B**, e o motivo está na última
coluna.

```
H1 (id estável) ──┬──> INK1 (painel de objetos)
                  ├──> INK1 → INK2 (selecionar no mapa)
                  └──> P5 (grupos de camadas: arrastar preserva a identidade?)

D13 (tetos) ──> qualquer coisa que mexa em render/carregamento
D12 (medir) ──> D11/D7 se algum dia voltarem (o OBJETIVO os cancelou)

INK6a (lock) ──┬──> INK1 (precisa mostrar o cadeado na lista)
               └──> INK6c (Delete respeita lock)
INK6b (rename) ──> INK1 (a lista mostra nome, não id)

INK2 (contagem) ──> INK5 (tags)   [ambos mexem no catálogo]
B1/B2 (diagnóstico) ──> H4 (densidade)   [só depois de saber que defeito é]
```

E o que **não** depende de nada — pode começar hoje:

- **INK6a/6b/6c** (lock e rename por objeto) — 1 campo por objeto, 1 verbo no menu
- **INK2** (contagem por categoria) — 1 linha em `buildSpriteGrid`, `#spriteCount` já existe
- **INK3** (blocos rotulados) — só HTML/CSS
- **D7** (dobra do papel) — `drawAgedOverlay`, isolado
- **D13** (teto de tempo das suítes) — só test harness

---

## 3. A ordem, por dependência e não por valor

### Bloco 0 — saneação do registro e da rede de segurança
Nada disto entrega função, e por isso ninguém quer fazer. Mas tudo o que vem
depois passa por aqui.

1. **H3 — remover ou congelar o `make_hero.py`.** Script morto que escreve num
   arquivo que o app hoje produz. Se ficar, alguém roda e sobrescreve a vitrine.
   *(S, 10 min)*
2. **D13 — decidir os tetos.** Hoje a bateria repetir não prova nada, porque
   `plates`/`doors`/`panel` falham por tempo de CPU, não por comportamento. Duas
   opções medidas: **subir o teto para o pior caso medido + 25% de margem**
   (ex.: 400 → 550 ms para `plates`) e registrar o número, ou **marcar as três
   como "isoladas"** e tirá-las da varredura. Prefiro a primeira: o teto existe
   para pegar regressão de 2× , e 150 ms de folga não esconde um 2×.
   *(S, 30 min, e destrava a confiança em todo commit seguinte)*

2b. **H2 — a vitrine da home deixar de ser print.** `assets/hero-map.jpg` é a
   imagem parada que a home mostra antes do clique. Ela envelhece a cada mudança
   visual, e é a única coisa na home que o app não desenha. O caminho barato é
   gerar a placa da home **do próprio app** no carregamento (o worker das placas
   já faz isso para os cartões — é a mesma máquina) e manter o JPEG só como
   primeiro quadro. *(S/M — depende de o worker aceitar um mapa grande)*

### Bloco 1 — a espinha do painel de objetos
Aqui está a razão de a ordem ser o que é: **o painel precisa de identidade
estável, e o objeto não tem nenhuma.**

3. **H1 — `id` estável por objeto.** Hoje `S.objects.push({type, x, y, ...})` não
   guarda id (`src/interaction.js:261`); a referência é o **índice do array** —
   e o menu de contexto já usa `target.idx`. Qualquer reordenação (Bring to
   front / Send to back, que o menu faz o tempo todo) muda o índice de todo
   mundo. O painel de objetos com seleção, busca e destaque **não pode** ser
   feito em cima de índice. É pequeno: `id: nextObjId++` no push, `save/load`
   preserva, e `indexOf` onde hoje há número. *(S/M — a parte chata é achar os
   ~8 lugares que usam `.idx`)*

4. **INK6a — `locked` por objeto + INK6b — `name` por objeto.** Os dois primeiro
   porque o painel vai exibir cadeado e nome; fazer o painel antes deles é
   construir a coluna e depois inventar os dados. `name` é derivado do tipo
   (`"Ship #3"`), editável; `locked` desliga o `targetAt` para aquele objeto e
   o menu mostra "Unlock" no lugar dos verbos de transformação. *(S cada)*

5. **INK6c — Rename e Lock como verbos no menu de contexto.** Depende de 4 e
   fecha o menu. Rename abre um `prompt` no meio do mapa — que é o padrão da
   ferramenta, e o teste a11y vai exigir rótulo e foco. *(S)*

6. **INK1 — painel de objetos com busca.** O item maior da fila e o único que
   muda o **fluxo**: lista por banda (Ground/Props/Detail/Overlay), busca por
   nome e tipo, clique seleciona e centraliza, cadeado e olho por linha. Depende
   de 3, 4 e 5 — depois deles é sobretudo montar UI com os dados que já existem.
   *(M)*

7. **INK2 — selecionar objeto no mapa a partir da lista.** Uma linha no clique
   da lista (`S.selected = id; render()`), mas só faz sentido com o painel. *(S)*

### Bloco 2 — o catálogo e a leitura do painel
Independente do bloco 1 (não toca em objetos), por isso pode rodar em paralelo
se houver fôlego.

8. **INK2c — contagem por categoria no `<select>`.** `"Forest (8)"`. Uma linha
   em `buildSpriteCatSelect`, que já monta as opções, e `SPRITE_META` já tem a
   categoria. *(S, 15 min)*
9. **INK3 — blocos rotulados no painel do tool.** Separar os controles em blocos
   com `<h4>`: Placement / Look / Depth. É o que ensina o painel pela leitura, e
   é onde o painel do Inkarnate ganha do nosso. *(S)*
10. **INK4 — barra de atalhos context-aware.** Hoje a barra de status mostra
    "Shortcuts" fixo. Mostrar os 3–4 atalhos da **ferramenta ativa** custa uma
    tabela `tool → atalhos` e um `textContent`. Depende de INK3 só no gosto:
    os dois são "ensinar pela leitura", e o INK3 vem primeiro porque serve a
    quem nunca abriu a ajuda. *(S)*
11. **INK5 — tags nas estampas.** Busca por "winter" hoje não acha. Depende de
    INK2c no mesmo arquivo; vem depois porque é o que menos muda o resultado e
    mais mexe no catálogo (52 metadados novos). *(S)*

### Bloco 3 — o que só depende de decisão sua
12. **B1/B2 — massas e rótulos.** O registro original (itens 6 e 9 de uma lista
    de nove) **não existe em nenhum arquivo** e a conversa já foi resumida duas
    vezes. B2 mediu **0 sobreposições em 3 Randomizes** com a métrica de caixa —
    ou o defeito era outro, ou a métrica não o pega. Não dá para planejar o que
    não se consegue reproduzir: o primeiro passo não é código, é **gerar 10
    mundos, olhar e escrever a lista**. Enquanto isso não existe, B1 e B2 não
    têm ordem — têm reunião.
13. **H4 — curadoria de densidade por seed.** Você já decidiu: **adiado**, porque
    o usuário edita depois. Fica adiado; volta à fila só se a densidade virar
    problema percebido (é o que o OBJETIVO chama de "defeito percebido").
14. **D11/D7 — textura e dobra do papel.** O `OBJETIVO.md` cancelou perseguir a
    banda larga do mar: *"deixa de ser prioridade; o mar do app está bom a
    olho"*. Concordo e não os incluo na fila. **D7** (dobra de papel) é o único
    que sobrevive, porque é defeito **visível** e não número — o vinco reto de
    2 px aparece como caneta riscando o mar. *(S, isolado, quando houver tema)*

### Bloco 4 — produto novo (não é dívida)
15. **P3 → P2 → P1** (escala, províncias, religiões) segue valendo, e é a única
    sequência certa dentro dela: escala é barata e dá o número; províncias
    precisam da escala para nomear distâncias; religiões precisam das províncias
    para ter onde haver cisma. Mas **P1–P8 são função nova, não pendência** —
    não competem com os blocos 0–2 nesta ordem.

---

## 3b. O que já foi feito (2026-11-29, mesma sessão)

A ordem que você escolheu — `H3 → D13 → H1 → INK6a/6b/6c` — está fechada.
O que cada um virou de verdade, que não é o que este documento previa:

| Item | O que eu previa | O que era |
|---|---|---|
| **H3** | "aposentar o `make_hero.py`" | **o script estava certo e a vitrine, errada.** `--check` vermelho: `assets/hero-map.jpg` mostrava "Kingdom of Alden", os nomes fixos que um commit histórico rebaseado eliminou. Rodar o script (1 s) pôs nomes próprios na home. Aposentar o script seria apagar o alarme em vez de apagar o fogo |
| **D13** | "subir os tetos" | tetos subiram, mas **dois dos três flakes eram corrida**: `doors` mirava uma estrada por entre 90 estampas, `bands` começava o marquee sobre uma estrada. E o que sobra não é flake — é **RAM** (2 núcleos, 1 GB: 3 navegadores = 591 s e uma aba morta) |
| **H1** | "20 linhas" | era mais: 7 pontos de criação, `adoptIds` no restore, e o menu inteiro passando a agir por id. **O bug era real** — Delete apagava a estampa vizinha depois de um Send to back, provado rodando o código antigo de propósito. **Reaberto em 2026-11-23:** faltava um 8º ponto — os navios do Living World entravam sem id (`livingworld.js:1330`), e num mapa gerado o menu agia sempre no primeiro navio. Ver `CHANGELOG.md` |
| **INK6** | "1 campo por objeto + 2 verbos" | a trava precisou **bloquear** (Select, marquee, Delete, multi) e ganhar **saída** (menu na estampa travada + `L`/`F2`), senão era decoração |

**Estado naquela data:** 37 suítes, 632 verificações, verdes numa passada. (Placar
histórico — o estado de hoje está só em `TESTING.md`, e é medido. Este documento
já afirmou H1 fechado quando ele não estava: ver a nota na tabela acima.)

O que ficou de fora desta rodada, na ordem em que continua:

1. **INK1 — painel de objetos** (o próximo). Agora tem tudo o que precisava: id
   estável, `locked`, `objName`. Falta montar a lista.
2. **INK2c, INK3, INK4, INK5** — contagem no catálogo, blocos rotulados, barra de
   atalhos (esta ganhou um pedaço: a aba Select já ensina os verbos da estampa),
   tags.
3. **H2** — a vitrine da home ainda é um JPEG. Hoje ele está atual, e é o
   `make_hero.py --check` que garante isso; enquanto for assim, H2 é conforto,
   não defeito.
4. **B1/B2** — continuam precisando da lista escrita antes de virarem tarefa.

---

## 4. O que eu escolheria se fosse uma sessão só

Os quatro primeiros, nesta ordem: **H3 → D13 → H1 → INK6a/6b/6c**. São curtos,
não têm dependência externa, e o H1 é o que transforma o painel de objetos de
"projeto" em "tarde de trabalho". O Bloco 2 pode ser feito em paralelo porque
não toca em `S.objects`.

## 5. O que a análise decidiu contra

- **Não fazer o painel de objetos primeiro**, apesar de ser o item de maior
  valor da fila do Inkarnate, porque toda a mecânica dele é por posição no array.
- **Não perseguir os números de textura** — o `OBJETIVO.md` já decidiu, e um
  número que não muda o que se vê é o tipo de trabalho que este projeto já
  provou não pagar (E1b subiu o desvio de 10 para 17 e virou papel de parede).
- **Não tratar B1/B2 como tarefa** antes de existir uma lista escrita; hoje eles
  são memória de uma conversa que já foi resumida.
