# Lote D — documentos que mentem, e o que a medição desmentiu

_2026-11-23. D1–D6 da lista de pendências._

O lote D tinha seis itens e nenhum deles era uma funcionalidade. Cinco eram
documentação dessincronizada; um era comportamento errado de verdade. A regra
que guiou tudo: **um número que ninguém recomputa vira mentira na data marcada.**
Não bastava corrigir os números — era preciso tirar de circulação a possibilidade
de eles voltarem a divergir.

---

## O que estava errado, medido antes de mexer

| Item | O que o documento dizia | O que era |
|---|---|---|
| README | 21 suítes, `doors (34)`, total 392/433 | **24 suítes reais**, `doors` 35, e três suítes (`plates`, `responsive`, `terrain-color`) nem apareciam |
| TESTING.md | "As 23 suítes", tabela escrita à mão, bateria com 22 nomes | mesma lista, e a bateria sugerida **não rodava** três das suítes |
| UI-AUDIT.md | "`h1` três vezes" como defeito grave | os três `h1` estão em `#dashboard`, `#editor` e `#livingWorld` — três telas que nunca aparecem juntas. Não é defeito |
| AUDIT.md §3.7 | pacote "classic" inalcançável | verdadeiro: `setArtPack` só existia em `window.__rf` |
| PENDENCIAS.md | D6 "6/11 estágios, sem aviso" | verdadeiro, e pior do que estava escrito (ver abaixo) |

---

## D1 + D5 — a tabela passa a ser gerada

`tools/test_table.py`:

1. descobre as suítes com `tests/*-test.mjs` — o diretório é a fonte da verdade;
2. roda cada uma e lê **a última linha que a própria suíte imprime**
   (`N/M … checks passed`);
3. reescreve a tabela entre `<!-- BEGIN GENERATED -->` e `<!-- END GENERATED -->`
   no `TESTING.md`;
4. **falha** se uma suíte existir sem descrição no dicionário `DESC` (uma suíte
   nova ganha nome, não número);
5. **se recusa** a documentar uma suíte vermelha, com a razão na tela.

O `--keep` reaproveita as contagens já escritas, para edição só de prosa que não
exige o servidor no ar.

O README perdeu a tabela inteira e ganhou três linhas apontando para a gerada.
Uma tabela em dois lugares é duas chances de divergir; agora há uma.

**Medido no fechamento:** 26 suítes, **493 verificações**, tabela batendo com a
execução.

---

## D6 — sair do Living World agora cancela

### O defeito, medido

Instrumentei `lwSetStage` e `performance.now()` dentro da página. Com Back
pressionado 600 ms depois do Generate:

```
estágios que chegaram a 'done' depois da saída: 10 de 11
```

Todos rodaram. O último, `history`, terminou 1,5 s depois de a pessoa já estar na
home. `LW.running` só voltava a `false` no fim.

### A correção

Um **token de geração**. Cada execução guarda o seu número; sair incrementa o
contador. Em cada fronteira de estágio (os 10 `await lwTick()`) a execução
confere o token e desiste.

```js
const myRun = ++lwRunToken;         // ao começar
const alive = () => myRun === lwRunToken;
await lwTick(); if(!alive()){ LW.running=false; return; }   // 10 vezes
```

Contador e não booleano de propósito: um Generate depois de um cancelamento não
pode ser morto pela checagem da execução anterior. Há um check para isso.

### O contrato, com precisão

Um laço síncrono não pode ser interrompido no meio — só não ser reentrado. Então
a promessa é **"nenhum estágio novo começa"**, não "o estágio em curso para".
O teste mede exatamente isso, em tempo de página (não de parede):

```
8 de 11 estágios rodaram; 8 tinham terminado quando o cancelamento entrou
3 estágios caros não rodaram
```

### Uma armadilha de medição que vale registrar

O clique automatizado levava **2,3 s** para voltar do `page.click`. Não era o
cancelamento lento: o gerador satura o main thread com tarefas de 50–200 ms e o
clique do Playwright entra na fila. Medido: 28 long tasks durante a geração, a
maior 196 ms, e o `lwCancel` só executou 4,6 s depois do pedido.

Por isso o teste **não** mede tempo de parede. Mede:
- o instante do cancelamento **dentro da página**;
- quantos estágios tinham terminado naquele instante;
- quantos terminaram depois.

Resultado com a correção: **zero eventos de estágio depois do cancelamento.**

### O que mais caiu junto

Um mundo cancelado tem assentamentos e relevo — é uma ruína, não um mapa. Antes,
"Open in editor" e "Export heightmap" aceitavam a ruína calada. Agora `LW.complete`
só é `true` quando o último estágio roda, e as duas portas recusam com uma frase
que diz o que fazer.

**Suíte:** `lw-cancel-test.mjs`, 23 verificações.

---

## D3 — o pacote vector vira escolha, e o catálogo para de perder estampas

`setArtPack` morava no `__rf` e em lugar nenhum mais. Virou:
- dois botões (Watercolour / Vector kit) com `aria-pressed` no painel de carimbos;
- preferência em `localStorage.realmforge.artPack`, sobrevivendo ao reload;
- um valor inválido é recusado, não gravado.

### O defeito que apareceu ao testar

Ao trocar para o kit, o catálogo caiu de **52 para 51** estampas. A estampa que
sumia era `camp`.

Causa: `sprites/` tem 52 arquivos, mas o kit vector **não tem `camp.png`** — 51
de 52. E o `onerror` do carregador fazia `delete spriteImages[id]`, o que remove a
estampa da grade.

A troca: sem bitmap em nenhum pacote, a estampa cai na **estampa vetorial
procedural**, que o renderizador já sabia desenhar, e continua colocável com o
selo `vector`. Contagem depois: **52 → 52**.

Vale notar o que isso diz do produto: o modo "vetor" nunca deveria ter dependido
de arquivo. O fallback procedural existe desde antes; o que faltava era não
apagar a lista.

**Suíte:** `pack-switch-test.mjs`, 12 verificações.

---

## D2 — a ferramenta está pronta; a decisão é do dono

`tools/make_hero.py` regenera a placa pelo mesmo caminho das miniaturas da home
(`generateWorld` → `render` em 1400×900 → `ageThumb`), com seed fixo para o
resultado ser reproduzível, e `--check` que falha quando a imagem é mais velha
que o gerador.

**O que a medição mostrou, e é o oposto do esperado:** a imagem antiga é uma
ilustração pintada de um mapa-múndi fantástico, muito bonita. A gerada é
honesta e visivelmente mais fraca. Comparação em `tests/results/d2-hero-compare.jpg`.

Então D2 não é mais "regenerar e pronto". É uma decisão de produto com três
saídas, e está em `PENDENCIAS.md` §"A decisão do hero". O arquivo atual da home
está com a melhor das candidatas geradas (`fantasy`, seed 91), mas o commit
guarda a troca para a decisão.

---

## Um defeito de teste que passou a ter causa provada

`doors` falhava 1 em 7 execuções, em "a road can be picked with Select". O
registro anterior dizia "sem prova".

Medi o estado no momento da falha: **1 dos 9 pontos do caminho tinha um stamp
por cima**, e o teste escolhia *o primeiro ponto sem stamp* — que podia estar a
dois pixels da borda de outro. O clique é entregue em espaço de tela; um pixel de
arredondamento vale vários no mundo.

A correção é na estratégia do teste, não no produto: escolher o ponto **mais
distante** de todo stamp alcançável, ou seja, o meio de um trecho livre, que é
onde uma mão miraria.

Medido depois, em duas execuções: **141 e 74 unidades de mundo** de folga até a
estampa mais próxima. Antes, efetivamente zero.

---

## Um defeito de teste meu, pego pela própria bateria

`pack-switch` passou 3 vezes isolada e falhou na bateria: 11/12.

Causa: a suíte comparava a contagem do catálogo antes e depois da troca, e a
captura do "antes" acontecia enquanto os arquivos de estampa ainda estavam
chegando. Com a CPU ocupada pelas suítes anteriores, o decode é mais lento e o
"antes" saía menor — a suíte culpava o produto pelo próprio tempo.

Correção: esperar o catálogo **parar de mudar** (três leituras seguidas iguais) e
comparar **os ids**, não a contagem. A asserção ficou mais forte, não mais fraca:
a mesma quantidade de estampas não prova que são as mesmas.

Validado nas duas condições: 3× isolada e a bateria completa.

---

## Fechamento

| | |
|---|---|
| Suítes | **26** (duas novas: `lw-cancel` 23, `pack-switch` 12) |
| Verificações | **493**, todas verdes em série |
| Ferramentas novas | `tools/test_table.py`, `tools/make_hero.py` |
| Defeitos de produto corrigidos | 3 (D6 cancelamento, D3 catálogo perdendo estampa, e a ruína exportável) |
| Defeitos de teste com causa provada | 2 (`doors` e `pack-switch`) |
| Documentos corrigidos | README, TESTING, UI-AUDIT, AUDIT §3.7, PENDENCIAS |
| Pendência que virou decisão | **D2, o hero** |

O que não mudou: nenhum comportamento de desenho, nenhuma das 24 suítes que já
passavam.
