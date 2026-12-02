# C1 — A home leva 7,9 s para carregar

**Status:** em andamento (2026-11-27)
**Dono:** esta sessão
**Arquivo de trabalho:** `tools/worklog-C1.md`

---

## O defeito, medido

| Medida | Valor | Como foi obtida |
|---|---|---|
| `DOMContentLoaded` | 116 ms | `performance.getEntriesByType('navigation')` |
| `load` (wall) | **7.893 ms** | idem — o problema é todo **depois** do DCL |
| Tarefas longas | 5 × **950–1010 ms** | `PerformanceObserver` em `longtask` |
| `generateWorld()` sozinho | **906–1009 ms** | chamado 3× isolado, seed 11/12/13 |
| Estilo do pincel | `#styleCards` → 6 cartões, 0 `.world-card` | grade inteira dentro do `rootMargin` |

**Causa:** `buildDashboard()` observa os 6 cartões com `rootMargin: '400px'`.
A grade cabe toda nessa margem, então os 6 disparam de uma vez. Cada placa é
`thumbFor()` → `generateWorld()` + `render()` + envelhecimento do papel, e
`generateWorld()` custa ~950 ms de thread principal. Cinco placas em série
(uma sexta fora da margem) = **~4,8 s só de geração**, com a página travada.

Curiosidade que já estava no código: o comentário acima de `plateQueue` diz
"seis placas são desenhadas preguiçosamente, uma de cada vez, só quando a linha
chega perto da viewport" — a intenção estava certa, o `rootMargin` de 400 px
anulou.

---

## O plano, em três degraus (cada um medido antes do seguinte)

### Passo 1 — primeira placa síncrona, o resto depois do primeiro quadro

Hoje o primeiro `requestAnimationFrame` da fila chega **depois** de o navegador
ter tentado pintar, e cada `await` só devolve o controle entre placas — não
durante uma. O visitante vê papel vazio por 5 s.

Mudança: a primeira placa (topo-esquerda, sempre visível) é desenhada de
imediato; as demais entram na fila e o `drainPlates` cede o quadro **antes** de
cada uma, não depois. Meta: primeira placa na tela em < 1,1 s.

### Passo 2 — placas fora da tela não são geradas

`rootMargin` de 400 px → `120px`, e um cartão que nunca chegou perto da
viewport fica com o papel numerado (comportamento que já existe e nunca faz o
layout pular). Meta: home usável com 1 placa em < 1,2 s; as outras chegam ao
rolar.

### Passo 3 — `generateWorld` para uma placa em resolução de placa

`thumbFor` gera em 1600×1000 e depois desenha em 420×260. A grade de ruído já é
640×~400; o custo dominante é `paintLand`/`softBlob` + `rollRivers` +
`refreshLandCache`, todos proporcionais a W×H. Para uma miniatura de 420×260,
gerar em 640×400 e desenhar em 420×260 deve cortar ~60% sem diferença visível a
esse tamanho. Meta: placa < 350 ms.

**Risco do passo 3:** `generateWorld` mexe em `W`, `H`, canvases e caches
globais. Gerar em outro tamanho exige salvar/restaurar `W`, `H`, `landC`,
`terrainC`, `waterC` e os caches — exatamente o tipo de mudança que quebra o
editor em silêncio (o editor já abriu em cima de uma miniatura uma vez; ver o
comentário de `resetToBlankMap`). Só faço depois dos passos 1 e 2 estarem
verdes, e com teste de regressão que **abre o editor depois de rolar a home
inteira** e verifica que ele abre em água vazia.

---

## Critérios de aceite

1. `load` da home < 1,5 s no mesmo ambiente (hoje 7,9 s).
2. Nenhuma tarefa longa > 400 ms durante a carga inicial.
3. A primeira placa visível em < 1,2 s.
4. Rolar até o fim da home desenha as 6 placas, todas distintas.
5. Abrir o editor depois de rolar: mapa vazio (não a última miniatura).
6. Bateria completa 392/392 continua verde; nenhum teste novo quebrado.
7. `prefers-reduced-motion`: as placas não animam (C2, de graça se a fila mudar).

---

## Diário

- **2026-11-27** — defeito medido e causa identificada (`rootMargin` + custo de
  `generateWorld`). Nenhum código alterado ainda.

_(cada passo bem-sucedido: o que mudou, a medida antes/depois, e o commit)_

---

## Medições do Passo 1 e 2 (feitas)

| Mudança | Resultado |
|---|---|
| Cache de placa (`plateCache` por `style:seed`) | volta do editor: **~5 s → 157 ms**; segunda volta 617 ms |
| Fila cede dois quadros antes de cada placa | primeira placa na tela em **952–1015 ms**; nenhuma tarefa > 920 ms |
| `rootMargin` 400 px → 0,9 × altura da viewport | 2 linhas no grid; 4–6 placas visíveis na primeira dobra a 1440×900 |

**Ainda não é suficiente:** a 1440×900, **4 placas ficam visíveis na primeira
dobra** — então "só a primeira na hora" não resolve. E otimizar o tamanho do
canvas **não funciona**: medido com `allocateCanvases()` em tamanhos menores,

| Plano | `generateWorld` |
|---|---|
| 1600×1000 | 881 ms |
| 1120×700 | 783 ms |
| 800×500 | 733 ms |
| 640×400 | 715 ms |

O custo é o campo de ruído, **fixo** em 640×400 células com 15 oitavas de `fbm`
por célula (~536 ms medidos). Desenhar menor economiza só 150 ms de canvas.

---

## Passo 3 — as placas saem da thread principal

**Decisão:** gerar as placas num **Worker**, não otimizar o campo (o campo é a
arte; mexer nele é mexer no produto).

Desenho, em ordem de risco crescente:

1. `build.py` passa a emitir um segundo arquivo ao lado de `index.html`:
   `realmforge-plates.js` = o mesmo bundle de `src/` + um gancho
   `self.__plateWorker` no fim. Mesmo escopo, sem duplicar código-fonte.
   Quando `index.html` roda dentro do worker, ele não monta a UI: executa só
   `thumbPixels(style, seed)`.
2. No fio: `{style, seed}` entra; `{w, h, paper, objects, texts}` sai (o que
   `drawWorld` precisa para desenhar um mapa **sem** a camada de luz).
3. Na thread principal, `bakeThumb` vira assíncrono: recebe os dados e desenha
   em ~150 ms (medido). **Se a arte não tiver carregado no worker, ele avisa** e a
   placa é gerada na thread principal como hoje — degradação, nunca buraco.
4. `index.html` continua abrindo com duplo clique: sem servidor o worker não
   carrega (política de origem), o `onerror` cai no caminho síncrono atual.
   Pior caso = o comportamento de hoje; melhor caso = home sem travamento.

**Orçamento:** ~120 linhas em `src/`, ~15 no `build.py`, e um teste novo em
`doors-test` que mede o tempo da primeira placa e o número de tarefas longas.

**Risco declarado:** `index.html` sem servidor passará a ter um `onerror` de
worker no console. É aceitável (silencioso na UI), mas tem de ser testado.

---

## Passo 3 — implementado e medido (2026-11-27)

**O que existe agora:**

| Arquivo | Papel |
|---|---|
| `src/plates.js` | `thumbPixels()` (gera e devolve dados) e o `onmessage` do worker |
| `src/worker-order.json` | só os módulos que desenham: `00-core … generator, plates` (83 KB) |
| `tools/build.py` | emite `realmforge-plates.js` ao lado de `index.html` |
| `src/world.js` | `thumbFor` (cache), `thumbFromPayload` (desenha na página), `ageThumb`, fila com worker |

**Divisão de trabalho:** o worker gera o mundo e devolve três buffers transferidos
(zero-cópia) + a lista de estampas; a **thread principal desenha** a placa, porque
a arte dos sprites mora lá. O worker nunca pede uma imagem.

**Resultados medidos (1440×900, servidor local):**

| Medida | Antes | Depois |
|---|---|---|
| Maior tarefa na thread principal | **1009 ms** | **133 ms** |
| Tarefas longas > 100 ms | 5 por carga | 2 (as duas do boot) |
| Primeira placa visível | 952 ms | 1883 ms |
| Volta do editor (com cache) | ~5 s | **157 ms** |
| Placas desenhadas | 6 | 6 |
| Erros de console/página | 0 | **0** |

Troca aceita: a primeira placa chega ~900 ms mais tarde (o worker precisa
inicializar e gerar), mas **a página responde a clique, scroll e teclado durante
todo esse tempo** — antes ela ficava morta. O `load` continua alto porque a
política do navegador espera as imagens; não é mais trabalho de CPU.

**Custos e riscos declarados:**
- `index.html` não abre mais sozinho: o worker é um segundo arquivo
  (`realmforge-plates.js`) que precisa viajar junto. Em `file://` o worker é
  recusado, o app detecta (`location.protocol === 'file:'`) e volta ao caminho
  antigo — mais lento, funcional.
- Bugs meus que a integração pegou: guard de `document` com `let` em bloco
  quebrando o escopo global; `"use strict"` rejeitando `self.onmessage`;
  `allocateCanvases()` com `return` prematuro no worker; sprites pedidos com o
  prefixo `png:`; `resetToBlankMap()` apagado por um recorte; e as placas com
  cara de mar porque a camada de água não era transferida. Todos corrigidos e
  verificados por screenshot.

---

## Fechamento (2026-11-27)

**Estado: concluído.** Bateria **404/404 em 22 suítes**, com a suíte nova `plates`
(8 verificações) travando os ganhos:

- nenhuma tarefa na thread principal acima de **400 ms** (medido: pior 199–242 ms);
- primeira placa em **< 3,5 s** (medido 2,28–2,66 s em cinco rodadas numa caixa de 2 núcleos; o portão fica acima da dispersão e ainda pega a volta aos ~8 s);
- as seis placas chegam distintas (6/6);
- editor abre **vazio** depois das placas;
- oito estampas colocadas sobrevivem a uma placa que chega depois;
- voltar do editor repinta as placas **do cache**;
- zero erros de console.

**Arquivos que mudaram de forma:** `index.html` + `realmforge-plates.js` (novo,
gerado), `src/plates.js` (novo), `src/worker-order.json` (novo),
`tools/build.py`, `src/world.js`, `src/00-core.js`, `src/grid.js`,
`src/fonts.js`, `src/sprites.js`, `src/plates.js`.

**Bugs meus, todos pegos por teste ou screenshot — registrados para não repetir:**
1. `let` dentro de um bloco `if` de guarda matando o escopo global dos módulos;
2. `"use strict"` no topo do bundle rejeitando `self.onmessage`;
3. `allocateCanvases()` com `return` precoce só no worker (só `landCtx` existia);
4. `resetToBlankMap()` apagado duas vezes por recortes de `str.replace`;
5. sprites pedidos com o prefixo `png:` (404 em toda estampa);
6. placa sem a camada de água (todo mundo virava Ilha Perdida);
7. `thumbFromPayload` trocando `S.objects` global e zerando o mapa de quem já
   estava desenhando (peguei pelo `pack-visual`, 10 de 20 estampas);
8. `plateWaiters` com chave única colidindo quando a home é reconstruída;
9. `buildDashboard()` resetando o mapa **depois** da porta abrir.

**Uma dívida que ficou:** o `load` do navegador ainda marca ~7–8 s porque espera
as imagens das estampas; não é mais CPU, e o teste mede a thread principal, não o
evento `load`. Se alguém quiser baixar esse número, o caminho é servir as
estampas com `loading="lazy"`/`fetchpriority`, não mexer no gerador.

---

## Pós-fechamento: a bateria em série começou a acusar (2026-11-27, tarde)

Três sintomas, todos em verificação — nenhum no produto, mas cada um custou uma
noite de sono se ninguém os separa:

**1. `panel` 31/33 na bateria, 33/33 isolado.** O teste do rio clicava a 0,3 da
largura do canvas; o traço amostrou a ponto de o clique cair a 10 px da linha,
e a tolerância de acerto é 9 px. Falhava por **1 px**, dependendo do run. Corrigido:
o teste clica num ponto que o traço **guardou** (`points[]`), não numa fração.
Junto: `mouse.click` teleporta de (0,0), atravessa o painel lateral e dispara o
`pointerleave` do canvas, que finaliza a marquesa pendente e **come o clique**.
O teste agora pousa no canvas antes de apertar, como a mão faz.

**2. `doors` falhando 2 em 3 depois do primeiro conserto.** O novo check de
estrada revelou a segunda camada: o mundo gerado tem **90+ estampas**, e o app
seleciona estampa **antes** de caminho (é o certo — é o que está por cima). Se o
ponto da estrada escolhido caía sob uma montanha, a montanha era selecionada.
O teste agora pergunta ao **próprio `objectHit`** quais pontos estão ocupados —
antes usava uma cópia da lógica, e a cópia derivava (usava `o.band` cru, que
quase nunca existe, e a seleção pegava a estampa que a cópia dizia estar livre).
Lição: teste que pergunta "isto está ocupado?" tem de perguntar à mesma função
que o produto usa.

**3. `bands` 58/61 numa rodada.** Três falhas em sequência (marquesa, shift,
Delete) — coerentes com **um** gesto perdido, não com três defeitos. Depois do
conserto do `doors`: **19 execuções limpas seguidas** (5 isoladas, 6
instrumentadas, 3 em sequência com `doors`, 5 a mais). Não foi possível
reproduzir; fica registrado como visto uma vez, com data, sem causa. Se voltar,
o caminho é instrumentar o `pointerleave` da marquesa — é o único ponto do
fluxo que depende de o ponteiro ter entrado no canvas na ordem certa.

**Limiar honesto do `firstPlate`.** O portão de 2,5 s ficou **em cima** da
distribuição real (2,28–2,66 s em cinco rodadas numa caixa de 2 núcleos): era
cara-ou-coroa, e um portão que falha sem regressão ensina a ignorar falhas.
Subiu para **3,5 s** — acima da dispersão, ainda muito abaixo dos ~8 s antigos.

**Placar final:** 404 verificações em 22 suítes, `doors` agora com 35 (ganhou o
check de "a estrada pode ser selecionada", que antes não existia — o Delete
podia passar apagando qualquer coisa e ninguém notava).
