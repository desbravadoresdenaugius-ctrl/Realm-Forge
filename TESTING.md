# RealmForge — guia de testes

Como rodar, o que cada suíte cobre, e o que fazer quando algo quebra.
O histórico de cada mudança está em `CHANGELOG.md`.

> **A regra que vale mais que todas as outras:** o resultado do fim da linha é o
> que conta. Um achado que só está na conversa morre no próximo resumo; se ele
> importa, vira uma linha em `PENDENCIAS.md` ou um teste que falha. É por isso
> que este projeto mede em vez de lembrar — e por isso que a tabela abaixo é
> gerada por um script e não escrita à mão.

---

## Rodar

```bash
# uma vez
npm install
npx playwright install chromium

# o app precisa estar servido
python3 -m http.server 8001 --bind 0.0.0.0 &

# uma suíte
node tests/panel-test.mjs

# a bateria inteira: toda suíte que existe, sem lista para esquecer de atualizar
for f in tests/*-test.mjs; do
  node "$f"
done

# a tabela de suítes deste arquivo (contagens e total) é gerada, não escrita:
python3 tools/test_table.py

# editar só a prosa, sem o servidor no ar: reaproveita as contagens da tabela
python3 tools/test_table.py --keep

# a documentação concorda com o repositório? (porta, arquivos, commits, totais)
python3 tools/docaudit.py

# e o portão: o build só passa se o docaudit passar
python3 tools/build.py --check
```

`--keep` recusa rodar se alguma suíte existir sem contagem na tabela — é o
lembrete de que um teste novo precisa de uma rodada antes de a documentação
poder falar dele. Rodar sem `--keep` exige todas as suítes verdes: a tabela
documenta o que passa, nunca o que falhou.

Autoteste embutido, sem servidor: Dashboard → **Run Self-Test** (11 verificações).

---

## As suítes

<!-- BEGIN GENERATED: tools/test_table.py -->
| Suíte | Verifica | Cobre |
|---|---|---|
| `a11y-test.mjs` | 31 | Nome acessível nas três telas, foco visível, contraste AA em todo texto visível, atalhos com teclas reais |
| `autosave-test.mjs` | 14 | Rascunho gravado, oferecido, restaurado e descartado |
| `bands-test.mjs` | 63 | Bandas de profundidade, ordem de desenho, histórico, teclado, caixa de seleção |
| `browser-test.mjs` | 23 | Fluxo completo: abrir, Randomize, estilo, camadas, texto, salvar |
| `cartography-test.mjs` | 13 | A folha de papel, o filete, a rosa dos ventos dourada, os rumos e a dobra do envelhecimento — medidos contra a referência e por diferença contra a folha lisa |
| `catalog-test.mjs` | 13 | Busca, filtro por categoria, contagem, colocação no mapa |
| `context-menu-test.mjs` | 16 | Botao direito no mapa abre os verbos do objeto sob o cursor: so o que aquele objeto tem, as acoes fazem o que dizem e empurram historico, e fecha com Escape ou clique fora |
| `contradiction-test.mjs` | 45 | Duas funções que deveriam concordar e não concordam (luz/sombra, rio/água, pan/ferramenta) |
| `doors-test.mjs` | 35 | Cada botão e cartão da home; Escape fecha modal; o autoteste detecta falha de verdade |
| `export-test.mjs` | 5 | Tamanhos de saída e proporções de mapa |
| `fonts-test.mjs` | 7 | As seis fontes carregam; filtros de camada aplicam |
| `frame-test.mjs` | 24 | E4b: a moldura é opcional (padrão: nenhuma), com quatro modelos que não colapsam entre si, a rosa move/redimensiona/roda, o rótulo se reescreve |
| `grid-light-test.mjs` | 17 | Grades (quadrada, hex, balão), perfil de alfa da borda, camada de luz |
| `heraldry-test.mjs` | 10 | Brasões gerados, determinísticos, distintos por reino |
| `hero-test.mjs` | 17 | O objetivo: um hero sai do app sozinho — 4096 px sem erro e em menos de 4 s, nome próprio, rótulos sorteados por mapa (nada da lista fixa antiga), mesmo seed = mesmo mapa |
| `home-load-test.mjs` | 9 | A home não baixa arte que não vai desenhar: nenhuma requisição de sprite antes do evento load, o hero decodificado, as seis placas desenhadas — e o editor recebe as 52 artes quando abre |
| `labels-test.mjs` | 7 | O que os rótulos do mapa gerado pousam em cima: nenhum em cima de estampa, nenhum par com caixa sobreposta, nenhum fora da folha — medidos no negrito em que o renderizador desenha (16 seeds), e o mapa ainda nasce com nome (média 5,3) |
| `lang-test.mjs` | 48 | Home, Living World e editor em PT-BR; entradas por Draw a hero e Open in Editor; seletor troca/persiste sem perder o mapa; conteúdo, toasts, tooltips e créditos seguem o idioma sem alterar a mesma seed |
| `layers-test.mjs` | 12 | Ordem, opacidade, mesclagem, trava bloqueia desenho, renomear |
| `living-world-test.mjs` | 35 | Os 11 estágios, estradas, share-code, exportar mapa, brasões, mar na margem |
| `lw-cancel-test.mjs` | 23 | Sair do Living World no meio da geração cancela; um mundo cancelado não é exportável |
| `object-id-test.mjs` | 16 | H1: toda estampa tem id próprio — ele sobrevive a reordenar, duplicar e salvar, e o menu de contexto age no objeto sob o cursor mesmo depois de um Send to back |
| `object-lock-test.mjs` | 17 | INK6: trava e nome por estampa — a travada responde so Select e Unlock, nao pode ser pega, arrastada nem apagada (sozinha ou em multi), e o L ou o menu a soltam |
| `object-panel-test.mjs` | 33 | Inventário unificado de estampas, rótulos e estradas/rios; filtro por tipo, busca, seleção por clique e teclado; acompanha as mudanças do mapa |
| `onda2-canvas-ux-test.mjs` | 19 | Onda 2: histórico incremental com cache de camadas de pixel, prévia fantasma de estampa no overlay, gizmo direto de escala/rotação no canvas e Modo Apresentação (Zen) com F/Esc |
| `onda3-ruler-heightmap-test.mjs` | 11 | Onda 3 (parte 1): régua interativa de distância e tempo de viagem (P3), importação de mapa de altura em escala de cinza com relevo 3D (P7) e exportação estilizada PNG de Povos/Reinos no Living World |
| `pack-switch-test.mjs` | 12 | O pacote de arte único fica coerente, persiste e não expõe Vector Kit; o catálogo completo carrega sem botões removidos |
| `pack-visual-test.mjs` | 2 | Conferência visual do pacote de estampas |
| `panel-test.mjs` | 35 | O painel mostra só a ferramenta ativa; Scale move a estampa escolhida |
| `plates-test.mjs` | 12 | A home não trava ao desenhar as placas; uma placa tardia não apaga o mapa em edição; e cada card abre o mapa que mostra, no estilo que promete, com nome |
| `responsive-test.mjs` | 29 | Oito tamanhos de 360×640 a 1440×900, gavetas, toque (carimbo, pan, pinch), desktop intacto |
| `road-test.mjs` | 7 | As três classes de estrada e o tremor |
| `scale-json-polish-test.mjs` | 17 | Barra de escala cartográfica (P3), ida e volta de Save/Load JSON com moldura e escala, Reset zoom real, gaveta mobile de ações do Living World e localização PT-BR restante |
| `sealife-test.mjs` | 13 | Navios no mar e portos na costa: 0 em terra, 0 fora da costa, Living World completa em 5 seeds |
| `shape-test.mjs` | 10 | Linhas com traço, polígonos com preenchimento texturizado |
| `share-test.mjs` | 11 | O código leva e traz a configuração inteira |
| `sprite-test.mjs` | 22 | As 52 estampas carregam, têm duas resoluções, o autoteste passa |
| `stamp-place-test.mjs` | 8 | Colocacao de carimbo no padrao do Inkarnate: um clique = uma estampa, Place: many arrasta uma fileira num gesto e num unico passo de desfazer, e cada estampa cai num angulo proprio (tilt desligavel) |
| `stamp-scale-test.mjs` | 13 | Estampa pequena nítida; o renderizador escolhe o arquivo certo por tamanho |
| `terrain-color-test.mjs` | 25 | A cor livre do pincel: grão, paleta intacta, save/load, placa em segundo plano |
| `texture-test.mjs` | 8 | E7: o mar tem a textura da referência medida por banda (fino, médio, largo), a máscara do grão é neutra e a textura não vira sujeira |
| `tone-test.mjs` | 7 | E6: a folha tem a faixa tonal da referência, o mar e a terra na luminância medida, e o relevo centrado |
| `tools-audit-test.mjs` | 25 | As 14 ferramentas: cada uma abre o proprio painel, com controle, nome e dica — e nao o painel de outra; opacidade/mesclagem/filtro por camada existem e a opacidade muda a camada; os filtros de estampa filtram e o vazio avisa |
| `voice-test.mjs` | 12 | Seis degraus tipográficos, uma voz só, erros que dizem como sair |

**Total: 831 verificações em 44 suítes.** Todas passando.

> Uma falha aqui merece uma investigação, não um segundo `run`. Em 2026-11-23 a falha intermitente de `panel` (1 em 10) tinha causa real: o clique e o menu de contexto tinham duas regras diferentes para a caixa de um rótulo. `plates` e `doors` continuam sensíveis a carga, mas "rode de novo até passar" é como um bug fica enterrado.
<!-- END GENERATED -->

### Suítes recentes (Fase 1–3, Cidades & World Upgrade)

Além das 44 suítes medidas acima por `tools/test_table.py`, o diretório `tests/` conta com **9 suítes adicionais** (total de 53 arquivos `*-test.mjs`):

| Suíte | Cobre |
|---|---|
| `atlas-lore-test.mjs` | Aba `Lore` / Atlas Vivo, segredos do Mestre, links `@Nome` e exportação Gazetteer |
| `cartographer-user-test.mjs` | Fluxo ponta a ponta de cartografia do usuário (desenho, rótulos, exportação) |
| `city-map-e2e-test.mjs` | Gerador de Cidades Multi-Era (6 eras, 36 estampas `td_*`, SAT-OBB 0-overlap, Undo/Redo) |
| `feedback-cheap-test.mjs` | Regressões de feedback (rosa dos ventos, continentes exatos, rios orgânicos, nomes PT-BR) |
| `no-english-pt-test.mjs` | Varredura de ausência de texto em inglês na interface PT-BR (Home, Ajuda, Editor, Living World) |
| `onda3-packs-labels-test.mjs` | Pacotes de estampas customizadas, presets de estilo e rótulos sem sobreposição |
| `phase2-studio-test.mjs` | Rios que seguem o relevo (`#riverAutoFlow`) e Estúdio de Impressão 300 DPI |
| `phase3-e2e-test.mjs` | Explorador 3D WebGL, Sub-mapa Regional, lock-in/lock-out e remoção da Névoa de Guerra |
| `world-upgrade-e2e-test.mjs` | Estampas de relevo `rl_*` e upgrade do mapa mundi |

*(Para incorporar as contagens medidas destas suítes na tabela gerada acima, rode `python3 tools/test_table.py` com o servidor local ativo.)*

### A suíte de estampas pequenas

Mede o que a estampa pequena tem de pior: a **borda semitransparente**. Reduzir
a arte de 256 px direto para 24 px deixa 10,6% dos pixels como franja
translúcida — a estampa vira borrão. Usando a arte de 64 px pré-renderizada,
com a silhueta firmada, cai para **1,7%**, e o detalhe sobe de 26,7 para 36,5.
A suíte também verifica que o renderizador escolhe o arquivo pelo tamanho, e
que a suavização é desligada abaixo do tamanho da menor arte (senão a interpolação
reintroduz a franja que o pipeline removeu).

### A suíte de voz e tipografia

Duas coisas que regridem um elemento por vez e são impossíveis de notar na saída:

- **A escala tipográfica.** Seis tokens em `:root`; nenhum texto de interface
  pode inventar um sétimo tamanho. O check lê o tamanho computado de todo
  elemento de painel, barra e rodapé, e falha se aparecer um fora da escala.
- **A voz.** Um nome por coisa (rótulo visível e `aria-label` têm que concordar),
  nenhum nome de algoritmo num controle, nenhum adjetivo que elogia em vez de
  descrever, e toda mensagem de erro apontando uma saída.

A primeira execução achou uma inconsistência que eu tinha deixado passar:
o mesmo controle se chamava "Stroke style" no rótulo e "Line style" no
`aria-label`.

### A suíte de acessibilidade

Ela falha quando um controle **novo** entra sem nome — que foi como os 65
anteriores ficaram sem. Verifica:

- todo controle da página inicial e do editor tem nome acessível (texto,
  `aria-label`, `<label for>` ou `title`);
- o toast é uma região `live` e uma mensagem de fato chega lá;
- tabular até um controle produz um anel de foco explícito;
- `?` abre a ajuda, `Esc` fecha e a lista bate com os atalhos que existem;
- os textos secundários passam AA (4,5:1) no tamanho em que são usados;
- existe regra de `prefers-reduced-motion`.

### A suíte de contradições

As outras quinze suítes verificam que uma função **funciona**. Esta verifica que
duas funções **não se anulam**. Ela mede pixels em vez de inspecionar o código,
então continua valendo depois de qualquer refatoração:

- **Luz e sombra são um campo só.** Pintar luz sobre sombra tem que dar a mesma
  cor que pintar luz sobre terreno limpo. Antes da correção, dava `10,11,14` em
  vez de `241,184,136` — a luz era invisível dentro do escuro.
- **Uma sombra não apaga o detalhe.** Ela escurece até um piso, não até o preto.
- **Um rio pertence à camada de água**, e esconder a água tem que esconder o rio.
- **A estampa que a grade marca é a que o mapa desenha.**
- **O botão do meio desloca a vista sem colocar nada** e sem trocar a ferramenta.
- **Uma camada oculta recusa trabalho.** Pintar com a camada de terra escondida
  escrevia 1.289 pixels num buffer invisível — nada aparecia, nada avisava.
- **O anel de seleção é a área de clique.** Eram 0,62 e 0,60, dois números para o
  mesmo círculo, e nenhum deles considerava a rotação da estampa.
- **Todo controle concorda com o estado.** O botão do compasso podia ficar
  apagado com o compasso desenhado no mapa, porque três lugares escreviam o
  mesmo estado por conta própria.

### Como medir antes de corrigir

Antes de escrever checks definitivos, scripts de diagnóstico temporários medem
cada suspeita e imprimem os números crus, sem passar nem falhar. Isso permite
descobrir **quais** contradições são reais antes de gastar tempo escrevendo
verificações — de oito suspeitas iniciais, três eram falsas e uma escondia um
defeito maior do que o suspeitado.

Quando um check falha aqui, não é sinal de que uma função nova quebrou: é sinal
de que duas partes do app discordam sobre quem manda.

---

## Como escrever uma suíte

Cada suíte é um script solto que abre um Chromium via Playwright e fala com o
app pela interface real — clicando e digitando, não chamando funções internas.
Duas exceções deliberadas: leitura de estado (`window.__rf`) e desenho no canvas,
porque verificar pixel por pixel pela UI seria lento e frágil.

```js
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
let pass = 0, fail = 0;
const check = (n, ok, x='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${n}${x?' — '+x:''}`); };

await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'networkidle' });
// ... verificações ...
check('No console errors', errors.length === 0, errors.slice(0,2).join(' | '));
console.log(`\n${pass}/${pass+fail} checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
```

### A documentação é verificada, não prometida

Em 2026-11-23 três arquivos afirmavam três estados diferentes do mesmo projeto —
`PENDENCIAS.md` dizia 37 suítes, `ORDEM.md` 632 verificações, `COVERAGE.md` 550 —
e todos os três estavam errados na mesma semana. Nenhum mentiu quando foi escrito;
prosa simplesmente não é recalculada. Pior: o `README` e este arquivo mandavam
servir o app numa porta enquanto todas as suítes conectavam em outra, então
seguir a instrução fazia toda suíte falhar na primeira linha, com cara de bug de
código.

`tools/docaudit.py` verifica seis coisas e falha com arquivo, linha e motivo:

| # | O que confere | Caso real que motivou |
|---|---|---|
| 1 | Todo caminho em backtick existe | um documento apontou para um arquivo de debug que nunca foi criado |
| 2 | Todo hash de commit citado existe no git | commit rebaseado fora da história |
| 3 | Toda suíte citada existe | a docs mandavam rodar um arquivo de teste inexistente |
| 4 | A porta dos docs é a porta que os testes usam | a docs mandavam servir numa porta em que todo teste falha |
| 5 | O total do `TESTING.md` bate com a própria tabela | sentença editada à mão |
| 6 | Nenhum documento afirma um total que a tabela desmente | os três estados acima |

A seção 6 é a que mais importa e a que mais deu trabalho: a primeira versão
escolhia a **moda** das ocorrências como verdade, e moda pode ser o erro. A versão
final compara cada afirmação de projeto ("_N_ suítes") com o número que
`tools/test_table.py` mediu — não com os outros documentos. Três documentos
discordando não são três votos: são três chances de estar errado.

Figuras de **uma** suíte ("a `a11y` tem 27 verificações") são corretas e ficam de
fora por construção, não por serem perdoadas: o scan só olha linhas que afirmam um
número de suítes. `CHANGELOG.md` e `docs/arquivo/` são história e estão isentos —
reescrever o passado para casar com o presente destruiria o único registro de como
o projeto chegou aqui.

O portão: `python3 tools/build.py --check` roda o `docaudit` e sai com 1 se
qualquer regra falhar. Foi assim que cada uma das seis foi provada — introduzindo
a violação de propósito e vendo o build ficar vermelho.

### Três armadilhas que já custaram tempo

**1. Controles em abas fechadas não podem ser clicados.** O painel tem três abas
(Tool, Map, Scene) e, dentro de Tool, só o bloco da ferramenta ativa está
visível. Um teste precisa abrir o que quer usar:

```js
async function openPane(page, name, tool){
  if (tool) await page.locator(`.tool-btn[data-tool="${tool}"]`).click();
  await page.locator(`.pane-tab[data-pane="${name}"]`).click();
  await page.waitForTimeout(140);
}
```

**2. Clicar numa ferramenta devolve o painel para a aba Tool.** Se o teste estava
em Map e clica num tool, precisa reabrir Map antes de tocar nas camadas.

**3. `confirm()` bloqueia o Playwright.** O botão Clear pede confirmação:

```js
page.on('dialog', d => d.accept());
```

### Verificar pixels sem fragilidade

Medir "tem tinta suficiente" é melhor que comparar com uma imagem de referência.
Um teste que compara captura com captura quebra em qualquer mudança de fonte.

```js
const ink = await page.evaluate(() => {
  const c = document.getElementById('mapCanvas');
  const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > d[i+2] + 20) n++;  // terra é mais vermelha que o mar
  return n;
});
```

Para geometria, medir a propriedade que importa em vez do desenho: o teste da
borda do pincel mede o **perfil de alfa** numa varredura, e o do tremor mede o
**desvio perpendicular máximo** da linha reta.

---

## Limitações conhecidas

- Estampas carregadas pelo usuário e desenhadas no editor de pixel duram a
  sessão; não vão para o JSON de salvamento.
- O histórico guarda dataURLs de PNG. Funciona em sessões normais, com teto de 40
  entradas.
- Lagos do gerador são circulares; para uma forma natural, use Land −.
- O pacote vetorial "classic" existe em `sprites/` e serve de fallback, mas não há
  controle na interface para escolhê-lo.
- O `README.md` descreve o estado atual; versões antigas do projeto não são
  reproduzíveis a partir dos arquivos presentes (os raws de geração das estampas
  foram descartados — ver `docs/arquivo/AUDIT.md`).

---

## Antes de entregar qualquer mudança

1. `python3 tools/build.py --check` — o `index.html` corresponde ao `src/`?
2. A bateria inteira, verde.
3. Se mexeu na arte: `node tests/pack-visual.mjs` e conferir a folha de contato.
