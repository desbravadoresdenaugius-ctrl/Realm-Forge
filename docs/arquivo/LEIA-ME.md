# Arquivo — documentos que não são o estado de hoje

Estes arquivos foram escritos em revisões de 2026-11-24 e congelados depois.
Eles **contam como chegamos aqui** — a discussão, as medições do dia, os becos
sem saída — e não o que está feito agora. Os números deles envelheceram:
`AUDIT.md` fala em 13 suítes/161 verificações e `ROADMAP-funcoes.md` em 15/181,
quando hoje são 35 suítes / 603 verificações (a contagem viva está em
`TESTING.md`, gerada por `tools/test_table.py`).

Nada aqui deve ser citado como estado atual. Onde ler o presente:

| Preciso de… | Arquivo vivo |
|---|---|
| O que falta, com a medida que justifica e a ordem | `PENDENCIAS.md` |
| O objetivo do produto e o critério de aceite | `OBJETIVO.md` |
| Padrões de interação tirados das capturas do Inkarnate | `INKARNATE.md` |
| Suítes, contagem por suíte e o que cada uma cobre | `TESTING.md` (gerado) |
| O que os concorrentes fazem | `CONCORRENTES.md` |
| Bíblia de estilo visual | `ART-STYLE.md` |
| Histórico de cada mudança | `CHANGELOG.md` |

## O que cada documento arquivado é

- **`AUDIT.md`** — auditoria de projeto de 2026-11-24: o que existia, o que foi
  descartado (os *raws* de arte de 87 MB, capturas antigas), o que ainda estava
  errado. A seção "o que foi descartado" continua sendo o registro de por que
  aqueles arquivos saíram.
- **`ROADMAP-funcoes.md`** — o roadmap de features de 2026-11-24 (religiões,
  províncias, escala, máscaras por camada, grupos de camadas, copy/paste entre
  mapas, importar heightmap, pincel de grupo). A lista **segue válida como
  catálogo de ideias** e está resumida em `PENDENCIAS.md` §5; o que envelheceu
  foi a seção "estado atual". As decisões de **não fazer** (marketplace,
  pressão de caneta, 30 mil assets, editor de interior, colaboração em tempo
  real) continuam valendo.
- **`UI-AUDIT.md`** — diagnóstico de UI/UX de 2026-11-24 contra as referências.
  O topo do arquivo já traz a coluna de estado real: contraste, foco, voz e
  escala tipográfica foram corrigidos e são cobertos por `a11y` (27/27) e
  `voice` (12/12).
- **`ETAPA-E.md`** — o placar da etapa E, o mapa gerado medido contra
  `assets/reference-map.jpg`: água 37,9% vs 42,0, bordas de terra, costa/√terra
  11,35 vs 11,43, textura por banda. Foi o que fechou o critério "o hero sai do
  app". As medidas continuam sendo a prova; o "o que falta" dele é histórico.
- **`PROXIMOS-PASSOS.md`** — o plano da etapa E. Contém a **única fonte** da
  decisão de adiar a curadoria de seeds ("O gerador não precisa ser perfeito.
  Mas quando o usuário cria, podemos editar sim. Fazer essa curadoria de seeds
  por enquanto é demais."). Essa decisão também está em `OBJETIVO.md` §3, que é
  onde ela é lida hoje.
