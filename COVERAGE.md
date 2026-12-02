# Cobertura — o que as suítes tocam, e o que ninguém toca

Documento de dívida de teste. Não é uma lista de desejos: cada item abaixo foi
verificado nesta rodada, com o resultado medido registrado.

**Base da varredura: 31 suítes, 550 verificações — medido quando o documento foi
escrito.** O documento é um retrato, não um placar: os itens abaixo descrevem o
que as suítes cobriam naquela data, e continuam sendo a lista de dívida de
teste. Para o estado de hoje existe uma fonte só, e é
[`TESTING.md`](TESTING.md#as-suítes), cuja tabela é medida por
`tools/test_table.py` — qualquer número de suíte/verificação fora dela é
história. `tools/docaudit.py` falha se este arquivo voltar a afirmar um total.

---

## Como a medição foi feita

Não por opinião. O cruzamento foi mecânico:

1. Extrair do `src/template.html` todo `<button>`, `<input>`, `<select>` e
   `<canvas>` **com id** — 106 controles.
2. Procurar cada id em todos os `tests/*-test.mjs` — o id aparece ou não.
3. Para os que nunca aparecem, **clicar em cada um** e verificar se mudam o
   estado que deveriam mudar.

O passo 2 é grosseiro de propósito: um id pode aparecer num teste e ainda assim
não ter o comportamento verificado. A lista abaixo é o **piso** da dívida, não o
teto.

---

## O número

| | |
|---|---|
| Controles interativos com id | **106** |
| Citados em algum teste | **54** |
| Nunca citados | **52** |

Dos 52 nunca citados, **12 estavam de fato quebrados ou sem cobertura de
comportamento**. Os outros 40 funcionam; só não têm teste que os segure.

---

## Interfaces sem nenhum teste de acessibilidade

Isto é dívida **medida**, não estimada: a suíte `a11y` abre o editor e cobre
apenas o editor. As outras duas telas nunca foram auditadas com o mesmo rigor.

| Tela | Controles | Nome acessível | Foco visível | Navegação por teclado |
|---|---|---|---|---|
| Home (dashboard) | 9 botões + 9 cartões | ✅ medido | ✅ | ✅ 9/9 |
| Editor | ~80 | ✅ medido | ✅ | ✅ 10 teclas |
| Living World | 30 | ✅ medido | ✅ | ✅ Enter funciona |

**Resolvido em 2026-11-27.** A suíte `a11y` cobria só o editor. Ao estender às
três telas apareceu o último caso do defeito de `<div>` com `onclick`: os 9
cartões da home, 0 focáveis por teclado — o mesmo padrão do catálogo de estampas.
Agora são `<button>` reais, e Enter abre o mundo focado. `a11y`: 24 verificações.

---

## Fora de qualquer teste por natureza

| Item | Por quê | O que existe |
|---|---|---|
| **Persistência entre sessões** | cada teste começa num navegador novo; o autosave é testado na mesma sessão | 13 verificações de autosave, nenhuma de "fechar e reabrir" |
| **Safari / Firefox** | só Chromium está instalado | nada |
| **Toque em tela pequena** | viewport de teste é 1500×950 | nada — sem emulação de toque |
| **`prefers-reduced-motion`** | o CSS tem a media query | nunca verificado que ela funciona |
| **Modo offline real** | a alegação "Runs offline" é feita na home | nada — o app não é PWA e o teste nunca corta a rede |
| **Muitos mapas salvos** | a cota do localStorage é tratada no código | nada que encha a cota de propósito |

---

## O que a varredura achou quebrado

### Corrigido nesta rodada

**"Stamp options" / "Shape options" fechavam o painel que deviam abrir.**
Os dois botões chamavam `setTool()`, e `setTool()` limpa a seleção. Resultado:
clicar em "Stamp options" com uma estampa selecionada apagava `S.selected`, o
`syncSelectionUI()` escondia o painel, e o botão fechava justamente o que
prometia abrir. Corrigido com `openToolOptions()`, que troca de ferramenta sem
tocar na seleção.

**Contraste abaixo da AA nos cartões e nos botões preenchidos.** O accent
`#a85a2a` sobre o papel `#f5edd6` mede 4,32:1 — abaixo do 4,5:1. Eram as tags
dos cartões da home e todo botão ferrugem das três telas (14 ocorrências). A
suíte antiga não via porque conferia dois pares de cor conhecidos pelo nome.
Agora ela varre todo nó de texto visível nas três telas, resolve o fundo
subindo a árvore e inclui botões. Accent escurecido para `#9a4f22` (5,11:1) e
`#8f4a20` nos botões preenchidos (5,67:1).

### Continua aberto

**Geração do Living World abandonada a meio deixa estado parcial.** Sair da tela
no meio de `lwGenerate()` não cancela a geração: ela termina em segundo plano.
Medido: saída com `LW.running=true`, 4 s depois `running=false` e
`snapshots=6` — seis estágios de onze. Não há estado corrompido nem erro, mas
também não há aviso; a próxima geração simplesmente recomeça. Comportamento
aceitável, decisão não tomada.

---

## O que foi verificado e está correto (40 controles)

Registro para não refazer a varredura:

| Área | Resultado |
|---|---|
| `undoBtn2` / `redoBtn2` | desfaz e refaz: 1 → 0 → 1 estampas |
| `brushOpacity`, `brushHard`, `landRough`, `lightStr` | todos escrevem o estado |
| `brushSize3` | ligado via `sizeMirrors` — os três sliders espelham `S.brushSize` |
| Estampa: `dupStamp`, `flipStamp`, `delStamp`, `stampScale`, `stampRot` | 1 → 2 → 1 objetos; escala 120, rotação 45, flip true aplicados |
| Texto: `textInput`, `fontSize`, `textColor`, `delText` | rótulo colocado com fonte Cinzel a 48 px, apagado |
| Shape: `delShape` | apagado |
| `exportJpgBtn` / `exportJsonBtn` | `untitled-realm-2048px.jpg` e `realmforge-project.json` baixados |
| `borderSelect` × 3, `showTitle`, `agedCheck`, `showGrid` | os quatro mudam o canvas (3 bordas → 3 resultados distintos) |
| `statusbarHelp` | abre a ajuda |
| `pixelEditorBtn` + `pixelErase/Clear/Download` | modal abre, os três botões visíveis |
| `spriteUpload` | input existe, aceita `image/*` |
| Living World: `lwPlates`, `lwLand`, `lwTect`, `lwEro`, `lwClim`, `lwCult`, `lwHist` | a config alimenta o gerador: 14 placas → 14, 6 culturas → 6, história até 2000 |
| `lwDiceBtn` | sorteia seed nova |
| `ratioSelect` (6 proporções) | alturas corretas: 1:1 → 1600, 3:4 → 2130, 2:1 → 800 |

Robustez sob erro, também medida:

| Cenário | Resultado |
|---|---|
| Sair do Living World no meio da geração | termina em segundo plano, sem exceção |
| Pedir geração concorrente | a segunda é recusada por `LW.running`, a primeira completa |
| Randomize no meio de um arrasto | 89 objetos, estado consistente, sem erro |
| Export 8000×5000 | renderiza em 2,9 s, sem exceção |

---

## Duas lições de método

1. **O `render()` do app é assíncrono por baixo.** Fotografar o canvas logo
   depois de chamar `render()` mede o quadro anterior. Para comparar, usar
   `render(g, W, H)` num canvas próprio — é o mesmo caminho do export e é
   síncrono. Duas suspeitas de bug nasceram desse erro, e as duas eram falsas.
2. **`setTool()` limpa a seleção.** Qualquer teste que selecione algo e depois
   troque de ferramenta vai medir estado vazio e culpar o código errado.
