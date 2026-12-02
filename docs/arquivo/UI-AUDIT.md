# Auditoria de UI/UX — onde estamos fracos

_Feita em 2026-11-24 contra duas referências públicas. Nada foi alterado no
código: este documento é só diagnóstico._

> **Estado verificado em 2026-11-23.** Este documento é um diagnóstico de
> 2026-11-24 e ficou velho: a maior parte do que ele lista como pendente foi
> corrigida depois. Cada item abaixo está marcado com o que a medição de hoje
> diz. A lista viva de pendências é `PENDENCIAS.md`; o histórico de cada
> correção está em `CHANGELOG.md`.
>
> | Item deste documento | Estado real |
> |---|---|
> | Contraste AA nos textos secundários | **feito** — `a11y` 27/27, varredura de contraste em toda a UI |
> | Escala tipográfica de seis degraus | **feito** — `voice` 12/12, nenhum sétimo tamanho |
> | `·` nas strings meta | **feito** — `voice` verifica que não há |
> | `aria-label` faltando em botões de ferramenta | **feito** — 15/15 com nome; `a11y` falha se um novo entrar sem |
> | Campos sem rótulo | **feito** — 85/85 com nome acessível |
> | Toast sem `aria-live` | **feito** — é uma região `live` e há teste de que a mensagem chega |
> | `prefers-reduced-motion` ausente | **feito** — a regra existe em `style.css` |
> | **`h1` três vezes** | **não é defeito.** Os três `h1` são a marca em três telas distintas (`#dashboard`, `#editor`, `#livingWorld`), cada uma visível sozinha, cada uma com a sua `<section>`. Um `h1` por documento visível é o correto. Medido: os três estão em `div`s separadas que nunca aparecem juntas |
> | Atalhos só descobertos pela tecla `?` | **aberto** — a tecla `?` existe e o modal é testado, mas não há pista visível de que exista |

## As referências

**1. Vercel Web Interface Guidelines** (`vercel-labs/agent-skills`)
Uma checklist de auditoria com mais de 100 regras sobre acessibilidade, estados
de foco, formulários, animação, tipografia, performance e padrões de interação.
É a referência mais seca e mais útil: cada item é verificável.

**2. Anthropic Frontend Design** (`anthropics/skills/frontend-design`)
Guia de direção visual. O ponto central não é "deixe bonito" — é que existe um
conjunto de **tells** que fazem uma interface parecer gerada por máquina, e a
única saída é tomar decisões específicas deste produto. A lista de tells inclui:

- fundo creme quente com serifa de alto contraste e acento terracota;
- tudo em cartões idênticos com o mesmo raio e a mesma sombra cinza;
- **rótulos em MAIÚSCULAS com letter-spacing acima de cada título**;
- strings meta unidas por ponto do meio ("A · B · C");
- seta `→` colada no fim de texto de link e botão;
- monospace para dados pequenos;
- movimento de entrada em cada seção e hover em cada cartão.

Outros princípios úteis: gastar ousadia num lugar só; ter uma escala
tipográfica intencional em vez de tamanhos improvisados; que erros expliquem
como corrigir; que o vazio seja um convite à ação; que o vocabulário da
interface seja consistente do começo ao fim do fluxo.

---

## O que a auditoria mediu

### Contraste (medido, não estimado)

| Par | Razão | AA (4,5) | Observação |
|---|---|---|---|
| `--muted` sobre `--panel` | **7,20** | passa | |
| `--parch` sobre `--panel` | **13,15** | passa | |
| `--gold` sobre `--panel` | **6,95** | passa | |
| Dica do canvas sobre o mar | 5,02 | passa | |
| Dica do canvas sobre **terra clara** | **1,73** | **falha** | fundo `rgba(10,22,36,.88)` cobre bem; o problema é quando o banner está translúcido sobre `#7fae4c` |
| `#8f7d61` sobre o painel | **4,22** | **falha por pouco** | é o texto secundário do cabeçalho, 10,5 px |
| `#6b5c47` sobre o painel | **2,60** | **falha** | são as notas explicativas em itálico, 10,5 px — o texto mais difícil de ler do app |

### Acessibilidade

| Regra | Estado |
|---|---|
| Botões só de ícone com `aria-label` | **0 de 15** — todos dependem de `title` |
| Controles de formulário com `<label>` associado | **0 de 41** |
| Notificações com `aria-live` | **ausente** — o toast é invisível para leitor de tela |
| Foco visível | usa o `outline: auto` do navegador, não um anel próprio |
| `prefers-reduced-motion` | **0 ocorrências** |
| Hierarquia de títulos | `h1` aparece **3 vezes** (logo, hero, mais um) |
| Semântica de botão | **boa** — tudo é `<button>`, nada de `<div onclick>` |
| `user-scalable=no` | ausente — correto |

### Interação

| Item | Estado |
|---|---|
| Alvo de toque | **46×46 px** nos botões de ferramenta, nenhum controle abaixo de 24 px |
| `touch-action` | presente em 2 regras |
| Atalhos de teclado | existem e funcionam, mas **não estão documentados na interface** |
| Descoberta de função | depende de `title=` — não aparece no toque, e demora 1 s no mouse |

---

## Os quatro problemas de verdade

> **Correção pós-medição:** o problema 1 abaixo lista os defeitos de
> acessibilidade de 2026-11-24. Quase todos foram corrigidos e têm suíte
> própria; a tabela no topo deste arquivo diz qual. O que resta de real é a
> descoberta de atalhos.

### 1. Acessibilidade não existe — e não é detalhe cosmético

Zero rótulos acessíveis em 15 botões de ícone, zero `<label>` em 41 campos,
toast sem `aria-live`. Um leitor de tela não consegue operar o editor.

O que mais incomoda é que os nomes **já existem**: cada botão tem
`title="Add Land (L)"`. É uma linha de trabalho por botão converter isso em
`aria-label`, e o rótulo visível já está ali embaixo do ícone.

### 2. A interface não é descobrível

Este é o problema que mais custa a um usuário novo, e o que a auditoria de
design marca como o mais grave.

- **13 teclas de atalho existem e nenhuma aparece na tela.** O rodapé menciona
  `Ctrl+Z`, `Del` e `Scroll`. Nada sobre `L`, `B`, `S`, `G`, `R`.
- A única explicação de uma ferramenta é `title=`, que não existe no toque.
- O painel mostra as opções da ferramenta ativa — bom — mas não mostra **que
  outras ferramentas existem** e o que fazem.

### 3. A voz da interface é inconsistente

O app fala três línguas ao mesmo tempo:

| Registro | Exemplo |
|---|---|
| Instrução | "Drag to sculpt continents." |
| Poético | "Edge — irregular, like a real coast" |
| Jargão | "Köppen-style classification", "Dijkstra", "FBM" |

Nenhum é errado isoladamente; juntos, o produto parece escrito por três
pessoas. A regra que falta é: **o texto da interface descreve o que a pessoa
faz; o texto de documentação explica como funciona.** "Placas tectônicas" pode
aparecer numa tela de inspeção; não deveria ser o rótulo de um controle.

### 4. Não há sistema tipográfico — há tamanhos

Contei os tamanhos de fonte em uso no CSS: **7, 8, 9, 10, 11, 12, 13, 14, 15,
16, 17, 19, 20, 22, 24, 26, 32, 42 px**. Dezoito tamanhos distintos, nenhuma
escala. Os raios de borda também se dividem entre `0`, `1px`, `2px` e `50%` sem
critério declarado.

Isso se vê: a interface parece "apertada em alguns lugares e frouxa em outros"
sem que se saiba dizer por quê. Uma escala de seis degraus resolveria.

---

## Uma nota sobre "parecer IA"

O app usa alguns dos tells listados pelo guia de design:

- rótulos em **CAIXA ALTA COM LETTER-SPACING** nas abas (Tool / Map / Scene) e
  nos títulos de seção;
- strings unidas por `·` no rodapé ("RealmForge · Ctrl+Z undo · Del delete");
- monospace em textos pequenos de dados.

O ponto do guia não é que esses recursos sejam proibidos — é que **eles
aparecem independentemente do assunto**. Num editor de cartografia, o que
deveria guiar as escolhas é o vocabulário da cartografia antiga: gravura,
tipografia de livro, tinta e pergaminho. A paleta já faz isso bem; a tipografia
e os rótulos ainda são genéricos.

---

## O que eu faria, em ordem de retorno

| # | Trabalho | Esforço | Por quê |
|---|---|---|---|
| **1** | Acessibilidade: `aria-label` nos 15 botões, `<label>` nos 41 campos, `aria-live` no toast, anel de foco próprio | **S** | É o único item que **impede o uso**, não só o embeleza |
| **2** | Escala tipográfica de 6 degraus, substituindo os 14 tamanhos avulsos | **S** | Muda a percepção de qualidade em toda a interface de uma vez |
| **3** | Subir o contraste das notas de 2,60 e 4,22 para ≥ 4,5 | **S** | Duas variáveis de cor |
| **4** | Paleta de atalhos visível: uma tecla de ajuda (`?`) com a lista completa, e a tecla no `title` de cada botão | **S** | Resolve a falta de descoberta pela metade mais barata |
| **5** | Passar as dicas e notas por uma revisão de voz única, decidindo a regra "interface descreve a ação" | **S/M** | Coerência custa uma tarde, não uma semana |
| **6** | Tirar os tells de IA: trocar CAIXA ALTA + tracking por versalete ou por caixa de frase; substituir os `·` do rodapé | **S** | Barato e o ganho visual é imediato |
| **7** | Movimento com intenção: `prefers-reduced-motion`, e uma única transição orquestrada no lugar de hovers espalhados | **S/M** | Hoje não há movimento nenhum; o risco é adicionar demais |

**O item 1 é o único inegociável.** Os outros seis são de qualidade percebida.

---

## O que **não** falta

Vale registrar, porque a crítica de UI costuma exagerar:

- os alvos de toque estão bem dimensionados (46 px);
- não há `transition: all`, não há `<div onclick>`, não há `user-scalable=no`;
- o contraste principal (texto sobre painel) é confortável — 7,2 a 13,2;
- o painel em abas resolveu o problema real que existia;
- as mensagens de erro dizem o que fazer ("Browser storage is full. Export the
  JSON instead.").

A base é sólida. O que falta é **acessibilidade**, **descoberta** e uma **escala
tipográfica** — três itens de esforço **S** que mudam a percepção do produto
inteiro.
