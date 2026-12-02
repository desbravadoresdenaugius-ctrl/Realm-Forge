# O que as capturas do Inkarnate ensinaram

Registro do conhecimento extraído das **oito capturas do editor do Inkarnate**
enviadas em 2026-11-23 (`uploads/image-4.png` … `image-9.png`, mais duas telas
anteriores). Os arquivos foram apagados depois deste registro — o que havia neles
de aproveitável está aqui, e o que não estava é dito embaixo.

Este documento existe para uma coisa só: **não precisar da imagem de novo**. Cada
afirmação abaixo foi lida numa tela, e as que viraram código estão marcadas.

---

## 1. A anatomia do painel de ferramenta

Toda ferramenta deles usa a mesma estrutura, e é isso que faz a interface parecer
disciplinada:

```
┌─────────────────────────────┐
│ Nome da ferramenta       ×  │   título + fechar
├─────────────────────────────┤
│ [preview grande do pincel]  │   a coisa que você vai usar, grande
├─────────────────────────────┤
│ Scale         100 %         │   sliders com campo numérico colado
│ Rotation        0  [↺]      │
│ Sublayer        0           │
├─────────────────────────────┤
│ Opacity       100 %         │
│ Shadow     [None ▾]         │
│ Blend Mode [Normal ▾]       │
│ □ Blur  ★PAID               │
│ ☑ Clip Mask                 │
├─────────────────────────────┤
│ Place  [One][Many] [Auto]   │   como a ferramenta coloca
└─────────────────────────────┘
```

Três lições que não são sobre recurso, e sim sobre arranjo:

1. **Blocos com cabeçalho**, agrupados por assunto: colocação, aparência, ordem.
   Nós temos os mesmos controles, espalhados sem agrupamento.
2. **Todo slider tem um campo numérico ao lado.** Você vê a proporção e digita o
   valor exato. Nós temos isso em alguns lugares, não em todos.
3. **O preview fica no topo**, grande, para o pincel e para a estampa. A pessoa vê
   o que selecionou sem procurar.

## 2. Indicadores de recurso pago

Itens que exigem assinatura aparecem na lista com **★PAID** e o controle fica
desabilitado, em vez de escondido. Na tela: **Blur**, **Color Adjustments**,
**Transform**.

**Ideia aproveitável mesmo sem plano pago:** mostrar o que existe e está
indisponível ensina o produto. Esconder faz parecer que não existe.

## 3. O catálogo de estampas

Da captura do catálogo (`Core (270)`, `Decorations (55 Assets)`,
`Desert Settlements (27 Assets)`):

- **Seções colapsáveis com contagem no cabeçalho.** Nós temos categorias num
  `<select>`, sem contagem.
- **Cada miniatura carrega um número no canto** — `9`, `14`, `24`, `12`. É a
  contagem de variantes daquele item. Não é tamanho, como eu supus de início.
- **Tooltip traz as tags em inglês** (`trees`, `winter`) e o caminho
  (`Inkarnate › Fantasy World › Core`). "Hold CTRL/CMD to lock the tooltip."
- **Sort by** (Title A-Z) e **Group by** (Pack) no canto superior direito.
- **Upload** de assets próprios ao lado da busca.
- O item selecionado tem **borda dourada**; a estampa em uso mostra o badge com a
  variante atual (`9` no canto da miniatura grande).

O que isso diz sobre o nosso catálogo: temos busca e 7 categorias, mas não temos
contagem por categoria, nem variantes contadas, nem tags. O usuário deles consegue
responder "quantas árvores nevadas existem?" sem abrir nada.

## 4. Painel de Objetos

Coluna à direita, aba própria ao lado de Layers:

```
Objects (6)                    [🔍 search] [↕] [🔒]
  Brown Mountain                      0
  Brown Mountain                      0
  ── Line: #ffffff                    0
  Brown Mountain                      0
```

- Lista **todos** os objetos, um por linha, com o nome do asset e um número à
  direita (contador de uso).
- **Busca própria**, botão de ordenação e cadeado.
- O objeto selecionado fica destacado em azul.
- Isso é diferente de camadas: é a lista do conteúdo *de dentro* da camada.

**Nós não temos lista de objetos.** Para apagar a quinta montanha de um grupo de
vinte, hoje é clicar nela no mapa (ou desfazer).

## 5. Menu de contexto (já implementado)

Botão direito numa estampa:

```
Select                    ▸
Flip Horizontally
Flip Vertically
Rename
Duplicate            Ctrl+C
Copy
Lock Selection       Ctrl+L
Move                 ▸  →  Move Up a Sublayer   Ctrl+↑
Flatten              ▸     Move Down a Sublayer Ctrl+↓
                           Move Up              Alt+↑
Delete               Del   Move Down            Alt+↓
                           Move Top             ↑+Alt+↑
                           Move Bottom          ↓+Alt+↓
```

**Status: implementado** (`src/interaction.js`, `CtxMenu`), com adaptação: no
lugar dos submenus de sublayer — que dependem de uma hierarquia que não temos — o
nosso oferece *Bring to front* e *Send to back*, que é o mesmo pedido resolvido de
forma mais simples.

O que ficou de fora e vale um dia: **Rename** (nomear uma estampa específica) e
**Lock Selection** (travar um objeto, não a camada).

## 6. Barra de atalhos no rodapé

Context-aware, muda com a ferramenta:

```
(shift)   W / S   ⟲   Ctrl+(alt)   +   ⋅   Ctrl+/   Cycle Stamps  Alt+⟲/⟳   Catalog F
```

Bottom bar mostra ainda: status de save (`Saved 2K`), resolução de edição,
**Snap to Grid**, atalhos, esconder a barra, zoom e **Fit Screen**.

Temos a linha de dica (que informa) mas não a barra de atalhos (que ensina). E
temos `fitView()` sem botão visível no rodapé.

## 7. O que ficou de fora, deliberadamente

- **Nada de arte foi copiado.** As miniaturas do catálogo deles são arte
  proprietária; o que aproveitamos foi a *organização*, não os desenhos.
- **Modelo de negócio** (★PAID, tiers) não se aplica: o app é de arquivo único, sem
  conta nem cobrança.
- **Cliques exatos** de cada ferramenta não foram registrados porque a captura é
  estática: dá para ver o que existe, não o que cada arrasto faz.

## 8. A fila que saiu daqui

A ordem **não** está mais aqui: em 2026-11-29 as três filas (esta, a de
`PENDENCIAS.md` §7 e a de `OBJETIVO.md`) foram analisadas juntas em **`ORDEM.md`**.
O que este documento continua sendo é a **descrição do que falta**, não a
prioridade.

| # | Item | Custo | Depende de | Por que vale |
|---|---|---|---|---|
| 1 | Painel de Objetos com busca | médio | **H1** (id estável), **INK6a/b** (lock, nome) | apagar/mirar um objeto específico sem caçá-lo no mapa — o único que muda o **fluxo** |
| 2 | Contagem por categoria no catálogo | baixo | — | responder "quantas X existem" sem abrir. `#spriteCount` já existe, mas só conta o que a busca mostrou |
| 3 | Blocos rotulados no painel do tool | baixo | — | ensina o que existe pela leitura |
| 4 | Barra de atalhos context-aware | baixo | — | ensinar em vez de só informar |
| 5 | Tags nas estampas | baixo | 2 (mesmo arquivo) | busca por "winter" hoje não acha |
| 6 | Rename e Lock por objeto | baixo | **H1** | os dois verbos que faltam no menu — e são o dado que o painel vai exibir |

### O que a leitura cruzada mudou nesta fila

- **O painel de objetos não pode ser o item 1 da execução.** Todo o estado de
  seleção — inclusive o `targetAt` do menu de contexto — é **índice do array**,
  e `Bring to front`/`Send to back` reordenam esse array. Um painel que guarda
  "o objeto 12" aponta para outro objeto depois de um `Send to back`. Primeiro o
  id estável (`H1` em `ORDEM.md`), depois o painel.
- **Rename e Lock subiram de prioridade** por dependência, não por valor: o
  painel exibe **nome** e **cadeado** por linha. Fazer o painel antes dos dois
  campos é construir a coluna e depois inventar os dados que ela mostra.
- **O submenu de sublayer do Inkarnate** (nossa versão é Bring to front / Send to
  back, em duas linhas do menu) fica como está: virar submenu de verdade custa
  teclado e foco dentro do menu, e o resultado é o mesmo.

