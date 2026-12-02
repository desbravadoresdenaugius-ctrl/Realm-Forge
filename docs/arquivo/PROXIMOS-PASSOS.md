# Próximos passos

> **Ler `OBJETIVO.md` antes deste arquivo.** O objetivo declarado é fazer um hero
> **com o app**, não igualar a referência. Os itens abaixo foram reordenados
> depois disso: os que fecham o hero vêm primeiro; os que só aproximam da
> referência desceram.

O plano da etapa E depois do que já foi entregue. A ordem não é por gosto: é por
**impacto dividido pelo risco**, e cada item tem um critério de aceite em número —
senão não é um passo, é uma intenção.

O placar de onde viemos está em `ETAPA-E.md`. O histórico das tentativas, em
`tools/worklog-E.md`.

---

## Onde estamos

**Entregue e medido:** a folha e a moldura (E4), a moldura opcional com quatro
modelos e a rosa manipulável (E4b), a paleta e a faixa tonal (E6), a tinta única
(E1d), o relevo centrado (E3 + E6), a textura do mar por banda (E7), a prateleira
rasa (E1c), o mundo em vez da ilha (E0.5). **31 suítes, 550 verificações, todas
verdes.**

**O que ainda separa o mapa da referência, em ordem de tamanho.** A textura do mar
saiu de "sd 2,4 vs 12,1" — aquela métrica estava errada, ver `ETAPA-E.md` — e virou
três bandas medidas com o mesmo instrumento dos dois lados:

| # | Falta | Distância medida | O que é |
|---|---|---|---|
| 1 | mar: banda larga (12–40 px) | 3,42 vs **6,20** | borrão de aquarela; o wash existe, o campo é macio demais |
| 2 | mar: banda fina (<3 px) | 4,74 vs **6,17** | ganho do grão; subir move médio junto |
| 3 | dourado espalhado | 15,5% vs **18,5%** | povoar o mapa (E2/E5) |
| 4 | a figura da cantoneira | 35,0% vs **43,6%** | desenhar a criatura (E5) |
| 5 | textura da terra | 10,1 vs **16,8** | mais variação de wash |

A luminância do mar **fechou**: 119,1 contra 119,4 da referência.

---

## Passo 1 e 2 — fechados no E7

A mancha de aquarela e a luminância do mar. O placar está em `ETAPA-E.md`:
**médio 6,60 contra 6,56** da referência, **luminância 119,1 contra 119,4**, fino
4,74 (era 1,70) e largo 3,42 (era 2,85).

O que sobrou deles está no quadro acima como os dois primeiros itens, e a
natureza mudou: não é mais "o mar não tem textura", é "a textura existe e a banda
larga ainda é macia". O critério do passo 1 original — sd em 24 px ≥ 8 sem subir
a de 8 px — **foi abandonado**, e por um motivo que vale registrar: a premissa
estava errada. Ele supunha que a referência não tem grão fino. Tem: 6,17 em
<3 px, medido. Foi a suíte `tone-test` de uma métrica só que enterrou essa
informação por duas etapas.

## Adiado por decisão sua — curadoria de seeds

**Você disse:** "o gerador não precisa ser perfeito. Mas quando o usuário cria,
podemos editar sim. Fazer essa curadoria de seeds por enquanto é demais."

Registrado para não voltar à fila sem você pedir. O problema continua medido e
real — a densidade de um mundo gerado depende do sorteio, e o botão "Draw a hero"
pode entregar uma folha bem servida ou uma com metade vazia —, mas **não é
prioridade**: a resposta certa para uma seed ruim é o usuário editar, e o editor
já permite isso em todas as camadas.

**Voltamos aqui quando:** (a) o hero passar a ser vendido/entregue a terceiros,
onde "sorteie de novo" não é resposta, ou (b) aparecer evidência de que uma fração
grande das seeds é ruim. Até lá, fica fora do plano de propósito.

---

## Passo 2 — E2: vida no mar

**Por quê depois dos dois acima:** é aditivo, mas é onde o dourado espalhado
nasce (item 3 da tabela de distâncias). Navios, serpentes, baleias e monstros
**já existem como estampas** — o que falta é colocá-los de forma coerente: em
rotas, em grupos, longe da costa, e em quantidade que a referência tem.

**O que medir antes:** contar as figuras da referência por região (a grade 6×4 da
`ETAPA-E.md` já mostra onde o dourado está). O alvo não é "muitos barcos": é a
mesma distribuição.

**Critério de aceite:** dourado na folha **≥ 17,5%**, e a distribuição em grade
6×4 sem nenhuma célula abaixo de ~6% e sem nenhuma acima de ~40% (hoje: 1,8% no
pior canto inferior e 51,5% na rosa). O segundo critério é o que impede resolver
o número empilhando enfeite na mesma região.

**Risco:** baixo — `sealife-test` já pina que navio não fica em terra nem fora da
costa, e a `living-world-test` roda 5 seeds.

---

## Passo 3 — E5: as estampas desenhadas por código, e o D10

**O que é:** as 52 estampas hoje vêm de um pacote de arte; o E5 é desenhá-las em
código, coerentes entre si. É o passo mais caro da lista e o único que exige
decisão de gosto, não de medida.

**O que ele resolve de quebra:** o **D10** — a cantoneira tem a densidade da
referência (35,0% contra 43,6%) mas não a figura. Fechar isso é desenhar a
criatura assente na voluta. Vale fazer **junto** com o E5, porque é o mesmo tipo
de trabalho e a mesma linguagem de forma.

**Critério de aceite:** dourado na caixa de canto **≥ 41%**, e o ART-STYLE (§2
linguagem de forma, §4 três níveis de valor) continua respeitado — o que a
`pack-visual-test` confere.

---

## Passo 4 — A textura da terra

**O último porque é o menor:** a terra já está em 138 de luminância contra 135
da referência, e a textura em 10,1 contra 16,8. O caminho é o mesmo do passo 1 —
campo de wash em baixa resolução ampliado — aplicado ao `terrainC`.

**Critério de aceite:** sd local 24 px na terra **≥ 14** sem subir o de 8 px
acima de ~6.

---

## O que não fazer (e por quê)

- **Engordar a moldura para subir o dourado da folha.** O número subiria e o mapa
  ficaria pior: a referência tem o dourado no **interior** (grifos, barcos), não
  na borda. Está medido na grade 6×4.
- **Grão fino no mar.** Já foi tentado no E1a: subiu o desvio local de todos os
  tamanhos de janela igualmente e virou sujeira de scanner. A referência é lisa
  com manchas, não granulada.
- **Escurecer a terra para "dar contraste".** A terra está a 3 níveis do alvo. O
  que falta nela é *variação*, não *escuridão*.
- **Mexer em `RELIEF_BASE` de novo sem instrumento.** Três das quatro tentativas
  erradas do E6 foram nesse parâmetro, e as três *pareciam* certas por escrito.

---

## Como cada passo fecha

1. A mudança é medida **antes** (o número de partida, na saída renderizada).
2. O critério de aceite entra na suíte que já cuida daquele assunto — não numa
   suíte nova, a menos que o assunto não tenha uma (`tone-test` existe porque
   nenhuma suíte olhava a folha inteira).
3. Uma bateria completa: **30/30**.
4. O hero é regenerado (`python3 tools/make_hero.py`) e a comparação vai para
   `tests/results/`.
5. Worklog com as tentativas erradas incluídas — são elas que impedem a próxima
   sessão de repeti-las.
6. Commit com mensagem em arquivo.

O passo 1 é o único que precisa de decisão antes de começar: **mancha larga via
campo de ruído em baixa resolução** é o caminho que a medição aponta, mas é uma
reescrita do `paintWater`, não um ajuste. Se preferir ganho menor com risco zero,
o passo 3 (E2) entrega parte do dourado sem tocar em pixel do mar.
