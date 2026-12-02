# A2 — a cor livre no pincel

_Diário de trabalho. Começado em 2026-11-27, logo depois do A1._
_Regra da casa: medir antes, escrever o plano, codar, medir de novo._

---

## O pedido

Da lista (`PENDENCIAS.md`, item A2), decidido pelo usuário em 2026-11-27:

> **"os dois"** — 11 swatches curados **e** um seletor de cor livre; a cor
> escolhida pinta via um padrão novo em `patternFor`.

## O que existe hoje (medido no código, 2026-11-27)

`src/00-core.js:230` — `TERRAINS` tem 11 entradas, cada uma com `base` e três
`speck` (as cores do grão). `getTexCanvas(key)` desenha uma textura 160×160:
fundo `base`, mais `dot` quadradinhos de 1–4 px nas cores `speck` com alfa
0.25–0.75. O cache é por **chave** (`texCanvasCache[key]`).

`src/land.js:132` — `paintTerrain()` faz:

```js
terrainCtx.fillStyle = patternFor(terrainCtx, S.terrain);   // patternFor lê o cache
terrainCtx.arc(...); terrainCtx.fill();
```

`S.terrain` guarda **só a chave** (`'grass'`, `'lava'`…). `snapshot()`
(`history.js:6`) **não** grava `S.terrain`; `restore()` não o restaura.

### O que isso significa para a cor livre

1. Se a cor entrar como "pinta em cima com uma cor sólida", o grão some — e o
   grão é o que faz o terreno parecer pintado a mão em vez de preenchido.
2. Se a cor entrar mudando `TERRAINS[...].base`, ela contamina todas as pinturas
   seguintes daquela textura **e** as já feitas (o padrão é o mesmo canvas).
   Pior: `getTexCanvas` é chamado pelo **worker das placas** (`src/plates.js`) —
   mexer numa cor global vazaria para as miniaturas da home.
3. A textura é 160×160 e o padrão é `repeat`: uma cor livre precisa gerar uma
   textura **própria**, com a mesma composição (base + grão), e cachear por uma
   chave que inclua a cor — senão a segunda cor escolhida reaproveita a primeira.
4. `snapshot()` não guarda a escolha: hoje abrir um mapa salvo devolve o pincel
   em `grass` mesmo que você estivesse pintando lava. É um defeito pequeno que
   fica visível no momento em que a cor passa a ser escolha do usuário.

## Desenho

**A cor não substitui a paleta: ela é uma textura a mais.**

- `S.terrain` continua sendo uma chave. Ganha duas formas:
  - `'grass'`, `'lava'`… — as curadas, exatamente como hoje;
  - `'custom:#8f4a20'` — uma cor livre.
- `getTexCanvas(key)`: quando a chave começa com `custom:`, gera a textura a
  partir da cor — matiz preservado, `base` levemente dessaturado e três `speck`
  derivados (mais claro, mais escuro, vizinho de matiz). Mesma densidade de
  grão das curadas, então a cor livre **não parece** mais lisa que a paleta.
- Cache: por chave completa (`custom:#8f4a20`), limitado a 40 entradas (LRU
  simples). Sem isso, arrastar o seletor de cor enche a memória com um canvas
  160×160 por matiz.
- **Nunca** tocar em `TERRAINS`: o worker das placas continua vendo as 11 de
  fábrica e nada vaza para a home.

**Interface (dentro da seção `brush erase` do painel, embaixo dos swatches):**

- os 11 swatches continuam iguais;
- um `input type=color` grande, com rótulo "Custom colour", que pinta com a cor
  escolhida;
- um swatch "Custom" que mostra a cor atual e fica ativo quando a chave é
  `custom:`;
- dois botões de leitura: nada de hex solto na tela — o valor aparece como
  amostra + nome aproximado (ex.: "Custom — rust"), porque número de cor não é
  nome de nada.

**Persistência:** o campo **não** pode se chamar `terrain` — esse nome já
existe no snapshot e guarda a *imagem* da camada pintada. O campo novo é
`terrainKey`. Ver "Defeitos encontrados" abaixo: escrever em `terrain` trocou um
data URL pela palavra `grass` e o load apagava toda a pintura, em silêncio.
`restore()` restaura a chave e re-desenha os swatches; save sem a chave mantém
o pincel como estava.

## O que medir depois

- pintar com uma cor livre muda a média de cor do terreno naquele ponto
  (leitura de pixel antes/depois), e o **grão continua** (desvio-padrão > 0);
- duas cores livres diferentes geram texturas diferentes (não é a primeira
  reaproveitada);
- pintar com uma curada **depois** de uma livre continua idêntico ao de hoje;
- `TERRAINS` segue com 11 chaves depois de uma sessão de cor livre (o worker não
  foi contaminado);
- um save/load devolve a mesma chave — inclusive `custom:`;
- na paleta, o contraste do rótulo sobre cada swatch continua AA (o texto branco
  com sombra sobre `snow` é o caso apertado; conferir com a sonda de contraste
  que já existe).


## Fechamento (2026-11-23)

### O que ficou

| Peça | Onde | Nota |
|---|---|---|
| `custom:#hex` como chave | `00-core.js` | `isCustomTerrain`, `customTerrainHex`, `CUSTOM_PREFIX` |
| Derivação de cor | `00-core.js` | `customTerrainColours`: base ×0.92 de luminosidade; três specke (mais claro ×1.28+8, mais escuro ×0.62, matiz +18°), matiz preservado |
| Textura | `getTexCanvas` | ramo `custom:` com seed = hex numérico; LRU de **40** |
| Seletor | `template.html` + `ui.js` + `style.css` | `input type=color` dentro de um poço de 46×34, abaixo dos 11 swatches |
| Nome em palavras | `colourName()` | 14 palavras de solo por matiz; sufixo "deep/pale" por luminosidade; cinza vira "iron/ash grey" |
| Escritor único | `pickTerrain(key)` | paleta e livre passam por aqui — não há segundo lugar para esquecer de sincronizar o painel |
| Persistência | `history.js` | `terrainKey` no snapshot, validado no restore |
| Suíte nova | `tests/terrain-color-test.mjs` | 25 checks |

### Medições

Pintura (média RGB / desvio-padrão do canal R numa janela 40×40):

| Cor | Média | dp | Leitura |
|---|---|---|---|
| `grass` (curada) | 125,172,75 | 7.1 | referência da paleta |
| `custom:#c03020` | 171,53,37 | 9.9 | tem grão, matiz respeitado |
| `custom:#2040c0` | 40,65,173 | 12.1 | textura diferente da anterior |
| `lava` (depois das livres) | 81,47,39 | 39.3 | paleta intacta |

- `TERRAINS` = 11 chaves, nenhuma `custom:`, `grass.base` ainda `#7fae4c`.
- `grass` pintada de novo depois das livres: **idêntica** (125,172,75 → 125,172,75).
- Texturas de duas cores: **160/160** pixels de uma faixa diferem.
- Save/load: chave volta (`custom:#3f7a4a`), painel marca o swatch certo, e a
  pintura volta **1600/1600** pixels.
- Rótulo dos swatches: **8.16:1** sobre branco e **20.09:1** sobre preto (AA com
  scrim `rgba(14,10,6,.72)`); antes era 1.1:1 no "Snow" (branco sobre branco).

### Dois defeitos encontrados no caminho

1. **O nome do campo `terrain` já era de outro.** O snapshot guardava a imagem
   da camada pintada em `terrain`; o campo novo sobrescrevia com a palavra
   `grass`. `image.src = 'grass'` falhava calado e o load devolvia a camada
   vazia. Corrigido renomeando para `terrainKey`. O teste agora **prova** que a
   pintura volta, não só a cor.
2. **Uma placa do dashboard apagava o mapa em edição.** `thumbFromPayload()`
   chamava `allocateCanvases()`, que substituía `landMask`, `terrainC`, etc. —
   o desenho vivo ficava nos canvases antigos, inalcançáveis. Nada lançava erro;
   a camada simplesmente aparecia vazia no clique seguinte, o que se parece
   exatamente com um save que falhou. Medido: 1600 px pintados → 0 após
   `render()`. Corrigido guardando os canvases vivos e devolvendo-os ao fim
   (os da placa são descartados). Regressão na suíte nova: 1600 → 1600 px, mesma
   referência de canvas, `W/H` inalterados.
3. **Rótulo branco sobre `snow`**: 1.1:1. Os 11 rótulos ganharam scrim próprio
   (8.5:1 no pior caso). O `input type=color` nativo não entra na sonda de
   contraste (`contrastSweep` só lê `backgroundColor`) — dívida registrada.

3. **Rótulo branco sobre `snow`** (já citado) e **`voice` vermelho por um nome
   acessível diferente do texto visível**: o `input type=color` tinha
   `aria-label="Custom terrain colour"` enquanto a tela mostrava só `+`. O
   `<label>` agora envolve o poço e o texto, então o nome lido é a mesma frase
   que o olho lê. 12/12.

### `doors` e a falha que não se reproduziu sozinha

Uma execução da bateria deu `doors` 33/35 — "a road can be picked with Select" e
"…deleted with Delete". A suíte passou **isolada 5×**, e depois passou em
sequência com `catalog`, `contradiction`, `autosave`, `bands`, `browser` e com a
bateria inteira instrumentada. Nenhuma causa foi provada; o padrão que resta é
um clique de seleção caindo sobre um stamp do mundo aleatório (o teste já
escolhe o primeiro ponto do caminho sem stamp por cima). **Não declarado
corrigido** — só registrado, com a taxa: 1 falha em 7 execuções da suíte.

### Suítes re-rodadas em série

`plates` 8, `pack-visual` 2, `browser` 23, `autosave` 13, `layers` 12,
`terrain-color` 25 — todas verdes. Bateria completa: ver `worklog` de fechamento.
